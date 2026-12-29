import { expect, test } from 'vitest';
import { DONNEES_EXEMPLE } from '../domaine/exemple-donnees';
import { lireFichier } from './fichier';

// Fichiers écrits une fois par la version 1 et jamais regénérés : toute version future doit les relire.
const TEMOINS = import.meta.glob<string>('./temoins/*.txt', { query: '?raw', import: 'default', eager: true });

test('les deux témoins sont là', () => expect(Object.keys(TEMOINS)).toEqual(['./temoins/v1-chiffre.txt', './temoins/v1.txt']));
test.each(Object.entries(TEMOINS))('%s se relit toujours', async (_, texte) =>
  expect((await lireFichier(texte, 'temoin-demo')).donnees).toEqual(DONNEES_EXEMPLE));
