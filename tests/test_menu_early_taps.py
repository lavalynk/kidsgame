"""Taps while a menu is still starting (playtester, Dec 17).

A toddler taps the moment a page appears. arcade/canvasmenu.js adds its menu layer (div.ar-cmenu) and, at every touch on
it, asks Phaser to measure where the canvas is (`measure` -> game.scale.updateBounds). In the playtest, mashing back to
the hub from Archery and Bowling on a phone gave
"Cannot read properties of undefined (reading 'getBoundingClientRect')" from that line: the touch came before Phaser
had made its canvas.
Checks, on the hub and a few games, at phone size:
  1. touches and clicks on the menu layer from the very moment it exists, every frame until the first menu is open,
     give no JavaScript errors;
  2. the first menu still opens.
Run: python3 tests/test_menu_early_taps.py
"""
import functools, http.server, pathlib, sys, threading
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu

ROOT = pathlib.Path(__file__).resolve().parent.parent
fails = []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

# every frame from the first moment the menu layer is on the page, until a menu is open (or 4 s): a touch + a click on it
EARLY = """(() => { window.__earlyTaps = 0; const t0 = performance.now();
  const tick = () => {
    const h = document.querySelector('.ar-cmenu');
    if (h) {
      try { h.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true })); } catch (e) { }
      h.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      window.__earlyTaps++;
    }
    const open = window.ArcadeMenus && window.ArcadeMenus.isOpen;
    if (!open && performance.now() - t0 < 4000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();"""

PAGES = ['', 'archery/', 'bowl/', 'bike/', 'golf/', 'parent/']
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for page in PAGES:
        name = page.strip('/') or 'hub'
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        ctx.add_init_script(EARLY)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        pg.goto(BASE + page + 'index.html')
        try: cmenu.wait_screen(pg); opened = True
        except Exception: opened = False
        pg.wait_for_timeout(300)
        taps = pg.evaluate('window.__earlyTaps || 0')
        check(taps > 0, f'{name}: tapped the menu layer while it was starting ({taps} times)')
        check(not errs, f'{name}: no JavaScript errors from early taps' + (f' (got: {errs[0]})' if errs else ''))
        check(opened, f'{name}: the first menu still opens')
        ctx.close()
    b.close()
print('ALL PASS' if not fails else f'{len(fails)} FAILED')
sys.exit(1 if fails else 0)
