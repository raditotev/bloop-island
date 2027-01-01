// Keeps a full copy of the game on the device so it opens without internet.
// The page itself comes from the internet when it answers within 3 seconds, so fixes show at once; otherwise from the saved copy.
// The other files play from the saved copy and refresh in the background.
const CACHE = 'bloop-island-2';
const FILES = ['./', 'three.min.js', 'chewy.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith('bloop-island') && k !== CACHE);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  if (old.length) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {}); // the open page is the old version
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  const fresh = fetch(e.request, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  const saved = caches.open(CACHE).then(c => c.match(key));
  if (key !== './') return e.respondWith(saved.then(hit => hit || fresh));
  const late = new Promise(r => setTimeout(r, 3000)).then(() => saved).then(hit => hit || fresh);
  e.respondWith(Promise.race([fresh.then(r => r.ok ? r : saved.then(hit => hit || r)), late]).catch(() => saved.then(hit => hit || Response.error())));
});
