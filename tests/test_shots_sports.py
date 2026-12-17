"""Screenshots only (sports helper): today's changes in the lowest picture quality (lite 2) on a wide phone."""
import pathlib, sys, base64, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=72)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for game, lid in (('archery', 'l7'), ('archery', 'l10'), ('fishing', None), ('hoops', None)):
        pg = br.new_page(viewport={'width': 932, 'height': 430}, device_scale_factor=2, has_touch=True)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / game / 'index.html').as_uri())
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); localStorage.setItem('kidsArcade.parent', '{\"gfx\": \"sharp\"}'); }", json.dumps(prof))
        pg.reload(); pg.wait_for_timeout(900)
        pick = f'__game.config.levels(__game).find(l => l.id === "{lid}")' if lid else '__game.config.levels(__game)[0]'
        pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({pick})')
        try: pg.wait_for_function('!ArcadeMenus.isOpen', timeout=8000)
        except Exception: pass
        pg.evaluate('__game.setLite(2)'); pg.wait_for_timeout(2200)
        print('LITE', game, pg.evaluate('__game.lite()'), pg.evaluate('__game.W'))
        emit(pg, f'lite-{game}-{lid or 0}')
        print('ERRS', game, errs)
        pg.close()
