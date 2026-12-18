"""Scratch: every game's first screen at 4 sizes (not for main)."""
import json, pathlib, base64
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
GAMES = 'abc archery bike bowl claw coloring feed fishing golf hoops house jukebox jungle maze parent piano quest rc ski space stickers trail'.split()
def shot(pg, name):
    d = base64.b64encode(pg.screenshot(type='jpeg', quality=40)).decode()
    for k in range(0, len(d), 8000): print(f'B64|{name}|{k // 8000}|{d[k:k + 8000]}')
CHK = """() => { const vw = innerWidth, vh = innerHeight;
  const corners = [...document.querySelectorAll('.ar-corner')].filter(c => c.offsetParent || getComputedStyle(c).position === 'fixed').map(c => c.getBoundingClientRect()).filter(r => r.width > 0);
  const L = window.ArcadeMenus && ArcadeMenus.isOpen ? ArcadeMenus.list().filter(i => i.shown) : [];
  const off = L.filter(i => i.x < -1 || i.y < -1 || i.x + i.w > vw + 1 || i.y + i.h > vh + 1).map(i => i.attr || i.label);
  const small = L.filter(i => Math.min(i.w, i.h) < 44 && !/^(sfx|music)$/.test(i.label)).map(i => (i.attr || i.label) + ' ' + Math.round(i.w) + 'x' + Math.round(i.h));
  const under = L.filter(i => corners.some(c => Math.min(i.x + i.w, c.right) - Math.max(i.x, c.left) > 8 && Math.min(i.y + i.h, c.bottom) - Math.max(i.y, c.top) > 8)).map(i => i.attr || i.label);
  return { scr: window.ArcadeMenus && ArcadeMenus.isOpen ? ArcadeMenus.screen() : '(no menu)', off, small, under, hs: document.documentElement.scrollWidth > vw + 2 }; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for vw, vh in [(568, 320), (375, 667), (1024, 768), (768, 1024)]:
        for g in GAMES:
            ctx = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=1)
            pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:100]))
            pg.goto((ROOT / g / 'index.html').as_uri()); pg.evaluate("localStorage.clear()"); pg.reload()
            try: pg.wait_for_function("window.ArcadeMenus && ArcadeMenus.isOpen && ArcadeMenus.list().length > 0", timeout=12000)
            except Exception: pass
            pg.wait_for_timeout(2200)
            r = pg.evaluate(CHK); bad = r['off'] or r['small'] or r['under'] or r['hs'] or errs
            print('BAD' if bad else 'OK ', g, vw, json.dumps(r), errs[:2])
            if bad or vw in (568, 375): shot(pg, f'{g}-{vw}')
            ctx.close()
    b.close()
raise SystemExit(1)
