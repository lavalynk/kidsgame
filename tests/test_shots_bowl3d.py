"""Scratch only: Bowling Buddies 3D as a layer vs copied: frame cost + pictures."""
import pathlib, base64, json, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=75)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for vw, vh, mob in ((1280, 720, False), (844, 390, True)):
        ctx = br.new_context(viewport={'width': vw, 'height': vh}, has_touch=mob, is_mobile=mob, device_scale_factor=1)
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.goto((ROOT / 'bowl' / 'index.html').as_uri()); pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.parent', '{\"gfx\": \"sharp\"}')"); pg.reload(); pg.wait_for_timeout(1000)
        pg.evaluate("document.activeElement && document.activeElement.blur(); __game.play({id: 'disco'})"); pg.wait_for_timeout(3000)
        res = {}
        for mode in ('layer', 'copy', 'layer2'):
            pg.evaluate(f"__bowlTest.copyMode({'true' if mode == 'copy' else 'false'})"); pg.wait_for_timeout(600)
            pg.evaluate('__arcadePerf.reset()'); pg.wait_for_timeout(4000)
            res[mode] = (pg.evaluate('__arcadePerf.cost()'), pg.evaluate('__bowlTest.layered()'), pg.evaluate('__bowlTest.colors()'))
            emit(pg, f'b3d-{vw}-{mode}')
        pg.evaluate('__bowlTest.copyMode(false)')
        pg.evaluate('__bowlTest.rollNow(9, 0.01, 0.12)'); pg.wait_for_timeout(300); emit(pg, f'b3d-{vw}-after')
        print('RESULT', vw, json.dumps(res), 'ERRS', errs, flush=True)
        ctx.close()
