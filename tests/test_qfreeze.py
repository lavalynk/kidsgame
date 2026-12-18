"""Scratch (never merged): does Potion Quest keep running after pause, leaving the app, and turning the phone?"""
import json, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'quest' / 'index.html').as_uri()
errs = []
def hide(pg, on):
    pg.evaluate("h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event(h ? 'blur' : 'focus')); }", on)
def alive(pg, what):
    a = pg.evaluate('({ f: (window.__arcadePerf || {}).frames, s: JSON.stringify(__questTest.spots()), g: __game.state, n: __questState().foes })')
    pg.wait_for_timeout(1500)
    b = pg.evaluate('({ f: (window.__arcadePerf || {}).frames, s: JSON.stringify(__questTest.spots()), g: __game.state, n: __questState().foes })')
    print(f"ALIVE {what}: game={b['g']} frames {a['f']}->{b['f']} foes moved={a['s'] != b['s']} foes={b['n']}", flush=True)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for order in ('hide', 'turn', 'both'):
        ctx = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL)
        prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
        pg.reload(); pg.wait_for_timeout(1200)
        pg.evaluate('document.activeElement && document.activeElement.blur(); __game.play({ id: "s3", fresh: true })'); pg.wait_for_timeout(2500)
        pg.evaluate('__questPick(0); __questWave(__questState().waves - 1); __questBot(true, 1)')
        pg.wait_for_function("__questState().bossType", timeout=30000); pg.wait_for_timeout(2000); pg.evaluate('__questBot(false)')
        alive(pg, f'{order} start')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500); alive(pg, f'{order} paused'); pg.keyboard.press('Escape'); pg.wait_for_timeout(500); alive(pg, f'{order} resumed')
        if order in ('hide', 'both'):
            hide(pg, True); pg.wait_for_timeout(2000); hide(pg, False); pg.wait_for_timeout(500); alive(pg, f'{order} back from app (game {pg.evaluate("__game.state")})')
            if pg.evaluate('__game.state') != 'play': pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
            alive(pg, f'{order} after Keep playing')
        if order in ('turn', 'both'):
            pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(1500); alive(pg, f'{order} upright')
            pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(1500); alive(pg, f'{order} sideways again')
            pg.wait_for_timeout(3000); alive(pg, f'{order} 3 s later')
        pg.evaluate('__questBot(true, 1)'); pg.wait_for_timeout(8000); alive(pg, f'{order} bot on'); print(f"  boss hp {pg.evaluate('__questState().boss')}", flush=True)
        ctx.close()
    b.close()
for e in errs[:20]: print('ERR', e)
print('ERRORS', len(errs))
