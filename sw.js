'use strict';
const CACHE = 'nitzanim_v1_race02_shell_1';
const scope = self.registration.scope;
const assets = ['index.html', 'js/camera.js', 'js/gatekeeper.js'].map(path => new URL(path,scope).href);
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(assets)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k=>k.startsWith('nitzanim_v1_race02_shell_') && k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method!=='GET' || !event.request.url.startsWith(scope)) return;
  const url=new URL(event.request.url);
  const canonical=event.request.mode==='navigate' && (url.pathname===new URL(scope).pathname || url.pathname===new URL(assets[0]).pathname) ? assets[0] : url.origin+url.pathname;
  if (!assets.includes(canonical)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try {const response=await fetch(event.request);if(response.ok){await cache.put(canonical,response.clone());return response;}const cached=await cache.match(canonical);return cached||response;}
    catch {return (await cache.match(canonical))||Response.error();}
  })());
});
