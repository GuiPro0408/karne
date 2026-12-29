import { useEffect, useState, type ReactNode } from 'react';
import { Feuille } from '../documents/Feuille';
import type { ContenuFeuille } from '../documents/modele';

const DUREE = 1700;
const reduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Le seul moment animé de Karne : le tampon « Accepté » tombe sur la souche, la feuille du devis
 * se détache au pointillé, et la facture était dessous.
 */
export function Moment({ devis, children }: { devis: ContenuFeuille | null; children: ReactNode }) {
  const [joue, setJoue] = useState(() => devis !== null && !reduit());
  useEffect(() => {
    if (!joue) return;
    const fin = setTimeout(() => setJoue(false), DUREE);
    return () => clearTimeout(fin);
  }, [joue]);
  return (
    <div className="relative">
      {children}
      {joue && devis && (
        <div aria-hidden="true" inert data-moment className="pointer-events-none absolute inset-0">
          <div className="moment-souche absolute inset-0"><Feuille {...devis} accepte /></div>
          <div className="moment-feuille absolute inset-0"><div className="moment-corps"><Feuille {...devis} /></div></div>
        </div>
      )}
    </div>
  );
}
