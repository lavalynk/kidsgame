"""Automated test: the new sound effects made with ZzFX (Dec 14, 20-point plan #17).

Run:  python3 tests/test_sfx.py   (about 6 minutes)

* every page that loads arcade/shared.js loads arcade/zzfx.js + arcade/sounds.js first (no own AudioContext from ZzFX)
* every recipe (the kit's + each game's set) makes a real sound: not empty, no broken numbers, no clipping, not too long
* each game set belongs to a real game, and only has sounds that game (or the kit) really plays
* the new sounds are as loud as the classic ones (the trims are up to date: within 1.5 dB, plus each sound's `lift`,
  which never makes it louder than a coin)
  and not fizzier than the classic ones
* in a game, Arcade.sfx() uses that game's own set first, then the kit's; an unknown name still plays the classic sound
* the Parent corner's "Classic sounds" brings back the old ones; "New sounds" the new ones (canvas buttons + saved)
* volume knob + mute still work (the new sounds go through the arcade's own sound-effects knob)
* tools/sounds.html (the side-by-side page for Keith) opens without errors
"""
import sys, re, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

# ---- no game beeps by itself any more (Dec 16, part 3): every sound has a name in arcade/sounds.js ----
# (left as they are on purpose: each animal's + maze friend's own voice, the crowd at RC's finish, the dancing stickers)
OK_TONES = {'feed/feed.js': 2, 'house/pet.js': 2, 'maze/maze.js': 1, 'rc/rc.js': 3, 'stickers/alive.js': 99}
loud = []
for f in sorted(ROOT.glob('*/*.js')):
    rel = str(f.relative_to(ROOT))
    if rel.startswith(('arcade/', 'tools/', 'tests/', 'server/')): continue
    n = len(re.findall(r"\.(?:tone|noise)\(", f.read_text(errors='ignore')))
    if n > OK_TONES.get(rel, 0): loud.append(f'{rel}: {n}')
check(not loud, f'games name their sounds instead of beeping with tone() / noise() {loud}')

# ---- the script tags ----
pages = ['index.html'] + sorted(str(p.relative_to(ROOT)) for p in ROOT.glob('*/index.html'))
bad = []
for p in pages:
    s = (ROOT / p).read_text()
    if 'arcade/shared.js' not in s: continue
    i, z, so = s.find('arcade/shared.js'), s.find('arcade/zzfx.js'), s.find('arcade/sounds.js')
    if not (0 <= z < so < i): bad.append(p)
check(not bad, f'every page loads zzfx.js + sounds.js before shared.js {bad}')
zsrc = (ROOT / 'arcade' / 'zzfx.js').read_text()
check('new AudioContext' not in zsrc and 'window.ZZFX' in zsrc and 'MIT License' in zsrc, 'zzfx.js is the plain-script copy (no AudioContext of its own, license kept)')

# which sound names each game plays (Arcade.sfx('x') / g.sfx('x') / audio.sfx('x'))
def used(folder):
    names = set()
    for f in (ROOT / folder).glob('*.js'):
        for call in re.findall(r"(?:sfx|sound)\((.*?)\)", f.read_text(errors='ignore')):      # also sfx(swish ? 'swish' : 'coin')
            names |= set(re.findall(r"'([a-z]+)'", call))
    return names

MEASURE = """async ([name, style, game, noTrim]) => {
  const buf = await Arcade.audio.renderSfx(name, style, game, 2.2, noTrim);
  const L = buf.getChannelData(0), R = buf.getChannelData(1), N = L.length;
  let peak = 0; const m = new Float32Array(N);
  for (let i = 0; i < N; i++) { m[i] = (L[i] + R[i]) / 2; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  const W = 2205, wins = [];
  for (let i = 0; i + W <= N; i += W) { let e = 0; for (let j = i; j < i + W; j++) e += m[j] * m[j]; wins.push(e / W); }
  const top = wins.slice().sort((a, b) => b - a).slice(0, 4);
  let h1 = 0, hi = 0, all = 0; const k = 1 - Math.exp(-2 * Math.PI * 4000 / 44100);
  for (let i = 0; i < N; i++) { h1 += k * (m[i] - h1); const hp = m[i] - h1; hi += hp * hp; all += m[i] * m[i]; }
  return { loud: 10 * Math.log10(top.reduce((a, b) => a + b, 0) / top.length + 1e-12), peak,
           bright: 10 * Math.log10(hi / (all || 1) + 1e-12) };
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 800})
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(f'{e}'))
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))

    # ---- the recipes themselves ----
    pg.goto((ROOT / 'jukebox' / 'index.html').as_uri()); pg.wait_for_function('window.ArcadeSounds && window.ZZFX && window.Arcade', timeout=10000)
    sets = pg.evaluate("() => { const o = { kit: Object.keys(ArcadeSounds.kit) }; for (const g in ArcadeSounds.games) o[g] = Object.keys(ArcadeSounds.games[g]); return o; }")
    rep = pg.evaluate("""() => {
      const out = [];
      const all = [['kit', ArcadeSounds.kit]].concat(Object.entries(ArcadeSounds.games));
      for (const [g, set] of all) for (const [name, r] of Object.entries(set)) {
        let len = 0, peak = 0, ok = Array.isArray(r) && r.length > 0, n = 0;
        for (const L of (r || [])) {
          const z = Array.isArray(L) ? L : L.z;
          if (!Array.isArray(z) || z.length > 21) { ok = false; continue; }
          const d = ZZFX.buildSamples(...z.map((v, i) => i === 1 ? 0 : v)); n++;
          for (let i = 0; i < d.length; i++) { const v = d[i]; if (!isFinite(v)) { ok = false; break; } peak = Math.max(peak, Math.abs(v)); }
          len = Math.max(len, d.length / 44100 + (Array.isArray(L) ? 0 : (L.at || 0)));
        }
        out.push({ g, name, ok, len, peak, n });
      }
      return out;
    }""")
    broken = [f"{r['g']}.{r['name']}" for r in rep if not r['ok'] or r['len'] < 0.015 or r['peak'] < 0.05]
    check(not broken, f'all {len(rep)} recipes make a real sound {broken}')
    long_ = [f"{r['g']}.{r['name']} {r['len']:.2f}s" for r in rep if r['len'] > (1.6 if r['name'] in ('win', 'aww') else 1.1 if r['name'] == 'roar' else 0.95)]
    check(not long_, f'sound effects stay short {long_}')
    hot = [f"{r['g']}.{r['name']}" for r in rep if r['peak'] > 1.7]
    check(not hot, f'no layer is far too loud before the trim {hot}')
    print('     ', len(sets['kit']), 'kit sounds;', ', '.join(f'{g}: {len(v)}' for g, v in sets.items() if g != 'kit'))

    games = {g: used(g) | set(sets['kit']) for g in sets if g != 'kit'}
    for g in games:
        check((ROOT / g / 'index.html').exists(), f'the set "{g}" is a real game folder')
        extra = [n for n in sets[g] if n not in used(g)]
        check(not extra, f'{g}: its set only has sounds the game plays {extra}')

    # ---- as loud as the classic ones, not fizzier ----
    off, fizz, shout = [], [], []
    lift = pg.evaluate('ArcadeSounds.lift')                # dB louder on purpose (some classic whooshes were hardly heard)
    for g, names in sets.items():
        for n in names:
            # (sounds with a lot of randomness, like plink + step, are measured 6 times and averaged)
            #  (and so are the ones with a lift: the classic whooshes are random noise, a bit different each time)
            reps = 12 if n == 'beam' else 6 if n in ('plink', 'step') else 4 if lift.get(g, {}).get(n) else 1
            avg = lambda ms: {k: sum(m[k] for m in ms) / len(ms) for k in ms[0]}
            old = avg([pg.evaluate(MEASURE, [n, 'classic', '' if g == 'kit' else g, False]) for _ in range(reps)])
            new = avg([pg.evaluate(MEASURE, [n, 'new', '' if g == 'kit' else g, False]) for _ in range(reps)])
            d = new['loud'] - old['loud']
            tol = 2.5 if n in ('plink', 'beam') else 2 if lift.get(g, {}).get(n) else 1.5             # (plink is a different pitch every time, on purpose)
            up = lift.get(g, {}).get(n, 0)
            if not (up - tol <= d <= up + tol): off.append(f'{g}.{n} {d:+.1f} dB')
            if up and new['loud'] > -27: shout.append(f"{g}.{n} {new['loud']:.1f}")       # (a coin is about -25)
            # (a dull sound may get clearer; only a sound that ends up bright (over -18 dB) can be fizzy)
            if new['bright'] > max(old['bright'] + 4, -18): fizz.append(f"{g}.{n} {new['bright'] - old['bright']:+.1f}")
            if new['peak'] > 0.95: off.append(f"{g}.{n} peak {new['peak']:.2f}")
    check(not off, f'every new sound is as loud as its classic one (run tools/listen_sfx.py <set> --trim) {off}')
    check(not shout, f'the sounds made louder on purpose stay quieter than a coin {shout}')
    check(not fizz, f'no new sound is much fizzier than its classic one {fizz}')

    # ---- in a game: its own set first ----
    pg.goto((ROOT / 'space' / 'index.html').as_uri()); pg.wait_for_timeout(1200)
    spy = """(name) => { const A = Arcade.audio; let got = null, classic = 0;
      const zp = A.zzPlay, sc = A.sfxClassic; A.zzPlay = function (r, o) { got = r; return zp.call(this, r, o); };
      A.sfxClassic = function (n) { classic++; return sc.call(this, n); };
      A.resume(); A.sfx(name); A.zzPlay = zp; A.sfxClassic = sc;
      return { own: got === (ArcadeSounds.games.space || {})[name], kit: got === ArcadeSounds.kit[name], classic }; }"""
    r = pg.evaluate(spy, 'shoot')
    check(pg.evaluate('Arcade.audio.zzGame') == 'space' and r['own'] and not r['classic'], 'Space Defender: "shoot" is its own laser')
    r = pg.evaluate(spy, 'star')
    check(r['kit'] and not r['classic'], 'Space Defender: "star" (not in its set) is the kit\'s new one')
    r = pg.evaluate(spy, 'nosuchsound')
    check(r['classic'] == 1, 'a name without a recipe plays the classic sound')
    WARM = "Object.values(ArcadeSounds.games.space).concat(Object.values(ArcadeSounds.kit)).every(r => r.every(L => Arcade.audio.zzCache.has((Array.isArray(L) ? L : L.z).join(','))))"
    try: pg.wait_for_function(WARM, timeout=8000); ready = True
    except Exception: ready = False
    check(ready, "the game's sounds are made ahead of time (zzWarm), so the first coin doesn't wait")

    # ---- every game with a set of its own switches it on ----
    off = []
    for g in [g for g in sets if g != 'kit']:
        pg.goto((ROOT / g / 'index.html').as_uri()); pg.wait_for_function('window.Arcade && window.ArcadeSounds')
        try: pg.wait_for_function('Arcade.audio.zzSet && Arcade.audio.zzSet === ArcadeSounds.games[%r]' % g, timeout=8000)
        except Exception: off.append(g)
    check(not off, f'all {len(sets) - 1} games with their own sounds play them {off}')
    pg.goto((ROOT / 'space' / 'index.html').as_uri()); pg.wait_for_timeout(1000)

    # ---- part 3 (Dec 16): the games' own named sounds have an old version next to the new one ----
    own = pg.evaluate("() => { const o = {}; for (const g in ArcadeSounds.classic) o[g] = Object.keys(ArcadeSounds.classic[g]).filter(n => !ArcadeSounds.games[g][n] || typeof ArcadeSounds.classic[g][n] !== 'function'); return o; }")
    check(not any(own.values()), f'every named game sound has a new and a classic version {own}')
    r = pg.evaluate("""() => { const A = Arcade.audio, got = [], t = A.tone; A.tone = (f, l, o) => got.push([Math.round(f), +o.vol.toFixed(3)]);
      A.sfxClassic('chip', { rate: 0.5, vol: 0.5 }); A.tone = t; return got; }""")
    check(r == [[260, 0.06]], f'a classic sound can be played lower and softer too {r}')
    # the maze used to make its sounds past the mute button: now they go through the arcade's sound desk
    pg.goto((ROOT / 'maze' / 'index.html').as_uri()); pg.wait_for_timeout(1000)
    r = pg.evaluate("""() => { const A = Arcade.audio; let n = 0; const s = A.sfx, t = A.tone; A.sfx = function (...a) { n++; return s.apply(this, a); }; A.tone = function (...a) { n++; return t.apply(this, a); };
      const C = window.AudioContext; let made = 0; A.ensure(); window.AudioContext = function () { made++; return new C(); };
      blip(3); jingle(); friendCall(FRIENDS[0]); window.AudioContext = C; A.sfx = s; A.tone = t; return { n, made }; }""")
    check(r['n'] >= 3 and r['made'] == 0, f'the maze plays through the arcade\'s sound desk (mute + volume work there too) {r}')
    pg.goto((ROOT / 'space' / 'index.html').as_uri()); pg.wait_for_timeout(1000)

    # ---- volume knob + mute ----
    knob = pg.evaluate("""() => { const A = Arcade.audio, s = Arcade.store.settings();
      let dest = null; const zp = A.zzPlay; s.sfx = 0.5; A.applyVolumes();
      const v1 = A.sfxGain.gain.value; s.muted = true; A.applyVolumes(); const m = A.master.gain.value;
      s.muted = false; s.sfx = 0.8; A.applyVolumes(); return { v1, m }; }""")
    check(abs(knob['v1'] - 0.35) < 0.01 and knob['m'] == 0, 'the sound-effects knob + mute still steer the sounds')
    conn = pg.evaluate("""() => { const A = Arcade.audio, c = A.ensure(); const orig = AudioNode.prototype.connect; let hit = false;
      AudioNode.prototype.connect = function (d, ...x) { if (d === A.sfxGain) hit = true; return orig.call(this, d, ...x); };
      A.zzPlay(ArcadeSounds.kit.coin, {}); AudioNode.prototype.connect = orig; return hit; }""")
    check(conn, 'new sounds go into the arcade\'s sound-effects knob (not straight to the speakers)')

    # ---- Parent corner: Classic / New ----
    pg.goto((ROOT / 'parent' / 'index.html').as_uri())
    pg.evaluate("sessionStorage.setItem('kidsArcade.parentOK', '1')"); pg.reload(); cm.wait_screen(pg, 'parent')
    cm.tap(pg, 'device'); pg.wait_for_timeout(400)
    check(cm.find(pg, 'sounds-new') and cm.find(pg, 'sounds-classic'), 'Parent corner -> This device has New / Classic sounds buttons')
    check(pg.evaluate("Arcade.parent.soundsStyle()") == 'new', 'new sounds are the default')
    cm.tap_shown(pg, 'sounds-classic'); pg.wait_for_timeout(400)
    check(pg.evaluate("Arcade.parent.load().sounds") == 'classic', 'tapping Classic saves it for this device')
    pg.screenshot(path=str(OUT / 'sfx_parent_classic.png'))
    pg.goto((ROOT / 'space' / 'index.html').as_uri()); pg.wait_for_timeout(1000)
    r = pg.evaluate(spy, 'shoot')
    check(r['classic'] == 1 and not r['own'], 'with Classic, the games play the old sounds')
    pg.goto((ROOT / 'parent' / 'index.html').as_uri()); cm.wait_screen(pg, 'parent'); cm.tap(pg, 'device'); pg.wait_for_timeout(400)
    cm.tap_shown(pg, 'sounds-new'); pg.wait_for_timeout(300)
    check(pg.evaluate("Arcade.parent.soundsStyle()") == 'new', 'tapping New switches back')

    # ---- the side-by-side page ----
    n0 = len(errors)
    pg.goto((ROOT / 'tools' / 'sounds.html').as_uri()); pg.wait_for_timeout(800)
    rows = pg.locator('.row').count()
    pg.locator('.row .both').first.click(); pg.wait_for_timeout(1300)
    check(rows == sum(len(v) for v in sets.values()) and len(errors) == n0, f'tools/sounds.html lists every sound ({rows}) and plays them')
    pg.screenshot(path=str(OUT / 'sfx_compare_page.png'))
    b.close()

check(not errors, f'no JavaScript errors {errors[:3]}')
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
sys.exit(1 if fails else 0)
