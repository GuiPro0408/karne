import type { Devis, Entreprise, Facture } from '../domaine/modele';
import type { Depot } from './depot';

/**
 * Le navigateur peut fermer la page avant la fin d'une écriture dans IndexedDB. La dernière saisie est donc
 * d'abord notée ici, d'un coup, puis reprise à l'ouverture suivante si rien d'autre n'a changé entre-temps.
 */
export type TypeSaisie = 'devis' | 'factures' | 'entreprise';
const cle = (base: string, type: TypeSaisie, id: string) => `karne-reprise:${base}:${type}:${id}`;

/** `avant` : la version de la base sur laquelle cette saisie s'appuie. */
export function noterReprise(s: Storage, base: string, type: TypeSaisie, id: string, valeur: object, avant: string | null): void {
  try { s.setItem(cle(base, type, id), JSON.stringify({ valeur, avant })); } catch { /* l'écriture normale reste en cours */ }
}
export function oublierReprise(s: Storage, base: string, type: TypeSaisie, id: string): void {
  try { s.removeItem(cle(base, type, id)); } catch { /* sans effet */ }
}

export async function rejouerReprises(s: Storage, base: string, depot: Depot): Promise<void> {
  const debut = `karne-reprise:${base}:`;
  const cles = Array.from({ length: s.length }, (_, i) => s.key(i)).filter((k): k is string => k?.startsWith(debut) ?? false);
  for (const k of cles) {
    try {
      const { valeur, avant } = JSON.parse(s.getItem(k) ?? '') as { valeur: Devis | Facture | Entreprise; avant: string | null };
      const { donnees } = await depot.lire();
      const type = k.slice(debut.length).split(':')[0] as TypeSaisie;
      const actuel = type === 'entreprise' ? donnees.entreprise : donnees[type].find(d => d.id === (valeur as Devis | Facture).id);
      if ((actuel ? JSON.stringify(actuel) : null) === avant) {
        if (type === 'devis') await depot.enregistrerBrouillon('devis', valeur as Devis);
        else if (type === 'factures') await depot.enregistrerBrouillon('factures', valeur as Facture);
        else {
          const e = valeur as Entreprise;
          // Un logo tout juste choisi n'a peut-être pas été enregistré : le reste compte plus que lui.
          const logo = donnees.images.some(i => i.id === e.logo) ? e.logo : (donnees.entreprise?.logo ?? null);
          await depot.enregistrerEntreprise({ ...e, logo });
        }
      }
    } catch { /* illisible ou devenu impossible : la base garde sa version */ }
    s.removeItem(k);
  }
}
