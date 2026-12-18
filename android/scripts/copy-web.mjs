// Copies the arcade's web files (the same files GitHub Pages serves) into android/www,
// which Capacitor then puts inside the Android app. Everything is bundled, so the app
// works with no internet from the very first open (only "play with friends" needs it).
//
// Run from the android/ folder:  node scripts/copy-web.mjs   (npm run sync does this too)
//
// Left out on purpose:
//  * notes, tests, tools, the switchboard server, this android/ folder, GitHub settings
//  * sw.js, the service worker. In the app every file is already on the phone, so the
//    worker's saved copy would only be a second, older copy that can outlive an app
//    update. Without sw.js the arcade's own code skips offline mode quietly
//    (arcade/shared.js: register(...).catch(() => {})), exactly as on a browser without it.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ANDROID = resolve(HERE, '..');
const ROOT = resolve(ANDROID, '..');
const OUT = join(ANDROID, 'www');

const SKIP_TOP = new Set(['.git', '.github', 'android', 'docs', 'tests', 'tools', 'server', 'node_modules', 'sw.js']);
const SKIP_NAMES = new Set(['__pycache__', '.DS_Store', '.gitignore', '.nojekyll', 'CLAUDE.md']);
const SKIP_EXT = ['.md', '.py', '.pyc'];

function keep(src) {
  const rel = relative(ROOT, src);
  if (rel === '') return true;
  const parts = rel.split(sep);
  if (SKIP_TOP.has(parts[0])) return false;
  const name = parts[parts.length - 1];
  if (SKIP_NAMES.has(name)) return false;
  if (statSync(src).isFile() && SKIP_EXT.some(e => name.endsWith(e))) return false;
  return true;
}

if (!existsSync(join(ROOT, 'index.html'))) {
  console.error('copy-web: could not find the arcade (index.html) at ' + ROOT);
  process.exit(1);
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const name of readdirSync(ROOT)) {
  const src = join(ROOT, name);
  if (!keep(src)) continue;
  cpSync(src, join(OUT, name), { recursive: true, filter: keep });
}
// A small marker the web code can look for later if it ever wants to know it runs in the app.
writeFileSync(join(OUT, 'android-app.json'), JSON.stringify({ app: 'Kids Arcade', builtAt: new Date().toISOString() }) + '\n');

let files = 0, bytes = 0;
(function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n), s = statSync(p);
    if (s.isDirectory()) walk(p); else { files++; bytes += s.size; }
  }
})(OUT);
const games = readdirSync(OUT).filter(n => existsSync(join(OUT, n, 'index.html')));
console.log(`copy-web: ${files} files, ${(bytes / 1048576).toFixed(1)} MB, ${games.length} pages (${games.join(', ')})`);
