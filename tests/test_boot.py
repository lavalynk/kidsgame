"""The loading cover (Dec 16, Keith: "there is some lag when loading the game for the first time where it sometimes shows
the game itself").

Every page's <head> switches the cover on (html.ar-boot, css/style.css "The loading cover": the arcade's purple room with
five bouncing balls) before anything else is drawn, and arcade/canvasmenu.js takes it off one frame after the first menu
has really been drawn, so a child never sees the game world or a half-made menu while the page is getting ready.
Checks, over a little web server like GitHub Pages, on a few pages at phone, tablet and computer sizes:
  1. the cover is on from the very first moment (the page's own scripts haven't run yet) and covers the screen
     (the middle of the first picture is the cover's purple);
  2. it goes away by itself, quickly, and only once the first menu is open and drawn (or, on a page that starts without
     a menu, the maze, as soon as the page has loaded);
  2b. it goes with a clean break, never a fade (Keith, Dec 16: "the images shouldnt overlap"): the purple room is
      never see-through on any frame, Bop and the balls are gone the moment it starts to go, and it lifts away quickly;
  3. headless tests that don't ask for it never see it (localStorage kidsArcade.testBoot), so other tests are unchanged;
  4. no JavaScript errors.
Run: python3 tests/test_boot.py
"""
import functools, http.server, pathlib, sys, threading
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu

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

ON = "try { localStorage.setItem('kidsArcade.testBoot', '1'); } catch (e) { }"
# (what the cover looked like at the very start: recorded before any of the page's own scripts run)
SEEN = """document.addEventListener('DOMContentLoaded', () => { window.__bootAtStart = document.documentElement.classList.contains('ar-boot'); });"""
# (every frame while the cover is on: how see-through the purple room and Bop are)
WATCH = """(() => { const r = window.__bootFrames = [];
  const tick = () => { const de = document.documentElement; if (de && de.classList.contains('ar-boot') && document.body) {
      const a = getComputedStyle(document.body, '::after'), b = getComputedStyle(de, '::after');
      r.push({ t: performance.now(), gone: de.classList.contains('ar-booted'), op: +a.opacity, tf: a.transform,
               bop: b.visibility === 'hidden' ? 0 : +b.opacity }); }
    if (r.length < 4000) requestAnimationFrame(tick); };
  requestAnimationFrame(tick); })();"""
PAGES = ['hub', 'jungle', 'rc', 'bowl', 'ski', 'stickers', 'maze']
SIZES = [('phone', 390, 844, True), ('tablet', 1024, 768, True), ('computer', 1280, 800, False)]
LIMIT = 8000 * cmenu.SLOW

def purple(px):
    r, g, b = px[:3]
    return b > r and b > g and r < 120 and g < 90

with sync_playwright() as pw:
    br = pw.chromium.launch()
    for name in PAGES:
        for size, w, h, touch in SIZES:
            if size != 'tablet' and name not in ('hub', 'jungle', 'maze'): continue
            ctx = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, service_workers='block')
            ctx.add_init_script(ON); ctx.add_init_script(SEEN); ctx.add_init_script(WATCH)
            pg = ctx.new_page()
            pg.on('pageerror', lambda e, n=name: errors.append(f'{n}: {e}'))
            url = BASE if name == 'hub' else BASE + name + '/'
            pg.goto(url, wait_until='domcontentloaded')
            check(pg.evaluate('window.__bootAtStart === true'), f'{name} ({size}): the cover is on before the page\'s scripts run')
            # the first picture on the screen is the cover (purple in the middle), unless the page was already ready
            try:
                from PIL import Image; import io
                im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
                early = pg.evaluate("document.documentElement.classList.contains('ar-boot') && !document.documentElement.classList.contains('ar-booted')")
                if early:
                    check(purple(im.getpixel((w // 2, h // 6))), f'{name} ({size}): the cover fills the screen while the page gets ready')
            except ImportError:
                pass
            ok = True
            try: pg.wait_for_function("!document.documentElement.classList.contains('ar-boot')", timeout=LIMIT)
            except Exception: ok = False
            t = pg.evaluate('window.ArcadeMenus ? ArcadeMenus.revealedAt : null')
            check(ok, f'{name} ({size}): the cover goes away by itself (after {t} ms)')
            fr = pg.evaluate('window.__bootFrames || []')
            going = [f for f in fr if f['gone']]
            check(all(f['op'] >= 0.999 for f in fr), f'{name} ({size}): the purple room is never see-through (no fade over the page)')
            check(all(f['bop'] < 0.01 for f in going), f'{name} ({size}): Bop and the balls are gone the moment the cover goes')
            if going:
                span = going[-1]['t'] - going[0]['t']
                # (Dec 17, the test helper: GitHub's machines draw only about 5 pictures a second while a page starts, so
                #  the same few frames of the lift (4 there) took 791 ms. Quick = a few frames, and well under a second here.)
                check(span < 600 * cmenu.SLOW and len(going) <= 30, f'{name} ({size}): the cover lifts away quickly ({span:.0f} ms, {len(going)} frames)')
            if name == 'maze':
                check(pg.evaluate('!!(window.__mazeState && __mazeState())'), f'{name} ({size}): the maze is there when the cover goes')
            else:
                st = pg.evaluate('({ open: ArcadeMenus.isOpen, screen: ArcadeMenus.screen(), built: !!ArcadeMenus.lastBuild, n: ArcadeMenus.list().length })')
                check(st['open'] and st['built'] and st['n'] > 0, f'{name} ({size}): the first menu ({st["screen"]}) was drawn before the cover went ({st})')
            ctx.close()
    # ---- 3. tests that don't ask for it never see it ----
    ctx = br.new_context(viewport={'width': 1024, 'height': 768}, service_workers='block')
    ctx.add_init_script(SEEN)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(f'no cover: {e}'))
    pg.goto(BASE + 'jungle/', wait_until='domcontentloaded')
    check(pg.evaluate('window.__bootAtStart === false'), 'a headless test that doesn\'t ask for the cover doesn\'t get it')
    cmenu.wait_screen(pg)
    ctx.close()
    br.close()
check(not errors, f'no JavaScript errors {errors[:3]}')
print(f'{len(fails)} failed' if fails else 'ALL PASSED')
sys.exit(1 if fails else 0)
