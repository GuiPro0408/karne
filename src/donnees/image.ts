import type { Image } from '../domaine/modele';

const LARGEUR_MAX = 600;

/** Réduit le logo. Renvoie null si le fichier n'est pas une image PNG ou JPEG lisible. */
export async function lireLogo(fichier: File): Promise<Image | null> {
  if (fichier.type !== 'image/png' && fichier.type !== 'image/jpeg') return null;
  try {
    const source = await createImageBitmap(fichier);
    const echelle = Math.min(1, LARGEUR_MAX / source.width, LARGEUR_MAX / source.height);
    const toile = document.createElement('canvas');
    toile.width = Math.max(1, Math.round(source.width * echelle));
    toile.height = Math.max(1, Math.round(source.height * echelle));
    toile.getContext('2d')!.drawImage(source, 0, 0, toile.width, toile.height);
    const [entete, base64] = toile.toDataURL(fichier.type, 0.9).split(',');
    return entete === `data:${fichier.type};base64` && base64 ? { id: crypto.randomUUID(), type: fichier.type, base64 } : null;
  } catch {
    return null;
  }
}
