"""Scratch (not for main): turn the hub back and forth many times, emulating phone quirks; screenshots + layout facts."""
import sys, os, pathlib, json, base64
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
fails = []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)
def b64(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=45, scale='css')).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)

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
    px: mc && [mc.width, mc.height], off, foot2, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight };
}"""

def expect(L):
    wide = L['vw'] >= L['vh']
    return { 'mascot': (not wide) or L['vh'] >= 560, 'tileW': 132 if wide else 124, 'foot': 94 if (wide and L['vh'] <= 440) else 78 if wide else 74 }

SHAPES = [('ipad', 820, 1180, 2)]
EMUS = [('stale', 450)]
errors = []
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
            seq = [(h, w), (w, h)] * 4
            for k, (vw, vh) in enumerate(seq[:3]):
                pg.set_viewport_size({'width': vw, 'height': vh}); pg.wait_for_timeout(2200)
                L = pg.evaluate(LOOK); E = expect(L)
                ok = L['mascot'] == E['mascot'] and L['tileW'] == E['tileW'] and L['foot'] == E['foot'] and not L['off'] and L['canvas'] == [vw, vh]
                check(ok, f'{tag} turn {k+1} {vw}x{vh}: {json.dumps(L)} want {E}')
                if not ok: print('DBG', '\n   '.join(pg.evaluate('ArcadeMenus.dbg.slice(-40)')))
                if k in (0, 1, 6, 7) or not ok: b64(pg, f'{tag}-t{k+1}')
            # quick flips
            for k in range(5):
                vw, vh = (h, w) if k % 2 == 0 else (w, h)
                pg.set_viewport_size({'width': vw, 'height': vh}); pg.wait_for_timeout(260)
            pg.wait_for_timeout(2600)
            L = pg.evaluate(LOOK); E = expect(L)
            ok = L['mascot'] == E['mascot'] and L['tileW'] == E['tileW'] and L['foot'] == E['foot'] and not L['off']
            check(ok, f'{tag} after quick flips: {json.dumps(L)} want {E}'); b64(pg, f'{tag}-quick')
            # scroll to the bottom, then turn twice
            pg.mouse.move(vw / 2, vh / 2); pg.mouse.wheel(0, 3000); pg.wait_for_timeout(800)
            for (vw, vh) in [(w, h), (h, w), (w, h)]:
                pg.set_viewport_size({'width': vw, 'height': vh}); pg.wait_for_timeout(2200)
            L = pg.evaluate(LOOK); E = expect(L)
            check(L['mascot'] == E['mascot'] and not L['off'], f'{tag} after scroll + turns: {json.dumps(L)}'); b64(pg, f'{tag}-scrolled')
            ctx.close()
    b.close()
check(not errors, f'no page errors {errors[:5]}')
print(f'{len(fails)} failed' if fails else 'ALL PASSED')
sys.exit(1 if fails else 0)
