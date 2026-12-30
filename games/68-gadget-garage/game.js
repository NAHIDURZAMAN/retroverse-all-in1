/* =========================================================
   68 · GADGET GARAGE: game.js
   Bolt a vehicle together from parts on a grid, then drive it
   to the flag with real physics. Plain JavaScript and canvas.

   The numbered sections below: levels, helpers, sound, effects,
   the workshop, physics, controls, drawing, saving, screens,
   input, canvas size and the main loop.
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'gadget-garage', font: '"Trebuchet MS", "Ubuntu", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Levels. ground: solid lines as x,y pairs (y grows downwards); a break between
   two lines is a gap. parts: what the workshop hands out. par: parts allowed for
   the third star. cog: the golden cog. hint: a build that works.
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Bolt', text: 'Put the driver and two motor wheels on the grid, then press GO.', goal: 1150, cog: [650, 355], par: 4,
    ground: [[-240, 400, 500, 400, 640, 385, 780, 400, 1500, 400]], parts: { D: 1, m: 2, w: 2, b: 3 },
    hint: ['......', '......', '.bDb..', '.m.m..'] },
  { name: 'Porridge Hill', text: 'Motor wheels climb. Plain wheels only roll along.', goal: 1500, cog: [900, 250], par: 4,
    ground: [[-240, 400, 420, 400, 800, 290, 1020, 290, 1340, 400, 1850, 400]], parts: { D: 1, m: 2, w: 2, b: 3 },
    hint: ['......', '......', '.bDb..', '.m.m..'] },
  { name: 'Washboard Lane', text: 'Big wheels shrug off bumps.', goal: 1500, cog: [1010, 340], par: 4,
    ground: [[-240, 400, 330, 400, 380, 372, 430, 400, 520, 400, 570, 368, 620, 400, 700, 400, 760, 366, 820, 400, 940, 400, 1010, 372, 1080, 400, 1150, 366, 1210, 400, 1850, 400]],
    parts: { D: 1, M: 2, m: 2, b: 3 }, hint: ['......', '......', '.bDb..', '.M.M..'] },
  { name: 'Puddle Jump', text: 'A rocket pushes forward. Fire it at the top of the ramp.', goal: 1550, cog: [835, 292], par: 5,
    ground: [[-240, 400, 450, 400, 720, 325, 730, 800], [950, 800, 960, 390, 1900, 390]], parts: { D: 1, m: 2, r: 1, b: 3, w: 2 },
    hint: ['......', '......', '.rDb..', '.m.m..'] },
  { name: 'The Steep Loaf', text: 'Too steep for a heavy truck. Build light, or add some push.', goal: 1500, cog: [810, 150], par: 5,
    ground: [[-240, 400, 420, 400, 760, 190, 1000, 190, 1300, 300, 1850, 300]], parts: { D: 1, m: 3, r: 1, b: 4 },
    hint: ['......', '......', '.rDb..', '.mmm..'] },
  { name: 'Balloon Gorge', text: 'Balloons lift you. Steer in the air with left and right, pop them to sink.', goal: 1650, cog: [920, 250], par: 7,
    ground: [[-240, 400, 620, 400, 630, 800], [1210, 800, 1220, 400, 2000, 400]], parts: { D: 1, m: 2, o: 4, b: 3, r: 1 },
    hint: ['......', '.ooo..', '.bDb..', '.m.m..'] },
  { name: 'Low Bridge', text: 'Duck! A tall contraption will not fit under the bridge.', goal: 1600, cog: [860, 370], par: 4,
    ground: [[-240, 400, 1950, 400], [520, 290, 1180, 290, 1180, 262, 520, 262, 520, 290]], parts: { D: 1, m: 2, M: 2, b: 5, o: 2 },
    hint: ['......', '......', '.bDb..', '.m.m..'] },
  { name: 'Two Ditches', text: 'Two gaps and two rockets. Keep the nose level with left and right.', goal: 2150, cog: [1520, 260], par: 6,
    ground: [[-240, 400, 420, 400, 640, 335, 650, 800], [870, 800, 880, 390, 1220, 390, 1420, 330, 1430, 800], [1660, 800, 1670, 390, 2500, 390]],
    parts: { D: 1, m: 2, r: 3, b: 3, w: 2 }, hint: ['......', '......', 'rrDb..', '.m.m..'] },
  { name: 'Sky Ledge', text: 'The flag sits high up. Float, steer, then pop to land.', goal: 1500, cog: [860, 170], par: 9,
    ground: [[-240, 400, 640, 400, 650, 800], [930, 800, 940, 230, 1900, 230]], parts: { D: 1, m: 2, o: 5, b: 3, r: 1 },
    hint: ['......', '.oooo.', '.bDbo.', '.m.m..'] },
  { name: 'Grand Contraption', text: 'Bumps, a bridge, a gorge and a climb. Bring everything.', goal: 2900, cog: [1500, 190], par: 9,
    ground: [[-240, 400, 300, 400, 350, 374, 400, 400, 460, 372, 520, 400, 620, 400], [620, 400, 1200, 400, 1210, 800],
      [720, 275, 960, 275, 960, 250, 720, 250, 720, 275], [1770, 800, 1780, 400, 2100, 400, 2450, 310, 2600, 310, 2750, 400, 3300, 400]],
    parts: { D: 1, m: 2, M: 2, o: 4, r: 2, b: 4 }, hint: ['......', '.ooo..', '.rDbo.', '.m.m..'] },
];
const EXTRA = null;
const starRules = (level) => ['Reach the flag', 'Grab the golden cog', `Use ${level.par} parts or fewer (the driver is free)`];

/* ---------------------------------------------------------
   2. Helpers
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
   3. Sound: every effect is made in code with the Web Audio API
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
   4. Particles and floating words (only decoration: they never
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
   5. The workshop: a 6 × 4 grid and a tray of parts
   --------------------------------------------------------- */
const COLS = 6;
const ROWS = 4;
const CELL = 40;                  // size of one part in the world
const PARTS = {
  D: { name: 'Driver', mass: 1 },
  b: { name: 'Frame', mass: 0.4 },
  w: { name: 'Wheel', mass: 0.4, r: 20 },
  m: { name: 'Motor wheel', mass: 0.9, r: 20, motor: 2.1, speed: 250 },
  M: { name: 'Big wheel', mass: 1.2, r: 29, motor: 2.4, speed: 290 },
  r: { name: 'Rocket', mass: 0.6 },
  o: { name: 'Balloon', mass: 0.1 },
};
const PAD = { x: 72, y: 322, size: 56 };
const TRAY = { y: 566, w: 68, h: 66 };
const GO = { x: 150, y: 645, w: 180, h: 46 };
const designs = {};               // the last build of every level, so a retry keeps it
let S = null;

function setupLevel(level) {
  const saved = designs[level.name];
  const types = Object.keys(level.parts);
  S = {
    level, mode: 'build', grid: saved ? saved.map((r) => [...r]) : Array.from({ length: ROWS }, () => Array(COLS).fill('.')),
    types, sel: types[0], col: 2, row: 2, msg: '', msgTime: 0, time: 0, car: null, got: false, fuel: 0,
  };
}

const countOf = (type) => S.grid.reduce((n, row) => n + row.filter((t) => t === type).length, 0);
const stockOf = (type) => (S.level.parts[type] || 0) - countOf(type);
const partsUsed = () => S.grid.flat().filter((t) => t !== '.' && t !== 'D').length;

function say(text) { S.msg = text; S.msgTime = 2.6; }

/** Puts the chosen part on a square. A square that is taken gives its part back. */
function placeAt(col, row) {
  if (S.mode !== 'build' || col < 0 || row < 0 || col >= COLS || row >= ROWS) return;
  S.col = col; S.row = row;
  if (S.grid[row][col] !== '.') { removeAt(col, row); return; }
  if (stockOf(S.sel) <= 0) { say(`No ${PARTS[S.sel].name.toLowerCase()} left`); sound.tone(160, 0.12, 'square', 0.1); return; }
  S.grid[row][col] = S.sel;
  keepDesign();
  sound.tone(330 + countOf(S.sel) * 40, 0.08, 'square', 0.1, 620);
  if (stockOf(S.sel) <= 0) S.sel = S.types.find((t) => stockOf(t) > 0) || S.sel;
}

function removeAt(col, row) {
  if (S.mode !== 'build' || S.grid[row][col] === '.') return;
  S.sel = S.grid[row][col];
  S.grid[row][col] = '.';
  keepDesign();
  sound.tone(420, 0.09, 'triangle', 0.14, 200);
}

const keepDesign = () => { designs[S.level.name] = S.grid.map((r) => r.join('')); };

function loadDesign(rows) {
  S.grid = rows.map((r) => [...r]);
  keepDesign();
}

/** The list of problems that stop the GO button, or '' when the machine can start. */
function problem() {
  if (countOf('D') !== 1) return 'Your machine needs its driver';
  if (partsUsed() === 0) return 'Bolt something to the driver first';
  // Every part must touch the driver, directly or through other parts (flood fill)
  const start = S.grid.flat().indexOf('D');
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const at = queue.pop();
    const c = at % COLS;
    const r = Math.floor(at / COLS);
    for (const [x, y] of [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]]) {
      const n = y * COLS + x;
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS && S.grid[y][x] !== '.' && !seen.has(n)) { seen.add(n); queue.push(n); }
    }
  }
  return seen.size === partsUsed() + 1 ? '' : 'Loose parts! Everything must touch';
}

/* ---------------------------------------------------------
   6. Physics: the machine is one rigid body with round colliders.
   Contacts with the ground are solved with impulses.
   --------------------------------------------------------- */
const G = 700;
const ROCKET_TIME = 0.75;

function buildCar(level) {
  const parts = [];
  S.grid.forEach((row, r) => row.forEach((t, c) => {
    if (t !== '.') parts.push({ t, x: c * CELL + CELL / 2, y: r * CELL + CELL / 2, spin: 0 });
  }));
  let m = 0, cx = 0, cy = 0;
  for (const p of parts) { const k = PARTS[p.t].mass; m += k; cx += p.x * k; cy += p.y * k; }
  cx /= m; cy /= m;
  let inertia = 0;
  const colliders = [];
  for (const p of parts) {
    p.x -= cx; p.y -= cy;
    inertia += PARTS[p.t].mass * (p.x * p.x + p.y * p.y + CELL * CELL / 3);
    if (PARTS[p.t].r) colliders.push({ x: p.x, y: p.y, r: PARTS[p.t].r, part: p });
    else if (p.t !== 'o') for (const dx of [-13, 13]) for (const dy of [-13, 13]) colliders.push({ x: p.x + dx, y: p.y + dy, r: 7, part: p });
  }
  const lowest = Math.max(...colliders.map((k) => k.y + k.r));
  const left = Math.min(...parts.map((p) => p.x)) - CELL / 2;
  const rockets = parts.filter((p) => p.t === 'r').length;
  S.fuel = rockets ? ROCKET_TIME : 0;
  return { parts, colliders, m, inertia, x: 20 - left, y: level.ground[0][1] - lowest - 1, vx: 0, vy: 0, a: 0, w: 0, grounded: 0, flipped: 0, stuck: 0 };
}

function go() {
  if (S.mode !== 'build') return false;
  const why = problem();
  if (why) { say(why); sound.tone(160, 0.15, 'square', 0.12); return false; }
  keepDesign();
  S.car = buildCar(S.level);
  S.mode = 'drive';
  S.time = 0;
  S.got = false;
  S.msgTime = 0;
  sound.tone(110, 0.3, 'sawtooth', 0.12, 330);
  return true;
}

/** Back to the workshop with the same build. */
function toWorkshop() {
  if (S.mode !== 'drive') return;
  S.mode = 'build';
  S.car = null;
  S.got = false;
  S.time = 0;
  releaseControls();
}

/** Where a point of the machine is in the world. */
function toWorld(car, x, y) {
  const s = Math.sin(car.a), c = Math.cos(car.a);
  return { x: car.x + x * c - y * s, y: car.y + x * s + y * c };
}

/** Pushes the body at a point (rx, ry from the centre). turn scales how much it spins. */
function impulse(car, rx, ry, ix, iy, turn = 1) {
  car.vx += ix / car.m;
  car.vy += iy / car.m;
  car.w += (rx * iy - ry * ix) / car.inertia * turn;
}

function findContacts(car, ground) {
  const found = [];
  for (const k of car.colliders) {
    const p = toWorld(car, k.x, k.y);
    let best = null;
    for (const line of ground) {
      for (let i = 0; i + 3 < line.length; i += 2) {
        const ax = line[i], ay = line[i + 1], dx = line[i + 2] - ax, dy = line[i + 3] - ay;
        const t = clamp(((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
        const qx = ax + dx * t, qy = ay + dy * t;
        const d = Math.hypot(p.x - qx, p.y - qy);
        if (d < k.r && d > 0.001 && (!best || d < best.d)) best = { d, qx, qy };
      }
    }
    if (!best) continue;
    const nx = (p.x - best.qx) / best.d, ny = (p.y - best.qy) / best.d;
    found.push({ k, nx, ny, pen: k.r - best.d, rx: best.qx - car.x, ry: best.qy - car.y, jn: 0, jt: 0 });
  }
  return found;
}

function updateCar(dt) {
  const car = S.car;
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  car.vy += G * dt;

  // Balloons pull upwards where they are tied, and weaker very high up
  let balloons = 0;
  for (const p of car.parts) {
    if (p.t !== 'o') continue;
    balloons++;
    const at = toWorld(car, p.x, p.y);
    const lift = 1.45 * G * clamp((at.y + 60) / 300, 0, 1);
    impulse(car, at.x - car.x, at.y - car.y, 0, -lift * dt, 0.6);
  }
  if (balloons) {
    car.vy -= car.vy * Math.min(1, balloons * 0.45) * dt;
    car.w -= car.w * 2 * dt;
  }

  // Rockets: all burn together and push towards the front of the machine
  S.burning = false;
  if (keys.fire && S.fuel > 0) {
    S.fuel = Math.max(0, S.fuel - dt);
    S.burning = true;
    const c = Math.cos(car.a), s = Math.sin(car.a);
    for (const p of car.parts) {
      if (p.t !== 'r') continue;
      const at = toWorld(car, p.x, p.y);
      impulse(car, at.x - car.x, at.y - car.y, c * 3.6 * G * dt, (s * 3.6 - 1.5) * G * dt, 0.08);
      if (random() < 0.5) { const back = toWorld(car, p.x - 22, p.y); burst(back.x, back.y, pick(['#ffb703', '#fb5607', '#fff3b0']), 1, 90, 7); }
    }
  }

  // In the air the arrows tilt the machine, and balloons can be paddled along
  if (!car.grounded && dir) {
    car.w += dir * 3.5 * dt;
    if (balloons) car.vx += dir * 90 * dt;
  }
  if (!car.grounded) car.w -= car.w * 1.5 * dt;

  const contacts = findContacts(car, S.level.ground);
  car.grounded = contacts.length;
  for (let pass = 0; pass < 6; pass++) {
    for (const h of contacts) {
      const part = PARTS[h.k.part.t];
      let vx = car.vx - car.w * h.ry, vy = car.vy + car.w * h.rx;
      const rn = h.rx * h.ny - h.ry * h.nx;
      const before = h.jn;
      h.jn = Math.max(0, h.jn - (vx * h.nx + vy * h.ny) / (1 / car.m + rn * rn / car.inertia));
      impulse(car, h.rx, h.ry, h.nx * (h.jn - before), h.ny * (h.jn - before));
      // Along the ground: motors push, free wheels roll, everything else scrapes
      const tx = -h.ny, ty = h.nx;
      vx = car.vx - car.w * h.ry; vy = car.vy + car.w * h.rx;
      const rt = h.rx * ty - h.ry * tx;
      let goal = 0, grip = 0.45, most = Infinity;
      if (part.motor) {
        goal = dir * part.speed;
        grip = dir ? 1.6 : 0.5;
        most = part.motor * G * dt;
      } else if (part.r) grip = 0.01;
      const old = h.jt;
      const limit = Math.min(most, grip * h.jn);
      h.jt = clamp(h.jt + (goal - (vx * tx + vy * ty)) / (1 / car.m + rt * rt / car.inertia), -limit, limit);
      impulse(car, h.rx, h.ry, tx * (h.jt - old), ty * (h.jt - old), part.r ? 0.25 : 1);
    }
  }
  // Ease the body out of the ground
  for (const h of contacts) {
    const push = Math.max(0, h.pen - 0.4) * 0.25;
    car.x += h.nx * push;
    car.y += h.ny * push;
  }

  car.vx *= 1 - 0.04 * dt;
  car.w = clamp(car.w, -7, 7);
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.a += car.w * dt;
  for (const p of car.parts) if (PARTS[p.t].r) p.spin += (PARTS[p.t].motor && !car.grounded ? dir * 12 : car.vx / PARTS[p.t].r) * dt;
  return contacts;
}

function updateGame(dt) {
  if (S.msgTime > 0) S.msgTime -= dt;
  if (S.mode !== 'drive') return;
  S.time += dt;
  const car = S.car;
  const contacts = updateCar(dt);
  const driver = car.parts.find((p) => p.t === 'D');
  const at = toWorld(car, driver.x, driver.y);

  if (!S.got) {
    const [cx, cy] = S.level.cog;
    if (car.parts.some((p) => { const q = toWorld(car, p.x, p.y); return Math.hypot(q.x - cx, q.y - cy) < 36; })) {
      S.got = true;
      burst(cx, cy, '#ffd166', 18, 170, 7);
      sound.tone(880, 0.25, 'triangle', 0.22, 1760);
    }
  }
  if (at.x >= S.level.goal) {
    const stars = 1 + (S.got ? 1 : 0) + (partsUsed() <= S.level.par ? 1 : 0);
    const score = 1000 + (S.got ? 500 : 0) + Math.max(0, S.level.par - partsUsed() + 2) * 100 + Math.max(0, 60 - S.time) * 10;
    endLevel({ stars, score, title: stars === 3 ? 'Master tinkerer!' : 'You made it!', reason: `Flag reached in ${formatTime(S.time)} with ${partsUsed()} parts` });
    return;
  }
  // Failing: off the world, or upside down on the helmet
  const helmet = Math.cos(car.a) < -0.2 && contacts.some((h) => h.k.part.t === 'D' || h.k.part.t === 'b');
  car.flipped = helmet ? car.flipped + dt : Math.max(0, car.flipped - dt);
  if (car.y > 650) endLevel({ stars: 0, score: 0, title: 'Splash!', reason: 'Down the ditch. Change the build or your timing.' });
  else if (car.flipped > 0.8) endLevel({ stars: 0, score: 0, title: 'Upside down', reason: 'Lean with left and right to stay level.' });
}

function popBalloon() {
  if (S.mode !== 'drive') return;
  const car = S.car;
  const i = car.parts.findIndex((p) => p.t === 'o');
  if (i < 0) return;
  const at = toWorld(car, car.parts[i].x, car.parts[i].y);
  car.parts.splice(i, 1);
  burst(at.x, at.y - 30, '#ff6b9d', 14, 160, 6);
  sound.noise(0.12, 0.3, 3000);
}

/* ---------------------------------------------------------
   7. Controls
   --------------------------------------------------------- */
function onKey(key) {
  if (S.mode === 'drive') {
    if (key === 'e' || key === 'Backspace') { toWorkshop(); return true; }
    return false;
  }
  const move = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] }[key];
  if (move) { S.col = (S.col + move[0] + COLS) % COLS; S.row = (S.row + move[1] + ROWS) % ROWS; return true; }
  if (key === ' ' || key === 'Enter') { placeAt(S.col, S.row); return true; }
  if (key === 'x' || key === 'Backspace' || key === 'Delete') { removeAt(S.col, S.row); return true; }
  if (key >= '1' && key <= String(S.types.length)) { S.sel = S.types[Number(key) - 1]; sound.click(); return true; }
  if (key === 'q' || key === 'e') { const n = S.types.length; S.sel = S.types[(S.types.indexOf(S.sel) + (key === 'e' ? 1 : n - 1)) % n]; return true; }
  if (key === 'g') { go(); return true; }
  if (key === 'h') { loadDesign(S.level.hint); say('A build that works. Make it yours!'); return true; }
  return false;
}

function onPress(action) { if (action === 'down') popBalloon(); }

const trayX = (i) => W / 2 - S.types.length * TRAY.w / 2 + i * TRAY.w;
const inBox = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const HINT_BTN = { x: 372, y: 650, w: 92, h: 36 };
const CLEAR_BTN = { x: 16, y: 650, w: 92, h: 36 };
const EDIT_BTN = { x: 12, y: 12, w: 110, h: 34 };

function onPointer(type, x, y, kind) {
  if (S.mode === 'drive') {
    if (type === 'down' && inBox(x, y, EDIT_BTN)) toWorkshop();
    return;
  }
  if (type !== 'down') return;
  if (x >= PAD.x && x < PAD.x + COLS * PAD.size && y >= PAD.y && y < PAD.y + ROWS * PAD.size) {
    placeAt(Math.floor((x - PAD.x) / PAD.size), Math.floor((y - PAD.y) / PAD.size));
    return;
  }
  S.types.forEach((t, i) => { if (inBox(x, y, { x: trayX(i), y: TRAY.y, w: TRAY.w, h: TRAY.h })) { S.sel = t; sound.click(); } });
  if (inBox(x, y, GO)) go();
  else if (inBox(x, y, HINT_BTN)) onKey('h');
  else if (inBox(x, y, CLEAR_BTN)) loadDesign(Array(ROWS).fill('.'.repeat(COLS)));
}

const hudValues = () => [['Time', formatTime(S.time)], ['Parts', partsUsed() + '/' + S.level.par], ['Cog', S.got ? '✓' : '–'],
  ['Fuel', S.fuel > 0 ? Math.ceil(S.fuel / ROCKET_TIME * 100) + '%' : '–']];

/* ---------------------------------------------------------
   8. Drawing
   --------------------------------------------------------- */
function drawWheel(c, x, y, r, spin, motor) {
  c.fillStyle = '#2b2d42'; circle(c, x, y, r); c.fill();
  c.fillStyle = motor ? '#ef8354' : '#cfd8dc'; circle(c, x, y, r * 0.58); c.fill();
  c.strokeStyle = '#2b2d42'; c.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = spin + i * Math.PI / 3;
    c.beginPath(); c.moveTo(x - Math.cos(a) * r * 0.55, y - Math.sin(a) * r * 0.55); c.lineTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); c.stroke();
  }
  c.fillStyle = '#2b2d42'; circle(c, x, y, r * 0.17); c.fill();
}

/** One part, centred on 0,0 at world size. */
function drawPart(c, t, spin, burning) {
  if (t === 'b') {
    c.fillStyle = '#c98b4b'; roundRect(c, -19, -19, 38, 38, 4); c.fill();
    c.strokeStyle = '#7a4a22'; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.moveTo(-16, -16); c.lineTo(16, 16); c.moveTo(16, -16); c.lineTo(-16, 16); c.stroke();
  } else if (t === 'w' || t === 'm' || t === 'M') {
    drawWheel(c, 0, 0, PARTS[t].r, spin, t !== 'w');
  } else if (t === 'D') {
    c.fillStyle = '#2a9d8f'; roundRect(c, -19, 0, 38, 19, 5); c.fill();
    c.fillStyle = '#f4c095'; circle(c, 0, -5, 11); c.fill();
    c.fillStyle = '#e63946'; c.beginPath(); c.arc(0, -8, 13, Math.PI, 0); c.fill(); c.fillRect(-13, -9, 30, 4);
    c.fillStyle = '#1d3557'; circle(c, 5, -3, 2.4); c.fill();
  } else if (t === 'r') {
    c.fillStyle = '#adb5bd'; roundRect(c, -16, -11, 32, 22, 8); c.fill();
    c.fillStyle = '#e63946'; c.beginPath(); c.moveTo(14, -11); c.lineTo(22, 0); c.lineTo(14, 11); c.fill(); c.fillRect(-10, -11, 6, 22);
    c.fillStyle = '#495057'; c.fillRect(-21, -7, 6, 14);
    if (burning) { c.fillStyle = '#ffb703'; c.beginPath(); c.moveTo(-21, -7); c.lineTo(-40 - Math.random() * 10, 0); c.lineTo(-21, 7); c.fill(); }
  } else if (t === 'o') {
    c.strokeStyle = '#555'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 14); c.quadraticCurveTo(6, 2, 0, -8); c.stroke();
    c.fillStyle = '#495057'; c.fillRect(-7, 12, 14, 7);
    c.fillStyle = '#ff6b9d'; c.beginPath(); c.ellipse(0, -28, 18, 22, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)'; circle(c, -7, -36, 5); c.fill();
  }
}

function drawCar(c, car) {
  c.save();
  c.translate(car.x, car.y);
  c.rotate(car.a);
  // Bolted rods first, so the machine reads as one thing
  c.strokeStyle = '#495057'; c.lineWidth = 7;
  for (const p of car.parts) for (const q of car.parts) {
    if ((q.x - p.x > 1 && q.x - p.x < CELL + 1 && Math.abs(q.y - p.y) < 1) || (q.y - p.y > 1 && q.y - p.y < CELL + 1 && Math.abs(q.x - p.x) < 1)) {
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
    }
  }
  const order = { b: 0, r: 1, D: 2, o: 3, w: 4, m: 4, M: 4 };
  for (const p of [...car.parts].sort((a, b) => order[a.t] - order[b.t])) {
    c.save(); c.translate(p.x, p.y); drawPart(c, p.t, p.spin, S.burning && S.fuel > 0); c.restore();
  }
  c.restore();
}

function drawWorld(c, time) {
  for (const line of S.level.ground) {
    const floating = line[0] === line[line.length - 2] && line[1] === line[line.length - 1];
    c.beginPath();
    c.moveTo(line[0], line[1]);
    for (let i = 2; i < line.length; i += 2) c.lineTo(line[i], line[i + 1]);
    if (!floating) { c.lineTo(line[line.length - 2], 900); c.lineTo(line[0], 900); }
    c.closePath();
    c.fillStyle = floating ? '#8d6e63' : '#b5835a';
    c.fill();
    c.strokeStyle = floating ? '#4e342e' : '#588157'; c.lineWidth = floating ? 5 : 10;
    c.beginPath(); c.moveTo(line[0], line[1]);
    for (let i = 2; i < line.length; i += 2) c.lineTo(line[i], line[i + 1]);
    c.stroke();
  }
  // Water in the ditches
  c.fillStyle = 'rgba(58,134,255,.75)';
  c.beginPath(); c.moveTo(-600, 900);
  for (let x = -600; x <= S.level.goal + 900; x += 30) c.lineTo(x, 590 + (reduceMotion ? 0 : Math.sin(x / 45 + time * 2.5) * 5));
  c.lineTo(S.level.goal + 900, 900); c.fill();
  // The flag, on whatever ground is under it
  const g = S.level.goal;
  let gy = 400;
  for (const line of S.level.ground) for (let i = 0; i + 3 < line.length; i += 2) {
    if (line[i] <= g && line[i + 2] >= g && line[i + 2] > line[i]) gy = lerp(line[i + 1], line[i + 3], (g - line[i]) / (line[i + 2] - line[i]));
  }
  c.fillStyle = '#343a40'; c.fillRect(g - 3, gy - 110, 6, 110);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? '#212529' : '#fff'; c.fillRect(g + 3 + i * 14, gy - 110 + j * 13, 14, 13); }
  if (!S.got) {
    const [x, y] = S.level.cog;
    c.save(); c.translate(x, y); c.rotate(reduceMotion ? 0 : time * 1.5);
    c.fillStyle = '#ffc300';
    for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.fillRect(-4, -18, 8, 9); }
    circle(c, 0, 0, 12); c.fill();
    c.fillStyle = '#8d6200'; circle(c, 0, 0, 4); c.fill();
    c.restore();
  }
}

function drawSky(c) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#8ecae6'); sky.addColorStop(1, '#fdf0d5');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.75)';
  const shift = S.car ? S.car.x * 0.15 : 0;
  for (let i = 0; i < 4; i++) {
    const x = ((i * 190 + 60 - shift) % 720 + 720) % 720 - 120;
    const y = 80 + (i % 2) * 70;
    for (const [dx, r] of [[0, 22], [26, 30], [54, 20]]) { circle(c, x + dx, y, r); c.fill(); }
  }
}

function button(c, b, label, color, text = '#fff', size = 18) {
  c.fillStyle = color; roundRect(c, b.x, b.y, b.w, b.h, 10); c.fill();
  c.fillStyle = text; c.font = `bold ${size}px ${INFO.font}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  c.textBaseline = 'alphabetic';
}

const level2screen = ([x, y], from, scale) => [(x - from) * scale, 215 + (y - 400) * scale];

function drawWorkshop(c, time) {
  // The whole road, shrunk to fit, so you can plan
  const from = -60, to = S.level.goal + 140;
  const scale = W / (to - from);
  c.save();
  c.beginPath(); c.rect(0, 0, W, 270); c.clip();
  c.translate(0, 215 - 400 * scale);
  c.scale(scale, scale);
  c.translate(-from, 0);
  drawWorld(c, time);
  c.fillStyle = '#e63946'; c.fillRect(40, 360, 80, 40);
  c.restore();
  // The cog is tiny from this far away, so it gets a ring
  const [gx, gy] = level2screen(S.level.cog, from, scale);
  c.strokeStyle = '#e09f1f'; c.lineWidth = 3; circle(c, gx, gy, 9); c.stroke();
  c.fillStyle = '#2b2d42'; c.font = 'bold 12px ' + INFO.font; c.textAlign = 'center';
  c.fillText('golden cog', gx, gy - 15);

  c.fillStyle = '#3d405b'; c.fillRect(0, 270, W, H - 270);
  c.fillStyle = '#f4f1de'; c.textAlign = 'center';
  c.font = 'bold 15px ' + INFO.font;
  c.fillText(S.msgTime > 0 ? S.msg : 'Tap a square to bolt on a part · tap again to remove', W / 2, 296);
  c.font = '12px ' + INFO.font;
  c.fillText('front of the machine →', W / 2, 314);
  for (let r = 0; r < ROWS; r++) {
    for (let col = 0; col < COLS; col++) {
      const x = PAD.x + col * PAD.size, y = PAD.y + r * PAD.size;
      c.fillStyle = (r + col) % 2 ? '#56597a' : '#60638a';
      c.fillRect(x, y, PAD.size, PAD.size);
    }
  }
  S.grid.forEach((row, r) => row.forEach((t, col) => {
    if (t === '.') return;
    c.save();
    c.translate(PAD.x + col * PAD.size + PAD.size / 2, PAD.y + r * PAD.size + PAD.size / 2);
    const k = t === 'o' ? 0.9 : t === 'M' ? 0.95 : 1.2;
    c.scale(k, k);
    if (t === 'o') c.translate(0, 14);
    drawPart(c, t, 0, false);
    c.restore();
  }));
  c.strokeStyle = '#ffd166'; c.lineWidth = 3;
  c.strokeRect(PAD.x + S.col * PAD.size + 2, PAD.y + S.row * PAD.size + 2, PAD.size - 4, PAD.size - 4);

  S.types.forEach((t, i) => {
    const x = trayX(i);
    c.fillStyle = t === S.sel ? '#ffd166' : '#f4f1de';
    roundRect(c, x + 2, TRAY.y, TRAY.w - 4, TRAY.h, 9); c.fill();
    c.globalAlpha = stockOf(t) ? 1 : 0.3;
    c.save(); c.translate(x + TRAY.w / 2, TRAY.y + 27);
    const k = t === 'o' ? 0.68 : t === 'M' ? 0.72 : 0.9;
    c.scale(k, k);
    if (t === 'o') c.translate(0, 14);
    drawPart(c, t, 0, false);
    c.restore();
    c.fillStyle = '#22223b'; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'center';
    c.fillText(`${PARTS[t].name.split(' ')[0]} ×${stockOf(t)}`, x + TRAY.w / 2, TRAY.y + 60);
    c.globalAlpha = 1;
  });
  button(c, GO, 'GO ▶', problem() ? '#8d8f9e' : '#e63946', '#fff', 22);
  button(c, CLEAR_BTN, 'Clear', '#6c6f8f', '#fff', 15);
  button(c, HINT_BTN, 'Hint', '#2a9d8f', '#fff', 15);
}

function camera() {
  const zoom = 0.8;
  return { zoom, x: S.car.x - W * 0.34 / zoom, y: clamp(S.car.y - H * 0.55 / zoom, -420, 400 - H * 0.6 / zoom) };
}

function drawGame(c, time) {
  drawSky(c);
  if (S.mode === 'build') { drawWorkshop(c, time); return; }
  const cam = camera();
  c.save();
  c.scale(cam.zoom, cam.zoom);
  c.translate(-cam.x, -cam.y);
  drawWorld(c, time);
  drawCar(c, S.car);
  c.restore();
  button(c, EDIT_BTN, '🔧 Rebuild', '#3d405b', '#fff', 15);
  // How far along the road the machine is
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(140, 24, 320, 8);
  c.fillStyle = '#e63946'; circle(c, 140 + 320 * clamp(S.car.x / S.level.goal, 0, 1), 28, 8); c.fill();
}

/* particles are drawn in world space while driving */
function drawWorldEffects(c) {
  if (S.mode !== 'drive') return;
  const cam = camera();
  c.save();
  c.scale(cam.zoom, cam.zoom);
  c.translate(-cam.x, -cam.y);
  drawEffects(c);
  c.restore();
}

/* ---------------------------------------------------------
   9. Saving: unlocked level, stars and best score per level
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
   10. Screens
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
   11. Input: keyboard, on-screen buttons and the canvas itself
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
   12. Canvas size: as large as fits, sharp on high-density screens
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
   13. Main loop: the rules always move in equal steps of 1/120 s,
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
  drawWorldEffects(ctx);
}

/* ---------------------------------------------------------
   14. Start-up
   --------------------------------------------------------- */
loadProgress();
updateSoundButtons();
setupLevel(LEVELS[0]);     // a first scene to show behind the menu
resize();
showMenu();
requestAnimationFrame(frame);
