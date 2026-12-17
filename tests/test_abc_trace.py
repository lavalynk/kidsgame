"""Automated test: Bubble School's tracing (Dec 7, 20-point plan #8): Trace ABC + Trace 123.

Run:  python3 tests/test_abc_trace.py
Checks: the two topics are open from the start and play Easy; a REAL mouse following the road
paints the letter stroke by stroke and finishes it; a finger put down away from the green dot
doesn't paint (the dot bounces, the hint star runs); lifting the finger keeps the paint and you
go on from there; wandering far off stops the paint (no penalty but a quiet tone); starting at the
END of a stroke doesn't paint; every letter A-Z and number 0-9 can be traced; a wobbly (but
still on the road) letter counts with fewer stars; a whole round plays to the results and the
next round goes on with the next letters; little kids get 4 a round and a wider road; the
pretend children (big + little) finish with stars; the Alphabet writer trophy; "Show me" traces
a letter with the hand and nothing is saved; a real finger on a phone (touch) traces too.
Screenshots in tests/out/abc-trace-*.png.
"""
import sys, json, math, pathlib
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

def open_page(b, little=False, vp={'width': 1280, 'height': 760}, extra=None, touch=False):
    pg = b.new_page(viewport=vp, has_touch=touch, is_mobile=touch)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto((ROOT / 'abc' / 'index.html').as_uri())
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'little' if little else 'big'}]}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
    for k, v in (extra or {}).items(): pg.evaluate("([k, v]) => localStorage.setItem(k, v)", [k, v])
    pg.reload(); pg.wait_for_timeout(300)
    cm.to_title(pg)
    pg.evaluate("__game.save.data.voice = false")
    return pg

def play(pg, lid):
    pg.evaluate(f"__game.play(__abcLevel('{lid}'))")
    pg.wait_for_function(f"typeof __abcState === 'function' && __abcState().level === '{lid}' && __abcState().trace")
    pg.wait_for_timeout(500)

TR = lambda pg: pg.evaluate('__abcState().trace')

def to_page(pg, x, y):
    """view coords (960 x 540) -> page px"""
    r = pg.evaluate("""(() => { const c = [...document.querySelectorAll('canvas')].filter(c => !c.classList.contains('ar-cmenu') && !c.classList.contains('ar-confetti'))[0];
        const b = c.getBoundingClientRect(); return [b.left, b.top, b.width / 960]; })()""")
    return r[0] + x * r[2], r[1] + y * r[2]

def side(path, i, off):
    """a point off the road by `off` px (sideways)"""
    a, b = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
    nx, ny = -(b[1] - a[1]), b[0] - a[0]; nl = math.hypot(nx, ny) or 1
    return path[i][0] + nx / nl * off, path[i][1] + ny / nl * off

def trace_stroke(pg, path=None, wobble=0, upto=1.0, lift=True, start_at=0):
    """follow the current stroke with the real mouse (wobble = px side to side)"""
    path = path or TR(pg)['path']
    n = max(2, int(len(path) * upto))
    pts = [side(path, i, wobble * math.sin(i * 0.9)) for i in range(start_at, n)]
    x, y = to_page(pg, *pts[0]); pg.mouse.move(x, y); pg.mouse.down(); pg.wait_for_timeout(40)
    for p in pts[1:]:
        x, y = to_page(pg, *p); pg.mouse.move(x, y); pg.wait_for_timeout(18)
    pg.wait_for_timeout(40)
    if lift: pg.mouse.up(); pg.wait_for_timeout(60)

def trace_letter(pg, wobble=0):
    for _ in range(6):
        t = TR(pg)
        if t['done']: return True
        trace_stroke(pg, wobble=wobble)
    return TR(pg)['done']

with sync_playwright() as pw:
    b = pw.chromium.launch()
    # ---- the topic list ----
    pg = open_page(b)
    cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels')
    lv = {i['attr']: i for i in cm.items(pg) if i['attr'].startswith('level-')}
    check('level-l16' in lv and 'level-l17' in lv, 'Trace ABC + Trace 123 are on the topic list')
    check(not lv.get('level-l16', {}).get('locked', True) and not lv.get('level-l17', {}).get('locked', True), 'they are open from the start')
    check(lv['level-l2']['locked'], 'Letters A to E still waits for Count to 5')
    for lid in ('l16', 'l17'):
        play(pg, lid)
        check(pg.evaluate('__abcKidReport().diff') == 'easy', f'{lid} plays on Easy')

    # ---- a real mouse traces A ----
    play(pg, 'l16')
    st = pg.evaluate('__abcState()')
    check(st['list'] == list('ABCDEF') and st['trace']['ch'] == 'A' and st['trace']['strokes'] == 3, f"the first round is A-F, A has 3 strokes ({st['list']})")
    check(st['bubbles'] == [], 'no bubbles while tracing')
    pg.screenshot(path=str(OUT / 'abc-trace-start.png'))
    # a tap away from the green dot: nothing painted, the hint shows
    x, y = to_page(pg, 700, 470); pg.mouse.click(x, y); pg.wait_for_timeout(100)
    t = TR(pg)
    check(t['s'] == 0 and not t['on'] and t['hint'], 'a tap away from the green dot paints nothing (the dot bounces, the hint star runs)')
    # starting at the END of the stroke: nothing
    path = t['path']
    trace_stroke(pg, list(reversed(path)))
    check(TR(pg)['s'] == 0 and TR(pg)['stroke'] == 0, 'tracing a stroke backwards (from its end) paints nothing')
    # half the first stroke, lift, then go on from the paint
    trace_stroke(pg, path, upto=0.5)
    half = TR(pg)
    check(half['s'] > 0.35 * half['len'] and half['stroke'] == 0 and not half['on'], f"half a stroke: the paint stays when the finger lifts ({half['s']} of {half['len']})")
    pg.screenshot(path=str(OUT / 'abc-trace-half.png'))
    k = min(range(len(path)), key=lambda i: math.hypot(path[i][0] - half['here'][0], path[i][1] - half['here'][1]))
    trace_stroke(pg, path, start_at=k)
    check(TR(pg)['stroke'] == 1, 'put the finger back where the paint stopped: the stroke finishes')
    # wander far off in the middle of stroke 2
    p2 = TR(pg)['path']
    x, y = to_page(pg, *p2[0]); pg.mouse.move(x, y); pg.mouse.down(); pg.wait_for_timeout(40)
    for p in p2[1:len(p2) // 3]:
        x, y = to_page(pg, *p); pg.mouse.move(x, y); pg.wait_for_timeout(18)
    s_before = TR(pg)['s']
    x, y = to_page(pg, 900, 500); pg.mouse.move(x, y, steps=4); pg.wait_for_timeout(60)
    t = TR(pg)
    check(not t['on'] and t['offs'] == 1 and t['s'] == s_before, f'wandering far off stops the paint where it was ({s_before})')
    x, y = to_page(pg, *p2[-1]); pg.mouse.move(x, y, steps=4); pg.wait_for_timeout(60); pg.mouse.up()
    check(TR(pg)['stroke'] == 1, '... and coming back at the end of the stroke does not finish it')
    trace_letter(pg)
    st = pg.evaluate('__abcState()')
    check(st['trace']['done'] and st['score'] > 0, f"the whole A traced with the mouse = done ({st['score']} points)")
    pg.wait_for_timeout(500)
    pg.screenshot(path=str(OUT / 'abc-trace-done.png'))
    pg.wait_for_function("__abcState().trace.ch === 'B'", timeout=5000)
    check(True, 'then B comes')

    # ---- every letter + number can be traced (exactly on the road), and a wobbly one counts with fewer stars ----
    bad = []
    for ch in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890':
        pg.evaluate(f"__abcTraceChar('{ch}')")
        ok = trace_letter(pg)
        t = TR(pg)
        if not ok or t['neat'] < 0.9: bad.append((ch, ok, round(t['neat'], 2)))
    check(not bad, f'every letter A-Z and number 0-9 traces cleanly ({bad})')
    pg.evaluate("__abcTraceChar('S')")
    ok = trace_letter(pg, wobble=34)
    t = TR(pg)
    check(ok and t['neat'] < 0.6, f"a wobbly S (34 px off the middle, still on the road) still finishes, but isn't 'neat' ({round(t['neat'], 2)})")

    # ---- a whole round to the results; the next round goes on ----
    play(pg, 'l16')
    pg.evaluate('__abcKid(true, 3)')
    for _ in range(40):
        pg.evaluate('__abcStep(3)')
        if pg.evaluate('__abcKidReport().done'): break
    rep = pg.evaluate('__abcKidReport()')
    check(rep['done'] and rep['stars'] == 3, f"the pretend big kid traces A-F with 3 stars ({rep['stars']}, {rep['kid']['taps']} finger downs)")
    pg.evaluate('__abcKid(false)'); pg.wait_for_timeout(1500)
    pg.screenshot(path=str(OUT / 'abc-trace-results.png'))
    check(pg.evaluate("__game.save.data.traceAt.l16") == 6, 'the next round starts at G')
    play(pg, 'l16')
    check(pg.evaluate('__abcState().list') == list('GHIJKL'), 'the next round is G-L')
    play(pg, 'l17')
    check(pg.evaluate('__abcState().list') == list('12345'), 'Trace 123: the first round is 1-5')
    pg.wait_for_timeout(300)
    pg.screenshot(path=str(OUT / 'abc-trace-number.png'))
    # the trophy: everything traced but the last letters
    pg.evaluate("__game.save.data.traced = Object.fromEntries('ABCDEFGHIJKLMNOPQRSTU'.split('').map(c => [c, 1])); __game.save.data.traceAt.l16 = 20; __game.store()")
    play(pg, 'l16')
    check(pg.evaluate('__abcState().list') == list('UVWXYZ'), 'the round after T is U-Z')
    pg.evaluate('__abcKid(true, 9)')
    for _ in range(40):
        pg.evaluate('__abcStep(3)')
        if pg.evaluate('__abcKidReport().done'): break
    pg.evaluate('__abcKid(false)'); pg.wait_for_timeout(800)
    check(pg.evaluate("__game.save.achievements.includes('abc')"), 'every letter traced = the Alphabet writer trophy')
    check(pg.evaluate("__game.save.data.traceAt.l16") == 0, '... and the next round starts at A again')
    pg.close()

    # ---- little kids ----
    pg = open_page(b, little=True, vp={'width': 844, 'height': 390})
    play(pg, 'l16')
    st = pg.evaluate('__abcState()')
    check(len(st['list']) == 4 and st['trace']['tol'] > 50, f"little kids: 4 letters a round, a wider road ({st['trace']['tol']} px)")
    pg.screenshot(path=str(OUT / 'abc-trace-little.png'))
    for lid in ('l16', 'l17'):
        res = []
        for r in range(3):
            play(pg, lid)
            # (the whole pretend round in one go inside the page, so the game's own frames between calls from
            # here can't change it: the same dice give the same round on a fast or a slow computer)
            res.append(pg.evaluate(f"""(() => {{ __abcKid(true, {r * 7919 + 13});
                for (let i = 0; i < 60 && !__abcKidReport().done; i++) __abcStep(3);
                const r = __abcKidReport(); __abcKid(false); return r; }})()"""))
        check(all(x['done'] for x in res) and min(x['stars'] for x in res) >= 2,
              f"pretend little kid finishes {lid} with 2+ stars ({[x['stars'] for x in res]}, wandered off {[x['misses'] for x in res]}, {[round(x['kid']['time']) for x in res]} s)")
    pg.close()

    # ---- Show me: the hand traces a letter, then "Your turn!" and nothing is saved ----
    pg = open_page(b, extra={'kidsArcade.testShowMe': '1'})
    pg.evaluate("__game.play(__abcLevel('l16'))")
    pg.wait_for_function('__showMe().on', timeout=5000)
    seen_on = False
    for _ in range(60):
        pg.wait_for_timeout(150)
        sm = pg.evaluate('__showMe()')
        if sm['hand'] and sm['hand']['pressing']: seen_on = True
        if sm['ending'] or not sm['on']: break
    t = TR(pg)
    check(seen_on, 'Show me: the hand presses and traces')
    pg.screenshot(path=str(OUT / 'abc-trace-showme.png'))
    pg.wait_for_function('!__showMe().on', timeout=8000); pg.wait_for_timeout(500)
    t = TR(pg)
    check(t['ch'] == 'A' and t['stroke'] == 0 and t['s'] == 0, "after Show me the round starts fresh at A (your turn)")
    check(not pg.evaluate("(__game.save.data.traced || {}).A"), 'nothing the hand traced is saved')
    pg.close()

    # ---- a phone: a real finger (touch) ----
    ph = open_page(b, vp={'width': 844, 'height': 390}, touch=True)
    play(ph, 'l17')
    cdp = ph.context.new_cdp_session(ph)
    def touch(kind, x, y):
        px, py = to_page(ph, x, y)
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if kind == 'touchEnd' else [{'x': px, 'y': py}]})
    path = TR(ph)['path']
    touch('touchStart', *path[0])
    for p in path[1:]: touch('touchMove', *p); ph.wait_for_timeout(16)
    touch('touchEnd', 0, 0); ph.wait_for_timeout(200)
    check(TR(ph)['done'], 'phone: a real finger traces the 1')
    box = ph.locator('canvas').first.bounding_box()
    check(box['y'] >= 0 and box['y'] + box['height'] <= 391, 'phone sideways: the game fits')
    ph.screenshot(path=str(OUT / 'abc-trace-phone.png'))
    ph.close()
    b.close()
check(not errors, 'no JavaScript errors' + ('' if not errors else ': ' + '; '.join(errors[:3])))
print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED'))
sys.exit(1 if fails else 0)
