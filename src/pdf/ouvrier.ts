import type { ContenuFeuille } from '../documents/modele';
import { composerPdf } from './composer';
import { ADRESSES, chargerPolices } from './polices';

/** Le moteur PDF travaille ici, hors de la page : l'écran reste fluide, même sur un petit téléphone. */
export interface Demande { id: number; contenu: ContenuFeuille }
export type Reponse = { id: number } & ({ octets: ArrayBuffer; absents: string[] } | { erreur: string });

const envoyer = (r: Reponse, transferes: Transferable[] = []) => (self as unknown as Worker).postMessage(r, transferes);

self.addEventListener('message', (e: MessageEvent<Demande>) => {
  const { id, contenu } = e.data;
  chargerPolices().then(polices => composerPdf(contenu, ADRESSES, polices)).then(
    ({ octets, absents }) => envoyer({ id, octets, absents }, [octets]),
    (x: unknown) => envoyer({ id, erreur: String(x) }),
  );
});
