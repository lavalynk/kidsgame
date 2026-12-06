"""Make the SMALL three.js file (arcade/three.min.js) for Bowling Buddies (Dec 6, 20-point plan #10).

three.js draws real 3D pictures with the device's graphics chip (WebGL). The full library is about 690 KB; the
bowling alley only needs a renderer, a camera, lights, a few shapes and two kinds of paint, so this bundles only
the parts listed in tools/three/entry.mjs into one plain script that makes `window.THREE`.
Only bowl/index.html loads it (tests/test_speed.py checks).

Run (needs Node + npm and the internet; only when updating the library):   python3 tools/make_three.py
"""
import pathlib, shutil, subprocess, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
THREE, ESBUILD = '0.170.0', '0.24.0'

with tempfile.TemporaryDirectory() as tmp:
    tmp = pathlib.Path(tmp)
    subprocess.run(['npm', 'init', '-y'], cwd=tmp, check=True, capture_output=True)
    subprocess.run(['npm', 'install', f'three@{THREE}', f'esbuild@{ESBUILD}'], cwd=tmp, check=True)
    shutil.copy(ROOT / 'tools' / 'three' / 'entry.mjs', tmp / 'entry.mjs')
    subprocess.run(['npx', 'esbuild', 'entry.mjs', '--bundle', '--minify', '--format=iife', '--global-name=THREE',
                    '--target=es2017', '--legal-comments=none', '--outfile=three.min.js'], cwd=tmp, check=True)
    shutil.copy(tmp / 'three.min.js', ROOT / 'arcade' / 'three.min.js')
    shutil.copy(tmp / 'node_modules' / 'three' / 'LICENSE', ROOT / 'arcade' / 'THREE-LICENSE')
    print('three.min.js', (ROOT / 'arcade' / 'three.min.js').stat().st_size // 1024, 'KB')
print('Done. Now run python3 tools/bump_version.py and the tests.')
