# Étape 6 : accueil et finitions

**But** : l'accueil dit ce qu'on doit à l'artisan, l'application s'installe et marche sans connexion, et le projet est prêt à être montré.

**Conception** : [conception.md](conception.md), sections 7, 8, 11 et 12. **Exécution** : tests d'abord, un seul commit.

**Contraintes** : rien en ligne ; des listes, ni cartes ni graphiques ; aucune requête vers un autre site ; Lighthouse téléphone à 95 ou plus ; seulement des faits vrais dans le dossier du portfolio.

| Fichier | Rôle |
|---|---|
| `domaine/accueil.ts` | Ce qu'on me doit, ce qui est en retard, les devis sans réponse |
| `ecrans/Accueil.tsx` | L'accueil |
| `ecrans/Installer.tsx` | Installation, et message pour iPhone avant la première saisie |
| `hors-ligne/` | Service worker, liste des fichiers, mise à jour choisie par l'utilisateur |
| `public/` | Icônes et manifeste |
| `docs/portfolio/` | Captures, exemples de PDF et texte |

**Cas oubliés par la conception, ajoutés aux tests**

1. Facture trop payée après un avoir : à rembourser, jamais retirée de ce qu'on me doit.
2. Première visite coupée avant la fin du téléchargement : l'application reste utilisable en ligne et réessaie plus tard.
3. Mise à jour prête pendant une saisie : rien ne se recharge sans l'accord de l'utilisateur.
4. Ouverture hors ligne directement sur une facture : elle s'affiche, et son PDF se fabrique.

**Ajouté après une relecture indépendante**

- Une page d'une autre version, reçue pendant un déploiement, n'est jamais gardée hors ligne.
- Un hébergeur qui redirige `index.html` ne bloque plus la réouverture.
- Le PDF se fabrique dans un fil séparé, soumis à la même politique de sécurité que la page.
- Une sauvegarde se restaure dès le premier écran, pour un nouveau téléphone.

**Mesures**, sur la version construite, réglage téléphone, Lighthouse 13.9.1, le 29 décembre 2026 : bienvenue 99, accueil 100, facture 100 en performance ; 100 en accessibilité, bonnes pratiques et référencement. Les deux derniers écrans sont mesurés à la deuxième visite, fichiers déjà gardés hors ligne.

**Non essayé** : l'installation, le partage et le clavier sur un vrai téléphone ; Safari et Firefox.
