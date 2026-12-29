import { describe, expect, test } from 'vitest';
import { actionsDevis, etatDevis, etatFacture, peutRemplacer, type EtatEnregistreDevis, type SuiviDevis, type SuiviFacture } from './etats';

const devis = (etat: EtatEnregistreDevis, remplacePar: string | null = null): SuiviDevis => ({ etat, validite: '2027-01-28', remplacePar });
const AVANT = '2027-01-28'; const APRES = '2027-01-29';

describe('etatDevis', () => {
  test('un devis envoyé expire le lendemain de sa validité', () => {
    expect(etatDevis(devis('envoye'), AVANT)).toBe('envoye');
    expect(etatDevis(devis('envoye'), APRES)).toBe('expire');
  });
  test.each(['brouillon', 'accepte', 'refuse'] as const)('un devis %s n’expire pas', e => expect(etatDevis(devis(e), APRES)).toBe(e));
});

describe('actionsDevis', () => {
  const a = (d: SuiviDevis, factures: ('brouillon' | 'emise' | 'annulee')[] = [], jour = AVANT) => actionsDevis(d, factures, jour);
  test('un brouillon se modifie, s’envoie et se supprime', () =>
    expect(a(devis('brouillon'))).toEqual({ modifier: true, supprimer: true, envoyer: true, nouvelleVersion: false, accepter: 'non', refuser: false, facturer: false }));
  test('un devis envoyé s’accepte directement et ne se modifie plus', () =>
    expect(a(devis('envoye'))).toEqual({ modifier: false, supprimer: false, envoyer: false, nouvelleVersion: true, accepter: 'oui', refuser: true, facturer: false }));
  test('un devis expiré ou refusé s’accepte après confirmation', () => {
    expect(a(devis('envoye'), [], APRES).accepter).toBe('confirmer');
    expect(a(devis('refuse')).accepter).toBe('confirmer');
  });
  test('un devis remplacé ne peut plus rien donner', () =>
    expect(a(devis('refuse', 'D-2027-004'))).toEqual({ modifier: false, supprimer: false, envoyer: false, nouvelleVersion: false, accepter: 'non', refuser: false, facturer: false }));
  test('un devis accepté ne donne qu’une facture active', () => {
    expect(a(devis('accepte')).facturer).toBe(true);
    expect(a(devis('accepte'), ['brouillon']).facturer).toBe(false);
    expect(a(devis('accepte'), ['emise']).facturer).toBe(false);
  });
  test('une facture entièrement annulée permet d’en refaire une', () => {
    expect(a(devis('accepte'), ['annulee']).facturer).toBe(true);
    expect(a(devis('accepte'), ['annulee', 'emise']).facturer).toBe(false);
  });
});

test('peutRemplacer : pas si l’ancien devis a été accepté ou remplacé entre-temps', () => {
  expect(peutRemplacer(devis('envoye'))).toBe(true);
  expect(peutRemplacer(devis('refuse'))).toBe(true);
  expect(peutRemplacer(devis('accepte'))).toBe(false);
  expect(peutRemplacer(devis('refuse', 'D-2027-004'))).toBe(false);
  expect(peutRemplacer(devis('brouillon'))).toBe(false);
});

describe('etatFacture', () => {
  const facture = (plus: Partial<SuiviFacture> = {}): SuiviFacture => ({ emise: true, echeance: '2027-02-03', total: 10000, avoirs: [], mouvements: [], ...plus });
  const paye = (montant: number) => ({ mouvements: [{ id: 'a', sens: 'paiement' as const, montant }] });
  const JOUR = '2027-02-03'; const LENDEMAIN = '2027-02-04';
  test('brouillon, même après l’échéance', () => expect(etatFacture(facture({ emise: false }), LENDEMAIN).etat).toBe('brouillon'));
  test('émise le jour de l’échéance, en retard le lendemain', () => {
    expect(etatFacture(facture(), JOUR).etat).toBe('emise');
    expect(etatFacture(facture(), LENDEMAIN).etat).toBe('en_retard');
  });
  test('payée en partie, puis en retard avec le reste à payer', () => {
    expect(etatFacture(facture(paye(4000)), JOUR).etat).toBe('payee_en_partie');
    expect(etatFacture(facture(paye(4000)), LENDEMAIN)).toMatchObject({ etat: 'en_retard', reste: 6000 });
  });
  test('payée, même après l’échéance', () => expect(etatFacture(facture(paye(10000)), LENDEMAIN)).toMatchObject({ etat: 'payee', reste: 0 }));
  test('un avoir partiel et un paiement du reste soldent la facture', () => expect(etatFacture(facture({ ...paye(7500), avoirs: [2500] }), LENDEMAIN).etat).toBe('payee'));
  test('annulée par avoir, avec le montant à rembourser si elle était payée', () => {
    expect(etatFacture(facture({ avoirs: [4000, 6000] }), LENDEMAIN).etat).toBe('annulee');
    expect(etatFacture(facture({ ...paye(10000), avoirs: [10000] }), LENDEMAIN)).toMatchObject({ etat: 'annulee', aRembourser: 10000 });
  });
  test('une facture offerte s’annule quand toutes ses lignes sont corrigées', () => expect(etatFacture(facture({ total: 0, toutCorrige: true }), JOUR).etat).toBe('annulee'));
  test('une facture offerte est payée, pas annulée', () => expect(etatFacture(facture({ total: 0 }), JOUR).etat).toBe('payee'));
});
