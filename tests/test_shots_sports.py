"""Screenshots only (sports helper): Bowling Buddies pin machine + cheering pins."""
import pathlib, sys, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name, clip=None):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=85, clip=clip)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = br.new_page(viewport={'width': 960, 'height': 540}, device_scale_factor=2)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto((ROOT / 'bowl' / 'index.html').as_uri())
    pl = {'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); localStorage.setItem('kidsArcade.parent', '{\"gfx\": \"sharp\"}'); }", json.dumps({'active': 'p1', 'list': [pl]}))
    pg.reload(); pg.wait_for_timeout(500)
    for pid in ['sunny', 'disco']:
        pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{id: "{pid}"}})')
        pg.wait_for_function("window.__bowlState && __bowlState() && __bowlState().place === '%s' && !ArcadeMenus.isOpen && __bowlState().state === 'aim' && __bowlState().clock > 0.8 && __game.state === 'play'" % pid, timeout=10000)
        pg.wait_for_timeout(300)
        for i in range(3): emit(pg, f'bowl-{pid}-aim{i}'); pg.wait_for_timeout(140)
        print('cheer', pg.evaluate('__bowlState().cheer'))
        print('rolled', pg.evaluate('__bowlTest.roll(8.5, 0.01, 0.3)'))
        try: pg.wait_for_function("__bowlState().state === 'sweep'", timeout=12000)
        except Exception: print('STATE', pg.evaluate('JSON.stringify([__bowlState().state, __game.state, __bowlState().banner])')); emit(pg, f'bowl-{pid}-stuck'); continue
        for i in range(7):
            st = pg.evaluate('__bowlState().sweep'); emit(pg, f'bowl-{pid}-sweep{i}'); print('sweep', pid, i, st); pg.wait_for_timeout(130)
    print('ERRS', errs)
