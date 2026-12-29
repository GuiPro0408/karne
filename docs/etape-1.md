# Étape 1 : calculs et règles des documents

**But** : toutes les règles d'argent, de numéros, d'états et de dates dans des fonctions pures et testées, plus une page de démonstration.

**Conception** : [conception.md](conception.md), sections 4, 5 et 12. **Exécution** : tests d'abord, dans la même session, un seul commit en fin d'étape.

**Contraintes** : entiers seulement (centimes, millièmes, centièmes de pour cent) ; une seule fonction d'arrondi ; aucun import de React, du navigateur ou de l'heure courante dans `src/domaine/` ; un non-assujetti n'a aucune donnée de TVA à afficher.

| Fichier | Fonctions |
|---|---|
| `domaine/argent.ts` | `proportion(valeur, numerateur, denominateur)`, `lireMontant`, `lireQuantite`, `lirePourcentage`, `formaterMontant`, `formaterQuantite`, `formaterPourcentage` |
| `domaine/calculs.ts` | `calculerTotaux({ lignes, remise, tva })`, `calculerAcompte(total, demande)` |
| `domaine/avoirs.ts` | `calculerAvoir(facture, avoirsPrecedents, quantites)` |
| `domaine/paiements.ts` | `calculerSolde(total, avoirs, mouvements)`, `refusMouvement(...)` |
| `domaine/dates.ts` | `jourAMaurice(instant)`, `ajouterJours`, `joursEntre`, `estDepasse`, `formaterJour` |
| `domaine/numeros.ts` | `attribuerNumero(compteurs, serie, jour)`, `fixerDepart`, `lireNumero`, `verifierDateEmission` |
| `domaine/etats.ts` | `etatDevis`, `actionsDevis`, `peutRemplacer`, `etatFacture` |
| `domaine/emission.ts` | `controlerEmission(type, brouillon)` |
| `demo/` | Page de démonstration de l'étape |

**Cas oubliés par la conception, ajoutés aux tests**

1. Montant tapé avec une virgule (`185,50`) ou des milliers (`8,450.00`) : compris, jamais multiplié par cent.
2. Très grands montants : résultat exact ou refus, jamais une valeur approchée.
3. Ancien devis accepté pendant que sa nouvelle version est en brouillon : la nouvelle version ne peut plus être envoyée.
4. Paiement annulé après un remboursement : refusé si le client se retrouve remboursé de plus que ce qu'il a payé.
5. Remise plus grande que le sous-total, ou facture entièrement offerte : total à zéro, jamais négatif.

**Terminé quand** : tous les tests passent, la construction réussit sans avertissement, et la page donne Rs 48 633.73 pour l'exemple de référence.
