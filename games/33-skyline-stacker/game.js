/* =========================================================
   33 · SKYLINE STACKER: game.js
   Drop floors from a swinging crane and keep the tower standing.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the building site (rules)
             → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'skyline-stacker', font: '"Segoe UI", "Noto Sans", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Levels
     floors – how high to build · widths: of the floors, in turn (px)
     amp    – swing to each side (px) · period: seconds for a full swing
     wind   – strongest push on a falling floor (px/s²)
     crook  – a second, faster swing on top of the first (px)
     sway   – how much a crooked tower rocks · par: perfect drops for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Ground Floor', text: 'The crane swings. Drop each floor when it hangs over the tower.', floors: 8, widths: [130], amp: 100, period: 3.4, wind: 0, crook: 0, sway: 0.6, par: 2 },
  { name: 'Corner Shop', text: 'Land a floor dead centre for a perfect drop. It steadies the tower and eases a lean.', floors: 11, widths: [120], amp: 120, period: 3.1, wind: 0, crook: 0, sway: 0.8, par: 3 },
  { name: 'Busy Hook', text: 'The crane is in a hurry today.', floors: 12, widths: [116], amp: 125, period: 2.4, wind: 0, crook: 0, sway: 0.8, par: 3 },
  { name: 'Slim Houses', text: 'Narrow floors leave less room for mistakes.', floors: 13, widths: [86], amp: 115, period: 2.9, wind: 0, crook: 0, sway: 0.8, par: 3 },
  { name: 'Breezy Corner', text: 'Wind pushes falling floors. Watch the flag and aim against it.', floors: 14, widths: [115], amp: 120, period: 2.8, wind: 90, crook: 0, sway: 0.8, par: 4 },
  { name: 'Odd Sizes', text: 'Big and small flats. Keep the middle of the tower over its base.', floors: 15, widths: [134, 104, 80, 104], amp: 125, period: 2.7, wind: 0, crook: 0, sway: 0.9, par: 4 },
  { name: 'Crooked Crane', text: 'A worn gear gives the swing a little kick. Look before you drop.', floors: 16, widths: [112], amp: 110, period: 2.9, wind: 0, crook: 22, sway: 0.9, par: 4 },
  { name: 'Gale Yard', text: 'Strong gusts come and go. Wait for a calm moment if you like.', floors: 17, widths: [118], amp: 115, period: 2.6, wind: 160, crook: 0, sway: 0.9, par: 4 },
  { name: 'Swaying Spire', text: 'This ground is soft: a crooked tower rocks a lot.', floors: 19, widths: [112], amp: 125, period: 2.5, wind: 0, crook: 0, sway: 2, par: 5 },
  { name: 'Skyline Crown', text: 'The tallest tower in the city. Everything you have learned.', floors: 24, widths: [124, 104, 90], amp: 128, period: 2.3, wind: 100, crook: 10, sway: 1.3, par: 6 },
];
const EXTRA = {
  name: 'Sky Limit',
  level: { name: 'Sky Limit', text: '', floors: Infinity, widths: [120, 108, 96, 108], amp: 125, period: 2.8, wind: 60, crook: 8, sway: 1, par: 0 },
};
const starRules = (level) => [`Build ${level.floors} floors`, 'Never drop or topple a floor', `Make at least ${level.par} perfect drops`];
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
   The building site. Heights are measured upwards from the
   street; a floor's x is the position of its middle.
   --------------------------------------------------------- */
const FH = 42;               // height of one floor
const STREET = H - 70;       // screen row of the street before the camera moves
const HANG = 430;            // a hanging floor's underside is this far above the camera's base
const GRAVITY = 1500;
const BASE = { x: W / 2, w: 220 };   // the stone foundation
const PERFECT = 9;           // a drop this close to the centre counts as perfect
const PALETTE = ['#f28482', '#f6bd60', '#84a59d', '#8ecae6', '#cdb4db', '#f7a072', '#a7c957'];
let S = null;

function setupLevel(level) {
  S = {
    level, floors: [], falling: null, debris: [], lives: 3, lost: 0, score: 0, perfect: 0, combo: 0,
    built: 0, time: 0, swing: 0, wait: 0, wobble: 0, cam: 0,
  };
}

const widthOf = (n) => S.level.widths[n % S.level.widths.length];
const towerHeight = () => S.floors.length * FH;
const swingPeriod = () => S.level.period * (1 - Math.min(0.2, S.floors.length * 0.006));
/** Where the hook is, left to right. S.swing is the angle of the swing. */
const hookX = (angle = S.swing) => W / 2 + S.level.amp * Math.sin(angle) + S.level.crook * Math.sin(angle * 2.6);
/** Gusts rise and fall slowly. */
const windAt = (t) => S.level.wind * Math.sin(t * 0.55);
/** How far floor number i (0 = lowest) has rocked sideways at a moment. */
function swayAt(i, t) {
  if (S.floors.length < 2) return 0;
  return S.wobble * Math.sin(t * 2.4) * ((i + 1) / S.floors.length) ** 1.6;
}
const floorX = (i, t = S.time) => S.floors[i].x + swayAt(i, t);
/** The thing a falling floor should land on. */
function support(t = S.time) {
  const n = S.floors.length;
  return n ? { x: floorX(n - 1, t), w: S.floors[n - 1].w } : BASE;
}

/** Works out, for a drop at this very moment, when and where the floor will arrive. */
function predict() {
  const from = S.cam + HANG;
  const T = Math.sqrt(2 * Math.max(0, from - towerHeight()) / GRAVITY);
  const x = hookX() + 0.5 * windAt(S.time) * T * T;
  return { from, T, x, off: x - support(S.time + T).x };
}

function drop() {
  if (S.falling || S.wait > 0) return false;
  const p = predict();
  S.falling = { x0: hookX(), x: hookX(), h: p.from, from: p.from, t: 0, T: p.T, wind: windAt(S.time), at: S.time, w: widthOf(S.built), color: PALETTE[S.built % PALETTE.length] };
  sound.tone(500, 0.12, 'triangle', 0.1, 220);
  return true;
}

/** The floor has arrived: does it stay, and does the tower still stand? */
function land() {
  const f = S.falling;
  S.falling = null;
  S.wait = 0.45;
  const x = f.x0 + 0.5 * f.wind * f.T * f.T;
  const under = support(f.at + f.T);
  const off = x - under.x;
  const screenY = STREET - (towerHeight() - S.cam);

  if (Math.abs(off) > Math.min(f.w, under.w) / 2) {          // more than half hangs over: it tips off
    S.debris.push({ x, h: towerHeight(), w: f.w, color: f.color, vx: Math.sign(off) * 110, vy: 40, spin: 0, turn: Math.sign(off) * 2.6 });
    floatText('Oops!', clamp(x, 50, W - 50), screenY - 20, '#ffb4a2');
    loseLife('The last floor fell into the street');
    return 'miss';
  }

  const n = S.floors.length;
  const rest = n ? S.floors[n - 1].x : BASE.x;
  const perfect = Math.abs(off) <= PERFECT;
  // A perfect floor also eases a leaning tower a few pixels back towards the middle
  const straight = rest - clamp(rest - BASE.x, -4, 4);
  S.floors.push({ x: perfect ? straight : rest + off, w: f.w, color: f.color, perfect });
  S.built++;
  if (perfect) {
    S.perfect++;
    S.combo++;
    S.wobble = Math.max(0, S.wobble - 5 * S.level.sway);
    S.score += 100 + 50 * Math.min(6, S.combo);
    floatText(S.combo > 1 ? `Perfect ×${S.combo}` : 'Perfect!', x, screenY - 52, '#fff1a8');
    burst(x, screenY - 20, '#fff1a8', 22, 190, 5);
    sound.tone(523 * 2 ** (Math.min(7, S.combo) / 12), 0.25, 'sine', 0.22);
    sound.tone(784 * 2 ** (Math.min(7, S.combo) / 12), 0.3, 'sine', 0.15, 0, 0.07);
  } else {
    S.combo = 0;
    S.wobble = Math.min(34, S.wobble + Math.abs(off) * 0.16 * S.level.sway);
    S.score += 100 - Math.round(Math.abs(off));
    burst(x, screenY, '#d9c7b0', 8, 90, 4);
    sound.noise(0.15, 0.3, 450);
  }

  const broke = weakFloor();
  if (broke >= 0) {
    topple(broke);
    loseLife('The tower leaned too far and toppled');
    return 'topple';
  }
  if (S.floors.length >= S.level.floors) {
    S.score += S.lives * 250;
    endLevel({ stars: starsFor(S.lost, S.perfect, S.level), score: S.score, title: 'Topped out!', reason: `${S.floors.length} floors and ${S.perfect} perfect drops` });
  }
  return perfect ? 'perfect' : 'landed';
}

/** Real balance: the middle of everything above a floor must rest on that floor.
    Returns the number of floors that can stay (0 = only the foundation), or -1 if all is well. */
function weakFloor() {
  let mass = 0;
  let moment = 0;
  let keep = -1;
  for (let i = S.floors.length - 1; i >= 0; i--) {
    mass += S.floors[i].w;
    moment += S.floors[i].x * S.floors[i].w;
    const below = i ? S.floors[i - 1] : BASE;
    if (Math.abs(moment / mass - below.x) > below.w / 2) keep = i;
  }
  return keep;
}

function topple(keep) {
  const fallen = S.floors.splice(keep);
  const side = Math.sign(fallen[fallen.length - 1].x - (keep ? S.floors[keep - 1].x : BASE.x)) || 1;
  fallen.forEach((f, i) => S.debris.push({ x: f.x, h: (keep + i) * FH, w: f.w, color: f.color, vx: side * (60 + i * 25), vy: 60 + i * 20, spin: 0, turn: side * (1 + i * 0.3) }));
  S.wobble = 0;
  sound.noise(0.7, 0.45, 300);
}

function loseLife(why) {
  S.lives--;
  S.lost++;
  S.combo = 0;
  S.wait = 0.9;
  sound.tone(260, 0.4, 'triangle', 0.2, 90);
  if (S.lives <= 0) endLevel({ stars: 0, score: S.score, title: 'Site closed', reason: why });
}

const starsFor = (lost, perfect, level) => 1 + (lost === 0 ? 1 : 0) + (perfect >= level.par ? 1 : 0);

function moveDebris(dt) {
  for (const d of S.debris) {
    d.vy -= GRAVITY * 0.6 * dt;
    d.x += d.vx * dt;
    d.h += d.vy * dt;
    d.spin += d.turn * dt;
  }
  S.debris = S.debris.filter((d) => STREET - (d.h - S.cam) < H + 120);
}

function updateGame(dt) {
  S.time += dt;
  S.swing += (Math.PI * 2 / swingPeriod()) * dt;
  if (S.wait > 0) S.wait -= dt;
  moveDebris(dt);
  // The camera climbs with the tower
  const want = Math.max(0, towerHeight() - 4 * FH);
  S.cam += (want - S.cam) * Math.min(1, 6 * dt);
  const f = S.falling;
  if (f) {
    f.t += dt;
    const t = Math.min(f.t, f.T);
    f.x = f.x0 + 0.5 * f.wind * t * t;
    f.h = f.from - 0.5 * GRAVITY * t * t;
    if (f.t >= f.T) land();
  }
}

/* ---------------------------------------------------------
   Controls: one action only, drop the floor
   --------------------------------------------------------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire' || action === 'down') drop(); }
function onPointer(type) { if (type === 'down') drop(); }

const hudValues = () => [
  ['Floors', S.level.floors === Infinity ? S.floors.length : `${S.floors.length}/${S.level.floors}`],
  ['Perfect', S.level.par ? `${S.perfect}/${S.level.par}` : S.perfect],
  ['Score', S.score],
  ['Lives', S.lives],
];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
/** One floor of flats: a slab, a wall, windows (lit after a perfect drop) and a door on the lowest. */
function drawFloor(c, x, y, w, color, lit, ground) {
  const left = x - w / 2;
  c.fillStyle = color;
  c.fillRect(left, y, w, FH);
  c.fillStyle = 'rgba(255,255,255,.35)';
  c.fillRect(left, y, w, 5);
  c.fillStyle = 'rgba(40,20,60,.25)';
  c.fillRect(left, y + FH - 4, w, 4);
  c.fillRect(left + w - 6, y + 5, 6, FH - 9);
  const count = Math.max(2, Math.floor((w - 10) / 30));
  const gap = (w - count * 17) / (count + 1);
  for (let i = 0; i < count; i++) {
    const wx = left + gap + i * (17 + gap);
    const door = ground && i === Math.floor(count / 2);
    c.fillStyle = door ? '#5b3a29' : lit ? '#ffe066' : '#3d4a6b';
    c.fillRect(wx, y + 11, 17, door ? FH - 11 : 21);
    if (!door) {
      c.fillStyle = 'rgba(255,255,255,.55)';
      c.fillRect(wx + 8, y + 11, 1.5, 21);
      c.fillRect(wx - 2, y + 32, 21, 3);
      if (lit) { c.fillStyle = '#5a3d5c'; circle(c, wx + (i % 2 ? 4.5 : 12), y + 25, 3.5); c.fill(); c.fillRect(wx + (i % 2 ? 1.5 : 9), y + 28, 6, 4); }
    }
  }
}

function drawCrane(c) {
  c.strokeStyle = '#ffc300';
  c.lineWidth = 3;
  c.beginPath(); c.moveTo(0, 26); c.lineTo(W, 26); c.moveTo(0, 46); c.lineTo(W, 46);
  for (let x = 0; x < W; x += 24) { c.moveTo(x, 46); c.lineTo(x + 12, 26); c.lineTo(x + 24, 46); }
  c.stroke();
  const x = hookX();
  c.fillStyle = '#3a2d4f';
  c.fillRect(W / 2 + (x - W / 2) * 0.35 - 15, 42, 30, 14);
  const under = STREET - HANG;             // screen row of a hanging floor's underside
  const holding = !S.falling && S.wait <= 0 && game.state !== 'result';
  const hookY = under - FH - 24;
  c.strokeStyle = '#2b2140';
  c.lineWidth = 2;
  c.beginPath(); c.moveTo(W / 2 + (x - W / 2) * 0.35, 56); c.lineTo(x, hookY); c.stroke();
  c.strokeStyle = '#ffc300';
  c.lineWidth = 4;
  c.beginPath(); c.arc(x, hookY + 6, 6, -Math.PI / 2, Math.PI); c.stroke();
  if (!holding) return;
  const w = widthOf(S.built);
  c.strokeStyle = '#2b2140';
  c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(x - w / 2 + 6, under - FH); c.lineTo(x, hookY + 10); c.lineTo(x + w / 2 - 6, under - FH); c.stroke();
  drawFloor(c, x, under - FH, w, PALETTE[S.built % PALETTE.length], false, false);
  // A plumb line under the middle helps to aim (the wind still has its say)
  c.strokeStyle = 'rgba(255,255,255,.35)';
  c.setLineDash([3, 9]);
  c.beginPath(); c.moveTo(x, under + 4); c.lineTo(x, STREET - (towerHeight() - S.cam) - 4); c.stroke();
  c.setLineDash([]);
}

function drawGame(c, time) {
  // The sky turns from sunset to night the higher you build
  const night = clamp(S.cam / (18 * FH), 0, 1);
  const mix = (a, b) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], night))).join(',')})`;
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, mix([78, 73, 140], [12, 12, 40]));
  sky.addColorStop(1, mix([255, 170, 130], [90, 70, 130]));
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff';
  c.globalAlpha = night;
  for (let i = 0; i < 50; i++) c.fillRect((i * 97) % W, (i * 53) % 420, i % 5 ? 1.5 : 2.5, i % 5 ? 1.5 : 2.5);
  c.globalAlpha = 1;
  c.fillStyle = mix([255, 224, 160], [235, 235, 255]);
  circle(c, 398, 120 + night * 20, 30); c.fill();
  // Drifting clouds
  c.fillStyle = 'rgba(255,255,255,.22)';
  for (let i = 0; i < 4; i++) {
    const x = ((i * 170 + (reduceMotion ? 0 : time * (8 + i * 3))) % (W + 160)) - 80;
    const y = 110 + i * 105 + ((S.cam * 0.25) % 105);
    circle(c, x, y, 18); c.fill(); circle(c, x + 22, y - 8, 24); c.fill(); circle(c, x + 48, y, 17); c.fill();
  }
  // The city far behind sinks slowly as the camera climbs
  const sink = S.cam * 0.35;
  for (let i = 0; i < 14; i++) {
    const h = 70 + ((i * 61) % 130);
    c.fillStyle = mix([120, 80, 130], [35, 28, 70]);
    c.fillRect(i * 36 - 6, STREET - h + sink, 32, h + 80);
    c.fillStyle = 'rgba(255,225,140,.45)';
    for (let k = 0; k < h / 26 - 1; k++) if ((i + k) % 3) c.fillRect(i * 36 + 2 + (k % 2) * 12, STREET - h + 12 + k * 26 + sink, 6, 8);
  }

  c.save();
  c.translate(0, S.cam);
  // Street and foundation
  c.fillStyle = '#4b3b55'; c.fillRect(0, STREET + 16, W, H);
  c.fillStyle = '#6f5f78'; c.fillRect(0, STREET + 16, W, 8);
  c.fillStyle = '#b8ada0'; c.fillRect(BASE.x - BASE.w / 2, STREET, BASE.w, 18);
  c.fillStyle = '#8d8175';
  for (let x = 0; x < BASE.w; x += 44) c.fillRect(BASE.x - BASE.w / 2 + x, STREET, 2, 18);
  S.floors.forEach((f, i) => {
    const y = STREET - (i + 1) * FH;
    if (y + S.cam > H + FH) return;
    drawFloor(c, floorX(i), y, f.w, f.color, f.perfect, i === 0);
  });
  // A roof garden and flag on a finished tower
  if (S.floors.length >= S.level.floors) {
    const x = floorX(S.floors.length - 1);
    const y = STREET - towerHeight();
    c.fillStyle = '#386641';
    for (let i = -2; i <= 2; i++) { circle(c, x + i * 14, y - 7, 9); c.fill(); }
    c.fillStyle = '#fff'; c.fillRect(x - 1, y - 46, 3, 40);
    c.fillStyle = '#e63946'; c.fillRect(x + 2, y - 46, 24, 15);
  }
  const f = S.falling;
  if (f) drawFloor(c, f.x, STREET - f.h - FH, f.w, f.color, false, false);
  for (const d of S.debris) {
    c.save();
    c.translate(d.x, STREET - d.h - FH / 2);
    c.rotate(d.spin);
    drawFloor(c, 0, -FH / 2, d.w, d.color, false, false);
    c.restore();
  }
  c.restore();

  drawCrane(c);
  // Wind flag
  if (S.level.wind) {
    const wind = windAt(S.time) / S.level.wind;
    c.fillStyle = '#fff'; c.font = 'bold 13px ' + INFO.font; c.textAlign = 'center';
    c.fillText('WIND', W / 2, 74);
    c.strokeStyle = '#fff'; c.lineWidth = 4;
    const len = wind * 46;
    c.beginPath(); c.moveTo(W / 2, 86); c.lineTo(W / 2 + len, 86); c.stroke();
    if (Math.abs(len) > 6) { c.beginPath(); c.moveTo(W / 2 + len + Math.sign(len) * 9, 86); c.lineTo(W / 2 + len, 79); c.lineTo(W / 2 + len, 93); c.fill(); }
  }
  if (game.state === 'playing' && !S.floors.length && !S.falling) {
    c.fillStyle = '#fff'; c.font = '16px ' + INFO.font; c.textAlign = 'center';
    c.fillText('Space or tap to drop', W / 2, STREET - 50);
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.button);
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
