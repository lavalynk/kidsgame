"""Scratch (not for main): Turbo Bike launch check: shots on 4 screens, economy per track, page/console errors."""
import sys, json, pathlib, base64, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
errs, cons = [], []
def shot(pg, name):
    try: print(f'B64|{name}|' + base64.b64encode(pg.screenshot(type='jpeg', quality=45)).decode())
    except Exception as e: print('NOSHOT', name, e)
def info(pg, tag):
    print('INFO', tag, json.dumps(pg.evaluate("({s: ArcadeMenus.screen(), items: ArcadeMenus.list().map(i => [i.attr, Math.round(i.x), Math.round(i.y), Math.round(i.w), Math.round(i.h), i.shown])})")))
def fresh(pg, data=None, age='big', levels=None):
    pg.goto((ROOT / 'bike' / 'index.html').as_uri())
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': age}]}
    save = {'games': {'bike': {'levels': levels or {}, 'best': 0, 'unlocked': [], 'data': data or {}, 'achievements': []}}}
    pg.evaluate("([p, s]) => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); localStorage.setItem('kidsArcade.v1', s); }", [json.dumps(prof), json.dumps(save)])
    pg.reload(); pg.wait_for_timeout(600); cm.to_title(pg)
ALL = {f't{i}': {'medal': 'gold', 'stars': 3} for i in range(1, 11)}
def hook(pg, tag):
    pg.on('pageerror', lambda e: errs.append(f'{tag}: {e}'))
    pg.on('console', lambda m: cons.append(f'{tag}: {m.text[:200]}') if m.type == 'error' else None)
with sync_playwright() as p:
    b = p.chromium.launch()
    # ---- economy: the robot rides every track, big kid and little kid ----
    ctx = b.new_context(viewport={'width': 1180, 'height': 820}); pg = ctx.new_page(); hook(pg, 'econ')
    for age in ['big', 'little']:
        fresh(pg, {'wallet': 0}, age, ALL); cm.tap(pg, 'start'); cm.into_game(pg)
        for t in [f't{i}' for i in range(1, 11)]:
            try:
                pg.evaluate(f"__game.play(__bikeTrack('{t}'))")
                pg.wait_for_function(f"__bikeState().level === '{t}' && __game.state === 'play'", timeout=20000)
                r = pg.evaluate("""() => { const S = __bikeState; __bikeKid(true, 3); for (let i = 0; i < 80 && S().countdown > 0; i++) __bikeStep(0.05);
                  const t0 = performance.now(); __bikeStep(90); const rep = __bikeKidReport(); __bikeKid(false); rep.ms = Math.round(performance.now() - t0); rep.wallet = S().wallet; return rep; }""")
                print('ECON', age, t, json.dumps({k: r[k] for k in ['finished', 'time', 'par', 'medal', 'place', 'crashes', 'tricks', 'coins', 'wallet', 'hot', 'wobbles']}))
            except Exception as e: print('ECONFAIL', age, t, repr(e)[:300])
    ctx.close()
    # ---- screens on 4 sizes ----
    for sz, (w, h) in {'phone-up': (390, 844), 'phone-side': (844, 390), 'tab': (1180, 820), 'tab-up': (820, 1180)}.items():
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, device_scale_factor=2 if w < 900 else 1)
        pg = ctx.new_page(); hook(pg, sz)
        try:
            fresh(pg, {'wallet': 130}); pg.wait_for_timeout(500); info(pg, f'title-{sz}'); shot(pg, f'title-{sz}')
            for scr in ['garage', 'shop', 'levels']:
                fresh(pg, {'wallet': 130}, 'big', {'t1': {'medal': 'gold', 'stars': 3}}); cm.tap(pg, scr); pg.wait_for_timeout(900); info(pg, f'{scr}-{sz}'); shot(pg, f'{scr}-{sz}')
            fresh(pg, {'bike': 'bunny', 'owned': ['bike:bunny']}); cm.tap(pg, 'start'); cm.into_game(pg)
            pg.wait_for_function('__bikeState().countdown <= 0.1', timeout=12000); shot(pg, f'go-{sz}')
            pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(1500); shot(pg, f'race-{sz}')
            pg.wait_for_function('__bikeState().bike.air', timeout=15000, polling=20); pg.wait_for_timeout(150); shot(pg, f'air-{sz}')
            pg.wait_for_function('__bikeState().finished', timeout=60000, polling=200); shot(pg, f'finish-{sz}'); pg.keyboard.up('ArrowRight')
            cm.wait_screen(pg, 'results'); pg.wait_for_timeout(1500); info(pg, f'results-{sz}'); shot(pg, f'results-{sz}')
            print('SCROLL', sz, pg.evaluate("ArcadeMenus.scroller ? JSON.stringify(ArcadeMenus.scroller.getBounds ? 1 : 0) : 'none'"))
        except Exception as e:
            print('FAIL', sz, repr(e)[:400]); shot(pg, f'fail-{sz}')
        ctx.close()
    b.close()
print('ERRORS', json.dumps(errs[:20]))
print('CONSOLE', json.dumps(cons[:30]))
