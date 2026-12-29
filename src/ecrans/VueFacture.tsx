import { useEffect, useMemo, useRef, useState } from 'react';
import { formaterMontant } from '../domaine/argent';
import { formaterJour } from '../domaine/dates';
import { resteACorriger } from '../domaine/factures';
import type { Emission, Facture } from '../domaine/modele';
import { Apercu, Feuille } from '../documents/Feuille';
import type { ContenuFeuille } from '../documents/modele';
import { useTextes } from '../textes';
import { lireArrivee, oublierArrivee } from './arrivee';
import { useKarne } from './contexte';
import { contenuDevis } from './VueDevis';
import { Bouton, Tampon } from './elements';
import { suivre } from './ListeFactures';
import { Moment } from './Moment';
import { ListePaiements, SaisirPaiement } from './Paiements';
import { PartagerPdf } from './PartagerPdf';
import { RappelSauvegarde } from './RappelSauvegarde';
import { SaisirAvoir } from './SaisirAvoir';

const LIEN = 'font-bold text-numero underline underline-offset-4';

export function VueFacture({ facture: v, emission: e }: { facture: Facture; emission: Emission }) {
  const t = useTextes(); const f = t.factures;
  const karne = useKarne(); const { donnees, sauvegardes, demo } = karne;
  const [arrivee] = useState(() => lireArrivee(v.id));
  useEffect(oublierArrivee, []);
  const [fenetre, setFenetre] = useState<'paiement' | 'remboursement' | 'avoir' | null>(null);
  const solde = suivre(v, karne);
  const mouvements = donnees.mouvements.filter(m => m.factureId === v.id);
  const avoirs = donnees.avoirs.filter(a => a.factureId === v.id && a.emission).sort((a, b) => a.emission!.ordre - b.emission!.ordre);
  const devis = donnees.devis.find(d => d.id === v.devisId);
  const origine = devis?.emission?.numero ?? null;
  const { images } = donnees;
  // Une facture émise ne change plus : son PDF se prépare une seule fois.
  const contenu = useMemo<ContenuFeuille>(() => ({
    type: 'facture', langue: v.langue, numero: e.numero, jour: e.jour, limite: v.echeance, origine, entreprise: e.entreprise, client: e.client, lignes: v.lignes, remise: v.remise, acompte: v.acompte, note: v.note, totaux: e.totaux, logo: images.find(i => i.id === e.entreprise.logo) ?? null, demo,
  }), [e.numero, demo]);
  const [avant] = useState(() => (arrivee?.devisId && devis?.emission ? contenuDevis(devis, devis.emission, images, demo) : null));
  const feuille = useRef<HTMLDivElement>(null);
  // Sur téléphone, la feuille est plus bas : le moment doit se passer sous les yeux.
  // Après le cadre, qui remonte chaque nouvelle page en haut.
  useEffect(() => {
    if (!avant || !window.matchMedia('(max-width: 1023px)').matches) return;
    const plusTard = requestAnimationFrame(() => feuille.current?.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(plusTard);
  }, [avant]);

  const rs = (n: number) => formaterMontant(n, t.langue);
  const montants: [string, number, boolean][] = [
    [f.total, e.totaux.total, false],
    ...(solde.corrige > 0 ? [[f.corrige, -solde.corrige, false]] satisfies [string, number, boolean][] : []),
    ...(solde.paye !== 0 ? [[f.paye, -solde.paye, false]] satisfies [string, number, boolean][] : []),
    solde.aRembourser > 0 ? [f.aRembourser, solde.aRembourser, true] : [f.reste, solde.reste, true],
  ];
  return (
    <div className="mx-auto max-w-6xl">
      <a href="#/invoices" className="inline-flex min-h-11 items-center underline underline-offset-4">← {f.retour}</a>
      <div className="mt-2 grid gap-7 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <h1 className="text-3xl font-bold tracking-tighter">{e.numero}</h1>
          <Tampon>{f.etats[solde.etat]}</Tampon>
          <p>{f.emise(formaterJour(e.jour, t.langue))}<br />{f.due(formaterJour(v.echeance, t.langue))}{origine && <><br /><a className={LIEN} href={`#/quotes/${v.devisId}`}>{f.duDevis(origine)}</a></>}</p>
          {arrivee && sauvegardes && <RappelSauvegarde s={sauvegardes} />}
          <dl className="border-y border-encre bg-white">{montants.map(([nom, n, fort]) => <div key={nom} className={`flex items-baseline justify-between gap-4 px-4 py-2.5 ${fort ? 'text-lg font-bold' : 'border-b border-trait'}`}><dt>{nom}</dt><dd className="whitespace-nowrap">{rs(n)}</dd></div>)}</dl>
          <PartagerPdf contenu={contenu} />
          <div className="grid gap-3">
            {solde.reste > 0 && <Bouton onClick={() => setFenetre('paiement')}>{f.payer}</Bouton>}
            {solde.aRembourser > 0 && <Bouton onClick={() => setFenetre('remboursement')}>{f.rembourser}</Bouton>}
            {resteACorriger(v, donnees.avoirs).some(q => q > 0) && <Bouton onClick={() => setFenetre('avoir')}>{f.corriger}</Bouton>}
          </div>
          <ListePaiements facture={v} mouvements={mouvements} />
          {avoirs.length > 0 && (
            <section aria-label={f.avoirs}><h2 className="mb-1 font-bold">{f.avoirs}</h2>
              <ul className="border-t border-encre">{avoirs.map(a => <li key={a.id} className="flex min-h-11 items-center justify-between gap-3 border-b border-trait"><a className={LIEN} href={`#/credits/${a.id}`}>{a.emission!.numero}</a><span>{rs(-a.emission!.totaux.total)}</span></li>)}</ul>
            </section>
          )}
        </div>
        <div ref={feuille} className="min-w-0 scroll-mt-4"><Apercu libre={avant !== null}><Moment devis={avant}><Feuille {...contenu} /></Moment></Apercu></div>
      </div>
      {(fenetre === 'paiement' || fenetre === 'remboursement') && <SaisirPaiement facture={v} solde={solde} sens={fenetre} fermer={() => setFenetre(null)} />}
      {fenetre === 'avoir' && <SaisirAvoir facture={v} emission={e} fermer={() => setFenetre(null)} />}
    </div>
  );
}
