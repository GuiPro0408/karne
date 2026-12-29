import type { Langue } from '../domaine/argent';

/** Les mots imprimés. La langue du document ne dépend pas de celle de l'écran. */
const en = {
  devis: 'Quote', facture: 'Invoice', avoir: 'Credit note', brouillon: 'Draft', numero: 'No.', date: 'Date', client: 'Client', total: 'Total', valable: 'Valid until', echeance: 'Due date', corrige: 'Corrects invoice',
  designation: 'Description', quantite: 'Quantity', prix: 'Price', montant: 'Amount (Rs)', sousTotal: 'Subtotal', remise: 'Discount',
  soumis: 'Subject to VAT', nonSoumis: 'Not subject to VAT', ligneNonSoumise: 'Not subject to VAT', tva: 'VAT', totalRs: 'Total Rs', totalAvoir: 'Total credited Rs',
  acompte: 'Deposit requested', solde: 'Balance after deposit', acompteFacture: 'Deposit due on order', soldeFacture: (jour: string) => `Balance due by ${jour}`,
  accepte: 'Accepted', duDevis: (numero: string) => `quote ${numero}`,
  paiement: 'Payment', tel: 'Tel.', brn: 'BRN', numeroTva: 'VAT No.', carte: 'National ID', demo: 'DEMONSTRATION', page: 'Page', sur: 'of', aChoisir: 'Client to choose',
};
type TextesDocument = typeof en;
const fr: TextesDocument = {
  devis: 'Devis', facture: 'Facture', avoir: 'Avoir', brouillon: 'Brouillon', numero: 'N°', date: 'Date', client: 'Client', total: 'Total', valable: 'Valable jusqu’au', echeance: 'Échéance', corrige: 'Corrige la facture',
  designation: 'Désignation', quantite: 'Quantité', prix: 'Prix', montant: 'Montant (Rs)', sousTotal: 'Sous-total', remise: 'Remise',
  soumis: 'Montant soumis à la TVA', nonSoumis: 'Montant non soumis à la TVA', ligneNonSoumise: 'Non soumis à la TVA', tva: 'TVA', totalRs: 'Total Rs', totalAvoir: 'Total de l’avoir Rs',
  acompte: 'Acompte demandé', solde: 'Solde après acompte', acompteFacture: 'Acompte à la commande', soldeFacture: jour => `Solde au plus tard le ${jour}`,
  accepte: 'Accepté', duDevis: numero => `devis ${numero}`,
  paiement: 'Paiement', tel: 'Tél.', brn: 'BRN', numeroTva: 'N° TVA', carte: 'Carte d’identité', demo: 'DÉMONSTRATION', page: 'Page', sur: 'sur', aChoisir: 'Client à choisir',
};
export const TEXTES_DOCUMENT: Record<Langue, TextesDocument> = { en, fr };

/** La loi (article 20(2)(a)) cite ces mots en anglais : ils restent tels quels sur une facture en français. */
export const MENTION_TVA = 'VAT INVOICE';
