import type { Donnees } from '../domaine/modele';
import { controlerDonnees, ErreurSauvegarde, migrer, VERSION } from '../domaine/sauvegarde';
import { chiffrer, dechiffrer, parametresValides, type Cle, type ParametresChiffrement } from './chiffrement';

const FORMAT = 'karne-sauvegarde';

export interface Entete {
  creeLe: string;
  /** Suit les données d'un appareil à l'autre. */
  origine: string;
  /** Propre à une installation, renouvelé à chaque import. */
  copie: string;
  revision: number;
}

interface Enveloppe extends Entete { format: typeof FORMAT; version: number; chiffrement: ParametresChiffrement | null; empreinte: string; contenu: string }

const lier = (version: number, e: Entete) => JSON.stringify([FORMAT, version, e.creeLe, e.origine, e.copie, e.revision]);

async function empreinte(...parties: string[]): Promise<string> {
  const octets = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(parties)));
  return Array.from(new Uint8Array(octets), o => o.toString(16).padStart(2, '0')).join('');
}

export async function ecrireFichier(donnees: Donnees, entete: Entete, cle: Cle | null): Promise<string> {
  const lie = lier(VERSION, entete);
  const clair = JSON.stringify(donnees);
  const { parametres, contenu } = cle ? await chiffrer(clair, cle, lie) : { parametres: null, contenu: clair };
  const enveloppe: Enveloppe = { format: FORMAT, version: VERSION, ...entete, chiffrement: parametres, empreinte: await empreinte(lie, JSON.stringify(parametres), contenu), contenu };
  return JSON.stringify(enveloppe);
}

function ouvrir(texte: string): Record<string, unknown> {
  const t = texte.replace(/^\uFEFF/, '').trim();
  let x: unknown;
  // Une copie tronquée se reconnaît encore à son début.
  try { x = JSON.parse(t); } catch { throw new ErreurSauvegarde(t.startsWith(`{"format":"${FORMAT}"`) ? 'abimee' : 'pas_une_sauvegarde'); }
  if (typeof x !== 'object' || x === null || (x as { format?: unknown }).format !== FORMAT) throw new ErreurSauvegarde('pas_une_sauvegarde');
  return x as Record<string, unknown>;
}

export interface SauvegardeLue { entete: Entete; chiffre: boolean; donnees: Donnees }

export async function lireFichier(texte: string, motDePasse = ''): Promise<SauvegardeLue> {
  const { version, creeLe, origine, copie, revision, chiffrement, empreinte: attendue, contenu } = ouvrir(texte);
  if (Number.isSafeInteger(version) && (version as number) > VERSION) throw new ErreurSauvegarde('version_trop_recente');
  if (!Number.isSafeInteger(version) || !Number.isSafeInteger(revision) || typeof creeLe !== 'string' || typeof origine !== 'string' || typeof copie !== 'string' || typeof contenu !== 'string') throw new ErreurSauvegarde('abimee');
  if (chiffrement !== null && !parametresValides(chiffrement)) throw new ErreurSauvegarde('abimee');
  const entete: Entete = { creeLe, origine, copie, revision: revision as number };
  const lie = lier(version as number, entete);
  if ((await empreinte(lie, JSON.stringify(chiffrement), contenu)) !== attendue) throw new ErreurSauvegarde('abimee');

  let clair: string | null = contenu;
  if (chiffrement) {
    if (motDePasse === '') throw new ErreurSauvegarde('mot_de_passe_requis');
    // L'empreinte est bonne : un échec ici vient donc du mot de passe.
    clair = await dechiffrer(contenu, chiffrement, motDePasse, lie);
    if (clair === null) throw new ErreurSauvegarde('mot_de_passe_faux');
  }
  let donnees: unknown;
  try { donnees = JSON.parse(clair); } catch { throw new ErreurSauvegarde('abimee'); }
  return { entete, chiffre: chiffrement !== null, donnees: controlerDonnees(migrer(donnees, version as number)) };
}
