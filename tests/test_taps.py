"""Automated test: forgiving taps (Keith, Nov 22: "had to hit the home button 5 times on Hoop Heroes",
"same thing with the maze game, have to hit all the buttons multiple times").

Run:  python3 tests/test_taps.py
  * a press that starts on a button and lets go a little outside it (a finger that slid, a button that moved)
    still counts as ONE click (arcade/shared.js "Forgiving taps")
  * a normal tap still counts once (never twice)
  * letting go far away does NOT click
  * the home button is never under the big "turn me sideways" picture (Hoop Heroes upright on a phone)
"""
import sys, pathlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

COUNT = """() => { window.__clicks = 0; const b = document.getElementById('shuffle');
  b.addEventListener('click', () => window.__clicks++); const r = b.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }"""

with sync_playwright() as pw:
    br = pw.chromium.launch()
    for touch in [False, True]:
        kind = 'finger' if touch else 'mouse'
        ctx = br.new_context(viewport={'width': 412, 'height': 900} if touch else {'width': 1200, 'height': 800}, has_touch=touch, is_mobile=touch)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto((ROOT / 'maze' / 'index.html').as_uri()); pg.wait_for_timeout(1200)
        pg.mouse.click(5, 450 if touch else 400); pg.wait_for_timeout(900)          # (past the title screen)
        x, y, w, h = pg.evaluate(COUNT)
        cx, cy = x + w / 2, y + h / 2
        # a normal tap
        if touch: pg.touchscreen.tap(cx, cy)
        else: pg.mouse.click(cx, cy)
        pg.wait_for_timeout(300)
        check(pg.evaluate('__clicks') == 1, f'{kind}: a normal tap clicks once')
        # down on the button, up just outside it (slid 12 px past the bottom edge)
        cdp = ctx.new_cdp_session(pg) if touch else None
        def press(x1, y1, x2, y2):
            if touch:
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x1, 'y': y1}]})
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x2, 'y': y2}]})
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            else:
                pg.mouse.move(x1, y1); pg.mouse.down(); pg.mouse.move(x2, y2, steps=3); pg.mouse.up()
            pg.wait_for_timeout(300)
        press(cx, cy, cx, y + h + 12)
        n = pg.evaluate('__clicks'); check(n == 2, f'{kind}: let go a little outside the button: still one click ({n - 1})')
        press(cx, cy, cx, y + h + 160)
        check(pg.evaluate('__clicks') == 2, f'{kind}: let go far away: no click')
        press(cx, cy, cx + 4, y + h - 3)                         # (a wobbly tap that stays on the button)
        n = pg.evaluate('__clicks'); check(n == 3, f'{kind}: a wobbly tap on the button: one click, never two ({n - 2})')
        press(cx, cy, cx, y + h + 6)                             # (just past the edge: the browser may click too)
        n = pg.evaluate('__clicks'); check(n == 4, f'{kind}: just past the edge: one click, never two ({n - 3})')
        ctx.close()

    # Hoop Heroes upright on a phone: the "turn me" picture covers the game, but the home button stays on top
    ctx = br.new_context(viewport={'width': 412, 'height': 900}, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto((ROOT / 'hoops' / 'index.html').as_uri()); cm.to_title(pg)
    it = cm.items(pg)[0]; cm.tap(pg, it['attr'] or it['label'], touch=True); pg.wait_for_timeout(800); cm.into_game(pg); pg.wait_for_timeout(800)
    shown = pg.evaluate("document.body.classList.contains('ar-turnshow')")
    top = pg.evaluate("""(() => { const r = document.querySelector('.ar-back').getBoundingClientRect();
      const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!(t && t.closest('.ar-back')); })()""")
    check(shown and top, f'hoops upright: the home button is above the "turn me" picture (picture shown: {shown})')
    u = pg.url; pg.touchscreen.tap(*pg.evaluate("(() => { const r = document.querySelector('.ar-back').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()"))
    pg.wait_for_timeout(1200)
    check(pg.url != u, 'hoops upright: one tap on home goes home')
    ctx.close(); br.close()

check(not errors, f'no JavaScript errors {errors[:3]}')
print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED')
sys.exit(1 if fails else 0)
