'use strict';
importScripts('./risorse.js');
const prefix = 'vie-di-roma:' + self.registration.scope + ':';
const nameCache = prefix + versione;
const url = path => new URL(path, self.registration.scope).href;
const paths = new Set([...Object.keys(risorse), 'risorse.js'].map(url));
async function checksum(bytes) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, v => v.toString(16).padStart(2,'0')).join('');
}
async function download() {
  const c = await caches.open(nameCache);
  const queue = Object.entries(risorse);
  const total = queue.length;
  let done = 0;
  const clients = (await self.clients.matchAll({type:'window', includeUncontrolled:true}))
    .filter(c => c.url.startsWith(self.registration.scope));
  // I vecchi archivi restano utilizzabili se la connessione cade durante un aggiornamento.
  const old = (await caches.keys()).filter(k => k.startsWith(prefix) && k !== nameCache);
  const previous = old.length ? await caches.open(old[old.length-1]) : null;
  const job = async () => {
    while (queue.length) {
      const [path, expected] = queue.shift();
      let response = await c.match(url(path));
      if (!response && previous) response = await previous.match(url(path));
      if (!response || await checksum(await response.clone().arrayBuffer()) !== expected) {
        response = await fetch(url(path), {cache: 'reload'});
        if (!response.ok || await checksum(await response.clone().arrayBuffer()) !== expected)
          throw new Error('Risorsa incompleta: '+path);
      }
      await c.put(url(path), response);
      done++;
      for (const client of clients) client.postMessage({tipo: 'progresso', done, total});
    }
  };
  await Promise.all(Array.from({length:6}, job));
  const inventory = await fetch(url('risorse.js'), {cache:'reload'});
  if (!inventory.ok || !(await inventory.clone().text()).startsWith('const versione = "'+versione+'";'))
    throw Error('Versione in aggiornamento');
  await c.put(url('risorse.js'), inventory);
}
self.addEventListener('install', e => e.waitUntil(download()));
self.addEventListener('message', e => {
  if (e.data === 'aggiorna') e.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) {
    if (k.startsWith(prefix) && k !== nameCache) await caches.delete(k);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  const u = new URL(r.url);
  if (r.mode === 'navigate') u.search = '';
  const resource = u.href === url('./') ? url('index.html') : u.href;
  if (!paths.has(resource)) return;
  e.respondWith((async () => {
    const c = await caches.open(nameCache);
    const cached = await c.match(resource);
    if (cached) return cached;
    const result = await fetch(r);
    if (result.ok) await c.put(resource, result.clone());
    return result;
  })());
});
