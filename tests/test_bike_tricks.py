"""Automated test: Turbo Bike's big tricks (Dec 9, 20-point plan #12).

Run:  python3 tests/test_bike_tricks.py
  * real mouse taps on the game picture in the air = a FLIP, the next one a SPIN (F / Enter too)
  * a landed flip / spin pays 2 coins (into the Bike Shop wallet) + a cheer; the results count them
  * a tap on the ground does nothing; a tap going up a ramp saves the trick for take-off
  * Easy (+ little kids, one thumb): a flip started just before landing hurries and is always finished: never a tumble
  * Normal: landing halfway round = "Almost!" (a wobble), never a tumble; Challenge: a tumble
  * the "tap!" hint shows in the air for new riders, and stops after 3 landed flips / spins
  * a landed trick makes the fans in the grandstands jump; the last metres before the line go in slow motion (Dec 17)
  * a real finger tap on a phone; "Show me" taps a flip; the playtest robot with taps never tumbles on Easy
Screenshots in tests/out/bike-flip.png, bike-spin.png, bike-hint.png, bike-crowd.png, bike-finish-slow.png, bike-mud-fly.png, bike-mud-stuck.png.
"""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

def start(pg, little=False, extra=None):
    pg.goto((ROOT / 'bike' / 'index.html').as_uri())
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'little' if little else 'big'}]}
    pg.evaluate("([p, x]) => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); for (const k in x) localStorage.setItem(k, x[k]); }", [json.dumps(prof), extra or {}])
    pg.reload(); pg.wait_for_timeout(500)
    cmenu.to_title(pg)
    cmenu.tap(pg, 'start'); cmenu.into_game(pg)
    pg.wait_for_function('typeof __bikeState === "function"')

def play(pg, tid, diff=None):
    pg.evaluate(f"document.activeElement && document.activeElement.blur(); __game.play(__bikeTrack('{tid}'))")
    pg.wait_for_function(f"__bikeState().level === '{tid}' && __game.state === 'play'")
    if diff: pg.evaluate(f"__game.difficulty = '{diff}'")
    pg.wait_for_function('__bikeState().countdown <= 0', timeout=6000 * cmenu.SLOW)

def canvas_spot(pg):
    """The middle of the top part of the game picture, in page px (never on the touch pads)."""
    return pg.evaluate("""(() => { const c = [...document.querySelectorAll('canvas')].filter(c => !c.closest('.ar-cmenu'))
      .sort((a, b) => b.width * b.height - a.width * a.height)[0]; const r = c.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height * 0.3]; })()""")

ST = '(() => { const s = __bikeState(); return { air: s.bike.air, vy: s.bike.vy, h: s.bike.h, fin: s.finished, trick: s.trick, stats: s.stats, coins: s.coins, wallet: s.wallet, hints: s.hints, crash: s.bike.crash }; })()'

def ride_and_tap(pg, taps=4, shots=None, finger=False):
    """Hold Gas; each time the bike rises off a ramp, tap the game picture once. Returns the tricks seen."""
    seen, x, y = [], *canvas_spot(pg)
    pg.keyboard.down('ArrowRight')
    was_air, tapped, done_this = False, 0, False
    for _ in range(700 * cmenu.SLOW * 2 if cmenu.SLOW > 1 else 700):      # (a slow computer needs more time: letting go of Gas early = never finished)
        s = pg.evaluate(ST)
        if s['fin']: break
        if s['air'] and not was_air: was_air, done_this = True, False
        if not s['air']: was_air = False
        if s['air'] and not s['trick'] and s['vy'] > 40 and tapped < taps and not done_this:
            if finger: pg.touchscreen.tap(x, y)
            else: pg.mouse.click(x, y)
            tapped += 1; done_this = True
            pg.wait_for_timeout(40)
            t = pg.evaluate('__bikeState().trick')
            if t: seen.append(t['kind'])
        if shots is not None and s['trick'] and 0.3 < (s['trick']['p'] or 0) < 0.6 and s['trick']['kind'] not in shots:
            pg.screenshot(path=str(OUT / f"bike-{s['trick']['kind']}.png")); shots.add(s['trick']['kind'])
        pg.wait_for_timeout(15)
    pg.keyboard.up('ArrowRight')
    return seen

def fly_and_late_trick(pg, kind='flip', pin=None):
    """Ride with the robot's fingers until the bike is high in the air and coming DOWN close to the ground,
    then start a trick (too late to finish it at normal speed). All in ONE browser call, so the game's own
    loop can't run in between. pin = hold the trick that far round until it lands. Returns (trick at start, stats)."""
    return pg.evaluate("""([kind, pin]) => {
      __bikeKid(true, 7);
      const S = () => __bikeState(), b = () => S().bike;
      for (let i = 0; i < 6000 && !S().finished; i++) { __bikeStep(1 / 120); if (b().air && !b().bounce && b().vy < -380) break; }
      __bikeTrick(kind);
      const p0 = S().trick;
      for (let i = 0; i < 400 && b().air; i++) {
        if (pin !== null && b().trick) { b().trick.p = pin; b().trick.dur = 99; }
        __bikeStep(1 / 120);
      }
      const st = JSON.parse(JSON.stringify(S().stats)); __bikeKid(false);
      return [p0, st];
    }""", [kind, pin])

with sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = br.new_page(viewport={'width': 1280, 'height': 760})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    start(pg)

    # ---- real mouse taps on Dusty Hills (big ramp, kicker, table top), Normal ----
    play(pg, 't2', 'normal')
    w0 = pg.evaluate('__bikeState().wallet')
    shots = set()
    seen = ride_and_tap(pg, taps=5, shots=shots)
    st = pg.evaluate('__bikeState()')
    print('   tricks started:', seen, ' flips', st['stats'].get('flips'), ' spins', st['stats'].get('spins'), ' trick coins', st['stats'].get('trickCoins'))
    check(seen[:2] == ['flip', 'spin'], f"1st tap = a flip, 2nd = a spin ({seen})")
    check((st['stats'].get('flips') or 0) >= 1, 'a flip was landed')
    check((st['stats'].get('spins') or 0) >= 1, 'a spin was landed')
    tc = st['stats'].get('trickCoins') or 0
    check(tc >= 4, f"landed big tricks paid coins ({tc})")
    check(st['wallet'] - w0 == st['coins'] and st['coins'] >= tc, f"trick coins go into the race count + the Bike Shop wallet ({st['coins']} / {st['wallet'] - w0})")
    check(not (st['stats'].get('where') or []) or all(':trick' not in w for w in st['stats']['where']), 'no trick tumbles on Normal')
    check(shots >= {'flip', 'spin'}, f"screenshots mid-flip + mid-spin ({sorted(shots)})")
    cmenu.wait_screen(pg, 'results'); pg.wait_for_timeout(300)
    res = json.dumps(pg.evaluate('ArcadeMenus.current().rows'))
    check(str(st['stats'].get('tricks')) in res, 'results show the tricks')
    saved = pg.evaluate('__game.save')
    got = json.dumps(saved)
    check('flipper' in got and 'spinner' in got, 'trophies Flip! + Spin!')
    check((saved['data'].get('bigTricks') or 0) >= 2, f"big tricks counted in the save ({saved['data'].get('bigTricks')})")

    # ---- the crowd jumps for a landed trick, and the last metres before the line go in slow motion (Dec 17) ----
    play(pg, 't2', 'easy')
    t0, st = fly_and_late_trick(pg, 'flip', None)
    pg.wait_for_timeout(250)
    cr = pg.evaluate('__bikeState().crowd')
    print('   crowd after a flip:', cr, ' flips', st.get('flips'))
    check((st.get('flips') or 0) >= 1 and cr['on'] and cr['up'] >= 10, f"a landed flip makes the fans jump up ({cr})")
    rs = pg.evaluate('__bikeState().rider')
    check(rs and rs['shotsSeen']['pump'] >= 1, f"the rider punches the air after a landed trick ({rs and rs['shotsSeen']})")
    pg.screenshot(path=str(OUT / 'bike-crowd.png'))
    pg.wait_for_timeout(2600)
    check(not pg.evaluate('__bikeState().crowd.on'), 'the fans sit down again after a moment')
    pg.evaluate("(() => { const s = __bikeState(); s.bike.x = s.finishX - 1100; s.bike.v = 520; s.bike.air = false; s.bike.crash = 0; })()")
    pg.keyboard.down('ArrowRight')
    low, shot = 1, False
    for _ in range(300 * cmenu.SLOW):
        s = pg.evaluate("(() => { const s = __bikeState(); return { fin: s.finished, slow: s.slowmo, rate: s.film.rate, push: s.film.pushing, up: s.crowd.up }; })()")
        low = min(low, s['rate'])
        if s['slow'] and s['push'] and not shot and s['rate'] < 0.6: pg.screenshot(path=str(OUT / 'bike-finish-slow.png')); shot = True
        if s['fin']: break
        pg.wait_for_timeout(16)
    pg.keyboard.up('ArrowRight')
    s2 = pg.evaluate('__bikeState()')
    check(s2['finished'] and s2['slowmo'] and low < 0.5, f"slow motion just before the finish line (slowest {low:.2f})")
    check(s2['film']['push'] >= 1, 'the camera leans in at the finish')
    pg.wait_for_timeout(200)
    check(pg.evaluate('__bikeState().crowd.on'), 'the crowd is still cheering at the finish')
    check(pg.evaluate('__bikeState().rider.shotsSeen.cheer') >= 1, 'the rider throws both arms up at the finish')
    cmenu.wait_screen(pg, 'results')

    # ---- the rider on the Animator (Dec 17): a foot down at the start, sits and bobs, tucks low on Turbo, stands in the air ----
    pg.evaluate(f"document.activeElement && document.activeElement.blur(); __game.play(__bikeTrack('t1'))")
    pg.wait_for_function("__bikeState().level === 't1' && __game.state === 'play'")
    pg.wait_for_function("__bikeState().rider !== null")
    check(pg.evaluate("__bikeState().rider.now") == 'wait', 'before the start the rider waits with a foot down')
    pg.wait_for_function('__bikeState().countdown <= 0', timeout=6000 * cmenu.SLOW)
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(900)
    now1 = pg.evaluate("__bikeState().rider.now")
    pg.keyboard.down('Space'); pg.wait_for_timeout(350)
    now2 = pg.evaluate("__bikeState().rider.now")
    pg.keyboard.up('Space')
    seen_air, lands0 = False, pg.evaluate("__bikeState().rider.shotsSeen.land")
    for _ in range(500 * cmenu.SLOW):
        r = pg.evaluate("(() => { const s = __bikeState(); return [s.bike.air, s.rider.now, s.rider.shotsSeen.land, s.bike.crash]; })()")
        if r[0] and r[1] == 'air': seen_air = True
        if seen_air and r[2] > lands0: break
        pg.wait_for_timeout(16)
    pg.keyboard.up('ArrowRight')
    check(now1 == 'ride' and now2 == 'tuck', f"the rider sits up to ride and tucks low on Turbo ({now1}, {now2})")
    check(seen_air, 'the rider stands up on the pegs in the air')
    check(pg.evaluate("__bikeState().rider.shotsSeen.land") > lands0, 'the knees soak up a landing')

    # ---- mud that sticks and flies (Dec 17): ride through a mud patch, the bike gets muddy, water washes it off ----
    play(pg, 't1', 'easy')
    m = pg.evaluate('__bikeState().mud')
    lane, mx, mend = m['patches'][0]
    pg.evaluate(f"(() => {{ const b = __bikeState().bike; b.x = {mx} - 160; b.lane = b.laneF = {lane}; b.v = 420; b.air = false; b.h = 0; b.crash = 0; b.dirt = 0; }})()")
    pg.keyboard.down('ArrowRight')
    shot = False
    for _ in range(400 * cmenu.SLOW):
        s = pg.evaluate("(() => { const s = __bikeState(); return { x: s.bike.x, dirt: s.dirt, lane: s.bike.lane }; })()")
        if not shot and s['x'] > (mx + mend) / 2: pg.screenshot(path=str(OUT / 'bike-mud-fly.png')); shot = True
        if s['x'] > mend + 60: break
        pg.wait_for_timeout(16)
    pg.keyboard.up('ArrowRight')
    st = pg.evaluate('__bikeState()')
    print('   after the mud:', round(st['dirt'], 2), st['mud']['splats'], 'splats')
    check(st['mud']['splats'] >= 1, 'riding into mud makes a squelch + splat')
    check(st['dirt'] > 0.3, f"mud sticks to the bike ({st['dirt']:.2f})")
    pg.evaluate("__bikeState().bike.dirt = 1"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(OUT / 'bike-mud-stuck.png'))
    d1 = pg.evaluate('__bikeState().dirt'); pg.wait_for_timeout(1500); d2 = pg.evaluate('__bikeState().dirt')
    check(0.6 < d2 < d1, f"the mud slowly dries off on dry track ({d1:.2f} -> {d2:.2f})")
    play(pg, 't6', 'easy')
    w = pg.evaluate('__bikeState().mud')['water'][0]
    pg.evaluate(f"(() => {{ const b = __bikeState().bike; b.x = {w[0]} - 120; b.v = 380; b.air = false; b.h = 0; b.crash = 0; b.dirt = 0.9; }})()")
    pg.keyboard.down('ArrowRight')
    for _ in range(200 * cmenu.SLOW):
        if pg.evaluate('__bikeState().bike.x') > w[0] + 40: break
        pg.wait_for_timeout(16)
    pg.keyboard.up('ArrowRight')
    st = pg.evaluate('__bikeState()')
    check(st['dirt'] < 0.05 and st['mud']['washes'] >= 1, f"water washes the mud off ({st['dirt']:.2f}, washes {st['mud']['washes']})")

    # ---- the "tap!" hint shows in the air for a new rider (no taps), and stops after 3 landed flips / spins ----
    pg.evaluate('__game.save.data.bigTricks = 0')
    play(pg, 't2', 'normal')
    h0 = pg.evaluate('__bikeState().hints')
    pg.keyboard.down('ArrowRight')
    shot, last = False, h0
    for _ in range(200):
        n = pg.evaluate('__bikeState().hints')
        if not shot and n > last + 2: pg.screenshot(path=str(OUT / 'bike-hint.png')); shot = True
        last = n; pg.wait_for_timeout(30)
    pg.keyboard.up('ArrowRight')
    check(pg.evaluate('__bikeState().hints') > h0, f"the tap hint shows in the air ({pg.evaluate('__bikeState().hints') - h0} frames)")
    pg.evaluate('__game.save.data.bigTricks = 3')
    play(pg, 't2', 'normal')
    h0 = pg.evaluate('__bikeState().hints')
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(6000); pg.keyboard.up('ArrowRight')
    check(pg.evaluate('__bikeState().hints') == h0, 'no hint once a rider knows about tapping')

    # ---- a tap on the ground does nothing; F in the air = a trick ----
    pg.evaluate('__game.save.data.bigTricks = 0')
    play(pg, 't2', 'normal')
    x, y = canvas_spot(pg)
    pg.mouse.click(x, y); pg.wait_for_timeout(80)
    check(pg.evaluate('!__bikeState().trick && !__bikeState().bike.queued'), 'a tap on flat ground does nothing')
    pg.keyboard.down('ArrowRight')
    hint_shot = False
    for _ in range(600):
        s = pg.evaluate(ST)
        if s['air'] and s['vy'] > 40: break
        pg.wait_for_timeout(10)
    pg.keyboard.press('KeyF'); pg.wait_for_timeout(50)
    t = pg.evaluate('__bikeState().trick')
    check(t and t['kind'] == 'flip', f"F in the air = a flip ({t})")
    pg.keyboard.up('ArrowRight')

    # ---- a tap going up a ramp: saved for take-off ----
    play(pg, 't2', 'normal')
    pg.keyboard.down('ArrowRight')
    queued = False
    for _ in range(900):
        pg.evaluate('__bikeStep(1/120)')
        if pg.evaluate("(() => { const b = __bikeState().bike; return !b.air && b.angle > 0.13; })()"):
            pg.evaluate('__game.input.pointer.justDown = true; __bikeStep(1/120)')
            queued = pg.evaluate('(__bikeState().bike.queued || {}).kind') == 'tap'
            break
    flew = False
    for _ in range(200):
        pg.evaluate('__bikeStep(1/120)')
        t = pg.evaluate('__bikeState().trick')
        if t: flew = t['kind'] in ('flip', 'spin'); break
    pg.keyboard.up('ArrowRight')
    check(queued and flew, f"a tap going up the ramp = a flip at take-off (queued {queued}, flew {flew})")

    # ---- a flip started too late: Easy always finishes, Normal "Almost!", Challenge tumbles ----
    for diff in ('easy', 'normal', 'challenge'):
        play(pg, 't2', diff)
        p0, st = fly_and_late_trick(pg, pin=None if diff == 'easy' else 0.4)
        where = st.get('where') or []
        trick_tumble = any(':trick' in w for w in where)
        print(f'   {diff}: started at p={p0}, flips {st.get("flips", 0)}, almost {st.get("almost", 0)}, where {where}')
        if diff == 'easy': check(st.get('flips', 0) == 1 and not trick_tumble and not st.get('almost'), 'Easy: a late flip hurries and is landed (never a tumble)')
        if diff == 'normal': check(st.get('almost', 0) == 1 and not trick_tumble and not st.get('crashes'), 'Normal: landing halfway round = "Almost!", no tumble')
        if diff == 'challenge': check(trick_tumble, 'Challenge: landing upside down = a tumble')

    # ---- the playtest robot taps in the air on every track: Easy never tumbles from a trick ----
    for tid in ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10']:
        play(pg, tid, 'easy')
        pg.evaluate('__bikeKid(true, 11, true)')
        for _ in range(80):
            pg.evaluate('__bikeStep(0.5)')
            if pg.evaluate('__bikeState().finished'): break
        s = pg.evaluate('__bikeState().stats'); pg.evaluate('__bikeKid(false)')
        bad = [w for w in (s.get('where') or []) if ':trick' in w]
        check(not bad and pg.evaluate('__bikeState().finished'), f"{tid} Easy robot with taps: tried {s.get('tried', 0)}, flips {s.get('flips', 0)}, spins {s.get('spins', 0)}, no trick tumbles {bad}")
    pg.close()

    # ---- a little kid on a phone: a real finger tap; one thumb ----
    ctx = br.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    start(pg, little=True)
    play(pg, 't2')
    check(pg.evaluate('__game.oneThumb'), 'little kid = one thumb')
    seen = ride_and_tap(pg, taps=3, finger=True)
    st = pg.evaluate('__bikeState().stats')
    check(len(seen) >= 1 and (st.get('flips', 0) + st.get('spins', 0)) >= 1, f"a finger tap does a trick on a phone ({seen})")
    check(not st.get('crashes') and not st.get('almost'), 'little kid: never a tumble or "Almost!"')
    pg.screenshot(path=str(OUT / 'bike-trick-phone.png'))
    ctx.close()

    # ---- "Show me" taps a flip ----
    pg = br.new_page(viewport={'width': 1280, 'height': 760}); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto((ROOT / 'bike' / 'index.html').as_uri())
    pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testShowMe', '1')")
    pg.reload(); pg.wait_for_timeout(500)
    cmenu.to_title(pg); cmenu.tap(pg, 'start')
    pg.wait_for_function('typeof __bikeState === "function" && __game.demo', timeout=8000)
    kinds = set()
    for _ in range(160):
        if not pg.evaluate('__game.demo'): break
        t = pg.evaluate('__bikeState().trick')
        if t: kinds.add(t['kind'])
        pg.wait_for_timeout(50)
    check('flip' in kinds, f"Show me: the left hand taps a flip ({kinds})")
    br.close()

check(not errors, f"no page errors {errors[:3]}")
print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: {fails}'))
sys.exit(1 if fails else 0)
