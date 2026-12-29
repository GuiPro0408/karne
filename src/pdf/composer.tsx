import { Font, pdf } from '@react-pdf/renderer';
import { decrireFeuille, type ContenuFeuille } from '../documents/modele';
import { COUPE, DocumentPdf, FAMILLE } from './DocumentPdf';
import { nettoyer, type Police } from './police';

export interface Polices<T> { normal: T; gras: T }

/** Le moteur ne coupe que là où `DocumentPdf` l'a permis : dans un mot plus large que sa colonne, et nulle part ailleurs. */
const couper = (mot: string) => mot.split(COUPE).map(string => ({ string, hyphen: null }));

let pretes = false;
function preparerPolices(p: Polices<string>): void {
  if (pretes) return;
  Font.register({ family: FAMILLE, fonts: [{ src: p.normal, fontWeight: 400 }, { src: p.gras, fontWeight: 700 }] });
  Font.registerHyphenationCallback(couper as unknown as (mot: string) => string[]);
  pretes = true;
}

export async function composerPdf(contenu: ContenuFeuille, adresses: Polices<string>, polices: Polices<Police>): Promise<{ octets: ArrayBuffer; absents: string[] }> {
  preparerPolices(adresses);
  const absents = new Set<string>();
  const modele = nettoyer(decrireFeuille(contenu), polices.normal, absents);
  const blob = await pdf(<DocumentPdf m={modele} polices={polices} />).toBlob();
  return { octets: await blob.arrayBuffer(), absents: [...absents] };
}

export function nomFichierPdf(numero: string, client: string): string {
  const nom = client.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '');
  return `${[numero, nom].filter(Boolean).join('-')}.pdf`;
}
