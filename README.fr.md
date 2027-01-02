# Karne

[English](README.md)

Devis et factures pour les artisans et indépendants mauriciens, sur téléphone, sans compte et sans connexion. Un devis se fait en quelques minutes, part en PDF, puis devient une facture quand le client accepte.

**[Essayer la démonstration](https://karne.guillaumejuste.com)**

![L'accueil, un devis en cours et le devis qui devient facture, sur téléphone](docs/portfolio/telephones-fr.png)

> **Démonstration.** « Atelier Zetwal », ses clients, ses prix et tous ses numéros sont inventés. Un bandeau et le mot « DÉMONSTRATION » sur chaque document le rappellent.

## Ce que fait Karne

- **Devis** : clients, prestations gardées, remise, acompte, document en direct à côté de la saisie. L'envoi donne un numéro définitif.
- **Factures** : tirées d'un devis accepté sans rien ressaisir, ou directes. Une facture émise ne se modifie plus et ne se supprime plus.
- **Paiements et avoirs** : paiements partiels, remboursements, et avoirs qui suivent la remise et la TVA de la facture au centime près.
- **PDF** : A4, en anglais ou en français, texte sélectionnable, sur plusieurs pages si besoin. Partagé par le menu du téléphone, ou téléchargé.
- **Accueil** : ce qu'on vous doit, ce qui est en retard, les devis sans réponse.
- **Sauvegarde** : dans un dossier après chaque changement quand le navigateur le permet, ou en fichier, avec un mot de passe facultatif.

L'interface est en anglais par défaut, et en français d'un geste.

**Volontairement absent :** paiement en ligne, comptes, synchronisation entre appareils, comptabilité, stock, plusieurs devises, relances automatiques, signature électronique, transmission à la MRA.

## Tout reste chez l'utilisateur

Aucun serveur, aucune base distante, aucune mesure d'audience. Une politique de sécurité bloque toute requête vers un autre site, et un test le vérifie, moteur PDF compris.

Ce choix a un prix, et l'application le dit : les appareils ne se synchronisent pas, deux appareils peuvent créer deux factures avec le même numéro, et vider le navigateur efface ce qui n'est pas sauvegardé. Sur iPhone, Karne demande d'abord à être ajouté à l'écran d'accueil, car Safari peut effacer les données d'un site qui n'a pas été ouvert depuis un moment.

## Les règles tenues par le code

- Les montants sont des centimes entiers, jamais des nombres à virgule. Une seule fonction arrondit.
- Un numéro n'est donné qu'à l'émission, dans la même transaction que le document. Deux onglets ouverts ne créent ni doublon ni trou.
- Un document émis garde une copie de l'entreprise, du client, des prix et du taux de TVA de ce jour-là.
- Un non-assujetti ne voit jamais de TVA sur ses documents.
- « Sauvegardé » n'apparaît qu'après avoir relu et vérifié le fichier.
- Les numéros de carte bancaire, dans leurs formes habituelles, sont refusés partout.

## Pas une promesse de conformité

Karne aide à préparer des documents. Il ne garantit pas qu'ils respectent la loi mauricienne, et ce n'est pas un système de facturation électronique enregistré auprès de la MRA. Les règles suivies, leurs sources officielles et ce qui n'a pas pu être confirmé sont dans la [conception](docs/conception.md#3-règles-mauriciennes-appliquées). À vérifier avec un comptable avant de s'y fier.

## Lancer le projet

Node 22 ou plus récent.

```bash
npm install
npm run dev        # http://localhost:5190
```

```bash
npm test             # règles, stockage, sauvegarde et PDF
npm run test:chrome  # parcours complets dans Google Chrome, qui doit être installé
npm run build        # site statique dans dist/, pour tout hébergeur, même dans un sous-dossier
```

Le navigateur lie les données à l'adresse du site. Il faut choisir l'adresse définitive avant de saisir de vrais clients.

## Comment c'est fait

React, TypeScript, Vite, Tailwind et IndexedDB, avec [@react-pdf/renderer](https://react-pdf.org) pour le PDF.

| Dossier | Rôle |
| --- | --- |
| `src/domaine` | Montants, numéros, états, dates et format de sauvegarde, en fonctions pures |
| `src/donnees` | IndexedDB, chiffrement (Web Crypto), dossier et fichiers de sauvegarde |
| `src/documents`, `src/pdf` | Une seule description du document, dessinée à l'écran et en PDF |
| `src/ecrans` | Écrans |
| `src/hors-ligne` | Installation, usage hors ligne et mises à jour |

398 tests automatiques et 72 parcours dans Chrome. Lighthouse sur téléphone, mesuré en local le 29 décembre 2026 : 99 à 100 en performance et 100 en accessibilité sur l'écran de bienvenue (première visite), l'accueil et une facture (deuxième visite).

Pas encore essayé : un vrai téléphone (partage, clavier à l'écran, installation), Safari et Firefox.

- [Conception](docs/conception.md)
- Étapes : [1](docs/etape-1.md), [2](docs/etape-2.md), [3](docs/etape-3.md), [4](docs/etape-4.md), [5](docs/etape-5.md), [6](docs/etape-6.md)

## Licence

[MIT](LICENSE). La police Work Sans est sous [licence SIL OFL](src/polices/WorkSans-OFL.txt).
