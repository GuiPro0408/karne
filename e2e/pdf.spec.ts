import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const demo = async (page: Page, chemin = 'quotes/demo-envoye') => { await page.goto('/'); await page.getByRole('button', { name: 'Try with made-up data' }).click(); await expect(page.getByRole('heading', { name: 'Where things stand' })).toBeVisible(); await page.goto(`/#/${chemin}`); };
const partage = (page: Page, issue: 'ok' | 'AbortError' | 'NotAllowedError') => page.addInitScript(i => {
  Object.defineProperty(navigator, 'canShare', { value: () => true });
  Object.defineProperty(navigator, 'share', { value: async ({ files }: { files: File[] }) => { Object.assign(window, { partage: { nom: files[0]!.name, type: files[0]!.type, taille: files[0]!.size, geste: navigator.userActivation.isActive } }); if (i !== 'ok') throw new DOMException('x', i); } });
}, issue);
async function lire(chemin: string) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await getDocument({ data: new Uint8Array(await readFile(chemin)), verbosity: 0 }).promise;
  const { items } = await (await pdf.getPage(1)).getTextContent(); return { pages: pdf.numPages, texte: items.map(i => ('str' in i ? i.str : '')).join(' ').replace(/\s+/g, ' ') };
}

test('le PDF téléchargé dit la même chose que l’écran, et le moteur ne se charge qu’à ce moment', async ({ page }) => {
  const js: string[] = []; const dehors: string[] = []; page.on('request', r => { if (r.url().endsWith('.js')) js.push(r.url()); if (!/^(http:\/\/localhost:5191|data:|blob:)/.test(r.url())) dehors.push(r.url()); });
  await demo(page, 'quotes'); const avant = js.length; await page.goto('/#/quotes/demo-envoye');
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download the PDF' }).click()]);
  expect(js.length).toBeGreaterThan(avant); expect(dehors).toEqual([]); expect(d.suggestedFilename()).toMatch(/^D-\d{4}-\d{3}-pension-lakaz-lapli\.pdf$/);
  const { pages, texte } = await lire(await d.path()); expect(pages).toBe(1);
  for (const cellule of await page.getByRole('article').getByRole('cell').allInnerTexts()) expect(texte).toContain(cellule.replace(/\s+/g, ' ').trim());
  for (const t of ['48,633.73', '6,343.53', 'DEMONSTRATION', 'Work starts ten days after approval.']) expect(texte).toContain(t);
});

test('partage : le fichier part avec le geste de l’utilisateur, sans promettre qu’il est arrivé', async ({ page }) => {
  await partage(page, 'ok'); await demo(page); await page.getByRole('button', { name: 'Share the PDF' }).click(); await expect(page.getByText('cannot know whether it was delivered')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { partage: object }).partage)).toMatchObject({ type: 'application/pdf', geste: true });
});
test('partage refermé : le devis garde son numéro et rien n’est annoncé parti', async ({ page }) => {
  await partage(page, 'AbortError'); await demo(page); await page.getByRole('button', { name: 'Share the PDF' }).click(); await expect(page.getByText('Nothing was shared.')).toBeVisible(); await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^D-/);
});
test('partage refusé : propose le téléchargement', async ({ page }) => {
  await partage(page, 'NotAllowedError'); await demo(page); await page.getByRole('button', { name: 'Share the PDF' }).click(); await expect(page.getByRole('alert')).toContainText('Download the PDF instead'); await expect(page.getByRole('button', { name: 'Download the PDF' })).toBeEnabled();
});
test('moteur impossible à charger : le dit, puis réessaie', async ({ page }) => {
  await demo(page, 'quotes'); await page.context().route(/WorkSans-Regular.*ttf/, r => r.abort()); await page.goto('/#/quotes/demo-envoye');
  await expect(page.getByRole('alert')).toContainText('could not be prepared'); await page.context().unroute(/WorkSans-Regular.*ttf/); await page.getByRole('button', { name: 'Try again' }).click(); await expect(page.getByRole('button', { name: 'Download the PDF' })).toBeVisible();
});
test('moteur coupé en route : même message, même remède', async ({ page }) => {
  await demo(page, 'quotes'); await page.context().route(/assets\/ouvrier-.*js/, r => r.abort()); await page.goto('/#/quotes/demo-envoye');
  await expect(page.getByRole('alert')).toContainText('could not be prepared'); await page.context().unroute(/assets\/ouvrier-.*js/); await page.getByRole('button', { name: 'Try again' }).click(); await expect(page.getByRole('button', { name: 'Download the PDF' })).toBeVisible();
});
test('caractère que la police ne connaît pas : signalé', async ({ page }) => {
  await demo(page, 'quotes/demo-brouillon'); await page.getByLabel('Note on the document').fill('Merci 🌶'); await page.getByRole('button', { name: 'Send', exact: true }).click(); await page.getByRole('button', { name: 'Give it its number' }).click();
  await expect(page.getByText(/leaves out characters .*🌶/)).toBeVisible();
});
test('un nom de client impossible à imprimer se dit avant d’attribuer le numéro', async ({ page }) => {
  await demo(page, 'quotes/demo-brouillon'); await page.getByRole('button', { name: 'New client' }).click(); await page.getByLabel('Name', { exact: true }).fill('中文'); await page.getByRole('button', { name: 'Save', exact: true }).click(); await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Send', exact: true }).click(); await expect(page.getByRole('dialog')).toContainText('Write it in Latin letters'); await expect(page.getByRole('button', { name: 'Give it its number' })).toHaveCount(0);
});
