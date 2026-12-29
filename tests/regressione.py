"""Eseguire dalla radice con Playwright e Chromium installati."""
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading,functools,os
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory='.'))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
pw=sync_playwright().start()
br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--disable-dev-shm-usage'])
errors=[]
def start(width=390,height=844):
 p=br.new_page(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=1.5)
 p.on('console',lambda msg:errors.append(msg.text) if msg.type in ('error',) else None)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script('window.spoken="";window.times=0;window.Roma={...window.Roma,speak(t){window.spoken=t;window.times++}, stop(){window.spoken=""},follow(b){window.fol=b}, keepOn(b){window.keep=b}}')
 p.goto(url);p.wait_for_selector('#cover',state='hidden',timeout=30000);p.wait_for_timeout(350);return p
try:
 p=start()
 p.set_default_timeout(4500)
 js=p.evaluate
 tap=lambda name:p.locator('#'+name).tap()
 title=lambda:p.inner_text('#title')
 assert title()=='Via dei Coronari'
 assert js('document.fonts.check("bold 25px Lora")')
 tap('read');assert 'Curiosità'.lower() in p.inner_text('#more').lower();assert p.locator('#more a').count()>1
 tap('read');tap('mark');tap('saved');assert p.locator('#results .row').count()==1
 p.reload();p.wait_for_selector('#cover',state='hidden');tap('saved');assert p.locator('#results .row').count()==1
 p.locator('#results .row').first.tap();tap('mark');assert js('saved.size')==0
 print('Apertura, font, lettura, fonti e preferiti ok')
 tap('explore');p.locator('[data-order="area"]').tap();assert 'Monti' in js('rich.map(i=>library[i][0])')
 p.locator('[data-order="revised"]').tap()
 assert js("list.length===percorsi.revisioni.length && list.some(x=>x.id===13757)")
 assert '1.13' in p.inner_text('#results')
 p.locator('[data-order="ed112"]').tap()
 assert js("list.length===543 && list.some(x=>x.id===2096)")
 assert '1.12' in p.inner_text('#results')
 p.locator('[data-order="ed111"]').tap()
 assert js("list.length===3498 && list.some(x=>x.id===128)")
 assert '1.11' in p.inner_text('#results')
 p.locator('[data-order="ed110"]').tap()
 assert js("list.length===320 && list.some(x=>x.id===16752)")
 assert '1.10' in p.inner_text('#results')
 p.locator('[data-order="ed19"]').tap()
 assert js("list.length===117 && list.some(x=>x.id===7415)")
 assert '1.9' in p.inner_text('#results')
 p.locator('[data-order="ed18"]').tap()
 assert js("list.length===232 && list.some(x=>x.id===15685)")
 p.locator('[data-order="compare"]').tap()
 assert js("list.length===Object.keys(percorsi.confronti).length && list.every(x=>percorsi.confronti[x.id])")
 assert 'confronti con il viario' in p.inner_text('#results').lower()
 p.locator('#results .row[data-id="669"]').tap()
 assert title()=='Via Annia Regilla' and js('document.getElementById("archivio").open')
 assert 'a.C.' in p.inner_text('.confronto') and '160 dopo Cristo' in p.inner_text('.confronto')
 tap('read');tap('explore')
 p.locator('[data-order="ed17"]').tap()
 assert js("list.length===percorsi.ed17.length && list.some(x=>x.id===10622) && list.some(x=>x.id===16668)")
 assert 'schede riviste' in p.inner_text('#results').lower()
 p.locator('[data-order="new"]').tap()
 assert js('list.length===newStories.length && list.every(x=>newStories.includes(x.id)) && newStories.includes(13183)&&newStories.includes(17173)')
 assert 'nuovi racconti' in p.inner_text('#results').lower()
 p.locator('[data-order="bio"]').tap()
 assert js('list.length===Object.keys(profili).length && list.every(x=>profili[x.id]) && list.some(x=>x.id===3213)')
 p.locator('[data-order="archive"]').tap()
 assert js('list.length===16521 && list[0].d<list.at(-5).d && list.at(-1).d===null')
 p.locator('[data-order="name"]').tap();p.locator('#results .row').first.tap()
 for address in ['Via Cristoforo Colombo','Piazzale Cristoforo Colombo']:
  tap('search');p.fill('#query',address);p.locator('#results .row').first.tap()
  assert title()==address
  assert 'America' in p.inner_text('#lead') and '1492' in p.inner_text('#lead')
  tap('audio');spoken=js('spoken');assert 'America' in spoken and '1492' in spoken
  if address.startswith('Via '):assert spoken.index('America')<spoken.index('1948') and 'via dei Navigatori' in spoken
  tap('audio')
 js('select(1623,null)');js('openCard(true)')
 p.locator('#archivio summary').tap()
 assert p.locator('#stessoAtto').count()==0 and 'stesso atto' not in p.inner_text('#archivio').lower()
 assert js("!('atti' in percorsi)")
 js('openCard(false)')
 js('select(15685,null)');js('openCard(true)')
 assert p.locator('.confronto').count()==1 and not p.locator('.confronto').is_visible()
 p.locator('#archivio summary').tap()
 assert 'Asia Minore' in p.inner_text('.confronto') and 'Serbia' in p.inner_text('.confronto')
 tap('audio');assert 'Asia Minore' not in js('spoken') and 'Serbia' in js('spoken');tap('audio')
 js('openCard(false)')
 js('select(16370,null)');js('openCard(true)')
 p.locator('#related [data-id="16317"]').tap()
 assert js('selection')==16317 and 'Via Giuseppe Marrazzo' in title()
 js('openCard(true)');p.locator('#related [data-id="16370"]').tap()
 assert js('selection')==16370 and 'Viale Giuseppe Marrazzo' in title()
 tap('audio');assert 'Mario Pastore' in js('spoken') and 'Storie collegate' not in js('spoken');tap('audio')
 js('''()=>{for(const id of [16370,10622,13183,3111,20448,16668,710,5481,17170,11118]){
   const [x,y]=where(id),skip=percorsi.collegati[id]||[];
   const prev=rich.filter(i=>i!==id&&where(i)).map(id=>({id,d:distance(x,y,...where(id))})).sort((a,b)=>a.d-b.d);
   const expected=prev.filter(a=>!skip.includes(a.id)).slice(0,4);
   if(JSON.stringify(expected)!==JSON.stringify(nearStories(x,y,id,4,skip)))throw Error('dintorni '+id);
   if(JSON.stringify(prev)!==JSON.stringify(nearStories(x,y,id)))throw Error('elenco '+id)
 }}''')
 print('Collegamenti fra le due storie di Marrazzo e filtro delle revisioni ok')
 print('Colombo, via e piazzale. Biografia prima della storia comunale, testo e lettura ok')
 tap('search');p.fill('#query','Gherardi')
 assert js('list.some(x=>x.body&&x.id===16034)')
 p.locator('#results [data-id="16034"]').tap()
 tap('audio');assert 'Cinecittà' in js('spoken');tap('audio')
 for ident,req in [(13183,'L’opera da tre soldi'),(17173,'EsseGesse'),(16539,'Mattei'),(16946,'Tex'),(16402,'Corrida')]:
  js('id=>select(id,null)',ident)
  assert req in js('speech') and 'delibera numero' not in js('speech').lower()
  js('openCard(true)')
  assert js("document.querySelector('#archivio').open===false")
  assert p.locator('#archivio p').count()>0 and not p.locator('#archivio p').first.is_visible()
  p.locator('#archivio summary').tap()
  assert js("document.querySelector('#archivio').open===true")
  assert not js("speech.includes(facts[selection][1])")
  js('openCard(false)')
 print('Archivio separato e chiuso, narrazione e fonti ok')
 print('Filtro Nuovi, ricerca dentro un racconto e lettura della curiosità ok')
 for term,expected in [('Largo Magnanapoli','Largo Magnanapoli'),('Grande Raccordo Anulare','Grande Raccordo Anulare'),('Via Vittorio Veneto','Via Vittorio Veneto'),('Piazza Sallustio','Piazza Sallustio'),('Via di San Saba','Via di San Saba'),('Piazzale della Posta','Piazzale della Posta'),('via appia antica','Via Appia Antica'),('Piazza Navona','Piazza Navona'),("VIA DEI CORONARI","Via dei Coronari"),("Via Abano Terme","Via Abano Terme"),('Largo Paolo Panelli','Largo Paolo Panelli'),("via di tor pignattara","Via di Tor Pignattara")]:
  tap('search');p.fill('#query',term)
  if p.locator('#results .row').count()==0:raise Exception('no matches for '+term)
  p.locator('#results .row').first.tap()
  assert title()==expected,(title(),expected)
  tap('read');assert js("document.querySelector('#more').textContent.length")>75;tap('read');tap('audio');assert expected in js('spoken');tap('audio')
 print('Ricerca, elenchi, biografie e invio del testo alla voce ok')
 for q,txt in [('Via Andria','castello'),('Via Novoli','Santa Maria de Novis'),('Via Abano Terme','1924'),('Via Modesta Valenti','Termini'),('Via dei Gladioli','spada'),('Largo Hiroshima e Nagasaki','Nagasaki')]:
  tap('search');p.fill('#query',q);p.locator('#results .row').first.tap()
  assert title()==q,title()
  tap('audio');assert txt in js('spoken') and js('library[selection].slice(1,4).every(s=>spoken.includes(s))'),js('spoken');tap('audio')
  if not js('expanded'):tap('read')
  assert p.locator('#more a').count()>0;tap('read')
 tap('search');p.fill('#query','aponensi');assert js('list.some(a=>a.id===1&&a.body)');p.locator('#results [data-id="1"]').tap()
 print('Archivio in ordine di distanza, voci nuove, testi, audio e indirizzo virtuale ok')
 tap('info');p.locator('#privacy summary').tap()
 p.locator('#privacy[data-loaded="1"]').wait_for()
 assert 'GitHub Pages' in p.inner_text('#privacy')
 tap('home');tap('explore')
 for key,num in [('ed114',2393),('ed115',516)]:
  p.locator('[data-order="'+key+'"]').tap()
  assert js('list.length')==num
 tap('home')
 tap('locate');js('onNative("cancelled","")');assert js('!watch && $("snack").hidden')
 tap('locate');js('onNative("denied","Nessun permesso")');assert not js('watch');assert 'Nessun permesso' in p.inner_text('#snack')
 tap('locate');js('onNative("fix","51.4,0.12,12")');assert not js('watch')
 tap('walk');js("onNative('fix','41.900491,12.470144,800')");assert js('!precise && !playing')
 def estimate(pos):
  js('s=>onNative("fix",s)',pos)
  assert js('!precise && !playing && watch && walk && !$("estimate").hidden && $("snack").hidden && !autoPending')
  assert js('v=>{const [lat,lon]=v.split(",").map(Number),[a,b]=proj(lat,lon),[x,y]=mapView.xy();return Math.hypot(a-x,b-y)<.00001 && Math.hypot(a-fix[0],b-fix[1])<.00001}',pos)
 startCount=js('times')
 estimate('41.898955,12.473316,130')
 estimate('41.900491,12.470144,800')
 estimate('41.898955,12.473316,7,1')
 estimate('41.898955,12.473316,28')
 estimate('41.898955,12.473316,0,1')
 estimate('41.900491,12.470144,800')
 js("onNative('waiting','')")
 assert js('watch && walk && !playing && $("snack").hidden && times===%d'%startCount)
 p.wait_for_timeout(160)
 assert js('''()=>{let cv=$("map"),a=mapView.project(...fix),r=cv.width/cv.clientWidth;
 const [red,green,blue]=cv.getContext("2d").getImageData(Math.round(a[0]*r),Math.round((a[1]-17)*r),1,1).data;
 return blue>120&&red<65&&green>70}''')
 tap('around');assert js("mode==='explore' && order==='near'");tap('home')
 print('Privacy, stime centrate anche con permesso approssimativo, pin blu e assenza di errori ok')
 def feed(pos,tick=False):
  js('''([s,t])=>{if(t)firstTime-=2400;onNative("fix",s)}''',[pos,tick])
 feed('41.900491,12.470144,5')
 assert title()=='Via dei Coronari',title()
 assert js('!playing && watch && walk && keep')
 feed('41.900491,12.470144,5',True);assert js('playing && spoken.includes("Via dei Coronari")')
 js("onNative('ended','')")
 feed('41.900491,12.470144,5',True);assert js('times')==startCount+1
 estimate('41.898955,12.473316,220')
 assert js('times')==startCount+1
 feed('41.900491,12.470144,5')
 feed('41.900491,12.470144,5',True)
 assert js('times')==startCount+1
 feed('41.898955,12.473316,6');assert title()=='Via dei Coronari'
 feed('41.898955,12.473316,6',True);assert title()=='Piazza Navona',title()
 assert js('times')==startCount+2
 js("onNative('ended','')")
 feed('41.900491,12.470144,5');feed('41.900491,12.470144,5',True)
 assert js('times')==startCount+2
 tap('walk');assert js('!watch && !keep && !walk')
 print('Permessi, fuori zona, segnale debole, stabilità, cambio via e blocco ripetizioni ok')
 tap('walk')
 fix_colombo='41.79434166,12.43360458,4'
 feed(fix_colombo);feed(fix_colombo,True)
 assert title()=='Via Cristoforo Colombo' and js('playing && spoken.includes("1492") && spoken.includes("America") && spoken.indexOf("America")<spoken.indexOf("1948")'),title()
 assert js('spoken.split("via Imperiale").length===2 && spoken.includes("dalla Spagna")')
 js("onNative('ended','')");tap('walk')
 print('Passeggiata GPS simulata su via Cristoforo Colombo e sequenza vocale ok')
 for i,x,y,req in [(20448,6921,1202,'Esposizione'),(20446,5706,-3648,'Rebibbia'),(20451,-2825,7052,'Palazzo'),(20450,3744,3933,'Quadraro')]:
  pos=f'{41.9-y/111075:.8f},{12.5+x/82950:.8f},3'
  tap('walk')
  feed(pos);feed(pos,True)
  assert js('selection')==i,(i,js('selection'),title())
  assert js('playing') and req in js('spoken'),(i,title(),js('spoken')[:85])
  js("onNative('ended','')");tap('walk')
 print('Tracciati recuperati, quattro passaggi GPS e audio ok')

 js('''()=>{for(const id of rich.filter((_,i)=>i%150===0)){if(!library[id][4].length)throw Error('fonte assente');select(id,null);if(!speech||speech.length>3900)throw Error('testo troppo lungo');renderMore()}}''')
 print('Render di un campione di racconti ok')
 js('''()=>{for(const id in library){let v=library[id];if(!(v[1]&&typeof v[2]==='string'&&typeof v[3]==='string'&&v[4].length))throw Error('scheda incompleta '+id);if(!v[4].every(u=>new URL(u).protocol==='https:')) throw Error('url '+id);selection=Number(id);renderCard();if(speech.length>3900 || /undefined|\\bnull\\b/i.test(speech)) throw Error('testo '+id)}}''')
 print('Contenuti, indirizzi web e testo preparato per la sintesi di ogni voce ok')
 for size in [(320,568),(360,710),(412,920),(812,375),(768,1024)]:
  p.set_viewport_size(dict(zip(['width','height'],size)))
  js('select(3111,null)');p.wait_for_timeout(80)
  assert js("document.body.scrollWidth<=innerWidth")
  assert js("document.getElementById('actions').getBoundingClientRect().bottom<=innerHeight+1"),size
 print('Cinque dimensioni dello schermo ok')
 assert not errors,errors[:5]
finally:
 br.close(); pw.stop(); server.shutdown()
