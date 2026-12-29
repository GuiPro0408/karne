/** Web Crypto seulement. Le mot de passe sert à dériver la clé, puis il est oublié. */
const ITERATIONS = 600_000;
const ITERATIONS_MAX = 10_000_000;

type Octets = Uint8Array<ArrayBuffer>;

export interface Cle { cle: CryptoKey; sel: Octets; iterations: number }

export interface ParametresChiffrement { algorithme: 'AES-GCM'; derivation: 'PBKDF2-SHA-256'; iterations: number; sel: string; vecteur: string }

export function enBase64(octets: Uint8Array): string {
  let s = '';
  for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(s);
}

export const depuisBase64 = (texte: string): Octets => Uint8Array.from(atob(texte), c => c.charCodeAt(0));

async function deriver(motDePasse: string, sel: Octets, iterations: number): Promise<CryptoKey> {
  // NFC : un même mot accentué donne la même clé d'un clavier à l'autre.
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(motDePasse.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function creerCle(motDePasse: string): Promise<Cle> {
  if (motDePasse === '') throw new RangeError('Mot de passe vide');
  const sel = crypto.getRandomValues(new Uint8Array(16));
  return { cle: await deriver(motDePasse, sel, ITERATIONS), sel, iterations: ITERATIONS };
}

/** `lie` : texte en clair que le déchiffrement vérifie aussi. */
export async function chiffrer(texte: string, { cle, sel, iterations }: Cle, lie: string): Promise<{ parametres: ParametresChiffrement; contenu: string }> {
  const vecteur = crypto.getRandomValues(new Uint8Array(12));
  const code = new TextEncoder();
  const octets = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: vecteur, additionalData: code.encode(lie) }, cle, code.encode(texte));
  return { parametres: { algorithme: 'AES-GCM', derivation: 'PBKDF2-SHA-256', iterations, sel: enBase64(sel), vecteur: enBase64(vecteur) }, contenu: enBase64(new Uint8Array(octets)) };
}

export function parametresValides(p: unknown): p is ParametresChiffrement {
  if (typeof p !== 'object' || p === null) return false;
  const { algorithme, derivation, iterations, sel, vecteur } = p as Record<string, unknown>;
  return algorithme === 'AES-GCM' && derivation === 'PBKDF2-SHA-256' && typeof sel === 'string' && typeof vecteur === 'string'
    && Number.isSafeInteger(iterations) && (iterations as number) >= 1 && (iterations as number) <= ITERATIONS_MAX;
}

/** null si le mot de passe ne correspond pas. */
export async function dechiffrer(contenu: string, p: ParametresChiffrement, motDePasse: string, lie: string): Promise<string | null> {
  const cle = await deriver(motDePasse, depuisBase64(p.sel), p.iterations);
  try {
    const octets = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: depuisBase64(p.vecteur), additionalData: new TextEncoder().encode(lie) }, cle, depuisBase64(contenu));
    return new TextDecoder().decode(octets);
  } catch {
    return null;
  }
}
