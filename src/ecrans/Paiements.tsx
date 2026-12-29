import { useState, type FormEvent } from 'react';
import { formaterMontant, lireMontant } from '../domaine/argent';
import { calculerAcompte } from '../domaine/calculs';
import { formaterJour } from '../domaine/dates';
import type { Facture, MouvementEnregistre } from '../domaine/modele';
import type { Solde } from '../domaine/paiements';
import { useTextes } from '../textes';
import { useAction, useKarne } from './contexte';
import { Alerte, Bouton, Boutons, Champ, ChampJour, Choix, Dialogue, Lien, Nombre } from './elements';

const MOYENS = ['virement', 'especes', 'mobile', 'cheque', 'autre'] as const;

export function SaisirPaiement({ facture, solde, sens, fermer }: { facture: Facture; solde: Solde; sens: 'paiement' | 'remboursement'; fermer: () => void }) {
  const t = useTextes(); const f = t.factures;
  const { depot, aujourdhui } = useKarne();
  const du = sens === 'paiement' ? solde.reste : solde.aRembourser;
  const acompte = sens === 'paiement' && solde.paye === 0 ? Math.min(calculerAcompte(facture.emission!.totaux.total, facture.acompte).acompte, du) : 0;
  const [id] = useState(() => crypto.randomUUID());
  const [montant, setMontant] = useState(du);
  // Un raccourci remet le champ à neuf, même s'il contenait un texte illisible.
  const [tour, setTour] = useState(0);
  const choisir = (n: number) => { setMontant(n); setTour(x => x + 1); };
  const [jour, setJour] = useState(aujourdhui);
  const [moyen, setMoyen] = useState<MouvementEnregistre['moyen']>('virement');
  const [note, setNote] = useState('');
  const { occupe, echec, faire } = useAction();
  const rs = (n: number) => formaterMontant(n, t.langue);
  const enregistrer = async (e: FormEvent) => {
    e.preventDefault();
    if (await faire(() => depot.ajouterMouvement({ id, sens, montant, factureId: facture.id, jour, moyen, note }, aujourdhui))) fermer();
  };
  return (
    <Dialogue titre={sens === 'paiement' ? f.payer : f.rembourser} fermer={fermer}>
      <form onSubmit={enregistrer} className="space-y-4">
        <Nombre key={tour} nom={f.montant} valeur={montant} lire={lireMontant} ecrire={rs} change={setMontant} />
        <div className="flex flex-wrap gap-x-6"><Lien onClick={() => choisir(du)}>{f.toutLeReste}, {rs(du)}</Lien>{acompte > 0 && acompte < du && <Lien onClick={() => choisir(acompte)}>{f.acompte}, {rs(acompte)}</Lien>}</div>
        <div className="grid gap-4 sm:grid-cols-2">
          <ChampJour nom={f.date} max={aujourdhui} valeur={jour} change={setJour} />
          <Choix nom={f.moyen} value={moyen} onChange={e => setMoyen(e.target.value as typeof moyen)}>{MOYENS.map(m => <option key={m} value={m}>{f.moyens[m]}</option>)}</Choix>
        </div>
        <Champ nom={f.note} autoComplete="off" value={note} onChange={e => setNote(e.target.value)} />
        {echec && <Alerte>{echec}</Alerte>}
        <Boutons><Bouton principal type="submit" disabled={occupe}>{f.enregistrer}</Bouton><Bouton disabled={occupe} onClick={fermer}>{t.annuler}</Bouton></Boutons>
      </form>
    </Dialogue>
  );
}

export function ListePaiements({ facture, mouvements }: { facture: Facture; mouvements: MouvementEnregistre[] }) {
  const t = useTextes(); const f = t.factures;
  const { depot, aujourdhui } = useKarne();
  const [aAnnuler, setAAnnuler] = useState<string | null>(null);
  const { occupe, echec, faire } = useAction();
  const annules = new Set(mouvements.flatMap(m => (m.sens === 'annulation' ? [m.cible] : [])));
  const lignes = mouvements.filter(m => m.sens !== 'annulation').sort((a, b) => a.jour.localeCompare(b.jour));
  if (lignes.length === 0) return null;
  const annuler = async (cible: string) => {
    if (await faire(() => depot.ajouterMouvement({ id: crypto.randomUUID(), sens: 'annulation', cible, factureId: facture.id, jour: aujourdhui, moyen: 'autre', note: '' }, aujourdhui))) setAAnnuler(null);
  };
  return (
    <section aria-label={f.paiements}>
      <h2 className="mb-1 font-bold">{f.paiements}</h2>
      <ul className="border-t border-encre">
        {lignes.map(m => {
          const annule = annules.has(m.id);
          return (
            <li key={m.id} className="border-b border-trait py-2">
              <div className={`flex justify-between gap-3 ${annule ? 'line-through' : ''}`}><span>{formaterJour(m.jour, t.langue)}</span><span className="whitespace-nowrap">{formaterMontant(m.sens === 'remboursement' ? -m.montant : m.montant, t.langue)}</span></div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm"><span className="min-w-0 break-words">{[m.sens === 'remboursement' && f.refund, f.moyens[m.moyen], m.note].filter(Boolean).join(', ')}</span>{annule ? <b>{f.annule}</b> : <Lien className="text-sm" aria-label={`${f.annuler} ${formaterMontant(m.montant, t.langue)}`} onClick={() => setAAnnuler(m.id)}>{t.annuler}</Lien>}</div>
            </li>
          );
        })}
      </ul>
      {aAnnuler && (
        <Dialogue titre={f.annuler} fermer={() => setAAnnuler(null)}>
          <p className="mb-5">{f.annulerSur}</p>
          {echec && <div className="mb-5"><Alerte>{echec}</Alerte></div>}
          <Boutons><Bouton principal disabled={occupe} onClick={() => annuler(aAnnuler)}>{f.annuler}</Bouton><Bouton onClick={() => setAAnnuler(null)}>{f.garderPaiement}</Bouton></Boutons>
        </Dialogue>
      )}
    </section>
  );
}
