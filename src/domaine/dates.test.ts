import { describe, expect, test } from 'vitest';
import { ajouterJours, estDepasse, formaterInstant, formaterJour, jourAMaurice, jourValide, joursEntre } from './dates';

describe('jourAMaurice', () => {
  test('change de jour à minuit à Maurice, soit 20 h UTC', () => {
    expect(jourAMaurice(new Date('2027-01-03T19:59:59.999Z'))).toBe('2027-01-03');
    expect(jourAMaurice(new Date('2027-01-03T20:00:00Z'))).toBe('2027-01-04');
  });
  test('change d’année à minuit à Maurice', () => {
    expect(jourAMaurice(new Date('2026-12-31T19:59:00Z'))).toBe('2026-12-31');
    expect(jourAMaurice(new Date('2026-12-31T20:00:00Z'))).toBe('2027-01-01');
  });
});

describe('calendrier', () => {
  test('ajoute des jours à travers les mois, les années et le 29 février', () => {
    expect(ajouterJours('2026-12-29', 30)).toBe('2027-01-28');
    expect(ajouterJours('2028-02-28', 1)).toBe('2028-02-29');
    expect(ajouterJours('2027-02-28', 1)).toBe('2027-03-01');
    expect(ajouterJours('2027-01-01', -1)).toBe('2026-12-31');
  });
  test('compte les jours entre deux dates', () => {
    expect(joursEntre('2026-12-29', '2027-01-28')).toBe(30);
    expect(joursEntre('2027-01-28', '2026-12-29')).toBe(-30);
  });
  test('refuse une date qui n’existe pas', () => {
    expect(() => ajouterJours('2027-02-30', 1)).toThrow(RangeError);
    expect(() => ajouterJours('demain', 1)).toThrow(RangeError);
  });
  test('jourValide : ce qu’un champ de date peut contenir de pire', () => {
    expect(jourValide('2027-01-04')).toBe(true);
    for (const j of ['', '20277-01-01', '2027-02-30', '0000-00-00']) expect(jourValide(j)).toBe(false);
  });
  test('une échéance est dépassée à partir du lendemain', () => {
    expect(estDepasse('2027-02-03', '2027-02-03')).toBe(false);
    expect(estDepasse('2027-02-03', '2027-02-04')).toBe(true);
  });
  test('écrit la date dans les deux langues', () => {
    expect(formaterJour('2027-01-04', 'fr')).toBe('4 janvier 2027');
    expect(formaterJour('2027-02-01', 'fr')).toBe('1er février 2027');
    expect(formaterJour('2027-01-04', 'en')).toBe('4 January 2027');
  });
});

test('formaterInstant : date et heure de Maurice', () => {
  const t = Date.parse('2027-01-04T20:05:00Z');
  expect(formaterInstant(t, 'en')).toBe('5 January 2027 at 00:05');
  expect(formaterInstant(t, 'fr')).toBe('5 janvier 2027 à 00:05');
});
