"""Scratch: what the one start screen looks like (not for main)."""
import json, pathlib, base64
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in ['', 'bike', 'golf', 'rc', 'claw', 'stickers', 'parent']:
        for vw, vh in [(1180, 820), (820, 1180), (568, 320)]:
            ctx = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=1)
            pg = ctx.new_page()
            pg.goto((ROOT / game / 'index.html' if game else ROOT / 'index.html').as_uri()); pg.evaluate("localStorage.clear()"); pg.reload()
            pg.wait_for_function("window.ArcadeMenus && ArcadeMenus.isOpen && ArcadeMenus.list().length > 0", timeout=20000); pg.wait_for_timeout(2500)
            print(game, vw, vh, pg.evaluate("ArcadeMenus.screen()"), json.dumps([[i['attr'], round(i['w']), round(i['h'])] for i in pg.evaluate("ArcadeMenus.list()")]))
            d = base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode()
            for k in range(0, len(d), 8000): print(f'B64|{game or "hub"}{vw}|{k // 8000}|{d[k:k + 8000]}')
            ctx.close()
    b.close()
raise SystemExit(1)
