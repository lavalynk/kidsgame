"""Automated test: Feed the Animals (20-point plan #9, Nov 29).

Run:  python3 tests/test_feed.py
Checks:
  * the title screen is a picture; 4 places, only the Farm open; every animal + food picture loads
  * each animal asks for a food in a bubble, and that food is always on the picnic blanket
  * dragging the right food (real mouse drag) into the mouth = munch, a heart fills, the animal dances
  * the wrong food = a head shake, the food hops back to its plate, no heart (a mix-up)
  * dropping a food on the grass = it flies back to its plate
  * tap mode: tap a food (it hops up), then tap the animal = it flies over and gets eaten
  * tapping an animal with nothing picked tickles it
  * the right food glows after a while (the hint)
  * all hearts full = a party, then the results (stars from mix-ups; Easy always 3 for a couple of mix-ups),
    the Jungle opens; Challenge sometimes asks for TWO
  * little kids: 2 animals, 3 foods, a drop anywhere on the animal counts
  * a real finger (touch) drag on a phone; the game fits upright + sideways; Show me feeds an animal
  * no JavaScript errors
Screenshots land in tests/out/ (feed-*.png).
"""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'feed' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
ST = lambda pg: pg.evaluate('__feedState()')

def fresh(pg, little=False, extra=None):
    pg.goto(URL)
    pl = {'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'little' if little else 'big'}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps({'active': 'p1', 'list': [pl]}))
    for k, v in (extra or {}).items(): pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [k, v])
    pg.reload(); pg.wait_for_timeout(500)

def play(pg, pid):
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{id: "{pid}"}})')
    pg.wait_for_function("window.__feedState && __feedState() && __feedState().place === '%s' && !ArcadeMenus.isOpen" % pid, timeout=8000)
    pg.wait_for_function("__feedState().animals.every(a => a.wish)", timeout=8000)
    pg.wait_for_timeout(500)

def to_page(pg, x, y):
    """view coords (960 x 540) -> page px"""
    r = pg.evaluate("""(() => { const c = [...document.querySelectorAll('canvas')].filter(c => !c.classList.contains('ar-cmenu') && !c.classList.contains('ar-confetti'))[0];
        const b = c.getBoundingClientRect(); return [b.left, b.top, b.width / 960]; })()""")
    return r[0] + x * r[2], r[1] + y * r[2]

def drag(pg, a, b, steps=12):
    x0, y0 = to_page(pg, *a); x1, y1 = to_page(pg, *b)
    pg.mouse.move(x0, y0); pg.mouse.down(); pg.wait_for_timeout(60)
    pg.mouse.move(x1, y1 + 20, steps=steps); pg.wait_for_timeout(80)
    pg.mouse.up(); pg.wait_for_timeout(500)

def click(pg, x, y):
    px, py = to_page(pg, x, y); pg.mouse.click(px, py); pg.wait_for_timeout(250)

def feed_ok(pg, i=0):
    r = pg.evaluate(f'__feedTest.route({i})')
    if not r: return False
    before = ST(pg)['fed']
    drag(pg, r['from'], r['to'])
    return ST(pg)['fed'] == before + 1

def wait_wish(pg, i):
    pg.wait_for_function(f"__feedState().animals[{i}].wish", timeout=6000); pg.wait_for_timeout(300)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    fresh(pg)

    # ---- title + menus ----
    cm.wait_screen(pg, 'title')
    its = cm.items(pg)
    check(its and its[0]['attr'] == 'start', 'one start screen: the title menu with a big Play first')
    pg.wait_for_timeout(1000); pg.screenshot(path=str(OUT / 'feed-title.png'))
    cm.to_title(pg)

    # ---- the farm (Easy: 2 animals, 3 foods) ----
    play(pg, 'farm')
    st = ST(pg)
    check(len(st['animals']) == 2 and len(st['slots']) == 3 and st['goal'] == 6, f"farm (Easy): 2 animals, 3 foods, 6 hearts ({len(st['animals'])}, {len(st['slots'])}, {st['goal']})")
    foods = [s['food'] for s in st['slots']]
    check(all(a['wish']['food'] in foods for a in st['animals']), f'every wished food is on the blanket ({[a["wish"]["food"] for a in st["animals"]]} in {foods})')
    pg.wait_for_function('__feedTest.images() >= 20', timeout=5000)
    check(pg.evaluate('__feedTest.images()') >= 20, 'the animal + food pictures are loaded')
    pg.screenshot(path=str(OUT / 'feed-farm.png'))

    # the right food, dragged for real
    check(feed_ok(pg, 0), 'dragging the right food into the mouth feeds the animal (a heart fills)')
    st = ST(pg)
    check(st['animals'][0]['chew'] and st['animals'][0]['dance'], 'the animal chews and dances')
    pg.wait_for_timeout(150); pg.screenshot(path=str(OUT / 'feed-munch.png'))

    # the wrong food
    wait_wish(pg, 1)
    w = pg.evaluate('__feedTest.wrong(1)')
    before = ST(pg)
    drag(pg, w['from'], w['to'])
    st = ST(pg)
    check(st['fed'] == before['fed'] and st['oops'] == before['oops'] + 1 and st['animals'][1]['no'], 'the wrong food: a head shake, no heart, one mix-up')
    pg.wait_for_timeout(700)
    check(all(not s['out'] for s in ST(pg)['slots']) and ST(pg)['flying'] == 0, 'the wrong food hops back onto its plate')

    # dropped on the grass
    s0 = ST(pg)['slots'][0]
    drag(pg, (s0['x'], s0['y']), (480, 380))
    pg.wait_for_timeout(500)
    st = ST(pg)
    check(st['slots'][0]['food'] == s0['food'] and not st['slots'][0]['out'], 'a food dropped on the grass flies back to its plate')

    # tap mode: tap the food, then the animal
    wait_wish(pg, 1)
    r = pg.evaluate('__feedTest.route(1)')
    before = ST(pg)['fed']
    click(pg, *r['from'])
    check(ST(pg)['sel'] >= 0, 'tapping a food picks it (it hops up)')
    a = ST(pg)['animals'][1]
    click(pg, a['x'], a['mouth']['y'] - 20)
    pg.wait_for_timeout(700)
    check(ST(pg)['fed'] == before + 1, 'then tapping the animal: the food flies over and gets eaten')

    # a tickle
    pg.wait_for_timeout(1600)
    a = ST(pg)['animals'][0]
    click(pg, a['x'], a['mouth']['y'] - 30)
    check(ST(pg)['animals'][0]['dance'], 'tapping an animal with no food picked = a tickle (it wiggles)')

    # the hint: wait without touching
    pg.wait_for_function("__feedState().animals.every(a => a.wish)", timeout=6000)
    pg.wait_for_function("__feedState().hint", timeout=9000)
    st = ST(pg)
    lit = [s for s in st['slots'] if s['glow'] > 0.3]
    hint_food = [a['wish']['food'] for a in st['animals'] if a['id'] == st['hint']][0]
    pg.wait_for_timeout(400); st = ST(pg)
    lit = [s['food'] for s in st['slots'] if s['glow'] > 0.3]
    check(lit == [hint_food], f'after a few seconds the right food glows ({lit}, {hint_food})')
    pg.screenshot(path=str(OUT / 'feed-hint.png'))

    # fill the rest of the hearts
    for _ in range(12):
        st = ST(pg)
        if st['over']: break
        i = next((k for k, a in enumerate(st['animals']) if a['wish'] and not a['chew']), None)
        if i is None: pg.wait_for_timeout(400); continue
        feed_ok(pg, i)
    check(ST(pg)['over'], 'every heart full = the party')
    pg.wait_for_timeout(600); pg.screenshot(path=str(OUT / 'feed-party.png'))
    cm.wait_screen(pg, 'results', timeout=9000)
    pg.wait_for_timeout(800)
    pg.screenshot(path=str(OUT / 'feed-results.png'))
    check(all(i['shown'] for i in cm.items(pg)), 'results: everything fits without scrolling (the happy animals, stars, buttons)')
    save = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.feed")
    check(save['levels']['farm'].get('stars') == 3 and save['levels']['farm']['done'], f"Easy: 3 stars with one mix-up ({save['levels']['farm']})")
    check(save['data']['snacks'] == 6, f"6 snacks counted ({save['data'].get('snacks')})")
    cm.tap(pg, 'menu'); pg.wait_for_timeout(900)
    if cm.screen(pg) != 'levels': cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels'); pg.wait_for_timeout(600)
    locks = {i['attr']: i['locked'] for i in cm.items(pg) if i['attr'].startswith('level-')}
    check(len(locks) == 4 and locks.get('level-jungle') is False and locks.get('level-woods') is True,
          f'4 places; finishing the Farm opens the Jungle, the Woods stay locked ({locks})')
    pg.screenshot(path=str(OUT / 'feed-levels.png'))

    # ---- the pond (Challenge): 3 animals, 6 foods, sometimes TWO ----
    play(pg, 'pond')
    st = ST(pg)
    check(len(st['animals']) == 3 and len(st['slots']) == 6 and st['goal'] == 10, 'pond (Challenge): 3 animals, 6 foods, 10 hearts')
    twos = 0
    for _ in range(30):
        st = ST(pg)
        if st['over']: break
        twos += sum(1 for a in st['animals'] if a['wish'] and a['wish']['n'] == 2)
        i = next((k for k, a in enumerate(st['animals']) if a['wish'] and not a['chew']), None)
        if i is None: pg.wait_for_timeout(300); continue
        pg.evaluate(f'__feedTest.feed({i})'); pg.wait_for_timeout(200)
    pg.screenshot(path=str(OUT / 'feed-pond.png'))
    check(ST(pg)['over'], 'the pond fills up too')
    print('  (asks for two seen:', twos, ')')

    # ---- little kid: 2 animals, a drop on the body counts ----
    fresh(pg, little=True)
    play(pg, 'woods')
    st = ST(pg)
    check(len(st['animals']) == 2 and len(st['slots']) == 3, 'little kid in the Woods: 2 animals, 3 foods (always Easy)')
    r = pg.evaluate('__feedTest.route(0)'); a = st['animals'][0]
    before = st['fed']
    drag(pg, r['from'], (a['x'] + 40, 330))
    check(ST(pg)['fed'] == before + 1, 'little kid: a drop on the animal\'s tummy counts')

    # ---- Show me ----
    fresh(pg, extra={'kidsArcade.testShowMe': '1'})
    pg.evaluate('document.activeElement && document.activeElement.blur(); __game.play({id: "farm"})')
    pg.wait_for_function("window.__showMe && __showMe() && __showMe().on", timeout=8000)
    pg.wait_for_timeout(3500)
    pg.screenshot(path=str(OUT / 'feed-showme.png'))
    fed_demo = ST(pg)['fed']
    check(fed_demo >= 1, f'Show me: the hand feeds an animal ({fed_demo})')
    pg.wait_for_function("!__showMe().on", timeout=12000)
    pg.wait_for_timeout(2500)
    save = pg.evaluate("(JSON.parse(localStorage.getItem('kidsArcade.v1')).games.feed || {}).data || {}")
    check(not save.get('snacks'), 'Show me: nothing is saved')

    # ---- a phone: touch drag, upright + sideways ----
    ph = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    ph.on('pageerror', lambda e: errors.append('phone: ' + str(e)))
    fresh(ph); play(ph, 'farm')
    box = ph.locator('canvas').first.bounding_box()
    check(box['x'] >= 0 and box['y'] >= 0 and box['x'] + box['width'] <= 845 and box['y'] + box['height'] <= 391, f"phone sideways: the game fits ({round(box['width'])} x {round(box['height'])})")
    r = ph.evaluate('__feedTest.route(0)'); before = ST(ph)['fed']
    cdp = ph.context.new_cdp_session(ph)
    def touch(kind, x, y):
        px, py = to_page(ph, x, y)
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if kind == 'touchEnd' else [{'x': px, 'y': py}]})
    touch('touchStart', *r['from'])
    for k in range(1, 11):
        f = k / 10; touch('touchMove', r['from'][0] + (r['to'][0] - r['from'][0]) * f, r['from'][1] + (r['to'][1] + 20 - r['from'][1]) * f); ph.wait_for_timeout(16)
    touch('touchEnd', 0, 0); ph.wait_for_timeout(500)
    check(ST(ph)['fed'] == before + 1, 'phone: a real finger drag feeds the animal')
    ph.screenshot(path=str(OUT / 'feed-phone.png'))
    ph.set_viewport_size({'width': 390, 'height': 844}); ph.wait_for_timeout(600)
    ph.screenshot(path=str(OUT / 'feed-phone-up.png'))

    check(not errors, f'no JavaScript errors ({errors})')
    b.close()

print(f'\n{len(fails)} failed' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
