import { describe, expect, test } from 'vitest';
import { attribuerNumero, fixerDepart, lireNumero, verifierDateEmission, type Compteurs } from './numeros';

describe('attribuerNumero', () => {
  test('commence à 1 et avance sans trou', () => {
    let c: Compteurs = {}; const vus: string[] = [];
    for (let i = 0; i < 3; i++) { const r = attribuerNumero(c, 'F', '2027-01-04'); vus.push(r.numero); c = r.compteurs; }
    expect(vus).toEqual(['F-2027-001', 'F-2027-002', 'F-2027-003']);
  });
  test('compte à part les devis, les factures, les avoirs et chaque année', () => {
    const c: Compteurs = { 'F-2026': 31, 'D-2026': 18 };
    expect(attribuerNumero(c, 'F', '2026-12-31').numero).toBe('F-2026-032');
    expect(attribuerNumero(c, 'F', '2027-01-01').numero).toBe('F-2027-001');
    expect(attribuerNumero(c, 'D', '2026-12-31').numero).toBe('D-2026-019');
    expect(attribuerNumero(c, 'A', '2026-12-31').numero).toBe('A-2026-001');
  });
  test('ne modifie pas les compteurs reçus : un échec d’écriture ne consomme rien', () => {
    const c: Compteurs = Object.freeze({ 'F-2027': 4 });
    expect(attribuerNumero(c, 'F', '2027-01-04').compteurs).toEqual({ 'F-2027': 5 });
    expect(c).toEqual({ 'F-2027': 4 });
  });
  test('continue après 999', () => expect(attribuerNumero({ 'F-2027': 999 }, 'F', '2027-05-01').numero).toBe('F-2027-1000'));
});

describe('fixerDepart', () => {
  test('reprend une numérotation existante', () => {
    const c = fixerDepart({}, 'F', 2027, 32);
    expect(attribuerNumero(c, 'F', '2027-01-04').numero).toBe('F-2027-032');
  });
  test('refuse après la première émission, ou pour un rang invalide', () => {
    expect(() => fixerDepart({ 'F-2027': 1 }, 'F', 2027, 32)).toThrow(RangeError);
    expect(() => fixerDepart({}, 'F', 2027, 0)).toThrow(RangeError);
    expect(() => fixerDepart({}, 'F', 2027, 1.5)).toThrow(RangeError);
  });
});

describe('lireNumero', () => {
  test('retrouve la série, l’année et le rang', () => expect(lireNumero('F-2027-032')).toEqual({ serie: 'F', annee: 2027, rang: 32 }));
  test.each(['F-2027-000', 'F-2027-0032', 'X-2027-001', 'F-27-001', 'F-2027-1', ''])('refuse « %s »', n => expect(lireNumero(n)).toBeNull());
  test('relit un rang au-delà de 999', () => expect(lireNumero('F-2027-1000')?.rang).toBe(1000));
});

describe('verifierDateEmission', () => {
  test('rien à signaler pour la première émission, le même jour ou les 60 jours suivants', () => {
    expect(verifierDateEmission('2027-01-04', null)).toBe('normale');
    expect(verifierDateEmission('2027-01-04', '2027-01-04')).toBe('normale');
    expect(verifierDateEmission('2027-03-05', '2027-01-04')).toBe('normale');
  });
  test('signale une horloge reculée ou très en avance', () => {
    expect(verifierDateEmission('2027-01-03', '2027-01-04')).toBe('anterieure');
    expect(verifierDateEmission('2027-03-06', '2027-01-04')).toBe('lointaine');
  });
});
