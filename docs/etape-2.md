# Étape 2 : données et sauvegarde

**But** : tout enregistrer dans le navigateur, numéroter sans doublon avec deux onglets, sauvegarder et restaurer sans perte, avec un écran Sauvegarde en anglais par défaut.

**Conception** : [conception.md](conception.md), sections 5, 6, 7 et 12. **Exécution** : tests d'abord, un seul commit en fin d'étape.

**Contraintes** : « sauvegardé » seulement après relecture du fichier écrit ; numéro et document dans la même transaction ; aucune requête vers un autre site ; aucun mot de passe enregistré ; chiffrement par Web Crypto seulement.

| Fichier | Rôle |
|---|---|
| `domaine/modele.ts` | Types des données enregistrées |
| `domaine/sauvegarde.ts` | Contrôle, conversion et cohérence d'une sauvegarde ; noms de fichiers ; fichiers à garder ; état affiché |
| `donnees/chiffrement.ts` | Clé dérivée du mot de passe, AES-GCM |
| `donnees/fichier.ts` | Écrire et lire l'enveloppe, avec son empreinte |
| `donnees/base.ts` | Ouverture d'IndexedDB et format |
| `donnees/depot.ts` | Toutes les écritures : brouillons, émissions, paiements, remplacement complet |
| `donnees/destinations.ts` | Interface commune ; dossier, partage, téléchargement |
| `donnees/sauvegardes.ts` | Orchestration : dossier automatique, fichier préparé, import, annulation |
| `textes/` | Anglais (par défaut) et français |
| `ecrans/Sauvegarde.tsx` | Écran définitif |
| `demo/DemoDonnees.tsx` | Données d'essai, provisoire. Remplace la page de l'étape 1 |

**Cas oubliés par la conception, ajoutés aux tests**

1. Copie tronquée d'un vrai fichier Karne : annoncée comme abîmée, pas comme un fichier étranger.
2. Changement pendant l'écriture : il reste compté comme non sauvegardé.
3. Fichier relu différent de ce qui a été écrit : jamais « sauvegardé », et aucun ancien fichier supprimé.
4. Mot de passe changé sans autre changement : la sauvegarde est refaite.
5. Partage fermé par l'utilisateur : le fichier n'est pas annoncé comme préparé.

**Ajouté après une relecture indépendante**

- Rien n'entre dans la base qu'une sauvegarde refuserait, et une sauvegarde impossible à restaurer n'est jamais annoncée comme faite.
- Le fichier est écrit et relu à part avant de toucher à celui du jour.
- Un mot de passe ou un dossier changé pendant une panne reste à appliquer, même après un rechargement.
- L'ordre réel des émissions est enregistré : une horloge corrigée ne rend plus une sauvegarde illisible.
- « Annuler la dernière restauration » disparaît dès que l'utilisateur a travaillé après l'import.

**Non essayé** : le partage sur un vrai téléphone, et le sélecteur de dossier de Chrome lui-même, remplacé dans les tests par un dossier privé du navigateur.

**Terminé quand** : tous les tests passent, deux vrais onglets émettent sans doublon ni trou, et une sauvegarde restaurée redonne les mêmes données.
