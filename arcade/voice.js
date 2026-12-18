// =====================================================================
// Spoken how-to (Dec 17, Keith: "kids this age can't read"): when a game's how-to
// pictures show (the first Play, and the ? help button under pause), a friendly voice
// reads a short, simple instruction for each picture, then "Tap to play!".
//
// It uses the device's own voice (speechSynthesis), so it works offline and costs no
// download. Of the voices the device has, it picks the warmest one it knows (see pickVoice):
// the "enhanced / premium / natural" voices first, never the joke voices, and only voices
// that live on the device when there is no internet.
//
// Loaded by arcade/shared.js by itself on every page (no script tag needed). The how-to card
// (showControls() in shared.js) calls ArcadeVoice.howTo({ game, steps, touch, thumb, card });
// closing the card calls ArcadeVoice.stop().
//
// What it says: the card's own steps, each turned into words for a 3 to 5 year old by the
// LINES table below (game id + the step's text). A step that isn't in the table is read as it
// is, tidied up (" = " -> " is ", "+" -> "and"). So a game that changes its pictures still
// gets the right words, just plainer ones. Each line can have a `keys` version for a computer
// (no touch screen), when the controls differ.
//
// The card also gets a little speaker button (top right): tap it to hear the words again
// (it doesn't start the game). While the voice talks, the speaker wiggles.
//
// Grown-ups: Parent corner -> This device -> "Read how-to out loud" On / Off
// (localStorage 'kidsArcade.voice' = 'off'). Nothing is said while all sound is muted.
// The music goes quieter while it talks if the sound engine has audio.duck(k) (0 = normal,
// 1 = quietest); without it the voice just talks over the music.
//
// Tests: ArcadeVoice.said = every line asked for, in order; ArcadeVoice.voice() = the
// voice it picked (null in headless Chrome: it has none). tests/test_voice.py.
// =====================================================================
(function () {
  'use strict';
  if (window.ArcadeVoice) return;

  // ---- the Android app (Dec 18, launch build) ----
  // The Android app shows the arcade in a web view, and Android's web view has no speechSynthesis. The app hands
  // us the phone's own voice instead (window.ArcadeNativeTTS: ready(), speak(id, text, rate, pitch, volume, lang),
  // stop(); it calls window.__arcadeTTSDone(id) when a line is finished). Here it's dressed up as a speechSynthesis,
  // so everything that talks (the how-to, Bubble School, RC, Hold to hear, the Daily Surprise) works unchanged.
  // In a browser (it has its own speechSynthesis) this does nothing.
  (function nativeVoice() {
    const N = window.ArcadeNativeTTS;
    if (window.speechSynthesis || !N || typeof N.speak !== 'function') return;
    let n = 0; const live = new Map();
    const fire = (u, kind) => { try { if (typeof u['on' + kind] === 'function') u['on' + kind]({ type: kind, utterance: u }); } catch (e) { /* fine */ } };
    if (typeof window.SpeechSynthesisUtterance === 'undefined') {
      window.SpeechSynthesisUtterance = function (text) {
        this.text = text == null ? '' : String(text); this.rate = 1; this.pitch = 1; this.volume = 1; this.lang = ''; this.voice = null;
      };
    }
    const SS = {
      speaking: false, pending: false, paused: false,
      getVoices: () => [],
      speak(u) {
        if (!u) return;
        const id = 't' + (++n), text = String(u.text || '');
        live.set(id, u); SS.speaking = true;
        if (!text.trim()) { setTimeout(() => window.__arcadeTTSDone(id), 0); return; }   // (the silent "unlock" line)
        // (the phone's voice takes a moment to wake up when the app opens: the first how-to waits up to 2 s for it)
        const go = (tries) => {
          if (!live.has(id)) return;                                   // (cancelled while it waited)
          if (tries > 0 && typeof N.ready === 'function' && !N.ready()) { setTimeout(() => go(tries - 1), 150); return; }
          try {
            N.speak(id, text, +u.rate || 1, +u.pitch || 1, u.volume == null ? 1 : +u.volume, String(u.lang || navigator.language || 'en-US'));
            fire(u, 'start');
          } catch (e) { live.delete(id); SS.speaking = live.size > 0; fire(u, 'error'); }
        };
        go(13);
      },
      cancel() {
        const all = [...live.values()]; live.clear(); SS.speaking = false;
        try { N.stop(); } catch (e) { /* fine */ }
        for (const u of all) fire(u, 'error');               // (a browser says "interrupted" the same way)
      },
      pause() {}, resume() {}, addEventListener() {}, removeEventListener() {},
    };
    window.__arcadeTTSDone = (id) => {
      const u = live.get(String(id)); if (!u) return;
      live.delete(String(id)); SS.speaking = live.size > 0; fire(u, 'end');
    };
    try { Object.defineProperty(window, 'speechSynthesis', { value: SS, configurable: true, writable: true }); } catch (e) { window.speechSynthesis = SS; }
  })();

  // ---- the words ----
  // key: '<game id>|<the step text exactly as on the card>'
  // value: 'spoken words'  or  { say: 'touch screen words', keys: 'computer words' }
  const LINES = {
    // Turbo Bike
    'bike|Go!': { say: 'Hold the green button to go.', keys: 'Hold the right arrow to go.' },
    'bike|Turbo! Watch the heat': { say: 'The orange button is turbo. Zoom! Just don\'t get too hot.', keys: 'Press space for turbo. Zoom! Just don\'t get too hot.' },
    'bike|Change lanes': 'Press up or down to change lanes.',
    'bike|In the air: tilt to land flat on the ramp': 'When you fly, tilt your bike so it lands flat.',
    'bike|It goes by itself!': 'Your bike goes all by itself!',
    'bike|Grab coins!': 'Grab the shiny coins!',
    // Mini RC Racers
    'rc|Steer': 'Steer left and right.',
    'rc|Go!': { say: 'Press the green button to go.', keys: 'Press up to go, and down to slow down.' },
    'rc|Grab a gift, then use it': { say: 'Grab a present, then press the present button.', keys: 'Grab a present, then press space to use it.' },
    'rc|Oil spins you, puddles splash': 'Watch out! Oil makes you spin.',
    'rc|It goes by itself!': 'Your car goes all by itself!',
    'rc|Gifts go off by themselves': 'Presents work all by themselves!',
    // Hoop Heroes
    'hoops|Pull back, let go!': 'Pull the ball back, then let go to shoot!',
    'hoops|3 in a row = ON FIRE!': 'Get three in a row, and you\'re on fire!',
    'hoops|Last 10 seconds: 3 points!': 'At the very end, every basket counts three!',
    'hoops|Beat your rival!': 'Try to beat the other player!',
    // Putt-Putt Park
    'golf|Pull back, let go!': 'Pull back, then let go to hit the ball.',
    'golf|Get it in the cup': 'Get the ball in the hole.',
    'golf|Bumpers go boing!': 'Bumpers make it bounce. Boing!',
    'golf|Splash? Just try again': 'Fell in the water? That\'s okay. Try again!',
    // Archery
    'archery|Pull back, let go!': 'Pull the arrow back, then let go!',
    'archery|Middle = most points!': 'Aim for the middle!',
    'archery|Pop balloons, grab stars': 'Pop the balloons, and grab the stars.',
    'archery|Wind blows your arrow': 'The wind can push your arrow.',
    // Jungle Jump
    'jungle|Run': 'Press the arrows to run.',
    'jungle|Jump! Hold for higher': { say: 'Press jump. Hold it to jump higher!', keys: 'Press space to jump. Hold it to jump higher!' },
    'jungle|Hold jump to glide with your leaf': 'Hold jump to float with your leaf.',
    'jungle|Wind: hold jump to fly up': 'In the wind, hold jump to fly up high!',
    'jungle|It walks by itself!': 'You walk all by yourself!',
    'jungle|It waits. Tap to jump!': 'When you stop, tap to jump!',
    'jungle|Hold to glide and fly': 'Hold your finger down to float and fly.',
    'jungle|Rocks + critters: it rolls by itself': 'You roll into rocks all by yourself.',
    // Treasure Trail
    'trail|Run': 'Press the arrows to run.',
    'trail|Jump to grab a vine, jump again to let go': 'Jump to grab a vine. Jump again to let go.',
    'trail|Hop on hippos (they dip sometimes!)': 'Hop on the hippos. Sometimes they dip down!',
    'trail|Climb down for hidden treasure': 'Climb down to find hidden treasure.',
    'trail|He walks by himself!': 'Your explorer walks all by himself!',
    'trail|He waits. Tap to jump!': 'When he stops, tap to jump!',
    'trail|Hop on hippos, swing on vines': 'Hop on the hippos, and swing on the vines!',
    'trail|Find the treasure, reach camp': 'Find the treasure, then get to camp.',
    // Potion Quest
    'quest|Walk: up, down, left, right': 'Press the arrows to walk.',
    'quest|Jump! (then attack = kick)': { say: 'The green button jumps. Jump, then attack, for a big kick!', keys: 'Press C to jump. Jump, then attack, for a big kick!' },
    'quest|Attack! 3 taps = a big one': { say: 'The orange button bonks. Tap it three times for a big one!', keys: 'Press space to bonk. Three times makes a big one!' },
    'quest|Potions = big magic!': { say: 'The potion button does big magic!', keys: 'Press X for big magic!' },
    'quest|Your hero walks by himself!': 'Your hero walks all by himself!',
    'quest|Tap to bonk the grumpy blobs!': 'Tap to bonk the grumpy blobs!',
    'quest|Potions do magic by themselves': 'Potions do magic all by themselves.',
    // Space Defender
    'space|Fly your ship': { say: 'Slide your finger to fly your ship.', keys: 'Press the arrows to fly your ship.' },
    'space|Bubble the silly robots': { say: 'Your ship blows bubbles by itself. Bubble the silly robots!', keys: 'Press space to bubble the silly robots!' },
    'space|Grab presents: new weapons!': 'Grab presents to get new bubble blasters!',
    'space|Dodge the bubbles. Watch for the warning sign!': 'Dodge the bubbles. Look out when you see the warning sign!',
    // Bubble School
    'abc|Listen and look at the question': 'Listen, and look at the question.',
    'abc|Pop the right bubble!': 'Pop the right bubble!',
    'abc|Tap the question to hear it again': 'Tap the question to hear it again.',
    'abc|Golden stars = bonus!': 'Golden stars give you extra points!',
    // Fishing
    'fishing|Hold, then let go to cast': { say: 'Hold your finger down, then let go to throw your line.', keys: 'Hold space, then let go to throw your line.' },
    'fishing|Wait for the big dip and "!" — then tap!': 'Wait for a big dip, then tap fast!',
    'fishing|Hold to reel, let go to rest. Stay in the green!': 'Hold to reel it in. Let go to rest. Stay in the green!',
    'fishing|Fill your Fish Book, then let them swim!': 'Fill your fish book, then let the fish swim away!',
    // Piano Star
    'piano|Tap the glowing key': 'Tap the key that glows.',
    'piano|Same color = same key': 'Same color, same key!',
    'piano|Listen to the song first': 'Listen to the song first.',
    'piano|Right first time = more stars': 'Get it right the first time for more stars!',
    // Claw Catch
    'claw|Slide the claw': { say: 'Slide your finger to move the claw.', keys: 'Press the arrows to move the claw.' },
    'claw|Press the button': { say: 'Press the big red button to grab!', keys: 'Press space to grab!' },
    'claw|Grab it in the middle!': 'Grab the toy right in the middle!',
    'claw|Win prizes!': 'Win prizes!',
    'claw|The claw slides by itself': 'The claw slides all by itself.',
    'claw|Press over a toy!': 'When it\'s over a toy, press!',
    // Feed the Animals
    'feed|What does it want?': 'What does the animal want to eat?',
    'feed|Drag it to the mouth': 'Drag the food to its mouth!',
    // Bowling Buddies
    'bowl|The ball slides by itself': 'The ball slides all by itself.',
    'bowl|Press to roll!': 'Press to roll it!',
    'bowl|Flick the ball up!': { say: 'Flick the ball up to roll it!', keys: 'Press space to roll the ball!' },
    'bowl|Bend it to curve!': 'Bend your flick, and the ball curves too!',
    'bowl|Slide to move it': { say: 'Slide to move the ball.', keys: 'Press left and right to move the ball.' },
    // Snowy Slopes
    'ski|You ski by yourself': 'You ski all by yourself!',
    'ski|Press to hop!': 'Press to hop!',
    'ski|Lean left + right': { say: 'Lean left and right to steer.', keys: 'Press left and right to steer.' },
    'ski|Ski around things': 'Ski around things.',
  };
  const LAST = 'Tap to play!';

  // a step that isn't in the table: read it as it is, tidied up for the voice
  function tidy(t) {
    const el = document.createElement('div'); el.innerHTML = String(t || '');
    let s = (el.textContent || '').replace(/\s+/g, ' ').trim();
    s = s.replace(/\s*=\s*/g, ' is ').replace(/\s*\+\s*/g, ' and ').replace(/\s*&\s*/g, ' and ')
      .replace(/[—–]/g, ', ').replace(/[()"“”]/g, '').replace(/\s+/g, ' ').trim();
    if (s && !/[.!?]$/.test(s)) s += '.';
    return s;
  }
  function lineFor(game, step, touch) {
    const l = LINES[game + '|' + step.text];
    if (l == null) return tidy(step.text);
    if (typeof l === 'string') return l;
    return (!touch && l.keys) || l.say;
  }
  function linesFor(a) {
    const out = (a.steps || []).map(st => lineFor(a.game, st, a.touch)).filter(Boolean);
    if (out.length) out.push(LAST);
    return out;
  }

  // ---- the switch (Parent corner) ----
  const KEY = 'kidsArcade.voice';
  function on() { try { return localStorage.getItem(KEY) !== 'off'; } catch (e) { return true; } }
  function set(v) { try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch (e) { /* no storage */ } if (!v) stop(true); }
  function muted() {
    try { const st = window.Arcade && Arcade.store && Arcade.store.settings ? Arcade.store.settings() : {}; return !!st.muted; } catch (e) { return false; }
  }

  // ---- picking the warmest voice the device has ----
  const SS = window.speechSynthesis || null;
  // joke voices on Apple devices + robotic ones: never
  const NEVER = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|princess|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|espeak)\b/i;
  // warm, clear voices we know (Apple, Google, Microsoft, Samsung)
  const WARM = /\b(samantha|ava|allison|susan|zoe|joelle|nicky|karen|moira|tessa|serena|kate|siri|google us english|google uk english female|aria|jenny|ana|michelle|emma|libby|sonia|natasha|clara|zira|hazel|catherine)\b/i;
  const GOOD = /\b(natural|neural|premium|enhanced|wavenet|studio)\b/i;
  let picked = null, pickedFor = '';
  function lang() { return (navigator.language || 'en-US').toLowerCase(); }
  function score(v, online) {
    if (!v || NEVER.test(v.name)) return -1;
    if (!online && v.localService === false) return -1;          // (an internet voice says nothing offline)
    const vl = String(v.lang || '').toLowerCase().replace('_', '-'), want = lang();
    let s = 0;
    if (vl === want) s += 40; else if (vl.split('-')[0] === want.split('-')[0]) s += 25; else if (vl.startsWith('en')) s += 10; else return -1;
    if (GOOD.test(v.name)) s += 14;
    if (WARM.test(v.name)) s += 10;
    if (/female|woman/i.test(v.name)) s += 3;
    if (v.localService) s += 4;                                    // works with no internet, starts at once
    if (/-local$/i.test(v.voiceURI || v.name)) s += 2;             // (Android: x-...-local)
    if (v.default) s += 2;
    return s;
  }
  function pickVoice() {
    if (!SS || !SS.getVoices) return null;
    const online = navigator.onLine !== false;
    const list = SS.getVoices() || [];
    const sig = online + ':' + list.length;
    if (sig === pickedFor) return picked;
    let best = null, bs = -1;
    for (const v of list) { const s = score(v, online); if (s > bs) { bs = s; best = v; } }
    picked = best; pickedFor = sig;
    return picked;
  }
  if (SS && SS.addEventListener) SS.addEventListener('voiceschanged', () => { pickedFor = ''; });
  addEventListener('online', () => { pickedFor = ''; });
  addEventListener('offline', () => { pickedFor = ''; });

  // ---- the music goes quieter while it talks (if the sound engine offers it) ----
  let ducked = false;
  function duck(d) {
    if (d === ducked) return;
    ducked = d;
    try { const au = window.Arcade && Arcade.audio; if (au && typeof au.duck === 'function') au.duck(d ? 0.65 : 0); } catch (e) { /* fine */ }
  }

  // ---- one voice at a time ----
  // Other things on the page talk too (Bubble School reads its question as a round starts, Hold to hear).
  // While the how-to talks, anything else the page asks the voice to say waits, and is said right after
  // (when the how-to is finished, or the child taps to play). Somebody else's cancel() only clears what waits.
  const mine = new WeakSet();
  let held = [], holding = false;
  const real = SS ? { speak: SS.speak.bind(SS), cancel: SS.cancel.bind(SS) } : null;
  if (SS) {
    try {
      SS.speak = function (u) { if (holding && !mine.has(u)) { held.push(u); return; } return real.speak(u); };
      SS.cancel = function () { if (holding) { held = []; return; } return real.cancel(); };
    } catch (e) { /* a browser that won't let us: then they may talk over each other */ }
  }
  function release() {
    holding = false;
    const q = held; held = [];
    if (q.length) setTimeout(() => { for (const u of q) try { real.speak(u); } catch (e) { /* fine */ } }, 80);
  }

  // ---- talking ----
  const V = { said: [], LINES, LAST, linesFor, tidy, on, set, voice: pickVoice, speaking: false };
  // dress(u): give someone else's utterance the same warm voice (Hold to hear and the Daily Surprise call this,
  // Dec 17, ok'd in the main chat). Only the voice and its tone: when and whether to talk stays theirs.
  V.dress = (u) => {
    try {
      const voice = pickVoice();
      if (voice) { u.voice = voice; u.lang = voice.lang; }
      u.pitch = 1.08;                   // (the same tone as the how-to; higher starts to sound like a cartoon)
    } catch (e) { /* fine: the device's own voice */ }
    return u;
  };
  let job = 0, card = null, live = null;
  function wiggle(w) { if (live) live.classList.toggle('talk', !!w); }
  function done(id) { if (id !== job) return; V.speaking = false; wiggle(false); duck(false); release(); }
  // say(lines): read the lines one after another (a little pause between them comes by itself)
  function say(lines, opts) {
    if (!Array.isArray(lines)) lines = [lines];
    lines = lines.filter(Boolean);
    if (!lines.length) return false;
    if (!(opts && opts.force) && !on()) return false;
    unwait();
    V.said.push(...lines);
    if (muted() || !SS || typeof SpeechSynthesisUtterance === 'undefined') return false;
    const id = ++job;
    try { real.cancel(); } catch (e) { /* fine */ }
    held = []; holding = true;
    V.speaking = true; wiggle(true); duck(true);
    const voice = pickVoice();
    // (Chrome sometimes drops a speak() that comes straight after cancel(): wait a moment)
    setTimeout(() => {
      if (id !== job) return;
      lines.forEach((text, i) => {
        try {
          const u = new SpeechSynthesisUtterance(text);
          if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = navigator.language || 'en-US';
          u.rate = 0.9;                     // a little slower than normal: little ears
          u.pitch = 1.08;                   // a touch brighter, still natural (the joke-voice range starts higher)
          u.volume = 1;
          if (i === lines.length - 1) { u.onend = () => done(id); u.onerror = () => done(id); }
          mine.add(u); real.speak(u);
        } catch (e) { done(id); }
      });
      // safety: some devices never send "end" (and a stuck "speaking" would keep the music quiet)
      setTimeout(() => done(id), 2500 + lines.join(' ').length * 110);
    }, 60);
    return true;
  }
  // stop(): the how-to stops, what waited is said now. stop(true) (page hidden / left): what waited is dropped too.
  function stop(drop) {
    unwait();
    const was = V.speaking || holding;
    job++; card = null;
    V.speaking = false; wiggle(false); duck(false);
    try { if (was && real) real.cancel(); } catch (e) { /* fine */ }
    if (drop) { held = []; holding = false; }
    else release();                                // (what waited, like Bubble School's question, is said now)
  }

  // ---- the speaker button on the how-to card ----
  const SPEAKER = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 18 H16 L27 8 V40 L16 30 H8 Z" fill="#ffd166" stroke="#2b2b2b" stroke-width="3.5" stroke-linejoin="round"/>' +
    '<path class="w1" d="M32 18 Q36 24 32 30" fill="none" stroke="#2b2b2b" stroke-width="3.5" stroke-linecap="round"/><path class="w2" d="M37 13 Q45 24 37 35" fill="none" stroke="#2b2b2b" stroke-width="3.5" stroke-linecap="round"/></svg>';
  function style() {
    if (document.getElementById('ar-voice-css')) return;
    const s = document.createElement('style'); s.id = 'ar-voice-css';
    s.textContent = '.ar-voice{position:absolute;top:8px;right:8px;width:52px;height:52px;border-radius:50%;border:3px solid #2b2b2b;background:#fff;' +
      'padding:6px;cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,.25);touch-action:manipulation;z-index:2}' +
      '.ar-voice svg{width:100%;height:100%;display:block}.ar-voice:active{transform:translateY(2px);box-shadow:0 1px 0 rgba(0,0,0,.25)}' +
      '.ar-voice.talk svg{animation:ar-voice-wig .5s ease-in-out infinite alternate}.ar-voice.talk .w2{animation:ar-voice-wave .5s ease-in-out infinite alternate}' +
      '@keyframes ar-voice-wig{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}@keyframes ar-voice-wave{from{opacity:.25}to{opacity:1}}' +
      'html.ar-calm .ar-voice.talk svg,html.ar-calm .ar-voice.talk .w2{animation:none}' +
      '.ar-ctl-box{position:relative}';
    document.head.appendChild(s);
  }
  function speakerOn(cardEl, lines) {
    const box = cardEl && (cardEl.querySelector('.ar-ctl-box') || cardEl.firstChild);
    if (!box || box.querySelector('.ar-voice')) return;
    style();
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ar-voice'; b.setAttribute('aria-label', 'Hear it again'); b.innerHTML = SPEAKER;
    // (the card starts the game on pointerdown: this button keeps its taps to itself)
    const keep = (e) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); };
    b.addEventListener('pointerdown', (e) => { keep(e); say(lines, { force: true }); });
    b.addEventListener('click', keep);
    b.addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'Space') { keep(e); say(lines, { force: true }); } });
    box.appendChild(b);
    live = b;
  }

  // called by the how-to card (shared.js showControls): { game, steps, touch, thumb, card }
  // (Dec 17, playtester) a phone held upright: the big "turn the phone" picture covers the card, so the child
  // can't see what the voice talks about. Then the voice waits (and so does other speech) until the phone is
  // turned or a grown-up taps "play upright", and reads it as soon as the card can be seen.
  let waitObs = null;
  const covered = () => !!document.body && document.body.classList.contains('ar-turnshow');
  function unwait() { if (waitObs) { try { waitObs.disconnect(); } catch (e) { /* fine */ } waitObs = null; } V.waiting = false; }
  V.howTo = function (a) {
    if (!a || !on()) return false;                  // (switched off in the Parent corner: no voice, no speaker button)
    const lines = linesFor(a);
    if (!lines.length) return false;
    card = a.card || null;
    if (card) speakerOn(card, lines);
    unwait();
    // (the game puts the turn picture up a frame or two after the card: look a moment later)
    const id = ++job, mycard = card;
    try { real && real.cancel(); } catch (e) { /* fine */ }
    held = []; holding = true; V.waiting = true;
    const go = () => { unwait(); if (id !== job) return; if ((mycard && !mycard.isConnected) || !say(lines)) release(); };
    setTimeout(() => {
      if (id !== job) return;
      if (!covered() || typeof MutationObserver !== 'function') return go();
      waitObs = new MutationObserver(() => { if (!covered()) go(); });
      waitObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }, 150);
    return true;
  };
  V.known = (game, text) => LINES[game + '|' + text] != null;   // (tests: every card step has words written for it)
  V.say = say;
  V.stop = () => stop(false);

  // iPhones + iPads only let a page talk after a tap that asked to talk once: say nothing
  // (volume 0) on the very first touch, so the how-to can talk later
  let unlocked = false;
  function unlock() {
    if (unlocked || !SS) return;
    unlocked = true;
    try { if (!SS.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; mine.add(u); real.speak(u); } } catch (e) { /* fine */ }
    removeEventListener('pointerdown', unlock, true); removeEventListener('keydown', unlock, true);
  }
  if (/iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document) {
    addEventListener('pointerdown', unlock, true); addEventListener('keydown', unlock, true);
  }
  // leaving the page or hiding it: stop talking
  addEventListener('pagehide', () => stop(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(true); });

  window.ArcadeVoice = V;
  // a how-to that opened before this file had loaded (shared.js keeps it in __voiceWait)
  const w = window.__voiceWait; window.__voiceWait = null;
  if (w && w.card && w.card.isConnected && performance.now() - (w.at || 0) < 3000) V.howTo(w);
})();
