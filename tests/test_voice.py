"""Spoken how-to (Dec 17, Keith: kids this age can't read). arcade/voice.js reads the how-to pictures out loud.

For every kit game: the first Play shows the how-to card AND asks the device voice to read it (each step in words
written for little kids, then "Tap to play!"); every step on the card has words written for it (none read raw);
the card has a speaker button that says it again without starting the game; tapping the card stops the voice;
the ? help button reads it again. Switched off (Parent corner) = no voice, no speaker button; all sound muted =
no voice. The Parent corner has the Read how-to out loud On / Off buttons.
Headless Chrome has no voices, so we only check what the page ASKED the voice to say (a spy on speak()).
Run: python3 tests/test_voice.py   (or: python3 tests/test_voice.py claw feed)
"""
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

GAMES = ['bike', 'rc', 'hoops', 'golf', 'archery', 'jungle', 'trail', 'quest', 'space', 'abc', 'fishing', 'piano', 'claw', 'feed', 'bowl', 'ski']
only = sys.argv[1:]
if only: GAMES = [g for g in GAMES if g in only]
state = "__game.state"
# the spy: remember every line the page asks the voice to say, and every cancel; say "done" a moment later
SPY = """(() => {
  window.__spoken = []; window.__cancels = 0;
  const hook = () => { if (!window.speechSynthesis || speechSynthesis.__spy) return; speechSynthesis.__spy = 1;
    speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 30); };
    speechSynthesis.cancel = () => { window.__cancels++; }; };
  hook(); addEventListener('DOMContentLoaded', hook);
})()"""

# Hold to hear and the Daily Surprise use the how-to's warm voice too (Dec 17): remember each utterance's pitch
TONE = """(() => { window.__tones = []; const hook = () => { if (!window.speechSynthesis || speechSynthesis.__tone) return;
  speechSynthesis.__tone = 1; const sp = speechSynthesis.speak; speechSynthesis.speak = (u) => { window.__tones.push(u.pitch); return sp(u); }; };
  hook(); addEventListener('DOMContentLoaded', hook); })()"""

def play(pg, game):
    if game == 'rc':
        cm.wait_screen(pg, 'rc-main'); pg.wait_for_timeout(600)       # (Dec 17: RC opens straight on its main menu)
        cm.click(pg, '[data-menu=free]'); pg.wait_for_timeout(400)
        cm.click(pg, '[data-track]'); pg.wait_for_timeout(500)
    elif cm.is_canvas(pg):
        cm.to_title(pg); pg.wait_for_timeout(600); cm.tap(pg, 'start')
    else:
        pg.mouse.click(500, 300); pg.wait_for_timeout(800)
        for _ in range(4):
            if pg.evaluate(state) == 'play': break
            start = pg.locator('[data-start]:visible, .ar-btn.big:visible').first
            if start.count(): start.evaluate('b => b.click()')
            else: pg.keyboard.press('Enter')
            pg.wait_for_timeout(700)
    pg.wait_for_timeout(500)
    if game == 'quest': pg.evaluate('__questPick(0)'); pg.wait_for_timeout(300)

def spoken(pg): return pg.evaluate('__spoken.slice()')

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in GAMES:
        ctx = b.new_context(viewport={'width': 1000, 'height': 600}, has_touch=True); pg = ctx.new_page()
        pg.add_init_script(SPY)
        pg.on('pageerror', lambda e, gm=game: errors.append(f'{gm}: {e}'))
        pg.goto((ROOT / game / 'index.html').as_uri())
        pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testControls', '1')"); pg.reload(); pg.wait_for_timeout(800)
        check(pg.evaluate('!!window.ArcadeVoice'), f'{game}: the voice file loaded by itself')
        check(spoken(pg) == [], f'{game}: nothing said over the menus')
        play(pg, game)
        pg.wait_for_timeout(300)
        heard = spoken(pg)
        said = heard[:heard.index('Tap to play!') + 1] if 'Tap to play!' in heard else heard   # (the how-to's own lines)
        check(pg.locator('.ar-controls').count() == 1, f'{game}: the first Play shows the how-to card')
        check(len(said) >= 2 and said[-1] == 'Tap to play!', f'{game}: the voice reads it, then "Tap to play!" ({said})')
        texts = pg.evaluate("[...document.querySelectorAll('.ar-controls .ar-step > div:not(.pic):not(.keys)')].map(d => d.innerHTML)")
        unknown = [t for t in texts if not pg.evaluate('([g, t]) => ArcadeVoice.known(g, t)', [game, t])]
        check(texts and not unknown, f'{game}: every picture has words written for little kids (missing: {unknown})')
        check(len(said) == len(texts) + 1, f'{game}: one line per picture ({len(said) - 1} lines, {len(texts)} pictures)')
        if game == 'abc':
            # Bubble School reads its question as the round starts: it waits until the how-to is finished, then comes
            check(not any('?' in t for t in said) and any('?' in t for t in heard[len(said):]), f'abc: the question waits for the how-to, then is read ({heard})')
        else:
            check(heard == said, f'{game}: nothing else talks over the how-to ({heard[len(said):]})')
        # the speaker: says it again, the game stays frozen
        sp = pg.locator('.ar-controls .ar-voice')
        check(sp.count() == 1, f'{game}: the card has a speaker button')
        if sp.count():
            r = sp.bounding_box(); n = len(spoken(pg))
            pg.touchscreen.tap(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); pg.wait_for_timeout(400)
            check(len(spoken(pg)) == n + len(said) and pg.locator('.ar-controls').count() == 1, f'{game}: the speaker says it again and does not start the game')
        c0 = pg.evaluate('__cancels')
        pg.touchscreen.tap(500, 300); pg.wait_for_timeout(500)
        # (Dec 18: on a busy test machine the voice could take a moment longer to stop; give it up to 3 s)
        try: pg.wait_for_function("!document.querySelector('.ar-controls') && !ArcadeVoice.speaking", timeout=3000)
        except Exception: pass
        check(pg.locator('.ar-controls').count() == 0 and pg.evaluate('!ArcadeVoice.speaking'), f'{game}: one tap and the game goes on, the voice stops')
        # the ? help button: read again
        n = len(spoken(pg))
        if pg.evaluate("(() => { const b = document.querySelector('.ar-help'); return !!b && !b.hidden; })()"):
            r = pg.evaluate("(() => { const r = document.querySelector('.ar-help').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
            pg.touchscreen.tap(r[0], r[1])
            for _ in range(40):                     # (wait for the voice, not the clock: a slow computer draws Bowling's 3D slowly)
                pg.wait_for_timeout(200)
                if len(spoken(pg)) - n >= len(said): break
            check(spoken(pg)[n:] == said, f'{game}: the ? button reads it again')
            pg.touchscreen.tap(500, 300); pg.wait_for_timeout(400)
        else:
            check(False, f'{game}: the ? help button is there while playing')
        ctx.close()

    # a phone held upright (Dec 17, playtester): the "turn the phone" picture covers the card, so the voice waits,
    # and reads it once the phone is turned
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=1); pg = ctx.new_page()
    pg.add_init_script(SPY); pg.on('pageerror', lambda e: errors.append(f'upright: {e}'))
    pg.goto((ROOT / 'fishing' / 'index.html').as_uri())
    pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testControls', '1')"); pg.reload(); pg.wait_for_timeout(800)
    play(pg, 'fishing'); pg.wait_for_timeout(600)
    turn = pg.evaluate("document.body.classList.contains('ar-turnshow')")
    # (Dec 17, d8ae719: the card itself now waits for the turn, so upright there is the turn picture and no card yet)
    check(turn and pg.locator('.ar-controls').count() == 0, f'upright: the turn picture shows and the how-to card waits ({turn})')
    check(spoken(pg) == [], f'upright: the voice waits while the card is covered ({spoken(pg)})')
    pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(1200)
    heard = spoken(pg)
    check(not pg.evaluate("document.body.classList.contains('ar-turnshow')") and heard[-1:] == ['Tap to play!'], f'upright: turned sideways, the voice reads it ({heard})')
    ctx.close()

    # switched off in the Parent corner / all sound muted: no voice
    for mode in ('off', 'muted'):
        ctx = b.new_context(viewport={'width': 1000, 'height': 600}, has_touch=True); pg = ctx.new_page()
        pg.add_init_script(SPY); pg.on('pageerror', lambda e: errors.append(f'{mode}: {e}'))
        pg.goto((ROOT / 'claw' / 'index.html').as_uri())
        pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testControls', '1')")
        if mode == 'off': pg.evaluate("localStorage.setItem('kidsArcade.voice', 'off')")
        pg.reload(); pg.wait_for_timeout(800)
        if mode == 'muted': pg.evaluate("() => { Arcade.store.settings().muted = true; }")
        play(pg, 'claw'); pg.wait_for_timeout(300)
        check(pg.locator('.ar-controls').count() == 1 and spoken(pg) == [], f'{mode}: the how-to shows, but nothing is said')
        if mode == 'off': check(pg.locator('.ar-controls .ar-voice').count() == 0, 'off: no speaker button either')
        ctx.close()

    # the Parent corner: Read how-to out loud On / Off (on the This device page, under Hold to hear)
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}, has_touch=True); pg = ctx.new_page()
    pg.add_init_script(SPY); pg.add_init_script(TONE); pg.on('pageerror', lambda e: errors.append(f'parent: {e}'))
    pg.goto((ROOT / 'parent' / 'index.html').as_uri())
    pg.evaluate("localStorage.clear(); sessionStorage.setItem('kidsArcade.parentOK', '1')")
    pg.reload(); cm.wait_screen(pg, 'parent')
    cm.tap(pg, 'device'); pg.wait_for_timeout(300)
    pg.wait_for_function('!!window.ArcadeVoice', timeout=5000)
    pg.evaluate("__tones.length = 0; ArcadeMenus.say('Sticker book'); Arcade.daily.say('You did it!')")
    pg.wait_for_timeout(200)
    check([round(t, 2) for t in pg.evaluate('__tones.slice()')] == [1.08, 1.08], f"Hold to hear and the Daily Surprise talk in the how-to's warm voice ({pg.evaluate('__tones.slice()')})")
    check(cm.find(pg, 'voice-on') is not None and cm.find(pg, 'voice-off') is not None, 'parent: the Read how-to out loud buttons are there')
    if cm.find(pg, 'voice-off'):
        cm.tap_shown(pg, 'voice-off'); pg.wait_for_timeout(400)
        check(pg.evaluate("localStorage.getItem('kidsArcade.voice')") == 'off', 'parent: Off switches the voice off')
        cm.tap_shown(pg, 'voice-on'); pg.wait_for_timeout(400)
        check(pg.evaluate("localStorage.getItem('kidsArcade.voice')") == 'on' and len(spoken(pg)) >= 1, 'parent: On switches it back on, and the voice says hi')
    ctx.close()
    b.close()
print('ERRORS', errors)
if errors: fails.append('page errors')
print(f'{len(fails)} failed' if fails else 'ALL PASS')
sys.exit(1 if fails else 0)
