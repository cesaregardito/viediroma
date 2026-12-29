"use strict";
const paths={
 install:'M12 3V15M6 9L12 15L18 9M3 15V19Q3 21 5 21H19Q21 21 21 19V15',
 share:'M12 15V2M7 7L12 2L17 7M6 10H4V22H20V10H18',
 plus:'M5 12H19M12 5V19',minus:'M5 12H19',close:'M5 5L19 19M19 5L5 19',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0ZM16 16l5.5 5.5',
 bookmark:'M6 3H18Q19 3 19 4V21L12 16.7L5 21V4Q5 3 6 3Z',
 pin:'M20 10C20 16 12 22 12 22C12 22 4 16 4 10A8 8 0 1 1 20 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10Z',
 locate:'M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12ZM12 1V4M12 20V23M1 12H4M20 12H23M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12Z',
 book:'M12 6Q7 3 2 4V19Q7 18 12 21Q17 18 22 19V4Q17 3 12 6V21',
 walk:'M15.8 3.3a1.8 1.8 0 1 1-3.6 0a1.8 1.8 0 1 1 3.6 0ZM6 13L7 9L12 7L16 11L20 12M12 7L10 14L15 17L16 22M10 14L8 18L4 21',
 info:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM11 11H12V17M11 17H13M12 7V7.2',
 play:'M6 4Q6 2 8 3L21 11Q22.5 12 21 13L8 21Q6 22 6 20Z',stop:'M5 5H19V19H5Z',
 back:'M20 12H4M11 5L4 12L11 19',up:'M5 15L12 8L19 15',next:'M9 5L16 12L9 19',link:'M5 19L19 5M6 5H19V18',
 star:'M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z'
};
const icon=(name,solid=false)=>'<svg viewBox="0 0 24 24" fill="'+(solid?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
Array.from(document.querySelectorAll('[data-icon]')).forEach(el=>el.innerHTML=icon(el.dataset.icon,el.dataset.icon==='play'));
const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const fmt=n=>n.toString().replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const host=window.Roma;
const rioni=['Monti','Trevi','Colonna','Campo Marzio','Ponte','Parione','Regola','Sant’Eustachio','Pigna','Campitelli','Sant’Angelo','Ripa','Trastevere','Borgo','Esquilino','Ludovisi','Sallustiano','Castro Pretorio','Celio','Testaccio','San Saba','Prati'];
const rn='I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII'.split(' ');
const area=s=>{let i=rioni.findIndex(n=>norm(n)===norm(s));return i===-1?s:'Rione '+rn[i]+' · '+s};
const where=i=>places[i][1]===null?null:places[i].slice(1,3);
const pressed=(id,b)=>$(id).setAttribute('aria-pressed',String(b));
let places,stories,atlante,profili,library,highlights,facts,ways,all,rich,searchTerms,newStories,storyText,percorsi;
let selection=0,point=null,speech='',playing=false,expanded=false,mode='',order='near',max=65,list=[],timer,watch=false,walk=false,fix=null,currentStreet=0,candidate=0,streak=0,firstTime=0,source='map',lastFix=0;
let saved=new Set(),heard=new Set(),autoPending=0,walkTimer=0,precise=false;
try{saved=new Set(JSON.parse(localStorage.getItem('vie-di-roma.preferiti.1')||'[]'))}catch(_){}
function notice(text,act='',fn=null,ms=3900){
 clearTimeout(timer);const box=$('snack'),button=box.lastElementChild;box.hidden=!text;
 box.firstElementChild.textContent=text;button.hidden=!act;button.textContent=act;button.onclick=()=>{notice('');if(fn)fn()};
 if(text)timer=setTimeout(()=>{box.hidden=true},ms)
}
const stopPunctuation=s=>/[.?!»]$/.test(s)?s:s+'.';
function bioData(g){
 if(!g)return [];
 let parts=[];
 const clip=(v,n=1)=>v&&v.filter(t=>t.length<100).slice(0,n).join(', ');
 let bp=clip(g.P19),dp=clip(g.P20),op=(g.P800||[]).filter(t=>t.length<100).slice(0,3),uni=clip(g.P69),prize=clip(g.P166,2),grave=clip(g.P119);
 const prep=a=>/^L['’]/.test(a)?'all’'+a.slice(2):/^La /.test(a)?'alla '+a.slice(3):/^Il /.test(a)?'al '+a.slice(3):/^A/.test(a)?'ad '+a:'a '+a;
 if(bp&&dp)parts.push(bp===dp?g.n+' nacque e morì '+prep(bp)+'.':g.n+' nacque '+prep(bp)+' e morì '+prep(dp)+'.');
 else if(bp)parts.push(g.n+' nacque '+prep(bp)+'.');
 if(op.length)parts.push('Tra le opere si ricorda'+(op.length>1?'no ':' ')+op.join(', ')+'.');
 if(uni)parts.push('Fra i luoghi di formazione, '+uni+'.');
 if(prize)parts.push('Tra i riconoscimenti, '+prize+'.');
 if(grave)parts.push('Luogo di sepoltura, '+grave+'.');
 return parts
}
// Per una scheda bastano quattro risultati. A parità di distanza resta
// l’ordine originale di rich. L’elenco Dintorni continua a includerli tutti.
let puntiStorie;
function nearStories(x,y,except,limit=Infinity,skip=[]){
 if(!puntiStorie)puntiStorie=rich.filter(i=>places[i][1]!==null).map(id=>({id,x:places[id][1],y:places[id][2]}));
 const best=[];
 let cutoff=Infinity;
 for(const p of puntiStorie){
  if(p.id===except)continue;
  const dx=x-p.x,dy=y-p.y,q=dx*dx+dy*dy;
  if(q>cutoff||skip.includes(p.id))continue;
  const d=distance(x,y,p.x,p.y);
  if(limit===Infinity){best.push({id:p.id,d});continue}
  let idx=best.length;
  while(idx&&best[idx-1].d>d)idx--;
  if(idx<limit){
   best.splice(idx,0,{id:p.id,d});
   if(best.length>=limit){
    best.length=limit;
    cutoff=best[limit-1].d**2*(1+1e-12)
   }
  }
 }
 return limit===Infinity?best.sort((a,b)=>a.d-b.d):best
}
function geography(f){
 const [q,town,region,dir,km]=f[7];
 return 'Dal centro di Roma a '+town+' ci sono circa '+km+' chilometri in linea d’aria, in direzione '+dir+'.'
}
function noteFor(i){
 const s=library[i],d=facts[i];if(s)return s[1];
 if(d&&d[0])return stopPunctuation(d[0]);
 if(d&&d[3])return 'Il Comune classifica questo nome nel gruppo «'+d[3]+'».';

 return 'Il nome compare sulla mappa. Per questa strada manca ancora una ricostruzione verificata.'
}
function refs(items){
 return '<div class="sources">'+items.filter((a,j)=>a&&a[0]&&items.findIndex(b=>b&&b[0]===a[0])===j&&/^https:\/\//.test(a[0])).map(([url,title])=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(title)+icon('link')+'</a>').join('')+'</div>'
}
function sourceName(u){
 const link=new URL(u),page=link.hash.match(/^#page=(\d+)$/);
 const label=sourceLabel(u);
 const extra=/[.]pdf$/i.test(link.pathname)?' · PDF':'';
 return label+extra+(page?' · p. '+page[1]:'')
}
function sourceLabel(u){
 const d=new URL(u).hostname.replace(/^www\./,'');return ({'geoportale.comune.roma.it':'Roma Capitale · Viario','museicapitolini.org':'Musei Capitolini','centralemontemartini.org':'Centrale Montemartini','acs.cultura.gov.it':'Archivio centrale dello Stato','museociviltaromana.it':'Museo della Civiltà Romana','romasegreta.it':'RomaSegreta','turismoroma.it':'Turismo Roma','comune.roma.it':'Roma Capitale','sovraintendenzaroma.it':'Sovrintendenza Capitolina','parcoarcheologicoappiaantica.it':'Parco archeologico dell’Appia Antica','romasparita.eu':'Roma Sparita','treccani.it':'Treccani','wikidata.org':'Wikidata · '+u.split('/').pop()})[d]||d
}
function markState(){
 const flag=saved.has(selection);pressed('mark',flag);$('mark').classList.toggle('on',flag);
 $('mark').innerHTML=icon('bookmark',flag);$('mark').setAttribute('aria-label',flag?'Rimuovi dai salvati':'Salva questa via');
 $('saved').classList.toggle('on',!!saved.size)
}
function renderCard(){
 let i=selection,s=library[i],f=facts[i],title=places[i][0];
 $('title').textContent=title;$('title').classList.toggle('long',title.length>=21);
 let tag=profili[i]?s[0]+' · '+(profili[i]==='Testo individuale'?'Biografia':profili[i]):s?(s[5]?s[0]+' · '+s[5]:area(s[0])):f?'Viario di Roma':'Sulla mappa';
 if(source==='gps')tag='Sei qui · ±'+Math.round(fix[2])+' m'+(s?'  ·  '+s[0]:'');
 $('badge').innerHTML=icon(source==='gps'?'locate':'pin')+esc(tag);
 const lead=noteFor(i);$('lead').textContent=lead;
 let parts=[title+'.',...(s?.[5]==='Origine da chiarire'?['L’origine del nome resta da chiarire.']:[]),lead],bio=f?bioData(f[5]):[];
 if(s)parts.push(...s.slice(2,4).filter(Boolean));else if(bio.length)parts.push(...bio);
 if(!s&&f&&f[7])parts.push(geography(f));
 speech=parts.join(' ').replace(/\bn\. (?=\d)/g,'numero ').replace(/\bS\. /g,'San ').replace(/\bV\.M\./g,'valor militare').replace(/\bsec\./g,'secolo');
 let sec=Math.ceil(speech.split(/\s+/).length/2.42);
 $('audio').lastElementChild.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
 markState();
 $('more').innerHTML='';
 $('vicine').innerHTML='';
 if(point&&innerWidth>=920){
  const around=nearStories(...point,i,3);
  $('vicine').innerHTML='<h3>Nelle vicinanze</h3>'+around.map(row).join('');
 }
 if(expanded)renderMore()
}
function renderMore(){
 const i=selection,s=library[i],f=facts[i];let out='',links=[];
 if(s){
  if(s[2])out+='<h3>La storia</h3><p>'+esc(s[2])+'</p>';
  if(s[3])out+='<div class="note"><div class="eyebrow">'+icon('star')+' Curiosità</div><p>'+esc(s[3])+'</p></div>';
  if(s[6]==='Identificazione da verificare')out+='<p class="sub">Alcuni dettagli rimangono incerti. Nelle fonti trovi i riferimenti per approfondire.</p>';
  else if((profili[i]&&profili[i]!=='Testo individuale')||(!profili[i]&&s[6]==='Composizione automatica'))out+='<p class="sub">Testo composto da dati aperti. Possibili errori di identificazione.</p>';
  for(const u of s[4]){
   const k=u.match(/viario\/(\d+)\/dettaglio/);
   links.push([u,k&&k[1]!=i&&places[k[1]]?'Viario · '+places[k[1]][0]:sourceName(u)])
  }
 }
 if(f){
  let b=bioData(f[5]);
  if(!s&&f[7]){
   out+='<h3>Il luogo sulla targa</h3><p>'+esc(geography(f))+'</p>';
   links.push(['https://www.wikidata.org/wiki/'+f[7][0],'Wikidata · '+f[7][1]])
  }
  if(b.length&&!s)out+='<h3>'+esc(f[5].n)+'</h3><p>'+esc(b.join(' '))+'</p>';
  if(f[2])out+='<h3>Il tracciato</h3><p>'+esc(f[2])+'</p>';
  const related=percorsi.collegati[i]||[];
  if(related.length)out+='<h3>Storie collegate</h3><div id="related">'+related.map(id=>row({id})).join('')+'</div>';
  if(f[1]||f[3]||(f[6]&&f[6][0]!==1)||percorsi.confronti[i]){
   out+='<details id="archivio"><summary>Archivio e riferimenti comunali</summary>';
   const confronto=percorsi.confronti[i];
   if(confronto)out+='<section class="confronto"><h3>Didascalia di Roma Capitale</h3><p>«'+esc(confronto[0])+'»</p><h3>Che cosa dicono le fonti</h3><p>'+esc(confronto[1])+'</p></section>';
   if(f[1])out+='<p>'+esc(f[1])+'</p>';
   if(f[3])out+='<p class="sub">Gruppo toponomastico · '+esc(f[3])+'</p>';
   if(f[6]&&f[6][0]!==1)out+='<h3>Nello stesso gruppo</h3>'+f[6].slice(1).map(id=>row({id})).join('');
   out+='</details>'
  }
  if(!where(i))out+='<p>Per questo nome manca un punto geografico. La mappa mantiene la posizione precedente.</p>';
  else if(!ways[i])out+='<p class="sub">La mappa mostra un punto indicativo. Per questo luogo manca il tracciato.</p>';
  links.push(['https://geoportale.comune.roma.it/sisto/viario/'+i+'/dettaglio','Roma Capitale · Viario']);
  if(f[4]&&!links.some(a=>a[0]===f[4]))links.push([f[4],sourceName(f[4])]);
  if(f[5]&&!s?.[5])links.push(['https://www.wikidata.org/wiki/'+f[5].q,'Wikidata · Dati biografici'])
 }
 if(point&&where(i)){
   const [x,y]=point;
   const location=where(i)||point;
   links.push(['https://www.openstreetmap.org/#map=18/'+(41.9-location[1]/111075).toFixed(6)+'/'+(12.5+location[0]/82950).toFixed(6),'OpenStreetMap']);
   if(source==='gps'){
    const a=mapView.nearby(x,y,42).filter(a=>a.id!==i).slice(0,3);
    if(a.length)out+='<h3>Sei su un’altra via?</h3>'+a.map(row).join('')
   }
   out+='<h3>Racconti nei dintorni</h3>'+nearStories(x,y,i,4,percorsi.collegati[i]).map(row).join('')
 }
 $('more').innerHTML=out+'<h3>Fonti</h3>'+refs(links)+'<button class="chip" id="bottomClose">Torna alla mappa '+icon('back')+'</button>';
 $('bottomClose').onclick=()=>openCard(false)
}
function openCard(value){
 expanded=value;$('sheet').classList.toggle('open',value);
 $('read').firstElementChild.textContent=value?'Riduci':'Leggi tutto';
 $('grip').setAttribute('aria-expanded',String(value));
 $('stage').classList.toggle('reading',value);
 if(value)renderMore();else $('more').innerHTML='';
 $('sheet').scrollTop=0;mapView.resize()
}
function audioState(on){
 $('sheet').classList.toggle('speaking',on);playing=on;$('audio').classList.toggle('playing',on);$('audio').firstElementChild.innerHTML=icon(on?'stop':'play',true);
 $('audio').querySelector('span').textContent=on?'Ferma':'Ascolta'
}
function stop(){
 if(playing){audioState(false);if(host)host.stop();else if(window.speechSynthesis)speechSynthesis.cancel()}
}
function listen(){
 if(!speech)return;
 audioState(true);
 if(host)host.speak(speech);
 else if(window.speechSynthesis){
  const u=new SpeechSynthesisUtterance(speech);u.lang='it-IT';u.onend=u.onerror=()=>audioState(false);speechSynthesis.speak(u)
 }else{audioState(false);notice('Sintesi vocale non disponibile.')}
}
function select(i,p,how='map',center=true,reset=true){
 if(!places[i])return;
 if(i!==selection)stop();
 if(how!=='gps')cancelFollow();
 selection=i;source=how;point=p||where(i);expanded=false;
 openCard(false);renderCard();mapView.select(i,point,center,reset);
 if(!point)openCard(true);
}
function estimateCard(active){
 $('estimate').hidden=!active;$('sheet').classList.toggle('estimating',active);
 if(active)$('radius').textContent=!fix[2]?'':'± '+distText(fix[2]);
}
function estimateOnly(x,y){
 // Position and identification are independent. Never snap an uncertain fix to a road.
 precise=false;candidate=0;streak=0;firstTime=0;currentStreet=0;
 autoPending=0;clearTimeout(walkTimer);
 if(source==='gps'){source='map';point=where(selection);renderCard()}
 notice('');estimateCard(true);mapView.select(0,[x,y],true,false);
}
function cancelFollow(){
 if(!watch)return;
 watch=false;walk=false;currentStreet=0;candidate=0;autoPending=0;precise=false;fix=null;clearTimeout(walkTimer);
 pressed('walk',false);pressed('locate',false);
 if(host){host.follow(false);host.keepOn(false)}
 const wasEstimate=!$('estimate').hidden;
 estimateCard(false);mapView.setFix(null);
 if(wasEstimate)mapView.select(selection,point,false,false);
 if(source==='gps'){source='map';renderCard()}
}
function useLocation(autoplay){
 if(!host){notice('Per usare il GPS, apri il sito in Safari o Chrome.');return}
 clearTimeout(walkTimer);autoPending=0;watch=true;walk=autoplay;candidate=0;streak=0;currentStreet=0;firstTime=0;precise=false;heard.clear();lastFix=0;
 pressed('walk',walk);pressed('locate',true);host.keepOn(walk);host.follow(true);
 notice(walk?'Passeggiata attiva. Tieni aperta la mappa per ascoltare le vie.':'Cerco la tua posizione…','','',6000)
}
function autopause(){
 clearTimeout(walkTimer);
 if(!walk||!autoPending||!precise)return;
 if(playing||expanded||mode){walkTimer=setTimeout(autopause,1600);return}
 if(autoPending===currentStreet&&currentStreet===selection&&!heard.has(currentStreet)&&Date.now()-lastFix<30000){
  heard.add(currentStreet);autoPending=0;listen()
 }
}
function locationFix(value){
 if(!watch)return;
 const data=value.split(',');
 if(data.length<3||data.slice(0,3).some(q=>!q.trim()))return;
 const [lat,lon,error,coarse]=data.map(Number);
 if(![lat,lon,error].every(Number.isFinite)||error<0||Math.abs(lat)>90||Math.abs(lon)>180)return;
 const [x,y]=proj(lat,lon);lastFix=Date.now();
 const approximate=!!coarse||error===0||error>25;
 const margin=approximate?1000:0;
 if(x< -22400-margin||x>29800+margin||y< -27200-margin||y>27700+margin){
  cancelFollow();notice('Sei fuori Roma. Puoi esplorare le vie sulla mappa o cercarle per nome.');return
 }
 fix=[x,y,error];mapView.setFix(fix);
 if(approximate){estimateOnly(x,y);return}
 const a=mapView.nearby(x,y,Math.max(28,error+14));
 if(!a.length){estimateOnly(x,y);return}
 // Alcune scalinate con nome proprio sono disegnate dentro il poligono di una piazza.
 const steps=a[0].inside && error<=7 && a.find(q=>q.d<=3 && /^Scalinata /i.test(places[q.id][0]));
 const prev=a.find(q=>q.id===currentStreet);
 let best=prev&&prev.d<a[0].d+Math.min(6,error*.45)?prev:a[0];if(steps)best=steps;
 if(candidate!==best.id){candidate=best.id;streak=1;firstTime=Date.now()}else streak++;
 const stable=streak>=2&&Date.now()-firstTime>1300;
 precise=error<=25&&best.d<=Math.max(16,error)&&stable;
 if(currentStreet&&currentStreet!==best.id&&!stable||expanded||mode){
  mapView.select(0,[x,y],true,false);
  if(source==='gps')$('badge').textContent='Ultima via riconosciuta';
  return
 }
 estimateCard(false);
 if(!currentStreet||currentStreet!==best.id){
  notice('');currentStreet=best.id;
  select(best.id,[x,y],'gps',true,false);
  if(walk&&!heard.has(best.id)&&(facts[best.id]||stories[best.id]))autoPending=best.id;
  if(a.length>1&&a[1].d<8)notice('Vicino a un incrocio. Trovi le altre vie nella scheda.', 'Apri',()=>openCard(true));
 }else{
  point=[x,y]; mapView.select(selection,point,true,false);
  $('badge').innerHTML=icon('locate')+'Sei qui · ±'+Math.round(error)+' m'+(library[selection]?' · '+esc(library[selection][0]):'')
 }
 if(walk&&precise)autopause()
}
window.onNative=(event,val)=>{
 switch(event){
 case 'fix':locationFix(val);break;
 case 'cancelled':cancelFollow();notice('');break;
 case 'denied':cancelFollow();notice(val,'Come fare',()=>host.settings(true),10000);break;
 case 'disabled':if(!watch)break;notice('La posizione del telefono è disattivata.','Attiva',()=>host.settings(false),13000);break;
 case 'waiting':
  if(watch){
   precise=false;candidate=0;streak=0;autoPending=0;clearTimeout(walkTimer);
   if(fix)estimateOnly(fix[0],fix[1]);
  }break;
 case 'ended':audioState(false);break;
 case 'voiceError':if(walk)cancelFollow();audioState(false);notice(val,'',null,9500);break;
 case 'message':notice(val,'',null,7000);break
 }
};
function row(a){
 const i=a.id,p=places[i],s=library[i],f=facts[i];
 const sub=s?s[0]+' · '+(profili[i]?(profili[i]==='Testo individuale'?'Biografia':profili[i]):s[5]||'Racconto')+(a.body?' · Nel testo':''):f?(f[0]||f[3]||'Viario di Roma'):'Sulla mappa';
 return '<button class="row" data-id="'+i+'"><b class="'+(s?'story':'')+'">'+icon(s?'book':'pin')+'</b><div><strong>'+esc(p[0])+'</strong><small>'+esc(sub)+'</small></div>'+(a.d==null?'':'<em>'+distText(a.d)+'</em>')+icon('next')+'</button>'
}
function closePanel(){mode='';$('panel').hidden=true;$('query').blur();$('results').innerHTML='';mapView.resize()}
function panel(m){
 mode=m;notice('');$('panel').hidden=false;
 $('heading').hidden=m==='search';$('queryBox').hidden=m!=='search';$('about').hidden=m==='about';
 $('heading').textContent=({saved:'Salvati',explore:'Racconti',about:'Vie di Roma'})[m]||'';
 $('query').value='';$('opts').innerHTML='';
 if(m==='about'){
  $('results').innerHTML='<div class="article"><p>Una guida da ascoltare passeggiando per Roma. Tocca una strada oppure premi il mirino per cercare quella in cui ti trovi.</p><h3>Cerca nei racconti</h3><p>Prova con un nome, un mestiere o una parola come «acquedotto». Da quattro caratteri in poi, dopo le vie e le zone trovi anche le corrispondenze nel testo. In Racconti puoi sfogliare le schede in evidenza. In Nuovi trovi i racconti rivisti per questa edizione. Biografie mostra anche i profili composti da dati aperti, ordinati per distanza. La voce racconta da dove viene il nome e chi c’è dietro la targa. Per le date e i documenti apri Archivio e riferimenti comunali nella scheda della via. Atlante ordina tutte le schede per distanza dal centro della mappa, comprese quelle composte automaticamente.</p><h3>La mappa</h3><p>I punti rossi segnalano una selezione di racconti. Anche le strade senza un punto rosso possono avere una scheda. Toccali per aprirli. Il segnalino a forma di libro indica la via selezionata. Quando la posizione è approssimativa, la puntina blu rimane al centro della stima. Il margine indicato è quello del telefono. La lettura automatica riprende quando si distingue la strada. Usa due dita per cambiare scala.</p><h3>In passeggiata</h3><p>Durante la Passeggiata tieni l’app aperta. Se il dispositivo lo consente lo schermo rimane acceso. Con un segnale stabile legge le schede al cambio di strada, una volta per via. Se trascini la mappa, scegli un’altra via o disattivi il mirino, interrompi la modalità. Con l’app in pausa si fermano GPS e audio.</p><p>La posizione può essere imprecisa fra i palazzi e agli incroci. Controlla la targa e, se necessario, scegli una via vicina dalla scheda.</p><h3>Lo stradario</h3><p>'+fmt(Object.keys(facts).length)+' voci comunali e '+fmt(Object.keys(library).length)+' testi, incluse due voci esterne al Viario. La dicitura «Origine da chiarire» segnala un nome per il quale manca una spiegazione sufficiente. Le schede affiancano testi scritti singolarmente e paragrafi composti automaticamente da dati storici e geografici. La data di una delibera può riguardare un cambio di nome, anche se la via esisteva già. Le distanze dei racconti sono in linea d’aria dal punto indicato.</p><h3>Privacy e voce</h3><p>La posizione si elabora solo sul telefono. Nessun account o archivio dei percorsi. Mappa, preferiti e schede rimangono nella memoria del browser. Per ascoltare viene preferita una voce italiana locale. Se il browser offre solo voci che possono usare Internet, ti chiediamo il permesso prima di passar loro il testo. Per aprire le fonti serve un browser e una connessione.</p><h3>Fonti e licenze</h3><p>Elaborazione su dati di Roma Capitale · SIS.TO. · Viario del 25 dicembre 2026, integrazioni del 27 dicembre. Dati amministrativi normalizzati e sintetizzati. Riuso ai sensi dell’art. 52 CAD, con attribuzione CC BY 4.0 presunta in assenza di licenza specifica. Progetto indipendente da Roma Capitale.</p><p>Cartografia e geometrie derivate © OpenStreetMap contributors, ODbL 1.0, estratto Geofabrik del 24 dicembre 2026. Dati biografici e geografici Wikidata, CC0. Gli abbinamenti biografici usano il nome e, quando disponibili, le date, il mestiere o altri indizi. Istat, comuni, località e variazioni amministrative, dati rielaborati con licenza CC BY 4.0. Le distanze dei comuni italiani sono stimate dal centro di Roma. Possibili errori nelle fonti e nelle corrispondenze.</p><p>Caratteri DM Sans e Lora, SIL Open Font License 1.1.</p>'+refs([['https://geoportale.comune.roma.it/sisto/viario','Viario di Roma Capitale'],['https://creativecommons.org/licenses/by/4.0/deed.it','Attribuzione CC BY 4.0'],['https://www.openstreetmap.org/copyright','OpenStreetMap'],['https://opendatacommons.org/licenses/odbl/1-0/','Open Database License'],['https://download.geofabrik.de/europe/italy/centro.html','Geofabrik'],['https://www.wikidata.org/wiki/Wikidata:Licensing','Wikidata'],['https://www.istat.it/note-legali/','Istat · Riuso dei dati'],['https://openfontlicense.org/','SIL Open Font License']])+'<p class="sub">Vie di Roma · Web 1.16 · RD2</p></div>';
  const privacy=document.createElement('details');privacy.id='privacy';
  privacy.innerHTML='<summary>Informativa sulla privacy · RD2</summary>';
  $('results').querySelector('.article').prepend(privacy);
  privacy.ontoggle=async()=>{
   if(!privacy.open||privacy.dataset.loaded)return;
   try{
    const html=await (await fetch('privacy.html')).text();
    const main=new DOMParser().parseFromString(html,'text/html').querySelector('main');
    if(!main||privacy.dataset.loaded)return;
    const div=document.createElement('div');div.append(...Array.from(main.children));
    privacy.append(div);privacy.dataset.loaded='1';
   }catch(_){privacy.append('Consulta l’informativa su privacy.html.')}
  };
  const installLink=document.createElement('button');installLink.className='chip surface appDetails';
  installLink.innerHTML=icon('install')+'Installazione e mappa offline';
  installLink.onclick=()=>distribuzione.apri();
  $('results').querySelector('.article').prepend(installLink);
  $('results').scrollTop=0;return
 }
 if(m==='search')$('query').focus();
 if(m==='explore'){
  $('opts').innerHTML='<button data-order="near">Dintorni</button>'+'<button data-order="ed115">Racconti 1.15</button><button data-order="ed114">Racconti 1.14</button><button data-order="revised">Edizione 1.13</button><button data-order="compare">Confronti</button><button data-order="ed112">Edizione 1.12</button><button data-order="ed111">Edizione 1.11</button><button data-order="ed110">Edizione 1.10</button><button data-order="ed19">Edizione 1.9</button><button data-order="ed18">Edizione 1.8</button><button data-order="ed17">Edizione 1.7</button><button data-order="bio">Biografie</button><button data-order="new">Nuovi</button><button data-order="archive">Atlante</button><button data-order="area">Per zona</button><button data-order="name">A – Z</button>';
 }
 updateList()
}
function updateList(){
 const q=norm($('query').value),[x,y]=mapView.xy();
 let label='',empty='Nessun risultato. Prova solo con il cognome o con una parte del nome.';
 max=65;
 if(mode==='saved'){
  list=Array.from(saved).reverse().filter(i=>places[i]).map(id=>({id}));label='Le tue vie · '+list.length;empty='Tocca il segnalibro nella scheda di una via per ritrovarla qui.'
 }else if(mode==='explore'){
  Array.from($('opts').children).forEach(b=>b.classList.toggle('on',b.dataset.order===order));
  if(order==='ed115'||order==='ed114'){
   list=percorsi[order].map(id=>({id})).sort((a,b)=>places[a.id][0].localeCompare(places[b.id][0],'it'));
   label='Racconti '+(order==='ed115'?'1.15':'1.14')+' · '+fmt(list.length)+' schede riviste'
  }else if(order==='compare'){
   list=Object.keys(percorsi.confronti).map(Number).map(id=>({id})).sort((a,b)=>places[a.id][0].localeCompare(places[b.id][0],'it'));
   label='Confronti con il Viario · '+fmt(list.length)
  }else{
  list=(order==='archive'||order==='bio')?Object.keys(order==='bio'?profili:library).map(Number).map(id=>({id,d:where(id)?distance(x,y,...where(id)):null})).sort((a,b)=>(a.d??Infinity)-(b.d??Infinity)):order==='near'?nearStories(x,y):(order==='revised'?percorsi.revisioni:order==='ed112'?percorsi.ed112:order==='ed111'?percorsi.ed111:order==='ed110'?percorsi.ed110:order==='ed19'?percorsi.ed19:order==='ed18'?percorsi.ed18:order==='ed17'?percorsi.ed17:order==='new'?newStories:rich).map(id=>({id})).sort((a,b)=>((order==='area'||order==='new'||order==='revised'||order==='ed17'||order==='ed18'||order==='ed19'||order==='ed112'||order==='ed111'||order==='ed110')?library[a.id][0].localeCompare(library[b.id][0],'it'):0)||places[a.id][0].localeCompare(places[b.id][0],'it'));
  label=(order==='revised'||order==='ed17'||order==='ed18'||order==='ed19'||order==='ed112'||order==='ed111'||order==='ed110')?(order==='ed112'?'Edizione 1.12 · ':order==='ed111'?'Edizione 1.11 · ':order==='ed110'?'Edizione 1.10 · ':order==='ed19'?'Edizione 1.9 · ':order==='ed18'?'Edizione 1.8 · ':order==='ed17'?'Edizione 1.7 · ':'Edizione 1.13 · ')+fmt(list.length)+' schede riviste':order==='bio'?'Biografie · '+fmt(list.length)+' schede':order==='archive'?'Atlante · '+fmt(list.length)+' schede':order==='near'?(watch?'Vicino a te':'Dal centro della mappa'):order==='new'?'Nuovi racconti · '+fmt(list.length):'Racconti in evidenza · '+fmt(rich.length)
  }
 }else if(q){
  list=[];
  for(const id of all){
    let n=searchTerms[id],pos=n.indexOf(q);
    if(pos<0){
     if(q.length>=4&&storyText[id]?.includes(q))list.push({id,score:400,body:true});
     continue
    }
    let score=n.split('|').includes(q)?-200:pos===0?-90:pos<9?-70:pos<28?-50:0;
    list.push({id,score:score-(stories[id]?10:0)-(facts[id]?4:0)+places[id][0].length/25})
  }
  list.sort((a,b)=>a.score-b.score);label=fmt(list.length)+' '+(list.length===1?'risultato':'risultati')
 }else{
  list=mapView.nearby(x,y,270).slice(0,40);label='Vie al centro della mappa';
  if(!list.length){list=nearStories(x,y);label='Racconti più vicini'}
 }
 $('results').innerHTML='<div class="eyebrow">'+esc(label)+'</div>'+(list.length?'':'<p class="resultNote">'+esc(empty)+'</p>');
 $('results').scrollTop=0;nextRows(0)
}
function nextRows(k){
 let h='';
 for(let i=k;i<Math.min(max,list.length);i++){
  if((mode==='explore'&&(order==='area'||order==='new'||order==='revised'||order==='ed17'||order==='ed18'||order==='ed19'||order==='ed112'||order==='ed111'||order==='ed110'))&&(!i||library[list[i-1].id][0]!==library[list[i].id][0]))h+='<div class="eyebrow">'+esc(library[list[i].id][0])+'</div>';
  h+=row(list[i])
 }
 $('results').insertAdjacentHTML('beforeend',h)
}
$('results').onscroll=()=>{let el=$('results');if(mode&&mode!=='about'&&el.scrollHeight-el.scrollTop-el.clientHeight<250&&max<list.length){max+=65;nextRows(max-65)}};
$('query').oninput=updateList;
$('query').onkeydown=e=>{if(e.key==='Enter'&&list.length){$('query').blur();if(list.length===1){closePanel();select(list[0].id,null,'search')}}};
$('opts').onclick=e=>{let b=e.target.closest('button');if(!b)return;
 order=b.dataset.order;updateList()};
function pickRow(e){
 const btn=e.target.closest('.row');if(!btn)return;
 const i=+btn.dataset.id,compare=mode==='explore'&&order==='compare'&&!!percorsi.confronti[i];
 closePanel();select(i,null,'search');
 if(compare){
  openCard(true);
  const a=$('archivio');
  if(a){a.open=true;requestAnimationFrame(()=>{if(a.isConnected&&a.open)a.scrollIntoView({block:'start'})})}
 }
}
$('plus').onclick=()=>mapView.zoom(1.5);$('minus').onclick=()=>mapView.zoom(1/1.5);
$('vicine').onclick=pickRow;$('results').onclick=pickRow;$('more').onclick=pickRow;
$('home').onclick=closePanel;
$('about').onclick=$('info').onclick=()=>panel('about');
$('around').onclick=()=>{order='near';panel('explore')};
$('explore').onclick=()=>panel('explore');$('saved').onclick=()=>panel('saved');$('search').onclick=()=>panel('search');
$('mark').onclick=()=>{
 if(saved.has(selection))saved.delete(selection);else saved.add(selection);
 try{localStorage.setItem('vie-di-roma.preferiti.1',JSON.stringify(Array.from(saved)))}catch(_){notice('Memoria locale non disponibile.')}
 markState()
};
$('read').onclick=()=>openCard(!expanded);
$('audio').onclick=()=>{if(playing){autoPending=0;stop()}else listen()};
$('walk').onclick=()=>{if(walk){stop();cancelFollow();notice('Passeggiata terminata.')}else useLocation(true)};
$('locate').onclick=()=>{if(watch){if(walk)stop();cancelFollow();notice('Posizione disattivata.')}else useLocation(false)};
let drag;
$('grip').onpointerdown=e=>{drag=e.clientY;$('grip').setPointerCapture(e.pointerId)};
$('grip').onpointerup=e=>{let dy=e.clientY-drag;openCard(Math.abs(dy)<8?!expanded:dy<0)};
$('grip').onclick=e=>{if(!e.detail)openCard(!expanded)};
$('title').onclick=()=>openCard(!expanded);
$('lead').onclick=()=>{if(!expanded)openCard(true)};
window.backInApp=()=>{if(mode){closePanel();return true}if(expanded){openCard(false);return true}return false};
document.onkeydown=e=>{if(e.key==='Escape'&&!$('setup').open)window.backInApp()};
archivio.load().then(async ([p,s,w,t,k,f,additional,profiles,recent,nav])=>{
 places=p;stories=s;ways=w;facts=f;atlante=additional;profili=profiles;library=Object.assign({},s,additional);all=Object.keys(p).map(Number);searchTerms={};
 newStories=recent;percorsi=nav;
 highlights=Object.assign({},s);for(const id of Object.keys(atlante))if(atlante[id][6]!=='Composizione automatica'&&where(id))highlights[id]=library[id];for(const id of newStories)if(where(id))highlights[id]=library[id];
 rich=Object.keys(highlights).map(Number);storyText={};
 for(const id in library)storyText[id]=library[id].slice(1,4).map(norm).join('|');
 for(let i of all)searchTerms[i]=[p[i][0],p[i][3],library[i]?library[i][0]:''].filter(Boolean).map(norm).join('|');
 mapView.init(p,highlights,w,t,k,(id,at,expand)=>{
  const panelWasOpen=!!mode;
  if(panelWasOpen)closePanel();
  if(!id){
   if(expanded)openCard(false);
   else if(!panelWasOpen)notice('Avvicina la mappa o tocca un punto rosso per leggere un racconto.');
   return;
  }
  notice('');
  if(expand){openCard(!expanded);return}
  select(id,at,'map',true,false)
 },cancelFollow);
 select(3111,null,'map');$('cover').hidden=true;
 const shortcut={'#cerca':'search','#salvati':'saved','#racconti':'explore'}[location.hash];
 if(shortcut)panel(shortcut);
 distribuzione.avviata();

}).catch(e=>{console.error(e);$('progress').hidden=true;$('cover').querySelector('p').textContent='Non riesco ad aprire la mappa. Controlla la connessione e tocca qui per riprovare.';$('cover').onclick=()=>location.reload()});
