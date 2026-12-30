/* =========================================================
   64 · RIDGE ROVER: game.js
   Drive a survey rover over mountain ridges, watch the fuel
   and spend your crystals on upgrades.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the ground → the rover
             → the garage → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 440;
const INFO = { id: 'ridge-rover', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels. ground: [distance, rise] steps from the start.
   cans: where fuel cans stand (distance along the road).
   gems: [distance, how many, height above the road] rows of crystals.
   zones: [from, to, 'mud' | 'ice']. par: seconds for the third star.
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Foothill Track', text: 'Hold gas to drive. Reach the beacon at the end of the ridge.', sky: ['#bfe3d8', '#f6efd9'], par: 16, cans: [2300],
    ground: [[540, 0], [400, 60], [400, -36], [540, 96], [400, -72], [680, 48], [400, -48], [810, 0]],
    gems: [[680, 5, 30], [1620, 5, 30], [2840, 5, 30], [3510, 4, 30]] },
  { name: 'Rolling Saddle', text: 'Over a crest the wheels leave the ground. Gas lifts the nose, brake drops it.', sky: ['#c6dcef', '#f8ecd4'], par: 19, cans: [2560],
    ground: [[470, 0], [340, 94], [340, -94], [340, 108], [340, -108], [400, 122], [400, -54], [400, 81], [400, -122], [680, 40], [680, 0]],
    gems: [[610, 6, 30], [1760, 5, 34], [2700, 5, 30], [3920, 5, 30]] },
  { name: 'Long Climb', text: 'A steep haul. Climbing burns fuel, so take the cans.', sky: ['#d9d2ee', '#fbe7cf'], par: 27, cans: [1300, 2500, 3600],
    ground: [[470, 0], [540, 160], [270, -29], [540, 203], [400, 0], [610, 232], [270, -44], [540, 174], [400, -29], [810, 0]],
    gems: [[680, 5, 30], [1690, 6, 30], [2840, 6, 30], [3980, 5, 30]] },
  { name: 'Bog Hollow', text: 'Mud drags at your wheels. Keep your speed up.', sky: ['#c3d5bd', '#efe9cd'], par: 25, cans: [2030, 3920], zones: [[1080, 1760, 'mud'], [2970, 3650, 'mud']],
    ground: [[540, 0], [470, -87], [680, 0], [470, 130], [540, -29], [470, -72], [680, 14], [470, 116], [540, -87], [400, 58], [810, 0]],
    gems: [[1150, 6, 28], [2160, 5, 30], [3040, 6, 28], [4460, 5, 30]] },
  { name: 'Washboard', text: 'Rows of small bumps. Feather the gas or the rover bucks over.', sky: ['#f0d7c4', '#fbf0d8'], par: 21, cans: [2160, 4050],
    ground: [[540, 0], [120, 21], [120, -21], [120, 21], [120, -21], [120, 21], [120, -21], [540, 104], [400, -52], [140, 25], [140, -25], [140, 25], [140, -25], [140, 25], [140, -25], [470, 91], [400, -117], [120, 21], [120, -21], [120, 21], [120, -21], [810, 0]],
    gems: [[680, 6, 36], [2030, 5, 30], [2700, 6, 38], [4250, 5, 36]] },
  { name: 'Glacier Run', text: 'Ice gives little grip. Build speed before each slope.', sky: ['#cfe8f7', '#f4fbff'], par: 20, cans: [2160, 3920], zones: [[1220, 2030, 'ice'], [3100, 4050, 'ice']],
    ground: [[680, 0], [400, 70], [540, -126], [400, 0], [540, 98], [540, -42], [400, -70], [540, 0], [540, 112], [400, -70], [950, 0]],
    gems: [[1280, 6, 30], [2300, 5, 30], [3240, 6, 30], [4590, 5, 30]] },
  { name: 'Sawtooth Ridge', text: 'Sharp peaks one after another. Land on your wheels.', sky: ['#e8c9d8', '#fdebd2'], par: 26, cans: [2030, 3920],
    ground: [[470, 0], [380, 170], [320, -153], [380, 187], [320, -170], [400, 204], [350, -170], [380, 170], [340, -204], [400, 221], [350, -187], [400, 153], [400, -170], [810, 0]],
    gems: [[610, 5, 32], [1760, 6, 34], [3170, 6, 34], [4460, 5, 34]] },
  { name: 'Thin Air', text: 'On the high plateau gravity is weak and jumps are long. Balance in the air.', sky: ['#9fb6e8', '#e9e2f5'], par: 24, gravity: 560, cans: [2160, 4180],
    ground: [[610, 0], [470, 144], [470, -144], [540, 176], [470, -112], [400, 96], [540, -160], [540, 160], [470, -96], [540, 128], [470, -128], [950, 0]],
    gems: [[810, 6, 60], [2030, 6, 55], [3380, 6, 60], [4720, 5, 34]] },
  { name: 'Last Drop', text: 'Fuel cans are far apart. Do not waste a drop on the downhills.', sky: ['#efc7a8', '#fbe9c9'], par: 27, cans: [2300, 4460],
    ground: [[540, 0], [540, 182], [680, -198], [610, 214], [680, -165], [680, 248], [810, -264], [610, 165], [540, -99], [680, 132], [950, 0]],
    gems: [[680, 6, 30], [1890, 6, 30], [3510, 6, 30], [5260, 6, 30]] },
  { name: 'Summit Beacon', text: 'Mud, ice and the steepest climbs on the mountain.', sky: ['#8fa3cc', '#f7d9c0'], par: 33, cans: [2030, 3920, 5800], zones: [[960, 1260, 'mud'], [4460, 5130, 'ice']],
    ground: [[540, 0], [400, 153], [350, -85], [470, 180], [400, -136], [160, 25], [160, -25], [160, 25], [160, -25], [540, 215], [400, -102], [470, 170], [400, -200], [540, 0], [470, 187], [400, -68], [540, 230], [400, -85], [950, 0]],
    gems: [[810, 6, 32], [2300, 6, 32], [3780, 6, 34], [5400, 6, 32], [6620, 5, 30]] },
];
const EXTRA = null;
const GEM_SHARE = 0.8;
const starRules = (level) => ['Reach the summit beacon', `Collect ${Math.round(GEM_SHARE * 100)}% of the crystals`, `Arrive within ${level.par} seconds`];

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
   The ground: a smooth curve through the level's points.
   Screen y grows downwards, so a rise makes y smaller.
   --------------------------------------------------------- */
const BASE = 300;
const RUNOFF = 500;

function makeTrack(level) {
  const pts = [[-400, 0], [0, 0]];
  let x = 0, h = 0;
  for (const [dx, dh] of level.ground) { x += dx; h += dh; pts.push([x, h]); }
  const end = x - RUNOFF / 2;           // the beacon stands on the last flat stretch
  pts.push([x + RUNOFF, h]);
  // Slope at every point (zero at a peak or a dip, so the curve never overshoots)
  const slopes = pts.map((p, i) => {
    if (!i || i === pts.length - 1) return 0;
    const a = (p[1] - pts[i - 1][1]) / (p[0] - pts[i - 1][0]);
    const b = (pts[i + 1][1] - p[1]) / (pts[i + 1][0] - p[0]);
    return a * b <= 0 ? 0 : (a + b) / 2;
  });
  return { pts, slopes, end, length: x };
}

/** Height (screen y) of the road at x. */
function groundY(track, x) {
  const p = track.pts;
  if (x <= p[0][0]) return BASE - p[0][1];
  if (x >= p[p.length - 1][0]) return BASE - p[p.length - 1][1];
  let lo = 0, hi = p.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (p[mid][0] <= x) lo = mid; else hi = mid; }
  const d = p[hi][0] - p[lo][0];
  const t = (x - p[lo][0]) / d;
  const t2 = t * t, t3 = t2 * t;
  return BASE - ((2 * t3 - 3 * t2 + 1) * p[lo][1] + (t3 - 2 * t2 + t) * d * track.slopes[lo] +
    (-2 * t3 + 3 * t2) * p[hi][1] + (t3 - t2) * d * track.slopes[hi]);
}
const slopeAt = (track, x) => (groundY(track, x + 2) - groundY(track, x - 2)) / 4;

/* ---------------------------------------------------------
   The rover: one rigid body on two sprung wheels
   --------------------------------------------------------- */
const WHEEL_R = 12;
const REST = 16;          // suspension length when hanging free
const MOUNT_X = 28;
const MOUNT_Y = 6;
const INERTIA = 900;
const ENGINE = 700;       // push of the stock engine
const TOP_SPEED = 390;
let S = null;

function setupLevel(level) {
  const up = progress.upgrades;
  const track = makeTrack(level);
  const gems = [];
  for (const [at, count, lift] of level.gems) {
    for (let i = 0; i < count; i++) gems.push({ x: at + i * 42, y: groundY(track, at + i * 42) - lift, got: false });
  }
  S = {
    level, track, gems,
    cans: level.cans.map((x) => ({ x, y: groundY(track, x) - 20, got: false })),
    tank: 100 + up.tank * 25, fuel: 100 + up.tank * 25,
    power: ENGINE * (1 + up.engine * 0.12), grip: 1 + up.tyres * 0.15, spring: 90 + up.springs * 18,
    gravity: level.gravity || 900,
    x: 80, y: groundY(track, 80) - 38, vx: 0, vy: 0, a: 0, w: 0, spin: 0,
    wheels: [-1, 1].map((side) => ({ side, len: REST, down: false })),
    time: 0, taken: 0, air: 0, stuck: 0, dry: 0, crashed: false, camX: 0, camY: 0, warned: false,
  };
  S.camX = S.x - W * 0.3;
  S.camY = S.y - H * 0.58;
}

/** A point of the rover (local coordinates, x forwards, y down) in the world. */
function point(lx, ly) {
  const c = Math.cos(S.a), s = Math.sin(S.a);
  return { x: S.x + lx * c - ly * s, y: S.y + lx * s + ly * c };
}

const zoneAt = (x) => ((S.level.zones || []).find((z) => x >= z[0] && x <= z[1]) || [0, 0, 'rock'])[2];
const SURFACE = { rock: { grip: 1.3, drag: 0.12 }, mud: { grip: 0.9, drag: 0.75 }, ice: { grip: 0.32, drag: 0.02 } };

function updateRover(dt, gas, brake) {
  const fueled = S.fuel > 0;
  let fx = 0, fy = S.gravity, torque = 0;
  /** Adds a force that acts at the world point p. */
  const push = (p, x, y) => { fx += x; fy += y; torque += (p.x - S.x) * y - (p.y - S.y) * x; };
  /** The ground under p: how deep p is, the normal, the tangent and the speed of p along both. */
  const touch = (p, radius) => {
    const m = slopeAt(S.track, p.x);
    const k = 1 / Math.hypot(1, m);
    const depth = radius - (groundY(S.track, p.x) - p.y) * k;
    if (depth <= 0) return null;
    const nx = m * k, ny = -k, tx = k, ty = m * k;
    const vx = S.vx - S.w * (p.y - S.y), vy = S.vy + S.w * (p.x - S.x);
    return { depth, nx, ny, tx, ty, vn: vx * nx + vy * ny, vt: vx * tx + vy * ty };
  };

  let grounded = 0;
  for (const wheel of S.wheels) {
    const hang = point(wheel.side * MOUNT_X, MOUNT_Y + REST);
    const g = touch(hang, WHEEL_R);
    wheel.down = !!g;
    wheel.len = g ? Math.max(4, REST - g.depth) : REST;
    if (!g) continue;
    grounded++;
    const surface = SURFACE[zoneAt(hang.x)];
    let load = S.spring * g.depth - 11 * g.vn;
    if (g.depth > 11) load += S.spring * 5 * (g.depth - 11);       // the suspension bottoms out
    load = Math.max(0, load);
    const at = { x: hang.x - g.nx * WHEEL_R, y: hang.y - g.ny * WHEEL_R };
    push(at, g.nx * load, g.ny * load);
    let drive = 0;
    if (gas && fueled) drive = (S.power / 2) * clamp(1 - g.vt / TOP_SPEED, 0, 1);
    else if (brake && g.vt > 8) drive = -S.power / 2;
    else if (brake && fueled) drive = -(S.power / 3) * clamp(1 + g.vt / 160, 0, 1);
    else if (Math.abs(g.vt) < 12 && !gas) drive = -g.vt * 8;     // parking brake
    const limit = load * surface.grip * S.grip;
    const along = clamp(drive, -limit, limit) - g.vt * surface.drag / 2;
    push(at, g.tx * along, g.ty * along);
  }
  // The bumpers and the roof rack can scrape the ground
  for (const [lx, ly] of [[-40, 8], [40, 8], [-36, -12], [36, -10], [0, 10]]) {
    const p = point(lx, ly);
    const g = touch(p, 0);
    if (!g) continue;
    const load = Math.max(0, 140 * g.depth - 12 * g.vn);
    push(p, g.nx * load - g.tx * clamp(g.vt * 2, -load * 0.4, load * 0.4), g.ny * load - g.ty * clamp(g.vt * 2, -load * 0.4, load * 0.4));
  }

  S.air = grounded ? 0 : S.air + dt;
  // In the air the spinning wheels turn the body: gas lifts the nose, brake drops it
  if (!grounded) torque += ((brake ? 1 : 0) - (gas ? 1 : 0)) * INERTIA * 6;
  torque -= S.w * INERTIA * (grounded ? 1.6 : 0.5);

  S.vx += fx * dt;
  S.vy += fy * dt;
  S.w += torque / INERTIA * dt;
  S.x += S.vx * dt;
  S.y += S.vy * dt;
  S.a += S.w * dt;
  if (S.x < 20) { S.x = 20; S.vx = Math.max(0, S.vx); }
  S.spin += (S.vx / WHEEL_R) * dt;

  const head = point(-4, -30);
  if (head.y > groundY(S.track, head.x)) S.crashed = true;
}

const shareOfGems = () => S.taken / S.gems.length;

function updateGame(dt) {
  const gas = keys.right || keys.up || keys.fire;
  const brake = keys.left || keys.down;
  S.time += dt;
  if (S.fuel > 0) {
    S.fuel = Math.max(0, S.fuel - (gas || brake ? 13 : 1.5) * dt);
    if (S.fuel < S.tank * 0.25 && !S.warned) { S.warned = true; sound.tone(300, 0.25, 'square', 0.12, 200); floatText('Low fuel!', S.x - S.camX, S.y - S.camY - 50, '#c2410c'); }
  }
  updateRover(dt, gas, brake);

  const near = [point(0, -8), point(-MOUNT_X, 18), point(MOUNT_X, 18)];
  const reach = (item, r) => near.some((p) => Math.hypot(p.x - item.x, p.y - item.y) < r);
  for (const g of S.gems) {
    if (g.got || Math.abs(g.x - S.x) > 70 || !reach(g, 26)) continue;
    g.got = true;
    S.taken++;
    sound.tone(900 + (S.taken % 8) * 60, 0.08, 'triangle', 0.14);
    burst(g.x - S.camX, g.y - S.camY, '#2dd4bf', 6, 90);
  }
  for (const can of S.cans) {
    if (can.got || Math.abs(can.x - S.x) > 70 || !reach(can, 36)) continue;
    can.got = true;
    S.fuel = S.tank;
    S.warned = false;
    [392, 523, 659].forEach((f, i) => sound.tone(f, 0.12, 'square', 0.1, 0, i * 0.06));
    floatText('Fuel!', can.x - S.camX, can.y - S.camY - 20, '#b45309');
  }

  // With an empty tank the drive ends when the rover stops (or has rocked in a dip long enough)
  S.dry = S.fuel <= 0 ? S.dry + dt : 0;
  S.stuck = (S.dry && Math.hypot(S.vx, S.vy) < 14) ? S.stuck + dt : 0;
  if (game.state !== 'playing') return;
  if (S.crashed) {
    const h = point(-4, -30);
    burst(h.x - S.camX, h.y - S.camY, '#f97316', 24, 190, 5);
    sound.noise(0.4, 0.5, 600);
    finishLevel(false, 'Rolled over!', 'Ease off the gas on steep crests and level out in the air.');
  } else if (S.x >= S.track.end) finishLevel(true);
  else if (S.stuck > 1.2 || S.dry > 8) finishLevel(false, 'Out of fuel', 'Grab every can, or fit a bigger tank in the garage.');
}

const starsFor = (share, time, par) => 1 + (share >= GEM_SHARE - 1e-9 ? 1 : 0) + (time <= par ? 1 : 0);

function finishLevel(arrived, title, reason) {
  const stars = arrived ? starsFor(shareOfGems(), S.time, S.level.par) : 0;
  progress.wallet = Math.min(9999, progress.wallet + S.taken);
  const score = S.taken * 100 + (arrived ? Math.round(Math.max(0, S.level.par * 2 - S.time) * 20 + S.fuel * 2) : 0);
  endLevel({
    stars, score,
    title: arrived ? 'Beacon reached!' : title,
    reason: arrived ? `${S.taken} of ${S.gems.length} crystals · ${S.time.toFixed(1)} s` : `${reason} Your ${S.taken} crystals are kept.`,
  });
  saveProgress();
}

/* ---------------------------------------------------------
   The garage: crystals buy permanent upgrades
   --------------------------------------------------------- */
const UPGRADES = {
  engine: { name: 'Engine', sign: '⚙️', text: 'More push on the climbs.' },
  tank: { name: 'Fuel tank', sign: '⛽', text: 'Holds 25 more.' },
  tyres: { name: 'Tyres', sign: '🛞', text: 'More grip on mud and ice.' },
  springs: { name: 'Springs', sign: '🔩', text: 'Stiffer, steadier landings.' },
};
const PRICES = [20, 40, 70];

function buy(id) {
  const level = progress.upgrades[id];
  if (level >= PRICES.length || progress.wallet < PRICES[level]) return false;
  progress.wallet -= PRICES[level];
  progress.upgrades[id]++;
  saveProgress();
  return true;
}

function showShop() {
  const list = $('shop-list');
  list.textContent = '';
  $('shop-wallet').textContent = `Crystals: ${progress.wallet} 💎`;
  for (const id in UPGRADES) {
    const item = UPGRADES[id];
    const have = progress.upgrades[id];
    const full = have >= PRICES.length;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'level-tile';
    b.dataset.item = id;
    b.disabled = full || progress.wallet < PRICES[have];
    b.innerHTML = `<b>${item.sign}</b><span>${item.name} · ${full ? 'maxed' : PRICES[have] + ' 💎'}</span><em>${item.text}</em><i>${'●'.repeat(have)}${'○'.repeat(PRICES.length - have)}</i>`;
    b.addEventListener('click', () => { if (buy(id)) { sound.tone(880, 0.15, 'triangle', 0.2, 1320); showShop(); } });
    list.appendChild(b);
  }
  showScreen('shop');
}

/* ---------- Controls ---------- */
function onKey() { return false; }
function onPress() {}
/** Holding the mouse or a finger on the right half is gas, on the left half is brake. */
function onPointer(type, x) {
  if (type === 'down') { keys.right = x >= W / 2; keys.left = x < W / 2; S.pointing = true; }
  else if (type === 'up' && S.pointing) { keys.right = false; keys.left = false; S.pointing = false; }
}

const hudValues = () => [['Fuel', Math.ceil(S.fuel / S.tank * 100) + '%'], ['Crystals', S.taken + '/' + S.gems.length], ['Time', formatTime(S.time)], ['To go', Math.max(0, Math.round((S.track.end - S.x) / 10)) + ' m']];

/* ---------------------------------------------------------
   Drawing: a painted survey map of misty mountains
   --------------------------------------------------------- */
function drawRidge(c, shift, base, height, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) {
    const u = x + shift;
    c.lineTo(x, base - (Math.sin(u / 130) * 0.6 + Math.sin(u / 57 + 2) * 0.4) * height);
  }
  c.lineTo(W, H);
  c.fill();
}

function drawRover(c) {
  c.save();
  c.translate(S.x - S.camX, S.y - S.camY);
  c.rotate(S.a);
  for (const wheel of S.wheels) {
    const x = wheel.side * MOUNT_X, y = MOUNT_Y + wheel.len;
    c.strokeStyle = '#475569'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x * 0.7, MOUNT_Y - 2); c.lineTo(x, y); c.stroke();
    c.fillStyle = '#1f2937'; circle(c, x, y, WHEEL_R); c.fill();
    c.fillStyle = '#cbd5e1'; circle(c, x, y, 5); c.fill();
    c.strokeStyle = '#64748b'; c.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = S.spin + i * Math.PI / 2;
      c.beginPath(); c.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); c.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); c.stroke();
    }
  }
  c.fillStyle = '#e2571e'; roundRect(c, -40, -12, 80, 20, 7); c.fill();
  c.fillStyle = '#f4efe2'; c.fillRect(-40, -1, 80, 4);
  c.fillStyle = '#b93f12'; roundRect(c, -24, -28, 36, 18, 6); c.fill();
  c.fillStyle = '#a5e8f0'; roundRect(c, -4, -25, 13, 11, 3); c.fill();
  c.fillStyle = '#f2b98a'; circle(c, -12, -22, 6); c.fill();
  c.fillStyle = '#facc15'; c.beginPath(); c.arc(-12, -24, 7, Math.PI, 0); c.fill();
  c.strokeStyle = '#334155'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-34, -12); c.lineTo(-36, -38); c.stroke();
  c.fillStyle = '#2dd4bf'; circle(c, -36, -39, 3); c.fill();
  c.restore();
}

function drawGame(c, time) {
  // The camera follows, looking a little ahead
  const tx = S.x - W * 0.3 + clamp(S.vx * 0.12, -20, 60);
  const ty = S.y - H * 0.58;
  S.camX = lerp(S.camX, tx, 0.15);
  S.camY = lerp(S.camY, ty, 0.1);
  const camX = S.camX, camY = S.camY;

  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, S.level.sky[0]); sky.addColorStop(1, S.level.sky[1]);
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.75)'; circle(c, W - 90, 70, 26); c.fill();
  drawRidge(c, camX * 0.12, 250 - camY * 0.05, 70, 'rgba(71,105,120,.30)');
  drawRidge(c, camX * 0.28 + 300, 310 - camY * 0.1, 50, 'rgba(47,92,90,.45)');

  // The ground, with contour lines like a survey map
  const line = (drop) => { c.beginPath(); for (let x = -8; x <= W + 8; x += 6) c.lineTo(x, groundY(S.track, x + camX) - camY + drop); };
  line(0); c.lineTo(W + 8, H + 20); c.lineTo(-8, H + 20); c.closePath();
  c.fillStyle = '#5f7a4c'; c.fill();
  c.strokeStyle = 'rgba(245,240,220,.22)'; c.lineWidth = 1.5;
  for (let d = 26; d < 240; d += 30) { line(d); c.stroke(); }
  c.strokeStyle = '#2f4030'; c.lineWidth = 4; line(0); c.stroke();
  for (const [from, to, kind] of S.level.zones || []) {
    if (to < camX || from > camX + W) continue;
    c.strokeStyle = kind === 'mud' ? '#6b4423' : '#d5f3ff'; c.lineWidth = 9;
    c.beginPath();
    for (let x = from; x <= to; x += 6) c.lineTo(x - camX, groundY(S.track, x) - camY + 3);
    c.stroke();
  }

  // The beacon
  const bx = S.track.end - camX, by = groundY(S.track, S.track.end) - camY;
  c.strokeStyle = '#334155'; c.lineWidth = 5; c.beginPath(); c.moveTo(bx - 14, by); c.lineTo(bx, by - 90); c.lineTo(bx + 14, by); c.stroke();
  c.fillStyle = !reduceMotion && Math.sin(time * 6) > 0 ? '#fde047' : '#f97316'; circle(c, bx, by - 94, 9); c.fill();

  for (const g of S.gems) {
    const x = g.x - camX, y = g.y - camY + (reduceMotion ? 0 : Math.sin(time * 3 + g.x) * 2);
    if (g.got || x < -20 || x > W + 20) continue;
    c.fillStyle = '#0f9f8f'; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 7, y); c.lineTo(x, y + 9); c.lineTo(x - 7, y); c.fill();
    c.fillStyle = '#99f6e4'; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x, y); c.lineTo(x - 7, y); c.fill();
  }
  for (const can of S.cans) {
    const x = can.x - camX, y = can.y - camY;
    if (can.got || x < -30 || x > W + 30) continue;
    c.fillStyle = '#c62828'; roundRect(c, x - 11, y - 12, 22, 28, 4); c.fill();
    c.fillRect(x + 2, y - 18, 8, 7);
    c.fillStyle = '#fff'; c.font = 'bold 9px ' + INFO.font; c.textAlign = 'center'; c.fillText('FUEL', x, y + 6);
  }

  drawRover(c);

  // Fuel gauge
  c.fillStyle = 'rgba(20,35,30,.55)'; roundRect(c, 12, 12, 164, 20, 10); c.fill();
  const share = S.fuel / S.tank;
  c.fillStyle = share < 0.25 ? '#f97316' : '#facc15';
  if (share > 0) { roundRect(c, 15, 15, 158 * share, 14, 7); c.fill(); }
  c.fillStyle = '#10201b'; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'left'; c.fillText('FUEL', 22, 26);
  // How far along the ridge
  c.fillStyle = 'rgba(20,35,30,.35)'; c.fillRect(200, 20, W - 320, 4);
  c.fillStyle = '#e2571e'; circle(c, 200 + (W - 320) * clamp(S.x / S.track.end, 0, 1), 22, 6); c.fill();
}

/* ---------------------------------------------------------
   Saving: unlocked level, stars and best score per level
   --------------------------------------------------------- */
const STORAGE_KEY = 'retroverse:' + INFO.id;
const noUpgrades = () => ({ engine: 0, tank: 0, tyres: 0, springs: 0 });
let progress = { unlocked: 1, levels: {}, extraBest: 0, wallet: 0, upgrades: noUpgrades() };

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, unlocked: progress.unlocked, levels: progress.levels,
      extraBest: progress.extraBest, soundOn: sound.on, wallet: progress.wallet, upgrades: progress.upgrades,
    }));
  } catch (e) { /* private mode: play without saving */ }
}

/** Reads the save and checks every value, so a damaged save can't break the game. */
function loadProgress() {
  progress = { unlocked: 1, levels: {}, extraBest: 0, wallet: 0, upgrades: noUpgrades() };
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || data.version !== 1) return;
  const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
  progress.unlocked = Math.max(1, whole(data.unlocked, LEVELS.length));
  progress.extraBest = whole(data.extraBest, 1e9);
  progress.wallet = whole(data.wallet, 9999);
  for (const k in progress.upgrades) progress.upgrades[k] = whole(data.upgrades && data.upgrades[k], PRICES.length);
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
// (the garage screen belongs to this game: showShop is above)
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
  $('intro-shop').textContent = `🔧 Garage · ${progress.wallet} 💎`;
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
  else if (game.state === 'shop') showIntro(game.level);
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
bind('intro-shop', showShop);
bind('shop-back', () => showIntro(game.level));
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
