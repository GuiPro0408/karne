# Étape 3 : devis

**But** : créer un devis complet à une main sur téléphone, ou avec le document en direct sur ordinateur, puis lui donner son numéro.

**Conception** : [conception.md](conception.md), sections 5, 8 et 9. **Exécution** : tests d'abord pour les règles et la base, parcours dans Chrome pour les écrans, un seul commit.

**Compris** : premier lancement, démonstration séparée, mon entreprise (logo, TVA, numéros de départ), clients, prestations, liste et saisie des devis, envoi, refus, nouvelle version.

**Laissé aux étapes suivantes** : PDF et partage (4), devis accepté et facture (5), accueil, installation et message pour iPhone (6). L'écran le dit là où c'est utile.

**Contraintes** : anglais par défaut ; aucun mot de TVA pour un non-assujetti, sauf dans « Mon entreprise » ; total toujours visible ; aucune donnée de carte ; un document vide ne s'enregistre pas.

| Fichier | Rôle |
|---|---|
| `domaine/devis.ts` | Nouveau devis, nouvelle version, entreprise de départ |
| `domaine/carte.ts` | Reconnaître un numéro de carte tapé par erreur |
| `donnees/depot.ts` | Refus d'un devis, logo, numéro de départ corrigeable |
| `donnees/demonstration.ts` | Données inventées, dans une base à part |
| `ecrans/` | Un fichier par écran ; `Application.tsx` choisit la base et la page |
| `documents/Feuille.tsx` | Le document à l'écran, modèle du PDF de l'étape 4 |

**Cas oubliés par la conception, ajoutés aux tests**

1. Quitter l'écran juste après avoir tapé : la dernière saisie est gardée.
2. Le même brouillon ouvert dans deux onglets : l'autre onglet suit, sans écraser.
3. Devis envoyé dans un onglet pendant qu'il est modifié dans l'autre : le numéro et le contenu envoyé restent.
4. Date de validité déjà passée au moment d'envoyer : bloqué.
5. Numéro de départ mal tapé : corrigeable tant que rien n'est émis.

**Ajouté après une relecture indépendante**

- « 1,250 » se lit selon la langue, et un nombre se corrige toujours sans séparateur de milliers.
- Aucun numéro de carte n'entre dans la base, quel que soit l'écran ; il est retiré du brouillon et bloque l'envoi. La règle reconnaît les groupements habituels des grands réseaux, pas toutes les écritures possibles.
- Un devis part seulement s'il est identique à celui qui est affiché, contenu et total.
- La dernière saisie est reprise si le navigateur ferme la page avant la fin d'une écriture.
- Une erreur d'affichage montre un message et un bouton, jamais une page blanche.

**Non essayé** : un vrai téléphone, son clavier et celui de l'iPhone, qui recouvre la page.
