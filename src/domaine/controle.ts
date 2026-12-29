import { ajouterJours, type Jour } from './dates';

/** Petits contrôles de forme pour des données venues d'un fichier. Un champ inconnu est refusé, jamais effacé en silence. */
export type Controle<T> = (x: unknown, chemin: string) => T;

export class FormeInattendue extends Error {}

const refuser = (chemin: string, attendu: string): never => { throw new FormeInattendue(`${chemin} : ${attendu}`); };

export const texte: Controle<string> = (x, c) => (typeof x === 'string' ? x : refuser(c, 'texte attendu'));
export const booleen: Controle<boolean> = (x, c) => (typeof x === 'boolean' ? x : refuser(c, 'oui ou non attendu'));
export const entier = (min = 0, max = Number.MAX_SAFE_INTEGER): Controle<number> => (x, c) =>
  Number.isSafeInteger(x) && (x as number) >= min && (x as number) <= max ? (x as number) : refuser(c, 'entier attendu');
export const identifiant: Controle<string> = (x, c) => texte(x, c) || refuser(c, 'identifiant vide');
export const jour: Controle<Jour> = (x, c) => { try { return ajouterJours(texte(x, c), 0); } catch { return refuser(c, 'date attendue'); } };
export const parmi = <T extends string>(...valeurs: T[]): Controle<T> => (x, c) => (valeurs.includes(x as T) ? (x as T) : refuser(c, 'valeur inconnue'));
export const nul = <T>(controle: Controle<T>): Controle<T | null> => (x, c) => (x === null ? null : controle(x, c));
export const liste = <T>(controle: Controle<T>): Controle<T[]> => (x, c) =>
  Array.isArray(x) ? x.map((v, i) => controle(v, `${c}[${i}]`)) : refuser(c, 'liste attendue');

function enregistrement(x: unknown, c: string): Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : refuser(c, 'objet attendu');
}

export const objet = <T extends object>(champs: { [K in keyof T]-?: Controle<T[K]> }): Controle<T> => (x, c) => {
  const source = enregistrement(x, c);
  for (const cle of Object.keys(source)) if (!Object.hasOwn(champs, cle)) refuser(`${c}.${cle}`, 'champ inconnu');
  return Object.fromEntries(Object.entries(champs).map(([cle, controle]) => [cle, (controle as Controle<unknown>)(source[cle], `${c}.${cle}`)])) as T;
};

export const dictionnaire = <T>(cle: RegExp, controle: Controle<T>): Controle<Record<string, T>> => (x, c) =>
  Object.fromEntries(Object.entries(enregistrement(x, c)).map(([k, v]) => [cle.test(k) ? k : refuser(`${c}.${k}`, 'nom inconnu'), controle(v, `${c}.${k}`)]));

/** Choisit le contrôle d'après un champ : `type` pour une remise, `sens` pour un mouvement. */
export const selon = <T>(champ: string, cas: Record<string, Controle<T>>): Controle<T> => (x, c) => {
  const choix = enregistrement(x, c)[champ];
  const controle = typeof choix === 'string' && Object.hasOwn(cas, choix) ? cas[choix] : undefined;
  return controle ? controle(x, c) : refuser(`${c}.${champ}`, 'valeur inconnue');
};
