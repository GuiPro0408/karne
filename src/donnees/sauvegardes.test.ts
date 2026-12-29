import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CLIENT_EXEMPLE, DONNEES_EXEMPLE } from '../domaine/exemple-donnees';
import { creerCle } from './chiffrement';
import { ouvrirDepot, type Depot } from './depot';
import { commeDossier, FauxDossier } from './faux-dossier';
import { ecrireFichier, lireFichier } from './fichier';
import { creerSauvegardes, type Environnement, type Sauvegardes } from './sauvegardes';

const DELAI = 15;
let n = 0; let depot: Depot; let s: Sauvegardes; let dossier: FauxDossier; let heure: Date; let partage: () => Promise<void>;
const attendre = (ms = DELAI * 4) => new Promise(ok => setTimeout(ok, ms));
const env = (): Environnement => ({
  delai: DELAI, maintenant: () => heure, choisirDossier: async () => commeDossier(dossier), peutPartager: () => true, partager: () => partage(),
  telecharger: () => undefined, persister: async () => false, estDurable: async () => false, verrou: (_nom, agir) => agir(),
});
// IndexedDB ne sait pas copier un faux dossier : il reste en mémoire, le vrai est essayé dans Chrome.
function garderEnMemoire(d: Depot): Depot {
  let garde: FileSystemDirectoryHandle | null = null;
  return { ...d,
    lireLocal: (async (c: 'dossier') => (c === 'dossier' ? garde : d.lireLocal(c))) as Depot['lireLocal'],
    changerDossier: async v => { garde = v; await d.changerDossier(null); } };
}
beforeEach(async () => {
  heure = new Date('2027-01-04T06:32:00Z'); dossier = new FauxDossier(); partage = async () => undefined;
  depot = garderEnMemoire(await ouvrirDepot(`sauvegardes-${++n}`));
  s = await creerSauvegardes(depot, env());
  await depot.enregistrerClient(CLIENT_EXEMPLE); await attendre();
});
afterEach(() => { s.arreter(); depot.fermer(); vi.restoreAllMocks(); });
const contenus = async () => Promise.all([...dossier.fichiers.values()].map(t => lireFichier(t, 'motdepasse')));

describe('dossier automatique', () => {
  test('sauvegarde dès le choix du dossier, puis après chaque changement', async () => {
    expect(s.etat()).toMatchObject({ dossier: 'aucun', verifiee: null });
    await s.choisirDossier();
    expect(s.etat()).toMatchObject({ dossier: 'pret', nomDossier: 'Backups', changements: 0, erreur: null, verifiee: { moyen: 'dossier', instant: heure.getTime() } });
    await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c2' }); await attendre();
    expect(s.etat().changements).toBe(0);
    const [seul, ...autres] = await contenus();
    expect(autres).toEqual([]); expect(seul!.donnees.clients).toHaveLength(2);
    expect([...dossier.fichiers.keys()][0]).toMatch(/^karne-[0-9a-f]{8}-2027-01-04\.txt$/);
  });
  test('un nouveau jour écrit un nouveau fichier', async () => {
    await s.choisirDossier(); heure = new Date('2027-01-05T06:00:00Z');
    await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c2' }); await attendre();
    expect((await contenus()).map(c => c.donnees.clients.length)).toEqual([1, 2]);
  });
  test('un changement pendant l’écriture reste à sauvegarder, puis l’est', async () => {
    await s.choisirDossier(); let fois = 0;
    dossier.pendantEcriture = async () => { if (fois++ === 0) await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c3' }); };
    await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c2' });
    await s.sauvegarder(); expect(s.etat().changements).toBe(1);
    await attendre(); expect(s.etat().changements).toBe(0); expect((await contenus())[0]!.donnees.clients).toHaveLength(3);
  });
  test('un fichier du jour relu différent n’est jamais annoncé sauvegardé, et rien n’est nettoyé', async () => {
    await s.choisirDossier(); const { copie } = await depot.lire(); const avant = s.etat().verifiee;
    for (let j = 1; j <= 28; j++) dossier.fichiers.set(`karne-${copie}-2020-01-${String(j).padStart(2, '0')}.txt`, 'x');
    const [nom, contenu] = [...dossier.fichiers][0]!;
    dossier.panne = 'relecture'; await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c2' }); await attendre();
    expect(s.etat()).toMatchObject({ erreur: 'relecture', changements: 1, verifiee: avant }); expect(dossier.fichiers.size).toBe(29);
    expect(dossier.fichiers.get(nom)).toBe(contenu);
    dossier.panne = 'aucune'; await s.sauvegarder();
    expect(s.etat()).toMatchObject({ erreur: null, changements: 0 }); expect(dossier.fichiers.size).toBe(11);
  });
  test.each(['ecriture', 'fermeture', 'plein'] as const)('écriture interrompue (%s) : la version précédente du jour reste intacte', async panne => {
    await s.choisirDossier(); const avant = [...dossier.fichiers]; dossier.panne = panne;
    await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c2' }); await attendre();
    expect([...dossier.fichiers]).toEqual(avant);
    expect(s.etat()).toMatchObject({ erreur: panne === 'plein' ? 'plein' : 'ecriture', changements: 1 });
  });
  test('première écriture interrompue : ne laisse pas de fichier vide', async () => {
    dossier.panne = 'ecriture'; await s.choisirDossier();
    expect(dossier.fichiers.size).toBe(0); expect(s.etat()).toMatchObject({ erreur: 'ecriture', verifiee: null });
  });
  test('panne entre l’épreuve et le premier fichier du jour : pas de fichier du jour vide', async () => {
    dossier.panne = 'ecriture'; dossier.repit = 1; await s.choisirDossier();
    expect([...dossier.fichiers.keys()].filter(n => /\d{4}-\d\d-\d\d/.test(n))).toEqual([]); expect(s.etat()).toMatchObject({ erreur: 'ecriture', verifiee: null });
  });
  test('autorisation retirée : le dit, garde la vraie date, puis rattrape', async () => {
    await s.choisirDossier(); const avant = s.etat().verifiee; dossier.permission = 'prompt'; heure = new Date('2027-01-04T07:00:00Z');
    await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c2' }); await attendre();
    expect(s.etat()).toMatchObject({ dossier: 'a_autoriser', changements: 1, verifiee: avant });
    dossier.permission = 'granted'; await s.redonnerAcces();
    expect(s.etat()).toMatchObject({ dossier: 'pret', changements: 0, verifiee: { instant: heure.getTime() } });
  });
  test('dossier supprimé ou débranché', async () => {
    await s.choisirDossier(); dossier.panne = 'absent';
    await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c2' }); await attendre();
    expect(s.etat()).toMatchObject({ dossier: 'introuvable', changements: 1 });
  });
  test('choix du dossier abandonné : rien ne change', async () => {
    s.arreter(); s = await creerSauvegardes(depot, { ...env(), choisirDossier: async () => { throw new DOMException('fermé', 'AbortError'); } });
    await s.choisirDossier(); expect(s.etat()).toMatchObject({ dossier: 'aucun', erreur: null });
  });
  test('navigateur sans dossier : le dit', async () => {
    s.arreter(); const { choisirDossier: _, ...sans } = env(); s = await creerSauvegardes(depot, sans);
    expect(s.etat().dossier).toBe('non_pris_en_charge');
  });
});

describe('partage et téléchargement', () => {
  test('annonce un fichier préparé, jamais une sauvegarde', async () => {
    expect(await s.remettre(await s.preparer(), 'partage')).toBe('remis');
    expect(s.etat()).toMatchObject({ verifiee: null, preparee: { moyen: 'partage' }, changementsDepuisPreparation: 0, changements: 1 });
  });
  test('partage fermé par l’utilisateur : rien n’est annoncé', async () => {
    partage = async () => { throw new DOMException('fermé', 'AbortError'); };
    expect(await s.remettre(await s.preparer(), 'partage')).toBe('annule'); expect(s.etat().preparee).toBeNull();
  });
  test('partage refusé par le navigateur : le dit', async () => {
    partage = async () => { throw new DOMException('non', 'NotAllowedError'); };
    expect(await s.remettre(await s.preparer(), 'partage')).toBe('impossible'); expect(s.etat().preparee).toBeNull();
  });
  test('un changement fait après la préparation reste compté', async () => {
    const p = await s.preparer(); await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c2' });
    await s.remettre(p, 'telechargement'); expect(s.etat().changementsDepuisPreparation).toBe(1);
  });
  test('le fichier se relit', async () => {
    const { fichier } = await s.preparer(); expect(fichier.name).toMatch(/-2027-01-04-1032\.txt$/); expect(fichier.type).toBe('text/plain');
    expect((await lireFichier(await fichier.text())).donnees).toEqual((await depot.lire()).donnees);
  });
});

describe('mot de passe', () => {
  test('posé pendant une panne, il s’applique après un rechargement', async () => {
    await s.choisirDossier(); dossier.panne = 'ecriture'; await s.protegerPar('motdepasse');
    expect(s.etat()).toMatchObject({ protege: true, erreur: 'ecriture', changements: 0, aRefaire: true });
    dossier.panne = 'aucune'; s.arreter(); s = await creerSauvegardes(depot, env()); await attendre();
    expect((await contenus())[0]!.chiffre).toBe(true); expect(s.etat().aRefaire).toBe(false);
  });
  test('changer de mot de passe change la signature, pour refaire le fichier à partager', async () => {
    await s.protegerPar('motdepasse'); const avant = s.etat().signature; await s.protegerPar('un-autre-mot');
    expect(s.etat().signature).not.toBe(avant);
  });
  test('changé pendant une écriture, il reste à appliquer', async () => {
    await s.choisirDossier(); let fois = 0; const cle = await creerCle('motdepasse');
    dossier.pendantEcriture = async () => { if (fois++ === 0) await depot.changerCle(cle); };
    await s.sauvegarder(); await attendre(); expect((await contenus())[0]!.chiffre).toBe(true);
  });
  test('refait la sauvegarde sans attendre un changement, puis revient en clair', async () => {
    await s.choisirDossier(); await s.protegerPar('motdepasse');
    expect(s.etat().protege).toBe(true); expect((await contenus())[0]!.chiffre).toBe(true);
    await s.retirerMotDePasse(); expect(s.etat().protege).toBe(false); expect((await contenus())[0]!.chiffre).toBe(false);
  });
});

describe('import', () => {
  const texte = (origine = 'autre') => ecrireFichier(DONNEES_EXEMPLE, { creeLe: heure.toISOString(), origine, copie: 'zzzzzzzz', revision: 40 }, null);
  test('examiner ne change rien et montre les deux jeux de données', async () => {
    const avant = await depot.lire(); const e = await s.examiner(await texte());
    expect(e.memeOrigine).toBe(false); expect(e.actuel.clients).toBe(1); expect(e.fichier).toMatchObject({ factures: 1, derniereFacture: 'F-2027-001' });
    expect(await depot.lire()).toEqual(avant);
  });
  test('un fichier abîmé laisse tout intact', async () => {
    const avant = await depot.lire(); await expect(s.examiner((await texte()).slice(0, 500))).rejects.toMatchObject({ code: 'abimee' });
    expect(await depot.lire()).toEqual(avant);
  });
  test('restaurer écrit un nouveau fichier et n’écrase pas celui d’avant', async () => {
    await s.choisirDossier(); const [nom, avant] = [...dossier.fichiers][0]!;
    await s.importer(await s.examiner(await texte()), []); await attendre();
    expect(dossier.fichiers.get(nom)).toBe(avant); expect(dossier.fichiers.size).toBe(2);
    expect((await contenus())[1]!.donnees).toEqual(DONNEES_EXEMPLE);
    expect(s.etat()).toMatchObject({ importAnnulable: true, changements: 0 });
    await s.annulerImport(); expect((await depot.lire()).donnees.factures).toEqual([]);
  });
  test('une sauvegarde en cours pendant l’import ne marque pas les données importées comme sauvegardées', async () => {
    await s.choisirDossier(); const examen = await s.examiner(await texte()); let fois = 0;
    dossier.pendantEcriture = async () => { if (fois++ === 0) await depot.remplacerTout(examen.donnees, examen.entete, []); };
    await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c2' }); await s.sauvegarder();
    expect(s.etat().verifiee).toBeNull();
  });
});

test('un nouveau dossier dont la première écriture échoue n’est pas à jour, même après un rechargement', async () => {
  await s.choisirDossier(); dossier = new FauxDossier(); dossier.panne = 'ecriture'; await s.choisirDossier(); s.arreter();
  s = await creerSauvegardes(depot, { ...env(), delai: 60_000 }); expect(s.etat()).toMatchObject({ aRefaire: true, changements: 0 });
});

test('des données que Karne ne saurait pas restaurer ne sont jamais annoncées sauvegardées', async () => {
  const vrai = depot.lire; const casse = structuredClone(DONNEES_EXEMPLE); casse.factures[0]!.emission!.totaux.total = 1;
  s.arreter(); s = await creerSauvegardes({ ...depot, lire: async () => ({ ...(await vrai()), donnees: casse }) }, env());
  await s.choisirDossier(); expect(s.etat()).toMatchObject({ erreur: 'incoherente', verifiee: null }); expect(dossier.fichiers.size).toBe(1);
});

test('dit dès l’ouverture que le navigateur n’a rien promis', () => expect(s.etat().durable).toBe(false));

test('signale quand le navigateur refuse de garder les données durablement', async () => {
  await s.demanderDurabilite(); expect(s.etat().durable).toBe(false);
});
