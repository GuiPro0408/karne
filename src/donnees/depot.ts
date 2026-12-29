import { calculerAvoir } from '../domaine/avoirs';
import { contientCarte } from '../domaine/carte';
import { calculerSiPossible, type Totaux } from '../domaine/calculs';
import { FormeInattendue, type Controle } from '../domaine/controle';
import { estDepasse, type Jour } from '../domaine/dates';
import { resteACorriger } from '../domaine/factures';
import { controlerEmission, type Manque } from '../domaine/emission';
import { actionsDevis, etatFacture, peutRemplacer } from '../domaine/etats';
import type { Avoir, Client, Devis, Donnees, Emission, Entreprise, Facture, Image, MouvementEnregistre, Prestation } from '../domaine/modele';
import { attribuerNumero, fixerDepart, type Compteurs, type Serie } from '../domaine/numeros';
import { refusMouvement, type RefusMouvement } from '../domaine/paiements';
import { avancerCompteurs, FORMES, fusionnerCompteurs, JOURNAL_VIDE, type JournalSauvegarde, type Trace } from '../domaine/sauvegarde';
import { LISTES, MAGASINS, nouvelleCopie, ouvrirBase, type Ecriture, type Etat, type Lecture, type Local } from './base';

/** Version de la mise en page des documents. */
const MODELE = 1;

export type CodeDonnees = 'introuvable' | 'document_emis' | 'incomplet' | 'ancien_devis_ferme' | 'avoir_trop_grand' | 'mouvement_refuse' | 'numerotation_commencee' | 'invalide' | 'lien_absent' | 'montant_trop_grand' | 'action_impossible' | 'carte' | 'date_future' | 'stockage_plein';

export class ErreurDonnees extends Error {
  readonly manques: Manque[];
  readonly refus: RefusMouvement | null;
  constructor(readonly code: CodeDonnees, { manques = [], refus = null, detail = code }: { manques?: Manque[]; refus?: RefusMouvement | null; detail?: string } = {}) {
    super(detail);
    this.manques = manques;
    this.refus = refus;
  }
}

type Contenu = Omit<Emission, 'numero' | 'jour' | 'ordre' | 'modele'>;
interface Documents { devis: Devis; factures: Facture; avoirs: Avoir }
export type TypeDocument = keyof Documents;
/** Le document et le total que l'utilisateur vient de confirmer. */
export interface Vu { document: Devis | Facture | Avoir; total: number }

export interface Instantane { donnees: Donnees; revision: number; origine: string; copie: string; departs: Compteurs }

const estPlein = (e: unknown): boolean => e instanceof Error || e instanceof DOMException ? e.name === 'QuotaExceededError' : false;
const exiger = <T>(x: T | undefined): T => { if (x === undefined) throw new ErreurDonnees('introuvable'); return x; };

function controler<T>(forme: Controle<T>, valeur: T): void {
  // Dernière barrière : quel que soit l'écran, aucun numéro de carte n'entre dans la base.
  if (contientCarte(valeur)) throw new ErreurDonnees('carte');
  try { forme(valeur, 'saisie'); } catch (e) { throw e instanceof FormeInattendue ? new ErreurDonnees('invalide', { detail: e.message }) : e; }
}

/** Un autre onglet a pu supprimer entre-temps ce que cet enregistrement désigne. */
async function verifierLien(tx: Ecriture, magasin: 'clients' | 'devis' | 'images', id: string | null): Promise<void> {
  if (id !== null && (await tx.objectStore(magasin).getKey(id)) === undefined) throw new ErreurDonnees('lien_absent');
}

async function verifierLiens(tx: Ecriture, d: Devis | Facture | Avoir): Promise<void> {
  if ('factureId' in d) { if (!(await tx.objectStore('factures').get(d.factureId))?.emission) throw new ErreurDonnees('lien_absent'); return; }
  await verifierLien(tx, 'clients', d.clientId);
  await verifierLien(tx, 'devis', 'devisId' in d ? d.devisId : d.remplace);
}

async function toutLire(tx: Lecture | Ecriture, etat: Etat): Promise<Donnees> {
  const t = tx as Lecture;
  const [clients, prestations, devis, factures, avoirs, mouvements, images] = await Promise.all([
    t.objectStore('clients').getAll(), t.objectStore('prestations').getAll(), t.objectStore('devis').getAll(), t.objectStore('factures').getAll(),
    t.objectStore('avoirs').getAll(), t.objectStore('mouvements').getAll(), t.objectStore('images').getAll(),
  ]);
  return { entreprise: etat.entreprise, compteurs: etat.compteurs, derniereEmission: etat.derniereEmission, clients, prestations, devis, factures, avoirs, mouvements, images };
}

const avoirsEmis = async (tx: Ecriture, factureId: string): Promise<Avoir[]> =>
  (await tx.objectStore('avoirs').getAll()).filter(a => a.factureId === factureId && a.emission);

/** Où en est chaque facture d'un devis. Le devis n'en a qu'une active à la fois. */
async function facturesDuDevis(tx: Ecriture, devisId: string, sauf = ''): Promise<('brouillon' | 'emise' | 'annulee')[]> {
  const factures = (await tx.objectStore('factures').getAll()).filter(f => f.devisId === devisId && f.id !== sauf);
  return Promise.all(factures.map(async f => {
    if (!f.emission) return 'brouillon';
    const emis = await avoirsEmis(tx, f.id);
    const avoirs = emis.map(a => a.emission!.totaux.total);
    return etatFacture({ toutCorrige: resteACorriger(f, emis).every(q => q === 0), emise: true, echeance: f.echeance, total: f.emission.totaux.total, avoirs, mouvements: [] }, f.echeance).etat === 'annulee' ? 'annulee' : 'emise';
  }));
}

export type Depot = Awaited<ReturnType<typeof ouvrirDepot>>;

/** La seule porte d'écriture. Chaque méthode est une transaction : elle réussit en entier ou ne laisse rien. */
export async function ouvrirDepot(nom: string) {
  const observateurs = new Set<() => void>();
  const prevenir = () => observateurs.forEach(o => o());
  let ouverte = true;
  const db = await ouvrirBase(nom, () => { ouverte = false; prevenir(); });
  const canal = new BroadcastChannel(`karne:${nom}`);
  canal.onmessage = prevenir;
  const annoncer = () => { canal.postMessage(null); prevenir(); };

  async function transaction<T>(agir: (tx: Ecriture) => Promise<T>): Promise<T> {
    const tx = db.transaction([...MAGASINS], 'readwrite', { durability: 'strict' });
    try {
      const resultat = await agir(tx);
      await tx.done;
      return resultat;
    } catch (e) {
      tx.done.catch(() => undefined);
      try { tx.abort(); } catch { /* déjà terminée */ }
      throw estPlein(e) || estPlein(tx.error) ? new ErreurDonnees('stockage_plein') : e;
    }
  }

  async function ecrire<T>(agir: (tx: Ecriture, etat: Etat) => Promise<T>): Promise<T> {
    const resultat = await transaction(async tx => {
      const etat = exiger(await tx.objectStore('etat').get('etat'));
      // Annuler un import n'a de sens que tant que rien n'a été fait depuis.
      await tx.objectStore('local').delete('avantImport');
      const r = await agir(tx, etat);
      etat.revision++;
      await tx.objectStore('etat').put(etat, 'etat');
      return r;
    });
    annoncer();
    return resultat;
  }

  function numeroter(etat: Etat, serie: Serie, jour: Jour, contenu: Contenu): Emission {
    const { numero, compteurs } = attribuerNumero(etat.compteurs, serie, jour);
    etat.compteurs = compteurs;
    if (etat.derniereEmission === null || etat.derniereEmission < jour) etat.derniereEmission = jour;
    return { numero, jour, ordre: etat.revision + 1, ...contenu, modele: MODELE };
  }

  async function preparerEmission(tx: Ecriture, etat: Etat, type: 'devis' | 'facture', d: Devis | Facture): Promise<Contenu> {
    const client = d.clientId === null ? undefined : await tx.objectStore('clients').get(d.clientId);
    const { entreprise } = etat;
    const { bloquants } = controlerEmission(type, { entreprise: entreprise ?? { nom: '', adresse: '', brn: '', tva: null }, client: client ?? null, lignes: d.lignes });
    if (bloquants.length > 0 || !entreprise || !client) throw new ErreurDonnees('incomplet', { manques: bloquants });
    const totaux = calculerSiPossible({ lignes: d.lignes, remise: d.remise, tva: entreprise.tva });
    if (!totaux) throw new ErreurDonnees('montant_trop_grand');
    return { entreprise, client, totaux };
  }

  async function emettreDevis(tx: Ecriture, etat: Etat, id: string, jour: Jour): Promise<string> {
    const magasin = tx.objectStore('devis');
    const d = exiger(await magasin.get(id));
    if (d.emission) throw new ErreurDonnees('document_emis');
    const contenu = await preparerEmission(tx, etat, 'devis', d);
    if (estDepasse(d.validite, jour)) throw new ErreurDonnees('incomplet', { manques: ['validite'] });
    const ancien = d.remplace === null ? null : exiger(await magasin.get(d.remplace));
    if (ancien && !peutRemplacer(ancien)) throw new ErreurDonnees('ancien_devis_ferme');
    const emission = numeroter(etat, 'D', jour, contenu);
    await magasin.put({ ...d, etat: 'envoye', emission });
    if (ancien) await magasin.put({ ...ancien, etat: 'refuse', remplacePar: emission.numero });
    return emission.numero;
  }

  async function emettreFacture(tx: Ecriture, etat: Etat, id: string, jour: Jour): Promise<string> {
    const f = exiger(await tx.objectStore('factures').get(id));
    if (f.emission) throw new ErreurDonnees('document_emis');
    const contenu = await preparerEmission(tx, etat, 'facture', f);
    if (estDepasse(f.echeance, jour)) throw new ErreurDonnees('incomplet', { manques: ['echeance'] });
    if (f.devisId !== null && (await facturesDuDevis(tx, f.devisId, f.id)).includes('emise')) throw new ErreurDonnees('action_impossible');
    const emission = numeroter(etat, 'F', jour, contenu);
    await tx.objectStore('factures').put({ ...f, emission });
    return emission.numero;
  }

  async function emettreAvoir(tx: Ecriture, etat: Etat, id: string, jour: Jour): Promise<string> {
    const a = exiger(await tx.objectStore('avoirs').get(id));
    if (a.emission) throw new ErreurDonnees('document_emis');
    const f = exiger(await tx.objectStore('factures').get(a.factureId));
    if (!f.emission) throw new ErreurDonnees('introuvable');
    const precedents = (await avoirsEmis(tx, f.id)).map(p => p.quantites);
    // Un avoir reprend les coordonnées et le taux de la facture qu'il corrige.
    const { entreprise, client } = f.emission;
    let totaux: Totaux;
    try { totaux = calculerAvoir({ lignes: f.lignes, remise: f.remise, tva: entreprise.tva }, precedents, a.quantites); } catch { throw new ErreurDonnees('avoir_trop_grand'); }
    const emission = numeroter(etat, 'A', jour, { entreprise, client, totaux });
    await tx.objectStore('avoirs').put({ ...a, emission });
    return emission.numero;
  }

  const EMETTRE = { devis: emettreDevis, factures: emettreFacture, avoirs: emettreAvoir };

  async function emettre(tx: Ecriture, etat: Etat, type: TypeDocument, id: string, jour: Jour, vu?: Vu): Promise<string> {
    const avant = await tx.objectStore(type).get(id);
    // Ce qui part est ce que l'utilisateur a sous les yeux, pas ce qu'un autre onglet vient d'écrire.
    if (vu && avant && !avant.emission && JSON.stringify(avant) !== JSON.stringify(vu.document)) throw new ErreurDonnees('action_impossible');
    const numero = await EMETTRE[type](tx, etat, id, jour);
    if (vu && (await tx.objectStore(type).get(id))?.emission?.totaux.total !== vu.total) throw new ErreurDonnees('action_impossible');
    return numero;
  }

  /** Remplace tout, dans la transaction reçue. */
  async function poser(tx: Ecriture, etat: Etat, d: Donnees): Promise<void> {
    for (const l of LISTES) {
      const magasin = tx.objectStore(l);
      await magasin.clear();
      for (const v of d[l]) await (magasin as unknown as { put(v: unknown): Promise<unknown> }).put(v);
    }
    etat.entreprise = d.entreprise;
    delete etat.departs;
    // Une nouvelle copie écrit dans de nouveaux fichiers : elle n'écrase pas les sauvegardes d'avant.
    etat.copie = nouvelleCopie();
    // La demande de refaire la sauvegarde survit au remplacement, pas les traces : elles décrivaient d'autres données.
    const journal = (await tx.objectStore('local').get('journal')) as JournalSauvegarde | undefined;
    if (journal) await tx.objectStore('local').put({ ...journal, verifiee: null, preparee: null }, 'journal');
  }

  /** Change le dossier ou le mot de passe, et note dans la même transaction que la sauvegarde est à refaire. */
  async function changerReglage<K extends 'dossier' | 'cle'>(cle: K, valeur: Local[K] | null): Promise<void> {
    await transaction(async tx => {
      const local = tx.objectStore('local');
      await (valeur === null ? local.delete(cle) : local.put(valeur, cle));
      const journal = ((await local.get('journal')) as JournalSauvegarde | undefined) ?? JOURNAL_VIDE;
      await local.put({ ...journal, demande: journal.demande + 1 }, 'journal');
    });
    annoncer();
  }

  return {
    estOuvert: () => ouverte,
    fermer() { ouverte = false; observateurs.clear(); canal.close(); db.close(); },
    /** Prévient après chaque écriture, d'ici ou d'un autre onglet. */
    observer(f: () => void) { observateurs.add(f); return () => { observateurs.delete(f); }; },

    async lire(): Promise<Instantane> {
      const tx = db.transaction([...MAGASINS], 'readonly') as Lecture;
      const etat = exiger(await tx.objectStore('etat').get('etat'));
      const donnees = await toutLire(tx, etat);
      return { donnees, revision: etat.revision, origine: etat.origine, copie: etat.copie, departs: etat.departs ?? {} };
    },

    async lireLocal<K extends keyof Local>(cle: K): Promise<Local[K] | null> {
      return ((await db.get('local', cle)) as Local[K] | undefined) ?? null;
    },
    /** Hors sauvegarde : ne compte pas comme un changement. */
    async noterLocal<K extends keyof Local>(cle: K, valeur: Local[K] | null): Promise<void> {
      await transaction(async tx => { await (valeur === null ? tx.objectStore('local').delete(cle) : tx.objectStore('local').put(valeur, cle)); });
      annoncer();
    },

    changerDossier: (poignee: FileSystemDirectoryHandle | null) => changerReglage('dossier', poignee),
    changerCle: (cle: Local['cle'] | null) => changerReglage('cle', cle),
    /** Sans effet si un import a remplacé les données entre-temps : cette sauvegarde n'est plus la leur. */
    async noterSauvegarde(champ: 'verifiee' | 'preparee', trace: Trace, copie: string, faite?: number): Promise<void> {
      await transaction(async tx => {
        if (exiger(await tx.objectStore('etat').get('etat')).copie !== copie) return;
        const journal = ((await tx.objectStore('local').get('journal')) as JournalSauvegarde | undefined) ?? JOURNAL_VIDE;
        await tx.objectStore('local').put({ ...journal, [champ]: trace, faite: faite ?? journal.faite }, 'journal');
      });
      annoncer();
    },

    /** `logo` : la nouvelle image, si elle change. */
    enregistrerEntreprise: (e: Entreprise, logo?: Image) => ecrire(async (tx, etat) => {
      controler(FORMES.entreprise, e);
      const images = tx.objectStore('images');
      if (logo) { controler(FORMES.images, logo); await images.put(logo); }
      await verifierLien(tx, 'images', e.logo);
      etat.entreprise = e;
      // Un document émis garde le logo de son époque ; les autres images ne servent plus.
      const documents = [...(await tx.objectStore('devis').getAll()), ...(await tx.objectStore('factures').getAll()), ...(await tx.objectStore('avoirs').getAll())];
      const utiles = new Set([e.logo, ...documents.map(d => d.emission?.entreprise.logo)]);
      for (const id of await images.getAllKeys()) if (!utiles.has(id)) await images.delete(id);
    }),
    enregistrerClient: (c: Client) => ecrire(async tx => { controler(FORMES.clients, c); await tx.objectStore('clients').put(c); }),
    retirerClient: (id: string) => ecrire(async (tx): Promise<'archive' | 'supprime'> => {
      const client = exiger(await tx.objectStore('clients').get(id));
      const documents = [...(await tx.objectStore('devis').getAll()), ...(await tx.objectStore('factures').getAll())];
      if (!documents.some(d => d.clientId === id)) { await tx.objectStore('clients').delete(id); return 'supprime'; }
      await tx.objectStore('clients').put({ ...client, archive: true });
      return 'archive';
    }),
    enregistrerPrestation: (p: Prestation) => ecrire(async tx => { controler(FORMES.prestations, p); await tx.objectStore('prestations').put(p); }),
    supprimerPrestation: (id: string) => ecrire(async tx => { await tx.objectStore('prestations').delete(id); }),

    enregistrerBrouillon: <T extends TypeDocument>(type: T, document: Documents[T]) => ecrire(async tx => {
      const magasin = tx.objectStore(type) as unknown as { get(id: string): Promise<Documents[T] | undefined>; put(d: Documents[T]): Promise<unknown> };
      if (document.emission || (await magasin.get(document.id))?.emission) throw new ErreurDonnees('document_emis');
      controler(FORMES[type] as Controle<unknown>, document);
      if ('etat' in document && document.etat !== 'brouillon') throw new ErreurDonnees('invalide');
      await verifierLiens(tx, document);
      await magasin.put(document);
    }),
    supprimerBrouillon: (type: TypeDocument, id: string) => ecrire(async tx => {
      if (exiger(await tx.objectStore(type).get(id)).emission) throw new ErreurDonnees('document_emis');
      await tx.objectStore(type).delete(id);
    }),
    refuserDevis: (id: string, jour: Jour) => ecrire(async tx => {
      const d = exiger(await tx.objectStore('devis').get(id));
      if (!actionsDevis(d, [], jour).refuser) throw new ErreurDonnees('action_impossible');
      await tx.objectStore('devis').put({ ...d, etat: 'refuse' });
    }),
    /**
     * Le devis passe en accepté et la facture naît, ensemble. `vu` : ce que l'utilisateur a confirmé ;
     * null garde la facture en brouillon. Renvoie le numéro, s'il y en a un.
     */
    accepterDevis: (id: string, facture: Facture, jour: Jour, vu: Vu | null) => ecrire(async (tx, etat) => {
      const d = exiger(await tx.objectStore('devis').get(id));
      const actions = actionsDevis(d, await facturesDuDevis(tx, id), jour);
      if ((actions.accepter === 'non' && !actions.facturer) || facture.devisId !== id) throw new ErreurDonnees('action_impossible');
      controler(FORMES.factures, facture);
      await verifierLiens(tx, facture);
      if (facture.emission || (await tx.objectStore('factures').getKey(facture.id)) !== undefined) throw new ErreurDonnees('document_emis');
      await tx.objectStore('devis').put({ ...d, etat: 'accepte' });
      await tx.objectStore('factures').put(facture);
      return vu ? emettre(tx, etat, 'factures', facture.id, jour, vu) : null;
    }),
    /** Un avoir se crée et s'émet d'un coup. `total` : le montant affiché à l'utilisateur. */
    creerAvoir: (a: Avoir, jour: Jour, total: number) => ecrire(async (tx, etat) => {
      controler(FORMES.avoirs, a);
      await verifierLiens(tx, a);
      if (a.emission || (await tx.objectStore('avoirs').getKey(a.id)) !== undefined) throw new ErreurDonnees('document_emis');
      await tx.objectStore('avoirs').put(a);
      return emettre(tx, etat, 'avoirs', a.id, jour, { document: a, total });
    }),
    /** Numéro et copie figée dans la même transaction. Renvoie le numéro. */
    emettre: (type: TypeDocument, id: string, jour: Jour, vu?: Vu) => ecrire((tx, etat) => emettre(tx, etat, type, id, jour, vu)),
    fixerDepart: (serie: Serie, annee: number, prochain: number) => ecrire(async (_tx, etat) => {
      const cle = `${serie}-${annee}`;
      const { [cle]: rang, ...autres } = etat.compteurs;
      const corrigeable = rang !== undefined && rang === etat.departs?.[cle];
      try { etat.compteurs = fixerDepart(corrigeable ? autres : etat.compteurs, serie, annee, prochain); } catch { throw new ErreurDonnees('numerotation_commencee'); }
      etat.departs = { ...etat.departs, [cle]: prochain - 1 };
    }),
    ajouterMouvement: (m: MouvementEnregistre, aujourdhui: Jour = m.jour) => ecrire(async tx => {
      controler(FORMES.mouvements, m);
      if (m.jour > aujourdhui) throw new ErreurDonnees('date_future');
      const f = exiger(await tx.objectStore('factures').get(m.factureId));
      if (!f.emission) throw new ErreurDonnees('introuvable');
      const mouvements = (await tx.objectStore('mouvements').getAll()).filter(x => x.factureId === f.id);
      const avoirs = (await avoirsEmis(tx, f.id)).map(a => a.emission!.totaux.total);
      const refus = refusMouvement(f.emission.totaux.total, avoirs, mouvements, m);
      if (refus) throw new ErreurDonnees('mouvement_refuse', { refus });
      await tx.objectStore('mouvements').add(m);
    }),

    /** `numeros` : derniers numéros émis après cette sauvegarde. Garde de quoi annuler. */
    remplacerTout: (d: Donnees, { origine, revision }: { origine: string; revision: number }, numeros: readonly string[]) => ecrire(async (tx, etat) => {
      const avant = { donnees: await toutLire(tx, etat), origine: etat.origine };
      await poser(tx, etat, d);
      const compteurs = avancerCompteurs(d.compteurs, numeros);
      if (etat.origine === origine) {
        // Les mêmes données, plus anciennes : un numéro déjà attribué ici ne revient jamais.
        etat.compteurs = fusionnerCompteurs(etat.compteurs, compteurs);
        if ((d.derniereEmission ?? '') > (etat.derniereEmission ?? '')) etat.derniereEmission = d.derniereEmission;
      } else {
        etat.compteurs = compteurs;
        etat.derniereEmission = d.derniereEmission;
        etat.origine = origine;
      }
      etat.revision = Math.max(etat.revision, revision);
      // La révision qu'aura la base une fois cet import écrit.
      await tx.objectStore('local').put({ ...avant, revision: etat.revision + 1 }, 'avantImport');
    }),
    importAnnulable: async () => (await db.getKey('local', 'avantImport')) !== undefined,
    /** Rien n'a changé depuis l'import : tout revient exactement, compteurs compris. */
    annulerImport: async () => {
      const avant = exiger(((await db.get('local', 'avantImport')) as Local['avantImport'] | undefined));
      await ecrire(async (tx, etat) => {
        // Un autre onglet a pu écrire depuis la lecture : l'import n'est alors plus annulable.
        if (etat.revision !== avant.revision) throw new ErreurDonnees('introuvable');
        await poser(tx, etat, avant.donnees);
        etat.compteurs = avant.donnees.compteurs;
        etat.derniereEmission = avant.donnees.derniereEmission;
        etat.origine = avant.origine;
      });
    },
  };
}
