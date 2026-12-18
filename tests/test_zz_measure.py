"""Scratch (not for main): measure new vs classic loudness and print the trims."""
import pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
M = """async ([name, style, game, noTrim]) => {
  const buf = await Arcade.audio.renderSfx(name, style, game, 2.2, noTrim);
  const L = buf.getChannelData(0), R = buf.getChannelData(1), N = L.length;
  let peak = 0; const m = new Float32Array(N);
  for (let i = 0; i < N; i++) { m[i] = (L[i] + R[i]) / 2; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  const W = 2205, wins = [];
  for (let i = 0; i + W <= N; i += W) { let e = 0; for (let j = i; j < i + W; j++) e += m[j] * m[j]; wins.push(e / W); }
  const top = wins.slice().sort((a, b) => b - a).slice(0, 4);
  let h1 = 0, hi = 0, all = 0; const k = 1 - Math.exp(-2 * Math.PI * 4000 / 44100);
  for (let i = 0; i < N; i++) { h1 += k * (m[i] - h1); const hp = m[i] - h1; hi += hp * hp; all += m[i] * m[i]; }
  return { loud: 10 * Math.log10(top.reduce((a, b) => a + b, 0) / top.length + 1e-12), peak, bright: 10 * Math.log10(hi / (all || 1) + 1e-12) };
}"""
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page()
    pg.goto((ROOT / 'jukebox' / 'index.html').as_uri()); pg.wait_for_function('window.ArcadeSounds && window.ZZFX && window.Arcade', timeout=10000)
    for g, n in [('', 'nicetry'), ('', 'win'), ('', 'aww'), ('', 'coin'), ('hoops', 'buzzer'), ('hoops', 'coin')]:
        old = pg.evaluate(M, [n, 'classic', g, False]); new = pg.evaluate(M, [n, 'new', g, True]); cur = pg.evaluate(M, [n, 'new', g, False])
        print(f"MEASURE {g or 'kit'}.{n}: classic {old['loud']:.1f} dB peak {old['peak']:.2f} bright {old['bright']:.1f} | new untrimmed {new['loud']:.1f} peak {new['peak']:.2f} bright {new['bright']:.1f} | now {cur['loud']:.1f} | TRIM {10 ** ((old['loud'] - new['loud']) / 20):.2f}")
    print('ALL GOOD')
