"""Scratch: what the menu pages look like (not for main)."""
import json, pathlib, base64
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
CASES = [('index', None), ('bike', 'levels'), ('bike', 'more'), ('rc', 'grp-races'), ('rc', 'grp-car'), ('golf', 'levels')]
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game, tap in CASES:
        for vw, vh in [(390, 844), (844, 390), (1180, 820)]:
            ctx = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=1)
            pg = ctx.new_page()
            pg.goto(((ROOT / 'index.html') if game == 'index' else (ROOT / game / 'index.html')).as_uri()); pg.evaluate("localStorage.clear()"); pg.reload()
            try:
                pg.wait_for_function("window.ArcadeMenus && ArcadeMenus.isOpen && ArcadeMenus.list().length > 0", timeout=20000); pg.wait_for_timeout(6000 if game == 'index' else 3500)
                if tap:
                    print('tap', tap, pg.evaluate(f"ArcadeMenus.tap('{tap}')")); pg.wait_for_timeout(2500)
                print(game, tap, vw, pg.evaluate("ArcadeMenus.screen()"), json.dumps([[i['attr'] or i['label'], round(i['w']), round(i['h'])] for i in pg.evaluate("ArcadeMenus.list()")][:30]))
            except Exception as e:
                print('ERR', game, tap, vw, e)
            name = f'{game}-{tap or "main"}-{vw}'
            d = base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode()
            for k in range(0, len(d), 8000): print(f'B64|{name}|{k // 8000}|{d[k:k + 8000]}')
            ctx.close()
    b.close()
raise SystemExit(1)
