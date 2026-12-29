import { somme, type Centimes } from './argent';
import { joursEntre, type Jour } from './dates';
import { etatDevis } from './etats';
import type { Devis, Donnees, Facture } from './modele';
import { suivreFacture } from './suivi';

export interface FactureOuverte {
  facture: Facture;
  reste: Centimes;
  aRembourser: Centimes;
  /** Jours depuis l'échéance : négatif tant qu'elle n'est pas passée. */
  jours: number;
}

export interface ResumeAccueil {
  du: Centimes;
  enRetard: Centimes;
  aRembourser: Centimes;
  retards: FactureOuverte[];
  aVenir: FactureOuverte[];
  remboursements: FactureOuverte[];
  sansReponse: { devis: Devis; jours: number; expire: boolean }[];
}

export function resumerAccueil(donnees: Donnees, aujourdhui: Jour): ResumeAccueil {
  const ouvertes = donnees.factures.filter(f => f.emission).map((facture): FactureOuverte => {
    const { reste, aRembourser } = suivreFacture(facture, donnees, aujourdhui);
    return { facture, reste, aRembourser, jours: joursEntre(facture.echeance, aujourdhui) };
  }).sort((a, b) => b.jours - a.jours);
  const dues = ouvertes.filter(f => f.reste > 0);
  const retards = dues.filter(f => f.jours > 0);
  const remboursements = ouvertes.filter(f => f.aRembourser > 0);
  const sansReponse = donnees.devis.flatMap(devis => {
    const etat = etatDevis(devis, aujourdhui);
    return devis.emission && (etat === 'envoye' || etat === 'expire') ? [{ devis, jours: joursEntre(devis.emission.jour, aujourdhui), expire: etat === 'expire' }] : [];
  }).sort((a, b) => b.jours - a.jours);
  return {
    du: somme(dues.map(f => f.reste)), enRetard: somme(retards.map(f => f.reste)), aRembourser: somme(remboursements.map(f => f.aRembourser)),
    retards, aVenir: dues.filter(f => f.jours <= 0), remboursements, sansReponse,
  };
}
