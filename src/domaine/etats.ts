import type { Centimes } from './argent';
import { estDepasse, type Jour } from './dates';
import { calculerSolde, type Mouvement, type Solde } from './paiements';

export type EtatEnregistreDevis = 'brouillon' | 'envoye' | 'accepte' | 'refuse';

export interface SuiviDevis {
  etat: EtatEnregistreDevis;
  validite: Jour;
  /** Numéro de la version qui remplace celle-ci. */
  remplacePar: string | null;
}

export interface ActionsDevis {
  modifier: boolean;
  supprimer: boolean;
  envoyer: boolean;
  nouvelleVersion: boolean;
  accepter: 'non' | 'oui' | 'confirmer';
  refuser: boolean;
  facturer: boolean;
}

export type EtatFacture = 'brouillon' | 'emise' | 'payee_en_partie' | 'payee' | 'en_retard' | 'annulee';

export interface SuiviFacture {
  emise: boolean;
  echeance: Jour;
  total: Centimes;
  avoirs: readonly Centimes[];
  mouvements: readonly Mouvement[];
  /** Chaque ligne est corrigée en entier : le seul signe d'annulation d'une facture à zéro. */
  toutCorrige?: boolean;
}

export const etatDevis = (d: SuiviDevis, aujourdhui: Jour): EtatEnregistreDevis | 'expire' =>
  d.etat === 'envoye' && estDepasse(d.validite, aujourdhui) ? 'expire' : d.etat;

/** Vrai tant que l'ancien devis peut céder sa place. À revérifier au moment d'envoyer la nouvelle version. */
export const peutRemplacer = (d: SuiviDevis): boolean => (d.etat === 'envoye' || d.etat === 'refuse') && d.remplacePar === null;

/** `factures` : l'état des factures déjà liées à ce devis, brouillons compris. */
export function actionsDevis(d: SuiviDevis, factures: readonly ('brouillon' | 'emise' | 'annulee')[], aujourdhui: Jour): ActionsDevis {
  const etat = etatDevis(d, aujourdhui);
  const brouillon = etat === 'brouillon';
  const ouvert = peutRemplacer(d);
  return {
    modifier: brouillon,
    supprimer: brouillon,
    envoyer: brouillon,
    nouvelleVersion: ouvert,
    accepter: !ouvert ? 'non' : etat === 'envoye' ? 'oui' : 'confirmer',
    refuser: ouvert && etat !== 'refuse',
    facturer: etat === 'accepte' && factures.every(f => f === 'annulee'),
  };
}

function etatDuSolde(f: SuiviFacture, solde: Solde, aujourdhui: Jour): EtatFacture {
  if (!f.emise) return 'brouillon';
  if (f.toutCorrige || (f.total > 0 && solde.corrige === f.total)) return 'annulee';
  if (solde.reste === 0) return 'payee';
  if (estDepasse(f.echeance, aujourdhui)) return 'en_retard';
  return solde.paye > 0 ? 'payee_en_partie' : 'emise';
}

export function etatFacture(f: SuiviFacture, aujourdhui: Jour): Solde & { etat: EtatFacture } {
  const solde = calculerSolde(f.total, f.avoirs, f.mouvements);
  return { ...solde, etat: etatDuSolde(f, solde, aujourdhui) };
}
