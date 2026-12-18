"""Scratch only (speed helper, Dec 18): a returning visit with no internet. How long until the hub's menu shows,
and how long the loading cover stays up. Cases: offline (device knows), and 'lie-fi' (connected but nothing answers)."""
import os, sys, time, pathlib, functools, http.server, threading
os.environ['PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS'] = '1'
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
MENU = "window.ArcadeMenus && ArcadeMenus.isOpen && ArcadeMenus.list().length > 0"
def visit(pg, label):
    t0 = time.time(); pg.goto(BASE, wait_until='commit', timeout=30000); commit = time.time() - t0
    pg.wait_for_function(MENU, timeout=30000); menu = time.time() - t0
    pg.wait_for_function("ArcadeMenus.revealedAt != null", timeout=30000)
    rev = pg.evaluate("ArcadeMenus.revealedAt")
    print(f'{label:28} page arrives {commit:5.2f} s, menu {menu:5.2f} s, cover off {rev/1000:5.2f} s after the page started', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch()
    for slow in (1, 4):
        ctx = br.new_context(viewport={'width': 1280, 'height': 800})
        pg = ctx.new_page()
        pg.add_init_script("try { localStorage.setItem('kidsArcade.testBoot', '1') } catch (e) {}")
        if slow > 1: ctx.new_cdp_session(pg).send('Emulation.setCPUThrottlingRate', {'rate': slow})
        visit(pg, f'first visit (cpu x{slow})')
        pg.wait_for_function("navigator.serviceWorker.controller && caches.keys().then(k => k.length > 0)", timeout=60000)
        pg.wait_for_function("navigator.serviceWorker.getRegistration().then(r => r && r.active && !r.installing && !r.waiting)", timeout=90000)
        pg.wait_for_timeout(1000)
        visit(pg, f'return online (cpu x{slow})')
        ctx.set_offline(True)
        visit(pg, f'return offline (cpu x{slow})')
        ctx.set_offline(False)
        ctx.route('**/*', lambda r: None if r.request.is_navigation_request() else r.continue_())   # nothing answers the page
        try: visit(pg, f'return lie-fi (cpu x{slow})')
        except Exception as e: print('lie-fi failed', str(e)[:100])
        ctx.close()
