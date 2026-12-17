"""Automated test: Mini RC Racers - Paint Party (Dec 17, Keith: "make the game better ... more colors").

Run:  python3 tests/test_rc_paint.py
Checks:
  * the Fun page has a Paint Party tile -> 4 arenas (tiles party-<arena>)
  * a party starts with 4 cars in 4 colors you can tell apart, no hearts, no items, no boosts
  * driving paints the floor in your color (your share grows); driving over someone's paint takes it
  * a gift box is a paint bomb: a big splat, never an item
  * the ring of flowers never closes in
  * after 60 seconds: time's up, results with Again + Menu, the most paint wins; a win = a house coin
    the first time + the Neon Orange paint
  * little kids: a wider brush
  * phones: the arena tiles fit; no JavaScript errors
Screenshots land in tests/out/ (rc-paint-*.png).
"""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'rc' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
PT = lambda pg: pg.evaluate('__rcState().paint')

def open_rc(pg, age='big', data=None):
    pg.goto(URL)
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': age}]}
    pg.evaluate("([p, d]) => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); if (d) localStorage.setItem('kidsArcade.v1', d); }",
                [json.dumps(prof), json.dumps({'games': {'rc': {'data': data}}}) if data else None])
    pg.reload(); pg.wait_for_timeout(400)
    pg.wait_for_function("window.ArcadeMenus && ArcadeMenus.isOpen && ArcadeMenus.screen().startsWith('rc-') && ArcadeMenus.list().length > 0", timeout=8000 * cm.SLOW)

def party(pg, arena='yard', go=True):
    pg.evaluate(f"__game.play({{ id: 'pp-{arena}' }})")
    pg.wait_for_function("typeof __rcStep === 'function' && __rcState().mode === 'battle' && __rcState().paint && __rcState().raceTime === 0")
    if go: pg.evaluate('__rcStep(3.4)')

# drive the player straight from where it is (all other cars parked far away + still)
DRIVE = """([x, y, a]) => { const [mx, my] = __rcBattle.mid, cs = __rcCars();
  for (const c of cs) { c.ai && (c.ai.t = 99); if (!c.isPlayer) { c.stats.top = 0; c.stats.accel = 0; c.vx = c.vy = 0; c.x = mx - 900 + cs.indexOf(c) * 30; c.y = my - 300; } }
  const p = cs.find(c => c.isPlayer); p.x = mx + x; p.y = my + y; p.a = a; p.vx = Math.cos(a) * 200; p.vy = Math.sin(a) * 200; p.lastPaint = null; }"""

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errors.append(str(e)))

    # ---- the menu: Fun page -> Paint Party -> 4 arenas
    open_rc(pg)
    cm.wait_screen(pg, 'rc-main')
    check(cm.count(pg, '[data-menu=paint]') == 1, 'a Paint Party tile (on the Fun page)')
    cm.click(pg, '[data-menu=paint]'); pg.wait_for_timeout(300)
    cm.wait_screen(pg, 'rc-paint')
    tiles = [cm.find(pg, f'party-{a}') for a in ['yard', 'snow', 'candy', 'beach']]
    check(all(tiles), 'Paint Party: 4 arena tiles')
    pg.screenshot(path=str(OUT / 'rc-paint-menu.png'))
    cm.tap(pg, 'party-snow')
    pg.wait_for_function("__rcState().paint && __rcState().track === 'hb-snow'", timeout=8000 * cm.SLOW)
    check(True, 'tapping an arena starts a Paint Party there')

    # ---- the start: 4 cars, 4 colors, no hearts
    open_rc(pg, data={'paint': 'pink'})
    party(pg)
    st = pg.evaluate('__rcState()')
    cols = st['paint']['colors']
    def close(a, b):
        p = [int(a[i:i + 2], 16) for i in (1, 3, 5)]; q = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
        return sum((p[i] - q[i]) ** 2 for i in range(3)) ** 0.5 < 110
    check(len(cols) == 4 and not any(close(cols[i], cols[j]) for i in range(4) for j in range(i + 1, 4)), f'4 cars in 4 different colors ({cols})')
    check(all(v == 0 for v in st['battle']['hearts'].values()), 'no hearts in a Paint Party')
    check(st['paint']['left'] > 59, f"a 60 second clock ({st['paint']['left']})")
    r0 = pg.evaluate('__rcState().battle.ring')

    # ---- driving paints
    pg.evaluate(DRIVE, [-500, 300, 0])
    s0 = PT(pg)['share']['You']
    pg.evaluate("__rcCars().find(c => c.isPlayer).item = null; __rcAuto(false)")
    pg.keyboard.down('ArrowUp'); pg.evaluate('__rcStep(1.5)'); pg.keyboard.up('ArrowUp')
    s1 = PT(pg)['share']['You']
    check(s1 > s0 + 1, f'driving paints the floor in your color ({s0}% -> {s1}%)')

    # driving over someone else's paint takes it
    grape = [n for n in PT(pg)['share'] if n != 'You'][0]
    pg.evaluate(f"""() => {{ const [mx, my] = __rcBattle.mid, cs = __rcCars(), r = cs.find(c => c.name === {json.dumps(grape)}), p = cs.find(c => c.isPlayer);
      r.x = p.x; r.y = p.y; r.vx = r.vy = 0; r.lastPaint = null; p.x = mx + 600; p.y = my - 600; p.vx = p.vy = 0; p.lastPaint = null; }}""")
    pg.evaluate('__rcStep(0.05)')
    g1 = PT(pg)['share'][grape]
    check(g1 > 0, f'a car standing on your paint paints over it ({grape}: {g1}%)')

    # ---- a gift box = a paint bomb, never an item
    sp0 = PT(pg)['splats']; me0 = PT(pg)['share']['You']
    pg.evaluate("""() => { const p = __rcCars().find(c => c.isPlayer), b = __rcBattle.boxes().find(o => o.t <= 0);
      p.x = b.x; p.y = b.y; p.vx = p.vy = 0; p.item = null; p.lastPaint = null; }""")
    pg.evaluate('__rcStep(0.1)')
    pt = PT(pg)
    check(pt['splats'] > sp0 and pt['share']['You'] > me0 + 1, f"a gift box is a paint bomb ({sp0} -> {pt['splats']} splats, {me0}% -> {pt['share']['You']}%)")
    check(pg.evaluate("__rcCars().find(c => c.isPlayer).item") is None, '... and never an item')

    # ---- the whole party, the computer drivers paint too; the ring stays put; no boosts
    pg.evaluate("__rcCars().forEach(c => { c.ai && (c.ai.t = 0); if (!c.isPlayer) { c.stats.top = __rcCars().find(o => o.isPlayer).stats.top * 0.9; c.stats.accel = __rcCars().find(o => o.isPlayer).stats.accel; } })")
    pg.evaluate('__rcAuto(true)')
    boosts = 0
    for _ in range(10):
        pg.evaluate('__rcStep(2)')
        boosts += pg.evaluate("__rcCars().filter(c => c.boost > 0).length")
    pt = PT(pg)
    check(all(v > 0.5 for v in pt['share'].values()), f"every car paints ({pt['share']})")
    check(pg.evaluate('__rcState().battle.ring') == r0, 'the ring of flowers never closes in')
    check(boosts == 0, 'no boosts in a Paint Party')
    pg.screenshot(path=str(OUT / 'rc-paint-play.png'))

    # ---- time's up: results; the player wins (we make sure): a house coin + Neon Orange
    house0 = pg.evaluate("Arcade.store.load().houseBonus || 0")
    pg.evaluate("__rcAuto(true)")
    pg.evaluate("""() => { for (const c of __rcCars()) if (!c.isPlayer) { c.stats.top = 0; c.stats.accel = 0; c.vx = c.vy = 0; } }""")
    pg.evaluate('__rcStep(50)')
    pt = PT(pg)
    check(pt['over'] and pt['left'] == 0, "after 60 seconds: time's up")
    pg.evaluate('__rcStep(3)')
    cm.wait_screen(pg, 'results')
    check(cm.find(pg, 'again') is not None and cm.find(pg, 'menu') is not None, 'results: Again + Menu')
    d = pg.evaluate("Arcade.store.load().games.rc.data")
    check(pt['order'][0] == 'You' and d.get('paintWins') == 1 and d.get('paintWon', {}).get('yard'), f"the most paint wins ({pt['order']}, {pt['share']})")
    check(pg.evaluate("Arcade.store.load().houseBonus || 0") == house0 + 1, 'the first win in an arena: a house coin')
    check(d.get('paintBest', {}).get('yard', 0) > 20, f"your best share is kept ({d.get('paintBest')})")
    pg.screenshot(path=str(OUT / 'rc-paint-results.png'))
    cm.tap(pg, 'again')
    pg.wait_for_function("__rcState().paint && __rcState().raceTime === 0", timeout=8000 * cm.SLOW)
    check(PT(pg)['share']['You'] == 0, 'Again starts a fresh, clean floor')

    # ---- a Heart Battle after a Paint Party is a normal Heart Battle again
    pg.evaluate("__game.play({ id: 'hb-yard' })")
    pg.wait_for_function("__rcState().mode === 'battle' && __rcState().raceTime === 0")
    st = pg.evaluate('__rcState()')
    check(st['paint'] is None and st['battle']['hearts']['You'] == 4, 'Heart Battle afterwards: hearts again, no paint')

    # ---- little kids: a wider brush
    open_rc(pg, age='little')
    party(pg)
    pg.evaluate(DRIVE, [-500, 300, 0])
    pg.evaluate('__rcStep(1.5)')
    little = PT(pg)['share']['You']
    check(little > s1 - s0, f'little kids: a wider brush ({little}% vs {s1 - s0}% in 1.5 s)')

    # ---- phones
    for name, vp in [('phone-wide', {'width': 844, 'height': 390}), ('phone-up', {'width': 390, 'height': 844})]:
        ctx = b.new_context(viewport=vp, has_touch=True, is_mobile=True)
        p = ctx.new_page(); p.on('pageerror', lambda e: errors.append(str(e)))
        open_rc(p)
        cm.click(p, '[data-menu=paint]'); p.wait_for_timeout(300)
        cm.wait_screen(p, 'rc-paint')
        boxes = [cm.find(p, f'party-{a}') for a in ['yard', 'snow', 'candy', 'beach']]
        check(all(bx and bx['x'] >= 0 and bx['x'] + bx['w'] <= vp['width'] + 1 and bx['w'] >= 70 for bx in boxes), f'{name}: the 4 arena tiles fit')
        p.screenshot(path=str(OUT / f'rc-paint-{name}-menu.png'))
        party(p)
        p.evaluate('__rcAuto(true); __rcStep(8)'); p.wait_for_timeout(300)
        p.screenshot(path=str(OUT / f'rc-paint-{name}.png'))
        ctx.close()
    b.close()

if errors: print('JS errors:', errors)
print(f'{len(fails)} failed' if fails else 'ALL PASSED')
sys.exit(1 if fails or errors else 0)
