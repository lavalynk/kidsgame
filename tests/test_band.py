"""Automated test: the music's real instruments (Dec 17, Keith: "can we upgrade the music somehow?").

Run:  python3 tests/test_band.py
arcade/band.js holds short recordings of a real marimba, kalimba, harp, glockenspiel, xylophone, vibraphone and drums
(public domain, from the Versilian Community Sample Library). This checks:
  * it loads a moment after the music starts (and works from a file, with no web server)
  * every instrument is there, cut into notes that start right away (no silent gap before the hit)
  * each recorded note is about as loud as the old home-made sound it replaces (prints a table)
  * tuned notes play in tune: the marimba and the (hand-tuned) kalimba play the note they are asked for
  * songs still play fine with it: not too loud, not too quiet, never near clipping
  * "Classic sounds" in the Parent corner, or a failed load, gives the old sounds back
"""
import pathlib, math
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

# one note, alone, on an offline copy of the music engine; returns how loud it is
NOTE = """async ([kind, freq, len, vol, useBand]) => {
  const a = Arcade.audio;
  const keep = { ctx: a.ctx, bus: a.bus, master: a.master, sfxGain: a.sfxGain, musicGain: a.musicGain, limiter: a.limiter,
    verb: a.verb, sfxVerb: a.sfxVerb, verbOut: a.verbOut, noiseBuf: a.noiseBuf, strings: a._strings, band: a.band };
  const oc = new OfflineAudioContext(2, 44100 * 2.5, 44100);
  a.bus = null; a.noiseBuf = null; a._strings = null; a.build(oc); a.musicBus();
  const dest = oc.createGain(); dest.connect(oc.destination);
  if (!useBand) a.band = null;
  a.voice(kind, freq, 0.05, len, vol, 0, dest);
  const buf = await oc.startRendering();
  Object.assign(a, keep); a._strings = keep.strings;
  const L = buf.getChannelData(0), R = buf.getChannelData(1), sr = 44100, W = Math.floor(0.05 * sr);
  let peak = 0, best = 0, tot = 0, first = -1;
  for (let i = 0; i < L.length; i++) { const m = Math.abs(L[i]) + Math.abs(R[i]); if (m > peak) peak = m; if (first < 0 && m > 0.003) first = i; }
  for (let s = 0; s + W < L.length; s += Math.floor(W / 2)) { let e = 0; for (let i = s; i < s + W; i++) { const m = (L[i] + R[i]) / 2; e += m * m; } best = Math.max(best, e / W); }
  for (let i = 0; i < Math.floor(0.4 * sr); i++) { const m = (L[i] + R[i]) / 2; tot += m * m; }
  // pitch: count zero crossings of the steady part (works for a clean tuned note)
  let zc = 0; const z0 = Math.floor(0.12 * sr), z1 = Math.floor(0.32 * sr);
  for (let i = z0 + 1; i < z1; i++) if ((L[i - 1] <= 0) !== (L[i] <= 0)) zc++;
  // and the strongest pitch near the one asked for (a plucked tine has bright overtones that fool the crossing count)
  let fp = 0, fpE = -1;
  if (freq) for (let st = -12; st <= 12; st += 0.05) {
    const f = freq * Math.pow(2, st / 12), w = 2 * Math.PI * f / sr; let re = 0, im = 0;
    for (let i = z0; i < z1; i++) { const m = (L[i] + R[i]) / 2; re += m * Math.cos(w * i); im += m * Math.sin(w * i); }
    if (re * re + im * im > fpE) { fpE = re * re + im * im; fp = f; }
  }
  return { fp, loud: 10 * Math.log10(best + 1e-12), energy: 10 * Math.log10(tot + 1e-12), peak: 20 * Math.log10(peak + 1e-9),
    start: first / sr, hz: zc / 2 / ((z1 - z0) / sr) };
}"""

STATS = """async ([g, n, secs]) => {
  const e = JUKEBOX_SONGS.find(s => s.game === g && s.n === n);
  const buf = await Arcade.audio.renderOffline(e.song, secs, null, 0);
  const L = buf.getChannelData(0), R = buf.getChannelData(1), N = L.length;
  let mid = 0, peak = 0;
  for (let i = 0; i < N; i++) { const m = (L[i] + R[i]) / 2; mid += m * m; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  return { rms: 10 * Math.log10(mid / N + 1e-12), peak: 20 * Math.log10(peak + 1e-9) };
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto((ROOT / 'jukebox' / 'index.html').as_uri()); pg.wait_for_function('window.JUKEBOX_SONGS && window.Arcade', timeout=10000)

    # ---- it isn't loaded up front (pages stay fast), then loads on its own after the music starts ----
    before = pg.evaluate("() => !!window.ARCADE_BAND || !!Arcade.audio.band")
    check(not before, 'the real instruments are not loaded before any music plays (pages open as fast as before)')
    pg.evaluate("""() => { const a = Arcade.audio; a.ensure(); a.play(JUKEBOX_SONGS[0].song, { quick: true }); }""")
    try:
        pg.wait_for_function('!!Arcade.audio.band', timeout=15000); loaded = True
    except Exception:
        loaded = False
    check(loaded, 'a moment after the music starts, the real instruments load by themselves')
    if not loaded:
        loaded = pg.evaluate("async () => !!(await Arcade.audio.loadBand())")
    pg.evaluate("() => Arcade.audio.stop && Arcade.audio.stop()")
    names = pg.evaluate("() => Object.keys(Arcade.audio.band || {}).filter(k => k !== 'rr').sort()")
    want = sorted(['marimba', 'kalimba', 'harp', 'ocarina', 'glock', 'xylo', 'vibes', 'snare', 'clap', 'hat', 'open', 'shaker', 'bells', 'tamb', 'tom', 'crash'])
    check(names == want, f'every instrument is there ({", ".join(names)})')

    # ---- every recorded note starts right away ----
    lag = pg.evaluate("""() => { const B = Arcade.audio.band, out = {};
      for (const k in B) { if (k === 'rr') continue; for (const s of B[k]) { const d = s.buf.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.02) i++; out[k] = Math.max(out[k] || 0, i / s.buf.sampleRate); } }
      return out; }""")
    slow = {k: round(v * 1000) for k, v in lag.items() if v > 0.012}
    check(not slow, f'every recorded note starts right away, in time with the beat (slow ones, ms: {slow})')

    # ---- loudness next to the old sounds ----
    kinds = [('lead-marimba', 523.25, 0.3, 0.1), ('lead-bell', 783.99, 0.3, 0.08), ('pluck', 392.0, 0.25, 0.08),
             ('lead-kalimba', 659.25, 0.25, 0.06), ('lead-harp', 523.25, 0.3, 0.08),
             ('lead-flute', 659.25, 0.4, 0.1), ('lead-flute', 1046.5, 0.15, 0.1),
             ('snare', 0, 0.1, 0.25), ('clap', 0, 0.1, 0.25), ('hat', 0, 0.05, 0.12), ('open', 0, 0.2, 0.1),
             ('shaker', 0, 0.05, 0.1), ('bells', 0, 0.1, 0.1), ('tom', 130.8, 0.2, 0.5), ('crash', 0, 1, 0.1)]
    print('  kind          old loud  new loud  diff   (dB; 50 ms loudest moment)   old/new energy first 0.4 s')
    for kind, f, ln, v in kinds:
        old = pg.evaluate(NOTE, [kind, f, ln, v, False]); new = pg.evaluate(NOTE, [kind, f, ln, v, True])
        d = new['loud'] - old['loud']
        print(f"  {kind:13s} {old['loud']:7.1f}  {new['loud']:7.1f}  {d:+5.1f}    peak {new['peak']:6.1f}   energy {old['energy']:6.1f} / {new['energy']:6.1f}   starts {new['start']*1000:.0f} ms")
        check(abs(d) < 4, f'{kind}: the recording is about as loud as the old sound ({d:+.1f} dB)')
        check(new['start'] < 0.07, f'{kind}: plays on the beat (starts {new["start"]*1000:.0f} ms after it was asked for at 50 ms)')

    # ---- in tune ----
    for f in [261.63, 392.0, 523.25, 659.25]:
        r = pg.evaluate(NOTE, ['lead-marimba', f, 0.4, 0.1, True])
        cents = 1200 * math.log2(max(r['hz'], 1) / f)
        check(abs(cents) < 60, f'marimba plays in tune: asked {f:.0f} Hz, heard about {r["hz"]:.0f} Hz')
    # the kalimba's tines are hand-tuned between our notes: each is played at its measured pitch, so it still lands in tune
    for f in [523.25, 659.25, 783.99, 1046.5]:
        r = pg.evaluate(NOTE, ['lead-kalimba', f, 0.4, 0.1, True])
        cents = 1200 * math.log2(max(r['fp'], 1) / f)
        check(abs(cents) < 40, f'kalimba plays in tune: asked {f:.0f} Hz, its strongest note is {r["fp"]:.0f} Hz')

    # the ocarina (Dec 17) plays the flute's tunes: in tune too (with a little vibrato), an octave above its lowest notes
    for f in [349.23, 523.25, 659.25, 880.0, 1174.66]:
        r = pg.evaluate(NOTE, ['lead-flute', f, 0.4, 0.1, True])
        want = f * 2 if f < 400 else f
        cents = 1200 * math.log2(max(r['fp'], 1) / want)
        check(abs(cents) < 40, f'ocarina plays in tune: asked {f:.0f} Hz, its strongest note is {r["fp"]:.0f} Hz (wanted {want:.0f})')
    # a held ocarina note keeps sounding past the end of its recording (it loops), smoothly, then stops when it should
    HELD = """async ([kind, freq, len]) => {
      const a = Arcade.audio;
      const keep = { ctx: a.ctx, bus: a.bus, master: a.master, sfxGain: a.sfxGain, musicGain: a.musicGain, limiter: a.limiter,
        verb: a.verb, sfxVerb: a.sfxVerb, verbOut: a.verbOut, noiseBuf: a.noiseBuf, strings: a._strings, band: a.band };
      const oc = new OfflineAudioContext(1, 44100 * 4, 44100);
      a.bus = null; a.noiseBuf = null; a._strings = null; a.build(oc); a.musicBus();
      const dest = oc.createGain(); dest.connect(oc.destination);
      a.voice(kind, freq, 0.05, len, 0.1, 0, dest);
      const buf = await oc.startRendering();
      Object.assign(a, keep); a._strings = keep.strings;
      const L = buf.getChannelData(0), sr = 44100, W = Math.floor(0.05 * sr), lv = [];
      for (let s0 = 0; s0 + W <= L.length; s0 += W) { let e = 0; for (let i = s0; i < s0 + W; i++) e += L[i] * L[i]; lv.push(10 * Math.log10(e / W + 1e-12)); }
      return lv; }"""
    lv = pg.evaluate(HELD, ['lead-flute', 659.25, 3.0])
    body = lv[4:60]                        # 0.2 s .. 3.0 s (the note: 0.05 .. 3.05 s)
    print('   held ocarina, 50 ms levels:', [round(x) for x in lv[::4]])
    check(min(body) > max(body) - 9, f'a 3-second ocarina note keeps sounding, steady (levels {min(body):.1f} .. {max(body):.1f} dB)')
    jumps = [abs(body[i + 1] - body[i]) for i in range(len(body) - 1)]
    check(max(jumps) < 4, f'and smoothly: no jump in loudness where it loops (biggest step {max(jumps):.1f} dB)')
    check(lv[66] < max(body) - 20, f'it stops when the note ends ({lv[66]:.1f} dB 0.25 s later)')

    # ---- songs still sound right with it ----
    for g, n in [('arcade', 1), ('rc', 2), ('jungle', 2), ('maze', 1), ('coloring', 1), ('fishing', 1), ('abc', 1), ('golf', 1), ('archery', 1)]:
        st = pg.evaluate(STATS, [g, n, 10])
        check(st['peak'] < -3, f"{g}-{n} with real instruments: never near clipping (peak {st['peak']:.1f} dB)")
        check(-34 < st['rms'] < -20, f"{g}-{n} with real instruments: about as loud as before ({st['rms']:.1f} dB)")

    # ---- every song in the arcade, with the real instruments (Dec 17): none comes near clipping, none stands out ----
    every = pg.evaluate("""async () => { const out = [];
      for (const e of JUKEBOX_SONGS) {
        const buf = await Arcade.audio.renderOffline(e.song, 6, null, 0);
        const L = buf.getChannelData(0), R = buf.getChannelData(1), N = L.length; let mid = 0, peak = 0;
        for (let i = 0; i < N; i++) { const m = (L[i] + R[i]) / 2; mid += m * m; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
        out.push([e.game + '-' + e.n, 10 * Math.log10(mid / N + 1e-12), 20 * Math.log10(peak + 1e-9)]);
      }
      return out; }""")
    rms = sorted(x[1] for x in every); med = rms[len(rms) // 2]
    print('   every song (rms, peak dB):', ', '.join(f'{n} {r:.0f}/{p:.0f}' for n, r, p in every))
    hot = [n for n, r, p in every if p > -3]
    check(not hot, f'all {len(every)} songs with real instruments stay clear of clipping {hot}')
    odd = [f'{n} {r - med:+.1f}' for n, r, p in every if abs(r - med) > 7]
    check(not odd, f'no song is much louder or quieter than the others (median {med:.1f} dB) {odd}')

    # ---- the recordings really play in every kind of song (compare with them switched off) ----
    DIFF = """async ([g, n]) => { const a = Arcade.audio, e = JUKEBOX_SONGS.find(s => s.game === g && s.n === n);
      let calls = 0; const o = a.bandNote; a.bandNote = function () { const r = o.apply(this, arguments); if (r) calls++; return r; };
      const x = await a.renderOffline(e.song, 6, null, 1); a.bandNote = o;
      const keep = a.band; a.band = null; const y = await a.renderOffline(e.song, 6, null, 1); a.band = keep;
      const X = x.getChannelData(0), Y = y.getChannelData(0); let d = 0; for (let i = 0; i < X.length; i++) d = Math.max(d, Math.abs(X[i] - Y[i]));
      return { calls, d }; }"""
    for g, n in [('arcade', 1), ('rc', 2), ('rc', 1), ('space', 3), ('coloring', 1)]:
        r = pg.evaluate(DIFF, [g, n])
        check(r['calls'] > 10 and r['d'] > 0.005, f"{g}-{n}: the real instruments play in it ({r['calls']} recorded notes in 6 s)")

    # ---- sound effects that match: the star, sparkle and unlock sounds play the glockenspiel / marimba ----
    SFX = """async ([name, useBand]) => { const a = Arcade.audio, keep = a.band; if (!useBand) a.band = null;
      const buf = await a.renderSfx(name, 'new', '', 1.5, true); a.band = keep;
      const L = buf.getChannelData(0), R = buf.getChannelData(1), W = 2205; let best = 0, tot = 0;
      for (let s = 0; s + W < L.length; s += 1102) { let e = 0; for (let i = s; i < s + W; i++) { const m = (L[i] + R[i]) / 2; e += m * m; } best = Math.max(best, e / W); }
      for (let i = 0; i < L.length; i++) { const m = (L[i] + R[i]) / 2; tot += m * m; }
      return { loud: 10 * Math.log10(best + 1e-12), energy: 10 * Math.log10(tot + 1e-12) }; }"""
    for name in ['star', 'sparkle', 'unlock']:
        old = pg.evaluate(SFX, [name, False]); new = pg.evaluate(SFX, [name, True])
        d = new['loud'] - old['loud']
        print(f"  sfx {name:8s} old {old['loud']:6.1f}  new {new['loud']:6.1f}  diff {d:+.1f}   energy {old['energy']:6.1f} / {new['energy']:6.1f}")
        check(new['loud'] > -60 and abs(d) < 3, f'the {name} sound plays the real instrument, about as loud as before ({d:+.1f} dB)')
    calls = pg.evaluate("""async () => { const a = Arcade.audio; let n = 0; const o = a.bandSfx; a.bandSfx = function () { const r = o.apply(this, arguments); if (r) n++; return r; };
      await a.renderSfx('star', 'new', '', 1, true); const withBand = n; n = 0;
      await a.renderSfx('star', 'classic', '', 1, true); a.bandSfx = o; return [withBand, n]; }""")
    check(calls[0] == 5 and calls[1] == 0, f'the star sound: 5 glockenspiel notes; with "Classic sounds" none ({calls})')
    # the "you won!" fanfare: a real harp sweeps up under it. As loud as before overall, and the harp sits under the
    # fanfare (you hear it, it doesn't drown the trumpets)
    old = pg.evaluate(SFX, ['win', False]); new = pg.evaluate(SFX, ['win', True]); d = new['loud'] - old['loud']
    print(f"  sfx win      old {old['loud']:6.1f}  new {new['loud']:6.1f}  diff {d:+.1f}")
    check(abs(d) < 3, f'the win fanfare with its harp is about as loud as before ({d:+.1f} dB)')
    parts = pg.evaluate("""async () => { const K = ArcadeSounds.kit, keep = K.win, a = Arcade.audio; let n = 0;
      const o = a.bandSfx; a.bandSfx = function () { const r = o.apply(this, arguments); if (r) n++; return r; };
      const loud = async () => { const buf = await a.renderSfx('win', 'new', '', 2, true), L = buf.getChannelData(0), W = 2205; let best = 0;
        for (let s = 0; s + W < L.length; s += 1102) { let e = 0; for (let i = s; i < s + W; i++) e += L[i] * L[i]; best = Math.max(best, e / W); }
        return 10 * Math.log10(best + 1e-12); };
      K.win = keep.filter(L => L.band); const harp = await loud(), notes = n;
      K.win = keep.filter(L => !L.band); const rest = await loud();
      K.win = keep; a.bandSfx = o; return { harp, rest, notes }; }""")
    gap = parts['rest'] - parts['harp']
    print(f"  win: fanfare {parts['rest']:.1f} dB, harp alone {parts['harp']:.1f} dB ({parts['notes']} harp notes)")
    check(parts['notes'] == 11, f"the win fanfare: 11 harp notes ({parts['notes']})")
    check(3 < gap < 15, f'the harp is under the fanfare but you can hear it ({gap:.1f} dB quieter)')

    # ---- talking over the music: duck(k) turns down only the music, then back up (arcade/voice.js uses it) ----
    dk = pg.evaluate("""async () => { const a = Arcade.audio;
      const keep = { ctx: a.ctx, bus: a.bus, master: a.master, sfxGain: a.sfxGain, musicGain: a.musicGain, limiter: a.limiter,
        verb: a.verb, sfxVerb: a.sfxVerb, verbOut: a.verbOut, noiseBuf: a.noiseBuf, strings: a._strings, band: a.band, k: a._duckK };
      const run = async (k1, k2) => { const oc = new OfflineAudioContext(2, 44100, 44100);
        a.bus = null; a.noiseBuf = null; a._strings = null; a.build(oc); a.musicBus(); a.duck(k1);
        const o = oc.createOscillator(); o.connect(a.bus.comp); o.start();
        if (k2 != null) oc.suspend(0.5).then(() => { a.duck(k2); oc.resume(); });
        const sfx0 = a.sfxGain.gain.value;
        await oc.startRendering(); return { music: a.bus.talk[0].gain.value, echo: a.bus.talk[1].gain.value, sfx: a.sfxGain.gain.value - sfx0 }; };
      const down = await run(0.65), back = await run(0.65, 0);
      Object.assign(a, keep); a._strings = keep.strings; a._duckK = keep.k; return { down, back }; }""")
    check(abs(dk['down']['music'] - 0.48) < 0.03 and abs(dk['down']['echo'] - 0.48) < 0.03 and dk['down']['sfx'] == 0,
          f"duck(0.65) turns the music down to about half, sound effects untouched ({dk['down']})")
    check(dk['back']['music'] > 0.97, f"duck(0) brings the music back up ({dk['back']['music']:.2f})")

    # ---- the old sounds come back with "Classic sounds", and if it never loads ----
    classic = pg.evaluate("""() => { const a = Arcade.audio; const P = Arcade.parent, keep = P && P.soundsStyle;
      if (!P) return null; P.soundsStyle = () => 'classic'; const off = a.bandOn(); P.soundsStyle = keep; return { off, on: a.bandOn() }; }""")
    if classic is None:
        print('  (no Parent corner on this page: skipped the classic-sounds check)')
    else:
        check(classic['off'] is False and classic['on'] is True, 'with "Classic sounds" the old home-made instruments play')
    fall = pg.evaluate(NOTE, ['lead-marimba', 523.25, 0.3, 0.1, False])
    check(fall['loud'] > -60, 'without the recordings (still loading, or failed) the old marimba plays')

    check(not errors, f'no page errors ({errors[:3]})')
    b.close()

print(f'\n{len(fails)} failed' if fails else '\nall passed')
raise SystemExit(1 if fails else 0)
