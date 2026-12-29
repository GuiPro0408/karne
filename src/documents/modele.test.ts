import { describe, expect, test } from 'vitest';
import { calculerTotaux } from '../domaine/calculs';
import { CLIENT_EXEMPLE, ENTREPRISE_EXEMPLE } from '../domaine/exemple-donnees';
import { LIGNES_EXEMPLE } from '../domaine/exemple';
import { calculerAvoir } from '../domaine/avoirs';
import { decrireFeuille, lignesAvoir, type ContenuFeuille } from './modele';

const remise = { type: 'pourcentage', valeur: 500 } as const;
const contenu = (plus: Partial<ContenuFeuille> = {}): ContenuFeuille => {
  const c = { type: 'devis' as const, langue: 'en' as const, numero: 'D-2026-001', jour: '2026-12-29', limite: '2027-01-28', origine: null, entreprise: ENTREPRISE_EXEMPLE, client: CLIENT_EXEMPLE, lignes: LIGNES_EXEMPLE, remise, acompte: { type: 'pourcentage' as const, valeur: 3000 }, note: 'Note', logo: null, demo: false, ...plus };
  return { ...c, totaux: calculerTotaux({ lignes: c.lignes, remise: c.remise, tva: c.entreprise.tva }) };
};

describe('decrireFeuille', () => {
  test('anglais : montants, dates et ponctuation', () => {
    const m = decrireFeuille(contenu());
    expect([m.titre, m.numero, m.total]).toEqual(['Quote', 'No. D-2026-001', ['Total Rs', '48,633.73']]);
    expect(m.sommes).toEqual([['Subtotal', '44,516.00'], ['Discount 5%', '−2,225.80'], ['Subject to VAT', '42,290.20'], ['VAT 15%', '6,343.53']]);
    expect(m.acompte).toEqual([['Deposit requested 30%:', 'Rs\u00a014,590.12'], ['Balance after deposit:', 'Rs\u00a034,043.61']]);
    expect(m.souche).toContainEqual(['Valid until', '28 January 2027']);
    expect(m.lignes[1]).toEqual({ designation: 'Plan de travail, pose comprise', mention: null, quantite: '3.2 m', prix: '4,200.00', montant: '13,440.00' });
  });
  test('français', () => {
    const m = decrireFeuille(contenu({ langue: 'fr' }));
    expect([m.titre, m.numero, m.total[1]]).toEqual(['Devis', 'N° D-2026-001', '48\u202f633.73']);
    expect(m.sommes[3]).toEqual(['TVA 15\u00a0%', '6\u202f343.53']); expect(m.acompte[0]![0]).toBe('Acompte demandé 30\u00a0%\u00a0:');
  });
  test('ligne non soumise à la TVA : signalée, avec son sous-total', () => {
    const m = decrireFeuille(contenu({ lignes: [LIGNES_EXEMPLE[0]!, { ...LIGNES_EXEMPLE[3]!, soumiseTva: false }] }));
    expect(m.lignes.map(l => l.mention)).toEqual([null, 'Not subject to VAT']); expect(m.sommes.map(s => s[0])).toContain('Not subject to VAT');
  });
  test.each(['en', 'fr'] as const)('non-assujetti (%s) : pas un mot de TVA, même si le client en a un numéro', langue => {
    const m = decrireFeuille(contenu({ langue, entreprise: { ...ENTREPRISE_EXEMPLE, tva: null }, client: { ...CLIENT_EXEMPLE, numeroTva: 'DEMO-9' }, lignes: LIGNES_EXEMPLE.map(l => ({ ...l, soumiseTva: false })) }));
    expect(JSON.stringify(m)).not.toMatch(/VAT|TVA|DEMO-9/);
  });
  test('brouillon sans client ni remise ni acompte', () => {
    const m = decrireFeuille(contenu({ numero: null, client: null, remise: { type: 'aucune' }, acompte: { type: 'aucune' }, entreprise: { ...ENTREPRISE_EXEMPLE, paiement: '' }, note: '' }));
    expect([m.numero, m.souche[0], m.acompte, m.paiement, m.client.nom]).toEqual([null, ['Quote', 'Draft'], [], null, 'Client to choose']); expect(m.sommes.map(s => s[0])).not.toContain('Discount');
  });
  test('la carte d’identité d’un particulier ne s’imprime pas sur un devis', () =>
    expect(JSON.stringify(decrireFeuille(contenu({ client: { ...CLIENT_EXEMPLE, type: 'particulier', carteIdentite: 'SECRET' } })))).not.toContain('SECRET'));
});

describe('facture', () => {
  const facture = (plus: Partial<ContenuFeuille> = {}) => decrireFeuille(contenu({ type: 'facture', numero: 'F-2027-001', jour: '2027-01-04', limite: '2027-02-03', origine: 'D-2026-001', ...plus }));
  test('« VAT INVOICE » bien visible, même en français, pour un assujetti seulement', () => {
    expect([facture().titre, facture().mention]).toEqual(['Invoice', 'VAT INVOICE']); expect([facture({ langue: 'fr' }).titre, facture({ langue: 'fr' }).mention]).toEqual(['Facture', 'VAT INVOICE']);
    const sans = facture({ entreprise: { ...ENTREPRISE_EXEMPLE, tva: null } }); expect(sans.mention).toBeNull(); expect(JSON.stringify(sans)).not.toMatch(/VAT|TVA/);
  });
  test('échéance, acompte et solde datés, tampon du devis accepté', () => {
    const m = facture(); expect(m.dates).toEqual([['Date', '4 January 2027'], ['Due date', '3 February 2027']]); expect(m.souche.at(-1)).toEqual(['Due date', '3 February 2027']);
    expect(m.acompte.map(a => a[0])).toEqual(['Deposit due on order 30%:', 'Balance due by 3 February 2027:']); expect(m.tampon).toEqual(['Accepted', 'quote D-2026-001']); expect(facture({ origine: null }).tampon).toBeNull();
  });
  test('carte d’identité : imprimée sur la facture avec TVA d’un particulier qui l’a donnée, et là seulement', () => {
    const client = { ...CLIENT_EXEMPLE, type: 'particulier' as const, brn: '', carteIdentite: 'DEMO-ID' };
    expect(JSON.stringify(facture({ client }))).toContain('National ID DEMO-ID'); expect(JSON.stringify(facture({ client, entreprise: { ...ENTREPRISE_EXEMPLE, tva: null } }))).not.toContain('DEMO-ID');
  });
});

test('avoir : la facture visée, les lignes corrigées seulement, pas d’échéance ni d’acompte', () => {
  const f = { lignes: LIGNES_EXEMPLE, remise, tva: ENTREPRISE_EXEMPLE.tva }; const quantites = [0, 0, 2000, 0];
  const m = decrireFeuille({ ...contenu({ type: 'avoir', numero: 'A-2027-001', jour: '2027-01-10', limite: null, origine: 'F-2027-001', note: 'Deux en trop' }), ...lignesAvoir(f.lignes, quantites, calculerAvoir(f, [], quantites)) });
  expect([m.titre, m.mention, m.lignes.map(l => [l.designation, l.quantite, l.montant])]).toEqual(['Credit note', null, [['Charnières à fermeture douce', '2 pièces', '371.00']]]);
  expect(m.dates).toEqual([['Date', '10 January 2027'], ['Corrects invoice', 'F-2027-001']]); expect(m.total).toEqual(['Total credited Rs', '405.32']); expect([m.acompte, m.tampon, m.paiement]).toEqual([[], null, null]);
  expect(m.sommes).toEqual([['Subtotal', '371.00'], ['Discount 5%', '−18.55'], ['Subject to VAT', '352.45'], ['VAT 15%', '52.87']]);
});
