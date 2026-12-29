import { useMemo, useState } from 'react';
import { formaterJour } from '../domaine/dates';
import { nouvelleVersion } from '../domaine/devis';
import { actionsDevis, etatDevis } from '../domaine/etats';
import type { Devis, Emission } from '../domaine/modele';
import { Apercu, Feuille } from '../documents/Feuille';
import type { ContenuFeuille } from '../documents/modele';
import { useTextes } from '../textes';
import { useAction, useKarne } from './contexte';
import { Alerte, Bouton, Boutons, Dialogue, Tampon } from './elements';
import { PartagerPdf } from './PartagerPdf';
import { aller } from './route';

/** Un devis numéroté : son contenu ne change plus, seul son état avance. */
export function VueDevis({ devis: v, emission: e }: { devis: Devis; emission: Emission }) {
  const t = useTextes(); const d = t.devis;
  const { depot, donnees, aujourdhui, demo } = useKarne();
  const [refus, setRefus] = useState(false);
  const { occupe, echec, faire } = useAction();
  const factures = donnees.factures.filter(f => f.devisId === v.id).map(f => (f.emission ? 'emise' : 'brouillon') as 'emise' | 'brouillon');
  const actions = actionsDevis(v, factures, aujourdhui);
  const suite = donnees.devis.find(x => x.remplace === v.id && !x.emission);
  const ancien = donnees.devis.find(x => x.id === v.remplace)?.emission;
  const remplacant = donnees.devis.find(x => x.emission?.numero === v.remplacePar);
  const versionner = () => faire(async () => {
    const id = suite?.id ?? crypto.randomUUID();
    if (!suite && donnees.entreprise) await depot.enregistrerBrouillon('devis', nouvelleVersion(v, id, donnees.entreprise, aujourdhui));
    aller(`quotes/${id}`);
  });
  const { images } = donnees;
  // Un document numéroté ne change plus : son PDF se prépare une seule fois.
  const contenu = useMemo<ContenuFeuille>(() => ({
    langue: v.langue, numero: e.numero, jour: e.jour, validite: v.validite, entreprise: e.entreprise, client: e.client, lignes: v.lignes, remise: v.remise, acompte: v.acompte, note: v.note, totaux: e.totaux, logo: images.find(i => i.id === e.entreprise.logo) ?? null, demo,
  }), [e.numero, demo]);
  const lien = 'font-bold text-numero underline underline-offset-4';
  return (
    <div className="mx-auto max-w-6xl">
      <a href="#/quotes" className="inline-flex min-h-11 items-center underline underline-offset-4">← {d.retour}</a>
      <div className="mt-2 grid gap-7 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="space-y-5">
          <h1 className="text-3xl font-bold tracking-tighter">{e.numero}</h1>
          <Tampon>{d.etats[etatDevis(v, aujourdhui)]}</Tampon>
          <p>{d.emis(formaterJour(e.jour, t.langue))}<br />{d.valable(formaterJour(v.validite, t.langue))}</p>
          {ancien && <p>{d.remplace} <a className={lien} href={`#/quotes/${v.remplace}`}>{ancien.numero}</a></p>}
          {v.remplacePar && <p>{d.remplacePar} {remplacant ? <a className={lien} href={`#/quotes/${remplacant.id}`}>{v.remplacePar}</a> : <b>{v.remplacePar}</b>}</p>}
          <PartagerPdf contenu={contenu} />
          <div className="grid gap-3">
            {actions.nouvelleVersion && <Bouton disabled={occupe} onClick={versionner}>{suite ? d.reprendre : d.nouvelleVersion}</Bouton>}
            {actions.refuser && <Bouton disabled={occupe} onClick={() => setRefus(true)}>{d.refuser}</Bouton>}
          </div>
          {echec && <Alerte>{echec}</Alerte>}
          {actions.accepter !== 'non' && <p className="border-t border-trait pt-4 text-sm">{d.facture}</p>}
        </div>
        <Apercu><Feuille {...contenu} /></Apercu>
      </div>
      {refus && (
        <Dialogue titre={d.refuserSur} fermer={() => setRefus(false)}>
          <Boutons><Bouton principal disabled={occupe} onClick={async () => { await faire(() => depot.refuserDevis(v.id, aujourdhui)); setRefus(false); }}>{d.refuser}</Bouton><Bouton onClick={() => setRefus(false)}>{t.annuler}</Bouton></Boutons>
        </Dialogue>
      )}
    </div>
  );
}
