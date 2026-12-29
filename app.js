"use strict";
const distribuzione = (() => {
  const el = id => document.getElementById(id);
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)');
  let promptInstall, ready = false, registration, offline = false, sessionInstalled = false;
  const installed = () => standalone.matches || !!navigator.standalone || sessionInstalled;
  function sync() {
    const chosen = installed();
    el('install').hidden = chosen;
    el('setup-title').textContent = chosen ? 'Vie di Roma' : 'Installa Vie di Roma';
    el('intro').hidden = chosen;
    el('directions').hidden = chosen;
    el('nativeInstall').hidden = chosen || !promptInstall;
    el('ios').hidden = android;
    el('android').hidden = apple;
    el('cacheState').textContent = offline ? 'Mappa e racconti disponibili offline' :
      'Per ora serve la connessione';
    el('cacheState').classList.toggle('ok',offline);
    el('offlineTip').textContent = (offline ? chosen ? '' : 'Dopo l’installazione, apri l’app una volta con Internet. ' :
      'Per salvare la guida, controlla lo spazio disponibile e riapri l’app con Internet. ') +
      'Per ascoltare offline serve una voce italiana sul dispositivo.';
  }
  function apri() {
    sync();
    const box = el('setup');
    if (box.showModal) box.showModal();
    else box.setAttribute('open','');
  }
  function close() {
    const box = el('setup');
    if (box.close) box.close(); else box.removeAttribute('open');
  }
  el('install').onclick = apri;
  el('dismiss').onclick = close;
  el('setup').onclick = event => {
    if (event.target !== el('setup')) return;
    const {left, right, top, bottom} = event.target.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
  };
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptInstall = event;
    sync();
  });
  el('nativeInstall').onclick = async () => {
    const p = promptInstall;
    if (!p) return;
    promptInstall = null;
    try {
      await p.prompt();
      if ((await p.userChoice).outcome === 'accepted') close();
    } catch (_) { /* Restano visibili le istruzioni del browser. */ }
    sync();
  };
  window.addEventListener('appinstalled', () => {sessionInstalled = true; close(); sync();});
  standalone.addEventListener?.('change', sync);
  sync();

  function avanza(done,total) {
    const percentage = Math.round(100*done/total);
    el('progress').value = percentage;
    el('cover').querySelector('p').textContent = 'Mappa e racconti · '+percentage+'%';
  }
  function annuncia() {
    if (ready && registration?.waiting) {
      notice('È disponibile una nuova edizione.', 'Aggiorna', () => {
        const worker = registration.waiting;
        if (!worker) { location.reload(); return; }
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {once:true});
        worker.postMessage('aggiorna');
      }, 15000);
    }
  }
  async function online(path) {
    const response = await fetch(path);
    if (!response.ok) throw Error('Non disponibile: '+path);
    return response;
  }
  async function abilita() {
    const remote = {offline:false, get:online};
    if (!('serviceWorker' in navigator) || !window.isSecureContext || !('caches' in window)) return remote;
    const sw = navigator.serviceWorker;
    try {
      sw.addEventListener('message', e => {
        if (e.data?.tipo === 'progresso' && !ready && !offline) avanza(e.data.done,e.data.total);
      });
      registration = await sw.register('./sw.js', {scope:'./',updateViaCache:'none'});
      function follow() {
        const worker = registration.installing;
        if (worker) worker.addEventListener('statechange', () => {
          if (worker.state === 'installed') setTimeout(annuncia,100);
        });
      }
      registration.addEventListener('updatefound',follow);
      follow();
      if (!registration.active) {
        await new Promise((resolve,reject) => {
          const worker = registration.installing;
          const limit = setTimeout(() => reject(Error('Connessione lenta')), 90000);
          sw.ready.then(() => {clearTimeout(limit); resolve();});
          function check() {
            if (worker?.state === 'redundant') {clearTimeout(limit); reject(Error('Installazione interrotta'));}
          }
          worker?.addEventListener('statechange',check);
          check();
        });
      }
      const key = 'vie-di-roma:' + registration.scope + ':' + versione;
      if (!await caches.has(key)) return remote;
      const cache = await caches.open(key);
      const keys = new Set((await cache.keys()).map(r => r.url));
      const files = Object.keys(risorse).concat('risorse.js');
      offline = files.every(p => keys.has(new URL(p,registration.scope).href));
      sync();
      return {offline, get:async path => (await cache.match(new URL(path,registration.scope).href)) || online(path)};
    } catch (_) {
      // Il rifiuto della memorizzazione locale non impedisce la consultazione online.
      return remote;
    }
  }
  return {pronta:abilita(), apri, avanza, avviata:() => {
    ready = true;
    sync();
    if (!offline) notice('Mappa aperta online. Copia offline non disponibile.','Dettagli',apri,7000);
    annuncia();
  }};
})();
