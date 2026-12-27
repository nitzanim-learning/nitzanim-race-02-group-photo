'use strict';
const PREFIX = 'nitzanim_v1_race02_shell_';
const CACHE = `${PREFIX}22`;
const root = new URL(self.registration.scope);
const shell = ['index.html', 'css/tokens.css', 'css/fonts/heebo-hebrew.woff2', 'css/fonts/heebo-latin.woff2', 'css/fonts/secular-hebrew.woff2', 'css/fonts/secular-latin.woff2', 'css/fonts/assistant-hebrew.woff2', 'css/fonts/assistant-latin.woff2', 'css/studio-v4.css', 'css/studio-v5.css', 'js/race-v5.js', 'js/gatekeeper-v5.js', 'js/photo-studio-ux3.js', 'assets/mark.svg', 'assets/nitzi-v5.svg', 'css/race-free-entry.css', 'css/race-assist.css', 'js/race-assist.js', 'css/race-practice.css', 'js/race-practice.js', 'js/race-free-entry.js', 'css/nitzanim-official.webp'];
const json = ['data/photo-challenges.json'];
const staticURLs = new Set(shell.map(path => new URL(path, root).href));
const jsonURLs = new Set(json.map(path => new URL(path, root).href));
const page = new URL('index.html', root).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Add the entire release together before activating it, so HTML and JS stay compatible offline.
    await cache.addAll([...staticURLs, ...jsonURLs].map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const canonical = url.origin + url.pathname;
  const isPage = request.mode === 'navigate' && (canonical === page || canonical === root.href);
  if (jsonURLs.has(canonical)) {
    const cache = caches.open(CACHE);
    const refresh = fetch(request).then(async response => {
      if (response.ok) await (await cache).put(canonical, response.clone());
      return response;
    }).catch(() => null);
    event.waitUntil(refresh.then(() => {}));
    event.respondWith(cache.then(async storage => (await storage.match(canonical)) || (await refresh) || Response.error()));
  } else if (isPage || staticURLs.has(canonical)) {
    const key = isPage ? page : canonical;
    event.respondWith(caches.open(CACHE).then(async storage => (await storage.match(key)) || fetch(request)));
  }
});
