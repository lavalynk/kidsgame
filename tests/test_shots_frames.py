"""Scratch (speed helper, Dec 17): where the slow games spend their time (tools/frameprofile.py). Not a real test."""
import subprocess, sys, pathlib
here = pathlib.Path(__file__).resolve().parent.parent
sys.exit(subprocess.run([sys.executable, str(here / 'tools' / 'frameprofile.py')]).returncode)
