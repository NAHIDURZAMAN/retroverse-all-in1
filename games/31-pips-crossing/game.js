/* =========================================================
   31 · PIP'S CROSSING: game.js
   A hedgehog hops home over roads, rivers and railways.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building the rows
             → hopping → drawing → shared shell
   ========================================================= */
'use strict';

const COLS = 9;
const CELL = 52;
const W = COLS * CELL;
const H = 14 * CELL;
const INFO = { id: 'pips-crossing', font: '"Trebuchet MS", Nunito, Ubuntu, "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. Every letter is one row, from the start to Pip's home:
     g – grass · r – road · w – river with logs · l – pond with lily pads (some sink) · t – railway
   speed: of everything that moves (1 = normal) · busy: how close together the cars are (0–1)
   par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Garden Gate', text: 'One hop at a time. Wait for a gap, then go!', rows: 'ggrgrggrrggrgg', speed: 0.8, busy: 0.1, par: 25 },
  { name: 'Market Street', text: 'Wider roads. The grass in between is always safe.', rows: 'ggrrggrrrggrrgrrgg', speed: 0.9, busy: 0.3, par: 30 },
  { name: 'The Little River', text: 'Hedgehogs can’t swim well. Hop from log to log.', rows: 'ggwwggrrggwwwggrgg', speed: 0.85, busy: 0.3, par: 32 },
  { name: 'Lily Pond', text: 'Lily pads that tremble are about to sink.', rows: 'gglggrrgglwggrrgllgg', speed: 0.9, busy: 0.35, par: 36 },
  { name: 'Express Line', text: 'A red light means: a train is coming. Don’t stand on the rails!', rows: 'ggtggrrgtgrrgwwgttgg', speed: 0.95, busy: 0.4, par: 38 },
  { name: 'Rush Hour', text: 'Five lanes, no island.', rows: 'ggrrrgrrrrgrrrgrrrrrgg', speed: 1.05, busy: 0.5, par: 40 },
  { name: 'White Water', text: 'Fast logs in a wide river.', rows: 'ggwwwgrrgwwwwgglwwggrgg', speed: 1.1, busy: 0.45, par: 42 },
  { name: 'Station Road', text: 'Trains between the traffic.', rows: 'ggrtrggrrtrrgwtwggttrrgg', speed: 1.1, busy: 0.5, par: 46 },
  { name: 'Monsoon', text: 'Everything is a river today.', rows: 'ggwwwwgllwwgrrgwwwllgwwwgg', speed: 1.15, busy: 0.5, par: 50 },
  { name: 'The Long Way Home', text: 'A bit of everything. The kettle is already on.', rows: 'ggrrrgwwwgtrtgrrrrglwwlgttrrgwwgrrgg', speed: 1.2, busy: 0.55, par: 70 },
];
const EXTRA = { name: 'Endless walk', level: { name: 'Endless walk', rows: '', speed: 0.9, busy: 0.3, par: 0 } };
const starRules = (level) => ['Bring Pip home', 'Collect every strawberry', `No tumbles, in ${level.par} seconds or less`];

/* ---------------------------------------------------------
   Helpers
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
   Building the rows. A lane never stores where its cars are:
   their places are worked out from the time (see things()).
   --------------------------------------------------------- */
const HOP = 0.13;                // seconds per hop
const BODY = 13;                 // half the width of Pip that can be hit
const SPAN = W + 260;            // cars leave on one side and come back on the other
const TRAIN = 9 * CELL;
let S = null;

function makeRow(type, i) {
  const { speed, busy } = S.level;
  const extra = game.extra ? Math.min(0.5, i / 160) : 0;                  // the endless walk gets harder
  const row = { type, dir: random() < 0.5 ? -1 : 1, bushes: [], berry: -1, count: 0, color: Math.floor(random() * 5) };
  const before = S.rows[i - 1];
  if (type === 'r' || type === 'w') {
    if (before && before.type === type) row.dir = -before.dir;            // neighbours go opposite ways
    row.speed = rand(60, 115) * (speed + extra);
  }
  if (type === 'r') {
    row.count = random() < busy + extra ? 4 : 3;
    row.w = row.count === 3 && random() < 0.4 ? 96 : 58;                   // truck or car
  }
  if (type === 'w') { row.speed *= 0.72; row.count = 3; row.w = random() < 0.5 ? 156 : 122; }
  if (type === 'l') { row.count = COLS; row.pads = Array.from({ length: COLS }, () => (random() < 0.72 ? rand(0, 5) : -1)); if (row.pads.filter((p) => p >= 0).length < 5) row.pads.fill(1); }
  if (type === 't') { row.wait = rand(4.2, 6); row.speed = 900; }
  row.start = rand(0, SPAN);
  if (type === 'g' && i > 1 && before && !before.bushes.length) {
    for (let c = 0; c < COLS; c++) if (random() < 0.24 && row.bushes.length < 3) row.bushes.push(c);
  }
  if ((type === 'g' || type === 'r') && i > 2 && random() < (game.extra ? 0.25 : 0.45)) {
    const free = Array.from({ length: COLS - 2 }, (_, c) => c + 1).filter((c) => !row.bushes.includes(c));
    row.berry = pick(free);
    S.berries++;
  }
  return row;
}

function growRows() {
  // Endless: a stretch of danger, then grass to breathe
  const type = pick(['r', 'r', 'w', 't', 'l']);
  const n = type === 't' ? 1 : 1 + Math.floor(random() * Math.min(4, 2 + S.rows.length / 40));
  for (let i = 0; i < n; i++) S.rows.push(makeRow(type, S.rows.length));
  S.rows.push(makeRow('g', S.rows.length));
}

function setupLevel(level) {
  S = {
    level, rows: [], berries: 0, taken: 0, lives: 3, time: 0, row: 0, x: W / 2, face: 'up',
    hop: 0, from: null, next: null, camera: 0, safeRow: 0, best: 0, tumble: 0, why: '', swipe: null, push: 0,
  };
  if (game.extra) { S.rows.push(makeRow('g', 0), makeRow('g', 1)); while (S.rows.length < 24) growRows(); }
  else [...level.rows].forEach((type, i) => S.rows.push(makeRow(type, i)));
  const home = S.rows[S.rows.length - 1];
  if (!game.extra) { home.bushes = []; if (home.berry >= 0) { home.berry = -1; S.berries--; } }
}

/** Where are the cars (or logs) of this row at this moment? Returns their middles. */
function things(row, time) {
  const list = [];
  for (let i = 0; i < row.count; i++) {
    const at = row.start + i * SPAN / row.count + time * row.speed * row.dir;
    list.push(((at % SPAN) + SPAN) % SPAN - 130);
  }
  return list;
}

/** Trains: the nose position, or null. `warn` is true when the light is on. */
function train(row, time) {
  const round = row.wait + 1.6;
  const t = (time + row.start / 100) % round;
  const run = t - row.wait;                                  // seconds since the train entered
  const x = row.dir > 0 ? -60 + run * row.speed : W + 60 - run * row.speed;
  return { warn: t > row.wait - 1.3, x: run >= 0 ? x : null };
}

/** A lily pad: 0 = under water, 1 = safe. It trembles before it sinks. */
function padHeight(offset, time) {
  if (offset < 0) return 0;
  const t = (time + offset) % 6;
  return t < 4.4 ? 1 : t < 5.4 ? 0.6 : 0;
}

/* ---------------------------------------------------------
   Hopping
   --------------------------------------------------------- */
function hop(dir) {
  if (S.tumble > 0) return;
  if (S.hop > 0) { S.next = dir; return; }                   // remember one hop, so fast fingers aren't ignored
  const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const dy = dir === 'up' ? 1 : dir === 'down' ? -1 : 0;
  S.face = dir;
  const row = S.row + dy;
  const to = S.rows[row];
  if (!to || row < Math.floor(S.camera)) return;
  let x = S.x + dx * CELL;
  if (to.type !== 'w') x = columnX(clamp(columnOf(x), 0, COLS - 1));      // back on solid ground: middle of a square
  if (x < 10 || x > W - 10) return;
  if (to.bushes.includes(columnOf(x))) { sound.tone(140, 0.06, 'square', 0.08); return; }
  S.from = { x: S.x, row: S.row };
  S.x = x;
  S.row = row;
  S.hop = HOP;
  sound.tone(dy > 0 ? 440 : 370, 0.07, 'triangle', 0.14, 620);
}

const columnOf = (x) => Math.floor(x / CELL);
const columnX = (col) => (col + 0.5) * CELL;

function updateGame(dt) {
  S.time += dt;
  if (S.tumble > 0) {
    S.tumble -= dt;
    if (S.tumble <= 0) comeBack();
    return;
  }
  const row = S.rows[S.row];
  if (S.hop > 0) {
    S.hop -= dt;
    if (S.hop <= 0) { land(); if (game.state === 'playing' && S.tumble <= 0 && S.next) { const d = S.next; S.next = null; hop(d); } }
  } else if (row.type === 'w') {
    S.x += row.speed * row.dir * dt;                         // the log carries Pip along
    if (S.x < 6 || S.x > W - 6) { fail('Pip floated away'); return; }
    if (!onLog(row)) { fail('Splash!'); return; }
  } else if (row.type === 'l' && padHeight(row.pads[columnOf(S.x)], S.time) === 0) { fail('The lily pad sank'); return; }
  if (game.state !== 'playing' || S.tumble > 0) return;
  // Cars and trains hit Pip even during a hop, once he is more than half way over
  if (S.hop < HOP * 0.5 && hitBy(row)) { fail(row.type === 't' ? 'Whoosh! The express' : 'Beep beep!'); return; }

  const goal = Math.max(0, S.row - 4);
  if (game.extra) {
    S.push += dt * (0.32 + Math.min(0.4, S.best / 300));     // endless: the evening catches up with Pip
    S.camera += (Math.max(goal, S.push - 2) - S.camera) * Math.min(1, 5 * dt);
    S.push = Math.max(S.push, S.best - 5);
    if (S.row < S.camera - 0.6) { S.lives = 1; fail('It got too dark'); }
    while (S.rows.length < S.row + 20) growRows();
  } else S.camera += (Math.min(goal, S.rows.length - 14) - S.camera) * Math.min(1, 5 * dt);
  S.camera = Math.max(0, S.camera);
}

const onLog = (row) => things(row, S.time).some((x) => Math.abs(x - S.x) < row.w / 2 + 6);

function hitBy(row) {
  if (row.type === 'r') return things(row, S.time).some((x) => Math.abs(x - S.x) < row.w / 2 + BODY);
  if (row.type === 't') {
    const { x } = train(row, S.time);
    return x !== null && (row.dir > 0 ? S.x < x + BODY && S.x > x - TRAIN : S.x > x - BODY && S.x < x + TRAIN);
  }
  return false;
}

function land() {
  const row = S.rows[S.row];
  if (row.type === 'w' && !onLog(row)) { fail('Splash!'); return; }
  if (row.type === 'l' && padHeight(row.pads[columnOf(S.x)], S.time) === 0) { fail('No lily pad there'); return; }
  if (row.type === 'g') S.safeRow = S.row;
  S.best = Math.max(S.best, S.row);
  if (row.berry === columnOf(S.x) && (row.type === 'g' || row.type === 'r')) {
    row.berry = -1;
    S.taken++;
    burst(S.x, rowY(S.row), '#e63950', 10);
    sound.tone(784, 0.14, 'sine', 0.2, 1175);
  }
  if (!game.extra && S.row === S.rows.length - 1) {
    const score = 200 + S.taken * 50 + S.lives * 100 + Math.max(0, Math.round((S.level.par - S.time) * 10));
    endLevel({ stars: starsFor(S.taken, S.berries, S.lives, S.time, S.level.par), score, title: 'Home, sweet home!', reason: `${S.taken} of ${S.berries} strawberries, ${Math.ceil(S.time)} seconds` });
  }
}

function fail(why) {
  S.lives--;
  S.next = null;
  S.why = why;
  S.tumble = 0.9;
  burst(S.x, rowY(S.row), why.includes('ily') || why.includes('Spl') || why.includes('float') ? '#d9f3ff' : '#fff1c9', 18, 170, 4);
  sound.noise(0.25, 0.3, 900);
  sound.tone(300, 0.3, 'triangle', 0.2, 120);
  if (S.lives > 0) return;
  endLevel({ stars: 0, score: game.extra ? scoreNow() : S.best * 10, title: game.extra ? 'What a walk!' : 'Pip needs a rest', reason: why });
}

/** After a tumble Pip starts again on the last grass he reached. */
function comeBack() {
  S.row = S.safeRow;
  const { bushes } = S.rows[S.row];
  let col = clamp(columnOf(S.x), 0, COLS - 1);
  while (bushes.includes(col)) col = (col + 1) % COLS;
  S.x = columnX(col);
  S.hop = 0;
  S.face = 'up';
  if (game.extra) S.push = Math.min(S.push, S.row - 2);
}

const starsFor = (taken, berries, lives, time, par) => 1 + (taken >= berries ? 1 : 0) + (lives === 3 && time <= par ? 1 : 0);
const scoreNow = () => S.best * 10 + S.taken * 25;

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { hop(action === 'fire' ? 'up' : action); }
function onPointer(type, x, y) {
  if (type === 'down') S.swipe = { x, y };
  if (type !== 'up' || !S.swipe) return;
  const dx = x - S.swipe.x;
  const dy = y - S.swipe.y;
  S.swipe = null;
  if (Math.hypot(dx, dy) < 24) hop('up');
  else if (Math.abs(dx) > Math.abs(dy)) hop(dx < 0 ? 'left' : 'right');
  else hop(dy < 0 ? 'up' : 'down');
}

const hudValues = () => [
  game.extra ? ['Steps', S.best] : ['Row', S.row + '/' + (S.rows.length - 1)],
  ['Berries', game.extra ? S.taken : S.taken + '/' + S.berries], ['Time', formatTime(S.time)], ['Tries', '♥'.repeat(Math.max(0, S.lives))],
];

/* ---------------------------------------------------------
   Drawing: a wooden toy landscape
   --------------------------------------------------------- */
const rowY = (row) => H - (row - S.camera + 0.5) * CELL - CELL;
const TOY = ['#d1495b', '#edae49', '#00798c', '#f7f0e0', '#8f5fbf'];

function drawRow(c, row, i, time) {
  const y = rowY(i) - CELL / 2;
  if (y > H || y < -CELL * 2) return;
  const ground = { g: i % 2 ? '#a5c882' : '#9bc078', r: '#6f6a69', w: '#6cb8cf', l: '#7cc0bd', t: '#b89a78' }[row.type];
  c.fillStyle = ground;
  c.fillRect(0, y, W, CELL + 1);
  if (row.type === 'r') {
    c.fillStyle = 'rgba(255,255,255,.55)';
    if (S.rows[i + 1] && S.rows[i + 1].type === 'r') for (let x = 10; x < W; x += 52) c.fillRect(x, y - 2, 26, 4);
    for (const x of things(row, S.time)) drawCar(c, x, y + CELL / 2, row);
  }
  if (row.type === 'w') {
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2;
    for (let k = 0; k < 4; k++) { const x = (k * 137 + S.time * row.speed * row.dir * 0.8 + i * 61) % (W + 60); c.beginPath(); c.moveTo((x + W + 60) % (W + 60) - 30, y + 14 + k % 2 * 24); c.lineTo((x + W + 60) % (W + 60) - 8, y + 14 + k % 2 * 24); c.stroke(); }
    for (const x of things(row, S.time)) {
      c.fillStyle = '#7c5232'; roundRect(c, x - row.w / 2, y + 10, row.w, 36, 16); c.fill();
      c.fillStyle = '#a57247'; roundRect(c, x - row.w / 2, y + 8, row.w, 31, 15); c.fill();
      c.strokeStyle = '#8a5b38'; c.beginPath(); c.moveTo(x - row.w / 2 + 22, y + 18); c.lineTo(x + row.w / 2 - 34, y + 18); c.moveTo(x - row.w / 2 + 36, y + 29); c.lineTo(x + row.w / 2 - 20, y + 29); c.stroke();
      c.fillStyle = '#d9ae7c'; c.beginPath(); c.ellipse(x + row.w / 2 - 9, y + 23.5, 7, 14, 0, 0, 6.3); c.fill();
    }
  }
  if (row.type === 'l') {
    row.pads.forEach((offset, col) => {
      const h = padHeight(offset, S.time);
      if (!h) return;
      const x = columnX(col) + (h < 1 && !reduceMotion ? Math.sin(time * 40) * 2 : 0);
      c.fillStyle = h < 1 ? '#8aa957' : '#4f9d58';
      c.beginPath(); c.moveTo(x, y + 26); c.arc(x, y + 26, 22, 0.4, 5.9); c.fill();
      if (col % 3 === i % 3) { c.fillStyle = '#ffd3e0'; circle(c, x - 8, y + 18, 6); c.fill(); c.fillStyle = '#ffe28a'; circle(c, x - 8, y + 18, 2.5); c.fill(); }
    });
  }
  if (row.type === 't') {
    c.fillStyle = '#8a6a4a'; for (let x = 6; x < W; x += 26) c.fillRect(x, y + 6, 12, 40);
    c.fillStyle = '#e8e4dc'; c.fillRect(0, y + 13, W, 5); c.fillRect(0, y + 34, W, 5);
    const { warn, x } = train(row, S.time);
    for (const lx of [14, W - 14]) { c.fillStyle = '#4a321d'; c.fillRect(lx - 3, y + 12, 6, 30); c.fillStyle = warn && Math.floor(S.time * 6) % 2 ? '#ff2d2d' : '#7a3b34'; circle(c, lx, y + 10, 8); c.fill(); }
    if (x !== null) {
      const left = row.dir > 0 ? x - TRAIN : x;
      for (let k = 0; k < 3; k++) { c.fillStyle = k === (row.dir > 0 ? 2 : 0) ? '#d1495b' : '#00798c'; roundRect(c, left + k * TRAIN / 3 + 3, y + 3, TRAIN / 3 - 6, 44, 9); c.fill(); c.fillStyle = '#ffeec2'; for (let q = 0; q < 4; q++) c.fillRect(left + k * TRAIN / 3 + 18 + q * 32, y + 13, 20, 14); }
    }
  }
  if (row.type === 'g') {
    c.fillStyle = '#87ad66'; for (let k = 0; k < 5; k++) c.fillRect((k * 101 + i * 47) % W, y + 12 + (k * 17) % 30, 3, 8);
    for (const col of row.bushes) {
      const x = columnX(col);
      c.fillStyle = '#4c6b3c'; circle(c, x, y + 28, 22); c.fill();
      c.fillStyle = '#5f8a4c'; circle(c, x - 3, y + 21, 20); c.fill();
      c.fillStyle = '#7aa85f'; circle(c, x - 8, y + 15, 9); c.fill();
    }
  }
  if (row.berry >= 0) {
    const x = columnX(row.berry), b = y + 26 + (reduceMotion ? 0 : Math.sin(time * 4 + i) * 2);
    c.fillStyle = '#e63950'; c.beginPath(); c.moveTo(x, b + 13); c.quadraticCurveTo(x - 17, b - 1, x - 8, b - 8); c.quadraticCurveTo(x, b - 11, x + 8, b - 8); c.quadraticCurveTo(x + 17, b - 1, x, b + 13); c.fill();
    c.fillStyle = '#3d8b3d'; c.fillRect(x - 7, b - 12, 14, 4);
    c.fillStyle = '#ffe9a8'; for (const [a, e] of [[-4, -3], [3, -2], [0, 4]]) c.fillRect(x + a, b + e, 2, 3);
  }
}

function drawCar(c, x, y, row) {
  c.save();
  c.translate(x, y);
  c.scale(row.dir, 1);
  const w = row.w;
  c.fillStyle = 'rgba(0,0,0,.2)'; roundRect(c, -w / 2 + 2, -14, w, 36, 8); c.fill();
  c.fillStyle = '#2f2723'; for (const wx of [-w / 2 + 8, w / 2 - 20]) { c.fillRect(wx, -21, 12, 5); c.fillRect(wx, 15, 12, 5); }
  c.fillStyle = TOY[row.color]; roundRect(c, -w / 2, -18, w, 34, 8); c.fill();
  if (w > 70) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-w / 2 + 6, -13, w - 40, 24); c.fillStyle = '#cfe8ef'; c.fillRect(w / 2 - 19, -13, 9, 24); }
  else { c.fillStyle = '#cfe8ef'; c.fillRect(6, -13, 9, 24); c.fillRect(-20, -12, 6, 22); }
  c.fillStyle = '#ffe28a'; c.fillRect(w / 2 - 4, -14, 4, 7); c.fillRect(w / 2 - 4, 5, 4, 7);
  c.restore();
}

function drawPip(c) {
  const t = S.hop > 0 ? 1 - S.hop / HOP : 1;
  const from = S.from && S.hop > 0 ? S.from : { x: S.x, row: S.row };
  const x = lerp(from.x, S.x, t);
  const y = rowY(lerp(from.row, S.row, t)) - Math.sin(t * Math.PI) * 14;
  c.save();
  c.translate(x, y);
  c.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[S.face]);
  if (S.tumble > 0) { c.rotate(S.tumble * 9); c.scale(0.8, 0.8); }
  c.fillStyle = '#e9c39b';
  for (const [a, b] of [[-11, -8], [11, -8], [-11, 11], [11, 11]]) { circle(c, a, b, 5); c.fill(); }
  c.fillStyle = '#5e4231';
  c.beginPath();
  for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2; const r = i % 2 ? 21 : 16; c.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r + 3); }
  c.fill();
  c.fillStyle = '#7d5a43'; c.beginPath(); c.ellipse(0, 5, 11, 14, 0, 0, 6.3); c.fill();
  c.fillStyle = '#f0cfa8'; c.beginPath(); c.moveTo(-10, -9); c.quadraticCurveTo(0, -31, 10, -9); c.quadraticCurveTo(0, -3, -10, -9); c.fill();
  c.fillStyle = '#2b1d14'; circle(c, 0, -20, 3.2); c.fill(); circle(c, -5, -12, 2); c.fill(); circle(c, 5, -12, 2); c.fill();
  c.restore();
}

function drawGame(c, time) {
  c.fillStyle = '#9bc078';
  c.fillRect(0, 0, W, H);
  S.rows.forEach((row, i) => drawRow(c, row, i, time));
  if (!game.extra) {                                          // Pip's home, a little burrow with a lamp
    const y = rowY(S.rows.length - 1);
    if (y > -120) {
      c.fillStyle = '#7a5a3b'; c.beginPath(); c.ellipse(W / 2, y - 8, 90, 64, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#5f8a4c'; c.beginPath(); c.ellipse(W / 2, y - 34, 96, 44, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#ffdf8c'; c.beginPath(); c.arc(W / 2, y - 8, 27, Math.PI, 0); c.fill();
      c.fillStyle = '#4a321d'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center'; c.fillText('PIP', W / 2, y - 14);
    }
  }
  drawPip(c);
  if (game.extra) { const g = c.createLinearGradient(0, H, 0, H - 120); g.addColorStop(0, 'rgba(40,25,70,.75)'); g.addColorStop(1, 'rgba(40,25,70,0)'); c.fillStyle = g; c.fillRect(0, H - 120, W, 120); }
}

/* ---------------------------------------------------------
   Saving: unlocked level, stars and best score per level
   --------------------------------------------------------- */
const STORAGE_KEY = 'retroverse:' + INFO.id;
let progress = { unlocked: 1, levels: {}, extraBest: 0 };

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, unlocked: progress.unlocked, levels: progress.levels,
      extraBest: progress.extraBest, soundOn: sound.on,
    }));
  } catch (e) { /* private mode: play without saving */ }
}

/** Reads the save and checks every value, so a damaged save can't break the game. */
function loadProgress() {
  progress = { unlocked: 1, levels: {}, extraBest: 0 };
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || data.version !== 1) return;
  const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
  progress.unlocked = Math.max(1, whole(data.unlocked, LEVELS.length));
  progress.extraBest = whole(data.extraBest, 1e9);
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
const game = { state: 'menu', level: 0, extra: false, silent: false, result: null, endTimer: 0 };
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
  if (EXTRA) $('extra-best').textContent = EXTRA.score === false ? '' : 'Best: ' + progress.extraBest;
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
  game.extra = false;
  const level = LEVELS[index];
  $('intro-number').textContent = `Level ${index + 1} of ${LEVELS.length}`;
  $('intro-title').textContent = level.name;
  $('intro-text').textContent = level.text;
  $('intro-stars').innerHTML = starRules(level).map((rule) => `<li>★ ${rule}</li>`).join('');
  showScreen('intro');
}

function startLevel(index) {
  game.level = index;
  game.extra = false;
  begin(LEVELS[index]);
}

function startExtra() {
  game.extra = true;
  begin(EXTRA.level);
}

function begin(level) {
  particles.length = 0;
  floaters.length = 0;
  game.result = null;
  setupLevel(level);
  $('hud-level').textContent = game.extra ? EXTRA.name : `${game.level + 1} · ${level.name}`;
  showScreen('playing');
  updateHud();
}

const restart = () => (game.extra ? startExtra() : startLevel(game.level));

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
  if (game.extra) {
    record = EXTRA.score !== false && score > progress.extraBest;
    if (record) progress.extraBest = score;
  } else if (won) {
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
  $('result-stars').innerHTML = game.extra ? '' : [1, 2, 3].map((n) => `<span class="${n <= r.stars ? 'on' : ''}">★</span>`).join('');
  $('result-stars').setAttribute('aria-label', r.stars + ' of 3 stars');
  $('result-score').textContent = game.extra && EXTRA.score === false ? '' : 'Score: ' + r.score;
  $('result-record').classList.toggle('hidden', !r.record);
  $('next-btn').classList.toggle('hidden', game.extra || !r.won || game.level + 1 >= LEVELS.length);
  showScreen('result');
}

function goBack() {
  if (game.state === 'playing') pauseGame();
  else if (game.state === 'levels') showMenu();
  else if (game.state === 'paused' || game.state === 'result') { if (game.extra) showMenu(); else showLevels(); }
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
  if (key === 'm') { if (!e.repeat) toggleSound(); return; }
  if (game.state === 'playing') {
    if (!e.repeat && onKey(key)) { e.preventDefault(); return; }
    if (key === 'p') { pauseGame(); return; }
    if (key === 'r') { if (!e.repeat) restart(); return; }
    const action = KEY_MAP[key];
    if (action) {
      e.preventDefault();
      if (!e.repeat) { keys[action] = true; onPress(action); }
    }
    return;
  }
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
if (EXTRA) bind('extra-btn', startExtra);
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
