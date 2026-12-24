/* =====================================================================
   Léana Pop Anaél — jouer sans Internet
   La page vient du réseau quand il y en a (donc toujours la dernière version), et seulement
   si elle arrive en entier ; sinon, de la réserve du téléphone. Musiques et icônes : réserve d'abord.
   N'agit que sur le dossier du jeu, jamais sur le reste du site.
   ===================================================================== */
const VERSION = 'b05f48ddec', RESERVE = 'leana-pop-' + VERSION, SONS = 'leana-pop-sons', RACINE = new URL('./', self.registration.scope);
const DEBUT = ['./', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/apple-touch-icon.png'];
const PAGES = ['aide.html', 'confidentialite.html'];      // gardées aussi, mais s'il en manque une, le jeu s'installe quand même
/* Chaque morceau et l'empreinte de son contenu : une musique refaite sous le même nom est bien retéléchargée, les autres ne le sont pas. */
const MUSIQUES = {"audio/menu_noel.mp3": "7439fe31e9", "audio/menu.mp3": "4037e0413b", "audio/jeu.mp3": "634e55b9ba", "audio/victoire.mp3": "994f0c8697", "audio/pop.mp3": "910e05a6b3", "audio/mechant.mp3": "dcabb6c0e8", "audio/plage.mp3": "b5ca2a32bb", "audio/boss.mp3": "c7dae256ad", "audio/arcade.mp3": "cb27d1f8ec", "audio/bossa.mp3": "775ba83e06", "audio/envers.mp3": "2fe838bc44", "audio/galaxie.mp3": "a2a0167218", "audio/miroirs.mp3": "8dafae3932", "audio/neon.mp3": "9a4d4de23e", "audio/nuages.mp3": "0a28c7b1e5"};

self.addEventListener('install', e => e.waitUntil(caches.open(RESERVE).then(c => c.addAll(DEBUT.map(u => new Request(u, { cache: 'reload' }))).then(() => Promise.all(PAGES.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))).then(() => self.skipWaiting())));
/* Rien de long ici : tant que cette étape dure, le téléphone retient toutes les pages, et le jeu resterait blanc. */
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('leana-pop-') && ![RESERVE, SONS].includes(k)) await caches.delete(k); await self.clients.claim(); })()));

/** Un morceau : dans la réserve, sinon repris d'une version précédente s'il est identique, sinon téléchargé. */
async function morceau(nom) {
  const c = await caches.open(SONS), cle = new URL(`${nom}?v=${MUSIQUES[nom]}`, RACINE).href, deja = await c.match(cle); if (deja) return deja;
  const vieux = await c.match(new URL(nom, RACINE).href); if (vieux) { const b = await vieux.arrayBuffer(), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join(''); if (h.startsWith(MUSIQUES[nom])) { await c.put(cle, new Response(b, { headers: { 'Content-Type': 'audio/mpeg' } })); return c.match(cle); } }
  const r = await fetch(cle); if (!r.ok) return r; const b = await r.arrayBuffer(), rep = () => new Response(b, { headers: { 'Content-Type': 'audio/mpeg' } }); await c.put(cle, rep()).catch(() => {}); return rep();
}
/** Toutes les musiques, l'une après l'autre et sans rien bloquer : le jeu entier marche ensuite sans réseau. En « économie de données », on attend d'en avoir besoin. */
let enCours = null;
const toutes = () => enCours = enCours || (async () => {
  if (!(self.navigator.connection && self.navigator.connection.saveData)) for (const n of Object.keys(MUSIQUES)) await morceau(n).catch(() => {});
  const c = await caches.open(SONS), bons = new Set(Object.entries(MUSIQUES).map(([n, v]) => new URL(`${n}?v=${v}`, RACINE).href)); for (const r of await c.keys()) if (!bons.has(r.url)) await c.delete(r);
})().finally(() => { enCours = null; });
self.addEventListener('message', e => { if (e.data === 'musiques') e.waitUntil(toutes()); });

/** La page : on attend qu'elle soit arrivée tout entière. Réseau trop lent (3 s), coupé ou en panne : la réserve, et la nouvelle version servira la prochaine fois. */
async function page(e) {
  const c = await caches.open(RESERVE), deja = await c.match('./');
  const frais = (async () => { const r = await fetch(new Request('./', { cache: 'no-cache' })); if (!r.ok) throw new Error(r.status); const t = await r.text(); if (!t.includes('data-web') || !t.includes('</html>')) throw new Error('page incomplète'); const rep = () => new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }); await c.put('./', rep()).catch(() => {}); return rep(); })();
  e.waitUntil(frais.catch(() => {})); if (!deja) return frais.catch(() => fetch(e.request));
  return Promise.race([frais, new Promise((_, non) => setTimeout(non, 3000))]).catch(() => deja);
}
/** L'aide et la confidentialité : la dernière version s'il y a du réseau, sinon celle de la réserve. */
async function info(nom, q) {
  const c = await caches.open(RESERVE);
  try { const r = await Promise.race([fetch(new Request(nom, { cache: 'no-cache' })), new Promise((_, non) => setTimeout(non, 3000))]); if (!r.ok) throw new Error(r.status); await c.put(nom, r.clone()).catch(() => {}); return r; } catch (x) { return await c.match(nom) || fetch(q); }
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || !u.href.startsWith(RACINE.href)) return; const nom = u.pathname.slice(RACINE.pathname.length);
  if (nom === '' || nom === 'index.html') return e.respondWith(page(e));
  if (MUSIQUES[nom]) return e.respondWith(morceau(nom));
  if (PAGES.includes(nom)) return e.respondWith(info(nom, q));
  e.respondWith(caches.match(q).then(r => r || fetch(q)));
});
