const PREFIX='yixi-'+new URL(self.registration.scope).pathname+'-';
const VERSION=PREFIX+'0d791216e306';
const ASSETS=[
  'index.html','mark.svg','app.webmanifest','style.css','hills.svg','release.mjs',
  'bank/exams.txt','bank/school.txt','bank/local.txt','bank/life.txt','bank/world.txt','bank/tech.txt','bank/source.txt','bank/lessons.txt','bank/guides.txt','bank/teaching.txt','bank/contrasts.txt',
  'bank/school-swaps.txt','bank/tech-swaps.txt','bank/life-swaps.txt','bank/local-swaps.txt','bank/world-swaps.txt','bank/other-swaps.txt'
];
const base=self.registration.scope;
const known=new Set(ASSETS.map(path=>new URL(path,base).href));
// Installation is atomic. Switch only after the complete new snapshot is ready.
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(VERSION);
    const updating=!!self.registration.active;
    await cache.addAll([...known].map(url=>new Request(url,{cache:'reload'})));
    if(updating)await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==VERSION)await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  url.search='';
  url.hash=''; // Routes such as #exam-115 share the cached application shell.
  const key=url.href===base?new URL('index.html',base).href:url.href;
  if(!known.has(key))return;
  event.respondWith((async()=>{
    try{
      const hit=await caches.match(key,{cacheName:VERSION});
      if(hit)return hit;
    }catch{/* Storage can be disabled or reclaimed. */}
    return fetch(event.request);
  })());
});
