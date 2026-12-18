"""Automated test: boss music (Dec 17, Keith: "Add boss music").

Run:  python3 tests/test_boss_music.py
Checks:
  * the boss song (Arcade.audio.songs.boss) is written right: every part of its tune is 4 full bars
  * with the real instruments it never comes near clipping and is about as loud as Potion Quest's own song
  * Potion Quest: a big boss (Stomper) switches to the boss song; a sub-boss (Big Boss Roller) keeps the level's song;
    g.music.boss(false) goes back to the level's song; beating a boss at the end of a place ends on the boss song
  * no JavaScript errors
"""
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'quest' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
ST = lambda pg: pg.evaluate('__questState()')
CUR = "(() => { const a = Arcade.audio; return a.current === a.songs.boss ? 'boss' : a.current === __game.config.music ? 'level' : String(a.current && a.current.seed); })()"

def play(pg, sid):
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{ id: "{sid}" }})'); pg.wait_for_timeout(2400)

def boss_wave(pg, sid, boss):
    play(pg, sid); pg.evaluate('__questPick(0); __questWave(__questState().waves - 1); __questBot(true, 1)')
    pg.wait_for_function(f"__questState().bossType == '{boss}'", timeout=30000)
    pg.wait_for_timeout(300)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL)
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
    pg.reload(); pg.wait_for_timeout(1500)
    pg.mouse.click(640, 360); pg.wait_for_timeout(300)          # (a tap first: sound only starts after one)

    # ---- the song itself ----
    parts = pg.evaluate("() => { const t = Arcade.audio.songs.boss.tune; return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Arcade.audio.parseTune(v).total])); }")
    check(parts == {'A': 64, 'B': 64, 'C': 64}, f'the boss tune: every part is 4 full bars ({parts})')
    loaded = pg.evaluate("async () => !!(await Arcade.audio.loadBand())")
    lv = pg.evaluate("""async () => { const out = {};
      for (const [k, s] of [['boss', Arcade.audio.songs.boss], ['level', __game.config.music]]) {
        const buf = await Arcade.audio.renderOffline(s, 6, null, 0);
        const L = buf.getChannelData(0), R = buf.getChannelData(1), N = L.length; let mid = 0, peak = 0;
        for (let i = 0; i < N; i++) { const m = (L[i] + R[i]) / 2; mid += m * m; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
        out[k] = [10 * Math.log10(mid / N + 1e-12), 20 * Math.log10(peak + 1e-9)];
      } return out; }""")
    print('   (rms, peak dB):', lv, 'band loaded' if loaded else 'no band')
    check(lv['boss'][1] < -3, f"the boss song never comes near clipping (peak {lv['boss'][1]:.1f} dB)")
    check(abs(lv['boss'][0] - lv['level'][0]) < 4, f"the boss song is about as loud as Potion Quest's song ({lv['boss'][0]:.1f} vs {lv['level'][0]:.1f} dB)")

    # ---- in the game ----
    boss_wave(pg, 's5', 'bigroller')
    check(pg.evaluate(CUR) == 'level', f"a sub-boss keeps the level's song ({pg.evaluate(CUR)})")
    boss_wave(pg, 's9', 'stomper')
    check(pg.evaluate(CUR) == 'boss', f"a big boss (Stomper) plays the boss song ({pg.evaluate(CUR)})")
    pg.evaluate('__game.music.boss(false)'); pg.wait_for_timeout(200)
    check(pg.evaluate(CUR) == 'level', f"g.music.boss(false) goes back to the level's song ({pg.evaluate(CUR)})")
    pg.evaluate('__game.music.boss(true)'); pg.wait_for_timeout(200)
    check(pg.evaluate(CUR) == 'boss', f"g.music.boss(true) again: the boss song ({pg.evaluate(CUR)})")
    pg.evaluate('__questTest.hurtBoss(Math.max(0, __questState().boss - 3))')
    pg.wait_for_function("__questState().won || __questState().lost || __questState().phase == 'treasure'", timeout=90000)
    check(pg.evaluate(CUR) == 'boss', f"beating the boss at the end of the place ends on the boss song ({pg.evaluate(CUR)})")
    play(pg, 's9')
    check(pg.evaluate(CUR) == 'level', f"the next go starts with the level's song again ({pg.evaluate(CUR)})")

    check(not errors, f'no JavaScript errors {errors[:3]}')
    b.close()

print('ALL PASSED' if not fails else f'{len(fails)} FAILED: ' + '; '.join(fails))
sys.exit(1 if fails else 0)
