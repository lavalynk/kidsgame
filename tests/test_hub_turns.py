"""The arcade's home screen turned upright <-> sideways many times stays laid out for the way the screen is held
(Dec 17, Keith: "The home screen still is not working right when you change to landscape mode and back and forth").

Phones and iPads don't always tell the page the new size at once after a turn. This test makes the browser behave the
same ways (see emu(): `stale` = the old size for 450 ms after every change, `mixed` = the new width with the OLD height
for 400 ms, like a phone in the middle of turning, `late` = the old size for 6 s and then the new one with no resize
event at all, which no watcher waits that long for) and checks, after every turn, on a phone and an iPad:
  - the home screen's layout matches the way it's held now (Bop's row, the tiles' size, the bar's size)
  - the menu canvas covers the whole screen, with the right number of pixels both ways (not the other way round's)
  - the panel is drawn for the screen as it is now: full height when its tiles don't all fit (Dec 17, Keith's phone
    turned back upright kept the short panel of sideways, with an empty band below)
  - no tile or button is off the screen, no JavaScript errors
also after quick flips back and forth, and after scrolling down and turning.
Run: python3 tests/test_hub_turns.py
"""
import sys, pathlib, json, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out' / 'hub_turns'; OUT.mkdir(parents=True, exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)

def emu(kind, ms):
    return """(() => {
  const KIND = '%s', MS = %d;
  const d = Object.getOwnPropertyDescriptor(window, 'innerWidth') || Object.getOwnPropertyDescriptor(Window.prototype, 'innerWidth');
  const e = Object.getOwnPropertyDescriptor(window, 'innerHeight') || Object.getOwnPropertyDescriptor(Window.prototype, 'innerHeight');
  if (!d || !e || !d.get) return;
  const realW = () => d.get.call(window), realH = () => e.get.call(window);
  let shown = null, last = null, until = 0;
  const now = () => { const r = [realW(), realH()];
    if (!last) last = r;
    if (r[0] !== last[0] || r[1] !== last[1]) { shown = KIND === 'mixed' ? [r[0], last[1]] : last; last = r; until = performance.now() + MS; }
    return performance.now() < until && shown ? shown : r; };
  if (KIND !== 'none') {
    Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => now()[0] });
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => now()[1] });
  }
  window.__realSize = () => [realW(), realH()];
})();""" % (kind, ms)

LOOK = """() => {
  const [vw, vh] = __realSize();
  const c = ArcadeMenus.current ? ArcadeMenus.current() : null;
  const rows = c ? c.rows || [] : [];
  const mascot = rows.some(r => r.t === 'mascot' || r.t === 'pics');
  const tiles = rows.find(r => r.t === 'tiles');
  const foot = c && c.footer ? c.footer.size : null;
  const mc = document.querySelector('.ar-cmenu canvas'); const b = mc ? mc.getBoundingClientRect() : null;
  const L = ArcadeMenus.list();
  const off = L.filter(i => i.shown && (i.x < -2 || i.x + i.w > vw + 2)).map(i => i.attr);
  const foot2 = L.filter(i => ['who','daily','book','house','juke'].includes(i.attr)).map(i => [Math.round(i.x), Math.round(i.y), Math.round(i.w)]);
  return { vw, vh, iw: innerWidth, ih: innerHeight, screen: ArcadeMenus.screen(), mascot, tileW: tiles && tiles.w, foot, canvas: b && [Math.round(b.width), Math.round(b.height)],
    px: mc && [mc.width, mc.height], off, foot2, panel: ArcadeMenus.panelSize || null, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight };
}"""

def expect(L):
    wide = L['vw'] >= L['vh']
    return { 'mascot': (not wide) or L['vh'] >= 560, 'tileW': 132 if wide else 124, 'foot': 94 if (wide and L['vh'] <= 440) else 78 if wide else 74 }

def good(L, E):
    return (L['screen'] == 'hub' and L['mascot'] == E['mascot'] and L['tileW'] == E['tileW'] and L['foot'] == E['foot']
            and not L['off'] and L['canvas'] == [L['vw'], L['vh']] and L['px'] == E['px'] and panel_ok(L))

def panel_ok(L):
    # the yellow-rimmed panel is drawn for the canvas as it is now, and is full height when its tiles don't all fit
    # (Dec 17, Keith's phone: back upright, the panel kept its short sideways height, tiles cut off, empty band below)
    p = L.get('panel')
    return bool(p) and p['at'] == f"{L['px'][0]}x{L['px'][1]}" and (not p['over'] or p['h'] >= p['full'] - 2)

def settle(pg, dpr, most=8):
    """Look again and again (a slow test machine draws late) for up to `most` s; the last look."""
    t0 = time.time()
    while True:
        L = pg.evaluate(LOOK); E = expect(L); E['px'] = [round(L['vw'] * min(2, dpr)), round(L['vh'] * min(2, dpr))]
        if good(L, E) or time.time() - t0 > most: return L, E, good(L, E)
        pg.wait_for_timeout(400)

SHAPES = [('phone', 390, 844, 3), ('ipad', 820, 1180, 2)]
EMUS = [('none', 0), ('stale', 450), ('mixed', 400), ('late', 6000)]
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for shape, w, h, dpr in SHAPES:
        for kind, ms in EMUS:
            tag = f'{shape}-{kind}'
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=dpr)
            ctx.add_init_script(emu(kind, ms))
            pg = ctx.new_page(); pg.on('pageerror', lambda e, t=tag: errors.append(f'{t}: {e}'))
            pg.goto((ROOT / 'index.html').as_uri()); pg.evaluate("localStorage.clear(); sessionStorage.clear()"); pg.reload()
            cm.wait_screen(pg, 'hub'); pg.wait_for_timeout(1500)
            most = 12 if kind == 'late' else 8
            for k, (vw, vh) in enumerate([(h, w), (w, h)] * (1 if kind == 'late' else 3)):
                pg.set_viewport_size({'width': vw, 'height': vh}); pg.wait_for_timeout(1200)
                L, E, ok = settle(pg, dpr, most)
                check(ok, f'{tag} turn {k + 1} ({"sideways" if vw > vh else "upright"}): {json.dumps(L)} want {E}')
                if not ok or k in (0, 1): pg.screenshot(path=str(OUT / f'{tag}-turn{k + 1}.png'))
            # quick flips back and forth, ending sideways
            for k in range(5):
                vw, vh = (h, w) if k % 2 == 0 else (w, h)
                pg.set_viewport_size({'width': vw, 'height': vh}); pg.wait_for_timeout(260)
            if kind == 'late': ctx.close(); continue        # (6 s a turn: two turns are enough)
            L, E, ok = settle(pg, dpr)
            check(ok, f'{tag} after quick flips: {json.dumps(L)} want {E}')
            # scrolled down, then turned three times
            pg.mouse.move(vw / 2, vh / 2); pg.mouse.wheel(0, 3000); pg.wait_for_timeout(800)
            for (vw, vh) in [(w, h), (h, w), (w, h)]:
                pg.set_viewport_size({'width': vw, 'height': vh}); pg.wait_for_timeout(1200)
            L, E, ok = settle(pg, dpr)
            check(ok, f'{tag} after scrolling and turning: {json.dumps(L)} want {E}')
            pg.screenshot(path=str(OUT / f'{tag}-end.png'))
            ctx.close()
    b.close()
check(not errors, f'no page errors {errors[:5]}')
print(f'{len(fails)} failed' if fails else 'ALL PASSED')
sys.exit(1 if fails else 0)
