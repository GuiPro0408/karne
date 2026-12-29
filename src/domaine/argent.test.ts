import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { formaterMontant, formaterPourcentage, formaterQuantite, lireMontant, lirePourcentage, lireQuantite, proportion } from './argent';

describe('proportion, la seule fonction d’arrondi', () => {
  test('arrondit la moitié vers le haut', () => {
    expect(proportion(1, 1, 2)).toBe(1);
    expect(proportion(5, 1, 10)).toBe(1);
    expect(proportion(49, 1, 100)).toBe(0);
  });
  test('reste exacte quand le produit dépasse les entiers sûrs de JavaScript', () => {
    // Le produit intermédiaire dépasse 9 007 199 254 740 991
    expect(proportion(9_999_999, 99_999_999_999, 1_000)).toBe(999_999_899_990_000);
  });
  test('refuse un résultat trop grand au lieu de l’approcher', () => {
    expect(() => proportion(Number.MAX_SAFE_INTEGER, 2, 1)).toThrow(RangeError);
  });
  test('refuse les nombres à virgule, les négatifs et la division par zéro', () => {
    expect(() => proportion(1.5, 1, 1)).toThrow(RangeError);
    expect(() => proportion(-1, 1, 1)).toThrow(RangeError);
    expect(() => proportion(1, 1, 0)).toThrow(RangeError);
  });
});

describe('lireMontant', () => {
  test.each([
    ['185.50', 18550], ['185,50', 18550], ['185,5', 18550], ['185', 18500], ['185.', 18500], ['0', 0], ['.5', 50],
    ['8 450.00', 845000], ['8\u202f450,00', 845000], ['8,450.00', 845000], ['8.450,00', 845000],
    ['8,450', 845000], ['1,234,567.89', 123456789], [' Rs 48 633.73 ', 4863373], ['999999999.99', 99999999999],
  ])('comprend « %s »', (texte, attendu) => expect(lireMontant(texte)).toBe(attendu));
  test.each(['', '.', 'abc', '-5', '1.234', '12.345', '1,23,456', '1.2.3', '1e5', '12 34 x', '1000000000', '1 2'])(
    'refuse « %s »', texte => expect(lireMontant(texte)).toBeNull());
  test('relit tout montant affiché, dans les deux langues', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 99_999_999_999 }), fc.constantFrom('fr' as const, 'en' as const), (c, langue) =>
      lireMontant(formaterMontant(c, langue)) === c));
  });
});

describe('lireQuantite', () => {
  test.each([['3', 3000], ['3.2', 3200], ['3,2', 3200], ['2,25', 2250], ['0.001', 1], ['1 200', 1200000], ['1.250', 1250]])(
    'comprend « %s » dans les deux langues', (texte, attendu) => { expect(lireQuantite(texte, 'fr')).toBe(attendu); expect(lireQuantite(texte, 'en')).toBe(attendu); });
  test('« 1,250 » : mille deux cent cinquante en anglais, un et quart en français', () => {
    expect(lireQuantite('1,250', 'en')).toBe(1250000); expect(lireQuantite('1,250', 'fr')).toBe(1250);
    expect(lireQuantite('12,500.5', 'en')).toBe(12500500); expect(lireQuantite('0,250', 'en')).toBe(250);
  });
  test.each(['', '1.2345', '-1', '1000000'])('refuse « %s »', texte => { expect(lireQuantite(texte, 'en')).toBeNull(); expect(lireQuantite(texte, 'fr')).toBeNull(); });
  test('relit toute quantité affichée, dans sa langue', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 999_999_999 }), fc.constantFrom('fr' as const, 'en' as const), (q, langue) => lireQuantite(formaterQuantite(q, langue), langue) === q));
  });
});

describe('lirePourcentage', () => {
  test.each([['15', 1500], ['7,5', 750], ['5 %', 500], ['100', 10000], ['0', 0]])(
    'comprend « %s »', (texte, attendu) => expect(lirePourcentage(texte)).toBe(attendu));
  test.each(['', '100.01', '-5', '7.555'])('refuse « %s »', texte => expect(lirePourcentage(texte)).toBeNull());
});

describe('affichage', () => {
  test('montants en français et en anglais', () => {
    expect(formaterMontant(4863373, 'fr')).toBe('48\u202f633.73');
    expect(formaterMontant(4863373, 'en')).toBe('48,633.73');
    expect(formaterMontant(5, 'fr')).toBe('0.05');
    expect(formaterMontant(123456789, 'en')).toBe('1,234,567.89');
    expect(formaterMontant(-222580, 'fr')).toBe('−2\u202f225.80');
  });
  test('quantités et pourcentages sans zéro inutile', () => {
    expect(formaterQuantite(3000, 'fr')).toBe('3');
    expect(formaterQuantite(3200, 'fr')).toBe('3.2');
    expect(formaterQuantite(1200005, 'en')).toBe('1,200.005');
    expect(formaterPourcentage(1500)).toBe('15');
    expect(formaterPourcentage(750)).toBe('7.5');
  });
});
