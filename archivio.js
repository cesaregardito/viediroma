"use strict";
// Gli edifici sono tenuti in forma compatta. Solo i riquadri visibili
// vengono espansi in poligoni. Nessuna richiesta dipende dalla posizione.
const archivio = (() => {
  const tiles = new Map();
  let fallback;
  async function expand(input) {
    const blob = new Blob(input);
    if (typeof DecompressionStream === 'function') {
      const stream = blob.stream().pipeThrough(new DecompressionStream('gzip'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if (!fallback) fallback = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'inflate.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
    await fallback;
    return window.unzipRoma(new Uint8Array(await blob.arrayBuffer()));
  }

  function reader(bytes) {
    let pos = 0;
    function uint() {
      let value = 0;
      for (let shift = 0; shift <= 28 && pos < bytes.length; shift += 7) {
        const part = bytes[pos++];
        value |= (part & 127) << shift;
        if (part < 128) return value;
      }
      throw Error('Coordinata non valida');
    }
    function geometry(x = 0, y = 0) {
      const n = uint(), rows = new Array(n);
      for (let j = 0; j < n; j++) {
        const size = uint(), row = new Array(size);
        if (size % 2) row[0] = uint();
        for (let i = size % 2; i < size; i += 2) {
          const a = uint(), b = uint();
          x += (a >>> 1) ^ -(a & 1);
          y += (b >>> 1) ^ -(b & 1);
          row[i] = x; row[i+1] = y;
        }
        rows[j] = row;
      }
      return rows;
    }
    function slice(n) {
      pos += n;
      if (pos > bytes.length) throw Error('Carta incompleta');
      return bytes.subarray(pos-n, pos);
    }
    return {uint, geometry, slice, more: () => pos < bytes.length};
  }
  async function load() {
    const resources = await distribuzione.pronta;
    const index = await (await resources.get('dati/indice.json')).json();
    const input = {}, jobs = [];
    let done = 0;
    for (const [name, pieces] of Object.entries(index)) {
      input[name] = new Array(pieces.length);
      pieces.forEach(([path, len], i) => jobs.push(async () => {
        const bytes = await (await resources.get('dati/'+path)).arrayBuffer();
        if (bytes.byteLength !== len) throw Error('Dati incompleti');
        input[name][i] = bytes;
        done++;
        if (!resources.offline) distribuzione.avanza(done, total);
      }));
    }
    const total = jobs.length;
    await Promise.all(Array.from({length: 6}, async () => {
      while (jobs.length) await jobs.shift()();
    }));
    document.querySelector('#cover p').textContent = 'Apro la mappa di Roma…';
    const roads = reader(await expand(input.strade)), ways = {};
    const terrain = roads.geometry(), count = roads.uint();
    for (let i = 0; i < count; i++) ways[roads.uint()] = roads.geometry();
    if (roads.more()) throw Error('Errore nello stradario');
    const block = reader(await expand(input.edifici));
    while (block.more()) {
      const x = block.uint()-1000, y = block.uint()-1000;
      tiles.set(x+'_'+y, block.slice(block.uint()));
    }
    const text = JSON.parse(new TextDecoder().decode(await expand(input.testi)));
    return [text.places, text.stories, ways, terrain, Array.from(tiles.keys()),
            text.facts, text.atlante, text.biografie, text.edizione, text.percorsi];
  }
  function tile(key) {
    const [x,y] = key.split('_').map(Number);
    return reader(tiles.get(key)).geometry(x*1500, y*1500);
  }
  return {load, tile};
})();
