import type { CodeSauvegarde } from '../domaine/sauvegarde';
import type { ErreurEcriture } from '../donnees/sauvegardes';

const n = (nombre: number, un: string, plusieurs = `${un}s`) => `${nombre} ${nombre === 1 ? un : plusieurs}`;

export const en = {
  langue: 'en' as 'en' | 'fr',
  autreLangue: 'Français',
  chargement: 'Opening your data…',
  ouvertureImpossible: 'This browser refused to open its storage. Leave private browsing, or try another browser.',
  stockagePlein: 'This device is out of storage. Nothing was changed. Free some space, then try again.',
  echec: 'That did not work, and nothing was changed. Try again.',
  baseFermee: 'Karne was updated or erased in another tab. Reload this page to continue.',
  recharger: 'Reload',

  titre: 'Backup',
  intro: 'Your clients and documents live only in this browser. A backup is the one thing that protects them.',
  derniere: 'Last backup',
  aucune: 'None yet',
  depuis: 'Changes since',
  tampon: { ajour: 'Up to date', attente: 'Not up to date', aucune: 'No backup', acces: 'Access lost', erreur: 'Not saved', enCours: 'Saving…' },

  dossier: {
    titre: 'Automatic backup',
    aucun: 'Choose a folder once. Karne then updates your backup after every change, and reads it back to check it. A folder synced by your computer is a good choice.',
    choisir: 'Choose a folder',
    pret: (nom: string) => `Every change goes to the folder “${nom}”, one file per day.`,
    maintenant: 'Back up now',
    oublier: 'Stop using this folder',
    perdu: (nom: string) => `Karne no longer has access to the folder “${nom}”. New changes are not backed up.`,
    redonner: 'Give access again',
    introuvable: (nom: string) => `The folder “${nom}” cannot be found. It may have been moved, or its drive unplugged. New changes are not backed up.`,
    reessayer: 'Try again',
    autre: 'Choose another folder',
    impossible: 'This browser cannot write to a folder. Save a backup file yourself, below, after each invoice.',
  },
  erreur: {
    relecture: 'The file could not be read back correctly, so this backup does not count.',
    ecriture: 'The backup could not be written. The previous file is unchanged.',
    plein: 'The folder is full. The previous file is unchanged.',
    incoherente: 'The file was written, but Karne could not restore it: your data contradicts itself. Keep your older backup files.',
  } satisfies Record<ErreurEcriture, string> as Record<ErreurEcriture, string>,

  copie: {
    titre: 'Backup file',
    texte: 'Send the file to yourself, or keep it on another device.',
    partager: 'Share the file',
    telecharger: 'Download the file',
    preparee: (quand: string) => `File prepared on ${quand}. Karne cannot know whether you kept it.`,
    depuis: (nombre: number) => (nombre === 0 ? 'No change since.' : `${n(nombre, 'change')} since.`),
    impossible: 'Sharing did not work. Download the file instead.',
  },

  motDePasse: {
    titre: 'Password',
    sans: 'Your backup files can be read by anyone who has them.',
    avec: 'New backup files are encrypted. Files made before the password was set are still readable: delete them if they matter.',
    ajouter: 'Set a password',
    changer: 'Change the password',
    retirer: 'Remove the password',
    avertissement: 'If you lose this password, nobody can open the files. Karne does not keep it and cannot recover it.',
    champ: 'Password, at least 8 characters',
    encore: 'Same password again',
    court: 'Use at least 8 characters.',
    different: 'The two passwords are different.',
    valider: 'Encrypt my backups',
    annuler: 'Cancel',
  },

  restaurer: {
    titre: 'Restore a backup',
    texte: 'Karne checks the file and shows what it would replace. Nothing changes until you confirm.',
    choisir: 'Choose a backup file',
    motDePasse: 'Password of this file',
    ouvrir: 'Open the file',
    fait: (quand: string) => `File made on ${quand}`,
    maintenant: 'Now',
    fichier: 'In the file',
    lignes: { entreprise: 'Business', clients: 'Clients', devis: 'Quotes', factures: 'Invoices', avoirs: 'Credit notes', brouillons: 'Drafts', derniereFacture: 'Last invoice', dernierJour: 'Last issue date' },
    rien: 'None',
    remplace: 'Everything in the “Now” column will be replaced.',
    apres: 'Did you issue anything after this backup? Enter the last numbers, so they are not used twice.',
    numeros: { F: 'Last invoice', D: 'Last quote', A: 'Last credit note' },
    numeroInvalide: (exemple: string) => `Write it like ${exemple}, or leave it empty.`,
    dabord: 'Download my current data first',
    confirmer: 'Replace my data',
    annuler: 'Keep my current data',
    reussi: 'Backup restored.',
    sansMotDePasse: 'That file was encrypted. Your new backups are not, until you set a password here.',
    defaire: 'Undo the last restore',
    defait: 'Your previous data is back.',
  },
  refus: {
    pas_une_sauvegarde: 'This is not a Karne backup file. Your data has not changed.',
    abimee: 'This backup file is damaged. Try an older one. Your data has not changed.',
    version_trop_recente: 'This file comes from a newer version of Karne. Update Karne, then try again. Your data has not changed.',
    mot_de_passe_requis: 'This file is encrypted. Enter its password.',
    mot_de_passe_faux: 'That password does not open this file.',
    incoherente: 'The contents of this file contradict each other, so Karne will not use it. Your data has not changed.',
  } satisfies Record<CodeSauvegarde, string> as Record<CodeSauvegarde, string>,

  savoir: {
    titre: 'Good to know',
    durableNon: 'This browser has not promised to keep your data. It may erase it if the device runs short of space.',
    points: [
      'Clearing this browser’s data erases everything that is not in a backup.',
      'Devices do not sync. Working on two of them can create two invoices with the same number.',
      'On iPhone, add Karne to your home screen before you start. Safari can erase the data of a site you have not opened for a while.',
      'The Mauritian tax laws ask you to keep your invoices for at least 5 years.',
    ],
  },

  essai: {
    titre: 'Step 2: data and backup',
    intro: 'Trial page with made-up data, kept apart from any real data. Issue invoices, back up, then restore.',
    facture: 'Issue an invoice',
    dix: 'Issue 10 at once',
    onglet: 'Open a second tab',
    modifier: 'Try to change an issued invoice',
    refuse: 'Refused: an issued invoice cannot be changed.',
    abimer: 'Download a damaged backup',
    effacer: 'Erase the trial data',
    emises: (nombre: number) => `${n(nombre, 'invoice')} issued`,
    aucune: 'No invoice yet.',
  },
};

export type Textes = typeof en;
