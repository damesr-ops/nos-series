// Réseau d'abord, copie locale si hors ligne (fichiers de l'appli seulement)
const C='suivi-17',F=['./','index.html','catalogue.js','jeux.js','suggestions.js','suites.js','series-livres.js','collections.js','manifest.webmanifest','icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
// les versions 10 et avant ne savent pas se recharger seules : on le fait pour elles
self.addEventListener('activate',e=>e.waitUntil((async()=>{const k=(await caches.keys()).filter(x=>x.startsWith('suivi-')&&x!==C);await Promise.all(k.map(x=>caches.delete(x)));await self.clients.claim();
  if(k.some(x=>+x.slice(6)<11))for(const w of await self.clients.matchAll({type:'window'}))w.navigate(w.url).catch(()=>{})})()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(C).then(x=>x.put(e.request,c)))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
