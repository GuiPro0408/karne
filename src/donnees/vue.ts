import type { Depot, Instantane } from './depot';

/** L'état de la base tel que l'écran le voit : relu après chaque écriture, d'ici ou d'un autre onglet. */
export async function creerVue(depot: Depot) {
  let instantane: Instantane = await depot.lire();
  const observateurs = new Set<() => void>();
  let file: Promise<void> = Promise.resolve();
  const relire = async () => {
    if (depot.estOuvert()) instantane = await depot.lire();
    observateurs.forEach(o => o());
  };
  const cesser = depot.observer(() => { file = file.catch(() => undefined).then(relire); });
  return {
    lire: () => instantane,
    /** Quand toutes les écritures déjà faites se voient à l'écran. */
    aJour: () => file.catch(() => undefined),
    observer(f: () => void) { observateurs.add(f); return () => { observateurs.delete(f); }; },
    arreter() { cesser(); observateurs.clear(); },
  };
}
export type Vue = Awaited<ReturnType<typeof creerVue>>;
