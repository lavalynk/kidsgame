"""Scratch playtest (not for main): the new trophy shelf at phone/tablet, up and sideways."""
import sys, pathlib, base64
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
SIZES = {'phone-up': (390, 844), 'phone-side': (844, 390), 'tablet-up': (820, 1180), 'tablet-side': (1180, 820)}
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for game in ['space', 'ski', 'golf']:
        for sz, (w, h) in SIZES.items():
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True)
            pg = ctx.new_page(); pg.on('pageerror', lambda e, g=game, s=sz: errs.append(f'{g} {s}: {e}'))
            try:
                pg.goto((ROOT / game / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload()
                cm.to_title(pg); cm.open_box(pg, 'trophies'); cm.tap(pg, 'trophies'); pg.wait_for_timeout(900)
                info = pg.evaluate("({s: ArcadeMenus.screen(), n: ArcadeMenus.list().length, items: ArcadeMenus.list().slice(0,4).map(i => [i.attr, Math.round(i.x), Math.round(i.y), Math.round(i.w), Math.round(i.h)])})")
                print('INFO', game, sz, info)
                data = pg.screenshot(type='jpeg', quality=55)
                print(f'B64|troph-{game}-{sz}|' + base64.b64encode(data).decode())
            except Exception as e:
                print('FAIL', game, sz, repr(e)[:300])
            ctx.close()
    b.close()
print('ERRORS', errs)
