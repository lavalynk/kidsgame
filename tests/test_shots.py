import subprocess, sys, json, pathlib
for who in ('big', 'little'):
    r = subprocess.run([sys.executable, 'tools/playtest.py', 'ski', '3', who], capture_output=True, text=True, timeout=1500)
    print(r.stdout[-6000:]); print(r.stderr[-2000:])
