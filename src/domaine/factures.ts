import type { Milliemes } from './argent';
import { ajouterJours, type Jour } from './dates';
import type { Avoir, Devis, Entreprise, Facture } from './modele';

export const nouvelleFacture = (id: string, entreprise: Entreprise, aujourdhui: Jour): Facture => ({
  id, clientId: null, lignes: [], remise: { type: 'aucune' }, acompte: { type: 'aucune' }, note: '', langue: entreprise.langue, emission: null,
  echeance: ajouterJours(aujourdhui, entreprise.echeanceJours), devisId: null,
});

/** Les prix sont ceux du devis ; la TVA sera celle du jour de l'émission. */
export const factureDepuisDevis = (devis: Devis, id: string, entreprise: Entreprise, aujourdhui: Jour): Facture => {
  const { clientId, lignes, remise, acompte, note, langue } = structuredClone(devis);
  return { ...nouvelleFacture(id, entreprise, aujourdhui), clientId, lignes, remise, acompte, note, langue, devisId: devis.id };
};

/** Pour chaque ligne, la quantité qu'aucun avoir émis n'a encore corrigée. */
export function resteACorriger(facture: Facture, avoirs: readonly Avoir[]): Milliemes[] {
  const emis = avoirs.filter(a => a.factureId === facture.id && a.emission);
  return facture.lignes.map((l, i) => emis.reduce((reste, a) => reste - (a.quantites[i] ?? 0), l.quantite));
}
