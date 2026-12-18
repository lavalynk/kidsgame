"""Automated test: Hoop Heroes - the ball falls the right way (Keith, Nov 21: "ball isn't falling the right way").

Run:  python3 tests/test_hoops.py
Shoots a basket, a long shot, a short shot and a wild one to the side, and follows the ball (__hoopsState().balls):
  * it never jumps: from one look to the next it moves a little (before the fix a basket stopped in mid-air under the
    net and then jumped down to the ramp, and a miss jumped straight onto the ramp)
  * a basket slides down through the net, then falls, bounces on the ramp and rolls back to you
  * it never goes through the side nets or the back of the cage
  * no JavaScript errors
"""
import sys, pathlib, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 960, 'height': 540})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto((ROOT / 'hoops' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload()
    cm.to_title(pg)
    for _ in range(5):
        if not pg.evaluate('ArcadeMenus.isOpen'): break
        if cm.find(pg, 'ok'): cm.tap(pg, 'ok')
        else: pg.keyboard.press('Enter')
        pg.wait_for_timeout(500)
    pg.wait_for_function('window.__hoopsState && __hoopsState().ready', timeout=8000)
    # (Dec 17: make sure a round is really going: the ball says "ready" on the menus too, and a throw there
    # does nothing; on a slow test computer the 5 tries above could end before the game had started)
    for _ in range(10):
        if pg.evaluate("__game.state") == 'play': break
        if pg.evaluate('ArcadeMenus.isOpen') and cm.find(pg, 'ok'): cm.tap(pg, 'ok')
        else: pg.keyboard.press('Enter')
        pg.wait_for_timeout(500 * cm.SLOW)
    print('  (game:', pg.evaluate("__game.state"), ')')
    # Keith, Nov 21: the ball sat on the bottom edge, no room to pull back on a PC. Now it's higher, and a real
    # mouse pull-back of a sensible length scores (the waiting ball's middle is in the top 3/4 of the game picture)
    pg.wait_for_function('__hoopsState().ready', timeout=8000); pg.wait_for_timeout(300)
    hand = pg.evaluate('__hoopsState().hand')
    cv = pg.evaluate("(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()")
    k = cv[3] / 540
    check(hand['y'] < 540 * 0.75 and hand['y'] + hand['r'] + 100 < 540, f"the waiting ball sits higher, with room to pull back under it (y {hand['y']:.0f} of 540)")
    pull = pg.evaluate('__hoopsPerfect()') * hand['pull']
    check(60 < pull < 120, f"a basket is a pull of about {pull:.0f} dots (not a tiny twitch, not off the screen)")
    sx, sy = cv[0] + (cv[2] / 2), cv[1] + hand['y'] * k
    # (up to 3 pulls: on a slow test machine a real mouse drag can land a few dots off and rattle out; Nov 24, CI)
    made0 = pg.evaluate('__hoopsState().made'); tries = 0
    for tries in range(1, 4):
        # (Dec 17: and after GO!: the game ignores a throw during the 3-2-1, and on the slow test computers the
        # countdown could still be on, so all 3 pulls went nowhere)
        pg.wait_for_function("__game.state === 'play' && __hoopsState().ready && __hoopsState().countdown <= 0", timeout=8000 * cm.SLOW)
        shots0 = pg.evaluate('__hoopsState().shots')
        pg.mouse.move(sx, sy); pg.mouse.down()
        for i in range(1, 11): pg.mouse.move(sx, sy + pull * k * i / 10); pg.wait_for_timeout(16)
        held = pg.evaluate(f"(() => {{ const e = document.elementFromPoint({sx}, {sy}); return {{ on: e && (e.tagName + '.' + e.className), pointer: __showMe().pointer, state: __game.state, ready: __hoopsState().ready }}; }})()")
        pg.mouse.up()
        print(f'  (try {tries}: {held})')
        # (Dec 18: first wait until the game has thrown it. "No ball in the air" is also true BEFORE a slow computer's next
        # picture, so the next pull began before the game had seen this one let go, and no ball was ever thrown)
        try: pg.wait_for_function(f'__hoopsState().shots > {shots0}', timeout=4000 * cm.SLOW)
        except Exception: print('   (no throw)')
        pg.wait_for_function('__hoopsState().balls.length === 0 || __hoopsState().balls.every(b => b.state !== "fly")', timeout=6000)
        if pg.evaluate('__hoopsState().made') > made0: break
    check(pg.evaluate('__hoopsState().made') > made0, f"a real mouse pull-back of the right length scores (try {tries}, {pg.evaluate('__hoopsState().shots')} balls thrown)")
    pg.wait_for_function('__hoopsState().balls.length === 0', timeout=8000)

    # Keith, Nov 22: "the ball doesn't go the way the help line is saying": the dots must end where the ball really
    # comes down to rim height (follow a real shot frame by frame and compare)
    for pw_, ax in [(0.45, 0), (0.7, 0.6), (0.6, -0.9)]:
        pg.wait_for_function('__hoopsState().ready && __hoopsState().balls.length === 0', timeout=8000)
        guide = pg.evaluate(f'__hoopsGuide({pw_}, {ax})')
        real = pg.evaluate(f"""new Promise(res => {{ __hoopsShoot({pw_}, {ax}); let last = null;
          const look = () => {{ const b = __hoopsState().balls[0]; if (!b) return res(last);
            if (last && last.h > 2.3 && b.h <= 2.3 && !last.rim) return res({{ x: b.x, h: b.h, z: b.z }});
            if (b.state !== 'fly' || b.rim) return res(last ? {{ x: last.x, h: last.h, z: last.z, rim: true }} : null);
            last = {{ x: b.x, h: b.h, z: b.z, rim: b.rim }}; requestAnimationFrame(look); }}; look(); }})""")
        off = ((guide['x'] - real['x']) ** 2 + (guide['z'] - real['z']) ** 2) ** 0.5 if real else 9
        check(off < 0.15, f"the aim dots end where the ball really comes down (power {pw_}, aim {ax}: {off:.2f} m off)")
    # Keith: "computer is scoring way too fast and making all the shots": every rival over a whole round
    rivals = pg.evaluate("__hoopsRivals()")
    for r in rivals:
        per_sec = r['rate'] * r['acc'] * 2
        check(per_sec <= 0.85 and r['acc'] <= 0.55, f"rival {r['name']}: about {per_sec * r['time']:.0f} points in {r['time']} s (under half go in)")
        check(r['stars'][0] > per_sec * r['time'] * 1.2, f"{r['name']}: 2 stars ({r['stars'][0]}) needs more than beating them")

    # Dec 17 (visual plan): the seams roll over the top with backspin (a real round ball), not flat like a wheel
    b0, b1, b2 = pg.evaluate('[__hoopsBallBands(0), __hoopsBallBands(0.5), __hoopsBallBands(0 + Math.PI * 2)]')
    check(sum(b0) > 40 and b0 != b1 and b0 == b2, f'the ball has seams that move as it spins, and a whole turn looks the same ({sum(b0)} seam dots)')
    near = pg.evaluate('[__hoopsSeams(0), __hoopsSeams(1.1)]')
    check(all(50 < n < 120 for n in near), f'only the near half of each seam is drawn ({near} of 164 points)')
    nets = {}
    for name, js in [('basket', '__hoopsShoot(__hoopsPerfect(), 0)'), ('long', '__hoopsShoot(1.2, 0)'), ('short', '__hoopsShoot(0.45, 0)'),
                     ('wild', '__hoopsShoot(__hoopsPerfect(), 1.4)')]:
        pg.wait_for_function('__hoopsState().ready && __hoopsState().balls.length === 0', timeout=15000); pg.wait_for_timeout(200)
        made = pg.evaluate('__hoopsState().made')
        pg.evaluate(js)
        path = []
        for _ in range(120):
            pg.wait_for_timeout(25)
            st = pg.evaluate('({ b: __hoopsState().balls, n: __hoopsState().netCloth, k: __hoopsState().boardKick })')
            bs = st['b']
            nets.setdefault(name, []).append((st['n']['far'], st['k']))
            if not bs: break
            path.append(bs[0])
        jumps = [(a, c) for a, c in zip(path, path[1:]) if abs(a['h'] - c['h']) > 0.35 or abs(a['z'] - c['z']) > 0.5]
        inside = all(abs(p['x']) <= 0.89 and p['z'] <= 4.44 for p in path)
        states = []
        for p in path:
            if not states or states[-1] != p['state']: states.append(p['state'])
        check(not jumps, f"{name}: the ball never jumps ({jumps[:1]})")
        check(inside, f"{name}: the ball stays inside the cage")
        check(states[-1] == 'roll' and 'bounce' in states, f"{name}: it falls, bounces and rolls back to you ({' > '.join(states)})")
        if name == 'basket':
            check(pg.evaluate('__hoopsState().made') == made + 1 and states[:3] == ['fly', 'drop', 'bounce'], 'basket: in, through the net, then down')
    # Dec 17 (visual plan): the net is a little cloth of springs: it stretches round the ball and whips on a basket,
    # then settles; a ball that thumps the backboard makes the board shake for a moment
    far = max(f for f, k in nets.get('basket', [(0, 0)]))
    check(far > 0.03, f"basket: the net's knots move when the ball goes through (up to {far:.3f} rim widths)")
    pg.wait_for_timeout(2500)
    still = pg.evaluate('__hoopsState().netCloth')
    check(still['far'] < 0.02 and still['knots'] == 64, f"the net settles back again ({still})")
    kick = max(k for v in nets.values() for f, k in v)
    check(kick > 0.1, f"a ball that thumps the backboard makes it shake (up to {kick:.2f})")
    check(pg.evaluate('__hoopsState().boardKick') == 0, 'the backboard stops shaking')

    # Dec 17 (visual plan): after the buzzer, a basket shot in the very last second plays again in slow motion, then the
    # results. (Dec 17, Keith: "at the end of basketball it shows a slow motion shot even if you didn't shoot in the last
    # second, doesn't make sense": a basket from earlier in the round gets no replay; the round goes straight to the results.)
    WATCH = '''new Promise(res => { let s = { on: false, inNet: false, maxAge: 0 }; const t0 = performance.now();
        const look = () => { const r = __hoopsState().replay; if (r) { s.on = true; s.inNet = s.inNet || r.inNet; s.maxAge = Math.max(s.maxAge, r.age); }
          if ((s.on && !r) || __game.state !== 'play' || performance.now() - t0 > 12000) return res(s); requestAnimationFrame(look); }; look(); })'''
    # (10 s: a round this short has no 3-point bonus, so the hoop doesn't slide back while the last ball flies)
    R0 = { 'id': 'r0', 'diff': 'easy', 'name': 'Ruby Rookie', 'time': 10, 'rival': { 'name': 'Ruby', 'color': '#ef476f', 'rate': 0.4, 'acc': 0.3 }, 'stars': [16, 24] }
    for case in ('early', 'last'):
        pg.evaluate(f'__game.play({json.dumps(R0)})')
        pg.wait_for_function("__game.state === 'play' && __hoopsState().ready && __hoopsState().countdown <= 0 && !__hoopsState().over && __hoopsState().balls.length === 0", timeout=15000 * cm.SLOW)
        pg.evaluate('__game.setLite && __game.setLite(0)')
        if case == 'last': pg.evaluate('__hoopsClock(0.8)')        # (0.8 s left on the clock: a shot in the last second)
        made = pg.evaluate('__hoopsState().made'); pg.evaluate('__hoopsShoot(__hoopsPerfect(), 0)')
        pg.wait_for_function('__hoopsState().balls.every(b => b.state !== "fly")', timeout=6000)
        best = pg.evaluate('__hoopsState().best')
        check(pg.evaluate('__hoopsState().made') == made + 1, f'{case}: the basket went in')
        if case == 'early':
            check(best is None, f'early: a basket with lots of time left is not kept for a replay ({best})')
            pg.evaluate('__hoopsEnd()')
        else:
            check(best and best['frames'] > 8 and best['left'] is not None and best['left'] <= 1, f'last: the last-second basket is kept for the replay ({best})')
        lite = pg.evaluate('__game.lite()')
        seen = pg.evaluate(WATCH)
        if case == 'early':
            check(not seen['on'], f'early: no slow-motion replay after the buzzer ({seen})')
        else:
            check(seen['on'] and seen['inNet'] and seen['maxAge'] > 1.5 or lite, f'last: the buzzer basket plays again in slow motion and drops in ({seen}, lite {lite})')
        cm.wait_screen(pg, 'results', 12000)
        check(cm.screen(pg) == 'results', f'{case}: then the results')

    # Dec 17 (visual plan): a crowd of kids next to your machine cheers a basket and says "ohh" on a miss
    R1 = { 'id': 'r1', 'diff': 'easy', 'name': 'Ruby Rookie', 'time': 30, 'rival': { 'name': 'Ruby', 'color': '#ef476f', 'rate': 0.4, 'acc': 0.3 }, 'stars': [16, 24] }
    for view in ((960, 540), (844, 390)):
        pg = b.new_page(viewport={'width': view[0], 'height': view[1]})
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto((ROOT / 'hoops' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_function('window.__game')
        pg.evaluate(f'__game.play({json.dumps(R1)})')
        pg.wait_for_function("window.__hoopsFans && __hoopsState().ready && __hoopsState().countdown <= 0", timeout=15000 * cm.SLOW)
        F = pg.evaluate('__hoopsFans()')
        xs = [f['x'] for f in F['fans']]
        check(len(xs) >= 4 and all(abs(x - F['W'] / 2) >= 250 for x in xs) and all(0 < x < F['W'] for x in xs),
              f"{view[0]}x{view[1]}: {len(xs)} kids watch from beside your machine, none in front of it (W {F['W']:.0f}, x {xs})")
        if view[0] != 960: pg.close(); continue
        watch = '''new Promise(res => { let s = { up: 0, head: 0, jump: 0 }; const t0 = performance.now();
            const look = () => { for (const f of __hoopsFans().fans) { if (f.arms === 'up') s.up++; if (f.arms === 'head') s.head++; s.jump = Math.max(s.jump, f.jump); }
              if (performance.now() - t0 > 2500) return res(s); requestAnimationFrame(look); }; look(); })'''
        pg.evaluate('__hoopsShoot(__hoopsPerfect(), 0)')
        seen = pg.evaluate(watch)
        check(seen['up'] > 0 and seen['jump'] > 5, f'a basket: the kids jump and throw their arms up ({seen})')
        pg.wait_for_function('__hoopsState().ready && __hoopsState().balls.length === 0', timeout=15000)
        pg.evaluate('__hoopsShoot(__hoopsPerfect() * 0.2, 5)')   # (weak and far to the side: a sure miss, even with Easy's aim help)
        seen = pg.evaluate(watch)
        check(seen['head'] > 0, f'a miss: hands on their heads, "ohh!" ({seen})')
        pg.close()
    b.close()

check(not errors, f'no JavaScript errors ({errors[:3]})')
print(f'\n{len(fails)} failed' if fails else '\nALL PASSED')
sys.exit(1 if fails or errors else 0)
