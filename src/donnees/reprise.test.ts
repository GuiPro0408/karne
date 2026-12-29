import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { nouveauDevis } from '../domaine/devis';
import { nouvelleFacture } from '../domaine/factures';
import { CLIENT_EXEMPLE, ENTREPRISE_EXEMPLE } from '../domaine/exemple-donnees';
import type { Devis } from '../domaine/modele';
import { ouvrirDepot, type Depot } from './depot';
import { noterReprise, oublierReprise, rejouerReprises } from './reprise';

class FauxStockage implements Storage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); } getItem(k: string) { return this.m.get(k) ?? null; } key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); } setItem(k: string, v: string) { this.m.set(k, v); }
}
let n = 0; let depot: Depot; let s: FauxStockage;
const E = { ...ENTREPRISE_EXEMPLE, logo: null };
const d = (note: string): Devis => ({ ...nouveauDevis('d1', E, '2027-01-04'), clientId: 'c1', note });
const notes = async () => (await depot.lire()).donnees.devis.map(x => x.note);
beforeEach(async () => { s = new FauxStockage(); depot = await ouvrirDepot(`reprise-${++n}`); await depot.enregistrerEntreprise(E); await depot.enregistrerClient(CLIENT_EXEMPLE); });
afterEach(() => depot.fermer());

test('un devis jamais enregistré revient', async () => { noterReprise(s, 'karne', 'devis', 'd1', d('fin'), null); await rejouerReprises(s, 'karne', depot); expect([await notes(), s.length]).toEqual([['fin'], 0]); });
test('une suite tapée après le dernier enregistrement revient', async () => {
  await depot.enregistrerBrouillon('devis', d('déb')); noterReprise(s, 'karne', 'devis', 'd1', d('début'), JSON.stringify(d('déb'))); await rejouerReprises(s, 'karne', depot); expect(await notes()).toEqual(['début']);
});
test('n’écrase pas ce qu’un autre onglet a enregistré depuis', async () => {
  await depot.enregistrerBrouillon('devis', d('autre')); noterReprise(s, 'karne', 'devis', 'd1', d('vieux'), JSON.stringify(d('déb'))); await rejouerReprises(s, 'karne', depot); expect([await notes(), s.length]).toEqual([['autre'], 0]);
});
test('ne touche pas à un devis envoyé entre-temps, ni à une autre base', async () => {
  await depot.enregistrerBrouillon('devis', d('envoyé')); noterReprise(s, 'karne', 'devis', 'd1', d('trop tard'), JSON.stringify(d('envoyé'))); noterReprise(s, 'karne-demo', 'devis', 'd2', d('démo'), null);
  await depot.enregistrerBrouillon('devis', { ...d('envoyé'), lignes: [{ designation: 'x', quantite: 1000, unite: '', prixUnitaire: 1, soumiseTva: true }] }); await depot.emettre('devis', 'd1', '2027-01-04');
  await rejouerReprises(s, 'karne', depot); expect([await notes(), s.length]).toEqual([['envoyé'], 1]);
});
test('l’entreprise aussi ; un contenu illisible est oublié sans bruit ; oublier efface', async () => {
  noterReprise(s, 'karne', 'entreprise', '', { ...E, nom: 'Nouveau' }, JSON.stringify(E)); s.setItem('karne-reprise:karne:devis:zz', '{');
  await rejouerReprises(s, 'karne', depot); expect([(await depot.lire()).donnees.entreprise?.nom, s.length]).toEqual(['Nouveau', 0]);
  noterReprise(s, 'karne', 'devis', 'd1', d('x'), null); oublierReprise(s, 'karne', 'devis', 'd1'); expect(s.length).toBe(0);
});
test('l’entreprise revient même si son nouveau logo n’a pas eu le temps d’être enregistré', async () => {
  noterReprise(s, 'karne', 'entreprise', '', { ...E, nom: 'Nouveau', logo: 'perdu' }, JSON.stringify(E)); await rejouerReprises(s, 'karne', depot);
  expect((await depot.lire()).donnees.entreprise).toEqual({ ...E, nom: 'Nouveau' });
});
test('une facture en brouillon revient aussi', async () => {
  const f = nouvelleFacture('f1', E, '2027-01-04'); noterReprise(s, 'karne', 'factures', 'f1', { ...f, note: 'fin' }, null); await rejouerReprises(s, 'karne', depot); expect((await depot.lire()).donnees.factures.map(x => x.note)).toEqual(['fin']);
});
