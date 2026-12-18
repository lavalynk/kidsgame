"""Screen readers can use the drawn menus (launch build, Dec 18).

The menus are drawn on a canvas, which a screen reader can't see into. arcade/canvasmenu.js ("For screen readers")
lays an invisible twin with a spoken name (role=button) over every button in sight.
Checks, on the hub (phone upright and sideways) and Turbo Bike's title screen:
  1. the canvas is hidden from readers, and there is a twin for every named button in sight, with its name;
  2. the hub's twins include the games by name, sit inside the screen, and take no finger taps;
  3. a reader's "activate" (a click on the twin) does what a tap does: Turbo Bike's twin opens Turbo Bike;
  4. no JavaScript errors.
Run: python3 tests/test_screen_reader.py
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

TWINS = """() => [...document.querySelectorAll('.ar-cmenu .ar-sr [role=button]')].map(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e);
  return { say: e.getAttribute('aria-label'), x: r.left, y: r.top, w: r.width, h: r.height, pe: s.pointerEvents, op: +s.opacity, tab: e.tabIndex }; })"""

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for page, (vw, vh) in [('', (390, 844)), ('', (844, 390)), ('bike/', (390, 844))]:
        name = (page.strip('/') or 'hub') + f' {vw}x{vh}'
        ctx = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        pg.goto(BASE + page + 'index.html'); pg.evaluate('localStorage.clear()'); pg.reload()
        cmenu.wait_screen(pg); cmenu.settled(pg); pg.wait_for_timeout(1300)
        check(pg.evaluate("document.querySelector('.ar-cmenu canvas').getAttribute('aria-hidden') === 'true'"), f'{name}: the canvas is hidden from screen readers')
        twins = pg.evaluate(TWINS)
        named = [i for i in cmenu.items(pg) if i['shown'] and i['say']]
        says = {t['say'] for t in twins}
        missing = [i['say'] for i in named if i['say'] not in says]
        check(len(twins) > 0 and not missing, f'{name}: {len(twins)} buttons for screen readers, every named button in sight has one (missing: {missing[:4]})')
        check(all(t['pe'] == 'none' and t['op'] == 0 and t['tab'] == -1 for t in twins), f'{name}: they are invisible and take no taps or Tab')
        check(all(t['x'] >= -1 and t['y'] >= -1 and t['x'] + t['w'] <= vw + 1 and t['y'] + t['h'] <= vh + 1 for t in twins), f'{name}: they lie inside the screen')
        if not page:
            check('Turbo Bike' in says, f'{name}: the games are there by name (Turbo Bike)')
            if vw < vh:
                pg.evaluate("[...document.querySelectorAll('.ar-cmenu .ar-sr [role=button]')].find(e => e.getAttribute('aria-label') === 'Turbo Bike').click()")
                try: pg.wait_for_url('**/bike/**', timeout=8000 * cmenu.SLOW); went = True
                except Exception: went = False
                check(went, f'{name}: activating Turbo Bike with a screen reader opens Turbo Bike')
        check(not errs, f'{name}: no JavaScript errors {errs[:2]}')
        ctx.close()
    b.close()
print(f'\n{len(fails)} failed' if fails else '\nall passed')
sys.exit(1 if fails else 0)
