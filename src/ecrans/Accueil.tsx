import { useId } from 'react';
import { resumerAccueil } from '../domaine/accueil';
import { formaterMontant } from '../domaine/argent';
import { formaterInstant, formaterJour } from '../domaine/dates';
import type { Sauvegardes } from '../donnees/sauvegardes';
import { useTextes } from '../textes';
import { useKarne } from './contexte';
import { Auteur, Bouton } from './elements';
import { Installer } from './Installer';
import { aller } from './route';
import { useSauvegarde } from './Sauvegarde';

const VISIBLES = 5;
/** Le montant principal rétrécit plutôt que de franchir le pointillé. */
const TAILLES = ['text-[1.7rem]', 'text-[1.35rem]', 'text-[1.1rem]'] as const;
const LIEN = 'inline-flex min-h-11 items-center underline underline-offset-4';

interface Rang { lien: string; client: string; numero: string; detail: string; montant: number; fort?: boolean }

function Partie({ titre, rien, rangs, tout }: { titre: string; rien: string; rangs: Rang[]; tout: { lien: string; nom: string } }) {
  const t = useTextes(); const id = useId();
  return (
    <section aria-labelledby={id} className="border-t border-encre py-6 first:border-t-0 first:pt-0">
      <h2 id={id} className="mb-1 text-xl font-bold tracking-tight">{titre}</h2>
      {rangs.length === 0 ? <p className="py-2">{rien}</p> : (
        <ul>
          {rangs.slice(0, VISIBLES).map(r => (
            <li key={r.lien} className="border-b border-trait last:border-b-0">
              <a href={r.lien} className="-mx-2 grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-2 py-2.5 hover:bg-panneau">
                <span className="min-w-0"><b className="block break-words">{r.client}</b><span className="text-sm">{r.numero}, <span className={r.fort ? 'font-bold text-numero' : ''}>{r.detail}</span></span></span>
                <span className="font-bold whitespace-nowrap">{formaterMontant(r.montant, t.langue)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {rangs.length > VISIBLES && <a className={LIEN} href={tout.lien}>{tout.nom}</a>}
    </section>
  );
}

function EtatSauvegarde({ s }: { s: Sauvegardes }) {
  const t = useTextes(); const a = t.accueil; const id = useId();
  const e = useSauvegarde(s);
  const perdu = e.erreur !== null || e.dossier === 'a_autoriser' || e.dossier === 'introuvable';
  return (
    <section aria-labelledby={id} className="border-t border-encre pt-6">
      <h2 id={id} className="mb-1 text-xl font-bold tracking-tight">{t.nav.sauvegarde}</h2>
      <p>{e.verifiee ? a.sauvegardee(formaterInstant(e.verifiee.instant, t.langue), e.changements) : e.preparee ? `${t.copie.preparee(formaterInstant(e.preparee.instant, t.langue))} ${t.copie.depuis(e.changementsDepuisPreparation ?? 0)}` : a.jamais}</p>
      {perdu && <p className="mt-1 font-bold text-numero">{a.sauvegardePerdue}</p>}
      {!e.durable && <p className="mt-1 text-sm">{t.savoir.durableNon}</p>}
      <a className={LIEN} href="#/backup">{a.voirSauvegarde}</a>
    </section>
  );
}

export function Accueil() {
  const t = useTextes(); const a = t.accueil;
  const { donnees, aujourdhui, sauvegardes, demo } = useKarne();
  const r = resumerAccueil(donnees, aujourdhui);
  const rs = (n: number) => `Rs\u00a0${formaterMontant(n, t.langue)}`;
  const facture = (detail: (jours: number) => string, montant: 'reste' | 'aRembourser', fort = false) => (f: (typeof r.retards)[number]): Rang =>
    ({ lien: `#/invoices/${f.facture.id}`, client: f.facture.emission!.client.nom, numero: f.facture.emission!.numero, detail: detail(f.jours), montant: f[montant], fort });
  const factures = { lien: '#/invoices', nom: t.factures.retour };
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tighter sm:text-4xl">{a.titre}</h1>
        <div className="flex flex-wrap gap-3"><Bouton principal onClick={() => aller(`quotes/new/${crypto.randomUUID()}`)}>{t.devis.nouveau}</Bouton><Bouton onClick={() => aller(`invoices/new/${crypto.randomUUID()}`)}>{t.factures.nouvelle}</Bouton></div>
      </div>
      <div className="grid bg-white sm:grid-cols-[230px_minmax(0,1fr)]">
        <div className="space-y-5 border-b-2 border-dotted border-encre p-5 sm:border-r-2 sm:border-b-0 sm:py-8">
          <p className="text-sm">{a.du}<b className={`mt-0.5 block leading-tight tracking-tight whitespace-nowrap ${TAILLES[rs(r.du).length > 16 ? 2 : rs(r.du).length > 13 ? 1 : 0]}`}>{rs(r.du)}</b></p>
          <p className="text-sm">{a.dontRetard}<b className={`mt-0.5 block ${rs(r.enRetard).length > 16 ? 'text-base' : 'text-xl'} leading-tight whitespace-nowrap ${r.enRetard > 0 ? 'text-numero' : ''}`}>{rs(r.enRetard)}</b></p>
          <p className="text-sm max-sm:hidden">{t.factures.date}<b className="block">{formaterJour(aujourdhui, t.langue)}</b></p>
        </div>
        <div className="min-w-0 p-5 sm:p-8">
          <Partie titre={a.retards} rien={a.aucunRetard} rangs={r.retards.map(facture(a.joursRetard, 'reste', true))} tout={factures} />
          {r.aVenir.length > 0 && <Partie titre={a.aVenir} rien="" rangs={r.aVenir.map(facture(j => a.dansJours(-j), 'reste'))} tout={factures} />}
          {r.remboursements.length > 0 && <Partie titre={a.aRembourser} rien="" rangs={r.remboursements.map(facture(() => a.tropPaye, 'aRembourser'))} tout={factures} />}
          <Partie titre={a.sansReponse} rien={a.aucunDevis} tout={{ lien: '#/quotes', nom: t.devis.retour }}
            rangs={r.sansReponse.map(({ devis: d, jours, expire }) => ({ lien: `#/quotes/${d.id}`, client: d.emission!.client.nom, numero: d.emission!.numero, detail: expire ? a.expire(jours) : a.envoye(jours), montant: d.emission!.totaux.total }))} />
          {sauvegardes && <EtatSauvegarde s={sauvegardes} />}
        </div>
      </div>
      {demo ? <Auteur className="mt-6" /> : <div className="mt-6"><Installer /></div>}
    </div>
  );
}
