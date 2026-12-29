import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const demo = async (page: Page, chemin: string) => { await page.goto('/'); await page.getByRole('button', { name: 'Try with made-up data' }).click(); await expect(page.getByRole('heading', { name: 'Quotes', exact: true })).toBeVisible(); await page.goto(`/#/${chemin}`); };
const titre = (page: Page) => page.getByRole('heading', { level: 1 });
const valeur = (page: Page, nom: string) => page.locator('main dl > div').filter({ has: page.getByText(nom, { exact: true }) }).locator('dd').first();
const accepter = async (page: Page) => { await page.getByRole('button', { name: 'Accepted: make the invoice' }).click(); await expect(page.getByRole('dialog')).toContainText('can no longer be changed or deleted'); };
const emettre = async (page: Page) => { await accepter(page); await page.getByRole('button', { name: 'Issue the invoice' }).click(); await expect(titre(page)).toHaveText(/^F-\d{4}-\d{3}$/); };
async function lire(page: Page) {
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download the PDF' }).click()]); const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await getDocument({ data: new Uint8Array(await readFile(await d.path())), verbosity: 0 }).promise; const { items } = await (await pdf.getPage(1)).getTextContent();
  return { nom: d.suggestedFilename(), texte: items.map(i => ('str' in i ? i.str : '')).join(' ').replace(/\s+/g, ' ') };
}

test('devis accepté : facture émise sous les yeux, liée, avec son PDF', async ({ page }) => {
  const erreurs: string[] = []; page.on('pageerror', e => erreurs.push(e.message));
  await demo(page, 'quotes/demo-envoye'); const devis = await titre(page).innerText(); await emettre(page);
  await expect(page.locator('[data-moment]')).toBeVisible(); await expect(page.locator('[data-moment]')).toHaveCount(0, { timeout: 2500 });
  await expect(page.getByRole('article')).toContainText('VAT INVOICE'); await expect(page.getByRole('article')).toContainText(`quote ${devis}`); await expect(valeur(page, 'Left to pay')).toHaveText('48,633.73');
  const { nom, texte } = await lire(page); expect(nom).toMatch(/^F-/); for (const t of ['Invoice', 'VAT INVOICE', 'Accepted', `quote ${devis}`, '48,633.73', 'Deposit due on order 30%:']) expect(texte).toContain(t);
  await page.getByRole('link', { name: `From quote ${devis}` }).click(); await expect(page.getByText('Accepted', { exact: true }).first()).toBeVisible(); await expect(page.getByRole('button', { name: /make the invoice/i })).toHaveCount(0); expect(erreurs).toEqual([]);
});
test('le moment ne se rejoue pas, et n’existe pas si les animations sont réduites', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await demo(page, 'quotes/demo-envoye'); await emettre(page); expect(await page.locator('[data-moment]').count()).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.reload(); await expect(titre(page)).toHaveText(/^F-/); expect(await page.locator('[data-moment]').count()).toBe(0);
});
test('garder en brouillon, modifier, puis émettre ; brouillon supprimé, le devis se refacture', async ({ page }) => {
  await demo(page, 'quotes/demo-envoye'); await accepter(page); await page.getByRole('button', { name: 'Keep as a draft' }).click(); await expect(titre(page)).toHaveText('New invoice'); await expect(page.getByText(/^From quote D-/)).toBeVisible();
  await page.getByRole('button', { name: 'Delete this draft' }).click(); await page.getByRole('button', { name: 'Delete', exact: true }).click(); await expect(titre(page)).toHaveText('Invoices'); await page.goto('/#/quotes/demo-envoye'); await expect(page.getByText('Accepted', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Make the invoice' }).click(); await page.getByRole('button', { name: 'Keep as a draft' }).click(); await page.getByLabel('Note on the document').fill('Merci'); await page.getByRole('button', { name: 'Issue', exact: true }).click(); await page.getByRole('button', { name: 'Issue the invoice' }).click();
  await expect(titre(page)).toHaveText(/^F-/); await expect(page.getByRole('article')).toContainText('Merci');
});
test('paiements partiels, excès refusé, annulation barrée, solde', async ({ page }) => {
  await demo(page, 'quotes/demo-envoye'); await emettre(page);
  await page.getByRole('button', { name: 'Record a payment' }).click(); await expect(page.getByLabel('Amount (Rs)')).toBeFocused(); await page.getByRole('button', { name: /^The deposit/ }).click(); await page.getByRole('button', { name: 'Record', exact: true }).click();
  await expect(valeur(page, 'Left to pay')).toHaveText('34,043.61'); await expect(page.getByText('Partly paid')).toBeVisible();
  await page.getByRole('button', { name: 'Record a payment' }).click(); await page.getByLabel('Amount (Rs)').fill('34043.62'); await page.getByRole('button', { name: 'Record', exact: true }).click(); await expect(page.getByRole('dialog')).toContainText('more than what is left to pay'); await page.getByLabel('Amount (Rs)').fill('34043.61'); await page.getByRole('button', { name: 'Record', exact: true }).click();
  await expect(page.getByText('Paid', { exact: true }).first()).toBeVisible(); await expect(page.getByRole('button', { name: 'Record a payment' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancel this payment 34,043.61' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Cancel this payment' }).click(); await expect(valeur(page, 'Left to pay')).toHaveText('34,043.61'); await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
});
test('un montant illisible n’enregistre rien : ni paiement, ni avoir, ni envoi', async ({ page }) => {
  await demo(page, 'invoices/demo-emise'); const reste = await valeur(page, 'Left to pay').innerText();
  await page.getByRole('button', { name: 'Record a payment' }).click(); await page.getByLabel('Amount (Rs)').fill('12.345.6'); await page.getByRole('button', { name: 'Record', exact: true }).click(); await expect(page.getByRole('dialog')).toContainText('Not a number Karne understands'); await page.waitForTimeout(300); await expect(page.getByRole('dialog')).toBeVisible(); await page.getByRole('button', { name: 'Cancel', exact: true }).click(); await expect(valeur(page, 'Left to pay')).toHaveText(reste);
  await page.getByRole('button', { name: 'Correct with a credit note' }).click(); const q = page.getByLabel('Quantity, Worktop, fitted'); await q.fill('1'); await q.fill('1x'); await page.getByRole('button', { name: 'Issue the credit note' }).click(); await page.waitForTimeout(300); await expect(titre(page)).toHaveText(/^F-/);
  await page.goto('/#/quotes/demo-brouillon'); await page.getByRole('button', { name: /Interior door/ }).first().click(); await page.getByLabel('Unit price (Rs)').fill('abc'); await page.getByRole('button', { name: 'Send', exact: true }).click(); await expect(page.getByLabel('Unit price (Rs)')).toBeFocused(); await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('avoir partiel puis total : montants, remboursement, facture annulée', async ({ page }) => {
  await demo(page, 'invoices/demo-payee'); await expect(valeur(page, 'Left to pay')).toHaveText('0.00');
  await page.getByRole('button', { name: 'Correct with a credit note' }).click(); await expect(page.getByRole('button', { name: 'Issue the credit note' })).toBeDisabled(); await page.getByLabel('Quantity, Shelving').fill('9'); await expect(page.getByRole('alert')).toContainText('more than what is left'); await page.getByLabel('Quantity, Shelving').fill('1');
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('3,565.00'); await page.getByLabel('Reason, printed on the credit note').fill('One metre less'); await page.getByRole('button', { name: 'Issue the credit note' }).click();
  await expect(titre(page)).toHaveText(/^A-\d{4}-\d{3}$/); await expect(page.getByRole('article')).toContainText('One metre less'); const { texte } = await lire(page); for (const t of ['Credit note', 'Corrects invoice', '3,565.00', 'One metre less']) expect(texte).toContain(t);
  await page.getByRole('link', { name: /Back to the invoice/ }).click(); await expect(valeur(page, 'To refund to the client')).toHaveText('3,565.00');
  await page.getByRole('button', { name: 'Record a refund' }).click(); await page.getByRole('button', { name: 'Record', exact: true }).click(); await expect(valeur(page, 'Left to pay')).toHaveText('0.00');
  await page.getByRole('button', { name: 'Correct with a credit note' }).click(); await page.getByRole('button', { name: 'Everything' }).click(); await page.getByRole('button', { name: 'Issue the credit note' }).click(); await expect(titre(page)).toHaveText(/^A-/); await page.getByRole('link', { name: /Back to the invoice/ }).click();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Correct with a credit note' })).toHaveCount(0);
});
test('deux onglets acceptent le même devis : une facture, et l’autre onglet le dit', async ({ context }) => {
  const a = await context.newPage(); await demo(a, 'quotes/demo-envoye'); const b = await context.newPage(); await b.goto('/#/quotes/demo-envoye'); await accepter(a); await accepter(b);
  await Promise.all([a, b].map(p => p.getByRole('button', { name: 'Issue the invoice' }).click())); await expect.poll(async () => (await Promise.all([a, b].map(p => titre(p).innerText()))).filter(t => t.startsWith('F-')).length).toBe(1);
  await a.goto('/#/invoices'); await expect(a.getByText('Pension Lakaz Lapli').first()).toBeVisible(); expect(await a.getByRole('link', { name: /^F-.*48,633\.73/ }).count()).toBe(1);
});
test('taux de TVA changé depuis le devis : l’écart est montré avant d’émettre', async ({ page }) => {
  await demo(page, 'business'); await page.getByLabel('My business is registered for VAT').uncheck(); await page.waitForTimeout(800); await page.goto('/#/quotes/demo-envoye'); await page.getByRole('button', { name: 'Accepted: make the invoice' }).click();
  await expect(page.getByRole('dialog')).toContainText('The accepted quote was Rs 48,633.73'); await expect(page.getByRole('dialog')).toContainText('This invoice is Rs 42,290.20'); await page.getByRole('button', { name: 'Issue the invoice' }).click(); await expect(titre(page)).toHaveText(/^F-/);
  expect(await page.getByRole('article').last().innerText()).not.toMatch(/VAT|TVA/);
});
test('facture directe hors démonstration : ce qui manque, puis le rappel de sauvegarde', async ({ page }) => {
  await page.goto('/'); await page.getByLabel('Your business name').fill('Atelier Essai'); await page.getByRole('button', { name: 'Start my first quote' }).click(); await expect(titre(page)).toHaveText('New quote'); await page.goto('/#/invoices'); await page.getByRole('button', { name: 'New invoice' }).click();
  await page.getByRole('button', { name: 'New client' }).click(); await page.getByLabel('Name', { exact: true }).fill('Boutik'); await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByRole('button', { name: 'Add a line' }).click(); await page.getByLabel('Service or item').fill('Shelves'); await page.getByLabel('Unit price (Rs)').fill('100');
  await page.getByLabel('Due date').fill('2020-01-01'); await page.getByRole('button', { name: 'Issue', exact: true }).click(); await expect(page.getByRole('dialog')).toContainText('The due date has passed.'); await page.keyboard.press('Escape'); await page.getByLabel('Due date').fill('2099-01-01');
  await page.getByRole('button', { name: 'Issue', exact: true }).click(); for (const m of ['Your address is missing.', 'Your BRN is missing.', 'The client’s BRN is missing.']) await expect(page.getByRole('dialog')).toContainText(m); await page.getByRole('button', { name: 'Issue the invoice' }).click();
  const rappel = page.getByRole('region', { name: 'Put your backup somewhere safe' }); await expect(rappel).toBeVisible(); const [d] = await Promise.all([page.waitForEvent('download'), rappel.getByRole('button', { name: 'Download the file' }).click()]); expect(d.suggestedFilename()).toMatch(/^karne-/); await expect(rappel).toContainText('cannot know whether you kept it');
  await page.reload(); await expect(titre(page)).toHaveText(/^F-/); await expect(rappel).toHaveCount(0);
});
test('liste : états, reste dû, avoirs et filtre', async ({ page }) => {
  await demo(page, 'invoices'); for (const t of ['Overdue', 'Paid', 'Issued', 'Credit note', 'left']) await expect(page.getByRole('list').getByText(t, { exact: t !== 'left' }).first()).toBeVisible();
  await page.getByLabel('Status').selectOption('en_retard'); await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1); await page.getByRole('main').getByRole('listitem').getByRole('link').click(); await expect(page.getByText('Overdue', { exact: true })).toBeVisible();
});
test('écart de TVA montré aussi depuis un brouillon gardé', async ({ page }) => {
  await demo(page, 'quotes/demo-envoye'); await accepter(page); await page.getByRole('button', { name: 'Keep as a draft' }).click(); await expect(titre(page)).toHaveText('New invoice'); const adresse = page.url();
  await page.goto('/#/business'); await page.getByLabel('My business is registered for VAT').uncheck(); await page.waitForTimeout(800); await page.goto(adresse); await page.getByRole('button', { name: 'Issue', exact: true }).click(); await expect(page.getByRole('dialog')).toContainText('The accepted quote was Rs 48,633.73');
});
test('avoir : numéro et date annoncés, horloge en avance signalée ; pas un mot de TVA pour un non-assujetti', async ({ page }) => {
  await demo(page, 'invoices/demo-emise'); await page.clock.setFixedTime(new Date('2031-05-05T08:00:00Z')); await page.reload(); await page.getByRole('button', { name: 'Correct with a credit note' }).click(); const d = page.getByRole('dialog');
  await expect(d).toContainText('A-2031-001'); await expect(d).toContainText('5 May 2031'); await expect(d.getByText(/more than 60 days/)).toBeVisible(); await page.getByRole('button', { name: 'Everything' }).click(); await expect(page.getByRole('button', { name: 'Issue the credit note' })).toBeDisabled(); await page.getByLabel('The date is right').check(); await expect(page.getByRole('button', { name: 'Issue the credit note' })).toBeEnabled();
});
test('avoir d’un non-assujetti : aucun mot de TVA à l’écran', async ({ page }) => {
  await demo(page, 'business'); await page.getByLabel('My business is registered for VAT').uncheck(); await page.waitForTimeout(800); await page.goto('/#/quotes/demo-envoye'); await page.getByRole('button', { name: 'Accepted: make the invoice' }).click(); await page.getByRole('button', { name: 'Issue the invoice' }).click(); await expect(titre(page)).toHaveText(/^F-/);
  await page.getByRole('button', { name: 'Correct with a credit note' }).click(); expect(await page.getByRole('dialog').innerText()).not.toMatch(/VAT|TVA/);
});
test('une date se tape chiffre par chiffre, année comprise', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T08:00:00Z')); await demo(page, 'invoices/demo-emise'); await page.getByRole('button', { name: 'Record a payment' }).click(); const date = page.getByLabel('Date', { exact: true });
  await date.focus(); await date.pressSequentially('12282026'); await expect(date).toHaveValue('2026-12-28'); await page.getByRole('button', { name: 'Record', exact: true }).click(); await expect(page.getByRole('region', { name: 'Payments' })).toContainText('28 December 2026');
});
test('les raccourcis remplacent aussi un texte illisible', async ({ page }) => {
  await demo(page, 'invoices/demo-emise'); await page.getByRole('button', { name: 'Record a payment' }).click(); await page.getByLabel('Amount (Rs)').fill('12x'); await page.getByRole('button', { name: /^All that is left/ }).click(); await expect(page.getByLabel('Amount (Rs)')).toHaveValue('17,589.25'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Correct with a credit note' }).click(); const q = page.getByLabel('Quantity, Worktop, fitted'); await q.fill('1x'); await page.getByRole('button', { name: 'Everything' }).evaluate(b => (b as HTMLElement).click()); await expect(q).toHaveValue('3.2');
});
test('jamais de page « introuvable » entre l’émission et la facture ; le moment ne se rejoue pas en revenant', async ({ page }) => {
  await page.addInitScript(() => { Object.assign(window, { vus: [] as string[] }); new MutationObserver(() => { if (/is not in this browser/.test(document.body.innerText)) (window as unknown as { vus: string[] }).vus.push('introuvable'); }).observe(document, { childList: true, subtree: true }); });
  const c = await page.context().newCDPSession(page); await demo(page, 'quotes/demo-envoye'); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await emettre(page); await c.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  expect(await page.evaluate(() => (window as unknown as { vus: string[] }).vus)).toEqual([]); await page.goBack(); await expect(titre(page)).toHaveText(/^D-/); await page.goForward(); await expect(titre(page)).toHaveText(/^F-/); expect(await page.locator('[data-moment]').count()).toBe(0);
  await page.getByRole('button', { name: 'Correct with a credit note' }).click(); await page.getByRole('button', { name: 'Everything' }).click(); await page.getByRole('button', { name: 'Issue the credit note' }).click(); await expect(titre(page)).toHaveText(/^A-/); expect(await page.evaluate(() => (window as unknown as { vus: string[] }).vus)).toEqual([]);
});
test.describe('sur téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test('le moment se passe sous les yeux, sans défilement de côté', async ({ page }) => {
    await demo(page, 'quotes/demo-envoye'); await emettre(page); // Le haut de la feuille, son titre et sa souche sont à l'écran, et y restent.
    await expect.poll(async () => { const b = await page.getByRole('article').last().boundingBox(); return b ? b.y >= 0 && b.y < 320 : false; }).toBe(true); await expect(page.locator('[data-moment]')).toHaveCount(0); await expect(page.locator('[data-tampon]')).toBeInViewport(); expect(await page.evaluate(() => { window.scrollTo(500, window.scrollY); return window.scrollX; })).toBe(0);
  });
});
