"""Screenshots only (sports helper): Hoop Heroes replay of the best basket."""
import pathlib, sys, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name, clip=None):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=85, clip=clip)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = br.new_page(viewport={'width': 960, 'height': 540}, device_scale_factor=1.5)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.install()
    pg.goto((ROOT / 'hoops' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); cm.to_title(pg)
    for _ in range(12):
        if pg.evaluate("__game.state") == 'play' and not pg.evaluate('ArcadeMenus.isOpen'): break
        if pg.evaluate('ArcadeMenus.isOpen') and cm.find(pg, 'ok'): cm.tap(pg, 'ok')
        else: pg.keyboard.press('Enter')
        pg.wait_for_timeout(600)
    pg.wait_for_function('window.__hoopsState && __hoopsState().ready', timeout=8000)
    for i in range(3):
        pg.wait_for_function('__hoopsState().ready', timeout=8000); pg.evaluate('__hoopsShoot(__hoopsPerfect(), 0)'); pg.wait_for_timeout(700)
    pg.wait_for_function('__hoopsState().balls.every(b => b.state !== "fly")', timeout=6000)
    print('best', pg.evaluate('__hoopsState().best'), 'lite', pg.evaluate('__game.lite()'))
    pg.clock.pause_at(pg.evaluate('Date.now()') + 200)
    pg.evaluate('__hoopsEnd()')
    for _ in range(80):
        if pg.evaluate('__hoopsState().replay'): break
        pg.clock.run_for(100)
    for i in range(10):
        st = pg.evaluate('__hoopsState().replay'); print('rep', i, st)
        if not st: break
        emit(pg, f'hoops-replay{i}'); pg.clock.run_for(330)
    pg.clock.run_for(1500); emit(pg, 'hoops-after')
    print('ERRS', errs)
