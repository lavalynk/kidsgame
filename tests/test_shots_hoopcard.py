"""Scratch only: the Hoop Heroes tip card on a small phone and a desktop."""
import pathlib, base64, json, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=70)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for vw, vh, mob in ((667, 375, True), (844, 390, True), (1280, 720, False)):
        ctx = br.new_context(viewport={'width': vw, 'height': vh}, has_touch=mob, is_mobile=mob, device_scale_factor=1)
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / 'hoops' / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(900)
        pg.evaluate("document.activeElement && document.activeElement.blur(); __game.play(__hoopsScene.level('r1'))")
        pg.wait_for_timeout(3500); emit(pg, f'card-{vw}')
        print('ERRS', vw, errs); ctx.close()
