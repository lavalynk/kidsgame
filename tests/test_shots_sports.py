"""Screenshots only (sports helper): Bowling Buddies filling wide phones (view.flex), 3D and flat."""
import pathlib, sys, base64, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=78)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for name, view, touch in (('tall', (932, 430), True), ('phone', (844, 390), True), ('desk', (1280, 600), False), ('ipad', (1024, 768), True)):
        for flat in (False, True):
            pg = br.new_page(viewport={'width': view[0], 'height': view[1]}, device_scale_factor=1.5, has_touch=touch)
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto((ROOT / 'bowl' / 'index.html').as_uri())
            prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
            pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); localStorage.setItem('kidsArcade.parent', '{\"gfx\": \"sharp\"}'); }", json.dumps(prof))
            pg.reload(); pg.wait_for_timeout(900)
            pg.evaluate('document.activeElement && document.activeElement.blur(); __game.play({id: "disco"})')
            pg.wait_for_function("window.__bowlState && __bowlState() && __bowlState().state === 'aim' && !ArcadeMenus.isOpen", timeout=10000)
            if flat: pg.evaluate('__bowlTest.noGL()')
            pg.wait_for_timeout(900)
            tag = f'bowl-{name}-{"flat" if flat else "3d"}'
            print('W', tag, pg.evaluate('__game.W || (window.__game && __game.g && __game.g.W)'))
            emit(pg, tag + '-aim')
            pg.evaluate('__bowlTest.roll(9, 0.0)'); pg.wait_for_timeout(1500); emit(pg, tag + '-roll')
            print('ERRS', tag, errs)
            pg.close()
