"""The how-to card (Dec 18, QA): its speaker button (Hear it again) never covers a picture card or the green Go button,
on a sideways phone, a small sideways phone, a sideways tablet and an upright phone, in every kit game.
Run: python3 tests/test_howto_card.py   (or: python3 tests/test_howto_card.py jungle ski)
"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

GAMES = ['jungle', 'ski', 'bike', 'hoops', 'golf', 'archery', 'trail', 'quest', 'space', 'abc', 'fishing', 'piano', 'claw', 'feed', 'bowl']
only = sys.argv[1:]
if only: GAMES = [g for g in GAMES if g in only]
SIZES = [('phone sideways', 844, 390), ('small phone sideways', 667, 375), ('tablet sideways', 1180, 820), ('phone upright', 390, 844)]
GEOM = """(() => { const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const sp = document.querySelector('.ar-controls .ar-voice'), box = document.querySelector('.ar-ctl-box');
  if (!sp || !box) return { none: true };
  const s = R(sp), bx = R(box), hit = [];
  const cut = (a, c) => a.l < c.r - 1 && a.r > c.l + 1 && a.t < c.b - 1 && a.b > c.t + 1;
  document.querySelectorAll('.ar-controls .ar-step, .ar-controls .ar-ctl-go').forEach((e, i) => { if (cut(s, R(e))) hit.push(e.className + ' ' + e.textContent.trim().slice(0, 20)); });
  const inside = s.l >= bx.l - 1 && s.r <= bx.r + 1 && s.t >= bx.t - 1 && s.b <= bx.b + 1;
  const onScreen = bx.l >= -1 && bx.t >= -1 && bx.r <= innerWidth + 1 && bx.b <= innerHeight + 1;
  return { hit, inside, onScreen, w: Math.round(s.r - s.l) }; })()"""

def play(pg, game):
    if cm.is_canvas(pg):
        cm.to_title(pg); pg.wait_for_timeout(600); cm.tap(pg, 'start')
    else:
        pg.mouse.click(300, 200); pg.wait_for_timeout(800)
        for _ in range(4):
            if pg.evaluate('__game.state') == 'play': break
            start = pg.locator('[data-start]:visible, .ar-btn.big:visible').first
            if start.count(): start.evaluate('b => b.click()')
            else: pg.keyboard.press('Enter')
            pg.wait_for_timeout(700)
    pg.wait_for_timeout(500)
    if game == 'quest': pg.evaluate('__questPick(0)'); pg.wait_for_timeout(300)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in GAMES:
        for name, w, h in SIZES:
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); pg = ctx.new_page()
            pg.on('pageerror', lambda e, gm=game: errors.append(f'{gm}: {e}'))
            pg.goto((ROOT / game / 'index.html').as_uri())
            pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testControls', '1'); sessionStorage.setItem('ar-upright', '1')")
            pg.reload(); pg.wait_for_timeout(900)
            try:
                play(pg, game)
                pg.wait_for_selector('.ar-controls .ar-voice', timeout=5000)
                pg.wait_for_timeout(500)          # (the card pops in)
                gm = pg.evaluate(GEOM)
                check(not gm.get('none') and not gm['hit'] and gm['inside'] and gm['onScreen'],
                      f"{game}, {name}: the speaker button sits clear of the pictures and Go {gm}")
                if game in ('jungle', 'ski') and w == 844: pg.screenshot(path=str(ROOT / 'tests' / 'out' / f'howto-{game}-{w}x{h}.png'))
            except Exception as e:
                check(False, f'{game}, {name}: the how-to card came up ({str(e)[:120]})')
            ctx.close()
    b.close()
print('ERRORS', errors)
if errors: fails.append('page errors')
print(f'{len(fails)} failed' if fails else 'ALL PASS')
sys.exit(1 if fails else 0)
