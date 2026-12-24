"""Picture tests (Dec 24, visual plan Phase 7): every game's fixed scene next to a saved picture, so nothing breaks unseen.

How a scene is made the same every time:
  * the page's clock is Playwright's pretend clock (page.clock): it stands still, and the test moves it on in steps of
    100 ms. The game loop, timers and animations only see that clock, so a slow computer (GitHub) draws the same frames.
  * Math.random is a seeded one (SEED_JS below), seeded again right before a level starts.
  * no sound (its clock is the real one, see SEED_JS), the season is off (no snow or petals on the hub) and the date is always the same day (the Daily Surprise).
Each scene is a screenshot at 960 x 600 (or a phone), made smaller and compared with tests/pictures/<scene>.jpg:
a pixel "differs" when a color is off by more than NEAR. Lone differing pixels are edges drawn a hair differently
(another computer's fonts, JPEG fuzz), so first every differing pixel without differing neighbors all round is
dropped (a 3 x 3 'erode'): what is left are real patches. A scene fails when the patches cover more than LIMIT
(0.2% = a thing about 50 x 50 px on the 960 x 600 picture), or when the edges alone cover more than SPREAD
(something changed all over, like a different font).

Run:   python3 tests/test_pictures.py                  every scene
       SLOWCPU=6 python3 tests/test_pictures.py    the same on a pretend slow computer (it must still match)
       python3 tests/test_pictures.py hoops rc         just these games' scenes (hub, coloring, maze count as games)
       python3 tests/test_pictures.py --update hoops   save new pictures for these (after a change that SHOULD look
                                                       different: look at tests/out/pictures/sheet.jpg first!)
A failed scene puts  now | saved | difference  side by side in tests/out/pictures/sheet.jpg (red = what changed).
"""
import sys, os, pathlib, json, datetime
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SAVED = ROOT / 'tests' / 'pictures'
OUT = ROOT / 'tests' / 'out' / 'pictures'
KEEP = (320, 200)          # the saved picture's size (a phone scene keeps its shape, see shrink())
CMP = (160, 100)           # compared at this size: tiny shifts melt away
NEAR = 48                  # a pixel "differs clearly" when a color is off by more than this (0-255)
LIMIT = 0.002              # ... a scene fails when patches of those cover more than 0.2% of it
SPREAD = 0.03              # ... or single ones more than 3%
# (Dec 24, measured: the same scene on this computer twice = 0% patches, at most 0.6% single pixels (the robots);
#  a 120 x 60 box painted on Hoop Heroes = 0.9% patches)
T0 = datetime.datetime(2026, 6, 15, 10, 0, tzinfo=datetime.timezone.utc)   # the pretend clock's start (always the same day)
START = T0 + datetime.timedelta(seconds=30)                                # a level always starts at this pretend moment

SEED_JS = """(() => {
  let s = 1;   // mulberry32: the same 'random' numbers every run
  Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  window.__seed = (n) => { s = n; };
  try { localStorage.setItem('kidsArcade.testSeason', 'off'); } catch (e) { /* skip */ }
  // no sound: the music is planned on the sound card's own clock (real time, not the pretend one), and its little
  // random wobbles would use up 'random' numbers at different moments on a slow and a fast computer
  window.AudioContext = window.webkitAudioContext = undefined;
})();"""

GAMES = ['abc', 'archery', 'bike', 'bowl', 'claw', 'feed', 'fishing', 'golf', 'hoops', 'jungle', 'piano', 'quest',
         'rc', 'ski', 'space', 'trail']
# a game's extra step once its level runs (Potion Quest first asks for a hero)
AFTER_START = {'quest': '__questPick(0)'}
# the pretend children of tools/frametime.py, for the 'robot' scenes (they use timers, so the clock steers them too)
ROBOTS = {
    'bike': '__bikeKid(true, 1)', 'rc': '__rcKid(true, 1)', 'hoops': '__hoopsKid(true, 1)',
    'archery': '__archeryKid(true, 1)', 'jungle': "__jungleBot('kid', false, null, 1)", 'trail': '__trailBot(true, 1, false)',
    'quest': "__questBot('kid', 1)", 'space': '__spaceTest.kid(true, 1)', 'abc': '__abcKid(true, 1)',
    'fishing': '__fishingKid(true, 1)', 'ski': 'setInterval(() => __skiTest.jump(true), 1500)',
    'bowl': 'setInterval(() => __bowlState().state === "aim" && __bowlTest.roll(9, 0.02), 300)',
}

# scene name -> (game folder, page, kind, viewport). kind: 'menu' = the first menu after loading, 'page' = 3 s after
# loading (the maze opens straight into a maze),
# 'play' = level 1 after 2.5 s with nobody touching, 'robot' = level 1 after 6 s of a pretend child.
SCENES = {
    'hub': ('hub', 'index.html', 'menu', (960, 600)),
    'hub-phone': ('hub', 'index.html', 'menu', (390, 780)),
    'coloring': ('coloring', 'coloring/index.html', 'menu', (960, 600)),
    'maze': ('maze', 'maze/index.html', 'page', (960, 600)),
}
for _g in GAMES:
    SCENES[f'{_g}-title'] = (_g, f'{_g}/index.html', 'menu', (960, 600))
    SCENES[f'{_g}-play'] = (_g, f'{_g}/index.html', 'play', (960, 600))
    if _g in ROBOTS: SCENES[f'{_g}-robot'] = (_g, f'{_g}/index.html', 'robot', (960, 600))


def quiet(pg):
    """Wait (for real, the pretend clock standing still) until every file the page asked for has arrived, and a moment
    more for pictures to be unpacked. So a file always arrives at the same pretend moment, on a fast or a slow computer."""
    for _ in range(300):
        if not pg._waiting: break
        pg.wait_for_timeout(10)
    pg.wait_for_timeout(25)


def until(pg, js, most=20000):
    """Move the clock on until js is true."""
    for _ in range(most // 100):
        quiet(pg)
        if pg.evaluate(js): return True
        pg.clock.run_for(100)
    return False


def tick(pg, ms):
    """Move the page's pretend clock on, 100 ms at a time (every animation frame in between runs)."""
    for _ in range(max(1, ms // 100)): quiet(pg); pg.clock.run_for(100)


def shoot(browser, name):
    folder, page, kind, (w, h) = SCENES[name]
    pg = browser.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1)
    errors = []; pg.on('pageerror', lambda e: errors.append(str(e)))
    if os.environ.get('SLOWCPU'):        # (try a slow computer: SLOWCPU=6 python3 tests/test_pictures.py: must still match)
        pg.context.new_cdp_session(pg).send('Emulation.setCPUThrottlingRate', {'rate': float(os.environ['SLOWCPU'])})
    pg._waiting = set()                  # (files asked for and not here yet, see quiet())
    pg.on('request', lambda r: pg._waiting.add(r))
    pg.on('requestfinished', lambda r: pg._waiting.discard(r)); pg.on('requestfailed', lambda r: pg._waiting.discard(r))
    pg.add_init_script(SEED_JS)
    pg.clock.install(time=T0); pg.clock.pause_at(T0)
    pg.goto((ROOT / page).as_uri())
    ok = kind == 'page' or until(pg, "!!(window.ArcadeMenus && ArcadeMenus.isOpen && ArcadeMenus.list().length)")
    if kind in ('menu', 'page'):
        tick(pg, 3000)                                   # (the pop-ins are over, the logo sits still)
    else:
        ok = ok and until(pg, "!!window.__game && ['title', 'menu', 'tap'].includes(__game.state)")
        tick(pg, 500)
        # (a level always starts at the same pretend moment: the animation frames then fall on the same times)
        quiet(pg)
        assert pg.evaluate('Date.now()') < START.timestamp() * 1000, 'the menu took more than 30 pretend seconds'
        pg.clock.pause_at(START)
        pg.evaluate("""() => { __seed(7); const g = __game, L = g.config.levels;
                       const ls = typeof L === 'function' ? L(g) : L; g.play(ls[0]); }""")
        if folder in AFTER_START: tick(pg, 300); pg.evaluate(AFTER_START[folder])
        if kind == 'robot': pg.evaluate(f'(() => {{ {ROBOTS[folder]}; }})()')
        tick(pg, 2500 if kind == 'play' else 6000)
        ok = ok and pg.evaluate("__game.state") in ('play', 'over')
    shot = OUT / 'now' / f'{name}.png'
    pg.screenshot(path=str(shot)); pg.close()
    return Image.open(shot).convert('RGB'), ok, errors


def shrink(im, size):
    """Smaller, keeping the shape (a phone scene is tall)."""
    w, h = im.size; k = min(size[0] / w, size[1] / h) if w >= h else min(size[0] / h, size[1] / w)
    return im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)


def compare(now, saved):
    """(the part covered by patches of differing pixels, the part that differs at all, a picture of where:
    red = patches, orange = single pixels)"""
    a, b = shrink(now, CMP), shrink(saved, CMP)
    if a.size != b.size: b = b.resize(a.size)
    r, g, bl = ImageChops.difference(a, b).split()
    edge = Image.eval(ImageChops.lighter(ImageChops.lighter(r, g), bl), lambda v: 255 if v > NEAR else 0)
    patch = edge.filter(ImageFilter.MinFilter(3))           # (keeps a pixel only if all 8 around it differ too)
    E, P = list(edge.get_flattened_data()), list(patch.get_flattened_data())
    mark = a.convert('L').convert('RGB')
    mark.putdata([(255, 40, 40) if p else (255, 170, 0) if e else (v[0] // 2,) * 3
                  for e, p, v in zip(E, P, mark.get_flattened_data())])
    n = len(E)
    return sum(1 for p in P if p) / n, sum(1 for e in E if e) / n, mark


def sheet(rows):
    """now | saved | difference for each scene that failed (or every scene with --update)."""
    if not rows: return
    cw, ch = 320, 200
    S = Image.new('RGB', (cw * 3, ch * len(rows)), '#222'); D = ImageDraw.Draw(S)
    for i, (name, now, saved, mark, part) in enumerate(rows):
        for j, im in enumerate([now, saved, mark]):
            if im is None: continue
            t = shrink(im, (cw, ch)); S.paste(t, (j * cw + (cw - t.width) // 2, i * ch + (ch - t.height) // 2))
        D.text((6, i * ch + 4), f'{name}  {part * 100:.1f}%' if part is not None else name, fill='#fff', stroke_width=2, stroke_fill='#000')
    S.save(OUT / 'sheet.jpg', quality=85)


def main():
    args = sys.argv[1:]
    update = '--update' in args; args = [a for a in args if a != '--update']
    names = [n for n in SCENES if not args or SCENES[n][0] in args or n in args]
    if os.environ.get('PART'):          # (on GitHub the scenes are shared out over 2 jobs: PART="1/2" = every 2nd one)
        i, k = (int(v) for v in os.environ['PART'].split('/')); names = names[i - 1::k]
    (OUT / 'now').mkdir(parents=True, exist_ok=True); SAVED.mkdir(parents=True, exist_ok=True)
    fails, rows, report = [], [], {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for name in names:
            now, ok, errors = shoot(browser, name)
            path = SAVED / f'{name}.jpg'
            if errors: fails.append(f'{name}: page error {errors[0][:120]}')
            if not ok: fails.append(f'{name}: the scene never got ready (menu or level did not start)')
            if update or not path.exists():
                shrink(now, KEEP).save(path, quality=88)
                print(f'{name:16} saved', flush=True); rows.append((name, now, None, None, None)); continue
            saved = Image.open(path).convert('RGB')
            part, spread, mark = compare(now, saved)
            report[name] = {'patches': round(part, 4), 'pixels': round(spread, 4)}
            bad = part > LIMIT or spread > SPREAD
            print(f'{name:16} patches {part * 100:5.2f}%  pixels {spread * 100:5.2f}%', 'CHANGED' if bad else 'ok', flush=True)
            if bad:
                fails.append(f'{name}: {part * 100:.1f}% of the picture changed (see tests/out/pictures/sheet.jpg)')
                rows.append((name, now, saved, mark, part))
        browser.close()
    sheet(rows)
    (OUT / 'report.json').write_text(json.dumps(report, indent=1))
    if fails:
        print('\nFAILED:\n  ' + '\n  '.join(fails)); sys.exit(1)
    print(f'\nall {len(names)} scenes match' if not update else f'\nsaved {len(names)} scenes')


if __name__ == '__main__':
    main()
