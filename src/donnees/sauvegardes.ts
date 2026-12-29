import { jourAMaurice } from '../domaine/dates';
import type { Donnees } from '../domaine/modele';
import { controlerDonnees, decrireSauvegarde, ErreurSauvegarde, fichiersASupprimer, JOURNAL_VIDE, nomDuJour, nomEpreuve, nomPrepare, resumer, type Resume } from '../domaine/sauvegarde';
import { creerCle, enBase64 } from './chiffrement';
import type { Depot, Instantane } from './depot';
import { dossier as ouvrirDossier, telecharger, type DestinationRelisible, type Remise } from './destinations';
import { ecrireFichier, lireFichier, type Entete } from './fichier';

/** Ce que le navigateur fournit. Remplaçable dans les tests. */
export interface Environnement {
  delai: number;
  maintenant(): Date;
  /** Absent si le navigateur ne sait pas écrire dans un dossier. */
  choisirDossier?: () => Promise<FileSystemDirectoryHandle>;
  peutPartager(f: File): boolean;
  partager(f: File): Promise<void>;
  telecharger(f: File): void;
  persister(): Promise<boolean>;
  estDurable(): Promise<boolean>;
  verrou<T>(nom: string, agir: () => Promise<T>): Promise<T>;
}

export type EtatDossier = 'non_pris_en_charge' | 'aucun' | 'pret' | 'a_autoriser' | 'introuvable';
export type ErreurEcriture = 'relecture' | 'ecriture' | 'plein' | 'incoherente';

export type EtatSauvegarde = ReturnType<typeof decrireSauvegarde> & {
  dossier: EtatDossier;
  nomDossier: string | null;
  enCours: boolean;
  erreur: ErreurEcriture | null;
  protege: boolean;
  /** Le navigateur a-t-il promis de garder les données ? */
  durable: boolean;
  /** Change dès que le fichier à partager serait différent : données, copie ou mot de passe. */
  signature: string;
  importAnnulable: boolean;
};

export interface FichierPret { fichier: File; revision: number; copie: string; partageable: boolean }
export interface Examen { donnees: Donnees; entete: Entete; chiffre: boolean; memeOrigine: boolean; actuel: Resume; fichier: Resume }

class RelectureDifferente extends Error {}

type AvecDossier = Window & { showDirectoryPicker?: (o: object) => Promise<FileSystemDirectoryHandle> };

export function environnementNavigateur(): Environnement {
  const w = window as AvecDossier;
  return {
    delai: 2000,
    maintenant: () => new Date(),
    ...(w.showDirectoryPicker ? { choisirDossier: () => w.showDirectoryPicker!({ id: 'karne', mode: 'readwrite', startIn: 'documents' }) } : {}),
    peutPartager: f => navigator.canShare?.({ files: [f] }) ?? false,
    partager: f => navigator.share({ files: [f] }),
    telecharger,
    persister: async () => (await navigator.storage?.persist?.()) ?? false,
    estDurable: async () => (await navigator.storage?.persisted?.()) ?? false,
    verrou: (nom, agir) => (navigator.locks ? (navigator.locks.request(nom, agir) as ReturnType<typeof agir>) : agir()),
  };
}

export type Sauvegardes = Awaited<ReturnType<typeof creerSauvegardes>>;

export async function creerSauvegardes(depot: Depot, env: Environnement) {
  const observateurs = new Set<() => void>();
  let etat: EtatSauvegarde = { ...decrireSauvegarde(JOURNAL_VIDE, 0), dossier: 'aucun', nomDossier: null, enCours: false, erreur: null, protege: false, durable: false, importAnnulable: false, signature: '' };
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  let arrete = false;

  const poser = (plus: Partial<EtatSauvegarde>) => { etat = { ...etat, ...plus }; observateurs.forEach(o => o()); };

  async function destination(): Promise<{ acces: EtatDossier; nom: string | null; cible: DestinationRelisible | null }> {
    if (!env.choisirDossier) return { acces: 'non_pris_en_charge', nom: null, cible: null };
    const poignee = await depot.lireLocal('dossier');
    if (!poignee) return { acces: 'aucun', nom: null, cible: null };
    const cible = ouvrirDossier(poignee);
    return { acces: await cible.acces(), nom: poignee.name, cible };
  }

  // L'une après l'autre : une lecture lente ne doit pas remettre un état dépassé.
  let file: Promise<void> = Promise.resolve();
  const actualiser = (): Promise<void> => (file = file.catch(() => undefined).then(relire));

  async function relire(): Promise<void> {
    if (!depot.estOuvert()) return;
    const [{ revision, copie }, journal, cle, { acces, nom }, importAnnulable, durable] = await Promise.all([depot.lire(), depot.lireLocal('journal'), depot.lireLocal('cle'), destination(), depot.importAnnulable(), env.estDurable()]);
    if (arrete) return;
    poser({ ...decrireSauvegarde(journal ?? JOURNAL_VIDE, revision), dossier: acces, nomDossier: nom, protege: cle !== null, importAnnulable, durable, signature: [copie, revision, cle ? enBase64(cle.sel) : ''].join() });
  }

  async function rediger(i: Instantane): Promise<string> {
    return ecrireFichier(i.donnees, { creeLe: env.maintenant().toISOString(), origine: i.origine, copie: i.copie, revision: i.revision }, await depot.lireLocal('cle'));
  }

  async function ecrireEtVerifier(cible: DestinationRelisible, forcer: boolean): Promise<void> {
    // Le carnet d'abord : un mot de passe changé pendant l'écriture laisse une demande plus récente.
    const journal = (await depot.lireLocal('journal')) ?? JOURNAL_VIDE;
    const instantane = await depot.lire();
    // Un autre onglet vient peut-être de le faire.
    if (!forcer && journal.verifiee?.revision === instantane.revision && journal.demande === journal.faite) return;
    const instant = env.maintenant();
    const jour = jourAMaurice(instant);
    const texte = await rediger(instantane);
    const ecrireEtRelire = async (nom: string) => {
      await cible.ecrire(nom, texte);
      if ((await cible.lire(nom).catch(() => null)) !== texte) throw new RelectureDifferente();
    };
    // Une épreuve d'abord : si le disque abîme ce qu'on lui confie, le fichier du jour reste celui d'avant.
    const epreuve = nomEpreuve(instantane.copie);
    try { await ecrireEtRelire(epreuve); } catch (e) { await cible.supprimer(epreuve).catch(() => undefined); throw e; }
    await ecrireEtRelire(nomDuJour(instantane.copie, jour));
    await cible.supprimer(epreuve).catch(() => undefined);
    // Écrit quoi qu'il arrive, mais annoncé seulement si Karne saurait le restaurer.
    controlerDonnees(instantane.donnees);
    await depot.noterSauvegarde('verifiee', { instant: instant.getTime(), revision: instantane.revision, moyen: 'dossier' }, instantane.copie, journal.demande);
    // Le ménage vient en dernier, et son échec ne retire rien à la sauvegarde.
    try { for (const n of fichiersASupprimer(await cible.lister(), instantane.copie, jour)) await cible.supprimer(n); } catch { /* la prochaine fois */ }
  }

  async function sauvegarder(forcer = false): Promise<void> {
    clearTimeout(minuterie);
    await env.verrou('karne-sauvegarde', async () => {
      const { acces, cible } = await destination();
      if (acces !== 'pret' || !cible) return;
      poser({ enCours: true });
      try {
        await ecrireEtVerifier(cible, forcer);
        poser({ enCours: false, erreur: null });
      } catch (e) {
        const plein = e instanceof Error && e.name === 'QuotaExceededError';
        poser({ enCours: false, erreur: e instanceof RelectureDifferente ? 'relecture' : e instanceof ErreurSauvegarde ? 'incoherente' : plein ? 'plein' : 'ecriture' });
      }
    });
    await actualiser();
  }

  function programmer(): void {
    clearTimeout(minuterie);
    if (!arrete && etat.dossier === 'pret' && (etat.changements > 0 || etat.aRefaire)) minuterie = setTimeout(() => void sauvegarder(), env.delai);
  }

  const cesserObservation = depot.observer(() => { void actualiser().then(programmer); });
  await actualiser();
  programmer();

  return {
    etat: () => etat,
    observer(f: () => void) { observateurs.add(f); return () => { observateurs.delete(f); }; },
    arreter() { arrete = true; clearTimeout(minuterie); cesserObservation(); observateurs.clear(); },
    actualiser,
    sauvegarder: () => sauvegarder(true),
    /** Avant de quitter la page : n'attend pas le délai habituel. */
    async rattraper(): Promise<void> { if (etat.changements > 0 || etat.aRefaire) await sauvegarder(); },

    async choisirDossier(): Promise<void> {
      let poignee: FileSystemDirectoryHandle;
      try { poignee = await env.choisirDossier!(); } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        throw e;
      }
      await depot.changerDossier(poignee);
      await sauvegarder(true);
    },
    async redonnerAcces(): Promise<void> {
      const { cible } = await destination();
      await cible?.demanderAcces();
      await sauvegarder(true);
    },
    async oublierDossier(): Promise<void> { await depot.changerDossier(null); await actualiser(); poser({ erreur: null }); },

    /** À faire avant le geste : le navigateur n'ouvre le partage que juste après un appui. */
    async preparer(): Promise<FichierPret> {
      const i = await depot.lire();
      const fichier = new File([await rediger(i)], nomPrepare(i.copie, env.maintenant()), { type: 'text/plain' });
      return { fichier, revision: i.revision, copie: i.copie, partageable: env.peutPartager(fichier) };
    },
    async remettre(p: FichierPret, moyen: Remise): Promise<'remis' | 'annule' | 'impossible'> {
      if (moyen === 'telechargement') env.telecharger(p.fichier);
      else try { await env.partager(p.fichier); } catch (e) { return e instanceof DOMException && e.name === 'AbortError' ? 'annule' : 'impossible'; }
      await depot.noterSauvegarde('preparee', { instant: env.maintenant().getTime(), revision: p.revision, moyen }, p.copie);
      await actualiser();
      return 'remis';
    },

    async protegerPar(motDePasse: string): Promise<void> { await depot.changerCle(await creerCle(motDePasse)); await sauvegarder(true); },
    async retirerMotDePasse(): Promise<void> { await depot.changerCle(null); await sauvegarder(true); },

    /** Lit et contrôle le fichier sans toucher aux données. */
    async examiner(texte: string, motDePasse = ''): Promise<Examen> {
      const { donnees, entete, chiffre } = await lireFichier(texte, motDePasse);
      const actuel = await depot.lire();
      return { donnees, entete, chiffre, memeOrigine: entete.origine === actuel.origine, actuel: resumer(actuel.donnees), fichier: resumer(donnees) };
    },
    async importer(e: Examen, numeros: readonly string[]): Promise<void> { await depot.remplacerTout(e.donnees, e.entete, numeros); await sauvegarder(true); },
    async annulerImport(): Promise<void> { await depot.annulerImport(); await sauvegarder(true); },

    async demanderDurabilite(): Promise<void> { await env.persister(); await actualiser(); },
  };
}
