/* =========================================================
   80 · ROOFTOP COURIER: game.js
   Run, wall-jump and zip across the roofs to deliver a parcel.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 levels · 2 helpers and sound · 3 effects · 4 the city
             5 movement and rules · 6 drawing · 7 saving · 8 screens
             9 input · 10 canvas size, loop and start-up
   ========================================================= */
'use strict';

const W = 480;
const H = 600;
const INFO = { id: 'rooftop-courier', font: '"Trebuchet MS", "Ubuntu", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Levels. Everything is written in tiles (32 px).
     roofs:   [x, width, top row]     a building from its roof down to the street
     walls:   [x, row, width, height] chimneys, water tanks and hanging signs
     letters: [x, row]                stamped letters to collect
     vents:   [x, roof row, width]    hot steam: do not touch
     springs: [x, roof row]           striped awnings that throw you up
     crumble: [x, row, width]         old skylights that give way
     zips:    [x1, row1, x2, row2]    cables, from the high end to the low end
     drones:  [x1, x2, row, speed]    camera drones flying to and fro
     flags:   [x, roof row]           checkpoints
     start, door: [x, roof row]
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Parcel', text: 'Run and jump. Hold jump longer to fly higher. Bring the parcel to the green door.', par: 14, cols: 44,
    roofs: [[0, 10, 15], [13, 8, 15], [24, 7, 14], [34, 10, 15]], letters: [[6, 13], [11, 12], [22, 11], [32, 11]], start: [2, 15], door: [41, 15] },
  { name: 'Up and Over', text: 'Roofs go up and down. Steam vents bite, so hop over them.', par: 18, cols: 52,
    roofs: [[0, 9, 16], [11, 6, 14], [19, 6, 12], [28, 9, 15], [40, 12, 13]], vents: [[32, 15, 1], [45, 13, 1]],
    letters: [[13, 12], [22, 9], [32, 12], [45, 10]], start: [2, 16], door: [50, 13] },
  { name: 'Chimney Climb', text: 'Slide down a wall, then jump to kick off it. Bounce from wall to wall to climb.', par: 22, cols: 44,
    roofs: [[0, 18, 16], [18, 8, 8], [29, 15, 11]], walls: [[14, 6, 1, 8]],
    letters: [[8, 14], [16, 10], [22, 6], [34, 9]], start: [2, 16], door: [41, 11] },
  { name: 'Washing Lines', text: 'Jump into a cable to ride it. Jump again to let go.', par: 20, cols: 58,
    roofs: [[0, 10, 10], [21, 8, 16], [32, 6, 14], [50, 8, 17]], zips: [[9, 7, 22, 13], [36, 11, 51, 15]],
    letters: [[13, 9], [18, 11], [42, 12], [46, 13]], start: [2, 10], door: [56, 17] },
  { name: 'Steam Works', text: 'Flags save your place. Watch your feet.', par: 24, cols: 64,
    roofs: [[0, 12, 15], [15, 11, 15], [29, 6, 13], [38, 12, 16], [53, 11, 14]],
    vents: [[6, 15, 1], [19, 15, 2], [42, 16, 2], [46, 16, 1], [57, 14, 1]], flags: [[30, 13]],
    letters: [[6, 12], [20, 12], [36, 11], [43, 13], [57, 11]], start: [2, 15], door: [62, 14] },
  { name: 'Striped Awnings', text: 'Land on an awning and it flings you sky high.', par: 24, cols: 58,
    roofs: [[0, 12, 17], [12, 10, 10], [25, 9, 17], [34, 10, 9], [47, 11, 14]], springs: [[10, 17], [31, 17]], flags: [[26, 17]],
    letters: [[10, 9], [17, 8], [31, 8], [39, 7], [45, 9]], start: [2, 17], door: [55, 14] },
  { name: 'Old Skylights', text: 'Cracked glass gives way a moment after you step on it. Keep moving!', par: 22, cols: 62,
    roofs: [[0, 9, 14], [18, 6, 14], [33, 7, 13], [52, 10, 14]], crumble: [[10, 14, 3], [14, 14, 3], [25, 14, 2], [29, 13, 3], [42, 13, 2], [46, 14, 2], [49, 14, 2]],
    flags: [[35, 13]], letters: [[12, 12], [21, 11], [30, 10], [43, 10], [50, 11]], start: [2, 14], door: [59, 14] },
  { name: 'Drone Watch', text: 'Delivery drones patrol here. Time your run past them.', par: 26, cols: 66,
    roofs: [[0, 10, 15], [13, 12, 15], [28, 9, 13], [40, 11, 15], [54, 12, 13]], drones: [[14, 23, 13, 3], [29, 35, 11, 3.5], [41, 49, 13, 4], [56, 61, 11, 3]],
    flags: [[29, 13]], letters: [[11, 12], [19, 14], [32, 9], [45, 14], [59, 12]], start: [2, 15], door: [64, 13] },
  { name: 'Clock Quarter', text: 'A tall climb, a long cable and a row of broken glass.', par: 30, cols: 68,
    roofs: [[0, 16, 17], [16, 8, 9], [37, 7, 16], [56, 12, 14]], walls: [[12, 7, 1, 8]], zips: [[23, 6, 38, 13]],
    crumble: [[46, 16, 2], [50, 15, 2], [53, 14, 2]], vents: [[6, 17, 1], [41, 16, 1]], flags: [[18, 9], [38, 16]],
    letters: [[14, 11], [20, 7], [30, 8], [47, 13], [53, 11]], start: [2, 17], door: [65, 14] },
  { name: 'Midnight Express', text: 'Everything at once. The most urgent parcel in town!', par: 42, cols: 92,
    roofs: [[0, 9, 15], [12, 8, 13], [23, 14, 17], [37, 7, 9], [56, 9, 17], [65, 8, 11], [80, 12, 15]],
    walls: [[33, 7, 1, 8]], springs: [[62, 17]], zips: [[43, 6, 57, 14]], crumble: [[74, 12, 2], [77, 13, 2]],
    vents: [[15, 13, 1], [27, 17, 2], [68, 11, 1]], drones: [[24, 31, 14, 3], [82, 86, 13, 3]], flags: [[24, 17], [38, 9], [57, 17]],
    letters: [[10, 11], [17, 10], [35, 11], [49, 8], [66, 8], [76, 9]], start: [2, 15], door: [90, 15] },
];
const EXTRA = null;
const starRules = (level) => ['Deliver the parcel', 'Collect every letter', `Arrive in ${formatTime(level.par)} or faster`];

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
   3. Effects: particles and floating words (only decoration: they never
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
   4. The city
   --------------------------------------------------------- */
const TILE = 32;                    // size of a tile
const ROWS = 22;
const PW = 18;                   // the courier: width and height
const PH = 28;
const GRAVITY = 1800;
const RUN = 230;
const JUMP = 560;
let S = null;

function setupLevel(level) {
  const solid = [];
  for (let y = 0; y < ROWS; y++) solid.push(new Array(level.cols).fill(0));
  const fill = (x, y, w, h) => { for (let j = y; j < Math.min(ROWS, y + h); j++) for (let i = x; i < x + w; i++) solid[j][i] = 1; };
  (level.roofs || []).forEach(([x, w, top]) => fill(x, top, w, ROWS));
  (level.walls || []).forEach(([x, y, w, h]) => fill(x, y, w, h));
  S = {
    level, solid, width: level.cols * TILE, time: 0, lives: 3, falls: 0, score: 0,
    got: (level.letters || []).map(() => false),
    crumble: [],
    cp: { x: level.start[0] * TILE + 7, y: level.start[1] * TILE - PH, flag: -1 },
    p: null, cam: { x: 0, y: 0 }, mouse: null,
  };
  (level.crumble || []).forEach(([x, y, w]) => { for (let i = 0; i < w; i++) S.crumble.push({ x: x + i, y, t: 0, gone: 0 }); });
  spawn();
  S.cam = cameraGoal();
}

function spawn() {
  S.p = { x: S.cp.x, y: S.cp.y, vx: 0, vy: 0, ground: false, wall: 0, face: 1, coyote: 0, buffer: 0, lock: 0, kick: 0, kickFrom: 0, zip: -1, zipT: 0, zipCool: 0, sprung: false, run: 0 };
}

const isSolid = (tx, ty) => {
  if (tx < 0 || tx >= S.level.cols) return true;
  if (ty < 0 || ty >= ROWS) return false;
  return S.solid[ty][tx] === 1 || S.crumble.some((c) => c.x === tx && c.y === ty && c.gone <= 0);
};

/** Does the box touch anything solid? */
function hits(x, y, w = PW, h = PH) {
  for (let ty = Math.floor(y / TILE); ty <= Math.floor((y + h - 0.001) / TILE); ty++) {
    for (let tx = Math.floor(x / TILE); tx <= Math.floor((x + w - 0.001) / TILE); tx++) if (isSolid(tx, ty)) return true;
  }
  return false;
}

/** Where a drone is at a given time: straight to one end and straight back. */
function dronePos([x1, x2, row, speed], time) {
  const span = x2 - x1;
  const d = (time * speed) % (2 * span);
  return { x: (x1 + (d > span ? 2 * span - d : d)) * TILE + TILE / 2, y: row * TILE + TILE / 2, dir: d > span ? -1 : 1 };
}

const zipEnds = ([x1, y1, x2, y2]) => ({ ax: x1 * TILE + TILE / 2, ay: y1 * TILE, bx: x2 * TILE + TILE / 2, by: y2 * TILE });

/* ---------------------------------------------------------
   5. Movement and rules
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  const p = S.p;
  let dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let jumpHeld = keys.up || keys.fire;
  if (S.mouse) {                                     // hold ahead of the courier to run, above to jump
    const dx = S.mouse.x - (p.x + PW / 2);
    if (!dir && Math.abs(dx) > 14) dir = Math.sign(dx);
    if (S.mouse.y < p.y - 20) jumpHeld = true;
    if (S.mouse.y < p.y - 20 && !S.mouse.was) p.buffer = 0.12;
    S.mouse.was = S.mouse.y < p.y - 20;
  }
  p.buffer -= dt; p.coyote -= dt; p.lock -= dt; p.kick -= dt; p.zipCool -= dt;
  for (const c of S.crumble) {
    if (c.gone > 0) { c.gone -= dt; if (c.gone <= 0) { c.t = 0; if (hits(p.x, p.y)) c.gone = 0.2; } }
    else if (c.t > 0) { c.t += dt; if (c.t > 0.45) { c.gone = 3; sound.noise(0.25, 0.25, 2400); burst(c.x * TILE + 16, c.y * TILE + 6, '#9fe8ff', 8, 90, 4); } }
  }

  if (p.zip >= 0) rideZip(p, dt);
  else moveCourier(p, dir, jumpHeld, dt);

  checkThings(p);
  const goal = cameraGoal();
  S.cam.x += (goal.x - S.cam.x) * Math.min(1, 9 * dt);
  S.cam.y += (goal.y - S.cam.y) * Math.min(1, 6 * dt);
}

function moveCourier(p, dir, jumpHeld, dt) {
  if (p.lock <= 0) {
    const accel = (p.ground ? 2200 : 1500) * dt;
    p.vx += clamp(dir * RUN - p.vx, -accel, accel);
    if (dir) p.face = dir;
  }
  // Which wall are we against?
  p.wall = !p.ground && hits(p.x + 1.5, p.y) ? 1 : !p.ground && hits(p.x - 1.5, p.y) ? -1 : 0;
  if (p.wall) { p.kick = 0.1; p.kickFrom = p.wall; }

  if (p.buffer > 0) {
    if (p.ground || p.coyote > 0) {
      p.vy = -JUMP; p.ground = false; p.coyote = 0; p.buffer = 0; p.sprung = false;
      sound.tone(330, 0.12, 'triangle', 0.14, 620);
    } else if (p.kick > 0) {                         // wall jump: up and away
      p.vy = -JUMP * 0.96; p.vx = -p.kickFrom * 250; p.face = -p.kickFrom; p.lock = 0.14; p.buffer = 0; p.kick = 0; p.sprung = false;
      sound.tone(440, 0.12, 'square', 0.08, 760);
      burst(p.x + (p.kickFrom > 0 ? PW : 0), p.y + PH / 2, '#ffd9a0', 6, 80, 3);
    }
  }
  p.vy += GRAVITY * dt;
  if (!jumpHeld && !p.sprung && p.vy < -220) p.vy = -220;       // let go early for a small hop
  const sliding = p.wall && dir === p.wall && p.vy > 0;
  p.vy = Math.min(p.vy, sliding ? 100 : 800);

  // Across first, then down: each is pushed back out of walls on its own
  p.x += p.vx * dt;
  if (hits(p.x, p.y)) {
    p.x = p.vx > 0 ? Math.floor((p.x + PW) / TILE) * TILE - PW : (Math.floor(p.x / TILE) + 1) * TILE;
    p.vx = 0;
  }
  p.y += p.vy * dt;
  const wasGround = p.ground;
  p.ground = false;
  if (hits(p.x, p.y)) {
    if (p.vy > 0) {
      p.y = Math.floor((p.y + PH) / TILE) * TILE - PH;
      p.ground = true; p.sprung = false;
      for (const c of S.crumble) if (c.gone <= 0 && c.t === 0 && c.y * TILE === p.y + PH && p.x + PW > c.x * TILE && p.x < (c.x + 1) * TILE) { c.t = 0.001; sound.tone(900, 0.08, 'square', 0.05, 300); }
    } else p.y = (Math.floor(p.y / TILE) + 1) * TILE;
    p.vy = 0;
  }
  if (p.ground) { p.coyote = 0.1; p.run += Math.abs(p.vx) * dt; }
  else if (wasGround && p.vy >= 0) p.coyote = 0.1;

  // Grab a cable with the hands
  if (!p.ground && p.zipCool <= 0 && p.vy > -260) {
    (S.level.zips || []).forEach((z, i) => {
      if (p.zip >= 0) return;
      const { ax, ay, bx, by } = zipEnds(z);
      const hx = p.x + PW / 2, hy = p.y + 2;
      const len = Math.hypot(bx - ax, by - ay);
      const t = ((hx - ax) * (bx - ax) + (hy - ay) * (by - ay)) / (len * len);
      if (t < 0 || t > 0.92) return;
      if (Math.hypot(ax + (bx - ax) * t - hx, ay + (by - ay) * t - hy) > 18) return;
      p.zip = i; p.zipT = t; p.vx = Math.max(160, p.vx); p.sprung = false;
      sound.tone(200, 0.3, 'sawtooth', 0.07, 500);
    });
  }
}

function rideZip(p, dt) {
  const { ax, ay, bx, by } = zipEnds(S.level.zips[p.zip]);
  const len = Math.hypot(bx - ax, by - ay);
  const speed = Math.min(390, Math.hypot(p.vx, p.vy) + 420 * dt);
  p.zipT += speed * dt / len;
  p.vx = (bx - ax) / len * speed;
  p.vy = (by - ay) / len * speed;
  const x = ax + (bx - ax) * p.zipT - PW / 2;
  const y = ay + (by - ay) * p.zipT - 2;
  const blocked = hits(x, y);
  if (!blocked) { p.x = x; p.y = y; }
  p.face = 1; p.ground = false; p.wall = 0;
  const jump = p.buffer > 0;
  if (jump || blocked || p.zipT >= 1 || keys.down) {
    p.zip = -1;
    p.zipCool = 0.3;
    p.vx = RUN;
    p.vy = jump ? -JUMP * 0.85 : 0;
    p.sprung = jump;
    p.buffer = 0;
    if (jump) sound.tone(330, 0.12, 'triangle', 0.14, 620);
  }
}

function checkThings(p) {
  const level = S.level;
  const cx = p.x + PW / 2, cy = p.y + PH / 2;
  const touches = (x, y, w, h) => p.x < x + w && p.x + PW > x && p.y < y + h && p.y + PH > y;

  (level.letters || []).forEach(([x, y], i) => {
    if (S.got[i] || !touches(x * TILE + 4, y * TILE + 4, 24, 24)) return;
    S.got[i] = true;
    S.score += 100;
    sound.tone(880, 0.14, 'sine', 0.18, 1320);
    burst(x * TILE + 16, y * TILE + 16, '#fff3c4', 10, 110, 3);
    floatText('+100', x * TILE + 16, y * TILE, '#fff3c4');
  });
  (level.springs || []).forEach(([x, y]) => {
    if (p.vy >= 0 && touches(x * TILE, y * TILE - 10, TILE, 11)) {
      p.vy = -990; p.sprung = true; p.ground = false; p.coyote = 0;
      sound.tone(180, 0.3, 'sine', 0.3, 720);
    }
  });
  (level.flags || []).forEach(([x, y], i) => {
    if (i <= S.cp.flag || !p.ground || !touches(x * TILE, y * TILE - 48, TILE, 48)) return;
    S.cp = { x: x * TILE + 7, y: y * TILE - PH, flag: i };
    floatText('Saved!', x * TILE + 16, y * TILE - 56, '#7dffb0');
    sound.tone(523, 0.2, 'triangle', 0.18, 784);
  });

  if (p.y > ROWS * TILE) return lose('You fell into the street');
  for (const [x, y, w] of level.vents || []) if (touches(x * TILE + 5, y * TILE - 14, w * TILE - 10, 14)) return lose('Too hot! That was a steam vent');
  for (const d of level.drones || []) {
    const at = dronePos(d, S.time);
    if (Math.hypot(clamp(at.x, p.x, p.x + PW) - at.x, clamp(at.y, p.y, p.y + PH) - at.y) < 10) return lose('A drone knocked you over');
  }
  const [dx, dy] = level.door;
  if (p.ground && Math.abs(cx - (dx * TILE + 16)) < 16 && Math.abs(cy - (dy * TILE - PH / 2)) < 20) deliver();
}

function deliver() {
  const all = S.got.every(Boolean);
  S.score += S.lives * 200 + Math.max(0, Math.round((S.level.par * 2 - S.time) * 10));
  endLevel({ stars: starsFor(all, S.time, S.level.par), score: S.score, title: 'Delivered!', reason: `${formatTime(S.time)}, ${S.got.filter(Boolean).length} of ${S.got.length} letters` });
}

const starsFor = (all, time, par) => 1 + (all ? 1 : 0) + (time <= par ? 1 : 0);

function lose(reason) {
  S.lives--;
  S.falls++;
  sound.noise(0.3, 0.3, 500);
  sound.tone(300, 0.4, 'triangle', 0.2, 90);
  burst(S.p.x + PW / 2, Math.min(S.p.y, ROWS * TILE - 40), '#ff8a5c', 14, 170, 4);
  if (S.lives <= 0) { endLevel({ stars: 0, score: S.score, title: 'Parcel returned', reason }); return; }
  for (const c of S.crumble) { c.t = 0; c.gone = 0; }
  spawn();
}

const cameraGoal = () => ({
  x: clamp(S.p.x + PW / 2 - W / 2 + S.p.face * 60, 0, Math.max(0, S.width - W)),
  y: clamp(S.p.y - H * 0.55, -2 * TILE, ROWS * TILE - H),
});

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'up' || action === 'fire') S.p.buffer = 0.12; }
function onPointer(type, x, y) {
  if (type === 'up') S.mouse = null;
  else if (type === 'down' || S.mouse) S.mouse = { x: x + S.cam.x, y: y + S.cam.y, was: !!(S.mouse && S.mouse.was) };
}

const hudValues = () => [['Letters', S.got.filter(Boolean).length + '/' + S.got.length], ['Time', formatTime(S.time)], ['Score', S.score], ['Lives', S.lives]];

/* ---------------------------------------------------------
   6. Drawing: a paper-cut city at sunset
   --------------------------------------------------------- */
function drawSkyline(c, offset, base, color, step, seed) {
  c.fillStyle = color;
  const first = Math.floor(offset / step);
  for (let i = first - 1; i < first + W / step + 2; i++) {
    const n = Math.abs((i * 7919 + seed) % 97);
    const x = i * step - offset;
    const top = base - 30 - n * 1.4;
    c.fillRect(x, top, step - 6, H - top);
    if (n % 3 === 0) c.fillRect(x + 12, top - 14, 10, 14);
    if (n % 5 === 0) c.fillRect(x + 22, top - 34, 3, 34);
  }
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2a2358'); sky.addColorStop(0.55, '#c2557a'); sky.addColorStop(1, '#ffb36b');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffe3a3'; circle(c, 360, 190, 46); c.fill();
  const still = reduceMotion;
  drawSkyline(c, still ? 0 : S.cam.x * 0.2, 400, '#8d4a7c', 52, 11);
  drawSkyline(c, still ? 0 : S.cam.x * 0.45, 500, '#5a3468', 74, 53);

  c.save();
  c.translate(-Math.round(S.cam.x), -Math.round(S.cam.y));
  const level = S.level;
  const x0 = Math.max(0, Math.floor(S.cam.x / TILE) - 1), x1 = Math.min(level.cols - 1, x0 + Math.ceil(W / TILE) + 2);
  for (let y = 0; y < ROWS; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!S.solid[y][x]) continue;
      const roof = y === 0 || !S.solid[y - 1][x];
      c.fillStyle = '#231b3d';
      c.fillRect(x * TILE, y * TILE, TILE + 0.5, TILE + 0.5);
      if (roof) { c.fillStyle = '#e8785a'; c.fillRect(x * TILE, y * TILE, TILE + 0.5, 6); c.fillStyle = '#ffc08a'; c.fillRect(x * TILE, y * TILE, TILE + 0.5, 2); }
      else if ((x * 3 + y) % 2 === 0) { c.fillStyle = (x * 13 + y * 7) % 5 === 0 ? '#ffd56b' : '#3b3060'; c.fillRect(x * TILE + 9, y * TILE + 7, 14, 18); }
      // a light edge shows which walls can be kicked off
      c.fillStyle = 'rgba(255,190,150,.45)';
      if (x > 0 && !S.solid[y][x - 1]) c.fillRect(x * TILE, y * TILE, 2, TILE);
      if (x < level.cols - 1 && !S.solid[y][x + 1]) c.fillRect(x * TILE + TILE - 2, y * TILE, 2, TILE);
    }
  }
  for (const k of S.crumble) {
    if (k.gone > 0) continue;
    const shake = k.t && !reduceMotion ? Math.sin(time * 60) * 2 : 0;
    c.fillStyle = 'rgba(159,232,255,.75)'; c.fillRect(k.x * TILE + shake, k.y * TILE, TILE - 1, 12);
    c.strokeStyle = '#1f4d66'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(k.x * TILE + 6 + shake, k.y * TILE); c.lineTo(k.x * TILE + 16, k.y * TILE + 7); c.lineTo(k.x * TILE + 11, k.y * TILE + 12); c.moveTo(k.x * TILE + 16, k.y * TILE + 7); c.lineTo(k.x * TILE + 28, k.y * TILE + 9); c.stroke();
  }
  for (const z of level.zips || []) {
    const { ax, ay, bx, by } = zipEnds(z);
    c.strokeStyle = '#f7f0ff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    for (const [x, y] of [[ax, ay], [bx, by]]) { c.fillStyle = '#ffd56b'; circle(c, x, y, 5); c.fill(); }
    // washing on the line, above where the hands go
    ['#7fd8c8', '#ff8fab', '#ffd56b'].forEach((color, i) => { const t = 0.28 + i * 0.22; c.fillStyle = color; c.fillRect(ax + (bx - ax) * t - 5, ay + (by - ay) * t - 13, 10, 11); });
  }
  for (const [x, y] of level.springs || []) {
    for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#fff3e0' : '#ef476f'; c.fillRect(x * TILE + i * 8, y * TILE - 11, 8, 8); }
    c.fillStyle = '#231b3d'; c.fillRect(x * TILE + 3, y * TILE - 3, 3, 3); c.fillRect(x * TILE + 26, y * TILE - 3, 3, 3);
  }
  for (const [x, y, w] of level.vents || []) {
    c.fillStyle = '#8c8aa8'; c.fillRect(x * TILE + 3, y * TILE - 8, w * TILE - 6, 8);
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < w * 3; i++) { const a = reduceMotion ? 0.5 : (time * 1.6 + i * 0.37) % 1; circle(c, x * TILE + 7 + i * 9.5, y * TILE - 9 - a * 9, 4 * (1 - a) + 1); c.fill(); }
  }
  (level.flags || []).forEach(([x, y], i) => {
    c.fillStyle = '#f7f0ff'; c.fillRect(x * TILE + 4, y * TILE - 46, 3, 46);
    c.fillStyle = i <= S.cp.flag ? '#7dffb0' : '#9a8fc0';
    c.beginPath(); c.moveTo(x * TILE + 7, y * TILE - 46); c.lineTo(x * TILE + 27, y * TILE - 39); c.lineTo(x * TILE + 7, y * TILE - 31); c.fill();
  });
  const [dx, dy] = level.door;
  c.fillStyle = '#ffc08a'; c.fillRect(dx * TILE - 1, dy * TILE - 50, 34, 50);
  c.fillStyle = '#2fbf8a'; c.fillRect(dx * TILE + 3, dy * TILE - 46, 26, 46);
  c.fillStyle = '#fff3c4'; circle(c, dx * TILE + 23, dy * TILE - 22, 3); c.fill();
  c.font = 'bold 12px ' + INFO.font; c.textAlign = 'center'; c.fillText('POST', dx * TILE + 16, dy * TILE - 56);

  (level.letters || []).forEach(([x, y], i) => {
    if (S.got[i]) return;
    const bob = reduceMotion ? 0 : Math.sin(time * 3 + i) * 3;
    const ex = x * TILE + 6, ey = y * TILE + 9 + bob;
    c.fillStyle = '#fff3c4'; c.fillRect(ex, ey, 20, 14);
    c.strokeStyle = '#a4506a'; c.lineWidth = 1.5; c.strokeRect(ex, ey, 20, 14);
    c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + 10, ey + 8); c.lineTo(ex + 20, ey); c.stroke();
  });
  for (const d of level.drones || []) {
    const at = dronePos(d, S.time);
    c.fillStyle = '#12101f'; roundRect(c, at.x - 11, at.y - 6, 22, 13, 5); c.fill();
    c.fillStyle = '#ff5d5d'; circle(c, at.x + at.dir * 5, at.y, 3); c.fill();
    const spin = reduceMotion ? 9 : 4 + Math.abs(Math.sin(time * 30)) * 6;
    c.fillStyle = '#e8e4ff'; c.fillRect(at.x - 10 - spin, at.y - 10, spin * 2, 2); c.fillRect(at.x + 10 - spin, at.y - 10, spin * 2, 2);
  }
  drawCourier(c, time);
  drawWorldEffects(c);
  c.restore();
}

function drawCourier(c, time) {
  const p = S.p;
  c.save();
  c.translate(p.x + PW / 2, p.y + PH / 2);
  c.scale(p.face, 1);
  // scarf
  c.strokeStyle = '#ff5d73'; c.lineWidth = 4; c.beginPath(); c.moveTo(-2, -4);
  c.quadraticCurveTo(-13, -8 + (reduceMotion ? 0 : Math.sin(time * 9) * 3), -20 - Math.abs(p.vx) * 0.03, -4 + clamp(-p.vy * 0.015, -8, 8)); c.stroke();
  // satchel, coat, head, cap
  c.fillStyle = '#a86b3c'; c.fillRect(-10, 0, 7, 9);
  c.fillStyle = '#2fbf8a'; roundRect(c, -7, -5, 14, 13, 4); c.fill();
  c.fillStyle = '#ffd2ad'; circle(c, 1, -9, 6); c.fill();
  c.fillStyle = '#1d6b63'; c.fillRect(-6, -16, 13, 5); c.fillRect(2, -12, 9, 2);
  c.fillStyle = '#12101f'; c.fillRect(3, -10, 2, 2);
  const step = p.ground && Math.abs(p.vx) > 20 ? Math.sin(p.run * 0.11) * 5 : p.ground ? 0 : 3;
  c.fillRect(-5 + step, 8, 4, 6); c.fillRect(1 - step, 8, 4, 6);
  if (p.zip >= 0) { c.strokeStyle = '#ffd2ad'; c.lineWidth = 3; c.beginPath(); c.moveTo(3, -4); c.lineTo(0, -16); c.stroke(); }
  c.restore();
}

/** Sparks and words are drawn in city coordinates, inside the camera. */
const drawWorldEffects = (c) => drawEffects(c);

/* ---------------------------------------------------------
   7. Saving: unlocked level, stars and best score per level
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
   8. Screens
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
   9. Input: keyboard, on-screen buttons and the canvas itself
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
   10. Canvas size: as large as fits, sharp on high-density screens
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
