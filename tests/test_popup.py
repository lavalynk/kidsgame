"""One look for the little floating words ("+5", "Great!", "Loop!") in every game (Dec 16, visual plan: one popup).

`Arcade.draw.popup(ctx, p, { life, size })` in arcade/shared.js draws them all: it pops in a bit big with a small
overshoot, settles at its size, and fades out over the last third of its life. Calm motion: no pop, just the fade.
Checks, on a little test canvas in the hoops page:
  1. at the start the word is smaller than its size, a moment later a bit bigger (the overshoot), then exactly its size;
  2. it is fully there in the middle of its life and gone at the end;
  3. in Calm motion it is its full size from the start;
  4. the 10 games that float words all use it (no game draws its own any more);
  5. no JavaScript errors.
Run: python3 tests/test_popup.py
"""
import functools, http.server, pathlib, re, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

# (draws one popup at time t on a fresh canvas; returns the ink's height in pixels and its strongest alpha)
MEASURE = """([t, calm]) => {
  const cv = document.createElement('canvas'); cv.width = 400; cv.height = 200;
  const ctx = cv.getContext('2d');
  Arcade.draw.popup(ctx, { text: 'Great!', x: 200, y: 100, t, color: '#ffd166' }, { life: 1.2, size: 40 });
  const d = ctx.getImageData(0, 0, 400, 200).data;
  let top = 999, bot = -1, amax = 0;
  for (let y = 0; y < 200; y++) for (let x = 0; x < 400; x++) {
    const a = d[(y * 400 + x) * 4 + 3]; if (a > 40) { top = Math.min(top, y); bot = Math.max(bot, y); } amax = Math.max(amax, a);
  }
  return { h: bot >= top ? bot - top : 0, a: amax };
}"""

with sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = br.new_context(viewport={'width': 900, 'height': 600}, service_workers='block').new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + 'hoops/'); pg.wait_for_function("!!(window.Arcade && Arcade.draw && typeof Arcade.draw.popup === 'function')", timeout=15000)
    pg.evaluate("document.fonts.load('700 40px Fredoka')"); pg.wait_for_timeout(300)
    m = {t: pg.evaluate(MEASURE, [t, False]) for t in (0.0, 0.17, 0.5, 1.19, 1.25)}
    print({t: v for t, v in m.items()}, flush=True)
    check(m[0.0]['h'] < m[0.5]['h'] * 0.85, f"it pops in smaller ({m[0.0]['h']} < {m[0.5]['h']} high)")
    check(m[0.17]['h'] > m[0.5]['h'], f"then a bit bigger than its size ({m[0.17]['h']} > {m[0.5]['h']})")
    check(m[0.5]['a'] > 240, 'fully there in the middle of its life')
    check(m[1.19]['a'] < 40, 'nearly gone at the very end')
    check(m[1.25]['h'] == 0, 'gone after its life')
    # Calm motion: full size from the start
    pg.evaluate("localStorage.setItem('kidsArcade.parent', JSON.stringify({ motion: 'calm' })); Arcade.calm.refresh && Arcade.calm.refresh()")
    pg.reload(); pg.wait_for_function("!!(window.Arcade && Arcade.draw && typeof Arcade.draw.popup === 'function')", timeout=15000)
    pg.evaluate("document.fonts.load('700 40px Fredoka')"); pg.wait_for_timeout(1200)
    c0, c5 = pg.evaluate(MEASURE, [0.05, True]), pg.evaluate(MEASURE, [0.5, True])
    check(abs(c0['h'] - c5['h']) <= 1, f"Calm motion: no pop, the same size from the start ({c0['h']} vs {c5['h']})")
    br.close()

# every game that floats words uses the kit's popup
GAMES = ['abc', 'archery', 'bike', 'fishing', 'hoops', 'jungle', 'piano', 'rc', 'space', 'trail']
for g in GAMES:
    src = (ROOT / g / f'{g}.js').read_text()
    own = re.findall(r'for \(const \w+ of popups\)[^\n]*D\.text\(', src)
    check('D.popup(' in src and not own, f'{g}: floating words use the kit\'s one look')
check(not errors, f'no JavaScript errors ({errors[:2]})')
print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED'))
sys.exit(1 if fails else 0)
