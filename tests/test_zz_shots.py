"""Scratch: golf grass before / after. Exits 1."""
import pathlib, sys, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name, clip=None):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=82, clip=clip)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch()
    for page in ['index', 'before']:
        pg = br.new_page(viewport={'width': 1280, 'height': 720})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / 'golf' / f'{page}.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); cm.to_title(pg)
        for hid in ['h4', 'b3', 'w2']:
            pg.evaluate(f"document.activeElement && document.activeElement.blur(); __game.play({json.dumps({'id': hid})})")
            pg.wait_for_timeout(3000)
            emit(pg, f'golf-{page}-{hid}')
            pg.evaluate("__game.toMenu ? __game.toMenu() : null"); pg.wait_for_timeout(600)
        t = pg.evaluate("(() => { const c = document.querySelector('canvas'); return 1; })()")
        print('ERRS', page, errs)
        pg.close()
sys.exit(1)
