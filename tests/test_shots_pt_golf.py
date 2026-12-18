"""Scratch only: the playtest robot on golf (sports helper, launch build)."""
import pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
r = subprocess.run([sys.executable, str(ROOT / 'tools' / 'playtest.py'), 'golf'], cwd=ROOT, capture_output=True, text=True, timeout=1500)
print(r.stdout[-12000:]); print(r.stderr[-3000:])
