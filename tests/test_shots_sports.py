"""Screenshots only (sports helper): Putt-Putt Park replay of a long putt."""
import pathlib, sys, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name, clip=None):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=85, clip=clip)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch()
    for hole, view in (('h1', (960, 540)), ('h3', (844, 390))):
        pg = br.new_page(viewport={'width': view[0], 'height': view[1]}, device_scale_factor=1.5)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.clock.install()
        pg.goto((ROOT / 'golf' / 'index.html').as_uri())
        prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
        pg.reload(); pg.wait_for_timeout(500)
        pg.evaluate(f'__game.play({json.dumps({"id": hole})})'); pg.wait_for_timeout(2600)
        pg.evaluate('window.__golfReplayTest = true')
        pg.evaluate('__golfShoot(Math.atan2(__golfState().cup[1] - __golfState().ball.y, __golfState().cup[0] - __golfState().ball.x), 0.1)')
        pg.wait_for_function('["aim", "in"].includes(__golfState().state)', timeout=15000)
        far = pg.evaluate('''() => { for (let p = 0.3; p <= 1.001; p += 0.02) for (let d = -0.5; d <= 0.5; d += 0.01) {
            const s = __golfState(), a = Math.atan2(s.cup[1] - s.ball.y, s.cup[0] - s.ball.x) + d;
            if (__golfSim(a, p).end === 'cup') return [a, p]; } return null; }''')
        print(hole, 'putt', far)
        if not far: continue
        pg.clock.pause_at(pg.evaluate('Date.now()') + 200)
        pg.evaluate(f'__golfShoot({far[0]}, {far[1]})')
        for _ in range(120):
            if pg.evaluate('__golfState().replay'): break
            pg.clock.run_for(100)
        for i in range(12):
            st = pg.evaluate('__golfState().replay'); print('rep', hole, i, st)
            if not st: break
            emit(pg, f'golf-{hole}-replay{i}'); pg.clock.run_for(380)
        pg.clock.run_for(1500); emit(pg, f'golf-{hole}-after')
        print('ERRS', errs)
