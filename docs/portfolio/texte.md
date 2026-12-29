# Texte pour le portfolio

Projet personnel. L'entreprise et ses clients sont inventés, personne d'autre ne l'utilise, et l'application n'est pas en ligne : à garder clair partout où ce texte est repris.

## Français

**Résumé.** Devis et factures sur téléphone, sans compte et sans connexion, pour les artisans mauriciens.

**Le besoin.** Un artisan chiffre souvent un travail sur place, téléphone en main. Je voulais un outil qui prépare un devis en quelques minutes, l'envoie en PDF, puis le transforme en facture quand le client accepte. Sans abonnement, et sans confier ses clients à un serveur.

**Ce que j'ai fait.** Tout, du dessin au code. L'outil s'inspire du carnet autocopiant : la feuille du devis se détache, la souche reste, et la facture était dessous. Les données vivent dans le navigateur, avec une sauvegarde relue et vérifiée. Une facture émise ne se modifie plus : une erreur se corrige par un avoir.

**Le résultat.** Une démonstration complète, avec son code sur GitHub. Elle marche sans connexion, et 398 tests automatiques couvrent les calculs, la numérotation, la sauvegarde et les PDF. Lighthouse sur téléphone, en local : 99 en performance, 100 en accessibilité.

**Technique.** React, TypeScript, Vite, Tailwind, IndexedDB, Web Crypto, react-pdf.

## English

**Summary.** Quotes and invoices on a phone, with no account and no connection, for Mauritian tradespeople.

**Context.** Tradespeople often price a job on site, phone in hand. I wanted a tool that writes a quote in a few minutes, sends it as a PDF, then turns it into an invoice when the client accepts. No subscription, and no server holding their clients' details.

**Role.** Everything, from the design to the code. The look comes from the carbon-copy receipt book: the quote tears off, the stub stays, and the invoice was underneath. The data lives in the browser, with a backup that is read back and checked. An issued invoice can no longer be changed: a mistake is corrected with a credit note.

**Outcome.** A complete demo, with its code on GitHub. It works offline, and 398 automated tests cover the amounts, the numbering, the backup and the PDFs. Lighthouse on a phone, measured locally: 99 for performance, 100 for accessibility.

**Built with.** React, TypeScript, Vite, Tailwind, IndexedDB, Web Crypto, react-pdf.

## Images

Les captures sont en anglais, la langue par défaut. `npm run captures` les refait à partir de la démonstration.

| Fichier | Taille | Usage proposé |
| --- | --- | --- |
| `ordinateur-devis.png` | 2400 × 1650 | Image principale : la saisie et le document en direct |
| `ordinateur-moment.png` | 2400 × 1650 | Le devis se détache, la facture apparaît |
| `ordinateur-facture.png` | 2400 × 1650 | Une facture, son paiement et son reste à payer |
| `ordinateur-accueil.png` | 2400 × 1650 | L'accueil |
| `telephones.png` | 2400 × 1650 | Accueil, devis et facture côte à côte |
| `telephone-*.png` | 900 × 1800 | Accueil, devis, paiement, moment |
| `exemple-devis.pdf`, `exemple-facture.pdf` | A4 | PDF produits par l'application |
