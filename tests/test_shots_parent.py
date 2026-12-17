"""Scratch: screenshots of the Parent corner, sticker book and a trophy screen (Parent corner helper).
Prints B64|name|... lines and exits 1 on purpose. Only on scratch branches."""
import sys, json, base64, pathlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
url = lambda p: (ROOT / p).as_uri()
TWO = json.dumps({'active': 'p1', 'list': [
    {'id': 'p1', 'name': 'Sam', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'},
    {'id': 'p2', 'name': 'Ava', 'pet': 'dog', 'color': '#118ab2', 'age': 'little'}]})
SIZES = [('phone', 390, 844), ('tablet', 820, 1180), ('desk', 1280, 800), ('phoneL', 844, 390)]
ONLY = sys.argv[1:] or None
errs = []
def shot(pg, name):
    b = pg.screenshot(type='jpeg', quality=55)
    print('B64|' + name + '|' + base64.b64encode(b).decode(), flush=True)
def setup(pg, page, gate=True):
    pg.goto(url(page))
    pg.evaluate("""([p]) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('kidsArcade.profiles', p);
      localStorage.setItem('kidsArcade.testDay', '2026-11-16'); sessionStorage.setItem('kidsArcade.picked', '1'); }""", [TWO])
    pg.reload(); pg.wait_for_timeout(500)
    pg.evaluate("""() => { const PA = Arcade.parent; if (!PA || !PA._tick) return;
      for (const [g, s] of [['hoops', 1500], ['bike', 900], ['coloring', 600], ['golf', 300]]) PA.add(s, g, 'p1'); }""")
import subprocess, os
if os.environ.get('PHONES', '1') == '1':
    r = subprocess.run([sys.executable, str(ROOT / 'tests' / 'test_phones.py'), 'parent', 'stickers'], capture_output=True, text=True, timeout=1500)
    for line in r.stdout.splitlines():
        if line.startswith('FAIL') or 'FAILED' in line or 'PASSED' in line: print('PHONES', line[:400])
    print('PHONES exit', r.returncode)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for nm, w, h in SIZES:
        if ONLY and nm not in ONLY: continue
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=nm != 'desk', is_mobile=nm != 'desk', device_scale_factor=1)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        try:
            setup(pg, 'parent/index.html')
            pg.wait_for_timeout(1500); shot(pg, f'door-{nm}')
            pg.evaluate("sessionStorage.setItem('kidsArcade.parentOK', '1')"); pg.reload()
            cm.wait_screen(pg, 'parent'); pg.wait_for_timeout(600); shot(pg, f'kid-{nm}')
            pg.mouse.move(w / 2, h / 2); pg.mouse.wheel(0, 700); pg.wait_for_timeout(600); shot(pg, f'kid2-{nm}')
            pg.mouse.wheel(0, 1400); pg.wait_for_timeout(600); shot(pg, f'kid3-{nm}')
            cm.tap(pg, 'device'); pg.wait_for_timeout(700); shot(pg, f'device-{nm}')
            cm.tap(pg, 'help'); pg.wait_for_timeout(700); shot(pg, f'help-{nm}')
            # the time-up wall on the hub
            pg.evaluate("() => { const x = Arcade.parent.load(); x.limit.p1 = 15; Arcade.parent.save(x); }")
            pg.goto(url('index.html')); pg.wait_for_timeout(2500); shot(pg, f'wall-{nm}')
            if pg.locator('[data-grown]').count():
                pg.click('[data-grown]'); pg.wait_for_timeout(700); shot(pg, f'gatewall-{nm}')
                pg.click('[data-gate-key="1"]' if pg.evaluate('Arcade.parent.gateAnswer()[0]') != 1 else '[data-gate-key="2"]')
                pg.wait_for_timeout(500); shot(pg, f'gatewrong-{nm}')
        except Exception as e: print('ERR parent', nm, e)
        try:
            setup(pg, 'stickers/index.html')
            pg.evaluate("""() => { const d = Arcade.store.load(); d.stickers = { have: Arcade.stickers.list.filter((s, i) => i % 3 === 0).map(s => s.id), seen: [] }; Arcade.store.save(); }""")
            pg.reload(); cm.wait_screen(pg, 'stickers-book'); pg.wait_for_timeout(900); shot(pg, f'book-{nm}')
            cm.tap(pg, 'next'); pg.wait_for_timeout(800); shot(pg, f'book2-{nm}')
            it = next((i for i in cm.items(pg) if i['attr'].startswith('sticker-')), None)
            if it: cm.tap(pg, it['attr']); pg.wait_for_timeout(900); shot(pg, f'one-{nm}')
            pg.reload(); cm.wait_screen(pg, 'stickers-book'); pg.wait_for_timeout(600)
            own = next((i for i in cm.items(pg) if i['attr'] == 'sticker-' + pg.evaluate("Arcade.stickers.list[0].id")), None)
            if own: cm.tap(pg, own['attr']); pg.wait_for_timeout(1400); shot(pg, f'oneown-{nm}')
            pg.reload(); cm.wait_screen(pg, 'stickers-book'); pg.wait_for_timeout(600)
            cm.tap(pg, 'looks'); pg.wait_for_timeout(900); shot(pg, f'looks-{nm}')
        except Exception as e: print('ERR book', nm, e)
        try:
            setup(pg, 'hoops/index.html'); cm.wait_screen(pg); pg.wait_for_timeout(600)
            cm.tap(pg, 'trophies'); pg.wait_for_timeout(900); shot(pg, f'trophies-{nm}')
            pg.evaluate("() => { __game.save.achievements.push('fire', 'downtown', 'win'); }")
            cm.tap(pg, 'back'); pg.wait_for_timeout(500); cm.tap(pg, 'trophies'); pg.wait_for_timeout(1200); shot(pg, f'trophies3-{nm}')
            setup(pg, 'golf/index.html'); cm.wait_screen(pg); pg.wait_for_timeout(600)
            pg.evaluate("() => { __game.save.achievements.push('first', 'ace', 'birdie', 'bank', 'pipe'); }")
            cm.tap(pg, 'trophies'); pg.wait_for_timeout(1200); shot(pg, f'trophiesgolf-{nm}')
        except Exception as e: print('ERR trophies', nm, e)
        ctx.close()
    b.close()
print('ERRORS', errs[:8])
sys.exit(1)
