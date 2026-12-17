"""scratch (playtester): Bowling results screen at sideways phone and tablet sizes"""
import sys, pathlib, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'bowl' / 'index.html').as_uri()
SIZES = {'phone-side': (844, 390), 'tablet-side': (1180, 820), 'phone-side-small': (667, 375)}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for name, (w, h) in SIZES.items():
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        try:
            pg.goto(URL)
            pl = {'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}
            pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps({'active': 'p1', 'list': [pl]}))
            pg.reload(); pg.wait_for_timeout(500)
            pg.evaluate('document.activeElement && document.activeElement.blur(); __game.play({id: "sunny"})')
            pg.wait_for_function("window.__bowlState && __bowlState() && !ArcadeMenus.isOpen && __bowlState().state === 'aim'", timeout=15000)
            pg.wait_for_function("__bowlState().clock > 0.6 && __game.state === 'play'", timeout=10000)
            for i in range(40):
                st = pg.evaluate('__bowlState()')
                if st['done']: break
                if st['state'] == 'aim': pg.evaluate('__bowlTest.rollNow(9, 0.01, 0.12)')
                pg.wait_for_timeout(500)
            pg.wait_for_function('__bowlState().done', timeout=15000)
            cm.wait_screen(pg, 'results', 10000); pg.wait_for_timeout(1500)
            print('RESULTS', name, 'reached, errors', errs, flush=True)
        except Exception as e:
            print('RESULTS', name, 'could not reach results:', str(e)[:200], flush=True)
        jpg = pg.screenshot(type='jpeg', quality=70)
        print('B64|bowl-' + name + '-results.jpg|' + base64.b64encode(jpg).decode(), flush=True)
        ctx.close()
