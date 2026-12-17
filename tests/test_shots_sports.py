"""Screenshots only (sports helper): Fishing Frenzy as it is, to plan polish."""
import pathlib, sys, base64
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=80)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch()
    for name, view in (('desk', (960, 540)), ('phone', (844, 390))):
        pg = br.new_page(viewport={'width': view[0], 'height': view[1]}, device_scale_factor=1.5)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / 'fishing' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload()
        cm.to_title(pg); cm.tap(pg, 'start'); cm.into_game(pg)
        pg.wait_for_function("__game.state === 'play'", timeout=10000)
        pg.evaluate('__game.setLite && __game.setLite(0); __fishingBot(true)')
        last = None
        for i in range(40):
            pg.wait_for_timeout(500)
            st = pg.evaluate('__fishingState().phase + (__fishingState().leaping ? "-leap" : "") + (__fishingState().card ? "-card" : "")')
            if st != last: emit(pg, f'fish-{name}-{i:02d}-{st}'); last = st
        print('ERRS', errs)
