/* =========================================================
   70 · TRAMLINE DASH: game.js
   Skate down a three-lane tram street to the terminus.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building the street
             → the skater → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'tramline-dash', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels. The street of each level is built from its seed, so
   it is the same every time.
     length: metres · speed: metres per second · gap: seconds between rows
     busy: how often a side lane is blocked · kinds: l low barrier, h high banner, t tram
     moving: share of trams that drive towards you · gifts: m magnet, s shield
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Morning Round', text: 'Change lanes and jump the low barriers.', length: 420, speed: 11, gap: 1.45, busy: 0.45, kinds: 'l', moving: 0, gifts: '', seed: 11, sky: 0 },
  { name: 'Banner Street', text: 'Festival banners hang low. Duck under them!', length: 500, speed: 12, gap: 1.35, busy: 0.5, kinds: 'lh', moving: 0, gifts: '', seed: 22, sky: 0 },
  { name: 'Tram Depot', text: 'Trams fill a whole lane. Go around.', length: 580, speed: 12.5, gap: 1.25, busy: 0.6, kinds: 'lht', moving: 0, gifts: '', seed: 33, sky: 0 },
  { name: 'Market Mile', text: 'A magnet pulls in tokens from every lane.', length: 660, speed: 13.5, gap: 1.2, busy: 0.6, kinds: 'lht', moving: 0, gifts: 'm', seed: 44, sky: 1 },
  { name: 'Rush Hour', text: 'Some trams are driving towards you now.', length: 720, speed: 14, gap: 1.15, busy: 0.65, kinds: 'lht', moving: 0.4, gifts: 'm', seed: 55, sky: 1 },
  { name: 'Harbour Hill', text: 'A shield bubble saves you from one bump.', length: 800, speed: 15, gap: 1.1, busy: 0.7, kinds: 'lht', moving: 0.3, gifts: 'ms', seed: 66, sky: 1 },
  { name: 'Lantern Walk', text: 'Evening falls and the street gets busy.', length: 880, speed: 15.5, gap: 1.02, busy: 0.72, kinds: 'lht', moving: 0.4, gifts: 'ms', seed: 77, sky: 2 },
  { name: 'Iron Bridge', text: 'Trams, trams and more trams.', length: 940, speed: 16.5, gap: 0.98, busy: 0.8, kinds: 'thlt', moving: 0.55, gifts: 'ms', seed: 88, sky: 2 },
  { name: 'Night Express', text: 'Fast wheels, short gaps. Look far ahead.', length: 1040, speed: 17.5, gap: 0.92, busy: 0.82, kinds: 'lht', moving: 0.6, gifts: 'ms', seed: 99, sky: 3 },
  { name: 'Last Tram Home', text: 'The whole city between you and the terminus.', length: 1200, speed: 18.5, gap: 0.86, busy: 0.85, kinds: 'lhtt', moving: 0.6, gifts: 'ms', seed: 110, sky: 3 },
];
const EXTRA = null;
const starRules = () => ['Reach the terminus', 'Never stumble', 'Collect 3 of every 4 tokens'];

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
   Building the street: a list of rows. One lane in every row
   (the safe lane) never holds a tram and is at most one lane
   away from the safe lane before it, so every street can be run.
   --------------------------------------------------------- */
const TRAM = 9;                  // length of a tram (m)
const JUMP = 0.62;               // seconds in the air
const DUCK = 0.65;               // seconds crouched
let S = null;

function buildStreet(level) {
  const r = makeRandom(level.seed);
  const any = (list) => list[Math.floor(r() * list.length)];
  const things = [];
  const tokens = [];
  const gifts = [];
  let safe = 1;
  let z = 34;
  let row = 0;
  while (z < level.length - 20) {
    safe = clamp(safe + Math.floor(r() * 3) - 1, 0, 2);
    const space = level.gap * level.speed;
    // Tokens lead the way into the safe lane
    for (let d = Math.min(space * 0.55, 9); d > 1.6; d -= 1.7) tokens.push({ lane: safe, z: z - d, up: false });
    let placed = 0;
    for (let lane = 0; lane < 3; lane++) {
      let kind = '';
      if (lane === safe) {
        const jumps = [...level.kinds].filter((k) => k !== 't');
        if (r() < 0.45) kind = any(jumps);
      } else if (r() < level.busy || (lane === (safe + 1) % 3 && !placed)) kind = any([...level.kinds]);
      if (!kind) continue;
      placed++;
      const m = kind === 't' && r() < level.moving ? 0.7 : 0;
      things.push({ kind, lane, z, m, len: kind === 't' ? TRAM : 0.6, gone: false, tint: Math.floor(r() * 3) });
      if (lane === safe) tokens.push({ lane, z: z + 0.3, up: kind === 'l' });
    }
    row++;
    if (level.gifts && row % 9 === 5) gifts.push({ lane: safe, z: z + space * 0.3 + 2, kind: any([...level.gifts]) });
    z += (things.some((t) => t.z === z && t.kind === 't') ? TRAM : 1) + space;
  }
  return { things, tokens, gifts };
}

function setupLevel(level) {
  S = {
    level, ...buildStreet(level), dist: 0, lane: 1, x: 1, jump: 0, duck: 0, lives: 3, safeTime: 0,
    got: 0, magnet: 0, shield: false, score: 0, time: 0, touch: null,
  };
  S.total = S.tokens.length;
  S.need = Math.ceil(S.total * 0.75);
}

/* ---------------------------------------------------------
   The skater
   --------------------------------------------------------- */
const height = () => (S.jump > 0 ? 1.5 * 4 * (1 - S.jump / JUMP) * (S.jump / JUMP) : 0);
const overlaps = (t) => S.dist + 0.35 > t.z && S.dist - 0.35 < t.z + t.len / (1 + t.m);
const starsFor = (lives, got, need) => 1 + (lives >= 3 ? 1 : 0) + (got >= need ? 1 : 0);

function steer(dir) {
  const to = clamp(S.lane + dir, 0, 2);
  if (to === S.lane) return;
  // You can't skate into the side of a tram
  if (S.things.some((t) => t.kind === 't' && !t.gone && t.lane === to && overlaps(t))) { stumble(); return; }
  S.lane = to;
  sound.tone(380, 0.08, 'sine', 0.12, 520);
}

function jump() {
  if (S.jump > 0) return;
  S.jump = JUMP;
  S.duck = 0;
  sound.tone(300, 0.2, 'triangle', 0.18, 700);
}

function duck() {
  S.jump = 0;
  S.duck = DUCK;
  sound.noise(0.25, 0.18, 900);
}

function stumble() {
  if (S.safeTime > 0) return;
  S.safeTime = 1.6;
  sound.noise(0.3, 0.4, 500);
  if (S.shield) { S.shield = false; floatText('Shield!', W / 2, 500, '#8ef6ff'); return; }
  S.lives--;
  burst(laneX(S.x), 590, '#ffd166', 16, 180, 5);
  floatText(S.lives === 1 ? 'Careful!' : 'Ouch!', W / 2, 500, '#fff');
  if (S.lives <= 0) endLevel({ stars: 0, score: S.score, title: 'Wiped out!', reason: `${Math.ceil(S.level.length - S.dist)} m short of the terminus` });
}

function updateGame(dt) {
  S.time += dt;
  S.dist += S.level.speed * dt;
  for (const k of ['jump', 'duck', 'safeTime', 'magnet']) S[k] = Math.max(0, S[k] - dt);
  S.x += clamp(S.lane - S.x, -9 * dt, 9 * dt);

  for (const t of S.things) {
    if (t.gone || t.lane !== S.lane || !overlaps(t)) continue;
    if ((t.kind === 'l' && height() > 0.55) || (t.kind === 'h' && S.duck > 0)) continue;
    t.gone = true;
    stumble();
    if (game.state !== 'playing') return;
  }
  const h = height();
  for (const k of S.tokens) {
    if (k.taken || Math.abs(k.z - S.dist) > (S.magnet > 0 ? 2 : 0.8)) continue;
    if (S.magnet <= 0 && (k.lane !== S.lane || (k.up ? h < 0.4 : h > 1))) continue;
    k.taken = true;
    S.got++;
    S.score += 10;
    sound.tone(880 + (S.got % 6) * 90, 0.07, 'sine', 0.14);
  }
  for (const g of S.gifts) {
    if (g.taken || g.lane !== S.lane || Math.abs(g.z - S.dist) > 0.9) continue;
    g.taken = true;
    if (g.kind === 'm') { S.magnet = 8; floatText('Magnet!', W / 2, 500, '#ff8fab'); }
    else { S.shield = true; floatText('Bubble shield!', W / 2, 500, '#8ef6ff'); }
    sound.tone(520, 0.25, 'sine', 0.2, 1040);
  }
  if (S.dist >= S.level.length) {
    S.score += S.lives * 200;
    endLevel({ stars: starsFor(S.lives, S.got, S.need), score: S.score, title: 'Terminus!', reason: `${S.got} of ${S.total} tokens · ${S.lives} of 3 hearts` });
  }
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  if (action === 'left') steer(-1);
  else if (action === 'right') steer(1);
  else if (action === 'up' || action === 'fire') jump();
  else if (action === 'down') duck();
}

// Swipe in four directions, or tap: left side, right side, middle to jump
function onPointer(type, x, y) {
  if (type === 'down') { S.touch = { x, y, used: false }; return; }
  const t = S.touch;
  if (!t) return;
  const dx = x - t.x;
  const dy = y - t.y;
  if (!t.used && Math.max(Math.abs(dx), Math.abs(dy)) > 36) {
    t.used = true;
    onPress(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));
  }
  if (type === 'up') {
    if (!t.used) onPress(x < W / 3 ? 'left' : x > (W * 2) / 3 ? 'right' : 'up');
    S.touch = null;
  }
}

const hudValues = () => [['To go', Math.max(0, Math.ceil(S.level.length - S.dist)) + ' m'], ['Tokens', S.got + '/' + S.need], ['Score', S.score], ['Hearts', '♥'.repeat(Math.max(0, S.lives)) || '–']];

/* ---------------------------------------------------------
   Drawing. Everything is placed in metres (x sideways, y up,
   d ahead of the skater) and project() turns that into pixels.
   --------------------------------------------------------- */
const HORIZON = 225;
const CAM_BACK = 5;              // camera distance behind the skater
const CAM_HIGH = 4.6;
const FOCAL = 405;
const LANE = 1.6;                // lane width (m)
const FAR = 75;
const SKIES = [
  { top: '#79c8f2', low: '#ffe8c4', city: '#8fa9c9', road: '#6d6a78', side: '#c9b9a6', sun: '#fff6c9', night: false },
  { top: '#f08a6c', low: '#ffd89a', city: '#a5688a', road: '#635a6c', side: '#b99a92', sun: '#fff0b0', night: false },
  { top: '#3b3274', low: '#e2708a', city: '#4a3a70', road: '#4a4560', side: '#7d6c86', sun: '#ffd7c2', night: true },
  { top: '#0c1030', low: '#2b3a6e', city: '#1a2048', road: '#343650', side: '#4c5070', sun: '#eef3ff', night: true },
];
const HOUSES = ['#e76f51', '#2a9d8f', '#e9c46a', '#8d6cab', '#5b8cc4', '#d9818f'];
const TRAMS = ['#d1495b', '#00798c', '#edae49'];

const scaleAt = (d) => FOCAL / (Math.max(d, -CAM_BACK + 0.8) + CAM_BACK);
function project(x, y, d) {
  const s = scaleAt(d);
  return [W / 2 + x * s, HORIZON + (CAM_HIGH - y) * s];
}
const laneWorld = (lane) => (lane - 1) * LANE;
const laneX = (lane) => project(laneWorld(lane), 0, 0)[0];

function quad(c, color, a, b, d, e) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]);
  c.closePath();
  c.fill();
}
/** A flat upright panel facing the camera. */
function panel(c, color, x0, x1, y0, y1, d) {
  quad(c, color, project(x0, y0, d), project(x1, y0, d), project(x1, y1, d), project(x0, y1, d));
}
/** A panel running along the street (side of a house or tram). */
function wall(c, color, x, y0, y1, d0, d1) {
  quad(c, color, project(x, y0, d0), project(x, y0, d1), project(x, y1, d1), project(x, y1, d0));
}

function drawStreet(c, sky, dist) {
  const g = c.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, sky.top); g.addColorStop(1, sky.low);
  c.fillStyle = g; c.fillRect(0, 0, W, HORIZON + 2);
  c.fillStyle = sky.sun; circle(c, 370, 80, 30); c.fill();
  if (sky.night) { c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) c.fillRect((i * 137) % W, (i * 71) % 150, 1.6, 1.6); }
  c.fillStyle = sky.city;
  for (let i = 0; i < 16; i++) { const hh = 24 + ((i * 47) % 60); c.fillRect(i * 32 - 6, HORIZON - hh, 26, hh); }
  c.fillRect(226, HORIZON - 112, 9, 112); circle(c, 230.5, HORIZON - 112, 10); c.fill();   // clock tower
  c.fillStyle = sky.side; c.fillRect(0, HORIZON, W, H - HORIZON);
  quad(c, sky.road, project(-2.6, 0, -4), project(2.6, 0, -4), project(2.6, 0, 200), project(-2.6, 0, 200));
  // Cobble bands rushing past
  c.globalAlpha = 0.16;
  for (let d = 2.4 - (dist % 2.4) - 4; d < FAR; d += 2.4) quad(c, '#000', project(-2.6, 0, d), project(2.6, 0, d), project(2.6, 0, d + 0.5), project(-2.6, 0, d + 0.5));
  c.globalAlpha = 1;
  for (let lane = 0; lane < 3; lane++) {
    for (const side of [-0.42, 0.42]) {
      const x = laneWorld(lane) + side;
      quad(c, '#d7dbe6', project(x - 0.04, 0, -4), project(x + 0.04, 0, -4), project(x + 0.04, 0, 200), project(x - 0.04, 0, 200));
    }
  }
  quad(c, '#f4e3b1', project(-2.75, 0, -4), project(-2.6, 0, -4), project(-2.6, 0, 200), project(-2.75, 0, 200));
  quad(c, '#f4e3b1', project(2.6, 0, -4), project(2.75, 0, -4), project(2.75, 0, 200), project(2.6, 0, 200));
}

function drawHouses(c, sky, dist) {
  const STEPM = 7;
  const first = Math.floor(dist / STEPM);
  for (let n = first + 11; n >= first; n--) {
    const d0 = n * STEPM - dist;
    for (const side of [-1, 1]) {
      const v = (n * 7 + (side > 0 ? 3 : 0)) % 6;
      const tall = 3.4 + ((n * 13 + side + 9) % 4) * 0.8;
      const x = side * 4.3;
      panel(c, HOUSES[(v + 2) % 6], x, x + side * 6, 0, tall, d0 + STEPM - 0.4);
      wall(c, HOUSES[v], x, 0, tall, d0, d0 + STEPM - 0.4);
      wall(c, '#3a2f4a', x, tall, tall + 0.25, d0, d0 + STEPM - 0.4);
      for (let w = 0; w < 3; w++) {
        for (let f = 1.3; f + 0.8 < tall; f += 1.2) wall(c, sky.night && (n + w + Math.floor(f)) % 3 ? '#ffe28a' : '#d8f1ff', x, f, f + 0.7, d0 + 0.6 + w * 2, d0 + 1.8 + w * 2);
      }
      wall(c, '#3a2f4a', x, 0, 0.9, d0 + 2.4, d0 + 3.8);
      if (n % 2 === 0 && d0 > -2) {                                        // street lamp
        panel(c, '#2f2a3d', side * 3.2 - 0.05, side * 3.2 + 0.05, 0, 3, d0);
        const [lx, ly] = project(side * 3.2, 3.1, d0);
        c.fillStyle = sky.night ? '#ffd166' : '#eee6d0'; circle(c, lx, ly, scaleAt(d0) * 0.16); c.fill();
      }
    }
  }
}

function drawThing(c, t) {
  const d = (t.z - S.dist) * (t.z > S.dist ? 1 + t.m : 1);
  if (d > FAR || d + t.len < -3.5) return;
  const x = laneWorld(t.lane);
  c.globalAlpha = t.gone ? 0.4 : 1;
  if (t.kind === 'l') {
    for (const s of [-0.55, 0.45]) panel(c, '#2f2a3d', x + s, x + s + 0.1, 0, 0.5, d);
    panel(c, '#ffffff', x - 0.65, x + 0.65, 0.35, 0.75, d);
    for (let i = 0; i < 4; i++) panel(c, '#e63946', x - 0.65 + i * 0.36, x - 0.47 + i * 0.36, 0.35, 0.75, d);
  } else if (t.kind === 'h') {
    for (const s of [-0.75, 0.68]) panel(c, '#2f2a3d', x + s, x + s + 0.07, 0, 2.4, d);
    panel(c, '#7b2cbf', x - 0.75, x + 0.75, 1.15, 2.3, d);
    for (let i = 0; i < 5; i++) quad(c, '#ffd166', project(x - 0.75 + i * 0.3, 1.15, d), project(x - 0.45 + i * 0.3, 1.15, d), project(x - 0.6 + i * 0.3, 1.45, d), project(x - 0.6 + i * 0.3, 1.45, d));
    const [px, py] = project(x, 1.95, d);
    c.fillStyle = '#fff'; c.font = `bold ${Math.max(4, scaleAt(d) * 0.42)}px ${INFO.font}`; c.textAlign = 'center'; c.fillText('▼ ▼', px, py);
  } else {
    const color = TRAMS[t.tint];
    const d0 = Math.max(d, -3.5);
    const d1 = d + t.len;
    if (t.lane !== 1) wall(c, color, x + (t.lane === 0 ? 0.68 : -0.68), 0.2, 2.5, d0, d1);
    quad(c, '#efe9dc', project(x - 0.68, 2.5, d0), project(x + 0.68, 2.5, d0), project(x + 0.68, 2.5, d1), project(x - 0.68, 2.5, d1));
    panel(c, color, x - 0.68, x + 0.68, 0.2, 2.5, d0);
    panel(c, '#bfe6ff', x - 0.55, x + 0.55, 1.3, 2.15, d0);
    panel(c, color, x - 0.03, x + 0.03, 1.3, 2.15, d0);
    panel(c, '#efe9dc', x - 0.68, x + 0.68, 0.95, 1.15, d0);
    for (const s of [-0.45, 0.45]) { const [lx, ly] = project(x + s, 0.6, d0); c.fillStyle = t.m ? '#fff3a0' : '#ff6b6b'; circle(c, lx, ly, scaleAt(d0) * 0.12); c.fill(); }
    panel(c, '#2f2a3d', x - 0.6, x + 0.6, 0, 0.2, d0);
  }
  c.globalAlpha = 1;
}

function drawToken(c, k, time) {
  const d = k.z - S.dist;
  if (d > 55 || d < -2) return;
  const [x, y] = project(laneWorld(k.lane), k.up ? 1.35 : 0.55, d);
  const r = scaleAt(d) * 0.24;
  const turn = reduceMotion ? 1 : 0.35 + Math.abs(Math.cos(time * 4 + k.z)) * 0.65;
  c.save(); c.translate(x, y); c.scale(turn, 1);
  c.fillStyle = '#ffcf33'; circle(c, 0, 0, r); c.fill();
  c.fillStyle = '#fff3b0'; circle(c, 0, 0, r * 0.62); c.fill();
  c.fillStyle = '#c98a00'; c.fillRect(-r * 0.12, -r * 0.4, r * 0.24, r * 0.8);
  c.restore();
}

function drawGift(c, g) {
  const d = g.z - S.dist;
  if (d > 55 || d < -2) return;
  const [x, y] = project(laneWorld(g.lane), 0.7, d);
  const r = scaleAt(d) * 0.38;
  c.fillStyle = g.kind === 'm' ? '#ff5d8f' : '#48cae4'; circle(c, x, y, r); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, r * 0.12); c.stroke();
  c.fillStyle = '#fff'; c.font = `bold ${Math.max(4, r)}px ${INFO.font}`; c.textAlign = 'center'; c.fillText(g.kind === 'm' ? 'U' : '○', x, y + r * 0.35);
}

/** The courier, seen from behind, on roller skates. */
function drawSkater(c) {
  const x = W / 2 + laneWorld(S.x) * scaleAt(0);
  const ground = HORIZON + CAM_HIGH * scaleAt(0);
  const lift = height() * scaleAt(0);
  c.fillStyle = 'rgba(0,0,0,.28)';
  c.beginPath(); c.ellipse(x, ground + 4, 34 - lift * 0.1, 9, 0, 0, Math.PI * 2); c.fill();
  if (S.safeTime > 0 && Math.floor(S.safeTime * 12) % 2 === 0) return;
  c.save();
  c.translate(x, ground - lift);
  c.rotate(clamp(S.lane - S.x, -1, 1) * 0.18);
  const low = S.duck > 0;
  const stride = S.jump > 0 || low ? 0 : Math.sin(S.time * 9) * 9;
  const hip = low ? -26 : -46;
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    const fx = s * 15 + (s * stride > 0 ? s * stride * 0.6 : 0);
    const fy = s * stride > 0 ? -4 : 0;
    c.strokeStyle = '#27345e'; c.lineWidth = 13;
    c.beginPath(); c.moveTo(s * 8, hip); c.lineTo(fx, fy - 14); c.stroke();
    c.fillStyle = '#f4f1de'; roundRect(c, fx - 10, fy - 18, 20, 14, 5); c.fill();
    c.fillStyle = '#ff5d8f'; for (const w of [-6, 6]) { circle(c, fx + w, fy - 1, 4.5); c.fill(); }
  }
  c.translate(0, hip);
  c.fillStyle = '#f77f00'; roundRect(c, -22, low ? -30 : -46, 44, low ? 34 : 50, 14); c.fill();
  c.strokeStyle = '#f77f00'; c.lineWidth = 10;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 19, low ? -20 : -34); c.lineTo(s * 36, (low ? -14 : -14) - s * stride); c.stroke(); }
  c.fillStyle = '#8d5a3b'; roundRect(c, -15, low ? -22 : -36, 30, 28, 4); c.fill();        // parcel bag
  c.fillStyle = '#e9c46a'; c.fillRect(-3, low ? -22 : -36, 6, 28);
  const head = low ? -40 : -60;
  c.fillStyle = '#5a3825'; circle(c, 0, head + 4, 13); c.fill();
  c.fillStyle = '#2ec4b6'; c.beginPath(); c.arc(0, head, 16, Math.PI, 0); c.fill();
  c.fillRect(-16, head - 1, 32, 5);
  c.restore();
  if (S.shield) { c.strokeStyle = '#8ef6ff'; c.lineWidth = 3; circle(c, x, ground - lift - (low ? 40 : 58), low ? 48 : 66); c.stroke(); }
}

function drawGame(c, time) {
  const sky = SKIES[S.level.sky];
  drawStreet(c, sky, S.dist);
  drawHouses(c, sky, S.dist);
  // Far things first; the skater goes in between
  const list = [];
  for (const t of S.things) list.push({ d: (t.z - S.dist) * (t.z > S.dist ? 1 + t.m : 1), draw: () => drawThing(c, t) });
  for (const k of S.tokens) if (!k.taken) list.push({ d: k.z - S.dist, draw: () => drawToken(c, k, time) });
  for (const g of S.gifts) if (!g.taken) list.push({ d: g.z - S.dist, draw: () => drawGift(c, g) });
  const end = S.level.length - S.dist;
  if (end < FAR) list.push({ d: end + 1, draw: () => {
    for (const s of [-2.9, 2.7]) panel(c, '#2f2a3d', s, s + 0.2, 0, 3.8, end + 1);
    panel(c, '#d1495b', -2.9, 2.9, 2.9, 3.8, end + 1);
    const [px, py] = project(0, 3.15, end + 1);
    c.fillStyle = '#fff'; c.font = `bold ${Math.max(5, scaleAt(end + 1) * 0.55)}px ${INFO.font}`; c.textAlign = 'center'; c.fillText('TERMINUS', px, py);
  } });
  list.sort((a, b) => b.d - a.d);
  let skated = false;
  for (const o of list) {
    if (!skated && o.d < -0.4) { drawSkater(c); skated = true; }
    o.draw();
  }
  if (!skated) drawSkater(c);
  // Progress along the line
  c.fillStyle = 'rgba(0,0,0,.35)'; roundRect(c, 60, 14, 360, 10, 5); c.fill();
  c.fillStyle = '#ffd166'; roundRect(c, 60, 14, Math.max(10, 360 * clamp(S.dist / S.level.length, 0, 1)), 10, 5); c.fill();
  if (S.magnet > 0) { c.fillStyle = '#fff'; c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center'; c.fillText('Magnet ' + Math.ceil(S.magnet) + ' s', W / 2, 46); }
  if (S.time < 3 && game.state === 'playing') { c.fillStyle = '#fff'; c.font = 'bold 17px ' + INFO.font; c.textAlign = 'center'; c.fillText('Arrows or swipe: lanes, jump, duck', W / 2, H - 24); }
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
