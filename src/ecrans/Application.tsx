import { useEffect, useState, useSyncExternalStore } from 'react';
import { jourAMaurice } from '../domaine/dates';
import { remplirDemonstration } from '../donnees/demonstration';
import { ouvrirDepot, type Depot } from '../donnees/depot';
import { rejouerReprises } from '../donnees/reprise';
import { creerSauvegardes, environnementNavigateur, type Sauvegardes } from '../donnees/sauvegardes';
import { creerVue, type Vue } from '../donnees/vue';
import { ContexteTextes, useLangue, useTextes } from '../textes';
import { Bienvenue } from './Bienvenue';
import { Cadre, Plus } from './Cadre';
import { Clients } from './Clients';
import { BASE, BASE_DEMO, ContexteKarne, useAujourdhui, useKarne } from './contexte';
import { Alerte, Bouton } from './elements';
import { ListeDevis } from './ListeDevis';
import { MonEntreprise } from './MonEntreprise';
import { Panne } from './Panne';
import { Prestations } from './Prestations';
import { aller, useRoute } from './route';
import { SaisieDevis } from './SaisieDevis';
import { Sauvegarde } from './Sauvegarde';
import { VueDevis } from './VueDevis';

const lireDemo = () => { try { return localStorage.getItem(BASE_DEMO) === '1'; } catch { return false; } };
const noterDemo = (oui: boolean) => { try { if (oui) localStorage.setItem(BASE_DEMO, '1'); else localStorage.removeItem(BASE_DEMO); } catch { /* le choix vaut pour cette visite */ } };

interface Ouvert { depot: Depot; vue: Vue; sauvegardes: Sauvegardes | null; demo: boolean; fermer: () => void }

/** La démonstration vit dans sa propre base, jamais sauvegardée : elle ne peut pas se mêler aux vraies données. */
async function ouvrir(demo: boolean, langue: 'en' | 'fr'): Promise<Ouvert> {
  const depot = await ouvrirDepot(demo ? BASE_DEMO : BASE);
  const env = environnementNavigateur();
  if (demo) await env.verrou(BASE_DEMO, () => remplirDemonstration(depot, langue, jourAMaurice(new Date())));
  await rejouerReprises(localStorage, demo ? BASE_DEMO : BASE, depot).catch(() => undefined);
  const sauvegardes = demo ? null : await creerSauvegardes(depot, env);
  const vue = await creerVue(depot);
  const cache = () => { if (document.visibilityState === 'hidden') void sauvegardes?.rattraper(); };
  document.addEventListener('visibilitychange', cache);
  return { depot, vue, sauvegardes, demo, fermer() { document.removeEventListener('visibilitychange', cache); vue.arreter(); sauvegardes?.arreter(); depot.fermer(); } };
}

const effacerBase = (nom: string) => new Promise<void>(ok => { const d = indexedDB.deleteDatabase(nom); d.onsuccess = d.onerror = () => ok(); });

function Page({ effacerDemo }: { effacerDemo: () => void }) {
  const t = useTextes();
  const { donnees, sauvegardes } = useKarne();
  const [page = 'quotes', ...suite] = useRoute();
  if (page === 'quotes' && suite.length > 0) {
    const nouveau = suite[0] === 'new';
    const id = (nouveau ? suite[1] : suite[0]) ?? '';
    const devis = donnees.devis.find(d => d.id === id) ?? null;
    if (devis?.emission) return <Cadre page="quotes" plein={false} effacerDemo={effacerDemo}><VueDevis key={id} devis={devis} emission={devis.emission} /></Cadre>;
    if ((devis || nouveau) && id) return <Cadre page="quotes" plein effacerDemo={effacerDemo}><SaisieDevis key={id} id={id} stocke={devis} /></Cadre>;
    return <Cadre page="quotes" plein={false} effacerDemo={effacerDemo}><div className="mx-auto max-w-3xl space-y-4"><p>{t.devis.introuvable}</p><Bouton onClick={() => aller('quotes', { remplacer: true })}>{t.devis.retour}</Bouton></div></Cadre>;
  }
  const cadre = (p: 'quotes' | 'clients' | 'services' | 'business' | 'backup' | 'more', contenu: React.ReactNode) => <Cadre page={p} plein={false} effacerDemo={effacerDemo}>{contenu}</Cadre>;
  if (page === 'clients') return cadre('clients', <Clients />);
  if (page === 'services') return cadre('services', <Prestations />);
  if (page === 'business') return cadre('business', <MonEntreprise />);
  if (page === 'backup') return cadre('backup', sauvegardes ? <Sauvegarde s={sauvegardes} /> : <div className="mx-auto max-w-3xl space-y-5 bg-white p-6"><p>{t.demo.sauvegarde}</p><Bouton onClick={effacerDemo}>{t.demo.quitter}</Bouton></div>);
  if (page === 'more') return cadre('more', <Plus />);
  return cadre('quotes', <ListeDevis />);
}

function Session({ ouvert, basculer, effacerDemo, changerLangue }: { ouvert: Ouvert; basculer: () => void; effacerDemo: () => void; changerLangue: () => void }) {
  const t = useTextes();
  const instantane = useSyncExternalStore(ouvert.vue.observer, ouvert.vue.lire);
  const present = useSyncExternalStore(ouvert.vue.observer, ouvert.depot.estOuvert);
  const aujourdhui = useAujourdhui();
  if (!present) return <div className="mx-auto max-w-xl space-y-4 p-8"><Alerte>{t.baseFermee}</Alerte><Bouton onClick={() => location.reload()}>{t.recharger}</Bouton></div>;
  return (
    <ContexteKarne value={{ ...instantane, depot: ouvert.depot, sauvegardes: ouvert.sauvegardes, demo: ouvert.demo, aujourdhui, changerLangue }}>
      {instantane.donnees.entreprise ? <Page effacerDemo={effacerDemo} /> : <Bienvenue essayer={basculer} />}
    </ContexteKarne>
  );
}

export function Application() {
  const { textes, changer } = useLangue();
  const [demo, setDemo] = useState(lireDemo);
  const [ouvert, setOuvert] = useState<Ouvert | 'echec' | null>(null);
  // La langue de la démonstration est celle de son ouverture.
  const [langue, setLangue] = useState(textes.langue);
  useEffect(() => {
    let fini = false; let session: Ouvert | null = null;
    ouvrir(demo, langue).then(o => { if (fini) o.fermer(); else { session = o; setOuvert(o); } }, () => { if (!fini) setOuvert('echec'); });
    return () => { fini = true; session?.fermer(); setOuvert(null); };
  }, [demo, langue]);
  const entrer = () => { noterDemo(true); setLangue(textes.langue); setDemo(true); aller('quotes', { remplacer: true }); };
  const sortir = async () => { if (ouvert && ouvert !== 'echec') ouvert.fermer(); await effacerBase(BASE_DEMO); noterDemo(false); aller('', { remplacer: true }); setDemo(false); };
  return (
    <ContexteTextes value={textes}>
      <Panne>{ouvert === null ? <p className="p-8">{textes.chargement}</p> : ouvert === 'echec' ? <div className="mx-auto max-w-xl p-8"><Alerte>{textes.ouvertureImpossible}</Alerte></div>
        : <Session key={ouvert.demo ? BASE_DEMO : BASE} ouvert={ouvert} basculer={entrer} effacerDemo={() => void sortir()} changerLangue={changer} />}</Panne>
    </ContexteTextes>
  );
}
