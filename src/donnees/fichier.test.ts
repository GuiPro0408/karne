import { beforeAll, describe, expect, test } from 'vitest';
import { DONNEES_EXEMPLE } from '../domaine/exemple-donnees';
import { ErreurSauvegarde } from '../domaine/sauvegarde';
import { creerCle, type Cle } from './chiffrement';
import { ecrireFichier, lireFichier, type Entete } from './fichier';

const ENTETE: Entete = { creeLe: '2027-01-04T06:32:00.000Z', origine: 'o1', copie: 'c1', revision: 12 };
const code = async (p: Promise<unknown>) => p.then(() => null, e => (e instanceof ErreurSauvegarde ? e.code : e));
const changer = (t: string, f: (e: Record<string, unknown>) => void) => { const e = JSON.parse(t); f(e); return JSON.stringify(e); };
let cle: Cle; let clair: string; let chiffre: string;
beforeAll(async () => {
  cle = await creerCle('Ti pima 🌶 2027');
  clair = await ecrireFichier(DONNEES_EXEMPLE, ENTETE, null);
  chiffre = await ecrireFichier(DONNEES_EXEMPLE, ENTETE, cle);
});

describe('aller-retour', () => {
  test('sans mot de passe, rien n’est perdu', async () =>
    expect(await lireFichier(clair)).toEqual({ entete: ENTETE, chiffre: false, donnees: DONNEES_EXEMPLE }));
  test('avec mot de passe, rien n’est perdu et rien n’est lisible', async () => {
    expect(await lireFichier(chiffre, 'Ti pima 🌶 2027')).toEqual({ entete: ENTETE, chiffre: true, donnees: DONNEES_EXEMPLE });
    for (const secret of ['Zetwal', 'Lakaz', 'F-2027-001', 'pima']) expect(chiffre).not.toContain(secret);
  });
  test('accepte la marque d’encodage et les espaces ajoutés par un autre logiciel', async () =>
    expect((await lireFichier('\uFEFF' + clair + '\r\n')).donnees).toEqual(DONNEES_EXEMPLE));
  test('deux écritures chiffrées diffèrent toujours : le vecteur ne se répète pas', async () => {
    const autre = await ecrireFichier(DONNEES_EXEMPLE, ENTETE, cle);
    expect(JSON.parse(autre).chiffrement.vecteur).not.toBe(JSON.parse(chiffre).chiffrement.vecteur);
    expect(JSON.parse(autre).contenu).not.toBe(JSON.parse(chiffre).contenu);
  });
});

describe('mot de passe', () => {
  test('requis puis faux', async () => {
    expect(await code(lireFichier(chiffre))).toBe('mot_de_passe_requis');
    expect(await code(lireFichier(chiffre, ''))).toBe('mot_de_passe_requis');
    expect(await code(lireFichier(chiffre, 'autre'))).toBe('mot_de_passe_faux');
  });
  test('le même mot tapé sur un autre clavier, accents composés ou non, ouvre le fichier', async () => {
    const t = await ecrireFichier(DONNEES_EXEMPLE, ENTETE, await creerCle('d\u00e9j\u00e0'));
    expect((await lireFichier(t, 'de\u0301ja\u0300')).chiffre).toBe(true);
  });
  test('la clé gardée ne peut pas être exportée', async () => {
    expect(cle.cle.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', cle.cle)).rejects.toThrow();
  });
  test('refuse un mot de passe vide', async () => expect(creerCle('')).rejects.toThrow(RangeError));
});

describe('fichier abîmé', () => {
  test('tronqué, à n’importe quel endroit', async () => {
    for (const t of [clair, chiffre]) for (const part of [0.1, 0.5, 0.9, 0.999]) expect(await code(lireFichier(t.slice(0, Math.floor(t.length * part))))).toBe('abimee');
  });
  test('un seul caractère changé dans le contenu', async () => {
    const i = clair.indexOf('Lakaz'); expect(i).toBeGreaterThan(0);
    expect(await code(lireFichier(clair.slice(0, i) + 'X' + clair.slice(i + 1)))).toBe('abimee');
    expect(await code(lireFichier(changer(chiffre, e => { e.contenu = 'AAAA' + (e.contenu as string).slice(4); }), 'Ti pima 🌶 2027'))).toBe('abimee');
  });
  test('l’en-tête est protégé aussi', async () => {
    expect(await code(lireFichier(changer(clair, e => { e.revision = 99; })))).toBe('abimee');
    expect(await code(lireFichier(changer(clair, e => { e.origine = 'zz'; })))).toBe('abimee');
  });
  test('un autre fichier n’est pas une sauvegarde', async () => {
    for (const t of ['', 'bonjour', '{}', '[]', 'null', '{"format":"autre"}', '%PDF-1.7']) expect(await code(lireFichier(t))).toBe('pas_une_sauvegarde');
  });
  test('une version plus récente est reconnue avant tout autre contrôle', async () =>
    expect(await code(lireFichier(changer(clair, e => { e.version = 2; e.nouveau = 1; })))).toBe('version_trop_recente'));
  test('un nombre de tours démesuré est refusé sans calcul', async () => {
    const debut = performance.now();
    expect(await code(lireFichier(changer(chiffre, e => { (e.chiffrement as { iterations: number }).iterations = 4e9; }), 'x'))).toBe('abimee');
    expect(performance.now() - debut).toBeLessThan(500);
  });
  test('un contenu intact mais incohérent est refusé', async () => {
    const d = structuredClone(DONNEES_EXEMPLE); d.factures[0]!.emission!.totaux.total = 1;
    expect(await code(lireFichier(await ecrireFichier(d, ENTETE, null)))).toBe('incoherente');
  });
});
