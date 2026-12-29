// Refait les captures et les PDF de docs/portfolio à partir de la démonstration. Lancer `npm run build` avant.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';

const SORTIE = 'docs/portfolio';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const serveur = createServer((q, r) => {
  const chemin = q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0];
  readFile(join('dist', chemin)).then(c => { r.setHeader('content-type', TYPES[extname(chemin)] ?? 'application/octet-stream'); r.end(c); }, () => { r.statusCode = 404; r.end(); });
});
await new Promise(ok => serveur.listen(0, 'localhost', ok));
const adresse = `http://localhost:${serveur.address().port}/`;
const navigateur = await chromium.launch({ channel: 'chrome' });

async function ouvrir(options) {
  const page = await (await navigateur.newContext(options)).newPage();
  await page.goto(adresse);
  await page.getByRole('button', { name: 'Try with made-up data' }).click();
  await page.getByRole('heading', { name: 'Where things stand' }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const aller = async (page, chemin) => { await page.goto(`${adresse}#/${chemin}`); await page.waitForTimeout(400); };
const photo = async (page, nom) => { await page.mouse.move(0, 0); await page.screenshot({ path: `${SORTIE}/${nom}.png` }); };
async function pdf(page, chemin, nom) {
  await aller(page, chemin);
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download the PDF' }).click()]);
  await d.saveAs(`${SORTIE}/${nom}.pdf`);
}
/** Le devis en cours de saisie, avec quelques lignes. */
async function saisir(page) {
  await aller(page, 'quotes/demo-brouillon');
  for (const [nom, q] of [['Worktop, fitted', '3.2'], ['Soft-close hinges', '12']]) { await page.getByRole('button', { name: `+ ${nom}` }).click(); await page.getByLabel('Quantity').fill(q); await page.getByRole('button', { name: 'Done' }).click(); }
  await page.getByRole('button', { name: /Interior door, fitted 3/ }).click();
  await page.waitForTimeout(700);
  await page.evaluate(() => { document.querySelector('h1').closest('div').scrollTop = 0; window.scrollTo(0, 0); });
}
/** Le devis se détache, la facture apparaît : l'animation est arrêtée à mi-chemin. */
async function moment(page, nom) {
  await aller(page, 'quotes/demo-envoye');
  await page.getByRole('button', { name: 'Accepted: make the invoice' }).click();
  await page.getByRole('button', { name: 'Issue the invoice' }).click();
  await page.locator('[data-moment]').waitFor();
  await page.waitForTimeout(150);
  await page.evaluate(() => document.getAnimations().forEach(a => { a.pause(); a.currentTime = 1010; }));
  await photo(page, nom);
}

const ordinateur = await ouvrir({ viewport: { width: 1200, height: 825 }, deviceScaleFactor: 2 });
await photo(ordinateur, 'ordinateur-accueil');
await pdf(ordinateur, 'quotes/demo-envoye', 'exemple-devis');
await saisir(ordinateur); await photo(ordinateur, 'ordinateur-devis');
await aller(ordinateur, 'invoices/demo-retard'); await ordinateur.getByRole('button', { name: 'Download the PDF' }).waitFor(); await photo(ordinateur, 'ordinateur-facture');
await pdf(ordinateur, 'invoices/demo-retard', 'exemple-facture');
await moment(ordinateur, 'ordinateur-moment');

const telephone = await ouvrir({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 2.25, isMobile: true, hasTouch: true });
await photo(telephone, 'telephone-accueil');
await saisir(telephone); await photo(telephone, 'telephone-devis');
await aller(telephone, 'invoices/demo-retard'); await telephone.getByRole('button', { name: 'Record a payment' }).click(); await telephone.waitForTimeout(300); await photo(telephone, 'telephone-paiement');
await moment(telephone, 'telephone-moment');

const planche = await (await navigateur.newContext({ viewport: { width: 1200, height: 825 }, deviceScaleFactor: 2 })).newPage();
const images = await Promise.all(['accueil', 'devis', 'moment'].map(async n => (await readFile(`${SORTIE}/telephone-${n}.png`)).toString('base64')));
await planche.setContent(`<style>*{margin:0}body{height:825px;display:flex;justify-content:center;align-items:center;gap:40px;background:#651b2b}img{box-sizing:content-box;height:660px;width:330px;border:7px solid #231c1d;border-radius:30px}</style>${images.map(i => `<img src="data:image/png;base64,${i}">`).join('')}`);
await planche.waitForTimeout(300);
await planche.screenshot({ path: `${SORTIE}/telephones.png` });
await navigateur.close();
serveur.close();
