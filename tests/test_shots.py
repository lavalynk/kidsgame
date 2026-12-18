import subprocess, sys
for game in ('rc', 'space', 'jungle'):
    try:
        r = subprocess.run([sys.executable, 'tools/playtest.py', game, '2'], capture_output=True, text=True, timeout=1500)
        print(r.stdout[-9000:]); print(r.stderr[-1500:])
    except subprocess.TimeoutExpired as e:
        print('TIMEOUT', game, (e.stdout or b'')[-6000:])
