import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { jourAMaurice, type Jour } from '../domaine/dates';
import { ErreurDonnees, type Depot, type Instantane } from '../donnees/depot';
import { noterReprise, oublierReprise, type TypeSaisie } from '../donnees/reprise';
import type { Sauvegardes } from '../donnees/sauvegardes';
import { useTextes } from '../textes';
import type { Textes } from '../textes/en';

export const BASE = 'karne';
export const BASE_DEMO = 'karne-demo';

export interface Karne extends Instantane { depot: Depot; sauvegardes: Sauvegardes | null; demo: boolean; aujourdhui: Jour; changerLangue: () => void }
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
  if (e.code === 'incomplet') return e.manques.map(m => t.manques[m]).join(' ');
  return t.erreursDonnees[e.code] ?? t.echec;
}

/** Une action à la fois ; un échec s'affiche, il ne se perd pas. Renvoie vrai si elle a réussi. */
export function useAction() {
  const t = useTextes();
  const [occupe, setOccupe] = useState(false);
  const [echec, setEchec] = useState<string | null>(null);
  const faire = async (agir: () => Promise<unknown>): Promise<boolean> => {
    setOccupe(true); setEchec(null);
    try { await agir(); return true; } catch (e) { setEchec(messageErreur(e, t)); return false; } finally { setOccupe(false); }
  };
  return { occupe, echec, faire };
}

const DELAI = 500;

/**
 * Une saisie qui s'enregistre toute seule, et tout de suite si l'on quitte l'écran.
 * `nettoyer` retire ce qui ne doit pas être gardé ; null : rien à enregistrer.
 * `stocke` est la version de la base : si un autre onglet la change, elle remplace la nôtre, sauf pendant qu'on tape.
 */
export function useSaisie<T extends object>({ type, id = '', stocke, depart, ecrire, nettoyer = v => v }: { type: TypeSaisie; id?: string; stocke: T | null; depart: () => T; ecrire: (v: T) => Promise<unknown>; nettoyer?: (v: T, nouveau: boolean) => T | null }) {
  const t = useTextes();
  const base = useKarne().demo ? BASE_DEMO : BASE;
  const [valeur, setValeur] = useState<T>(() => stocke ?? depart());
  const [echec, setEchec] = useState<string | null>(null);
  const derniere = useRef(valeur);
  const ecrite = useRef(stocke && JSON.stringify(stocke));
  /** La dernière version dont l'écriture est finie : une page fermée trop tôt repart d'elle. */
  const confirmee = useRef(ecrite.current);
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  const file = useRef<Promise<void>>(Promise.resolve());
  const options = useRef({ ecrire, nettoyer, t });
  useEffect(() => { options.current = { ecrire, nettoyer, t }; });

  const [{ enregistrer, changer, aGarder }] = useState(() => {
    const aGarder = () => options.current.nettoyer(derniere.current, ecrite.current === null);
    const vider = async () => {
      const v = aGarder(); const texte = JSON.stringify(v); const avant = ecrite.current;
      if (!v || texte === avant) return;
      // Noté avant d'écrire : la base nous prévient de notre propre écriture.
      ecrite.current = texte;
      try { await options.current.ecrire(v); confirmee.current = texte; setEchec(null); oublierReprise(localStorage, base, type, id); } catch (e) { ecrite.current = avant; setEchec(messageErreur(e, options.current.t)); throw e; }
    };
    const enregistrer = (): Promise<void> => {
      if (minuterie.current) clearTimeout(minuterie.current);
      minuterie.current = null;
      return (file.current = file.current.catch(() => undefined).then(vider));
    };
    const changer = (plus: Partial<T>) => {
      derniere.current = { ...derniere.current, ...plus };
      setValeur(derniere.current);
      if (minuterie.current) clearTimeout(minuterie.current);
      minuterie.current = setTimeout(() => void enregistrer().catch(() => undefined), DELAI);
    };
    return { enregistrer, changer, aGarder };
  });

  useEffect(() => {
    if (!stocke || minuterie.current) return;
    const texte = JSON.stringify(stocke);
    if (texte === ecrite.current || JSON.stringify(derniere.current) !== ecrite.current) return;
    ecrite.current = texte; confirmee.current = texte; derniere.current = stocke; setValeur(stocke);
  }, [stocke]);

  useEffect(() => {
    const partir = () => {
      const v = aGarder();
      if (v && JSON.stringify(v) !== confirmee.current) noterReprise(localStorage, base, type, id, v, confirmee.current);
      void enregistrer().catch(() => undefined);
    };
    const cache = () => { if (document.visibilityState === 'hidden') partir(); };
    window.addEventListener('pagehide', partir); document.addEventListener('visibilitychange', cache);
    return () => { window.removeEventListener('pagehide', partir); document.removeEventListener('visibilitychange', cache); partir(); };
  }, [enregistrer, aGarder, base, type, id]);

  return { valeur, changer, enregistrer, echec };
}
