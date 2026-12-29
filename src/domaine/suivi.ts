import type { Jour } from './dates';
import { etatFacture } from './etats';
import { resteACorriger } from './factures';
import type { Donnees, Facture } from './modele';

/** L'état et le solde d'une facture, avec ses avoirs émis et ses paiements. */
export function suivreFacture(f: Facture, donnees: Pick<Donnees, 'avoirs' | 'mouvements'>, aujourdhui: Jour) {
  return etatFacture({
    toutCorrige: f.emission !== null && f.lignes.length > 0 && resteACorriger(f, donnees.avoirs).every(q => q === 0),
    emise: f.emission !== null, echeance: f.echeance, total: f.emission?.totaux.total ?? 0,
    avoirs: donnees.avoirs.flatMap(a => (a.factureId === f.id && a.emission ? [a.emission.totaux.total] : [])),
    mouvements: donnees.mouvements.filter(m => m.factureId === f.id),
  }, aujourdhui);
}
