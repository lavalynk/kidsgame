"""Screenshots only (sports helper): Bowling Buddies as it is, to plan polish."""
import pathlib, sys, base64
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=80)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for name, view in (('desk', (960, 540)), ('phone', (844, 390))):
        pg = br.new_page(viewport={'width': view[0], 'height': view[1]}, device_scale_factor=1.5)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / 'bowl' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload()
        cm.to_title(pg); cm.tap(pg, 'start'); cm.into_game(pg)
        pg.wait_for_function("__game.state === 'play' && __bowlState() && __bowlState().state === 'aim'", timeout=15000)
        pg.evaluate('__game.setLite && __game.setLite(0)')
        pg.wait_for_timeout(800); emit(pg, f'bowl-{name}-aim')
        for r, (sp, an, x) in enumerate(((9, 0.0, None), (8, 0.05, 0.3), (9, -0.02, None))):
            pg.wait_for_function("__bowlState().state === 'aim'", timeout=20000); pg.wait_for_timeout(300)
            pg.evaluate(f'__bowlTest.roll({sp}, {an}{", " + str(x) if x is not None else ""})')
            last = None
            for i in range(24):
                pg.wait_for_timeout(350)
                st = pg.evaluate('__bowlState().state + (__bowlState().banner ? "-" + __bowlState().banner.kind : "")')
                if st != last: emit(pg, f'bowl-{name}-r{r}-{i:02d}-{st}'); last = st
                if st == 'aim': break
        print('state', pg.evaluate('JSON.stringify({gl: __bowlState().gl, flat: __bowlState().flat})'))
        print('ERRS', errs)
