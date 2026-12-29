import type { ContenuFeuille } from '../documents/modele';
import { composerPdf, nomFichierPdf } from './composer';
import { ADRESSES, chargerPolices } from './polices';

/** Le seul point d'entrée du moteur PDF : à charger avec `import()`, au moment de s'en servir. */
export async function fabriquerPdf(contenu: ContenuFeuille): Promise<{ fichier: File; absents: string[] }> {
  const { octets, absents } = await composerPdf(contenu, ADRESSES, await chargerPolices());
  return { fichier: new File([octets], nomFichierPdf(contenu.numero ?? '', contenu.client?.nom ?? ''), { type: 'application/pdf' }), absents };
}
