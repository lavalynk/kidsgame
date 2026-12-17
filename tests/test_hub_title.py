"""The arcade's main screen looks finished and arrives smoothly (Dec 17, Keith: "polish the main title screen ... make
it look like a professionally developed game").

On a phone, a tablet (both ways) and a computer, a fresh arcade:
  - the big Kids Arcade logo is drawn as the hub's centerpiece: light rays turning behind its badge, three twinkles
  - it drops in, then the game tiles pop in one after the other and the bottom bar pops up button by button; after a moment every tile is at full size and tappable
  - the panel stands in a glowing room (the hub's backdrop), nothing scrolls sideways
  - drawing the hub again (turning the device) does NOT play the tiles' arrival again
  - Calm motion: everything is simply there at once
  - it's all over in about two seconds (the pace is reported, not checked: the test machines have no graphics card)
  - no JavaScript errors
Screenshots in tests/out/hub_title/ (set SHOTS_B64=1 to also print them, for looking at them from a CI log).
Run: python3 tests/test_hub_title.py
"""
import sys, os, pathlib, base64
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out' / 'hub_title'; OUT.mkdir(parents=True, exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)
def shot(pg, name):
    pg.screenshot(path=str(OUT / f'{name}.png'))
    if os.environ.get('SHOTS_B64'):
        s = base64.b64encode(pg.screenshot(type='jpeg', quality=70)).decode()
        for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)

SHAPES = [('phone', 390, 844, 3, True), ('tablet', 768, 1024, 2, True), ('tablet-wide', 1024, 768, 2, True), ('desktop', 1280, 800, 1, False)]
INFO = "() => ({ hero: ArcadeMenus.heroInfo, cas: ArcadeMenus.cascadeInfo, screen: ArcadeMenus.screen(), sw: document.documentElement.scrollWidth, vw: innerWidth })"
GAMES = "() => ArcadeMenus.list().filter(i => (i.attr || '').startsWith('game-')).map(i => ({ attr: i.attr, w: i.w, h: i.h }))"

def fresh(b, w, h, dpr, mobile, calm=False):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, has_touch=mobile, is_mobile=mobile,
                        reduced_motion='reduce' if calm else 'no-preference')
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto((ROOT / 'index.html').as_uri()); pg.evaluate("localStorage.clear(); sessionStorage.clear()"); pg.reload()
    cm.wait_screen(pg, 'hub', timeout=12000)
    return ctx, pg

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for name, w, h, dpr, mobile in SHAPES:
        ctx, pg = fresh(b, w, h, dpr, mobile)
        pg.wait_for_timeout(350); shot(pg, f'{name}-arriving')
        i0 = pg.evaluate(INFO)
        check(i0['hero'] and i0['hero']['drawn'] and i0['hero']['rays'] and i0['hero']['twinkles'] == 3, f'{name}: the big logo with its rays and twinkles ({i0["hero"]})')
        check(i0['cas']['tiles'] >= 6 and i0['cas']['runs'] == 1, f'{name}: the game tiles pop in one after the other ({i0["cas"]})')
        check(i0['cas']['bar'] >= 4, f'{name}: the bottom bar pops up button by button ({i0["cas"]})')
        # (pace: count frames drawn in 1.2 s while things arrive)
        fps = pg.evaluate("() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1200) requestAnimationFrame(f); else r(n / 1.2); }; requestAnimationFrame(f); })")
        # (only reported: GitHub's test machines draw without a graphics card, so their numbers say little about a phone)
        print(f'INFO {name}: {round(fps)} frames a second while things arrive', flush=True)
        pg.wait_for_timeout(1800)
        # (a slow test machine draws a few frames a second and Phaser slows its animations down with it: give it time)
        try: pg.wait_for_function("ArcadeMenus.cascadeInfo.done >= ArcadeMenus.cascadeInfo.tiles && ArcadeMenus.heroInfo.popped", timeout=12000)
        except Exception: pass
        shot(pg, f'{name}-settled')
        i1 = pg.evaluate(INFO)
        check(i1['cas']['done'] == i1['cas']['tiles'], f'{name}: every tile has arrived ({i1["cas"]})')
        check(i1['hero']['popped'], f'{name}: the logo has dropped in')
        check(i1['sw'] <= i1['vw'] + 1, f'{name}: nothing scrolls sideways ({i1["sw"]} <= {i1["vw"]})')
        g = pg.evaluate(GAMES)
        full = [x for x in g if x['w'] and x['w'] > 40]
        check(len(g) >= 6 and len(full) == len(g), f'{name}: every game tile is full size ({len(full)} of {len(g)})')
        # tap the first game: it opens (the tiles are really there to press)
        first = g[0]['attr'] if g else ''
        # drawing the hub again (the device turns) doesn't replay the arrival
        pg.set_viewport_size({'width': h, 'height': w}); pg.wait_for_timeout(1500)
        pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(1500)
        i2 = pg.evaluate(INFO)
        check(i2['screen'] == 'hub' and i2['cas']['runs'] == 1, f'{name}: turning the device doesn\'t make the tiles arrive again ({i2["cas"]})')
        if first:
            hub = pg.url
            cm.tap(pg, first, touch=mobile)
            moved = False
            for _ in range(20):
                pg.wait_for_timeout(500)
                if pg.url != hub: moved = True; break
            check(moved, f'{name}: tapping a game tile opens the game ({first} -> {pg.url[-28:]})')
        ctx.close()
    # Calm motion: no arrival, the logo just stands there
    ctx, pg = fresh(b, 390, 844, 3, True, calm=True)
    pg.wait_for_timeout(300); shot(pg, 'phone-calm')
    i = pg.evaluate(INFO)
    check(i['cas']['runs'] == 0 and i['hero']['drawn'] and i['hero']['popped'], f'calm motion: everything is there at once ({i})')
    ctx.close()
    b.close()

check(not errors, f'no JavaScript errors {errors[:5]}')
print('\n' + ('all passed' if not fails else f'{len(fails)} FAILED:\n  ' + '\n  '.join(fails)))
sys.exit(1 if fails else 0)
