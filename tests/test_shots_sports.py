"""Screenshots only (sports helper): Hoop Heroes Around the World + court picker."""
import pathlib, base64, json, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=72)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for vw, vh in ((1280, 720), (844, 390)):
        pg = br.new_page(viewport={'width': vw, 'height': vh}, device_scale_factor=1)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / 'hoops' / 'index.html').as_uri())
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); localStorage.setItem('kidsArcade.parent', '{\"gfx\": \"sharp\"}'); }", json.dumps(prof))
        pg.reload(); pg.wait_for_timeout(900)
        if vw == 1280:
            cm.to_title(pg); cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels'); pg.wait_for_timeout(400)
            if cm.find(pg, 'tab-1'): cm.tap(pg, 'tab-1'); pg.wait_for_timeout(700)
            emit(pg, 'hoops-picker')
        pg.evaluate("document.activeElement && document.activeElement.blur(); __game.play(__hoopsScene.level('c5'))")
        pg.wait_for_function("window.__hoopsState && __hoopsState().level === 'c5' && __hoopsState().ready", timeout=10000)
        for i in range(7):
            pg.evaluate('__hoopsAimNow()'); pg.evaluate('__hoopsStep(1.6)')
        pg.wait_for_timeout(300)
        emit(pg, f'hoops-world-{vw}')
        print('WORLD', pg.evaluate('__hoopsCourt().world'), pg.evaluate('__hoopsSaid()'))
        print('ERRS', vw, errs)
        pg.close()
