import type { Langue } from './argent';

/** Un jour du calendrier, AAAA-MM-JJ, sans heure : il se compare comme un texte. */
export type Jour = string;

const JOUR_MS = 86_400_000;
const A_MAURICE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Indian/Mauritius', year: 'numeric', month: '2-digit', day: '2-digit' });

export function jourAMaurice(instant: Date): Jour {
  const p = Object.fromEntries(A_MAURICE.formatToParts(instant).map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}`;
}

function enMs(jour: Jour): number {
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(jour) ? Date.parse(jour + 'T00:00:00Z') : NaN;
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== jour) throw new RangeError(`Date invalide : ${jour}`);
  return ms;
}

export function jourValide(texte: string): boolean {
  try { return enMs(texte) >= enMs('1900-01-01'); } catch { return false; }
}

export const ajouterJours = (jour: Jour, nombre: number): Jour => new Date(enMs(jour) + nombre * JOUR_MS).toISOString().slice(0, 10);

export const joursEntre = (debut: Jour, fin: Jour): number => (enMs(fin) - enMs(debut)) / JOUR_MS;

export const estDepasse = (limite: Jour, aujourdhui: Jour): boolean => joursEntre(limite, aujourdhui) > 0;

export function formaterJour(jour: Jour, langue: Langue): string {
  const texte = new Intl.DateTimeFormat(langue === 'fr' ? 'fr-FR' : 'en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(enMs(jour));
  return langue === 'fr' ? texte.replace(/^1 /, '1er ') : texte;
}

const HEURE = new Intl.DateTimeFormat('en-GB', { timeZone: 'Indian/Mauritius', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export const formaterInstant = (ms: number, langue: Langue): string =>
  `${formaterJour(jourAMaurice(new Date(ms)), langue)} ${langue === 'fr' ? 'à' : 'at'} ${HEURE.format(ms)}`;
