import { useState } from 'react';
import { formaterMontant } from '../domaine/argent';
import { calculerSiPossible } from '../domaine/calculs';
import { formaterJour } from '../domaine/dates';
import { etatFacture, type EtatFacture } from '../domaine/etats';
import { resteACorriger } from '../domaine/factures';
import type { Facture } from '../domaine/modele';
import { useTextes } from '../textes';
import { useKarne, type Karne } from './contexte';
import { Bouton, Champ, Choix, Titre } from './elements';
import { sansAccent } from './ListeDevis';
import { aller } from './route';

const ETATS = ['brouillon', 'emise', 'payee_en_partie', 'en_retard', 'payee', 'annulee', 'avoir'] as const;

/** L'état et le solde d'une facture, avec ses avoirs et ses paiements. */
export function suivre(f: Facture, { donnees, aujourdhui }: Pick<Karne, 'donnees' | 'aujourdhui'>) {
  return etatFacture({
    toutCorrige: f.emission !== null && f.lignes.length > 0 && resteACorriger(f, donnees.avoirs).every(q => q === 0),
    emise: f.emission !== null, echeance: f.echeance, total: f.emission?.totaux.total ?? 0,
    avoirs: donnees.avoirs.flatMap(a => (a.factureId === f.id && a.emission ? [a.emission.totaux.total] : [])),
    mouvements: donnees.mouvements.filter(m => m.factureId === f.id),
  }, aujourdhui);
}

interface Rang { lien: string; numero: string | null; ordre: number; client: string; detail: string; etat: EtatFacture | 'avoir'; total: number | undefined; reste: number }

export function ListeFactures() {
  const t = useTextes(); const d = t.devis; const f = t.factures;
  const karne = useKarne(); const { donnees } = karne;
  const [cherche, setCherche] = useState('');
  const [etat, setEtat] = useState<Rang['etat'] | ''>('');
  const rs = (n: number) => formaterMontant(n, t.langue);
  const factures = donnees.factures.map((x): Rang => {
    const s = suivre(x, karne);
    return {
      lien: `#/invoices/${x.id}`, numero: x.emission?.numero ?? null, ordre: x.emission?.ordre ?? Infinity, client: x.emission?.client.nom ?? donnees.clients.find(c => c.id === x.clientId)?.nom ?? '',
      detail: f.due(formaterJour(x.echeance, t.langue)), etat: s.etat, reste: s.etat === 'payee_en_partie' || s.etat === 'en_retard' ? s.reste : 0,
      total: x.emission?.totaux.total ?? calculerSiPossible({ lignes: x.lignes, remise: x.remise, tva: donnees.entreprise?.tva ?? null })?.total,
    };
  });
  const avoirs = donnees.avoirs.flatMap((a): Rang[] => (a.emission ? [{
    lien: `#/credits/${a.id}`, numero: a.emission.numero, ordre: a.emission.ordre, client: a.emission.client.nom, detail: `${f.facture} ${donnees.factures.find(x => x.id === a.factureId)?.emission?.numero ?? ''}`, etat: 'avoir', total: -a.emission.totaux.total, reste: 0,
  }] : []));
  const liste = [...factures, ...avoirs]
    .filter(l => (etat === '' || l.etat === etat) && sansAccent(`${l.client} ${l.numero ?? ''}`).includes(sansAccent(cherche.trim())))
    .sort((a, b) => b.ordre - a.ordre || a.client.localeCompare(b.client, t.langue));
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><Titre>{f.titre}</Titre><Bouton principal onClick={() => aller(`invoices/new/${crypto.randomUUID()}`)}>{f.nouvelle}</Bouton></div>
      {factures.length === 0 ? <p className="bg-white p-6">{f.aucune}</p> : <>
        <div className="mb-4 grid grid-cols-[minmax(0,1fr)_9.5rem] gap-3">
          <Champ nom={d.chercher} type="search" value={cherche} onChange={e => setCherche(e.target.value)} />
          <Choix nom={d.etat} value={etat} onChange={e => setEtat(e.target.value as typeof etat)}><option value="">{d.tous}</option>{ETATS.map(x => <option key={x} value={x}>{f.etats[x]}</option>)}</Choix>
        </div>
        {liste.length === 0 ? <p className="bg-white p-6">{f.aucuneTrouvee}</p> : (
          <ul className="bg-white">
            {liste.map(l => (
              <li key={l.lien} className="border-b border-trait last:border-b-0">
                <a href={l.lien} className="grid min-h-20 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-3 hover:bg-panneau sm:grid-cols-[9rem_minmax(0,1fr)_7.5rem_9rem]">
                  <span className="font-bold text-numero">{l.numero ?? f.etats.brouillon}</span>
                  <span className="order-3 min-w-0 sm:order-none"><b className="block break-words">{l.client || d.sansClient}</b><span className="text-sm">{l.detail}</span></span>
                  <span className={`order-4 text-right text-sm sm:order-none sm:text-left sm:text-base ${l.etat === 'en_retard' ? 'font-bold text-numero' : ''}`}>{l.numero ? f.etats[l.etat] : ''}</span>
                  <span className="order-2 text-right font-bold whitespace-nowrap sm:order-none">{l.total === undefined ? '…' : rs(l.total)}{l.reste > 0 && <span className="block text-sm font-normal">{f.resteListe(rs(l.reste))}</span>}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </>}
    </div>
  );
}
