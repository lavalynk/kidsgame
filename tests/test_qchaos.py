"""Scratch (never merged): Potion Quest played like a 3-year-old. Mashing, standing still, walking back, pausing in a boss
fight, turning the phone, leaving the app and coming back. Prints NOTE lines for anything odd, and every page error."""
import sys, json, pathlib, random
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'quest' / 'index.html').as_uri()
errs, notes = [], []
def note(s): print('NOTE', s, flush=True); notes.append(s)
random.seed(7)
ST = lambda pg: pg.evaluate('__questState()')
GS = lambda pg: pg.evaluate('__game.state')
def shot(pg, n):
    import base64; d = pg.screenshot(type='jpeg', quality=40); print(f'SHOT {n} ' + base64.b64encode(d).decode(), flush=True)
def hide(pg, on):
    pg.evaluate("h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event(h ? 'pagehide' : 'pageshow')); }", on)
def go(pg, sid):
    try:
        if GS(pg) in ('play', 'pause', 'over'): pg.evaluate('__game.menu()'); pg.wait_for_timeout(1200)
    except Exception as e: note(f'could not get back to the menu: {str(e)[:200]}')
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{ id: "{sid}", fresh: true }})'); pg.wait_for_timeout(2500)
def mash(pg, n, keys=True):
    vw = pg.viewport_size
    for i in range(n):
        r = random.random()
        x, y = random.randint(5, vw['width'] - 5), random.randint(5, vw['height'] - 5)
        if x < 130 and y < 130: continue          # (the Home button really leaves the game: that's on purpose)
        if r < 0.55: pg.touchscreen.tap(x, y)
        elif r < 0.8 and keys: pg.keyboard.press(random.choice(['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'x', 'c', 'Enter']))
        else: pg.mouse.click(x, y)
        pg.wait_for_timeout(random.randint(20, 140))
def sane(pg, what):
    try: s = ST(pg)
    except Exception as e: note(f'{what}: state unreadable {e}'); return None
    if s['x'] < -50 or s['x'] > 6000: note(f"{what}: hero x out of range {s['x']}")
    if s['y'] < 300 or s['y'] > 560: note(f"{what}: hero y odd {s['y']}")
    return s
import signal, traceback
def _late(*a): raise TimeoutError('chaos run took too long')
signal.signal(signal.SIGALRM, _late); signal.alarm(780)
def step(fn, what):
    try: fn()
    except Exception as e: note(f'{what}: {type(e).__name__}: {str(e)[:300]}')
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for age in ('little', 'big'):
        ctx = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e, a=age: errs.append(a + ': ' + str(e)))
        pg.on('console', lambda m, a=age: errs.append(a + ' console: ' + m.text) if m.type == 'error' else None)
        pg.goto(URL)
        prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': age}]}
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
        pg.reload(); pg.wait_for_timeout(1500)
        pg.set_default_timeout(15000); s = None; x0 = 0
        def sec1():
            global s, x0, a, b1, b2, f1, f2, g1, gh, gr, bb, d, e0, e1
            mash(pg, 60); pg.wait_for_timeout(800)
            print(f'[{age}] after menu mash: state={GS(pg)}', flush=True); shot(pg, f'{age}-1menu')
        step(sec1, '[' + age + '] 1. the title and menus: mash everything ')
        def sec2():
            global s, x0, a, b1, b2, f1, f2, g1, gh, gr, bb, d, e0, e1
            go(pg, 's1')
            mash(pg, 25); pg.wait_for_timeout(500)
            s = sane(pg, 'pick mash'); print(f'[{age}] after pick mash: game={GS(pg)} phase={s and s["phase"]} hero={s and s["hero"]}', flush=True)
            if GS(pg) != 'play': note(f'[{age}] after pick mash the game is {GS(pg)!r}'); shot(pg, f'{age}-2pickmash')
            if s and s['phase'] == 'pick': pg.keyboard.press('Space'); pg.wait_for_timeout(400)
        step(sec2, '[' + age + '] 2. into the Meadow; mash the pick screen')
        def sec3():
            global s, x0, a, b1, b2, f1, f2, g1, gh, gr, bb, d, e0, e1
            x0 = ST(pg)['x']; pg.wait_for_timeout(15000); s = sane(pg, 'stand still')
            print(f"[{age}] stood still 15 s: hearts={s['hearts']} wave={s['wave']} locked={s['locked']} teach={s.get('teach')!r}", flush=True); shot(pg, f'{age}-3still')
        step(sec3, '[' + age + '] 3. stand still for 15 s')
        def sec4():
            global s, x0, a, b1, b2, f1, f2, g1, gh, gr, bb, d, e0, e1
            pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(4000); pg.keyboard.up('ArrowLeft')
            s = sane(pg, 'walk back'); print(f"[{age}] walked back: x={s['x']} (was {x0})", flush=True); shot(pg, f'{age}-4back')
        step(sec4, '[' + age + '] 4. walk backwards a long time')
        def sec5():
            global s, x0, a, b1, b2, f1, f2, g1, gh, gr, bb, d, e0, e1
            pg.evaluate("__questBot('kid', 2)")
            for i in range(8): mash(pg, 10); pg.wait_for_timeout(1500); sane(pg, 'kid mash')
            pg.evaluate('__questBot(false)'); s = ST(pg)
            print(f"[{age}] kid + mash: wave={s['wave']}/{s['waves']} won={s['won']} lost={s['lost']} game={GS(pg)} phase={s['phase']}", flush=True); shot(pg, f'{age}-5kid')
        step(sec5, '[' + age + '] 5. a pretend child plays the Meadow for ')
        def sec6():
            global s, x0, a, b1, b2, f1, f2, g1, gh, gr, bb, d, e0, e1
            go(pg, 's3')
            pg.evaluate('__questPick(0); __questWave(__questState().waves - 1); __questBot(true, 1)')
            try: pg.wait_for_function("__questState().bossType", timeout=30000)
            except Exception: note(f'[{age}] no boss in s3')
            pg.wait_for_timeout(2500); pg.evaluate('__questBot(false)')
            a = ST(pg); pg.click('.ar-pause'); pg.wait_for_timeout(300); g1 = GS(pg); b1 = ST(pg); f1 = pg.evaluate('__questTest.spots()'); pg.wait_for_timeout(2500); b2 = ST(pg); f2 = pg.evaluate('__questTest.spots()')
            print(f"[{age}] paused: game={g1} boss {b1.get('boss')}->{b2.get('boss')} x {b1['x']}->{b2['x']}", flush=True); shot(pg, f'{age}-6pause')
            if g1 == 'play': note(f'[{age}] the pause button did not pause')
            if f1 != f2: note(f'[{age}] things moved while paused')
            pg.wait_for_timeout(200)
            print(f"[{age}] mashing the pause screen: game={GS(pg)}", flush=True); shot(pg, f'{age}-6pausemash')
            if GS(pg) != 'play': pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
            print(f"[{age}] resumed: game={GS(pg)}", flush=True)
            hide(pg, True); pg.wait_for_timeout(2000); gh = GS(pg); hide(pg, False); pg.wait_for_timeout(800)
            print(f"[{age}] left the app: game={gh}, back: game={GS(pg)}", flush=True); shot(pg, f'{age}-7back')
            if gh == 'play': note(f'[{age}] leaving the app did not pause the game')
            if GS(pg) != 'play': pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
            pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(2500); gr = GS(pg); shot(pg, f'{age}-8upright')
            pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(2500)
            print(f"[{age}] turned upright: game={gr}; sideways again: game={GS(pg)}", flush=True); shot(pg, f'{age}-8sideways')
            if GS(pg) != 'play': note(f"[{age}] after turning the phone back the game is {GS(pg)!r}"); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
            bb = pg.locator('canvas').first.bounding_box(); print(f'[{age}] canvas after turning: {bb}', flush=True)
            if bb and (bb['width'] > 845 or bb['height'] > 391 or bb['x'] < -1 or bb['y'] < -1): note(f'[{age}] canvas does not fit after turning: {bb}')
            pg.evaluate('__questBot(true, 1); __questTest.hurtBoss(Math.max(0, __questState().boss - 2))')
            try: pg.wait_for_function("__questState().phase == 'treasure' || __questState().won", timeout=60000)
            except Exception: note(f'[{age}] boss not beaten: {ST(pg)}')
            pg.evaluate('__questBot(false)')
        step(sec6, '[' + age + '] 6. a boss fight: pause in the middle, le')
        def sec7():
            global s, x0, a, b1, b2, f1, f2, g1, gh, gr, bb, d, e0, e1
            try: pg.wait_for_function("__questState().phase == 'treasure'", timeout=20000)
            except Exception: note(f"[{age}] no treasure screen ({ST(pg)['phase']})")
            pg.wait_for_timeout(1300); mash(pg, 30); pg.wait_for_timeout(2500)
            d = pg.evaluate("(JSON.parse(localStorage.getItem('kidsArcade.v1')).games.quest.data || {}).gear")
            print(f"[{age}] treasure mash: gear={d} game={GS(pg)}", flush=True); shot(pg, f'{age}-9after')
            if d and sum(len(v) for v in d.values()) != 1: note(f'[{age}] mashing took {d} treasures')
        step(sec7, '[' + age + '] 7. the treasure: mash (only one treasure')
        def sec8():
            global s, x0, a, b1, b2, f1, f2, g1, gh, gr, bb, d, e0, e1
            go(pg, 's15')
            pg.evaluate('__questPick(1); __questWave(__questState().waves - 1); __questBot(true, 1)')
            try: pg.wait_for_function("__questState().bossType == 'grumbo'", timeout=30000)
            except Exception: pass
            pg.evaluate('__questTest.hurtBoss(999)')
            try: pg.wait_for_function("__questState().phase == 'treasure'", timeout=40000)
            except Exception: pass
            pg.evaluate('__questBot(false)'); pg.wait_for_timeout(1300); pg.keyboard.press('Space')
            try: pg.wait_for_function("__questState().ending >= 0", timeout=10000)
            except Exception: note(f"[{age}] no ending ({ST(pg)['phase']})")
            e0 = ST(pg)['ending']; mash(pg, 25); e1 = ST(pg)['ending']
            print(f"[{age}] ending mash: ending {e0} -> {e1}, game={GS(pg)}", flush=True); shot(pg, f'{age}-10ending')
            if GS(pg) == 'over' and (e1 == -1) and e0 < 2.5: note(f'[{age}] the ending was skipped by mashing very early')
            pg.wait_for_timeout(15000); print(f"[{age}] after ending: game={GS(pg)}", flush=True); shot(pg, f'{age}-11end')
        step(sec8, '[' + age + '] 8. the ending: mash right away (it must ')
        ctx.close()
    b.close()
for e in errs[:30]: print('ERR', e)
print('NOTES', len(notes), 'ERRORS', len(errs))
