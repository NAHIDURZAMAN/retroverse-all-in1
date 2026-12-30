/* =========================================================
   122 · KEYBOARD KNIGHTS: game.js
   Type the words to stop the ink blots before they reach the castle.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 levels → 2 helpers and sound → 3 blots and typing
             → 4 controls → 5 drawing → 6 shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'keyboard-knights', font: 'Palatino, "Palatino Linotype", "Book Antiqua", Georgia, serif' };

/* ---------------------------------------------------------
   1. Levels. words: what the blots carry. count: blots in the level.
   speed: walking speed (units/s) · gap: seconds between blots · max: blots at once
   runner / shield: every n-th blot is a fast one / needs two words · boss: words the last one needs
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'The Home Row', text: 'Your fingers rest on A S D F and J K L. Type a blot’s word to stop it.', count: 10, speed: 17, gap: 3.6, max: 3,
    words: 'as ask add all dad dash fall fad flask glad glass half hall has sad sash salad lad lass shall flag gala' },
  { name: 'The Top Row', text: 'Reach up for E, R, T, I and O.', count: 13, speed: 18, gap: 3.3, max: 3,
    words: 'tree rope pour quiet write round your tire ripe pie toe out ore wet yet the hero equip idea old letter poetry' },
  { name: 'The Bottom Row', text: 'Now the low keys: C, V, B, N and M.', count: 15, speed: 19, gap: 3.1, max: 4,
    words: 'cave moon bread name verb van cabin zebra box mint nib calm vine bench exam zinc mango novel bacon coin' },
  { name: 'Swift Scouts', text: 'Small blots run fast. Catch them first!', count: 18, speed: 20, gap: 2.8, max: 4, runner: 3,
    words: 'owl fox jay hen ant bee elk ram cat dog pig rat cow yak emu bat gnu koi newt hare wolf lynx mole toad' },
  { name: 'Wax Shields', text: 'A blot with a shield needs two words. Press Enter when the horn is ready to push them all back.', count: 18, speed: 20, gap: 3.2, max: 4, shield: 3,
    words: 'sword helm lance armor banner crown guard tower moat gate king queen page squire horse shield flag drum quest inn' },
  { name: 'The Market Road', text: 'Longer words. Steady fingers win.', count: 20, speed: 19, gap: 3.1, max: 4, runner: 5,
    words: 'apple butter candle pepper basket ribbon kettle honey lemon onion carrot walnut ginger turnip saddle pillow jacket mitten' },
  { name: 'Misty Marsh', text: 'Scouts and shields march together.', count: 22, speed: 21, gap: 2.8, max: 4, runner: 4, shield: 5,
    words: 'mist reed frog marsh puddle heron swamp lily boat oar fog dusk pond eel snail willow cattail ripple drizzle' },
  { name: 'Dragon Weather', text: 'Stormy words with tricky letters.', count: 24, speed: 21, gap: 2.8, max: 5, runner: 4, shield: 6,
    words: 'thunder blizzard cyclone hail jolt zigzag quake sizzle frost gust vapor whirl lightning monsoon rumble squall avalanche ember' },
  { name: 'The Long Night', text: 'A great many blots. Use the horn wisely.', count: 25, speed: 21, gap: 2.9, max: 4, runner: 4, shield: 6,
    words: 'lantern shadow whisper midnight comet orbit planet silver velvet journey kingdom riddle goblet harvest beacon quill yonder ivy' },
  { name: 'The Great Blot', text: 'The spilled inkwell itself! It needs six words.', count: 22, speed: 22, gap: 2.8, max: 4, runner: 4, shield: 5, boss: 6,
    words: 'valiant courage fortress chivalry parchment scribble inkwell triumph legend noble oath keep rally defend victory herald jousting emblem' },
];
const starRules = () => ['Hold the castle', 'Lose no hearts', 'Type with 92% accuracy or better'];

/* ---------------------------------------------------------
   2. Helpers and sound
   --------------------------------------------------------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const $ = (id) => document.getElementById(id);
const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/** A small seeded random number generator (mulberry32), so tests can repeat a game exactly. */
function makeRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let random = Math.random;
const rand = (a, b) => a + random() * (b - a);
const pick = (list) => list[Math.floor(random() * list.length)];

/** Path of a rounded rectangle (works in browsers without ctx.roundRect). */
function roundRect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function circle(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds - m * 60);
  return m + ':' + (s < 10 ? '0' : '') + s;
}

/* ---------------------------------------------------------
   Sound: every effect is made in code with the Web Audio API
   --------------------------------------------------------- */
const sound = {
  ctx: null, master: null, noiseBuffer: null, on: true,

  /** Browsers only allow sound after a click or key press, so this is called from one. */
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.4;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, len);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },

  /** One note. slideTo bends the pitch; delay starts it later (seconds). */
  tone(freq, dur, type = 'square', vol = 0.15, slideTo = 0, delay = 0) {
    if (!this.ctx || !this.on || game.silent) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  /** A burst of filtered noise: hits, puffs and explosions. */
  noise(dur, vol = 0.3, freq = 1000) {
    if (!this.ctx || !this.on || game.silent) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur);
  },

  click() { this.tone(520, 0.05, 'triangle', 0.12); },
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.2, 0, i * 0.11)); },
  lose() { [392, 330, 247].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.2, f * 0.85, i * 0.2)); },
};

/* ---------------------------------------------------------
   Particles and floating words (only decoration: they never
   change the rules, so they use Math.random, not random)
   --------------------------------------------------------- */
const particles = [];
const floaters = [];

function burst(x, y, color, count = 10, speed = 140, size = 3) {
  if (game.silent) return;
  if (reduceMotion) count = Math.ceil(count / 3);
  for (let i = 0; i < count && particles.length < 400; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const life = 0.35 + Math.random() * 0.4;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color, size: size * (0.6 + Math.random() * 0.8) });
  }
}

function floatText(text, x, y, color) {
  if (!game.silent) floaters.push({ text, x, y, color, life: 0.9 });
}

function updateEffects(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    floaters[i].life -= dt;
    floaters[i].y -= 40 * dt;
    if (floaters[i].life <= 0) floaters.splice(i, 1);
  }
}

function drawEffects(c) {
  for (const p of particles) {
    c.globalAlpha = clamp(p.life / p.max, 0, 1);
    c.fillStyle = p.color;
    c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  c.font = 'bold 17px ' + INFO.font;
  c.textAlign = 'center';
  for (const f of floaters) {
    c.globalAlpha = clamp(f.life * 2, 0, 1);
    c.fillStyle = f.color;
    c.fillText(f.text, f.x, f.y);
  }
  c.globalAlpha = 1;
}

/* ---------------------------------------------------------
   3. Blots and typing
   --------------------------------------------------------- */
const WALL = 436;              // the y where a blot reaches the castle
const SPAWN = 34;              // the y where blots appear
const LANES = [62, 151, 240, 329, 418];
const HORN_NEED = 8;           // words cleared to charge the horn
let S = null;

function setupLevel(level) {
  S = {
    level, pool: level.words.split(' '), blots: [], target: null, spawned: 0, next: 0.6, hearts: 3, score: 0,
    right: 0, wrong: 0, streak: 0, horn: 0, time: 0, recent: [], arrows: [], shake: 0, blast: 0, lane: -1,
  };
}

const total = () => S.level.count + (S.level.boss ? 1 : 0);
const accuracy = () => (S.right + S.wrong ? S.right / (S.right + S.wrong) : 1);
const starsFor = (hearts, acc) => 1 + (hearts >= 3 ? 1 : 0) + (acc >= 0.92 ? 1 : 0);

/** A word whose first letter no other blot is showing, so one key press always picks one blot. */
function pickWord(short) {
  const used = new Set(S.blots.map((b) => b.word[0]));
  let list = S.pool.filter((w) => !used.has(w[0]));
  const fresh = list.filter((w) => !S.recent.includes(w));
  if (fresh.length) list = fresh;
  if (short && list.length) {
    const least = Math.max(4, Math.min(...list.map((w) => w.length)));
    list = list.filter((w) => w.length <= least);
  }
  if (!list.length) return null;
  const word = pick(list);
  S.recent.push(word);
  if (S.recent.length > 8) S.recent.shift();
  return word;
}

function spawnBlot() {
  const L = S.level;
  const n = S.spawned + 1;
  const boss = L.boss && n === total();
  const runner = !boss && L.runner && n % L.runner === 0;
  const shield = !boss && !runner && L.shield && n % L.shield === 0;
  const word = pickWord(runner);
  if (!word) return false;
  let lane = Math.floor(random() * LANES.length);
  if (lane === S.lane) lane = (lane + 2) % LANES.length;
  S.lane = lane;
  S.blots.push({
    word, typed: 0, x: boss ? W / 2 : LANES[lane], y: SPAWN, kind: boss ? 'boss' : runner ? 'runner' : shield ? 'shield' : 'walker',
    hp: boss ? L.boss : shield ? 2 : 1, speed: L.speed * (boss ? 0.34 : runner ? 1.45 : shield ? 0.85 : 1), seed: random() * 9,
  });
  S.spawned = n;
  return true;
}

function updateGame(dt) {
  S.time += dt;
  S.shake = Math.max(0, S.shake - dt);
  S.blast = Math.max(0, S.blast - dt);
  S.next -= dt;
  const boss = S.level.boss && S.spawned === total() - 1;
  if (S.spawned < total() && S.blots.length < S.level.max && (S.next <= 0 || !S.blots.length) && (!boss || S.blots.length < 2)) {
    S.next = spawnBlot() ? S.level.gap : 0.5;
  }
  for (const b of S.blots) b.y += b.speed * dt;
  for (const b of S.blots.filter((k) => k.y >= WALL)) {
    removeBlot(b);
    S.hearts -= b.kind === 'boss' ? 3 : 1;
    S.shake = 0.4;
    burst(b.x, WALL, '#8a2b2b', 22, 190, 6);
    floatText('The wall is hit!', W / 2, WALL - 30, '#8a2b2b');
    sound.noise(0.35, 0.4, 500);
  }
  for (const a of S.arrows) a.t += dt * 6;
  S.arrows = S.arrows.filter((a) => a.t < 1);
  checkOver();
}

function checkOver() {
  if (game.state !== 'playing') return;
  if (S.hearts <= 0) {
    S.hearts = 0;
    endLevel({ stars: 0, score: S.score, title: 'The castle is inked', reason: `${total() - S.spawned + S.blots.length} blots were still marching` });
  } else if (S.spawned >= total() && !S.blots.length) {
    S.score += S.hearts * 100 + Math.round(accuracy() * 200);
    endLevel({ stars: starsFor(S.hearts, accuracy()), score: S.score, title: 'Well typed, Sir!', reason: `Accuracy ${Math.round(accuracy() * 100)}% in ${formatTime(S.time)}` });
  }
}

function removeBlot(b) {
  const at = S.blots.indexOf(b);
  if (at >= 0) S.blots.splice(at, 1);
  if (S.target === b) S.target = null;
}

function miss() {
  S.wrong++;
  S.streak = 0;
  S.shake = 0.15;
  sound.tone(160, 0.12, 'sawtooth', 0.12);
}

/** One letter from the keyboard or the drawn keys. */
function typeLetter(ch) {
  if (game.state !== 'playing') return;
  let b = S.target;
  if (!b) {
    b = S.blots.find((k) => k.word[0] === ch);
    if (!b) { miss(); return; }
    S.target = b;
    b.typed = 0;
  }
  if (b.word[b.typed] !== ch) { miss(); return; }
  b.typed++;
  S.right++;
  S.streak++;
  S.score += 10 + Math.min(10, Math.floor(S.streak / 5));
  S.arrows.push({ x: b.x, y: b.y, t: 0 });
  sound.tone(480 + Math.min(12, b.typed) * 45, 0.05, 'triangle', 0.14);
  if (b.typed === b.word.length) strike(b);
}

/** A whole word is typed: the blot loses a shield or bursts. */
function strike(b) {
  S.target = null;
  S.horn = Math.min(HORN_NEED, S.horn + 1);
  b.hp--;
  const next = b.hp > 0 ? (S.blots.splice(S.blots.indexOf(b), 1), pickWord(false)) : null;
  if (next) {
    S.blots.push(b);
    b.word = next;
    b.typed = 0;
    b.y = Math.max(SPAWN, b.y - (b.kind === 'boss' ? 42 : 48));
    burst(b.x, b.y, '#c99a2e', 12, 150, 4);
    sound.tone(300, 0.15, 'square', 0.1, 150);
  } else {
    removeBlot(b);
    S.score += 25;
    burst(b.x, b.y, '#2a2140', b.kind === 'boss' ? 60 : 18, 170, 6);
    sound.noise(0.18, 0.25, 900);
  }
  checkOver();
}

function releaseTarget() {
  if (S.target) S.target.typed = 0;
  S.target = null;
}

function soundHorn() {
  if (game.state !== 'playing' || S.horn < HORN_NEED) return false;
  S.horn = 0;
  S.blast = 0.6;
  for (const b of S.blots) b.y = Math.max(SPAWN, b.y - (b.kind === 'boss' ? 70 : 150));
  floatText('TA-RAAA!', W / 2, WALL - 40, '#8a5a00');
  [392, 523, 659].forEach((f, i) => sound.tone(f, 0.25, 'sawtooth', 0.1, 0, i * 0.08));
  return true;
}

/* ---------------------------------------------------------
   4. Controls. While playing, letters are for typing, so
   sound is on 0 (M still works on every other screen).
   --------------------------------------------------------- */
const KB_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const KB_TOP = 514;
const KEY_W = 46;
const KEY_H = 62;
const HORN_BOX = { x: 140, y: 470, w: 200, h: 36 };
const BACK_BOX = { x: 407, y: KB_TOP + 2 * (KEY_H + 4), w: 63, h: KEY_H };
const keyBoxes = KB_ROWS.flatMap((row, r) => [...row].map((ch, i) => ({
  ch, x: (W - row.length * (KEY_W + 2) + 2) / 2 + i * (KEY_W + 2), y: KB_TOP + r * (KEY_H + 4), w: KEY_W, h: KEY_H,
})));
let lastKey = { ch: '', at: -1 };

function onKey(key) {
  if (/^[a-z]$/.test(key)) { lastKey = { ch: key, at: S.time }; typeLetter(key); return true; }
  if (key === 'Enter' || key === ' ') { soundHorn(); return true; }
  if (key === 'Backspace' || key === 'Tab') { releaseTarget(); return true; }
  if (key === '0') { toggleSound(); return true; }
  return false;
}
function onPress() {}

const inside = (box, x, y) => x >= box.x - 1 && x <= box.x + box.w + 1 && y >= box.y - 2 && y <= box.y + box.h + 2;

function onPointer(type, x, y) {
  if (type !== 'down') return;
  const key = keyBoxes.find((k) => inside(k, x, y));
  if (key) { lastKey = { ch: key.ch, at: S.time }; typeLetter(key.ch); return; }
  if (inside(HORN_BOX, x, y)) soundHorn();
  else if (inside(BACK_BOX, x, y)) releaseTarget();
}

const hudValues = () => [['Blots', total() - S.spawned + S.blots.length], ['Hearts', '♥'.repeat(Math.max(0, S.hearts)) || '–'], ['Accuracy', Math.round(accuracy() * 100) + '%'], ['Score', S.score]];

/* ---------------------------------------------------------
   5. Drawing: a storybook page with spilled ink
   --------------------------------------------------------- */
function drawBlot(c, b, time) {
  const size = b.kind === 'boss' ? 44 : b.kind === 'runner' ? 15 : 21;
  const wob = reduceMotion ? 0 : Math.sin(time * 6 + b.seed);
  c.save();
  c.translate(b.x, b.y);
  c.fillStyle = b.kind === 'runner' ? '#40306b' : '#231b38';
  // legs, then a splashy body
  for (const s of [-1, 1]) { circle(c, s * size * 0.45, size * 0.85 + s * wob * 3, size * 0.22); c.fill(); }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + b.seed;
    circle(c, Math.cos(a) * size * 0.8, Math.sin(a) * size * 0.7, size * (0.26 + 0.08 * ((i + Math.floor(b.seed)) % 3))); c.fill();
  }
  circle(c, 0, 0, size * 0.86); c.fill();
  c.fillStyle = '#fff8e6';
  for (const s of [-1, 1]) { circle(c, s * size * 0.33, -size * 0.1, size * 0.22); c.fill(); }
  c.fillStyle = '#111';
  for (const s of [-1, 1]) { circle(c, s * size * 0.3, -size * 0.05, size * 0.1); c.fill(); }
  if (b.kind === 'shield' && b.hp > 1) {
    c.fillStyle = '#a5322f'; circle(c, size * 0.75, size * 0.35, 11); c.fill();
    c.strokeStyle = '#f0c75e'; c.lineWidth = 2; c.stroke();
  }
  if (b.kind === 'boss') {
    c.fillStyle = '#e3b23c';
    c.beginPath(); c.moveTo(-24, -34); c.lineTo(-28, -62); c.lineTo(-12, -48); c.lineTo(0, -66); c.lineTo(12, -48); c.lineTo(28, -62); c.lineTo(24, -34); c.closePath(); c.fill();
    for (let i = 0; i < b.hp; i++) { c.fillStyle = '#a5322f'; circle(c, (i - (b.hp - 1) / 2) * 13, size + 16, 5); c.fill(); }
  }
  c.restore();
}

/** The word on a paper banner above the blot; typed letters turn red. */
function drawBanner(c, b) {
  const active = S.target === b;
  c.font = 'bold 19px ' + INFO.font;
  c.textAlign = 'left';
  const tw = c.measureText(b.word).width;
  const x = clamp(b.x - tw / 2, 10, W - tw - 10);
  const y = Math.max(20, b.y - (b.kind === 'boss' ? 82 : 38));
  c.fillStyle = active ? '#fff3b0' : '#fffaf0';
  roundRect(c, x - 7, y - 17, tw + 14, 24, 5); c.fill();
  c.strokeStyle = active ? '#a5322f' : '#8a7355'; c.lineWidth = active ? 2.5 : 1; c.stroke();
  const done = b.word.slice(0, b.typed);
  c.fillStyle = '#b3261e';
  c.fillText(done, x, y);
  c.fillStyle = '#2b2118';
  c.fillText(b.word.slice(b.typed), x + c.measureText(done).width, y);
}

function drawCastle(c) {
  c.fillStyle = '#8d8478';
  c.fillRect(0, WALL + 8, W, 24);
  for (let x = 4; x < W; x += 40) c.fillRect(x, WALL - 4, 24, 14);
  c.strokeStyle = '#6b6257'; c.lineWidth = 1;
  for (let x = 20; x < W; x += 34) { c.beginPath(); c.moveTo(x, WALL + 10); c.lineTo(x, WALL + 32); c.stroke(); }
  // three little knights on the wall
  for (const x of [70, 240, 410]) {
    c.fillStyle = '#3d5a80'; roundRect(c, x - 9, WALL - 2, 18, 22, 6); c.fill();
    c.fillStyle = '#c9ced6'; circle(c, x, WALL - 9, 10); c.fill();
    c.fillStyle = '#2b2118'; c.fillRect(x - 7, WALL - 11, 14, 3);
    c.fillStyle = '#a5322f'; c.fillRect(x - 2, WALL - 26, 4, 9);
  }
}

function drawKeyboard(c) {
  const next = S.target ? S.target.word[S.target.typed] : '';
  const firsts = S.target ? '' : S.blots.map((b) => b.word[0]).join('');
  c.textAlign = 'center';
  for (const k of keyBoxes) {
    const flash = lastKey.ch === k.ch && S.time - lastKey.at < 0.12;
    c.fillStyle = flash ? '#a5322f' : k.ch === next ? '#f0c75e' : firsts.includes(k.ch) ? '#f6e3ac' : '#fffaf0';
    roundRect(c, k.x, k.y, k.w, k.h, 8); c.fill();
    c.strokeStyle = '#6b5436'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = flash ? '#fff' : '#2b2118';
    c.font = 'bold 26px ' + INFO.font;
    c.fillText(k.ch.toUpperCase(), k.x + k.w / 2, k.y + k.h / 2 + 9);
    if (k.ch === 'f' || k.ch === 'j') c.fillRect(k.x + k.w / 2 - 8, k.y + k.h - 9, 16, 3);
  }
  c.fillStyle = '#fffaf0'; roundRect(c, BACK_BOX.x, BACK_BOX.y, BACK_BOX.w, BACK_BOX.h, 8); c.fill();
  c.strokeStyle = '#6b5436'; c.stroke();
  c.fillStyle = '#2b2118'; c.font = '24px ' + INFO.font; c.fillText('⌫', BACK_BOX.x + BACK_BOX.w / 2, BACK_BOX.y + 40);

  const ready = S.horn >= HORN_NEED;
  c.fillStyle = '#6b5436'; roundRect(c, HORN_BOX.x, HORN_BOX.y, HORN_BOX.w, HORN_BOX.h, 10); c.fill();
  c.fillStyle = ready ? '#f0c75e' : '#9c7d4f';
  if (S.horn > 0) { roundRect(c, HORN_BOX.x, HORN_BOX.y, HORN_BOX.w * S.horn / HORN_NEED, HORN_BOX.h, 10); c.fill(); }
  c.fillStyle = ready ? '#2b2118' : '#fffaf0'; c.font = 'bold 16px ' + INFO.font;
  c.fillText(ready ? '📯 Sound the horn! (Enter)' : `Horn ${S.horn} / ${HORN_NEED}`, W / 2, HORN_BOX.y + 24);
}

function drawGame(c, time) {
  c.fillStyle = '#efe0bd';
  c.fillRect(0, 0, W, H);
  c.save();
  if (S.shake > 0 && !reduceMotion) c.translate(Math.sin(time * 90) * 4, 0);
  // Painted hills and a winding road
  c.fillStyle = '#c9d39a';
  c.beginPath(); c.moveTo(0, 150); c.quadraticCurveTo(120, 80, 260, 160); c.quadraticCurveTo(370, 215, 480, 130); c.lineTo(480, WALL + 10); c.lineTo(0, WALL + 10); c.fill();
  c.fillStyle = '#b7c681';
  c.beginPath(); c.moveTo(0, 300); c.quadraticCurveTo(150, 220, 300, 310); c.quadraticCurveTo(400, 370, 480, 290); c.lineTo(480, WALL + 10); c.lineTo(0, WALL + 10); c.fill();
  c.strokeStyle = '#dcc48f'; c.lineWidth = 34;
  c.beginPath(); c.moveTo(270, 110); c.bezierCurveTo(90, 210, 420, 300, 240, WALL); c.stroke();
  c.fillStyle = '#7f9a5a';
  for (const [x, y] of [[34, 200], [446, 236], [60, 360], [420, 385], [190, 250], [330, 180]]) { c.beginPath(); c.moveTo(x, y - 22); c.lineTo(x + 13, y + 8); c.lineTo(x - 13, y + 8); c.fill(); }
  drawCastle(c);
  for (const b of S.blots) drawBlot(c, b, time);
  for (const b of S.blots) if (b !== S.target) drawBanner(c, b);
  if (S.target) drawBanner(c, S.target);
  c.strokeStyle = '#5a3a1a'; c.lineWidth = 3;
  for (const a of S.arrows) {
    const x = lerp(240, a.x, a.t), y = lerp(WALL - 14, a.y, a.t);
    const ang = Math.atan2(a.y - (WALL - 14), a.x - 240);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(ang) * 22, y - Math.sin(ang) * 22); c.stroke();
  }
  if (S.blast > 0) {
    c.strokeStyle = `rgba(214,158,46,${clamp(S.blast, 0, 1)})`; c.lineWidth = 10;
    c.beginPath(); c.arc(W / 2, WALL, (0.6 - S.blast) * 800 + 20, Math.PI, Math.PI * 2); c.stroke();
  }
  c.restore();
  c.fillStyle = '#d9c393';
  c.fillRect(0, WALL + 32, W, H - WALL - 32);
  drawKeyboard(c);
}

/* ---------------------------------------------------------
   6. Shared shell: saving, screens, input, main loop
   Saving: unlocked level, stars and best score per level
   --------------------------------------------------------- */
const STORAGE_KEY = 'retroverse:' + INFO.id;
let progress = { unlocked: 1, levels: {} };

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, unlocked: progress.unlocked, levels: progress.levels, soundOn: sound.on,
    }));
  } catch (e) { /* private mode: play without saving */ }
}

/** Reads the save and checks every value, so a damaged save can't break the game. */
function loadProgress() {
  progress = { unlocked: 1, levels: {} };
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || data.version !== 1) return;
  const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
  progress.unlocked = Math.max(1, whole(data.unlocked, LEVELS.length));
  if (typeof data.soundOn === 'boolean') sound.on = data.soundOn;
  for (let n = 1; n <= LEVELS.length; n++) {
    const l = data.levels && data.levels[n];
    if (l && whole(l.stars, 3) > 0) progress.levels[n] = { stars: whole(l.stars, 3), best: whole(l.best, 1e9) };
  }
}

const totalStars = () => Object.values(progress.levels).reduce((sum, l) => sum + l.stars, 0);

/* ---------------------------------------------------------
   Screens
   game.state: menu · levels · intro · playing · paused · ending · result
   --------------------------------------------------------- */
const game = { state: 'menu', level: 0, silent: false, result: null, endTimer: 0 };
const TIMING = { ending: 0.9 };      // seconds between the last move and the result screen
const canvas = $('game');
const ctx = canvas.getContext('2d');
let view = 1;                        // canvas pixels per game unit

function showScreen(state) {
  game.state = state;
  const screen = state === 'ending' ? 'playing' : state;
  document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === 'screen-' + screen));
  document.body.dataset.state = screen;
  releaseControls();
  const active = $('screen-' + screen);
  const focus = active && (active.querySelector('[data-focus]:not(.hidden)') || active.querySelector('button'));
  if (focus) focus.focus({ preventScroll: true });
  else if (document.activeElement) document.activeElement.blur();
}

function showMenu() {
  $('total-stars').textContent = totalStars() + ' / ' + LEVELS.length * 3 + ' ★';
  showScreen('menu');
}

function showLevels() {
  const grid = $('level-grid');
  grid.textContent = '';
  LEVELS.forEach((level, i) => {
    const saved = progress.levels[i + 1];
    const stars = saved ? saved.stars : 0;
    const open = i < progress.unlocked;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'level-tile';
    b.disabled = !open;
    b.innerHTML = `<b>${open ? i + 1 : '🔒'}</b><span>${level.name}</span><i>${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</i>`;
    b.setAttribute('aria-label', `Level ${i + 1}, ${level.name}, ${open ? stars + ' of 3 stars' : 'locked'}`);
    if (i === Math.min(progress.unlocked, LEVELS.length) - 1) b.dataset.focus = '';
    b.addEventListener('click', () => { sound.click(); showIntro(i); });
    grid.appendChild(b);
  });
  showScreen('levels');
}

function showIntro(index) {
  game.level = index;
  const level = LEVELS[index];
  $('intro-number').textContent = `Level ${index + 1} of ${LEVELS.length}`;
  $('intro-title').textContent = level.name;
  $('intro-text').textContent = level.text;
  $('intro-stars').innerHTML = starRules(level).map((rule) => `<li>★ ${rule}</li>`).join('');
  showScreen('intro');
}

function startLevel(index) {
  game.level = index;
  begin(LEVELS[index]);
}

function begin(level) {
  particles.length = 0;
  floaters.length = 0;
  game.result = null;
  setupLevel(level);
  $('hud-level').textContent = `${game.level + 1} · ${level.name}`;
  showScreen('playing');
  updateHud();
}

const restart = () => startLevel(game.level);

function pauseGame() {
  if (game.state === 'playing') showScreen('paused');
}

function resumeGame() {
  if (game.state === 'paused') { lastFrame = 0; showScreen('playing'); }
}

/** Called by the rules when a level is over. stars: 0 = not cleared. */
function endLevel({ stars, score, title, reason }) {
  if (game.state !== 'playing') return;
  score = Math.max(0, Math.round(score));
  const won = stars > 0;
  let record = false;
  if (won) {
    const n = game.level + 1;
    const old = progress.levels[n] || { stars: 0, best: 0 };
    record = score > old.best;
    progress.levels[n] = { stars: Math.max(stars, old.stars), best: Math.max(score, old.best) };
    progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, n + 1));
  }
  game.result = { won, stars, score, title, reason, record };
  saveProgress();
  if (won) sound.win(); else sound.lose();
  game.endTimer = TIMING.ending;
  game.state = 'ending';
  releaseControls();
}

function showResult() {
  const r = game.result;
  $('result-title').textContent = r.title || (r.won ? 'Level clear!' : 'Try again!');
  $('result-reason').textContent = r.reason || '';
  $('result-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= r.stars ? 'on' : ''}">★</span>`).join('');
  $('result-stars').setAttribute('aria-label', r.stars + ' of 3 stars');
  $('result-score').textContent = 'Score: ' + r.score;
  $('result-record').classList.toggle('hidden', !r.record);
  $('next-btn').classList.toggle('hidden', !r.won || game.level + 1 >= LEVELS.length);
  showScreen('result');
}

function goBack() {
  if (game.state === 'playing') pauseGame();
  else if (game.state === 'levels') showMenu();
  else if (game.state === 'paused' || game.state === 'result') showLevels();
  else if (game.state === 'intro') showLevels();
}

function toggleSound() {
  sound.on = !sound.on;
  updateSoundButtons();
  saveProgress();
  sound.click();
}

function updateSoundButtons() {
  document.querySelectorAll('.sound-btn').forEach((b) => {
    b.textContent = sound.on ? '🔊' : '🔇';
    b.setAttribute('aria-pressed', String(sound.on));
  });
}

function updateHud() {
  hudValues().forEach(([label, value], i) => {
    const cell = $('hud-' + i);
    if (cell.dataset.label !== label) { cell.dataset.label = label; cell.firstChild.textContent = label; }
    if (cell.lastChild.textContent !== String(value)) cell.lastChild.textContent = value;
  });
}

/* ---------------------------------------------------------
   Input: keyboard, on-screen buttons and the canvas itself
   keys.left, keys.fire … are true while held down
   --------------------------------------------------------- */
const keys = { left: false, right: false, up: false, down: false, fire: false };
const KEY_MAP = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
  ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ' ': 'fire', Enter: 'fire',
};

function releaseControls() {
  for (const k in keys) keys[k] = false;
  document.querySelectorAll('.touch-btn.held').forEach((b) => b.classList.remove('held'));
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  sound.init();
  if (key === 'Escape') { goBack(); return; }
  if (game.state === 'playing') {
    // Every letter belongs to the typing, so nothing else listens to them here
    if (!e.repeat && onKey(key)) e.preventDefault();
    return;
  }
  if (key === 'm') { if (!e.repeat) toggleSound(); return; }
  if (key === 'p' && game.state === 'paused') { resumeGame(); return; }
  if (key === 'r' && (game.state === 'paused' || game.state === 'result')) { restart(); return; }
  // Arrow keys walk through the buttons of the open screen
  const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[key];
  const screen = document.querySelector('.screen.active');
  if (step && screen) {
    const list = [...screen.querySelectorAll('button:not(:disabled):not(.hidden)')];
    const at = list.indexOf(document.activeElement);
    if (list.length) list[(at + step + list.length) % list.length].focus();
    e.preventDefault();
  }
});

document.addEventListener('keyup', (e) => {
  const action = KEY_MAP[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (action) keys[action] = false;
});

document.querySelectorAll('.touch-btn').forEach((b) => {
  const action = b.dataset.control;
  const release = () => { keys[action] = false; b.classList.remove('held'); };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.init();
    if (game.state !== 'playing') return;
    keys[action] = true;
    b.classList.add('held');
    onPress(action);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => b.addEventListener(type, release));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
});

/** Turns a mouse or finger position into game units and passes it to the rules. */
function sendPointer(type, e) {
  if (game.state !== 'playing') return;
  const box = canvas.getBoundingClientRect();
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType);
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.init();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer */ }
  sendPointer('down', e);
});
canvas.addEventListener('pointermove', (e) => sendPointer('move', e));
canvas.addEventListener('pointerup', (e) => sendPointer('up', e));
canvas.addEventListener('pointercancel', (e) => sendPointer('up', e));

/** Connects a button to what it does. */
function bind(id, action) {
  $(id).addEventListener('click', () => { sound.init(); sound.click(); action(); });
}
bind('play-btn', () => (progress.unlocked === 1 && totalStars() === 0 ? showIntro(0) : showLevels()));
bind('levels-btn', showLevels);
bind('levels-back', showMenu);
bind('intro-start', () => startLevel(game.level));
bind('intro-back', showLevels);
bind('pause-btn', pauseGame);
bind('resume-btn', resumeGame);
bind('restart-btn', () => restart());
bind('quit-btn', goBack);
bind('next-btn', () => showIntro(game.level + 1));
bind('retry-btn', () => restart());
bind('result-back', goBack);
document.querySelectorAll('.sound-btn').forEach((b) => b.addEventListener('click', () => { sound.init(); toggleSound(); if (game.state === 'playing') b.blur(); }));

window.addEventListener('blur', releaseControls);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

/* ---------------------------------------------------------
   Canvas size: as large as fits, sharp on high-density screens
   --------------------------------------------------------- */
function resize() {
  const bars = $('hud').offsetHeight + $('touch').offsetHeight + 24;
  const scale = Math.max(0.2, Math.min((window.innerWidth - 16) / W, (window.innerHeight - bars) / H, 1.6));
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
  $('hud').style.width = Math.max(Math.floor(W * scale), Math.min(window.innerWidth - 16, 340)) + 'px';
  canvas.width = Math.floor(W * scale * density);
  canvas.height = Math.floor(H * scale * density);
  view = canvas.width / W;
}
window.addEventListener('resize', resize);

/* ---------------------------------------------------------
   Main loop: the rules always move in equal steps of 1/120 s,
   so the game plays the same on slow and fast screens
   --------------------------------------------------------- */
const STEP = 1 / 120;
let lastFrame = 0;
let unspent = 0;     // time not yet simulated

function frame(now) {
  requestAnimationFrame(frame);
  const dt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0;
  lastFrame = now;
  if (game.state === 'playing') {
    unspent += dt;
    while (unspent >= STEP && game.state === 'playing') { unspent -= STEP; updateGame(STEP); }
    updateHud();
  } else {
    unspent = 0;
  }
  if (game.state === 'ending' && (game.endTimer -= dt) <= 0) showResult();
  if (game.state === 'playing' || game.state === 'ending') updateEffects(dt);
  if (game.state !== 'paused') drawFrame(now / 1000);
}

function drawFrame(time) {
  ctx.setTransform(view, 0, 0, view, 0, 0);
  drawGame(ctx, time);
  drawEffects(ctx);
}

/* ---------------------------------------------------------
   Start-up
   --------------------------------------------------------- */
loadProgress();
updateSoundButtons();
setupLevel(LEVELS[0]);     // a first scene to show behind the menu
resize();
showMenu();
requestAnimationFrame(frame);
