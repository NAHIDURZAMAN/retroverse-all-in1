/* =========================================================
   87 · MONSOON RALLY: game.js
   Rally stages in the rain, seen from above: gravel, mud and
   standing water, with a co-driver who calls every corner.
   Plain JavaScript and canvas, no libraries.

   The sections below are numbered: stages, helpers, sound,
   effects, the road, driving, drawing, then the shared shell.
   ========================================================= */
'use strict';

const W = 540;
const H = 640;
const INFO = { id: 'monsoon-rally', font: 'Verdana, "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. The stages, written like a co-driver's road book:
     S400   straight, 400 long
     L3 R5  left / right corner, 1 is very tight and 6 is gentle
     LH RH  hairpin
     m      (after a note) mud     w  standing water
   half: half the road width · rocks: how many lie on the road
   gold / silver / limit: times in seconds
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Tea Garden', text: 'Wide gravel and kind corners. Your co-driver calls them early.', half: 90, rocks: 0, notes: 'S600 R6 S300 L5 S400 R5 S300 L6 S300 L4 S300 R4 S600', gold: 25, silver: 29, limit: 43 },
  { name: 'Red Clay', text: 'Mud is slippery and slow. Brake before it, not in it.', half: 85, rocks: 0, notes: 'S600 L5 S300 R4 S200m R5m S300 L4 S300 L5 S200m S200 R3 S400 L5 S500', gold: 29, silver: 34, limit: 50 },
  { name: 'River Fords', text: 'Water drags the car down. Keep it straight through the ford.', half: 82, rocks: 0, notes: 'S600 R4 S250w S200 L4 S300 R3 S300w L5 S200 L3 S400w S200 R4 S300 L4 S500', gold: 32, silver: 38, limit: 55 },
  { name: 'Bamboo Bends', text: 'Corner after corner. Listen for the next one.', half: 80, rocks: 4, notes: 'S500 L3 S150 R3 S200 L4 S100 R2 S250 L3m S200m R4 S200 L2 S250 R3 S200 L4 S500', gold: 29, silver: 35, limit: 50 },
  { name: 'Hairpin Hill', text: 'Hairpins! Slow right down, or pull the handbrake.', half: 80, rocks: 4, notes: 'S600 L3 S200 RH S350 LH S300 R4 S250m RH S300 L5 S200 LH S400 R3 S500', gold: 36, silver: 43, limit: 63 },
  { name: 'Fallen Rocks', text: 'The rain has brought stones down. Steer round them.', half: 80, rocks: 14, notes: 'S600 R5 S500 L4 S400 R3 S300w L3 S400m R4 S300 L5 S500 R2 S400 L4 S500', gold: 37, silver: 44, limit: 63 },
  { name: 'Paddy Lanes', text: 'Narrow banks between flooded fields.', half: 66, rocks: 5, notes: 'S500 L4 S300 R4 S200w S150 R3 S200 LH S300 R4m S200m L3 S300 R2 S300 L4 S200w S200 R5 S500', gold: 37, silver: 44, limit: 63 },
  { name: 'Black Forest Mud', text: 'Almost all mud. Gentle hands.', half: 76, rocks: 6, notes: 'S500m L4m S300m R3m S300m L3m S200 R4m S400m LH S300m R4 S300m L2m S300m R5m S600', gold: 41, silver: 49, limit: 71 },
  { name: 'Cloud Pass', text: 'A long, narrow climb into the clouds.', half: 68, rocks: 10, notes: 'S600 R3 S200 L2 S250 RH S300 LH S300w R4 S200 L3 S400m R2 S250 LH S300 RH S250 L4 S200 R3 S600', gold: 48, silver: 57, limit: 82 },
  { name: 'Monsoon Final', text: 'Everything at once, in the heaviest rain. Good luck!', half: 68, rocks: 14, notes: 'S600 L4 S300w R3 S200m R4m S300m LH S300 R3 S250 L2 S200w RH S350m L4 S200 L3m S300 R2 S250 LH S300 R5 S300w L3 S200 R4 S700', gold: 59, silver: 71, limit: 102 },
];
const EXTRA = null;
const starRules = (level) => [`Reach the finish within ${formatTime(level.limit)}`, `Finish in ${formatTime(level.silver)} or faster`, `Finish in ${formatTime(level.gold)} or faster`];
const extraSave = () => ({});
function loadExtra() {}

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
   5. The road: the notes are turned into a line of points
   --------------------------------------------------------- */
const GAP = 8;                       // distance between two points of the road
const CORNERS = { H: [115, 140], 1: [125, 95], 2: [160, 78], 3: [210, 62], 4: [280, 50], 5: [380, 36], 6: [520, 26] };
const SURFACES = {
  gravel: { top: 400, accel: 280, grip: 6.5, color: '#a98256' },
  mud: { top: 290, accel: 190, grip: 2.6, color: '#6d4226' },
  water: { top: 260, accel: 170, grip: 3.4, color: '#4f7f8c' },
};
let S = null;

/** Turns "S600 L3m" into points (x, y), headings and surfaces. Heading 0 is up, positive is right. */
function buildStage(level) {
  const points = [{ x: 0, y: 0, a: 0, surface: 'gravel' }];
  const calls = [];
  let p = points[0], surface = 'gravel';
  // The second half of a stage is its first half seen in a mirror
  const half = level.notes.split(' ');
  const mirrored = half.slice(1).map((n) => n.replace(/^[LR]/, (c) => (c === 'L' ? 'R' : 'L')));
  for (const note of [...half, ...mirrored]) {
    let [, type, size, mark] = /^([SLR])(H|\d+)([mw]?)$/.exec(note);
    const next = mark === 'm' ? 'mud' : mark === 'w' ? 'water' : 'gravel';
    const corner = type !== 'S' ? CORNERS[size] : null;
    let turn = corner ? (type === 'L' ? -1 : 1) * corner[1] * Math.PI / 180 : 0;
    if (Math.abs(p.a + turn) > 1.9) {      // the road never turns back downhill
      turn = -turn;
      type = type === 'L' ? 'R' : 'L';
      turn = clamp(p.a + turn, -1.9, 1.9) - p.a;
    }
    const length = corner ? corner[0] * Math.abs(turn) : Number(size);
    const count = Math.max(2, Math.round(length / GAP));
    if (corner || (next !== surface && next !== 'gravel')) {
      calls.push({
        at: points.length, type, size, surface: next,
        text: [corner ? `${type === 'L' ? 'Left' : 'Right'} ${size === 'H' ? 'hairpin' : size}` : '', next === 'mud' ? 'mud' : next === 'water' ? 'water' : ''].filter(Boolean).join(', '),
      });
    }
    surface = next;
    for (let i = 0; i < count; i++) {
      const a = p.a + turn / count;
      p = { x: p.x + Math.sin(a) * length / count, y: p.y - Math.cos(a) * length / count, a, surface };
      points.push(p);
    }
  }
  return { points, calls };
}

function setupLevel(level) {
  const { points, calls } = buildStage(level);
  const r = makeRandom(level.notes.length * 31 + level.rocks);
  const rocks = [];
  // Rocks lie on one side of the road, spread along the stage
  for (let k = 0; k < level.rocks; k++) {
    const i = Math.floor(90 + (points.length - 160) * (k + 0.2 + r() * 0.6) / level.rocks);
    const p = points[i], side = (k % 2 ? 1 : -1) * level.half * (0.48 + r() * 0.3);
    rocks.push({ i, x: p.x + Math.cos(p.a) * side, y: p.y + Math.sin(p.a) * side, r: 13, hit: false });
  }
  // Trees stand well clear of the road
  const trees = [];
  for (let i = 0; i < points.length; i += 5) {
    const p = points[i];
    for (const s of [-1, 1]) {
      const d = s * (level.half + 75 + r() * 190);
      const x = p.x + Math.cos(p.a) * d, y = p.y + Math.sin(p.a) * d;
      if (r() < 0.7 && distanceToRoad(points, x, y) > level.half + 60) trees.push({ x, y, r: 15 + r() * 15, shade: Math.floor(r() * 3) });
    }
  }
  S = {
    level, points, calls, rocks, trees,
    x: 0, y: 0, a: 0, vx: 0, vy: 0, at: 0, time: 0, start: 2, damage: 0,
    next: 0, call: null, callTime: 0, pointer: null, off: 0, surface: 'gravel', trail: [], shake: 0,
  };
}

function distanceToRoad(points, x, y) {
  let best = 1e18;
  for (let i = 0; i < points.length; i += 3) best = Math.min(best, (points[i].x - x) ** 2 + (points[i].y - y) ** 2);
  return Math.sqrt(best);
}

/* ---------------------------------------------------------
   6. Driving: the car has a heading and a velocity. Grip pulls
   the velocity round to the heading; mud has very little.
   --------------------------------------------------------- */
function speak(text) {
  if (!sound.on || game.silent || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.3;
  window.speechSynthesis.speak(u);
}

/** Moves the progress marker to the closest point of road nearby. */
function findPlace() {
  let best = 1e18, index = S.at;
  for (let i = Math.max(0, S.at - 20); i < Math.min(S.points.length, S.at + 30); i++) {
    const d = (S.points[i].x - S.x) ** 2 + (S.points[i].y - S.y) ** 2;
    if (d < best) { best = d; index = i; }
  }
  S.at = index;
  const p = S.points[index];
  S.off = (S.x - p.x) * Math.cos(p.a) + (S.y - p.y) * Math.sin(p.a);      // + is right of the middle
}

function updateGame(dt) {
  if (S.start > 0) {
    const before = Math.ceil(S.start);
    S.start -= dt;
    if (Math.ceil(S.start) !== before) sound.tone(S.start <= 0 ? 880 : 440, 0.18, 'square', 0.12);
    return;
  }
  S.time += dt;
  S.shake = Math.max(0, S.shake - dt);
  S.callTime = Math.max(0, S.callTime - dt);

  let steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let gas = keys.up, brake = keys.down;
  if (S.pointer) {          // hold the mouse or a finger where you want to go
    const want = Math.atan2(S.pointer.x - carScreen().x, carScreen().y - S.pointer.y);
    const turn = Math.atan2(Math.sin(want - S.a), Math.cos(want - S.a));
    if (!steer) steer = clamp(turn * 2.2, -1, 1);
    if (!brake) gas = true;
  }
  const hand = keys.fire;
  S.steer = steer;

  const road = Math.abs(S.off) <= S.level.half + 6;
  S.surface = road ? S.points[S.at].surface : 'grass';
  const ground = road ? SURFACES[S.surface] : { top: 170, accel: 170, grip: 3.5 };

  // Split the velocity into "along the car" and "sideways"
  const fx = Math.sin(S.a), fy = -Math.cos(S.a);
  let along = S.vx * fx + S.vy * fy;
  let side = S.vx * -fy + S.vy * fx;
  const top = ground.top * (1 - S.damage / 500);
  if (brake) along -= (along > 0 ? 520 : 120) * dt;
  else if (gas && along < top) along = Math.min(top, along + ground.accel * dt);
  else along -= Math.sign(along) * Math.min(Math.abs(along), 70 * dt);
  if (along > top) along = Math.max(top, along - 260 * dt);
  if (hand) along -= Math.sign(along) * Math.min(Math.abs(along), 180 * dt);
  along = Math.max(-90, along);
  side *= Math.exp(-ground.grip * (hand ? 0.45 : 1) * dt);
  S.vx = fx * along - fy * side;
  S.vy = fy * along + fx * side;

  const bite = clamp(Math.abs(along) / 110, 0, 1) * (along < 0 ? -1 : 1);
  S.a += steer * bite * (hand ? 4 : 2.8) * (1 - 0.2 * clamp(along / 400, 0, 1)) * dt;
  S.x += S.vx * dt;
  S.y += S.vy * dt;
  findPlace();
  hitThings();

  // Tyre marks in the mud and spray in the water
  const speed = Math.hypot(S.vx, S.vy);
  if (speed > 60 && Math.floor(S.time * 120) % 4 === 0) {
    S.trail.push({ x: S.x, y: S.y, a: S.a, slide: Math.abs(side) > 45 });
    if (S.trail.length > 160) S.trail.shift();
    if (S.surface !== 'gravel') burst(carScreen().x, carScreen().y + 14, S.surface === 'water' ? '#cdeef5' : S.surface === 'mud' ? '#8a5a35' : '#6f9b4a', 2, 90, 4);
  }

  callAhead(speed);
  if (S.damage >= 100) endStage(false, 'The car is wrecked');
  else if (S.at >= S.points.length - 3) endStage(true);
  else if (S.time > S.level.limit) endStage(false, 'Out of time');
}

/** The co-driver reads the next note a moment before you reach it. */
function callAhead(speed) {
  const call = S.calls[S.next];
  if (!call || (call.at - S.at) * GAP > 110 + speed * 0.9) return;
  S.next++;
  S.call = call;
  S.callTime = 2.2;
  sound.tone(call.type === 'L' ? 520 : call.type === 'R' ? 700 : 340, 0.1, 'square', 0.1);
  speak(call.text);
}

function hurt(amount) {
  S.damage = Math.min(100, S.damage + amount);
  S.shake = 0.35;
  sound.noise(0.3, 0.45, 600);
  burst(carScreen().x, carScreen().y, '#ffd166', 14, 200, 4);
  floatText('CRUNCH!', carScreen().x, carScreen().y - 36, '#fff1c4');
}

function hitThings() {
  const limit = S.level.half + 48;
  if (Math.abs(S.off) > limit) {          // into the trees: push back and lose speed
    const p = S.points[S.at], over = S.off - Math.sign(S.off) * limit;
    S.x -= Math.cos(p.a) * over;
    S.y -= Math.sin(p.a) * over;
    S.off -= over;
    const speed = Math.hypot(S.vx, S.vy);
    if (speed > 70) hurt(speed / 18);
    S.vx *= 0.35;
    S.vy *= 0.35;
    // Turn the nose back along the road so the car never gets stuck
    S.a += Math.atan2(Math.sin(p.a - S.a), Math.cos(p.a - S.a)) * 0.7;
  }
  for (const rock of S.rocks) {
    if (rock.hit || Math.hypot(rock.x - S.x, rock.y - S.y) > rock.r + 12) continue;
    rock.hit = true;
    hurt(8 + Math.hypot(S.vx, S.vy) / 25);
    S.vx *= 0.45;
    S.vy *= 0.45;
  }
}

const starsFor = (time, level) => (time > level.limit ? 0 : time <= level.gold ? 3 : time <= level.silver ? 2 : 1);

function endStage(finished, why) {
  const stars = finished ? starsFor(S.time, S.level) : 0;
  const score = finished ? (S.level.limit - S.time) * 200 + (100 - S.damage) * 20 + 1000 : 0;
  endLevel({ stars, score, title: stars ? 'Stage complete!' : why || 'Out of time', reason: finished ? `Time ${S.time.toFixed(1)} s · damage ${Math.round(S.damage)}%` : `${Math.round(S.at / S.points.length * 100)}% of the stage driven` });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress() {}
function onPointer(type, x, y) {
  if (type === 'down') S.pointer = { x, y };
  else if (type === 'up') S.pointer = null;
  else if (S.pointer) S.pointer = { x, y };
}

function dropPointer() {
  if (S) S.pointer = null;
}

const hudValues = () => [['Time', S.time.toFixed(1)], ['Gold', S.level.gold], ['km/h', Math.round(Math.hypot(S.vx, S.vy) / 3)], ['Damage', Math.round(S.damage) + '%']];

/* ---------------------------------------------------------
   7. Drawing: the map stays north-up and the camera follows the car
   --------------------------------------------------------- */
/** Where the car sits on the screen: a little low, so you see ahead. */
const carScreen = () => ({ x: W / 2 - clamp(S.vx * 0.18, -80, 80), y: H * 0.66 - clamp(S.vy * 0.12, -50, 50) });

function strokeRoad(c, from, to, width, color) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(S.points[from].x, S.points[from].y);
  for (let i = from + 1; i <= to; i++) c.lineTo(S.points[i].x, S.points[i].y);
  c.stroke();
}

function drawArrow(c, x, y, call) {
  const bend = call.size === 'H' ? 170 : call.type === 'S' ? 0 : 135 - Number(call.size) * 18;
  const t = (call.type === 'L' ? -1 : 1) * bend * Math.PI / 180;
  c.strokeStyle = c.fillStyle = '#9a3b1b';
  c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round';
  const ex = x + Math.sin(t) * 20, ey = y - Math.cos(t) * 20;
  c.beginPath(); c.moveTo(x, y + 22); c.lineTo(x, y); c.lineTo(ex, ey); c.stroke();
  c.beginPath();
  c.moveTo(ex + Math.sin(t) * 11, ey - Math.cos(t) * 11);
  c.lineTo(ex + Math.cos(t) * 9, ey + Math.sin(t) * 9);
  c.lineTo(ex - Math.cos(t) * 9, ey - Math.sin(t) * 9);
  c.fill();
}

function drawGame(c, time) {
  c.fillStyle = '#2f5233';
  c.fillRect(0, 0, W, H);
  c.save();
  const at = carScreen();
  const shake = S.shake > 0 && !reduceMotion ? Math.sin(time * 80) * S.shake * 14 : 0;
  c.translate(at.x - S.x + shake, at.y - S.y);
  // Grass tufts on a fixed grid, so speed can be seen
  c.fillStyle = '#3d6a3c';
  const gx = Math.floor((S.x - at.x) / 70), gy = Math.floor((S.y - at.y) / 70);
  for (let i = gx - 1; i < gx + W / 70 + 2; i++) for (let j = gy - 1; j < gy + H / 70 + 2; j++) {
    const k = Math.abs(i * 37 + j * 101) % 50;
    c.fillRect(i * 70 + k, j * 70 + (k * 3) % 60, 10, 4);
  }
  const from = Math.max(0, S.at - 130), to = Math.min(S.points.length - 1, S.at + 160);
  c.lineCap = 'round'; c.lineJoin = 'round';
  strokeRoad(c, from, to, S.level.half * 2 + 30, '#5d6b37');
  strokeRoad(c, from, to, S.level.half * 2 + 8, '#c9b17e');
  strokeRoad(c, from, to, S.level.half * 2, SURFACES.gravel.color);
  for (let i = from; i < to;) {                       // mud and water on top
    const surface = S.points[i].surface;
    let j = i;
    while (j < to && S.points[j + 1].surface === surface) j++;
    if (surface !== 'gravel') strokeRoad(c, i, Math.max(j, i + 1), S.level.half * 2 - 6, SURFACES[surface].color);
    i = j + 1;
  }
  c.fillStyle = 'rgba(255,240,200,.25)';
  for (let i = from - (from % 3); i < to; i += 3) {
    const p = S.points[i], d = ((i * 53) % 100 - 50) / 55 * S.level.half;
    c.fillRect(p.x + Math.cos(p.a) * d, p.y + Math.sin(p.a) * d, 3, 3);
  }
  for (const m of S.trail) {
    c.fillStyle = m.slide ? 'rgba(40,20,10,.4)' : 'rgba(50,30,15,.18)';
    for (const s of [-8, 8]) c.fillRect(m.x + Math.cos(m.a) * s - 2, m.y + Math.sin(m.a) * s - 2, 4, 4);
  }
  // Start and finish lines
  for (const i of [6, S.points.length - 4]) {
    const p = S.points[i];
    c.save(); c.translate(p.x, p.y); c.rotate(p.a);
    for (let k = 0; k < 16; k++) for (let row = 0; row < 2; row++) {
      c.fillStyle = (k + row) % 2 ? '#fff' : '#161616';
      c.fillRect(-S.level.half + k * S.level.half / 8, row * 8 - 8, S.level.half / 8, 8);
    }
    c.restore();
  }
  for (const rock of S.rocks) {
    c.fillStyle = 'rgba(0,0,0,.3)'; circle(c, rock.x + 4, rock.y + 5, rock.r); c.fill();
    c.fillStyle = rock.hit ? '#6b6a66' : '#a9a79f'; circle(c, rock.x, rock.y, rock.r); c.fill();
    c.fillStyle = '#d8d6cd'; circle(c, rock.x - 4, rock.y - 4, rock.r * 0.4); c.fill();
  }
  // The car
  c.save(); c.translate(S.x, S.y); c.rotate(S.a);
  c.fillStyle = 'rgba(0,0,0,.3)'; roundRect(c, -11, -17, 28, 42, 7); c.fill();
  c.fillStyle = '#181818';
  for (const [wx, wy, turn] of [[-15, -13, 1], [15, -13, 1], [-15, 13, 0], [15, 13, 0]]) {
    c.save(); c.translate(wx, wy); c.rotate(turn * (S.steer || 0) * 0.4); c.fillRect(-3, -6, 6, 12); c.restore();
  }
  c.fillStyle = '#ffcf33'; roundRect(c, -13, -22, 26, 44, 8); c.fill();
  c.fillStyle = '#d7381f'; c.fillRect(-4, -22, 8, 44);
  c.fillStyle = '#20323c'; roundRect(c, -10, -9, 20, 11, 3); c.fill(); roundRect(c, -9, 9, 18, 7, 2); c.fill();
  c.fillStyle = '#fff'; c.fillRect(-10, -21, 6, 3); c.fillRect(4, -21, 6, 3);
  c.restore();
  for (const t of S.trees) {
    if (Math.abs(t.x - S.x) > W || Math.abs(t.y - S.y) > H) continue;
    c.fillStyle = 'rgba(0,0,0,.25)'; circle(c, t.x + 7, t.y + 9, t.r); c.fill();
    c.fillStyle = ['#1d4a2a', '#27603a', '#3a7040'][t.shade]; circle(c, t.x, t.y, t.r); c.fill();
    c.fillStyle = 'rgba(190,230,170,.18)'; circle(c, t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.45); c.fill();
  }
  c.restore();

  if (!reduceMotion) {                                // monsoon rain
    c.strokeStyle = 'rgba(205,230,240,.3)'; c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i < 60; i++) {
      const x = (i * 97 + time * 90) % W, y = (i * 173 + time * 800) % H;
      c.moveTo(x, y); c.lineTo(x + 3, y + 20);
    }
    c.stroke();
  }
  // Progress bar down the right side
  c.fillStyle = 'rgba(8,20,16,.6)'; roundRect(c, W - 18, 130, 8, H - 260, 4); c.fill();
  c.fillStyle = '#ffcf33'; circle(c, W - 14, H - 130 - (H - 260) * S.at / S.points.length, 7); c.fill();
  // The co-driver's card
  if (S.callTime > 0 && S.call) {
    c.fillStyle = '#f1ead2'; roundRect(c, W / 2 - 140, 14, 280, 74, 8); c.fill();
    drawArrow(c, W / 2 - 100, 46, S.call);
    c.fillStyle = '#23332a'; c.textAlign = 'center'; c.font = 'bold 20px ' + INFO.font;
    const [first, second] = S.call.text.split(', ');
    c.fillText(first.toUpperCase(), W / 2 + 22, second ? 46 : 58);
    if (second) { c.font = '17px ' + INFO.font; c.fillText(second.toUpperCase() + '!', W / 2 + 22, 72); }
  }
  if (game.state === 'playing' && (S.start > 0 || S.time < 0.7)) {
    c.fillStyle = '#fff'; c.font = 'bold 72px ' + INFO.font; c.textAlign = 'center';
    c.fillText(S.start > 0 ? String(Math.ceil(S.start)) : 'GO!', W / 2, 190);
  }
}

/* ---------------------------------------------------------
   8. Saving: unlocked level, stars and best score per level
   --------------------------------------------------------- */
const STORAGE_KEY = 'retroverse:' + INFO.id;
let progress = { unlocked: 1, levels: {}, extraBest: 0 };

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, unlocked: progress.unlocked, levels: progress.levels,
      extraBest: progress.extraBest, soundOn: sound.on, ...extraSave(),
    }));
  } catch (e) { /* private mode: play without saving */ }
}

/** Reads the save and checks every value, so a damaged save can't break the game. */
function loadProgress() {
  progress = { unlocked: 1, levels: {}, extraBest: 0 };
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || data.version !== 1) { loadExtra({}); return; }
  const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
  progress.unlocked = Math.max(1, whole(data.unlocked, LEVELS.length));
  progress.extraBest = whole(data.extraBest, 1e9);
  if (typeof data.soundOn === 'boolean') sound.on = data.soundOn;
  loadExtra(data || {});
  for (let n = 1; n <= LEVELS.length; n++) {
    const l = data.levels && data.levels[n];
    if (l && whole(l.stars, 3) > 0) progress.levels[n] = { stars: whole(l.stars, 3), best: whole(l.best, 1e9) };
  }
}

const totalStars = () => Object.values(progress.levels).reduce((sum, l) => sum + l.stars, 0);

/* ---------------------------------------------------------
   9. Screens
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
   10. Input: keyboard, on-screen buttons and the canvas itself
   keys.left, keys.fire … are true while held down
   --------------------------------------------------------- */
const keys = { left: false, right: false, up: false, down: false, fire: false };
const KEY_MAP = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
  ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ' ': 'fire', Enter: 'fire',
};

function releaseControls() {
  dropPointer();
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
   11. Canvas size: as large as fits, sharp on high-density screens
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
   12. Main loop: the rules always move in equal steps of 1/120 s,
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
   13. Start-up
   --------------------------------------------------------- */
loadProgress();
updateSoundButtons();
setupLevel(LEVELS[0]);     // a first scene to show behind the menu
resize();
showMenu();
requestAnimationFrame(frame);
