import { useSyncExternalStore } from 'react';

const lire = () => window.location.hash.replace(/^#\/?/, '');
const observer = (f: () => void) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); };

/** Le chemin après « # » : un site statique n'a ainsi qu'une seule page à servir. */
export const useRoute = (): string[] => useSyncExternalStore(observer, lire).split('/').filter(Boolean);
export const aller = (chemin: string, { remplacer = false } = {}): void => {
  if (remplacer) { history.replaceState(null, '', `#/${chemin}`); window.dispatchEvent(new HashChangeEvent('hashchange')); } else window.location.hash = `/${chemin}`;
};
