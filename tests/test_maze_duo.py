"""Automated test: Maze for two (Dec 13, 20-point plan #16; maze/duo.js).

Run:  python3 tests/test_maze_duo.py
Checks:
  * the maze map has a "two" tile; it opens the friend picker (screen maze-two: tiles p0-<friend> / p1-<friend>,
    back + go); picks are saved (saved.two)
  * a race: the same maze twice, each player with their own friend; tablet upright = top + bottom (the top maze is
    turned round), sideways = side by side
  * TWO REAL FINGERS at once (CDP touch events with two touch points) each drag their friend along the way: both move,
    both arrive, the first gets place 1 (gold cup), the other place 2 (silver)
  * gems are collected per player; a stuck player gets the sparkle help soon after the other one arrived
  * keys on a computer: W A S D = player 1, arrows = player 2 (screen directions, also in the turned-round maze)
  * both there = the big arrow pulses; it makes a new maze; races finished are counted; back goes to the map and the
    one-player maze works again
  * phone + tablet, upright + sideways: both mazes and the middle buttons are on the screen, no JavaScript errors
Screenshots: tests/out/maze-duo-*.png
"""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'maze' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
ST = lambda pg: pg.evaluate('__mazeDuo.state()')

def fresh(pg, little=False, extra=None):
    pg.goto(URL)
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'little' if little else 'big'}]}
    pg.evaluate("([p, e]) => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); if (e) localStorage.setItem('kidsMaze.v1', e); }",
                [json.dumps(prof), extra])
    pg.reload(); pg.wait_for_timeout(400)

def open_race(pg):
    pg.click('#mapBtn'); cmenu.wait_screen(pg, 'maze-map')
    cmenu.tap(pg, 'two'); cmenu.wait_screen(pg, 'maze-two')
    cmenu.tap(pg, 'go'); pg.wait_for_timeout(400)

def spots(pg, i):
    return [pg.evaluate('([i, k]) => __mazeDuo.spot(i, k)', [i, k]) for k in pg.evaluate(f'__mazeDuo.route({i})')]

def two_fingers(pg, a, b, sub=4):
    """Two real touch points dragging at the same time: finger 1 along a, finger 2 along b (screen px)."""
    cdp = pg.context.new_cdp_session(pg)
    def path(p):
        out = [p[0]]
        for u, v in zip(p, p[1:]):
            out += [(u[0] + (v[0] - u[0]) * s / sub, u[1] + (v[1] - u[1]) * s / sub) for s in range(1, sub + 1)]
        return out
    pa, pb = path(a), path(b)
    n = max(len(pa), len(pb))
    pts = lambda i: [{'x': pa[min(i, len(pa) - 1)][0], 'y': pa[min(i, len(pa) - 1)][1], 'id': 1},
                     {'x': pb[min(i, len(pb) - 1)][0], 'y': pb[min(i, len(pb) - 1)][1], 'id': 2}]
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pts(0)})
    mid = None
    for i in range(1, n):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts(i)})
        if i == n // 3: mid = ST(pg)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    pg.wait_for_timeout(150)
    return mid

def fits(pg):
    return pg.evaluate("""() => {
      const W = innerWidth, H = innerHeight, r = e => e.getBoundingClientRect();
      const on = b => b.left >= -1 && b.top >= -1 && b.right <= W + 1 && b.bottom <= H + 1 && b.width > 40;
      const m = [...document.querySelectorAll('.duo-half svg')].map(r), btn = [...document.querySelectorAll('.duo-mid .round-btn')].map(r);
      const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      return { on: m.every(on) && btn.every(on), apart: !hit(m[0], m[1]) && !btn.some(b => m.some(x => hit(b, x))),
               size: Math.round(Math.min(...m.map(x => x.width))), btn: Math.round(Math.min(...btn.map(x => x.width))),
               stacked: m[0].bottom <= m[1].top + 1, side: m[0].right <= m[1].left + 1 };
    }""")

with sync_playwright() as pw:
    b = pw.chromium.launch()
    # ---------------- a tablet held upright, real fingers ----------------
    ctx = b.new_context(viewport={'width': 820, 'height': 1180}, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    fresh(pg)
    pg.click('#mapBtn'); cmenu.wait_screen(pg, 'maze-map')
    check(cmenu.find(pg, 'two') is not None, 'map: a "two" tile (Maze for two)')
    cmenu.tap(pg, 'two'); cmenu.wait_screen(pg, 'maze-two')
    ids = [i['attr'] for i in cmenu.items(pg)]
    check({'p0-bee', 'p0-bunny', 'p1-bee', 'p1-bunny', 'back', 'go'} <= set(ids), f'picker: both players\' friends + back + go ({len(ids)} things)')
    check(not any(a.startswith('p0-') and a.endswith(('frog', 'owl', 'penguin')) for a in ids), 'picker: only the friends you have')
    cmenu.tap(pg, 'p0-mouse', touch=True); pg.wait_for_timeout(250); cmenu.wait_screen(pg, 'maze-two')
    picked = [i['attr'] for i in cmenu.items(pg) if i.get('picked')]
    check(sorted(picked) == ['p0-mouse', 'p1-bunny'], f'picking a friend for player 1 ({picked})')
    pg.screenshot(path=str(OUT / 'maze-duo-picker-tablet.png'))
    cmenu.tap(pg, 'go', touch=True); pg.wait_for_timeout(500)
    st = ST(pg)
    check(st is not None and [p['friend'] for p in st['players']] == ['mouse', 'bunny'], 'race on: mouse + bunny')
    check(pg.evaluate("JSON.parse(localStorage.getItem('kidsMaze.v1')).two") == ['mouse', 'bunny'], 'the picks are saved')
    check(st['upright'] and st['players'][0]['flip'] and not st['players'][1]['flip'], 'upright: the top maze is turned round, the bottom one not')
    f = fits(pg)
    check(f['on'] and f['apart'] and f['stacked'] and f['size'] > 380 and f['btn'] >= 60, f'upright tablet: top + bottom, big mazes, buttons fit {f}')
    check(st['N'] >= 7 and len(pg.evaluate('__mazeDuo.route(0)')) >= 11, f'a race-sized maze (N {st["N"]}, way {len(pg.evaluate("__mazeDuo.route(0)"))} steps)')
    a, c = spots(pg, 0), spots(pg, 1)
    check(a[0][1] < 560 and c[0][1] > 620, 'each start is in its own half')
    pg.screenshot(path=str(OUT / 'maze-duo-start-tablet.png'))
    # both fingers at once; player 2's finger goes the same way but player 1 gets a head start (shorter list = done first)
    mid = two_fingers(pg, a, c)
    check(mid and all(p['moves'] > 0 and not p['won'] for p in mid['players']), f'both friends move at the same time (mid-way: {mid and [p["moves"] for p in mid["players"]]})')
    st = ST(pg)
    check(all(p['won'] for p in st['players']) and st['finished'] == 2, 'two real fingers: both arrive')
    check(sorted(p['place'] for p in st['players']) == [1, 2] and all(p['badge'] for p in st['players']), f'places 1 + 2, a cup each ({[p["place"] for p in st["players"]]})')
    pg.wait_for_timeout(900)
    check(ST(pg)['both'], 'both there: the big arrow pulses')
    check(ST(pg)['saved'] == 1, 'races finished counted (saved.duo)')
    pg.screenshot(path=str(OUT / 'maze-duo-done-tablet.png'))
    # again
    old = ST(pg)
    pg.click('#duoAgain'); pg.wait_for_timeout(300); st = ST(pg)
    check(st['finished'] == 0 and not st['both'] and all(not p['won'] and p['moves'] == 0 for p in st['players']), 'the arrow = a new race')
    # gems + one finger at a time: player 2 collects a gem, player 1 doesn't; player 2 wins, player 1 then gets help
    # (the way to a gem can run past the other gem, or even through the treat: pick the gem whose way does neither,
    #  and count the gems that way really passes, so the check doesn't depend on how the maze came out)
    ways = [(g, pg.evaluate('([a, b]) => __mazeTest.route(a, b)', [st['start'], g])) for g in st['gems']]
    ways.sort(key=lambda w: (st['goal'] in w[1], sum(1 for o in st['gems'] if o in w[1])))
    gem, r = ways[0]
    if st['goal'] in r: r = r[:r.index(st['goal'])]
    want = sum(1 for o in st['gems'] if o in r)
    for k in r: pg.evaluate('([i, k]) => __mazeDuo.step(i, k)', [1, k])
    st = ST(pg)
    check(want >= 1 and st['players'][1]['gems'] == want and st['players'][0]['gems'] == 0, f'a gem is collected only in that player\'s maze ({st["players"][1]["gems"]} of {want})')
    for k in pg.evaluate('__mazeDuo.route(1)')[1:]: pg.evaluate('([i, k]) => __mazeDuo.step(i, k)', [1, k])
    st = ST(pg)
    check(st['players'][1]['won'] and st['players'][1]['place'] == 1 and not st['players'][0]['won'], 'player 2 first: gold, player 1 still going')
    check(pg.evaluate("document.querySelector('#duo1 .duo-gems svg') !== null"), 'the gem shows next to the cup')
    pg.wait_for_timeout(3600)
    check(ST(pg)['players'][0]['hint'], 'the other player gets the sparkle help soon')
    pg.screenshot(path=str(OUT / 'maze-duo-help-tablet.png'))
    # back to the map, then the one-player maze still works
    pg.click('#duoBack'); pg.wait_for_timeout(300)
    check(cmenu.screen(pg) == 'maze-map' and ST(pg) is None, 'back: the map, the race is off')
    cmenu.tap(pg, 'back'); pg.wait_for_timeout(300)
    s1 = pg.evaluate('__mazeState()')
    r = pg.evaluate('([a, b]) => __mazeTest.route(a, b)', [s1['here'], s1['goal']])
    for k in r: pg.evaluate('k => __mazeTest.step(k)', k)
    check(pg.evaluate('__mazeState().won') and not pg.evaluate("document.body.classList.contains('duo')"), 'the one-player maze works again afterwards')
    # turning the tablet sideways mid-race: side by side, nothing turned round
    pg.click('#mapBtn'); cmenu.wait_screen(pg, 'maze-map'); cmenu.tap(pg, 'two'); cmenu.wait_screen(pg, 'maze-two'); cmenu.tap(pg, 'go'); pg.wait_for_timeout(300)
    pg.set_viewport_size({'width': 1180, 'height': 820}); pg.wait_for_timeout(400)
    st = ST(pg); f = fits(pg)
    check(not st['upright'] and not any(p['flip'] for p in st['players']) and f['side'] and f['on'] and f['apart'], f'turned sideways: side by side, both upright {f}')
    a, c = spots(pg, 0), spots(pg, 1)
    two_fingers(pg, a, c)
    check(all(p['won'] for p in ST(pg)['players']), 'sideways: two fingers, both arrive')
    pg.screenshot(path=str(OUT / 'maze-duo-sideways-tablet.png'))
    ctx.close()

    # ---------------- a computer: keys ----------------
    pg = b.new_page(viewport={'width': 1280, 'height': 800}); pg.on('pageerror', lambda e: errors.append(str(e)))
    fresh(pg); open_race(pg)
    dirs = {(1, 0): ('d', 'ArrowRight'), (-1, 0): ('a', 'ArrowLeft'), (0, 1): ('s', 'ArrowDown'), (0, -1): ('w', 'ArrowUp')}
    ok = True
    for i in (0, 1):
        for _ in range(60):
            st = ST(pg); p = st['players'][i]
            if p['won']: break
            nxt = pg.evaluate(f'__mazeDuo.route({i})')[1]
            (x1, y1), (x2, y2) = [tuple(map(int, k.split(','))) for k in (p['here'], nxt)]
            pg.keyboard.press(dirs[(x2 - x1, y2 - y1)][i])
            if ST(pg)['players'][i]['here'] != nxt: ok = False; break
    st = ST(pg)
    check(ok and all(p['won'] for p in st['players']), 'keys: W A S D walk player 1, the arrows walk player 2, both arrive')
    pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
    check(ST(pg)['finished'] == 0, 'Enter = a new race once both are there')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    try: cmenu.wait_screen(pg, 'maze-map', 3000); on_map = True
    except Exception: on_map = False
    check(ST(pg) is None and on_map, f'Escape = back to the map ({cmenu.screen(pg)})')
    pg.close()

    # upright with keys: the top maze is turned round, so "d" (screen right) = left in its maze
    pg = b.new_page(viewport={'width': 800, 'height': 1200}); pg.on('pageerror', lambda e: errors.append(str(e)))
    fresh(pg); open_race(pg)
    st = ST(pg); p = st['players'][0]
    nxt = pg.evaluate('__mazeDuo.route(0)')[1]
    (x1, y1), (x2, y2) = [tuple(map(int, k.split(','))) for k in (p['here'], nxt)]
    key = dirs[(x1 - x2, y1 - y2)][0]     # the opposite key, because the maze is upside down
    before = pg.evaluate('([i, k]) => __mazeDuo.spot(i, k)', [0, p['here']])
    pg.keyboard.press(key)
    after = pg.evaluate('([i, k]) => __mazeDuo.spot(i, k)', [0, ST(pg)['players'][0]['here']])
    want = {'d': (1, 0), 'a': (-1, 0), 's': (0, 1), 'w': (0, -1)}[key]
    moved = (after[0] - before[0], after[1] - before[1])
    check(ST(pg)['players'][0]['here'] == nxt and moved[0] * want[0] + moved[1] * want[1] > 10, f'turned-round maze: "{key}" moves the friend that way ON THE SCREEN')
    pg.close()

    # ---------------- phones + a little kid ----------------
    for name, vp in [('phone-up', {'width': 390, 'height': 844}), ('phone-side', {'width': 844, 'height': 390})]:
        ctx = b.new_context(viewport=vp, has_touch=True, is_mobile=True)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
        fresh(pg, little=True); open_race(pg)
        f = fits(pg); st = ST(pg)
        check(f['on'] and f['apart'] and f['size'] > 150, f'{name}: both mazes + buttons on the screen {f}')
        check(st['N'] == 6 and len(st['gems']) == 1, f'{name}: little kid = a smaller maze (N {st["N"]}), one gem')
        two_fingers(pg, spots(pg, 0), spots(pg, 1))
        check(all(p['won'] for p in ST(pg)['players']), f'{name}: two fingers, both arrive')
        pg.screenshot(path=str(OUT / f'maze-duo-{name}.png'))
        ctx.close()
    b.close()

check(not errors, f'no JavaScript errors {errors[:3]}')
print(f'\n{len(fails)} failed' if fails else '\nall passed')
sys.exit(1 if fails else 0)
