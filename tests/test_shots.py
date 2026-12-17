"""Scratch: rings + trails. Exits 1."""
import pathlib, sys, base64
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name, clip=None):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=85, clip=clip)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch(); pg = br.new_page(viewport={'width': 1280, 'height': 720})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto((ROOT / 'space' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); cm.to_title(pg)
    pg.evaluate("__game.save.data.autofire = true; document.activeElement && document.activeElement.blur(); __game.play(SpaceData.SECTORS[1])")
    pg.wait_for_function("typeof __spaceTest === 'object' && __game.state === 'play'", timeout=15000); pg.evaluate('__spaceTest.god(true)')
    pg.wait_for_timeout(4000)
    pg.evaluate("__spaceTest.clear(); __spaceTest.boss('big')")
    for k in range(10):
        emit(pg, f'play{k}'); pg.wait_for_timeout(260)
    print('SCENE', pg.evaluate('__spaceState().scene'))
    print('ERRS', errs)
sys.exit(1)
