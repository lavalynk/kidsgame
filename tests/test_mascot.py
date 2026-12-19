"""Automated test: Bop, the hub's mascot (Nov 25, new plan point 10, part 1).

Run from the repo folder:   python3 tests/test_mascot.py
Checks, on the canvas hub:
  * Bop stands next to the logo (attr 'mascot'), waves hello when the arcade opens, then points at a speech
    bubble with today's surprise present in it; he blinks now and then
  * drawing the hub again (hearts on + off) doesn't make him say hello again: he just stands there pointing
  * tapping him opens the Daily Surprise screen ('hub-daily'); closing it brings the hub back
  * heart mode and a phone held sideways (no room) have no Bop; upright phone + tablet do, and he fits
  * once today's surprise is done, the bubble shows the opened present
  * his eyes follow the mouse / the keyboard ring (Dec 16) and drift back to the middle
  * Calm motion: no hello wave, he's already pointing, nothing blinks or bobs, eyes stay still
  * he's on the Animator (Dec 19): poses blend (no jumps), he squashes and stretches in a hop, his antenna whips and
    settles, he does little moves by himself when nobody touches anything, and moving him costs next to nothing
  * a hub with Bop on it is still a resting menu (pacing: not drawn every frame)
Screenshots: tests/out/mascot-*.png
"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'index.html').as_uri()
errors, fails = [], []

def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

def bop(pg):
    return pg.evaluate('__hubState().mascot')

def fresh(b, vp, calm=False):
    ctx = b.new_context(viewport=vp, reduced_motion='reduce' if calm else 'no-preference')
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL)
    pg.evaluate('() => { localStorage.clear(); sessionStorage.clear(); }')
    pg.reload()
    cmenu.wait_screen(pg, 'hub')
    return ctx, pg

def wait_for(pg, js, ms=12000):
    try:
        pg.wait_for_function(js, timeout=ms); return True
    except Exception:
        return False

with sync_playwright() as pw:
    b = pw.chromium.launch()

    # ---- desktop: hello, point, blink ----
    ctx, pg = fresh(b, {'width': 1280, 'height': 860})
    it = cmenu.find(pg, 'mascot')
    check(it is not None and it['shown'], 'Bop is on the hub, in sight')
    check(it and it['w'] >= 70 and it['h'] >= 70, f'Bop is big enough to tap ({it and round(it["w"])} x {it and round(it["h"])})')
    logo = pg.evaluate("ArcadeMenus.current().rows[0]")
    check(logo['t'] == 'mascot' and logo['hello'] and 'svg' in logo['bubble'], 'the top row = the logo + Bop, saying hello, with a bubble')
    check(bop(pg).get('drawn'), 'his body and eyes are real pictures (not blank stand-ins)')
    check(wait_for(pg, '__hubState().mascot.waves >= 1'), 'he waves hello')
    check(wait_for(pg, '__hubState().mascot.pointing && __hubState().mascot.bubble'), 'then he points at the bubble with the present')
    check(wait_for(pg, '__hubState().mascot.blinks >= 1', 8000), 'he blinks')

    # (Dec 16) he looks where you point: eyes slide toward the mouse, then drift back to the middle
    it = cmenu.find(pg, 'mascot')
    ey = it['y'] + it['h'] * 0.45
    looks = bop(pg)['looks']
    pg.mouse.move(5, ey); pg.wait_for_timeout(300)
    st = bop(pg)
    check(st['looks'] > looks and st['eyes'][0] < -2, f'the mouse far to the left: Bop looks left ({st["eyes"]})')
    pg.mouse.move(1270, ey); pg.wait_for_timeout(300)
    st = bop(pg)
    check(st['eyes'][0] > 2, f'the mouse far to the right: Bop looks right ({st["eyes"]})')
    pg.mouse.move(it['x'] + it['w'] / 2, 850); pg.wait_for_timeout(300)
    st = bop(pg)
    check(st['eyes'][1] > 0, f'the mouse below him: he looks down ({st["eyes"]})')
    pg.screenshot(path=str(OUT / 'mascot-looking.png'))
    # (the way back is a 1.8 s game tween, so it runs on game frames; a busy CI machine draws fewer of them, hence SLOW)
    check(wait_for(pg, '__hubState().mascot.eyes[0] == 0 && __hubState().mascot.eyes[1] == 0', 4000 * cmenu.SLOW), 'when nothing moves, his eyes go back to the middle')
    looks = bop(pg)['looks']
    pg.keyboard.press('ArrowDown'); pg.wait_for_timeout(250); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(300)
    check(bop(pg)['looks'] > looks, 'the keyboard ring moving to a tile: Bop looks at it too')
    pg.mouse.move(640, 5)
    pg.wait_for_timeout(1500)
    pace = pg.evaluate('ArcadeMenus.pacing()')
    check(not pace['quick'], f'the hub with Bop on it is a resting menu ({pace})')
    pg.screenshot(path=str(OUT / 'mascot-desktop.png'))

    # ---- on the Animator (Dec 19): his clock is stopped and moved by hand, so every check is at an exact moment ----
    check(bop(pg)['anim'], 'Bop moves with the shared Animator (arcade/motion.js)')
    run = pg.evaluate('''() => {
      const M = ArcadeMenus, I = M.mascotInfo, out = { by: {} };
      M.bopHold = true;
      for (const name of ['hop', 'wave', 'tap', 'dance', 'ooh', 'antenna']) {
        for (let i = 0; i < 150; i++) M.bopStep(0.02);           // (3 s: whatever he was doing is over)
        M.bopShot(name);
        const o = out.by[name] = { hop: 0, flat: 0, tall: 0, jump: 0, ant: 0, l: -99, ooh: 0, tilt: 0 };
        let before = null;
        for (let i = 0; i < 130; i++) {
          M.bopStep(0.02); const v = I.pose;
          if (I.shot && I.shot !== name) break;                  // (a move of his own came next)
          o.hop = Math.max(o.hop, v.hop); o.flat = Math.max(o.flat, v.sq); o.tall = Math.min(o.tall, v.sq);
          o.l = Math.max(o.l, v.l); o.ooh = Math.max(o.ooh, v.ooh || 0); o.tilt = Math.max(o.tilt, Math.abs(v.tilt)); o.ant = Math.max(o.ant, Math.abs(I.antenna));
          if (before) o.jump = Math.max(o.jump, Math.abs(v.l - before.l), Math.abs(v.r - before.r));
          before = v;
        }
        o.end = I.pose.hop;
      }
      I.shotsSeen.length = 0;
      for (let i = 0; i < 4000; i++) M.bopStep(0.02);            // (80 s on his own)
      out.own = I.shotsSeen.slice();
      const t0 = performance.now(); for (let i = 0; i < 1000; i++) M.bopStep(0.033); out.ms = (performance.now() - t0) / 1000;
      M.bopHold = false; return out;
    }''')
    by = run['by']
    check(by['hop']['hop'] > 12 and by['hop']['flat'] > 0.06 and by['hop']['tall'] < -0.03 and by['hop']['end'] == 0, f'a hop: crouch, up and stretched, squashed landing, back on the floor ({by["hop"]})')
    check(by['wave']['l'] > 60 and by['tap']['l'] > 60, 'waving: his arm goes right up')
    check(by['ooh']['ooh'] == 1 and by['dance']['tilt'] > 5, '"ooh!" has a round mouth, dancing leans from side to side')
    check(by['antenna']['ant'] > 10 and by['dance']['ant'] > 3, f'his antenna whips about ({by["antenna"]["ant"]:.0f} degrees)')
    check(max(o['jump'] for o in by.values()) < 25, f'his arms never jump from one pose to another ({max(o["jump"] for o in by.values()):.0f} degrees at most in a 50th of a second)')
    check(len(run['own']) >= 3, f'left alone, he does little moves by himself ({run["own"]})')
    check(run['ms'] < 1.5 * cmenu.SLOW, f'moving him costs next to nothing ({run["ms"]:.2f} ms a picture)')

    # drawing the hub again: no new hello
    waves = bop(pg)['waves']
    pg.evaluate("ArcadeMenus.tap('who')"); cmenu.wait_screen(pg, 'hub-players')
    pg.evaluate("ArcadeMenus.tap('hearts')"); cmenu.wait_screen(pg, 'hub')
    check(cmenu.find(pg, 'mascot') is None, 'heart mode: no Bop (just the games)')
    pg.evaluate("ArcadeMenus.tap('hearts')"); pg.wait_for_timeout(600)
    check(cmenu.find(pg, 'mascot') is not None, 'back from heart mode: Bop is there again')
    check(not pg.evaluate("ArcadeMenus.current().rows[0].hello"), 'and he doesn\'t say hello again')
    check(bop(pg)['waves'] == waves and bop(pg)['pointing'], 'he just stands there pointing (no new wave)')

    # tap him: the surprise screen
    cmenu.tap(pg, 'mascot'); pg.wait_for_timeout(500)
    cmenu.wait_screen(pg, 'hub-daily')
    check(pg.evaluate('ArcadeMenus.screen()') == 'hub-daily', 'tapping Bop opens the Daily Surprise screen')
    check(bop(pg)['waves'] > waves, 'he waves when tapped')
    cmenu.tap(pg, 'close'); cmenu.wait_screen(pg, 'hub')
    check(cmenu.find(pg, 'mascot') is not None, 'closing it: back on the hub with Bop')

    # surprise done: the bubble holds the opened present
    pg.evaluate('''() => { const d = Arcade.store.load(); Arcade.daily.today(); d.daily.done = true; Arcade.store.save(); }''')
    pg.reload(); cmenu.wait_screen(pg, 'hub')
    open_gift = pg.evaluate("Arcade.mascot.bubble(Arcade.daily.gift(true))")
    check(pg.evaluate("ArcadeMenus.current().rows[0].bubble") == open_gift, 'surprise done: the bubble shows the opened present')
    ctx.close()

    # ---- phone + tablet sizes ----
    for name, vp, want in [('phone', {'width': 390, 'height': 844}, True), ('tablet', {'width': 820, 'height': 1180}, True),
                           ('phone-side', {'width': 844, 'height': 390}, False)]:
        ctx, pg = fresh(b, vp)
        it = cmenu.find(pg, 'mascot')
        check((it is not None) == want, f'{name}: Bop {"is" if want else "is not"} on the hub')
        if it:
            check(it['x'] >= 0 and it['x'] + it['w'] <= vp['width'] and it['y'] >= 0, f'{name}: Bop fits on the screen')
            wait_for(pg, '__hubState().mascot.pointing')
        pg.screenshot(path=str(OUT / f'mascot-{name}.png'))
        ctx.close()

    # ---- Calm motion ----
    ctx, pg = fresh(b, {'width': 1280, 'height': 860}, calm=True)
    pg.wait_for_timeout(4500)
    st = bop(pg)
    check(st['pointing'] and st['bubble'], 'Calm motion: Bop is already pointing at the bubble')
    check(not st['anim'] and pg.evaluate('ArcadeMenus.bopStep') is None, 'Calm motion: nothing moves him')
    check(st['waves'] == 0 and st['blinks'] == 0, f'Calm motion: no waving, no blinking ({st})')
    it = cmenu.find(pg, 'mascot')
    pg.mouse.move(5, it['y'] + it['h'] * 0.45); pg.wait_for_timeout(300)
    check(bop(pg)['looks'] == 0, 'Calm motion: his eyes stay still when the mouse moves')
    ctx.close()
    b.close()

check(not errors, f'no JavaScript errors ({errors[:3]})')
print('\nAll passed' if not fails else f'\n{len(fails)} FAILED')
sys.exit(1 if fails else 0)
