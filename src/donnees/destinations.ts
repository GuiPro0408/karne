/**
 * Où va une sauvegarde. Deux sortes, car l'outil ne peut pas promettre la même chose :
 * - une destination relisible (dossier aujourd'hui, Google Drive plus tard) permet de vérifier, donc de dire « sauvegardé » ;
 * - une remise (partage, téléchargement) confie le fichier à l'utilisateur sans savoir ce qu'il devient.
 */
export interface DestinationRelisible {
  acces(): Promise<'pret' | 'a_autoriser' | 'introuvable'>;
  demanderAcces(): Promise<void>;
  /** Écrit en entier, ou laisse la version précédente. */
  ecrire(nom: string, texte: string): Promise<void>;
  lire(nom: string): Promise<string>;
  lister(): Promise<string[]>;
  supprimer(nom: string): Promise<void>;
}

export type Remise = 'partage' | 'telechargement';

const MODE = { mode: 'readwrite' } as const;
type Autorisable = FileSystemDirectoryHandle & Record<'queryPermission' | 'requestPermission', (o: typeof MODE) => Promise<PermissionState>> & { keys(): AsyncIterable<string> };

export function dossier(poignee: FileSystemDirectoryHandle): DestinationRelisible {
  const d = poignee as Autorisable;
  const lister = async () => { const noms: string[] = []; for await (const n of d.keys()) noms.push(n); return noms; };
  return {
    async acces() {
      if ((await d.queryPermission(MODE)) !== 'granted') return 'a_autoriser';
      try { for await (const _ of d.keys()) break; return 'pret'; } catch (e) {
        return e instanceof DOMException && e.name === 'NotAllowedError' ? 'a_autoriser' : 'introuvable';
      }
    },
    async demanderAcces() { await d.requestPermission(MODE); },
    async ecrire(nom, texte) {
      const nouveau = !(await lister()).includes(nom);
      const flux = await (await d.getFileHandle(nom, { create: true })).createWritable();
      try {
        await flux.write(texte);
        await flux.close();
      } catch (e) {
        await flux.abort().catch(() => undefined);
        if (nouveau) await d.removeEntry(nom).catch(() => undefined);
        throw e;
      }
    },
    lire: async nom => (await (await d.getFileHandle(nom)).getFile()).text(),
    lister,
    supprimer: nom => d.removeEntry(nom),
  };
}

export function telecharger(fichier: File): void {
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(fichier);
  lien.download = fichier.name;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 60_000);
}
