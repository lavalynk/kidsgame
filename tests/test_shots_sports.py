"""Screenshots only (sports helper): Bowling Buddies' flat alley (no WebGL / slow tablets) in every place."""
import pathlib, sys, base64
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=80)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
def play(pg, pid):
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{id: "{pid}"}})')
    pg.wait_for_function("window.__bowlState && __bowlState() && __bowlState().place === '%s' && !ArcadeMenus.isOpen && __bowlState().state === 'aim'" % pid, timeout=8000)
with sync_playwright() as pw:
    br = pw.chromium.launch()
    for name, view in (('desk', (960, 540)), ('phone', (844, 390))):
        pg = br.new_page(viewport={'width': view[0], 'height': view[1]}, device_scale_factor=1.5)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / 'bowl' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload()
        cm.to_title(pg); cm.tap(pg, 'start'); cm.into_game(pg)
        pg.wait_for_function("__game.state === 'play' && __bowlState() && __bowlState().state === 'aim'", timeout=15000)
        pg.evaluate('__bowlTest.noGL(); __game.setLite && __game.setLite(0)')
        places = ('sunny', 'ice', 'pond', 'disco') if name == 'desk' else ('sunny', 'disco')
        for pid in places:
            play(pg, pid); pg.evaluate('__bowlTest.noGL()'); pg.wait_for_timeout(900)
            emit(pg, f'bowl-{name}-{pid}-aim')
            pg.evaluate('__bowlTest.roll(9, 0.0)')
            last = None
            for i in range(20):
                pg.wait_for_timeout(300)
                st = pg.evaluate('__bowlState().state + (__bowlState().banner ? "-" + __bowlState().banner.kind : "")')
                if st != last or i in (2,): emit(pg, f'bowl-{name}-{pid}-{i:02d}-{st}'); last = st
                if st == 'aim' and i > 3: break
        print('state', pg.evaluate('JSON.stringify({gl: __bowlState().gl, flat: __bowlState().flat})'))
        print('ERRS', errs)
