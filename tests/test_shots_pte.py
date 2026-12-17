"""scratch (playtester): Mini Golf hole results at sideways phone and tablet sizes"""
import sys, pathlib, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
SIZES = {'phone-side': (844, 390), 'tablet-side': (1180, 820)}
REST = '["aim", "in"].includes(__golfState().state) || __golfState().done'
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for name, (w, h) in SIZES.items():
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        try:
            pg.goto((ROOT / 'golf' / 'index.html').as_uri())
            prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
            pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
            pg.reload(); pg.wait_for_timeout(500)
            pg.evaluate('document.activeElement && document.activeElement.blur(); __game.play({"id": "h1"})'); pg.wait_for_timeout(2400)
            for _ in range(12):
                st = pg.evaluate('__golfState()')
                if st['state'] == 'in' or st['done']: break
                pg.evaluate('__golfBot()'); pg.wait_for_function(REST, timeout=25000)
            pg.wait_for_function('__golfState().done', timeout=8000)
            cm.wait_screen(pg, 'results', 10000); pg.wait_for_timeout(1800)
            print('RESULTS golf', name, 'reached, errors', errs, flush=True)
        except Exception as e:
            print('RESULTS golf', name, 'could not reach results:', str(e)[:200], flush=True)
        jpg = pg.screenshot(type='jpeg', quality=70)
        print('B64|golf-' + name + '-results.jpg|' + base64.b64encode(jpg).decode(), flush=True)
        ctx.close()
