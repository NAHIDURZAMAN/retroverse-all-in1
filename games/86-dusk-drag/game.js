/* =========================================================
   86 · DUSK DRAG: game.js
   A pseudo-3D street racer: ten races at sunset against three
   rivals, with traffic, nitro and a garage of upgrades.
   Plain JavaScript and canvas, no libraries.

   The sections below are numbered: races, helpers, sound,
   effects, road, driving, drawing, then the shared shell.
   ========================================================= */
'use strict';

const W = 540;
const H = 640;
const INFO = { id: 'dusk-drag', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. The races. segments: length of the road · curve / hill: how wild it is
   traffic: segments between two ordinary cars · pace: rival speed (1 = your stock top speed)
   par: a good time in seconds (only used for the score) · seed: makes the road
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Harbour Mile', text: 'Your car accelerates by itself. Steer, and tap nitro on the straights.', segments: 1500, curve: 1.5, hill: 0, traffic: 150, pace: 0.86, par: 40, seed: 11, sky: 0 },
  { name: 'Market Street', text: 'Traffic is slow. Pass close to it to win back nitro.', segments: 1700, curve: 2, hill: 0, traffic: 110, pace: 1.05, par: 45, seed: 23, sky: 0 },
  { name: 'Ferry Bends', text: 'Long curves push you outwards. Steer into them.', segments: 1900, curve: 3, hill: 0, traffic: 110, pace: 1, par: 50, seed: 37, sky: 1 },
  { name: 'Tram Hill', text: 'The road rises and falls. Look out over the crests.', segments: 2000, curve: 2.5, hill: 40, traffic: 100, pace: 1.03, par: 52, seed: 41, sky: 1 },
  { name: 'Night Shift', text: 'Rush hour. Choose your gap early.', segments: 2100, curve: 2.5, hill: 20, traffic: 75, pace: 0.9, par: 56, seed: 53, sky: 2 },
  { name: 'Orchard Run', text: 'Sharper corners. Lift or brake if you drift wide.', segments: 2200, curve: 4, hill: 20, traffic: 100, pace: 0.98, par: 58, seed: 61, sky: 0 },
  { name: 'Skyline Climb', text: 'Faster rivals. Parts from the garage will help.', segments: 2300, curve: 3.5, hill: 55, traffic: 90, pace: 0.93, par: 58, seed: 71, sky: 1 },
  { name: 'Freight Yards', text: 'Narrow gaps between heavy traffic.', segments: 2400, curve: 3.5, hill: 20, traffic: 70, pace: 1.01, par: 62, seed: 83, sky: 2 },
  { name: 'Lighthouse Road', text: 'Twists and crests all the way to the sea.', segments: 2600, curve: 4.5, hill: 50, traffic: 90, pace: 0.95, par: 66, seed: 97, sky: 1 },
  { name: 'Dusk Crown', text: 'The fastest drivers in town. Spend your nitro wisely.', segments: 2900, curve: 4.5, hill: 45, traffic: 80, pace: 0.97, par: 72, seed: 101, sky: 2 },
];
const EXTRA = null;
const starRules = () => ['Finish 3rd or better', 'Win the race', 'Win with at most 1 crash'];

/* ---------- The garage ---------- */
const PARTS = [
  { id: 'engine', name: 'Engine', text: 'Higher top speed' },
  { id: 'turbo', name: 'Turbo', text: 'Quicker to speed up' },
  { id: 'tyres', name: 'Tyres', text: 'Grip in the curves' },
  { id: 'bottle', name: 'Nitro bottle', text: 'Longer boost' },
];
const PRICES = [300, 600, 900];
const CASH_PER_STAR = 300;
let upgrades = { engine: 0, turbo: 0, tyres: 0, bottle: 0 };

const spent = () => PARTS.reduce((sum, p) => sum + PRICES.slice(0, upgrades[p.id]).reduce((a, b) => a + b, 0), 0);
const cash = () => totalStars() * CASH_PER_STAR - spent();
const extraSave = () => ({ upgrades });
function loadExtra(data) {
  for (const p of PARTS) {
    const v = data.upgrades && data.upgrades[p.id];
    upgrades[p.id] = Number.isFinite(v) ? clamp(Math.floor(v), 0, PRICES.length) : 0;
  }
}

function buyPart(id) {
  const price = PRICES[upgrades[id]];
  if (price === undefined || price > cash()) return false;
  upgrades[id]++;
  saveProgress();
  return true;
}

function showGarage() {
  const list = $('garage-list');
  list.textContent = '';
  $('garage-cash').textContent = `Cash: $${cash()} · every star pays $${CASH_PER_STAR}`;
  for (const p of PARTS) {
    const level = upgrades[p.id];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'part';
    b.dataset.part = p.id;
    b.disabled = level >= PRICES.length || PRICES[level] > cash();
    b.innerHTML = `<span><b>${p.name}</b><small>${p.text}</small></span><i>${'■'.repeat(level)}${'□'.repeat(PRICES.length - level)}</i><b>${level >= PRICES.length ? 'MAX' : '$' + PRICES[level]}</b>`;
    b.addEventListener('click', () => { sound.init(); if (buyPart(p.id)) { sound.tone(660, 0.15, 'triangle', 0.2, 990); showGarage(); } });
    list.appendChild(b);
  }
  showScreen('garage');
}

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
   5. The road: a list of short segments, each with a bend and a height
   --------------------------------------------------------- */
const SEG = 200;            // length of one segment (world units)
const ROAD_HALF = 1700;     // half the road width
const TOP_SPEED = 9000;     // stock car, units per second
const LANES = [-0.66, 0, 0.66];
const PLAYER_Z = 900;       // how far the camera sits behind the car
let S = null;

const ease = (t) => (1 - Math.cos(t * Math.PI)) / 2;

/** Builds the same road every time for the same race. */
function buildRoad(level) {
  const r = makeRandom(level.seed);
  const road = [];
  let y = 0;
  const add = (count, curve, rise) => {
    const y0 = y;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const bend = t < 0.25 ? ease(t * 4) : t > 0.75 ? ease((1 - t) * 4) : 1;
      y = y0 + rise * ease((i + 1) / count);
      road.push({ curve: curve * bend, y });
    }
  };
  add(80, 0, 0);
  let side = 1;
  while (road.length < level.segments) {
    const count = 80 + Math.floor(r() * 90);
    const straight = r() < 0.3;
    side = r() < 0.7 ? -side : side;
    const curve = straight ? 0 : side * level.curve * (0.55 + r() * 0.45);
    const target = (r() * 2 - 1) * level.hill * SEG * 0.6;
    add(count, curve, level.hill ? target - y : 0);
  }
  add(260, 0, -y);          // a flat run-out behind the finish line
  return road;
}

function setupLevel(level) {
  const road = buildRoad(level);
  const length = level.segments * SEG;
  const r = makeRandom(level.seed + 5);
  const traffic = [];
  let lane = 1;
  for (let s = 140; s < level.segments - 60; s += Math.round(level.traffic * (0.8 + r() * 0.5))) {
    lane = (lane + 1 + Math.floor(r() * 2)) % 3;
    traffic.push({ z: s * SEG, x: LANES[lane], speed: TOP_SPEED * 0.3, color: ['#7f8fa6', '#c8b08a', '#5f8f7a', '#b56576'][Math.floor(r() * 4)], truck: r() < 0.2, passed: false });
  }
  const cans = [];
  for (let s = 400; s < level.segments - 100; s += 450) cans.push({ z: s * SEG, x: LANES[Math.floor(r() * 3)], taken: false });
  const rivals = [
    { name: 'Vee', color: '#3ec1d3', factor: 1, x: -0.66, z: 500 },
    { name: 'Marlo', color: '#9b5de5', factor: 0.97, x: 0.66, z: 250 },
    { name: 'Rook', color: '#80ed99', factor: 0.94, x: -0.66, z: -100 },
  ].map((c) => ({ ...c, speed: 0, lane: c.x, done: 0 }));
  S = {
    level, road, length, traffic, cans, rivals,
    z: 0, x: 0.3, speed: 0, time: 0, start: 2,
    nitro: capacity(), boost: false, boostHeld: 0, crashes: 0, near: 0, safe: 0, place: 4, shake: 0, pointer: null,
  };
}

/* ---------------------------------------------------------
   6. Driving
   --------------------------------------------------------- */
const topSpeed = () => TOP_SPEED * (1 + 0.04 * upgrades.engine);
const capacity = () => 1 + 0.35 * upgrades.bottle;
const segmentAt = (z) => S.road[clamp(Math.floor(z / SEG), 0, S.road.length - 1)];
const placeNow = () => 1 + S.rivals.filter((c) => c.done || c.z > S.z).length;

function updateGame(dt) {
  if (S.start > 0) {                       // 2 … 1 … go
    const before = Math.ceil(S.start);
    S.start -= dt;
    if (Math.ceil(S.start) !== before) sound.tone(S.start <= 0 ? 880 : 440, 0.18, 'square', 0.12);
    return;
  }
  S.time += dt;
  S.safe = Math.max(0, S.safe - dt);
  S.shake = Math.max(0, S.shake - dt);
  S.boostHeld = Math.max(0, S.boostHeld - dt);

  const want = (keys.fire || keys.up || S.boostHeld > 0) && S.nitro > 0 && !keys.down;
  if (want && !S.boost) sound.noise(0.5, 0.2, 2400);
  S.boost = want;
  if (S.boost) S.nitro = Math.max(0, S.nitro - dt / 3);
  else S.nitro = Math.min(capacity(), S.nitro + dt * 0.02);

  const offRoad = Math.abs(S.x) > 1.08;
  let limit = topSpeed() * (S.boost ? 1.28 : 1);
  if (offRoad) limit = TOP_SPEED * 0.45;
  if (keys.down) S.speed = Math.max(0, S.speed - 9000 * dt);
  else if (S.speed < limit) S.speed = Math.min(limit, S.speed + (S.boost ? 6000 : 3000 * (1 + 0.18 * upgrades.turbo)) * dt);
  else S.speed = Math.max(limit, S.speed - (offRoad ? 7000 : 2500) * dt);

  // Steering, and the push outwards in a curve
  const ratio = S.speed / TOP_SPEED;
  let steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (!steer && S.pointer !== null) steer = clamp((S.pointer - W / 2) / (W * 0.22), -1, 1);
  S.steer = steer;
  S.x += steer * dt * 2.1 * Math.min(1, ratio * 1.6) * (1 + 0.08 * upgrades.tyres);
  S.x -= dt * 2.1 * ratio * ratio * segmentAt(S.z).curve * (0.2 - 0.025 * upgrades.tyres);
  S.x = clamp(S.x, -1.7, 1.7);
  S.z += S.speed * dt;

  moveTraffic(dt);
  moveRivals(dt);
  collide();
  S.place = placeNow();
  if (S.z >= S.length) crossLine();
}

function moveTraffic(dt) {
  for (const t of S.traffic) t.z += t.speed * dt;
}

/** Rivals hold a lane and move over when a slow car is close ahead. */
function moveRivals(dt) {
  for (const c of S.rivals) {
    const gap = c.z - S.z;
    let aim = TOP_SPEED * S.level.pace * c.factor;
    if (gap > 9000) aim *= 0.95;           // they ease off far ahead and push when far behind
    else if (gap < -9000) aim *= 1.04;
    c.speed += clamp(aim - c.speed, -5000 * dt, 2800 * dt);
    const blocked = (x) => S.traffic.some((t) => t.z - c.z > -300 && t.z - c.z < 3200 && Math.abs(t.x - x) < 0.4);
    if (blocked(c.lane)) {
      const open = LANES.filter((x) => !blocked(x));
      if (open.length) c.lane = open.sort((a, b) => Math.abs(a - c.x) - Math.abs(b - c.x))[0];
    }
    c.x += clamp(c.lane - c.x, -1.6 * dt, 1.6 * dt);
    c.z += c.speed * dt;
    if (!c.done && c.z >= S.length) c.done = S.time;
  }
}

function collide() {
  for (const t of S.traffic) {
    const dz = t.z - S.z, dx = Math.abs(t.x - S.x);
    const width = t.truck ? 0.46 : 0.4;
    if (dz > -250 && dz < 260 && dx < width && S.safe <= 0) {
      S.crashes++;
      S.speed = Math.min(S.speed, t.speed * 0.8);
      S.x += S.x < t.x ? -0.25 : 0.25;
      S.safe = 1.2;
      S.shake = 0.4;
      t.passed = true;
      sound.noise(0.35, 0.5, 700);
      burst(W / 2, H - 120, '#ffd166', 20, 260, 5);
      floatText('CRASH!', W / 2, H - 200, '#ff8a70');
    } else if (!t.passed && dz < -250) {
      t.passed = true;
      if (dx < 0.75) {
        S.near++;
        S.nitro = Math.min(capacity(), S.nitro + 0.2);
        sound.tone(700, 0.12, 'sine', 0.14, 1100);
        floatText('CLOSE! +nitro', W / 2, H - 190, '#ffd166');
      }
    }
  }
  for (const c of S.rivals) {
    const dz = c.z - S.z;
    if (dz > -250 && dz < 260 && Math.abs(c.x - S.x) < 0.38 && S.safe <= 0 && !c.done) {
      if (dz > 0) S.speed *= 0.85; else c.speed *= 0.85;
      S.x += S.x < c.x ? -0.18 : 0.18;
      S.safe = 0.4;
      sound.noise(0.15, 0.25, 900);
    }
  }
  for (const n of S.cans) {
    if (!n.taken && Math.abs(n.z - S.z) < 320 && Math.abs(n.x - S.x) < 0.4) {
      n.taken = true;
      S.nitro = Math.min(capacity(), S.nitro + 0.6);
      sound.tone(520, 0.2, 'triangle', 0.2, 1040);
      floatText('NITRO', W / 2, H - 190, '#7df9ff');
    }
  }
}

const starsFor = (place, crashes) => (place > 3 ? 0 : place > 1 ? 1 : crashes > 1 ? 2 : 3);
const ORDINAL = ['', '1st', '2nd', '3rd', '4th'];

function crossLine() {
  const place = 1 + S.rivals.filter((c) => c.done).length;
  S.place = place;
  const stars = starsFor(place, S.crashes);
  const score = (5 - place) * 1000 + Math.max(0, S.level.par - S.time) * 100 + S.near * 50 - S.crashes * 100;
  endLevel({ stars, score, title: place === 1 ? 'You win!' : `${ORDINAL[place]} place`, reason: `Time ${formatTime(S.time)} · crashes ${S.crashes}` + (stars ? '' : ' · finish 3rd or better') });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire' || action === 'up') S.boostHeld = 0.25; }
const NITRO_BUTTON = { x: W - 62, y: H - 62, r: 46 };
let holding = false;
function onPointer(type, x, y, kind) {
  if (type === 'down') {
    if (Math.hypot(x - NITRO_BUTTON.x, y - NITRO_BUTTON.y) < NITRO_BUTTON.r) { S.boostHeld = 1.2; return; }
    holding = true;
  }
  if (type === 'up') { holding = false; S.pointer = null; return; }
  if (holding) S.pointer = x;
}

function dropPointer() {
  holding = false;
  if (S) S.pointer = null;
}

const hudValues = () => [['Place', ORDINAL[S.place]], ['Time', formatTime(S.time)], ['km/h', Math.round(S.speed / 50)], ['Left', Math.max(0, (S.length - S.z) / 180000).toFixed(1) + ' km']];

/* ---------------------------------------------------------
   7. Drawing: each segment is projected from far to near
   --------------------------------------------------------- */
const DRAW = 160;
const DEPTH = 0.9;
const CAM_HEIGHT = 1300;
const HORIZON = H * 0.42;
const SKIES = [['#3b1d5e', '#c2486b', '#ffb457'], ['#241452', '#8a3a73', '#ff7b54'], ['#0c0a26', '#2b2560', '#a8527a']];

function quad(c, color, x1, y1, w1, x2, y2, w2) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x1 - w1, y1); c.lineTo(x2 - w2, y2); c.lineTo(x2 + w2, y2); c.lineTo(x1 + w1, y1);
  c.fill();
}

/** A car seen from behind, standing on (x, y) and w pixels wide. */
function drawCar(c, x, y, w, color, opts = {}) {
  const h = w * (opts.truck ? 0.95 : 0.55);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y, w * 0.6, w * 0.09, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#141018';
  c.fillRect(x - w * 0.5, y - h * 0.3, w * 0.18, h * 0.32);
  c.fillRect(x + w * 0.32, y - h * 0.3, w * 0.18, h * 0.32);
  c.fillStyle = color;
  roundRect(c, x - w * 0.5, y - h * 0.62, w, h * 0.45, w * 0.08); c.fill();
  if (opts.truck) { c.fillRect(x - w * 0.46, y - h, w * 0.92, h * 0.45); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x - 1, y - h, 2, h * 0.8); }
  else {
    c.beginPath(); c.moveTo(x - w * 0.36, y - h * 0.6); c.lineTo(x - w * 0.24, y - h); c.lineTo(x + w * 0.24, y - h); c.lineTo(x + w * 0.36, y - h * 0.6); c.fill();
    c.fillStyle = '#1d2b45';
    c.beginPath(); c.moveTo(x - w * 0.3, y - h * 0.63); c.lineTo(x - w * 0.21, y - h * 0.93); c.lineTo(x + w * 0.21, y - h * 0.93); c.lineTo(x + w * 0.3, y - h * 0.63); c.fill();
  }
  c.fillStyle = opts.brake ? '#ff2b2b' : '#ff6b4a';
  c.fillRect(x - w * 0.45, y - h * 0.5, w * 0.2, h * 0.1);
  c.fillRect(x + w * 0.25, y - h * 0.5, w * 0.2, h * 0.1);
}

function drawSky(c) {
  const colors = SKIES[S.level.sky];
  const g = c.createLinearGradient(0, 0, 0, HORIZON + 40);
  g.addColorStop(0, colors[0]); g.addColorStop(0.6, colors[1]); g.addColorStop(1, colors[2]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // The sun, then two rows of roofs that slide as the road bends
  c.fillStyle = S.level.sky === 2 ? '#f4e9ff' : '#ffe08a';
  circle(c, W * 0.68, HORIZON - (S.level.sky === 2 ? 130 : 40), S.level.sky === 2 ? 22 : 52); c.fill();
  const drift = S.z / 900;
  [['rgba(58,26,74,.75)', 0.5, 90, 46], ['#1f1030', 1, 56, 34]].forEach(([color, speed, height, width]) => {
    c.fillStyle = color;
    const off = (drift * speed) % width;
    const first = Math.floor((drift * speed) / width);
    for (let i = -1; i < W / width + 1; i++) {
      const n = i + first;
      const tall = 22 + ((n * 47) % height + height) % height;
      c.fillRect(i * width - off, HORIZON - tall + 26, width - 3, tall);
    }
  });
  c.fillStyle = '#ffd98a';
  for (let i = 0; i < 26; i++) c.fillRect((i * 83 + 17) % W, HORIZON - ((i * 29) % 30), 3, 4);
}

function drawGame(c, time) {
  c.save();
  if (S.shake > 0 && !reduceMotion) c.translate(Math.sin(time * 70) * S.shake * 14, Math.cos(time * 90) * S.shake * 9);
  drawSky(c);

  const camZ = S.z - PLAYER_Z;
  const base = Math.floor(camZ / SEG);
  const baseT = camZ / SEG - base;
  const at = (i) => S.road[clamp(i, 0, S.road.length - 1)];
  const carSeg = Math.floor(S.z / SEG), carT = S.z / SEG - carSeg;
  const camY = CAM_HEIGHT + lerp(at(carSeg - 1).y, at(carSeg).y, carT);

  // Screen position of each segment edge
  const points = [];
  let bend = 0, step = -at(base).curve * baseT;
  for (let n = 0; n <= DRAW; n++) {
    const i = base + n;
    const dz = i * SEG - camZ;
    const scale = DEPTH / Math.max(dz, 60);
    const worldX = bend * 34;
    points.push({
      i, scale,
      x: W / 2 + scale * (worldX - S.x * ROAD_HALF) * W / 2,
      y: HORIZON - scale * (at(i - 1).y - camY) * H / 2,
      w: scale * ROAD_HALF * W / 2,
    });
    bend += step;
    step += at(i).curve;
  }

  c.fillStyle = '#2b1a2e';
  c.fillRect(0, HORIZON + 24, W, H);
  // Far to near, so hills hide what is behind them
  for (let n = DRAW - 1; n >= 0; n--) {
    const a = points[n], b = points[n + 1];
    if (a.i * SEG - camZ < 60) continue;
    const band = Math.floor(a.i / 3) % 2;
    const finishLine = a.i >= S.level.segments && a.i < S.level.segments + 4;
    if (b.y < a.y) {
      c.fillStyle = band ? '#3a2438' : '#331f33';
      c.fillRect(0, b.y, W, a.y - b.y + 1);
      quad(c, band ? '#e8e0d0' : '#c8453a', a.x, a.y + 0.5, a.w * 1.12, b.x, b.y, b.w * 1.12);
      quad(c, band ? '#56505e' : '#504a58', a.x, a.y + 0.5, a.w, b.x, b.y, b.w);
      if (band) for (const l of [-0.33, 0.33]) quad(c, '#d9d2c4', a.x + a.w * l, a.y + 0.5, a.w * 0.014, b.x + b.w * l, b.y, b.w * 0.014);
      if (finishLine) for (let k = 0; k < 10; k++) {
        const u = -0.9 + k * 0.2;
        quad(c, (k + a.i) % 2 ? '#fff' : '#111', a.x + a.w * u, a.y + 0.5, a.w * 0.1, b.x + b.w * u, b.y, b.w * 0.1);
      }
    }
  }
  // Things standing on the road, far to near
  const things = [];
  const place = (z, x, draw) => {
    const n = z / SEG - base;
    if (n < 2 || n >= DRAW - 1 || z - camZ < 300) return;
    const k = Math.floor(n), t = n - k, a = points[k], b = points[k + 1];
    const w = lerp(a.w, b.w, t);
    things.push({ z, draw: () => draw(lerp(a.x, b.x, t) + w * x, lerp(a.y, b.y, t), w) });
  };
  for (let i = Math.ceil((base + 2) / 12) * 12; i < base + DRAW - 1; i += 12) {
    const side = (i / 12) % 2 ? 1 : -1;
    place(i * SEG, side * 1.45, (x, y, w) => {
      c.strokeStyle = '#161020'; c.lineWidth = Math.max(1, w * 0.035);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - w * 0.95); c.lineTo(x - side * w * 0.3, y - w * 0.95); c.stroke();
      c.fillStyle = 'rgba(255,200,110,.25)'; circle(c, x - side * w * 0.3, y - w * 0.95, w * 0.14); c.fill();
      c.fillStyle = '#ffd98a'; circle(c, x - side * w * 0.3, y - w * 0.95, w * 0.05); c.fill();
    });
  }
  place(S.length, 0, (x, y, w) => {
    c.fillStyle = '#161020'; c.fillRect(x - w * 1.2, y - w * 0.9, w * 0.06, w * 0.9); c.fillRect(x + w * 1.14, y - w * 0.9, w * 0.06, w * 0.9);
    c.fillStyle = '#ff5e3a'; c.fillRect(x - w * 1.2, y - w * 1.05, w * 2.4, w * 0.2);
    c.fillStyle = '#fff'; c.font = `bold ${Math.max(6, w * 0.14)}px ${INFO.font}`; c.textAlign = 'center'; c.fillText('FINISH', x, y - w * 0.9);
  });
  for (const n of S.cans) if (!n.taken) place(n.z, n.x, (x, y, w) => {
    c.fillStyle = 'rgba(125,249,255,.3)'; circle(c, x, y - w * 0.12, w * 0.15); c.fill();
    c.fillStyle = '#7df9ff'; roundRect(c, x - w * 0.05, y - w * 0.22, w * 0.1, w * 0.2, w * 0.03); c.fill();
  });
  for (const t of S.traffic) place(t.z, t.x, (x, y, w) => drawCar(c, x, y, w * (t.truck ? 0.4 : 0.34), t.color, { truck: t.truck }));
  for (const r of S.rivals) place(r.z, r.x, (x, y, w) => {
    drawCar(c, x, y, w * 0.34, r.color);
    if (w > 60) { c.fillStyle = '#fff'; c.font = 'bold 13px ' + INFO.font; c.textAlign = 'center'; c.fillText(r.name, x, y - w * 0.22); }
  });
  things.sort((a, b) => b.z - a.z).forEach((t) => t.draw());

  // Your own car
  const px = W / 2, py = H - 58;
  if (S.boost) {
    for (const s of [-28, 28]) {
      c.fillStyle = '#7df9ff';
      c.beginPath(); c.moveTo(px + s - 9, py - 10); c.lineTo(px + s + 9, py - 10); c.lineTo(px + s, py + 24 + Math.random() * (reduceMotion ? 0 : 18)); c.fill();
    }
    if (!reduceMotion) {
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        const side = i % 2 ? 1 : -1, x = W / 2 + side * (150 + ((i * 41) % 110)), y = 250 + ((i * 67 + time * 900) % 340);
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + side * 14, y + 34); c.stroke();
      }
    }
  }
  if (S.safe <= 0.4 || Math.floor(time * 12) % 2) {
    c.save(); c.translate(px + (S.steer || 0) * 8, py); c.rotate((S.steer || 0) * 0.04);
    drawCar(c, 0, 0, 148, '#ff5e3a', { brake: keys.down });
    c.fillStyle = '#ffe9a8'; c.fillRect(-5, -80, 10, 38);
    c.restore();
  }
  c.restore();

  // Nitro gauge and button
  const full = S.nitro / capacity();
  c.fillStyle = 'rgba(20,8,28,.7)'; roundRect(c, 14, H - 30, 150, 16, 8); c.fill();
  c.fillStyle = '#7df9ff'; if (full > 0.02) { roundRect(c, 16, H - 28, 146 * full, 12, 6); c.fill(); }
  c.fillStyle = '#fff'; c.font = 'bold 12px ' + INFO.font; c.textAlign = 'left'; c.fillText('NITRO', 16, H - 36);
  c.fillStyle = S.nitro > 0 ? (S.boost ? '#7df9ff' : 'rgba(125,249,255,.35)') : 'rgba(255,255,255,.12)';
  circle(c, NITRO_BUTTON.x, NITRO_BUTTON.y, NITRO_BUTTON.r - 6); c.fill();
  c.fillStyle = '#fff'; c.font = '30px ' + INFO.font; c.textAlign = 'center'; c.fillText('⚡', NITRO_BUTTON.x, NITRO_BUTTON.y + 11);
  // Progress along the race
  c.fillStyle = 'rgba(20,8,28,.6)'; roundRect(c, 20, 12, W - 40, 8, 4); c.fill();
  for (const r of S.rivals) { c.fillStyle = r.color; circle(c, 20 + (W - 40) * clamp(r.z / S.length, 0, 1), 16, 5); c.fill(); }
  c.fillStyle = '#ff5e3a'; circle(c, 20 + (W - 40) * clamp(S.z / S.length, 0, 1), 16, 7); c.fill();
  if (game.state === 'playing' && (S.start > 0 || S.time < 0.7)) {
    c.fillStyle = '#fff'; c.font = 'bold 76px ' + INFO.font; c.textAlign = 'center';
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
  else if (game.state === 'garage') showMenu();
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
bind('garage-btn', showGarage);
bind('garage-back', showMenu);
bind('garage-reset', () => { upgrades = { engine: 0, turbo: 0, tyres: 0, bottle: 0 }; saveProgress(); showGarage(); });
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
