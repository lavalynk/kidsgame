import subprocess, sys
r = subprocess.run([sys.executable, 'tools/playtest.py', 'rc', 't3', 't5', 't8', 't9', 't10', '4', 'big'], capture_output=True, text=True, timeout=1500)
print(r.stdout[-6000:]); print(r.stderr[-1500:])
