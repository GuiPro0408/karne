import type { Centiemes, Centimes, Langue, Milliemes } from './argent';
import type { Ligne, Part, Totaux } from './calculs';
import type { Jour } from './dates';
import type { EtatEnregistreDevis } from './etats';
import type { Compteurs } from './numeros';
import type { Mouvement } from './paiements';

export interface Entreprise {
  nom: string;
  adresse: string;
  telephone: string;
  email: string;
  brn: string;
  tva: { taux: Centiemes; numero: string } | null;
  /** Texte libre imprimé sur les documents. Jamais de donnée de carte bancaire. */
  paiement: string;
  conditions: string;
  /** Identifiant d'une image enregistrée. */
  logo: string | null;
  validiteJours: number;
  echeanceJours: number;
  langue: Langue;
}

export interface Client {
  id: string;
  nom: string;
  type: 'entreprise' | 'particulier';
  contact: string;
  adresse: string;
  brn: string;
  numeroTva: string;
  /** Carte d'identité : seulement si un particulier demande son nom sur une facture avec TVA. */
  carteIdentite: string;
  archive: boolean;
}

export interface Prestation {
  id: string;
  designation: string;
  unite: string;
  prixUnitaire: Centimes;
  soumiseTva: boolean;
}

/** La copie faite à l'émission : rien de ce qui change plus tard ne la touche. */
export interface Emission {
  numero: string;
  jour: Jour;
  /** Ordre réel des émissions, même si l'horloge a reculé entre deux. */
  ordre: number;
  entreprise: Entreprise;
  client: Client;
  totaux: Totaux;
  /** Version de la mise en page du document. */
  modele: number;
}

interface Corps {
  id: string;
  clientId: string | null;
  lignes: Ligne[];
  remise: Part;
  acompte: Part;
  note: string;
  langue: Langue;
  /** null tant que le document est un brouillon. */
  emission: Emission | null;
}

export interface Devis extends Corps {
  etat: EtatEnregistreDevis;
  validite: Jour;
  /** Identifiant de l'ancienne version. */
  remplace: string | null;
  /** Numéro de la version suivante. */
  remplacePar: string | null;
}

export interface Facture extends Corps {
  echeance: Jour;
  devisId: string | null;
}

export interface Avoir {
  id: string;
  factureId: string;
  /** Une quantité par ligne de la facture. */
  quantites: Milliemes[];
  motif: string;
  emission: Emission | null;
}

export type MouvementEnregistre = Mouvement & { factureId: string; jour: Jour; moyen: 'especes' | 'virement' | 'cheque' | 'mobile' | 'autre'; note: string };

export interface Image {
  id: string;
  type: 'image/png' | 'image/jpeg';
  base64: string;
}

/** Tout ce qu'une sauvegarde contient. */
export interface Donnees {
  entreprise: Entreprise | null;
  compteurs: Compteurs;
  derniereEmission: Jour | null;
  clients: Client[];
  prestations: Prestation[];
  devis: Devis[];
  factures: Facture[];
  avoirs: Avoir[];
  mouvements: MouvementEnregistre[];
  images: Image[];
}

export const DONNEES_VIDES: Donnees = { entreprise: null, compteurs: {}, derniereEmission: null, clients: [], prestations: [], devis: [], factures: [], avoirs: [], mouvements: [], images: [] };
