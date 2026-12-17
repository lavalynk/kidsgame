"""Automated test: the shared motion systems (Dec 16, visual modernization phase 2): arcade/motion.js + arcade/devtools.js.

Run:  python3 tests/test_motion.py   (~2 min)
  * Animator: a new pose blends in (no jump from one step to the next), one-time moves ease in and out and only change what
    they mention, blinking + looking happen by themselves, an idle hero does something, Calm motion = no idle moves
  * Suspension settles, Recorder gives smooth in-between values, film slows the game clock and comes back
  * sparkles are reused and never more than the cap; the phone buzz goes off on big hits, not when switched off
  * Jungle Jump: run / jump / land / wave through the real game; the hero turns round smoothly; critters notice him + turn smoothly; grass bends; vines swing
  * Turbo Bike: the body sinks on its springs when it lands and tips when it speeds up
  * Mini RC Racers: bodies lean, tires roll, skid marks, wind lines on a boost; the driving itself is untouched by it
  * Bowling Buddies: a strike gives a replay (once a game), a tap skips it, none in Calm motion; changing place frees memory
  * ?debug shows the diagnostics screen with real numbers + working switches; without ?debug it isn't even loaded
"""
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)
def open_game(pg, folder, play, q='', parent=None):
    pg.goto((ROOT / folder / 'index.html').as_uri() + q)
    pg.evaluate("p => { localStorage.clear(); if (p) localStorage.setItem('kidsArcade.parent', p); }", json.dumps(parent) if parent else '')
    pg.reload(); cm.to_title(pg)
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({play})')
    pg.wait_for_function("__game.state === 'play'", timeout=15000 * cm.SLOW); pg.wait_for_timeout(700)

with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 1280, 'height': 760})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    open_game(pg, 'jungle', '__jungleDebug.LEVELS[0]')

    # ---- the pieces ----
    r = pg.evaluate("""() => { const M = Arcade.motion, A = new M.Animator({ clips: { idle: () => ({ x: 0, y: 5 }), run: () => ({ x: 10, y: 5 }) }, shots: { hi: { secs: 1, pose: () => ({ y: 9 }) } }, blend: 0.1 });
      const xs = []; A.step(1 / 120); A.play('run'); let big = 0, was = 0; for (let i = 0; i < 24; i++) { const v = A.step(1 / 120).x; big = Math.max(big, Math.abs(v - was)); was = v; xs.push(v); }
      A.shot('hi'); const ys = []; let jump = 0, y0 = 5, x1 = 0; for (let i = 0; i < 130; i++) { const v = A.step(1 / 120); ys.push(v.y); jump = Math.max(jump, Math.abs(v.y - y0)); y0 = v.y; x1 = v.x; }
      return { end: was, big, mid: xs[5], top: Math.max(...ys), back: ys[ys.length - 1], jump, x1 }; }""")
    check(r['end'] == 10 and 1 < r['mid'] < 9 and r['big'] < 2, f'Animator: the pose blends over, no jumps {r}')
    check(abs(r['top'] - 9) < 0.01 and r['back'] == 5 and r['jump'] < 1 and r['x1'] == 10, 'Animator: a one-time move eases in and out and leaves the rest alone')
    r = pg.evaluate("""() => { const M = Arcade.motion, A = new M.Animator({ clips: { idle: () => ({ x: 0 }) }, shots: { hop: { secs: 0.5, pose: () => ({ x: 3 }) } }, idle: ['hop'] });
      let blinks = 0, was = 0, look = 0; for (let i = 0; i < 120 * 30; i++) { A.step(1 / 120); const k = A.life.blink; if (k > 0.5 && was <= 0.5) blinks++; was = k; look = Math.max(look, Math.abs(A.life.lookX)); }
      return { blinks, look, shots: A.shotsDone }; }""")
    check(4 <= r['blinks'] <= 25 and r['look'] > 0.3 and 3 <= r['shots'] <= 9, f'alive by itself for 30 s: blinks, looks about, does a little something {r}')
    r = pg.evaluate("""() => { const s = new Arcade.motion.Suspension(); for (let i = 0; i < 60; i++) s.step(1 / 120, 1, -1); const a = [s.pitch, s.roll]; s.step(1 / 120, 0, 0, 9); for (let i = 0; i < 360; i++) s.step(1 / 120, 0, 0);
      const q = new Arcade.motion.Recorder(1, 60); for (let i = 0; i < 100; i++) q.add(i / 60, [i, -i]); return { a, rest: [s.pitch, s.roll, s.heave], n: q.list.length, mid: q.at(1.5 + 1 / 120)[0] }; }""")
    check(r['a'][0] > 0.6 and r['a'][1] < -0.6 and max(map(abs, r['rest'])) < 0.01, f'Suspension leans and settles {r}')
    check(r['n'] == 60 and abs(r['mid'] - 90.5) < 0.02, 'Recorder keeps the last second and fills in between')
    # contact shadows (Dec 17): smaller + lighter the higher the thing is, soft unless lite
    r = pg.evaluate("""() => { const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'), D = Arcade.draw;
      const n0 = D.shadows, a = D.shadow(x, 100, 100, 40), b = D.shadow(x, 100, 100, 40, { up: 140 }), z = D.shadow(x, 100, 100, 40, { up: 2000 });
      const px = x.getImageData(100, 100, 1, 1).data[3], edge = x.getImageData(139, 100, 1, 1).data[3]; return { a, b, z, n: D.shadows - n0, px, edge }; }""")
    check(r['a']['w'] == 40 and r['b']['w'] < r['a']['w'] and r['b']['a'] < r['a']['a'] and r['z']['w'] < 22 and r['n'] == 3 and r['px'] > r['edge'],
          f'contact shadows shrink and fade as things go up, with a soft edge {r}')
    # motion trails (Dec 17): a ribbon of the last spots that fades away by itself once it stops being fed
    r = pg.evaluate("""() => { const J = Arcade.juice({ particles: null }), t = J.trail('x'), c = document.createElement('canvas'); c.width = c.height = 300; const x = c.getContext('2d');
      for (let i = 0; i < 20; i++) { t.add(20 + i * 12, 150, true); J.step(1 / 60); } const n = t.pts.length; t.add(400, 150, false);
      t.draw(x, { color: '#ff0000', width: 20 }); const head = x.getImageData(244, 150, 1, 1).data[3], tail = x.getImageData(30, 150, 1, 1).data[3];
      for (let i = 0; i < 40; i++) J.step(1 / 60); return { n, head, tail, left: t.pts.length, made: J.info().trail }; }""")
    check(r['n'] >= 15 and r['head'] > r['tail'] and r['left'] == 0 and r['made'] == 20, f'motion trails: strongest at the front, gone once it stops {r}')
    # numbers that count up (Dec 17)
    r = pg.evaluate("""() => { const J = Arcade.juice({ particles: null }); J.count('s', 0); const a = J.count('s', 100); J.step(0.1); const b = J.count('s', 100);
      for (let i = 0; i < 60; i++) J.step(1 / 60); const c = J.count('s', 100), d = J.count('s', 20); return { a, b, c, d, n: J.info().count }; }""")
    check(r['a'] == 0 and 0 < r['b'] < 100 and r['c'] == 100 and r['d'] == 20 and r['n'] == 1, f'numbers roll up to the new value, and drop at once {r}')
    # g.cam (Dec 17): soft follow, a gliding look-ahead, the edges, the same feel at 30 or 120 pictures a second
    r = pg.evaluate('''() => { const run = (fps) => { const C = __game.cam; C.reset(0, 0);
        for (let i = 0; i < fps * 2; i++) C.follow(1 / fps, 1000, 0, { vx: 500, lead: 0.3, max: 120, soft: 6 }); return [C.x, C.lx]; };
      const a = run(30), b = run(120), C = __game.cam; C.reset(0, 0); C.follow(1 / 60, 50, 0); const first = C.x;
      for (let i = 0; i < 300; i++) C.follow(1 / 60, -500, 0, { box: { x0: 0, x1: 800, y0: 0, y1: 0 } });
      return { a, b, first, edge: C.x, hold: (C.reset(0, 0), C.lx = 80, C.follow(0.5, 0, 0, { vx: 0, lead: 1, hold: true }).lx) }; }''')
    check(abs(r['a'][0] - 1120) < 25 and abs(r['a'][0] - r['b'][0]) < 6, f"the camera follows its target and looks ahead, the same at 30 and 120 a second {r['a']} {r['b']}")
    check(0 < r['first'] < 50 and r['edge'] == 0 and r['hold'] == 80, f"it glides (no jump), stops at the world's edge, and holds the look-ahead in a loop {r}")
    # slow motion
    pg.evaluate('__game.film.slow(0.3, 1.2)'); pg.wait_for_timeout(250); a = pg.evaluate('[__game.time, performance.now()]'); pg.wait_for_timeout(600); c = pg.evaluate('[__game.time, performance.now()]')
    k = (c[0] - a[0]) / ((c[1] - a[1]) / 1000); check(0.2 < k < 0.5, f'film.slow: the game clock runs at {k:.2f}')
    pg.wait_for_timeout(1300); check(pg.evaluate('__game.film.info().rate') == 1, '... and goes back to normal')
    hud = pg.evaluate('''() => { const f = Arcade.motion.makeFilm({}); const c = document.createElement('canvas').getContext('2d');
      c.scale(2, 2); f.push(100, 100, 1.2, 1); f.tick(0.3); f.apply(c); const lean = c.getTransform().a;
      f.hud(c); const hud = c.getTransform().a; f.world(c); return [lean, hud, c.getTransform().a]; }''')
    check(hud[0] > 2.05 and hud[1] == 2 and hud[2] == hud[0], f'film.hud: the score steps out of the camera lean, world() steps back in ({hud})')
    # sparkles
    r = pg.evaluate("""() => { const P = new Arcade.Particles(), M = Arcade.Particles.MAX; for (let i = 0; i < 60; i++) P.burst(0, 0, { count: 20, life: 0.1 }); const n = P.list.length; P.update(1); const bin = Arcade.Particles.bin.length, first = Arcade.Particles.bin[bin - 1]; P.burst(1, 2, { count: 1 }); return { n, M, left: P.list.length, bin, again: P.list[0] === first, x: P.list[0].x }; }""")
    check(r['n'] <= r['M'] and r['left'] == 1 and r['bin'] > 100 and r['again'] and r['x'] == 1, f'sparkles: never more than {r["M"]}, old ones are used again {r}')
    # phone buzz
    pg.mouse.click(640, 200)
    r = pg.evaluate("""() => { const got = []; Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (n) => { got.push(n); return true; } });
      const n0 = __game.juice.info().buzz; __game.juice.stop(0.05); Arcade.parent.setBuzz(false); __game.juice.stop(0.05); Arcade.parent.setBuzz(true); return { got, n: __game.juice.info().buzz - n0 }; }""")
    check(r['n'] == 1 and len(r['got']) == 1 and r['got'][0] <= 60, f'a big hit buzzes the phone, not when switched off {r}')

    # ---- Jungle Jump ----
    J = '__jungleState().hero'
    check(pg.evaluate(J)['now'] == 'idle', 'Jungle: standing = idle')
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(350); run = pg.evaluate(J); pg.keyboard.up('ArrowRight')
    pg.keyboard.down('ArrowLeft'); turns = []
    for _ in range(8): turns.append(pg.evaluate(J)['turn']); pg.wait_for_timeout(20)
    pg.keyboard.up('ArrowLeft'); pg.wait_for_timeout(250)
    check(run['now'] == 'run', 'running = the run clip')
    check(any(-0.95 < t < 0.95 for t in turns) and pg.evaluate(J)['turn'] < -0.9, f'turning round is smooth {[round(t, 2) for t in turns]}')
    pg.keyboard.press('Space'); seen = set()
    for _ in range(80):
        h = pg.evaluate(J); seen.add(h['now']); seen.add(h['shot']); pg.wait_for_timeout(12)
        if h['shot'] == 'land': break
    check({'jump', 'fall', 'land'} <= seen, f'a jump goes jump, fall, land {seen}')
    pg.evaluate("__heroShot('wave')"); pg.wait_for_timeout(500); w = pg.evaluate(J)
    check(w['shot'] == 'wave' and w['v']['af'] > 1.5, 'he waves'); pg.screenshot(path=str(OUT / 'motion_jungle.png'))
    gr = pg.evaluate('__jungleScene.grass()')
    check(gr['blades'] > 30 and gr['bent'] >= 1, f'Jungle: the grass is drawn live and bends where the hero stands {gr}')
    # critters (Dec 17): they notice the hero (a little jump, eyes on him) and turn round with a squeeze, not a flip
    r = pg.evaluate("""async () => { const T = __jungleTest, w = T.world(), P = T.player(), wait = (ms) => new Promise(r => setTimeout(r, ms));
      const cr = w.critters.filter(c => c.alive).sort((a, b) => a.x - b.x)[0];
      T.teleport(cr.x - 700, cr.y + cr.h - P.h - 2); await wait(300); const far = !!cr.sees;
      T.teleport(cr.x - 140, cr.y + cr.h - P.h - 2); let sees = false, surp = 0, look = 0;
      for (let i = 0; i < 12; i++) { await wait(16); sees = sees || cr.sees; surp = Math.max(surp, cr.surp); if (cr.sees) look = cr.look * Math.sign(cr.dir); }
      T.teleport(cr.x - 900, cr.y - 300); await wait(100);
      const was = cr.dir; cr.dir = -was; const faces = []; for (let i = 0; i < 25; i++) { await wait(16); faces.push(cr.face); }
      return { far, sees, surp, look, faces: faces.map(f => Math.round(f * 100) / 100), dir: cr.dir }; }""")
    check(not r['far'] and r['sees'] and r['surp'] > 0.5 and r['look'] > 1, f'Jungle critters notice the hero: a little jump, eyes on him {r["far"], r["sees"], r["surp"], r["look"]}')
    check(any(abs(f) < 0.9 for f in r['faces']) and r['faces'][-1] * r['dir'] > 0.95, f'a critter turns round with a squeeze, not a flip {r["faces"]}')
    # vines (Dec 17): under Treetop Trail's treetops; the hero brushing through makes one swing, then it settles
    pg.evaluate("__game.play(__jungleDebug.LEVELS.find(l => l.id === 'forest2'))"); pg.wait_for_timeout(1500)
    r = pg.evaluate("""async () => { const T = __jungleTest, P = T.player(), S = __jungleScene, wait = (ms) => new Promise(r => setTimeout(r, ms));
      let still = S.vines(), tries = 0;
      while (!still.vines && tries++ < 40) { T.teleport(P.x + 400, P.y); await wait(60); still = S.vines(); }
      if (!still.vines) return { still };
      const [x0, y0, len] = still.list[0]; T.teleport(x0 - 8 - 40, y0 + 10); await wait(50); P.vx = 450;
      let maxA = 0, swung = 0; for (let i = 0; i < 20; i++) { await wait(16); const v = S.vines(); maxA = Math.max(maxA, v.maxA); swung = Math.max(swung, v.swinging); }
      T.teleport(x0 - 900, y0 - 300); await wait(2500);
      T.teleport(x0 - 60, y0 - 200); await wait(80);
      return { still: { vines: still.vines }, maxA, swung, after: S.vines().maxA }; }""")
    check(r['still']['vines'] >= 1 and r.get('maxA', 0) > 0.25 and r.get('after', 9) < 0.2, f'Jungle: a vine swings when the hero brushes through, then settles {r}')
    # the level-start film look: bars + the name on a new level, bars only when it's the same level again
    films = []
    for lv in ['cave', 'cave']:
        pg.evaluate("__game.play(__jungleDebug.LEVELS.find(l => l.id === '%s'))" % lv)
        f = None
        for _ in range(60):
            pg.wait_for_timeout(50); s2 = pg.evaluate('({ c: __jungleState().clock, f: __jungleState().film })')
            if s2['c'] > 0.3: f = s2['f']; break
        films.append(f)
    check(films[0] and films[0]['on'] and films[0]['name'] == 'Crystal Cave' and films[1] and films[1]['on'] and films[1]['name'] == '',
          f'Jungle: film bars at the start, the name only on a new level {films}')
    # reaching the balloon: it lifts off (on the real clock, the round is over) with streamers puffing out of the basket
    pg.evaluate("(() => { const g = __jungleTest.world().goal; __jungleTest.teleport(g.x - 20, g.y - 50); })()")
    won = None
    for _ in range(60):
        pg.wait_for_timeout(50); st = pg.evaluate('__jungleState()')
        if st['cleared'] is not None and st['cleared'] > 0.8: won = st; break
    lift = pg.evaluate('__jungleTest.world().goal.lift || 0')
    check(won and won['finished'] and won['clearPuffs'] >= 3 and lift > 50, f'Jungle: the balloon lifts off with streamers at the end {won and (won["cleared"], won["clearPuffs"])} lift {lift}')

    # ---- Mini RC Racers ----
    open_game(pg, 'rc', "{ id: 't1' }"); pg.evaluate('__rcKid(true, 1)')
    lean = roll = skids = rush = 0
    for _ in range(70):
        pg.evaluate('__rcStep(0.15)'); s = pg.evaluate('({ c: __rcState().cars, k: __rcState().skids, r: __game.juice.info().rushing })')
        c0 = [c for c in s['c'] if c]
        if c0: lean = max(lean, max(abs(c['roll']) for c in c0)); roll = max(roll, c0[0]['spun'])
        skids = max(skids, s['k']); rush = max(rush, s['r'])
    check(lean > 0.15 and roll > 300, f'RC: the bodies lean in bends ({lean:.2f}) and the tires roll ({roll:.0f})')
    check(skids > 0 and rush > 0.3, f'RC: skid marks ({skids}) and wind lines when really fast ({rush:.2f})')
    pg.wait_for_timeout(200); pg.screenshot(path=str(OUT / 'motion_rc.png'))

    # ---- Turbo Bike (Dec 17): the body on springs over the wheels ----
    open_game(pg, 'bike', "__bikeTrack('t1')"); pg.evaluate('__bikeKid(true, 3)')
    hv = pit = 0; shot = False
    for _ in range(160):
        pg.evaluate('__bikeStep(0.05)'); su = pg.evaluate('(__bikeState().bike.sus || {})')
        if not su: continue
        hv = max(hv, su.get('heave', 0)); pit = max(pit, abs(su.get('pitch', 0)))
        if not shot and su.get('heave', 0) > 0.15: pg.wait_for_timeout(50); pg.screenshot(path=str(OUT / 'motion_bike_land.png')); shot = True
        if pg.evaluate('__bikeState().finished'): break
    check(hv > 0.15, f'Turbo Bike: a landing sinks the springs ({hv:.2f})')
    check(pit > 0.08, f'Turbo Bike: speeding up / slowing down tips the body ({pit:.2f})')
    pg.evaluate('__bikeKid(false)')
    # wheelies: a fresh Turbo press on the ground tips the bike back on its back wheel, then it drops back
    open_game(pg, 'bike', "__bikeTrack('t1')")
    pg.keyboard.down('ArrowRight')
    for _ in range(100):
        pg.evaluate('__bikeStep(0.05)')
        st = pg.evaluate('({ v: __bikeState().bike.v, air: __bikeState().bike.air })')
        if st['v'] > 200 and not st['air']: break
    pg.keyboard.down('Space'); wh = 0; shot = False
    for _ in range(8):
        pg.evaluate('__bikeStep(0.04)'); w = pg.evaluate('__bikeState().wh'); wh = max(wh, w)
        if not shot and w > 0.2: pg.wait_for_timeout(50); pg.screenshot(path=str(OUT / 'motion_bike_wheelie.png')); shot = True
    pg.keyboard.up('Space')
    for _ in range(30): pg.evaluate('__bikeStep(0.05)')
    after = pg.evaluate('__bikeState().wh'); n = pg.evaluate('__bikeState().wheelies')
    pg.keyboard.up('ArrowRight')
    check(n >= 1 and wh > 0.15 and after < 0.05, f'Turbo Bike: Turbo pops a wheelie ({wh:.2f}) that drops back ({after:.2f})')

    # ---- Bowling Buddies ----
    def strike(pg, want):
        """roll until everything falls; True when the state `want` came by"""
        for k in range(40):
            if pg.evaluate("__bowlState().state") == 'done': pg.evaluate("__game.play({ id: 'sunny' })"); pg.wait_for_timeout(500)
            n = pg.evaluate('__bowlState().strikes'); pg.evaluate(f'__bowlTest.roll(9.5, {(k % 9 - 4) * 0.006})')
            for _ in range(90):
                pg.evaluate('__bowlTest.step(0.1)'); st = pg.evaluate('__bowlState().state')
                if st == 'replay': return True
                if st in ('aim', 'done'): break
            if pg.evaluate('__bowlState().strikes') > n: return False
        return None
    open_game(pg, 'bowl', "{ id: 'sunny' }", parent={'gfx': 'sharp'})
    check(strike(pg, 'replay') is True, 'Bowling: the first strike plays a replay')
    pg.wait_for_timeout(300); pg.evaluate('__bowlTest.step(0.5)'); pg.wait_for_timeout(200); pg.screenshot(path=str(OUT / 'motion_bowl_replay.png'))
    pg.mouse.click(640, 400); pg.wait_for_timeout(400); check(pg.evaluate('__bowlState().state') != 'replay', 'a tap skips it')
    before = pg.evaluate('__bowlTest.gpu()')
    for p in ('ice', 'pond', 'disco', 'sunny', 'ice', 'pond', 'disco', 'sunny'): pg.evaluate(f"__game.play({{ id: '{p}' }})"); pg.wait_for_timeout(350)
    after = pg.evaluate('__bowlTest.gpu()'); check(after['geometries'] <= before['geometries'] + 12 and after['textures'] <= before['textures'] + 2, f'changing alleys gives the graphics memory back {before} -> {after}')
    check(after['calls'] < 130, f"one picture of the alley = {after['calls']} drawing orders")
    open_game(pg, 'bowl', "{ id: 'sunny' }", parent={'gfx': 'sharp', 'motion': 'calm'})
    check(strike(pg, 'replay') is False, 'Calm motion: a strike without a replay')

    # ---- the diagnostics screen ----
    check(not pg.evaluate('!!window.__devtools') and pg.locator('#ar-dev').count() == 0, 'no diagnostics without ?debug')
    open_game(pg, 'space', 'SpaceData.SECTORS[0]', q='?debug'); pg.wait_for_function('window.__devtools && __devtools().calls > 5', timeout=15000 * cm.SLOW)
    d = pg.evaluate('__devtools()'); check(d['fps'] > 5 and d['draw'] > 0 and d['calls'] > 20, f'?debug: real numbers {d}')
    pg.locator('#ar-dev [data-sw=sparkles]').click(); r = pg.evaluate("(() => { const n = __game.particles.list.length; __game.particles.burst(1, 1, { count: 9 }); return __game.particles.list.length - n; })()")
    pg.locator('#ar-dev [data-sw=sparkles]').click(); r2 = pg.evaluate("(() => { const n = __game.particles.list.length; __game.particles.burst(1, 1, { count: 9 }); return __game.particles.list.length - n; })()")
    check(r == 0 and r2 == 9, f'its switch turns sparkles off and on ({r}, {r2})'); pg.screenshot(path=str(OUT / 'motion_debug.png'))
    b.close()
check(not errors, f'no JavaScript errors {errors[:3]}')
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED'); sys.exit(1 if fails else 0)
