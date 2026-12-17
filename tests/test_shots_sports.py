"""Screenshots only (sports helper): Bowling Buddies pin machine + cheering pins. Uses a fake clock so frames are exact."""
import pathlib, sys, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name, clip=None):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=85, clip=clip)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
def until(pg, js, ms=15000, step=100):
    for _ in range(ms // step):
        if pg.evaluate(js): return True
        pg.clock.run_for(step)
    return False
with sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = br.new_page(viewport={'width': 960, 'height': 540}, device_scale_factor=2)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.clock.install()
    pg.goto((ROOT / 'bowl' / 'index.html').as_uri())
    pl = {'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); localStorage.setItem('kidsArcade.parent', '{\"gfx\": \"sharp\"}'); }", json.dumps({'active': 'p1', 'list': [pl]}))
    pg.reload(); pg.clock.run_for(1500); pg.clock.pause_at(pg.evaluate('Date.now()') + 500)
    for pid, x in [('sunny', 0.3), ('disco', 0.25)]:
        pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{id: "{pid}"}})')
        ok = until(pg, "window.__bowlState && __bowlState() && __bowlState().place === '%s' && !ArcadeMenus.isOpen && __bowlState().state === 'aim' && __bowlState().clock > 1 && __game.state === 'play'" % pid)
        print('ready', pid, ok)
        for i in range(4): emit(pg, f'bowl-{pid}-aim{i}'); pg.clock.run_for(100)
        print('cheer', pg.evaluate('__bowlState().cheer'))
        print('rolled', pg.evaluate(f'__bowlTest.roll(8.5, 0.01, {x})'))
        ok = until(pg, "__bowlState().state === 'sweep'", step=50)
        print('sweep?', ok, pg.evaluate('JSON.stringify([__bowlState().state, __bowlState().banner])'))
        for i in range(9):
            st = pg.evaluate('[__bowlState().sweep, __bowlState().clock, performance.now()]'); print('sweep', pid, i, st); emit(pg, f'bowl-{pid}-sweep{i}'); pg.clock.run_for(150)
            print('after', pg.evaluate('[__bowlState().clock, performance.now()]'))
    print('ERRS', errs)
