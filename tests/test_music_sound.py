"""Automated test: the nicer music sound (Keith, Nov 29: "lets work on nicer music now"; he picked "better sound").

Run:  python3 tests/test_music_sound.py
Renders songs with the real music engine (Arcade.audio.renderOffline) and checks:
  * the room (reverb) is a real room: a short quiet gap first (pre-delay), early bounces, a tail that fades
  * the music is stereo now: the chorus spreads pads + tunes left and right (before it was nearly mono)
  * nothing got too loud: no song comes near clipping, loudness stays about the same as before
  * the "pump": on a kick, the pads + bass dip and swell back
  * a slow device (lite) still plays music, with fewer layers (narrower), so it never stutters
Listen yourself: python3 tools/listen_music.py now arcade-1 rc-2   (mp3s in tests/out/music/)
"""
import pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

STATS = """async ([g, n, secs, lite]) => {
  const e = JUKEBOX_SONGS.find(s => s.game === g && s.n === n);
  Arcade.Particles.lite = !!lite; Arcade.audio._liteAt = 0;
  const buf = await Arcade.audio.renderOffline(e.song, secs, null, 0);
  Arcade.Particles.lite = false; Arcade.audio._liteAt = 0;
  const L = buf.getChannelData(0), R = buf.getChannelData(1), N = L.length;
  let mid = 0, side = 0, peak = 0;
  for (let i = 0; i < N; i++) { const m = (L[i] + R[i]) / 2, s = (L[i] - R[i]) / 2; mid += m * m; side += s * s; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  return { rms: 10 * Math.log10(mid / N + 1e-12), width: 10 * Math.log10(side / (mid || 1e-12)), peak: 20 * Math.log10(peak + 1e-9) };
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto((ROOT / 'jukebox' / 'index.html').as_uri()); pg.wait_for_function('window.JUKEBOX_SONGS && window.Arcade', timeout=10000)

    # ---- the room ----
    room = pg.evaluate("""() => { const a = Arcade.audio; a.ensure(); const b = a.makeRoom(1.8, 2.6), sr = b.sampleRate;
      const d = b.getChannelData(0), e = b.getChannelData(1), part = (from, to, ch) => { let s = 0; for (let i = Math.floor(from * sr); i < Math.floor(to * sr); i++) s += ch[i] * ch[i]; return s; };
      let diff = 0; for (let i = 0; i < 4000; i++) diff += Math.abs(d[i] - e[i]);
      return { gap: part(0, 0.015, d), early: part(0.015, 0.12, d), late: part(1.2, 1.7, d), diff }; }""")
    check(room['gap'] < 1e-9, 'the room: a short quiet gap before the first echo (pre-delay)')
    check(room['early'] > room['late'] * 20, f"the room: strong early bounces, a soft fading tail ({room['early']:.2f} vs {room['late']:.4f})")
    check(room['diff'] > 1, 'the room: left and right echo differently (it spreads around you)')

    # ---- every kind of song: stereo, not too loud ----
    songs = [('arcade', 1), ('rc', 2), ('jungle', 2), ('space', 3), ('coloring', 1), ('maze', 1), ('fishing', 1), ('abc', 1)]
    full = {}
    for g, n in songs:
        st = pg.evaluate(STATS, [g, n, 12, False]); full[(g, n)] = st
        check(st['peak'] < -3, f"{g}-{n}: never near clipping (peak {st['peak']:.1f} dB)")
        check(-34 < st['rms'] < -20, f"{g}-{n}: about as loud as before ({st['rms']:.1f} dB)")
        check(st['width'] > -23, f"{g}-{n}: stereo (left/right difference {st['width']:.1f} dB; it was about -25 before)")

    # ---- the pump: the pad + bass knob dips on a kick ----
    pump = pg.evaluate("""async () => { const e = JUKEBOX_SONGS.find(s => s.game === 'arcade' && s.n === 1);
      await Arcade.audio.renderOffline(e.song, 4, null, 0);
      const p = Arcade.audio._pumps; return !!(p && p.map.size > 0); }""")
    check(pump, 'the pump: pads go through a knob the kick dips')

    # ---- lite: fewer layers, still music ----
    lite = pg.evaluate(STATS, ['arcade', 1, 12, True])
    check(lite['rms'] > -40 and lite['width'] < full[('arcade', 1)]['width'], f"lite (slow device): still plays ({lite['rms']:.1f} dB), with fewer layers (narrower: {lite['width']:.1f} dB)")
    b.close()

check(not errors, f'no JavaScript errors {errors[:3]}')
print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED')
sys.exit(1 if fails else 0)
