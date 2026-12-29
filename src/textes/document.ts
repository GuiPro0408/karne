import type { Langue } from '../domaine/argent';

/** Les mots imprimés. La langue du document ne dépend pas de celle de l'écran. */
const en = {
  devis: 'Quote', brouillon: 'Draft', numero: 'No.', date: 'Date', client: 'Client', total: 'Total', valable: 'Valid until',
  designation: 'Description', quantite: 'Quantity', prix: 'Price', montant: 'Amount (Rs)', sousTotal: 'Subtotal', remise: 'Discount', net: 'After discount',
  soumis: 'Subject to VAT', nonSoumis: 'Not subject to VAT', ligneNonSoumise: 'Not subject to VAT', tva: 'VAT', totalRs: 'Total Rs',
  acompte: 'Deposit requested', solde: 'Balance after deposit', paiement: 'Payment', tel: 'Tel.', brn: 'BRN', numeroTva: 'VAT No.', demo: 'DEMONSTRATION', page: 'Page', sur: 'of', aChoisir: 'Client to choose',
};
type TextesDocument = typeof en;
const fr: TextesDocument = {
  devis: 'Devis', brouillon: 'Brouillon', numero: 'N°', date: 'Date', client: 'Client', total: 'Total', valable: 'Valable jusqu’au',
  designation: 'Désignation', quantite: 'Quantité', prix: 'Prix', montant: 'Montant (Rs)', sousTotal: 'Sous-total', remise: 'Remise', net: 'Après remise',
  soumis: 'Montant soumis à la TVA', nonSoumis: 'Montant non soumis à la TVA', ligneNonSoumise: 'Non soumis à la TVA', tva: 'TVA', totalRs: 'Total Rs',
  acompte: 'Acompte demandé', solde: 'Solde après acompte', paiement: 'Paiement', tel: 'Tél.', brn: 'BRN', numeroTva: 'N° TVA', demo: 'DÉMONSTRATION', page: 'Page', sur: 'sur', aChoisir: 'Client à choisir',
};
export const TEXTES_DOCUMENT: Record<Langue, TextesDocument> = { en, fr };
