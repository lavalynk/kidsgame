"""scratch (playtester): Feed and Claw results screens at sideways phone and tablet sizes"""
import sys, pathlib, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
SIZES = {'phone-side': (844, 390), 'tablet-side': (1180, 820)}
def fresh(pg, game):
    pg.goto((ROOT / game / 'index.html').as_uri())
    pl = {'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps({'active': 'p1', 'list': [pl]}))
    pg.reload(); pg.wait_for_timeout(500)
def feed(pg):
    fresh(pg, 'feed')
    pg.evaluate('document.activeElement && document.activeElement.blur(); __game.play({id: "farm"})')
    pg.wait_for_function("window.__feedState && __feedState() && __feedState().place === 'farm' && !ArcadeMenus.isOpen", timeout=8000)
    pg.wait_for_function("__feedState().animals.every(a => a.wish)", timeout=8000)
    pg.evaluate('__feedTest.fill()')
    for _ in range(20):
        if pg.evaluate('__feedState().over'): break
        pg.evaluate('(() => { const n = __feedState().animals.length; for (let i = 0; i < n; i++) if (__feedTest.feed(i)) return; })()')
        pg.wait_for_timeout(700)
def claw(pg):
    fresh(pg, 'claw')
    pg.evaluate('document.activeElement && document.activeElement.blur(); __game.play({id: "toys"})')
    pg.wait_for_function("window.__clawState && __clawState() && __clawState().machine === 'toys' && !ArcadeMenus.isOpen", timeout=8000)
    pg.wait_for_timeout(2300)
    for _ in range(14):
        st = pg.evaluate('__clawState()')
        if st['phase'] == 'over' or st['used'] >= st['tries']: break
        if st['phase'] == 'aim':
            pg.evaluate('(() => { const b = __clawTest.best(); if (b) __clawTest.moveTo(b.x); __clawTest.drop(); })()')
            pg.wait_for_function("__clawState().phase !== 'aim'", timeout=5000)
        pg.wait_for_function("['aim', 'over'].includes(__clawState().phase)", timeout=20000)
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for game, fn in (('feed', feed), ('claw', claw)):
        for name, (w, h) in SIZES.items():
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1)
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
            try:
                fn(pg); cm.wait_screen(pg, 'results', 15000); pg.wait_for_timeout(1800)
                print('RESULTS', game, name, 'reached, errors', errs, flush=True)
            except Exception as e:
                print('RESULTS', game, name, 'could not reach results:', str(e)[:200], flush=True)
            jpg = pg.screenshot(type='jpeg', quality=70)
            print('B64|' + game + '-' + name + '-results.jpg|' + base64.b64encode(jpg).decode(), flush=True)
            ctx.close()
