import type { Langue } from '../domaine/argent';
import type { Ligne } from '../domaine/calculs';
import { ajouterJours, type Jour } from '../domaine/dates';
import { nouveauDevis } from '../domaine/devis';
import { factureDepuisDevis, nouvelleFacture } from '../domaine/factures';
import type { Client, Entreprise } from '../domaine/modele';
import type { Depot } from './depot';

/** Tout est inventé : noms, adresses et numéros. Les vrais numéros n'ont pas leur place ici. */
export async function remplirDemonstration(depot: Depot, langue: Langue, aujourdhui: Jour): Promise<void> {
  if ((await depot.lire()).donnees.entreprise) return;
  const fr = langue === 'fr';
  const adresse = fr ? 'Adresse de démonstration, Maurice' : 'Demo address, Mauritius';
  const entreprise: Entreprise = {
    nom: 'Atelier Zetwal', adresse, telephone: '0000 0000', email: 'demo@example.com', brn: 'DEMO-0001', tva: { taux: 1500, numero: 'DEMO-0001' },
    paiement: fr ? 'Compte de démonstration' : 'Demo account', conditions: fr ? 'Travaux garantis un an.' : 'Work guaranteed for one year.', logo: null, validiteJours: 30, echeanceJours: 30, langue,
  };
  await depot.enregistrerEntreprise(entreprise);
  const client = (id: string, nom: string, type: Client['type']): Client => ({ id, nom, type, contact: '0000 0000', adresse, brn: type === 'entreprise' ? `DEMO-${id}` : '', numeroTva: '', carteIdentite: '', archive: false });
  for (const c of [client('0002', 'Pension Lakaz Lapli', 'entreprise'), client('0003', 'Restoran Ti Fler', 'entreprise'), client('0004', 'Mira Exemple', 'particulier')]) await depot.enregistrerClient(c);

  const l = (en: string, enFr: string, quantite: number, unite: [string, string], prixUnitaire: number, soumiseTva = true): Ligne => ({ designation: fr ? enFr : en, quantite, unite: unite[fr ? 1 : 0], prixUnitaire, soumiseTva });
  const M: [string, string] = ['m', 'm']; const PIECE: [string, string] = ['pcs', 'pcs']; const FORFAIT: [string, string] = ['lump sum', 'forfait'];
  const cuisine = [l('Base cabinets, light oak', 'Meubles bas, chêne clair', 3000, M, 845000), l('Worktop, fitted', 'Plan de travail, pose comprise', 3200, M, 420000), l('Soft-close hinges', 'Charnières à fermeture douce', 12000, PIECE, 18550), l('Removal of the old units', 'Dépose des anciens meubles', 1000, FORFAIT, 350000)];
  const porte = l('Interior door, fitted', 'Porte intérieure, pose comprise', 1000, PIECE, 1250000);
  let i = 0;
  for (const { quantite: _, ...p } of [...cuisine, porte]) await depot.enregistrerPrestation({ id: `demo-${++i}`, ...p });

  const devis = async (id: string, clientId: string, lignes: Ligne[], jour: Jour | null, plus = {}) => {
    await depot.enregistrerBrouillon('devis', { ...nouveauDevis(id, entreprise, jour ?? aujourdhui), clientId, lignes, ...plus });
    if (jour) await depot.emettre('devis', id, jour);
  };
  const acompte = { type: 'pourcentage', valeur: 3000 } as const;
  const jour = (n: number) => ajouterJours(aujourdhui, n);
  const payer = (id: string, factureId: string, montant: number, quand: Jour) => depot.ajouterMouvement({ id, sens: 'paiement', montant, factureId, jour: quand, moyen: 'virement', note: '' }, aujourdhui);
  // Un devis accepté, dont la facture est en retard après l'acompte.
  await devis('demo-accepte', '0004', [{ ...porte, quantite: 2000 }, l('Door handles', 'Poignées de porte', 2000, PIECE, 145000)], jour(-60), { acompte });
  const accepte = (await depot.lire()).donnees.devis.find(d => d.id === 'demo-accepte')!;
  await depot.accepterDevis('demo-accepte', factureDepuisDevis(accepte, 'demo-retard', entreprise, jour(-58)), jour(-58), null);
  await depot.emettre('factures', 'demo-retard', jour(-58));
  await payer('demo-p1', 'demo-retard', 962_550, jour(-57));
  await devis('demo-expire', '0004', [{ ...porte, quantite: 2000 }], ajouterJours(aujourdhui, -45), { acompte });
  // Une facture directe, payée.
  await depot.enregistrerBrouillon('factures', { ...nouvelleFacture('demo-payee', entreprise, jour(-30)), clientId: '0003', lignes: [l('Shelving', 'Étagères sur mesure', 4000, M, 310000)] });
  await depot.emettre('factures', 'demo-payee', jour(-30));
  await payer('demo-p2', 'demo-payee', 1_426_000, jour(-12));
  await devis('demo-refuse', '0003', [l('Dining tables', 'Tables de salle', 8000, PIECE, 920000)], ajouterJours(aujourdhui, -20));
  await depot.refuserDevis('demo-refuse', aujourdhui);
  // Une facture émise, corrigée en partie par un avoir.
  await depot.enregistrerBrouillon('factures', { ...nouvelleFacture('demo-emise', entreprise, jour(-8)), clientId: '0002', lignes: cuisine.slice(1, 3) });
  await depot.emettre('factures', 'demo-emise', jour(-8));
  await depot.creerAvoir({ id: 'demo-avoir', factureId: 'demo-emise', quantites: [0, 2000], motif: fr ? 'Deux charnières en trop' : 'Two hinges too many', emission: null }, jour(-7), 42_665);
  await devis('demo-envoye', '0002', cuisine, ajouterJours(aujourdhui, -6), { acompte, remise: { type: 'pourcentage', valeur: 500 }, note: fr ? 'Travaux prévus dix jours après accord.' : 'Work starts ten days after approval.' });
  await devis('demo-brouillon', '0003', [{ ...porte, quantite: 3000 }], null);
}
