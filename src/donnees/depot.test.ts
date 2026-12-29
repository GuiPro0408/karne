import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CLIENT_EXEMPLE, DONNEES_EXEMPLE, ENTREPRISE_EXEMPLE } from '../domaine/exemple-donnees';
import { LIGNES_EXEMPLE } from '../domaine/exemple';
import { DONNEES_VIDES, type Avoir, type Devis, type Facture } from '../domaine/modele';
import { controlerDonnees } from '../domaine/sauvegarde';
import { ErreurDonnees, ouvrirDepot, type Depot } from './depot';

const JOUR = '2027-01-04';
const code = async (p: Promise<unknown>) => p.then(() => null, e => (e instanceof ErreurDonnees ? e.code : e));
const facture = (id: string, plus: Partial<Facture> = {}): Facture => ({ id, clientId: 'c1', lignes: structuredClone(LIGNES_EXEMPLE), remise: { type: 'pourcentage', valeur: 500 }, acompte: { type: 'aucune' }, note: '', langue: 'en', emission: null, echeance: '2027-02-03', devisId: null, ...plus });
const devis = (id: string, plus: Partial<Devis> = {}): Devis => { const { echeance: _e, devisId: _d, ...corps } = facture(id); return { ...corps, etat: 'brouillon', validite: '2027-02-03', remplace: null, remplacePar: null, ...plus }; };
const avoir = (id: string, quantites: number[], factureId = 'f1'): Avoir => ({ id, factureId, quantites, motif: '', emission: null });

let n = 0; let nom: string; let depot: Depot; const ouverts: Depot[] = [];
const ouvrir = async () => { const d = await ouvrirDepot(nom); ouverts.push(d); return d; };
beforeEach(async () => {
  nom = `essai-${++n}`; depot = await ouvrir();
  await depot.enregistrerEntreprise({ ...ENTREPRISE_EXEMPLE, logo: null });
  await depot.enregistrerClient(CLIENT_EXEMPLE);
});
afterEach(() => { vi.restoreAllMocks(); ouverts.splice(0).forEach(d => d.fermer()); });
const lire = async () => (await depot.lire()).donnees;

describe('changements', () => {
  test('chaque écriture compte pour un, une écriture refusée pour rien', async () => {
    const { revision } = await depot.lire();
    await depot.enregistrerBrouillon('factures', facture('f1'));
    await code(depot.supprimerBrouillon('factures', 'absente'));
    expect((await depot.lire()).revision).toBe(revision + 1);
  });
  test('l’identité de la base ne change pas d’une ouverture à l’autre', async () => {
    const autre = await ouvrir(); const [a, b] = [await depot.lire(), await autre.lire()];
    expect([b.origine, b.copie]).toEqual([a.origine, a.copie]);
    expect(a.copie).toMatch(/^[0-9a-f]{8}$/);
  });
  test('un autre onglet est prévenu', async () => {
    const autre = await ouvrir(); const vu = new Promise<void>(ok => autre.observer(ok));
    await depot.enregistrerBrouillon('factures', facture('f1'));
    await vu;
  });
});

describe('émission', () => {
  test('attribue le numéro et fige une copie complète', async () => {
    await depot.enregistrerBrouillon('factures', facture('f1'));
    expect(await depot.emettre('factures', 'f1', JOUR)).toBe('F-2027-001');
    await depot.enregistrerClient({ ...CLIENT_EXEMPLE, nom: 'Autre nom' });
    await depot.enregistrerEntreprise({ ...ENTREPRISE_EXEMPLE, logo: null, nom: 'Autre atelier', tva: { taux: 2000, numero: 'x' } });
    const d = await lire(); const e = d.factures[0]!.emission!;
    expect([e.numero, e.jour, e.client.nom, e.entreprise.nom, e.totaux.total]).toEqual(['F-2027-001', JOUR, 'Pension Lakaz Lapli', 'Atelier Zetwal', 4863373]);
    expect(d.derniereEmission).toBe(JOUR);
    expect(() => controlerDonnees(d)).not.toThrow();
  });
  test('deux onglets qui émettent en même temps ne créent ni doublon ni trou', async () => {
    const autre = await ouvrir();
    for (let i = 0; i < 20; i++) await depot.enregistrerBrouillon('factures', facture(`f${i}`));
    const numeros = await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? autre : depot).emettre('factures', `f${i}`, JOUR)));
    expect(numeros.sort()).toEqual(Array.from({ length: 20 }, (_, i) => `F-2027-${String(i + 1).padStart(3, '0')}`));
  });
  test('la même facture émise deux fois en même temps ne reçoit qu’un numéro', async () => {
    const autre = await ouvrir(); await depot.enregistrerBrouillon('factures', facture('f1'));
    const r = await Promise.all([code(depot.emettre('factures', 'f1', JOUR)), code(autre.emettre('factures', 'f1', JOUR))]);
    expect(r.sort()).toEqual(['document_emis', null].sort());
    expect((await lire()).compteurs).toEqual({ 'F-2027': 1 });
  });
  test('un devis envoyé ne s’envoie pas une deuxième fois', async () => {
    await depot.enregistrerBrouillon('devis', devis('d1')); await depot.emettre('devis', 'd1', JOUR);
    expect(await code(depot.emettre('devis', 'd1', JOUR))).toBe('document_emis'); expect((await lire()).compteurs).toEqual({ 'D-2027': 1 });
  });
  test('un document incomplet est refusé sans consommer de numéro', async () => {
    await depot.enregistrerBrouillon('factures', facture('f1', { lignes: [] }));
    await expect(depot.emettre('factures', 'f1', JOUR)).rejects.toMatchObject({ code: 'incomplet', manques: ['lignes'] });
    expect((await lire()).compteurs).toEqual({});
  });
  test('une date reculée ne fait pas reculer la dernière émission', async () => {
    await depot.enregistrerBrouillon('factures', facture('f1')); await depot.enregistrerBrouillon('factures', facture('f2'));
    await depot.emettre('factures', 'f1', JOUR); await depot.emettre('factures', 'f2', '2027-01-02');
    expect((await lire()).derniereEmission).toBe(JOUR);
  });
  test('un devis envoyé remplace l’ancien ; pas si l’ancien a été accepté', async () => {
    await depot.enregistrerBrouillon('devis', devis('d1')); await depot.emettre('devis', 'd1', JOUR);
    await depot.enregistrerBrouillon('devis', devis('d2', { remplace: 'd1' }));
    expect(await depot.emettre('devis', 'd2', JOUR)).toBe('D-2027-002');
    expect((await lire()).devis.map(d => [d.id, d.etat, d.remplacePar])).toEqual([['d1', 'refuse', 'D-2027-002'], ['d2', 'envoye', null]]);
    await depot.enregistrerBrouillon('devis', devis('d3', { remplace: 'd1' }));
    expect(await code(depot.emettre('devis', 'd3', JOUR))).toBe('ancien_devis_ferme');
  });
  test('un avoir se calcule après les précédents et ne dépasse pas la facture', async () => {
    await depot.enregistrerBrouillon('factures', facture('f1')); await depot.emettre('factures', 'f1', JOUR);
    for (const [id, q] of [['a1', [0, 0, 2000, 0]], ['a2', [0, 0, 1000, 1000]], ['a3', [0, 0, 9001, 0]]] as const) await depot.enregistrerBrouillon('avoirs', avoir(id, [...q]));
    expect([await depot.emettre('avoirs', 'a1', JOUR), await depot.emettre('avoirs', 'a2', JOUR)]).toEqual(['A-2027-001', 'A-2027-002']);
    expect(await code(depot.emettre('avoirs', 'a3', JOUR))).toBe('avoir_trop_grand');
    expect(() => controlerDonnees({ ...DONNEES_VIDES })).not.toThrow();
    controlerDonnees(await lire());
  });
});

describe('une facture émise ne bouge plus', () => {
  beforeEach(async () => { await depot.enregistrerBrouillon('factures', facture('f1')); await depot.emettre('factures', 'f1', JOUR); });
  test('ni modifiée, ni supprimée, ni remise en brouillon', async () => {
    const avant = await depot.lire();
    expect(await code(depot.enregistrerBrouillon('factures', facture('f1', { note: 'changé' })))).toBe('document_emis');
    expect(await code(depot.supprimerBrouillon('factures', 'f1'))).toBe('document_emis');
    expect(await depot.lire()).toEqual(avant);
  });
  test('un brouillon qui prétend avoir un numéro est refusé', async () => {
    const emise = (await lire()).factures[0]!;
    expect(await code(depot.enregistrerBrouillon('factures', { ...emise, id: 'f2' }))).toBe('document_emis');
  });
  test('un paiement s’ajoute à côté, dans la limite du reste', async () => {
    const p = (id: string, montant: number) => depot.ajouterMouvement({ id, sens: 'paiement', montant, factureId: 'f1', jour: JOUR, moyen: 'virement', note: '' });
    const avant = (await lire()).factures;
    await p('m1', 4863000);
    await expect(p('m2', 374)).rejects.toMatchObject({ code: 'mouvement_refuse', refus: 'depasse_le_reste' });
    await p('m3', 373);
    expect((await lire()).factures).toEqual(avant);
    expect((await lire()).mouvements.map(m => m.id)).toEqual(['m1', 'm3']);
  });
  test('deux paiements du solde en même temps : un seul passe', async () => {
    const autre = await ouvrir();
    const p = (d: Depot, id: string) => code(d.ajouterMouvement({ id, sens: 'paiement', montant: 4863373, factureId: 'f1', jour: JOUR, moyen: 'virement', note: '' }));
    expect((await Promise.all([p(depot, 'm1'), p(autre, 'm2')])).filter(r => r === null)).toHaveLength(1);
  });
});

describe('rien n’entre dans la base qu’une sauvegarde refuserait', () => {
  test('un brouillon dont le client vient d’être supprimé dans un autre onglet', async () => {
    const autre = await ouvrir(); await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c2' }); await autre.retirerClient('c2');
    expect(await code(depot.enregistrerBrouillon('factures', facture('f1', { clientId: 'c2' })))).toBe('lien_absent');
  });
  test.each<[string, (d: Depot) => Promise<unknown>, string]>([
    ['une échéance vide', d => d.enregistrerBrouillon('factures', facture('f1', { echeance: '' })), 'invalide'],
    ['un montant à virgule', d => d.enregistrerPrestation({ id: 'p1', designation: '', unite: '', prixUnitaire: 1.5, soumiseTva: true }), 'invalide'],
    ['un logo sans image', d => d.enregistrerEntreprise({ ...ENTREPRISE_EXEMPLE, logo: 'absent' }), 'lien_absent'],
    ['un devis absent', d => d.enregistrerBrouillon('factures', facture('f1', { devisId: 'absent' })), 'lien_absent'],
    ['un devis accepté sans avoir été envoyé', d => d.enregistrerBrouillon('devis', devis('d1', { etat: 'accepte' })), 'invalide'],
    ['un total impossible à calculer exactement', async d => { await d.enregistrerBrouillon('factures', facture('f1', { lignes: [{ ...LIGNES_EXEMPLE[0]!, quantite: 999_999_999, prixUnitaire: 99_999_999_999 }] })); await d.emettre('factures', 'f1', JOUR); }, 'montant_trop_grand'],
  ])('%s', async (_, agir, attendu) => { expect(await code(agir(depot))).toBe(attendu); controlerDonnees(await lire()); });
  test('un avoir sur une facture en brouillon', async () => {
    await depot.enregistrerBrouillon('factures', facture('f1')); expect(await code(depot.enregistrerBrouillon('avoirs', avoir('a1', [1000, 0, 0, 0])))).toBe('lien_absent');
  });
});

describe('clients et prestations', () => {
  test('un client utilisé s’archive, un autre se supprime', async () => {
    await depot.enregistrerBrouillon('factures', facture('f1')); await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c2' });
    expect([await depot.retirerClient('c1'), await depot.retirerClient('c2')]).toEqual(['archive', 'supprime']);
    expect((await lire()).clients.map(c => [c.id, c.archive])).toEqual([['c1', true]]);
  });
  test('une prestation s’enregistre et se supprime', async () => {
    await depot.enregistrerPrestation(DONNEES_EXEMPLE.prestations[0]!); expect((await lire()).prestations).toHaveLength(1);
    await depot.supprimerPrestation('p1'); expect((await lire()).prestations).toEqual([]);
  });
});

describe('devis', () => {
  beforeEach(async () => { await depot.enregistrerBrouillon('devis', devis('d1')); });
  test('une validité déjà passée empêche l’envoi', async () => {
    await expect(depot.emettre('devis', 'd1', '2027-02-04')).rejects.toMatchObject({ code: 'incomplet', manques: ['validite'] });
    expect(await depot.emettre('devis', 'd1', '2027-02-03')).toBe('D-2027-001');
  });
  test('un devis envoyé se refuse une fois, et garde son contenu', async () => {
    expect(await code(depot.refuserDevis('d1', JOUR))).toBe('action_impossible');
    await depot.emettre('devis', 'd1', JOUR); const avant = (await lire()).devis[0]!;
    await depot.refuserDevis('d1', JOUR);
    expect((await lire()).devis[0]).toEqual({ ...avant, etat: 'refuse' });
    expect(await code(depot.refuserDevis('d1', JOUR))).toBe('action_impossible');
  });
  test('un devis expiré se refuse aussi', async () => { await depot.emettre('devis', 'd1', JOUR); await depot.refuserDevis('d1', '2028-01-01'); expect((await lire()).devis[0]!.etat).toBe('refuse'); });
});

describe('devis accepté → facture', () => {
  const V = { document: devis('d1'), total: 4863373 };
  beforeEach(async () => { await depot.enregistrerBrouillon('devis', devis('d1')); await depot.emettre('devis', 'd1', JOUR); });
  const deDevis = (id: string, plus: Partial<Facture> = {}) => facture(id, { devisId: 'd1', ...plus });
  test('émettre : devis accepté et facture numérotée ensemble', async () => {
    const vu = { document: deDevis('f1'), total: V.total };
    expect(await depot.accepterDevis('d1', deDevis('f1'), JOUR, vu)).toBe('F-2027-001');
    const d = await lire(); expect([d.devis[0]!.etat, d.factures[0]!.emission?.numero, d.factures[0]!.devisId]).toEqual(['accepte', 'F-2027-001', 'd1']); controlerDonnees(d);
  });
  test('garder en brouillon : devis accepté, facture sans numéro', async () => {
    expect(await depot.accepterDevis('d1', deDevis('f1'), JOUR, null)).toBeNull();
    const d = await lire(); expect([d.devis[0]!.etat, d.factures[0]!.emission, d.compteurs['F-2027']]).toEqual(['accepte', null, undefined]);
  });
  test('une émission impossible ne laisse pas le devis accepté sans facture', async () => {
    await depot.enregistrerEntreprise({ ...ENTREPRISE_EXEMPLE, logo: null, brn: '' });
    expect(await code(depot.accepterDevis('d1', deDevis('f1'), JOUR, { document: deDevis('f1'), total: V.total }))).toBe('incomplet');
    const d = await lire(); expect([d.devis[0]!.etat, d.factures]).toEqual(['envoye', []]);
  });
  test('deux onglets acceptent en même temps : une seule facture', async () => {
    const autre = await ouvrir(); const vu = (id: string) => ({ document: deDevis(id), total: V.total });
    const r = await Promise.all([code(depot.accepterDevis('d1', deDevis('f1'), JOUR, vu('f1'))), code(autre.accepterDevis('d1', deDevis('f2'), JOUR, vu('f2')))]);
    expect(r.sort()).toEqual(['action_impossible', null].sort()); expect((await lire()).factures).toHaveLength(1);
  });
  test('facture en brouillon supprimée : le devis reste accepté et peut être refacturé', async () => {
    await depot.accepterDevis('d1', deDevis('f1'), JOUR, null); expect(await code(depot.accepterDevis('d1', deDevis('f2'), JOUR, null))).toBe('action_impossible');
    await depot.supprimerBrouillon('factures', 'f1'); await depot.accepterDevis('d1', deDevis('f2'), JOUR, null); expect((await lire()).factures.map(f => f.id)).toEqual(['f2']);
  });
  test('facture annulée par avoir : une nouvelle est possible, pas deux', async () => {
    await depot.accepterDevis('d1', deDevis('f1'), JOUR, { document: deDevis('f1'), total: V.total }); await depot.creerAvoir(avoir('a1', LIGNES_EXEMPLE.map(l => l.quantite)), JOUR, V.total);
    await depot.accepterDevis('d1', deDevis('f2'), JOUR, null); await depot.emettre('factures', 'f2', JOUR);
    expect(await code(depot.accepterDevis('d1', deDevis('f3'), JOUR, null))).toBe('action_impossible'); controlerDonnees(await lire());
  });
  test('une facture à zéro, corrigée en entier, libère aussi son devis', async () => {
    const offert = { remise: { type: 'pourcentage', valeur: 10000 } as const }; await depot.enregistrerBrouillon('devis', devis('d5', offert)); await depot.emettre('devis', 'd5', JOUR); const f = facture('f5', { devisId: 'd5', ...offert });
    await depot.accepterDevis('d5', f, JOUR, { document: f, total: 0 }); await depot.creerAvoir(avoir('a5', LIGNES_EXEMPLE.map(l => l.quantite), 'f5'), JOUR, 0);
    expect(await depot.accepterDevis('d5', facture('f6', { devisId: 'd5' }), JOUR, null)).toBeNull();
  });
  test('un devis refusé ou expiré s’accepte encore ; un devis remplacé, non', async () => {
    await depot.refuserDevis('d1', JOUR); await depot.accepterDevis('d1', deDevis('f1'), JOUR, null); expect((await lire()).devis[0]!.etat).toBe('accepte');
    await depot.enregistrerBrouillon('devis', devis('d2')); await depot.emettre('devis', 'd2', JOUR); await depot.enregistrerBrouillon('devis', devis('d3', { remplace: 'd2' })); await depot.emettre('devis', 'd3', JOUR);
    expect(await code(depot.accepterDevis('d2', facture('f9', { devisId: 'd2' }), JOUR, null))).toBe('action_impossible');
  });
  test('un autre brouillon ne peut pas devenir la deuxième facture d’un devis', async () => {
    await depot.enregistrerBrouillon('factures', deDevis('pirate')); await depot.supprimerBrouillon('factures', 'pirate');
    await depot.accepterDevis('d1', deDevis('f1'), JOUR, { document: deDevis('f1'), total: V.total }); await depot.enregistrerBrouillon('factures', deDevis('f2'));
    expect(await code(depot.emettre('factures', 'f2', JOUR))).toBe('action_impossible');
  });
});

describe('avoir créé d’un coup', () => {
  beforeEach(async () => { await depot.enregistrerBrouillon('factures', facture('f1')); await depot.emettre('factures', 'f1', JOUR); });
  test('numéroté, ou rien', async () => {
    expect(await depot.creerAvoir(avoir('a1', [0, 0, 2000, 0]), JOUR, 40532)).toBe('A-2027-001');
    expect(await code(depot.creerAvoir(avoir('a2', [0, 0, 2000, 0]), JOUR, 1))).toBe('action_impossible'); expect(await code(depot.creerAvoir(avoir('a2', [0, 0, 11000, 0]), JOUR, 1))).toBe('avoir_trop_grand');
    const d = await lire(); expect([d.avoirs.length, d.compteurs['A-2027']]).toEqual([1, 1]); controlerDonnees(d);
  });
});

test('une facture à l’échéance passée ne s’émet pas', async () => {
  await depot.enregistrerBrouillon('factures', facture('f1')); await expect(depot.emettre('factures', 'f1', '2027-02-04')).rejects.toMatchObject({ code: 'incomplet', manques: ['echeance'] });
});
test('un paiement ne se date pas de demain', async () => {
  await depot.enregistrerBrouillon('factures', facture('f1')); await depot.emettre('factures', 'f1', JOUR);
  const p = (jour: string) => depot.ajouterMouvement({ id: jour, sens: 'paiement', montant: 100, factureId: 'f1', jour, moyen: 'virement', note: '' }, JOUR);
  expect(await code(p('2027-01-05'))).toBe('date_future'); await p(JOUR); await p('2026-12-30');
});

describe('jamais de numéro de carte', () => {
  const carte = 'x 4111 1111 1111 1111';
  test.each<[string, (d: Depot) => Promise<unknown>]>([
    ['entreprise', d => d.enregistrerEntreprise({ ...ENTREPRISE_EXEMPLE, logo: null, telephone: carte })], ['client', d => d.enregistrerClient({ ...CLIENT_EXEMPLE, contact: carte })],
    ['prestation', d => d.enregistrerPrestation({ ...DONNEES_EXEMPLE.prestations[0]!, designation: carte })], ['ligne de devis', d => d.enregistrerBrouillon('devis', devis('d1', { lignes: [{ ...LIGNES_EXEMPLE[0]!, designation: carte }] }))],
    ['motif d’avoir', async d => { await d.enregistrerBrouillon('factures', facture('f1')); await d.emettre('factures', 'f1', JOUR); await d.enregistrerBrouillon('avoirs', { ...avoir('a1', [1000, 0, 0, 0]), motif: carte }); }],
  ])('%s', async (_, agir) => { expect(await code(agir(depot))).toBe('carte'); expect(JSON.stringify(await lire())).not.toContain('4111'); });
});

test('un devis envoyé est celui qu’on a vu : refusé s’il a changé dans un autre onglet', async () => {
  const vu = devis('d1', { note: 'vu' }); await depot.enregistrerBrouillon('devis', vu); const total = 4863373;
  await depot.enregistrerBrouillon('devis', { ...vu, note: 'autre' });
  expect(await code(depot.emettre('devis', 'd1', JOUR, { document: vu, total }))).toBe('action_impossible');
  await depot.enregistrerBrouillon('devis', vu); await depot.enregistrerEntreprise({ ...ENTREPRISE_EXEMPLE, logo: null, tva: null });
  expect(await code(depot.emettre('devis', 'd1', JOUR, { document: vu, total }))).toBe('action_impossible');
  expect((await lire()).compteurs).toEqual({}); expect(await depot.emettre('devis', 'd1', JOUR, { document: vu, total: 4229020 })).toBe('D-2027-001');
});

describe('logo', () => {
  const image = (id: string) => ({ id, type: 'image/png' as const, base64: 'iVBORw0KGgo=' });
  test('s’enregistre avec l’entreprise ; l’ancien disparaît s’il ne sert plus', async () => {
    await depot.enregistrerEntreprise({ ...ENTREPRISE_EXEMPLE, logo: 'l1' }, image('l1'));
    await depot.enregistrerEntreprise({ ...ENTREPRISE_EXEMPLE, logo: 'l2' }, image('l2'));
    expect((await lire()).images.map(i => i.id)).toEqual(['l2']);
  });
  test('reste tant qu’un document émis l’utilise', async () => {
    await depot.enregistrerEntreprise({ ...ENTREPRISE_EXEMPLE, logo: 'l1' }, image('l1'));
    await depot.enregistrerBrouillon('devis', devis('d1')); await depot.emettre('devis', 'd1', JOUR);
    await depot.enregistrerEntreprise({ ...ENTREPRISE_EXEMPLE, logo: null });
    const d = await lire(); expect(d.images.map(i => i.id)).toEqual(['l1']); controlerDonnees(d);
  });
});

describe('numéro de départ', () => {
  test('mal tapé, se corrige tant que rien n’est émis', async () => {
    await depot.fixerDepart('F', 2027, 3200); await depot.fixerDepart('F', 2027, 32);
    await depot.enregistrerBrouillon('factures', facture('f1')); expect(await depot.emettre('factures', 'f1', JOUR)).toBe('F-2027-032');
  });
  test('un compteur venu d’une sauvegarde ne se baisse pas', async () => {
    await depot.remplacerTout({ ...DONNEES_VIDES, compteurs: { 'F-2027': 9 } }, { origine: 'autre', revision: 1 }, []);
    expect(await code(depot.fixerDepart('F', 2027, 1))).toBe('numerotation_commencee');
  });
  test('un départ choisi avant un import ne permet pas de baisser le compteur importé', async () => {
    await depot.fixerDepart('F', 2027, 10);
    await depot.remplacerTout({ ...DONNEES_VIDES, compteurs: { 'F-2027': 9 } }, { origine: 'autre', revision: 1 }, []);
    expect(await code(depot.fixerDepart('F', 2027, 1))).toBe('numerotation_commencee');
  });
  test('se choisit avant la première émission seulement', async () => {
    await depot.fixerDepart('F', 2027, 32); await depot.enregistrerBrouillon('factures', facture('f1'));
    expect(await depot.emettre('factures', 'f1', JOUR)).toBe('F-2027-032');
    expect(await code(depot.fixerDepart('F', 2027, 50))).toBe('numerotation_commencee');
  });
});

describe('stockage plein', () => {
  const plein = () => vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => { throw new DOMException('plein', 'QuotaExceededError'); });
  test('l’émission échoue en entier : ni numéro consommé, ni facture à moitié émise', async () => {
    await depot.enregistrerBrouillon('factures', facture('f1')); const avant = await depot.lire();
    const vrai = IDBObjectStore.prototype.put; let reste = 1;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...a: Parameters<typeof vrai>) { if (reste-- > 0) return vrai.apply(this, a); throw new DOMException('plein', 'QuotaExceededError'); });
    expect(await code(depot.emettre('factures', 'f1', JOUR))).toBe('stockage_plein');
    vi.restoreAllMocks();
    expect(await depot.lire()).toEqual(avant);
    expect(await depot.emettre('factures', 'f1', JOUR)).toBe('F-2027-001');
  });
  test('un import qui déborde laisse les données actuelles intactes', async () => {
    const avant = await depot.lire(); plein();
    expect(await code(depot.remplacerTout(DONNEES_EXEMPLE, { origine: 'autre', revision: 3 }, []))).toBe('stockage_plein');
    vi.restoreAllMocks(); expect(await depot.lire()).toEqual(avant);
  });
});

describe('remplacerTout', () => {
  test('restaure tout, sous une nouvelle copie', async () => {
    const avant = await depot.lire();
    await depot.remplacerTout(DONNEES_EXEMPLE, { origine: 'autre', revision: 50 }, []);
    const apres = await depot.lire();
    expect(apres.donnees).toEqual(DONNEES_EXEMPLE);
    expect(apres.origine).toBe('autre'); expect(apres.copie).not.toBe(avant.copie); expect(apres.revision).toBe(51);
  });
  test('même origine : le compteur le plus haut reste ; origine différente : celui du fichier', async () => {
    for (const id of ['f1', 'f2', 'f3']) { await depot.enregistrerBrouillon('factures', facture(id)); await depot.emettre('factures', id, JOUR); }
    const { origine } = await depot.lire();
    await depot.remplacerTout(DONNEES_EXEMPLE, { origine, revision: 1 }, []);
    expect((await lire()).compteurs['F-2027']).toBe(3);
    await depot.remplacerTout(DONNEES_EXEMPLE, { origine: 'autre', revision: 1 }, []);
    expect((await lire()).compteurs['F-2027']).toBe(1);
  });
  test('repart après les numéros indiqués', async () => {
    await depot.remplacerTout(DONNEES_EXEMPLE, { origine: 'autre', revision: 1 }, ['F-2027-009']);
    await depot.emettre('factures', 'f2', JOUR);
    expect((await lire()).factures.map(f => f.emission?.numero)).toEqual(['F-2027-001', 'F-2027-010']);
  });
  test('le dernier import s’annule une fois', async () => {
    const avant = await depot.lire();
    await depot.remplacerTout(DONNEES_EXEMPLE, { origine: 'autre', revision: 1 }, []);
    expect(await depot.importAnnulable()).toBe(true);
    await depot.annulerImport();
    const apres = await depot.lire();
    expect([apres.donnees, apres.origine]).toEqual([avant.donnees, avant.origine]);
    expect(apres.revision).toBeGreaterThan(avant.revision);
    expect(await depot.importAnnulable()).toBe(false);
  });
  test('annuler efface aussi un dernier numéro mal tapé', async () => {
    const { origine } = await depot.lire(); const avant = (await lire()).compteurs;
    await depot.remplacerTout(DONNEES_EXEMPLE, { origine, revision: 1 }, ['F-2027-1200']);
    await depot.annulerImport(); expect((await lire()).compteurs).toEqual(avant);
  });
  test('deux onglets annulent en même temps : une seule annulation', async () => {
    const autre = await ouvrir(); const avant = await lire();
    await depot.remplacerTout(DONNEES_EXEMPLE, { origine: 'autre', revision: 1 }, []);
    expect((await Promise.all([code(depot.annulerImport()), code(autre.annulerImport())])).sort()).toEqual(['introuvable', null].sort());
    expect(await lire()).toEqual(avant);
  });
  test('l’annulation n’est plus proposée dès qu’on a travaillé après l’import', async () => {
    await depot.remplacerTout(DONNEES_EXEMPLE, { origine: 'autre', revision: 1 }, []);
    await depot.enregistrerClient({ ...CLIENT_EXEMPLE, id: 'c9' });
    expect(await depot.importAnnulable()).toBe(false);
  });
  test('ni après une nouvelle émission : elle la ferait disparaître', async () => {
    await depot.remplacerTout(DONNEES_EXEMPLE, { origine: 'autre', revision: 1 }, []);
    await depot.emettre('factures', 'f2', JOUR);
    expect(await depot.importAnnulable()).toBe(false);
    expect(await code(depot.annulerImport())).toBe('introuvable');
  });
});

test('le carnet de sauvegarde ne compte pas comme un changement', async () => {
  const { revision } = await depot.lire();
  const journal = { verifiee: null, preparee: null, demande: 0, faite: 0 };
  await depot.noterLocal('journal', journal);
  expect((await depot.lire()).revision).toBe(revision);
  expect(await depot.lireLocal('journal')).toEqual(journal);
});
