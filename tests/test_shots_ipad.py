"""Scratch: games on iPad shapes (not for main)."""
import pathlib, base64, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def into_play(pg):
    cm.to_title(pg); pg.wait_for_timeout(600); cm.tap(pg, 'start', touch=True)
    for _ in range(14):
        pg.wait_for_timeout(400)
        if pg.evaluate("__game.state") == 'play' and not pg.evaluate("ArcadeMenus.isOpen"): break
        if pg.evaluate("ArcadeMenus.isOpen"):
            its = cm.items(pg)
            t = next((i for i in its if i['attr'] in ('ok', 'start', 'hero-0') or i['attr'].startswith('level') or i['attr'].startswith('track')), None)
            if t and not t.get('locked'): pg.touchscreen.tap(t['x'] + t['w'] / 2, t['y'] + t['h'] / 2)
            else: pg.keyboard.press('Enter')
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'])
    for game in ['bowl', 'golf', 'bike', 'claw', 'space', 'piano']:
        for vw, vh in [(1024, 768), (1180, 820), (768, 1024)]:
            ctx = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=False, device_scale_factor=1)
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto((ROOT / game / 'index.html').as_uri()); pg.evaluate("localStorage.clear(); sessionStorage.clear()"); pg.reload(); pg.wait_for_timeout(800)
            try:
                into_play(pg); pg.wait_for_timeout(1500)
                info = pg.evaluate("({ state: __game.state, turn: document.body.classList.contains('ar-turnshow'), bands: document.body.classList.contains('ar-bands') })")
                print(game, vw, vh, info, errs[:2])
                name = f'{game}-{vw}'
                d = base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode()
                for k in range(0, len(d), 8000): print(f'B64|{name}|{k // 8000}|{d[k:k + 8000]}')
                if info['turn']:
                    pg.evaluate("document.querySelector('.ar-turnok').click()"); pg.wait_for_timeout(1200)
                    d = base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode()
                    for k in range(0, len(d), 8000): print(f'B64|{name}-up|{k // 8000}|{d[k:k + 8000]}')
            except Exception as e:
                print('ERR', game, vw, e)
            ctx.close()
    b.close()
raise SystemExit(1)
