"""Scratch: rotation repro (portrait -> landscape -> portrait). Exits 1."""
import pathlib, sys, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=60)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
LOOK = """() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
  const vv = window.visualViewport;
  return { iw: innerWidth, ih: innerHeight, cw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth,
    vv: vv ? [Math.round(vv.width), Math.round(vv.height), +vv.scale.toFixed(2)] : null,
    game: r(document.querySelector('.ar-stage canvas')), menu: r(document.querySelector('.ar-cmenu canvas')),
    menuOpen: !!(window.ArcadeMenus && ArcadeMenus.isOpen), state: window.__game ? __game.state : '', W: window.__game ? __game.W : 0,
    tall: document.body.classList.contains('ar-tall'), turn: document.body.classList.contains('ar-turnshow') };
}"""
with sync_playwright() as pw:
    br = pw.chromium.launch()
    for game, shape in [('golf', (390, 844)), ('bike', (390, 844)), ('', (390, 844)), ('golf', (768, 1024)), ('coloring', (390, 844))]:
        w, h = shape
        ctx = br.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=3)
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        url = (ROOT / game / 'index.html') if game else (ROOT / 'index.html')
        pg.goto(url.as_uri()); pg.evaluate('localStorage.clear(); sessionStorage.clear()'); pg.reload(); pg.wait_for_timeout(1500)
        tag = (game or 'hub') + f'-{w}'
        for phase in ('menu', 'play'):
            if phase == 'play':
                if game not in ('golf', 'bike'): break
                try:
                    cm.to_title(pg); cm.tap(pg, 'start', touch=True)
                    for _ in range(10):
                        pg.wait_for_timeout(400)
                        if pg.evaluate('__game.state') == 'play' and not pg.evaluate('ArcadeMenus.isOpen'): break
                        if pg.evaluate('ArcadeMenus.isOpen'):
                            its = cm.items(pg)
                            t = next((i for i in its if i['attr'].startswith('level') or i['attr'] in ('ok', 'start')), None)
                            if t: pg.touchscreen.tap(t['x'] + t['w'] / 2, t['y'] + t['h'] / 2)
                    if pg.evaluate("document.body.classList.contains('ar-turnshow')"):
                        pg.evaluate("document.querySelector('.ar-turnok').click()"); pg.wait_for_timeout(400)
                except Exception as e:
                    print('PLAYFAIL', tag, e); break
            for k, (vw, vh) in enumerate([(w, h), (h, w), (w, h), (h, w), (w, h)]):
                if k: pg.set_viewport_size({'width': vw, 'height': vh})
                pg.wait_for_timeout(900)
                print('LOOK', tag, phase, k, vw, vh, json.dumps(pg.evaluate(LOOK)), flush=True)
                if k in (0, 2): emit(pg, f'{tag}-{phase}-{k}')
        print('ERRS', tag, errs)
        ctx.close()
sys.exit(1)
