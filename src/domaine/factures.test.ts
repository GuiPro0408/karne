import { describe, expect, test } from 'vitest';
import { DONNEES_EXEMPLE, ENTREPRISE_EXEMPLE } from './exemple-donnees';
import { factureDepuisDevis, nouvelleFacture, resteACorriger } from './factures';

const D = DONNEES_EXEMPLE.devis[0]!;

test('factureDepuisDevis : tout le contenu, sans ressaisie, avec le lien et l’échéance', () => {
  const f = factureDepuisDevis(D, 'f9', ENTREPRISE_EXEMPLE, '2027-01-04');
  expect(f).toEqual({ id: 'f9', clientId: 'c1', lignes: D.lignes, remise: D.remise, acompte: D.acompte, note: D.note, langue: 'en', emission: null, echeance: '2027-02-03', devisId: 'd1' });
  expect(f.lignes).not.toBe(D.lignes);
});
test('nouvelleFacture : vide, avec les réglages de l’entreprise', () =>
  expect(nouvelleFacture('f9', { ...ENTREPRISE_EXEMPLE, echeanceJours: 15, langue: 'fr' }, '2027-01-04')).toEqual({ id: 'f9', clientId: null, lignes: [], remise: { type: 'aucune' }, acompte: { type: 'aucune' }, note: '', langue: 'fr', emission: null, echeance: '2027-01-19', devisId: null }));
describe('resteACorriger', () => {
  const f = DONNEES_EXEMPLE.factures[0]!; const a = DONNEES_EXEMPLE.avoirs[0]!;
  test('retire ce que les avoirs émis ont déjà corrigé', () => expect(resteACorriger(f, [a])).toEqual([3000, 3200, 10000, 1000]));
  test('ignore les brouillons et les autres factures', () => expect(resteACorriger(f, [{ ...a, emission: null }, { ...a, factureId: 'zz' }])).toEqual([3000, 3200, 12000, 1000]));
});
