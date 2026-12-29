import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { jourAMaurice, type Jour } from '../domaine/dates';
import { ErreurDonnees, type Depot, type Instantane } from '../donnees/depot';
import { noterReprise, oublierReprise, type TypeSaisie } from '../donnees/reprise';
import type { Sauvegardes } from '../donnees/sauvegardes';
import { useTextes } from '../textes';
import type { Textes } from '../textes/en';
import { creerSaisie, type OptionsSaisie } from './saisie';

export const BASE = 'karne';
export const BASE_DEMO = 'karne-demo';

export interface Karne extends Instantane { depot: Depot; sauvegardes: Sauvegardes | null; demo: boolean; aujourdhui: Jour; changerLangue: () => void; /** Attend que l'écran montre les écritures déjà faites. */ aJour: () => Promise<void> }
export const ContexteKarne = createContext<Karne | null>(null);
export function useKarne(): Karne {
  const k = useContext(ContexteKarne);
  if (!k) throw new Error('Hors de Karne');
  return k;
}

/** Le jour à Maurice, qui change aussi quand l'application reste ouverte la nuit. */
export function useAujourdhui(): Jour {
  const [jour, setJour] = useState(() => jourAMaurice(new Date()));
  useEffect(() => {
    const relire = () => setJour(jourAMaurice(new Date()));
    const minuterie = setInterval(relire, 30_000);
    document.addEventListener('visibilitychange', relire);
    return () => { clearInterval(minuterie); document.removeEventListener('visibilitychange', relire); };
  }, []);
  return jour;
}

export function messageErreur(e: unknown, t: Textes): string {
  if (!(e instanceof ErreurDonnees)) return t.echec;
  if (e.code === 'stockage_plein') return t.stockagePlein;
  if (e.code === 'carte') return t.carte;
  if (e.code === 'mouvement_refuse' && e.refus) return t.factures.refus[e.refus];
  if (e.code === 'incomplet') return e.manques.map(m => t.manques[m]).join(' ');
  return t.erreursDonnees[e.code] ?? t.echec;
}

/** Une action à la fois ; un échec s'affiche, il ne se perd pas. Renvoie vrai si elle a réussi. */
export function useAction() {
  const t = useTextes();
  const karne = useContext(ContexteKarne);
  const [occupe, setOccupe] = useState(false);
  const [echec, setEchec] = useState<string | null>(null);
  const faire = async (agir: () => Promise<unknown>): Promise<boolean> => {
    setOccupe(true); setEchec(null);
    try { await agir(); await karne?.aJour(); return true; } catch (e) { setEchec(messageErreur(e, t)); return false; } finally { setOccupe(false); }
  };
  return { occupe, echec, faire };
}

const DELAI = 500;

/** Branche une saisie sur l'écran : la base d'un côté, la fermeture de la page de l'autre. */
export function useSaisie<T extends object>({ type, id = '', stocke, depart, ecrire, nettoyer = v => v }: { type: TypeSaisie; id?: string; stocke: T | null; depart: () => T; ecrire: (v: T) => Promise<unknown>; nettoyer?: OptionsSaisie<T>['nettoyer'] }) {
  const t = useTextes();
  const base = useKarne().demo ? BASE_DEMO : BASE;
  const actuel = useRef({ ecrire, nettoyer });
  useEffect(() => { actuel.current = { ecrire, nettoyer }; });
  const [saisie] = useState(() => creerSaisie<T>({
    stocke, depart, delai: DELAI,
    ecrire: v => actuel.current.ecrire(v),
    nettoyer: (v, nouveau) => actuel.current.nettoyer(v, nouveau),
    noter: (v, avant) => noterReprise(localStorage, base, type, id, v, avant),
    oublier: () => oublierReprise(localStorage, base, type, id),
  }));
  const { valeur, erreur } = useSyncExternalStore(saisie.observer, saisie.lire);
  useEffect(() => { if (stocke) saisie.recevoir(stocke); }, [saisie, stocke]);
  useEffect(() => {
    const cache = () => { if (document.visibilityState === 'hidden') saisie.partir(); };
    window.addEventListener('pagehide', saisie.partir); document.addEventListener('visibilitychange', cache);
    return () => { window.removeEventListener('pagehide', saisie.partir); document.removeEventListener('visibilitychange', cache); saisie.partir(); };
  }, [saisie]);
  return { valeur, changer: saisie.changer, enregistrer: saisie.enregistrer, echec: erreur ? messageErreur(erreur, t) : null };
}
