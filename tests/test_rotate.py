"""Turning a phone or tablet upright -> sideways -> upright (and again) refits every game and menu (Dec 17, Keith:
"If you go horizontal from vertical and then go back vertical, the games don't stretch back").

Real phones (iPhones above all, and home-screen apps) often give the page the OLD screen size while the "resize" event
fires after a turn, and the new size only a moment later, with no second event. A page that sized itself at that
moment stayed at the old size. This test makes the browser behave the same way (STALE below: innerWidth / innerHeight
answer the old numbers for 450 ms after every change, then quietly the new ones) and checks that after every turn:
  - the menu canvas covers exactly the whole screen, at full sharpness
  - the game picture is the same size it was the first time the device was held that way, and fits on the screen
  - nothing scrolls sideways, no JavaScript errors
for the hub, kit games (on their title menu and while playing), the coloring book and the maze, on a phone and a tablet.
Screenshots in tests/out/rotate/.
Run: python3 tests/test_rotate.py   (or: python3 tests/test_rotate.py golf hub)
"""
import sys, pathlib, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out' / 'rotate'; OUT.mkdir(parents=True, exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)

PAGES = ['hub', 'golf', 'bike', 'jungle', 'coloring', 'maze']
only = sys.argv[1:]
if only: PAGES = [p for p in PAGES if p in only]
SHAPES = [('phone', 390, 844, 3), ('tablet', 768, 1024, 2)]
PLAY = {'golf', 'bike', 'jungle'}

# innerWidth / innerHeight lag behind a turn, like a real phone: the old numbers for 450 ms, then the new ones, no event
STALE = """(() => {
  const d = Object.getOwnPropertyDescriptor(window, 'innerWidth') || Object.getOwnPropertyDescriptor(Window.prototype, 'innerWidth');
  const e = Object.getOwnPropertyDescriptor(window, 'innerHeight') || Object.getOwnPropertyDescriptor(Window.prototype, 'innerHeight');
  if (!d || !e || !d.get) return;
  const realW = () => d.get.call(window), realH = () => e.get.call(window);
  let shown = null, last = null, until = 0;
  const now = () => { const r = [realW(), realH()];
    if (!last) last = r;
    if (r[0] !== last[0] || r[1] !== last[1]) { shown = last; last = r; until = performance.now() + 450; }
    return performance.now() < until && shown ? shown : r; };
  Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => now()[0] });
  Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => now()[1] });
  window.__realSize = () => [realW(), realH()];
})();"""

LOOK = """() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return b.width ? { x: b.left, y: b.top, w: b.width, h: b.height } : null; };
  const mc = document.querySelector('.ar-cmenu canvas'), open = !!(window.ArcadeMenus && ArcadeMenus.isOpen);
  const [vw, vh] = window.__realSize ? __realSize() : [innerWidth, innerHeight];
  return { vw, vh, sw: document.documentElement.scrollWidth, game: r(document.querySelector('.ar-stage canvas')),
    menu: open ? r(mc) : null, menuPx: open && mc ? [mc.width, mc.height] : null, open, dpr: devicePixelRatio,
    state: window.__game ? __game.state : '' };
}"""

def into_play(pg, w, h):
    cm.to_title(pg); cm.tap(pg, 'start', touch=True)
    for _ in range(12):
        pg.wait_for_timeout(400)
        if pg.evaluate("__game.state") == 'play' and not pg.evaluate("ArcadeMenus.isOpen"): return True
        if pg.evaluate("ArcadeMenus.isOpen"):
            its = cm.items(pg)
            t = next((i for i in its if i['attr'] in ('ok', 'start', 'hero-0') or i['attr'].startswith('level') or i['attr'].startswith('track')), None)
            if t and not t.get('locked'): pg.touchscreen.tap(t['x'] + t['w'] / 2, t['y'] + t['h'] / 2)
            else: pg.keyboard.press('Enter')
    return pg.evaluate("__game.state") == 'play'

def turns(pg, tag, w, h):
    """upright -> sideways -> upright -> sideways -> upright: each time the same as the first time held that way"""
    first = {}
    for k, (vw, vh) in enumerate([(w, h), (h, w), (w, h), (h, w), (w, h)]):
        if k: pg.set_viewport_size({'width': vw, 'height': vh})
        pg.wait_for_timeout(1400)
        L = pg.evaluate(LOOK); way = 'upright' if vh > vw else 'sideways'; t = f'{tag} turn {k} ({way})'
        check(L['sw'] <= L['vw'] + 1, f'{t}: no sideways scrolling ({L["sw"]} <= {L["vw"]})')
        if L['open']:
            m = L['menu']
            check(m and abs(m['x']) <= 1 and abs(m['y']) <= 1 and abs(m['w'] - L['vw']) <= 1 and abs(m['h'] - L['vh']) <= 1,
                  f'{t}: the menu covers the whole screen ({m and [round(m["w"]), round(m["h"])]} vs {[L["vw"], L["vh"]]})')
            want = [round(L['vw'] * min(2, L['dpr'])), round(L['vh'] * min(2, L['dpr']))]
            # (a busy test machine can take a few seconds to redraw at the new size; the old bug never got there at all)
            try: pg.wait_for_function("w => { const c = document.querySelector('.ar-cmenu canvas'); return c && Math.abs(c.width - w[0]) <= 2 && Math.abs(c.height - w[1]) <= 2; }", arg=want, timeout=6000)
            except Exception: pass
            L = pg.evaluate(LOOK); px = L['menuPx']
            check(px and abs(px[0] - want[0]) <= 2 and abs(px[1] - want[1]) <= 2, f'{t}: the menu is drawn at full sharpness ({px} vs {want})')
        g = L['game']
        if g:
            check(g['x'] >= -1 and g['y'] >= -1 and g['x'] + g['w'] <= L['vw'] + 1 and g['y'] + g['h'] <= L['vh'] + 1,
                  f'{t}: the game picture fits on the screen ({round(g["w"])} x {round(g["h"])})')
            if way in first:
                f = first[way]
                check(abs(g['w'] - f['w']) <= 2 and abs(g['h'] - f['h']) <= 2,
                      f'{t}: the game picture is as big as the first time ({round(g["w"])} x {round(g["h"])} vs {round(f["w"])} x {round(f["h"])})')
            else: first[way] = g
        if k in (0, 1, 4): pg.screenshot(path=str(OUT / f'{tag.replace(" ", "-")}-{k}.png'))

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for page in PAGES:
        for shape, w, h, dpr in SHAPES:
            tag = f'{page} {shape}'
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=dpr)
            ctx.add_init_script(STALE)
            pg = ctx.new_page()
            pg.on('pageerror', lambda e, t=tag: errors.append(f'{t}: {e}'))
            url = ROOT / 'index.html' if page == 'hub' else ROOT / page / 'index.html'
            pg.goto(url.as_uri()); pg.evaluate("localStorage.clear(); sessionStorage.clear()"); pg.reload()
            try: cm.wait_screen(pg)
            except Exception: pg.wait_for_timeout(1500)
            turns(pg, tag + ' menu', w, h)
            if page in PLAY:
                pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(800)
                if pg.evaluate("ArcadeMenus.screen()") not in ('tap', 'title'):
                    pg.reload(); cm.wait_screen(pg)
                ok = into_play(pg, w, h)
                check(ok, f'{tag}: the game is playing')
                if ok: turns(pg, tag + ' play', w, h)
                check(pg.evaluate("__game.state") in ('play', 'pause', 'over'), f'{tag}: still in the game after turning')
            ctx.close()
    b.close()

check(not errors, f'no JavaScript errors {errors[:5]}')
print('\n' + ('all passed' if not fails else f'{len(fails)} FAILED:\n  ' + '\n  '.join(fails)))
sys.exit(1 if fails else 0)
