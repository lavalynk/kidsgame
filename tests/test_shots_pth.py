"""scratch (playtester): Hoops and Archery results at sideways phone and tablet sizes"""
import sys, pathlib, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
SIZES = {'phone-side': (844, 390)}
def fresh(pg, game):
    pg.goto((ROOT / game / 'index.html').as_uri())
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
    pg.reload(); pg.wait_for_timeout(500)
def hoops(pg):
    fresh(pg, 'hoops')
    R1 = {'id': 'r1', 'diff': 'easy', 'name': 'Ruby Rookie', 'time': 30, 'rival': {'name': 'Ruby', 'color': '#ef476f', 'rate': 0.4, 'acc': 0.3}, 'stars': [16, 24]}
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({json.dumps(R1)})')
    pg.wait_for_function("__hoopsState().ready && __hoopsState().countdown <= 0", timeout=20000)
    for _ in range(3):
        pg.wait_for_function('__hoopsState().ready && __hoopsState().balls.length === 0', timeout=15000)
        pg.evaluate('__hoopsShoot(__hoopsPerfect(), 0)')
        pg.wait_for_function('__hoopsState().balls.every(b => b.state !== "fly")', timeout=6000)
    pg.evaluate('__hoopsEnd()')
def archery(pg):
    fresh(pg, 'archery')
    lv = pg.evaluate("__archeryScene.level('l2')") if pg.evaluate("!!(window.__archeryScene && __archeryScene.level)") else {'id': 'l2'}
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({json.dumps(lv)})')
    pg.wait_for_function("typeof __archeryState === 'function' && __archeryState().phase === 'ready'", timeout=8000)
    pg.wait_for_timeout(2400)
    for _ in range(12):
        s = pg.evaluate('__archeryState()')
        print('STATE', json.dumps({k: v for k, v in s.items() if not isinstance(v, (list, dict))})[:500], 'menu', pg.evaluate('ArcadeMenus.isOpen && ArcadeMenus.screen()'), 'game', pg.evaluate('__game.state'), flush=True)
        if s['phase'] == 'end' or s['arrowsLeft'] <= 0: break
        pg.evaluate('__archeryFire(-5, 0.3)')
        try: pg.wait_for_function("__archeryState().phase === 'ready' || __archeryState().phase === 'end'", timeout=10000)
        except Exception:
            print('STUCK', json.dumps({k: v for k, v in pg.evaluate('__archeryState()').items() if not isinstance(v, (list, dict)) or k in ('arrow',)})[:600], flush=True)
            print('B64|archery-stuck.jpg|' + base64.b64encode(pg.screenshot(type='jpeg', quality=70)).decode(), flush=True); raise
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for game, fn in (('archery', archery),):
        for name, (w, h) in SIZES.items():
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1)
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
            try:
                fn(pg); cm.wait_screen(pg, 'results', 20000); pg.wait_for_timeout(1800)
                print('RESULTS', game, name, 'reached, errors', errs, flush=True)
            except Exception as e:
                print('RESULTS', game, name, 'could not reach results:', str(e)[:200], flush=True)
            jpg = pg.screenshot(type='jpeg', quality=70)
            print('B64|' + game + '-' + name + '-results.jpg|' + base64.b64encode(jpg).decode(), flush=True)
            ctx.close()
