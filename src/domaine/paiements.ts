import { somme, type Centimes } from './argent';

/** Rien ne s'efface : une erreur se corrige par une annulation qui vise le mouvement. */
export type Mouvement =
  | { id: string; sens: 'paiement' | 'remboursement'; montant: Centimes }
  | { id: string; sens: 'annulation'; cible: string };

export interface Solde {
  /** Paiements moins remboursements, hors mouvements annulés. */
  paye: Centimes;
  corrige: Centimes;
  reste: Centimes;
  aRembourser: Centimes;
}

export type RefusMouvement = 'montant_invalide' | 'depasse_le_reste' | 'rien_a_rembourser' | 'cible_invalide' | 'deja_annule' | 'deja_rembourse' | 'identifiant_deja_utilise';

export function calculerSolde(total: Centimes, avoirs: readonly Centimes[], mouvements: readonly Mouvement[]): Solde {
  const annules = new Set(mouvements.flatMap(m => (m.sens === 'annulation' ? [m.cible] : [])));
  const actifs = (sens: 'paiement' | 'remboursement') => somme(mouvements.flatMap(m => (m.sens === sens && !annules.has(m.id) ? [m.montant] : [])));
  const paye = actifs('paiement') - actifs('remboursement');
  const corrige = somme(avoirs);
  const ecart = total - corrige - paye;
  return { paye, corrige, reste: Math.max(ecart, 0), aRembourser: Math.max(-ecart, 0) };
}

/** La raison de refuser un mouvement, ou null s'il peut être enregistré. */
export function refusMouvement(total: Centimes, avoirs: readonly Centimes[], mouvements: readonly Mouvement[], nouveau: Mouvement): RefusMouvement | null {
  if (mouvements.some(m => m.id === nouveau.id)) return 'identifiant_deja_utilise';
  if (nouveau.sens === 'annulation') {
    const cible = mouvements.find(m => m.id === nouveau.cible);
    if (!cible || cible.sens === 'annulation') return 'cible_invalide';
    if (mouvements.some(m => m.sens === 'annulation' && m.cible === cible.id)) return 'deja_annule';
    return calculerSolde(total, avoirs, [...mouvements, nouveau]).paye < 0 ? 'deja_rembourse' : null;
  }
  if (!Number.isSafeInteger(nouveau.montant) || nouveau.montant <= 0) return 'montant_invalide';
  const { reste, aRembourser } = calculerSolde(total, avoirs, mouvements);
  if (nouveau.sens === 'paiement') return nouveau.montant > reste ? 'depasse_le_reste' : null;
  return nouveau.montant > aRembourser ? 'rien_a_rembourser' : null;
}
