import { useState, type FormEvent } from 'react';
import { formaterMontant, formaterQuantite, lireQuantite } from '../domaine/argent';
import { calculerAvoir } from '../domaine/avoirs';
import type { Emission, Facture } from '../domaine/modele';
import { formaterJour } from '../domaine/dates';
import { resteACorriger } from '../domaine/factures';
import { attribuerNumero } from '../domaine/numeros';
import { useTextes } from '../textes';
import { useAction, useKarne } from './contexte';
import { Alerte, Bouton, Boutons, Champ, Dialogue, Lien, Nombre } from './elements';
import { useDateEmission } from './Emettre';
import { aller } from './route';

export function SaisirAvoir({ facture, emission, fermer }: { facture: Facture; emission: Emission; fermer: () => void }) {
  const t = useTextes(); const f = t.factures;
  const { depot, donnees, aujourdhui } = useKarne();
  const restes = resteACorriger(facture, donnees.avoirs);
  const [id] = useState(() => crypto.randomUUID());
  const [quantites, setQuantites] = useState<number[]>(() => facture.lignes.map(() => 0));
  const [motif, setMotif] = useState('');
  // « Tout » remet les champs à neuf, même s'ils contenaient un texte illisible.
  const [tour, setTour] = useState(0);
  const { bonne, avertissement } = useDateEmission();
  const { occupe, echec, faire } = useAction();
  const vide = quantites.every(q => q === 0);
  const trop = quantites.some((q, i) => q > (restes[i] ?? 0));
  // Dans l'ordre réel des émissions : l'arrondi en dépend.
  const precedents = donnees.avoirs.filter(a => a.factureId === facture.id && a.emission).sort((a, b) => a.emission!.ordre - b.emission!.ordre).map(a => a.quantites);
  const totaux = vide || trop ? null : calculerAvoir({ lignes: facture.lignes, remise: facture.remise, tva: emission.entreprise.tva }, precedents, quantites);
  const q = (n: number, unite: string) => `${formaterQuantite(n, t.langue)} ${unite}`.trim();
  const emettre = async (e: FormEvent) => {
    e.preventDefault();
    if (totaux && (await faire(() => depot.creerAvoir({ id, factureId: facture.id, quantites, motif, emission: null }, aujourdhui, totaux.total)))) { fermer(); aller(`credits/${id}`); }
  };
  return (
    <Dialogue titre={f.corriger} fermer={fermer}>
      <form onSubmit={emettre} className="space-y-5">
        <p>{emission.entreprise.tva ? f.avoirAide : f.avoirAideSansTva}</p>
        <ul className="border-t border-encre">
          {facture.lignes.map((l, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_8.5rem] items-end gap-4 border-b border-trait py-3">
              <span className="min-w-0 self-center"><span className="block break-words">{l.designation}</span><span className="text-sm">{f.restant(q(restes[i] ?? 0, l.unite))}</span></span>
              <Nombre key={tour} nom={t.devis.quantite} aria-label={`${t.devis.quantite}, ${l.designation}`} disabled={(restes[i] ?? 0) === 0} valeur={quantites[i] ?? 0} lire={x => lireQuantite(x, t.langue)} ecrire={n => formaterQuantite(n, t.langue)} change={n => setQuantites(avant => avant.map((x, j) => (j === i ? n : x)))} />
            </li>
          ))}
        </ul>
        <Lien onClick={() => { setQuantites(restes); setTour(tour + 1); }}>{f.tout}</Lien>
        <Champ nom={f.motif} autoComplete="off" value={motif} onChange={e => setMotif(e.target.value)} />
        <p role="status" className="flex justify-between gap-4 bg-aplat px-4 py-3 text-xl font-bold text-white"><span>{f.totalAvoir}</span><span className="whitespace-nowrap">Rs {formaterMontant(totaux?.total ?? 0, t.langue)}</span></p>
        {trop && <Alerte>{t.erreursDonnees.avoir_trop_grand}</Alerte>}
        {echec && <Alerte>{echec}</Alerte>}
        <p>{t.devis.prochain} <b className="text-numero">{attribuerNumero(donnees.compteurs, 'A', aujourdhui).numero}</b>, {formaterJour(aujourdhui, t.langue)}. {vide ? f.rienACorriger : f.avoirFiger}</p>
        {avertissement}
        <Boutons><Bouton principal type="submit" disabled={occupe || !totaux || !bonne}>{f.creer}</Bouton><Bouton disabled={occupe} onClick={fermer}>{t.annuler}</Bouton></Boutons>
      </form>
    </Dialogue>
  );
}
