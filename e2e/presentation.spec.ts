import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

/** Ce que lit un robot qui ne lance pas l'application : moteur de recherche, aperçu de lien. */
test.describe('sans script', () => {
  test.use({ javaScriptEnabled: false });

  test('la page dit ce qu’est Karne, dans les deux langues, et qui l’a fait', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Karne: quotes and invoices on your phone');
    await expect(page.getByRole('main')).toContainText('There is no account to create, and it works without a connection.');
    await expect(page.locator('[lang="fr"]')).toContainText('sans compte et sans connexion');
    await expect(page.getByRole('link', { name: 'Guillaume Juste, web developer in Mauritius' })).toHaveAttribute('href', 'https://guillaumejuste.com/projects/karne');
  });
  test('sur un petit téléphone, rien ne dépasse', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 }); await page.goto('/'); await expect(page.getByRole('main')).toBeVisible();
    for (const bloc of await page.getByRole('main').locator('h1, p, a').all()) { const b = (await bloc.boundingBox())!; expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(320); }
  });
  test('un lien partagé a un titre, une description et une image', async ({ page, request }) => {
    await page.goto('/'); const meta = (nom: string) => page.locator(`meta[property="${nom}"], meta[name="${nom}"]`).getAttribute('content');
    await expect(page).toHaveTitle('Karne: quotes and invoices on your phone, in Mauritius');
    expect(await meta('og:title')).toBe(await page.title()); expect(await meta('og:description')).toBe(await meta('description')); expect(await meta('twitter:card')).toBe('summary_large_image');
    const image = new URL((await meta('og:image'))!); expect(image.origin).toBe('https://karne.guillaumejuste.com');
    const r = await request.get(image.pathname); expect(r.headers()['content-type']).toBe('image/jpeg'); expect((await r.body()).length).toBeLessThan(300_000);
  });
});

test('l’application prend la place de la présentation', async ({ page }) => {
  await page.goto('/'); await expect(page.getByLabel('Your business name')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Karne'); await expect(page.getByText('tradespeople and freelancers')).toHaveCount(0);
});
test('l’image de partage n’est pas gardée sur le téléphone : l’application ne s’en sert pas', async () => {
  const sw = await readFile('node_modules/.cache/essai/sw.js', 'utf8'); expect(sw).toContain('icon-512.png'); expect(sw).not.toContain('partage');
});
