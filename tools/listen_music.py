"""Listen to the arcade's music without opening the games (for the dev runs + Keith).

Run:  python3 tools/listen_music.py [name] [song ...]
      e.g.  python3 tools/listen_music.py before arcade-1 rc-2 jungle-2
Renders each song (game-n, as in the Jukebox) for 30 seconds (SECS=45 for longer, BODY=1 to skip the intro) with the real music engine
(Arcade.audio.renderOffline) and saves tests/out/music/<name>_<song>.mp3, plus loudness numbers:
  rms = how loud on average, peak = the loudest moment, bright = how much is above 4 kHz
  (fizzy/harsh), low = how much is below 200 Hz (warmth), width = how different left and right are.
With the real recorded instruments (arcade/band.js); OLD=1 for the home-made ones only (to compare).
"""
import sys, json, base64, pathlib, subprocess, wave, struct
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out' / 'music'; OUT.mkdir(parents=True, exist_ok=True)
name = sys.argv[1] if len(sys.argv) > 1 else 'now'
wanted = sys.argv[2:] or ['arcade-1', 'rc-2', 'jungle-2', 'space-3', 'coloring-1', 'maze-1']
import os
SECS = int(os.environ.get('SECS', 30))          # how many seconds
BODY = os.environ.get('BODY') == '1'             # 1 = skip the intro (start at the first verse)
OLD = os.environ.get('OLD') == '1'               # 1 = the home-made instruments only (no recordings from arcade/band.js)

JS = """async ([g, n, secs, body]) => {
  const e = JUKEBOX_SONGS.find(s => s.game === g && s.n === n);
  const buf = await Arcade.audio.renderOffline(e.song, secs, null, body ? 1 : 0);
  const L = buf.getChannelData(0), R = buf.getChannelData(1), N = L.length;
  // numbers: loudness, peak, and a simple split of the sound into low / high parts (1-pole filters)
  let sum = 0, peak = 0, lo = 0, hi = 0, side = 0, mid = 0, l1 = 0, h1 = 0, prev = 0;
  const kLo = 1 - Math.exp(-2 * Math.PI * 200 / 44100), kHi = 1 - Math.exp(-2 * Math.PI * 4000 / 44100);
  for (let i = 0; i < N; i++) {
    const m = (L[i] + R[i]) / 2, s = (L[i] - R[i]) / 2;
    sum += m * m; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); side += s * s; mid += m * m;
    l1 += kLo * (m - l1); lo += l1 * l1;
    h1 += kHi * (m - h1); const hp = m - h1; hi += hp * hp;
  }
  // 16-bit stereo PCM as base64 for the mp3
  const pcm = new Int16Array(N * 2);
  for (let i = 0; i < N; i++) { pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  let bin = ''; const u8 = new Uint8Array(pcm.buffer);
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  const db = (x) => +(10 * Math.log10(x / N + 1e-12)).toFixed(1);
  return { rms: db(sum), peak: +(20 * Math.log10(peak + 1e-9)).toFixed(1), bright: +(db(hi) - db(sum)).toFixed(1),
           low: +(db(lo) - db(sum)).toFixed(1), width: +(db(side) - db(mid)).toFixed(1), pcm: btoa(bin) };
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page()
    pg.goto((ROOT / 'jukebox' / 'index.html').as_uri()); pg.wait_for_function('window.JUKEBOX_SONGS && window.Arcade', timeout=10000)
    if not OLD: pg.evaluate('async () => !!(await Arcade.audio.loadBand())')   # the real instruments (Dec 17)
    rows = []
    for w in wanted:
        g, n = w.rsplit('-', 1)
        r = pg.evaluate(JS, [g, int(n), SECS, BODY])
        raw = base64.b64decode(r.pop('pcm'))
        wav = OUT / f'{name}_{w}.wav'
        with wave.open(str(wav), 'wb') as f:
            f.setnchannels(2); f.setsampwidth(2); f.setframerate(44100); f.writeframes(raw)
        mp3 = wav.with_suffix('.mp3')
        try:
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-b:a', '160k', str(mp3)], check=True)
            wav.unlink()
        except FileNotFoundError:          # (no ffmpeg on this computer: keep the .wav)
            mp3 = wav
        rows.append((w, r)); print(f'{w:12s} rms {r["rms"]:6} dB  peak {r["peak"]:6} dB  bright {r["bright"]:6}  low {r["low"]:6}  width {r["width"]:6}  -> {mp3.name}')
    (OUT / f'{name}.json').write_text(json.dumps(dict(rows), indent=1))
    b.close()
