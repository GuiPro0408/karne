# Karne : conception de la version 1

Validée par Guillaume le 29 décembre 2026. « Choix proposé » signale une décision de détail qu'il n'a pas choisie lui-même, à corriger si besoin.

## 1. But

Un artisan ou un indépendant mauricien prépare un devis en deux minutes sur son téléphone, l'envoie en PDF par WhatsApp, puis le transforme en facture quand le client accepte. Sans compte, sans abonnement, même sans connexion.

L'outil sert deux fois : Guillaume l'utilise lui-même et le présente dans son portfolio. Il doit donc être fiable avec de vrais montants et beau à regarder.

**Réussi si** : un devis se fait à une main sur téléphone ; aucun montant ni numéro n'est faux ; une sauvegarde se restaure sans perte ; le PDF est aussi soigné que l'écran, même en noir et blanc.

**Raté si** : l'outil affiche « sauvegardé » à tort, crée deux factures avec le même numéro sur un appareil, laisse modifier une facture émise, ou se présente comme « conforme » ou « certifié ».

**Hors périmètre** : paiement en ligne, comptes, synchronisation, comptabilité, stock, plusieurs devises, relances automatiques, signature électronique, transmission à la MRA, sauvegarde Google Drive (préparée, pas construite). Aucune donnée de carte bancaire, nulle part : la base refuse un texte qui en contient une.

## 2. Approches étudiées

| Sujet | Retenu | Écarté | Raison |
|---|---|---|---|
| Direction visuelle | Karne, en bordeaux (choix de Guillaume) | Réglet ; Karne en rose, graphite ou aubergine | La souche montre le lien entre devis et facture |
| Moteur PDF | `@react-pdf/renderer` | `@cantoo/pdf-lib` + `fontkit` | À poids proche (580 et 590 Ko), pdf-lib a échoué à alléger Work Sans et espacé mal le texte |
| Acompte (choix de Guillaume) | Facture complète dès l'acceptation, acompte = premier paiement | Factures d'acompte puis facture finale | Plus simple. Contrepartie pour un assujetti : émettre la facture complète rend la TVA due sur tout le montant, avant d'être payé (loi TVA, article 5(1)). L'outil le dit avant l'émission |
| Stockage | IndexedDB, sans serveur (choix de Guillaume) | Laravel, base distante | Rien à stocker ailleurs que chez l'utilisateur |

## 3. Règles mauriciennes appliquées

Sources consultées le 29 décembre 2026.

| Règle | Source | Effet dans l'outil |
|---|---|---|
| TVA à 15 % | [Loi TVA](https://www.mra.mu/download/VATAct.pdf), annexe 4 (version à jour de la loi de finances 2026) | Valeur de départ, réglable |
| Mentions d'une facture avec TVA | Loi TVA, article 20(2) ; [communiqué du 29/11/2018](https://www.mra.mu/download/Invoicing291118.pdf) | Mots « VAT INVOICE » même en français, nom, adresse, BRN, numéro de TVA, numéro de série, date, description, quantité, valeur soumise ou non, taux, montant |
| Client particulier qui demande son nom sur une facture avec TVA | Article 20(2A) | Champ facultatif pour son numéro de carte d'identité |
| Pas de TVA affichée par un non-assujetti | Article 20(5) | Aucun mot, taux ni montant de TVA sur ses écrans de saisie et ses documents |
| BRN sur chaque document, et celui du client enregistré | [Business Registration Act](https://companies.govmu.org/cbrd/wp-content/uploads/2026/09/BusinessRegistrationAct2002-31-08-2026.pdf), article 14 | BRN du client demandé s'il s'agit d'une entreprise ; numéro de TVA du client facultatif, exigé par l'article 20(2)(g) s'il est assujetti |
| Conservation d'au moins 5 ans | Loi TVA, articles 19(4) et 20(4) ; [Income Tax Act](https://www.mra.mu/download/ITAConsolidated.pdf), article 153(3) | Rappel dans l'écran Sauvegarde ; aucune suppression de facture |
| Facturation électronique au-dessus de Rs 40 millions depuis le 1er septembre 2026, ou sur notification | [MRA e-Invoicing](https://www.mra.mu/index.php/e-invoicing) | L'outil prévient, au premier lancement et dans « Mon entreprise », qu'il ne convient pas dans ces cas |

**Non confirmé** : traduction acceptée de « VAT INVOICE », mentions exactes d'un avoir, règle officielle d'arrondi, remise à 1 de la numérotation chaque année, conservation de 7 ans citée pour les sociétés, traitement comptable de l'acompte. À vérifier avec un comptable. Le README reprend cette liste.

## 4. Calculs

- Montants : entiers en centimes. Quantités : entiers en millièmes. Taux et pourcentages : entiers en centièmes de pour cent (15 % = 1500).
- Arrondi : au centime le plus proche, la moitié vers le haut. Une seule fonction d'arrondi dans tout le projet.
- Les prix se saisissent hors TVA. Un non-assujetti saisit simplement ses prix.

Ordre unique :

1. Montant de ligne = quantité × prix unitaire, arrondi.
2. Sous-total = somme des lignes.
3. Remise, en pourcentage ou en montant fixe, plafonnée au sous-total. Si des lignes ne sont pas soumises à la TVA, la part des lignes soumises est calculée au prorata et arrondie ; l'autre part prend le reste.
4. TVA = (lignes soumises − leur part de remise) × taux, arrondie une seule fois.
5. Total = sous-total − remise + TVA.
6. Acompte = pourcentage du total, arrondi, ou montant fixe plafonné au total. Solde = total − acompte.
7. Reste à payer = total − avoirs − paiements + remboursements. S'il est négatif, l'outil affiche « à rembourser au client ».

**Avoir partiel** : l'utilisateur choisit les lignes et les quantités à corriger. L'outil recalcule le cumul des avoirs avec la remise et le taux de la facture, puis retire ce qui a déjà été corrigé. Une remise en montant fixe est toujours répartie au prorata : corriger une ligne de Rs 1 000 sur une facture de Rs 2 000 avec Rs 500 de remise donne un avoir de Rs 750. Ainsi, plusieurs avoirs qui couvrent toute la facture donnent exactement son total, au centime près. On ne peut pas corriger plus que la facture.

**Exemple de référence**, repris dans les tests : 3 m × 8 450.00 ; 3.2 m × 4 200.00 ; 12 × 185.50 ; 1 × 3 500.00. Sous-total 44 516.00, remise 5 % 2 225.80, base 42 290.20, TVA 6 343.53, total 48 633.73, acompte 30 % 14 590.12, solde 34 043.61.

## 5. Documents

### États

| Document | États enregistrés | États déduits |
|---|---|---|
| Devis | brouillon, envoyé, accepté, refusé (avec la mention « remplacé » s'il y a une nouvelle version) | expiré : envoyé et date de validité passée |
| Facture | brouillon, émise | payée en partie, payée, en retard |
| Avoir | brouillon, émis | aucun |

- Les états déduits sont calculés, jamais enregistrés : ils ne peuvent pas devenir faux.
- Une facture en retard et payée en partie affiche « en retard » avec le reste à payer. Une facture entièrement couverte par des avoirs affiche « annulée par avoir ».
- Les dates sont des jours du calendrier au fuseau Indian/Mauritius. Une facture est en retard à partir du lendemain de l'échéance ; un devis expire le lendemain de sa validité.

### Devis

- « Envoyer » attribue le numéro, fige le contenu, puis ouvre le partage. Si le partage est annulé, le devis reste numéroté et l'écran dit que le document est prêt mais pas partagé.
- Modifier un devis envoyé crée une copie en brouillon. Quand cette copie est envoyée, l'ancien devis passe en « refusé », avec la mention « remplacé par », et ne peut plus être accepté. (Choix proposé.)
- Un devis expiré, ou refusé sans avoir été remplacé, peut encore être accepté, après une confirmation.

### Devis accepté → facture

- Le bouton « Accepté : faire la facture » ouvre une confirmation courte : total, échéance, et « une facture émise ne se modifie plus ». Deux choix : « Émettre » ou « Garder en brouillon ». (Choix proposé : l'émission est définitive, une confirmation évite l'accident.)
- Les deux choix passent le devis en accepté et créent la facture dans une seule opération. Rien n'est ressaisi. Chaque document garde un lien vers l'autre. L'animation joue à l'émission.
- Si la facture en brouillon est supprimée, le devis reste accepté et propose de nouveau « Faire la facture ».
- La facture reprend les lignes et les prix, avec le statut et le taux de TVA du jour. Si le total diffère du devis accepté, l'écart est montré avant l'émission.
- Un devis n'a qu'une facture active à la fois. Si elle est annulée en entier par avoir, une nouvelle facture peut être créée depuis le même devis. Le modèle de données relie la facture au devis, et non l'inverse, pour permettre plus tard plusieurs factures par devis. Une facture peut aussi être créée sans devis.

### Facture émise

- Elle contient une copie complète : entreprise, client, lignes, prix, remise, taux, conditions, langue et version du modèle. Changer un client ou un prix plus tard n'y touche pas.
- La couche de données refuse toute modification ou suppression. Les paiements et les avoirs sont des enregistrements séparés.
- Paiement : date, montant, moyen (espèces, virement, chèque, mobile), note. Une erreur s'annule par une écriture inverse, sans rien effacer. Un paiement supérieur au reste dû est refusé. Un remboursement s'enregistre après un avoir.
- Limite honnête : quelqu'un qui ouvre les outils de développement du navigateur peut modifier ses propres données.

### Numérotation

- Trois séries : `D-2026-001` (devis), `F-2026-001` (factures), `A-2026-001` (avoirs). L'année est celle de l'émission à Maurice, le compteur repart à 1 chaque année.
- Le compteur et le document sont écrits dans la même transaction IndexedDB, avec un index unique sur le numéro. Deux onglets passent donc l'un après l'autre. Si l'écriture échoue, aucun numéro n'est consommé.
- La date d'émission est celle du jour et ne se choisit pas. La confirmation l'affiche toujours. L'outil demande une seconde confirmation si cette date est antérieure à la dernière émission, toutes séries confondues, ou si elle la dépasse de plus de 60 jours. Il ne bloque pas : une facture émise avec une horloge en avance empêcherait sinon toute émission. Le numéro reste unique dans tous les cas.
- Avant la première émission d'une série, l'utilisateur peut choisir le numéro de départ, pour continuer une numérotation existante.
- Un brouillon n'a pas de numéro et peut être supprimé.

### Avant d'émettre

| Donnée manquante | Assujetti | Non-assujetti |
|---|---|---|
| Nom de l'entreprise, client, au moins une ligne | bloque | bloque |
| Adresse, BRN | bloque | avertit |
| Numéro de TVA | bloque | sans objet |
| BRN d'un client entreprise | avertit | avertit |

Cette règle vaut pour les factures et les avoirs. Pour un devis, seul le nom de l'entreprise, le client et une ligne sont exigés.

## 6. Données locales

- Base IndexedDB `karne` : entreprise, clients, prestations, devis, factures, avoirs, paiements, compteurs, images, réglages, journal de sauvegarde. Format numéroté, à partir de 1.
- Chaque écriture augmente un compteur de changements dans la même transaction. Il sert à afficher « 3 changements depuis la dernière sauvegarde ».
- Les autres onglets sont prévenus par BroadcastChannel et se rafraîchissent.
- Un client déjà utilisé s'archive, il ne se supprime pas.
- Logo : PNG ou JPEG, réduit à 600 px de large au plus. Il reste conservé tant qu'un document l'utilise.
- Stockage plein : l'opération est annulée en entier, la saisie reste à l'écran et le message explique quoi faire.
- Démonstration : base séparée `karne-demo`, bandeau permanent, mention « DÉMONSTRATION » sur les PDF, sauvegarde désactivée, effacement en un geste. Aucun vrai numéro.

## 7. Sauvegarde

### Ce que permettent les navigateurs

Données [MDN](https://github.com/mdn/browser-compat-data) du 17 décembre 2026.

| Navigateur | Dossier automatique | Partage de fichier |
|---|---|---|
| Chrome et Edge, ordinateur | oui | oui, versions récentes |
| Chrome Android | oui, depuis la version 132 | oui |
| Samsung Internet | oui, depuis la version 29 | oui |
| Safari, iPhone et Mac | non | oui |
| Firefox | non | Android seulement |

L'outil teste la fonction, jamais le nom du navigateur. Sans partage, il propose le téléchargement.

**iPhone** : Safari peut effacer les données d'un site après sept jours d'utilisation du navigateur sans visite du site. Les applications ajoutées à l'écran d'accueil en sont exemptées ([WebKit](https://webkit.org/tracking-prevention/)). L'outil demande donc l'installation avant la première saisie réelle. L'application installée a son propre stockage : ce qui a été saisi dans Safari doit y être transféré par une sauvegarde, et l'écran le dit.

### Fichier

- Enveloppe JSON : nom du format, version, date, identifiant d'origine, identifiant de copie, numéro de changement, empreinte SHA-256 du contenu, puis contenu en clair ou chiffré. Logos compris.
- Extension `.txt` : [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) la compte parmi les fichiers partageables, pas `.json`. L'import lit le contenu, pas l'extension. Reste à confirmer sur un vrai téléphone.
- Chiffrement facultatif par Web Crypto : clé dérivée du mot de passe par PBKDF2-SHA-256, 600 000 itérations, sel aléatoire ; contenu en AES-GCM 256 bits, vecteur nouveau à chaque écriture. L'écran prévient, avant l'activation, qu'un mot de passe perdu rend le fichier illisible.
- Le mot de passe n'est jamais enregistré. Pour que la sauvegarde automatique continue, la clé dérivée est gardée dans IndexedDB sous une forme non exportable. Elle protège le fichier, pas l'appareil : les données locales restent en clair. Les fichiers écrits avant l'activation restent lisibles, et l'écran le dit.

### Dossier automatique

- Deux secondes après le dernier changement, l'outil écrit un fichier d'épreuve et le relit, puis écrit et relit le fichier du jour. Il affiche « Sauvegardé » seulement après cette vérification.
- Un fichier par jour. Une écriture interrompue laisse la version précédente du jour intacte.
- Il garde les 10 derniers jours et le premier fichier de chacun des 12 derniers mois. Il ne supprime que ses propres fichiers, reconnus par leur nom et leur identifiant de copie.
- L'identifiant d'origine suit les données d'un appareil à l'autre. L'identifiant de copie est créé à l'installation et renouvelé à chaque import ; il fait partie du nom de fichier. Une autre installation, une base vidée ou une ancienne sauvegarde restaurée n'écrase donc jamais un bon fichier. Les fichiers des anciennes copies restent en place : l'utilisateur les supprime s'il le souhaite.
- Un seul onglet écrit à la fois (Web Locks).
- Autorisation perdue ou dossier introuvable : bandeau visible, date de la dernière vraie sauvegarde, bouton « Redonner l'accès ».

### Partage et téléchargement

- Après chaque facture émise, un écran propose « Mettre la sauvegarde en lieu sûr ». Il peut être passé.
- Ensuite, l'outil dit « Fichier préparé le 4 janvier à 10:32 », jamais « sauvegardé ».

### Import

1. Lire, vérifier le format et l'empreinte, demander le mot de passe si besoin.
2. Convertir une ancienne version. Refuser une version plus récente que l'outil, en l'expliquant.
3. Vérifier la cohérence : numéros uniques, liens valides, totaux recalculés identiques.
4. Montrer ce qui est remplacé : nombre de clients, devis et factures, dernière facture, dates, dans les deux jeux de données.
5. Proposer d'abord de télécharger les données actuelles. Après confirmation, tout remplacer dans une seule transaction, qui garde aussi une copie des données remplacées. Un échec laisse tout intact ; un bouton annule le dernier import.
6. Demander si des factures ont été émises après cette sauvegarde. Si oui, l'utilisateur indique le dernier numéro et le compteur repart après. Si l'identifiant d'origine est le même, l'outil garde toujours le compteur le plus haut.

L'import remplace, il ne fusionne pas.

### Avertissements permanents

- Pas de synchronisation. Travailler sur deux appareils peut créer deux factures avec le même numéro.
- Vider le navigateur sans sauvegarde efface tout.
- Si le navigateur refuse la conservation durable, l'écran Sauvegarde et l'accueil le disent.

### Google Drive, plus tard

Une destination relisible (écrire, relire, lister, supprimer, état de l'accès) permet de vérifier la sauvegarde. Le dossier suit cette interface et Google Drive pourra s'y ajouter. Le partage et le téléchargement remettent seulement un fichier. Aucun code ni compte Google dans la version 1.

## 8. Écrans

Interface et documents en anglais par défaut, français au choix (demande de Guillaume, 29 décembre 2026). Le texte saisi par l'utilisateur n'est pas traduit.

| Écran | Contenu |
|---|---|
| Accueil | Total dû, factures en retard, devis sans réponse, état de la sauvegarde. Des listes, ni cartes ni graphiques |
| Devis, Factures | Liste, recherche par client ou numéro, filtre par état. Les avoirs sont dans Factures |
| Saisie | Client, lignes, remise, acompte, date, note, langue |
| Document | Aperçu, partage, actions possibles selon l'état, paiements, liens |
| Clients, Prestations | Liste et fiche |
| Mon entreprise | Identité, logo, TVA, paiement, conditions, délais par défaut |
| Sauvegarde | État, dossier, partage, mot de passe, import |

- **Téléphone** : navigation et actions en bas ; clavier numérique pour les montants ; total toujours visible au-dessus du clavier ; prestations enregistrées ajoutées en un geste.
- **Ordinateur** : saisie à gauche, document en direct à droite.
- **Premier lancement** : essayer la démonstration ou commencer. Le nom de l'entreprise suffit pour créer un premier devis.
- Un brouillon s'enregistre tout seul pendant la saisie.
- Délais par défaut, réglables : validité du devis 30 jours, échéance 30 jours. (Choix proposé.)

## 9. Design

Référence : `maquettes/a-karne.html`, palette Bordeaux.

| Rôle | Couleur |
|---|---|
| Aplat (total, action principale) | `#651B2B` |
| Texte et traits | `#231C1D` |
| Bureau | `#DEDBD8` |
| Panneau de saisie | `#F3F1EF` |
| Numéro et tampon | `#8C1D33` |
| Feuille | `#FFFFFF` |

- Police : Work Sans, normal et gras, déjà sur la machine, licence OFL jointe. Chiffres de largeur égale partout.
- Thème clair seulement. (Choix proposé : le document est une feuille blanche.)
- Le document : souche à gauche, pointillé, numéro en couleur, tableau réglé, total en aplat. En noir et blanc, rien ne dépend de la couleur seule.
- Le moment marquant : tampon « Accepté » sur la souche, la feuille du devis se détache, la facture apparaît dessous avec son titre et son numéro. Moins de deux secondes, une seule fois. Avec les animations réduites, le changement est immédiat. Aucune autre animation décorative.
- Montants : `48 633.73` en français, `48,633.73` en anglais, précédés de `Rs`.

## 10. PDF

- A4, texte sélectionnable, polices incluses, même contenu que l'aperçu à l'écran.
- Plusieurs pages : en-tête du tableau répété, numéro et page « 2 sur 3 » partout, souche complète sur la première page, totaux jamais seuls sur une page.
- L'essai a montré que l'option testée n'aligne pas les chiffres. L'étape 4 doit y remédier et le prouver par un test sur les positions.
- Le moteur se charge au moment de s'en servir, puis reste disponible hors ligne. Il est mis en cache après l'installation, sans ralentir le premier affichage.
- Nom de fichier : `F-2027-001-nom-du-client.pdf`. Partage par le menu du téléphone, sinon téléchargement.

## 11. Technique

- React, TypeScript strict, Vite, Tailwind, IndexedDB. Site statique installable, disponible hors ligne après la première visite.
- `domaine/` : calculs, numéros, états, dates, format de sauvegarde. Fonctions pures, sans React ni navigateur. `donnees/` : IndexedDB et destinations de sauvegarde. `pdf/` : modèle du document. `ecrans/` : interface.
- Une politique de sécurité du contenu interdit toute requête vers un autre site. Elle doit autoriser WebAssembly si le moteur PDF en a besoin.
- Une mise à jour s'installe quand l'utilisateur l'accepte, jamais pendant une saisie.
- Laissé au développeur : routage, bibliothèque IndexedDB, outil de service worker, découpage fin des composants.

## 12. Tests

- **Argent** : exemple de référence, arrondis, remise avec TVA et lignes mixtes, non-assujetti, acompte, paiements partiels, avoirs partiels successifs, remboursement.
- **Documents** : états, facture émise intouchable, échéances autour de minuit à Maurice, changement d'année, horloge reculée, numérotation avec deux vrais onglets.
- **Sauvegarde** : aller-retour sans perte, fichier abîmé, ancienne version, version trop récente, mauvais mot de passe, autorisation retirée, écriture interrompue, stockage plein, import raté, compteur après restauration.
- **PDF** : texte et accents extraits, chiffres alignés, une et plusieurs pages, français et anglais, absence du mot TVA ou VAT pour un non-assujetti.
- **Interface** : parcours complet au clavier, contrastes AA, animations réduites, hors ligne, Lighthouse téléphone à 95 ou plus.

## 13. Étapes

Une branche et un commit par étape, avec une démo visible. Rien en ligne sans accord.

| Étape | Démo |
|---|---|
| 1. Calculs et tests | Page simple où l'on change des lignes et voit chaque total se calculer |
| 2. Données et sauvegarde | Sauvegarder, abîmer un fichier, restaurer, ouvrir deux onglets |
| 3. Devis | Créer un devis complet sur téléphone et ordinateur |
| 4. PDF | Le même devis en français, en anglais et sur plusieurs pages |
| 5. Factures et avoirs | Devis accepté, facture, paiements, avoir |
| 6. Accueil et finitions | Outil complet, installé, hors ligne |

### Adresse et essais sur téléphone

- Les données sont liées à l'adresse du site : en changer oblige à passer par une sauvegarde. Guillaume choisit donc l'adresse définitive avant d'y saisir de vraies données. Elle est réservée à Karne, pas partagée avec d'autres projets.
- D'ici là, tout reste local. Le partage, le dossier et le chiffrement exigent une adresse sécurisée : sur Android, les essais passent par un câble USB et `localhost`. Sur iPhone, il faudrait un aperçu en ligne, à demander à Guillaume le moment venu.

À la fin de l'étape 6 : README, captures téléphone et ordinateur (2400 × 1650), exemple de PDF et texte court pour le portfolio, avec des faits vrais seulement.
