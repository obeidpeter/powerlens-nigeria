// The build supplies the content digest and public resources for this registration scope.
importScripts('/data/reading/offline-tools.js');
const page = new URL(self.registration.scope).pathname;
const edition = self.POWERLENS_OFFLINE_TOOLS[page];
const prefix = 'powerlens-tool-' + encodeURIComponent(page) + '-';
const cacheName = edition && prefix + edition.revision;
const shell = new Set(edition?.assets);

self.addEventListener('install', event => event.waitUntil((async () => {
  if (!shell.has(page)) throw new Error('No offline edition for this page.');
  const cache = await caches.open(cacheName);
  try {
    // Revalidate every file with the server. Files shared between tools then download once
    // when a reader saves several tools together.
    await cache.addAll(edition.assets.map(url => new Request(url,{credentials:'same-origin',cache:'no-cache',redirect:'error'})));
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key!==cacheName) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method!=='GET' || url.origin!==self.location.origin || !shell.has(url.pathname) || (url.search && url.pathname!==page)) return;
  event.respondWith((async () => {
    try {return await fetch(request);} catch(error) {
      const cache = await caches.open(cacheName);
      const response = await cache.match(url.pathname);
      if (response) return response;
      throw error;
    }
  })());
});
