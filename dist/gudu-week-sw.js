// Only the diary document and its static reading assets are available offline.
// Private diary observations live in IndexedDB and never become network requests.
const prefix='powerlens-gudu-shell-';
const cacheName=prefix+'v4';
const page='/gudu-week.html';
const shell=new Set([page,'/gudu-week.mjs','/gudu-week-model.mjs','/gudu-week-storage.mjs','/gudu-week.css',
  '/style.css','/reading.css','/shell.js','/freshness.js','/assets/mark.svg','/assets/inter.woff2','/assets/barlow-condensed-bold.woff2','/assets/baskervville.woff2','/assets/baskervville-italic.woff2']);
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll([...shell].map(path=>new Request(path,{credentials:'same-origin',redirect:'error',cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin||!shell.has(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try{
      const response=await fetch(req);
      if(response.ok && !response.redirected && !url.search)await cache.put(url.pathname,response.clone());
      return response;
    }catch(e){
      const offline=await cache.match(url.pathname);
      if(offline)return offline;
      throw e;
    }
  })());
});
