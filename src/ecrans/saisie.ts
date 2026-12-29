/** Ce dont une saisie a besoin autour d'elle. Relu à chaque usage : l'écran peut changer entre deux écritures. */
export interface OptionsSaisie<T> {
  stocke: T | null;
  depart: () => T;
  delai: number;
  ecrire: (v: T) => Promise<unknown>;
  /** Retire ce qui ne doit pas être gardé ; null : rien à enregistrer. */
  nettoyer: (v: T, nouveau: boolean) => T | null;
  /** Garde la saisie de côté si la page se ferme avant la fin d'une écriture. `avant` : la version sûre de la base. */
  noter: (v: T, avant: string | null) => void;
  oublier: () => void;
}

/**
 * Une saisie qui s'enregistre seule après une pause, sans React ni navigateur.
 * La base renvoie chaque écriture en écho : il faut la distinguer de celle d'un autre onglet.
 */
export function creerSaisie<T extends object>(o: OptionsSaisie<T>) {
  let etat: { valeur: T; erreur: unknown } = { valeur: o.stocke ?? o.depart(), erreur: null };
  const observateurs = new Set<() => void>();
  const poser = (plus: Partial<typeof etat>) => { etat = { ...etat, ...plus }; observateurs.forEach(f => f()); };

  /** Dernière version envoyée à la base, puis dernière version dont l'écriture est finie. */
  let ecrite = o.stocke && JSON.stringify(o.stocke);
  let confirmee = ecrite;
  /** Nos écritures dont l'écho n'est pas encore revenu. */
  const enRoute = new Set<string>();
  let minuterie: ReturnType<typeof setTimeout> | null = null;
  let file: Promise<void> = Promise.resolve();

  const aGarder = () => o.nettoyer(etat.valeur, ecrite === null);
  const arreter = () => { if (minuterie) clearTimeout(minuterie); minuterie = null; };

  async function vider(): Promise<void> {
    const v = aGarder();
    const avant = ecrite;
    if (!v) return;
    const texte = JSON.stringify(v);
    if (texte === avant) return;
    // Noté avant d'écrire : l'écho peut arriver avant la fin de l'appel.
    ecrite = texte;
    enRoute.add(texte);
    try {
      await o.ecrire(v);
      confirmee = texte;
      o.oublier();
      if (etat.erreur) poser({ erreur: null });
    } catch (erreur) {
      ecrite = avant;
      enRoute.delete(texte);
      poser({ erreur });
      throw erreur;
    }
  }

  const enregistrer = (): Promise<void> => {
    arreter();
    return (file = file.catch(() => undefined).then(vider));
  };

  return {
    lire: () => etat,
    observer(f: () => void) { observateurs.add(f); return () => { observateurs.delete(f); }; },
    enregistrer,
    changer(plus: Partial<T>) {
      poser({ valeur: { ...etat.valeur, ...plus } });
      arreter();
      minuterie = setTimeout(() => void enregistrer().catch(() => undefined), o.delai);
    },
    /** La version de la base vient de changer. */
    recevoir(stocke: T) {
      const texte = JSON.stringify(stocke);
      if (texte === ecrite) { enRoute.clear(); return; }
      // Un écho en retard, dépassé par une écriture plus récente : le suivre ferait reculer la saisie.
      if (enRoute.has(texte)) return;
      if (minuterie || JSON.stringify(etat.valeur) !== ecrite) return;
      ecrite = texte;
      confirmee = texte;
      enRoute.clear();
      poser({ valeur: stocke });
    },
    partir() {
      const v = aGarder();
      if (v && JSON.stringify(v) !== confirmee) o.noter(v, confirmee);
      void enregistrer().catch(() => undefined);
    },
  };
}
