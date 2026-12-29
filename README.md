# Karne

Devis et factures pour les indépendants et artisans mauriciens. Tout reste dans le navigateur : ni compte, ni serveur, ni mesure d'audience.

**En construction.** Les étapes 1 à 3 sont faites : règles d'argent et de documents, enregistrement et sauvegarde, puis entreprise, clients, prestations et devis avec le document en direct. Le PDF et le partage arrivent à l'étape 4, les factures à l'étape 5. Une démonstration avec des données inventées s'ouvre depuis le premier écran, dans une base à part.

Interface et documents en anglais par défaut, français au choix.

```bash
npm install
npm run dev     # http://localhost:5190
npm test               # règles et données
npm run test:chrome    # parcours dans Google Chrome, avec deux onglets
npm run build
```

- [Conception](docs/conception.md), avec les sources officielles consultées et ce qui n'a pas pu être confirmé
- [Étape 1](docs/etape-1.md), [étape 2](docs/etape-2.md), [étape 3](docs/etape-3.md)

Karne aide à préparer des documents. Il ne garantit pas leur conformité et ne transmet rien à la MRA.

Police Work Sans, licence SIL OFL ([texte](src/polices/WorkSans-OFL.txt)).
