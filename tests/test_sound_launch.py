"""Launch-build sound checks (Dec 18, Keith: "extremely polished and ready to launch").

1. Phones: after a call, Siri or the home screen an iPhone leaves the sound 'interrupted' (or 'suspended').
   Any touch, click or key anywhere on the page wakes it again (arcade/shared.js, the wake-up right after `audio`).
2. Mute means quiet NOW: turning all sound off while a sentence is being read stops the voice too.
3. One warm voice: Bubble School (abc) reads its questions in the same voice and tone as the spoken how-to
   (ArcadeVoice.dress, pitch 1.08), and says nothing at all while the sound is muted. Mini RC Racers' "You win!"
   uses the same voice (checked in the code: the race is long to drive in a test).
4. The Android app (a web view with no speechSynthesis): arcade/voice.js talks through the app's own voice
   (window.ArcadeNativeTTS), so the spoken how-to still reads out loud, in the same warm tone; a cancel stops it.
5. Leaving the screen (home button, a call, another tab; the Android app's own "pause"): all sound fades out and the
   sound engine sleeps; coming back wakes it at the grown-up's volume. A game pauses (its music too), the voice stops.
6. The first touch warms the sound up (a moment of silence) so the first real sound isn't clipped; the Android app
   warms up as the page opens.
7. Endings for 3 to 5 year olds: not a win still gets a happy "Nice try!" cue (going up, never the sad trombone),
   and Hoops' time's-up horn is a cheery "toot-toooot", not a growly buzzer.
Run: python3 tests/test_sound_launch.py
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

# remember what the page asks the voice to say (text + pitch), and every cancel; say "done" a moment later
SPY = """(() => {
  window.__said = []; window.__cancels = 0;
  const hook = () => { if (!window.speechSynthesis || speechSynthesis.__spy) return; speechSynthesis.__spy = 1;
    speechSynthesis.speak = (u) => { window.__said.push({ t: u.text, p: u.pitch }); setTimeout(() => u.onend && u.onend(), 30); };
    speechSynthesis.cancel = () => { window.__cancels++; }; };
  hook(); addEventListener('DOMContentLoaded', hook);
})()"""

# the Android app's web view: no speechSynthesis, but the app's own voice (a pretend one here)
NATIVE = """(() => {
  delete Window.prototype.speechSynthesis; try { delete window.speechSynthesis; } catch (e) {}
  window.__native = []; window.__nstops = 0;
  window.ArcadeNativeTTS = { ready: () => !window.__notReady,
    speak: (id, text, rate, pitch, vol, lang) => { __native.push({ id, text, rate, pitch, vol, lang });
      if (window.__notReady) window.__early = (window.__early || 0) + 1;
      setTimeout(() => window.__arcadeTTSDone && __arcadeTTSDone(id), 40); },
    stop: () => { __nstops++; } };
})()"""

def page(b, game, mobile=False, tag='', native=False):
    vp = {'width': 390, 'height': 844} if mobile else {'width': 1000, 'height': 600}
    ctx = b.new_context(viewport=vp, has_touch=True, is_mobile=mobile)
    pg = ctx.new_page(); pg.add_init_script(NATIVE if native else SPY)
    pg.on('pageerror', lambda e: errors.append(f'{game} {tag}: {e} | {e.stack[:300] if getattr(e, "stack", None) else ""}'))
    pg.goto((ROOT / game / 'index.html').as_uri()); pg.wait_for_timeout(1200)
    return ctx, pg

def play(pg):
    if cm.is_canvas(pg):
        cm.to_title(pg); pg.wait_for_timeout(600); cm.tap(pg, 'start')
    else:
        pg.mouse.click(500, 300); pg.wait_for_timeout(800)
        for _ in range(4):
            if pg.evaluate('__game.state') == 'play': break
            start = pg.locator('[data-start]:visible, .ar-btn.big:visible').first
            if start.count(): start.evaluate('b => b.click()')
            else: pg.keyboard.press('Enter')
            pg.wait_for_timeout(700)
    pg.wait_for_timeout(500)

with sync_playwright() as pw:
    b = pw.chromium.launch()

    # 1. waking the sound on phones
    ctx, pg = page(b, 'claw', mobile=True, tag='wake')
    r = pg.evaluate("""async () => {
      const A = Arcade.audio, real = A.ensure(); const out = {};
      await real.suspend(); out.before = real.state;
      window.dispatchEvent(new TouchEvent('touchend', { touches: [], targetTouches: [], changedTouches: [] }));   // (the end of a touch, alone)
      await new Promise(r => setTimeout(r, 300)); out.afterTouch = real.state;
      // an iPhone's 'interrupted' (headless Chrome never makes one: pretend, on the real context, for a moment)
      let woke = 0, st = 'interrupted'; const realResume = real.resume.bind(real);
      Object.defineProperty(real, 'state', { configurable: true, get: () => st });
      real.resume = () => { woke++; return Promise.resolve(); };
      window.dispatchEvent(new MouseEvent('click'));
      out.interrupted = woke;
      st = 'running'; window.dispatchEvent(new MouseEvent('click'));
      out.runningLeftAlone = woke === 1;
      delete real.state; real.resume = realResume; return out; }""")
    check(r['before'] == 'suspended' and r['afterTouch'] == 'running', f"a touch anywhere wakes paused sound ({r['before']} -> {r['afterTouch']})")
    check(r['interrupted'] == 1, "a tap wakes an iPhone's 'interrupted' sound")
    check(r['runningLeftAlone'], "sound that's already playing is left alone")
    ctx.close()

    # 2. mute stops a sentence in the middle
    ctx, pg = page(b, 'claw', tag='mute')
    n = pg.evaluate("""() => { ArcadeVoice.say(['Tap the claw to grab a toy.', 'Tap to play!'], { force: true });
      const before = window.__cancels; Arcade.store.settings().muted = true; Arcade.audio.applyVolumes();
      return { more: window.__cancels - before, speaking: ArcadeVoice.speaking }; }""")
    check(n['more'] >= 1 and not n['speaking'], f"muting stops the voice mid-sentence (cancels {n['more']}, still talking {n['speaking']})")
    pg.evaluate("() => { Arcade.store.settings().muted = false; Arcade.audio.applyVolumes(); }")
    ctx.close()

    # 3. Bubble School: the how-to's warm voice, and silent when muted
    ctx, pg = page(b, 'abc')
    pg.evaluate("__game.save.data.voice = true")
    play(pg); pg.wait_for_timeout(2500)
    said = pg.evaluate('__said.slice()')
    check(len(said) > 0, f"Bubble School reads out loud ({len(said)} lines)")
    off = [s for s in said if s['p'] is None or abs(s['p'] - 1.08) > 0.001]
    check(not off, f"every line is in the one warm voice (pitch 1.08): {off[:3]}")
    ctx.close()

    ctx, pg = page(b, 'abc')
    pg.evaluate("() => { __game.save.data.voice = true; Arcade.store.settings().muted = true; }")
    play(pg); pg.wait_for_timeout(2500)
    said = pg.evaluate('__said.slice()')
    check(not said, f"Bubble School says nothing while all sound is muted: {said[:3]}")
    ctx.close()
    # 4. the Android app
    ctx, pg = page(b, 'claw', tag='android', native=True)
    pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testControls', '1')"); pg.reload(); pg.wait_for_timeout(1000)
    print('   (no speechSynthesis of its own:', pg.evaluate("!Object.getOwnPropertyDescriptor(Window.prototype, 'speechSynthesis')"), ')')
    play(pg); pg.wait_for_timeout(2500)
    nat = pg.evaluate('__native.slice()')
    words = [x['text'] for x in nat if x['text'].strip()]
    check(len(words) >= 2 and words[-1].startswith('Tap to play'), f"the Android app reads the how-to with the phone's own voice: {words[:4]}")
    check(all(abs(x['pitch'] - 1.08) < 0.001 and abs(x['rate'] - 0.9) < 0.001 for x in nat if x['text'].strip()), 'in the same warm tone (pitch 1.08, a little slow)')
    # the phone's voice wakes up a moment after the app opens: a line waits for it instead of being lost
    w = pg.evaluate("""() => new Promise(res => { window.__notReady = true; const before = __native.length;
      const u = new SpeechSynthesisUtterance('Hello!'); u.onend = () => res({ waited: wait, handed: __native.length - before, early: window.__early || 0 });
      let wait = null; speechSynthesis.speak(u);
      setTimeout(() => { wait = __native.length - before; window.__notReady = false; }, 700);
      setTimeout(() => res({ timeout: true }), 4000); })""")
    check(w.get('waited') == 0 and w.get('handed') == 1 and not w.get('early'), f'a line waits for the phone\'s voice to be ready, then is said ({w})')
    r = pg.evaluate("""() => { const before = __nstops; ArcadeVoice.say(['One more line.'], { force: true });
      Arcade.store.settings().muted = true; Arcade.audio.applyVolumes(); Arcade.store.settings().muted = false;
      return __nstops - before; }""")
    check(r >= 1, f'muting stops the phone\'s voice too ({r} stops)')
    ctx.close()

    # 5. leaving the screen and coming back
    ctx, pg = page(b, 'claw', tag='nap')
    play(pg); pg.wait_for_timeout(800)
    HIDE = """(h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' });
      document.dispatchEvent(new Event('visibilitychange')); }"""
    before = pg.evaluate("({ st: __game.state, ctx: Arcade.audio.ctx && Arcade.audio.ctx.state })")
    pg.evaluate(HIDE, True); pg.wait_for_timeout(600)
    gone = pg.evaluate("({ st: __game.state, ctx: Arcade.audio.ctx.state, gain: Arcade.audio.master.gain.value, nap: Arcade.audio._napping(), voice: ArcadeVoice.speaking })")
    check(gone['nap'] and gone['ctx'] == 'suspended' and gone['gain'] < 0.01, f"leaving the screen: all sound fades out and sleeps ({before['ctx']} -> {gone['ctx']}, gain {gone['gain']:.3f})")
    check(gone['st'] != 'play' and not gone['voice'], f"the game pauses and the voice stops ({before['st']} -> {gone['st']})")
    pg.evaluate(HIDE, False); pg.wait_for_timeout(500)
    back = pg.evaluate("({ ctx: Arcade.audio.ctx.state, gain: Arcade.audio.master.gain.value, nap: Arcade.audio._napping() })")
    check(not back['nap'] and back['ctx'] == 'running' and abs(back['gain'] - 1) < 0.01, f"coming back wakes it at full volume ({back})")
    # muted stays muted after coming back
    pg.evaluate("() => { Arcade.store.settings().muted = true; Arcade.audio.applyVolumes(); }")
    pg.evaluate(HIDE, True); pg.wait_for_timeout(400); pg.evaluate(HIDE, False); pg.wait_for_timeout(300)
    check(pg.evaluate("Arcade.audio.master.gain.value") < 0.01, 'muted stays muted after coming back')
    pg.evaluate("() => { Arcade.store.settings().muted = false; Arcade.audio.applyVolumes(); }")
    # the Android app's own "pause" / "resume" events do the same
    pg.evaluate("document.dispatchEvent(new Event('pause'))"); pg.wait_for_timeout(500)
    a1 = pg.evaluate("({ nap: Arcade.audio._napping(), ctx: Arcade.audio.ctx.state })")
    pg.evaluate("document.dispatchEvent(new Event('resume'))"); pg.wait_for_timeout(400)
    a2 = pg.evaluate("({ nap: Arcade.audio._napping(), ctx: Arcade.audio.ctx.state })")
    check(a1['nap'] and a1['ctx'] == 'suspended' and not a2['nap'] and a2['ctx'] == 'running', f"the Android app's pause / resume: sleeps, then wakes ({a1} -> {a2})")
    ctx.close()

    # 6. the first touch warms the sound up; the Android app warms up as it opens
    ctx, pg = page(b, 'claw', tag='warm')
    cold = pg.evaluate("!Arcade.audio._warmed")
    pg.evaluate("window.dispatchEvent(new PointerEvent('pointerdown'))"); pg.wait_for_timeout(300)
    check(cold and pg.evaluate("!!Arcade.audio._warmed && Arcade.audio.ctx.state === 'running'"), f'the first touch warms the sound up (cold before: {cold})')
    ctx.close()
    ctx, pg = page(b, 'claw', tag='warm-app', native=True)
    check(pg.evaluate("!!Arcade.audio._warmed"), 'in the Android app the sound warms up as the page opens')
    ctx.close()

    # 7. endings
    ctx, pg = page(b, 'claw', tag='endings')
    e = pg.evaluate("""() => { const K = ArcadeSounds.kit, H = ArcadeSounds.games.hoops;
      const freqs = (r) => r.map(L => (Array.isArray(L) ? L : L.z)[2]);
      const shapes = (r) => r.map(L => (Array.isArray(L) ? L : L.z)[6] || 0);
      return { nice: freqs(K.nicetry), niceShapes: shapes(K.nicetry), buzz: freqs(H.buzzer), buzzShapes: shapes(H.buzzer) }; }""")
    nice = e['nice'][:3]
    check(nice == sorted(nice) and nice[-1] > nice[0], f"'Nice try!' goes up, like good news ({e['nice']})")
    check(all(s in (0, 1) for s in e['niceShapes']), f"'Nice try!' is made of round sounds only ({e['niceShapes']})")
    check(min(e['buzz']) >= 300 and 2 not in e['buzzShapes'], f"Hoops' time's-up horn is high and round, not a growl ({e['buzz']}, shapes {e['buzzShapes']})")
    ctx.close()
    b.close()

sh = (ROOT / 'arcade' / 'shared.js').read_text() + (ROOT / 'arcade' / 'kit.js').read_text()   # (Arcade.start moved to kit.js, Dec 23)
check("audio.sfx(result.win ? 'win' : 'nicetry')" in sh, 'the end of a round that is not a win plays the happy "Nice try!" cue')
src = (ROOT / 'rc' / 'rc.js').read_text()
i = src.find('function say(text)')
check(i > 0 and 'ArcadeVoice.dress' in src[i:i + 600], "Mini RC Racers' voice uses the arcade's one warm voice")

for e in errors: print('PAGE ERROR', e)
check(not errors, 'no page errors')
print(f"\n{'ALL GOOD' if not fails else str(len(fails)) + ' FAILED'}")
sys.exit(1 if fails else 0)
