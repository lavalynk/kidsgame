"""Screenshots only (sports helper): bowling results on sideways phones and tablet."""
import pathlib, base64, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=72)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for vw, vh in ((844, 390), (667, 375), (1180, 820), (1280, 720)):
        ctx = br.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=vw < 1200, device_scale_factor=2)
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / 'bowl' / 'index.html').as_uri())
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
        pg.reload(); pg.wait_for_timeout(900)
        pg.evaluate('document.activeElement && document.activeElement.blur(); __game.play({id: "sunny"})')
        pg.wait_for_function("window.__bowlState && __bowlState() && __bowlState().state === 'aim' && __game.state === 'play'", timeout=15000)
        for i in range(200):
            st = pg.evaluate('__bowlState()')
            if st['done']: break
            if st['state'] == 'aim': pg.evaluate('__bowlTest.rollNow(9, 0.01, 0.12)')
            else: pg.wait_for_timeout(100)
        pg.wait_for_timeout(2500)
        emit(pg, f'bowl-results-{vw}x{vh}')
        print('ERRS', vw, errs)
        ctx.close()
