/** Débuts et longueurs des grands réseaux. Plus large, la règle prendrait des comptes bancaires pour des cartes. */
const CARTE = /^(4\d{15}|4\d{18}|5[1-5]\d{14}|2[2-7]\d{14}|3[47]\d{13}|6(?:011|5\d\d)\d{12})$/;
/** Les façons habituelles de grouper les chiffres : une suite de prix ne doit pas passer pour une carte. */
const GROUPES = new Set(['16', '15', '19', '4-4-4-4', '4-6-5', '4-4-4-4-3', '8-8', '6-10']);
const SUITE = /\d+(?:[^\dA-Za-z\n]{1,3}\d+)*/g;

const cleValide = (chiffres: string): boolean =>
  [...chiffres].reverse().map(Number).reduce((s, c, i) => s + (i % 2 ? (c > 4 ? c * 2 - 9 : c * 2) : c), 0) % 10 === 0;

/** Position du numéro dans une suite de chiffres, ou -1. Ce qui suit (date, code) ne le cache pas. */
function debutCarte(suite: string): number {
  const groupes = [...suite.matchAll(/\d+/g)];
  for (let i = 0; i < groupes.length; i++) {
    for (let j = i + 1; j <= Math.min(i + 5, groupes.length); j++) {
      const g = groupes.slice(i, j).map(m => m[0]);
      const chiffres = g.join('');
      if (GROUPES.has(g.map(x => x.length).join('-')) && CARTE.test(chiffres) && cleValide(chiffres)) return groupes[i]!.index;
    }
  }
  return -1;
}

export const ressembleACarte = (texte: string): boolean => (texte.match(SUITE) ?? []).some(s => debutCarte(s) >= 0);

/** Identifiants et images : écrits par Karne, jamais par l'utilisateur. */
const IGNORES = new Set(['id', 'clientId', 'devisId', 'factureId', 'remplace', 'cible', 'logo', 'base64']);

export function contientCarte(x: unknown): boolean {
  if (typeof x === 'string') return ressembleACarte(x);
  return typeof x === 'object' && x !== null && Object.entries(x).some(([k, v]) => !IGNORES.has(k) && contientCarte(v));
}

/** La même valeur sans les numéros de carte ni ce qui les suit : date et code partent avec. */
export function sansCarte<T>(x: T): T {
  if (typeof x === 'string') return x.replace(SUITE, s => { const d = debutCarte(s); return d < 0 ? s : s.slice(0, d); }) as T;
  if (Array.isArray(x)) return x.map(sansCarte) as T;
  if (typeof x !== 'object' || x === null) return x;
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, IGNORES.has(k) ? v : sansCarte(v)])) as T;
}
