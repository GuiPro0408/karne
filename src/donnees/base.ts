import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb';
import type { Jour } from '../domaine/dates';
import type { Avoir, Client, Devis, Donnees, Entreprise, Facture, Image, MouvementEnregistre, Prestation } from '../domaine/modele';
import type { Compteurs } from '../domaine/numeros';
import type { JournalSauvegarde } from '../domaine/sauvegarde';
import type { Cle } from './chiffrement';

/** Tout ce qui change d'un seul tenant avec chaque écriture. */
export interface Etat {
  entreprise: Entreprise | null;
  compteurs: Compteurs;
  derniereEmission: Jour | null;
  revision: number;
  origine: string;
  copie: string;
  /** Rangs posés à la main et pas encore utilisés : eux seuls se corrigent. Absent des sauvegardes. */
  departs?: Compteurs;
}

/** Propre à cet appareil : jamais dans une sauvegarde. */
export interface Local {
  journal: JournalSauvegarde;
  dossier: FileSystemDirectoryHandle;
  cle: Cle;
  avantImport: { donnees: Donnees; origine: string; revision: number };
}

export interface Schema extends DBSchema {
  etat: { key: 'etat'; value: Etat };
  local: { key: string; value: Local[keyof Local] };
  clients: { key: string; value: Client };
  prestations: { key: string; value: Prestation };
  devis: { key: string; value: Devis; indexes: { numero: string } };
  factures: { key: string; value: Facture; indexes: { numero: string } };
  avoirs: { key: string; value: Avoir; indexes: { numero: string } };
  mouvements: { key: string; value: MouvementEnregistre };
  images: { key: string; value: Image };
}

export const LISTES = ['clients', 'prestations', 'devis', 'factures', 'avoirs', 'mouvements', 'images'] as const;
export const MAGASINS = ['etat', 'local', ...LISTES] as const;
export type Magasin = (typeof MAGASINS)[number];
export type Ecriture = IDBPTransaction<Schema, Magasin[], 'readwrite'>;
export type Lecture = IDBPTransaction<Schema, Magasin[], 'readonly'>;

export const nouvelleCopie = (): string => crypto.randomUUID().slice(0, 8);

export function ouvrirBase(nom: string, fermee: () => void): Promise<IDBPDatabase<Schema>> {
  return openDB<Schema>(nom, 1, {
    upgrade(db, _ancienne, _nouvelle, tx) {
      db.createObjectStore('etat');
      db.createObjectStore('local');
      for (const l of LISTES) db.createObjectStore(l, { keyPath: 'id' });
      // Un brouillon n'a pas de numéro : il n'entre pas dans l'index.
      for (const l of ['devis', 'factures', 'avoirs'] as const) tx.objectStore(l).createIndex('numero', 'emission.numero', { unique: true });
      void tx.objectStore('etat').put({ entreprise: null, compteurs: {}, derniereEmission: null, revision: 0, origine: crypto.randomUUID(), copie: nouvelleCopie() }, 'etat');
    },
    // Une version plus récente s'ouvre dans un autre onglet : céder la place plutôt que la bloquer.
    blocking: (_a, _b, evenement) => { (evenement.target as IDBDatabase).close(); fermee(); },
    terminated: fermee,
  });
}
