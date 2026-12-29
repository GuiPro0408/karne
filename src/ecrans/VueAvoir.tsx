import { useMemo } from 'react';
import { formaterMontant } from '../domaine/argent';
import { formaterJour } from '../domaine/dates';
import type { Avoir, Emission, Facture } from '../domaine/modele';
import { Apercu, Feuille } from '../documents/Feuille';
import { lignesAvoir, type ContenuFeuille } from '../documents/modele';
import { useTextes } from '../textes';
import { useKarne } from './contexte';
import { Tampon } from './elements';
import { PartagerPdf } from './PartagerPdf';

export function VueAvoir({ avoir: a, emission: e, facture }: { avoir: Avoir; emission: Emission; facture: Facture }) {
  const t = useTextes(); const f = t.factures;
  const { donnees: { images }, demo } = useKarne();
  const origine = facture.emission?.numero ?? '';
  const contenu = useMemo<ContenuFeuille>(() => ({
    type: 'avoir', langue: facture.langue, numero: e.numero, jour: e.jour, limite: null, origine, entreprise: e.entreprise, client: e.client, remise: facture.remise, acompte: { type: 'aucune' }, note: a.motif, logo: images.find(i => i.id === e.entreprise.logo) ?? null, demo,
    ...lignesAvoir(facture.lignes, a.quantites, e.totaux),
  }), [e.numero, demo]);
  return (
    <div className="mx-auto max-w-6xl">
      <a href={`#/invoices/${facture.id}`} className="inline-flex min-h-11 items-center underline underline-offset-4">← {f.retourFacture} {origine}</a>
      <div className="mt-2 grid gap-7 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <h1 className="text-3xl font-bold tracking-tighter">{e.numero}</h1>
          <Tampon>{f.avoirTitre}</Tampon>
          <p>{f.emise(formaterJour(e.jour, t.langue))}<br />{f.facture} {origine}<br />{f.totalAvoir} <b className="whitespace-nowrap">Rs {formaterMontant(e.totaux.total, t.langue)}</b></p>
          <PartagerPdf contenu={contenu} />
        </div>
        <Apercu><Feuille {...contenu} /></Apercu>
      </div>
    </div>
  );
}
