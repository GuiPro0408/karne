/** Dossier en mémoire pour les tests : mêmes gestes que celui du navigateur, avec des pannes au choix. */
export class FauxDossier {
  readonly kind = 'directory';
  readonly name = 'Backups';
  readonly fichiers = new Map<string, string>();
  permission: PermissionState = 'granted';
  panne: 'aucune' | 'ecriture' | 'fermeture' | 'relecture' | 'absent' | 'plein' = 'aucune';
  /** La panne ne commence qu'après ce nombre d'écritures. */
  repit = 0;
  pendantEcriture: () => Promise<void> = async () => undefined;

  async queryPermission() { return this.permission; }
  async requestPermission() { return this.permission; }
  private verifier() {
    if (this.permission !== 'granted') throw new DOMException('refusé', 'NotAllowedError');
    if (this.panne === 'absent') throw new DOMException('absent', 'NotFoundError');
  }
  async *keys() { this.verifier(); yield* this.fichiers.keys(); }
  async removeEntry(nom: string) { this.verifier(); this.fichiers.delete(nom); }
  async getFileHandle(nom: string, { create = false } = {}) {
    this.verifier();
    if (!this.fichiers.has(nom)) { if (!create) throw new DOMException('absent', 'NotFoundError'); this.fichiers.set(nom, ''); }
    return {
      getFile: async () => { const t = this.fichiers.get(nom)!; return new File([this.panne === 'relecture' ? t.slice(0, -1) : t], nom); },
      // Comme dans le navigateur : rien n'est visible avant close().
      createWritable: async () => {
        let tampon = '';
        return {
          write: async (t: string) => { await this.pendantEcriture(); if (this.panne === 'ecriture' && this.repit-- <= 0) throw new DOMException('coupé', 'InvalidStateError'); if (this.panne === 'plein') throw new DOMException('plein', 'QuotaExceededError'); tampon += t; },
          close: async () => { if (this.panne === 'fermeture') throw new DOMException('coupé', 'AbortError'); this.fichiers.set(nom, tampon); },
          abort: async () => undefined,
        };
      },
    };
  }
}
export const commeDossier = (d: FauxDossier) => d as unknown as FileSystemDirectoryHandle;
