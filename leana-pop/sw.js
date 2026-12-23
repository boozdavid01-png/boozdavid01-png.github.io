/* =====================================================================
   Léana Pop Anaél — jouer sans Internet
   La page vient du réseau quand il y en a (donc toujours la dernière version),
   sinon de la réserve du téléphone. Musiques, icônes et polices : réserve d'abord.
   N'agit que sur le dossier du jeu, jamais sur le reste du site.
   ===================================================================== */
const VERSION = 'a3eaef066e', RESERVE = 'leana-pop-' + VERSION, SONS = 'leana-pop-sons', POLICES = 'leana-pop-polices';
const DEBUT = ['./', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/apple-touch-icon.png'], MUSIQUES = ["audio/menu_noel.mp3", "audio/menu.mp3", "audio/jeu.mp3", "audio/victoire.mp3", "audio/pop.mp3", "audio/mechant.mp3", "audio/plage.mp3", "audio/boss.mp3", "audio/arcade.mp3", "audio/bossa.mp3", "audio/envers.mp3", "audio/galaxie.mp3", "audio/menu_doux.mp3", "audio/miroirs.mp3", "audio/neon.mp3", "audio/nuages.mp3"];

self.addEventListener('install', e => e.waitUntil(caches.open(RESERVE).then(c => c.addAll(DEBUT.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('leana-pop-') && ![RESERVE, SONS, POLICES].includes(k)) await caches.delete(k);
  await self.clients.claim();
  // Les musiques arrivent ensuite, sans bloquer : le jeu entier marche alors sans réseau. En « économie de données », on attend d'en avoir besoin.
  const c = await caches.open(SONS), voulus = new Set(MUSIQUES.map(u => new URL(u, self.registration.scope).href));
  for (const r of await c.keys()) if (!voulus.has(r.url)) await c.delete(r);
  if (!(self.navigator.connection && self.navigator.connection.saveData)) for (const u of voulus) if (!await c.match(u)) await c.add(u).catch(() => {});
})()));

const dansReserve = async (nom, req) => { const c = await caches.open(nom), deja = await c.match(req, { ignoreVary: true }); if (deja) return deja; const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; };
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return;
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') return e.respondWith(dansReserve(POLICES, q));
  if (!u.href.startsWith(self.registration.scope)) return;
  if (q.mode === 'navigate' || u.pathname.endsWith('/index.html')) return e.respondWith((async () => {
    const c = await caches.open(RESERVE);
    try { const r = await Promise.race([fetch(new Request('./', { cache: 'no-cache' })), new Promise((_, non) => setTimeout(non, 4000))]); if (r.ok) c.put('./', r.clone()); return r; }
    catch (x) { return await c.match('./') || fetch(q); }
  })());
  if (u.pathname.endsWith('.mp3')) return e.respondWith(dansReserve(SONS, q));
  e.respondWith(caches.match(q).then(r => r || fetch(q)));
});
