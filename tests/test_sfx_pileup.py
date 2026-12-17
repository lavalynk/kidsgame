"""Automated test: busy moments aren't louder than the rest of the arcade (Dec 17, playtest: Bowling's loudest
moment peaked about twice as high as other games').

Run:  python3 tests/test_sfx_pileup.py
A strike in Bowling Buddies sets off the pin crash and up to 30 pin clacks and topples in half a second. This rolls
real strikes, writes down every sound the game asks for (with its game time), plays them all back into a recording
and measures the loudest moment. It must stay near the arcade's usual loudest sounds (the win fanfare, a coin).
"""
import pathlib, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'bowl' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

# play a list of [name, opts, t] sound calls into a 3 s recording; return the loudest sample and the loudest 20 ms
RENDER = """async (calls) => {
  const a = Arcade.audio;
  const keep = { ctx: a.ctx, bus: a.bus, master: a.master, sfxGain: a.sfxGain, musicGain: a.musicGain, limiter: a.limiter,
    verb: a.verb, sfxVerb: a.sfxVerb, verbOut: a.verbOut, noiseBuf: a.noiseBuf, strings: a._strings, recent: a._sfxRecent };
  const oc = new OfflineAudioContext(2, 44100 * 3, 44100);
  a.bus = null; a.noiseBuf = null; a._strings = null; a._sfxRecent = null; a.build(oc);
  a.sfxGain.gain.value = 0.8 * 0.7; a.master.gain.value = 1;     // (the usual volumes, like renderSfx)
  const t0 = calls.length ? calls[0][2] : 0;
  for (const [n, o, t] of calls) { a._now = t - t0; a.sfx(n, Object.assign({}, o, { delay: (o && o.delay || 0) + (t - t0) })); }
  a._now = null;
  const buf = await oc.startRendering();
  console.log('rendered', buf.length);
  Object.assign(a, keep); a._strings = keep.strings; a._sfxRecent = keep.recent;
  const L = buf.getChannelData(0), R = buf.getChannelData(1), W = 882; let peak = 0, best = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  for (let s = 0; s + W < L.length; s += 441) { let e = 0; for (let i = s; i < s + W; i++) e += (L[i] * L[i] + R[i] * R[i]) / 2; best = Math.max(best, e / W); }
  return { peak, loud: 10 * Math.log10(best + 1e-12) };
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL)
    pl = {'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps({'active': 'p1', 'list': [pl]}))
    pg.reload(); pg.wait_for_timeout(500)
    pg.evaluate('document.activeElement && document.activeElement.blur(); __game.play({id: "sunny"})')
    pg.wait_for_function("window.__bowlState && __bowlState() && __bowlState().state === 'aim' && __game.state === 'play' && !ArcadeMenus.isOpen", timeout=10000)
    pg.wait_for_timeout(400)
    print('  debug', pg.evaluate("""async () => { const a = Arcade.audio; const buf = await a.renderSfx('coin', 'new', '', 1, true);
      const d = buf.getChannelData(0); let p = 0; for (const v of d) p = Math.max(p, Math.abs(v));
      return { zz: typeof ZZFX, style: a.zzStyle(), recipe: !!a.zzRecipe('coin'), renderSfxPeak: p, sr: buf.sampleRate, len: d.length }; }"""))
    ref = {n: pg.evaluate(RENDER, [[[n, {}, 0]]]) for n in ('coin', 'win', 'star')}
    for n, r in ref.items(): print(f"  {n:6s} peak {r['peak']:.2f}  loudest 20 ms {r['loud']:.1f} dB")
    top = max(r['peak'] for r in ref.values()); topL = max(r['loud'] for r in ref.values())
    worst = None
    for i in range(4):
        calls = pg.evaluate("""() => { const a = Arcade.audio, out = []; const o = a.sfx;
          a.sfx = function (n, opts) { out.push([n, opts || {}, __bowlState().clock]); };
          __bowlTest.rollNow(10, 0, 0.03); a.sfx = o; return out; }""")
        pins = sum(1 for c in calls if c[0] in ('clack', 'topple'))
        r = pg.evaluate(RENDER, [calls])
        print(f"  roll {i + 1}: {len(calls)} sounds ({pins} clacks + topples): peak {r['peak']:.2f}, loudest 20 ms {r['loud']:.1f} dB")
        if pins >= 8 and (worst is None or r['peak'] > worst['peak']): worst = r
        if pg.evaluate("__bowlState().state") == 'done': break
    check(worst is not None, 'a roll knocked many pins down (so the busy moment was heard)')
    if worst:
        check(worst['peak'] < max(0.36, top * 1.15), f"a strike's loudest moment ({worst['peak']:.2f}) is no louder than the arcade's loudest sounds ({top:.2f})")
        check(worst['loud'] < topL + 2, f"a strike's loudest 20 ms ({worst['loud']:.1f} dB) is near the win fanfare / coin ({topL:.1f} dB)")
    check(not errors, f'no page errors ({errors[:3]})')
    b.close()

print(f'\n{len(fails)} failed' if fails else '\nall passed')
raise SystemExit(1 if fails else 0)
