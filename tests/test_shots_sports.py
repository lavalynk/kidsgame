"""Screenshots only (sports helper): a look at each sports game mid-level on a phone and a desk screen."""
import pathlib, sys, base64, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=72)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for game in ('golf', 'archery', 'fishing', 'hoops', 'bowl'):
        for name, view, touch in (('phone', (844, 390), True), ('desk', (1280, 720), False)):
            pg = br.new_page(viewport={'width': view[0], 'height': view[1]}, device_scale_factor=1.25, has_touch=touch)
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto((ROOT / game / 'index.html').as_uri())
            pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); localStorage.setItem('kidsArcade.parent', '{\"gfx\": \"sharp\"}'); }", json.dumps(prof))
            pg.reload(); pg.wait_for_timeout(900)
            n = pg.evaluate('__game.config.levels(__game).filter(l => !/^fr-/.test(l.id)).length')
            picks = (0, n // 2, n - 1) if name == 'phone' else (n // 3,)
            for i in picks:
                pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play(__game.config.levels(__game).filter(l => !/^fr-/.test(l.id))[{i}])')
                try: pg.wait_for_function('!ArcadeMenus.isOpen', timeout=8000)
                except Exception: pass
                pg.wait_for_timeout(2600)
                emit(pg, f'{game}-{name}-{i}')
            print('ERRS', game, name, errs)
            pg.close()
