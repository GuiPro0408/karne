import type { Langue } from './argent';
import { ajouterJours, type Jour } from './dates';
import type { Devis, Entreprise } from './modele';

export const entrepriseDeDepart = (nom: string, langue: Langue): Entreprise => ({
  nom: nom.trim(), adresse: '', telephone: '', email: '', brn: '', tva: null, paiement: '', conditions: '', logo: null, validiteJours: 30, echeanceJours: 30, langue,
});

export const nouveauDevis = (id: string, entreprise: Entreprise, aujourdhui: Jour): Devis => ({
  id, clientId: null, lignes: [], remise: { type: 'aucune' }, acompte: { type: 'aucune' }, note: '', langue: entreprise.langue, emission: null,
  etat: 'brouillon', validite: ajouterJours(aujourdhui, entreprise.validiteJours), remplace: null, remplacePar: null,
});

/** Un devis envoyé ne se modifie pas : on repart de son contenu, et l'envoi de cette copie le remplacera. */
export const nouvelleVersion = (ancien: Devis, id: string, entreprise: Entreprise, aujourdhui: Jour): Devis => ({
  ...structuredClone(ancien), id, emission: null, etat: 'brouillon', validite: ajouterJours(aujourdhui, entreprise.validiteJours), remplace: ancien.id, remplacePar: null,
});

export const estVide = (d: Pick<Devis, 'clientId' | 'lignes' | 'note'>): boolean => d.clientId === null && d.lignes.length === 0 && d.note === '';
