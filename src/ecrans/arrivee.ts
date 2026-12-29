/** Ce qui vient de se passer juste avant d'ouvrir une facture : de quoi jouer l'animation, une fois, et proposer une sauvegarde. */
interface Arrivee { factureId: string; devisId: string | null }
let derniere: Arrivee | null = null;

export const noterArrivee = (factureId: string, devisId: string | null = null): void => { derniere = { factureId, devisId }; };
export const lireArrivee = (factureId: string): Arrivee | null => (derniere?.factureId === factureId ? derniere : null);
/** Dès que la facture est à l'écran : y revenir ne rejoue rien. */
export const oublierArrivee = (): void => { derniere = null; };
