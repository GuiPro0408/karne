import { MONTANT_MAX, proportion, somme, type Centiemes, type Centimes, type Milliemes } from './argent';

export interface Ligne {
  designation: string;
  quantite: Milliemes;
  unite: string;
  prixUnitaire: Centimes;
  /** Sans effet pour une entreprise non assujettie. */
  soumiseTva: boolean;
}

/** Une remise ou un acompte : en pourcentage, ou en montant fixe. */
export type Part = { type: 'aucune' } | { type: 'pourcentage'; valeur: Centiemes } | { type: 'montant'; valeur: Centimes };

export interface Contenu {
  lignes: Ligne[];
  remise: Part;
  /** null pour une entreprise non assujettie : aucune TVA à calculer ni à montrer. */
  tva: { taux: Centiemes } | null;
}

export interface TotauxTva {
  taux: Centiemes;
  /** Montant soumis à la TVA, après remise. */
  base: Centimes;
  /** Montant non soumis, après remise. */
  nonSoumis: Centimes;
  /** Part de la remise portée par les lignes soumises. */
  remiseBase: Centimes;
  montant: Centimes;
}

export interface Totaux {
  montants: Centimes[];
  sousTotal: Centimes;
  remise: Centimes;
  net: Centimes;
  tva: TotauxTva | null;
  total: Centimes;
}

export const montantLigne = (prixUnitaire: Centimes, quantite: Milliemes): Centimes => proportion(prixUnitaire, quantite, 1000);

export function calculerPart(total: Centimes, part: Part): Centimes {
  if (part.type === 'aucune') return 0;
  return part.type === 'montant' ? Math.min(part.valeur, total) : proportion(total, Math.min(part.valeur, 10_000), 10_000);
}

export const sommeSoumise = (lignes: readonly Ligne[], montants: readonly Centimes[]): Centimes =>
  somme(montants.filter((_, i) => lignes[i]?.soumiseTva));

/** L'ordre unique des calculs : lignes, sous-total, remise, TVA, total. */
export function calculerTotaux({ lignes, remise: demande, tva }: Contenu): Totaux {
  const montants = lignes.map(l => montantLigne(l.prixUnitaire, l.quantite));
  const sousTotal = somme(montants);
  const remise = calculerPart(sousTotal, demande);
  const net = sousTotal - remise;
  if (!tva) return { montants, sousTotal, remise, net, tva: null, total: net };

  const soumis = sommeSoumise(lignes, montants);
  const remiseBase = sousTotal === 0 ? 0 : proportion(remise, soumis, sousTotal);
  const base = soumis - remiseBase;
  const montant = proportion(base, tva.taux, 10_000);
  return { montants, sousTotal, remise, net, tva: { taux: tva.taux, base, nonSoumis: net - base, remiseBase, montant }, total: somme([net, montant]) };
}

export function calculerAcompte(total: Centimes, demande: Part): { acompte: Centimes; solde: Centimes } {
  const acompte = calculerPart(total, demande);
  return { acompte, solde: total - acompte };
}

/** Pour la saisie : null si le document dépasse ce que l'outil calcule et affiche exactement. */
export function calculerSiPossible(contenu: Contenu): Totaux | null {
  try {
    const t = calculerTotaux(contenu);
    return Math.max(t.total, t.sousTotal) <= MONTANT_MAX ? t : null;
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
}
