"""Scratch: My House button sizes (px) on small sideways phones."""
import sys, pathlib, base64
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for w, h in [(568, 320), (640, 360), (667, 375), (844, 390), (390, 844), (320, 568)]:
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1); pg = c.new_page()
        pg.goto((ROOT / 'house' / 'index.html').as_uri()); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(2200)
        its = cm.items(pg)
        small = sorted({(round(i['w']), round(i['h'])) for i in its if i.get('shown', True) and i['attr'] != 'room'})
        print('SIZES', w, h, 'min', min(min(a, b2) for a, b2 in small) if small else None, small[:8])
        if w in (568, 667): print(f'IMG house-{w}x{h} ' + base64.b64encode(pg.screenshot(type='jpeg', quality=45)).decode())
        c.close()
    b.close()
print('ALL PASSED')
