import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

/** Le sélecteur de dossier ne se pilote pas : un vrai dossier privé du navigateur prend sa place. */
const avecDossier = (page: Page) => page.addInitScript(() => {
  Object.assign(window, { showDirectoryPicker: async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Backups', { create: true }) });
});
const ouvrir = async (page: Page) => { await page.goto('/essai.html'); await expect(page.getByRole('heading', { name: 'Backup', exact: true })).toBeVisible(); };
const emettre = async (page: Page, total: number) => { await page.getByRole('button', { name: 'Issue an invoice' }).click(); await expect(page.getByRole('heading', { name: new RegExp(`^${total} invoices? issued`) })).toBeVisible(); };
const numeros = (page: Page) => page.locator('ol b').allInnerTexts();
const telechargement = async (page: Page, bouton: string | RegExp) => { const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: bouton }).click()]); return { nom: d.suggestedFilename(), chemin: await d.path() }; };
const fichiersDuDossier = (page: Page) => page.evaluate(async () => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Backups'); const r: Record<string, string> = {};
  for await (const [nom, f] of (d as unknown as { entries(): AsyncIterable<[string, FileSystemFileHandle]> }).entries()) r[nom] = await (await f.getFile()).text();
  return r;
});

test('deux vrais onglets émettent ensemble sans doublon ni trou', async ({ context }) => {
  const [a, b] = [await context.newPage(), await context.newPage()];
  await ouvrir(a); await ouvrir(b);
  await Promise.all([a, b].flatMap(p => [p.getByRole('button', { name: 'Issue 10 at once' }).click()]));
  for (const p of [a, b]) {
    await expect(p.getByRole('heading', { name: '20 invoices issued' })).toBeVisible();
    const rangs = (await numeros(p)).map(n => Number(n.split('-')[2])).sort((x, y) => x - y);
    expect(rangs).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  }
});

test('dossier : sauvegarde vérifiée, suivie après rechargement, puis accès perdu et redonné', async ({ page }) => {
  await avecDossier(page); await ouvrir(page); await emettre(page, 1);
  await expect(page.getByText('No backup', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Choose a folder' }).click();
  await expect(page.getByText('Up to date', { exact: true })).toBeVisible();
  await emettre(page, 2); await expect(page.getByText('Not up to date', { exact: true })).toBeVisible(); await expect(page.getByText('Up to date', { exact: true })).toBeVisible({ timeout: 8000 });
  const fichiers = Object.entries(await fichiersDuDossier(page));
  expect(fichiers).toHaveLength(1); expect(fichiers[0]![0]).toMatch(/^karne-[0-9a-f]{8}-\d{4}-\d\d-\d\d\.txt$/); expect(fichiers[0]![1]).toContain('-002');
  // La poignée du dossier survit au rechargement, l'autorisation non.
  await page.addInitScript(() => { let etat = 'prompt'; Object.assign(FileSystemHandle.prototype, { queryPermission: async () => etat, requestPermission: async () => (etat = 'granted') }); });
  await page.reload();
  await expect(page.getByText('Access lost')).toBeVisible(); await expect(page.getByRole('alert')).toContainText('no longer has access');
  await emettre(page, 3); await page.getByRole('button', { name: 'Give access again' }).click();
  await expect(page.getByText('Up to date', { exact: true })).toBeVisible();
});

test('fermer l’onglet pendant une écriture laisse un fichier entier', async ({ context }) => {
  const page = await context.newPage(); await avecDossier(page);
  await ouvrir(page); await emettre(page, 1); await page.getByRole('button', { name: 'Choose a folder' }).click(); await expect(page.getByText('Up to date', { exact: true })).toBeVisible();
  const [nom, avant] = Object.entries(await fichiersDuDossier(page))[0]!;
  // L'épreuve passe ; l'onglet disparaît pendant l'écriture du fichier du jour.
  await page.evaluate(() => { const vrai = FileSystemWritableFileStream.prototype.close; let fois = 0; Object.assign(FileSystemWritableFileStream.prototype, { close(this: FileSystemWritableFileStream) { if (fois++ === 0) return vrai.call(this); Object.assign(window, { bloque: true }); return new Promise(() => undefined); } }); });
  await page.getByRole('button', { name: 'Issue an invoice' }).click(); await page.waitForFunction(() => (window as unknown as { bloque?: boolean }).bloque === true); await page.close();
  const autre = await context.newPage(); await ouvrir(autre);
  expect((await fichiersDuDossier(autre))[nom]).toBe(avant);
});

test('téléchargement, perte de tout, restauration, numéros suivants, annulation', async ({ page, browser }) => {
  await ouvrir(page); await emettre(page, 1); await emettre(page, 2);
  const f = await telechargement(page, 'Download the file');
  await expect(page.getByText(/File prepared on .+ cannot know whether you kept it/)).toBeVisible();
  await expect(page.getByText('No backup', { exact: true })).toBeVisible();
  const neuf = await (await browser.newContext()).newPage(); await ouvrir(neuf); await emettre(neuf, 1);
  await neuf.getByLabel('Choose a backup file').setInputFiles(f.chemin);
  await expect(neuf.getByRole('row', { name: /^Invoices 1 2$/ })).toBeVisible();
  await neuf.getByLabel('Last invoice').fill('12'); await neuf.getByRole('button', { name: 'Replace my data' }).click(); await expect(neuf.getByText(/Write it like F-/)).toBeVisible();
  const annee = (await numeros(neuf))[0]!.split('-')[1]!;
  await neuf.getByLabel('Last invoice').fill(`f-${annee}-007`); await neuf.getByRole('button', { name: 'Replace my data' }).click();
  await expect(neuf.getByText('Backup restored.')).toBeVisible(); await expect(neuf.getByRole('heading', { name: '2 invoices issued' })).toBeVisible();
  await neuf.getByRole('button', { name: 'Undo the last restore' }).click(); await expect(neuf.getByRole('heading', { name: '1 invoice issued' })).toBeVisible();
  await neuf.getByLabel('Choose a backup file').setInputFiles(f.chemin); await neuf.getByLabel('Last invoice').fill(`F-${annee}-007`); await neuf.getByRole('button', { name: 'Replace my data' }).click();
  await expect(neuf.getByRole('heading', { name: '2 invoices issued' })).toBeVisible(); await emettre(neuf, 3); expect((await numeros(neuf))[0]).toBe(`F-${annee}-008`);
  await expect(neuf.getByRole('button', { name: 'Undo the last restore' })).toHaveCount(0);
});

test('fichier abîmé ou étranger : refusé, rien ne change', async ({ page }) => {
  await ouvrir(page); await emettre(page, 1);
  const f = await telechargement(page, 'Download a damaged backup'); const champ = page.getByLabel('Choose a backup file');
  await champ.setInputFiles(f.chemin); await expect(page.getByText(/This backup file is damaged/)).toBeVisible();
  await champ.setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('bonjour') }); await expect(page.getByText(/not a Karne backup/)).toBeVisible();
  await expect(page.getByRole('heading', { name: '1 invoice issued' })).toBeVisible();
});

test('mot de passe : fichier illisible, faux mot refusé, bon mot accepté', async ({ page }) => {
  await ouvrir(page); await emettre(page, 1);
  await page.getByRole('button', { name: 'Set a password' }).click();
  await page.getByLabel(/^Password, at least/).fill('court'); await page.getByRole('button', { name: 'Encrypt my backups' }).click(); await expect(page.getByText('Use at least 8 characters.')).toBeVisible();
  await page.getByLabel(/^Password, at least/).fill('demo-mot-de-passe'); await page.getByLabel('Same password again').fill('demo-mot-de-passe'); await page.getByRole('button', { name: 'Encrypt my backups' }).click();
  await expect(page.getByText('New backup files are encrypted')).toBeVisible(); await page.reload(); await expect(page.getByText('New backup files are encrypted')).toBeVisible();
  const f = await telechargement(page, 'Download the file'); expect(await readFile(f.chemin, 'utf8')).not.toContain('Zetwal');
  await page.getByLabel('Choose a backup file').setInputFiles(f.chemin);
  const mot = page.getByLabel('Password of this file'); await mot.fill('mauvais'); await mot.press('Enter'); await expect(page.getByText('That password does not open this file.')).toBeVisible();
  await mot.fill('demo-mot-de-passe'); await mot.press('Enter'); await expect(page.getByRole('button', { name: 'Replace my data' })).toBeVisible();
});

test('changer de mot de passe refait le fichier à télécharger ; annuler ne met pas de mot de passe', async ({ page }) => {
  await ouvrir(page); await emettre(page, 1);
  const poser = async (bouton: string, mot: string) => { await page.getByRole('button', { name: bouton }).click(); await page.getByLabel(/^Password, at least/).fill(mot); await page.getByLabel('Same password again').fill(mot); };
  await poser('Set a password', 'abandonne-1'); await page.getByRole('button', { name: 'Cancel' }).click(); await expect(page.getByText('can be read by anyone')).toBeVisible();
  await poser('Set a password', 'ancien-mot-1'); await page.getByRole('button', { name: 'Encrypt my backups' }).click(); await expect(page.getByRole('button', { name: 'Change the password' })).toBeVisible();
  await poser('Change the password', 'nouveau-mot-2'); await page.getByRole('button', { name: 'Encrypt my backups' }).click(); await expect(page.getByRole('button', { name: 'Change the password' })).toBeVisible();
  const f = await telechargement(page, 'Download the file'); await page.getByLabel('Choose a backup file').setInputFiles(f.chemin);
  const mot = page.getByLabel('Password of this file'); await mot.fill('ancien-mot-1'); await mot.press('Enter'); await expect(page.getByText('That password does not open this file.')).toBeVisible();
  await mot.fill('nouveau-mot-2'); await mot.press('Enter'); await expect(page.getByRole('button', { name: 'Replace my data' })).toBeVisible();
});

test('une facture émise résiste, et aucune requête ne sort', async ({ page }) => {
  const dehors: string[] = []; const erreurs: string[] = [];
  page.on('request', r => { if (!/^(http:\/\/localhost:5191|data:|blob:)/.test(r.url())) dehors.push(r.url()); }); page.on('pageerror', e => erreurs.push(e.message));
  await ouvrir(page); await emettre(page, 1); await page.getByRole('button', { name: 'Try to change an issued invoice' }).click();
  await expect(page.getByText('Refused: an issued invoice cannot be changed.')).toBeVisible(); expect([dehors, erreurs]).toEqual([[], []]);
});

test('anglais par défaut, français au choix et retenu', async ({ page }) => {
  await ouvrir(page); expect(await page.locator('html').getAttribute('lang')).toBe('en');
  await page.getByRole('button', { name: 'Français' }).click(); await page.reload();
  await expect(page.getByRole('heading', { name: 'Sauvegarde', exact: true })).toBeVisible(); expect(await page.locator('html').getAttribute('lang')).toBe('fr');
});
