'use strict';
const fs = require('node:fs'), vm = require('node:vm'), a = require('node:assert/strict');
const path = require('node:path');
const source = fs.readFileSync(path.resolve(__dirname,'../telefono.js'),'utf8');
const local={lang:'it_IT',localService:true}, online={lang:'it-IT',localService:false,default:true};
const wait = () => new Promise(done => setImmediate(done));
function fixture(voices=[online,local],confirm=true){
 const events=[], speaking=[], timers=new Map(), geo=[],gpsCleared=[], released=[], held=[], hooks={}, asks=[], synthHooks=new Map();
 const synth={getVoices:()=>voices,speak:u=>speaking.push(u),cancel:()=>speaking.at(-1)?.onerror?.({error:'canceled'}),addEventListener:(k,v)=>synthHooks.set(k,v),removeEventListener:(k,v)=>{if(synthHooks.get(k)===v)synthHooks.delete(k)}};
 const window={speechSynthesis:synth, onNative:(...args)=>events.push(args),SpeechSynthesisUtterance:class {constructor(t){this.text=t}},
   confirm:m=>{asks.push(m);return confirm},addEventListener:(k,f)=>hooks[k]=f};
 const document={hidden:false,addEventListener:(k,f)=>hooks[k]=f};
 const navigator={geolocation:{watchPosition:(yes,no,options)=>geo.push({yes,no,options})-1,clearWatch:id=>gpsCleared.push(id)},
   wakeLock:{request:async kind=>{a.equal(kind,'screen'); const l={addEventListener:()=>{},release:async()=>{released.push(l)}}; held.push(l);return l}}};
 const ctx=vm.createContext({...window,window,navigator,document,setTimeout:(cb,t)=>{timers.set(cb,t);return cb},clearTimeout:cb=>timers.delete(cb)});
 const src=source.replace('window.Roma = {speak','window.utils = {pronuncia,frasi}; window.Roma = {speak');
 vm.runInContext(src,ctx);
 const hide=b=>{document.hidden=b;hooks.visibilitychange()};
 const trigger=t=>{for(const [cb,ms] of timers)if (ms===t){timers.delete(cb);cb();return}throw Error('timer '+t)};
 return {r:window.Roma,utils:window.utils,env:ctx,events,speaking,timers,geo,gpsCleared,released,held,hooks,synthHooks,asks,hide,trigger};
}
async function all(){
 const {r,utils,events,speaking,timers,geo,gpsCleared,released,held,hooks,asks,hide,trigger}=fixture();
 for(const [src,dest] of [
  ["Via Nicolo' III. Papa Paolo VI.","Via Nicolò terzo. Papa Paolo sesto."],
  ["Giovanni Paolo I e Giovanni XXIII","Giovanni Paolo primo e Giovanni ventitreesimo"],
  ["Ferraris IV. Nell’XI secolo.","Ferraris quarto. Nell’undicesimo secolo."],
  ["Tra il III e il IV secolo","Tra il terzo e il quarto secolo"],
  ["Viale XXI Aprile","Viale ventuno Aprile"],
  ["Via della VII Coorte","Via della settima Coorte"],
  ["I raggi X. Una V aperta. Via IV Novembre.","I raggi X. Una V aperta. Via IV Novembre."],
  ["Via I XXV della Campagna Romana","Via I venticinque della Campagna Romana"]]){
    r.speak(src);
    const u=speaking.at(-1);a.equal(u.text,dest);a.equal(u.voice,local);a.equal(u.lang,'it-IT');
    u.onstart();u.onend();a.deepEqual(events.pop(),['ended','']);a.equal(timers.size,0);
 }
 a.equal(asks.length,0);
 const text='Tra il terzo e il quarto secolo. '.repeat(50).trim();
 r.speak(text);
 const current=[];
 while (!events.length){const u=speaking.at(-1);current.push(u.text);u.onstart();u.onend();a(current.length<50)}
 a(current.length>5);a.equal(current.join(' '),text);a.deepEqual(events.pop(),['ended','']);
 r.speak(text);const stale=speaking.at(-1);r.stop();a.deepEqual(events.pop(),['ended','']);
 r.speak('Testo');stale.onend();stale.onerror({});a.equal(events.length,0);
 trigger(10000);a.equal(events.pop()[0],'voiceError');a.equal(timers.size,0);
 r.keepOn(true);a.equal(speaking.at(-1).volume,0);r.follow(true);await wait();
 a.equal(held.length,1);a.equal(geo.length,1);a.equal(geo[0].options.maximumAge,0);a(geo[0].options.enableHighAccuracy);
 const t=Date.now(),point=(timestamp,accuracy=5,latitude=41.9,longitude=12.5)=>({timestamp,coords:{latitude,longitude,accuracy}});
 const feed=geo[0].yes;
 feed(point(t-25000));feed(point(t+5000));feed(point(t,4,100));feed(point(t,4,NaN));a.equal(events.length,0);
 feed(point(t));a.deepEqual(events.pop(),['fix','41.9,12.5,5,0']);
 feed(point(t));feed(point(t-1,1));a.equal(events.length,0);
 feed(point(t+1,0));a.deepEqual(events.pop(),['fix','41.9,12.5,0,1']);
 feed(point(t+2,850));a.deepEqual(events.pop(),['fix','41.9,12.5,850,0']);
 trigger(30000);a.deepEqual(events.splice(0).map(e=>e[0]),['waiting','message']);
 geo[0].no({code:2});a.equal(events.length,0);
 r.speak('Lettura');hide(true);hooks.pagehide();await wait();
 a.deepEqual(gpsCleared,[0]);a.deepEqual(events.splice(0).map(e=>e[0]),['ended','waiting']);a.equal(released.length,1);a.equal(timers.size,0);
 feed(point(t+3));geo[0].no({code:1});a.equal(events.length,0);
 hide(false);hooks.pageshow();await wait();a.equal(held.length,2);a.equal(geo.length,2);
 geo[1].no({code:1});a.equal(events.pop()[0],'denied');r.follow(false);r.keepOn(false);
 await wait();a.equal(released.length,2);a.deepEqual(gpsCleared,[0,1]);a.equal(timers.size,0);
 const race=fixture();race.r.keepOn(true);race.r.keepOn(false);await wait();a.equal(race.released.length,1);
 const denied=fixture([online],false);denied.r.speak('Una via');a.equal(denied.asks.length,1);a.equal(denied.speaking.length,0);a.equal(denied.events.pop()[0],'voiceError');
 const accepted=fixture([online],true);accepted.r.keepOn(true);a.equal(accepted.speaking.length,0);a.equal(accepted.asks.length,0);accepted.r.speak('Una via');a.equal(accepted.speaking.pop().voice,online);accepted.r.speak('Altra via');a.equal(accepted.asks.length,1);
 const empty=fixture([]);empty.r.speak('Una via');empty.trigger(1800);a.equal(empty.events.pop()[0],'voiceError');a.equal(empty.synthHooks.size,0);a.equal(empty.speaking.length,0);
 const voices=[];const delayed=fixture(voices);delayed.r.speak('Una via');voices.push(local);delayed.synthHooks.get('voiceschanged')();a.equal(delayed.speaking.length,1);a.equal(delayed.synthHooks.size,0);delayed.r.stop();a.equal(delayed.timers.size,0);
 const noGPS=fixture();delete noGPS.env.navigator.geolocation;noGPS.r.follow(true);await wait();a.deepEqual(noGPS.events.map(e=>e[0]),['cancelled','message']);noGPS.r.follow(false);
 console.log('OK • GPS, limiti di accuratezza, sospensione e ripristino, schermo, sintesi vocale, permessi, rete, pronuncia.');
 if(!process.argv[2])return;const dir=path.resolve(process.argv[2]);
 if(!fs.existsSync(dir))return;
 const raw=k=>JSON.parse(fs.readFileSync(path.join(dir,k+'.json'),'utf8'));
 const places=raw('places'),records={...raw('atlante'),...raw('stories')};
 let changed=0,max=0,overlong=0;
 for (const [i,row] of Object.entries(records)){
  const src=[places[i][0]+'.',...row.slice(1,4).filter(Boolean)].join(' ');
  const text=utils.pronuncia(src);a.equal(utils.pronuncia(text),text);
  if(text!==src)changed++;
  a.equal(text.trim().replace(/\s+/g,' '),utils.frasi(text).join(' ').replace(/\s+/g,' '));
  for(const s of utils.frasi(text)){max=Math.max(s.length,max);if(s.length>155)overlong++}
 }
 a.equal(Object.keys(records).length,16521);a.equal(overlong,0);
 console.log('OK • 16.521 testi ricomposti senza omissioni, '+changed+' adattati per la voce, max '+max+' caratteri per segmento.');
}
all().catch(e=>{console.error(e);process.exitCode=1});
