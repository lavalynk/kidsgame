"""scratch: Turbo Bike results screens (cup table, podium, ghost, no-medal) on 3 sizes. Not for main."""
import sys, json, pathlib, base64
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu
ROOT = pathlib.Path(__file__).resolve().parent.parent
errs = []
def shot(pg, name):
    try:
        b = pg.screenshot(type='jpeg', quality=55)
        print('B64|' + name + '|' + base64.b64encode(b).decode())
    except Exception as e: print('NOSHOT', name, e)
def fresh(pg, done=(), data=None, upright=False):
    pg.goto((ROOT / 'bike' / 'index.html').as_uri())
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
    save = {'games': {'bike': {'levels': {k: {'done': True, 'stars': 1, 'time': 30} for k in done}, 'best': 0, 'unlocked': [], 'data': data or {}, 'achievements': []}}}
    pg.evaluate("([p, s, u]) => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); localStorage.setItem('kidsArcade.v1', s); localStorage.setItem('kidsArcade.testDay', '2026-11-21'); if (u) sessionStorage.setItem('ar-upright','1'); }",
                [json.dumps(prof), json.dumps(save), upright])
    pg.reload(); pg.wait_for_timeout(600)
def open_levels(pg):
    if cmenu.screen(pg) != 'levels':
        if cmenu.screen(pg) == 'results': cmenu.tap(pg, 'menu')
        cmenu.to_title(pg); cmenu.tap(pg, 'levels'); cmenu.wait_screen(pg, 'levels')
    return [i for i in cmenu.items(pg) if i['attr'].startswith('level-')]
def go(pg, name):
    t = next(t for t in open_levels(pg) if t['label'] == name)
    pg.evaluate('a => ArcadeMenus.tap(a)', t['attr']); wait_race(pg)
def wait_race(pg):
    cmenu.into_game(pg)
    pg.wait_for_function('typeof __bikeState === "function" && __bikeState().countdown <= 0', timeout=8000)
def zoom(pg, wait=0):
    if wait: pg.wait_for_timeout(wait)
    pg.evaluate('(() => { const s = __bikeState(); s.bike.x = s.finishX - 40; s.bike.v = 400; s.bike.h = 0; s.bike.air = false; })()')
    pg.wait_for_function('__bikeState().finished', timeout=5000)
def results(pg):
    cmenu.wait_screen(pg, 'results'); pg.wait_for_timeout(1800)
SIZES = {'phone-side': (844, 390), 'tab': (1180, 820), 'phone-up': (390, 844)}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for tag, (w, h) in SIZES.items():
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append('console: ' + m.text))
        try:
            fresh(pg, upright=(tag == 'phone-up'))
            go(pg, 'Mini Cup'); zoom(pg); results(pg); shot(pg, f'cuptable-{tag}')
            cmenu.tap(pg, pg.evaluate("ArcadeMenus.current().footer.items[0].attr")); wait_race(pg); zoom(pg); results(pg)
            cmenu.tap(pg, pg.evaluate("ArcadeMenus.current().footer.items[0].attr")); wait_race(pg); zoom(pg, 9000); results(pg); shot(pg, f'podium-{tag}')
            # slow ride: no medal
            fresh(pg, upright=(tag == 'phone-up')); go(pg, 'Sunny Start'); zoom(pg, 26000); results(pg); shot(pg, f'nomedal-{tag}')
            # pause + race view upright
            go(pg, 'Sunny Start'); pg.wait_for_timeout(1500); shot(pg, f'race-{tag}')
        except Exception as e:
            print('FAIL', tag, repr(e)[:300]); shot(pg, f'fail-{tag}')
        ctx.close()
    print('ERRORS', errs[:10])
