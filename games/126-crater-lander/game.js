/* =========================================================
   126 · CRATER LANDER: game.js
   Fly a little moon lander with one engine and set it down gently.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the moon and the ship
             → flying and landing → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'crater-lander', font: '"Trebuchet MS", "Fira Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. ground: the surface from left to right as [x, y] points.
   pads: which pieces of the surface are landing pads (piece 0 joins point 0 and 1).
   g: gravity (px/s²) · fuel: seconds of engine · wind: sideways push (px/s²)
   start: [x, y, vx] · reserve: fuel (%) to keep for the third star
   barge: a pad that slides from side to side · rocks: drifting boulders [y, radius, speed, first x]
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Quiet Plain', text: 'Fire the engine to slow down. Touch down gently on the striped pad.', g: 24, fuel: 24, wind: 0, reserve: 55, start: [240, 90, 0], pads: [3],
    ground: [[0, 560], [60, 600], [120, 585], [170, 620], [310, 620], [360, 580], [420, 600], [480, 550]] },
  { name: 'Sideways Drift', text: 'You arrive moving sideways. Lean against the drift to stop it.', g: 27, fuel: 24, wind: 0, reserve: 52, start: [70, 90, 34], pads: [4],
    ground: [[0, 600], [70, 560], [130, 610], [220, 540], [330, 630], [440, 630], [480, 590]] },
  { name: 'Deep Crater', text: 'The pad hides at the bottom of a narrow crater.', g: 30, fuel: 24, wind: 0, reserve: 50, start: [80, 90, 0], pads: [4],
    ground: [[0, 520], [90, 500], [170, 470], [230, 500], [265, 650], [345, 650], [385, 480], [440, 520], [480, 500]] },
  { name: 'Needle Spires', text: 'Climb over the spires, then come down behind them.', g: 30, fuel: 27, wind: 0, reserve: 48, start: [52, 250, 0], pads: [8],
    ground: [[0, 610], [105, 640], [150, 400], [175, 620], [235, 640], [265, 330], [295, 625], [340, 645], [370, 600], [445, 600], [480, 560]] },
  { name: 'Dust Wind', text: 'A steady wind pushes you to the right. Watch the arrow.', g: 30, fuel: 27, wind: 9, reserve: 48, start: [320, 90, 0], pads: [2],
    ground: [[0, 580], [50, 540], [90, 610], [170, 610], [230, 500], [300, 590], [370, 520], [430, 600], [480, 570]] },
  { name: 'Heavy Moon', text: 'Gravity is much stronger here. Start braking early.', g: 45, fuel: 24, wind: 0, reserve: 42, start: [420, 90, -20], pads: [2],
    ground: [[0, 620], [60, 570], [100, 630], [180, 630], [240, 560], [310, 600], [370, 480], [420, 560], [480, 520]] },
  { name: 'Supply Run', text: 'Deliver to both pads. Each touchdown fills the tank again.', g: 31, fuel: 24, wind: 0, reserve: 45, start: [240, 90, 0], pads: [1, 7],
    ground: [[0, 560], [30, 620], [105, 620], [160, 540], [210, 470], [250, 430], [290, 500], [370, 590], [445, 590], [480, 540]] },
  { name: 'The Barge', text: 'The pad is a barge that never stands still. Match its speed.', g: 29, fuel: 30, wind: 0, reserve: 42, start: [240, 90, 0], pads: [],
    barge: { y: 520, w: 100, c: 240, swing: 140, rate: 0.45 },
    ground: [[0, 600], [60, 650], [140, 610], [220, 665], [300, 620], [390, 660], [480, 590]] },
  { name: 'Tumbling Rocks', text: 'Boulders drift across the sky. Choose your moment.', g: 31, fuel: 28, wind: 0, reserve: 42, start: [60, 80, 0], pads: [5],
    rocks: [[250, 20, 46, 300], [390, 25, -38, 120]],
    ground: [[0, 560], [80, 600], [150, 530], [230, 610], [300, 570], [340, 640], [420, 640], [480, 580]] },
  { name: 'Grand Tour', text: 'Three deliveries, a light wind and one stray boulder.', g: 33, fuel: 26, wind: -6, reserve: 38, start: [240, 80, 0], pads: [1, 5, 9],
    rocks: [[240, 18, 40, 60]],
    ground: [[0, 540], [20, 580], [90, 580], [130, 470], [170, 540], [205, 650], [280, 650], [320, 500], [355, 420], [385, 545], [455, 545], [480, 500]] },
];
const EXTRA = null;
const starRules = (level) => ['Make every delivery', 'Touch down softly every time', `Keep ${level.reserve}% of a tank`];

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
   The moon and the ship
   --------------------------------------------------------- */
const THRUST = 92;                 // engine push (px/s²)
const TURN = 2.2;                  // radians per second
const TILT_MAX = 1.55;
const SAFE = { vy: 44, vx: 22, tilt: 0.22 };
const SOFT = 24;                   // falling speed that still counts as soft
const FOOT = 12;                   // the feet are this far below the middle
const HULL = [[-11, FOOT], [11, FOOT], [-11, -2], [11, -2], [0, -13]];
let S = null;

/** Height (y) of the ground below x. */
function groundY(ground, x) {
  for (let i = 1; i < ground.length; i++) {
    const [x0, y0] = ground[i - 1];
    const [x1, y1] = ground[i];
    if (x <= x1) return lerp(y0, y1, clamp((x - x0) / (x1 - x0), 0, 1));
  }
  return ground[ground.length - 1][1];
}

function setupLevel(level) {
  const pads = level.pads.map((i) => ({ x0: level.ground[i][0], x1: level.ground[i + 1][0], y: level.ground[i][1], vx: 0, done: false }));
  if (level.barge) pads.push({ x0: 0, x1: 0, y: level.barge.y, vx: 0, done: false, barge: level.barge });
  const [x, y, vx] = level.start;
  S = {
    level, pads, x, y, vx, vy: 0, a: 0, fuel: level.fuel, landed: null, thrust: false, time: 0, score: 0, soft: true,
    rocks: (level.rocks || []).map(([ry, r, speed, rx]) => ({ x: rx, y: ry, r, speed })),
    wind: 0, pointer: null, puff: 0,
  };
  moveBarge();
}

function moveBarge() {
  for (const p of S.pads) {
    if (!p.barge) continue;
    const b = p.barge;
    const mid = b.c + Math.sin(S.time * b.rate) * b.swing;
    p.x0 = mid - b.w / 2;
    p.x1 = mid + b.w / 2;
    p.vx = Math.cos(S.time * b.rate) * b.swing * b.rate;
  }
}

/** Where a point of the ship is in the world. */
function hullPoint([px, py]) {
  const c = Math.cos(S.a);
  const s = Math.sin(S.a);
  return [S.x + px * c - py * s, S.y + px * s + py * c];
}

/* ---------------------------------------------------------
   Flying and landing
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  moveBarge();
  for (const r of S.rocks) {
    r.x += r.speed * dt;
    if (r.x > W + r.r) r.x = -r.r;
    if (r.x < -r.r) r.x = W + r.r;
  }
  S.wind = S.level.wind * (1 + 0.3 * Math.sin(S.time * 0.8));
  steer(dt);
  S.thrust = (keys.up || keys.fire) && S.fuel > 0;
  if (S.thrust) {
    S.fuel = Math.max(0, S.fuel - dt);
    exhaust(dt);
  }

  if (S.landed) {
    const pad = S.landed;
    S.x += pad.vx * dt;
    if (!S.thrust) return;
    S.landed = null;                 // take off again
    S.y -= 2;
    S.vx = pad.vx;
    S.vy = -12;
  }

  const push = S.thrust ? THRUST : 0;
  S.vx += (Math.sin(S.a) * push + S.wind) * dt;
  S.vy += (S.level.g - Math.cos(S.a) * push) * dt;
  S.x += S.vx * dt;
  S.y += S.vy * dt;
  if (S.x < 14) { S.x = 14; S.vx = Math.abs(S.vx) * 0.3; }
  if (S.x > W - 14) { S.x = W - 14; S.vx = -Math.abs(S.vx) * 0.3; }
  if (S.y < 18) { S.y = 18; S.vy = Math.max(0, S.vy); }

  if (S.rocks.some((r) => Math.hypot(r.x - S.x, r.y - S.y) < r.r + 10)) { crash('A boulder hit the lander'); return; }
  checkGround();
}

/** Keys turn the ship. A held mouse button or finger leans it towards that side and fires. */
function steer(dt) {
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (S.pointer !== null) {
    const goal = clamp((S.pointer - S.x) / 180, -1, 1) * 0.6;
    S.a += clamp(goal - S.a, -TURN * dt, TURN * dt);
  } else if (!S.landed) {
    S.a = clamp(S.a + dir * TURN * dt, -TILT_MAX, TILT_MAX);
  }
}

function checkGround() {
  const points = HULL.map(hullPoint);
  // The barge can only be touched from above
  const barge = S.pads.find((p) => p.barge);
  const onBarge = barge && points.some(([x, y]) => x >= barge.x0 && x <= barge.x1 && y >= barge.y && y <= barge.y + 16);
  if (!onBarge && !points.some(([x, y]) => y >= groundY(S.level.ground, x))) return;

  const feet = points.slice(0, 2);
  const pad = S.pads.find((p) => feet.every(([x, y]) => x >= p.x0 - 1 && x <= p.x1 + 1 && y >= p.y - 3 && y <= p.y + 14));
  if (!pad) { crash(onBarge ? 'Only one foot was on the barge' : 'That was not a landing pad'); return; }
  if (S.vy > SAFE.vy) { crash('Too fast: the legs broke'); return; }
  if (Math.abs(S.vx - pad.vx) > SAFE.vx) { crash('Too much sideways speed'); return; }
  if (Math.abs(S.a) > SAFE.tilt) { crash('The lander tipped over'); return; }
  touchDown(pad);
}

function touchDown(pad) {
  const speed = Math.max(0, S.vy);
  S.landed = pad;
  S.y = pad.y - FOOT;
  S.a = 0;
  S.vx = 0;
  S.vy = 0;
  sound.noise(0.18, 0.25, 500);
  burst(S.x, pad.y, '#d9c7a7', 12, 70, 4);
  if (pad.done) return;
  pad.done = true;
  if (speed > SOFT) S.soft = false;
  const middle = (pad.x0 + pad.x1) / 2;
  const centred = 1 - clamp(Math.abs(S.x - middle) / ((pad.x1 - pad.x0) / 2), 0, 1);
  S.score += 500 + Math.round((SAFE.vy - speed) * 8 + centred * 150 + S.fuel * 25);
  floatText(speed > SOFT ? 'Down!' : 'Soft landing!', clamp(S.x, 80, W - 80), pad.y - 36, '#ffe6a3');
  sound.tone(660, 0.18, 'sine', 0.2, 990);
  const percent = fuelPercent();
  if (S.pads.every((p) => p.done)) {
    endLevel({ stars: starsFor(S.soft, percent, S.level.reserve), score: S.score, title: 'Safe on the moon!', reason: `Fuel left: ${percent}%` });
  } else {
    S.fuel = S.level.fuel;
    floatText('Tank filled', clamp(S.x, 80, W - 80), pad.y - 56, '#8fe3c8');
  }
}

function crash(reason) {
  S.thrust = false;
  burst(S.x, S.y, '#ff8a4c', 40, 220, 5);
  burst(S.x, S.y, '#e8e2f4', 20, 150, 4);
  sound.noise(0.7, 0.5, 900);
  S.dead = true;
  endLevel({ stars: 0, score: S.score, title: 'Crash!', reason });
}

function exhaust(dt) {
  S.puff += dt;
  if (S.puff < 0.04) return;
  S.puff = 0;
  const [x, y] = hullPoint([0, 16]);
  burst(x, y, Math.random() < 0.5 ? '#ffd166' : '#ff7a45', 2, 50, 4);
  sound.noise(0.08, 0.09, 260);
}

const fuelPercent = () => Math.round(S.fuel / S.level.fuel * 100);
const starsFor = (soft, percent, reserve) => 1 + (soft ? 1 : 0) + (percent >= reserve ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress() {}
function onPointer(type, x) {
  if (type === 'down') { S.pointer = x; keys.fire = true; }
  else if (type === 'move') { if (S.pointer !== null) S.pointer = x; }
  else { S.pointer = null; keys.fire = false; }
}

function hudValues() {
  const down = Math.round(S.vy);
  const side = Math.round(S.vx);
  return [['Fuel', fuelPercent() + '%'], ['Fall', down], ['Drift', (side > 0 ? '→' : side < 0 ? '←' : '') + Math.abs(side)],
    ['Pads', S.pads.filter((p) => p.done).length + '/' + S.pads.length]];
}

/* ---------------------------------------------------------
   Drawing: a dusk sky, an ochre moon and a tin lander
   --------------------------------------------------------- */
const STARS = Array.from({ length: 90 }, (_, i) => [(i * 137.5) % W, (i * i * 53.7 + i * 11) % 520, 0.6 + (i % 4) * 0.35]);

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#120f2e');
  sky.addColorStop(0.65, '#3b2550');
  sky.addColorStop(1, '#8a4a52');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#fdf3dc';
  STARS.forEach(([x, y, r], i) => {
    c.globalAlpha = reduceMotion ? 0.6 : 0.45 + 0.35 * Math.sin(time * 1.5 + i);
    circle(c, x, y, r);
    c.fill();
  });
  c.globalAlpha = 1;
  // A far blue planet
  c.fillStyle = '#4aa3c7'; circle(c, 390, 120, 38); c.fill();
  c.fillStyle = '#7fd0b0'; circle(c, 378, 110, 14); c.fill(); circle(c, 404, 132, 9); c.fill();
  c.fillStyle = 'rgba(18,15,46,.45)'; c.beginPath(); c.arc(390, 120, 38, -1.2, 1.9); c.fill();

  const ground = S.level.ground;
  // Far hills
  c.fillStyle = 'rgba(40,24,60,.55)';
  c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) c.lineTo(x, 490 + 45 * Math.sin(x * 0.021 + S.level.g) + 20 * Math.sin(x * 0.067));
  c.lineTo(W, H); c.fill();
  // The surface
  const soil = c.createLinearGradient(0, 400, 0, H);
  soil.addColorStop(0, '#d8a465');
  soil.addColorStop(1, '#6e4538');
  c.fillStyle = soil;
  c.beginPath(); c.moveTo(0, H);
  ground.forEach(([x, y]) => c.lineTo(x, y));
  c.lineTo(W, H); c.fill();
  c.strokeStyle = '#ffe0ab'; c.lineWidth = 2.5; c.lineJoin = 'round';
  c.beginPath();
  ground.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
  c.fillStyle = 'rgba(60,30,30,.28)';
  for (let i = 0; i < 26; i++) {
    const x = (i * 97 + 31) % W;
    const y = groundY(ground, x) + 16 + (i * 41) % 60;
    c.beginPath(); c.ellipse(x, y, 5 + i % 7, 2 + i % 3, 0, 0, Math.PI * 2); c.fill();
  }

  for (const p of S.pads) drawPad(c, p, time);
  for (const r of S.rocks) drawRock(c, r, time);
  if (!S.dead) drawShip(c, time);
  drawGauges(c);
}

function drawPad(c, p, time) {
  const w = p.x1 - p.x0;
  if (p.barge) {
    c.fillStyle = '#4d6a86'; roundRect(c, p.x0, p.y, w, 18, 6); c.fill();
    c.fillStyle = '#ff9f45';
    for (const x of [p.x0 + 12, p.x1 - 20]) c.fillRect(x, p.y + 18, 8, reduceMotion ? 6 : 6 + Math.sin(time * 20 + x) * 3);
  }
  c.fillStyle = p.done ? '#8fe3c8' : '#2a1f3d';
  c.fillRect(p.x0, p.y - 2, w, 7);
  c.fillStyle = p.done ? '#2f8f74' : '#ffd166';
  for (let x = p.x0 + 3; x < p.x1 - 8; x += 16) c.fillRect(x, p.y - 2, 8, 7);
  // Beacons
  c.fillStyle = p.done ? '#8fe3c8' : (reduceMotion || Math.sin(time * 5) > 0 ? '#ff5d73' : '#7a3346');
  for (const x of [p.x0 + 2, p.x1 - 2]) { c.fillRect(x - 1, p.y - 12, 2, 10); circle(c, x, p.y - 13, 3); c.fill(); }
}

function drawRock(c, r, time) {
  c.save();
  c.translate(r.x, r.y);
  c.rotate(reduceMotion ? 0 : time * r.speed / 60);
  c.fillStyle = '#9b7b72';
  c.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    const d = r.r * (i % 2 ? 0.9 : 1.08);
    c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath(); c.fill();
  c.strokeStyle = '#e8c9a6'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#6e524f'; circle(c, -r.r * 0.3, -r.r * 0.2, r.r * 0.28); c.fill(); circle(c, r.r * 0.35, r.r * 0.3, r.r * 0.16); c.fill();
  c.restore();
}

function drawShip(c, time) {
  c.save();
  c.translate(S.x, S.y);
  c.rotate(S.a);
  if (S.thrust) {
    const len = 16 + (reduceMotion ? 0 : Math.sin(time * 45) * 5);
    c.fillStyle = '#ff7a45'; c.beginPath(); c.moveTo(-6, 7); c.lineTo(0, 9 + len); c.lineTo(6, 7); c.fill();
    c.fillStyle = '#ffe6a3'; c.beginPath(); c.moveTo(-3, 7); c.lineTo(0, 8 + len * 0.55); c.lineTo(3, 7); c.fill();
  }
  c.strokeStyle = '#e8e2f4'; c.lineWidth = 2;
  c.beginPath();
  for (const s of [-1, 1]) { c.moveTo(s * 6, 2); c.lineTo(s * 11, FOOT); c.moveTo(s * 7, FOOT); c.lineTo(s * 14, FOOT); }
  c.stroke();
  c.fillStyle = '#c9c2dc'; roundRect(c, -10, -2, 20, 9, 2); c.fill();
  c.fillStyle = '#f4efff'; c.beginPath(); c.arc(0, -2, 10, Math.PI, 0); c.fill();
  c.fillStyle = '#35c2c9'; circle(c, 0, -5, 4); c.fill();
  c.fillStyle = '#ff5d73'; c.fillRect(-10, 1, 20, 2.5);
  c.restore();
}

/** Fuel bar, a speed light and the wind arrow, drawn on the picture itself. */
function drawGauges(c) {
  c.fillStyle = 'rgba(18,15,46,.6)'; roundRect(c, 12, 12, 122, 14, 7); c.fill();
  const f = S.fuel / S.level.fuel;
  c.fillStyle = f > S.level.reserve / 100 ? '#8fe3c8' : '#ff8a4c';
  if (f > 0.02) { roundRect(c, 14, 14, 118 * f, 10, 5); c.fill(); }
  c.fillStyle = '#ffe6a3'; c.fillRect(14 + 118 * S.level.reserve / 100, 10, 2, 18);
  c.font = 'bold 13px ' + INFO.font; c.textAlign = 'left';
  const safe = S.vy <= SAFE.vy && Math.abs(S.vx - (S.level.barge ? S.pads[0].vx : 0)) <= SAFE.vx && Math.abs(S.a) <= SAFE.tilt;
  c.fillStyle = safe ? '#8fe3c8' : '#ff8a4c';
  c.fillText(S.landed ? '● Resting' : safe ? '● Safe to land' : S.vy > SAFE.vy ? '▼ Too fast' : Math.abs(S.a) > SAFE.tilt ? '⟲ Too tilted' : '↔ Drifting', 14, 46);
  if (S.level.wind) {
    c.textAlign = 'right'; c.fillStyle = '#e8e2f4';
    c.fillText('Wind ' + (S.wind > 0 ? '→'.repeat(2) : '←'.repeat(2)), W - 14, 24);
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
  if (S) S.pointer = null;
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
