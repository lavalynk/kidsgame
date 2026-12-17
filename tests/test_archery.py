"""Automated test: Bullseye Adventure (archery), mostly the Nov 22 redrawn targets + balloons.

Run:  python3 tests/test_archery.py
Checks:
  * the title menu opens and the menu pictures draw; a level starts
  * a balloon level: the aiming helper finds a shot that pops a balloon; firing it pops it (+5, "POP!" burst),
    every balloon has a picture (heart / dots / star / stripes)
  * a target level: the best shot lands in the rings and scores; the turning target, sliding pole, cart and prize
    wheel levels all draw and play a shot
  * Autumn Woods (Nov 24, the 4th place): its 3 levels are on the level list, the old levels keep their difficulty
    (Easy / Normal / Challenge as before), the swinging target swings, a shot scores on it, the stuck arrow swings
    along with it, and an arrow under it is not stopped by a post that isn't there
  * Calm motion (Parent corner): still plays, nothing breaks
  * phone held sideways: the game fits; no JavaScript errors
Screenshots land in tests/out/ (archery-*.png). Look at the drawings with tools/preview_archery.py.
"""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'archery' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
ST = lambda pg: pg.evaluate('__archeryState()')

# copies of a few levels from archery.js (the game takes any level made like these)
BALLOONS = {'id': 'l2', 'name': 'Balloon Party', 'theme': 'meadow', 'arrows': 6, 'wind': 0, 'stars': [10, 28, 45],
            'things': [{'kind': 'ring', 'x': 650, 'r': 55}, {'kind': 'balloon', 'x': 420, 'y': 250}, {'kind': 'balloon', 'x': 530, 'y': 185},
                       {'kind': 'balloon', 'x': 770, 'y': 215}, {'kind': 'balloon', 'x': 865, 'y': 300}]}
OTHERS = [
    {'id': 'l6', 'name': 'Prize Wheel', 'theme': 'beach', 'arrows': 7, 'wind': 0, 'stars': [12, 30, 50],
     'things': [{'kind': 'wheel', 'x': 690, 'R': 80, 'leg': 40, 'spin': 1.1, 'segs': [2, 5, 2, 10, 2, 5]}, {'kind': 'star', 'x': 480, 'y': 170}]},
    {'id': 'l5', 'name': 'Up and Down', 'theme': 'beach', 'arrows': 7, 'wind': 0, 'stars': [10, 28, 45],
     'things': [{'kind': 'ring', 'x': 720, 'r': 50, 'move': {'ax': 'y', 'amp': 110, 'speed': 1.1}}]},
    {'id': 'l7', 'name': 'Frosty Flip', 'theme': 'snow', 'arrows': 7, 'wind': 0, 'stars': [10, 26, 42],
     'things': [{'kind': 'ring', 'x': 700, 'r': 55, 'spin': 1.5}]},
    {'id': 'l8', 'name': 'Snowy Slide', 'theme': 'snow', 'arrows': 7, 'wind': 0, 'stars': [12, 30, 48],
     'things': [{'kind': 'ring', 'x': 650, 'r': 50, 'cart': True, 'move': {'ax': 'x', 'amp': 130, 'speed': 0.8}},
                {'kind': 'balloon', 'x': 450, 'y': 330, 'rise': 40, 'ph': 0}]},
]

# try lots of pretend shots, keep the one with the most points (kind = only count hits on that kind)
BEST = """(kind) => { let best = null;
  for (let a = -5; a <= 70; a += 1) for (let p = 0.3; p <= 1.001; p += 0.05) {
    const ev = __archerySim(a, p).filter(e => !kind || e.kind === kind);
    const pts = ev.reduce((n, e) => n + e.points, 0);
    if (!best || pts > best[2]) best = [a, p, pts];
  }
  __archeryFire(best[0], best[1]);      // (fire in the same breath: moving targets don't move while we search)
  return best; }"""

def fresh(pg, calm=False):
    pg.goto(URL)
    pg.evaluate("c => { localStorage.clear(); if (c) localStorage.setItem('kidsArcade.parent', JSON.stringify({ motion: 'calm' })); }", calm)
    pg.reload(); pg.wait_for_function('window.__game'); pg.wait_for_timeout(400)

def play(pg, level):
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({json.dumps(level)})')
    pg.wait_for_function("typeof __archeryState === 'function' && __archeryState().phase === 'ready'", timeout=8000)
    pg.wait_for_timeout(2400)

def shoot(pg, kind=None):
    before = ST(pg)['score']
    best = pg.evaluate(BEST, kind)
    return best, before

# Dec 16: watch the bow + arrows for a while (each picture): the most the string wobbled and the most an arrow quivered
SPRING = """() => new Promise(done => { let vib = 0, q = 0, n = 0; const t0 = performance.now();
  (function look() { const s = __archeryState(); vib = Math.max(vib, Math.abs((s.twang || {}).vib || 0));
    for (const v of s.quiver) q = Math.max(q, Math.abs(v)); n++;
    if (performance.now() - t0 < 2500) requestAnimationFrame(look); else done({ vib, q, n, shots: (s.twang || {}).n || 0 }); })(); })"""
# Dec 16: the slowest the game ran and whether the camera leaned in, while an arrow flies (slow-motion bullseye)
SLOWMO = """() => new Promise(done => { let rate = 1, push = false; const t0 = performance.now();
  (function look() { const f = __archeryState().film || {}; rate = Math.min(rate, f.rate == null ? 1 : f.rate); push = push || !!f.pushing;
    if (performance.now() - t0 < 3000) requestAnimationFrame(look); else done({ rate, push, slows: __archeryState().bullSlows }); })(); })"""

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1100, 'height': 640})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    fresh(pg)
    cm.to_title(pg)
    check(cm.screen(pg) == 'title', 'the title menu opens')
    pg.screenshot(path=str(OUT / 'archery-title.png'))

    # ---- balloons ----
    play(pg, BALLOONS)
    pats = pg.evaluate("__archeryArt && __archeryArt.BALLOON_PATS")
    check(set(pats) >= {'heart', 'dots', 'star', 'stripes'}, f'balloons have pictures: {sorted(set(pats))}')
    best, before = shoot(pg, 'balloon')
    check(best[2] >= 5, f'the helper finds a shot that pops a balloon ({best})')
    pg.wait_for_timeout(500); pg.screenshot(path=str(OUT / 'archery-pop.png'))
    pg.wait_for_function("__archeryState().phase === 'ready' || __archeryState().phase === 'end'", timeout=10000)
    s = ST(pg)
    check(s['stats']['balloons'] >= 1 and s['score'] >= before + 5, f"a balloon popped (+5): {s['stats']} score {s['score']}")
    check(sum(1 for t in s['targets'] if t['kind'] == 'balloon' and not t['alive']) >= 1, 'the popped balloon is gone')
    best, before = shoot(pg, 'ring')
    spring = pg.evaluate(SPRING)
    pg.wait_for_function("__archeryState().phase === 'ready' || __archeryState().phase === 'end'", timeout=10000)
    s = ST(pg)
    check(s['score'] > before and s['stats']['hits'] >= 1, f"an arrow in the target scores ({before} -> {s['score']})")
    check(spring['shots'] >= 2 and spring['vib'] > 0.3 and spring['q'] > 0.03, f"the string snaps back + wobbles, the arrow quivers in the target ({spring})")
    pg.screenshot(path=str(OUT / 'archery-target.png'))

    # ---- slow-motion bullseye (Dec 16) ----
    play(pg, BALLOONS)
    best, before = shoot(pg, 'ring')
    sm = pg.evaluate(SLOWMO)
    pg.wait_for_function("__archeryState().phase === 'ready' || __archeryState().phase === 'end'", timeout=10000)
    s = ST(pg)
    if s['stats']['bullseyes'] >= 1:
        check(sm['slows'] >= 1 and sm['rate'] < 0.6 and sm['push'], f"a bullseye goes in slow motion, the camera leans in ({sm})")
    else:
        check(False, f"the helper's best ring shot was a bullseye ({best}, {s['stats']})")
    best, before = shoot(pg, 'balloon')
    sm2 = pg.evaluate(SLOWMO)
    check(sm2['slows'] == sm['slows'] or ST(pg)['stats']['bullseyes'] > s['stats']['bullseyes'], f"no slow motion for a balloon ({sm2})")

    # ---- replay of the best arrow (Dec 17): after the last arrow, the bullseye flies again in slow motion ----
    play(pg, dict(BALLOONS, arrows=2))
    pg.evaluate('window.__archeryReplayTest = true; __game.setLite && __game.setLite(0)')     # (a slow test computer may have stepped down to fast pictures: no replays there)
    best, before = shoot(pg, 'ring')
    pg.wait_for_function("__archeryState().phase === 'ready' || __archeryState().phase === 'end'", timeout=10000)
    bulls = ST(pg)['stats']['bullseyes']
    for _ in range(6):
        if ST(pg)['arrowsLeft'] <= 0: break
        pg.evaluate('__archeryFire(-5, 0.3)')          # (the rest into the grass)
        pg.wait_for_function("__archeryState().phase === 'ready' || __archeryState().phase === 'end'", timeout=10000)
    rp = pg.evaluate('''() => new Promise(done => { let on = false, landed = false, push = false, back = false, t0 = performance.now(), first = null;
      (function look() { const s = __archeryState(), f = s.film || {};
        if (s.replay) { on = true; push = push || !!f.pushing; if (s.replay.landed) landed = true; if (first === null) first = s.replay.t; }
        if ((on && !s.replay) || performance.now() - t0 > 12000) done({ on, landed, push, best: s.best, first }); else requestAnimationFrame(look); })(); })''')
    if bulls >= 1:
        check(rp['on'] and rp['landed'] and rp['push'] and rp['best'] and rp['best']['n'] == 0, f'after the last arrow, the bullseye flies again in slow motion and lands ({rp})')
        pg.wait_for_timeout(1500)
        check(cm.screen(pg) == 'results', 'then the results')
    else: check(False, f"the helper's ring shot was a bullseye for the replay check ({best})")
    pg.evaluate('window.__archeryReplayTest = false')

    # ---- the other kinds of target ----
    for lv in OTHERS:
        play(pg, lv)
        best, before = shoot(pg)
        pg.wait_for_function("__archeryState().phase === 'ready' || __archeryState().phase === 'end'", timeout=10000)
        s = ST(pg)
        check(best[2] > 0 and s['score'] > before, f"{lv['name']}: a shot scores ({before} -> {s['score']})")
        pg.screenshot(path=str(OUT / f"archery-{lv['id']}.png"))

    # ---- Autumn Woods (the 4th place) ----
    for lid, want in (('l1', 'easy'), ('l3', 'easy'), ('l4', 'normal'), ('l6', 'normal'), ('l7', 'challenge'), ('l9', 'challenge'),
                      ('l10', 'normal'), ('l11', 'normal'), ('l12', 'challenge')):
        pg.evaluate(f"document.activeElement && document.activeElement.blur(); __game.play(__archeryScene.level('{lid}'))")
        pg.wait_for_function("typeof __archeryState === 'function' && __archeryState().level === '%s'" % lid, timeout=8000)
        got = pg.evaluate('__game.difficulty')
        check(got == want, f'{lid} plays on {want} ({got})')
    for lid in ('l11', 'l12'):
        play(pg, pg.evaluate(f"__archeryScene.level('{lid}')"))
        swing = [i for i, t in enumerate(pg.evaluate(f"__archeryScene.level('{lid}').things")) if t.get('swing')][0]
        xs = []
        for _ in range(6):
            xs.append(ST(pg)['targets'][swing]['x']); pg.wait_for_timeout(250)
        check(max(xs) - min(xs) > 25, f'{lid}: the target swings to and fro (x {min(xs)}..{max(xs)})')
        # aim at the swinging target only
        best = pg.evaluate('''(ti) => { let best = null;
          for (let a = -5; a <= 70; a += 1) for (let p = 0.3; p <= 1.001; p += 0.05) {
            const ev = __archerySim(a, p).filter(e => e.index === ti);
            const pts = ev.reduce((n, e) => n + e.points, 0);
            if (!best || pts > best[2]) best = [a, p, pts]; }
          __archeryFire(best[0], best[1]); return best; }''', swing)
        before = ST(pg)['score']
        pg.wait_for_function("__archeryState().phase === 'ready' || __archeryState().phase === 'end'", timeout=10000)
        s = ST(pg)
        stuck = [a for a in s['arrows'] if a['on'] == swing]
        check(best[2] > 0 and s['score'] > before and stuck, f'{lid}: a shot sticks in the swinging target ({before} -> {s["score"]}, {best})')
        pg.screenshot(path=str(OUT / f'archery-{lid}.png'))
        # under it: an arrow that crosses below the target flies on (no post) — check with the sim
        under = pg.evaluate('''(ti) => { for (let a = -10; a <= 40; a += 1) for (let p = 0.3; p <= 1.001; p += 0.02) {
            const ev = __archerySim(a, p); if (ev.some(e => e.index === ti && e.kind === 'post')) return [a, p]; } return null; }''', swing)
        check(under is None, f'{lid}: no invisible post under the swinging target ({under})')

    # ---- Calm motion ----
    fresh(pg, calm=True)
    play(pg, OTHERS[0])
    a = pg.screenshot(); pg.wait_for_timeout(300)
    best, before = shoot(pg)
    spring = pg.evaluate(SPRING)
    pg.wait_for_function("__archeryState().phase === 'ready' || __archeryState().phase === 'end'", timeout=10000)
    check(ST(pg)['score'] > before, 'Calm motion: the prize wheel still plays')
    check(spring['vib'] == 0 and spring['q'] == 0, f'Calm motion: no string wobble, no quivering arrows ({spring})')
    play(pg, BALLOONS)
    shoot(pg, 'ring'); sm = pg.evaluate(SLOWMO)
    check(sm['rate'] == 1 and not sm['push'], f'Calm motion: no slow motion or camera lean ({sm})')

    # ---- phone sideways ----
    ph = b.new_page(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, device_scale_factor=2)
    ph.on('pageerror', lambda e: errors.append(str(e)))
    fresh(ph); play(ph, BALLOONS)
    ph.screenshot(path=str(OUT / 'archery-phone.png'))
    r = ph.evaluate("(() => { const c = document.querySelector('canvas'); const b = c.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom, innerWidth, innerHeight]; })()")
    check(r[0] >= -1 and r[1] >= -1 and r[2] <= r[4] + 1 and r[3] <= r[5] + 1, f'phone: the game fits the screen {r}')
    b.close()

check(not errors, 'no JavaScript errors' + (': ' + '; '.join(errors[:3]) if errors else ''))
print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED'))
sys.exit(1 if fails else 0)
