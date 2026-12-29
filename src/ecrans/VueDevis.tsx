import { useMemo, useState } from 'react';
import { formaterJour } from '../domaine/dates';
import { nouvelleVersion } from '../domaine/devis';
import { actionsDevis, etatDevis } from '../domaine/etats';
import { factureDepuisDevis } from '../domaine/factures';
import type { Devis, Emission, Facture, Image } from '../domaine/modele';
import { Apercu, Feuille } from '../documents/Feuille';
import type { ContenuFeuille } from '../documents/modele';
import { useTextes } from '../textes';
import { noterArrivee } from './arrivee';
import { useAction, useKarne } from './contexte';
import { Emettre } from './Emettre';
import { suivre } from './ListeFactures';
import { Alerte, Bouton, Boutons, Dialogue, Tampon } from './elements';
import { PartagerPdf } from './PartagerPdf';
import { aller } from './route';

export const contenuDevis = (v: Devis, e: Emission, images: readonly Image[], demo: boolean): ContenuFeuille => ({
  type: 'devis', langue: v.langue, numero: e.numero, jour: e.jour, limite: v.validite, origine: null, entreprise: e.entreprise, client: e.client, lignes: v.lignes, remise: v.remise, acompte: v.acompte, note: v.note, totaux: e.totaux, logo: images.find(i => i.id === e.entreprise.logo) ?? null, demo,
});

/** Un devis numéroté : son contenu ne change plus, seul son état avance. */
export function VueDevis({ devis: v, emission: e }: { devis: Devis; emission: Emission }) {
  const t = useTextes(); const d = t.devis;
  const karne = useKarne(); const { depot, donnees, aujourdhui, demo } = karne;
  const [aFacturer, setAFacturer] = useState<Facture | null>(null);
  const [refus, setRefus] = useState(false);
  const { occupe, echec, faire } = useAction();
  const factures = donnees.factures.filter(f => f.devisId === v.id);
  const etats = factures.map(f => { const { etat } = suivre(f, karne); return etat === 'brouillon' || etat === 'annulee' ? etat : 'emise'; });
  const actions = actionsDevis(v, etats, aujourdhui);
  const etat = etatDevis(v, aujourdhui);
  const suite = donnees.devis.find(x => x.remplace === v.id && !x.emission);
  const ancien = donnees.devis.find(x => x.id === v.remplace)?.emission;
  const remplacant = donnees.devis.find(x => x.emission?.numero === v.remplacePar);
  const versionner = async () => {
    const id = suite?.id ?? crypto.randomUUID();
    if (await faire(async () => { if (!suite && donnees.entreprise) await depot.enregistrerBrouillon('devis', nouvelleVersion(v, id, donnees.entreprise, aujourdhui)); })) aller(`quotes/${id}`);
  };
  const { images } = donnees;
  // Un document numéroté ne change plus : son PDF se prépare une seule fois.
  const contenu = useMemo(() => contenuDevis(v, e, images, demo), [e.numero, demo]);
  const lien = 'font-bold text-numero underline underline-offset-4';
  return (
    <div className="mx-auto max-w-6xl">
      <a href="#/quotes" className="inline-flex min-h-11 items-center underline underline-offset-4">← {d.retour}</a>
      <div className="mt-2 grid gap-7 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="space-y-5">
          <h1 className="text-3xl font-bold tracking-tighter">{e.numero}</h1>
          <Tampon>{d.etats[etat]}</Tampon>
          <p>{d.emis(formaterJour(e.jour, t.langue))}<br />{d.valable(formaterJour(v.validite, t.langue))}</p>
          {ancien && <p>{d.remplace} <a className={lien} href={`#/quotes/${v.remplace}`}>{ancien.numero}</a></p>}
          {v.remplacePar && <p>{d.remplacePar} {remplacant ? <a className={lien} href={`#/quotes/${remplacant.id}`}>{v.remplacePar}</a> : <b>{v.remplacePar}</b>}</p>}
          {factures.map(f => <p key={f.id}>{d.sesFactures} <a className={lien} href={`#/invoices/${f.id}`}>{f.emission?.numero ?? t.factures.etats.brouillon}</a></p>)}
          {(actions.accepter !== 'non' || actions.facturer) && donnees.entreprise && <Bouton principal className="w-full" onClick={() => setAFacturer(factureDepuisDevis(v, crypto.randomUUID(), donnees.entreprise!, aujourdhui))}>{actions.facturer ? d.refaire : d.accepter}</Bouton>}
          <PartagerPdf contenu={contenu} secondaire={actions.accepter !== 'non'} />
          <div className="grid gap-3">
            {actions.nouvelleVersion && <Bouton disabled={occupe} onClick={versionner}>{suite ? d.reprendre : d.nouvelleVersion}</Bouton>}
            {actions.refuser && <Bouton disabled={occupe} onClick={() => setRefus(true)}>{d.refuser}</Bouton>}
          </div>
          {echec && <Alerte>{echec}</Alerte>}
        </div>
        <Apercu><Feuille {...contenu} /></Apercu>
      </div>
      {aFacturer && (
        <Emettre document={aFacturer} fermer={() => setAFacturer(null)}
          contenu={{ ...contenu, type: 'facture', entreprise: donnees.entreprise ?? e.entreprise, client: donnees.clients.find(c => c.id === v.clientId) ?? null }}
          avant={{ total: e.totaux.total, remarque: etat === 'expire' ? t.factures.dejaExpire : etat === 'refuse' ? t.factures.dejaRefuse : null }}
          emettre={vu => depot.accepterDevis(v.id, aFacturer, aujourdhui, vu)}
          fait={() => { noterArrivee(aFacturer.id, v.id); aller(`invoices/${aFacturer.id}`); }}
          garder={{ agir: () => depot.accepterDevis(v.id, aFacturer, aujourdhui, null), fait: () => aller(`invoices/${aFacturer.id}`) }} />
      )}
      {refus && (
        <Dialogue titre={d.refuserSur} fermer={() => setRefus(false)}>
          <Boutons><Bouton principal disabled={occupe} onClick={async () => { await faire(() => depot.refuserDevis(v.id, aujourdhui)); setRefus(false); }}>{d.refuser}</Bouton><Bouton onClick={() => setRefus(false)}>{t.annuler}</Bouton></Boutons>
        </Dialogue>
      )}
    </div>
  );
}
