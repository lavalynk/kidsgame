"""Screenshots only (sports helper): Bullseye Adventure replay of the best arrow."""
import pathlib, sys, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name, clip=None):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=85, clip=clip)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
LV = {'id': 'l2', 'name': 'Balloon Party', 'theme': 'meadow', 'arrows': 2, 'wind': 0, 'stars': [10, 28, 45],
      'things': [{'kind': 'ring', 'x': 650, 'r': 55}, {'kind': 'balloon', 'x': 420, 'y': 250}, {'kind': 'balloon', 'x': 530, 'y': 185},
                 {'kind': 'balloon', 'x': 770, 'y': 215}, {'kind': 'balloon', 'x': 865, 'y': 300}]}
BEST = """(kind) => { let best = null;
  for (let a = -5; a <= 70; a += 1) for (let p = 0.3; p <= 1.001; p += 0.05) {
    const ev = __archerySim(a, p).filter(e => !kind || e.kind === kind);
    const pts = ev.reduce((n, e) => n + e.points, 0);
    if (!best || pts > best[2]) best = [a, p, pts];
  }
  __archeryFire(best[0], best[1]); return best; }"""
READY = "__archeryState().phase === 'ready' || __archeryState().phase === 'end'"
with sync_playwright() as pw:
    br = pw.chromium.launch()
    for name, view, kind in (('desk', (960, 540), None), ('phone', (844, 390), 'ring')):
        pg = br.new_page(viewport={'width': view[0], 'height': view[1]}, device_scale_factor=1.5)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.clock.install()
        pg.goto((ROOT / 'archery' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_function('window.__game'); pg.wait_for_timeout(400)
        pg.evaluate(f'__game.play({json.dumps(LV)})')
        pg.wait_for_function("typeof __archeryState === 'function' && __archeryState().phase === 'ready'", timeout=8000); pg.wait_for_timeout(2400)
        pg.evaluate('window.__archeryReplayTest = true')
        print(name, 'shot', pg.evaluate(BEST, kind)); pg.wait_for_function(READY, timeout=10000)
        for _ in range(6):
            if pg.evaluate('__archeryState().arrowsLeft') <= 0: break
            pg.evaluate('__archeryFire(-5, 0.3)'); pg.wait_for_function(READY, timeout=10000)
        print('best', pg.evaluate('__archeryState().best'))
        pg.clock.pause_at(pg.evaluate('Date.now()') + 200)
        for _ in range(60):
            if pg.evaluate('__archeryState().replay'): break
            pg.clock.run_for(100)
        for i in range(14):
            st = pg.evaluate('__archeryState().replay'); print('rep', name, i, st)
            if not st: break
            emit(pg, f'arch-{name}-replay{i}'); pg.clock.run_for(330)
        pg.clock.run_for(1500); emit(pg, f'arch-{name}-after')
        print('ERRS', errs)
