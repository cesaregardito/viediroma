// Node 20+, senza dipendenze. Dalla radice del sito: node tests/racconti.cjs
'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {gunzipSync} = require('node:zlib');
const vm = require('node:vm');
const file = name => readFileSync(resolve(__dirname, '..', name));
const {testi} = JSON.parse(file('dati/indice.json'));
const packed = Buffer.concat(testi.map(([name]) => file('dati/'+name)));
const {stories, atlante, places, biografie:profili, percorsi} = JSON.parse(gunzipSync(packed));
const library = {...stories, ...atlante};
const main = file('main.js').toString();
const norm = main.match(/^const norm\s*=.*$/m)?.[0];
const source = main.split('// INIZIO INDICE RACCONTI')[1]?.split('// FINE INDICE RACCONTI')[0];
assert.ok(norm && source, 'Definizione dell’indice o normalizzazione mancante');
const {all, topics, zones} = vm.runInNewContext(norm+'\n'+source+'\nbuildStoryIndex()',
  {library, places, profili, percorsi}, {filename:'indice-racconti.js'});

// Confrontare anche le lunghezze permette di individuare schede duplicate.
function exact(rows, expected, label) {
  const ids = new Set(expected.map(Number));
  assert.equal(rows.length, ids.size, label);
  for (const {id} of rows) assert.ok(ids.delete(id), label+' · ID duplicato o inatteso '+id);
}
const ids = Object.keys(library);
assert.equal(ids.length, 16521);
exact(all, ids, 'Tutte le schede');
exact([...zones.values()].flat(), ids, 'Zone');
for (const [zone, rows] of zones)
  for (const {id} of rows) assert.equal(zone, library[id][0], 'Zona della scheda '+id);
for (const {initial} of all) assert.match(initial, /^[A-Z#]$/);
const themes = ['local','bio','geo','words','myth','open'];
for (const key of themes) assert.ok(topics.get(key)?.length, 'Tema assente '+key);
exact(themes.flatMap(key => topics.get(key)), ids, 'Temi');
assert.equal(topics.get('bio').length, 8235);
exact(topics.get('bio'), Object.keys(profili), 'Biografie');
assert.equal(topics.get('compare').length, 540);
exact(topics.get('compare'), Object.keys(percorsi.confronti), 'Confronti');

const byId = new Map(all.map(row => [row.id, row]));
for (const [key, count] of Object.entries({
  ed17:500, ed18:232, ed19:117, ed110:320, ed111:3498, ed112:543, revisioni:161, ed114:2393, ed115:516
})) {
  assert.equal(percorsi[key]?.length, count, key);
  for (const id of percorsi[key]) assert.ok(byId.has(id), key+' · scheda mancante '+id);
}
for (const [name, letter] of [['Piazza Navona','N'],['Via dei Coronari','C']]) {
  assert.equal(all.find(row => places[row.id][0] === name)?.initial, letter, name);
}
console.log('Indice verificato su', all.length, 'schede,', zones.size, 'zone, 6 temi, 540 confronti e 9 edizioni.');
