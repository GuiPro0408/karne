import { describe, expect, test } from 'vitest';
import { avancerCompteurs, controlerDonnees, decrireSauvegarde, ErreurSauvegarde, fichiersASupprimer, fusionnerCompteurs, migrer, nomDuJour, nomPrepare, resumer, type JournalSauvegarde } from './sauvegarde';
import { DONNEES_EXEMPLE } from './exemple-donnees';
import { calculerAvoir } from './avoirs';
import { DONNEES_VIDES, type Donnees } from './modele';

const copie = () => structuredClone(DONNEES_EXEMPLE);
const code = (f: () => unknown) => { try { f(); return null; } catch (e) { return e instanceof ErreurSauvegarde ? e.code : e; } };

describe('controlerDonnees', () => {
  test('accepte des données complètes, ou vides, sans rien changer', () => {
    expect(controlerDonnees(copie())).toEqual(DONNEES_EXEMPLE);
    expect(controlerDonnees(structuredClone(DONNEES_VIDES))).toEqual(DONNEES_VIDES);
  });
  const abimer: [string, (d: Donnees) => unknown][] = [
    ['champ inconnu', d => { Object.assign(d.clients[0]!, { surprise: 1 }); }],
    ['champ manquant', d => { delete (d as Partial<Donnees>).clients; }],
    ['texte à la place d’un nombre', d => { (d.prestations[0] as { prixUnitaire: unknown }).prixUnitaire = '450'; }],
    ['montant à virgule', d => { d.prestations[0]!.prixUnitaire = 450.5; }],
    ['montant négatif', d => { d.prestations[0]!.prixUnitaire = -1; }],
    ['date impossible', d => { d.factures[0]!.echeance = '2027-02-30'; }],
    ['état inconnu', d => { (d.devis[0] as { etat: string }).etat = 'perdu'; }],
    ['identifiant en double', d => d.clients.push({ ...d.clients[0]! })],
    ['numéro en double', d => d.factures.push({ ...structuredClone(d.factures[0]!), id: 'f9' })],
    ['numéro d’une autre série', d => { d.factures[0]!.emission!.numero = 'D-2027-009'; }],
    ['numéro d’une autre année que la date', d => { d.factures[0]!.emission!.jour = '2026-12-31'; }],
    ['compteur en retard sur les numéros', d => { d.compteurs = { ...d.compteurs, 'F-2027': 0 }; }],
    ['compteur au nom inconnu', d => { d.compteurs = { ...d.compteurs, zzz: 3 }; }],
    ['total modifié', d => { d.factures[0]!.emission!.totaux.total -= 100; }],
    ['prix d’une facture émise modifié', d => { d.factures[0]!.lignes[0]!.prixUnitaire += 1; }],
    ['avoir sans facture', d => { d.avoirs[0]!.factureId = 'zzz'; }],
    ['avoir plus grand que la facture', d => { d.avoirs[0]!.quantites = [0, 0, 12001, 0]; }],
    ['paiement sans facture', d => { d.mouvements[0]!.factureId = 'zzz'; }],
    ['paiement sur un brouillon', d => { d.mouvements[0]!.factureId = 'f2'; }],
    ['annulation d’un paiement inconnu', d => { (d.mouvements[2] as { cible: string }).cible = 'zzz'; }],
    ['facture liée à un devis absent', d => { d.factures[0]!.devisId = 'zzz'; }],
    ['devis envoyé sans numéro', d => { d.devis[0]!.emission = null; }],
    ['logo absent', d => { d.images = []; }],
    ['brouillon d’un client absent', d => { d.factures[1]!.clientId = 'zzz'; }],
    ['image qui n’en est pas une', d => { (d.images[0] as { type: string }).type = 'text/html'; }],
  ];
  test.each(abimer)('refuse : %s', (_, f) => { const d = copie(); f(d); expect(code(() => controlerDonnees(d))).toBe('incoherente'); });
  test('accepte des avoirs émis de part et d’autre d’une correction d’horloge', () => {
    const d = copie(); const f = d.factures[0]!; const e = f.emission!;
    f.lignes = [{ designation: 'x', quantite: 2000, unite: 'u', prixUnitaire: 1237, soumiseTva: true }]; f.remise = { type: 'aucune' };
    const c = { lignes: f.lignes, remise: f.remise, tva: { taux: 1500 } };
    e.totaux = calculerAvoir(c, [], [2000]); d.mouvements = [];
    const avoir = (id: string, numero: string, jour: string, ordre: number, avant: number[][]) => ({ id, factureId: 'f1', quantites: [1000], motif: '', emission: { ...e, numero, jour, ordre, totaux: calculerAvoir(c, avant, [1000]) } });
    d.avoirs = [avoir('a1', 'A-2027-001', '2027-01-10', 5, []), avoir('a2', 'A-2026-001', '2026-12-30', 6, [[1000]])];
    d.compteurs = { ...d.compteurs, 'A-2026': 1 };
    expect(d.avoirs[0]!.emission!.totaux.total).not.toBe(d.avoirs[1]!.emission!.totaux.total);
    expect(controlerDonnees(d)).toEqual(d);
  });
  test('refuse autre chose qu’un objet', () => { for (const x of [null, [], 'a', 3]) expect(code(() => controlerDonnees(x))).toBe('incoherente'); });
});

describe('migrer', () => {
  const etapes = { 1: (d: unknown) => ({ ...(d as object), deux: true }), 2: (d: unknown) => ({ ...(d as object), trois: true }) };
  test('applique chaque conversion dans l’ordre', () => expect(migrer({ un: true }, 1, etapes, 3)).toEqual({ un: true, deux: true, trois: true }));
  test('ne touche pas à la version courante', () => expect(migrer({ un: true }, 3, etapes, 3)).toEqual({ un: true }));
  test('refuse une version plus récente ou inconnue', () => {
    expect(code(() => migrer({}, 4, etapes, 3))).toBe('version_trop_recente');
    expect(code(() => migrer({}, 0, etapes, 3))).toBe('incoherente');
    expect(code(() => migrer({}, 1.5, etapes, 3))).toBe('incoherente');
  });
});

describe('compteurs après une restauration', () => {
  test('garde toujours le plus haut', () => expect(fusionnerCompteurs({ 'F-2027': 5, 'D-2027': 2 }, { 'F-2027': 3, 'A-2027': 1 })).toEqual({ 'F-2027': 5, 'D-2027': 2, 'A-2027': 1 }));
  test('repart après le dernier numéro indiqué, sans jamais reculer', () => {
    expect(avancerCompteurs({ 'F-2027': 3 }, ['F-2027-007', 'D-2027-002'])).toEqual({ 'F-2027': 7, 'D-2027': 2 });
    expect(avancerCompteurs({ 'F-2027': 3 }, ['F-2027-001'])).toEqual({ 'F-2027': 3 });
    expect(() => avancerCompteurs({}, ['n’importe quoi'])).toThrow(RangeError);
  });
});

describe('fichiers du dossier', () => {
  test('noms', () => {
    expect(nomDuJour('ab12cd34', '2027-01-04')).toBe('karne-ab12cd34-2027-01-04.txt');
    expect(nomPrepare('ab12cd34', new Date('2027-01-04T06:32:00Z'))).toBe('karne-ab12cd34-2027-01-04-1032.txt');
  });
  test('garde les 10 derniers fichiers et le premier de chacun des 12 derniers mois', () => {
    const jours: string[] = [];
    for (let m = 1; m <= 12; m++) for (const j of ['03', '15', '28']) jours.push(`2026-${String(m).padStart(2, '0')}-${j}`);
    for (const j of ['02', '03', '04']) jours.push(`2027-01-${j}`);
    const noms = jours.map(j => nomDuJour('ab12cd34', j));
    const restent = noms.filter(n => !fichiersASupprimer(noms, 'ab12cd34', '2027-01-04').includes(n)).map(n => n.slice(15, 25));
    expect(restent).toEqual(['2026-02-03', '2026-03-03', '2026-04-03', '2026-05-03', '2026-06-03', '2026-07-03', '2026-08-03', '2026-09-03', '2026-10-03', '2026-10-28', '2026-11-03', '2026-11-15', '2026-11-28', '2026-12-03', '2026-12-15', '2026-12-28', '2027-01-02', '2027-01-03', '2027-01-04']);
  });
  test('des fichiers datés du futur, après une horloge en avance, ne font pas supprimer celui du jour', () => {
    const noms = ['2027-01-02', '2027-01-04', ...Array.from({ length: 12 }, (_, i) => `2028-05-${String(i + 1).padStart(2, '0')}`)].map(j => nomDuJour('ab12cd34', j));
    expect(fichiersASupprimer(noms, 'ab12cd34', '2027-01-04')).toEqual([]);
  });
  test('ne touche ni aux autres copies, ni aux autres fichiers', () => {
    const autres = Array.from({ length: 40 }, (_, i) => nomDuJour('ffffffff', `2020-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`));
    expect(fichiersASupprimer([...autres, 'photo.jpg', 'karne-ab12cd34-notes.txt', 'karne-ab12cd34-2020-01-01-1032.txt'], 'ab12cd34', '2027-01-04')).toEqual([]);
  });
});

describe('decrireSauvegarde', () => {
  const verifiee = { instant: 1000, revision: 5, moyen: 'dossier' as const };
  const vide: JournalSauvegarde = { verifiee: null, preparee: null, demande: 0, faite: 0 };
  test('jamais sauvegardé : tous les changements comptent', () => expect(decrireSauvegarde(vide, 4)).toEqual({ verifiee: null, preparee: null, changements: 4, changementsDepuisPreparation: null, aRefaire: false }));
  test('compte les changements depuis la sauvegarde vérifiée', () => expect(decrireSauvegarde({ ...vide, verifiee }, 8).changements).toBe(3));
  test('un fichier préparé ne remet jamais ce compte à zéro', () => {
    const d = decrireSauvegarde({ ...vide, verifiee, preparee: { instant: 2000, revision: 8, moyen: 'partage' } }, 9);
    expect([d.changements, d.changementsDepuisPreparation]).toEqual([4, 1]);
  });
});

test('resumer : ce que l’import va remplacer', () => {
  expect(resumer(DONNEES_EXEMPLE)).toEqual({ entreprise: 'Atelier Zetwal', clients: 1, devis: 1, factures: 1, avoirs: 1, brouillons: 1, derniereFacture: 'F-2027-001', dernierJour: '2027-01-10' });
  expect(resumer(DONNEES_VIDES)).toEqual({ entreprise: null, clients: 0, devis: 0, factures: 0, avoirs: 0, brouillons: 0, derniereFacture: null, dernierJour: null });
});
