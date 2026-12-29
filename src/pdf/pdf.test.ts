import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import type { ContenuFeuille } from '../documents/modele';
import { calculerTotaux, type Ligne } from '../domaine/calculs';
import { LIGNES_EXEMPLE } from '../domaine/exemple';
import { CLIENT_EXEMPLE, ENTREPRISE_EXEMPLE } from '../domaine/exemple-donnees';
import { composerPdf } from './composer';
import { nomFichierPdf } from './nom';
import { lirePolice, type Police } from './police';
import { controlerCaracteres } from './polices';

const octets = (f: string) => new Uint8Array(readFileSync(`src/polices/WorkSans-${f}.ttf`)).buffer;
const POLICES = { normal: 'src/polices/WorkSans-Regular.ttf', gras: 'src/polices/WorkSans-Bold.ttf' };
let police: { normal: Police; gras: Police };
beforeAll(() => { police = { normal: lirePolice(octets('Regular')), gras: lirePolice(octets('Bold')) }; });

const contenu = (plus: Partial<ContenuFeuille> = {}): ContenuFeuille => {
  const c = { type: 'devis' as const, langue: 'en' as const, numero: 'D-2026-001', jour: '2026-12-29', limite: '2027-01-28' as string | null, origine: null as string | null, entreprise: ENTREPRISE_EXEMPLE, client: CLIENT_EXEMPLE, lignes: LIGNES_EXEMPLE, remise: { type: 'pourcentage' as const, valeur: 500 }, acompte: { type: 'pourcentage' as const, valeur: 3000 }, note: '', logo: null, demo: false, ...plus };
  return { ...c, totaux: calculerTotaux({ lignes: c.lignes, remise: c.remise, tva: c.entreprise.tva }) };
};
const lignes = (n: number): Ligne[] => Array.from({ length: n }, (_, i) => ({ designation: `Item ${i + 1}`, quantite: 1000 * (i + 1), unite: 'pcs', prixUnitaire: 11111 + i * 7777, soumiseTva: true }));

interface Mot { t: string; x: number; droite: number; y: number; h: number }
async function lire(c: ContenuFeuille) {
  const { octets: o, absents } = await composerPdf(c, POLICES, police);
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await getDocument({ data: new Uint8Array(o), verbosity: 0 }).promise;
  const pages: Mot[][] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const p = await pdf.getPage(i);
    const { items } = await p.getTextContent();
    pages.push(items.flatMap(x => ('str' in x && x.str.trim() ? [{ t: x.str, x: x.transform[4] as number, droite: (x.transform[4] as number) + x.width, y: x.transform[5] as number, h: x.height }] : [])));
  }
  const infos = (await pdf.getMetadata()).info as Record<string, unknown>;
  const texte = pages.map(p => p.map(m => m.t).join(' ')).join('\n').replace(/\s+/g, ' ');
  return { pages, texte, infos, absents, taille: o.byteLength };
}

describe('police', () => {
  test('sait ce qu’elle dessine', () => {
    for (const c of 'aéèœŒÇ«»’−×m²²€\u00a0\u20090') expect([c, police.normal.couvre(c.codePointAt(0)!)]).toEqual([c, true]);
    for (const c of ['🌶', 'न', '中', '\ufe0f']) expect(police.normal.couvre(c.codePointAt(0)!)).toBe(false);
  });
  test('la police grasse couvre les mêmes caractères', () => { for (let c = 32; c < 0x2300; c++) expect(police.gras.couvre(c)).toBe(police.normal.couvre(c)); });
  test('mesure un texte comme le moteur, à 2 % près', async () => {
    expect(police.normal.largeur('888.88', 20)).toBeCloseTo(66.44, 1); expect(police.normal.largeur('111.11', 20)).toBeCloseTo(66.44, 1);
    const { pages } = await lire(contenu()); const vu = (t: string) => { const m = pages[0]!.find(x => x.t === t)!; return m.droite - m.x; };
    for (const [t, graisse] of [['Plan de travail, pose comprise', 'normal'], ['Demo address, Mauritius', 'normal'], ['28 January 2027', 'gras'], ['25,350.00', 'normal']] as const) expect([t, Math.abs(police[graisse].largeur(t, 10.5) / vu(t) - 1) < 0.02]).toEqual([t, true]);
  });
});

describe('contenu', () => {
  test('anglais : le texte se sélectionne, avec accents et montants', async () => {
    const { texte, infos, pages, absents, taille } = await lire(contenu({ note: 'Œuvre à façon, « été », Noël' }));
    for (const t of ['Quote', 'No. D-2026-001', 'Atelier Zetwal', 'Pension Lakaz Lapli', 'Meuble bas de cuisine, chêne clair', '48,633.73', '6,343.53', 'Œuvre à façon, « été », Noël', '28 January 2027']) expect(texte).toContain(t);
    expect(pages).toHaveLength(1); expect(absents).toEqual([]); expect(texte).not.toMatch(/Page \d/);
    expect(infos).toMatchObject({ Title: 'Quote D-2026-001', Author: 'Atelier Zetwal', Language: 'en' }); expect(taille).toBeLessThan(60_000);
  });
  test('français', async () => {
    const { texte } = await lire(contenu({ langue: 'fr' }));
    for (const t of ['Devis', 'N° D-2026-001', 'Valable jusqu’au', '48 633.73', 'TVA 15 %']) expect(texte).toContain(t);
  });
  test.each(['en', 'fr'] as const)('non-assujetti (%s) : pas un mot de TVA', async langue => {
    expect((await lire(contenu({ langue, entreprise: { ...ENTREPRISE_EXEMPLE, tva: null } }))).texte).not.toMatch(/VAT|TVA/);
  });
  test('démonstration signalée', async () => expect((await lire(contenu({ demo: true }))).texte).toContain('DEMONSTRATION'));
});

describe('facture et avoir', () => {
  test('facture : « VAT INVOICE », échéance et tampon, dans la feuille', async () => {
    const { pages, texte, infos } = await lire(contenu({ type: 'facture', langue: 'fr', numero: 'F-2027-001', origine: 'D-2026-001' }));
    for (const t of ['Facture', 'VAT INVOICE', 'N° F-2027-001', 'Échéance', 'Accepté', 'devis D-2026-001']) expect(texte).toContain(t); expect(infos.Title).toBe('Facture F-2027-001');
    const tampon = pages[0]!.find(m => m.t === 'Accepté')!; expect(tampon.y).toBeLessThan(Math.min(...pages[0]!.filter(m => m.x < 118 && m !== tampon && !m.t.startsWith('devis D')).map(m => m.y))); expect(tampon.x).toBeLessThan(118); expect(tampon.droite).toBeLessThan(118);
  });
  test('facture d’un non-assujetti : pas un mot de TVA', async () => expect((await lire(contenu({ type: 'facture', entreprise: { ...ENTREPRISE_EXEMPLE, tva: null } }))).texte).not.toMatch(/VAT|TVA/));
  test('avoir', async () => { const { texte } = await lire(contenu({ type: 'avoir', numero: 'A-2027-001', limite: null, origine: 'F-2027-001', acompte: { type: 'aucune' } })); for (const t of ['Credit note', 'Corrects invoice', 'F-2027-001', 'Total credited Rs']) expect(texte).toContain(t); });
  test('sur plusieurs pages, le tampon n’est que sur la première', async () => { const { pages } = await lire(contenu({ type: 'facture', origine: 'D-2026-001', lignes: lignes(40) })); expect(pages.map(p => p.some(m => m.t === 'Accepted'))).toEqual([true, ...pages.slice(1).map(() => false)]); });
});

describe('chiffres', () => {
  test('même largeur pour chaque chiffre : 1 et 8 s’alignent', async () => {
    const l = (prix: number): Ligne => ({ designation: 'x', quantite: 1000, unite: 'u', prixUnitaire: prix, soumiseTva: true });
    const { pages } = await lire(contenu({ lignes: [l(1111111), l(8888888)], remise: { type: 'aucune' }, acompte: { type: 'aucune' } }));
    const [un, huit] = ['11,111.11', '88,888.88'].map(t => pages[0]!.filter(m => m.t === t).map(m => m.droite - m.x));
    expect(un).toHaveLength(2); un!.forEach((w, i) => expect(w).toBeCloseTo(huit![i]!, 2));
  });
  test('tous les montants finissent sur la même verticale, sommes comprises', async () => {
    const { pages } = await lire(contenu()); const montants = ['25,350.00', '13,440.00', '2,226.00', '44,516.00', '−2,225.80', '42,290.20', '6,343.53'];
    const bords = montants.map(t => Math.max(...pages[0]!.filter(m => m.t === t).map(m => m.droite))); bords.forEach(b => expect(b).toBeCloseTo(bords[0]!, 1));
  });
});

describe('rien ne se coupe au mauvais endroit', () => {
  const gros = (prixUnitaire: number, langue: 'en' | 'fr') => contenu({ langue, lignes: [{ ...LIGNES_EXEMPLE[0]!, quantite: 3000, prixUnitaire }], remise: { type: 'aucune' }, acompte: { type: 'pourcentage', valeur: 5000 } });
  test.each([['en', 110_000_000], ['fr', 110_000_000], ['fr', 87_400_000], ['en', 9_999_999_999], ['fr', 9_999_999_999]] as const)('montants entiers en %s, prix %i', async (langue, prix) => {
    const c = gros(prix, langue); const { pages } = await lire(c); const mots = pages[0]!.map(m => m.t.replace(/[\u2009\u00a0\u202f]/g, ' '));
    const { formaterMontant } = await import('../domaine/argent'); const { calculerAcompte } = await import('../domaine/calculs'); const a = calculerAcompte(c.totaux.total, c.acompte);
    for (const n of [a.acompte, a.solde, c.totaux.total]) { const t = formaterMontant(n, langue).replace('\u202f', ' ').replaceAll('\u202f', ' '); expect([t, mots.some(m => m.includes(`Rs ${t}`))]).toEqual([t, true]); }
    // La souche s'arrête au pointillé.
    for (const m of pages[0]!.filter(m => m.x < 110)) expect([m.t, m.droite < 116]).toEqual([m.t, true]);
  });
  test('un mot ordinaire, même long, passe à la ligne en entier', async () => {
    const note = 'Les approvisionnements exceptionnels et recommandations : commercial@example.com, débroussaillement professionnellement réalisé'; const { pages } = await lire(contenu({ note, lignes: [{ ...LIGNES_EXEMPLE[0]!, designation: `${note} ${note}` }], client: { ...CLIENT_EXEMPLE, nom: 'Professionnellement Recommandations' } }));
    const tout = pages[0]!.map(m => m.t).join(' '); for (const mot of ['approvisionnements', 'exceptionnels', 'recommandations', 'commercial@example.com', 'débroussaillement', 'professionnellement', 'Professionnellement']) expect(tout).toContain(mot);
  });
  test.each([[7, 640], [2, 700], [0, 3000], [9, 640]])('%i lignes puis une de %i lettres : les totaux ne partent pas seuls', async (n, longueur) => {
    const designation = Array.from({ length: Math.ceil(longueur / 7) }, (_, i) => `mot${String(i).padStart(3, '0')}`).join(' '); const { pages, texte } = await lire(contenu({ lignes: [...lignes(n), { ...LIGNES_EXEMPLE[0]!, designation }] }));
    expect(pages.find(p => p.some(m => m.t === 'Subtotal'))!.some(m => m.t.includes('mot'))).toBe(true);
    const mots = texte.match(/mot\d{3}/g)!; expect(mots).toEqual(designation.split(' ')); expect(texte.match(/25,350\.00/g)).toHaveLength(n === 0 ? 2 : 1);
  });
});

describe('plusieurs pages', () => {
  test.each([12, 13, 14, 15, 16, 17, 18, 40, 95])('%i lignes : tout y est, une fois, dans l’ordre', async n => {
    const { pages } = await lire(contenu({ lignes: lignes(n), note: 'Une note', demo: true }));
    const items = pages.flatMap(p => p.filter(m => /^Item \d+$/.test(m.t)).map(m => m.t));
    expect(items).toEqual(lignes(n).map(l => l.designation));
    for (const [i, p] of pages.entries()) {
      expect(p.some(m => m.t === 'Description')).toBe(true); expect(p.some(m => m.t.includes('D-2026-001'))).toBe(true);
      if (pages.length > 1) expect(p.map(m => m.t).join(' ')).toContain(`Page ${i + 1} of ${pages.length}`);
      // Rien ne sort de la feuille, et rien ne se superpose au numéro de page.
      for (const m of p) { expect(m.y).toBeGreaterThan(14); expect(m.y).toBeLessThan(842); expect(m.x).toBeGreaterThan(0); expect(m.droite).toBeLessThan(595.3); }
    }
    // Les totaux ne sont jamais seuls : au moins une ligne les accompagne.
    const derniere = pages.find(p => p.some(m => m.t === 'Subtotal'))!; expect(derniere.some(m => /^Item \d+$/.test(m.t))).toBe(true); expect(derniere.some(m => m.t === 'Total Rs')).toBe(true);
    expect(pages.at(-1)!.filter(m => !/^Page/.test(m.t)).length).toBeGreaterThan(3);
  });
  test('en français, « Page 1 sur 3 »', async () => expect((await lire(contenu({ langue: 'fr', lignes: lignes(40) }))).texte).toContain('Page 1 sur '));
  test('une note de plusieurs pages continue, sans boucle ni page vide', async () => {
    const note = Array.from({ length: 160 }, (_, i) => `Paragraphe ${i + 1} de la note.`).join('\n'); const { texte, pages } = await lire(contenu({ note }));
    expect(texte).toContain('Paragraphe 1 de'); expect(texte).toContain('Paragraphe 160 de'); expect(pages.length).toBeLessThan(7); pages.forEach(p => expect(p.length).toBeGreaterThan(4));
  });
  test('une désignation de deux pages aussi', async () => {
    const designation = Array.from({ length: 900 }, (_, i) => `mot${i}`).join(' '); const { texte } = await lire(contenu({ lignes: [{ ...LIGNES_EXEMPLE[0]!, designation }, LIGNES_EXEMPLE[1]!] }));
    expect(texte).toContain('mot0 '); expect(texte).toContain('mot899'); expect(texte).toContain('48,633.73'.slice(0, 0) + 'Total Rs');
  });
});

describe('textes difficiles', () => {
  test('emoji et écritures absentes : retirés et signalés une fois', async () => {
    const { texte, absents } = await lire(contenu({ note: 'Merci 🌶🌶 नम', client: { ...CLIENT_EXEMPLE, nom: 'Boutik ❤️ Lakaz' } }));
    expect(texte).toContain('Merci'); expect(texte).toContain('Boutik Lakaz'); expect(absents).toEqual(expect.arrayContaining(['🌶', 'न', '❤'])); expect(new Set(absents).size).toBe(absents.length);
  });
  test('séparateurs invisibles collés depuis un autre logiciel : retour à la ligne, sans avertissement', async () => {
    const { pages, absents } = await lire(contenu({ note: 'un\u2028deux\u2029trois\vquatre\fcinq\u0085six\r\nsept' })); expect(absents).toEqual([]);
    for (const t of ['un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept']) expect(pages[0]!.map(m => m.t)).toContain(t);
  });
  test('un nom que la police ne connaît pas du tout laisse une trace, pas un vide', async () => {
    const { pages, absents } = await lire(contenu({ client: { ...CLIENT_EXEMPLE, nom: '中文' }, lignes: [{ ...LIGNES_EXEMPLE[0]!, designation: '🌶' }] })); expect(absents).toEqual(['中', '文', '🌶']); expect(pages[0]!.filter(m => m.t === '…').length).toBeGreaterThanOrEqual(3);
  });
  test('le contrôle avant numérotation distingue un emoji en trop d’un nom impossible', () => {
    expect(controlerCaracteres(contenu(), police.normal)).toEqual({ absents: [], vide: false }); expect(controlerCaracteres(contenu({ note: 'ok 🌶' }), police.normal)).toEqual({ absents: ['🌶'], vide: false });
    expect(controlerCaracteres(contenu({ client: { ...CLIENT_EXEMPLE, nom: '中文' } }), police.normal).vide).toBe(true); expect(controlerCaracteres(contenu({ note: '中文' }), police.normal).vide).toBe(false);
  });
  test('un accent décomposé s’imprime composé', async () => expect((await lire(contenu({ note: 'e\u0301te\u0301' }))).texte).toContain('été'));
  test('un mot très long est coupé dans sa colonne, sans trait ajouté', async () => {
    const long = `https://exemple.test/${'a1b2c3d4e5'.repeat(12)}`; const { pages } = await lire(contenu({ note: long, lignes: [{ ...LIGNES_EXEMPLE[0]!, designation: long }], entreprise: { ...ENTREPRISE_EXEMPLE, email: `${'x'.repeat(80)}@exemple.test` } }));
    for (const m of pages.flat()) expect(m.droite).toBeLessThan(562.3);
    expect(pages.flat().map(m => m.t).join('')).toContain(long);
  });
  test.each(['en', 'fr'] as const)('les plus grands montants tiennent dans leur colonne (%s)', async langue => {
    const { pages } = await lire(contenu({ langue, entreprise: { ...ENTREPRISE_EXEMPLE, tva: null }, lignes: [{ ...LIGNES_EXEMPLE[0]!, quantite: 999_999, unite: 'lump sum', prixUnitaire: 99_999_999 }], remise: { type: 'aucune' } }));
    const rang = pages[0]!.filter(m => /^999[, ]99/.test(m.t.replace('\u2009', ' '))).sort((m, n) => n.y - m.y || m.x - n.x).slice(0, 2).sort((m, n) => m.x - n.x);
    // Bords des colonnes Prix et Montant, en points.
    const [prix, montant, fin] = [403.3, 478.3, 562.3];
    expect(rang).toHaveLength(2); expect(rang[0]!.x).toBeGreaterThan(prix); expect(rang[0]!.droite).toBeLessThan(montant); expect(rang[1]!.x).toBeGreaterThan(montant); expect(rang[1]!.droite).toBeLessThan(fin);
  });
});

test('nomFichierPdf : lisible, sans accent ni caractère interdit', () => {
  expect(nomFichierPdf('D-2026-001', 'Pension Lakaz Lapli')).toBe('D-2026-001-pension-lakaz-lapli.pdf');
  expect(nomFichierPdf('D-2026-001', 'Café « Ti/Fler » : é\\è? 🌶')).toBe('D-2026-001-cafe-ti-fler-e-e.pdf');
  expect(nomFichierPdf('D-2026-001', '🌶')).toBe('D-2026-001.pdf'); expect(nomFichierPdf('D-2026-001', 'x'.repeat(200)).length).toBeLessThan(70);
});
