"""Prova l'interruzione di un aggiornamento e il successivo recupero."""
from pathlib import Path
import os, sys, subprocess, shutil, tempfile
from mobile import server, open_app, sync_playwright

def make_index(root):
    subprocess.run([sys.executable, root / 'strumenti' / 'pubblica.py'], check=True)

with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    root = Path(folder)/'app'
    shutil.copytree(Path(__file__).resolve().parents[1],root)
    with server(root) as url:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or shutil.which('chromium'))
        ctx=browser.new_context()
        errors = []
        app=open_app(ctx, url, errors)
        app.locator('#mark').click()
        app.wait_for_function('navigator.serviceWorker.controller != null')
        first=app.evaluate('versione')
        app.evaluate("caches.open('esempio-altro-sito')")
        def modify(tag,break_it=False):
            html=root/'index.html'
            html.write_text(html.read_text().replace('<body>',f'<body data-test="{tag}">'))
            make_index(root)
            if break_it:
                html.write_text(html.read_text().replace(f'<body data-test="{tag}">','<body>'))
        def update():
            return app.evaluate("""async () => {
              const reg = await navigator.serviceWorker.ready
              const found = new Promise(resolve => reg.addEventListener('updatefound', () => {
                const worker=reg.installing
                worker.addEventListener('statechange', () => {
                  if(['installed','redundant'].includes(worker.state)) resolve(worker.state)
                })
              }, {once:true}))
              await reg.update()
              return Promise.race([found,new Promise((_,fail)=>setTimeout(()=>fail(Error('timeout')),30000))])
            }""")
        modify('interrotta',True)
        assert update()=='redundant'
        ctx.set_offline(True)
        app.reload()
        app.wait_for_selector('#cover',state='hidden',timeout=25000)
        assert app.evaluate('versione')==first
        assert app.evaluate("saved.has(3111)")
        assert app.evaluate("document.body.dataset.test===undefined")
        print('OK • La versione precedente rimane disponibile senza rete dopo un download incompleto.')
        modify('completa')
        ctx.set_offline(False)
        assert update()=='installed'
        app.locator('#snack button', has_text='Aggiorna').click()
        app.locator("body[data-test=completa] #cover[hidden]").wait_for(state="attached",timeout=30000)
        assert app.evaluate('versione')!=first
        assert app.evaluate('saved.has(3111)')
        assert app.evaluate("caches.has('esempio-altro-sito')")
        ctx.set_offline(True)
        app.close()
        page=open_app(ctx,url,errors,offline=True)
        assert page.evaluate("document.body.dataset.test==='completa'")
        print('OK • Nuova versione attivata e riaperta offline. Preferiti e cache di altri siti preservati.')
        browser.close()
