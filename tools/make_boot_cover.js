// Makes the loading cover's picture (css/style.css "The loading cover"): Bop, the arcade's mascot, waving above the
// five bouncing balls. Run `node tools/make_boot_cover.js` after changing Bop (arcade/mascot.js) or the balls: it
// rewrites the three pictures in css/style.css (moving, Calm motion, reduced motion).
// (Dec 16, Keith live: polished menus + the loading cover; the visual plan's "Bop on the loading picture")
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const ctx = {}; ctx.window = ctx;          // (mascot.js says `window.Arcade = ...` and then plain `Arcade`)
vm.runInNewContext(fs.readFileSync(path.join(root, 'arcade/mascot.js'), 'utf8'), ctx);
const B = ctx.Arcade.mascot;
const nest = (s, x, y, w, h) => s.replace(/<svg\b([^>]*)>/, `<svg x="${x}" y="${y}" width="${w}" height="${h}" overflow="visible"$1>`);

// the five balls (each hops in turn, its shadow shrinks as it goes up)
const COLORS = ['#ff5fa2', '#ffd166', '#06d6a0', '#4cc9f0', '#9b5de5'];
let balls = '';
COLORS.forEach((c, i) => {
  const x = 50 + i * 40, begin = '-' + ((4 - i) * 0.13).toFixed(2) + 's';
  balls += `<ellipse cx="${x}" cy="112" rx="13" ry="4.5" fill="#000" opacity=".3"><animate attributeName="rx" values="13;7;13" dur="1.1s" begin="${begin}" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".4 0 .6 1;.4 0 .6 1"/></ellipse>` +
    `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -44;0 0" dur="1.1s" begin="${begin}" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".33 0 .67 1;.33 0 .67 1"/>` +
    `<circle cx="${x}" cy="90" r="15" fill="${c}" stroke="#2b2b2b" stroke-width="5"/><ellipse cx="${x - 5}" cy="84" rx="5" ry="3.5" fill="#fff" opacity=".85"/></g>`;
});

// Bop (his 200 x 220 grid): arms behind the body, the left one waves, then the body, then a blink now and then
const armL = `<g transform="rotate(25 34 128)"><animateTransform attributeName="transform" type="rotate" values="25 34 128;55 34 128;25 34 128" dur="0.9s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".4 0 .6 1;.4 0 .6 1"/>` +
  nest(B.armL, -38, 108, 80, 40) + '</g>';
const armR = `<g transform="rotate(35 166 128)">` + nest(B.armR, 158, 108, 80, 40) + '</g>';
const lids = `<g opacity="0"><animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;.9;.92;.97;1" dur="3.2s" repeatCount="indefinite"/>` + nest(B.lids, 0, 0, 200, 220) + '</g>';
const bop = `<g transform="translate(78 4) scale(.52)"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -10;0 0" dur="1.1s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".4 0 .6 1;.4 0 .6 1"/>` +
  armL + armR + nest(B.body, 0, 0, 200, 220) + lids + '</g></g>';

const moving = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 250">${bop}<g transform="translate(0 124)">${balls}</g></svg>`;
const still = moving.replace(/<animate(Transform)?\b[^>]*\/>/g, '');
// as a CSS url(): single quotes inside, and the few characters a data: URL can't hold as they are
const url = (s) => 'url("data:image/svg+xml,' + s.replace(/"/g, "'").replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E') + '")';

const cssPath = path.join(root, 'css/style.css');
let css = fs.readFileSync(cssPath, 'utf8');
const a = css.indexOf('html.ar-boot::after {'), b = css.indexOf('html.ar-calm.ar-boot::after');
const end = css.indexOf('\n', b);
if (a < 0 || b < 0) throw new Error('the loading cover block was not found in css/style.css');
let block = css.slice(a, end);
let n = 0;
block = block.replace(/url\("data:image\/svg\+xml,[^"]*"\)/g, () => (n++ === 0 ? url(moving) : url(still)));
if (n !== 3) throw new Error('expected 3 pictures in the loading cover block, found ' + n);
css = css.slice(0, a) + block + css.slice(end);
fs.writeFileSync(cssPath, css);
console.log('loading cover pictures written:', url(moving).length, 'and', url(still).length, 'characters');
