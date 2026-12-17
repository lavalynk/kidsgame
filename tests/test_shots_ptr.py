"""scratch (playtester): Snowy Slopes results screen at phone and tablet sizes"""
import sys, pathlib, base64
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'ski' / 'index.html').as_uri()
SIZES = {'phone-side': (844, 390), 'tablet-side': (1180, 820), 'tablet-up': (820, 1180), 'phone-up': (390, 844)}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for name, (w, h) in SIZES.items():
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        try:
            pg.goto(URL); cm.to_title(pg)
            pg.evaluate("for (const k of ['bunny', 'woods', 'flags']) __game.save.levels[k] = { done: true, stars: 1 }; __game.store()")
            cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels')
            cm.tap(pg, 'level-bunny'); cm.into_game(pg)
            pg.wait_for_function("window.__skiState && __skiState() && __skiState().state === 'ski' && !ArcadeMenus.isOpen", timeout=8000)
            pg.evaluate("__skiTest.clear()"); pg.evaluate("__skiTest.goTo(__skiState().chaseAt + 30, 0)")
            pg.keyboard.down('ArrowDown')
            pg.wait_for_function("__skiState().state !== 'ski'", timeout=20000)
            pg.keyboard.up('ArrowDown')
            cm.wait_screen(pg, 'results', timeout=8000); pg.wait_for_timeout(1500)
            fit = pg.evaluate("""() => { const out = []; for (const el of document.querySelectorAll('.ar-cmenu *')) {
                const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
                if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.top < -1 || r.left < -1) out.push((el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) + ' @' + [r.left, r.top, r.right, r.bottom].map(Math.round)); }
                const sc = [...document.querySelectorAll('.ar-cmenu *')].filter(e => e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY !== 'visible').map(e => e.className + ' ' + e.scrollHeight + '>' + e.clientHeight);
                return { off: out.slice(0, 6), scroll: sc.slice(0, 4) }; }""")
            print('RESULTS', name, fit, 'errors', errs, flush=True)
        except Exception as e:
            print('RESULTS', name, 'could not reach results:', str(e)[:200], flush=True)
        jpg = pg.screenshot(type='jpeg', quality=70)
        print('B64|ski-' + name + '-results.jpg|' + base64.b64encode(jpg).decode(), flush=True)
        ctx.close()
