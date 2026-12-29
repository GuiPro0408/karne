import { describe, expect, test } from 'vitest';
import { contientCarte, ressembleACarte, sansCarte } from './carte';
import { entrepriseDeDepart, estVide, nouveauDevis, nouvelleVersion } from './devis';
import { DONNEES_EXEMPLE, ENTREPRISE_EXEMPLE } from './exemple-donnees';

describe('nouveauDevis', () => {
  test('reprend la validité et la langue de l’entreprise', () => {
    expect(nouveauDevis('d9', { ...ENTREPRISE_EXEMPLE, validiteJours: 15, langue: 'fr' }, '2026-12-29')).toEqual({
      id: 'd9', clientId: null, lignes: [], remise: { type: 'aucune' }, acompte: { type: 'aucune' }, note: '', langue: 'fr', emission: null, etat: 'brouillon', validite: '2027-01-13', remplace: null, remplacePar: null });
  });
  test('est vide tant qu’on n’a rien saisi', () => {
    const d = nouveauDevis('d9', ENTREPRISE_EXEMPLE, '2026-12-29');
    expect(estVide(d)).toBe(true);
    expect(estVide({ ...d, clientId: 'c1' })).toBe(false); expect(estVide({ ...d, note: 'x' })).toBe(false); expect(estVide({ ...d, lignes: DONNEES_EXEMPLE.devis[0]!.lignes })).toBe(false);
  });
});

test('nouvelleVersion : le contenu sans le numéro, liée à l’ancienne, validité recalculée', () => {
  const ancien = DONNEES_EXEMPLE.devis[0]!; const n = nouvelleVersion(ancien, 'd9', ENTREPRISE_EXEMPLE, '2027-03-01');
  expect(n).toEqual({ ...ancien, id: 'd9', etat: 'brouillon', emission: null, validite: '2027-03-31', remplace: 'd1', remplacePar: null });
  expect(n.lignes).not.toBe(ancien.lignes);
});

test('entrepriseDeDepart : un nom suffit, sans TVA tant qu’on ne l’a pas dit, en anglais', () =>
  expect(entrepriseDeDepart(' Atelier ', 'en')).toMatchObject({ nom: 'Atelier', tva: null, langue: 'en', validiteJours: 30, echeanceJours: 30, logo: null }));

describe('ressembleACarte', () => {
  // Numéro d'essai public, jamais attribué à une vraie carte.
  test.each(['4111 1111 1111 1111', 'Pay to 4111-1111-1111-1111 please', '4111111111111111', '4111 1111 1111 1111 12/27', '4111111111111111 123', '4111.1111.1111.1111', '4111  1111  1111  1111', '4111\u00a01111\u00a01111\u00a01111', 'Tel 0000 0000, 4111 1111 1111 1111'])('reconnaît « %s »', t => expect(ressembleACarte(t)).toBe(true));
  test.each(['', 'Account 000012345678', 'Compte 50100000000005', '3000 0000 0000 0004 00', 'Prices: 411, 1111, 1111 and 11111', '411 1111 1111 11111', '4111 1111 1111 1112', 'MU00DEMO0000000000000000000MUR', 'Tel 0000 0000'])('laisse passer « %s »', t => expect(ressembleACarte(t)).toBe(false));
  test('retire le numéro et ce qui le suit, garde le reste', () => {
    expect(sansCarte('Pay 4111 1111 1111 1111 12/27 123, thanks')).toBe('Pay , thanks');
    expect(sansCarte({ id: '4111111111111111', note: 'x 4111111111111111', lignes: [{ designation: '4111 1111 1111 1111', quantite: 4 }], vide: null })).toEqual({ id: '4111111111111111', note: 'x ', lignes: [{ designation: '', quantite: 4 }], vide: null });
    const propre = DONNEES_EXEMPLE.devis[0]!; expect(sansCarte(propre)).toEqual(propre);
  });
  test('contientCarte cherche dans tous les textes', () => {
    expect(contientCarte({ lignes: [{ designation: '4111 1111 1111 1111' }] })).toBe(true); expect(contientCarte(DONNEES_EXEMPLE)).toBe(false);
  });
});
