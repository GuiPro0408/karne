import { useSyncExternalStore } from 'react';

interface InviteInstallation extends Event { prompt(): Promise<unknown> }
type EtatInstallation = 'proposee' | 'iphone' | 'rien';

let invite: InviteInstallation | null = null;
const observateurs = new Set<() => void>();
const prevenir = () => observateurs.forEach(f => f());

/** À appeler tôt : le navigateur n'envoie son invitation qu'une fois. */
export function ecouterInstallation(): void {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e as InviteInstallation; prevenir(); });
  window.addEventListener('appinstalled', () => { invite = null; prevenir(); });
}

/** Seul Safari sur iPhone et iPad connaît `navigator.standalone`, et il n'a pas d'invitation : il faut expliquer le geste. */
const lire = (): EtatInstallation => (invite ? 'proposee' : (navigator as Navigator & { standalone?: boolean }).standalone === false ? 'iphone' : 'rien');

export const useInstallation = (): EtatInstallation => useSyncExternalStore(f => { observateurs.add(f); return () => { observateurs.delete(f); }; }, lire);
export async function installer(): Promise<void> { const i = invite; invite = null; await i?.prompt(); prevenir(); }
