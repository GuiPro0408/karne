import { joursEntre, type Jour } from './dates';

/** D : devis, F : factures, A : avoirs. */
export type Serie = 'D' | 'F' | 'A';
/** Dernier rang attribué, par série et par année : { 'F-2027': 12 }. */
export type Compteurs = Readonly<Record<string, number>>;

const cle = (serie: Serie, annee: number | string) => `${serie}-${annee}`;

/** À appeler dans la transaction qui écrit le document : numéro et document réussissent ou échouent ensemble. */
export function attribuerNumero(compteurs: Compteurs, serie: Serie, jour: Jour): { numero: string; compteurs: Compteurs } {
  const c = cle(serie, jour.slice(0, 4));
  const rang = (compteurs[c] ?? 0) + 1;
  return { numero: `${c}-${String(rang).padStart(3, '0')}`, compteurs: { ...compteurs, [c]: rang } };
}

export function fixerDepart(compteurs: Compteurs, serie: Serie, annee: number, prochain: number): Compteurs {
  const c = cle(serie, annee);
  if (compteurs[c] !== undefined) throw new RangeError('Cette numérotation a déjà commencé');
  if (!Number.isSafeInteger(prochain) || prochain < 1) throw new RangeError('Le numéro de départ est un entier à partir de 1');
  return { ...compteurs, [c]: prochain - 1 };
}

export function lireNumero(numero: string): { serie: Serie; annee: number; rang: number } | null {
  const m = /^([DFA])-(\d{4})-(\d{3}|[1-9]\d{3,})$/.exec(numero);
  const rang = Number(m?.[3]);
  return m && rang > 0 ? { serie: m[1] as Serie, annee: Number(m[2]), rang } : null;
}

/** Une horloge déréglée se signale, elle ne bloque pas : sinon une seule émission datée trop tard arrêterait tout. */
export function verifierDateEmission(aujourdhui: Jour, derniereEmission: Jour | null): 'normale' | 'anterieure' | 'lointaine' {
  const ecart = derniereEmission === null ? 0 : joursEntre(derniereEmission, aujourdhui);
  if (ecart < 0) return 'anterieure';
  return ecart > 60 ? 'lointaine' : 'normale';
}
