import { createContext, useContext, useEffect, useState } from 'react';
import type { Langue } from '../domaine/argent';
import { en, type Textes } from './en';
import { fr } from './fr';

const CLE = 'karne-langue';
const lireChoix = (): Langue => { try { return localStorage.getItem(CLE) === 'fr' ? 'fr' : 'en'; } catch { return 'en'; } };

export const ContexteTextes = createContext<Textes>(en);
export const useTextes = (): Textes => useContext(ContexteTextes);

/** Anglais tant que l'utilisateur n'a pas choisi le français. */
export function useLangue(): { textes: Textes; changer: () => void } {
  const [langue, setLangue] = useState(lireChoix);
  useEffect(() => { document.documentElement.lang = langue; }, [langue]);
  const changer = () => {
    const autre = langue === 'en' ? 'fr' : 'en';
    try { localStorage.setItem(CLE, autre); } catch { /* le choix vaut pour cette visite */ }
    setLangue(autre);
  };
  return { textes: langue === 'fr' ? fr : en, changer };
}
