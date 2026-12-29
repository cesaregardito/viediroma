// Da Node 20, eseguire con node tests/mappa.cjs. Nessuna dipendenza esterna.
'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const file = name => readFileSync(resolve(__dirname, '..', name));
const noop = () => {};
const W=1363, H=936, sidebar=390;
const frames=[], captured=new Set(), selected=[];
let time=10000;
const canvas2d = new Proxy({
  measureText: text => ({width:text.length*5.8})
}, {get:(o,k) => o[k] ?? noop});
function rect(left,top,width,height) {
  return {
    style:{setProperty:noop}, dataset:{}, classList:{contains:()=>false,add:noop,remove:noop,toggle:noop},
    offsetWidth:width,offsetHeight:height,clientWidth:width,clientHeight:height,offsetTop:top,
    getBoundingClientRect:()=>({left,top,width,height,right:left+width,bottom:top+height}),
    addEventListener:noop
  };
}
const cv = {...rect(0,0,W,H),getContext:()=>canvas2d,
  setPointerCapture:id=>captured.add(id),
  hasPointerCapture:id=>captured.has(id),
  releasePointerCapture:id=>captured.delete(id)
};
const elements = {
  map:cv, sheet:rect(0,192,sidebar,H-192), bar:rect(0,0,sidebar,192),
  ref:rect(410,H-47,190,24), locate:rect(W-71,H-72,49,49),
  zoom:rect(W-71,H-178,48,90), scale:rect(0,0,70,6)
};
const ctx=vm.createContext({
  Blob, Response, TextDecoder, DecompressionStream, Path2D:class {},
  innerWidth:W,innerHeight:H,devicePixelRatio:1,performance:{now:()=>time},
  Date:class extends Date {static now(){return time}},
  addEventListener:noop, matchMedia:()=>({matches:true}),getComputedStyle:()=>({visibility:'visible'}),
  requestAnimationFrame:fn=>frames.push(fn),setTimeout,clearTimeout,
  document:{
    fonts:{ready:Promise.resolve()}, documentElement:rect(0,0,W,H), addEventListener:noop,
    getElementById:id=>elements[id],querySelector:()=>({})
  },
  distribuzione:{pronta:Promise.resolve({offline:true,get:path=>new Response(file(path))})}
});
vm.runInContext('globalThis.window=globalThis',ctx);
for(const path of ['archivio.js','map.js'])vm.runInContext(file(path).toString(),ctx,{filename:path});
const map=vm.runInContext('mapView',ctx);
function paint(){while(frames.length) frames.shift()(time)}
function event(type, x, y, pointerType='mouse', pointerId=1) {
  const pressed=type==='pointerdown'||type==='pointermove';
  const e={type,clientX:x,clientY:y,pointerType,pointerId,button:0,buttons:pressed?1:0,
    isPrimary:true,timeStamp:++time,detail:type==='click'?1:0,preventDefault:noop,stopPropagation:noop,
    currentTarget:cv,target:cv};
  cv['on'+type](e);
}
function gesture(from,to=from,kind='mouse',id=1) {
  time+=1000;
  event('pointerdown',...from,kind,id);
  if(from!==to)event('pointermove',...to,kind,id);
  event('pointerup',...to,kind,id);
  captured.delete(id);
  event('lostpointercapture',...to,kind,id);
  // Il clic di compatibilità può seguire il rilascio anche dopo un trascinamento.
  event('click',...to,kind,id);
  paint();
}
async function run(){
  const [places,stories,ways,terrain,keys,,atlas,,recent]=await vm.runInContext('archivio.load()',ctx);
  const highlights={...stories};
  for(const [id,row] of Object.entries(atlas))
    if(row[6]!=='Composizione automatica'&&places[id][1]!==null)highlights[id]=row;
  for(const id of recent)if(places[id][1]!==null)highlights[id]=atlas[id]||stories[id];
  map.init(places,highlights,ways,terrain,keys,id=>selected.push(id),noop);
  const center=places[3111].slice(1,3);
  function reset(){
    selected.length=0;
    map.select(3111,center,true,true);
    paint();
    const [x,y]=map.project(...center);
    assert.equal(x,876.5); assert.ok(Math.abs(y-458.64)<0.001);
  }
  const pantheon=[1245,597],navona=[1039,578];
  assert.equal(places[9528][0],'Piazza della Rotonda');
  assert.equal(places[7683][0],'Piazza Navona');
  for(const [target,id] of [[pantheon,9528],[[1245,626],9528],[navona,7683]]){
    reset();
    gesture(target);
    assert.deepEqual(selected,[id],'Clic singolo su '+places[id][0]);
    reset();
    gesture(target,target,'touch',id);
    assert.deepEqual(selected,[id],'Tocco e clic di compatibilità su '+places[id][0]);
    reset();
    time+=1000;
    event('click',...target);
    assert.deepEqual(selected,[id],'Clic senza eventi puntatore su '+places[id][0]);
  }
  reset();
  gesture(navona,pantheon);
  assert.notDeepEqual([...map.xy()],[...center],'Il trascinamento deve spostare la mappa');
  assert.deepEqual(selected,[],'Il trascinamento non deve selezionare una via');
  reset();
  event('pointerdown',...navona,'touch',92);
  captured.delete(92);
  event('lostpointercapture',...navona,'touch',92);
  gesture(pantheon,pantheon,'touch',93);
  assert.deepEqual(selected,[9528],'Il nuovo tocco deve funzionare dopo la perdita della cattura');
  console.log('OK · Pantheon, Piazza Navona, clic diretto, tocco senza duplicati, trascinamento e cattura interrotta');
}
run().catch(e=>{console.error(e);process.exitCode=1});
