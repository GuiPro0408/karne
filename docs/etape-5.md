# Étape 5 : factures et avoirs

**But** : un devis accepté devient facture sous les yeux ; la facture se suit jusqu'au dernier paiement ; une erreur se corrige par un avoir.

**Conception** : [conception.md](conception.md), sections 3, 4, 5, 9 et 12. **Exécution** : tests d'abord, un seul commit.

**Contraintes** : devis accepté et facture créée dans une seule transaction ; une facture émise ne change plus ; « VAT INVOICE » en anglais même sur une facture en français, pour un assujetti seulement ; une seule animation, moins de deux secondes, absente si les animations sont réduites.

| Fichier | Rôle |
|---|---|
| `domaine/factures.ts` | Facture tirée d'un devis, facture directe, quantités encore corrigeables |
| `donnees/depot.ts` | `accepterDevis`, `creerAvoir`, une seule facture active par devis |
| `documents/modele.ts` | Un même modèle pour devis, facture et avoir |
| `ecrans/Saisie.tsx`, `Emettre.tsx` | Saisie et émission, communes au devis et à la facture |
| `ecrans/VueFacture.tsx`, `VueAvoir.tsx`, `ListeFactures.tsx` | Suivi, paiements, avoirs |
| `ecrans/Moment.tsx` | La feuille du devis se détache, la facture apparaît |

**Choix faits ici**

- Le format des sauvegardes ne change pas : la facture nomme son devis par leur lien, et un devis numéroté ne change plus.
- Un avoir se remplit et s'émet d'un coup, sans brouillon à l'écran.
- Un assujetti est prévenu avant l'émission : la TVA devient due sur toute la facture.
- Après une facture émise, Karne propose de mettre la sauvegarde en lieu sûr, sauf si le dossier automatique s'en charge.

**Cas oubliés par la conception, ajoutés aux tests**

1. Deux onglets qui acceptent le même devis : une seule facture.
2. Taux de TVA changé depuis le devis : l'écart de total est montré avant l'émission.
3. Échéance déjà passée au moment d'émettre : bloqué.
4. Paiement daté de demain : refusé.
5. Avoir calculé pendant qu'un autre onglet en émet un : refusé si le montant affiché n'est plus le bon.

**Ajouté après essais et relecture indépendante**

- Un nombre ou une date illisible bloque l'enregistrement : la valeur précédente ne part plus à sa place.
- Un avoir annonce son numéro et sa date, et signale une horloge déréglée, comme une facture.
- L'écart avec le devis accepté est montré aussi quand la facture part d'un brouillon gardé.
- Une facture à zéro, corrigée en entier, compte comme annulée.
- Le tampon est placé sous les informations de la souche, pour rester visible pendant l'animation.

**Limites connues**

- Les paiements ne s'impriment pas : la facture émise reste celle du jour, et le suivi se lit à l'écran.
- La saisie des dates sur iPhone et l'animation sur un vrai téléphone n'ont pas été essayées.
