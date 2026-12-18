"""Scratch only: how big are the on-screen buttons while playing, on a small sideways phone?"""
import pathlib, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
LV = {'golf': "{id:'h1'}", 'archery': "{id:'l1',name:'x',theme:'meadow',arrows:8,wind:0,stars:[5,14,24],things:[{kind:'ring',x:650,r:60}]}",
      'fishing': "{id:'pond-relax',loc:'pond',mode:'relax'}", 'hoops': "__hoopsScene.level('r1')", 'bowl': "{id:'sunny'}"}
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for vw, vh in ((667, 375), (844, 390)):
        for game, lv in LV.items():
            ctx = br.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=2)
            pg = ctx.new_page()
            pg.goto((ROOT / game / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(900)
            pg.evaluate(f"document.activeElement && document.activeElement.blur(); __game.play({lv})"); pg.wait_for_timeout(2500)
            r = pg.evaluate("""() => [...document.querySelectorAll('button, a, .pad, [class*=pad]')].filter(e => e.offsetWidth).map(e => {
                const b = e.getBoundingClientRect(); return [e.className.toString().slice(0, 40) || e.tagName, Math.round(b.width), Math.round(b.height)]; })""")
            cv = pg.evaluate("(() => { const c = document.querySelector('canvas:not(.ar-cmenu):not(.ar-3d)'); return [c.clientWidth, c.clientHeight]; })()")
            print('BTN', vw, game, 'canvas', cv, json.dumps(r), flush=True)
            ctx.close()
