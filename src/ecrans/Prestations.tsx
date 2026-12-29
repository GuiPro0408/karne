import { useState, type FormEvent } from 'react';
import { formaterMontant, lireMontant } from '../domaine/argent';
import type { Prestation } from '../domaine/modele';
import { useTextes } from '../textes';
import { useAction, useKarne } from './contexte';
import { Alerte, Bouton, Boutons, Case, Champ, Dialogue, Nombre, Titre } from './elements';

export const Unites = ({ id }: { id: string }) => <datalist id={id}>{useTextes().devis.unites.map(u => <option key={u} value={u} />)}</datalist>;

function Fiche({ prestation, fermer }: { prestation: Prestation | null; fermer: () => void }) {
  const t = useTextes(); const p = t.prestations; const d = t.devis;
  const { depot, donnees } = useKarne();
  const [f, setF] = useState<Prestation>(prestation ?? { id: crypto.randomUUID(), designation: '', unite: d.uniteDepart, prixUnitaire: 0, soumiseTva: true });
  const [manque, setManque] = useState(false);
  const { occupe, echec, faire } = useAction();
  const enregistrer = async (e: FormEvent) => {
    e.preventDefault();
    if (f.designation.trim() === '') return setManque(true);
    if (await faire(() => depot.enregistrerPrestation({ ...f, designation: f.designation.trim() }))) fermer();
  };
  return (
    <Dialogue titre={prestation ? p.modifier : p.nouvelle} fermer={fermer}>
      <form onSubmit={enregistrer} className="space-y-4">
        <Champ nom={d.designation} autoFocus autoComplete="off" value={f.designation} onChange={e => setF({ ...f, designation: e.target.value })} erreur={manque && f.designation.trim() === '' ? p.nomManque : null} />
        <div className="grid grid-cols-2 gap-3">
          <Champ nom={d.unite} list="unites-fiche" autoComplete="off" value={f.unite} onChange={e => setF({ ...f, unite: e.target.value })} />
          <Nombre nom={d.prix} valeur={f.prixUnitaire} lire={lireMontant} ecrire={n => formaterMontant(n, t.langue)} change={prixUnitaire => setF(x => ({ ...x, prixUnitaire }))} />
        </div>
        <Unites id="unites-fiche" />
        {donnees.entreprise?.tva && <Case nom={d.soumise} checked={f.soumiseTva} onChange={e => setF({ ...f, soumiseTva: e.target.checked })} />}
        {echec && <Alerte>{echec}</Alerte>}
        <Boutons>
          <Bouton principal type="submit" disabled={occupe}>{t.enregistrer}</Bouton>
          {prestation && <Bouton disabled={occupe} onClick={async () => { if (await faire(() => depot.supprimerPrestation(prestation.id))) fermer(); }}>{p.supprimer}</Bouton>}
        </Boutons>
      </form>
    </Dialogue>
  );
}

export function Prestations() {
  const t = useTextes(); const p = t.prestations;
  const { donnees } = useKarne();
  const [ouverte, setOuverte] = useState<Prestation | 'nouvelle' | null>(null);
  const liste = [...donnees.prestations].sort((a, b) => a.designation.localeCompare(b.designation, t.langue));
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><Titre>{p.titre}</Titre><Bouton principal onClick={() => setOuverte('nouvelle')}>{p.nouvelle}</Bouton></div>
      {liste.length === 0 ? <p className="bg-white p-6">{p.aucune}</p> : (
        <ul className="bg-white">
          {liste.map(x => (
            <li key={x.id} className="border-b border-trait last:border-b-0">
              <button type="button" className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-4 px-5 py-3 text-left hover:bg-panneau" onClick={() => setOuverte(x)}>
                <b className="min-w-0 break-words">{x.designation}</b><span className="shrink-0 text-right">{formaterMontant(x.prixUnitaire, t.langue)}<span className="block text-sm">/ {x.unite}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {ouverte && <Fiche prestation={ouverte === 'nouvelle' ? null : ouverte} fermer={() => setOuverte(null)} />}
    </div>
  );
}
