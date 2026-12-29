import { calculerAvoir } from './avoirs';
import { calculerTotaux } from './calculs';
import { LIGNES_EXEMPLE } from './exemple';
import type { Client, Donnees, Entreprise } from './modele';

/** Données inventées, sans aucun vrai numéro. */
export const ENTREPRISE_EXEMPLE: Entreprise = {
  nom: 'Atelier Zetwal', adresse: 'Demo address, Mauritius', telephone: '0000 0000', email: 'demo@example.com', brn: 'DEMO-0001',
  tva: { taux: 1500, numero: 'DEMO-0001' }, paiement: 'Demo account', conditions: '', logo: 'logo', validiteJours: 30, echeanceJours: 30, langue: 'en',
};
export const CLIENT_EXEMPLE: Client = { id: 'c1', nom: 'Pension Lakaz Lapli', type: 'entreprise', contact: '', adresse: 'Demo address, Mauritius', brn: 'DEMO-0002', numeroTva: '', carteIdentite: '', archive: false };

const contenu = { lignes: LIGNES_EXEMPLE, remise: { type: 'pourcentage' as const, valeur: 500 } };
const calcul = { ...contenu, tva: { taux: 1500 } };
const corps = { ...contenu, clientId: 'c1', acompte: { type: 'pourcentage' as const, valeur: 3000 }, note: 'Œuvre à façon, « été » 🌴', langue: 'en' as const };
const fige = { entreprise: ENTREPRISE_EXEMPLE, client: CLIENT_EXEMPLE, modele: 1 };

/** Un jeu complet et cohérent : devis accepté, facture, avoir, paiement annulé, brouillon. */
export const DONNEES_EXEMPLE: Donnees = {
  entreprise: ENTREPRISE_EXEMPLE,
  compteurs: { 'D-2026': 1, 'F-2027': 1, 'A-2027': 1 },
  derniereEmission: '2027-01-10',
  clients: [CLIENT_EXEMPLE],
  prestations: [{ id: 'p1', designation: 'Pose', unite: 'h', prixUnitaire: 45000, soumiseTva: true }],
  devis: [{ ...corps, id: 'd1', etat: 'accepte', validite: '2027-01-28', remplace: null, remplacePar: null, emission: { ...fige, numero: 'D-2026-001', jour: '2026-12-29', ordre: 1, totaux: calculerTotaux(calcul) } }],
  factures: [
    { ...corps, id: 'f1', echeance: '2027-02-03', devisId: 'd1', emission: { ...fige, numero: 'F-2027-001', jour: '2027-01-04', ordre: 2, totaux: calculerTotaux(calcul) } },
    { ...corps, id: 'f2', echeance: '2027-02-09', devisId: null, emission: null },
  ],
  avoirs: [{ id: 'a1', factureId: 'f1', quantites: [0, 0, 2000, 0], motif: 'Deux charnières en trop', emission: { ...fige, numero: 'A-2027-001', jour: '2027-01-10', ordre: 5, totaux: calculerAvoir(calcul, [], [0, 0, 2000, 0]) } }],
  mouvements: [
    { id: 'm1', sens: 'paiement', montant: 1459012, factureId: 'f1', jour: '2027-01-04', moyen: 'virement', note: '' },
    { id: 'm2', sens: 'paiement', montant: 100, factureId: 'f1', jour: '2027-01-05', moyen: 'especes', note: '' },
    { id: 'm3', sens: 'annulation', cible: 'm2', factureId: 'f1', jour: '2027-01-05', moyen: 'especes', note: 'Erreur' },
  ],
  images: [{ id: 'logo', type: 'image/png', base64: 'iVBORw0KGgo=' }],
};
