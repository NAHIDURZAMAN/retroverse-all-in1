/* =========================================================
   27 · NEBULA RUNNER: game.js
   A side-scrolling space shooter with caves and bosses.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the cave → enemies
             → the boss → ship and shots → drawing → shared shell
   ========================================================= */
'use strict';

const W = 900;
const H = 500;
const INFO = { id: 'nebula-runner', font: '"Century Gothic", Futura, "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels
   length: seconds of flight before the boss · every: seconds between groups of enemies
   cave: how far rock sticks out from the top and bottom (0 = open space)
   mix: kinds of group  – drifter, dart, turret, mine, weaver
   boss: hit points and attack patterns · hue: colour of the nebula
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Dusty Lane', text: 'Drifters float in waves. Red capsules make your guns stronger.', length: 35, every: 2.6, cave: 0, mix: { drifter: 1 }, boss: { hp: 45, attacks: ['aim'] }, hue: 285 },
  { name: 'Dart Alley', text: 'Darts line up with your ship, then race across the screen.', length: 38, every: 2.4, cave: 0, mix: { drifter: 0.6, dart: 0.4 }, boss: { hp: 60, attacks: ['fan'] }, hue: 320 },
  { name: 'The Narrows', text: 'Rock above, rock below. Touching it costs a life.', length: 40, every: 2.6, cave: 85, mix: { drifter: 0.6, dart: 0.4 }, boss: { hp: 70, attacks: ['aim', 'fan'] }, hue: 200 },
  { name: 'Gun Canyon', text: 'Turrets sit on the rock and shoot at you.', length: 42, every: 2.4, cave: 75, mix: { drifter: 0.45, turret: 0.55 }, boss: { hp: 80, attacks: ['wall'] }, hue: 20 },
  { name: 'Minefield', text: 'Mines burst into eight sparks. Shoot them from far away.', length: 44, every: 2.2, cave: 0, mix: { mine: 0.55, dart: 0.25, drifter: 0.2 }, boss: { hp: 90, attacks: ['ring'] }, hue: 160 },
  { name: 'Weaver Cloud', text: 'Weavers shoot while they swing up and down.', length: 46, every: 2.3, cave: 60, mix: { weaver: 0.6, drifter: 0.4 }, boss: { hp: 100, attacks: ['fan', 'wall'] }, hue: 260 },
  { name: 'Crystal Throat', text: 'The tightest cave of all.', length: 48, every: 2.5, cave: 118, mix: { drifter: 0.5, turret: 0.3, dart: 0.2 }, boss: { hp: 110, attacks: ['aim', 'ring'] }, hue: 185 },
  { name: 'Red Alert', text: 'No rock, no rest.', length: 50, every: 1.7, cave: 0, mix: { dart: 0.35, weaver: 0.35, mine: 0.3 }, boss: { hp: 125, attacks: ['fan', 'aim', 'ring'] }, hue: 350 },
  { name: 'The Foundry', text: 'Where the machines are built.', length: 54, every: 2, cave: 85, mix: { turret: 0.35, weaver: 0.3, dart: 0.2, mine: 0.15 }, boss: { hp: 140, attacks: ['wall', 'ring'] }, hue: 35 },
  { name: 'Heart of the Nebula', text: 'The last delivery. The biggest machine of them all is waiting for it.', length: 60, every: 1.8, cave: 70, mix: { drifter: 0.2, dart: 0.2, turret: 0.2, weaver: 0.25, mine: 0.15 }, boss: { hp: 190, attacks: ['fan', 'wall', 'ring', 'aim'] }, hue: 300 },
];
const EXTRA = null;
const starRules = () => ['Destroy the boss', 'Never lose a life', 'Shoot at least 60% of the enemies'];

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
   The cave. The rock is a smooth curve made of three sine waves.
   Because it is a formula, any point can be asked for at any time.
   --------------------------------------------------------- */
const SCROLL = 130;                 // px per second
const SHIP_SPEED = 300;
let S = null;

function rock(x, side) {
  const { cave } = S.level;
  if (!cave) return 0;
  // The cave opens slowly at the start and again for the boss fight
  const start = clamp((x - W * 0.9) / 500, 0, 1);
  const end = clamp((S.level.length * SCROLL + W * 0.3 - x) / 400, 0, 1);
  const wave = Math.sin(x / 170 + side * 2.1) * 0.5 + Math.sin(x / 71 + side) * 0.25 + Math.sin(x / 390 + side * 4) * 0.45;
  return Math.max(0, cave * (0.75 + wave * 0.55)) * start * end;
}
const roofAt = (screenX) => rock(S.scroll + screenX, 1);
const floorAt = (screenX) => H - rock(S.scroll + screenX, 2);

/* ---------------------------------------------------------
   Enemies
   --------------------------------------------------------- */
const KINDS = {
  drifter: { hp: 1, r: 15, points: 20 },
  dart: { hp: 1, r: 13, points: 30 },
  turret: { hp: 2, r: 20, points: 50 },
  mine: { hp: 3, r: 18, points: 40 },
  weaver: { hp: 2, r: 16, points: 40 },
};

function pickWeighted(weights) {
  let r = random() * Object.values(weights).reduce((a, b) => a + b, 0);
  for (const name in weights) {
    r -= weights[name];
    if (r < 0) return name;
  }
  return Object.keys(weights)[0];
}

function addEnemy(kind, x, y, more = {}) {
  S.enemies.push({ kind, x, y, baseY: y, hp: KINDS[kind].hp, time: 0, cool: rand(0.6, 1.6), flash: 0, ...more });
  S.seen++;
}

function addGroup() {
  const kind = pickWeighted(S.level.mix);
  const x = W + 40;
  const top = roofAt(x) + 55;
  const bottom = floorAt(x) - 55;
  const y = rand(top, Math.max(top + 1, bottom));
  if (kind === 'drifter') {
    const swing = Math.min(40, (bottom - top) / 4 + 8);
    for (let i = 0; i < 5; i++) addEnemy('drifter', x + i * 46, clamp(y, top + swing / 2, Math.max(top + swing / 2, bottom - swing / 2)), { phase: i * 0.5, swing });
  } else if (kind === 'dart') {
    for (let i = 0; i < 3; i++) addEnemy('dart', x + i * 70, y, { wait: 0.9 + i * 0.35 });
  } else if (kind === 'turret') {
    const up = random() < 0.5 && S.level.cave;
    for (let i = 0; i < 2; i++) addEnemy('turret', x + i * 130, 0, { up });
  } else if (kind === 'mine') {
    addEnemy('mine', x, y);
    if (random() < 0.5) addEnemy('mine', x + 150, clamp(H - y, top, Math.max(top, bottom)));
  } else {
    addEnemy('weaver', x, (top + bottom) / 2, { swing: (bottom - top) / 2 });
    addEnemy('weaver', x + 90, (top + bottom) / 2, { swing: (bottom - top) / 2, phase: 1.5 });
  }
}

function shootAtShip(x, y, speed, turn = 0) {
  const a = Math.atan2(S.y - y, S.x - x) + turn;
  S.sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed });
}

function ring(x, y, count, speed) {
  const start = rand(0, 6.28);
  for (let i = 0; i < count; i++) {
    const a = start + i * Math.PI * 2 / count;
    S.sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed });
  }
}

function moveEnemy(e, dt) {
  e.time += dt;
  e.flash -= dt;
  if (e.kind === 'drifter') {
    e.x -= 165 * dt;
    e.y = e.baseY + Math.sin(e.time * 2.4 + e.phase) * e.swing;
  } else if (e.kind === 'dart') {
    // Slide in, take aim, then race straight ahead
    if (e.x > W - 60 && e.wait > 0) e.x -= 120 * dt;
    else if (e.wait > 0) {
      e.wait -= dt;
      e.y = clamp(e.y + clamp(S.y - e.y, -110 * dt, 110 * dt), roofAt(e.x) + 20, floorAt(e.x) - 20);
    } else e.x -= 520 * dt;
  } else if (e.kind === 'turret') {
    e.x -= SCROLL * dt;
    e.y = e.up ? roofAt(e.x) + 12 : floorAt(e.x) - 12;
    e.cool -= dt;
    if (e.cool <= 0 && e.x < W - 20 && e.x > S.x + 90) { e.cool = 1.9; shootAtShip(e.x, e.y, 200); }
  } else if (e.kind === 'mine') {
    e.x -= 100 * dt;
    if (Math.hypot(e.x - S.x, e.y - S.y) < 110) e.hp = 0;
  } else {
    e.x -= 105 * dt;
    e.y = e.baseY + Math.sin(e.time * 1.7 + (e.phase || 0)) * e.swing * 0.8;
    e.cool -= dt;
    if (e.cool <= 0 && e.x < W - 20 && e.x > S.x + 90) { e.cool = 1.7; S.sparks.push({ x: e.x - 14, y: e.y, vx: -260, vy: 0 }); }
  }
}

function killEnemy(e) {
  e.dead = true;
  S.kills++;
  S.score += KINDS[e.kind].points;
  burst(e.x, e.y, '#ffd166', 14, 190);
  sound.noise(0.18, 0.28, 1500);
  if (e.kind === 'mine') ring(e.x, e.y, 8, 165);
  if (S.kills % 8 === 0) S.capsules.push({ x: e.x, y: e.y, kind: S.capsuleCount++ % 3 === 2 ? 'shield' : 'power' });
}

/* ---------------------------------------------------------
   The boss: slides in, moves up and down, and takes turns
   between the attacks of its level
   --------------------------------------------------------- */
function startBoss() {
  const { hp } = S.level.boss;
  S.boss = { x: W + 110, y: H / 2, hp, max: hp, time: 0, attack: 0, cool: 2, flash: 0, r: 46 + hp / 9 };
  sound.tone(80, 0.9, 'sawtooth', 0.2, 50);
}

function moveBoss(b, dt) {
  b.time += dt;
  b.flash -= dt;
  b.x = Math.max(W - 130, b.x - 130 * dt);
  b.y = H / 2 + Math.sin(b.time * 0.9) * 130;
  b.cool -= dt;
  if (b.cool > 0 || b.x > W - 125) return;
  const kind = S.level.boss.attacks[b.attack++ % S.level.boss.attacks.length];
  const angry = b.hp < b.max * 0.4 ? 0.75 : 1;                     // faster when badly hurt
  const nose = b.x - b.r * 0.8;
  if (kind === 'aim') { for (const t of [-0.12, 0, 0.12]) shootAtShip(nose, b.y, 270, t); b.cool = 1.1 * angry; }
  if (kind === 'fan') { for (let i = -3; i <= 3; i++) S.sparks.push({ x: nose, y: b.y, vx: -210 * Math.cos(i * 0.24), vy: 210 * Math.sin(i * 0.24) }); b.cool = 1.6 * angry; }
  if (kind === 'ring') { ring(b.x, b.y, 14, 170); b.cool = 1.8 * angry; }
  if (kind === 'wall') {
    // A wall of sparks with one gap wide enough for the ship
    const gap = rand(90, H - 90);
    for (let y = 20; y < H; y += 34) if (Math.abs(y - gap) > 62) S.sparks.push({ x: W - 20, y, vx: -190, vy: 0 });
    b.cool = 2.1 * angry;
  }
  sound.tone(180, 0.2, 'sawtooth', 0.08, 90);
}

/* ---------------------------------------------------------
   Ship and shots
   --------------------------------------------------------- */
function setupLevel(level) {
  S = {
    level, scroll: 0, time: 0, x: 130, y: H / 2, tilt: 0, lives: 3, shield: 0, safe: 1.5, power: 1, bombs: 2, cool: 0, pulse: 0,
    enemies: [], shots: [], sparks: [], capsules: [], boss: null, next: 1.5, seen: 0, kills: 0, capsuleCount: 0, score: 0,
    aim: null, dragging: false, grab: null,
  };
}

function fire() {
  if (S.cool > 0) return;
  S.cool = 0.16;
  const add = (dy, vy) => S.shots.push({ x: S.x + 24, y: S.y + dy, vy });
  if (S.power % 2 === 1) add(0, 0);
  if (S.power >= 2) { add(-8, 0); add(8, 0); }
  if (S.power >= 4) { add(-12, -110); add(12, 110); }
  sound.tone(640, 0.06, 'square', 0.05, 330);
}

/** A pulse bomb clears every spark and hurts everything on the screen. */
function pulseBomb() {
  if (S.bombs <= 0) return;
  S.bombs--;
  S.pulse = 0.5;
  S.sparks = [];
  for (const e of S.enemies) if (e.x < W + 10) { e.hp -= 4; e.bombed = true; }
  if (S.boss) S.boss.hp -= 14;
  sound.noise(0.8, 0.6, 500);
}

function loseLife() {
  if (S.safe > 0 || game.state !== 'playing') return;
  if (S.shield > 0) {
    S.shield--;
    S.safe = 1.2;
    sound.tone(300, 0.25, 'triangle', 0.25, 150);
    return;
  }
  S.lives--;
  S.power = Math.max(1, S.power - 1);
  S.safe = 2.4;
  burst(S.x, S.y, '#2ec4b6', 26, 240);
  sound.noise(0.5, 0.5, 700);
  if (S.lives <= 0) endLevel({ stars: 0, score: S.score, title: 'Ship lost', reason: S.boss ? 'The boss is still there' : `${Math.floor(S.time / S.level.length * 100)}% of the way to the boss` });
}

function moveShip(dt) {
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (dx || dy) S.aim = null;
  let step = SHIP_SPEED * dt;
  if (S.aim) {
    dx = S.aim.x - S.x;
    dy = S.aim.y - S.y;
    step = Math.min(step * 1.3, Math.hypot(dx, dy));
  }
  const length = Math.hypot(dx, dy);
  if (length > 0.01) { S.x += dx / length * step; S.y += dy / length * step; }
  S.tilt = lerp(S.tilt, length > 0.01 ? dy / length : 0, Math.min(1, dt * 9));
  S.x = clamp(S.x, 30, W * 0.7);
  S.y = clamp(S.y, 16, H - 16);
  // Rock: the ship is pushed out of it, and it hurts
  const roof = roofAt(S.x) + 12;
  const ground = floorAt(S.x) - 12;
  if (S.y < roof || S.y > ground) { S.y = clamp(S.y, roof, ground); loseLife(); }
}

const starsFor = (lives, kills, seen) => 1 + (lives === 3 ? 1 : 0) + (kills >= seen * 0.6 ? 1 : 0);

function updateGame(dt) {
  S.time += dt;
  S.scroll += SCROLL * dt;
  S.safe -= dt;
  S.cool -= dt;
  S.pulse -= dt;
  moveShip(dt);
  if (keys.fire || S.dragging) fire();

  if (S.time < S.level.length) {
    S.next -= dt;
    if (S.next <= 0) { addGroup(); S.next = S.level.every * rand(0.8, 1.2); }
  } else if (!S.boss && S.enemies.length === 0) startBoss();
  if (S.boss) moveBoss(S.boss, dt);

  for (const e of S.enemies) moveEnemy(e, dt);
  for (const s of S.shots) {
    s.x += 720 * dt;
    s.y += s.vy * dt;
    if (s.y < roofAt(s.x) || s.y > floorAt(s.x)) { s.dead = true; continue; }
    const e = S.enemies.find((o) => o.hp > 0 && o.x < W + 10 && Math.hypot(o.x - s.x, o.y - s.y) < KINDS[o.kind].r + 7);
    if (e) { e.hp--; e.flash = 0.08; s.dead = true; }
    else if (S.boss && S.boss.x < W - 100 && Math.hypot(S.boss.x - s.x, S.boss.y - s.y) < S.boss.r) { S.boss.hp--; S.boss.flash = 0.06; s.dead = true; S.score += 5; }
  }
  for (const e of S.enemies) {
    if (e.hp <= 0) killEnemy(e);
    else if (Math.hypot(e.x - S.x, e.y - S.y) < KINDS[e.kind].r + 11 && S.safe <= 0) { killEnemy(e); loseLife(); }
  }
  for (const p of S.sparks) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (Math.hypot(p.x - S.x, p.y - S.y) < 14 && S.safe <= 0) { p.dead = true; loseLife(); }
  }
  for (const k of S.capsules) {
    k.x -= 70 * dt;
    k.y = clamp(k.y, roofAt(k.x) + 24, floorAt(k.x) - 24);
    if (Math.hypot(k.x - S.x, k.y - S.y) < 32) {
      k.dead = true;
      S.score += 50;
      if (k.kind === 'shield') S.shield = Math.min(2, S.shield + 1); else S.power = Math.min(5, S.power + 1);
      floatText(k.kind === 'shield' ? 'Shield!' : 'Power up!', S.x + 20, S.y - 28, '#ffd166');
      sound.tone(520, 0.25, 'triangle', 0.22, 1040);
    }
  }
  if (S.boss && Math.hypot(S.boss.x - S.x, S.boss.y - S.y) < S.boss.r + 8) loseLife();
  S.enemies = S.enemies.filter((e) => !e.dead && e.x > -40);
  S.shots = S.shots.filter((s) => !s.dead && s.x < W + 10);
  S.sparks = S.sparks.filter((p) => !p.dead && p.x > -20 && p.x < W + 60 && p.y > -20 && p.y < H + 20);
  S.capsules = S.capsules.filter((k) => !k.dead && k.x > -30);

  if (game.state === 'playing' && S.boss && S.boss.hp <= 0) {
    for (let i = 0; i < 5; i++) burst(S.boss.x + (i - 2) * 25, S.boss.y + (i % 2) * 30, ['#ff7e5f', '#ffd166', '#2ec4b6'][i % 3], 24, 280, 5);
    sound.noise(1, 0.7, 500);
    S.score += 500 + S.lives * 100;
    const share = Math.round(S.kills / Math.max(1, S.seen) * 100);
    S.boss.dead = true;
    endLevel({ stars: starsFor(S.lives, S.kills, S.seen), score: S.score, title: 'Delivered!', reason: `${share}% of the enemies shot down` });
  }
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key !== 'b') return false;
  pulseBomb();
  return true;
}
function onPress(action) {
  if (action === 'fire') fire();
  if (action === 'bomb') pulseBomb();
}
function onPointer(type, x, y, kind) {
  if (type === 'down') { S.dragging = true; S.grab = { x: S.x - x, y: S.y - y }; }
  if (type === 'up') { S.dragging = false; if (kind !== 'mouse') S.aim = null; return; }
  if (kind === 'mouse') S.aim = { x, y };
  else if (S.dragging) S.aim = { x: x + S.grab.x, y: y + S.grab.y };
}

const hudValues = () => [['Score', S.score], ['Power', S.power], ['Bombs', '✹'.repeat(S.bombs) || '–'], ['Lives', '●'.repeat(Math.max(0, S.lives)) + '○'.repeat(S.shield)]];

/* ---------------------------------------------------------
   Drawing: flat poster shapes, far layers move slower (parallax)
   --------------------------------------------------------- */
function poly(c, color, points) {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y]) => c.lineTo(x, y));
  c.fill();
}

function drawLayer(c, color, base, height, speed, wave) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x <= W + 15; x += 15) {
    const wx = (x + S.scroll * speed) / wave;
    c.lineTo(x, base + Math.sin(wx) * height + Math.sin(wx * 2.7) * height * 0.35);
  }
  c.lineTo(W, H);
  c.fill();
}

function drawRock(c, side) {
  const hue = S.level.hue;
  for (const [grow, color] of [[0, `hsl(${hue}, 45%, 34%)`], [-12, `hsl(${hue}, 50%, 14%)`]]) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, side === 1 ? 0 : H);
    for (let x = 0; x <= W + 10; x += 10) {
      const h = Math.max(0, rock(S.scroll + x, side) + grow);
      c.lineTo(x, side === 1 ? h : H - h);
    }
    c.lineTo(W, side === 1 ? 0 : H);
    c.fill();
  }
}

function drawEnemy(c, e, time) {
  const white = e.flash > 0 ? '#ffffff' : null;
  c.save();
  c.translate(e.x, e.y);
  if (e.kind === 'drifter') {
    c.fillStyle = white || '#ff7e5f'; circle(c, 0, 0, 14); c.fill();
    c.fillStyle = '#5a1238'; c.fillRect(-16, -3, 32, 6);
    c.fillStyle = '#ffd166'; circle(c, -5, 0, 5); c.fill();
  } else if (e.kind === 'dart') {
    poly(c, white || '#ffd166', [[-22, 0], [12, -11], [5, 0], [12, 11]]);
    if (e.wait <= 0) poly(c, '#ff7e5f', [[8, -5], [30, 0], [8, 5]]);
  } else if (e.kind === 'turret') {
    if (e.up) c.scale(1, -1);
    c.fillStyle = white || '#b9a5d6'; c.beginPath(); c.arc(0, 4, 16, Math.PI, 0); c.fill();
    c.fillStyle = '#4a3370'; c.fillRect(-20, 3, 40, 13);
    c.save(); c.rotate(Math.atan2((S.y - e.y) * (e.up ? -1 : 1), S.x - e.x)); c.fillRect(8, -3, 17, 6); c.restore();
  } else if (e.kind === 'mine') {
    c.rotate(reduceMotion ? 0 : time);
    for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 4); c.fillStyle = '#7b2d5b'; c.fillRect(-22, -3, 44, 6); }
    c.fillStyle = white || '#e0457b'; circle(c, 0, 0, 14); c.fill();
    c.fillStyle = Math.floor(time * 4) % 2 ? '#fff' : '#ffd166'; circle(c, 0, 0, 5); c.fill();
  } else {
    poly(c, white || '#2ec4b6', [[-18, 0], [0, -16], [16, -8], [8, 0], [16, 8], [0, 16]]);
    c.fillStyle = '#0c4a47'; circle(c, -3, 0, 6); c.fill();
  }
  c.restore();
}

function drawBoss(c, b, time) {
  const r = b.r;
  c.save();
  c.translate(b.x, b.y);
  const white = b.flash > 0;
  c.save();
  c.rotate(reduceMotion ? 0 : b.time * 0.7);
  for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); poly(c, '#5a1238', [[r * 0.8, -r * 0.22], [r * 1.18, 0], [r * 0.8, r * 0.22]]); }
  c.restore();
  c.fillStyle = white ? '#fff' : '#ff7e5f'; circle(c, 0, 0, r * 0.88); c.fill();
  c.fillStyle = '#7a1f4f'; circle(c, 0, 0, r * 0.62); c.fill();
  const look = Math.atan2(S.y - b.y, S.x - b.x);
  c.fillStyle = '#ffe9dc'; circle(c, Math.cos(look) * r * 0.12, Math.sin(look) * r * 0.12, r * 0.4); c.fill();
  c.fillStyle = b.hp < b.max * 0.4 ? '#e0204f' : '#24103a'; circle(c, Math.cos(look) * r * 0.26, Math.sin(look) * r * 0.26, r * 0.18); c.fill();
  c.restore();
  c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(W / 2 - 160, 14, 320, 10);
  c.fillStyle = '#ff7e5f'; c.fillRect(W / 2 - 160, 14, 320 * clamp(b.hp / b.max, 0, 1), 10);
}

function drawShip(c, time) {
  c.save();
  c.translate(S.x, S.y);
  c.rotate(S.tilt * 0.22);
  const flame = reduceMotion ? 14 : 12 + Math.sin(time * 50) * 5;
  poly(c, '#ffd166', [[-18, -5], [-18 - flame, 0], [-18, 5]]);
  poly(c, '#1a8f85', [[-14, -4], [-24, -17], [-4, -6]]);
  poly(c, '#1a8f85', [[-14, 4], [-24, 17], [-4, 6]]);
  poly(c, '#ffe9dc', [[26, 0], [4, -10], [-18, -7], [-18, 7], [4, 10]]);
  poly(c, '#2ec4b6', [[13, -2], [3, -7], [-5, -5], [-3, 0]]);
  c.fillStyle = '#ff7e5f'; c.fillRect(-14, 1, 20, 4);
  if (S.shield > 0) { c.strokeStyle = `rgba(120,240,230,${0.4 + S.shield * 0.25})`; c.lineWidth = 3; circle(c, 0, 0, 30); c.stroke(); }
  c.restore();
}

function drawGame(c, time) {
  const hue = S.level.hue;
  const g = c.createLinearGradient(0, 0, W * 0.3, H);
  g.addColorStop(0, `hsl(${hue}, 60%, 9%)`); g.addColorStop(1, `hsl(${(hue + 40) % 360}, 55%, 24%)`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffe9dc';
  for (let i = 0; i < 60; i++) {
    const depth = 0.1 + (i % 4) * 0.08;
    const x = W - ((i * i * 67 + i * 131 + S.scroll * depth) % (W + 10));
    c.globalAlpha = 0.35 + (i % 4) * 0.2;
    c.fillRect(x, (i * i * 41 + i * 89) % H, 1 + i % 3, 1 + i % 3);
  }
  c.globalAlpha = 1;
  const px = W + 100 - (S.scroll * 0.12) % (W + 400);
  c.fillStyle = `hsl(${(hue + 60) % 360}, 60%, 55%)`; circle(c, px, 130, 58); c.fill();
  c.fillStyle = `hsl(${(hue + 60) % 360}, 60%, 42%)`; c.beginPath(); c.arc(px, 130, 58, 0.3, 2.6); c.fill();
  c.strokeStyle = '#ffd166'; c.lineWidth = 5; c.beginPath(); c.ellipse(px, 130, 92, 17, -0.25, 0.25, 2.95); c.stroke();
  drawLayer(c, `hsla(${hue}, 60%, 40%, .28)`, 330, 50, 0.25, 160);
  drawLayer(c, `hsla(${(hue + 25) % 360}, 60%, 32%, .4)`, 410, 35, 0.5, 110);
  if (S.level.cave) { drawRock(c, 1); drawRock(c, 2); }

  for (const k of S.capsules) {
    c.fillStyle = k.kind === 'shield' ? '#2ec4b6' : '#e0204f';
    roundRect(c, k.x - 15, k.y - 11, 30, 22, 11); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center';
    c.fillText(k.kind === 'shield' ? 'S' : 'P', k.x, k.y + 5);
  }
  for (const e of S.enemies) drawEnemy(c, e, time);
  if (S.boss && !S.boss.dead) drawBoss(c, S.boss, time);
  c.fillStyle = '#c8fff8';
  for (const s of S.shots) c.fillRect(s.x - 10, s.y - 2, 20, 4);
  for (const p of S.sparks) {
    c.fillStyle = '#ff4d6d'; circle(c, p.x, p.y, 7); c.fill();
    c.fillStyle = '#fff'; circle(c, p.x, p.y, 3.5); c.fill();
  }
  if (S.safe <= 0 || Math.floor(S.safe * 10) % 2 === 0) drawShip(c, time);
  if (S.pulse > 0) {
    c.strokeStyle = `rgba(200,255,248,${S.pulse * 2})`; c.lineWidth = 14;
    circle(c, S.x, S.y, (0.5 - S.pulse) * 1700); c.stroke();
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
