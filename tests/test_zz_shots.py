"""Scratch: golf snow + hoops seams. Exits 1."""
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
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    pg.goto((ROOT / 'golf' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); cm.to_title(pg)
    pg.evaluate("document.activeElement && document.activeElement.blur(); __game.play({id: 'w2'})"); pg.wait_for_timeout(3000)
    emit(pg, 'golf-w2'); pg.close()
    for page in ['index', 'before']:
        pg = br.new_page(viewport={'width': 960, 'height': 540}, device_scale_factor=3)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / 'hoops' / f'{page}.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); cm.to_title(pg)
        for _ in range(5):
            if not pg.evaluate('ArcadeMenus.isOpen'): break
            if cm.find(pg, 'ok'): cm.tap(pg, 'ok')
            else: pg.keyboard.press('Enter')
            pg.wait_for_timeout(500)
        pg.wait_for_function('window.__hoopsState && __hoopsState().ready', timeout=8000); pg.wait_for_timeout(400)
        cv = pg.evaluate("(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()")
        hand = pg.evaluate('__hoopsState().hand'); k = cv[3] / 540
        cx, cy, r = cv[0] + cv[2] / 2, cv[1] + hand['y'] * k, hand['r'] * k
        for i in range(3):
            emit(pg, f'hoops-{page}-hand{i}', {'x': cx - r * 1.6, 'y': cy - r * 1.6, 'width': r * 3.2, 'height': r * 3.2}); pg.wait_for_timeout(120)
        pg.evaluate('__hoopsShoot(__hoopsPerfect(), 0)')
        for i in range(4):
            pg.wait_for_timeout(110); emit(pg, f'hoops-{page}-fly{i}')
        print('ERRS', page, errs); pg.close()
sys.exit(1)
