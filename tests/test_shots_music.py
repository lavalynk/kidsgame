"""Scratch (music helper): before/after clips of a few songs, old home-made vs real recorded instruments."""
import subprocess, sys, os, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
songs = ['arcade-1', 'jungle-2', 'fishing-1', 'maze-1', 'coloring-1', 'rc-2']
env = dict(os.environ, SECS='25', BODY='1')
subprocess.run([sys.executable, str(ROOT / 'tools' / 'listen_music.py'), 'new'] + songs, env=env, check=True)
subprocess.run([sys.executable, str(ROOT / 'tools' / 'listen_music.py'), 'old'] + songs, env=dict(env, OLD='1'), check=True)
