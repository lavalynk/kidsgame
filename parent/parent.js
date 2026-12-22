// =====================================================================
// The Parent corner (Nov 16, plan points 9 + 10). A page for grown-ups:
//  * what each kid plays (minutes today, the last 7 days, which games)
//  * their stickers and trophies
//  * a time limit per day for each kid
//  * a bedtime for each kid (Nov 22): no play from then until 6 in the morning
//  * sound (for the device) and music (per kid)
//  * drawing quality (for older tablets)
//  * "Report a problem": opens an email, already filled in
//
// The door (Dec 17): the grown-up check (Arcade.parent.gate in arcade/parent.js:
// tap three numbers written as words) every time, unless it was passed in this
// tab in the last 10 minutes.
//
// Nothing here is sent anywhere. The numbers come from 'kidsArcade.parent'
// in this device's storage (see arcade/parent.js) and from each kid's saves.
// =====================================================================
(function () {
  'use strict';
  const P = Arcade.profiles, PA = Arcade.parent, esc = Arcade.escapeHTML;
  const main = document.getElementById('main');
  document.getElementById('home').innerHTML = Arcade.icons.home;

  // Where "Report a problem" emails go. Leave '' and the email opens with no address
  // filled in. (Keith: put your address between the quotes if you want it filled in.
  // It will be readable by anyone who looks at this file on GitHub.)
  const REPORT_EMAIL = '';

  const BREAK_HINT = 'After this much play in a row, a calm "Time for a break!" screen asks them to stretch and have a drink of water. Five minutes away from the arcade counts as the break; to keep playing sooner, a grown-up passes the number check.';
  // Drawing quality (Dec 22, visual plan Phase 6): see GFX in arcade/parent.js. Old "Always fast" = Medium, "Always sharp" = High.
  const GFX_CHOICES = [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']];
  const GFX_HINT = 'How sharp the action games are drawn. Automatic picks by itself and changes when a game runs slowly. Low and Medium draw fewer pixels and sparkles so older tablets and phones run smoothly. High is everything sharp. Ultra is extra sharp with more sparkles, for new, fast tablets only (it can make them warm).';
  const LIMITS = [0, 15, 30, 45, 60, 90, 120];       // minutes per day (0 = no limit)
  const BEDTIMES = [0, 1110, 1140, 1170, 1200, 1230, 1260];   // minutes after midnight: off, 6:30 pm ... 9 pm
  const bedName = (m) => m ? PA.clock(m) : 'No bedtime';
  const setBed = (id, m) => { const x = PA.load(); if (m) x.bed[id] = m; else delete x.bed[id]; delete x.late[id]; PA.save(x); };
  // what the page says about tonight
  function bedText(id) {
    const bed = +PA.load().bed[id] || 0, tonight = PA.bedtime(id);
    if (!bed) return '';
    return (PA.isBedtime(id) ? 'It is bedtime now (the games wait until ' + PA.clock(PA.WAKE) + ').' : 'Bedtime tonight: ' + PA.clock(tonight) + (tonight > bed ? ' (' + (tonight - bed) + ' minutes later than usual)' : '') + '.') +
      ' From then until ' + PA.clock(PA.WAKE) + ' a sleepy star says "Time for bed!" (its grown-ups button gives ' + PA.MORE_MIN + ' more minutes after a quick check).';
  }
  const GAME_NAMES = Object.assign({ hub: 'Picking a game', house: 'My House', stickers: 'Sticker Book', jukebox: 'Jukebox' },
    Object.fromEntries(Arcade.stickers.games.map(g => [g.id, g.name])));
  const GAME_COLORS = Object.fromEntries(Arcade.stickers.games.map(g => [g.id, g.color]));
  const mins = (sec) => Math.round(sec / 60);
  const nice = (sec) => { const m = mins(sec); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; };

  // the last 7 days as '2026-11-16' strings, oldest first (ending today)
  function lastDays(n) {
    const [y, m, d] = PA.today().split('-').map(Number), out = [];
    for (let k = n - 1; k >= 0; k--) {
      const t = new Date(y, m - 1, d - k);
      out.push(t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'));
    }
    return out;
  }
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayName = (str) => { const [y, m, d] = str.split('-').map(Number); return DAY_NAMES[new Date(y, m - 1, d).getDay()]; };

  // Look into another player's saves: switch to them, run fn, switch back.
  function asPlayer(id, fn) {
    const was = P.active().id;
    P.use(id);
    try { return fn(); } finally { P.use(was); }
  }

  // ---- one card per kid ----
  // everything we know about one kid (the HTML cards and the canvas page both use it)
  function kidInfo(p) {
    const d = PA.load(), days = lastDays(7), time = d.time[p.id] || {};
    const perDay = days.map(day => Object.values(time[day] || {}).reduce((s, v) => s + v, 0));
    const week = perDay.reduce((s, v) => s + v, 0), todaySec = perDay[6];
    // which games this week (the hub, house and sticker book count as screen time but aren't "games played")
    const perGame = {};
    for (const day of days) for (const [g, sec] of Object.entries(time[day] || {})) perGame[g] = (perGame[g] || 0) + sec;
    const games = Object.entries(perGame).filter(([g, sec]) => sec >= 30).sort((a, b) => b[1] - a[1]);
    const top = games.length ? games[0][1] : 1;
    const info = asPlayer(p.id, () => ({ stickers: Arcade.stickers.count(), trophies: Arcade.stickers.trophyCount(), s: Object.assign({}, Arcade.store.settings()) }));
    const maxDay = Math.max(60, ...perDay);
    return { d, days, perDay, week, todaySec, games, top, info, maxDay, lim: +d.limit[p.id] || 0 };
  }
  function kidCard(p, n) {
    const { d, days, perDay, week, todaySec, games, top, info, maxDay } = kidInfo(p);

    const card = Arcade.h('section', { class: 'card', 'data-kid': p.id });
    card.innerHTML =
      `<h2><span class="av">${P.avatar(p)}</span><span>${esc(p.name || 'Player ' + n)}<br><small>${P.little(p) ? 'Little kid (3-5): everything on Easy, extra help' : 'Big kid (6+)'}</small></span></h2>` +
      `<div class="facts">` +
        `<div class="fact"><b data-today>${nice(todaySec)}</b><span>today</span></div>` +
        `<div class="fact"><b data-week>${nice(week)}</b><span>last 7 days</span></div>` +
        `<div class="fact"><b data-stickers>${info.stickers} / ${Arcade.stickers.list.length}</b><span>stickers</span></div>` +
        `<div class="fact"><b data-trophies>${info.trophies}</b><span>trophies</span></div>` +
      `</div>` +
      `<div class="cols"><div><h3>Screen time, last 7 days</h3><div class="week">` +
        days.map((day, i) => `<div class="d${i === 6 ? ' today' : ''}"><b>${perDay[i] >= 30 ? mins(perDay[i]) : ''}</b><i style="height:${Math.round(perDay[i] / maxDay * 80)}%"></i>${i === 6 ? 'Today' : dayName(day)}</div>`).join('') +
        `</div><p class="hint">Minutes with the arcade open and on screen.</p></div>` +
      `<div><h3>What they played</h3>` +
        (games.length ? `<div class="games">` + games.map(([g, sec]) =>
          `<div class="g" data-game="${esc(g)}" style="--c:${GAME_COLORS[g] || '#c9c9d6'}"><span>${esc(GAME_NAMES[g] || g)}</span><i style="width:${Math.max(4, Math.round(sec / top * 100))}%"></i><span>${nice(sec)}</span></div>`).join('') + `</div>`
          : `<p class="none">Nothing yet. Play time is counted from now on.</p>`) +
      `</div></div>`;

    // time limit + music
    const row = Arcade.h('div', { class: 'row' });
    const lim = +d.limit[p.id] || 0;
    const sel = Arcade.h('select', { 'data-limit': p.id, 'aria-label': 'Time limit per day' },
      LIMITS.map(m => `<option value="${m}"${m === lim ? ' selected' : ''}>${m ? (m >= 60 ? (m / 60) + (m === 60 ? ' hour' : ' hours') : m + ' minutes') + ' a day' : 'No limit'}</option>`).join(''));
    sel.addEventListener('change', () => { const x = PA.load(); x.limit[p.id] = +sel.value; if (!+sel.value) delete x.extra[p.id]; PA.save(x); render(); });
    const l1 = Arcade.h('label', {}, 'Time limit '); l1.appendChild(sel); row.appendChild(l1);
    if (lim) {
      const left = Math.max(0, PA.allowed(p.id) * 60 - todaySec);
      row.appendChild(Arcade.h('span', { 'data-left': p.id }, left > 0 ? `${nice(left)} left today` : 'Used up for today'));
      const more = Arcade.h('button', { type: 'button', class: 'btn', 'data-more': p.id }, `+ ${PA.MORE_MIN} minutes today`);
      more.addEventListener('click', () => { PA.giveMore(p.id); render(); });
      row.appendChild(more);
    }
    // bedtime
    const bed = +d.bed[p.id] || 0;
    const bsel = Arcade.h('select', { 'data-bed': p.id, 'aria-label': 'Bedtime' },
      BEDTIMES.map(m => `<option value="${m}"${m === bed ? ' selected' : ''}>${bedName(m)}</option>`).join(''));
    bsel.addEventListener('change', () => { setBed(p.id, +bsel.value); render(); });
    const lb = Arcade.h('label', {}, 'Bedtime '); lb.appendChild(bsel); row.appendChild(lb);
    if (bed) {
      const late = Arcade.h('button', { type: 'button', class: 'btn', 'data-late': p.id }, `+ ${PA.MORE_MIN} minutes tonight`);
      late.addEventListener('click', () => { PA.stayUp(p.id); render(); });
      row.appendChild(late);
    }
    // break time (Dec 18)
    const bk = PA.breakMin(p.id);
    const ksel = Arcade.h('select', { 'data-break': p.id, 'aria-label': 'Break time' },
      PA.BREAKS.map(m => `<option value="${m}"${m === bk ? ' selected' : ''}>${m ? 'Every ' + m + ' minutes' : 'Off'}</option>`).join(''));
    ksel.addEventListener('change', () => { PA.setBreak(p.id, +ksel.value); render(); });
    const lk = Arcade.h('label', {}, 'Break time '); lk.appendChild(ksel); row.appendChild(lk);
    // this kid's music
    const mus = Arcade.h('button', { type: 'button', class: 'btn' + (info.s.musicOn !== false ? ' on' : ''), 'data-music': p.id }, info.s.musicOn !== false ? 'Music: on' : 'Music: off');
    mus.addEventListener('click', () => { asPlayer(p.id, () => { const s = Arcade.store.settings(); s.musicOn = s.musicOn === false; Arcade.store.save(); }); render(); });
    row.appendChild(mus);
    const vol = Arcade.h('input', { type: 'range', min: 0, max: 1, step: 0.05, 'data-musicvol': p.id, 'aria-label': 'Music volume' });
    vol.value = info.s.music;
    vol.addEventListener('change', () => asPlayer(p.id, () => { Arcade.store.settings().music = +vol.value; Arcade.store.save(); }));
    const l2 = Arcade.h('label', {}, 'Music volume '); l2.appendChild(vol); row.appendChild(l2);
    card.appendChild(row);
    if (bed) card.appendChild(Arcade.h('p', { class: 'hint', 'data-bedtext': p.id }, bedText(p.id)));
    card.appendChild(Arcade.h('p', { class: 'hint' }, BREAK_HINT));
    if (lim) card.appendChild(Arcade.h('p', { class: 'hint' }, 'When the time is up, a sleepy moon says "All done for today!" and the games wait until tomorrow. Its grown-ups button gives ' + PA.MORE_MIN + ' more minutes after a quick check (tap the numbers it spells out).'));
    return card;
  }

  // ---- sound + graphics for the whole device ----
  // =====================================================================
  // Backup (Dec 18, launch build): "Save a backup" puts everything the arcade keeps on this device in one
  // file in the device's Downloads (kids-arcade-backup-YYYY-MM-DD.json, application/json); "Bring back a
  // backup" reads one back, after the grown-up check. Nothing is sent anywhere: the file is made and read
  // right here in the browser.
  //   in the file: every localStorage entry whose name starts with 'kids' (players, saves, stickers,
  //   trophies, coloring and maze saves, RC tracks, the Parent corner's settings and play time), except
  //   the test notes and the developer's switchboard address; and the coloring book's pictures from the
  //   browser's big storage (IndexedDB 'keyval-store' / 'keyval', names starting 'gallery:', coloring/gallery.js).
  //   Bringing one back: the file is checked first (a wrong or newer file changes nothing); the pictures go
  //   in with one IndexedDB transaction (all or nothing); then the saves are swapped. If anything fails on
  //   the way, what was here before is put back. Then the page starts again with the backup's saves.
  // =====================================================================
  const BACKUP_APP = 'kids-arcade-backup', BACKUP_VERSION = 1, BACKUP_MAX = 200 * 1024 * 1024;
  const BACKUP_SKIP = /^kidsArcade\.(test|server$|parentOK$|restored$)/;
  const BACKUP_JSON = /^(kidsArcade\.v1|kidsColoring\.v1|kidsMaze\.v1)(\.p\d+)?$|^kidsArcade\.(profiles|parent|sound)$/;
  // "The backup came back": after a restore the page starts again with '#restored' on its address AND the time in
  // sessionStorage (Dec 18, QA: once in a while the page started without the note). Either one shows the message on the
  // Device tab; the sessionStorage note stays for a minute, so a page that happens to start twice still shows it.
  const RESTORED_KEY = 'kidsArcade.restored', RESTORED_MS = 60 * 1000;
  let backupMsg = '';
  (function () {
    let t = 0;
    try { t = +sessionStorage.getItem(RESTORED_KEY) || 0; } catch (e) { t = 0; }
    const fresh = t > 0 && Date.now() - t < RESTORED_MS;
    if (!fresh && t) try { sessionStorage.removeItem(RESTORED_KEY); } catch (e) { /* fine */ }
    if (fresh || location.hash === '#restored') backupMsg = 'The backup is back. Everything from it is on this device now.';
    if (location.hash === '#restored') try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* fine */ }
  })();
  let restoring = false;
  const backupOK = (k) => typeof k === 'string' && k.startsWith('kids') && !BACKUP_SKIP.test(k);
  function backupKeys() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (backupOK(k)) out.push(k); }
    return out.sort();
  }
  // the coloring pictures' database (made the way idb-keyval makes it, if it isn't there yet)
  function picsDB() {
    return new Promise((ok, no) => {
      if (!window.indexedDB) { ok(null); return; }
      let r;
      try { r = indexedDB.open('keyval-store'); } catch (e) { ok(null); return; }
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('keyval')) r.result.createObjectStore('keyval'); };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error || new Error('pictures'));
      r.onblocked = () => no(new Error('pictures blocked'));
    });
  }
  function readPics() {
    return picsDB().then((db) => new Promise((ok, no) => {
      const out = {};
      if (!db) { ok(out); return; }
      try {
        const tx = db.transaction('keyval', 'readonly'), req = tx.objectStore('keyval').openCursor();
        req.onsuccess = () => { const c = req.result; if (!c) return; if (typeof c.key === 'string' && c.key.startsWith('gallery:')) out[c.key] = c.value; c.continue(); };
        tx.oncomplete = () => { db.close(); ok(out); };
        tx.onerror = tx.onabort = () => { db.close(); no(tx.error || new Error('pictures')); };
      } catch (e) { db.close(); no(e); }
    }));
  }
  // all the 'gallery:' pictures become exactly `pics` (one transaction: all of it happens, or none of it)
  function writePics(pics) {
    return picsDB().then((db) => new Promise((ok, no) => {
      if (!db) { if (Object.keys(pics).length) no(new Error('no big storage here')); else ok(); return; }
      try {
        const tx = db.transaction('keyval', 'readwrite'), st = tx.objectStore('keyval'), req = st.openCursor();
        req.onsuccess = () => {
          const c = req.result;
          if (c) { if (typeof c.key === 'string' && c.key.startsWith('gallery:')) c.delete(); c.continue(); return; }
          for (const k of Object.keys(pics)) st.put(pics[k], k);
        };
        tx.oncomplete = () => { db.close(); ok(); };
        tx.onerror = tx.onabort = () => { db.close(); no(tx.error || new Error('pictures')); };
      } catch (e) { db.close(); no(e); }
    }));
  }
  function makeBackup() {
    const local = {};
    for (const k of backupKeys()) local[k] = localStorage.getItem(k);
    return readPics().catch(() => ({})).then((pictures) => ({ app: BACKUP_APP, version: BACKUP_VERSION, made: new Date().toISOString(), local, pictures }));
  }
  // is this text a backup we can bring back? -> { ok: true, data } or { ok: false, msg }
  function checkBackup(text) {
    const bad = { ok: false, msg: 'That file isn\'t an arcade backup. Nothing was changed.' };
    let d;
    try { d = JSON.parse(text); } catch (e) { return bad; }
    if (!d || typeof d !== 'object' || d.app !== BACKUP_APP) return bad;
    if (typeof d.version !== 'number' || d.version > BACKUP_VERSION) return { ok: false, msg: 'That backup comes from a newer arcade. Update the arcade on this device first. Nothing was changed.' };
    if (d.version < 1 || !d.local || typeof d.local !== 'object' || Array.isArray(d.local)) return bad;
    const keys = Object.keys(d.local);
    if (!keys.length) return { ok: false, msg: 'That backup is empty. Nothing was changed.' };
    for (const k of keys) {
      const v = d.local[k];
      if (!backupOK(k) || typeof v !== 'string') return bad;
      if (BACKUP_JSON.test(k)) { try { const o = JSON.parse(v); if (!o || typeof o !== 'object') return bad; } catch (e) { return bad; } }
    }
    const pics = d.pictures == null ? {} : d.pictures;
    if (typeof pics !== 'object' || Array.isArray(pics)) return bad;
    for (const k of Object.keys(pics)) if (!k.startsWith('gallery:') || !Array.isArray(pics[k])) return bad;
    return { ok: true, data: { local: d.local, pictures: pics, made: d.made } };
  }
  // swap this device's saves for the backup's; on any trouble put the old ones back (and say so)
  function restoreBackup(data) {
    const before = {};
    for (const k of backupKeys()) before[k] = localStorage.getItem(k);
    let oldPics = null;
    const putLocal = (from) => {
      for (const k of backupKeys()) localStorage.removeItem(k);
      for (const k of Object.keys(from)) localStorage.setItem(k, from[k]);
    };
    return readPics().then((p) => { oldPics = p; return writePics(data.pictures); }).then(() => {
      try { putLocal(data.local); } catch (e) {
        try { putLocal(before); } catch (e2) { /* tried */ }
        return writePics(oldPics).catch(() => {}).then(() => { throw e; });
      }
    });
  }
  function backupName() {
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    return `kids-arcade-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
  }
  function saveBackup() {
    backupMsg = 'Making the backup...'; render();
    return makeBackup().then((b) => {
      const name = backupName(), text = JSON.stringify(b);
      // the Android app (android/, Dec 18) saves it for us: straight into Downloads, and says when it's done
      if (window.ArcadeNativeFiles && ArcadeNativeFiles.saveText) {
        window.__arcadeFileSaved = (n, ok, where) => {
          backupMsg = ok ? 'Saved ' + n + ' in ' + (where || 'Downloads') + '. Keep it somewhere safe.' : 'Couldn\'t save the backup. Nothing was changed.';
          render();
        };
        let started = false;
        try { started = !!ArcadeNativeFiles.saveText(name, 'application/json', text); } catch (e) { started = false; }
        if (started) { backupMsg = 'Saving the backup...'; render(); return; }
      }
      const blob = new Blob([text], { type: 'application/json' });
      const href = URL.createObjectURL(blob);
      const a = Arcade.h('a', { href, download: name, style: 'display:none' });
      document.body.appendChild(a); a.click();
      setTimeout(() => a.remove(), 1500);              // (the Android app looks the name up on the link for a moment)
      setTimeout(() => URL.revokeObjectURL(href), 60000);
      backupMsg = 'Saved ' + name + ' in this device\'s downloads. Keep it somewhere safe.';
      render();
    }).catch(() => { backupMsg = 'Couldn\'t make the backup on this device. Nothing was changed.'; render(); });
  }
  function loadBackup() {
    const inp = Arcade.h('input', { type: 'file', accept: '.json,application/json', 'data-backup-file': '1', style: 'display:none' });
    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0];
      inp.remove();
      if (!f) return;
      if (f.size > BACKUP_MAX) { backupMsg = 'That file is too big to be an arcade backup. Nothing was changed.'; render(); return; }
      const rd = new FileReader();
      rd.onerror = () => { backupMsg = 'Couldn\'t read that file. Nothing was changed.'; render(); };
      rd.onload = () => {
        const c = checkBackup(String(rd.result || ''));
        if (!c.ok) { backupMsg = c.msg; render(); return; }
        PA.gate({ title: 'Bring back this backup?', onPass: () => {
          if (restoring) return;                         // (one at a time)
          restoring = true;
          backupMsg = 'Bringing the backup back...'; render();
          restoreBackup(c.data).then(() => {
            try { sessionStorage.setItem(RESTORED_KEY, String(Date.now())); } catch (e) { /* fine */ }
            try { history.replaceState(null, '', location.pathname + location.search + '#restored'); } catch (e) { /* fine */ }
            location.reload();
          }).catch(() => { restoring = false; backupMsg = 'Couldn\'t bring the backup back on this device. Everything that was here is kept.'; render(); });
        } });
      };
      rd.readAsText(f);
    });
    document.body.appendChild(inp);
    inp.click();
  }
  const BACKUP_HINT = 'Moving to a new phone or tablet, or clearing the browser? Save a backup first. The file holds every player, their stickers, trophies, levels and pictures, and these settings. It is saved only on this device, in its downloads; nothing is sent anywhere. Bringing a backup back replaces what is on this device now.';
  window.__backup = { make: makeBackup, check: checkBackup, restore: restoreBackup, name: backupName, msg: () => backupMsg };   // (for the tests)
  function deviceCard() {
    const card = Arcade.h('section', { class: 'card', 'data-device': '1' }, `<h2>This device</h2>`);
    const s = Arcade.store.settings();
    const row = Arcade.h('div', { class: 'row', style: 'border-top:0;margin-top:0;padding-top:0' });
    const mute = Arcade.h('button', { type: 'button', class: 'btn' + (s.muted ? ' warn' : ' on'), 'data-mute': '1' }, s.muted ? 'All sound: off' : 'All sound: on');
    mute.addEventListener('click', () => { s.muted = !s.muted; Arcade.store.save(); render(); });
    row.appendChild(mute);
    const vol = Arcade.h('input', { type: 'range', min: 0, max: 1, step: 0.05, 'data-sfx': '1', 'aria-label': 'Sound effects volume' });
    vol.value = s.sfx;
    vol.addEventListener('change', () => { s.sfx = +vol.value; Arcade.store.save(); });
    const l = Arcade.h('label', {}, 'Sound effects '); l.appendChild(vol); row.appendChild(l);
    card.appendChild(row);
    // drawing quality
    const d = PA.load();
    const row2 = Arcade.h('div', { class: 'row' });
    const sel = Arcade.h('select', { 'data-gfx': '1', 'aria-label': 'Drawing quality' },
      GFX_CHOICES.map(([v, t]) => `<option value="${v}"${d.gfx === v ? ' selected' : ''}>${t}${v === 'auto' && d.slow ? ' (now: Medium, this device ran slowly)' : ''}</option>`).join(''));
    sel.addEventListener('change', () => { PA.setGfx(sel.value); render(); });
    const l2 = Arcade.h('label', {}, 'Drawing quality '); l2.appendChild(sel); row2.appendChild(l2);
    card.appendChild(row2);
    card.appendChild(Arcade.h('p', { class: 'hint' }, GFX_HINT));
    // new or classic sound effects (Dec 14)
    const row5 = Arcade.h('div', { class: 'row' });
    const ssel = Arcade.h('select', { 'data-sounds': '1', 'aria-label': 'Sound effects' },
      [['new', 'New'], ['classic', 'Classic']].map(([v, t]) => `<option value="${v}"${PA.soundsStyle() === v ? ' selected' : ''}>${t}</option>`).join(''));
    ssel.addEventListener('change', () => { PA.setSounds(ssel.value); Arcade.sfx('coin'); render(); });
    const l5 = Arcade.h('label', {}, 'Sound effects '); l5.appendChild(ssel); row5.appendChild(l5);
    card.appendChild(row5);
    card.appendChild(Arcade.h('p', { class: 'hint' }, SOUNDS_HINT));
    // calm motion (Nov 22)
    const row3 = Arcade.h('div', { class: 'row' });
    const msel = Arcade.h('select', { 'data-motion': '1', 'aria-label': 'Motion' },
      [['auto', 'Normal'], ['calm', 'Calm']].map(([v, t]) => `<option value="${v}"${d.motion === v ? ' selected' : ''}>${t}</option>`).join(''));
    msel.addEventListener('change', () => { PA.setMotion(msel.value); render(); });
    const l3 = Arcade.h('label', {}, 'Motion '); l3.appendChild(msel); row3.appendChild(l3);
    card.appendChild(row3);
    card.appendChild(Arcade.h('p', { class: 'hint' }, MOTION_HINT));
    // hold to hear (Nov 27)
    const row4 = Arcade.h('div', { class: 'row' });
    const hsel = Arcade.h('select', { 'data-hear': '1', 'aria-label': 'Hold to hear' },
      [['on', 'On'], ['off', 'Off']].map(([v, t]) => `<option value="${v}"${(PA.hearOn() ? 'on' : 'off') === v ? ' selected' : ''}>${t}</option>`).join(''));
    hsel.addEventListener('change', () => { PA.setHear(hsel.value === 'on'); render(); });
    const l4 = Arcade.h('label', {}, 'Hold to hear '); l4.appendChild(hsel); row4.appendChild(l4);
    card.appendChild(row4);
    card.appendChild(Arcade.h('p', { class: 'hint' }, HEAR_HINT));
    // read how-to out loud (Dec 17, arcade/voice.js)
    const rowV = Arcade.h('div', { class: 'row' });
    const vsel = Arcade.h('select', { 'data-voice': '1', 'aria-label': 'Read how-to out loud' },
      [['on', 'On'], ['off', 'Off']].map(([v, t]) => `<option value="${v}"${(voiceOn() ? 'on' : 'off') === v ? ' selected' : ''}>${t}</option>`).join(''));
    vsel.addEventListener('change', () => { setVoice(vsel.value === 'on'); render(); });
    const lV = Arcade.h('label', {}, 'Read how-to out loud '); lV.appendChild(vsel); rowV.appendChild(lV);
    card.appendChild(rowV);
    card.appendChild(Arcade.h('p', { class: 'hint' }, VOICE_HINT));
    // backup (Dec 18)
    card.appendChild(Arcade.h('h3', {}, 'Backup'));
    const rowB = Arcade.h('div', { class: 'row' });
    const bs = Arcade.h('button', { type: 'button', class: 'btn', 'data-backup-save': '1' }, 'Save a backup');
    bs.addEventListener('click', saveBackup);
    const bl = Arcade.h('button', { type: 'button', class: 'btn', 'data-backup-load': '1' }, 'Bring back a backup');
    bl.addEventListener('click', loadBackup);
    rowB.appendChild(bs); rowB.appendChild(bl); card.appendChild(rowB);
    if (backupMsg) card.appendChild(Arcade.h('p', { class: 'hint', 'data-backup-msg': '1', role: 'status' }, esc(backupMsg)));
    card.appendChild(Arcade.h('p', { class: 'hint' }, BACKUP_HINT));
    return card;
  }
  // Read how-to out loud (Dec 17): see arcade/voice.js (it reads the same localStorage key)
  const VOICE_KEY = 'kidsArcade.voice';
  function voiceOn() { try { return localStorage.getItem(VOICE_KEY) !== 'off'; } catch (e) { return true; } }
  function setVoice(v) {
    try { localStorage.setItem(VOICE_KEY, v ? 'on' : 'off'); } catch (e) { /* no storage */ }
    if (window.ArcadeVoice) { if (v) ArcadeVoice.say('Hi! I will read how to play out loud.'); else ArcadeVoice.stop(); }
  }
  const VOICE_HINT = 'For children who can\'t read yet: when a game shows its how-to pictures (the first time, and the ? button while playing), a friendly voice reads short, simple instructions. A speaker button on the pictures says them again. Uses the device\'s own voice, so it works offline; nothing is said while all sound is off.';

  // what "Calm" does, for the grown-up (both versions of the page show it)
  const HEAR_HINT = 'For children who can\'t read yet: keep a finger on any menu button for a moment and the device says its name out loud. Letting go then doesn\'t press it, so they can listen first and tap after. Uses the device\'s own voice; nothing is said while all sound is off.';
  const SOUNDS_HINT = 'New sounds are made fresh by a tiny sound maker (ZzFX), and some games have their own (Space Defender, Jungle Jump, Mini RC Racers, Bubble School so far). Classic brings back the sounds from before.';
  const MOTION_HINT = 'Calm is for children who find a lot of movement too much: menus appear without bouncing, nothing pulses or floats, no confetti, and no screen shake in the games. The games themselves still move.';

  // ---- help: report a problem, clear the play time ----
  function reportLink() {
    // only technical details, nothing about the kids
    const ver = (document.querySelector('script[src*="parent.js?v="]') || { src: '' }).src.split('?v=')[1] || 'unknown';
    const body = ['What happened?', '', '', 'Which game?', '', '', '---- (details that help find the problem) ----',
      'Arcade version: ' + ver, 'Screen: ' + screen.width + ' x ' + screen.height + ' (window ' + innerWidth + ' x ' + innerHeight + ')',
      'Opened as an app: ' + (document.documentElement.classList.contains('ar-app') ? 'yes' : 'no'),
      'Drawing quality: ' + PA.load().gfx + (PA.load().slow ? ' (ran slowly)' : ''), 'Browser: ' + navigator.userAgent].join('\n');
    return 'mailto:' + REPORT_EMAIL + '?subject=' + encodeURIComponent('Kids Arcade: a problem') + '&body=' + encodeURIComponent(body);
  }
  function helpCard() {
    const card = Arcade.h('section', { class: 'card', 'data-help': '1' }, `<h2>Help</h2>`);
    const row = Arcade.h('div', { class: 'row', style: 'border-top:0;margin-top:0;padding-top:0' });
    const mail = Arcade.h('a', { class: 'btn main', href: reportLink(), 'data-report': '1', style: 'display:inline-flex;align-items:center;text-decoration:none' }, 'Report a problem');
    row.appendChild(mail);
    row.appendChild(Arcade.h('a', { class: 'btn', href: '../privacy.html', 'data-privacy': '1', style: 'display:inline-flex;align-items:center;text-decoration:none' }, 'Privacy'));
    const clear = Arcade.h('button', { type: 'button', class: 'btn warn', 'data-clear': '1' }, 'Clear the play-time history');
    clear.addEventListener('click', () => {
      if (clear.dataset.sure !== '1') { clear.dataset.sure = '1'; clear.textContent = 'Tap again to clear it'; return; }
      const x = PA.load(); x.time = {}; x.extra = {}; PA.save(x); render();
    });
    row.appendChild(clear);
    card.appendChild(row);
    card.appendChild(Arcade.h('p', { class: 'hint' }, '"Report a problem" opens your email app with a message started for you. It lists the arcade version, screen size and browser, and nothing about your children. Nothing is sent unless you press Send. Clearing the history keeps stickers, trophies, time limits and bedtimes.'));
    return card;
  }

  function render() {
    if (CANVAS) { pageScreen(); return; }
    main.innerHTML = '';
    main.appendChild(Arcade.h('section', { class: 'card private' }, `<p><b>Private by design.</b> Play time, stickers and settings are kept only in this browser on this device. The arcade has no accounts, no ads and no tracking. Nothing about your children leaves this device; their names are never sent.</p>`));
    P.list().forEach((p, i) => main.appendChild(kidCard(p, i + 1)));
    main.appendChild(deviceCard());
    main.appendChild(helpCard());
  }

  // =====================================================================
  // The canvas page (Nov 21, Keith: "rewrite everything to utilize Phaser 3 + Rex UI").
  // With Phaser loaded the whole page is drawn on the canvas (the HTML above is only the fallback):
  //   'parent-door': an Open button (attr 'open') + home; the grown-up check (Arcade.parent.gate) pops up over it
  //   'parent':      picture tabs on top that stay put: one per kid (kid-<id>), this device (device), help (help);
  //                  under them the open tab:
  //     a kid:   their name, 4 chips (today, last 7 days, stickers, trophies), two charts (one SVG picture each:
  //              the last 7 days, what they played), the time limit (buttons limit-<min>, + more), music + its volume
  //     device:  all sound (mute), sound effects volume (sfx), drawing quality (gfx-auto / gfx-low / gfx-medium / gfx-high / gfx-ultra)
  //     help:    private by design, Report a problem (report), clear the play-time history (clear: tap twice)
  //   footer:    home
  // Reading is fine here: this page is for grown-ups.
  // =====================================================================
  const CANVAS = !!window.ArcadeMenus;
  let tab = backupMsg ? 'device' : null;   // the open tab: a player id, 'device' or 'help' (a backup just came back: device)
  let sureClear = false;          // "tap again to clear it"
  const GEAR = `<svg viewBox="0 0 48 48"><path d="M24 4 L28 4 L29 10 L34 12 L39 8 L42 11 L38 16 L40 21 L46 22 L46 26 L40 27 L38 32 L42 37 L39 40 L34 36 L29 38 L28 44 L20 44 L19 38 L14 36 L9 40 L6 37 L10 32 L8 27 L2 26 L2 22 L8 21 L10 16 L6 11 L9 8 L14 12 L19 10 L20 4 Z" fill="#8ecae6" stroke="#2b2b2b" stroke-width="3.5" stroke-linejoin="round"/><circle cx="24" cy="24" r="7" fill="#fff" stroke="#2b2b2b" stroke-width="3.5"/></svg>`;
  const CLOCK = `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="#fff" stroke="#2b2b2b" stroke-width="4"/><path d="M24 12 V24 L32 29" fill="none" stroke="#ef476f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const WEEK = `<svg viewBox="0 0 48 48"><rect x="6" y="10" width="36" height="32" rx="5" fill="#fff" stroke="#2b2b2b" stroke-width="4"/><rect x="6" y="10" width="36" height="10" rx="4" fill="#9b5de5" stroke="#2b2b2b" stroke-width="4"/><path d="M14 6 V14 M34 6 V14" stroke="#2b2b2b" stroke-width="4" stroke-linecap="round"/><circle cx="17" cy="30" r="3" fill="#2b2b2b"/><circle cx="31" cy="30" r="3" fill="#06d6a0"/></svg>`;
  const STICKER = `<svg viewBox="0 0 48 48"><path d="M24 4 L30 17 L44 18 L33 28 L37 43 L24 35 L11 43 L15 28 L4 18 L18 17 Z" fill="#ffafcc" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/></svg>`;
  const SHIELD = `<svg viewBox="0 0 48 48"><path d="M24 4 L40 10 V24 C40 34 32 41 24 44 C16 41 8 34 8 24 V10 Z" fill="#06d6a0" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/><path d="M16 24 L22 30 L33 18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const MAIL = `<svg viewBox="0 0 48 48"><rect x="5" y="11" width="38" height="27" rx="5" fill="#fff" stroke="#2b2b2b" stroke-width="4"/><path d="M7 14 L24 27 L41 14" fill="none" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/></svg>`;
  const BIN = `<svg viewBox="0 0 48 48"><path d="M10 14 H38 L35 43 H13 Z" fill="#ffd6d6" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/><path d="M6 13 H42 M19 13 V7 H29 V13" fill="none" stroke="#2b2b2b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const PLUS = `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="#06d6a0" stroke="#2b2b2b" stroke-width="4"/><path d="M24 14 V34 M14 24 H34" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`;
  const FONT_SVG = `font-family="Trebuchet MS, Arial, sans-serif" font-weight="bold"`;
  const CHART_W = 340;            // board units: both charts are this wide (side by side when the screen is wide)
  const limitName = (m) => !m ? 'No limit' : m === 60 ? '1 hour' : m === 90 ? '1½ hours' : m === 120 ? '2 hours' : m + ' min';

  // ---- the two charts (Nov 23, glossy part 2b: shiny like the menus) ----
  // A soft card (white, a little lilac at the bottom), light guide lines, and shiny bars: each bar has a soft
  // shadow, a color blend (lighter at the top), a black outline and a white shine stripe down its left side.
  const CARD_DEFS = `<linearGradient id="card" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#efe9ff"/></linearGradient>`;
  const card = (W, H) => `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="18" fill="url(#card)" stroke="#2b2b2b" stroke-width="4"/>`;
  // a color a bit lighter / darker ('#9b5de5' -> mixed with white or black)
  const tint = (hex, t) => {
    const n = parseInt(hex.slice(1), 16), to = t > 0 ? 255 : 0, a = Math.abs(t);
    const c = (sh) => Math.round(((n >> sh) & 255) + (to - ((n >> sh) & 255)) * a);
    return '#' + ((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, '0');
  };
  const barGrad = (id, color, across) => `<linearGradient id="${id}" x1="0" y1="0" x2="${across ? 0 : 1}" y2="${across ? 1 : 0}">` +
    `<stop offset="0" stop-color="${tint(color, 0.35)}"/><stop offset="1" stop-color="${tint(color, -0.12)}"/></linearGradient>`;
  // one shiny bar (x, y, w, h); r = how round its corners are
  function shinyBar(x, y, w, h, r, grad, upright) {
    r = Math.min(r, w / 2, h / 2);
    let out = `<rect x="${(x + 2).toFixed(1)}" y="${(y + 3).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${r}" fill="#2b2b2b" opacity="0.18"/>` +
      `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${r}" fill="url(#${grad})" stroke="#2b2b2b" stroke-width="2.5"/>`;
    // (the shine: down the left side of an upright bar, along the top of a lying one; only when there's room)
    if (upright && h > 14) out += `<rect x="${(x + 5).toFixed(1)}" y="${(y + 5).toFixed(1)}" width="5" height="${(h - 10).toFixed(1)}" rx="2.5" fill="#fff" opacity="0.5"/>`;
    if (!upright && w > 18) out += `<rect x="${(x + 6).toFixed(1)}" y="${(y + 3.5).toFixed(1)}" width="${(w - 12).toFixed(1)}" height="3.5" rx="1.75" fill="#fff" opacity="0.55"/>`;
    return out;
  }
  const STAR_PATH = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ' ' + (y + Math.sin(a) * rr).toFixed(1); } return d + 'Z'; };

  // the last 7 days as bars (one SVG picture); today is green with a little star on top
  function weekSVG(k) {
    const W = 360, H = 200, bw = 36, gap = (W - 20 - 7 * bw) / 6;
    let out = `<svg viewBox="0 0 ${W} ${H}"><defs>${CARD_DEFS}${barGrad('day', '#9b5de5')}${barGrad('today', '#06d6a0')}</defs>${card(W, H)}`;
    // guide lines (a quarter, half and three quarters of the busiest day), dashed and soft
    // (the bars are at most 110 tall, so the busiest day's minutes + today's star fit above them)
    for (const f of [0.25, 0.5, 0.75, 1]) out += `<line x1="14" x2="${W - 14}" y1="${160 - f * 110}" y2="${160 - f * 110}" stroke="#c9bff0" stroke-width="1.5" stroke-dasharray="5 6"/>`;
    out += `<line x1="10" x2="${W - 10}" y1="161" y2="161" stroke="#2b2b2b" stroke-width="3" stroke-linecap="round"/>`;
    k.days.forEach((day, i) => {
      const x = 10 + i * (bw + gap), hgt = Math.max(3, Math.round(k.perDay[i] / k.maxDay * 110)), y = 160 - hgt, today = i === 6;
      out += shinyBar(x, y, bw, hgt, 8, today ? 'today' : 'day', true);
      if (today && k.perDay[i] > 0) out += `<path d="${STAR_PATH(x + bw / 2, y - (k.perDay[i] >= 30 ? 30 : 12), 9)}" fill="#ffd166" stroke="#2b2b2b" stroke-width="2.5" stroke-linejoin="round"/>`;
      if (k.perDay[i] >= 30) out += `<text x="${(x + bw / 2).toFixed(1)}" y="${y - 6}" text-anchor="middle" font-size="15" fill="#2b2b2b" ${FONT_SVG}>${mins(k.perDay[i])}</text>`;
      out += `<text x="${(x + bw / 2).toFixed(1)}" y="184" text-anchor="middle" font-size="16" fill="${today ? '#1b7f5a' : '#5d5d6b'}" ${FONT_SVG}>${today ? 'Today' : dayName(day)}</text>`;
    });
    return out + `</svg>`;
  }
  // which games, most played first: a colored dot, the name, a shiny bar, the minutes (one SVG picture)
  function gamesSVG(k) {
    const W = 360, rowH = 34, H = Math.max(1, k.games.length) * rowH + 24;   // (Dec 17: rows 34, words 17: readable on a phone)
    let defs = CARD_DEFS;
    k.games.forEach(([g], i) => { defs += barGrad('g' + i, GAME_COLORS[g] || '#c9c9d6', true); });
    let out = `<svg viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${card(W, H)}`;
    if (!k.games.length) out += `<text x="${W / 2}" y="${H / 2 + 6}" text-anchor="middle" font-size="16" fill="#5d5d6b" ${FONT_SVG}>Nothing yet this week</text>`;
    k.games.forEach(([g, sec], i) => {
      const y = 12 + i * rowH, bar = Math.max(8, Math.round(sec / k.top * 80));   // (ends before the minutes start)
      const name = GAME_NAMES[g] || g;
      if (i % 2) out += `<rect x="8" y="${y + 1}" width="${W - 16}" height="${rowH - 2}" rx="10" fill="#9b5de5" opacity="0.07"/>`;   // (every other row a soft stripe)
      out += `<circle cx="20" cy="${y + 17}" r="6.5" fill="${GAME_COLORS[g] || '#c9c9d6'}" stroke="#2b2b2b" stroke-width="2"/>` +
        `<text x="32" y="${y + 23}" font-size="17" fill="#2b2b2b" ${FONT_SVG}>${esc(name.length > 15 ? name.slice(0, 14) + '…' : name)}</text>` +
        shinyBar(160, y + 7, bar, 20, 10, 'g' + i, false) +
        `<text x="${W - 14}" y="${y + 23}" text-anchor="end" font-size="17" fill="#2b2b2b" ${FONT_SVG}>${nice(sec)}</text>`;
    });
    return out + `</svg>`;
  }
  // a picture as wide as CHART_W (pics rows size a picture by its longer side)
  const chartSize = (svg) => { const m = /viewBox="0 0 (\d+) (\d+)"/.exec(svg); return Math.round(CHART_W * Math.max(+m[1], +m[2]) / +m[1]); };
  const heading = (text) => ({ t: 'heading', text });          // (Nov 23: on a little shiny ribbon)
  const tapDo = (fn) => () => { Arcade.sfx && Arcade.sfx('click'); fn(); };

  function kidRows(p, n) {
    const k = kidInfo(p), rows = [];
    rows.push({ t: 'text', text: p.name || 'Player ' + n, size: 34, big: true });
    rows.push({ t: 'text', text: P.little(p) ? 'Little kid (3-5): everything on Easy, extra help' : 'Big kid (6+)', size: 18, color: '#dcd6ff' });
    const chips = [
      { svg: CLOCK, text: nice(k.todaySec) + ' today' }, { svg: WEEK, text: nice(k.week) + ' this week' },
      { svg: STICKER, text: k.info.stickers + ' / ' + Arcade.stickers.list.length }, { svg: Arcade.icons.trophy, text: String(k.info.trophies) }];
    // (Dec 17) upright the four chips wrapped into a ragged 1 + 2 + 1; now two neat lines of two
    // (today + stickers, this week + trophies: the two time chips are too wide to share a line on a phone)
    if (innerWidth >= innerHeight) rows.push({ t: 'chips', items: chips });
    else rows.push({ t: 'chips', items: [chips[0], chips[2]] }, { t: 'chips', items: [chips[1], chips[3]] });
    const wk = weekSVG(k), gm = gamesSVG(k);
    rows.push({ t: 'cols', gap: 20, cols: [
      { w: CHART_W + 10, rows: [heading('Screen time, last 7 days'), { t: 'pics', items: [{ svg: wk, frame: true }], size: chartSize(wk) - 14 }] },
      { w: CHART_W + 10, rows: [heading('What they played'), { t: 'pics', items: [{ svg: gm, frame: true }], size: chartSize(gm) - 14 }] }] });
    // the time limit
    rows.push(heading('Time limit per day'));
    rows.push({ t: 'buttons', items: LIMITS.map(m => ({ label: limitName(m), attr: 'limit-' + m, minW: 100, color: m === k.lim ? 'yellow' : 'white',
      onTap: tapDo(() => { const x = PA.load(); x.limit[p.id] = m; if (!m) delete x.extra[p.id]; PA.save(x); pageScreen(); }) })) });
    if (k.lim) {
      const left = Math.max(0, PA.allowed(p.id) * 60 - k.todaySec);
      rows.push({ t: 'text', text: (left > 0 ? nice(left) + ' left today' : 'Used up for today') + '. When it runs out, a sleepy moon says "All done for today!" (its grown-ups button gives ' + PA.MORE_MIN + ' more minutes after a quick check).', size: 18 });
      rows.push({ t: 'buttons', items: [{ icon: PLUS, label: PA.MORE_MIN + ' more minutes today', attr: 'more', color: 'green', onTap: tapDo(() => { PA.giveMore(p.id); pageScreen(); }) }] });
    }
    // bedtime (Nov 22)
    const bed = +k.d.bed[p.id] || 0;
    rows.push(heading('Bedtime'));
    rows.push({ t: 'buttons', items: BEDTIMES.map(m => ({ label: m ? PA.clock(m).replace(':00', '') : 'Off', attr: 'bed-' + m, minW: 100, color: m === bed ? 'yellow' : 'white',
      onTap: tapDo(() => { setBed(p.id, m); pageScreen(); }) })) });
    if (bed) {
      rows.push({ t: 'text', text: bedText(p.id), size: 18 });
      rows.push({ t: 'buttons', items: [{ icon: PLUS, label: PA.MORE_MIN + ' more minutes tonight', attr: 'late', color: 'green', onTap: tapDo(() => { PA.stayUp(p.id); pageScreen(); }) }] });
    } else rows.push({ t: 'text', text: 'Pick a time and the games wait from then until ' + PA.clock(PA.WAKE) + ' in the morning.', size: 18 });
    // break time (Dec 18): a calm "Time for a break!" after this much play in a row
    const brk = PA.breakMin(p.id);
    rows.push(heading('Break time'));
    rows.push({ t: 'buttons', items: PA.BREAKS.map(m => ({ label: m ? 'Every ' + m + ' min' : 'Off', attr: 'break-' + m, minW: 100, color: m === brk ? 'yellow' : 'white',
      onTap: tapDo(() => { PA.setBreak(p.id, m); pageScreen(); }) })) });
    rows.push({ t: 'text', size: 18, text: BREAK_HINT });
    // touch buttons (Nov 23, new plan point 4, part 2): Auto (one thumb for little kids) / One thumb / All buttons
    const th = p.thumb == null ? 'auto' : p.thumb ? 'one' : 'all';
    rows.push(heading('Touch buttons (phones + tablets)'));
    rows.push({ t: 'buttons', items: [['auto', 'Auto', null], ['one', 'One thumb', Arcade.icons.thumbOne], ['all', 'All buttons', Arcade.icons.thumbAll]].map(([v, label, icon]) =>
      ({ icon, label, attr: 'thumb-' + v, minW: 120, color: v === th ? 'yellow' : 'white',
        onTap: tapDo(() => { P.update(p.id, { thumb: v === 'auto' ? undefined : v === 'one' }); pageScreen(); }) })) });
    rows.push({ t: 'text', text: 'One thumb: Turbo Bike and Mini RC Racers drive by themselves (only steering buttons), Fishing Frenzy has just the Cast button and the lure finds the fish. Auto = one thumb for little kids. ' +
      (P.oneThumb(p) ? 'Now: one thumb.' : 'Now: all buttons.'), size: 18 });
    // this kid's music
    const on = k.info.s.musicOn !== false;
    rows.push(heading('Music'));
    rows.push({ t: 'buttons', items: [{ icon: on ? Arcade.icons.music : Arcade.icons.musicOff, label: on ? 'Music: on' : 'Music: off', attr: 'music', color: on ? 'green' : 'white',
      onTap: tapDo(() => { asPlayer(p.id, () => { const s = Arcade.store.settings(); s.musicOn = s.musicOn === false; Arcade.store.save(); }); pageScreen(); }) }] });
    rows.push({ t: 'slider', icon: Arcade.icons.music, value: +k.info.s.music || 0, attr: 'musicvol', label: 'Music volume',
      onChange: (v) => asPlayer(p.id, () => { Arcade.store.settings().music = Math.round(v * 20) / 20; Arcade.store.save(); }) });
    return rows;
  }
  function deviceRows() {
    const s = Arcade.store.settings(), d = PA.load();
    return [
      { t: 'text', text: 'This device', size: 34, big: true },
      { t: 'buttons', items: [{ icon: s.muted ? Arcade.icons.mute : Arcade.icons.sound, label: s.muted ? 'All sound: off' : 'All sound: on', attr: 'mute', color: s.muted ? 'pink' : 'green',
        onTap: tapDo(() => { s.muted = !s.muted; Arcade.store.save(); pageScreen(); }) }] },
      heading('Sound effects'),
      { t: 'slider', icon: Arcade.icons.sound, value: +s.sfx || 0, attr: 'sfx', label: 'Sound effects volume', onChange: (v) => { s.sfx = Math.round(v * 20) / 20; Arcade.store.save(); } },
      // New or classic sound effects (Dec 14, 20-point plan #17): tapping one plays a little sample in that style
      { t: 'buttons', items: [['new', 'New sounds'], ['classic', 'Classic sounds']].map(([v, label]) => ({ label, attr: 'sounds-' + v, color: PA.soundsStyle() === v ? 'yellow' : 'white',
        onTap: tapDo(() => { PA.setSounds(v); pageScreen(); [['coin', 0], ['star', 0.35]].forEach(([n, at]) => setTimeout(() => Arcade.sfx(n), at * 1000)); }) })) },
      { t: 'text', size: 18, text: SOUNDS_HINT },
      heading('Drawing quality'),
      { t: 'buttons', items: GFX_CHOICES.map(([v, label]) => ({ label, attr: 'gfx-' + v, color: d.gfx === v ? 'yellow' : 'white',
        onTap: tapDo(() => { PA.setGfx(v); pageScreen(); }) })) },
      { t: 'text', size: 18, text: GFX_HINT + (d.gfx === 'auto' && d.slow ? ' (Right now: Medium, this device ran slowly.)' : '') },
      // Calm motion (Nov 22, accessibility pass): see Arcade.calm in arcade/shared.js
      heading('Motion'),
      { t: 'buttons', items: [['auto', 'Normal'], ['calm', 'Calm']].map(([v, label]) => ({ label, attr: 'motion-' + v, color: d.motion === v ? 'yellow' : 'white',
        onTap: tapDo(() => { PA.setMotion(v); pageScreen(); }) })) },
      { t: 'text', size: 18, text: MOTION_HINT + (PA.deviceCalm() ? ' (This device already asks for less motion, so the arcade is calm either way.)' : '') },
      // Hold to hear (Nov 27, 20-point plan #2): see "Hold to hear" in arcade/canvasmenu.js
      heading('Hold to hear'),
      { t: 'buttons', items: [[true, 'On'], [false, 'Off']].map(([v, label]) => ({ label, attr: 'hear-' + (v ? 'on' : 'off'), color: PA.hearOn() === v ? 'yellow' : 'white',
        onTap: tapDo(() => { PA.setHear(v); pageScreen(); }) })) },
      { t: 'text', size: 18, text: HEAR_HINT },
      // Read how-to out loud (Dec 17): see arcade/voice.js
      heading('Read how-to out loud'),
      { t: 'buttons', items: [[true, 'On'], [false, 'Off']].map(([v, label]) => ({ label, attr: 'voice-' + (v ? 'on' : 'off'), color: voiceOn() === v ? 'yellow' : 'white',
        say: label === 'On' ? 'Read out loud, on' : 'Read out loud, off',
        onTap: tapDo(() => { setVoice(v); pageScreen(); }) })) },
      { t: 'text', size: 18, text: VOICE_HINT },
      // Phone buzz (Dec 16): only on devices that can (Android phones; iPhones + computers can't, so nothing to switch there)
      ...(navigator.vibrate ? [heading('Phone buzz'),
        { t: 'buttons', items: [[true, 'On'], [false, 'Off']].map(([v, label]) => ({ label, attr: 'buzz-' + (v ? 'on' : 'off'), color: PA.buzzOn() === v ? 'yellow' : 'white',
          onTap: tapDo(() => { PA.setBuzz(v); if (v) try { navigator.vibrate(25); } catch (e) { /* fine */ } pageScreen(); }) })) },
        { t: 'text', size: 18, text: 'Phones that can buzz do it for a moment on a big hit or a hard landing.' }] : []),
      // Backup (Dec 18): see "Backup" above deviceCard
      heading('Backup'),
      { t: 'buttons', items: [
        { label: 'Save a backup', attr: 'backup-save', color: 'green', onTap: tapDo(saveBackup) },
        { label: 'Bring back a backup', attr: 'backup-load', color: 'blue', onTap: tapDo(loadBackup) },
      ] },
      ...(backupMsg ? [{ t: 'text', size: 22, text: backupMsg }] : []),
      { t: 'text', size: 18, text: BACKUP_HINT },
    ];
  }
  function helpRows() {
    return [
      { t: 'text', text: 'Help', size: 34, big: true },
      { t: 'pics', items: [SHIELD], size: 64 },
      { t: 'text', size: 18, text: 'Private by design. Play time, stickers and settings are kept only in this browser on this device. The arcade has no accounts, no ads and no tracking. Nothing about your children leaves this device; their names are never sent.' },
      { t: 'buttons', items: [
        { icon: MAIL, label: 'Report a problem', attr: 'report', color: 'yellow', onTap: tapDo(() => { location.href = reportLink(); }) },
        { icon: SHIELD, label: 'Privacy', attr: 'privacy', color: 'green', onTap: tapDo(() => { Arcade.goTo('../privacy.html', { wait: 0 }); }) },
        { icon: BIN, label: sureClear ? 'Tap again to clear it' : 'Clear the play-time history', attr: 'clear', color: 'pink',
          onTap: tapDo(() => {
            if (!sureClear) { sureClear = true; pageScreen(); return; }
            sureClear = false; const x = PA.load(); x.time = {}; x.extra = {}; PA.save(x); pageScreen();
          }) },
      ] },
      { t: 'text', size: 18, text: '"Report a problem" opens your email app with a message started for you. It lists the arcade version, screen size and browser, and nothing about your children. Nothing is sent unless you press Send. Clearing the history keeps stickers, trophies, time limits and bedtimes.' },
    ];
  }
  const homeRow = { t: 'buttons', items: [{ icon: Arcade.icons.home, label: '', attr: 'home', color: 'white', minW: 110, onTap: tapDo(() => { Arcade.goTo('../index.html', { wait: 0 }); }) }] };
  function pageScreen() {
    const kids = P.list();
    if (!kids.some(p => p.id === tab) && tab !== 'device' && tab !== 'help') tab = kids[0].id;
    if (tab !== 'help') sureClear = false;
    const tabs = kids.map((p, i) => ({ icon: P.avatar(p), label: p.name || 'Player ' + (i + 1), attr: 'kid-' + p.id, picked: tab === p.id }))
      .concat([{ icon: GEAR, label: 'Device', attr: 'device', picked: tab === 'device' }, { icon: Arcade.icons.help, label: 'Help', attr: 'help', picked: tab === 'help' }]);
    for (const t of tabs) { const id = t.attr.startsWith('kid-') ? t.attr.slice(4) : t.attr; t.onTap = tapDo(() => { tab = id; pageScreen(); }); }
    const n = kids.findIndex(p => p.id === tab);
    const rows = tab === 'device' ? deviceRows() : tab === 'help' ? helpRows() : kidRows(kids[n], n + 1);
    // (Dec 17) sideways and on computers the board is only 520 high: the home button joins the tabs at the top (and the
    // tabs are a little smaller), so there's no bar at the bottom and much more of the page shows at once
    pageWide = innerWidth >= innerHeight;
    const homeTab = { icon: Arcade.icons.home, label: 'Arcade', attr: 'home', onTap: tapDo(() => { Arcade.goTo('../index.html', { wait: 0 }); }) };
    ArcadeMenus.open({ id: 'parent', tab, top: pageWide ? { t: 'round', size: 72, gap: 14, items: [homeTab].concat(tabs) } : { t: 'round', items: tabs },
      rows, footer: pageWide ? null : homeRow,
      onKey: (c) => { if (c === 'Escape') Arcade.goTo('../index.html', { wait: 0 }); } });
  }
  let pageWide = null;
  addEventListener('resize', () => {       // (turned the phone: home moves between the tabs and the bottom)
    if (pageWide !== null && window.ArcadeMenus && ArcadeMenus.screen && ArcadeMenus.screen() === 'parent' && (innerWidth >= innerHeight) !== pageWide) pageScreen();
  });
  // The door (Dec 17, the parent lock): the grown-up check (Arcade.parent.gate: tap three numbers written as words)
  // pops up by itself over this screen; closing it leaves the door with an Open button (asks again) and home.
  function doorScreen(onOpen) {
    ArcadeMenus.open({ id: 'parent-door', title: 'Grown-ups', rows: [
      { t: 'pics', items: [Arcade.icons.lock], size: 90 },
      { t: 'text', text: 'This page is for grown-ups.', size: 22 },
      { t: 'buttons', items: [{ icon: Arcade.icons.lock, label: 'Open', attr: 'open', color: 'yellow', minW: 240, onTap: tapDo(() => PA.gate({ onPass: onOpen })) }] },
    ], footer: homeRow });
    PA.gate({ onPass: onOpen });
  }
  if (CANVAS) document.body.classList.add('cm');

  // ---- the door ----
  const letIn = () => render();
  if (PA.passed()) render();
  else if (CANVAS) doorScreen(letIn);
  else {
    const door = Arcade.h('div', { class: 'door', 'data-door': '1' });
    const box = Arcade.h('div', {}, `<p>This page is for grown-ups.</p>`);
    const btn = Arcade.h('button', { type: 'button', class: 'btn main', 'data-open': '1' }, 'Open');
    btn.addEventListener('click', () => PA.gate({ onPass: () => { door.remove(); render(); } }));
    box.appendChild(btn);
    door.appendChild(box);
    main.appendChild(door);
    PA.gate({ onPass: () => { door.remove(); render(); } });
  }
  window.__parentState = () => PA.load();      // for the automated test
  // (tests: what the canvas page shows for a kid, and the report email)
  window.__parentView = (id) => { const p = P.list().find(x => x.id === id); const k = kidInfo(p);
    return { tab, today: nice(k.todaySec), week: nice(k.week), stickers: k.info.stickers, trophies: k.info.trophies, games: k.games.map(g => g[0]), limit: k.lim, bed: PA.bedtime(id),
      text: CANVAS && ArcadeMenus.current() ? JSON.stringify(ArcadeMenus.current().rows.map(r => r.text || (r.items || []).map(i => i.text || i.label || '').join(' '))) : '' }; };
  window.__parentReport = () => reportLink();
})();
