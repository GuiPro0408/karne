import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { calculerAcompte, calculerSiPossible, calculerTotaux, type Contenu, type Ligne } from './calculs';
import { MONTANT_MAX, QUANTITE_MAX } from './argent';
import { CONTENU_EXEMPLE } from './exemple';

const ligne = (quantite: number, prixUnitaire: number, soumiseTva = true): Ligne => ({ designation: 'x', quantite, unite: 'u', prixUnitaire, soumiseTva });
const SANS_REMISE = { type: 'aucune' } as const;

describe('calculerTotaux', () => {
  test('exemple de référence : remise puis TVA', () => {
    expect(calculerTotaux(CONTENU_EXEMPLE)).toEqual({
      montants: [2535000, 1344000, 222600, 350000],
      sousTotal: 4451600, remise: 222580, net: 4229020,
      tva: { taux: 1500, base: 4229020, nonSoumis: 0, remiseBase: 222580, montant: 634353 },
      total: 4863373,
    });
  });
  test('arrondit chaque ligne, mais la TVA une seule fois sur le total', () => {
    // Trois lignes à 0.10 : 0.015 de TVA chacune donnerait 0.06 si l'on arrondissait ligne par ligne
    const t = calculerTotaux({ lignes: [ligne(1000, 10), ligne(1000, 10), ligne(1000, 10)], remise: SANS_REMISE, tva: { taux: 1500 } });
    expect(t.tva?.montant).toBe(5);
    expect(calculerTotaux({ lignes: [ligne(333, 100), ligne(333, 100)], remise: SANS_REMISE, tva: null }).sousTotal).toBe(66);
  });
  test('ne donne aucune TVA à un non-assujetti, même si des lignes sont cochées soumises', () => {
    const t = calculerTotaux({ ...CONTENU_EXEMPLE, tva: null });
    expect(t.tva).toBeNull();
    expect(t.total).toBe(4229020);
  });
  test('répartit la remise au prorata entre lignes soumises et non soumises', () => {
    const t = calculerTotaux({ lignes: [ligne(1000, 10000), ligne(1000, 20000, false)], remise: { type: 'montant', valeur: 1000 }, tva: { taux: 1500 } });
    expect(t.tva).toEqual({ taux: 1500, base: 9667, nonSoumis: 19333, remiseBase: 333, montant: 1450 });
    expect(t.total).toBe(30450);
  });
  test('plafonne la remise au sous-total', () => {
    const t = calculerTotaux({ lignes: [ligne(1000, 5000)], remise: { type: 'montant', valeur: 9999 }, tva: { taux: 1500 } });
    expect(t.remise).toBe(5000);
    expect(t.total).toBe(0);
  });
  test('accepte un document vide ou entièrement offert', () => {
    expect(calculerTotaux({ lignes: [], remise: { type: 'pourcentage', valeur: 500 }, tva: { taux: 1500 } }).total).toBe(0);
    expect(calculerTotaux({ lignes: [ligne(1000, 0)], remise: { type: 'montant', valeur: 100 }, tva: null }).total).toBe(0);
  });
  test('le total est toujours la somme exacte de ses parties', () => {
    const contenu: fc.Arbitrary<Contenu> = fc.record({
      lignes: fc.array(fc.record({ designation: fc.constant('x'), unite: fc.constant('u'), quantite: fc.integer({ min: 0, max: 500_000 }), prixUnitaire: fc.integer({ min: 0, max: 50_000_000 }), soumiseTva: fc.boolean() }), { maxLength: 12 }),
      remise: fc.oneof(fc.record({ type: fc.constant('pourcentage' as const), valeur: fc.integer({ min: 0, max: 10_000 }) }), fc.record({ type: fc.constant('montant' as const), valeur: fc.integer({ min: 0, max: 100_000_000 }) })),
      tva: fc.record({ taux: fc.integer({ min: 0, max: 10_000 }) }),
    });
    fc.assert(fc.property(contenu, c => {
      const t = calculerTotaux(c);
      expect(t.montants.reduce((a, b) => a + b, 0)).toBe(t.sousTotal);
      expect(t.net).toBe(t.sousTotal - t.remise);
      expect(t.tva!.base + t.tva!.nonSoumis).toBe(t.net);
      expect(t.total).toBe(t.net + t.tva!.montant);
      for (const n of [t.net, t.tva!.base, t.tva!.nonSoumis, t.total]) { expect(Number.isSafeInteger(n)).toBe(true); expect(n).toBeGreaterThanOrEqual(0); }
    }));
  });
});

describe('calculerAcompte', () => {
  test('pourcentage du total TVA comprise, arrondi au centime', () =>
    expect(calculerAcompte(4863373, { type: 'pourcentage', valeur: 3000 })).toEqual({ acompte: 1459012, solde: 3404361 }));
  test('montant fixe plafonné au total', () =>
    expect(calculerAcompte(5000, { type: 'montant', valeur: 9000 })).toEqual({ acompte: 5000, solde: 0 }));
  test('aucun acompte', () => expect(calculerAcompte(5000, { type: 'aucune' })).toEqual({ acompte: 0, solde: 5000 }));
});

describe('calculerSiPossible', () => {
  const avec = (...lignes: Ligne[]) => calculerSiPossible({ lignes, remise: SANS_REMISE, tva: null });
  test('donne les mêmes totaux que calculerTotaux', () => expect(calculerSiPossible(CONTENU_EXEMPLE)).toEqual(calculerTotaux(CONTENU_EXEMPLE)));
  test('renvoie null au lieu d’échouer quand le calcul exact est impossible', () => expect(avec(ligne(QUANTITE_MAX, MONTANT_MAX))).toBeNull());
  test('accepte le montant maximal et refuse un centime de plus', () => {
    expect(avec(ligne(1000, MONTANT_MAX))?.total).toBe(MONTANT_MAX);
    expect(avec(ligne(1000, MONTANT_MAX), ligne(1000, 1))).toBeNull();
  });
});
