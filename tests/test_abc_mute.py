"""Bubble School's spoken questions keep quiet when "All sound off" is on (Parent corner / the pause menu's Sound off),
and speak again when the sound is back on. (Dec 18, Parent corner check)
Run: python3 tests/test_abc_mute.py
"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
SPY = """(() => { window.__said = []; const real = window.speechSynthesis;
  const fake = { speak: (u) => __said.push(u.text), cancel: () => {}, getVoices: () => [], speaking: false, pending: false, paused: false,
                 addEventListener: () => {}, removeEventListener: () => {} };
  try { Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true }); } catch (e) {} })()"""
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for muted in (True, False):
        pg = b.new_page(viewport={'width': 1280, 'height': 760})
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.add_init_script(SPY)
        pg.goto((ROOT / 'abc' / 'index.html').as_uri())
        pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(400)
        pg.evaluate(f"() => {{ const s = Arcade.store.settings(); s.muted = {'true' if muted else 'false'}; Arcade.store.save(); }}")
        cm.to_title(pg); cm.tap(pg, 'start')
        pg.wait_for_function('typeof __abcState === "function"', timeout=5000)
        pg.evaluate("() => { const c = document.querySelector('.ar-controls'); if (c) c.remove(); }")
        pg.wait_for_timeout(1500)
        pg.evaluate('__abcTap(__abcState().answer)'); pg.wait_for_timeout(1500)
        said = pg.evaluate('window.__said')
        if muted: check(said == [], f'All sound off: Bubble School says nothing (said {said[:3]})')
        else: check(len(said) >= 1, f'sound on: Bubble School reads the question out loud (said {said[:3]})')
        pg.close()
    b.close()
print('ERRORS', errors)
if errors: fails.append('page errors')
print(f'{len(fails)} failed' if fails else 'ALL PASS')
sys.exit(1 if fails else 0)
