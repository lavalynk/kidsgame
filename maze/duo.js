// ---------- Maze for two (Dec 13, 20-point plan #16) ----------
// Two kids, one tablet. The screen splits in two: each half has the SAME maze,
// each child has their own friend, and both race to their treat at once (every
// finger works by itself, so both can drag at the same time).
//  * Tablet held upright: one maze at the top, one at the bottom. The top one is
//    turned round, so the child sitting across the table sees it the right way up.
//  * Held sideways: the two mazes side by side (two kids sitting next to each other).
//  * The first one there gets the gold cup "1", the other keeps going (with a
//    little sparkle help) and gets the silver "2" when they get there: nobody loses.
//    Then the big arrow in the middle = a new maze for both.
//  * Gems in the same spots in both mazes: each child collects their own.
//  * No doors, bridges, dark caves or hopping treats: just a fair, simple race.
//  * On a computer: W A S D move player 1, the arrow keys move player 2.
// This file is loaded after maze.js and borrows its maze maker (makeMaze), its friends
// (FRIENDS, unlocked()), shapes, themes, sounds and drawings.
// The friend picker is a canvas menu (screen `maze-two`: tiles `p0-<friend>` / `p1-<friend>`,
// footer `back` + `go`), opened by the map's `two` button.
// Saved: saved.two = [friend 1, friend 2], saved.duo = races finished.
(function () {
  'use strict';
  const COLORS = ['#3a86ff', '#f15bb5'];          // player 1 blue, player 2 pink (the rims, badges, picker cards)
  const SOFT = ['#d8e7ff', '#ffe0f1'];
  // two friends side by side (the map's button)
  const ICON = `<svg viewBox="0 0 48 48"><rect x="3" y="9" width="20" height="30" rx="6" fill="${SOFT[0]}" stroke="#2b2b2b" stroke-width="3"/>`
    + `<rect x="25" y="9" width="20" height="30" rx="6" fill="${SOFT[1]}" stroke="#2b2b2b" stroke-width="3"/>`
    + `<circle cx="13" cy="24" r="6" fill="${COLORS[0]}" stroke="#2b2b2b" stroke-width="2.5"/><circle cx="35" cy="24" r="6" fill="${COLORS[1]}" stroke="#2b2b2b" stroke-width="2.5"/>`
    + `<circle cx="11" cy="23" r="1.4" fill="#2b2b2b"/><circle cx="15" cy="23" r="1.4" fill="#2b2b2b"/><circle cx="33" cy="23" r="1.4" fill="#2b2b2b"/><circle cx="37" cy="23" r="1.4" fill="#2b2b2b"/></svg>`;
  const BACK_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M30 8 L14 24 L30 40" fill="none" stroke="#2b2b2b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const AGAIN_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 8 L34 24 L18 40" fill="none" stroke="#2b2b2b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const PLAY_ICON = `<svg viewBox="0 0 48 48"><path d="M16 9 L38 24 L16 39 Z" fill="#fff" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/></svg>`;
  // the prizes: a gold cup with a 1, a silver medal with a 2 (numbers are fine for little ones)
  const CUP = (n) => {
    const c = n === 1 ? '#ffc93c' : '#c9d6df', d = n === 1 ? '#e0a400' : '#9fb0bd';
    return `<svg viewBox="0 0 100 100"><path d="M24 14 H76 V34 C76 52 64 62 50 62 C36 62 24 52 24 34 Z" fill="${c}" stroke="#2b2b2b" stroke-width="5" stroke-linejoin="round"/>`
      + `<path d="M24 20 H12 C12 36 18 42 27 44 M76 20 H88 C88 36 82 42 73 44" fill="none" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round"/>`
      + `<rect x="42" y="60" width="16" height="14" fill="${d}" stroke="#2b2b2b" stroke-width="4"/><rect x="28" y="74" width="44" height="14" rx="4" fill="${c}" stroke="#2b2b2b" stroke-width="5"/>`
      + `<path d="M32 22 Q34 40 44 48" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.7"/>`
      + `<text x="50" y="46" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="28" fill="#2b2b2b">${n}</text></svg>`;
  };

  let duo = null;   // the race on the screen: { N, cell, open, start, goal, shape, theme, gemSpots, players: [p0, p1], finished }
  const box = document.createElement('div');
  box.id = 'duo';
  box.innerHTML = `
    <div class="duo-half" id="duo0"><svg viewBox="-4 -4 108 108" aria-label="Maze, player 1"></svg><div class="duo-badge"></div></div>
    <div class="duo-mid">
      <button class="round-btn" id="duoBack" aria-label="Back to the map">${BACK_ICON}</button>
      <button class="round-btn" id="duoAgain" aria-label="A new maze for both">${AGAIN_ICON}</button>
    </div>
    <div class="duo-half" id="duo1"><svg viewBox="-4 -4 108 108" aria-label="Maze, player 2"></svg><div class="duo-badge"></div></div>`;
  document.body.appendChild(box);
  const upright = () => innerHeight > innerWidth;

  // ---- the friend picker: two colored cards, each with the friends to pick ----
  function friendsFor() { return unlocked(); }
  function chosen() {
    const list = friendsFor(), ids = list.map(f => f.id);
    const two = Array.isArray(saved.two) ? saved.two.slice(0, 2) : [];
    if (!ids.includes(two[0])) two[0] = ids.includes(saved.buddy) ? saved.buddy : ids[0];
    if (!ids.includes(two[1])) two[1] = ids.find(id => id !== two[0]) || ids[0];
    return two;
  }
  // a little tablet with the player's half colored in (upright: top / bottom; sideways: left / right)
  function seatPic(i, f) {
    const up = upright();
    const half = up ? `<rect x="22" y="${i ? 60 : 10}" width="56" height="50" rx="4" fill="${COLORS[i]}"/>`
                    : `<rect x="${i ? 60 : 10}" y="22" width="50" height="56" rx="4" fill="${COLORS[i]}"/>`;
    const frame = up ? `<rect x="16" y="4" width="68" height="112" rx="12" fill="#fff" stroke="#2b2b2b" stroke-width="5"/>`
                     : `<rect x="4" y="16" width="112" height="68" rx="12" fill="#fff" stroke="#2b2b2b" stroke-width="5"/>`;
    const fx = up ? 50 : (i ? 85 : 35), fy = up ? (i ? 85 : 35) : 50;
    const turn = up && !i ? ` rotate(180 50 50)` : '';   // (the top player's friend is upside down, like on the tablet)
    return `<svg viewBox="0 0 120 120">${frame}${half}<g transform="translate(${fx - 20} ${fy - 20}) scale(0.4)${turn}">${f.hero}</g></svg>`;
  }
  function picker() {
    if (!CM) { begin(); return; }
    clearTimeout(idleTimer);
    const two = chosen();
    const col = (i) => ({ w: 380, rows: [
      { t: 'pics', items: [{ svg: seatPic(i, FRIENDS.find(f => f.id === two[i])) }], size: 140 },
      { t: 'tiles', bg: SOFT[i], items: friendsFor().map(f => ({ pic: buddyPic(f, true), fill: true, attr: `p${i}-${f.id}`,
        say: (i ? 'Player 2: ' : 'Player 1: ') + f.id, picked: two[i] === f.id,
        onTap: () => { two[i] = f.id; saved.two = two; persist(); friendCall(f); picker(); } })), w: 84, h: 84, gap: 8 },
    ] });
    CM.open({
      id: 'maze-two',
      rows: [{ t: 'cols', cols: [col(0), col(1)], gap: 20 }],
      footer: { t: 'buttons', items: [
        { icon: BACK, label: '', color: 'big', attr: 'back', minW: 110, onTap: openMap },
        { icon: PLAY_ICON, label: '', color: 'big', attr: 'go', say: 'Race!', minW: 150, onTap: () => { CM.close(); begin(); } },
      ] },
      onKey: (code) => { if (code === 'Escape') openMap(); else if (code === 'Enter' || code === 'Space') { CM.close(); begin(); } },
    });
  }

  // ---- a new race: one maze, drawn twice ----
  function newRace() {
    // a bit bigger than the first one-player mazes (a race should last a little while); only the
    // roomy shapes (a star or a diamond leaves too few paths at these sizes); a too-short way = try again
    const sizes = { easy: 7, normal: 8, challenge: 9 };
    N = LITTLE ? 6 : (sizes[saved.diff] || 7);
    cell = 100 / N;
    const roomy = SHAPES.filter(s => s.name !== 'star' && s.name !== 'diamond');
    let shape;
    noBridges = true;
    for (let t = 0; t < 12; t++) {
      shape = roomy[Math.floor(Math.random() * roomy.length)];
      makeMaze(shape);
      if (route(start, goal).length >= N * 1.6) break;
    }
    noBridges = false;
    // gems: dead ends first (not the start or the treat); both mazes get the same ones
    const spots = Object.keys(open).filter(k => k !== start && k !== goal);
    const ends = shuffle(spots.filter(k => open[k].length === 1)), rest = shuffle(spots.filter(k => open[k].length !== 1));
    const gemSpots = ends.concat(rest).slice(0, LITTLE ? 1 : 2);
    const theme = THEMES[Math.floor(Math.random() * 4)];   // (garden, sea, space, candy: never the dark cave)
    const two = chosen();
    duo = { N, cell, open, start, goal, shape, theme, gemSpots, finished: 0,
      players: [0, 1].map(i => makePlayer(i, FRIENDS.find(f => f.id === two[i]))) };
    document.body.style.background = theme.page;
    box.style.background = theme.page;
    box.classList.remove('both');
    duo.players.forEach(drawPlayer);
    layout();
    duo.players.forEach(resetIdleP);
  }
  function makePlayer(i, f) {
    const half = document.getElementById('duo' + i);
    const p = { i, f, half, svg: half.querySelector('svg'), badge: half.querySelector('.duo-badge'), trail: null, won: false,
      place: 0, drag: null, idle: null, hintEl: null, gems: [], moves: 0 };
    p.badge.innerHTML = ''; p.badge.classList.remove('show');
    return p;
  }
  const ns = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const a in attrs) e.setAttribute(a, attrs[a]);
    parent.appendChild(e);
    return e;
  };
  function spriteIn(parent, cls, art, k, size) {
    const g = ns('g', { class: cls }, parent);
    const anim = ns('g', { class: 'anim' }, g);
    const s = cell * size;
    ns('g', { transform: `translate(${-s / 2} ${-s / 2}) scale(${s / 100})` }, anim).innerHTML = art;
    place(g, k);
    return g;
  }
  function drawPlayer(p) {
    p.svg.innerHTML = '';
    p.world = ns('g', {}, p.svg);    // everything goes in here; the top player's is turned round (layout())
    const w = p.world;
    ns('path', { d: duo.shape.d, class: 'shape', fill: duo.shape.color }, w);
    let d = '';
    for (const k in duo.open) {
      const [x1, y1] = center(k);
      d += `M${x1} ${y1} L${x1 + 0.01} ${y1} `;
      for (const n of duo.open[k]) if (k < n) { const [x2, y2] = center(n); d += `M${x1} ${y1} L${x2} ${y2} `; }
    }
    ns('path', { d, class: 'path-out', 'stroke-width': cell * 0.78 }, w);
    ns('path', { d, class: 'path-in', 'stroke-width': cell * 0.62, style: 'stroke:' + duo.theme.path }, w);
    p.trailEl = ns('polyline', { class: 'trail', stroke: p.f.trail, 'stroke-width': cell * 0.26 }, w);
    p.gems = duo.gemSpots.map(k => { const el = spriteIn(w, 'd-gem bob', GEM_ART, k, 0.6); return { k, got: false, el }; });
    p.goalEl = spriteIn(w, 'd-goal', p.f.goal, duo.goal, 1.05);
    p.heroEl = spriteIn(w, 'd-hero wiggle-me', p.f.hero, duo.start, 1.05);
    p.trail = [duo.start];
    p.trailEl.setAttribute('points', center(duo.start).join(','));
  }
  // upright: top + bottom, the top maze turned round; sideways: left + right
  function layout() {
    if (!duo) return;
    const up = upright();
    box.classList.toggle('up', up);
    duo.players.forEach(p => { p.flip = up && p.i === 0; p.world.setAttribute('transform', p.flip ? 'rotate(180 50 50)' : ''); });
    duo.players.forEach(p => p.badge.classList.toggle('flip', p.flip));
  }
  addEventListener('resize', layout);

  // ---- fingers: each half listens to its own fingers, so both kids drag at once ----
  function pointIn(p, e) {
    const pt = p.svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(p.world.getScreenCTM().inverse());
  }
  const cellAt = (pt) => { const k = key(Math.floor(pt.x / duo.cell), Math.floor(pt.y / duo.cell)); return duo.open[k] ? k : null; };
  [0, 1].forEach(i => {
    const svgEl = document.querySelector(`#duo${i} svg`);
    const P = () => duo && duo.players[i];
    svgEl.addEventListener('pointerdown', (e) => {
      const p = P(); if (!p || p.won || p.drag) return;
      const pt = pointIn(p, e), k = cellAt(pt), here = s0(p.trail);
      if (k && (k === here || duo.open[here].includes(k))) {
        p.drag = { id: e.pointerId, last: pt };
        try { svgEl.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
        stepP(p, k);
      }
    });
    svgEl.addEventListener('pointermove', (e) => {
      const p = P(); if (!p || !p.drag || p.drag.id !== e.pointerId || p.won) return;
      const pt = pointIn(p, e), last = p.drag.last;
      const n = Math.max(1, Math.ceil(Math.hypot(pt.x - last.x, pt.y - last.y) / (duo.cell / 4)));
      for (let s = 1; s <= n && !p.won; s++) {
        const k = cellAt({ x: last.x + (pt.x - last.x) * s / n, y: last.y + (pt.y - last.y) * s / n });
        if (k) stepP(p, k);
      }
      if (p.drag) p.drag.last = pt;   // (arriving lets go of the finger)
    });
    const up = (e) => { const p = P(); if (p && p.drag && p.drag.id === e.pointerId) p.drag = null; };
    svgEl.addEventListener('pointerup', up);
    svgEl.addEventListener('pointercancel', up);
  });

  // one step toward cell k (a neighbor, or round a corner when the finger cuts across it)
  function stepP(p, k) {
    const here = s0(p.trail), open = duo.open;
    if (k === here || p.won) return;
    let steps = null;
    if (open[here].includes(k)) steps = [k];
    else {
      const [x1, y1] = unkey(here), [x2, y2] = unkey(k);
      if (Math.abs(x1 - x2) === 1 && Math.abs(y1 - y2) === 1) {
        const corner = open[here].find(c => open[c].includes(k));
        if (corner) steps = [corner, k];
      }
    }
    if (!steps) return;
    p.heroEl.classList.remove('wiggle-me');
    for (const c of steps) {
      if (p.trail.length > 1 && p.trail[p.trail.length - 2] === c) p.trail.pop(); else p.trail.push(c);
      p.moves++;
      tone((p.i ? 520 : 400) + (p.trail.length % 12) * 30, 0, 0.08, 0.035);   // (each player ticks in their own voice)
      for (const gm of p.gems) if (gm.k === c && !gm.got) {
        gm.got = true; gm.el.remove();
        tone(1175, 0, 0.12, 0.1); tone(1568, 0.08, 0.2, 0.1);
        burst(p, c, 6, 9, ['#4cc9f0']);
      }
    }
    place(p.heroEl, s0(p.trail));
    p.trailEl.setAttribute('points', p.trail.map(c => center(c).join(',')).join(' '));
    if (p.hintEl) { p.hintEl.remove(); p.hintEl = null; }
    resetIdleP(p);
    if (s0(p.trail) === duo.goal) arrive(p);
  }
  function burst(p, k, n, dist, colors) {
    const [x, y] = center(k);
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 2 * i / n, r = dist * (0.8 + Math.random() * 0.5);
      const sp = ns('path', { d: starPath(x, y, n > 8 ? 4 : 2.5, n > 8 ? 2 : 1.2), class: 'burst', fill: colors[i % colors.length], stroke: INK, 'stroke-width': 0.5 }, p.world);
      sp.style.setProperty('--dx', (Math.cos(a) * r).toFixed(1) + 'px');
      sp.style.setProperty('--dy', (Math.sin(a) * r).toFixed(1) + 'px');
    }
  }

  // ---- getting there ----
  function arrive(p) {
    p.won = true; p.drag = null;
    p.place = ++duo.finished;
    clearTimeout(p.idle);
    p.heroEl.classList.add('happy');
    burst(p, duo.goal, 14, 30, ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5', '#f15bb5']);
    if (p.place === 1) { jingle(); friendCall(p.f, 0.65); } else { [659, 784, 988].forEach((f, i) => tone(f, i * 0.12, 0.3)); friendCall(p.f, 0.45); }
    const gems = p.gems.filter(g => g.got).length;
    p.badge.innerHTML = CUP(p.place) + (gems ? '<div class="duo-gems">' + ('<svg viewBox="0 0 100 100">' + GEM_ART + '</svg>').repeat(gems) + '</div>' : '');
    p.badge.classList.add('show');
    const other = duo.players[1 - p.i];
    if (!other.won) resetIdleP(other, 3000);   // the other child gets a little sparkle help sooner
    if (duo.finished === 2) bothDone();
  }
  function bothDone() {
    saved.duo = (saved.duo || 0) + 1;
    persist();
    if (window.Arcade && Arcade.daily) Arcade.daily.report('maze', { win: true, stars: 1 });
    setTimeout(() => { if (duo && duo.finished === 2) box.classList.add('both'); }, 700);   // the big arrow pulses: again!
  }

  // stuck? the next few steps sparkle (sooner for little kids, and once the other one is there)
  function resetIdleP(p, ms) {
    clearTimeout(p.idle);
    if (!duo || p.won) return;
    p.idle = setTimeout(() => {
      if (!duo || p.won || (CM && CM.isOpen)) return;
      const r = route(s0(p.trail), duo.goal);
      if (!r || !r.length) return;
      if (p.hintEl) p.hintEl.remove();
      p.hintEl = ns('polyline', { class: 'hint', points: [s0(p.trail), ...r.slice(0, 3)].map(k => center(k).join(',')).join(' '), 'stroke-width': cell * 0.14 }, p.world);
      p.world.insertBefore(p.hintEl, p.goalEl);
      const mine = p.hintEl;
      setTimeout(() => { if (mine.isConnected) mine.remove(); }, 3500);
      resetIdleP(p, 4000);
    }, ms || IDLE_MS);
  }

  // ---- on + off ----
  function begin() {
    clearTimeout(idleTimer); clearTimeout(resetIdle.again);
    if (hintEl) { hintEl.remove(); hintEl = null; }
    nextBtn.classList.remove('show'); winStars.classList.remove('show');
    document.body.classList.add('duo');
    newRace();
  }
  function stop() {
    if (duo) duo.players.forEach(p => clearTimeout(p.idle));
    duo = null;
    document.body.classList.remove('duo');
    newMaze();    // (the one-player maze is made fresh: the race borrowed its maze maker)
  }
  document.getElementById('duoBack').addEventListener('click', () => { stop(); openMap(); });
  document.getElementById('duoAgain').addEventListener('click', () => { tone(660, 0, 0.1, 0.05); newRace(); });

  // keys on a computer: W A S D = player 1, arrows = player 2 (in screen directions, also for the turned-round maze)
  addEventListener('keydown', (e) => {
    if (!duo || (CM && CM.isOpen)) return;
    if ((e.key === 'Enter' || e.key === ' ') && duo.finished === 2) { e.preventDefault(); newRace(); return; }
    if (e.key === 'Escape') { stop(); setTimeout(openMap, 0); return; }   // (later: the map's own Escape must not see this key)
    const K = { w: [0, 0, -1], a: [0, -1, 0], s: [0, 0, 1], d: [0, 1, 0],
      ArrowUp: [1, 0, -1], ArrowLeft: [1, -1, 0], ArrowDown: [1, 0, 1], ArrowRight: [1, 1, 0] }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!K) return;
    e.preventDefault();
    const p = duo.players[K[0]];
    if (p.won) return;
    const s = p.flip ? -1 : 1, [x, y] = unkey(s0(p.trail)), k = key(x + K[1] * s, y + K[2] * s);
    if (duo.open[s0(p.trail)].includes(k)) stepP(p, k);
  });

  window.MazeDuo = { ICON, picker, start: begin, stop, on: () => !!duo };
  // test hooks (tests/test_maze_duo.py): the race, a player's way to the treat, where a cell is on the screen
  window.__mazeDuo = {
    state: () => duo && { N: duo.N, start: duo.start, goal: duo.goal, gems: duo.gemSpots, finished: duo.finished, shape: duo.shape.name,
      theme: duo.theme.name, upright: upright(), both: box.classList.contains('both'), saved: saved.duo || 0, two: chosen(),
      players: duo.players.map(p => ({ friend: p.f.id, here: s0(p.trail), won: p.won, place: p.place, flip: !!p.flip,
        gems: p.gems.filter(g => g.got).length, moves: p.moves, hint: !!(p.hintEl && p.hintEl.isConnected), badge: p.badge.classList.contains('show') })) },
    route: (i) => { const h = s0(duo.players[i].trail); return [h, ...(route(h, duo.goal) || [])]; },
    spot: (i, k) => { const p = duo.players[i], [x, y] = center(k), pt = p.svg.createSVGPoint(); pt.x = x; pt.y = y;
      const s = pt.matrixTransform(p.world.getScreenCTM()); return [s.x, s.y]; },
    step: (i, k) => stepP(duo.players[i], k),
  };
})();
