import type { ContenuFeuille } from '../documents/modele';
import { nomFichierPdf } from './nom';
import adresseOuvrier from './ouvrier.ts?worker&url';
import type { Demande, Reponse } from './ouvrier';

export interface PdfPret { fichier: File; absents: string[] }

const PATIENCE = 60_000;
let ouvrier: Worker | null = null;
let dernier = 0;
const attentes = new Map<number, { ok: (r: { octets: ArrayBuffer; absents: string[] }) => void; ko: (e: Error) => void }>();

/** Une panne vaut pour toutes les demandes en cours ; la suivante repart avec un ouvrier neuf. */
function abandonner(): void {
  ouvrier?.terminate();
  ouvrier = null;
  attentes.forEach(a => a.ko(new Error('Le moteur PDF ne répond pas')));
  attentes.clear();
}

function demarrer(): Worker {
  // Chargé seulement ici, à la première demande. Passer par une adresse blob: soumet l'ouvrier à la politique de sécurité
  // de la page : chargé directement, il y échapperait et pourrait joindre n'importe quel site.
  const module = new URL(adresseOuvrier, document.baseURI).href;
  const blob = URL.createObjectURL(new Blob([`import ${JSON.stringify(module)};`], { type: 'text/javascript' }));
  // Le serveur de développement, sans politique de sécurité, ne sait pas servir un ouvrier de cette façon.
  const o = new Worker(import.meta.env.DEV ? module : blob, { type: 'module' });
  o.addEventListener('message', () => URL.revokeObjectURL(blob), { once: true });
  o.addEventListener('message', (e: MessageEvent<Reponse>) => {
    const attente = attentes.get(e.data.id);
    attentes.delete(e.data.id);
    if ('erreur' in e.data) { attente?.ko(new Error(e.data.erreur)); if (attentes.size === 0) abandonner(); } else attente?.ok(e.data);
  });
  o.addEventListener('error', abandonner);
  return o;
}

export async function fabriquerPdf(contenu: ContenuFeuille): Promise<PdfPret> {
  const id = ++dernier;
  // Un ouvrier arrêté par le système ne prévient pas toujours.
  let limite: ReturnType<typeof setTimeout> | undefined;
  const { octets, absents } = await new Promise<{ octets: ArrayBuffer; absents: string[] }>((ok, ko) => {
    limite = setTimeout(abandonner, PATIENCE);
    attentes.set(id, { ok, ko });
    ouvrier ??= demarrer();
    ouvrier.postMessage({ id, contenu } satisfies Demande);
  }).finally(() => clearTimeout(limite));
  return { fichier: new File([octets], nomFichierPdf(contenu.numero ?? '', contenu.client?.nom ?? ''), { type: 'application/pdf' }), absents };
}
