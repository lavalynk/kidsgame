"""Scratch screenshots (never merged): Potion Quest's screens on phones and tablets, upright and sideways."""
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'quest' / 'index.html').as_uri()
errs = []
SIZES = [('phone-up', 390, 844, True), ('phone-side', 844, 390, True), ('tab-up', 820, 1180, True), ('tab-side', 1180, 820, True), ('desk', 1280, 720, False)]
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for name, w, h, touch in SIZES:
        pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch and w < 900)
        pg.on('pageerror', lambda e, n=name: errs.append(n + ': ' + str(e)))
        pg.on('console', lambda m, n=name: errs.append(n + ' console: ' + m.text) if m.type == 'error' else None)
        pg.goto(URL)
        prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
        pg.reload(); pg.wait_for_timeout(800)
        def play(sid):
            pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{ id: "{sid}", fresh: true }})'); pg.wait_for_timeout(2400)
        def shot(what):
            import base64
            d = pg.screenshot(type='jpeg', quality=42)
            print(f'SHOT {name}-{what} ' + base64.b64encode(d).decode(), flush=True)
        play('s1'); pg.evaluate('__questPick(0)')
        try: pg.wait_for_function("__questState().teach == 'walk'", timeout=9000)
        except Exception: print('NO TEACH', name)
        pg.wait_for_timeout(400); shot('0teach')
        play('s15'); shot('1pick')
        pg.evaluate('__questPick(1); __questWave(__questState().waves - 1); __questBot(true, 1)')
        try: pg.wait_for_function("__questState().bossType == 'grumbo'", timeout=30000)
        except Exception: pass
        pg.wait_for_timeout(500); shot('2intro')
        pg.wait_for_timeout(2000); shot('2boss')
        pg.evaluate('__questTest.hurtBoss(999)')
        try: pg.wait_for_function("__questState().phase == 'treasure'", timeout=40000, polling=50)
        except Exception: print('NO TREASURE', name)
        pg.evaluate('__questBot(false)'); pg.wait_for_timeout(1200); shot('3treasure')
        pg.keyboard.press('Space'); pg.wait_for_timeout(700); shot('3breveal')
        for at, n in [(1.2, '4drops'), (3.6, '5rainbow'), (7, '6theend')]:
            try: pg.wait_for_function(f"__questState().ending >= {at}", timeout=20000)
            except Exception: pass
            shot(n)
        pg.keyboard.press('Space'); pg.wait_for_timeout(2500); shot('7results')
        # Welcome back
        play('s2'); pg.evaluate('__questPick(0); __questWave(0)'); pg.wait_for_timeout(10500); shot("8idlego")
        pg.evaluate('__questBot(true, 3)')
        try: pg.wait_for_function('__questState().wave >= 1', timeout=90000)
        except Exception: pass
        pg.evaluate('__questBot(false)'); pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{ id: "s2" }})'); pg.wait_for_timeout(2400); shot('8back')
        pg.close()
    b.close()
for e in errs[:30]: print('ERR', e)
print('ERRORS', len(errs))
