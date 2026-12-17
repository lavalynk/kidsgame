"""Scratch (speed helper, Dec 17): runs tools/loadtime.py on GitHub and prints its RESULT| lines. Not a real test."""
import os, subprocess, sys, pathlib
here = pathlib.Path(__file__).resolve().parent.parent
args = os.environ.get('SPEED_ARGS', '').split()
sys.exit(subprocess.run([sys.executable, str(here / 'tools' / 'loadtime.py')] + args).returncode)
