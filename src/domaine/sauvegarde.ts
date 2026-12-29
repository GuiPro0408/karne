import { MONTANT_MAX, QUANTITE_MAX } from './argent';
import { calculerAvoir } from './avoirs';
import { calculerTotaux, type Ligne, type Part, type Totaux, type TotauxTva } from './calculs';
import { booleen, dictionnaire, entier, identifiant, jour, liste, nul, objet, parmi, selon, texte, type Controle } from './controle';
import { jourAMaurice, type Jour } from './dates';
import type { Avoir, Client, Devis, Donnees, Emission, Entreprise, Facture, Image, MouvementEnregistre, Prestation } from './modele';
import { lireNumero, type Compteurs, type Serie } from './numeros';

export const VERSION = 1;
export type CodeSauvegarde = 'pas_une_sauvegarde' | 'abimee' | 'version_trop_recente' | 'mot_de_passe_requis' | 'mot_de_passe_faux' | 'incoherente';

export class ErreurSauvegarde extends Error {
  constructor(readonly code: CodeSauvegarde, detail: string = code) { super(detail); }
}

// Forme

const montant = entier(0, MONTANT_MAX);
const grandMontant = entier();
const part: Controle<Part> = selon<Part>('type', {
  aucune: objet<{ type: 'aucune' }>({ type: parmi('aucune') }),
  pourcentage: objet<{ type: 'pourcentage'; valeur: number }>({ type: parmi('pourcentage'), valeur: entier(0, 10_000) }),
  montant: objet<{ type: 'montant'; valeur: number }>({ type: parmi('montant'), valeur: montant }),
});
const ligne = objet<Ligne>({ designation: texte, quantite: entier(0, QUANTITE_MAX), unite: texte, prixUnitaire: montant, soumiseTva: booleen });
const entreprise = objet<Entreprise>({
  nom: texte, adresse: texte, telephone: texte, email: texte, brn: texte,
  tva: nul(objet<{ taux: number; numero: string }>({ taux: entier(0, 10_000), numero: texte })),
  paiement: texte, conditions: texte, logo: nul(identifiant), validiteJours: entier(0, 3650), echeanceJours: entier(0, 3650), langue: parmi('fr', 'en'),
});
const client = objet<Client>({ id: identifiant, nom: texte, type: parmi('entreprise', 'particulier'), contact: texte, adresse: texte, brn: texte, numeroTva: texte, carteIdentite: texte, archive: booleen });
const totaux = objet<Totaux>({
  montants: liste(grandMontant), sousTotal: grandMontant, remise: grandMontant, net: grandMontant,
  tva: nul(objet<TotauxTva>({ taux: entier(0, 10_000), base: grandMontant, nonSoumis: grandMontant, remiseBase: grandMontant, montant: grandMontant })),
  total: grandMontant,
});
const emission = nul(objet<Emission>({ numero: texte, jour, ordre: entier(), entreprise, client, totaux, modele: entier(1) }));
const corps = { id: identifiant, clientId: nul(identifiant), lignes: liste(ligne), remise: part, acompte: part, note: texte, langue: parmi('fr', 'en'), emission };
const moyen = parmi('especes', 'virement', 'cheque', 'mobile', 'autre');
const suite = { id: identifiant, factureId: identifiant, jour, moyen, note: texte };
const versement = objet<Extract<MouvementEnregistre, { montant: number }>>({ ...suite, sens: parmi('paiement', 'remboursement'), montant: entier(1, MONTANT_MAX) });

/** La forme de chaque enregistrement. La base la vérifie aussi : rien n'y entre qu'une sauvegarde refuserait. */
export const FORMES = {
  entreprise,
  clients: client,
  prestations: objet<Prestation>({ id: identifiant, designation: texte, unite: texte, prixUnitaire: montant, soumiseTva: booleen }),
  devis: objet<Devis>({ ...corps, etat: parmi('brouillon', 'envoye', 'accepte', 'refuse'), validite: jour, remplace: nul(identifiant), remplacePar: nul(texte) }),
  factures: objet<Facture>({ ...corps, echeance: jour, devisId: nul(identifiant) }),
  avoirs: objet<Avoir>({ id: identifiant, factureId: identifiant, quantites: liste(entier(0, QUANTITE_MAX)), motif: texte, emission }),
  mouvements: selon<MouvementEnregistre>('sens', {
    paiement: versement, remboursement: versement,
    annulation: objet<Extract<MouvementEnregistre, { cible: string }>>({ ...suite, sens: parmi('annulation'), cible: identifiant }),
  }),
  images: objet<Image>({ id: identifiant, type: parmi('image/png', 'image/jpeg'), base64: texte }),
};

const forme = objet<Donnees>({
  entreprise: nul(entreprise),
  compteurs: dictionnaire(/^[DFA]-\d{4}$/, entier()),
  derniereEmission: nul(jour),
  clients: liste(FORMES.clients),
  prestations: liste(FORMES.prestations),
  devis: liste(FORMES.devis),
  factures: liste(FORMES.factures),
  avoirs: liste(FORMES.avoirs),
  mouvements: liste(FORMES.mouvements),
  images: liste(FORMES.images),
});

// Cohérence

const exiger = (condition: unknown, detail: string): void => { if (!condition) throw new ErreurSauvegarde('incoherente', detail); };

function parId<T extends { id: string }>(nom: string, valeurs: readonly T[]): Map<string, T> {
  const m = new Map(valeurs.map(v => [v.id, v]));
  exiger(m.size === valeurs.length, `${nom} : identifiant en double`);
  return m;
}

/** Les mêmes chiffres, sans dépendre de l'ordre des champs. */
function memesTotaux(a: Totaux, b: Totaux): boolean {
  const plat = (t: Totaux) => [t.sousTotal, t.remise, t.net, t.total, ...(t.tva ? [t.tva.taux, t.tva.base, t.tva.nonSoumis, t.tva.remiseBase, t.tva.montant] : []), ...t.montants];
  const [x, y] = [plat(a), plat(b)];
  return x.length === y.length && x.every((n, i) => n === y[i]);
}

function verifierNumeros(d: Donnees): void {
  const vus = new Set<string>();
  const series: [Serie, readonly { emission: Emission | null }[]][] = [['D', d.devis], ['F', d.factures], ['A', d.avoirs]];
  for (const [serie, documents] of series) {
    for (const { emission: e } of documents) {
      if (!e) continue;
      const n = lireNumero(e.numero);
      exiger(n && n.serie === serie && String(n.annee) === e.jour.slice(0, 4), `${e.numero} : numéro inattendu`);
      exiger(!vus.has(e.numero), `${e.numero} : numéro en double`);
      exiger((d.compteurs[`${serie}-${n!.annee}`] ?? 0) >= n!.rang, `${e.numero} : compteur en retard`);
      exiger(d.derniereEmission !== null && d.derniereEmission >= e.jour, `${e.numero} : dernière émission en retard`);
      vus.add(e.numero);
    }
  }
}

function verifierLiens(d: Donnees): void {
  const clients = parId('clients', d.clients);
  const devis = parId('devis', d.devis);
  const factures = parId('factures', d.factures);
  const mouvements = parId('mouvements', d.mouvements);
  const images = parId('images', d.images);
  parId('prestations', d.prestations);
  parId('avoirs', d.avoirs);

  const entreprises = [d.entreprise, ...[...d.devis, ...d.factures, ...d.avoirs].map(x => x.emission?.entreprise ?? null)];
  for (const e of entreprises) exiger(!e?.logo || images.has(e.logo), 'logo absent');
  for (const x of [...d.devis, ...d.factures]) exiger(x.clientId === null || clients.has(x.clientId), `${x.id} : client absent`);
  for (const x of d.devis) {
    exiger((x.etat === 'brouillon') === (x.emission === null), `${x.id} : état et numéro se contredisent`);
    exiger(x.remplace === null || devis.has(x.remplace), `${x.id} : ancienne version absente`);
  }
  for (const x of d.factures) exiger(x.devisId === null || devis.has(x.devisId), `${x.id} : devis absent`);
  for (const x of d.avoirs) exiger(factures.get(x.factureId)?.emission, `${x.id} : facture absente`);
  for (const m of d.mouvements) {
    exiger(factures.get(m.factureId)?.emission, `${m.id} : facture absente`);
    if (m.sens !== 'annulation') continue;
    const cible = mouvements.get(m.cible);
    exiger(cible && cible.sens !== 'annulation' && cible.factureId === m.factureId, `${m.id} : paiement annulé absent`);
  }
}

function verifierTotaux(d: Donnees): void {
  for (const x of [...d.devis, ...d.factures]) {
    if (x.emission) exiger(memesTotaux(calculerTotaux({ lignes: x.lignes, remise: x.remise, tva: x.emission.entreprise.tva }), x.emission.totaux), `${x.emission.numero} : total différent`);
  }
  for (const f of d.factures) {
    if (!f.emission) continue;
    const precedents: number[][] = [];
    const avoirs = d.avoirs.filter(a => a.factureId === f.id && a.emission).sort((a, b) => a.emission!.ordre - b.emission!.ordre);
    for (const a of avoirs) {
      const attendu = calculerAvoir({ lignes: f.lignes, remise: f.remise, tva: f.emission.entreprise.tva }, precedents, a.quantites);
      exiger(memesTotaux(attendu, a.emission!.totaux), `${a.emission!.numero} : total différent`);
      precedents.push(a.quantites);
    }
  }
}

function parNumero(a: string, b: string): number {
  const [x, y] = [lireNumero(a), lireNumero(b)];
  return x && y ? x.annee - y.annee || x.rang - y.rang : 0;
}

/** Relit des données venues d'un fichier. Tout ou rien : la moindre incohérence refuse l'ensemble. */
export function controlerDonnees(x: unknown): Donnees {
  try {
    const d = forme(x, 'sauvegarde');
    verifierLiens(d);
    verifierNumeros(d);
    verifierTotaux(d);
    return d;
  } catch (e) {
    throw e instanceof ErreurSauvegarde ? e : new ErreurSauvegarde('incoherente', e instanceof Error ? e.message : undefined);
  }
}

// Versions

export type Conversions = Readonly<Record<number, (d: unknown) => unknown>>;
/** Conversion de la version N vers N + 1. Vide tant que la version 1 est la seule. */
export const CONVERSIONS: Conversions = {};

export function migrer(donnees: unknown, version: number, conversions: Conversions = CONVERSIONS, courante: number = VERSION): unknown {
  if (version > courante) throw new ErreurSauvegarde('version_trop_recente');
  let d = donnees;
  for (let v = version; v < courante; v++) {
    const convertir = conversions[v];
    if (!convertir) throw new ErreurSauvegarde('incoherente', `Version ${version} inconnue`);
    d = convertir(d);
  }
  return d;
}

// Compteurs

export function fusionnerCompteurs(a: Compteurs, b: Compteurs): Compteurs {
  const r: Record<string, number> = { ...a };
  for (const [cle, rang] of Object.entries(b)) r[cle] = Math.max(r[cle] ?? 0, rang);
  return r;
}

/** `numeros` : les derniers numéros émis après la sauvegarde, tels que l'utilisateur les a retrouvés. */
export function avancerCompteurs(compteurs: Compteurs, numeros: readonly string[]): Compteurs {
  return numeros.reduce<Compteurs>((c, numero) => {
    const n = lireNumero(numero);
    if (!n) throw new RangeError(`Numéro inconnu : ${numero}`);
    return fusionnerCompteurs(c, { [`${n.serie}-${n.annee}`]: n.rang });
  }, compteurs);
}

// Fichiers

/** Écrit et relu avant de toucher au fichier du jour. */
export const nomEpreuve = (copie: string): string => `karne-${copie}-check.txt`;

export const nomDuJour = (copie: string, j: Jour): string => `karne-${copie}-${j}.txt`;

export function nomPrepare(copie: string, instant: Date): string {
  const heure = new Intl.DateTimeFormat('en-GB', { timeZone: 'Indian/Mauritius', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(instant);
  return `karne-${copie}-${jourAMaurice(instant)}-${heure.replace(':', '')}.txt`;
}

/**
 * Garde les 10 derniers fichiers du jour et le premier de chacun des 12 derniers mois. Ignore tout autre fichier,
 * et ceux datés du futur : écrits avec une horloge en avance, ils prendraient la place des vrais.
 */
export function fichiersASupprimer(noms: readonly string[], copie: string, aujourdhui: Jour): string[] {
  const nos = noms.filter(n => n.startsWith(`karne-${copie}-`) && /^\d{4}-\d{2}-\d{2}\.txt$/.test(n.slice(`karne-${copie}-`.length)) && n <= nomDuJour(copie, aujourdhui)).sort();
  const premiers = new Map<string, string>();
  for (const n of nos) { const mois = n.slice(0, -'-JJ.txt'.length); if (!premiers.has(mois)) premiers.set(mois, n); }
  const garder = new Set([...nos.slice(-10), ...[...premiers.values()].slice(-12)]);
  return nos.filter(n => !garder.has(n));
}

// État affiché

export interface Trace { instant: number; revision: number; moyen: 'dossier' | 'partage' | 'telechargement' }

export interface JournalSauvegarde {
  /** Écrite puis relue par l'outil. */
  verifiee: Trace | null;
  /** Remise à l'utilisateur : l'outil ne sait pas si elle a été gardée. */
  preparee: Trace | null;
  /** Augmente quand le dossier ou le mot de passe change : la sauvegarde est à refaire tant que `faite` n'a pas suivi. */
  demande: number;
  faite: number;
}

export const JOURNAL_VIDE: JournalSauvegarde = { verifiee: null, preparee: null, demande: 0, faite: 0 };

export function decrireSauvegarde(j: JournalSauvegarde, revision: number) {
  const { verifiee, preparee } = j;
  return { verifiee, preparee, changements: revision - (verifiee?.revision ?? 0), changementsDepuisPreparation: preparee && revision - preparee.revision, aRefaire: j.demande > j.faite };
}

export interface Resume { entreprise: string | null; clients: number; devis: number; factures: number; avoirs: number; brouillons: number; derniereFacture: string | null; dernierJour: Jour | null }

export function resumer(d: Donnees): Resume {
  const emis = (l: readonly { emission: Emission | null }[]) => l.flatMap(x => (x.emission ? [x.emission.numero] : []));
  const total = d.devis.length + d.factures.length + d.avoirs.length;
  const [devis, factures, avoirs] = [emis(d.devis), emis(d.factures), emis(d.avoirs)];
  return {
    entreprise: d.entreprise?.nom ?? null, clients: d.clients.length, devis: devis.length, factures: factures.length, avoirs: avoirs.length,
    brouillons: total - devis.length - factures.length - avoirs.length,
    derniereFacture: factures.sort(parNumero).at(-1) ?? null, dernierJour: d.derniereEmission,
  };
}
