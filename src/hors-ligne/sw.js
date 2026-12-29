/* Karne hors ligne. La construction remplace FICHIERS et VERSION ; ce fichier ne sert pas en développement. */
const FICHIERS = __FICHIERS__;
const CACHE = 'karne-__VERSION__';
const PAGE = './';

async function garder(cache, adresse) {
  const r = await fetch(new Request(adresse, { cache: 'reload' }));
  if (!r.ok) throw new Error(`${adresse} : ${r.status}`);
  if (adresse === PAGE) {
    // Pendant un déploiement, la page peut encore être celle d'une autre version : la garder donnerait un écran blanc.
    const demandes = [...(await r.clone().text()).matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(m => m[1]);
    if (!demandes.some(f => f.endsWith('.js')) || demandes.some(f => !FICHIERS.includes(f))) throw new Error('Page d’une autre version');
  }
  // Un navigateur refuse d'ouvrir une page dont la réponse a été redirigée : on en refait une propre.
  await cache.put(adresse, r.redirected ? new Response(await r.blob(), { headers: r.headers }) : r);
}

// Tout ou rien : si un fichier manque, l'installation échoue et le navigateur réessaiera à la prochaine visite.
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  try { await Promise.all(FICHIERS.map(f => garder(cache, f))); } catch (x) { await caches.delete(CACHE); throw x; }
})()));

// La version précédente reste : un onglet encore ouvert peut lui demander son moteur PDF.
self.addEventListener('activate', e => e.waitUntil((async () => {
  const autres = (await caches.keys()).filter(n => n.startsWith('karne-') && n !== CACHE);
  await Promise.all(autres.slice(0, -1).map(n => caches.delete(n)));
})()));

// La nouvelle version attend l'accord de l'utilisateur.
self.addEventListener('message', e => { if (e.data === 'activer') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const adresse = new URL(e.request.url);
  if (e.request.method !== 'GET' || adresse.origin !== self.location.origin) return;
  const racine = new URL(PAGE, self.registration.scope).pathname;
  const page = e.request.mode === 'navigate' && (adresse.pathname === racine || adresse.pathname === `${racine}index.html`);
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Les autres fichiers portent leur version dans leur nom : ils peuvent venir de l'un ou l'autre cache.
    const trouve = page ? await cache.match(PAGE) : (await cache.match(e.request)) ?? (await caches.match(e.request));
    return trouve ?? fetch(e.request);
  })());
});
