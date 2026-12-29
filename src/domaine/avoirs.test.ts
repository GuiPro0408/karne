import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { calculerAvoir } from './avoirs';
import { calculerTotaux, type Contenu, type Ligne } from './calculs';
import { CONTENU_EXEMPLE } from './exemple';

const ligne = (quantite: number, prixUnitaire: number, soumiseTva = true): Ligne => ({ designation: 'x', quantite, unite: 'u', prixUnitaire, soumiseTva });
const quantitesDe = (c: Contenu) => c.lignes.map(l => l.quantite);

describe('calculerAvoir', () => {
  test('un avoir complet reprend exactement la facture', () =>
    expect(calculerAvoir(CONTENU_EXEMPLE, [], quantitesDe(CONTENU_EXEMPLE))).toEqual(calculerTotaux(CONTENU_EXEMPLE)));
  test('répartit une remise fixe au prorata', () => {
    const facture: Contenu = { lignes: [ligne(1000, 100000), ligne(1000, 100000)], remise: { type: 'montant', valeur: 50000 }, tva: null };
    expect(calculerAvoir(facture, [], [1000, 0])).toMatchObject({ sousTotal: 100000, remise: 25000, total: 75000, tva: null });
  });
  test('corrige une partie d’une ligne avec la remise et le taux de la facture', () =>
    // 2 charnières : 371.00 − 18.55 = 352.45, plus 52.87 de TVA
    expect(calculerAvoir(CONTENU_EXEMPLE, [], [0, 0, 2000, 0])).toMatchObject({ montants: [0, 0, 37100, 0], remise: 1855, net: 35245, total: 40532 }));
  test('trois avoirs d’un tiers tombent juste au centime', () => {
    const facture: Contenu = { lignes: [ligne(3000, 3333)], remise: { type: 'pourcentage', valeur: 333 }, tva: { taux: 1500 } };
    const faits: number[][] = []; let somme = 0;
    for (let i = 0; i < 3; i++) { somme += calculerAvoir(facture, faits, [1000]).total; faits.push([1000]); }
    expect(somme).toBe(calculerTotaux(facture).total);
  });
  test('un deuxième avoir ne reprend pas les lignes déjà corrigées', () =>
    expect(calculerAvoir(CONTENU_EXEMPLE, [[0, 0, 2000, 0]], [0, 0, 1000, 1000])).toMatchObject({ montants: [0, 0, 18550, 350000], sousTotal: 368550 }));
  test('refuse de corriger plus que la facture', () => {
    expect(() => calculerAvoir(CONTENU_EXEMPLE, [], [3001, 0, 0, 0])).toThrow(RangeError);
    expect(() => calculerAvoir(CONTENU_EXEMPLE, [[2000, 0, 0, 0]], [1001, 0, 0, 0])).toThrow(RangeError);
  });
  test('refuse un avoir vide, négatif ou d’une autre longueur', () => {
    expect(() => calculerAvoir(CONTENU_EXEMPLE, [], [0, 0, 0, 0])).toThrow(RangeError);
    expect(() => calculerAvoir(CONTENU_EXEMPLE, [], [-1, 0, 0, 0])).toThrow(RangeError);
    expect(() => calculerAvoir(CONTENU_EXEMPLE, [], [1000])).toThrow(RangeError);
  });
  test('quel que soit le découpage, la somme des avoirs égale la facture et aucun n’est négatif', () => {
    const cas = fc.array(fc.record({ prix: fc.integer({ min: 0, max: 9_999_999 }), soumise: fc.boolean(), parts: fc.tuple(fc.integer({ min: 1, max: 5000 }), fc.integer({ min: 1, max: 5000 }), fc.integer({ min: 1, max: 5000 })) }), { minLength: 1, maxLength: 6 });
    fc.assert(fc.property(cas, fc.integer({ min: 0, max: 20_000_000 }), fc.integer({ min: 0, max: 3000 }), (ls, remise, taux) => {
      const facture: Contenu = { lignes: ls.map(l => ligne(l.parts[0] + l.parts[1] + l.parts[2], l.prix, l.soumise)), remise: { type: 'montant', valeur: remise }, tva: { taux } };
      const faits: number[][] = []; let total = 0; let tva = 0;
      for (const i of [0, 1, 2] as const) {
        const q = ls.map(l => l.parts[i]); const a = calculerAvoir(facture, faits, q); faits.push(q);
        expect(Math.min(a.total, a.net, a.remise, a.tva!.montant, a.tva!.base, a.tva!.nonSoumis, ...a.montants)).toBeGreaterThanOrEqual(0);
        total += a.total; tva += a.tva!.montant;
      }
      const t = calculerTotaux(facture);
      expect([total, tva]).toEqual([t.total, t.tva!.montant]);
    }));
  });
});
