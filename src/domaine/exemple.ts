import type { Contenu, Ligne } from './calculs';

/** L'exemple de référence de la conception : les tests et la démonstration partagent les mêmes chiffres. */
export const LIGNES_EXEMPLE: Ligne[] = [
  { designation: 'Meuble bas de cuisine, chêne clair', quantite: 3000, unite: 'm', prixUnitaire: 845000, soumiseTva: true },
  { designation: 'Plan de travail, pose comprise', quantite: 3200, unite: 'm', prixUnitaire: 420000, soumiseTva: true },
  { designation: 'Charnières à fermeture douce', quantite: 12000, unite: 'pièces', prixUnitaire: 18550, soumiseTva: true },
  { designation: 'Dépose et évacuation de l’ancien meuble', quantite: 1000, unite: 'forfait', prixUnitaire: 350000, soumiseTva: true },
];

export const CONTENU_EXEMPLE: Contenu = {
  lignes: LIGNES_EXEMPLE,
  remise: { type: 'pourcentage', valeur: 500 },
  tva: { taux: 1500 },
};
