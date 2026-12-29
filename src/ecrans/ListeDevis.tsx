import { useState } from 'react';
import { formaterMontant } from '../domaine/argent';
import { calculerSiPossible } from '../domaine/calculs';
import { formaterJour } from '../domaine/dates';
import { etatDevis } from '../domaine/etats';
import type { Devis } from '../domaine/modele';
import { useTextes } from '../textes';
import { useKarne } from './contexte';
import { Bouton, Champ, Choix, Titre } from './elements';
import { aller } from './route';

export const sansAccent = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const ETATS = ['brouillon', 'envoye', 'expire', 'accepte', 'refuse'] as const;

export function ListeDevis() {
  const t = useTextes(); const d = t.devis;
  const { donnees, aujourdhui } = useKarne();
  const [cherche, setCherche] = useState('');
  const [etat, setEtat] = useState<(typeof ETATS)[number] | ''>('');
  const nom = (x: Devis) => x.emission?.client.nom ?? donnees.clients.find(c => c.id === x.clientId)?.nom ?? '';
  const total = (x: Devis) => x.emission?.totaux.total ?? calculerSiPossible({ lignes: x.lignes, remise: x.remise, tva: donnees.entreprise?.tva ?? null })?.total;
  const liste = donnees.devis
    .map(x => ({ x, nom: nom(x), etat: etatDevis(x, aujourdhui), total: total(x) }))
    .filter(l => (etat === '' || l.etat === etat) && sansAccent(`${l.nom} ${l.x.emission?.numero ?? ''}`).includes(sansAccent(cherche.trim())))
    // Les brouillons d'abord, puis du plus récent au plus ancien.
    .sort((a, b) => (b.x.emission?.ordre ?? Infinity) - (a.x.emission?.ordre ?? Infinity) || a.nom.localeCompare(b.nom, t.langue));
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><Titre>{d.titre}</Titre><Bouton principal onClick={() => aller(`quotes/new/${crypto.randomUUID()}`)}>{d.nouveau}</Bouton></div>
      {donnees.devis.length === 0 ? <p className="bg-white p-6">{d.aucun}</p> : <>
        <div className="mb-4 grid grid-cols-[minmax(0,1fr)_9.5rem] gap-3">
          <Champ nom={d.chercher} type="search" value={cherche} onChange={e => setCherche(e.target.value)} />
          <Choix nom={d.etat} value={etat} onChange={e => setEtat(e.target.value as typeof etat)}><option value="">{d.tous}</option>{ETATS.map(x => <option key={x} value={x}>{d.etats[x]}</option>)}</Choix>
        </div>
        {liste.length === 0 ? <p className="bg-white p-6">{d.aucunTrouve}</p> : (
          <ul className="bg-white">
            {liste.map(({ x, nom: client, etat: e, total: n }) => (
              <li key={x.id} className="border-b border-trait last:border-b-0">
                <a href={`#/quotes/${x.id}`} className="grid min-h-20 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-3 hover:bg-panneau sm:grid-cols-[9rem_minmax(0,1fr)_6.5rem_8rem]">
                  <span className="font-bold text-numero">{x.emission?.numero ?? d.etats.brouillon}</span>
                  <span className="order-3 min-w-0 sm:order-none"><b className="block break-words">{client || d.sansClient}</b><span className="text-sm">{d.valable(formaterJour(x.validite, t.langue))}</span></span>
                  <span className="order-4 text-right text-sm sm:order-none sm:text-left sm:text-base">{x.emission ? d.etats[e] : ''}</span>
                  <span className="order-2 text-right font-bold whitespace-nowrap sm:order-none">{n === undefined ? '…' : formaterMontant(n, t.langue)}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </>}
    </div>
  );
}
