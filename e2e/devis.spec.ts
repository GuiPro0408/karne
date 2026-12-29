import { expect, test, type Page } from '@playwright/test';

const TEL = { width: 390, height: 844 };
const commencer = async (page: Page, nom = 'Atelier Essai') => { await page.goto('/'); await page.getByLabel('Your business name').fill(nom); await page.getByRole('button', { name: 'Start my first quote' }).click(); await expect(page.getByRole('heading', { name: 'New quote' })).toBeVisible(); };
const demo = async (page: Page) => { await page.goto('/'); await page.getByRole('button', { name: 'Try with made-up data' }).click(); await expect(page.getByRole('heading', { name: 'Where things stand' })).toBeVisible(); await page.goto('/#/quotes'); await expect(page.getByRole('heading', { name: 'Quotes', exact: true })).toBeVisible(); };
const client = async (page: Page, nom: string) => { await page.getByRole('button', { name: 'New client' }).click(); await page.getByLabel('Name', { exact: true }).fill(nom); await page.getByRole('button', { name: 'Save', exact: true }).click(); await expect(page.getByRole('dialog')).toHaveCount(0); };
const ligne = async (page: Page, nom: string, q: string, prix: string) => { await page.getByRole('button', { name: 'Add a line' }).click(); await page.getByLabel('Service or item').fill(nom); await page.getByLabel('Quantity').fill(q); await page.getByLabel('Unit price (Rs)').fill(prix); await page.getByRole('button', { name: 'Done' }).click(); };
const total = (page: Page) => page.getByRole('status').filter({ hasText: 'Total' });
const envoyer = async (page: Page) => { await page.getByRole('button', { name: 'Send', exact: true }).click(); await page.getByRole('button', { name: 'Give it its number' }).click(); };
const attendre = (page: Page) => page.waitForTimeout(900);

test.describe('sur téléphone', () => {
  test.use({ viewport: TEL, hasTouch: true, isMobile: true });
  test('premier devis, du nom de l’entreprise au numéro', async ({ page }) => {
    const erreurs: string[] = []; page.on('pageerror', e => erreurs.push(e.message)); page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
    await commencer(page); await client(page, 'Boutik Exemple'); await ligne(page, 'Shelves', '2,5', '1 200'); await ligne(page, 'Fitting', '1', '750,50');
    await expect(total(page)).toContainText('Rs 3,750.50'); await expect(total(page)).toBeInViewport();
    expect(await page.locator('body').innerText()).not.toMatch(/VAT|TVA/);
    await page.getByRole('button', { name: 'Preview' }).click(); await expect(page.getByRole('article', { name: 'Quote Draft' })).toBeVisible();
    await envoyer(page); await expect(page.getByRole('heading', { name: /^D-\d{4}-001$/ })).toBeVisible();
    expect(await page.getByRole('article').innerText()).not.toMatch(/VAT|TVA/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390); expect(erreurs).toEqual([]);
  });
  test('la barre du total reste visible en saisissant un prix, avec le clavier numérique', async ({ page }) => {
    await demo(page); await page.getByRole('link', { name: /Draft/ }).click(); await page.getByRole('button', { name: /Interior door, fitted 3/ }).click();
    const prix = page.getByLabel('Unit price (Rs)'); await prix.focus(); await expect(prix).toHaveAttribute('inputmode', 'decimal'); await expect(total(page)).toBeInViewport();
  });
  test('aucun écran ne déborde, même à 320 px, en français aussi', async ({ page }) => {
    await demo(page); await page.setViewportSize({ width: 320, height: 640 });
    for (const langue of ['en', 'fr']) {
      for (const p of ['home', 'quotes', 'quotes/demo-brouillon', 'quotes/demo-envoye', 'invoices', 'invoices/demo-retard', 'invoices/new/x', 'credits/demo-avoir', 'clients', 'services', 'business', 'more', 'backup']) { await page.goto(`/#/${p}`); await page.waitForTimeout(120); expect([p, await page.evaluate(() => document.documentElement.scrollWidth)]).toEqual([p, 320]); }
      if (langue === 'en') { await page.goto('/#/more'); await page.getByRole('button', { name: 'Français' }).click(); }
    }
  });
});

test('la saisie se voit aussitôt dans le document, et revient après un rechargement', async ({ page }) => {
  await commencer(page); await client(page, 'Boutik Exemple'); await ligne(page, 'Shelves', '2', '1200');
  const doc = page.getByRole('article'); await expect(doc).toContainText('Shelves'); await expect(doc).toContainText('2,400.00'); await expect(doc).toContainText('Boutik Exemple');
  await page.getByLabel('Discount').selectOption('pourcentage'); await page.getByLabel('Percent (%)').fill('10'); await expect(total(page)).toContainText('2,160.00');
  await page.getByLabel('Document language').selectOption('fr'); await expect(doc).toContainText('Remise 10'); await expect(doc).toContainText('2\u202f160.00');
  await page.getByLabel('Note on the document').fill('Dernier mot'); await page.reload();
  await expect(page.getByLabel('Note on the document')).toHaveValue('Dernier mot'); await expect(total(page)).toContainText('2,160.00');
});

test('quitter juste après avoir tapé garde la dernière lettre ; un devis vide ne laisse rien', async ({ page }) => {
  await commencer(page); await page.getByLabel('Note on the document').fill('abc'); await page.getByRole('link', { name: 'All quotes' }).click();
  await page.getByRole('button', { name: 'New quote' }).click(); await expect(page.getByLabel('Note on the document')).toHaveValue(''); await page.getByRole('link', { name: 'All quotes' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(1); await page.getByRole('listitem').getByRole('link').click(); await expect(page.getByLabel('Note on the document')).toHaveValue('abc');
  await page.getByRole('button', { name: 'Delete this draft' }).click(); await page.getByRole('button', { name: 'Delete', exact: true }).click(); await expect(page.getByText('No quote yet')).toBeVisible();
});

test('une prestation gardée s’ajoute d’un geste', async ({ page }) => {
  await commencer(page); await page.getByRole('button', { name: 'Add a line' }).click(); await page.getByLabel('Service or item').fill('Fitting'); await page.getByLabel('Unit price (Rs)').fill('500');
  await page.getByRole('button', { name: 'Save to my services' }).click(); await expect(page.getByText('Saved to my services')).toBeVisible(); await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: '+ Fitting' }).click(); await expect(page.getByLabel('Quantity')).toBeFocused(); await page.keyboard.type('3'); await expect(total(page)).toContainText('2,000.00');
});

test('ce qui manque est dit avant l’envoi', async ({ page }) => {
  await commencer(page); await page.getByLabel('Valid until').fill('2020-01-01'); await page.getByRole('button', { name: 'Send', exact: true }).click();
  for (const m of ['Choose a client.', 'Add at least one line.', 'date has passed']) await expect(page.getByRole('dialog')).toContainText(m);
  await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('nouvelle version : l’envoi ferme l’ancienne ; un refus se confirme', async ({ page }) => {
  await demo(page); await page.goto('/#/quotes/demo-envoye'); const ancien = await page.getByRole('heading', { level: 1 }).innerText();
  await page.getByRole('button', { name: 'Make a new version' }).click(); await expect(page.getByRole('heading', { name: `Replaces ${ancien}` })).toBeVisible();
  await page.getByRole('button', { name: 'Send', exact: true }).click(); await expect(page.getByRole('dialog')).toContainText(`will close ${ancien}`); await page.getByRole('button', { name: 'Give it its number' }).click();
  await expect(page.getByText('Sent', { exact: true })).toBeVisible(); await page.getByRole('link', { name: ancien }).click();
  await expect(page.getByText('Replaced by')).toBeVisible(); await expect(page.getByText('Refused', { exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Make a new version' })).toHaveCount(0);
  await page.goBack(); await page.getByRole('button', { name: 'Mark as refused' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Mark as refused' }).click(); await expect(page.getByText('Refused', { exact: true })).toBeVisible();
});

test('deux onglets sur le même brouillon : l’autre suit, et un envoi le fige partout', async ({ context }) => {
  const a = await context.newPage(); await demo(a); await a.goto('/#/quotes/demo-brouillon'); const b = await context.newPage(); await b.goto('/#/quotes/demo-brouillon');
  await a.getByLabel('Note on the document').fill('Depuis A'); await expect(b.getByLabel('Note on the document')).toHaveValue('Depuis A');
  await b.getByLabel('Note on the document').fill('Depuis B'); await expect(a.getByLabel('Note on the document')).toHaveValue('Depuis B');
  await envoyer(a); await expect(a.getByRole('heading', { name: /^D-/ })).toBeVisible(); const numero = await a.getByRole('heading', { level: 1 }).innerText();
  await expect(b.getByRole('heading', { name: numero })).toBeVisible(); await expect(b.getByRole('article')).toContainText('Depuis B');
});

test('mon entreprise : TVA, logo, numéro de départ, et jamais de numéro de carte', async ({ page }) => {
  await commencer(page); await page.getByRole('link', { name: 'All quotes' }).click(); await page.getByRole('link', { name: 'My business' }).first().click();
  await page.getByLabel('My business is registered for VAT').check(); await expect(page.getByLabel('VAT rate (%)')).toHaveValue('15');
  await page.getByLabel('How to pay you').fill('4111 1111 1111 1111'); await expect(page.getByRole('alert')).toContainText('bank card'); await attendre(page); await page.reload(); await expect(page.getByLabel('How to pay you')).toHaveValue('');
  const png = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 1200; c.height = 300; c.getContext('2d')!.fillRect(0, 0, 900, 300); return c.toDataURL('image/png').split(',')[1]!; }), 'base64');
  await page.getByLabel('Choose a logo').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }); await expect(page.getByText('This image cannot be read')).toBeVisible();
  await page.getByLabel('Choose a logo').setInputFiles({ name: 'l.png', mimeType: 'image/png', buffer: png }); await expect(page.getByRole('img', { name: 'Logo' })).toBeVisible();
  const depart = page.getByRole('textbox', { name: 'Next quote' }); await depart.fill('3200'); await depart.press('Enter'); await expect(page.getByText(/D-\d{4}-3200/)).toBeVisible(); await depart.fill('32'); await depart.press('Enter'); await expect(page.getByText(/D-\d{4}-032/)).toBeVisible();
  await page.getByRole('link', { name: 'Quotes' }).first().click(); await page.getByRole('button', { name: 'New quote' }).click(); await client(page, 'Boutik Exemple'); await ligne(page, 'Shelves', '1', '1000');
  await expect(total(page)).toContainText('1,150.00'); await expect(page.getByRole('article').locator('img')).toHaveCount(1); await envoyer(page); await expect(page.getByRole('heading', { name: /^D-\d{4}-032$/ })).toBeVisible();
});

test('la démonstration est signalée, séparée, et s’efface d’un geste', async ({ page }) => {
  await commencer(page, 'Vraie entreprise'); await page.getByLabel('Note on the document').fill('à moi'); await attendre(page);
  await page.evaluate(() => localStorage.setItem('karne-demo', '1')); await page.goto('/#/quotes'); await page.reload();
  await expect(page.getByText('Every name and number here is made up.')).toBeVisible(); await expect(page.getByText('Restoran Ti Fler').first()).toBeVisible(); await expect(page.getByText('No client yet')).toHaveCount(0);
  await page.getByRole('link', { name: /Pension/ }).click(); await expect(page.getByRole('article')).toContainText('DEMONSTRATION');
  await page.getByRole('button', { name: 'Erase the demo and start' }).click(); await expect(page.getByRole('heading', { name: 'Where things stand' })).toBeVisible(); await page.goto('/#/quotes'); await expect(page.getByText('No client yet')).toBeVisible(); await expect(page.getByText('Restoran Ti Fler')).toHaveCount(0);
  expect((await page.evaluate(() => indexedDB.databases())).map(d => d.name)).toEqual(['karne']);
});

test('tout se fait au clavier', async ({ page }) => {
  await page.goto('/'); await page.getByLabel('Your business name').focus(); await page.keyboard.type('Atelier'); await page.keyboard.press('Enter'); await expect(page.getByRole('heading', { name: 'New quote' })).toBeVisible();
  await page.getByRole('button', { name: 'New client' }).focus(); await page.keyboard.press('Enter'); await expect(page.getByLabel('Name', { exact: true })).toBeFocused(); await page.keyboard.type('Boutik'); await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0); await expect(page.getByRole('button', { name: 'New client' })).toBeFocused(); await expect(page.getByRole('article')).toContainText('Boutik');
});

test('une quantité à quatre chiffres se corrige sans changer d’échelle', async ({ page }) => {
  await commencer(page); await ligne(page, 'Tiles', '1250', '10'); await expect(total(page)).toContainText('12,500.00');
  await page.getByRole('button', { name: /Tiles 1,250/ }).click(); const q = page.getByLabel('Quantity'); await q.focus(); await expect(q).toHaveValue('1250'); await q.press('End'); await q.press('Backspace'); await q.pressSequentially('5'); await expect(total(page)).toContainText('12,550.00');
  await q.fill('12,500'); await expect(total(page)).toContainText('125,000.00');
});

test('un numéro de carte n’est gardé nulle part et bloque l’envoi, même tapé lentement', async ({ page }) => {
  await commencer(page); await client(page, 'Boutik'); await ligne(page, 'Shelves', '1', '100'); const note = page.getByLabel('Note on the document');
  await note.fill('Start 411111111111111'); await attendre(page); await note.press('End'); await note.pressSequentially('1'); await expect(page.getByRole('alert')).toContainText('bank card'); await attendre(page);
  await page.getByRole('button', { name: 'Send', exact: true }).click(); await expect(page.getByRole('dialog')).toContainText('bank card'); await expect(page.getByRole('button', { name: 'Give it its number' })).toHaveCount(0); await page.keyboard.press('Escape');
  const tout = () => page.evaluate(async () => { const db = await new Promise<IDBDatabase>(ok => { const r = indexedDB.open('karne'); r.onsuccess = () => ok(r.result); }); const r = await Promise.all([...db.objectStoreNames].map(n => new Promise(ok => { const q = db.transaction(n).objectStore(n).getAll(); q.onsuccess = () => ok(q.result); }))); db.close(); return JSON.stringify([r, { ...localStorage }]); });
  expect(await tout()).not.toContain('41111111'); await page.reload(); await expect(note).toHaveValue('Start '); expect(await tout()).not.toContain('41111111');
});

test('taper pendant que le logo se charge ne perd ni le texte ni le logo', async ({ page }) => {
  await page.addInitScript(() => { const vrai = window.createImageBitmap; Object.assign(window, { createImageBitmap: async (f: Blob) => { await new Promise(ok => setTimeout(ok, 700)); return vrai(f); } }); });
  await commencer(page); await page.goto('/#/business'); const png = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 300; c.getContext('2d')!.fillRect(0, 0, 500, 300); return c.toDataURL('image/png').split(',')[1]!; }), 'base64');
  await page.getByLabel('Choose a logo').setInputFiles({ name: 'l.png', mimeType: 'image/png', buffer: png }); await page.getByLabel('Address').pressSequentially('12 Royal Road', { delay: 70 });
  await expect(page.getByRole('img', { name: 'Logo' })).toBeVisible(); await attendre(page); await page.reload(); await expect(page.getByLabel('Address')).toHaveValue('12 Royal Road'); await expect(page.getByRole('img', { name: 'Logo' })).toBeVisible();
});

test('une année à cinq chiffres ne casse rien ; supprimer aussitôt supprime vraiment', async ({ page }) => {
  await commencer(page); await page.getByLabel('Valid until').evaluate((e: HTMLInputElement) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(e, '20277-01-01'); e.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect(page.getByRole('heading', { name: 'New quote' })).toBeVisible();
  await page.evaluate(() => { const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!; const z = document.querySelector('textarea')!; set.call(z, 'vite'); z.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.getByRole('button', { name: 'Delete this draft' }).click(); await page.getByRole('button', { name: 'Delete', exact: true }).click(); await expect(page.getByText('No quote yet')).toBeVisible(); await attendre(page); await expect(page.getByText('No quote yet')).toBeVisible();
});

test('au clavier sur petit écran, la barre du total ne cache pas le champ actif', async ({ page }) => {
  await commencer(page); await page.setViewportSize({ width: 390, height: 440 });
  for (const nom of ['Add a line', 'Valid until', 'Document language', 'Note on the document']) {
    const e = page.getByRole('button', { name: nom }).or(page.getByLabel(nom)).first(); await page.evaluate(() => window.scrollTo(0, 0)); await e.focus();
    const [champ, barre] = [await e.boundingBox(), await page.getByRole('button', { name: 'Send', exact: true }).boundingBox()]; expect([nom, champ!.y + champ!.height <= barre!.y]).toEqual([nom, true]);
  }
});
