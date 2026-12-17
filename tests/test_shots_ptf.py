"""scratch (playtester): RC Racers race results at sideways phone and tablet sizes"""
import sys, pathlib, base64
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
            pg.goto((ROOT / 'rc' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
            pg.wait_for_function("window.ArcadeMenus && ArcadeMenus.isOpen && ArcadeMenus.screen().startsWith('rc-') && ArcadeMenus.list().length > 0", timeout=8000)
            cm.click(pg, '[data-menu=free]'); pg.wait_for_timeout(400)
            tiles = [a[6:] for a in cm.attrs(pg, 'track-')]
            cm.click(pg, f'[data-track="{tiles[0]}"]'); pg.wait_for_timeout(300)
            pg.wait_for_function('typeof __rcStep === "function" && __rcState().track')
            pg.evaluate('__rcStep(3.4)'); pg.evaluate('__rcAuto(true)')
            for _ in range(200):
                if pg.evaluate('__rcState().over'): break
                pg.evaluate('__rcStep(1)')
            cm.wait_screen(pg, 'results', 15000); pg.wait_for_timeout(1800)
            print('RESULTS rc', name, 'reached, errors', errs, flush=True)
        except Exception as e:
            print('RESULTS rc', name, 'could not reach results:', str(e)[:200], flush=True)
        jpg = pg.screenshot(type='jpeg', quality=70)
        print('B64|rc-' + name + '-results.jpg|' + base64.b64encode(jpg).decode(), flush=True)
        ctx.close()
