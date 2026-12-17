"""Screenshots-only style run (sports helper): what makes a picture slow? Same game, with one kind of drawing switched off."""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'tools'))
from playwright.sync_api import sync_playwright
import cmenu as cm
import frametime as ft
ROOT = pathlib.Path(__file__).resolve().parent.parent
VARIANTS = {
  'base': '',
  'noShadow': "Object.defineProperty(CanvasRenderingContext2D.prototype, 'shadowBlur', { set() {}, get() { return 0; } });",
  'noGrad': "{ const P = CanvasRenderingContext2D.prototype; P.createRadialGradient = function(){ return '#888'; }; P.createLinearGradient = function(){ return '#888'; }; }",
  'noLighter': "{ const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'globalCompositeOperation'); Object.defineProperty(CanvasRenderingContext2D.prototype, 'globalCompositeOperation', { set(v) { d.set.call(this, v === 'lighter' ? 'source-over' : v); }, get() { return d.get.call(this); } }); }",
  'noImage': "{ const P = CanvasRenderingContext2D.prototype, o = P.drawImage; let n = 0; P.drawImage = function(...a) { if (a[0] instanceof HTMLCanvasElement && a[0].width > 400) return; return o.apply(this, a); }; }",
}
def run(pw, game, var, slow):
    b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 1280, 'height': 800})
    if VARIANTS[var]: pg.add_init_script(VARIANTS[var])
    pg.goto((ROOT / game / 'index.html').as_uri()); pg.evaluate("localStorage.clear()"); pg.reload()
    cm.to_title(pg); cm.tap(pg, 'start'); cm.into_game(pg)
    pg.wait_for_function("__game.state === 'play'", timeout=10000)
    bot = ft.BOTS.get(game)
    if bot: pg.evaluate(f'(() => {{ {bot}; }})()')
    cdp = pg.context.new_cdp_session(pg)
    if slow > 1: cdp.send('Emulation.setCPUThrottlingRate', {'rate': slow})
    res = []
    for lite in (0, 1):
        pg.evaluate(f'__game.setLite && __game.setLite({lite}); window.__lockLite = {lite}')
        pg.wait_for_timeout(600)
        pg.evaluate('Arcade.perf.flush = true; Arcade.perf.reset()')
        pg.wait_for_timeout(2000)
        c = pg.evaluate('Object.assign(Arcade.perf.cost(), { lite: __game.lite() })')
        res.append(f"lite{lite}->{c['lite']}: {c['draw']:6.1f} ms (worst {c['worst']:5.1f})")
    b.close()
    print(f'{game:8} {var:9} x{slow}: ' + ' | '.join(res), flush=True)
with sync_playwright() as pw:
    for g in sys.argv[1:] or ['hoops', 'fishing', 'archery', 'golf']:
        for v in VARIANTS:
            try: run(pw, g, v, 1)
            except Exception as e: print('FAILED', g, v, str(e)[:200])
