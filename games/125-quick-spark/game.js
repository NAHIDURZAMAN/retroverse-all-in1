/* =========================================================
   125 · QUICK SPARK: game.js
   Short reaction challenges at an inventor's workbench.
   Plain JavaScript and canvas, no libraries.

   Nothing here flashes: only small shapes appear on a steady
   background, at least a second apart.

   Sections: levels → helpers and sound → the bench
             → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'quick-spark', font: '"Courier New", ui-monospace, monospace' };

/* ---------------------------------------------------------
   Levels. types: the challenges mixed in the level.
   trials: how many. window: seconds to answer each one.
   par: average answer time (seconds) for the third star.
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Spark', types: ['go'], trials: 6, window: 1.6, par: 0.55, text: 'Wait for the spark in the lamp, then press Space or tap. Pressing early is a mistake.' },
  { name: 'Four Sockets', types: ['pick'], trials: 8, window: 1.6, par: 0.75, text: 'The spark lands in one of four sockets. Press that arrow, or tap the socket.' },
  { name: 'Rain Check', types: ['gono'], trials: 10, window: 1.4, par: 0.6, text: 'Catch the spark, but keep still for a raindrop: water and wires do not mix.' },
  { name: 'Signposts', types: ['arrow'], trials: 10, window: 1.6, par: 0.85, text: 'An arrow shows in the lamp. Press the socket it points to.' },
  { name: 'Odd Bulb', types: ['odd'], trials: 8, window: 2.6, par: 1.3, text: 'Each socket gets a shape. Pick the one that differs from the other three.' },
  { name: 'Twin Wires', types: ['match'], trials: 10, window: 1.8, par: 0.95, text: 'Two shapes show. Press only if they are twins; otherwise keep still.' },
  { name: 'Contrary', types: ['flip'], trials: 12, window: 1.7, par: 1.0, text: 'A solid arrow: press its way. A hollow arrow marked FLIP: press the OPPOSITE way.' },
  { name: 'Busy Bench', types: ['pick', 'arrow', 'gono'], trials: 15, window: 1.4, par: 0.8, text: 'Sockets, arrows and raindrops, all mixed. Read before you reach.' },
  { name: 'Night Shift', types: ['odd', 'flip', 'match', 'gono'], trials: 16, window: 1.8, par: 1.0, text: 'The tricky ones together.' },
  { name: 'Master Spark', types: ['pick', 'arrow', 'flip', 'gono', 'match', 'odd'], trials: 18, window: 1.5, par: 0.95, text: 'Everything on the bench, with little time to think.' },
];
const EXTRA = null;
const starRules = (l) => ['Finish with a heart left', 'Make no more than 1 mistake', `No mistakes, averaging ${l.par.toFixed(2)} s or faster`];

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
   The bench
   --------------------------------------------------------- */
const HEARTS = 3;
const DIRS = ['up', 'right', 'down', 'left'];
const PADS = { up: { x: 240, y: 170 }, right: { x: 398, y: 360 }, down: { x: 240, y: 550 }, left: { x: 82, y: 360 } };
const PAD_R = 62;
const LAMP = { x: 240, y: 360, r: 80 };
const SHAPES = ['circle', 'triangle', 'square', 'star'];
const PROMPTS = {
  go: 'Press on the spark', pick: 'Hit the lit socket', gono: 'Spark: press · Drop: wait',
  arrow: 'Follow the arrow', flip: 'Hollow arrow: go opposite', odd: 'Find the odd one', match: 'Twins only: press',
};

let S = null;

function setupLevel(level) {
  // A shuffled list that uses every challenge of the level about equally
  const list = Array.from({ length: level.trials }, (_, i) => level.types[i % level.types.length]);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  S = { level, list, index: 0, hearts: HEARTS, mistakes: 0, times: [], points: 0, correct: 0, phase: 'wait', t: 0, delay: 0, trial: null, message: '', good: true };
  nextTrial();
}

/** Builds one challenge. answer: a direction, 'any' (any press) or null (keep still). */
function makeTrial(type) {
  const dir = pick(DIRS);
  if (type === 'go') return { type, answer: 'any' };
  if (type === 'pick') return { type, dir, answer: dir };
  if (type === 'arrow') return { type, dir, answer: dir };
  if (type === 'flip') {
    const flipped = random() < 0.6;
    return { type, dir, flipped, answer: flipped ? DIRS[(DIRS.indexOf(dir) + 2) % 4] : dir };
  }
  if (type === 'odd') {
    const common = pick(SHAPES);
    const other = pick(SHAPES.filter((s) => s !== common));
    return { type, common, other, dir, answer: dir };
  }
  const press = random() < 0.65;
  if (type === 'match') {
    const a = pick(SHAPES);
    const b = press ? a : pick(SHAPES.filter((s) => s !== a));
    return { type, a, b, answer: press ? 'any' : null };
  }
  return { type, drop: !press, answer: press ? 'any' : null };
}

/** Starts the quiet wait before the next challenge. */
function arm() {
  S.phase = 'wait';
  S.t = 0;
  S.delay = rand(0.9, 2.2);
}

function nextTrial() {
  S.trial = makeTrial(S.list[S.index]);
  S.message = '';
  arm();
}

const average = () => (S.times.length ? S.times.reduce((a, b) => a + b, 0) / S.times.length : 0);

/** Scores the challenge that is showing. */
function settle(right, message) {
  S.phase = 'feedback';
  S.t = 0;
  S.good = right;
  S.message = message;
  if (right) {
    S.correct++;
    S.points += 100;
    sound.tone(660, 0.12, 'triangle', 0.18, 990);
    burst(LAMP.x, LAMP.y, '#ffd35c', 10, 130);
  } else {
    fault();
  }
}

function fault() {
  S.mistakes++;
  S.hearts--;
  S.good = false;
  sound.tone(170, 0.25, 'sawtooth', 0.12, 110);
  if (S.hearts > 0) return;
  endLevel({ stars: 0, score: 0, title: 'Fuse blown!', reason: `You got through ${S.index} of ${S.list.length}` });
}

/** A press: a direction, or 'any' for the lamp / Space. */
function answer(dir) {
  if (S.phase === 'feedback') return;
  if (S.phase === 'wait') {
    S.message = 'Too soon!';
    fault();
    arm();
    return;
  }
  const want = S.trial.answer;
  if (want === null) { settle(false, 'Should have waited'); return; }
  if (want !== 'any' && dir === 'any') return;      // the middle is not one of the sockets
  if (want !== 'any' && dir !== want) { settle(false, 'Wrong socket'); return; }
  const time = S.t;
  S.times.push(time);
  S.points += Math.round(Math.max(0, S.level.window - time) * 200);
  settle(true, time.toFixed(2) + ' s');
}

function finishLevel() {
  const stars = S.mistakes === 0 && average() <= S.level.par ? 3 : S.mistakes <= 1 ? 2 : 1;
  endLevel({ stars, score: S.points + S.hearts * 100, title: 'Bright work!', reason: `Average ${average().toFixed(2)} s, ${S.mistakes} mistake${S.mistakes === 1 ? '' : 's'}` });
}

function updateGame(dt) {
  S.t += dt;
  if (S.phase === 'wait' && S.t >= S.delay) {
    S.phase = 'show';
    S.t = 0;
    S.message = '';
    sound.tone(440, 0.05, 'sine', 0.08);
  } else if (S.phase === 'show' && S.t >= S.level.window) {
    if (S.trial.answer === null) settle(true, 'Well held');
    else settle(false, 'Too slow');
  } else if (S.phase === 'feedback' && S.t >= 0.8) {
    S.index++;
    if (S.index >= S.list.length) finishLevel();
    else nextTrial();
  }
}

/** A pause hides the challenge, so a fresh one is made afterwards. */
function onPause() {
  if (S.phase === 'show') { S.trial = makeTrial(S.list[S.index]); arm(); }
}

/* ---------- Controls ---------- */
const KEY_DIRS = { ArrowUp: 'up', w: 'up', ArrowRight: 'right', d: 'right', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ' ': 'any', Enter: 'any' };

function onKey(key) {
  if (!KEY_DIRS[key]) return false;
  answer(KEY_DIRS[key]);
  return true;
}

function onPress() { /* every key is handled by onKey */ }

function onPointer(type, x, y) {
  if (type !== 'down') return;
  const dir = DIRS.find((d) => Math.hypot(x - PADS[d].x, y - PADS[d].y) <= PAD_R + 6);
  if (dir) answer(dir);
  else if (Math.hypot(x - LAMP.x, y - LAMP.y) <= LAMP.r + 6) answer('any');
}

const hudValues = () => [
  ['Test', `${Math.min(S.index + 1, S.list.length)}/${S.list.length}`],
  ['Average', S.times.length ? average().toFixed(2) + ' s' : '–'],
  ['Hearts', '♥'.repeat(S.hearts) + '♡'.repeat(HEARTS - S.hearts)],
];

/* ---------------------------------------------------------
   Drawing: copper and slate
   --------------------------------------------------------- */
function label(c, text, x, y, size, color, max, weight = 'bold') {
  c.font = `${weight} ${size}px ${INFO.font}`;
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y, max);
}

function drawShape(c, shape, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  if (shape === 'circle') c.arc(x, y, r * 0.9, 0, Math.PI * 2);
  else if (shape === 'square') c.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
  else if (shape === 'triangle') { c.moveTo(x, y - r); c.lineTo(x + r, y + r * 0.75); c.lineTo(x - r, y + r * 0.75); }
  else if (shape === 'drop') { c.moveTo(x, y - r * 1.2); c.quadraticCurveTo(x + r, y + r * 0.1, x + r * 0.7, y + r * 0.5); c.arc(x, y + r * 0.4, r * 0.7, 0.15, Math.PI - 0.15); c.quadraticCurveTo(x - r, y + r * 0.1, x, y - r * 1.2); }
  else {
    // star (and the spark, a thinner four-point one)
    const points = shape === 'spark' ? 4 : 5;
    for (let i = 0; i < points * 2; i++) {
      const a = i * Math.PI / points - Math.PI / 2;
      const k = i % 2 ? (shape === 'spark' ? 0.32 : 0.48) : 1.15;
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
    }
  }
  c.closePath();
  c.fill();
}

/** An arrow pointing `dir`; hollow means "go the other way". */
function drawArrow(c, x, y, r, dir, hollow) {
  c.save();
  c.translate(x, y);
  c.rotate(DIRS.indexOf(dir) * Math.PI / 2);
  c.beginPath();
  [[0, -1], [0.85, -0.05], [0.34, -0.05], [0.34, 0.95], [-0.34, 0.95], [-0.34, -0.05], [-0.85, -0.05]]
    .forEach(([px, py], i) => c[i ? 'lineTo' : 'moveTo'](px * r, py * r));
  c.closePath();
  c.fillStyle = c.strokeStyle = '#ffd35c';
  c.lineWidth = 5;
  c.lineJoin = 'round';
  if (hollow) c.stroke(); else c.fill();
  c.restore();
}

function drawStimulus(c, k) {
  const t = S.trial;
  const { x, y } = LAMP;
  if (t.type === 'go') drawShape(c, 'spark', x, y, 52 * k, '#ffd35c');
  else if (t.type === 'pick') drawShape(c, 'spark', PADS[t.dir].x, PADS[t.dir].y, 46 * k, '#ffd35c');
  else if (t.type === 'gono') drawShape(c, t.drop ? 'drop' : 'spark', x, y, (t.drop ? 40 : 52) * k, t.drop ? '#7cc4ee' : '#ffd35c');
  else if (t.type === 'arrow') drawArrow(c, x, y, 52 * k, t.dir, false);
  else if (t.type === 'flip') {
    drawArrow(c, x, y - 8, 46 * k, t.dir, t.flipped);
    if (t.flipped) label(c, 'FLIP', x, y + 60, 20, '#ffd35c');
  } else if (t.type === 'odd') {
    for (const d of DIRS) drawShape(c, d === t.dir ? t.other : t.common, PADS[d].x, PADS[d].y, 32 * k, '#ffd35c');
  } else {
    drawShape(c, t.a, x - 36, y, 28 * k, '#ffd35c');
    drawShape(c, t.b, x + 36, y, 28 * k, '#ffd35c');
  }
}

function drawGame(c) {
  c.fillStyle = '#22343a';
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.05)';
  for (let y = 12; y < H; y += 24) for (let x = 12; x < W; x += 24) { circle(c, x, y, 2); c.fill(); }
  // Copper wires from the lamp to each socket
  c.strokeStyle = '#a8653d';
  c.lineWidth = 10;
  for (const d of DIRS) { c.beginPath(); c.moveTo(LAMP.x, LAMP.y); c.lineTo(PADS[d].x, PADS[d].y); c.stroke(); }
  for (const d of DIRS) {
    const p = PADS[d];
    c.fillStyle = '#c98452';
    circle(c, p.x, p.y, PAD_R); c.fill();
    c.fillStyle = '#152428';
    circle(c, p.x, p.y, PAD_R - 9); c.fill();
    const k = DIRS.indexOf(d) * Math.PI / 2 - Math.PI / 2;
    c.save();
    c.translate(p.x + Math.cos(k) * (PAD_R + 14), p.y + Math.sin(k) * (PAD_R + 14));
    c.rotate(k + Math.PI / 2);
    c.fillStyle = '#c98452';
    c.beginPath(); c.moveTo(0, -7); c.lineTo(10, 6); c.lineTo(-10, 6); c.closePath(); c.fill();
    c.restore();
  }
  c.fillStyle = '#e0b07a';
  circle(c, LAMP.x, LAMP.y, LAMP.r + 10); c.fill();
  c.fillStyle = '#152428';
  circle(c, LAMP.x, LAMP.y, LAMP.r); c.fill();

  // The shape grows in quickly; it never flashes
  if (S.phase === 'show') drawStimulus(c, reduceMotion ? 1 : Math.min(1, 0.6 + S.t * 4));
  else if (S.phase === 'wait') label(c, '· · ·', LAMP.x, LAMP.y, 30, '#6f8d92');
  else drawShape(c, S.good ? 'spark' : 'drop', LAMP.x, LAMP.y, 26, S.good ? '#9fe0a8' : '#e9a08c');

  label(c, PROMPTS[S.trial.type], W / 2, 36, 22, '#f4e6cf', W - 30);
  label(c, S.message, W / 2, 68, 22, S.good && S.message !== 'Too soon!' ? '#9fe0a8' : '#ffb4a0', W - 30);
  // Time left, shown as a shrinking wire
  if (S.phase === 'show') {
    c.fillStyle = '#e0b07a';
    c.fillRect(90, 652, 300 * Math.max(0, 1 - S.t / S.level.window), 8);
  }
  const gap = Math.min(30, 440 / S.list.length);
  for (let i = 0; i < S.list.length; i++) {
    c.fillStyle = i < S.index ? '#ffd35c' : i === S.index ? '#f4e6cf' : 'rgba(244,230,207,.22)';
    circle(c, W / 2 + (i - (S.list.length - 1) / 2) * gap, 690, i === S.index ? 8 : 5); c.fill();
  }
  c.textBaseline = 'alphabetic';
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
  if (game.state === 'playing') { onPause(); showScreen('paused'); }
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
    if (key === 'p') { pauseGame(); return; }
    // Enter or Space on a focused button of the top bar presses that button
    if ((key === 'Enter' || key === ' ') && e.target.closest && e.target.closest('button')) return;
    if (!e.repeat && onKey(key)) e.preventDefault();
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
