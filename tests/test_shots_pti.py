"""scratch (playtester): Space Defender lose-with-checkpoint and Bubble School results at sideways phone and tablet sizes"""
import sys, pathlib, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
SIZES = {'phone-side': (844, 390), 'tablet-side': (1180, 820)}
def fresh(pg, game):
    pg.goto((ROOT / game / 'index.html').as_uri())
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
    pg.reload(); pg.wait_for_timeout(500)
def space(pg):
    fresh(pg, 'space')
    pg.evaluate("__game.save.data.autofire = true")
    pg.evaluate("(id) => { const all = SpaceData.SECTORS.concat([SpaceData.FINAL, SpaceData.ENDLESS]); __game.play(all.find(s => s.id === id)); }", 's1')
    pg.wait_for_function('typeof __spaceTest === "object"')
    pg.wait_for_timeout(1500)
    pg.evaluate("__spaceTest.god(false); __spaceTest.skipToPart2()")
    for _ in range(12):
        if pg.evaluate('__game.state') == 'over': break
        pg.evaluate('__spaceTest.bonk(); __spaceTest.step(2.1)')
def abc(pg):
    fresh(pg, 'abc')
    cm.to_title(pg); cm.tap(pg, 'start')
    pg.wait_for_function('typeof __abcState === "function"', timeout=8000); pg.wait_for_timeout(1500)
    for _ in range(14):
        if pg.evaluate('__abcState().done'): break
        pg.evaluate('__abcTap(__abcState().answer)'); pg.wait_for_timeout(1500)
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for game, fn in (('space', space), ('abc', abc)):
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
