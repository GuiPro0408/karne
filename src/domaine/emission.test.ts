import { describe, expect, test } from 'vitest';
import { controlerEmission, type AControler } from './emission';
import { LIGNES_EXEMPLE } from './exemple';

const complet: AControler = {
  entreprise: { nom: 'Atelier Zetwal', adresse: 'Adresse de démonstration', brn: 'DEMO-0001', tva: { taux: 1500, numero: 'DEMO-0001' } },
  client: { nom: 'Pension Lakaz Lapli', type: 'entreprise', brn: 'DEMO-0002' },
  lignes: LIGNES_EXEMPLE,
};
const vide = { ...complet, entreprise: { ...complet.entreprise, adresse: ' ', brn: '' } };

describe('controlerEmission', () => {
  test('rien à signaler quand tout est rempli', () => {
    for (const t of ['devis', 'facture', 'avoir'] as const) expect(controlerEmission(t, complet)).toEqual({ bloquants: [], avertissements: [] });
  });
  test('adresse et BRN : bloquent un assujetti, avertissent un non-assujetti', () => {
    expect(controlerEmission('facture', vide)).toEqual({ bloquants: ['adresse', 'brn'], avertissements: [] });
    expect(controlerEmission('avoir', { ...vide, entreprise: { ...vide.entreprise, tva: null } })).toEqual({ bloquants: [], avertissements: ['adresse', 'brn'] });
  });
  test('un assujetti sans numéro de TVA est bloqué', () =>
    expect(controlerEmission('facture', { ...complet, entreprise: { ...complet.entreprise, tva: { taux: 1500, numero: '' } } }).bloquants).toEqual(['numero_tva']));
  test('BRN manquant : seulement pour un client entreprise', () => {
    expect(controlerEmission('facture', { ...complet, client: { nom: 'X', type: 'entreprise', brn: '' } })).toEqual({ bloquants: [], avertissements: ['brn_client'] });
    expect(controlerEmission('facture', { ...complet, client: { nom: 'X', type: 'particulier', brn: '' } })).toEqual({ bloquants: [], avertissements: [] });
  });
  test('un devis n’exige que l’entreprise, le client et une ligne', () => {
    expect(controlerEmission('devis', { ...vide, client: { nom: 'X', type: 'entreprise', brn: '' } })).toEqual({ bloquants: [], avertissements: [] });
    expect(controlerEmission('devis', { entreprise: { nom: ' ', adresse: '', brn: '', tva: null }, client: null, lignes: [] }).bloquants).toEqual(['nom', 'client', 'lignes']);
  });
  test('refuse une ligne sans désignation ou sans quantité, accepte une ligne offerte', () => {
    const avec = (plus: object) => controlerEmission('facture', { ...complet, lignes: [{ ...LIGNES_EXEMPLE[0]!, ...plus }] }).bloquants;
    expect(avec({ designation: '  ' })).toEqual(['ligne_incomplete']);
    expect(avec({ quantite: 0 })).toEqual(['ligne_incomplete']);
    expect(avec({ prixUnitaire: 0 })).toEqual([]);
  });
});
