/** Montants en centimes, quantités en millièmes, pourcentages en centièmes de pour cent : toujours des entiers. */
export type Centimes = number;
export type Milliemes = number;
export type Centiemes = number;
export type Langue = 'fr' | 'en';

export const MONTANT_MAX: Centimes = 99_999_999_999;
export const QUANTITE_MAX: Milliemes = 999_999_999;

function sur(n: number): number {
  if (!Number.isSafeInteger(n)) throw new RangeError('Montant trop grand pour être calculé exactement');
  return n;
}

/** valeur × numerateur ÷ denominateur, au plus proche, la moitié vers le haut. Le seul arrondi du projet. */
export function proportion(valeur: number, numerateur: number, denominateur: number): number {
  for (const n of [valeur, numerateur, denominateur]) {
    if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('Un calcul attend des entiers positifs');
  }
  if (denominateur === 0) throw new RangeError('Division par zéro');
  const d = BigInt(denominateur);
  return sur(Number((2n * BigInt(valeur) * BigInt(numerateur) + d) / (2n * d)));
}

export const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => sur(a + b), 0);

const ESPACES = /[\s\u00a0\u202f]+/g;

function assembler(entier: string | undefined, decimales: string | undefined, precision: number, max: number): number | null {
  if (!entier && !decimales) return null;
  const n = Number((entier ?? '').replace(/\D/g, '') + (decimales ?? '').padEnd(precision, '0'));
  return Number.isSafeInteger(n) && n <= max ? n : null;
}

const SIMPLE = (decimales: number) => new RegExp(`^(\\d+|\\d{1,3}(?: \\d{3})+)?(?:[.,](\\d{0,${decimales}}))?$`);
const MILLIERS_ANGLAIS = /^(\d{1,3}(?:,\d{3})+)(?:\.(\d{0,2}))?$/;
const MILLIERS_POINT = /^(\d{1,3}(?:\.\d{3})+),(\d{0,2})$/;

/** Lit un montant tapé au clavier. Renvoie null plutôt que de deviner une saisie ambiguë. */
export function lireMontant(texte: string): Centimes | null {
  const t = texte.replace(ESPACES, ' ').trim().replace(/^Rs\.? ?/i, '');
  const m = SIMPLE(2).exec(t) ?? MILLIERS_ANGLAIS.exec(t) ?? MILLIERS_POINT.exec(t);
  return m ? assembler(m[1], m[2], 2, MONTANT_MAX) : null;
}

const MILLIERS_QUANTITE = /^([1-9]\d{0,2}(?:,\d{3})+)(?:\.(\d{0,3}))?$/;

/** « 1,250 » vaut mille deux cent cinquante en anglais, un et quart en français. */
export function lireQuantite(texte: string, langue: Langue): Milliemes | null {
  const t = texte.replace(ESPACES, ' ').trim();
  const m = (langue === 'en' ? MILLIERS_QUANTITE.exec(t) : null) ?? SIMPLE(3).exec(t);
  return m ? assembler(m[1], m[2], 3, QUANTITE_MAX) : null;
}

export function lirePourcentage(texte: string): Centiemes | null {
  const m = SIMPLE(2).exec(texte.replace('%', '').replace(ESPACES, ' ').trim());
  return m ? assembler(m[1], m[2], 2, 10_000) : null;
}

function grouper(entier: number, langue: Langue): string {
  return String(entier).replace(/\B(?=(\d{3})+$)/g, langue === 'fr' ? '\u202f' : ',');
}

export function formaterMontant(centimes: Centimes, langue: Langue): string {
  const n = Math.abs(centimes);
  return (centimes < 0 ? '−' : '') + grouper(Math.floor(n / 100), langue) + '.' + String(n % 100).padStart(2, '0');
}

export function formaterQuantite(milliemes: Milliemes, langue: Langue): string {
  const decimales = String(milliemes % 1000).padStart(3, '0').replace(/0+$/, '');
  return grouper(Math.floor(milliemes / 1000), langue) + (decimales && '.' + decimales);
}

export function formaterPourcentage(centiemes: Centiemes): string {
  const decimales = String(centiemes % 100).padStart(2, '0').replace(/0+$/, '');
  return Math.floor(centiemes / 100) + (decimales && '.' + decimales);
}
