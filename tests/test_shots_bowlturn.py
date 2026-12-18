"""Scratch: Bowling on a phone, upright -> sideways -> upright -> sideways; every canvas's size and a picture each time."""
import sys, pathlib, base64, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
CAN = "[...document.querySelectorAll('canvas')].map(c => { const r = c.getBoundingClientRect(); const s = getComputedStyle(c); return [c.className || c.id || 'canvas', Math.round(r.width), Math.round(r.height), s.display, s.visibility, s.opacity]; })"
def shot(pg, name):
    print('CANVASES', name, json.dumps(pg.evaluate(CAN)), 'turn sign:', pg.evaluate("[...document.querySelectorAll('.ar-rotate, .ar-turnphone, .ar-turn')].some(e => e.offsetParent)"), flush=True)
    print(f'B64|bowlturn-{name}|' + base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode(), flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for start in ['side', 'up']:
        ctx = b.new_context(viewport={'width': 844, 'height': 390} if start == 'side' else {'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
        pg.goto((ROOT / 'bowl' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(2500)
        try:
            cm.to_title(pg); cm.tap(pg, 'play') if cm.find(pg, 'play') else pg.keyboard.press('Enter'); cm.into_game(pg)
        except Exception as e: print('START', repr(e)[:200])
        pg.wait_for_timeout(1500); shot(pg, f'{start}-0start')
        seq = ['up', 'side', 'up', 'side'] if start == 'side' else ['side', 'up', 'side', 'up']
        for i, way in enumerate(seq):
            pg.set_viewport_size({'width': 390, 'height': 844} if way == 'up' else {'width': 844, 'height': 390}); pg.wait_for_timeout(1500)
            shot(pg, f'{start}-{i+1}{way}')
        # a kid taps "play upright" if it's there
        ok = pg.query_selector('.ar-turnok')
        if ok and ok.is_visible(): ok.click(); pg.wait_for_timeout(1200); shot(pg, f'{start}-9playupright')
        ctx.close()
    b.close()
