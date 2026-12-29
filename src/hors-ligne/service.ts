import { useSyncExternalStore } from 'react';

let enAttente: ServiceWorker | null = null;
const observateurs = new Set<() => void>();
const DOUZE_HEURES = 12 * 3600_000;

/** Prépare l'usage sans connexion, une fois l'écran affiché. Sans effet en développement. */
export function preparerHorsLigne(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const lancer = async () => {
    try {
      const r = await navigator.serviceWorker.register('./sw.js');
      const verifier = () => { if (r.waiting && navigator.serviceWorker.controller) { enAttente = r.waiting; observateurs.forEach(f => f()); } };
      verifier();
      r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', verifier));
      // Une application installée peut rester ouverte des jours.
      let derniere = Date.now();
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - derniere > DOUZE_HEURES) { derniere = Date.now(); void r.update().catch(() => undefined); } });
    } catch { /* l'application marche aussi sans, avec une connexion */ }
  };
  const plusTard = () => setTimeout(() => void lancer(), 2500);
  if (document.readyState === 'complete') plusTard(); else window.addEventListener('load', plusTard, { once: true });
}

export const useMiseAJour = (): boolean => useSyncExternalStore(f => { observateurs.add(f); return () => { observateurs.delete(f); }; }, () => enAttente !== null);

/** Seulement quand l'utilisateur le demande : la page se recharge, et la saisie en cours est reprise. */
export function mettreAJour(): void {
  // Déjà activée depuis un autre onglet : il ne reste qu'à recharger celui-ci.
  if (enAttente?.state !== 'installed') { location.reload(); return; }
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  enAttente.postMessage('activer');
}
