import { decrireFeuille, type ContenuFeuille } from '../documents/modele';
import gras from '../polices/WorkSans-Bold.ttf';
import normal from '../polices/WorkSans-Regular.ttf';
import { lirePolice, nettoyer, type Police } from './police';

export const ADRESSES = { normal, gras };

const lire = async (adresse: string): Promise<Police> => {
  const r = await fetch(adresse);
  if (!r.ok) throw new Error('Police absente');
  return lirePolice(await r.arrayBuffer());
};
const charger = async () => { const [n, g] = await Promise.all([lire(normal), lire(gras)]); return { normal: n, gras: g }; };
let polices: ReturnType<typeof charger> | null = null;

export async function chargerPolices() {
  polices ??= charger();
  // Un échec de chargement ne doit pas empêcher le prochain essai.
  try { return await polices; } catch (e) { polices = null; throw e; }
}

export interface Imprimable { absents: string[]; /** Le nom du client ou une ligne ne contient rien d'imprimable. */ vide: boolean }

export function controlerCaracteres(contenu: ContenuFeuille, police: Police): Imprimable {
  const absents = new Set<string>();
  const m = nettoyer(decrireFeuille(contenu), police, absents);
  return { absents: [...absents], vide: [m.client.nom, m.entreprise.nom, ...m.lignes.map(l => l.designation)].includes('…') };
}

/** Avant de numéroter : ce que le PDF ne saura pas imprimer. Ne charge pas le moteur. */
export const verifierCaracteres = async (contenu: ContenuFeuille): Promise<Imprimable> => controlerCaracteres(contenu, (await chargerPolices()).normal);
