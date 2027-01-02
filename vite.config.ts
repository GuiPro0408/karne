import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Aucune requête vers un autre site, même par erreur. WebAssembly et `data:` servent au moteur PDF. */
const POLITIQUE = [
  "default-src 'none'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self'", "font-src 'self'", "img-src 'self' data: blob:",
  "connect-src 'self' data: blob:", "manifest-src 'self'", "worker-src 'self' blob:", "base-uri 'none'", "form-action 'none'",
].join('; ');

/** Lus par les moteurs et les aperçus de lien, jamais par l'application : inutile de les garder hors ligne. */
const POUR_LES_ROBOTS = ['robots.txt', 'partage.jpg'];

/** Écrit la politique de sécurité dans la page, et la liste des fichiers dans le service worker. */
function horsLigne(): Plugin {
  return {
    name: 'karne-hors-ligne',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: (_html, { bundle = {} }) => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLITIQUE }, injectTo: 'head-prepend' as const },
      // Les polices de l'écran arrivent avec la page : le texte ne change pas de forme sous les yeux.
      ...Object.keys(bundle).filter(f => f.endsWith('.woff2')).map(f => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `./${f}`, crossorigin: '' }, injectTo: 'head' as const })),
    ],
    generateBundle(_options, paquet) {
      const publics = readdirSync('public').filter(f => !POUR_LES_ROBOTS.includes(f));
      const produits = Object.keys(paquet).filter(f => !f.includes('essai'));
      // La page se demande par son dossier : certains hébergeurs redirigent index.html.
      const fichiers = [...produits, ...publics].filter(f => f !== 'sw.js' && !f.endsWith('.map')).map(f => (f === 'index.html' ? '' : f)).sort();
      const somme = createHash('sha256');
      for (const f of produits.sort()) { const x = paquet[f]!; somme.update(f).update(x.type === 'chunk' ? x.code : x.source); }
      for (const f of publics.sort()) somme.update(readFileSync(`public/${f}`));
      const source = readFileSync('src/hors-ligne/sw.js', 'utf8').replace('__FICHIERS__', JSON.stringify(fichiers.map(f => `./${f}`))).replace('__VERSION__', somme.digest('hex').slice(0, 12));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig(({ mode }) => ({
  // Adresses relatives : le site marche à la racine d'un domaine comme dans un dossier.
  base: './',
  // Le PDF se compose dans un ouvrier, où le rechargement à chaud de React ne marche pas.
  plugins: [react({ exclude: [/node_modules/, /src\/pdf\//] }), tailwindcss(), horsLigne()],
  // Une adresse fixe : les données du navigateur sont liées au port.
  server: { port: 5190, strictPort: true },
  build: {
    // Le moteur PDF est gros, mais à part : il ne se charge qu'avec un document numéroté.
    chunkSizeWarningLimit: 1400,
    ...(mode === 'essai' ? { outDir: 'node_modules/.cache/essai', rollupOptions: { input: ['index.html', 'essai.html'] } } : {}),
  },
  worker: { format: 'es' },
  test: { include: ['src/**/*.test.{ts,tsx}'] },
}));
