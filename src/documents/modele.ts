import { formaterMontant, formaterPourcentage, formaterQuantite, type Langue, type Milliemes } from '../domaine/argent';
import { calculerAcompte, type Ligne, type Part, type Totaux } from '../domaine/calculs';
import { formaterJour, type Jour } from '../domaine/dates';
import type { Client, Entreprise, Image } from '../domaine/modele';
import { MENTION_TVA, TEXTES_DOCUMENT } from '../textes/document';

export interface ContenuFeuille {
  type: 'devis' | 'facture' | 'avoir';
  langue: Langue;
  /** null : brouillon. */
  numero: string | null;
  jour: Jour;
  /** Fin de validité d'un devis, échéance d'une facture ; un avoir n'en a pas. */
  limite: Jour | null;
  /** Numéro du devis d'où vient une facture, ou de la facture qu'un avoir corrige. */
  origine: string | null;
  entreprise: Entreprise;
  client: Client | null;
  lignes: Ligne[];
  remise: Part;
  acompte: Part;
  note: string;
  totaux: Totaux;
  logo: Image | null;
  demo: boolean;
  /** Un devis qu'on vient d'accepter porte déjà le tampon. */
  accepte?: boolean;
}

type Paire = [nom: string, valeur: string];

/** Tout ce qui s'imprime, déjà écrit dans la langue du document. L'écran et le PDF ne font que le dessiner. */
export interface ModeleFeuille {
  langue: Langue;
  titre: string;
  /** « VAT INVOICE » : obligatoire et bien visible sur la facture d'un assujetti. */
  mention: string | null;
  tampon: Paire | null;
  /** Pour le lecteur d'écran et les propriétés du PDF. */
  nom: string;
  numero: string | null;
  reference: string;
  souche: Paire[];
  entreprise: { nom: string; lignes: string[] };
  client: { titre: string; nom: string; lignes: string[] };
  dates: Paire[];
  colonnes: [string, string, string, string];
  lignes: { designation: string; mention: string | null; quantite: string; prix: string; montant: string }[];
  /** Des montants si longs que le tableau doit s'écrire plus petit. */
  serre: boolean;
  sommes: Paire[];
  total: Paire;
  acompte: Paire[];
  note: string;
  paiement: { titre: string; texte: string } | null;
  conditions: string;
  demo: string | null;
  logo: Image | null;
}

const presents = (x: (string | false | null | undefined)[]): string[] => x.filter((s): s is string => !!s);

/** Les lignes d'un avoir : seulement ce qu'il corrige, avec les montants déjà calculés. */
export function lignesAvoir(lignes: readonly Ligne[], quantites: readonly Milliemes[], totaux: Totaux): Pick<ContenuFeuille, 'lignes' | 'totaux'> {
  const corrigees = lignes.map((l, i) => ({ ...l, quantite: quantites[i] ?? 0, montant: totaux.montants[i] ?? 0 })).filter(l => l.quantite > 0);
  return { lignes: corrigees.map(({ montant: _, ...l }) => l), totaux: { ...totaux, montants: corrigees.map(l => l.montant) } };
}

export function decrireFeuille({ type, langue, numero, jour, limite, origine, accepte = false, entreprise: e, client: c, lignes, remise, acompte, note, totaux: x, logo, demo }: ContenuFeuille): ModeleFeuille {
  const t = TEXTES_DOCUMENT[langue];
  const montant = (n: number) => formaterMontant(n, langue);
  const rs = (n: number) => `Rs\u00a0${montant(n)}`;
  const date = (j: Jour) => formaterJour(j, langue);
  // « 15 % : » en français, « 15%: » en anglais.
  const espace = langue === 'fr' ? '\u00a0' : '';
  const pourcent = (n: number) => ` ${formaterPourcentage(n)}${espace}%`;
  const taux = (p: Part) => (p.type === 'pourcentage' ? pourcent(p.valeur) : '');
  const a = calculerAcompte(x.total, acompte);
  const [facture, avoir] = [type === 'facture', type === 'avoir'];
  const fin: Paire[] = limite ? [[facture ? t.echeance : t.valable, date(limite)]] : avoir && origine ? [[t.corrige, origine]] : [];

  const sommes: Paire[] = [[t.sousTotal, montant(x.sousTotal)]];
  if (x.remise > 0) sommes.push([t.remise + taux(remise), montant(-x.remise)]);
  if (x.tva) {
    sommes.push([t.soumis, montant(x.tva.base)]);
    if (x.tva.nonSoumis > 0) sommes.push([t.nonSoumis, montant(x.tva.nonSoumis)]);
    sommes.push([t.tva + pourcent(x.tva.taux), montant(x.tva.montant)]);
  }
  const largeur = Math.max(0, ...lignes.map((l, i) => Math.max(montant(l.prixUnitaire).length + 1, montant(x.montants[i] ?? 0).length)));
  return {
    langue,
    titre: t[type],
    mention: facture && x.tva ? MENTION_TVA : null,
    tampon: facture && origine ? [t.accepte, t.duDevis(origine)] : accepte && numero ? [t.accepte, t.duDevis(numero)] : null,
    nom: `${t[type]} ${numero ?? t.brouillon}`,
    numero: numero && `${t.numero} ${numero}`,
    reference: numero ?? t.brouillon,
    souche: [[t[type], numero ?? t.brouillon], [t.date, date(jour)], [t.client, c?.nom || '…'], [t.total, rs(x.total)], ...fin],
    entreprise: { nom: e.nom, lignes: presents([e.adresse, e.telephone && `${t.tel} ${e.telephone}`, e.email, e.brn && `${t.brn} ${e.brn}`, e.tva?.numero && `${t.numeroTva} ${e.tva.numero}`]) },
    client: { titre: t.client, nom: c?.nom || t.aChoisir, lignes: c ? presents([c.adresse, c.brn && `${t.brn} ${c.brn}`, x.tva && c.numeroTva && `${t.numeroTva} ${c.numeroTva}`, x.tva && facture && c.type === 'particulier' && c.carteIdentite && `${t.carte} ${c.carteIdentite}`]) : [] },
    dates: [[t.date, date(jour)], ...fin],
    colonnes: [t.designation, t.quantite, t.prix, t.montant],
    lignes: lignes.map((l, i) => ({
      designation: l.designation || '…', mention: x.tva && !l.soumiseTva ? t.ligneNonSoumise : null,
      quantite: `${formaterQuantite(l.quantite, langue)} ${l.unite}`.trim(), prix: montant(l.prixUnitaire), montant: montant(x.montants[i] ?? 0),
    })),
    serre: largeur > 12,
    sommes,
    total: [avoir ? t.totalAvoir : t.totalRs, montant(x.total)],
    acompte: a.acompte === 0 || avoir ? [] : [[`${facture ? t.acompteFacture : t.acompte}${taux(acompte)}${espace}:`, rs(a.acompte)], [`${facture && limite ? t.soldeFacture(date(limite)) : t.solde}${espace}:`, rs(a.solde)]],
    note,
    paiement: e.paiement && !avoir ? { titre: t.paiement, texte: e.paiement } : null,
    conditions: e.conditions,
    demo: demo ? t.demo : null,
    logo,
  };
}
