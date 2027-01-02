// Refait public/partage.jpg, l'image des liens partagés (1200 × 630), à partir des captures de docs/portfolio.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const navigateur = await chromium.launch({ channel: 'chrome' });
const page = await navigateur.newPage({ viewport: { width: 1200, height: 630 } });
const images = await Promise.all(['accueil', 'devis', 'moment'].map(async n => (await readFile(`docs/portfolio/telephone-${n}.png`)).toString('base64')));
await page.setContent(`<style>*{margin:0}body{height:630px;display:flex;justify-content:center;align-items:center;gap:70px;background:#651b2b}img{height:540px;width:270px;border:6px solid #231c1d;border-radius:26px}</style>${images.map(i => `<img src="data:image/png;base64,${i}">`).join('')}`);
await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
await page.screenshot({ path: 'public/partage.jpg', type: 'jpeg', quality: 88 });
await navigateur.close();
