"""Scratch: which hub items are small on small phones (not for main)."""
import json, pathlib, base64, io
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for vw, vh in [(360, 640), (375, 667), (390, 844), (640, 360)]:
        ctx = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = ctx.new_page()
        pg.goto((ROOT / 'index.html').as_uri())
        prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
        pg.reload(); pg.wait_for_timeout(700)
        try: pg.wait_for_function("ArcadeMenus.cascadeInfo.done >= ArcadeMenus.cascadeInfo.tiles", timeout=8000)
        except Exception: pass
        its = pg.evaluate("ArcadeMenus.list()")
        print(vw, vh, json.dumps(pg.evaluate("ArcadeMenus.cascadeInfo")))
        for i in its:
            if (i['w'] < 44 or i['h'] < 44): print('  SMALL', i.get('attr'), repr(i.get('label')), round(i['x']), round(i['y']), round(i['w']), round(i['h']), i.get('shown'))
        png = pg.screenshot(type='jpeg', quality=60)
        d = base64.b64encode(png).decode()
        for k in range(0, len(d), 8000): print(f'B64|hub{vw}x{vh}|{k // 8000}|{d[k:k + 8000]}')
        ctx.close()
    b.close()
raise SystemExit(1)
