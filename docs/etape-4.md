# Étape 4 : PDF

**But** : le devis envoyé devient un PDF A4 aussi soigné que l'écran, en anglais ou en français, sur une ou plusieurs pages, à partager par le menu du téléphone ou à télécharger.

**Conception** : [conception.md](conception.md), sections 5, 9, 10 et 12. **Exécution** : tests d'abord, un seul commit.

**Contraintes** : texte sélectionnable ; chiffres de largeur égale ; aucun mot de TVA pour un non-assujetti ; moteur chargé seulement quand on ouvre un devis envoyé ; aucune requête vers un autre site.

| Fichier | Rôle |
|---|---|
| `documents/modele.ts` | Tout le texte du document, dans l'ordre. L'écran et le PDF le dessinent chacun à leur façon |
| `pdf/police.ts` | Caractères que la police sait dessiner |
| `pdf/DocumentPdf.tsx` | La mise en page A4 |
| `pdf/index.ts` | Fabrique le fichier. Seul point d'entrée, chargé à la demande |
| `ecrans/PartagerPdf.tsx` | Boutons Partager et Télécharger, et ce qui s'est passé |

**Cas oubliés par la conception, ajoutés aux tests**

1. Emoji ou écriture absente de la police : retirés du PDF, et l'écran dit lesquels.
2. Mot très long (adresse email, lien) : coupé, jamais hors de sa colonne.
3. Note ou désignation de plusieurs pages : le PDF continue, sans page vide ni boucle.
4. Partage refermé : le devis garde son numéro, et l'écran dit que rien n'est parti.
5. Moteur impossible à charger sans connexion : message et bouton pour réessayer.

**Laissé à l'étape 6** : garder le moteur disponible hors ligne dès l'installation.

**Ajouté après une relecture indépendante**

- Un montant ne se coupe jamais : il passe à la ligne entier, ou s'écrit plus petit dans la souche.
- Seul un mot plus large que sa colonne se coupe ; Karne mesure chaque mot avec la police.
- La fin d'une très longue désignation reste avec les totaux.
- Un nom impossible à imprimer est signalé avant d'attribuer le numéro.
- L'écho tardif d'une écriture ne ramène plus une saisie en arrière (`ecrans/saisie.ts`, testé sans navigateur).

**Limites connues**

- Un en-tête de plus d'une page (adresse d'une soixantaine de lignes) se superpose au tableau.
- L'aperçu à l'écran montre une seule longue feuille ; la coupure en pages se voit dans le PDF.
- Partage essayé avec un faux menu dans Chrome, pas sur un vrai téléphone.
