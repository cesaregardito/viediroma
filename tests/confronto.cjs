// Node 20+. Eseguire dalla radice del sito con una copia dei dati Android.
// node tests/confronto.cjs --assets /percorso/app/src/main/assets --web .
// Carica i file JavaScript locali dell'app. Usare solo una copia attendibile.
'use strict';

const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { resolve } = require('node:path');
const { parseArgs } = require('node:util');
const vm = require('node:vm');

const { values } = parseArgs({options: {
  assets: { type: 'string' },
  web: { type: 'string', default: '.' },
}});
if (!values.assets) {
  console.error('Uso: node tests/confronto.cjs --assets /percorso/app/src/main/assets [--web .]');
  process.exit(2);
}
const file = (base, path) => readFileSync(resolve(base, path));
const web = path => file(values.web, path);
const catalog = JSON.parse(web('dati/indice.json'));
const chunks = Object.values(catalog).flat();
const expected = chunks.map(([name]) => name).sort();
assert.deepStrictEqual(readdirSync(resolve(values.web, 'dati')).filter(n => n.endsWith('.bin')).sort(), expected);
for (const [name, size] of chunks) {
  const data = web('dati/' + name);
  assert.equal(data.length, size, name);
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12);
  assert.ok(name.endsWith('-' + hash + '.bin'), 'Contenuto diverso da quello indicato da ' + name);
}
console.log('Parti verificate:', chunks.length, '· byte complessivi:', chunks.reduce((n,[,s]) => n+s, 0));

async function compare(native) {
  const requested = [];
  let scripts = 0;
  const run = path => vm.runInContext(web(path).toString(), ctx, {filename: path});
  const ctx = vm.createContext({
    Blob, Response, TextDecoder,
    DecompressionStream: native ? DecompressionStream : undefined,
    document: {
      querySelector: () => ({}),
      createElement(tag) { assert.equal(tag, 'script'); return {}; },
      head: { append(script) {
        assert.equal(script.src, 'inflate.js');
        scripts++;
        run(script.src);
        script.onload();
      } },
    },
    distribuzione: {
      pronta: Promise.resolve({
        offline: true,
        get(path) {
          requested.push(path);
          return new Response(web(path));
        },
      }),
    },
  });
  vm.runInContext('globalThis.window = globalThis',ctx);
  run('archivio.js');
  const archive = vm.runInContext('archivio',ctx);
  const loadJSON = vm.runInContext('JSON.parse',ctx);
  const original = key => loadJSON(file(values.assets, key+'.json').toString());
  const tables = await archive.load();
  assert.equal(scripts, native ? 0 : 1);
  const keys = ['places','stories','ways','terrain','blocks','facts','atlante','biografie','edizione','percorsi'];
  assert.equal(tables.length, keys.length);
  const result = Object.fromEntries(keys.map((key,i) => [key,tables[i]]));
  for (const key of keys) {
    if (key === 'blocks') continue;
    assert.deepStrictEqual(result[key], original(key), 'Valori diversi da '+key+'.json');
  }
  const blocks = [...original('blocks')].sort();
  assert.deepStrictEqual([...result.blocks].sort(), blocks);
  assert.deepStrictEqual(readdirSync(resolve(values.assets,'blocks')).filter(n => n.endsWith('.json')).sort(),
    blocks.map(k => k+'.json').sort());
  let paths = 0;
  for (const key of blocks) {
    const tile = archive.tile(key);
    assert.deepStrictEqual(tile, original('blocks/'+key), 'Geometria diversa nel riquadro '+key);
    paths += tile.length;
  }
  assert.deepStrictEqual(requested.sort(), ['dati/indice.json', ...expected.map(n => 'dati/'+n)].sort());
  const cards = Object.keys({...result.stories, ...result.atlante});
  assert.equal(cards.length, Object.keys(result.stories).length + Object.keys(result.atlante).length);
  assert.ok(cards.every(id => Object.hasOwn(result.places, id)));
  console.log(native ? 'DecompressionStream' : 'inflate.js', '· dati identici', {
    schede: cards.length, luoghi: Object.keys(result.places).length,
    vociConGeometria: Object.keys(result.ways).length, elementiTerreno: result.terrain.length,
    riquadri: blocks.length, elementiRiquadri: paths,
  });
}

compare(true).then(() => compare(false)).catch(error => {
  console.error(error.stack);
  process.exitCode = 1;
});
