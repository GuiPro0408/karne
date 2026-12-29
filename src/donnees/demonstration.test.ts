import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { etatDevis, etatFacture } from '../domaine/etats';
import { controlerDonnees } from '../domaine/sauvegarde';
import { remplirDemonstration } from './demonstration';
import { ouvrirDepot } from './depot';

test.each(['en', 'fr'] as const)('la démonstration (%s) est cohérente, variée et sans vrai numéro', async langue => {
  const depot = await ouvrirDepot(`demo-${langue}`); await remplirDemonstration(depot, langue, '2027-01-04');
  const { donnees } = await depot.lire(); controlerDonnees(donnees);
  expect(new Set(donnees.devis.map(d => etatDevis(d, '2027-01-04')))).toEqual(new Set(['brouillon', 'envoye', 'expire', 'refuse', 'accepte']));
  const etat = (id: string) => { const f = donnees.factures.find(x => x.id === id)!; return etatFacture({ emise: true, echeance: f.echeance, total: f.emission!.totaux.total, avoirs: donnees.avoirs.filter(a => a.factureId === id).map(a => a.emission!.totaux.total), mouvements: donnees.mouvements.filter(m => m.factureId === id) }, '2027-01-04').etat; };
  expect(['demo-retard', 'demo-payee', 'demo-emise'].map(etat)).toEqual(['en_retard', 'payee', 'emise']);
  for (const x of [donnees.entreprise!, ...donnees.clients]) expect(x.brn === '' || x.brn.startsWith('DEMO-')).toBe(true);
  expect(JSON.stringify([donnees.entreprise, donnees.clients])).not.toMatch(/[1-9]\d{6}/);
  // Rejouée par un deuxième onglet : rien en double.
  await remplirDemonstration(depot, langue, '2027-01-04'); expect((await depot.lire()).donnees).toEqual(donnees);
  depot.fermer();
});
