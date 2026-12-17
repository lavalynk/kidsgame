"""Scratch (speed helper, Dec 17): frame times of every game on a pretend slow tablet (tools/frametime.py --slow 4). Not a real test."""
import subprocess, sys, pathlib
here = pathlib.Path(__file__).resolve().parent.parent
r = subprocess.run([sys.executable, str(here / 'tools' / 'frametime.py'), '--slow', '4', '--size', '1024x768'])
print((here / 'tests' / 'out' / 'frametime.json').read_text() if (here / 'tests' / 'out' / 'frametime.json').exists() else 'no json')
sys.exit(r.returncode)
