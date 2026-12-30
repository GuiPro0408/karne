import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { cp, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const demo = async (page: Page, base = '') => { await page.goto(`${base}/`); await page.getByRole('button', { name: 'Try with made-up data' }).click(); await expect(page.getByRole('heading', { name: 'Where things stand' })).toBeVisible(); };

test('accueil : ce qu’on me doit, les retards, les devis sans réponse', async ({ page }) => {
  await demo(page); const main = page.getByRole('main');
  await expect(main).toContainText('Rs\u00a040,048.75'); const retards = main.getByRole('region', { name: 'Overdue' }); await expect(retards).toContainText('Mira Exemple'); await expect(retards).toContainText('28 days late'); await expect(retards).toContainText('22,459.50');
  await expect(main.getByRole('region', { name: 'Coming up' })).toContainText('17,589.25'); const devis = main.getByRole('region', { name: 'Quotes without an answer' }); await expect(devis.getByRole('listitem')).toHaveCount(2); await expect(devis).toContainText('expired, sent 45 days ago');
  await retards.getByRole('link').click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^F-/);
});
test('accueil réel : vide, puis dit que rien n’est sauvegardé', async ({ page }) => {
  await page.goto('/'); await page.getByLabel('Your business name').fill('Atelier'); await page.getByRole('button', { name: 'Start my first quote' }).click(); await expect(page.getByRole('heading', { name: 'New quote' })).toBeVisible(); await page.goto('/#/home');
  await expect(page.getByText('Nothing is overdue.')).toBeVisible(); await expect(page.getByText('Nothing is backed up yet.')).toBeVisible(); await page.getByRole('link', { name: 'Open backup' }).click(); await expect(page.getByRole('heading', { name: 'Backup', exact: true })).toBeVisible();
});
test('iPhone : le message d’installation vient avant la première saisie, puis à l’accueil', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: false })); await page.goto('/');
  await expect(page.getByRole('heading', { name: /On iPhone and iPad, add Karne/ })).toBeVisible(); const [message, champ] = [await page.getByRole('heading', { name: /On iPhone/ }).boundingBox(), await page.getByLabel('Your business name').boundingBox()]; expect(message!.y).toBeLessThan(champ!.y);
  await page.getByLabel('Your business name').fill('A'); await page.getByRole('button', { name: 'Start my first quote' }).click(); await expect(page.getByRole('heading', { name: 'New quote' })).toBeVisible(); await page.goto('/#/home'); await expect(page.getByText('The app on the home screen starts empty.')).toBeVisible();
});
test('nouvel appareil : une sauvegarde se restaure dès le premier écran', async ({ page, browser }) => {
  await page.goto('/'); await page.getByLabel('Your business name').fill('Atelier Déménagé'); await page.getByRole('button', { name: 'Start my first quote' }).click(); await expect(page.getByRole('heading', { name: 'New quote' })).toBeVisible(); await page.goto('/#/backup');
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download the file' }).click()]); const neuf = await (await browser.newContext()).newPage(); await neuf.goto('/'); await neuf.getByRole('button', { name: 'I already have a backup' }).click();
  await neuf.getByLabel('Choose a backup file').setInputFiles(await d.path()); await neuf.getByRole('button', { name: 'Replace my data' }).click(); await expect(neuf.getByRole('heading', { name: 'Where things stand' })).toBeVisible(); await neuf.goto('/#/business'); await expect(neuf.getByLabel('Business name')).toHaveValue('Atelier Déménagé');
});
test('qui a fait Karne : le lien mène à la page de contact, au premier écran, dans la démonstration et dans Plus', async ({ page }) => {
  const lien = (nom: string) => page.getByRole('link', { name: nom }); await page.goto('/'); await expect(page.getByText('Made by Guillaume Juste.')).toBeVisible(); await expect(lien('Want one like this?')).toHaveAttribute('href', 'https://guillaumejuste.com/contact?need=crm');
  await page.getByRole('button', { name: 'Français' }).click(); await expect(lien('Envie d’un outil comme celui-ci ?')).toBeVisible(); await page.getByRole('button', { name: 'English' }).click();
  await demo(page); await expect(lien('Want one like this?')).toBeVisible(); await page.goto('/#/more'); await expect(lien('Want one like this?')).toBeVisible();
});
test('un grand total tient dans sa colonne', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 }); await demo(page); await page.goto('/#/invoices/new/gros'); await page.getByLabel('Client').selectOption({ index: 1 }); await page.getByRole('button', { name: 'Add a line' }).click(); await page.getByLabel('Service or item').fill('X'); await page.getByLabel('Unit price (Rs)').fill('800000000'); await page.getByRole('button', { name: 'Issue', exact: true }).click(); await page.getByRole('button', { name: 'Issue the invoice' }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^F-/); await page.goto('/#/home');
  const b = page.getByText(/^Rs\s920,040,048\.75$/); await expect(b).toBeVisible(); expect(await b.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
});
test('installée sur iPhone, ou non proposée : aucun message', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true })); await page.goto('/'); await expect(page.getByLabel('Your business name')).toBeVisible(); await expect(page.getByText(/home screen/)).toHaveCount(0);
});

const pages = ['home', 'quotes', 'quotes/demo-brouillon', 'quotes/demo-envoye', 'invoices', 'invoices/demo-retard', 'credits/demo-avoir', 'clients', 'services', 'business', 'more', 'backup'];
for (const [nom, taille] of [['ordinateur', { width: 1280, height: 900 }], ['téléphone', { width: 390, height: 844 }]] as const) {
  test(`accessibilité (${nom}) : aucun défaut WCAG A ou AA sur chaque écran`, async ({ page }) => {
    test.setTimeout(60_000); await page.setViewportSize(taille); await page.goto('/'); await expect(page.getByLabel('Your business name')).toBeVisible();
    const defauts: string[] = []; const examiner = async (ou: string) => { const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); defauts.push(...r.violations.flatMap(v => v.nodes.map(n => `${ou} : ${v.id} ${n.target.join(' ')} ${n.failureSummary?.split('\n')[1] ?? ''}`))); };
    await examiner('bienvenue'); await demo(page);
    for (const p of pages) { await page.goto(`/#/${p}`); await page.waitForTimeout(150); await examiner(p); }
    await page.goto('/#/invoices/demo-retard'); for (const b of ['Record a payment', 'Correct with a credit note']) { await page.getByRole('button', { name: b }).click(); await examiner(b); await page.keyboard.press('Escape'); }
    expect(defauts).toEqual([]);
  });
}

test('la politique de sécurité laisse tout marcher et interdit de sortir', async ({ page }) => {
  const refus: string[] = []; page.on('console', m => { if (/Content Security Policy|Refused/.test(m.text())) refus.push(m.text()); });
  await demo(page); for (const p of pages) { await page.goto(`/#/${p}`); await page.waitForTimeout(100); }
  await page.goto('/#/invoices/demo-retard'); await expect(page.getByRole('button', { name: 'Download the PDF' })).toBeVisible(); expect(refus).toEqual([]);
  // Un autre port est un autre site : la demande doit être refusée ici, dans la page comme dans l'ouvrier du PDF.
  let recues = 0; const dehors = createServer((_q, r) => { recues++; r.setHeader('access-control-allow-origin', '*'); r.end('x'); }); await new Promise<void>(ok => dehors.listen(0, 'localhost', ok)); const adresse = `http://localhost:${(dehors.address() as AddressInfo).port}/`;
  const essayer = (a: string) => fetch(a).then(() => 'sorti', () => 'bloqué'); expect(page.workers()).toHaveLength(1);
  expect([await page.evaluate(essayer, adresse), await page.workers()[0]!.evaluate(essayer, adresse), recues]).toEqual(['bloqué', 'bloqué', 0]); dehors.close();
});

test.describe('hors ligne', () => {
  const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
  let serveur: Server; let dossier: string; let base: string; let manquant = ''; let redirige = false; let remplacer: (chemin: string) => string | null = () => null;
  test.beforeEach(async () => {
    dossier = await mkdtemp(join(tmpdir(), 'karne-')); await cp('node_modules/.cache/essai', dossier, { recursive: true }); manquant = ''; redirige = false; remplacer = () => null;
    // Servi dans un sous-dossier : le site ne dépend pas de son adresse.
    serveur = createServer((q, r) => { const chemin = q.url!.split('?')[0]!.replace(/^\/karne/, ''); if (manquant && chemin.includes(manquant)) { r.statusCode = 500; r.end(); return; } if (redirige && chemin === '/index.html') { r.statusCode = 308; r.setHeader('location', '/karne/'); r.end(); return; } const autre = remplacer(chemin); (autre !== null ? Promise.resolve(autre) : readFile(join(dossier, chemin === '/' ? 'index.html' : chemin))).then(c => { r.setHeader('content-type', TYPES[extname(chemin)] ?? (chemin === '/' ? 'text/html' : 'application/octet-stream')); r.setHeader('cache-control', 'no-cache'); r.end(c); }, () => { r.statusCode = 404; r.end(); }); });
    await new Promise<void>(ok => serveur.listen(0, 'localhost', ok)); base = `http://localhost:${(serveur.address() as AddressInfo).port}/karne`;
  });
  test.afterEach(() => { serveur.closeAllConnections(); serveur.close(); });
  const pret = (page: Page) => page.evaluate(async () => { const r = await navigator.serviceWorker.ready; if (r.active!.state !== 'activated') await new Promise(ok => r.active!.addEventListener('statechange', ok, { once: true })); });

  test('après une visite, tout marche sans serveur : ouvrir une facture, faire son PDF, écrire un devis', async ({ page }) => {
    await demo(page, base); await pret(page); serveur.closeAllConnections(); await new Promise(ok => serveur.close(ok));
    await page.goto(`${base}/#/invoices/demo-retard`); await page.reload(); await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^F-/); const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download the PDF' }).click()]); expect(d.suggestedFilename()).toMatch(/\.pdf$/);
    await page.goto(`${base}/#/quotes/demo-brouillon`); await page.getByLabel('Note on the document').fill('sans réseau'); await page.waitForTimeout(800); await page.reload(); await expect(page.getByLabel('Note on the document')).toHaveValue('sans réseau');
  });
  test('téléchargement incomplet : l’application marche en ligne, et réessaie à la visite suivante', async ({ page }) => {
    manquant = 'assets/ouvrier-'; await demo(page, base); await page.waitForTimeout(4000); expect(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active)).toBe(false); await expect(page.getByRole('heading', { name: 'Where things stand' })).toBeVisible();
    manquant = ''; await page.reload(); await pret(page);
  });
  test('hébergeur qui redirige index.html : l’application se rouvre', async ({ page }) => {
    redirige = true; await demo(page, base); await pret(page); await page.reload(); await expect(page.getByRole('heading', { name: 'Where things stand' })).toBeVisible(); serveur.closeAllConnections(); await new Promise(ok => serveur.close(ok)); await page.goto(`${base}/#/quotes`); await page.reload(); await expect(page.getByRole('heading', { name: 'Quotes', exact: true })).toBeVisible();
  });
  test('déploiement à moitié arrivé : une page d’une autre version n’est jamais gardée', async ({ page }) => {
    remplacer = c => (c === '/' ? '<!doctype html><title>x</title><script type="module" src="./assets/index-ANCIEN.js"></script>' : null); await page.goto(`${base}/icon.svg`);
    const etat = await page.evaluate(async b => { const r = await navigator.serviceWorker.register(`${b}/sw.js`); const w = r.installing!; return new Promise(ok => w.addEventListener('statechange', () => ok(w.state))); }, base); expect(etat).toBe('redundant');
  });
  test('deux onglets : après une mise à jour dans l’un, l’autre peut faire un PDF, puis se mettre à jour', async ({ page, context }) => {
    await demo(page, base); await pret(page); await page.reload(); const b = await context.newPage(); await b.goto(`${base}/#/quotes`); await expect(b.getByRole('heading', { name: 'Quotes', exact: true })).toBeVisible();
    const sw = await readFile(join(dossier, 'sw.js'), 'utf8'); await writeFile(join(dossier, 'sw.js'), sw.replace(/'karne-([0-9a-f]+)'/, "'karne-nouvelle'")); await page.reload(); await expect(page.getByText('A new version of Karne is ready.')).toBeVisible({ timeout: 8000 }); await expect(b.getByText('A new version of Karne is ready.')).toBeVisible();
    await page.getByRole('button', { name: 'Update now' }).click(); await expect(page.getByText('A new version of Karne is ready.')).toHaveCount(0); manquant = 'assets/'; await b.goto(`${base}/#/invoices/demo-retard`); await expect(b.getByRole('button', { name: 'Download the PDF' })).toBeVisible(); manquant = '';
    await b.getByRole('button', { name: 'Update now' }).click(); await expect(b.getByText('A new version of Karne is ready.')).toHaveCount(0); await expect(b.getByRole('heading', { level: 1 })).toHaveText(/^F-/);
  });
  test('mise à jour : proposée, jamais imposée, et la saisie en cours est gardée', async ({ page }) => {
    await demo(page, base); await pret(page); await page.reload(); await page.goto(`${base}/#/invoices`); await expect(page.getByText('A new version of Karne is ready.')).toHaveCount(0);
    const sw = await readFile(join(dossier, 'sw.js'), 'utf8'); await writeFile(join(dossier, 'sw.js'), sw.replace(/'karne-([0-9a-f]+)'/, "'karne-nouvelle'"));
    await page.reload(); await expect(page.getByText('A new version of Karne is ready.')).toBeVisible({ timeout: 8000 }); expect(await page.evaluate(() => caches.keys())).toHaveLength(2);
    await page.getByRole('button', { name: 'Update now' }).click(); await expect(page.getByText('A new version of Karne is ready.')).toHaveCount(0); await expect.poll(() => page.evaluate(async () => (await caches.keys()).at(-1))).toBe('karne-nouvelle'); await expect(page.getByRole('heading', { name: 'Invoices', exact: true })).toBeVisible();
  });
});
