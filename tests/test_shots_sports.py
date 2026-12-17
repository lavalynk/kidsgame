"""Screenshots only (sports helper): Hoop Heroes hall, to plan a crowd."""
import pathlib, sys, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=85)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
R1 = { 'id': 'r1', 'diff': 'easy', 'name': 'Ruby Rookie', 'time': 30, 'rival': { 'name': 'Ruby', 'color': '#ef476f', 'rate': 0.4, 'acc': 0.3 }, 'stars': [16, 24] }
R8 = { 'id': 'r8', 'diff': 'challenge', 'sky': 'night', 'show': 'finals', 'name': 'The Champ', 'time': 60, 'rival': { 'name': 'Champ', 'color': '#2b2b2b', 'rate': 0.6, 'acc': 0.44 }, 'stars': [62, 84] }
with sync_playwright() as pw:
    br = pw.chromium.launch()
    for name, view, lv in (('desk', (960, 540), R1), ('phone', (844, 390), R8)):
        pg = br.new_page(viewport={'width': view[0], 'height': view[1]}, device_scale_factor=1.5)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.clock.install()
        pg.goto((ROOT / 'hoops' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_function('window.__game'); pg.wait_for_timeout(400)
        pg.evaluate(f'__game.play({json.dumps(lv)}); __game.setLite && __game.setLite(0)')
        pg.wait_for_function("window.__hoopsState && __hoopsState().ready && __hoopsState().countdown <= 0", timeout=15000)
        pg.clock.pause_at(pg.evaluate('Date.now()') + 200)
        pg.clock.run_for(500); emit(pg, f'hoops-{name}-play')
        pg.evaluate('__hoopsAimNow()')
        for i in range(14):
            pg.clock.run_for(100); f = pg.evaluate('__hoopsFans().fans.map(f => f.arms[0] + Math.round(f.jump)).join(" ")'); print(name, i, f)
            if i in (7, 9, 11): emit(pg, f'hoops-{name}-score{i}')
        pg.clock.run_for(2500)
        pg.evaluate('__hoopsShoot(__hoopsPerfect() * 0.55, 0)')
        for i in range(14):
            pg.clock.run_for(100); f = pg.evaluate('__hoopsFans().fans.map(f => f.arms[0]).join("")')
            if 'h' in f: print('miss at', i); emit(pg, f'hoops-{name}-miss'); break
        print('state', name, pg.evaluate('JSON.stringify({made:__hoopsState().made, W: __game.W})'))
        print('ERRS', errs)
