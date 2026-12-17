"""Screenshots only (sports helper): Bullseye Adventure filling wide screens (view.flex)."""
import pathlib, sys, base64, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=72)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for name, view, touch in (('tall', (932, 430), True), ('phone', (844, 390), True), ('desk', (1280, 600), False), ('desk169', (1280, 720), False), ('ipad', (1024, 768), True)):
        pg = br.new_page(viewport={'width': view[0], 'height': view[1]}, device_scale_factor=1.25, has_touch=touch)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / 'archery' / 'index.html').as_uri())
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); localStorage.setItem('kidsArcade.parent', '{\"gfx\": \"sharp\"}'); }", json.dumps(prof))
        pg.reload(); pg.wait_for_timeout(900)
        themes = pg.evaluate("(() => { const out = {}; for (const l of __game.config.levels(__game)) if (!/^fr-/.test(l.id) && l.theme && !out[l.theme]) out[l.theme] = l.id; return out; })()")
        print('THEMES', themes)
        picks = list(themes.items()) if name in ('phone',) else list(themes.items())[:1]
        for th, lid in picks:
            pg.evaluate(f'document.activeElement && document.activeElement.blur(); window.__archeryReplayTest = true; __game.play(__game.config.levels(__game).find(l => l.id === "{lid}"))')
            try: pg.wait_for_function('!ArcadeMenus.isOpen', timeout=8000)
            except Exception: pass
            pg.wait_for_timeout(2400)
            print('W', name, pg.evaluate('__game.W'))
            emit(pg, f'arch-{name}-{th}')
            if name in ('tall', 'phone') and th == picks[0][0]:
                s = pg.evaluate('__archeryDebugBest(0)')
                print('BEST', s)
                if s:
                    pg.evaluate(f'__archeryFire({s["a"]}, {s["p"]})')
                    pg.wait_for_timeout(1300); emit(pg, f'arch-{name}-hit')
                    pg.wait_for_timeout(1500); emit(pg, f'arch-{name}-replay')
        print('ERRS', name, errs)
        pg.close()
