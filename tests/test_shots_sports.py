"""Screenshots only (sports helper): Putt-Putt Park as it is now, to plan polish."""
import pathlib, sys, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'golf' / 'index.html').as_uri()
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=80)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
REST = '["aim", "in"].includes(__golfState().state) || __golfState().done'
with sync_playwright() as pw:
    br = pw.chromium.launch()
    for name, view, holes in (('desk', (960, 540), ('w3', 'w2')), ('phone', (844, 390), ('w3',))):
        pg = br.new_page(viewport={'width': view[0], 'height': view[1]}, device_scale_factor=1.5)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL)
        prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
        pg.reload(); pg.wait_for_timeout(800)
        emit(pg, f'golf-{name}-menu')
        for hid in holes:
            pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{id: "{hid}"}})'); pg.wait_for_timeout(2600)
            pg.evaluate('__game.setLite && __game.setLite(0)')
            emit(pg, f'golf-{name}-{hid}-aim')
            for k in range(8):
                st = pg.evaluate('__golfState()')
                if st['state'] == 'in' or st['done']: break
                pg.evaluate('__golfBot()'); pg.wait_for_timeout(450)
                if k == 0:
                    emit(pg, f'golf-{name}-{hid}-roll')
                    pg.wait_for_timeout(300); emit(pg, f'golf-{name}-{hid}-roll2')
                pg.wait_for_function(REST, timeout=25000)
            pg.wait_for_timeout(700); emit(pg, f'golf-{name}-{hid}-in')
            pg.wait_for_timeout(2200); emit(pg, f'golf-{name}-{hid}-after')
        print('ERRS', errs)
