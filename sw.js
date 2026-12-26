// Desa el joc al mòbil perquè carregui de seguida. Mai no fa servir una versió vella de la pàgina si hi ha connexió:
//   pàgina i configuració   sempre de la xarxa; la còpia només serveix sense connexió
//   codi i estils (amb el resum al nom)   de la còpia: si canvien, canvia el nom
//   dibuixos i sons   de la còpia, i es renoven per sota per al proper cop
const CAU = 'birreria-3';
const MAX = 400;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('birreria-') && k !== CAU) await caches.delete(k);
  await self.clients.claim();
})()));

async function keep(req, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return;
  const c = await caches.open(CAU);
  await c.put(req, res);
  const keys = await c.keys();
  if (keys.length > MAX) for (const k of keys.slice(0, keys.length - MAX)) await c.delete(k);
}
self.addEventListener('fetch', (e) => {
  const { request: req } = e;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || req.headers.has('range')) return;
  const file = url.pathname.slice(url.pathname.lastIndexOf('/') + 1);
  const hashed = /-[\w-]{8}\.(js|css|woff2)$/.test(file);
  const art = /\.(webp|png|jpg|jpeg|mp3|ogg|wav|woff2|mp4)$/.test(file);
  if (!hashed && !art) {
    e.respondWith(fetch(req).then((res) => { e.waitUntil(keep(req, res.clone())); return res; }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || Response.error()));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => {
    const fresh = () => fetch(req).then((res) => { e.waitUntil(keep(req, res.clone())); return res; });
    if (!hit) return fresh();
    if (!hashed) e.waitUntil(fresh().catch(() => {}));
    return hit;
  }));
});
