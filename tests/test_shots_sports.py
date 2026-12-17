"""Screenshots only (sports helper): my 5 games on an iPad-shaped screen (1024x768) and a tall phone in landscape (932x430)."""
import pathlib, sys, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=75)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
GAMES = (('golf', {'id': 'h3'}), ('hoops', None), ('archery', None), ('fishing', {'id': 'pond-relax', 'loc': 'pond', 'mode': 'relax'}), ('bowl', {'id': 'sunny'}))
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for name, view in (('ipad', (1024, 768)), ('tall', (932, 430))):
        for gid, lvl in GAMES:
            pg = br.new_page(viewport={'width': view[0], 'height': view[1]}, device_scale_factor=1.5, has_touch=True)
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto((ROOT / gid / 'index.html').as_uri())
            prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
            pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
            pg.reload(); pg.wait_for_timeout(1200)
            emit(pg, f'{gid}-{name}-menu')
            try:
                if lvl: pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({json.dumps(lvl)})')
                else: pg.evaluate('document.activeElement && document.activeElement.blur(); __game.play(__game.levels ? __game.levels[0] : undefined)')
            except Exception as e: print('play err', gid, e)
            pg.wait_for_timeout(3000)
            pg.evaluate('__game.setLite && __game.setLite(0)'); pg.wait_for_timeout(400)
            emit(pg, f'{gid}-{name}-play')
            print('ERRS', gid, name, errs)
            pg.close()
