from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from threading import Thread
import os
root=Path(__file__).resolve().parents[1]
assets=root
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):
        if len(a)>1 and str(a[1]) != '200': pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(assets)))
Thread(target=s.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{s.server_port}/'
voice="""window.spoken=[];
Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text;this.volume=1}}});
Object.defineProperty(window,'speechSynthesis',{value:{
 getVoices(){return [{lang:'it-IT',localService:true}]},
 speak(u){ if (u.volume!==0) spoken.push(u.text); u.onstart?.();setTimeout(()=>u.onend?.(),30) },
 cancel(){}
}});
"""
pos=lambda lat,lon,acc=5:dict(latitude=lat,longitude=lon,accuracy=acc)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),args=['--disable-dev-shm-usage'])
    c=b.new_context(is_mobile=True,has_touch=True,viewport={'width':390,'height':844},
        geolocation=pos(41.898955,12.473316,800),permissions=['geolocation'])
    p=c.new_page()
    errors=[]
    p.on('pageerror',lambda e:errors.append(e))
    p.add_init_script(voice)
    tap=lambda name:p.locator('#'+name).tap()
    js=p.evaluate
    def wait(code):
        for i in range(60):
            if js(code): return
            p.wait_for_timeout(100)
        raise AssertionError((code,js('[watch,walk,precise,selection,streak,lastFix,firstTime,evts,playing,fix,spoken,document.getElementById("snack").innerText]'),errors))
    p.goto(url)
    p.wait_for_selector('#cover',state='hidden',timeout=40000)
    js("window.evts=[]; window.oldNative=onNative; window.onNative=(e,v)=>{evts.push([e,v,Date.now()]);oldNative(e,v)};")
    tap('walk')
    wait("watch && walk && !$('estimate').hidden && !precise")
    assert not js('spoken.length')
    c.set_geolocation(pos(41.79434166,12.43360458,4))
    wait("watch && $('title').textContent==='Via Cristoforo Colombo'")
    assert not js('spoken.length')
    p.wait_for_timeout(1400)
    c.set_geolocation(pos(41.79435166,12.43360458,4))
    wait("precise && spoken.join(' ').includes('1492') && !playing")
    n=js('spoken.length')
    print('OK • Geolocalizzazione Chromium con coordinate simulate. Prima stima approssimativa, due letture concordi su Via Cristoforo Colombo, testo in',n,'frasi.')
    c.set_geolocation(pos(41.79434166,12.43360458,4))
    p.wait_for_timeout(300)
    assert js('spoken.length')==n
    tap('walk')
    assert js('!watch && !walk')
    tap('audio')
    wait("spoken.length>"+str(n)+" && !playing")
    assert js('spoken.length')==2*n
    print('OK • Nessuna ripetizione durante la passeggiata, riascolto manuale funzionante.')
    c.set_geolocation(pos(51.4,0.12))
    tap('locate')
    wait("!watch && $('snack').innerText.includes('fuori Roma')")
    print('OK • Fuori Roma, GPS disattivato.')
    c.clear_permissions()
    session=c.new_cdp_session(p)
    session.send('Browser.setPermission',dict(permission={'name':'geolocation'},setting='denied',origin=url,browserContextId=session.send('Target.getTargetInfo')['targetInfo']['browserContextId']))
    tap('locate')
    wait("!watch && $('snack').innerText.includes('Consenti')")
    p.locator('#snack button').tap()
    wait("$('snack').innerText.includes('impostazioni')")
    print('OK • Permesso negato con indicazioni per ripristinarlo.')
    assert not errors, errors
    b.close()
s.shutdown()
