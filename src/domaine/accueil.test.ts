import { describe, expect, test } from 'vitest';
import { resumerAccueil } from './accueil';
import { DONNEES_EXEMPLE } from './exemple-donnees';
import { DONNEES_VIDES, type Devis, type Donnees, type Facture, type MouvementEnregistre } from './modele';

const F = DONNEES_EXEMPLE.factures[0]!; const D = DONNEES_EXEMPLE.devis[0]!;
const facture = (id: string, echeance: string, total = 10000): Facture => ({ ...F, id, echeance, devisId: null, emission: { ...F.emission!, numero: id, totaux: { ...F.emission!.totaux, total } } });
const devis = (id: string, etat: Devis['etat'], validite: string, jour = '2027-01-01'): Devis => ({ ...D, id, etat, validite, emission: etat === 'brouillon' ? null : { ...D.emission!, numero: id, jour } });
const paye = (factureId: string, montant: number): MouvementEnregistre => ({ id: `p-${factureId}`, sens: 'paiement', montant, factureId, jour: '2027-01-02', moyen: 'virement', note: '' });
const donnees = (plus: Partial<Donnees>): Donnees => ({ ...DONNEES_VIDES, ...plus });
const JOUR = '2027-02-10';

describe('resumerAccueil', () => {
  test('rien : tout à zéro', () => expect(resumerAccueil(DONNEES_VIDES, JOUR)).toEqual({ du: 0, enRetard: 0, aRembourser: 0, retards: [], aVenir: [], remboursements: [], sansReponse: [] }));
  test('ce qu’on me doit : les restes, en retard ou non, sans les brouillons ni les factures payées', () => {
    const r = resumerAccueil(donnees({ factures: [facture('a', '2027-02-01'), facture('b', '2027-03-01'), facture('c', '2027-02-01'), { ...facture('d', '2027-02-01'), emission: null }], mouvements: [paye('a', 4000), paye('c', 10000)] }), JOUR);
    expect([r.du, r.enRetard]).toEqual([16000, 6000]); expect(r.retards.map(x => [x.facture.id, x.reste, x.jours])).toEqual([['a', 6000, 9]]); expect(r.aVenir.map(x => [x.facture.id, x.reste, x.jours])).toEqual([['b', 10000, -19]]);
  });
  test('le plus ancien retard d’abord, puis l’échéance la plus proche ; le jour même n’est pas un retard', () => {
    const r = resumerAccueil(donnees({ factures: [facture('a', '2027-02-05'), facture('b', '2027-01-05'), facture('c', '2027-04-01'), facture('d', JOUR)] }), JOUR);
    expect([r.retards.map(x => x.facture.id), r.aVenir.map(x => x.facture.id)]).toEqual([['b', 'a'], ['d', 'c']]);
  });
  test('un trop-payé est à rembourser, sans réduire ce qu’on me doit', () => {
    const a = DONNEES_EXEMPLE.avoirs[0]!; const avoir = { ...a, factureId: 'a', emission: { ...a.emission!, totaux: { ...a.emission!.totaux, total: 2500 } } };
    const r = resumerAccueil(donnees({ factures: [facture('a', '2027-02-01'), facture('b', '2027-03-01')], avoirs: [avoir], mouvements: [paye('a', 10000)] }), JOUR);
    expect([r.du, r.aRembourser, r.remboursements.map(x => x.facture.id)]).toEqual([10000, 2500, ['a']]);
  });
  test('devis sans réponse : envoyés ou expirés, le plus ancien d’abord', () => {
    const r = resumerAccueil(donnees({ devis: [devis('a', 'envoye', '2027-03-01', '2027-02-08'), devis('b', 'envoye', '2027-02-01'), devis('c', 'accepte', '2027-03-01'), devis('d', 'refuse', '2027-03-01'), devis('e', 'brouillon', '2027-03-01')] }), JOUR);
    expect(r.sansReponse.map(x => [x.devis.id, x.jours, x.expire])).toEqual([['b', 40, true], ['a', 2, false]]);
  });
});
