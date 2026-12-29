"""Test PWA da eseguire con Python 3, Playwright e Chromium.

    python3 tests/mobile.py [directory-web]

Il profilo iPhone emula schermo, agente e tocco in Chromium. Non usa Safari.
Non serve un server esterno. Il browser riceve coordinate simulate da Playwright.
"""

import argparse
import os
import re
import shutil
import threading
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

PREFIX = "/viediroma/"
CORONARI = "Via dei Coronari"
NAVONA = "Piazza Navona"


@contextmanager
def server(directory):
    class Handler(SimpleHTTPRequestHandler):
        extensions_map = {
            **SimpleHTTPRequestHandler.extensions_map,
            ".webmanifest": "application/manifest+json",
        }

        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(directory), **kwargs)

        def send_head(self):
            path = urlsplit(self.path).path
            if not path.startswith(PREFIX):
                self.send_error(404)
                return None
            self.path = self.path[len(PREFIX) - 1:]
            return super().send_head()

        def log_message(self, *args):
            pass

    class LocalServer(ThreadingHTTPServer):
        request_queue_size = 64

    with LocalServer(("127.0.0.1", 0), Handler) as srv:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            yield f"http://127.0.0.1:{srv.server_port}{PREFIX}"
        finally:
            srv.shutdown()


def open_app(context, url, errors, *, offline=False):
    page = context.new_page()
    page.set_default_timeout(10000)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    response = page.goto(url, timeout=60000)
    assert response and response.ok
    if offline:
        assert response.from_service_worker, "La pagina offline non arriva dal service worker"
        assert not page.evaluate("navigator.onLine")
    expect(page.locator("#cover")).to_be_hidden(timeout=40000)
    expect(page.locator("#title")).to_have_text(CORONARI)
    page.wait_for_function("document.getElementById('scale').dataset.scale")
    assert page.evaluate("async () => {await document.fonts.ready; return document.fonts.check('bold 25px Lora')}")
    return page


def check_pwa(page, url):
    meta = page.evaluate("""async () => {
        const manifest = document.querySelector('link[rel=manifest]').href
        const r = await fetch(manifest)
        if (!r.ok) throw Error(manifest)
        const m = await r.json()
        async function check(src) {
            const i = new Image()
            i.src = src
            await i.decode()
            if (i.naturalHeight !== i.naturalWidth) throw Error(src)
            return i.naturalWidth
        }
        let icons = []
        for (const i of m.icons) {
            if (!i.sizes || i.sizes==='any') continue
            const src = new URL(i.src, manifest)
            const size = await check(src)
            if (!i.sizes.split(' ').includes(size + 'x' + size)) throw Error(i.src)
            if (!i.purpose || i.purpose.includes('any')) icons.push(size)
        }
        const apple = await check(document.querySelector('link[rel=apple-touch-icon]').href)
        const reg = await Promise.race([
            navigator.serviceWorker.ready,
            new Promise((_,fail) => setTimeout(() => fail(Error('Service worker non attivo')),60000))
        ])
        return {name:m.name, display:m.display, start:new URL(m.start_url,manifest).href,
                scope:new URL(m.scope || '.',manifest).href, sw:reg.scope, icons, apple}
    }""")
    assert "Vie di Roma" in meta["name"] and meta["display"] == "standalone", meta
    assert meta["scope"] == meta["sw"] == url and meta["start"].startswith(url), meta
    assert {192, 512}.issubset(meta["icons"]) and meta["apple"] >= 180, meta
    expect(page.locator("#install")).to_be_visible()
    session = page.context.new_cdp_session(page)
    detected = session.send("Page.getAppManifest")
    status = session.send("Page.getInstallabilityErrors")
    session.detach()
    assert detected.get("data") and detected["url"].startswith(url), detected
    assert detected.get("parsed", {}).get("scope") == url, detected
    assert not [e for e in detected["errors"] if e.get("critical")], detected
    assert not status["installabilityErrors"], status
    print("  Manifest letto da Chromium, icone, ambito e service worker OK")
    return meta["start"]


def map_clicks(page, hit):
    def locate(name):
        return page.evaluate("""name=>{
            const id=Object.keys(places).find(k=>places[k][0]===name);
            return mapView.project(...where(id));
        }""",name)
    # Con l'elenco aperto e poi con la scheda estesa deve bastare un clic.
    page.evaluate("select(3111,null)")
    page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
    hit("#search")
    page.mouse.click(*locate(NAVONA))
    expect(page.locator("#panel")).to_be_hidden()
    expect(page.locator("#title")).to_have_text(NAVONA)
    hit("#read")
    page.mouse.click(*page.evaluate("mapView.project(...proj(41.89861,12.47687))"))
    expect(page.locator("#title")).to_have_text("Piazza della Rotonda")
    expect(page.locator("#sheet")).not_to_have_class(re.compile(r"\bopen\b"))
    assert page.locator("#map").evaluate("el=>getComputedStyle(el).cursor")=="default"
    page.evaluate("select(3111,null)")
    print("  Selezione dalla ricerca e dalla scheda estesa con un clic OK")


def check_ui(page, hit):
    hit("#read")
    expect(page.locator("#more")).to_contain_text(re.compile("curiosità", re.I))
    links = page.locator("#more .sources a")
    assert links.count() >= 2
    assert links.evaluate_all("""els => els.every(a => a.protocol==='https:' &&
        a.target==='_blank' && a.relList.contains('noreferrer') && a.relList.contains('noopener'))""")
    hit("#bottomClose")
    hit("#mark")
    hit("#saved")
    rows = page.locator("#results .row")
    expect(rows).to_have_count(1)
    expect(rows).to_contain_text(CORONARI)
    hit("#home")
    hit("#explore")
    tabs = page.locator("#opts button[data-order]")
    expect(tabs).to_have_text(["Dintorni", "Temi", "Zone", re.compile(r"A\s*[–-]\s*Z")])
    assert tabs.evaluate_all("buttons => buttons.map(b=>b.dataset.order)") == ["near", "themes", "area", "name"]
    hit('button[data-order="near"]')
    expect(rows.first).to_be_visible()
    hit('button[data-order="themes"]')
    hit('button[data-topic="bio"]')
    expect(page.locator("#results button.row[data-id]").first).to_be_visible()
    hit("#home")
    expect(page.locator('button[data-topic="compare"]')).to_be_visible()
    hit('button[data-order="area"]')
    page.fill("#filtroRacconti", "trastEve")
    hit('button[data-zone="Trastevere"]')
    expect(page.locator("#results button.row[data-id]").first).to_be_visible()
    hit("#home")
    expect(page.locator("#filtroRacconti")).to_be_visible()
    hit('button[data-order="name"]')
    page.fill("#filtroRacconti", "piazza navona")
    hit('#results button.row[data-id="7683"]')
    expect(page.locator("#panel")).to_be_hidden()
    expect(page.locator("#title")).to_have_text(NAVONA)
    hit("#explore")
    hit('button[data-order="themes"]')
    hit("#home")
    expect(page.locator("#panel")).to_be_hidden()
    hit("#info")
    hit("#privacy summary")
    expect(page.locator("#privacy")).to_contain_text(re.compile("posizione", re.I))
    hit("#home")
    hit("#search")
    page.fill("#query", "Gherardi")
    hit('#results .row[data-id="16034"]')
    expect(page.locator("#panel")).to_be_hidden()
    find(page, hit, "Via Cristoforo Colombo")
    expect(page.locator("#lead")).to_contain_text("1492")
    print("  Scheda, fonti, privacy, preferiti, quattro sezioni di Racconti e ricerca testuale OK")


def find(page, hit, name):
    hit("#search")
    page.fill("#query", name.lower())
    first = page.locator("#results .row").first
    expect(first.locator("strong")).to_have_text(name)
    hit("#results .row")
    expect(page.locator("#title")).to_have_text(name)


def gps(page, hit):
    context = page.context
    context.set_geolocation({"latitude": 41.898955, "longitude": 12.473316, "accuracy": 5})
    context.grant_permissions(["geolocation"])
    hit("#locate")
    expect(page.locator("#badge")).to_contain_text("Sei qui")
    expect(page.locator("#title")).to_have_text(NAVONA)
    hit("#locate")
    context.set_geolocation({"latitude": 41.900491, "longitude": 12.470144, "accuracy": 800})
    hit("#walk")
    expect(page.locator("#estimate")).to_be_visible()
    expect(page.locator("#radius")).to_contain_text("800")
    expect(page.locator("#walk")).to_have_attribute("aria-pressed", "true")
    hit("#around")
    expect(page.locator("#results .row").first).to_be_visible()
    hit("#home")
    hit("#walk")
    context.set_geolocation({"latitude": 51.4, "longitude": .12, "accuracy": 10})
    hit("#locate")
    expect(page.locator("#snack")).to_contain_text("fuori Roma")
    expect(page.locator("#locate")).to_have_attribute("aria-pressed", "false")
    context.clear_permissions()
    context.grant_permissions([])
    page.wait_for_function("""async () => (await navigator.permissions.query({name:'geolocation'})).state === 'denied'""")
    hit("#locate")
    expect(page.locator("#locate")).to_have_attribute("aria-pressed", "false")
    expect(page.locator("#snack")).to_contain_text(re.compile("posizione|permesso|accesso|localizza", re.I))
    print("  GPS preciso, approssimativo, fuori Roma, negato e passeggiata OK")


def run(browser, url, name, profile):
    profile.pop("default_browser_type", None)
    print(f"{name} in Chromium", flush=True)
    ctx = browser.new_context(**profile, locale="it-IT")
    errors = []
    ctx.on("request", lambda r: errors.append(f"URL esterno all’app {r.url}")
           if r.url.startswith("http") and not r.url.startswith(url) else None)
    ctx.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)

    def hit(selector):
        first = page.locator(selector).first
        if profile.get("has_touch"):
            first.tap()
        else:
            first.click()

    try:
        page = open_app(ctx, url, errors)
        start = check_pwa(page, url)
        if name == "Desktop":
            map_clicks(page,hit)
        check_ui(page, hit)
        page.close()
        if name == "iPhone 13":
            # Verifica anche il percorso per i motori privi di DecompressionStream.
            ctx.add_init_script("Object.defineProperty(window,'DecompressionStream',{value:undefined})")
        ctx.set_offline(True)
        page = open_app(ctx, start, errors, offline=True)
        hit("#saved")
        expect(page.locator("#results .row")).to_have_count(1)
        hit("#results .row")
        expect(page.locator("#mark")).to_have_attribute("aria-pressed", "true")
        hit("#mark")
        expect(page.locator("#mark")).to_have_attribute("aria-pressed", "false")
        find(page, hit, "Via Appia Antica")
        hit("#read")
        expect(page.locator("#more .sources a").first).to_be_visible()
        hit("#read")
        print("  Avvio offline da una nuova pagina, salvataggio persistente e ricerca offline OK")
        gps(page, hit)
        find(page, hit, CORONARI)
        if name == "iPhone 13":
            for width, height in [(320, 568), (360, 710), (812, 375), (768, 1024)]:
                page.set_viewport_size({"width": width, "height": height})
                page.wait_for_function("""() => document.body.scrollWidth <= innerWidth &&
                    document.getElementById('actions').getBoundingClientRect().bottom <= innerHeight + 1""")
            print("  Schermi compatti, orizzontale e tablet OK")
        assert not errors, errors[:6]
    except Exception:
        if errors:
            print("  Errori", errors[:6])
        raise
    finally:
        ctx.close()


def main():
    base = Path(__file__).resolve().parents[1]
    default = base / "webapp" if (base / "webapp").is_dir() else base
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, nargs="?", default=default)
    path = parser.parse_args().directory.resolve()
    if not (path / "index.html").is_file():
        parser.error(f"Manca {path / 'index.html'}")
    with server(path) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN") or shutil.which("chromium"),
                                     args=["--disable-dev-shm-usage"])
        try:
            for profile in ("Pixel 7", "iPhone 13"):
                run(browser, url, profile, dict(pw.devices[profile]))
            run(browser, url, "Desktop", {"viewport": {"width": 1366, "height": 768}})
        finally:
            browser.close()


if __name__ == "__main__":
    main()
