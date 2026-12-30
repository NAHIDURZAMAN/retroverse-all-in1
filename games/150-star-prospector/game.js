/* =========================================================
   150 · STAR PROSPECTOR: game.js
   Fly a little mining ship, drill asteroids, feed the ore to
   the jump gate and fly through. Plain JavaScript and canvas.

   Sections: levels and gear → helpers and sound → building a
             sector → ship, drill and hazards → drawing
             → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'star-prospector', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels. Each sector is scattered from its own seed, so it
   is the same every time.
     s stone · i iron · c crystal · v volatile  (number of rocks)
     mines, holes (black holes), drones (pirates)
     quota: ore the gate needs · par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Claim', text: 'Fly close to a rock and hold the drill. Carry the ore to the gate, then fly through it.', seed: 11, w: 720, h: 1000, quota: 10, par: 80, s: 9, i: 2, c: 1, v: 0, mines: 0, holes: 0, drones: 0 },
  { name: 'Iron Drift', text: 'Brown iron rocks hold more ore. Your hold is small, so unload often.', seed: 23, w: 840, h: 1100, quota: 18, par: 90, s: 8, i: 6, c: 1, v: 0, mines: 0, holes: 0, drones: 0 },
  { name: 'Powder Keg', text: 'Red rocks explode when they break. Drill them from arm’s length.', seed: 37, w: 840, h: 1200, quota: 20, par: 105, s: 7, i: 5, c: 2, v: 5, mines: 0, holes: 0, drones: 0 },
  { name: 'Old Minefield', text: 'Somebody left mines behind. Steer around the blinking lights.', seed: 41, w: 900, h: 1250, quota: 24, par: 120, s: 8, i: 7, c: 2, v: 2, mines: 9, holes: 0, drones: 0 },
  { name: 'Crystal Garden', text: 'Teal crystals buy upgrades in the hangar. Fill your pockets.', seed: 53, w: 960, h: 1300, quota: 26, par: 125, s: 6, i: 6, c: 8, v: 2, mines: 5, holes: 0, drones: 0 },
  { name: 'The Sinkhole', text: 'A black hole drags you in. Keep your thrust up near it.', seed: 67, w: 960, h: 1350, quota: 28, par: 135, s: 8, i: 8, c: 3, v: 2, mines: 4, holes: 1, drones: 0 },
  { name: 'Claim Jumpers', text: 'Pirate drones hunt you. Point your drill at them to cut them up.', seed: 71, w: 960, h: 1350, quota: 30, par: 150, s: 8, i: 9, c: 3, v: 2, mines: 4, holes: 0, drones: 3 },
  { name: 'Twin Maws', text: 'Two black holes and a rich field between them.', seed: 83, w: 1000, h: 1400, quota: 34, par: 165, s: 7, i: 11, c: 4, v: 3, mines: 5, holes: 2, drones: 2 },
  { name: 'Red Reach', text: 'Volatile rocks everywhere, and the pirates know it.', seed: 97, w: 1000, h: 1450, quota: 36, par: 175, s: 6, i: 10, c: 4, v: 9, mines: 7, holes: 1, drones: 3 },
  { name: 'The Final Gate', text: 'The great gate home. It is hungry for ore. Good luck, prospector.', seed: 101, w: 1080, h: 1550, quota: 48, par: 240, s: 9, i: 14, c: 6, v: 5, mines: 9, holes: 2, drones: 4 },
];
const starRules = (level) => ['Fly through the gate', 'Arrive with at least half your hull', `Finish in ${formatTime(level.par)} or faster`];

/* Ship upgrades, bought in the hangar with crystals. Every sector can be won without them. */
const GEAR = {
  drill: { name: 'Drill', text: 'Cuts rock 30% faster per step' },
  engine: { name: 'Thrusters', text: 'Fly 10% faster per step' },
  hold: { name: 'Cargo hold', text: 'Carry 3 more ore per step' },
  hull: { name: 'Hull plating', text: '25 more hull per step' },
  magnet: { name: 'Magnet', text: 'Pulls ore from farther away' },
};
const GEAR_MAX = 3;
const GEAR_COST = [30, 70, 130];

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
    p.vx *= 1 - dt;
    p.vy *= 1 - dt;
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
   Building a sector
   --------------------------------------------------------- */
const ROCKS = {
  s: { r: 26, hp: 1.3, ore: 2, gems: 0, color: '#7d7f94', dark: '#4a4b5e' },
  i: { r: 32, hp: 2.3, ore: 4, gems: 0, color: '#b0764a', dark: '#6b4228' },
  c: { r: 29, hp: 2.6, ore: 2, gems: 5, color: '#4f8f96', dark: '#2a5359' },
  v: { r: 27, hp: 1.6, ore: 3, gems: 0, color: '#b8484c', dark: '#6d2430' },
};
const SHIP_R = 13;
const GATE_R = 58;
const SAFE_R = 150;       // rocks and pirates stay this far from the gate
const REACH = 48;         // how far the drill reaches past a rock's surface
const BLAST = 80;         // how far an exploding rock hurts (the drill reaches a little farther)
let S = null;

const gearLevel = (key) => (progress.gear[key] || 0);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function setupLevel(level) {
  const rng = makeRandom(level.seed);
  const between = (a, b) => a + rng() * (b - a);
  const gate = { x: level.w / 2, y: level.h - 130 };
  S = {
    level, gate, charge: 0, open: false, cargo: 0, gems: 0, time: 0, score: 0,
    maxHull: 100 + 25 * gearLevel('hull'), hull: 100 + 25 * gearLevel('hull'),
    hold: 8 + 3 * gearLevel('hold'), heat: 0, hot: false, drilling: null, unload: 0, hurt: 0, shake: 0,
    ship: { x: gate.x, y: gate.y - 4, vx: 0, vy: 0, angle: -Math.PI / 2, thrust: 0 },
    pointer: null, cam: { x: 0, y: 0 },
    rocks: [], chunks: [], mines: [], holes: [], drones: [],
  };
  const placed = [];
  /** A free spot, away from the gate and from the things already placed. */
  const spot = (r, fromGate) => {
    let p = null;
    for (let t = 0; t < 200; t++) {
      p = { x: between(r + 30, level.w - r - 30), y: between(r + 30, level.h - r - 30), r };
      if (dist(p, gate) > fromGate && placed.every((o) => dist(o, p) > o.r + r + 24)) break;
    }
    placed.push(p);
    return p;
  };
  for (let i = 0; i < level.holes; i++) { const p = spot(90, 420); S.holes.push({ x: p.x, y: p.y }); }
  for (const type of ['c', 'v', 'i', 's']) {
    for (let n = 0; n < level[type]; n++) {
      const k = ROCKS[type];
      const p = spot(k.r, SAFE_R + 60);
      const a = between(0, 6.28);
      const v = between(4, 16);
      S.rocks.push({
        type, x: p.x, y: p.y, r: k.r, hp: k.hp, max: k.hp, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        spin: between(-0.4, 0.4), turn: between(0, 6.28), shape: Array.from({ length: 11 }, () => between(0.82, 1.12)),
      });
    }
  }
  for (let i = 0; i < level.mines; i++) { const p = spot(16, SAFE_R + 80); S.mines.push({ x: p.x, y: p.y }); }
  for (let i = 0; i < level.drones; i++) { const p = spot(14, 480); S.drones.push({ x: p.x, y: p.y, vx: 0, vy: 0, hp: 1.4, max: 1.4, wait: 0 }); }
  moveCamera();
}

function moveCamera() {
  S.cam.x = clamp(S.ship.x - W / 2, 0, S.level.w - W);
  S.cam.y = clamp(S.ship.y - H / 2, 0, S.level.h - H);
}

/* ---------------------------------------------------------
   Ship, drill and hazards
   --------------------------------------------------------- */
const topSpeed = () => 185 * (1 + 0.1 * gearLevel('engine'));

/** How far from a rock's middle the ship parks to drill it. */
const standOff = (rock) => rock.r + SHIP_R + (rock.type === 'v' ? 43 : 16);

/** Where the pilot wants to go: a direction with a strength from 0 to 1. */
function steering() {
  let x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (x || y) { S.pointer = null; }
  else if (S.pointer) {
    let tx = S.pointer.x;
    let ty = S.pointer.y;
    // Pointing at a rock means "stop next to it" (and well clear of one that explodes)
    const rock = S.rocks.find((k) => Math.hypot(tx - k.x, ty - k.y) < k.r + 6);
    if (rock) {
      const a = Math.atan2(S.ship.y - rock.y, S.ship.x - rock.x);
      tx = rock.x + Math.cos(a) * standOff(rock);
      ty = rock.y + Math.sin(a) * standOff(rock);
    }
    const dx = tx - S.ship.x;
    const dy = ty - S.ship.y;
    const d = Math.hypot(dx, dy) || 1;
    const v = topSpeed();
    const want = Math.min(v, d * 2.6);
    x = (dx / d * want * 3 - S.ship.vx * 2) / v;
    y = (dy / d * want * 3 - S.ship.vy * 2) / v;
  }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y };
}

function updateGame(dt) {
  S.time += dt;
  S.hurt = Math.max(0, S.hurt - dt);
  S.shake = Math.max(0, S.shake - dt * 3);
  moveShip(dt);
  moveRocks(dt);
  moveDrones(dt);
  useDrill(dt);
  moveChunks(dt);
  checkHazards(dt);
  if (game.state !== 'playing') return;
  useGate(dt);
  moveCamera();
}

function moveShip(dt) {
  const s = S.ship;
  const j = steering();
  const accel = topSpeed() * 2.2;
  s.vx += (j.x * accel - s.vx * 2.2) * dt;
  s.vy += (j.y * accel - s.vy * 2.2) * dt;
  s.thrust = Math.hypot(j.x, j.y);
  if (s.thrust > 0.15) s.angle = Math.atan2(j.y, j.x);
  for (const h of S.holes) {
    const dx = h.x - s.x;
    const dy = h.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 230) {
      const pull = 300 * (1 - d / 230);
      s.vx += dx / d * pull * dt;
      s.vy += dy / d * pull * dt;
    }
    if (d < 34) damage(30 * dt);
  }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  if (s.x < SHIP_R || s.x > S.level.w - SHIP_R) { s.x = clamp(s.x, SHIP_R, S.level.w - SHIP_R); s.vx *= -0.4; }
  if (s.y < SHIP_R || s.y > S.level.h - SHIP_R) { s.y = clamp(s.y, SHIP_R, S.level.h - SHIP_R); s.vy *= -0.4; }
}

/** Keeps something out of the quiet zone around the gate. */
function keepOut(o, r) {
  const d = dist(o, S.gate);
  if (d >= SAFE_R + r || d === 0) return;
  const nx = (o.x - S.gate.x) / d;
  const ny = (o.y - S.gate.y) / d;
  o.x = S.gate.x + nx * (SAFE_R + r);
  o.y = S.gate.y + ny * (SAFE_R + r);
  const into = o.vx * nx + o.vy * ny;
  if (into < 0) { o.vx -= 2 * into * nx; o.vy -= 2 * into * ny; }
}

function moveRocks(dt) {
  const s = S.ship;
  for (const k of S.rocks) {
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    k.turn += k.spin * dt;
    if (k.x < k.r || k.x > S.level.w - k.r) { k.vx *= -1; k.x = clamp(k.x, k.r, S.level.w - k.r); }
    if (k.y < k.r || k.y > S.level.h - k.r) { k.vy *= -1; k.y = clamp(k.y, k.r, S.level.h - k.r); }
    keepOut(k, k.r);
    // Bumping into a rock: a soft touch is free, a fast one dents the hull
    const d = dist(k, s);
    const touch = k.r * 0.95 + SHIP_R;
    if (d < touch && d > 0) {
      const nx = (s.x - k.x) / d;
      const ny = (s.y - k.y) / d;
      s.x = k.x + nx * touch;
      s.y = k.y + ny * touch;
      const into = -((s.vx - k.vx) * nx + (s.vy - k.vy) * ny);
      if (into > 0) {
        s.vx += nx * into * 1.4;
        s.vy += ny * into * 1.4;
        if (into > 95) { damage((into - 95) * 0.13 + 2); sound.noise(0.15, 0.3, 500); }
      }
    }
  }
}

function moveDrones(dt) {
  const s = S.ship;
  for (const e of S.drones) {
    e.wait = Math.max(0, e.wait - dt);
    const d = dist(e, s) || 1;
    const hunting = d < 300 && e.wait <= 0 && dist(s, S.gate) > SAFE_R;
    const tx = hunting ? (s.x - e.x) / d * 95 : 0;
    const ty = hunting ? (s.y - e.y) / d * 95 : 0;
    e.vx += (tx - e.vx) * Math.min(1, 1.6 * dt);
    e.vy += (ty - e.vy) * Math.min(1, 1.6 * dt);
    e.x = clamp(e.x + e.vx * dt, 14, S.level.w - 14);
    e.y = clamp(e.y + e.vy * dt, 14, S.level.h - 14);
    keepOut(e, 14);
    if (d < SHIP_R + 13 && e.wait <= 0) {
      damage(10);
      e.wait = 2.5;
      e.vx = (e.x - s.x) / d * 170;
      e.vy = (e.y - s.y) / d * 170;
      sound.tone(180, 0.2, 'sawtooth', 0.15, 80);
    }
  }
}

/** The closest rock or drone the drill can reach. */
function drillTarget() {
  let best = null;
  let near = REACH;
  for (const e of S.drones) { const gap = dist(e, S.ship) - 12 - SHIP_R; if (gap < near + 20) { near = gap - 20; best = e; } }
  for (const k of S.rocks) { const gap = dist(k, S.ship) - k.r - SHIP_R; if (gap < near) { near = gap; best = k; } }
  return best;
}

function useDrill(dt) {
  const wanted = (keys.fire || !!S.pointer) && !S.hot ? drillTarget() : null;
  S.drilling = wanted;
  if (!wanted) {
    S.heat = Math.max(0, S.heat - 0.4 * dt);
    if (S.hot && S.heat < 0.3) S.hot = false;
    return;
  }
  S.heat += 0.2 * dt;
  if (S.heat >= 1) { S.heat = 1; S.hot = true; sound.noise(0.5, 0.25, 2500); floatText('Drill too hot!', S.ship.x, S.ship.y - 30, '#ff8a5c'); }
  if (!keys.fire) S.ship.angle = Math.atan2(wanted.y - S.ship.y, wanted.x - S.ship.x);
  wanted.hp -= dt * (1 + 0.3 * gearLevel('drill'));
  if (random() < dt * 14) burst(wanted.x, wanted.y, '#ffd27a', 2, 90, 3);
  if (random() < dt * 9) sound.tone(110 + random() * 60, 0.07, 'sawtooth', 0.05);
  if (wanted.hp <= 0) { if (wanted.type) breakRock(wanted); else breakDrone(wanted); }
}

function drop(x, y, gem) {
  const a = random() * 6.28;
  const v = 25 + random() * 45;
  S.chunks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gem });
}

function breakRock(k) {
  const at = S.rocks.indexOf(k);
  if (at < 0) return;
  S.rocks.splice(at, 1);
  const kind = ROCKS[k.type];
  for (let i = 0; i < kind.ore; i++) drop(k.x, k.y, false);
  for (let i = 0; i < kind.gems; i++) drop(k.x, k.y, true);
  S.score += kind.ore * 10;
  burst(k.x, k.y, kind.color, 22, 170, 6);
  sound.noise(0.25, 0.3, 900);
  if (k.type === 'v') explode(k.x, k.y, BLAST, 22);
}

function breakDrone(e) {
  S.drones.splice(S.drones.indexOf(e), 1);
  drop(e.x, e.y, false);
  drop(e.x, e.y, true);
  drop(e.x, e.y, true);
  S.score += 100;
  burst(e.x, e.y, '#ff5d8f', 26, 200, 5);
  sound.noise(0.35, 0.35, 1400);
}

/** A blast hurts the ship if it is close, and cracks the rocks around it. */
function explode(x, y, radius, power) {
  const at = { x, y };
  S.shake = 1;
  burst(x, y, '#ff9f45', 40, 280, 6);
  sound.noise(0.6, 0.5, 600);
  if (dist(at, S.ship) < radius) damage(power);
  for (const k of [...S.rocks]) {
    if (dist(at, k) < radius + k.r) { k.hp -= 1; if (k.hp <= 0) breakRock(k); }
  }
}

function moveChunks(dt) {
  const s = S.ship;
  const reach = 110 + 30 * gearLevel('magnet');
  for (let i = S.chunks.length - 1; i >= 0; i--) {
    const c = S.chunks[i];
    const d = dist(c, s) || 1;
    const room = c.gem || S.cargo < S.hold;
    if (room && d < reach) {
      const pull = 900 * dt;
      c.vx += (s.x - c.x) / d * pull;
      c.vy += (s.y - c.y) / d * pull;
      c.vx *= 1 - 3 * dt;
      c.vy *= 1 - 3 * dt;
    } else {
      c.vx *= 1 - 1.5 * dt;
      c.vy *= 1 - 1.5 * dt;
    }
    c.x = clamp(c.x + c.vx * dt, 6, S.level.w - 6);
    c.y = clamp(c.y + c.vy * dt, 6, S.level.h - 6);
    if (room && d < SHIP_R + 7) {
      S.chunks.splice(i, 1);
      if (c.gem) { S.gems++; S.score += 15; sound.tone(1320, 0.1, 'sine', 0.14, 1760); }
      else {
        S.cargo++;
        sound.tone(520 + S.cargo * 30, 0.08, 'triangle', 0.14);
        if (S.cargo === S.hold) floatText('Hold full: go to the gate', s.x, s.y - 30, '#ffd166');
      }
    }
  }
}

function checkHazards() {
  for (let i = S.mines.length - 1; i >= 0; i--) {
    const m = S.mines[i];
    if (game.state === 'playing' && dist(m, S.ship) < SHIP_R + 12) {
      S.mines.splice(i, 1);
      explode(m.x, m.y, 80, 25);
    }
  }
}

function damage(amount) {
  if (game.state !== 'playing') return;
  S.hull = Math.max(0, S.hull - amount);
  S.hurt = 0.4;
  if (amount > 1) S.shake = Math.max(S.shake, 0.6);
  if (S.hull <= 0) {
    burst(S.ship.x, S.ship.y, '#ffd166', 50, 260, 6);
    endLevel({ stars: 0, score: S.score, title: 'Ship lost', reason: `The gate still needed ${Math.max(0, S.level.quota - S.charge)} ore` });
  }
}

/** Parked in the gate ring, the ship unloads ore and gets patched up. */
function useGate(dt) {
  const d = dist(S.ship, S.gate);
  if (d > GATE_R) return;
  S.hull = Math.min(S.maxHull, S.hull + 6 * dt);
  S.unload -= dt;
  if (S.cargo > 0 && S.unload <= 0) {
    S.unload = 0.09;
    S.cargo--;
    S.charge++;
    S.score += 20;
    sound.tone(300 + 500 * Math.min(1, S.charge / S.level.quota), 0.1, 'sine', 0.2);
    if (S.charge >= S.level.quota && !S.open) {
      S.open = true;
      floatText('The gate is open!', S.gate.x, S.gate.y - 80, '#7df9ff');
      sound.win();
    }
  }
  if (S.open && d < 26) {
    const stars = starsFor(S.hull / S.maxHull, S.time, S.level.par);
    S.score += Math.round(S.hull * 3 + Math.max(0, S.level.par - S.time) * 5);
    const last = S.level === LEVELS[LEVELS.length - 1];
    endLevel({
      stars, score: S.score, title: last ? 'Home at last!' : 'Through the gate!',
      reason: `${last ? 'You opened the Final Gate. ' : ''}Flight time ${formatTime(S.time)} · +${S.gems} ◆ crystals`,
    });
    if (game.result) { progress.crystals += S.gems; saveProgress(); }
  }
}

const starsFor = (hull, time, par) => 1 + (hull >= 0.5 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Upgrades ---------- */
function buyGear(key) {
  const level = gearLevel(key);
  if (level >= GEAR_MAX || progress.crystals < GEAR_COST[level]) return false;
  progress.crystals -= GEAR_COST[level];
  progress.gear[key] = level + 1;
  saveProgress();
  return true;
}

function showHangar() {
  const list = $('gear-list');
  const had = document.activeElement && document.activeElement.dataset.gear;
  list.textContent = '';
  for (const key in GEAR) {
    const level = gearLevel(key);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gear';
    b.dataset.gear = key;
    b.disabled = level >= GEAR_MAX || progress.crystals < GEAR_COST[level];
    const price = level >= GEAR_MAX ? 'Full' : GEAR_COST[level] + ' ◆';
    b.innerHTML = `<b>${GEAR[key].name}</b><i>${'▮'.repeat(level)}${'▯'.repeat(GEAR_MAX - level)}</i><span>${GEAR[key].text}</span><em>${price}</em>`;
    b.setAttribute('aria-label', `${GEAR[key].name}, step ${level} of ${GEAR_MAX}, ${price}. ${GEAR[key].text}`);
    b.addEventListener('click', () => { sound.init(); if (buyGear(key)) { sound.tone(400, 0.3, 'triangle', 0.2, 900); showHangar(); } });
    list.appendChild(b);
  }
  $('wallet').textContent = `◆ ${progress.crystals} crystals`;
  showScreen('hangar');
  const again = had && list.querySelector(`[data-gear="${had}"]:not(:disabled)`);
  if (again) again.focus({ preventScroll: true });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress() {}
function onPointer(type, x, y) {
  if (type === 'down') S.pointer = { x: x + S.cam.x, y: y + S.cam.y, down: true };
  else if (type === 'move' && S.pointer) { S.pointer.x = x + S.cam.x; S.pointer.y = y + S.cam.y; }
  else if (type === 'up') S.pointer = null;
}

const hudValues = () => [
  ['Gate', `${Math.min(S.charge, S.level.quota)}/${S.level.quota}`],
  ['Hold', `${S.cargo}/${S.hold}`],
  ['Hull', Math.ceil(S.hull / S.maxHull * 100) + '%'],
  ['Time', formatTime(S.time)],
];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
// Three layers of far stars that slide at different speeds
const SKY = (() => {
  const rng = makeRandom(5);
  return [0.15, 0.3, 0.55].map((depth) => ({ depth, stars: Array.from({ length: 55 }, () => ({ x: rng() * W, y: rng() * H, s: 0.6 + rng() * 1.6 * depth * 2 })) }));
})();

function drawSky(c, time) {
  c.fillStyle = '#0a0f24';
  c.fillRect(0, 0, W, H);
  for (const [x, y, r, color] of [[220, 380, 320, 'rgba(120,60,150,.22)'], [640, 900, 360, 'rgba(30,110,140,.22)'], [300, 1350, 300, 'rgba(170,90,40,.18)']]) {
    const px = x - S.cam.x * 0.4;
    const py = y - S.cam.y * 0.4;
    const g = c.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  for (const layer of SKY) {
    c.fillStyle = `rgba(230,236,255,${0.3 + layer.depth})`;
    for (const p of layer.stars) {
      const x = ((p.x - S.cam.x * layer.depth) % W + W) % W;
      const y = ((p.y - S.cam.y * layer.depth) % H + H) % H;
      c.fillRect(x, y, p.s, p.s);
    }
  }
}

function drawGate(c, time) {
  const { x, y } = S.gate;
  const last = S.level === LEVELS[LEVELS.length - 1];
  const R = GATE_R + (last ? 8 : 0);
  if (S.open) {
    const g = c.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#7df9ff'); g.addColorStop(1, 'rgba(125,249,255,0)');
    c.fillStyle = g; circle(c, x, y, R); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) { const a = (reduceMotion ? 0 : time * 2) + i * 2.1; c.beginPath(); c.arc(x, y, 16 + i * 11, a, a + 2.2); c.stroke(); }
  }
  c.strokeStyle = '#59618c'; c.lineWidth = 11;
  circle(c, x, y, R); c.stroke();
  const parts = 16;
  const lit = Math.floor(parts * Math.min(1, S.charge / S.level.quota) + 1e-9);
  c.lineWidth = 5;
  for (let i = 0; i < parts; i++) {
    const a = -Math.PI / 2 + i / parts * Math.PI * 2;
    c.strokeStyle = i < lit ? '#7df9ff' : '#2a3054';
    c.beginPath(); c.arc(x, y, R, a + 0.05, a + Math.PI * 2 / parts - 0.05); c.stroke();
  }
  c.fillStyle = last ? '#ffd166' : '#c7cdf0';
  for (let i = 0; i < (last ? 8 : 4); i++) {
    const a = i / (last ? 8 : 4) * Math.PI * 2 + Math.PI / 4;
    circle(c, x + Math.cos(a) * (R + 10), y + Math.sin(a) * (R + 10), 5); c.fill();
  }
  c.font = 'bold 12px ' + INFO.font; c.textAlign = 'center'; c.fillStyle = '#c7cdf0';
  c.fillText(S.open ? 'FLY IN' : last ? 'FINAL GATE' : 'GATE · UNLOAD HERE', x, y + R + 28);
}

function drawRock(c, k) {
  const kind = ROCKS[k.type];
  c.save();
  c.translate(k.x, k.y);
  c.rotate(k.turn);
  c.beginPath();
  k.shape.forEach((m, i) => { const a = i / k.shape.length * Math.PI * 2; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k.r * m, Math.sin(a) * k.r * m); });
  c.closePath();
  c.fillStyle = kind.color; c.fill();
  c.save(); c.clip();
  c.fillStyle = kind.dark; circle(c, k.r * 0.45, k.r * 0.45, k.r); c.globalAlpha = 0.6; c.fill(); c.globalAlpha = 1;
  c.fillStyle = kind.dark; circle(c, -k.r * 0.3, -k.r * 0.2, k.r * 0.2); c.fill(); circle(c, k.r * 0.2, k.r * 0.35, k.r * 0.13); c.fill();
  c.restore();
  c.strokeStyle = '#0a0f24'; c.lineWidth = 2; c.stroke();
  if (k.type === 'c') {
    c.fillStyle = '#8dfff0';
    for (const [dx, dy, s] of [[-7, 4, 9], [8, -8, 7], [10, 10, 5]]) { c.beginPath(); c.moveTo(dx, dy - s); c.lineTo(dx + s * 0.55, dy); c.lineTo(dx, dy + s); c.lineTo(dx - s * 0.55, dy); c.fill(); }
  }
  if (k.type === 'i') { c.fillStyle = '#ffd9a0'; for (const [dx, dy] of [[-10, 8], [6, -12], [12, 6], [-4, -4]]) c.fillRect(dx, dy, 4, 4); }
  if (k.type === 'v') {
    c.strokeStyle = '#ffd166'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-15, -6); c.lineTo(-3, 1); c.lineTo(2, -10); c.moveTo(-3, 1); c.lineTo(4, 14); c.moveTo(-1, 3); c.lineTo(16, 2); c.stroke();
  }
  c.restore();
  if (k.hp < k.max) {
    c.fillStyle = '#0a0f24'; c.fillRect(k.x - 18, k.y - k.r - 12, 36, 6);
    c.fillStyle = '#ffd27a'; c.fillRect(k.x - 17, k.y - k.r - 11, 34 * clamp(k.hp / k.max, 0, 1), 4);
  }
}

function drawShip(c, time) {
  const s = S.ship;
  c.save();
  c.translate(s.x, s.y);
  c.rotate(s.angle);
  if (s.thrust > 0.1) {
    const len = 12 + s.thrust * 12 + (reduceMotion ? 0 : Math.sin(time * 40) * 3);
    c.fillStyle = '#ff9f45'; c.beginPath(); c.moveTo(-10, -6); c.lineTo(-10 - len, 0); c.lineTo(-10, 6); c.fill();
    c.fillStyle = '#fff1b8'; c.beginPath(); c.moveTo(-10, -3); c.lineTo(-10 - len * 0.55, 0); c.lineTo(-10, 3); c.fill();
  }
  c.fillStyle = '#c8552f'; c.fillRect(-13, -13, 13, 7); c.fillRect(-13, 6, 13, 7);
  c.fillStyle = S.hurt > 0 ? '#ff6b6b' : '#f2b441';
  c.beginPath(); c.moveTo(15, 0); c.lineTo(4, -10); c.lineTo(-10, -9); c.lineTo(-10, 9); c.lineTo(4, 10); c.closePath(); c.fill();
  c.strokeStyle = '#3a2410'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#8fe9ff'; circle(c, 2, 0, 5); c.fill();
  c.fillStyle = '#dfe3f5'; c.beginPath(); c.moveTo(13, -4); c.lineTo(21, 0); c.lineTo(13, 4); c.fill();
  c.restore();
  if (S.heat > 0.02) {
    c.fillStyle = '#0a0f24'; c.fillRect(s.x - 17, s.y + 21, 34, 6);
    c.fillStyle = S.hot || S.heat > 0.75 ? '#ff5d5d' : '#ffb45c'; c.fillRect(s.x - 16, s.y + 22, 32 * S.heat, 4);
  }
}

/** An arrow at the edge of the screen pointing at something that is out of view. */
function drawArrow(c, target, color) {
  const x = target.x - S.cam.x;
  const y = target.y - S.cam.y;
  if (x > 0 && x < W && y > 0 && y < H) return;
  const a = Math.atan2(target.y - S.ship.y, target.x - S.ship.x);
  c.save();
  c.translate(clamp(x, 22, W - 22), clamp(y, 22, H - 22));
  c.rotate(a);
  c.fillStyle = color;
  c.beginPath(); c.moveTo(13, 0); c.lineTo(-7, -9); c.lineTo(-3, 0); c.lineTo(-7, 9); c.fill();
  c.restore();
}

function drawMap(c) {
  const k = 110 / S.level.h;
  const w = S.level.w * k;
  const x0 = W - w - 10;
  c.fillStyle = 'rgba(8,12,30,.72)'; c.fillRect(x0, 10, w, 110);
  c.strokeStyle = '#59618c'; c.lineWidth = 1; c.strokeRect(x0, 10, w, 110);
  const dot = (o, color, s) => { c.fillStyle = color; c.fillRect(x0 + o.x * k - s / 2, 10 + o.y * k - s / 2, s, s); };
  S.holes.forEach((o) => dot(o, '#b388ff', 8));
  S.rocks.forEach((o) => dot(o, ROCKS[o.type].color, 3.5));
  S.drones.forEach((o) => dot(o, '#ff5d8f', 4));
  dot(S.gate, '#7df9ff', 7);
  dot(S.ship, '#ffffff', 5);
}

function drawGame(c, time) {
  drawSky(c, time);
  c.save();
  if (S.shake > 0 && !reduceMotion) c.translate(Math.sin(time * 90) * S.shake * 5, Math.cos(time * 77) * S.shake * 5);
  c.translate(-S.cam.x, -S.cam.y);
  c.strokeStyle = '#414a7a'; c.lineWidth = 3; c.setLineDash([14, 10]); c.strokeRect(1, 1, S.level.w - 2, S.level.h - 2); c.setLineDash([]);

  for (const h of S.holes) {
    const g = c.createRadialGradient(h.x, h.y, 10, h.x, h.y, 230);
    g.addColorStop(0, 'rgba(150,90,230,.55)'); g.addColorStop(1, 'rgba(150,90,230,0)');
    c.fillStyle = g; circle(c, h.x, h.y, 230); c.fill();
    c.strokeStyle = '#c9a6ff'; c.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const a = (reduceMotion ? 0 : -time * 1.6) + i * 1.57; c.beginPath(); c.arc(h.x, h.y, 36 + i * 9, a, a + 1.8); c.stroke(); }
    c.fillStyle = '#000'; circle(c, h.x, h.y, 28); c.fill();
  }
  drawGate(c, time);
  S.rocks.forEach((k) => drawRock(c, k));

  for (const m of S.mines) {
    c.strokeStyle = '#8a8fb0'; c.lineWidth = 3;
    for (let i = 0; i < 4; i++) { const a = i * 0.785; c.beginPath(); c.moveTo(m.x - Math.cos(a) * 14, m.y - Math.sin(a) * 14); c.lineTo(m.x + Math.cos(a) * 14, m.y + Math.sin(a) * 14); c.stroke(); }
    c.fillStyle = '#3b3f5c'; circle(c, m.x, m.y, 9); c.fill();
    c.fillStyle = reduceMotion || Math.sin(time * 5 + m.x) > 0 ? '#ff4d4d' : '#6b2a35'; circle(c, m.x, m.y, 4); c.fill();
  }
  for (const o of S.chunks) {
    c.fillStyle = o.gem ? '#8dfff0' : '#ffc857';
    c.beginPath(); c.moveTo(o.x, o.y - 7); c.lineTo(o.x + 6, o.y); c.lineTo(o.x, o.y + 7); c.lineTo(o.x - 6, o.y); c.closePath(); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke();
  }
  for (const e of S.drones) {
    c.fillStyle = '#ff5d8f'; c.beginPath(); c.moveTo(e.x, e.y - 14); c.lineTo(e.x + 14, e.y + 8); c.lineTo(e.x, e.y + 3); c.lineTo(e.x - 14, e.y + 8); c.fill();
    c.fillStyle = '#2b0a16'; circle(c, e.x, e.y - 1, 4); c.fill();
    if (e.hp < e.max) { c.fillStyle = '#ffd27a'; c.fillRect(e.x - 14, e.y - 22, 28 * clamp(e.hp / e.max, 0, 1), 4); }
  }
  if (S.drilling) {
    const t = S.drilling;
    const wob = reduceMotion ? 0 : Math.sin(time * 50) * 2;
    c.strokeStyle = 'rgba(255,190,90,.5)'; c.lineWidth = 7 + wob;
    c.beginPath(); c.moveTo(S.ship.x, S.ship.y); c.lineTo(t.x, t.y); c.stroke();
    c.strokeStyle = '#fff6da'; c.lineWidth = 2; c.stroke();
  }
  drawShip(c, time);
  c.restore();

  drawArrow(c, S.gate, '#7df9ff');
  if (!S.open && S.rocks.length) drawArrow(c, S.rocks.reduce((a, b) => (dist(a, S.ship) < dist(b, S.ship) ? a : b)), '#ffc857');
  drawMap(c);
  if (S.time < 6 && game.state === 'playing' && game.level === 0) {
    c.fillStyle = 'rgba(8,12,30,.8)'; roundRect(c, 60, 150, W - 120, 58, 10); c.fill();
    c.fillStyle = '#f4f1ff'; c.font = '16px ' + INFO.font; c.textAlign = 'center';
    c.fillText('Arrows / WASD fly · hold Space to drill', W / 2, 174);
    c.fillText('or hold the mouse / a finger on a rock', W / 2, 196);
  }
}

/* ---------------------------------------------------------
   Saving: unlocked level, stars and best score per level
   --------------------------------------------------------- */
const STORAGE_KEY = 'retroverse:' + INFO.id;
let progress = { unlocked: 1, levels: {}, crystals: 0, gear: {} };

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, unlocked: progress.unlocked, levels: progress.levels,
      crystals: progress.crystals, gear: progress.gear, soundOn: sound.on,
    }));
  } catch (e) { /* private mode: play without saving */ }
}

/** Reads the save and checks every value, so a damaged save can't break the game. */
function loadProgress() {
  progress = { unlocked: 1, levels: {}, crystals: 0, gear: {} };
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || data.version !== 1) return;
  const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
  progress.unlocked = Math.max(1, whole(data.unlocked, LEVELS.length));
  progress.crystals = whole(data.crystals, 1e6);
  for (const key in GEAR) if (data.gear && whole(data.gear[key], GEAR_MAX)) progress.gear[key] = whole(data.gear[key], GEAR_MAX);
  if (typeof data.soundOn === 'boolean') sound.on = data.soundOn;
  for (let n = 1; n <= LEVELS.length; n++) {
    const l = data.levels && data.levels[n];
    if (l && whole(l.stars, 3) > 0) progress.levels[n] = { stars: whole(l.stars, 3), best: whole(l.best, 1e9) };
  }
}

const totalStars = () => Object.values(progress.levels).reduce((sum, l) => sum + l.stars, 0);

/* ---------------------------------------------------------
   Screens
   game.state: menu · hangar · levels · intro · playing · paused · ending · result
   --------------------------------------------------------- */
const game = { state: 'menu', level: 0, silent: false, result: null, endTimer: 0 };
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
  const level = LEVELS[index];
  $('intro-number').textContent = `Level ${index + 1} of ${LEVELS.length}`;
  $('intro-title').textContent = level.name;
  $('intro-text').textContent = level.text;
  $('intro-stars').innerHTML = starRules(level).map((rule) => `<li>★ ${rule}</li>`).join('');
  showScreen('intro');
}

function startLevel(index) {
  game.level = index;
  const level = LEVELS[index];
  particles.length = 0;
  floaters.length = 0;
  game.result = null;
  setupLevel(level);
  $('hud-level').textContent = `${game.level + 1} · ${level.name}`;
  showScreen('playing');
  updateHud();
}

const restart = () => startLevel(game.level);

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
  if (won) {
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
  $('result-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= r.stars ? 'on' : ''}">★</span>`).join('');
  $('result-stars').setAttribute('aria-label', r.stars + ' of 3 stars');
  $('result-score').textContent = 'Score: ' + r.score;
  $('result-record').classList.toggle('hidden', !r.record);
  $('next-btn').classList.toggle('hidden', !r.won || game.level + 1 >= LEVELS.length);
  showScreen('result');
}

function goBack() {
  if (game.state === 'playing') pauseGame();
  else if (game.state === 'levels' || game.state === 'hangar') showMenu();
  else if (game.state === 'paused' || game.state === 'result') showLevels();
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
  if (S) S.pointer = null;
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
bind('hangar-btn', showHangar);
bind('hangar-back', showMenu);
bind('result-hangar', showHangar);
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

window.addEventListener('blur', () => { releaseControls(); if (S) S.pointer = null; });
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
  ctx.translate(-S.cam.x, -S.cam.y);        // sparks and words stay where they happened in space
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
