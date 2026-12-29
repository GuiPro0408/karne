import { proportion, somme, type Centimes, type Milliemes } from './argent';
import { calculerTotaux, montantLigne, sommeSoumise, type Contenu, type Totaux } from './calculs';

const prorata = (valeur: Centimes, partie: Centimes, tout: Centimes): Centimes => (tout === 0 ? 0 : proportion(valeur, partie, tout));

/** Totaux des quantités corrigées depuis l'origine, avec la remise et le taux de la facture. */
function cumul(facture: Contenu, origine: Totaux, quantites: readonly Milliemes[]): Totaux {
  const montants = facture.lignes.map((l, i) => montantLigne(l.prixUnitaire, quantites[i] ?? 0));
  const sousTotal = somme(montants);
  if (!origine.tva) {
    const remise = prorata(origine.remise, sousTotal, origine.sousTotal);
    return { montants, sousTotal, remise, net: sousTotal - remise, tva: null, total: sousTotal - remise };
  }
  // Chaque part garde sa propre remise : un avoir complet retombe ainsi exactement sur la facture.
  const { taux, base: baseOrigine, remiseBase: remiseOrigine } = origine.tva;
  const soumis = sommeSoumise(facture.lignes, montants);
  const remiseBase = prorata(remiseOrigine, soumis, baseOrigine + remiseOrigine);
  const nonSoumisBrut = sousTotal - soumis;
  const remiseReste = prorata(origine.remise - remiseOrigine, nonSoumisBrut, origine.sousTotal - baseOrigine - remiseOrigine);
  const base = soumis - remiseBase;
  const nonSoumis = nonSoumisBrut - remiseReste;
  const montant = proportion(base, taux, 10_000);
  return { montants, sousTotal, remise: remiseBase + remiseReste, net: base + nonSoumis, tva: { taux, base, nonSoumis, remiseBase, montant }, total: base + nonSoumis + montant };
}

/**
 * Un avoir vaut le cumul corrigé, moins ce qui l'était déjà. Les écarts d'arrondi
 * ne s'accumulent donc pas : des avoirs qui couvrent toute la facture donnent son total exact.
 */
export function calculerAvoir(facture: Contenu, precedents: readonly (readonly Milliemes[])[], quantites: readonly Milliemes[]): Totaux {
  if (quantites.length !== facture.lignes.length) throw new RangeError('Un avoir donne une quantité par ligne de la facture');
  if (quantites.some(q => !Number.isSafeInteger(q) || q < 0) || quantites.every(q => q === 0)) throw new RangeError('Un avoir corrige au moins une ligne');
  const avant = facture.lignes.map((_, i) => somme(precedents.map(p => p[i] ?? 0)));
  const apres = avant.map((q, i) => q + (quantites[i] ?? 0));
  if (facture.lignes.some((l, i) => (apres[i] ?? 0) > l.quantite)) throw new RangeError('Un avoir ne corrige pas plus que la facture');

  const origine = calculerTotaux(facture);
  const a = cumul(facture, origine, avant);
  const b = cumul(facture, origine, apres);
  return {
    montants: b.montants.map((m, i) => m - (a.montants[i] ?? 0)),
    sousTotal: b.sousTotal - a.sousTotal,
    remise: b.remise - a.remise,
    net: b.net - a.net,
    tva: a.tva && b.tva ? { taux: b.tva.taux, base: b.tva.base - a.tva.base, nonSoumis: b.tva.nonSoumis - a.tva.nonSoumis, remiseBase: b.tva.remiseBase - a.tva.remiseBase, montant: b.tva.montant - a.tva.montant } : null,
    total: b.total - a.total,
  };
}
