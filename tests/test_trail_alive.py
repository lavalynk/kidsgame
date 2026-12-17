"""Automated test: Treasure Trail's characters, vines and temple light move like they're alive (Dec 17, visual plan).

Run:  python3 tests/test_trail_alive.py        (~2 min)
Checks:
  * the explorer: poses blend (running, jumping, landing, on the vine, climbing, riding a hippo), he turns round smoothly, looks at
    what matters, waves by himself when he stands still, cheers at camp while the film bars close in
  * a snake sleeps until you come near, watches you, ducks when you fly over, says "oh!" when you bump into it
  * a hippo sinks a little when you land on it, holds its breath before it dives
  * the bat's wings beat smoothly; the vine bows, shakes when you grab on and let go; the thin vines swing when you jump through
  * the temple dust is stirred up when you run through it
  * the film bars + the name at the start, the name only on a new adventure
  * Calm motion: no shaking vines, the body still hangs on; NO rule changed: the vine's handle + a bump are where they were
Screenshots: tests/out/trail-alive-*.png
"""
import pathlib
from playwright.sync_api import sync_playwright
from cmenu import SLOW
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

def open_game(b, calm=False, thumb=False, size=(960, 540)):
    ctx = b.new_context(viewport={'width': size[0], 'height': size[1]}, reduced_motion='reduce' if calm else 'no-preference')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto((ROOT / 'trail' / 'index.html').as_uri())
    if thumb:
        pg.evaluate("localStorage.setItem('kidsArcade.profiles', JSON.stringify({ active: 'p1', list: [{ id: 'p1', name: '', pet: 'cat', color: '#ef476f', age: 'big', thumb: true }] }))"); pg.reload()
    pg.wait_for_timeout(700)
    return pg
def play(pg, aid, room=0):
    pg.evaluate(f"document.activeElement && document.activeElement.blur(); __game.play(__trailDebug.ADVENTURES.find(a => a.id === '{aid}'))")
    pg.wait_for_function(f"window.__trailState && __trailState().rooms === __trailDebug.ADVENTURES.find(a => a.id === '{aid}').rooms.length && __game.state === 'play'")
    if room: pg.evaluate(f'__trailTest.goRoom({room})')
    pg.wait_for_timeout(150)
life = lambda pg: pg.evaluate('__trailLife()')
def until(pg, js, what, secs=10):
    try: pg.wait_for_function(js, timeout=secs * 1000 * SLOW, polling=16); check(True, what); return True
    except Exception: check(False, what + ' ' + str(pg.evaluate('JSON.stringify(__trailLife())'))[:500]); return False

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = open_game(b)

    # ---- the start: film bars + the name, once ----
    play(pg, 'river')
    f = life(pg)['film']; check(f['on'] and f['name'] == 'River Run', f'film bars + the name at the start of a new adventure ({f})')
    pg.wait_for_timeout(600); pg.screenshot(path=str(OUT / 'trail-alive-start.png'))
    play(pg, 'river'); f = life(pg)['film']; check(f['on'] and not f['name'], f'the same one again: bars, no name ({f})')

    # ---- the explorer ----
    pg.keyboard.down('ArrowRight'); until(pg, "__trailLife().hero.now === 'run'", 'he runs')
    pg.keyboard.press('Space'); until(pg, "__trailLife().hero.now === 'up'", 'he jumps'); until(pg, "__trailLife().hero.shot === 'land'", 'his knees bend as he lands')
    pg.keyboard.up('ArrowRight')
    # turning: the face passes through the middle instead of flipping
    r = pg.evaluate("""() => new Promise(done => { const seen = []; dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft', key: 'ArrowLeft' }));
      const iv = setInterval(() => { seen.push(__trailLife().hero.turn); if (seen.length > 60) { clearInterval(iv); dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowLeft', key: 'ArrowLeft' })); done(seen); } }, 8); })""")
    check(min(r) < -0.8 and any(-0.8 < v < 0.8 for v in r), f'he turns round smoothly ({[round(v, 2) for v in r[::8]]})')
    pg.evaluate("__trailTest.goRoom(0)")
    until(pg, "['look', 'wave', 'stretch', 'hum'].includes(__trailLife().hero.shot)", 'standing still he looks about, waves, stretches or hums by himself', 14)

    # ---- the snake ----
    pg.evaluate("__trailTest.goRoom(1)"); pg.wait_for_timeout(200)
    check(life(pg)['snakes'][0]['now'] == 'idle', 'far away: the snake sleeps')
    pg.evaluate("__trailTest.player().x = 360; __trailTest.player().face = 1"); until(pg, "(() => { const s = __trailLife().snakes[0]; return s.now === 'watch' && s.eye > 0.9 && s.rise > 0.9 && s.face < 0; })()", 'near: it wakes up and looks at you')
    until(pg, '__trailLife().hero.lookX > 0.3', 'and he looks at the snake')
    pg.screenshot(path=str(OUT / 'trail-alive-snake.png'))
    pg.evaluate("(() => { const p = __trailTest.player(); p.x = 450; p.y -= 110; p.vy = -60; p.vx = 120; p.onGround = false; })()")
    until(pg, "__trailLife().snakes[0].now === 'duck'", 'you fly over it: it ducks')
    until(pg, "__trailLife().snakes[0].face > 0.5", 'and turns its head after you')
    pg.evaluate("(() => { const p = __trailTest.player(); p.x = 455; p.y = __trailDebug.GROUND - 56; p.vy = 0; p.invuln = 0; })()")
    until(pg, "__trailLife().snakes[0].shot === 'hiss' && __trailLife().hero.now === 'hurt'", 'a bump: "oh!"')

    # ---- the hippo ----
    play(pg, 'river', 5)
    pg.evaluate("(() => { const p = __trailTest.player(); p.x = 403; p.y -= 60; p.onGround = false; })()")
    until(pg, "__trailLife().hippos[0].sink > 3 && __trailLife().hero.now === 'ride'", 'the hippo gives way under him, he finds his balance')
    s = life(pg)['hero']['sink']; y = pg.evaluate('__trailState().y'); check(0 < s < 8 and y == 304, f'only the picture sinks, the rules stay ({s:.1f}, y {y})')
    pg.screenshot(path=str(OUT / 'trail-alive-hippo.png'))
    play(pg, 'temple', 3)                                  # (Normal: these hippos dive)
    until(pg, "__trailLife().hippos.some(h => h.now === 'breath' && h.puff > 0.5)", 'before it dives it holds its breath (cheeks full)')
    until(pg, "__trailLife().hippos.some(h => h.now === 'dip')", 'then it dives')

    # ---- the bat ----
    play(pg, 'river', 6)
    r = pg.evaluate("() => new Promise(done => { const a = []; const iv = setInterval(() => { a.push(__trailLife().bats[0].flap); if (a.length > 40) { clearInterval(iv); done(a); } }, 10); })")
    steps = [q - w for w, q in zip(r, r[1:]) if q != w]
    check(steps and min(steps) > 0 and max(steps) < 2 * SLOW, f"the bat's wings beat smoothly (biggest step {max(steps or [9]):.2f})")

    # ---- the temple dust ----
    play(pg, 'temple', 0); d0 = life(pg)['dust']
    pg.evaluate("__trailTest.player().x = 60"); pg.keyboard.down('ArrowRight')
    until(pg, f"__trailLife().dust > {d0} + 20", 'running through the sunbeams stirs up the dust'); pg.keyboard.up('ArrowRight')
    pg.screenshot(path=str(OUT / 'trail-alive-temple.png'))

    # ---- the thin vines ----
    play(pg, 'deep'); n = life(pg)['hangers']; check(n['n'] == 7 and n['swing'] == 0, f"seven thin vines hang in the leaves, still ({n['n']}, {n['swing']})")
    pg.evaluate("""() => { const p = __trailTest.player(), q = __trailLife().hangers.at.filter(a => a[0] > 120 && a[0] < 840 && a[1] > 175).sort((a, b) => b[1] - a[1])[0] || __trailLife().hangers.at[0];
      p.x = q[0] - 80; p.y = 150; p.vx = 280; p.vy = -120; p.onGround = false; }""")
    until(pg, "__trailLife().hangers.hits > 0 && __trailLife().hangers.swing > 0.08", 'jumping through one makes it swing', 4)

    # ---- camp ----
    i = pg.evaluate("__trailDebug.ADVENTURES[0].rooms.length - 1"); play(pg, 'river', i)
    pg.evaluate("__trailTest.player().x = 640"); pg.keyboard.down('ArrowRight')
    until(pg, "__trailLife().ended && __trailLife().hero.now === 'cheer'", 'at camp he cheers while the film bars close in'); pg.keyboard.up('ArrowRight')
    pg.wait_for_timeout(350); pg.screenshot(path=str(OUT / 'trail-alive-camp.png'))
    a = life(pg)['hero']['v']['bob']; pg.wait_for_timeout(120); check(life(pg)['hero']['v']['bob'] != a, 'and keeps moving although the round is over')
    pg.context.close()

    # ---- the big vine (one thumb: a tap waits for the vine, so it always grabs), normal + Calm ----
    for calm in (False, True):
        pg = open_game(b, calm=calm, thumb=True); play(pg, 'river', 2); who = 'Calm: ' if calm else ''
        pg.evaluate("window.__bow = 0; setInterval(() => { const l = __trailLife(), v = l.vines[0]; if (v) window.__bow = Math.max(window.__bow, Math.abs(v.bend)); }, 16)")
        pg.evaluate("window.__tap = setInterval(() => { if (__trailState().mode === 'walk' && __trailState().x < 300 && __trailState().x > 200) for (const k of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(k, { code: 'Space', key: ' ' })); }, 300)")
        if until(pg, "__trailState().mode === 'vine'", who + 'he grabs the vine', 25):
            v = life(pg); pg.wait_for_timeout(250); v2 = life(pg)
            pg.screenshot(path=str(OUT / f"trail-alive-vine{'-calm' if calm else ''}.png"))
            check(v2['hero']['now'] == 'vine', who + 'and hangs on')
            if calm: check(v['vines'][0]['rip'] == 0, 'Calm: the vine does not shake')
            else: check(v['vines'][0]['rip'] > 0.1 and v2['vines'][0]['dip'] > 1, f"the vine shakes and the branch dips ({v['vines'][0]}, {v2['vines'][0]})")
            off = pg.evaluate("(() => { const p = __trailTest.player(), t = p.vine && __trailTest.vineTip(p.vine); return t ? Math.hypot(p.x + 17 - t.x, p.y + 14 - t.y) : 0; })()")
            check(off < 0.01, who + f'his real spot is still the handle ({off})')
            check(pg.evaluate('__bow') > 5, who + f"the vine bows while it swings ({pg.evaluate('__bow'):.1f})")
        pg.context.close()

    # ---- a phone held sideways ----
    pg = open_game(b, size=(844, 390)); play(pg, 'falls', 1); pg.wait_for_timeout(500); pg.screenshot(path=str(OUT / 'trail-alive-phone.png')); pg.context.close()
    b.close()
check(not errors, f'no JavaScript errors {errors[:3]}')
print('\nALL GOOD' if not fails else f'\n{len(fails)} FAILED: {fails}')
raise SystemExit(1 if fails else 0)
