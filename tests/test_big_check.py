"""Automated test: the big check (Dec 15, 20-point plan #20).

Run:  python3 tests/test_big_check.py            (about 8 minutes)
      python3 tests/test_big_check.py bowl pet   (just these)
Everything new from the 20-point plan is opened and used for a moment on 5 screens: a phone upright + sideways, a tablet
upright + sideways, a computer. On each one:
  * no JavaScript errors, the page never scrolls sideways
  * the game's / page's picture is on the screen, big enough, and really painted (not one flat color)
  * the home button is there, on the screen, and nothing is drawn over it
  * Calm motion and lite drawing (older tablets) work too, and the screen doesn't shake (one screen each)
A contact sheet of every scene lands in tests/out/big/<scene>.png: LOOK at them.
"""
import sys, io, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out' / 'big'; OUT.mkdir(parents=True, exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)

SHAPES = [('phone-up', 390, 844, True), ('phone-side', 844, 390, True), ('tablet-up', 768, 1024, True), ('tablet-side', 1024, 768, True), ('computer', 1366, 768, False)]
PLAY = lambda lv: f"(() => {{ document.activeElement && document.activeElement.blur(); sessionStorage.setItem('ar-upright', '1'); __game.play({lv}); }})()"
# scene: (page, age, what to set up before the page loads, what to run in it, what to do a moment later)
JAN = "localStorage.setItem('kidsArcade.testDay', '2027-01-15')"
SCENES = {
    'feed': ('feed', 'little', '', PLAY("{ id: 'farm' }"), '__feedTest.feed(0)'),
    'claw': ('claw', 'big', '', PLAY("{ id: 'sea' }"), '(() => { const t = __clawTest.best(); __clawTest.moveTo(t.x); __clawTest.drop(); })()'),
    'bowl': ('bowl', 'big', '', PLAY("{ id: 'pond' }"), '__bowlTest.roll(9, 0.01)'),
    'ski': ('ski', 'big', '', PLAY("{ id: 'woods' }"), '__skiTest.goTo(1500, 0); __skiTest.jump(true)'),
    'trace': ('abc', 'big', '', PLAY("__abcLevel('l16')"), ''),
    'tricks': ('bike', 'big', '', PLAY("__bikeTrack('t2')"), "__bikeKid(true, 3, true); __bikeStep(6)"),
    'clouds': ('jungle', 'big', '', PLAY('__jungleDebug.LEVELS[8]'), '__jungleBot(true)'),
    'dot-space': ('space', 'little', '', PLAY('SpaceData.SECTORS[2]'), '__spaceTest.god(true); __spaceTest.kid(true, 3); __spaceTest.step(9)'),
    'dot-quest': ('quest', 'little', '', PLAY("{ id: 's2' }"), "__questPick(1); __questBot('kid', 2)"),
    'rc-steer': ('rc', 'big', '', PLAY("{ id: 't1' }"), ''),
    'winter-golf': ('golf', 'big', JAN, PLAY("{ id: 'w1' }"), ''),
    'winter-bike': ('bike', 'big', JAN, PLAY("__bikeTrack('w1')"), '__bikeKid(true, 3); __bikeStep(5)'),
    'winter-fishing': ('fishing', 'big', JAN, PLAY("{ id: 'frozen-relax', loc: 'ice', frozen: true }"), ''),
    'winter-archery': ('archery', 'big', JAN, PLAY("__archeryScene.level('w1')"), ''),
    'piano': ('piano', 'big', '', '', ''),
    # pages + menus
    'bop-card': ('index.html', 'big', "localStorage.setItem('kidsArcade.testDay', '2027-01-09')", "(() => { const D = Arcade.daily; for (let i = 1; i < 8; i++) { localStorage.setItem('kidsArcade.testDay', '2027-01-0' + i); D.report('hoops', {}); } ArcadeMenus.tap('daily'); })()", ''),
    'duo': ('maze', 'big', '', "MazeDuo.start ? MazeDuo.picker() : 0", "ArcadeMenus.tap('go')"),
    'pet': ('house', 'big', '', "(() => { const d = Arcade.store.load(); d.house = d.house || { placed: {} }; d.house.pet = { kind: 'puppy', color: 0, days: 1, snacks: 0, pats: 0, plays: 0 }; Arcade.store.save(); location.reload(); })()", "ArcadeMenus.tap('pet')"),
    'sticker': ('stickers', 'big', "localStorage.setItem('kidsArcade.v1', JSON.stringify({ games: {}, stickers: { have: ['bike-0', 'space-0', 'ski-0'], fresh: [] } }))", "ArcadeMenus.tap('today')", ''),
}
only = [a for a in sys.argv[1:] if a in SCENES]
NEED = {'trace': '__abcLevel', 'tricks': '__bikeTrack', 'winter-bike': '__bikeTrack'}

def painted(png):
    """How many clearly different colors the picture has (a blank screen has 1-2)."""
    im = Image.open(io.BytesIO(png)).convert('RGB').resize((120, 120)); raw = im.tobytes(); return len({(raw[i] >> 4, raw[i + 1] >> 4, raw[i + 2] >> 4) for i in range(0, len(raw), 3)}), Image.open(io.BytesIO(png)).convert('RGB')

def open_scene(b, name, w, h, touch, calm=False, lite=False):
    page, age, before, run, later = SCENES[name]
    ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, reduced_motion='reduce' if calm else 'no-preference')
    pg = ctx.new_page(); tag = f'{name} {w}x{h}'
    pg.on('pageerror', lambda e: errors.append(f'{tag}: {e}'))
    url = (ROOT / page if page.endswith('.html') else ROOT / page / 'index.html').as_uri()
    pg.goto(url)
    prof = json.dumps({'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': age}]})
    pg.evaluate("p => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", prof)
    if before: pg.evaluate(before)
    pg.reload(); pg.wait_for_function("window.Arcade && window.ArcadeMenus", timeout=15000 * cm.SLOW); pg.wait_for_timeout(1200)
    if page not in ('index.html', 'maze', 'house', 'stickers'):
        pg.mouse.click(w / 2, h / 2); pg.wait_for_timeout(700)
    if name == 'piano':
        cm.wait_screen(pg, 'title'); cm.tap(pg, 'start'); cm.into_game(pg)
        if pg.evaluate("document.body.classList.contains('ar-turnshow')"): pg.evaluate("document.querySelector('.ar-turnok').click()")
    if run: pg.evaluate(run)
    if page == 'house': pg.wait_for_timeout(600); cm.wait_screen(pg, 'house')
    pg.wait_for_timeout(900)
    if pg.evaluate("document.body.classList.contains('ar-turnshow')"): pg.evaluate("document.querySelector('.ar-turnok').click()"); pg.wait_for_timeout(300)
    if lite: pg.evaluate("window.__game && __game.setLite(2)")
    if later: pg.evaluate(later)
    pg.wait_for_timeout(1300)
    return ctx, pg

LOOK = """() => { const q = (s) => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; });
  const c = q(document.querySelector('.ar-stage canvas') && window.__game && __game.state !== 'menu' ? '.ar-stage canvas' : 'canvas, #duo').sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
  const r = c && c.getBoundingClientRect(), home = q('.ar-back')[0], hr = home && home.getBoundingClientRect();
  const top = hr && document.elementFromPoint(hr.x + hr.width / 2, hr.y + hr.height / 2);
  return { sw: document.documentElement.scrollWidth, c: r && [r.x, r.y, r.width, r.height], home: hr && [hr.x, hr.y, hr.width, hr.height], homeFree: !hr || home.contains(top) || top === home, state: window.__game ? __game.state : '' }; }"""

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for name in (only or SCENES):
        shots, bad = [], []
        for shape, w, h, touch in SHAPES:
            try: ctx, pg = open_scene(b, name, w, h, touch)
            except Exception as e:
                bad.append(f'{shape}: {str(e)[:160]}')
                for c in b.contexts: c.close()               # (a page left open would slow everything after it)
                continue
            L, (n, im) = pg.evaluate(LOOK), painted(pg.screenshot()); shots.append(im)
            if L['sw'] > w + 1: bad.append(f'{shape}: scrolls sideways ({L["sw"]})')
            if not L['c'] or L['c'][2] * L['c'][3] < w * h * 0.2: bad.append(f'{shape}: the picture is small or missing ({L["c"]})')
            elif L['c'][0] < -2 or L['c'][0] + L['c'][2] > w + 2: bad.append(f'{shape}: the picture sticks out ({L["c"]})')
            if n < 12: bad.append(f'{shape}: hardly anything is painted ({n} colors)')
            if SCENES[name][0] not in ('index.html', 'maze', 'house', 'stickers'):
                if L['state'] not in ('play', 'over'): bad.append(f'{shape}: the game is not playing ({L["state"]})')
                if not L['home'] or L['home'][0] < 0 or L['home'][1] < 0 or not L['homeFree']: bad.append(f'{shape}: the home button is missing or covered ({L["home"]})')
            ctx.close()
        check(not bad, f'{name}: fine on a phone, a tablet (both ways up) and a computer {bad}')
        # Calm motion + lite drawing, on a tablet
        try:
            ctx, pg = open_scene(b, name, 1024, 768, True, calm=True, lite=True)
            n, im = painted(pg.screenshot()); shots.append(im)
            k = pg.evaluate("[Arcade.calm(), Arcade.shakeK()]"); ctx.close()
            check(n >= 12 and k == [True, 0], f'{name}: fine in Calm motion + lite drawing')
        except Exception as e:
            check(False, f'{name}: Calm + lite: {str(e)[:160]}')
            for c in b.contexts: c.close()
        H = 300; ims = [i.resize((max(1, i.width * H // i.height), H)) for i in shots]
        sheet = Image.new('RGB', (sum(i.width + 8 for i in ims) or 1, H), 'white'); x = 0
        for i in ims: sheet.paste(i, (x, 0)); x += i.width + 8
        sheet.save(OUT / f'{name}.png')
    b.close()
check(not errors, f'no JavaScript errors {errors[:4]}')
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
sys.exit(1 if fails else 0)
