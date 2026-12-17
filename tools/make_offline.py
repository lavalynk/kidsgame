"""Write the offline file list + a new version into sw.js (run by bump_version.py).

Every file a game needs goes in the list: the pages, their scripts and styles,
the font and the app icons. Dev-only folders (art, tools, tests, server) are left out.

(Dec 17, speed helper) Each file is listed with a fingerprint of what's in it (the start of its SHA-256). When a new
version comes out, the service worker keeps every file whose fingerprint didn't change (it copies it over from the
old saved copy) and downloads only the files that did change. It also checks the fingerprint of everything it
downloads, so a half-updated GitHub Pages can never leave a mix of old and new files on a tablet.
"""
import glob, hashlib, os, re, sys, time
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
SKIP = ('art/', 'tools/', 'tests/', 'server/', 'node_modules/', 'docs/')
files = ['./', 'index.html', 'manifest.webmanifest']
for pat in ['*/index.html', '*/*.js', '*/*.css', 'css/*.css', 'arcade/fonts/*', 'icons/*.png']:
    for f in sorted(glob.glob(pat)):
        f = f.replace(os.sep, '/')
        if f.startswith(SKIP) or f == 'coloring/traced.js' or f in files: continue
        files.append(f)

def fingerprint(f):
    return hashlib.sha256(open('index.html' if f == './' else f, 'rb').read()).hexdigest()[:16]

# the version = the ?v= that bump_version.py put on the script links (the service worker saves scripts under that name)
version = sys.argv[1] if len(sys.argv) > 1 else time.strftime('%Y%m%d%H%M')
block = "// ---- generated: start ----\nconst VERSION = '%s';\nconst FILES = [\n%s\n];\n// ---- generated: end ----" % (
    version, ',\n'.join("  ['%s', '%s']" % (f, fingerprint(f)) for f in files))
s = open('sw.js').read()
s = re.sub(r'// ---- generated: start ----.*?// ---- generated: end ----', lambda m: block, s, flags=re.S)
open('sw.js', 'w').write(s)
print('sw.js: %d files, version %s' % (len(files), version))
