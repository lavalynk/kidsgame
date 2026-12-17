"""The spoken how-to is read only while the child can see it (playtester, Dec 17).

Kids this age can't read, so arcade/voice.js reads the how-to card out loud. In the playtest, on a phone held upright
the "turn me sideways" screen (div.ar-turn) sat on top of the card while the voice read every line: the child heard
"hold your finger down..." and saw only the turn picture.
Checks, in a few games, on a phone held upright (then turned sideways, since the card waits for the turn) and held
sideways, the first time a game is played:
  1. when the how-to card is on the page and lines have been read, the card is the top thing in the middle of the screen
     (nothing, like the turn sign, covers it), or else nothing was read yet;
  2. no JavaScript errors.
Run: python3 tests/test_howto_seen.py
"""
import functools, http.server, pathlib, sys, threading
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu

ROOT = pathlib.Path(__file__).resolve().parent.parent
fails = []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

# the how-to card shows in tests only when asked (shared.js showControls: navigator.webdriver + kidsArcade.testControls)
ON = "try { if (!sessionStorage.getItem('__howtoSeenOnce')) { localStorage.clear(); sessionStorage.setItem('__howtoSeenOnce', '1'); } localStorage.setItem('kidsArcade.testControls', '1'); } catch (e) { }"
STATE = """() => { const c = document.querySelector('.ar-controls'); if (!c) return { card: false };
  const r = c.querySelector('.ar-ctl-box').getBoundingClientRect();
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { card: true, seen: !!(top && c.contains(top)), top: top ? ((top.closest('div') || top).className || top.tagName) + '' : '',
           said: (window.ArcadeVoice && ArcadeVoice.said || []).length }; }"""

def into_play(pg):
    """from the game's first menu to playing: tap Play / the first level until the game runs"""
    for _ in range(16):
        pg.wait_for_timeout(400)
        if pg.evaluate("window.__game && __game.state") == 'play' and not pg.evaluate("ArcadeMenus.isOpen"): return True
        if pg.evaluate("window.ArcadeMenus && ArcadeMenus.isOpen"):
            t = next((i for i in cmenu.items(pg) if not i.get('locked') and (i['attr'] in ('ok', 'start', 'race', 'go', 'play', 'hero-0')
                      or i['attr'].startswith(('level', 'track', 'lv')))), None)
            if t: pg.evaluate('(a) => ArcadeMenus.tap(a)', t['attr'])
            else: pg.keyboard.press('Enter')
    return pg.evaluate("window.__game && __game.state") == 'play'

GAMES = ['fishing', 'bike', 'abc', 'golf']
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in GAMES:
        for way, (w, h) in (('upright', (390, 844)), ('sideways', (844, 390))):
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
            ctx.add_init_script(ON)
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
            pg.goto(BASE + game + '/index.html')
            cmenu.wait_screen(pg)
            playing = into_play(pg)
            bad, seen_card = [], False
            # (Dec 17, d8ae719: on a phone held upright the card waits until the phone is turned sideways;
            # watch it waiting for a moment, then turn the phone, as a child would)
            for i in range(14 if way == 'upright' else 10):   # watch the first 3 seconds of the card
                if way == 'upright' and i == 4: pg.set_viewport_size({'width': h, 'height': w})
                s = pg.evaluate(STATE)
                if s['card']:
                    seen_card = True
                    if s['said'] and not s['seen']: bad.append(f"{s['said']} lines read while '{s['top']}' covers the card")
                pg.wait_for_timeout(300)
            check(playing, f'{game} {way}: got into the game')
            check(seen_card, f'{game} {way}: the how-to card came up the first time')
            check(not bad, f'{game} {way}: the how-to is read only while the card can be seen' + (f' ({bad[0]})' if bad else ''))
            check(not errs, f'{game} {way}: no JavaScript errors' + (f' (got: {errs[0]})' if errs else ''))
            ctx.close()
    b.close()
print('ALL PASS' if not fails else f'{len(fails)} FAILED')
sys.exit(1 if fails else 0)
