"""Scratch only (sports helper): the playtest robot on Hoop Heroes c5 + c6, to set their star marks."""
import subprocess, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
r = subprocess.run([sys.executable, str(ROOT / 'tools' / 'playtest.py'), 'hoops', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'r4', 'free', '6'], capture_output=True, text=True, timeout=1500)
print(r.stdout[-6000:]); print(r.stderr[-3000:])
