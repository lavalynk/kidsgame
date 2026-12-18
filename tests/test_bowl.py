"""Automated test: Bowling Buddies (20-point plan #10, Dec 6: the arcade's first real 3D game, three.js).

Run:  python3 tests/test_bowl.py
Checks:
  * the title screen is a picture; 4 alleys, only Sunny Lanes open; three.js draws the 3D alley (not a blank picture)
  * Easy (Sunny Lanes): 6 pins, rainbow bumpers, 3 frames; a REAL mouse flick (slide sideways, then up) rolls the ball
    the way it was flicked, the pins tumble, the banner + score count them
  * keys: Left / Right move the ball, Space rolls it
  * a whole game: every frame, strike / spare bonuses add up, results with 1-3 stars, the next alley opens
  * Normal (Duck Pond): 10 pins, no bumpers, a ball rolled into the side goes down the gutter (gently: "Oops!")
  * pins knock each other over (a pin hit by another pin falls too)
  * little kids: a tap rolls the ball straight; Easy + bumpers always; one thumb: the ball slides by itself, Roll rolls
  * a real finger flick on a phone; Show me rolls the ball; Disco Night + Penguin Ice draw fine
  * without WebGL the game still draws + plays (a flat picture)
  * curved shots (Dec 18): a bent flick (mouse + finger) curves the ball the way it was bent, a straight or wobbly one
    stays straight, a slide sideways first isn't a bend; the ball still lands where a straight roll would; Normal never
    swings it into the gutter; the swoosh, the bent hint, the trophy
  * no JavaScript errors
Screenshots land in tests/out/ (bowl-*.png).
"""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'bowl' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
ST = lambda pg: pg.evaluate('__bowlState()')

def fresh(pg, little=False, extra=None):
    pg.goto(URL)
    pl = {'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'little' if little else 'big'}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps({'active': 'p1', 'list': [pl]}))
    for k, v in (extra or {}).items(): pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [k, v])
    pg.reload(); pg.wait_for_timeout(500)

def play(pg, pid):
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{id: "{pid}"}})')
    pg.wait_for_function("window.__bowlState && __bowlState() && __bowlState().place === '%s' && !ArcadeMenus.isOpen && __bowlState().state === 'aim'" % pid, timeout=8000)
    # (the game is really running: its clock moves)
    pg.wait_for_function("__bowlState().clock > 0.6 && __game.state === 'play'", timeout=10000)
    pg.wait_for_timeout(300)

def to_page(pg, x, y):
    """view coords (960 x 540, wider on wide phones: view.flex) -> page px"""
    r = pg.evaluate("""(() => { const c = [...document.querySelectorAll('canvas')].filter(c => !c.classList.contains('ar-cmenu') && !c.classList.contains('ar-confetti') && c.offsetWidth)[0];
        const b = c.getBoundingClientRect(); return [b.left, b.top, b.height / 540]; })()""")
    return r[0] + x * r[2], r[1] + y * r[2]

def flick(pg, side=0, up=240, dx=0, steps=6):
    """slide the finger sideways (side view px), then flick up quickly"""
    s = ST(pg)['screenBall']
    x0, y0 = to_page(pg, s['x'], s['y'])
    pg.mouse.move(x0, y0); pg.mouse.down(); pg.wait_for_timeout(40)
    if side: pg.mouse.move(x0 + side, y0 + 2, steps=8); pg.wait_for_timeout(60)
    for i in range(1, steps + 1):
        pg.mouse.move(x0 + side + dx * i / steps, y0 - up * i / steps); pg.wait_for_timeout(16)
    pg.mouse.up()

def wait_state(pg, want, timeout=9000):
    pg.wait_for_function("['%s'].includes(__bowlState().state)" % "','".join(want if isinstance(want, list) else [want]), timeout=timeout)

def not_blank(pg):
    """the middle of the game picture has several colors (three.js really drew)"""
    # (Dec 18: where the 3D picture is its own layer under the game canvas, look at that layer instead)
    if pg.evaluate('!!(window.__bowlTest && __bowlTest.layered && __bowlTest.layered())'): return pg.evaluate('__bowlTest.colors()')
    return pg.evaluate("""(() => { const c = [...document.querySelectorAll('canvas')].filter(c => !c.classList.contains('ar-cmenu') && !c.classList.contains('ar-3d') && c.offsetWidth)[0];
        const x = c.getContext('2d'), w = c.width, h = c.height, seen = new Set();
        for (let i = 0; i < 40; i++) { const d = x.getImageData(Math.floor(w * (0.2 + 0.6 * (i % 8) / 7)), Math.floor(h * (0.3 + 0.6 * Math.floor(i / 8) / 4)), 1, 1).data; seen.add(d[0] >> 4 << 8 | d[1] >> 4 << 4 | d[2] >> 4); }
        return seen.size; })()""")

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    fresh(pg)

    # ---- title + menus ----
    cm.wait_screen(pg, 'title')
    its = cm.items(pg)
    check(its and its[0]['attr'] == 'start', 'one start screen: the title menu with a big Play first')
    pg.wait_for_timeout(1000); pg.screenshot(path=str(OUT / 'bowl-title.png'))
    cm.to_title(pg)
    cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels'); pg.wait_for_timeout(600)
    locks = {i['attr']: i['locked'] for i in cm.items(pg) if i['attr'].startswith('level-')}
    check(list(locks) == ['level-sunny', 'level-ice', 'level-pond', 'level-disco'], f'4 alleys ({list(locks)})')
    check(locks.get('level-sunny') is False and all(locks[k] for k in list(locks)[1:]), f'only Sunny Lanes is open at first ({locks})')
    pg.screenshot(path=str(OUT / 'bowl-levels.png'))

    # ---- Sunny Lanes (Easy) ----
    play(pg, 'sunny')
    st = ST(pg)
    check(st['gl'] and not st['glFailed'], 'three.js draws the alley (WebGL)')
    check(len(st['pins']) == 6 and st['bumpers'] and st['frames'] == 3, f"Easy: 6 pins, bumpers, 3 frames ({len(st['pins'])}, {st['bumpers']}, {st['frames']})")
    check(not_blank(pg) >= 5, f'the 3D picture is really drawn ({not_blank(pg)} colors)')
    pg.screenshot(path=str(OUT / 'bowl-sunny.png'))

    # a real flick: slide right first, then up and a little right
    flick(pg, side=60, up=260, dx=40)
    pg.wait_for_timeout(100)
    st = ST(pg)
    check(st['state'] == 'roll' and st['ball']['rolling'], f"a mouse flick up rolls the ball ({st['state']})")
    lr = st['lastRoll'] or {}
    check(lr.get('x', 0) > 0.08, f"sliding sideways first moved the ball ({lr.get('x')})")
    check(lr.get('angle', 0) > 0, f"a flick to the right sends it right ({lr.get('angle')})")
    pg.wait_for_timeout(1000); pg.screenshot(path=str(OUT / 'bowl-roll.png'))
    wait_state(pg, ['show', 'sweep'])
    st = ST(pg)
    check(st['banner'] is not None and st['pinsDown'] == sum(p['down'] for p in st['pins']), f"the banner + count after the roll ({st['banner']}, {st['pinsDown']})")
    check(any(p['tilt'] > 1 for p in st['pins']) or st['pinsDown'] == 0, 'knocked pins really lie down (tumbled in 3D)')
    pg.screenshot(path=str(OUT / 'bowl-banner.png'))
    # the pin machine (Dec 17): the bar comes down, sweeps the fallen pins to the back while the standing ones are lifted, then goes up
    had = st['pinsDown']
    sw = pg.evaluate('''() => { const out = []; for (let i = 0; i < 500; i++) { const s0 = __bowlState(); if (s0.state === 'aim' || s0.state === 'done') break;
        __bowlTest.step(1 / 60); const s = __bowlState(); if (s.state === 'sweep' && s.sweep) out.push({ y: s.sweep.y, z: s.sweep.z, lift: s.sweep.lift, left: s.pins.filter(p => p.down && !p.gone).length }); }
        return out; }''')
    check(len(sw) > 20, f'the pin machine runs for a moment ({len(sw)} steps)')
    if len(sw) > 20:
        check(min(x['y'] for x in sw) < 0.3 and sw[-1]['y'] > 0.8, f"the sweep bar comes down and goes back up ({min(x['y'] for x in sw):.2f}, {sw[-1]['y']:.2f})")
        check(sw[-1]['z'] < sw[0]['z'] - 2, f"the bar sweeps toward the back ({sw[0]['z']:.2f} -> {sw[-1]['z']:.2f})")
        check(max(x['lift'] for x in sw) > 0.8 and sw[-1]['lift'] < 0.2, f"the standing pins are lifted out of the way and set back down ({max(x['lift'] for x in sw):.2f})")
        check(had == 0 or sw[-1]['left'] == 0, f"every fallen pin is swept away ({sw[-1]['left']} left)")
    wait_state(pg, ['aim'])
    st = ST(pg)
    check((st['roll'] == 1 and st['standing'] == 6 - st['pinsDown']) or (st['frame'] == 1 and st['standing'] == 6),
          f"then the 2nd roll at the pins left (or a new frame after a strike) (roll {st['roll']}, frame {st['frame']}, standing {st['standing']})")

    # keys: Left moves the ball, Space rolls it
    pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(300); pg.keyboard.up('ArrowLeft')
    check(ST(pg)['ball']['x'] < -0.15, f"Left moves the ball ({ST(pg)['ball']['x']:.2f})")
    pg.keyboard.press('Space'); pg.wait_for_timeout(100)
    check(ST(pg)['state'] == 'roll', 'Space rolls it')
    wait_state(pg, ['aim', 'done'], 12000)

    # the rest of the game at once (pretend kids: a few rolls straight down the middle)
    keys = {}
    for i in range(12):
        if ST(pg)['state'] != 'aim': break
        keys[ST(pg)['frame']] = pg.evaluate('Arcade.audio.mood.key')
        pg.evaluate('__bowlTest.rollNow(9, 0.01, 0.12)')
    pg.wait_for_function('__bowlState().done', timeout=6000)
    st = ST(pg)
    last = st['frames'] - 1
    check(keys.get(last) == 2 and all(k == 0 for f, k in keys.items() if f < last), f'the music steps up a key on the last frame only ({keys}, last frame {last})')
    check(st['frame'] >= 3 and st['score'] >= st['pinsDown'] + 5 * st['strikes'] + 3 * st['spares'], f"a whole game: score = pins + bonuses ({st['score']}, {st['pinsDown']} pins, {st['strikes']} strikes, {st['spares']} spares)")
    cm.wait_screen(pg, 'results', 8000)
    pg.wait_for_timeout(600); pg.screenshot(path=str(OUT / 'bowl-results.png'))
    check(all(i['shown'] for i in cm.items(pg)), 'results: everything fits without scrolling')
    rec = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.bowl.levels.sunny")
    check(rec and rec['done'] and 1 <= rec['stars'] <= 3, f'results: done with 1-3 stars ({rec})')
    cm.tap(pg, 'menu'); pg.wait_for_timeout(900)
    if cm.screen(pg) != 'levels': cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels'); pg.wait_for_timeout(600)
    locks = {i['attr']: i['locked'] for i in cm.items(pg) if i['attr'].startswith('level-')}
    check(locks.get('level-ice') is False and locks.get('level-pond') is True, f'Penguin Ice opens next ({locks})')

    # ---- Duck Pond (Normal): 10 pins, no bumpers, the gutter ----
    play(pg, 'pond')
    st = ST(pg)
    check(len(st['pins']) == 10 and not st['bumpers'] and st['frames'] == 5, f"Normal: 10 pins, no bumpers, 5 frames ({len(st['pins'])}, {st['bumpers']})")
    check(all(p['kind'] == 'duck' for p in st['pins']), 'Duck Pond has duck pins')
    pg.screenshot(path=str(OUT / 'bowl-pond.png'))
    r = pg.evaluate('__bowlTest.rollNow(9, 0.09, 0.8)')
    check(r and r['kind'] == 'gutter' and r['n'] == 0, f'a ball rolled hard to the side: the gutter ("Oops!", no pins) ({r})')
    # one pin knocks the next: roll at the right-hand edge of the front pin
    play(pg, 'pond')
    r = pg.evaluate('__bowlTest.rollNow(10, 0, 0.18)')
    check(r and r['n'] >= 3, f'pins knock each other over (one ball, {r and r["n"]} pins)')

    # ---- curved shots (Dec 18) ----
    def bent(pg, bow, side=0, steps=9):
        """slide sideways first (px), then flick up in an arc that bows `bow` px to the right"""
        s = ST(pg)['screenBall']; x0, y0 = to_page(pg, s['x'], s['y'])
        pg.mouse.move(x0, y0); pg.mouse.down(); pg.wait_for_timeout(40)
        if side: pg.mouse.move(x0 + side, y0 - 6, steps=8); pg.wait_for_timeout(60)
        for i in range(1, steps + 1):
            u = i / steps; pg.mouse.move(x0 + side + bow * 4 * u * (1 - u), y0 - 260 * u); pg.wait_for_timeout(16)
        pg.mouse.up()
        pg.wait_for_function("__bowlState().state !== 'aim'", timeout=4000)
        return ST(pg)['lastRoll']
    for bow, side, want, what in [(60, 0, 1, 'bent to the right'), (-60, 0, -1, 'bent to the left'), (0, 0, 0, 'straight'), (6, 0, 0, 'a little wobbly'), (0, 90, 0, 'straight after a slide sideways')]:
        play(pg, 'pond'); lr = bent(pg, bow, side)
        check(lr['curve'] * want > 0.5 if want else lr['curve'] == 0, f"a flick that is {what}: curve {lr['curve']:.2f}")
    # the whole way down the lane: out to the side, back where a straight roll lands, never in the gutter before the pins
    way = pg.evaluate("""() => { const out = []; for (const [x, c] of [[0, 0], [0, 1], [0, -1], [0.5, 1], [-0.7, -1]]) {
        __game.play({ id: 'pond' }); __bowlTest.step(0.1); __bowlTest.roll(9, 0, x, c);
        let far = x, gut = 0, end = x, sw = 0; for (let i = 0; i < 400; i++) { __bowlTest.step(1 / 120); const b = __bowlState().ball; if (b.z < -10.3) break; gut = gut || b.gutter; end = b.x; if (Math.abs(b.x - x) > Math.abs(far - x)) far = b.x; }
        out.push({ x, c, far, end, gut, path: __bowlState().path.length }); } return out; }""")
    by = {(w['x'], w['c']): w for w in way}
    check(by[0, 1]['far'] > 0.35 and by[0, -1]['far'] < -0.35 and abs(by[0, 0]['far']) < 0.02, f"a curve swings out to its side ({by[0, 1]['far']:.2f}, {by[0, -1]['far']:.2f}, straight {by[0, 0]['far']:.2f})")
    check(abs(by[0, 1]['end']) < 0.12 and abs(by[0, -1]['end']) < 0.12, f"... and comes back to the pins ({by[0, 1]['end']:.2f}, {by[0, -1]['end']:.2f})")
    check(not any(w['gut'] for w in way) and max(abs(w['far']) for w in way) < 0.9, 'Normal: a curve never drops the ball in the gutter on its way')
    check(by[0, 1]['path'] > 20 and by[0, 0]['path'] == 0, 'only a curved ball leaves a swoosh')
    play(pg, 'pond'); pg.evaluate('__bowlTest.roll(9, 0, 0, 1)'); pg.wait_for_timeout(700)
    check(ST(pg)['swoosh'] > 2, f"the swoosh is drawn behind it ({ST(pg)['swoosh']})")
    pg.screenshot(path=str(OUT / 'bowl-curve.png'))
    wait_state(pg, ['show', 'sweep', 'replay'])
    check(pg.evaluate("__game.hasTrophy('curve')"), 'the Curvy ball trophy')
    # the bent hint: after the first roll, until a few flicks were bent
    pg.evaluate('__game.save.data.curves = 0'); play(pg, 'pond'); pg.evaluate('__bowlTest.rollNow(9, 0.09, 0.8)')
    try: pg.wait_for_function('__bowlState().hintBent', timeout=12000); ok = True
    except Exception: ok = False
    check(ok, 'the hint hand shows a bent flick now and then'); pg.screenshot(path=str(OUT / 'bowl-bent-hint.png'))
    pg.evaluate('__game.save.data.curves = 3'); pg.wait_for_timeout(200)
    check(not any(pg.evaluate('new Promise(r => setTimeout(() => r(__bowlState().hintBent), 300))') for _ in range(9)), '... and stops once a child has bent three')

    # ---- Disco Night + Penguin Ice look ----
    # (drawing quality "Always sharp": a slow test machine would switch to the flat alley by itself, on purpose)
    fresh(pg, extra={'kidsArcade.parent': '{"gfx": "sharp"}'})
    for pid in ['disco', 'ice']:
        play(pg, pid)
        st = ST(pg)
        check(st['gl'] and not_blank(pg) >= 5, f'{pid}: drawn in 3D')
        pg.wait_for_timeout(300)
        check(ST(pg)['cheer'] > 0, f'{pid}: the pins bob and cheer while you aim')
        pg.evaluate('__bowlTest.roll(9.5, 0, 0.1)'); pg.wait_for_timeout(1700)
        pg.screenshot(path=str(OUT / f'bowl-{pid}.png'))
    check(set(p['kind'] for p in ST(pg)['pins']) == {'penguin'}, 'Penguin Ice has penguin pins')

    # ---- without WebGL: a flat picture, still plays ----
    play(pg, 'sunny')
    # ---- a device too slow for 3D: the flat alley by itself (Dec 15) ----
    sp = b.new_page(viewport={'width': 1280, 'height': 800}); sp.goto(URL)
    fresh(sp); play(sp, "sunny"); sp.wait_for_timeout(300)
    sp.evaluate("__game.setLite(2)"); sp.context.new_cdp_session(sp).send('Emulation.setCPUThrottlingRate', {'rate': 12})
    try: sp.wait_for_function('__bowlState().flat', timeout=40000); flat = True
    except Exception: flat = False
    check(flat, 'a tablet that is too slow for the 3D alley switches to the flat one by itself')
    sp.close()
    pg.evaluate('__bowlTest.noGL()'); pg.wait_for_timeout(300)
    check(not ST(pg)['gl'] and not_blank(pg) >= 4, 'without WebGL the alley is drawn flat')
    r = pg.evaluate('__bowlTest.rollNow(9, 0, 0.1)')
    check(r is not None, f'... and it still plays ({r})')
    pg.screenshot(path=str(OUT / 'bowl-flat.png'))

    # ---- little kids: a tap rolls straight; one thumb: the ball slides by itself ----
    fresh(pg, little=True)
    play(pg, 'pond')
    st = ST(pg)
    check(st['mode'] == 'easy' and st['bumpers'] and len(st['pins']) == 6, 'little kids: Easy, bumpers, 6 pins (even at the Duck Pond)')
    xs = []
    for i in range(8): xs.append(ST(pg)['ball']['x']); pg.wait_for_timeout(250)
    check(max(xs) - min(xs) > 0.15, f'one thumb (little kids): the ball slides by itself ({min(xs):.2f} .. {max(xs):.2f})')
    pg.evaluate('__game.setOneThumb && __game.setOneThumb(false)'); pg.wait_for_timeout(200)
    s = ST(pg)['screenBall']; px, py = to_page(pg, s['x'], s['y'])
    pg.mouse.click(px, py); pg.wait_for_timeout(120)
    st = ST(pg)
    check(st['state'] == 'roll' and abs(st['lastRoll']['angle']) < 1e-6, 'little kids: a tap rolls the ball straight')
    wait_state(pg, ['show', 'sweep'])
    check(ST(pg)['pinsDown'] > 0, f"... and knocks pins down ({ST(pg)['pinsDown']})")
    pg.close()

    # ---- a slow tablet (the computer slowed down 6 times): a flick still rolls the ball ----
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); pg.on('pageerror', lambda e: errors.append(str(e)))
    fresh(pg)
    play(pg, 'sunny')
    cdp = pg.context.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 6})
    pg.wait_for_timeout(500)
    flick(pg, side=0, up=240, dx=0)
    pg.wait_for_function("__bowlState().state !== 'aim'", timeout=4000)
    check(ST(pg)['state'] in ('roll', 'settle', 'show'), f"slow tablet: a flick still rolls the ball ({ST(pg)['state']}, {ST(pg)['lastRoll']})")
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
    pg.close()

    # ---- a phone: a real finger flick ----
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    fresh(pg)
    play(pg, 'sunny')
    s = ST(pg)['screenBall']; x0, y0 = to_page(pg, s['x'], s['y'])
    cdp = ctx.new_cdp_session(pg)
    def touch(kind, x, y):
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if kind == 'touchEnd' else [{'x': x, 'y': y}]})
    touch('touchStart', x0, y0)
    for i in range(1, 7): pg.wait_for_timeout(16); touch('touchMove', x0, y0 - i * 20)
    touch('touchEnd', x0, y0 - 120)
    pg.wait_for_timeout(150)
    check(ST(pg)['state'] == 'roll', f"phone: a finger flick rolls the ball ({ST(pg)['state']})")
    pg.wait_for_timeout(1500); pg.screenshot(path=str(OUT / 'bowl-phone.png'))
    # a bent finger flick curves it
    play(pg, 'sunny')
    s = ST(pg)['screenBall']; x0, y0 = to_page(pg, s['x'], s['y'])
    touch('touchStart', x0, y0)
    for i in range(1, 10): pg.wait_for_timeout(16); u = i / 9; touch('touchMove', x0 - 34 * 4 * u * (1 - u), y0 - 140 * u)
    touch('touchEnd', x0, y0 - 140); pg.wait_for_timeout(200)
    check(ST(pg)['lastRoll'] and ST(pg)['lastRoll']['curve'] < -0.4, f"phone: a bent finger flick curves the ball ({ST(pg)['lastRoll']})")
    ctx.close()

    # ---- the results fit with no scrolling on sideways phones and a sideways tablet ----
    # (Dec 17, playtester: they scrolled at 844x390, 667x375 and 1180x820; now the counts sit beside the pins row)
    for vw, vh in [(844, 390), (667, 375), (1180, 820)]:
        ctx = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
        fresh(pg)
        play(pg, 'sunny')
        for i in range(40):
            if ST(pg)['done']: break
            if ST(pg)['state'] == 'aim': pg.evaluate('__bowlTest.rollNow(9, 0.01, 0.12)')
            else: pg.wait_for_timeout(100)
        cm.wait_screen(pg, 'results', 10000)
        pg.wait_for_timeout(900); pg.screenshot(path=str(OUT / f'bowl-results-{vw}x{vh}.png'))
        hidden = [i.get('label') or i.get('id') for i in cm.items(pg) if not i['shown']]
        over = pg.evaluate('!!(ArcadeMenus.scroller && ArcadeMenus.scroller.isOverflow)')
        check(not hidden and not over, f'results at {vw}x{vh}: everything fits without scrolling (scrolls: {over}, hidden: {hidden})')
        ctx.close()

    # ---- Show me ----
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); pg.on('pageerror', lambda e: errors.append(str(e)))
    fresh(pg, extra={'kidsArcade.testShowMe': '1'})
    pg.evaluate('document.activeElement && document.activeElement.blur(); __game.play({id: "sunny"})')
    pg.wait_for_function('window.__showMe && __showMe() && __showMe().on', timeout=8000)
    pg.wait_for_function("__bowlState().state !== 'aim'", timeout=6000)
    check(True, 'Show me: the hand flicks the ball')
    pg.wait_for_timeout(800); pg.screenshot(path=str(OUT / 'bowl-showme.png'))
    b.close()

check(not errors, f'no JavaScript errors ({errors[:3]})')
print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED'))
sys.exit(1 if fails else 0)
