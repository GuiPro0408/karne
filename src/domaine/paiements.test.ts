import { describe, expect, test } from 'vitest';
import { calculerSolde, refusMouvement, type Mouvement } from './paiements';

const paiement = (id: string, montant: number): Mouvement => ({ id, sens: 'paiement', montant });
const remboursement = (id: string, montant: number): Mouvement => ({ id, sens: 'remboursement', montant });
const annulation = (id: string, cible: string): Mouvement => ({ id, sens: 'annulation', cible });

describe('calculerSolde', () => {
  test('paiements partiels', () =>
    expect(calculerSolde(4863373, [], [paiement('a', 1459012), paiement('b', 1000000)])).toEqual({ paye: 2459012, corrige: 0, reste: 2404361, aRembourser: 0 }));
  test('un avoir réduit le reste à payer', () => expect(calculerSolde(10000, [2500], [paiement('a', 5000)]).reste).toBe(2500));
  test('un avoir après paiement donne un montant à rembourser, jamais un reste négatif', () =>
    expect(calculerSolde(10000, [2500], [paiement('a', 10000)])).toEqual({ paye: 10000, corrige: 2500, reste: 0, aRembourser: 2500 }));
  test('le remboursement solde la facture', () =>
    expect(calculerSolde(10000, [2500], [paiement('a', 10000), remboursement('b', 2500)])).toEqual({ paye: 7500, corrige: 2500, reste: 0, aRembourser: 0 }));
  test('une annulation neutralise le paiement visé sans l’effacer', () =>
    expect(calculerSolde(10000, [], [paiement('a', 4000), annulation('b', 'a')]).reste).toBe(10000));
});

describe('refusMouvement', () => {
  test('accepte un paiement égal au reste', () => expect(refusMouvement(10000, [], [paiement('a', 4000)], paiement('b', 6000))).toBeNull());
  test('refuse un paiement supérieur au reste', () => expect(refusMouvement(10000, [], [paiement('a', 4000)], paiement('b', 6001))).toBe('depasse_le_reste'));
  test('refuse un montant nul ou à virgule', () => {
    expect(refusMouvement(10000, [], [], paiement('a', 0))).toBe('montant_invalide');
    expect(refusMouvement(10000, [], [], paiement('a', 10.5))).toBe('montant_invalide');
  });
  test('refuse un remboursement sans trop-perçu', () => expect(refusMouvement(10000, [], [paiement('a', 4000)], remboursement('b', 1))).toBe('rien_a_rembourser'));
  test('refuse d’annuler deux fois, d’annuler une annulation ou un mouvement inconnu', () => {
    const m = [paiement('a', 4000), annulation('b', 'a')];
    expect(refusMouvement(10000, [], m, annulation('c', 'a'))).toBe('deja_annule');
    expect(refusMouvement(10000, [], m, annulation('c', 'b'))).toBe('cible_invalide');
    expect(refusMouvement(10000, [], m, annulation('c', 'z'))).toBe('cible_invalide');
  });
  test('refuse d’annuler un paiement déjà remboursé au client', () =>
    expect(refusMouvement(10000, [10000], [paiement('a', 10000), remboursement('b', 10000)], annulation('c', 'a'))).toBe('deja_rembourse'));
  test('annuler un remboursement rouvre le montant à rembourser', () => {
    const m = [paiement('a', 10000), remboursement('b', 2500)];
    expect(refusMouvement(10000, [2500], m, annulation('c', 'b'))).toBeNull();
    expect(calculerSolde(10000, [2500], [...m, annulation('c', 'b')]).aRembourser).toBe(2500);
  });
  test('refuse un identifiant déjà utilisé', () => expect(refusMouvement(10000, [], [paiement('a', 100)], paiement('a', 100))).toBe('identifiant_deja_utilise'));
});
