"""Scratch (music helper): before/after clips, printed into the log (mono, 22 kHz, gzip + base64)."""
import subprocess, sys, os, pathlib, wave, gzip, base64, audioop
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out' / 'music'
songs = ['arcade-1', 'jungle-2', 'fishing-1']
env = dict(os.environ, SECS='20', BODY='1')
subprocess.run([sys.executable, str(ROOT / 'tools' / 'listen_music.py'), 'new'] + songs, env=env, check=True)
subprocess.run([sys.executable, str(ROOT / 'tools' / 'listen_music.py'), 'old'] + songs, env=dict(env, OLD='1'), check=True)
for f in sorted(OUT.glob('*.wav')):
    with wave.open(str(f)) as w:
        raw = w.readframes(w.getnframes())
    mono = audioop.tomono(raw, 2, 0.5, 0.5)
    small, _ = audioop.ratecv(mono, 2, 1, 44100, 22050, None)
    b = base64.b64encode(gzip.compress(small, 9)).decode()
    print(f'CLIP {f.stem} {len(b)}')
    for i in range(0, len(b), 8000): print('C ' + f.stem + ' ' + b[i:i + 8000])
