/* =========================================================
   21 · KITE DRIFT: game.js
   A one-button flying game with a paper kite.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building the sky
             → flying and hitting things → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'kite-drift', font: '"Gill Sans", Calibri, "Trebuchet MS", sans-serif' };

/* ---------------------------------------------------------
   Levels
   gates: how many to pass · hole: height of the opening · every: distance between gates
   speed: px per second · sway: how far gates move up and down · gust: strength of the wind zones
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Breeze', text: 'Tap to lift the kite. Fly through the openings and pick up ribbons.', gates: 10, hole: 230, every: 300, speed: 140, sway: 0, gust: 0 },
  { name: 'Bamboo Grove', text: 'More bamboo, a little closer together.', gates: 14, hole: 210, every: 280, speed: 150, sway: 0, gust: 0 },
  { name: 'Swinging Banners', text: 'These gates sway up and down. Watch the rhythm.', gates: 14, hole: 215, every: 290, speed: 150, sway: 45, gust: 0 },
  { name: 'Rooftop Run', text: 'A faster wind blows over the rooftops.', gates: 18, hole: 205, every: 300, speed: 185, sway: 0, gust: 0 },
  { name: 'Rising Air', text: 'Pale columns of warm air push the kite up. Tap less inside them!', gates: 16, hole: 205, every: 310, speed: 160, sway: 0, gust: -420 },
  { name: 'Market Street', text: 'Narrow openings between the stalls.', gates: 20, hole: 180, every: 280, speed: 160, sway: 0, gust: 0 },
  { name: 'Downdraft', text: 'Cold air pushes the kite down. Tap faster inside the blue columns.', gates: 18, hole: 195, every: 310, speed: 170, sway: 0, gust: 380 },
  { name: 'Festival Parade', text: 'Everything moves, and it moves quickly.', gates: 22, hole: 190, every: 290, speed: 180, sway: 60, gust: 0 },
  { name: 'Monsoon Edge', text: 'Swaying gates and warm air together.', gates: 24, hole: 185, every: 310, speed: 180, sway: 45, gust: -360 },
  { name: 'Kite Master', text: 'Thirty gates: fast, narrow and restless.', gates: 30, hole: 172, every: 295, speed: 195, sway: 50, gust: 0 },
];
const EXTRA = { name: 'Endless wind', level: { name: 'Endless wind', gates: Infinity, hole: 220, every: 300, speed: 150, sway: 0, gust: 0 } };
const starRules = () => ['Fly through the last gate', 'Never tear the kite', 'Collect at least 80% of the ribbons'];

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
   Building the sky
   --------------------------------------------------------- */
const KITE_X = 130;            // the kite stays here; the world moves past it
const KITE_R = 14;
const GATE_W = 58;
const GROUND = 660;
const GRAVITY = 1250;
const LIFT = -400;
let S = null;

function addGate() {
  const { level } = S;
  const n = S.gates.length;
  const last = S.gates[n - 1];
  // Endless mode gets a little harder with every gate, up to a limit
  const hard = game.extra ? Math.min(1, n / 60) : 0;
  const hole = level.hole - hard * 50;
  const sway = game.extra ? (n > 12 ? hard * 60 : 0) : level.sway;
  const edge = 70 + hole / 2 + sway;
  // The next opening is never further up or down than the kite can manage on the way
  const reach = 190;
  const from = last ? last.base : 330;
  const base = clamp(from + rand(-reach, reach), edge, GROUND - edge);
  const x = last ? last.x + level.every : 520;
  S.gates.push({ x, base, y: base, hole, sway, phase: rand(0, 6.28), passed: false });
  const middle = last ? (last.base + base) / 2 : 330;
  S.ribbons.push({ x: x - level.every / 2 + GATE_W / 2, y: clamp(middle + rand(-45, 45), 80, GROUND - 60), taken: false });
  if (level.gust && n % 3 === 1) S.winds.push({ x: x - level.every + GATE_W + 40, w: level.every - GATE_W - 80 });
}

function setupLevel(level) {
  S = {
    level, x: 0, y: 330, vy: 0, time: 0, gates: [], ribbons: [], winds: [],
    passed: 0, taken: 0, patches: 3, safe: 0, score: 0, started: false, tail: [],
  };
  while (S.gates.length < Math.min(level.gates, 6)) addGate();
}

/* ---------------------------------------------------------
   Flying
   --------------------------------------------------------- */
function lift() {
  S.started = true;
  S.vy = LIFT;
  sound.tone(420, 0.1, 'sine', 0.2, 640);
}

/** Circle against rectangle: is the closest point of the rectangle inside the circle? */
function hits(cx, cy, r, x, y, w, h) {
  const dx = cx - clamp(cx, x, x + w);
  const dy = cy - clamp(cy, y, y + h);
  return dx * dx + dy * dy < r * r;
}

const speedNow = () => S.level.speed + (game.extra ? Math.min(70, S.passed * 1.2) : 0);

function updateGame(dt) {
  if (!S.started) return;                 // the kite waits for the first tap
  S.time += dt;
  S.safe -= dt;
  S.x += speedNow() * dt;
  const worldX = S.x + KITE_X;

  let force = GRAVITY;
  for (const w of S.winds) if (worldX > w.x && worldX < w.x + w.w) force += S.level.gust;
  S.vy = Math.min(S.vy + force * dt, 520);
  S.y += S.vy * dt;
  if (S.y < KITE_R) { S.y = KITE_R; S.vy = 0; }

  for (const g of S.gates) {
    g.y = g.base + Math.sin(S.time * 1.6 + g.phase) * g.sway;
    if (g.x > worldX + 60) break;
    if (g.x + GATE_W < worldX - 60) continue;
    if (S.safe <= 0) {
      const top = g.y - g.hole / 2;
      const bottom = g.y + g.hole / 2;
      if (hits(worldX, S.y, KITE_R, g.x, -100, GATE_W, top + 100) || hits(worldX, S.y, KITE_R, g.x, bottom, GATE_W, H)) tear();
    }
    if (!g.passed && worldX > g.x + GATE_W) {
      g.passed = true;
      S.passed++;
      S.score += 10;
      sound.tone(660, 0.07, 'triangle', 0.12);
    }
  }
  for (const r of S.ribbons) {
    if (!r.taken && Math.hypot(r.x - worldX, r.y - S.y) < KITE_R + 20) {
      r.taken = true;
      S.taken++;
      S.score += 15;
      burst(KITE_X, S.y, '#e8a020', 10);
      sound.tone(880, 0.09, 'triangle', 0.2, 1320);
    }
  }
  if (S.y > GROUND - KITE_R) {
    S.y = GROUND - KITE_R;
    S.vy = LIFT * 1.3;                    // bounce back into the air
    if (S.safe <= 0) tear();
  }
  if (game.state !== 'playing') return;
  if (game.extra) {
    while (S.gates.length - S.passed < 6) addGate();
  } else {
    if (S.gates.length < S.level.gates && S.gates.length - S.passed < 6) addGate();
    if (S.passed === S.level.gates && worldX > S.gates[S.passed - 1].x + 170) reachGoal();
  }
}

/** Hitting something tears the kite. After three tears it can't fly any more. */
function tear() {
  S.patches--;
  S.safe = 1.6;
  burst(KITE_X, S.y, '#e0533d', 18, 200);
  sound.noise(0.25, 0.4, 1800);
  if (S.patches <= 0) {
    endLevel({ stars: 0, score: S.score, title: game.extra ? 'The wind drops' : 'Torn to pieces', reason: `${S.passed} gates passed` });
  }
}

function starsFor(patches, taken, total) {
  return 1 + (patches === 3 ? 1 : 0) + (taken >= total * 0.8 ? 1 : 0);
}

function reachGoal() {
  S.score += S.patches * 50;
  endLevel({
    stars: starsFor(S.patches, S.taken, S.ribbons.length), score: S.score,
    title: 'What a flight!', reason: `${S.taken} of ${S.ribbons.length} ribbons`,
  });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire' || action === 'up') lift(); }
function onPointer(type) { if (type === 'down') lift(); }

const hudValues = () => [
  ['Gates', game.extra ? S.passed : `${S.passed}/${S.level.gates}`],
  ['Ribbons', S.taken],
  ['Kite', '◆'.repeat(Math.max(0, S.patches)) + '◇'.repeat(3 - Math.max(0, S.patches))],
];

/* ---------------------------------------------------------
   Drawing: every layer is a flat "paper" shape with a soft shadow
   --------------------------------------------------------- */
function paperHills(c, color, base, height, scroll, wave) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x <= W + 12; x += 12) {
    const wx = (x + scroll) / wave;
    c.lineTo(x, base - (Math.sin(wx) + Math.sin(wx * 2.3) * 0.4) * height);
  }
  c.lineTo(W, H);
  c.fill();
}

function drawBamboo(c, x, y, h) {
  for (let i = 0; i < 3; i++) {
    const px = x + i * 20;
    const top = y + (i === 1 ? 0 : 7);
    c.fillStyle = ['#5f9b63', '#7cb56f', '#538a5a'][i];
    c.fillRect(px, top, 18, h);
    c.fillStyle = 'rgba(30,70,45,.45)';
    for (let k = top + 34; k < y + h; k += 46) c.fillRect(px, k, 18, 3);
  }
  c.fillStyle = '#8cc67c';
  for (const side of [-1, 1]) {
    c.beginPath();
    c.ellipse(x + 29 + side * 34, y + 46, 20, 6, side * 0.5, 0, 6.3);
    c.fill();
  }
}

function drawBanner(c, x, bottom) {
  c.fillStyle = '#8a5a44';
  c.fillRect(x + 8, 0, 3, bottom - 20);
  c.fillRect(x + GATE_W - 11, 0, 3, bottom - 20);
  c.fillStyle = '#d9604a';
  c.fillRect(x, 0, GATE_W, bottom);
  c.fillStyle = '#f3c669';
  for (let y = bottom - 34; y > -30; y -= 60) { circle(c, x + GATE_W / 2, y, 11); c.fill(); }
  c.fillStyle = '#b8452f';
  c.fillRect(x - 5, bottom - 10, GATE_W + 10, 10);
}

function drawKite(c, x, y, vy, time) {
  // The tail follows where the kite has been
  c.strokeStyle = '#3b3a55';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x - 12, y + 8);
  for (let i = 1; i <= 7; i++) c.lineTo(x - 12 - i * 10, y + 8 - vy * i * 0.012 + Math.sin(time * 9 - i) * (reduceMotion ? 0 : 1 + i));
  c.stroke();
  c.save();
  c.translate(x, y);
  c.rotate(clamp(vy / 900, -0.5, 0.6));
  c.fillStyle = '#e0533d';
  c.beginPath(); c.moveTo(24, -4); c.lineTo(0, -20); c.lineTo(-20, 6); c.lineTo(2, 18); c.fill();
  c.fillStyle = '#f3c669';
  c.beginPath(); c.moveTo(24, -4); c.lineTo(0, -20); c.lineTo(-20, 6); c.fill();
  c.strokeStyle = '#fffaf1';
  c.beginPath(); c.moveTo(24, -4); c.lineTo(-20, 6); c.moveTo(0, -20); c.lineTo(2, 18); c.stroke();
  c.restore();
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#a9d8d8'); sky.addColorStop(0.7, '#fdeacb'); sky.addColorStop(1, '#f9c7a5');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff6dd';
  circle(c, 350, 150, 52); c.fill();
  c.fillStyle = '#ffffffcc';
  for (let i = 0; i < 4; i++) {
    const x = W + 80 - (S.x * 0.15 + i * 190) % (W + 200);
    const y = 90 + (i * 83) % 200;
    circle(c, x, y, 24); c.fill(); circle(c, x + 28, y + 6, 18); c.fill(); circle(c, x - 26, y + 8, 16); c.fill();
  }
  paperHills(c, '#e9b9a0', 520, 34, S.x * 0.2, 90);
  paperHills(c, '#d78f7c', 590, 26, S.x * 0.45, 60);

  for (const w of S.winds) {
    const x = w.x - S.x;
    if (x > W || x + w.w < 0) continue;
    const up = S.level.gust < 0;
    c.fillStyle = up ? 'rgba(255,255,255,.35)' : 'rgba(80,130,200,.22)';
    c.fillRect(x, 0, w.w, GROUND);
    c.strokeStyle = up ? '#ffffff' : '#5a86c0';
    c.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const move = reduceMotion ? 0 : time * 120;
      const y = ((i * 120 + (up ? -move : move)) % 720 + 720) % 720;
      const ax = x + 25 + (i * 37) % Math.max(20, w.w - 50);
      const d = up ? 9 : -9;
      c.beginPath(); c.moveTo(ax - 9, y + d); c.lineTo(ax, y); c.lineTo(ax + 9, y + d); c.stroke();
    }
  }
  for (const g of S.gates) {
    const x = g.x - S.x;
    if (x > W + 40 || x < -110) continue;
    drawBanner(c, x, g.y - g.hole / 2);
    drawBamboo(c, x, g.y + g.hole / 2, H - g.y);
  }
  for (const r of S.ribbons) {
    const x = r.x - S.x;
    if (r.taken || x > W + 30 || x < -30) continue;
    c.fillStyle = '#e8a020';
    c.beginPath(); c.moveTo(x, r.y); c.lineTo(x - 17, r.y - 11); c.lineTo(x - 17, r.y + 11); c.fill();
    c.beginPath(); c.moveTo(x, r.y); c.lineTo(x + 17, r.y - 11); c.lineTo(x + 17, r.y + 11); c.fill();
    c.fillStyle = '#b8452f';
    circle(c, x, r.y, 5); c.fill();
  }
  paperHills(c, '#7a5c5e', GROUND + 8, 5, S.x, 40);
  const bob = S.started || reduceMotion ? 0 : Math.sin(time * 3) * 8;
  if (S.safe <= 0 || Math.floor(S.safe * 10) % 2 === 0) drawKite(c, KITE_X, S.y + bob, S.vy, time);
  if (!S.started && game.state === 'playing') {
    c.fillStyle = '#3b3a55';
    c.font = 'bold 26px ' + INFO.font;
    c.textAlign = 'center';
    c.fillText('Tap or press Space to fly', W / 2, 470);
  }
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
