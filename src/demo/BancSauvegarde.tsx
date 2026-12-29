// Banc d'essai de la sauvegarde, pour les tests dans Chrome. Absent du site publié.
import { useEffect, useState } from 'react';
import { formaterMontant } from '../domaine/argent';
import { ajouterJours, formaterJour, jourAMaurice } from '../domaine/dates';
import { LIGNES_EXEMPLE } from '../domaine/exemple';
import { CLIENT_EXEMPLE, ENTREPRISE_EXEMPLE } from '../domaine/exemple-donnees';
import type { Facture } from '../domaine/modele';
import { ErreurDonnees, ouvrirDepot, type Depot } from '../donnees/depot';
import { telecharger } from '../donnees/destinations';
import { creerSauvegardes, environnementNavigateur, type Sauvegardes } from '../donnees/sauvegardes';
import { Alerte, Bouton } from '../ecrans/elements';
import { Sauvegarde } from '../ecrans/Sauvegarde';
import { ContexteTextes, useLangue, useTextes } from '../textes';
import { essai } from './textes';

const BASE = 'karne-essai-etape-2';
interface Ouvert { depot: Depot; sauvegardes: Sauvegardes }

// Une seule ouverture, même quand React monte la page deux fois en développement.
const ouverture: Promise<Ouvert> = (async () => {
  const depot = await ouvrirDepot(BASE);
  if (!(await depot.lire()).donnees.entreprise) {
    await depot.enregistrerEntreprise({ ...ENTREPRISE_EXEMPLE, logo: null });
    await depot.enregistrerClient(CLIENT_EXEMPLE);
  }
  const sauvegardes = await creerSauvegardes(depot, environnementNavigateur());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void sauvegardes.rattraper(); });
  return { depot, sauvegardes };
})();

const brouillon = (jour: string): Facture => ({
  id: crypto.randomUUID(), clientId: CLIENT_EXEMPLE.id, lignes: LIGNES_EXEMPLE, remise: { type: 'pourcentage', valeur: 500 },
  acompte: { type: 'aucune' }, note: '', langue: 'en', emission: null, echeance: ajouterJours(jour, 30), devisId: null,
});

const parNumero = (a: Facture, b: Facture) => b.emission!.numero.localeCompare(a.emission!.numero, 'en', { numeric: true });

function Essai({ depot, sauvegardes }: Ouvert) {
  const t = useTextes();
  const x = essai;
  const [factures, setFactures] = useState<Facture[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [fermee, setFermee] = useState(false);
  useEffect(() => {
    let actuel = true;
    const relire = async () => {
      if (!depot.estOuvert()) return setFermee(true);
      const { donnees } = await depot.lire();
      if (actuel) setFactures(donnees.factures.filter(f => f.emission).sort(parNumero));
    };
    void relire();
    const cesser = depot.observer(() => void relire());
    return () => { actuel = false; cesser(); };
  }, [depot]);

  const essayer = async (agir: () => Promise<unknown>) => {
    setMessage(null);
    try { await agir(); } catch (e) {
      const code = e instanceof ErreurDonnees ? e.code : null;
      setMessage(code === 'document_emis' ? x.refuse : code === 'stockage_plein' ? t.stockagePlein : t.echec);
    }
  };
  const emettre = async () => {
    const jour = jourAMaurice(new Date());
    const f = brouillon(jour);
    await depot.enregistrerBrouillon('factures', f);
    await depot.emettre('factures', f.id, jour);
    if (!sauvegardes.etat().durable) await sauvegardes.demanderDurabilite();
  };
  const abimer = async () => {
    const texte = await (await sauvegardes.preparer()).fichier.text();
    telecharger(new File([texte.slice(0, Math.floor(texte.length * 0.7))], 'karne-damaged.txt', { type: 'text/plain' }));
  };
  const effacer = async () => {
    sauvegardes.arreter();
    depot.fermer();
    await new Promise(ok => { const d = indexedDB.deleteDatabase(BASE); d.onsuccess = ok; d.onerror = ok; });
    location.reload();
  };

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[400px_minmax(0,1fr)]">
      <aside className="bg-panneau px-4 py-6 sm:px-8">
        <p className="text-4xl font-bold tracking-tighter">Karne</p>
        <h2 className="mt-5 text-xl font-bold tracking-tight">{x.titre}</h2>
        <p className="mt-1 mb-5">{x.intro}</p>
        {fermee && <div className="mb-5 space-y-3"><Alerte>{t.baseFermee}</Alerte><Bouton onClick={() => location.reload()}>{t.recharger}</Bouton></div>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <Bouton principal onClick={() => essayer(emettre)}>{x.facture}</Bouton>
          <Bouton onClick={() => essayer(() => Promise.all(Array.from({ length: 10 }, emettre)))}>{x.dix}</Bouton>
          <Bouton onClick={() => window.open(location.href)}>{x.onglet}</Bouton>
          <Bouton disabled={factures.length === 0} onClick={() => essayer(() => depot.enregistrerBrouillon('factures', { ...factures[0]!, note: 'x' }))}>{x.modifier}</Bouton>
          <Bouton onClick={() => essayer(abimer)}>{x.abimer}</Bouton>
          <Bouton onClick={() => essayer(effacer)}>{x.effacer}</Bouton>
        </div>
        {message && <div className="mt-4"><Alerte>{message}</Alerte></div>}
        <h3 className="mt-7 mb-2 font-bold" aria-live="polite">{x.emises(factures.length)}</h3>
        {factures.length === 0 ? <p>{x.aucune}</p> : (
          <ol className="max-h-80 overflow-y-auto border-t border-encre" tabIndex={0} aria-label={x.emises(factures.length)}>
            {factures.map(f => (
              <li key={f.id} className="flex justify-between gap-3 border-b border-trait py-2 pr-3">
                <span><b className="text-numero">{f.emission!.numero}</b><span className="block text-sm">{formaterJour(f.emission!.jour, t.langue)}</span></span>
                <span>{formaterMontant(f.emission!.totaux.total, t.langue)}</span>
              </li>
            ))}
          </ol>
        )}
      </aside>
      <main className="px-4 py-8 sm:px-8 lg:py-10"><Sauvegarde s={sauvegardes} /></main>
    </div>
  );
}

export function BancSauvegarde() {
  const { textes, changer } = useLangue();
  const [ouvert, setOuvert] = useState<Ouvert | 'echec' | null>(null);
  useEffect(() => { ouverture.then(setOuvert, () => setOuvert('echec')); }, []);
  return (
    <ContexteTextes value={textes}>
      <button type="button" lang={textes.langue === 'en' ? 'fr' : 'en'} className="absolute top-5 right-2 min-h-11 cursor-pointer px-2 underline underline-offset-4 sm:right-6" onClick={changer}>{textes.autreLangue}</button>
      {ouvert === null ? <p className="p-8">{textes.chargement}</p> : ouvert === 'echec' ? <div className="p-8 pt-20"><Alerte>{textes.ouvertureImpossible}</Alerte></div> : <Essai {...ouvert} />}
    </ContexteTextes>
  );
}
