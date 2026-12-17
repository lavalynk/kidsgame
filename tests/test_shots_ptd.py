"""scratch (playtester): Turbo Bike race results at sideways phone and tablet sizes"""
import sys, pathlib, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
SIZES = {'phone-side': (844, 390), 'tablet-side': (1180, 820)}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for name, (w, h) in SIZES.items():
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        try:
            pg.goto((ROOT / 'bike' / 'index.html').as_uri())
            prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
            pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
            pg.reload(); pg.wait_for_timeout(500)
            cm.to_title(pg); cm.tap(pg, 'start'); cm.into_game(pg)
            pg.wait_for_function('typeof __bikeState === "function"')
            pg.wait_for_function('__bikeState().countdown <= 0', timeout=8000)
            pg.keyboard.down('ArrowRight')
            for i in range(1400):
                if pg.evaluate('__bikeState().finished'): break
                pg.wait_for_timeout(50)
            pg.keyboard.up('ArrowRight')
            cm.wait_screen(pg, 'results', 15000); pg.wait_for_timeout(1800)
            print('RESULTS bike', name, 'reached, errors', errs, flush=True)
        except Exception as e:
            print('RESULTS bike', name, 'could not reach results:', str(e)[:200], flush=True)
        jpg = pg.screenshot(type='jpeg', quality=70)
        print('B64|bike-' + name + '-results.jpg|' + base64.b64encode(jpg).decode(), flush=True)
        ctx.close()
