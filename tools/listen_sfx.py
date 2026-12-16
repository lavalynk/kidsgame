"""Listen to the arcade's sound effects, classic vs new (ZzFX), side by side (Dec 14, 20-point plan #17).

Run:  python3 tools/listen_sfx.py [game] [name ...] [--trim]
      e.g.  python3 tools/listen_sfx.py            (the kit's sounds)
            python3 tools/listen_sfx.py space      (Space Defender's own set, against the classic sounds)
            python3 tools/listen_sfx.py kit coin star
Records each sound with the real sound engine (Arcade.audio.renderSfx) and prints numbers for both:
  len   = how long you can hear it (s, until it's 45 dB quieter than its loudest)
  loud  = how loud it is while it plays (dB, a short-time average: the number to match)
  peak  = the loudest moment (dB)
  bright= how much of it is above 4 kHz (dB: closer to 0 = fizzier)
--trim: works out each new sound's loudness trim (so it's as loud as the classic one, plus its `lift` in
arcade/sounds.js: some classic whooshes were hard to hear) and writes it into arcade/sounds.js ("loudness trims").
It saves tests/out/sfx/<game>.mp3: every sound as "classic, pause, new, long pause", in the printed order.
"""
import sys, json, base64, pathlib, subprocess, wave
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out' / 'sfx'; OUT.mkdir(parents=True, exist_ok=True)
game = sys.argv[1] if len(sys.argv) > 1 else 'kit'
TRIM = '--trim' in sys.argv
names = [a for a in sys.argv[2:] if a != '--trim']

# measure one recording (in the page, fast)
JS = """async ([name, style, game, noTrim]) => {
  const buf = await Arcade.audio.renderSfx(name, style, game === 'kit' ? '' : game, 2.2, noTrim);
  const L = buf.getChannelData(0), R = buf.getChannelData(1), N = L.length;
  let peak = 0;
  const m = new Float32Array(N);
  for (let i = 0; i < N; i++) { m[i] = (L[i] + R[i]) / 2; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  // loudness: the loudest 50 ms windows' average (what the ear notices on a short sound)
  const W = 2205, wins = [];
  for (let i = 0; i + W <= N; i += W) { let e = 0; for (let j = i; j < i + W; j++) e += m[j] * m[j]; wins.push(e / W); }
  const top = wins.slice().sort((a, b) => b - a).slice(0, 4);
  const loud = 10 * Math.log10(top.reduce((a, b) => a + b, 0) / top.length + 1e-12);
  // how long: last window within 45 dB of the loudest
  const mx = Math.max(...wins); let last = 0; wins.forEach((e, i) => { if (e > mx * 3.2e-5) last = i; });
  // brightness: share of energy above 4 kHz (1-pole split)
  let h1 = 0, hi = 0, all = 0; const k = 1 - Math.exp(-2 * Math.PI * 4000 / 44100);
  for (let i = 0; i < N; i++) { h1 += k * (m[i] - h1); const hp = m[i] - h1; hi += hp * hp; all += m[i] * m[i]; }
  const pcm = new Int16Array(N * 2);
  for (let i = 0; i < N; i++) { pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  let bin = ''; const u8 = new Uint8Array(pcm.buffer);
  for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return { len: +((last + 1) * 0.05).toFixed(2), loud: +loud.toFixed(1), peak: +(20 * Math.log10(peak + 1e-9)).toFixed(1),
           bright: +(10 * Math.log10(hi / (all || 1) + 1e-12)).toFixed(1), samples: last + 1, pcm: btoa(bin) };
}"""


def measure(pg, name, style, noTrim=False):
    r = pg.evaluate(JS, [name, style, game, noTrim])
    raw = base64.b64decode(r.pop('pcm'))
    keep = min(len(raw), int((r['samples'] * 0.05 + 0.25) * 44100) * 4)   # cut the silence after it
    return r, raw[:keep]


if __name__ == '__main__':
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg = b.new_page()
        pg.goto((ROOT / 'jukebox' / 'index.html').as_uri())
        pg.wait_for_function('window.Arcade && window.ArcadeSounds && window.ZZFX', timeout=10000)
        if not names:
            names = pg.evaluate('(g) => Object.keys(g === "kit" ? ArcadeSounds.kit : ArcadeSounds.games[g])', game)
        LOUDER = pg.evaluate('(g) => ArcadeSounds.lift[g] || {}', game)      # dB the new one may be louder than the classic
        gap = lambda s: b'\0' * (int(44100 * s) * 4)
        audio, rows = b'', {}
        print(f'{"":9s} {"classic":>30s}   {"new":>30s}')
        print(f'{"sound":9s} {"len":>6s} {"loud":>7s} {"peak":>7s} {"bright":>7s}   {"len":>6s} {"loud":>7s} {"peak":>7s} {"bright":>7s}   diff')
        trims = {}
        for n in names:
            old, a = measure(pg, n, 'classic')
            if TRIM:
                # (sounds with a lot of randomness, like plink, differ each time: average 6 tries of both)
                reps = 12 if n == 'beam' else 6 if n in ('plink', 'step') else 1
                lo = sum(measure(pg, n, 'classic')[0]['loud'] for _ in range(reps)) / reps if reps > 1 else old['loud']
                ln = sum(measure(pg, n, 'new', True)[0]['loud'] for _ in range(reps)) / reps
                trims[n] = round(10 ** ((lo + LOUDER.get(n, 0) - ln) / 20), 2)
            new, c = measure(pg, n, 'new')
            rows[n] = {'classic': old, 'new': new}
            d = new['loud'] - old['loud']
            print(f'{n:9s} {old["len"]:6} {old["loud"]:7} {old["peak"]:7} {old["bright"]:7}   {new["len"]:6} {new["loud"]:7} {new["peak"]:7} {new["bright"]:7}   {d:+.1f}' + ('  <- level' if abs(d - LOUDER.get(n, 0)) > 1.5 else ''))
            audio += a + gap(0.35) + c + gap(0.9)
        wav = OUT / f'{game}.wav'
        with wave.open(str(wav), 'wb') as f:
            f.setnchannels(2); f.setsampwidth(2); f.setframerate(44100); f.writeframes(audio)
        mp3 = wav.with_suffix('.mp3')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-b:a', '160k', str(mp3)], check=True)
        wav.unlink()
        (OUT / f'{game}.json').write_text(json.dumps(rows, indent=1))
        print('->', mp3.relative_to(ROOT))
        b.close()
    if TRIM:
        import re
        src = (ROOT / 'arcade' / 'sounds.js').read_text()
        a0, a1 = src.index('  // TRIMS START\n') + len('  // TRIMS START\n'), src.index('  // TRIMS END')
        block = src[a0:a1]
        m = re.search(r'const trim = (\{.*\});', block, re.S)
        txt = re.sub(r',\s*}', '}', re.sub(r'(\w+):', r'"\1":', m.group(1)))
        cur = json.loads(txt) if m else {}
        cur.setdefault(game, {}).update(trims)
        lines = ['  const trim = {']
        for g, t in cur.items():
            lines.append(f'    {g}: {{ ' + ', '.join(f'{k}: {v}' for k, v in t.items()) + ' },')
        lines.append('  };\n')
        (ROOT / 'arcade' / 'sounds.js').write_text(src[:a0] + '\n'.join(lines) + src[a1:])
        print('trims written for', game, '(run again without --trim to hear + check them)')
