import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { formaterInstant } from '../domaine/dates';
import type { EtatSauvegarde, Sauvegardes } from '../donnees/sauvegardes';
import { useTextes } from '../textes';
import type { Textes } from '../textes/en';
import { mettreAJour, useMiseAJour } from '../hors-ligne/service';
import { useKarne } from './contexte';
import { Auteur, Lien } from './elements';
import { Installer } from './Installer';

const DEVANT = ['home', 'quotes', 'invoices', 'clients'] as const;
const DERRIERE = ['services', 'business', 'backup'] as const;
export type Page = (typeof DEVANT)[number] | (typeof DERRIERE)[number] | 'more';
const nomPage = (p: Page, t: Textes) => ({ home: t.nav.accueil, quotes: t.nav.devis, invoices: t.nav.factures, clients: t.nav.clients, services: t.nav.prestations, business: t.nav.entreprise, backup: t.nav.sauvegarde, more: t.nav.plus })[p];

function texteSauvegarde(e: EtatSauvegarde, t: Textes): string {
  const b = t.bandeau;
  if (e.erreur || e.dossier === 'a_autoriser' || e.dossier === 'introuvable') return b.attention;
  return e.verifiee ? `${b.derniere(formaterInstant(e.verifiee.instant, t.langue))}, ${b.depuis(e.changements)}` : b.aucune;
}
/** Toujours en vue : la dernière sauvegarde vérifiée et ce qui a changé depuis. */
function EtatDeSauvegarde({ s }: { s: Sauvegardes }) {
  const t = useTextes();
  const e = useSyncExternalStore(s.observer, s.etat);
  return <a href="#/backup" className="text-sm underline underline-offset-4">{texteSauvegarde(e, t)}</a>;
}

export function Cadre({ page, plein, effacerDemo, children }: { page: Page; plein: boolean; effacerDemo: () => void; children: ReactNode }) {
  const t = useTextes();
  const { sauvegardes, demo, changerLangue } = useKarne();
  const nouvelle = useMiseAJour();
  const contenu = useRef<HTMLElement>(null);
  const premiere = useRef(true);
  const { hash } = window.location;
  // Une nouvelle page se lit depuis le haut, au clavier et au lecteur d'écran aussi.
  useEffect(() => {
    if (premiere.current) { premiere.current = false; return; }
    window.scrollTo(0, 0);
    if (!contenu.current?.contains(document.activeElement)) contenu.current?.focus({ preventScroll: true });
  }, [hash]);
  const lien = (p: Page, className: string) => <a key={p} href={`#/${p}`} aria-current={p === page ? 'page' : undefined} className={className}>{nomPage(p, t)}</a>;
  const haut = 'flex min-h-11 items-center underline-offset-8 aria-[current]:font-bold aria-[current]:underline aria-[current]:decoration-2';
  return (
    <div className={plein ? 'lg:flex lg:h-dvh lg:flex-col' : 'pb-24 lg:pb-0'}>
      {demo && <div className="flex flex-wrap items-center justify-center gap-x-5 bg-encre px-4 py-1 text-center text-sm text-white"><span>{t.demo.bandeau}</span><Lien onClick={effacerDemo}>{t.demo.quitter}</Lien></div>}
      {nouvelle && <div role="status" className="flex flex-wrap items-center justify-center gap-x-5 border-b border-encre bg-panneau px-4 py-1 text-center text-sm"><span>{t.miseAJour.texte}</span><Lien className="font-bold" onClick={mettreAJour}>{t.miseAJour.bouton}</Lien></div>}
      <header className={`flex flex-wrap items-center justify-between gap-x-8 gap-y-1 border-b border-encre bg-white px-4 py-2 sm:px-8 ${plein ? 'max-lg:hidden' : ''}`}>
        <a href="#/home" className="text-2xl font-bold tracking-tighter">Karne</a>
        <nav aria-label={t.nav.menu} className="hidden flex-1 gap-7 lg:flex">{[...DEVANT, ...DERRIERE].map(p => lien(p, haut))}</nav>
        <div className="flex items-center gap-6">{sauvegardes && <EtatDeSauvegarde s={sauvegardes} />}<Lien lang={t.langue === 'en' ? 'fr' : 'en'} className="hidden text-sm lg:block" onClick={changerLangue}>{t.autreLangue}</Lien></div>
      </header>
      <main ref={contenu} tabIndex={-1} className={`outline-none ${plein ? 'lg:min-h-0 lg:flex-1' : 'overflow-x-clip' /* la feuille qui s'envole n'élargit pas la page */} ${plein ? '' : 'px-4 py-7 sm:px-8 lg:py-10'}`}>{children}</main>
      {!plein && (
        <nav aria-label={t.nav.menu} className="fixed inset-x-0 bottom-0 z-10 flex border-t border-encre bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
          {[...DEVANT, 'more' as const].map(p => <a key={p} href={`#/${p}`} aria-current={p === page || (p === 'more' && (DERRIERE as readonly string[]).includes(page)) ? 'page' : undefined} className="flex min-h-16 flex-1 items-center justify-center border-t-4 border-transparent px-1 text-center text-[15px] aria-[current]:border-aplat aria-[current]:font-bold">{nomPage(p, t)}</a>)}
        </nav>
      )}
    </div>
  );
}

export function Plus() {
  const t = useTextes();
  const { changerLangue, demo } = useKarne();
  const rang = 'flex min-h-16 w-full cursor-pointer items-center border-b border-trait px-5 text-left text-lg last:border-b-0';
  return (
    <div className="mx-auto max-w-3xl space-y-6">{!demo && <Installer />}<div className="bg-white">
      {DERRIERE.map(p => <a key={p} href={`#/${p}`} className={rang}>{nomPage(p, t)}</a>)}
      <button type="button" lang={t.langue === 'en' ? 'fr' : 'en'} className={rang} onClick={changerLangue}>{t.autreLangue}</button>
    </div><Auteur /></div>
  );
}
