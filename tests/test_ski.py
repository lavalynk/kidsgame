"""Automated test: Snowy Slopes, the ski game (Dec 15, Keith live: "a game like the old SkiFree").

Run:  python3 tests/test_ski.py   (about 2 minutes)

* the title + level picker (4 hills, each opens after the one before), no JavaScript errors
* the course: the same every time, a clear start, woods along both edges, snowflakes, flag gates on Flag Run, ramps
* real keys: Left / Right lean you that way, letting go turns you back down the hill; Down = faster; Space = a hop
* a real finger (touch): holding to one side steers that way, a quick tap = a hop
* skiing into a tree = a tumble (never "game over"), then you get up; hopping clears a rock
* a ramp = a big jump; a tap in the air = a spin (landed = "Spin!")
* Flag Run: going between two flags counts the gate
* the mountain: snowbanks along the edges, flags that flap, a chair lift beside the slope, gusts of wind (looks only)
* Fluff wakes up near the end and runs after you; if he catches you: a hug, "Tag! Nice try!" (still a finished round);
  reaching the finish first = "You beat Fluff!" and the 3rd star
* little kids / one thumb: you ski by yourself and the helper steers you round things (a whole hill, hardly a tumble)
* a phone held sideways (Show me: tests/test_showme.py): on screen, no errors (screenshots in tests/out/ski_*.png)
"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'ski' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
S = lambda pg: pg.evaluate('__skiState()')

def start(pg, level='bunny', setup=''):
    pg.goto(URL)
    if setup: pg.evaluate(setup); pg.reload()
    cm.to_title(pg)
    pg.evaluate("for (const k of ['bunny', 'woods', 'flags']) __game.save.levels[k] = { done: true, stars: 1 }; __game.store()")
    cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels')
    cm.tap(pg, 'level-' + level); cm.into_game(pg)
    pg.wait_for_function("window.__skiState && __skiState() && __skiState().state === 'ski' && !ArcadeMenus.isOpen", timeout=8000)

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))

    # ---- menus ----
    pg.goto(URL); cm.to_title(pg)
    pg.screenshot(path=str(OUT / 'ski_title.png'))
    cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels')
    tiles = {i['attr']: i for i in cm.items(pg) if i['attr'].startswith('level-')}
    check(list(tiles) == ['level-bunny', 'level-woods', 'level-flags', 'level-peak'], f'4 hills ({list(tiles)})')
    check(not tiles['level-bunny']['locked'] and tiles['level-woods']['locked'], 'Bunny Hill is open, the next one opens after it')
    pg.screenshot(path=str(OUT / 'ski_levels.png'))

    # ---- the course ----
    start(pg, 'bunny')
    c1 = pg.evaluate("__skiTest.makeCourse('bunny', 'easy')"); c2 = pg.evaluate("__skiTest.makeCourse('bunny', 'easy')")
    check(c1 == c2 and c1['flakes'] > 20, f'the same course every time, with snowflakes ({c1})')
    things = pg.evaluate("__skiTest.things()")
    near = [t for t in things if not t['edge'] and t['y'] < 600 and t['kind'] != 'flake']
    check(not near, f'nothing in the way at the start ({len(near)})')
    edges = [t for t in things if t['edge']]
    check(len(edges) > 100 and all(abs(t['x']) > 600 for t in edges), 'woods along both edges of the slope')
    check(pg.evaluate("__skiTest.makeCourse('flags', 'normal').gates") == 16 and pg.evaluate("__skiTest.makeCourse('bunny', 'easy').gates") == 0, 'flag gates only on Flag Run')
    check(len(pg.evaluate("__skiTest.things('ramp')")) >= 2, 'ramps to fly off')
    pg.evaluate("__skiTest.clear()")                       # (an empty slope for the key tests)

    # ---- keys ----
    y0 = S(pg)['you']['y']; pg.wait_for_timeout(600)
    check(S(pg)['you']['y'] > y0 + 100, 'you ski down the hill by yourself')
    x0 = S(pg)['you']['x']
    pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(500); h = S(pg)['you']['h']; pg.keyboard.up('ArrowLeft')
    pg.wait_for_timeout(300)
    check(h < -0.5 and S(pg)['you']['x'] < x0 - 40, f'Left leans you left ({h:.2f})')
    pg.wait_for_timeout(1300)
    check(abs(S(pg)['you']['h']) < 0.1, 'let go = back down the hill')
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(500); h = S(pg)['you']['h']; pg.keyboard.up('ArrowRight')
    check(h > 0.5, f'Right leans you right ({h:.2f})')
    st = S(pg); gl = 0
    for _ in range(12): pg.wait_for_timeout(100); gl = max(gl, S(pg)['glints'])
    check(st['sprays'] > 0 and st['tiles'] == ['bunny'] and gl > 0 and st['tracks'] > 5, f"turning throws snow ({st['sprays']}), the slope is painted once, glints twinkle ({gl}), tracks ({st['tracks']})")
    pg.screenshot(path=str(OUT / 'ski_slope.png')) if 'OUT' in globals() else None
    pg.wait_for_timeout(1200)
    v1 = S(pg)['you']['v']; pg.keyboard.down('ArrowDown'); pg.wait_for_timeout(900); v2 = S(pg)['you']['v']; pg.keyboard.up('ArrowDown')
    check(v2 > v1 * 1.1, f'Down = go faster ({v1:.0f} -> {v2:.0f})')
    pg.keyboard.press('Space'); pg.wait_for_timeout(120)
    st = S(pg); check(st['you']['air'] and st['hops'] == 1, 'Space = a hop')
    pg.screenshot(path=str(OUT / 'ski_play.png'))

    # ---- the skier moves (visual plan, Dec 17): Animator poses ----
    K = lambda: S(pg)['skier']
    pg.wait_for_timeout(700)
    sk = K(); check(sk and sk['shotsSeen']['land'] >= 1, f"landing the hop bends the knees ({sk and sk['shotsSeen']})")
    pg.keyboard.down('ArrowDown'); pg.wait_for_timeout(500); sk = K(); pg.screenshot(path=str(OUT / 'ski_tuck.png')); pg.keyboard.up('ArrowDown')
    check(sk['now'] == 'tuck' and sk['pose']['c'] > 0.7, f"Down = a tuck, crouched low ({sk['now']}, c {sk['pose'].get('c', 0):.2f})")
    check(S(pg)['rushes'] > 0, f"tucked and fast: wind lines rush up the sides ({S(pg)['rushes']})")
    tr = pg.evaluate('__game.juice.info().trail'); check(tr > 0, f"and a motion trail streams behind the skier ({tr} spots)")
    pg.wait_for_timeout(400); check(K()['now'] == 'ride' and K()['pose']['c'] < 0.4, 'let go = standing up again')
    pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(400); sk = K(); pg.keyboard.up('ArrowUp')
    check(sk['now'] == 'brake', f"Up = slowing down, hands out ({sk['now']})")
    p0 = sum(v for k, v in K()['shotsSeen'].items() if k.startswith('plant'))
    pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(450); pg.keyboard.up('ArrowLeft')
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(650); sk = K(); pg.screenshot(path=str(OUT / 'ski_plant.png')); pg.keyboard.up('ArrowRight')
    p1 = sum(v for k, v in sk['shotsSeen'].items() if k.startswith('plant'))
    check(p1 > p0 and sk['shotsSeen']['plantR'] >= 1, f"swapping turns plants the inside pole ({sk['shotsSeen']})")
    pg.wait_for_timeout(900)
    pg.keyboard.press('Space'); pg.wait_for_timeout(150); sk = K()
    check(sk['now'] == 'air' and sk['pose']['hx'] > 34, f"in the air: arms out wide ({sk['now']})")
    pg.wait_for_timeout(700)
    pg.evaluate("__skiTest.goTo(__skiState().len - 300, 0)"); pg.evaluate("__skiTest.step(0.5)"); pg.wait_for_timeout(250)
    sk = K(); pg.screenshot(path=str(OUT / 'ski_cheer.png'))
    check(S(pg)['finished'] and sk['shotsSeen']['cheer'] == 1 and sk['pose']['hy'] < -60, f"over the finish line: both arms up ({sk['shot']}, hy {sk['pose'].get('hy', 0):.0f})")
    check(S(pg)['endFilm'], 'over the finish line: the film bars close in')

    # ---- Easy: the helper steers you round a tree straight ahead ----
    start(pg, 'bunny')
    t = next(t for t in pg.evaluate("__skiTest.things('tree')") if not t['edge'] and t['y'] > 1500)
    pg.evaluate(f"__skiTest.goTo({t['y'] - 260}, {t['x']})"); pg.evaluate("__skiTest.step(1.2)")
    check(S(pg)['falls'] == 0, 'Easy: the helper steers you round a tree right in front of you')
    # ---- Normal (Flag Run): a tree = a tumble, then up again; a hop clears a rock ----
    start(pg, 'flags')
    t = next(t for t in pg.evaluate("__skiTest.things('tree')") if not t['edge'] and t['y'] > 1500)
    pg.evaluate(f"__skiTest.goTo({t['y'] - 140}, {t['x']})")
    pg.evaluate("__skiTest.step(0.6)")
    st = S(pg); check(st['falls'] == 1 and st['you']['fall'] > 0 and st['state'] == 'ski', 'into a tree = a tumble (the run goes on)')
    pg.screenshot(path=str(OUT / 'ski_tumble.png'))
    pg.evaluate("__skiTest.step(1.4)")
    check(S(pg)['you']['fall'] <= 0 and S(pg)['you']['v'] > 60, 'then you get up and ski on')
    r = next(t for t in pg.evaluate("__skiTest.things('rock')") if t['y'] > S(pg)['you']['y'] + 600)
    pg.evaluate(f"__skiTest.goTo({r['y'] - 70}, {r['x']})"); pg.evaluate("__skiTest.jump()")
    f0 = S(pg)['falls']; pg.evaluate("__skiTest.step(0.6)")
    check(S(pg)['falls'] == f0, 'a hop goes over a rock')

    # ---- ramp + spin ----
    rp = pg.evaluate("__skiTest.things('ramp')")[0]
    pg.evaluate(f"__skiTest.goTo({rp['y'] - 90}, {rp['x']})"); pg.evaluate("__skiTest.step(0.4)")
    st = S(pg); check(st['you']['air'] and st['you']['z'] > 40, f"a ramp = a big jump (z {st['you']['z']:.0f})")
    pg.evaluate("__skiTest.jump()")
    check(S(pg)['you']['spinT'] >= 0, 'a tap in the air = a spin')
    pg.evaluate("__skiTest.step(1.4)")
    check(S(pg)['spins'] >= 1 and S(pg)['falls'] == f0, 'the spin is counted when you land')

    # ---- a real finger ----
    tc = b.new_context(viewport={'width': 1280, 'height': 720}, has_touch=True)
    tp = tc.new_page(); tp.on('pageerror', lambda e: errors.append('touch: ' + str(e)))
    start(tp, 'bunny'); tp.evaluate("__skiTest.clear()")
    cdp = tc.new_cdp_session(tp)
    sx = tp.evaluate("__skiTest.screen(__skiState().you.x, __skiState().you.y).x")
    rect = tp.evaluate("(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.left, r.top, r.width / 960]; })()")
    px = lambda x, y: (rect[0] + x * rect[2], rect[1] + y * rect[2])
    fx, fy = px(sx + 300, 420)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': fx, 'y': fy}]}); tp.wait_for_timeout(700)
    h = tp.evaluate("__skiState().you.h")
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); tp.wait_for_timeout(200)
    check(h > 0.4, f'a finger held to the right steers right ({h:.2f})')
    tp.wait_for_timeout(1500)
    fx, fy = px(sx, 420)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': fx, 'y': fy}]}); tp.wait_for_timeout(60)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); tp.wait_for_timeout(60)
    check(tp.evaluate("__skiState().hops") == 1, 'a quick tap = a hop')
    tc.close()

    # ---- Flag Run: the gates ----
    start(pg, 'flags')
    gt = pg.evaluate("__skiTest.gates()")[0]
    pg.evaluate(f"__skiTest.goTo({gt['y'] - 200}, {gt['x']})"); pg.evaluate("__skiTest.clear()"); pg.evaluate("__skiTest.step(1)")
    check(S(pg)['gates'] == 1 and pg.evaluate("__skiTest.gates()")[0]['passed'] is True, 'between two flags = a gate')
    pg.screenshot(path=str(OUT / 'ski_flags.png'))

    # ---- the mountain (visual plan): snowbanks, flags that flap, the chair lift, wind ----
    g2 = pg.evaluate("__skiTest.gates()")[2]
    pg.evaluate(f"__skiTest.goTo({g2['y'] - 300}, {g2['x']})"); pg.wait_for_timeout(250)
    sc = S(pg)['scene']
    check(sc['flags'] >= 2 and sc['strips'] == ['flags'], f'flags drawn live + a snowbank strip painted once ({sc})')
    pg.evaluate("__skiTest.goTo(__skiState().you.y + 400, 560)"); pg.evaluate("__skiTest.step(0.4)"); pg.wait_for_timeout(250)
    sc = S(pg)['scene']
    check(sc['chairs'] >= 3, f'the chair lift beside the slope ({sc})')
    pg.evaluate("__skiTest.gust(1)"); pg.evaluate("__skiTest.step(1.2)"); pg.wait_for_timeout(120)
    sc = S(pg)['scene']
    check(sc['wind'] > 0.3 and sc['lines'] >= 3 and sc['gusts'] >= 1, f'a gust of wind blows lines across ({sc})')
    pg.screenshot(path=str(OUT / 'ski_mountain.png'))
    pg.evaluate("__skiTest.step(2)")
    check(S(pg)['scene']['wind'] == 0, 'the gust dies down')

    # ---- Fluff: the chase + the hug ----
    start(pg, 'bunny')
    pg.evaluate("__skiTest.clear()")
    pg.evaluate("__skiTest.goTo(__skiState().chaseAt + 30, 0)"); pg.evaluate("__skiTest.step(0.3)")
    check(S(pg)['fluff']['on'], 'Fluff wakes up near the end')
    pg.evaluate("__skiTest.step(2)"); pg.wait_for_timeout(200)
    st = S(pg); d = st['you']['y'] - st['fluff']['y']
    check(0 < d < 560, f'he runs after you and stays in sight ({d:.0f} px behind)')
    pg.screenshot(path=str(OUT / 'ski_fluff.png'))
    # ski across the hill (slow) until he catches up
    pg.keyboard.down('ArrowLeft')
    pg.wait_for_function("__skiState().state !== 'ski'", timeout=15000)
    pg.keyboard.up('ArrowLeft')
    check(S(pg)['tagged'] and S(pg)['state'] == 'hug', 'he catches you: a big snowy hug')
    check(S(pg)['endFilm'], '... and the film bars close in')
    pg.screenshot(path=str(OUT / 'ski_hug.png'))
    cm.wait_screen(pg, 'results', timeout=8000)
    words = ' '.join(t['text'] for t in pg.evaluate('ArcadeMenus.texts()'))
    check('Tag!' in words and pg.evaluate("__game.save.levels.bunny && __game.save.levels.bunny.done"), 'results: "Tag! Nice try!", and the hill still counts as done')

    # ---- beat Fluff to the finish ----
    start(pg, 'bunny')
    pg.evaluate("__skiTest.clear()")
    pg.evaluate("__skiTest.goTo(__skiState().chaseAt + 30, 0)")
    pg.keyboard.down('ArrowDown')
    pg.wait_for_function("__skiState().state !== 'ski'", timeout=20000)
    pg.keyboard.up('ArrowDown')
    st = S(pg); check(st['finished'] and not st['tagged'], 'tucked straight down: you beat Fluff to the finish')
    pg.screenshot(path=str(OUT / 'ski_finish.png'))
    cm.wait_screen(pg, 'results', timeout=8000)
    words = ' '.join(t['text'] for t in pg.evaluate('ArcadeMenus.texts()'))
    check('beat Fluff' in words and (pg.evaluate("__game.save.levels.bunny.stars") or 0) >= 2, 'results: "You beat Fluff!" with the finish star')
    pg.screenshot(path=str(OUT / 'ski_results.png'))

    # ---- little kids (one thumb): a whole hill by itself ----
    lc = b.new_context(viewport={'width': 1280, 'height': 720})
    lp = lc.new_page(); lp.on('pageerror', lambda e: errors.append('little: ' + str(e)))
    lp.goto(URL)
    lp.evaluate('''localStorage.setItem('kidsArcade.profiles', JSON.stringify({ active: 'p1', list: [{ id: 'p1', name: '', pet: 'cat', color: '#ef476f', age: 'little' }] }))''')
    start(lp, 'woods')
    st = S(lp); check(st['mode'] == 'easy' and lp.evaluate("__game.oneThumb"), f"little kids: Easy + one thumb ({st['mode']})")
    lp.evaluate("__skiTest.step(60)")
    st = S(lp)
    check(st['finished'] or st['tagged'], f"one thumb skis the whole of Pine Woods by itself (y {st['you']['y']:.0f} of {st['len']})")
    check(st['falls'] <= 3, f"the helper steers round things ({st['falls']} tumbles)")
    check(st['flakes'] >= 5, f"and heads for the snowflakes ({st['flakes']})")
    lc.close()

    # ---- Fluff gets out of breath (Dec 15, the playtest robot: a child who steers could never get away) ----
    fp = b.new_page(viewport={'width': 1280, 'height': 720})
    start(fp, 'bunny')
    fp.evaluate("__skiTest.clear(); __skiTest.goTo(__skiState().chaseAt + 20, 0)")
    seen = fp.evaluate('''() => { let puffs = 0, hug = false; const inp = __game.input, real = inp.down; inp.down = (...k) => k.includes('ArrowRight') || real.apply(inp, k);
      for (let i = 0; i < 160; i++) { __skiTest.step(0.05); const s = __skiState(); puffs = Math.max(puffs, s.fluff.puffs); if (s.tagged) hug = true; if (s.state !== 'ski') break; }
      inp.down = real; return { puffs, hug }; }''')
    check(seen['puffs'] >= 2, f"Fluff stops to catch his breath when he gets close ({seen})")
    start(fp, 'flags')
    ease = fp.evaluate("__skiState().fluff.ease")
    check(0.88 < ease < 0.92, f"Flag Run: weaving through 16 gates is slower, so Fluff runs a little slower there ({ease:.3f})")
    fp.close()

    # (Show me: tests/test_showme.py plays it, like every game's)

    # ---- a phone held sideways ----
    phc = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, device_scale_factor=1)
    php = phc.new_page(); php.on('pageerror', lambda e: errors.append('phone: ' + str(e)))
    start(php, 'peak')
    php.wait_for_timeout(1500)
    php.screenshot(path=str(OUT / 'ski_phone.png'))
    pads = php.evaluate("[].concat(...__pads().pads.filter(p => p.shown).map(p => p.buttons.filter(b => b.shown).map(b => b.id)))") if php.evaluate("!!window.__pads") else []
    check('Space' in pads and 'ArrowLeft' in pads, f'phone: Left, Right + Hop buttons ({pads})')
    phc.close()
    b.close()

check(not errors, f'no JavaScript errors {errors[:3]}')
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
sys.exit(1 if fails else 0)
