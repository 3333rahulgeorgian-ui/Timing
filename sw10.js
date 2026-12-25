const C='flypast-v10',T='flypast-tiles',FILES=['v10.html'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==T).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(u.host==='tile.openstreetmap.org'){e.respondWith(caches.open(T).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;
   const r=await fetch(e.request);if(r.ok){await c.put(e.request,r.clone());const k=await c.keys();if(k.length>1500)await c.delete(k[0])}return r}));return}
 e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
