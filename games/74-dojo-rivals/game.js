/* =========================================================
   74 · DOJO RIVALS: game.js
   A one-on-one fighting game: ten rivals, or two players on
   one keyboard. Plain JavaScript and canvas, no libraries.

   Sections: fighters and levels → helpers and sound → moves
             → the fight → computer opponent → drawing
             → shared shell → input
   ========================================================= */
'use strict';

const W = 640;
const H = 420;
const INFO = { id: 'dojo-rivals', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Fighters and levels. Every level is one rival.
   special: wave (flying ring) · rush (dash) · rise (uppercut) · quake (ground ripple)
   ai: react (s) · guard, aggr, punish, combo, anti (chances 0–1) · think (s) · power (damage ×)
   --------------------------------------------------------- */
const HERO = { name: 'Kestrel', gi: '#2f6db5', trim: '#ffd166', skin: '#c98d63', hair: '#2b1d14', special: 'wave' };
const SECOND = { name: 'Marlow', gi: '#b5432f', trim: '#f4efe2', skin: '#e3b08a', hair: '#5a3a22', special: 'rush' };

const temper = (react, guard, aggr, punish, combo, anti, special, think, power) => ({ react, guard, aggr, punish, combo, anti, special, think, power });

const LEVELS = [
  { name: 'Tansy Reed', text: 'A first lesson. Tansy is slow to answer: walk in and punch.', place: 'garden', gi: '#6a9a4f', trim: '#f4efe2', skin: '#e3b08a', hair: '#7a4a22', special: 'wave', ai: temper(0.45, 0.08, 0.25, 0.05, 0.05, 0.05, 0.02, 0.55, 0.55) },
  { name: 'Bram Okoro', text: 'Bram likes to rush. Hold guard, then answer.', place: 'yard', gi: '#c77b2a', trim: '#2b2b2b', skin: '#8a5a3b', hair: '#111111', special: 'rush', ai: temper(0.4, 0.18, 0.4, 0.12, 0.12, 0.1, 0.12, 0.48, 0.65) },
  { name: 'Juniper Vale', text: 'Rings fly across the floor. Jump over them or guard.', place: 'bridge', gi: '#3f8f8a', trim: '#ffe3a3', skin: '#d9a47c', hair: '#c9552e', special: 'wave', ai: temper(0.36, 0.26, 0.45, 0.2, 0.2, 0.18, 0.3, 0.44, 0.72) },
  { name: 'Old Moss', text: 'Moss strikes the ground and it ripples. Be in the air.', place: 'cave', gi: '#66705a', trim: '#b9d67a', skin: '#c99a74', hair: '#d8d8d0', special: 'quake', ai: temper(0.33, 0.36, 0.42, 0.28, 0.25, 0.22, 0.3, 0.42, 0.8) },
  { name: 'Sable Quill', text: 'Never jump carelessly: Sable meets you with a rising strike.', place: 'roof', gi: '#3d3552', trim: '#c9a7ff', skin: '#b97e58', hair: '#1c1426', special: 'rise', ai: temper(0.3, 0.42, 0.5, 0.35, 0.32, 0.6, 0.25, 0.38, 0.85) },
  { name: 'Flint Hadder', text: 'Heavy pressure. A guard that takes too much will break.', place: 'yard', gi: '#8d2f3a', trim: '#f2c14e', skin: '#e0ac86', hair: '#3b2a1e', special: 'rush', ai: temper(0.27, 0.44, 0.65, 0.4, 0.45, 0.3, 0.28, 0.33, 0.9) },
  { name: 'Wren Lisle', text: 'Quick hands. Wren punishes every missed kick.', place: 'garden', gi: '#d46a8c', trim: '#2f2440', skin: '#f0c4a0', hair: '#2a1a12', special: 'wave', ai: temper(0.23, 0.52, 0.62, 0.6, 0.5, 0.4, 0.32, 0.3, 0.92) },
  { name: 'Ines Cobalt', text: 'Patient and sharp. Wear down her guard with kicks.', place: 'bridge', gi: '#24508f', trim: '#9fe0ff', skin: '#a86f4a', hair: '#0f0f18', special: 'rise', ai: temper(0.2, 0.64, 0.55, 0.65, 0.55, 0.6, 0.35, 0.28, 0.95) },
  { name: 'Prue Granite', text: 'The wall of the valley. Break her guard or wait for a gap.', place: 'cave', gi: '#4b4b55', trim: '#ff9f45', skin: '#d7a07a', hair: '#7d2f1f', special: 'quake', ai: temper(0.18, 0.72, 0.6, 0.7, 0.6, 0.55, 0.38, 0.26, 1) },
  { name: 'Master Ember', text: 'The keeper of the dojo. Everything you have learned, at once.', place: 'roof', gi: '#1f1f24', trim: '#ff5a36', skin: '#c58a62', hair: '#eeeeee', special: 'wave', ai: temper(0.16, 0.74, 0.7, 0.75, 0.65, 0.65, 0.42, 0.23, 1.05) },
];
const EXTRA = { name: 'Two players', score: false, level: { name: 'Two players', place: 'garden', ...SECOND } };
const starRules = () => ['Win the match (first to 2 rounds)', 'Do not lose a single round', 'End the last round with half your health or more'];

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
   Moves: seconds of wind-up (start), hitting (active) and
   recovering (rec), reach in pixels, damage, stun and how much
   the move wears down a guard
   --------------------------------------------------------- */
const MOVES = {
  punch: { start: 0.09, active: 0.08, rec: 0.16, reach: 74, dmg: 6, stun: 0.3, push: 22, guard: 9 },
  kick: { start: 0.2, active: 0.1, rec: 0.28, reach: 96, dmg: 11, stun: 0.4, push: 170, guard: 28 },
  sweep: { start: 0.22, active: 0.1, rec: 0.38, reach: 92, dmg: 8, stun: 0.4, push: 110, guard: 18, down: true },
  air: { start: 0.07, active: 0.35, rec: 0.05, reach: 74, dmg: 10, stun: 0.4, push: 140, guard: 22 },
  wave: { start: 0.3, active: 0.05, rec: 0.36, reach: 0, dmg: 13, stun: 0.45, push: 150, guard: 24 },
  quake: { start: 0.34, active: 0.05, rec: 0.38, reach: 0, dmg: 12, stun: 0.4, push: 120, guard: 24, down: true },
  rush: { start: 0.22, active: 0.3, rec: 0.34, reach: 66, dmg: 15, stun: 0.45, push: 210, guard: 34 },
  rise: { start: 0.07, active: 0.22, rec: 0.42, reach: 66, dmg: 16, stun: 0.4, push: 120, guard: 34, down: true },
};
const SPECIAL_NAMES = { wave: 'Ring Palm', rush: 'Comet Step', rise: 'Rising Crane', quake: 'Root Ripple' };
const FLOOR = 372;
const WALL = 34;
const COST = 50;                  // energy for a special move
const ROUND_TIME = 60;
const ROUND = { intro: 1.3, over: 1.8 };

let S = null;

const noControls = () => ({ left: false, right: false, down: false, jump: false, punch: false, kick: false, special: false });

function makeFighter(look, side, power) {
  return {
    look, side, power, wins: 0, ctl: noControls(), x: 0, y: 0, vx: 0, vy: 0, face: 1, hp: 100, energy: 0, guard: 100,
    state: 'idle', t: 0, move: null, hit: false, stun: 0, safe: 0, chain: 0, chainT: 0, moveId: 0, buffer: null, bufferT: 0, walk: 0, flash: 0,
  };
}

function setupLevel(level) {
  const two = level === EXTRA.level;
  const rival = makeFighter(two ? SECOND : level, 1, two ? 1 : level.ai.power);
  if (!two) rival.look = level;
  S = { level, two, f: [makeFighter(HERO, 0, 1), rival], round: 0, shots: [], score: 0, brain: two ? null : makeBrain(level.ai), shake: 0, place: level.place };
  newRound();
}

function newRound() {
  S.round++;
  S.f.forEach((f, i) => {
    Object.assign(f, { x: i ? W - 190 : 190, y: 0, vx: 0, vy: 0, face: i ? -1 : 1, hp: 100, guard: 100, state: 'idle', t: 0, move: null, stun: 0, safe: 0, chain: 0, chainT: 0, buffer: null, flash: 0, ctl: noControls() });
  });
  S.shots = [];
  S.phase = 'intro';
  S.timer = ROUND.intro;
  S.clock = ROUND_TIME;
  S.banner = 'Round ' + S.round;
  if (S.brain) resetBrain(S.brain);
}

/* ---------------------------------------------------------
   The fight
   --------------------------------------------------------- */
const free = (f) => f.state === 'idle' || f.state === 'walk' || f.state === 'guard';
const grounded = (f) => f.y <= 0;

function startMove(f, name) {
  f.state = 'attack';
  f.move = name;
  f.t = 0;
  f.hit = false;
  f.moveId++;
  if (grounded(f)) f.vx = 0;
  if (MOVES[name].reach === 0 || name === 'rush' || name === 'rise') sound.tone(260, 0.3, 'sawtooth', 0.1, 620);
  else sound.noise(0.08, 0.1, 2400);
}

/** Turns the pressed buttons into a move, if the fighter is able to do one now. */
function useButtons(f) {
  const c = f.ctl;
  const pressed = c.special ? 'special' : c.kick ? 'kick' : c.punch ? 'punch' : c.jump ? 'jump' : null;
  if (pressed) { f.buffer = pressed; f.bufferT = 0.16; }
  c.punch = c.kick = c.special = c.jump = false;
  const b = f.buffer;
  if (!b) return;
  // A punch that lands can be followed at once by another attack: the combo
  const cancel = f.state === 'attack' && f.move === 'punch' && f.hit && f.chain < 3 && f.t > MOVES.punch.start + MOVES.punch.active && b !== 'jump';
  if (f.state === 'jump') {
    if (b === 'punch' || b === 'kick') { if (!f.airUsed) { f.airUsed = true; startMove(f, 'air'); } f.buffer = null; }
    return;
  }
  if (!free(f) && !cancel) return;
  if (b === 'special') {
    if (f.energy < COST) { f.buffer = null; return; }
    f.energy -= COST;
    startMove(f, f.look.special);
    floatText(SPECIAL_NAMES[f.look.special], clamp(f.x, 80, W - 80), FLOOR - 175, f.look.trim);
  } else if (b === 'jump') {
    f.state = 'jump';
    f.airUsed = false;
    f.vy = 600;
    f.vx = ((c.right ? 1 : 0) - (c.left ? 1 : 0)) * 230;
    sound.tone(300, 0.12, 'sine', 0.08, 520);
  } else {
    startMove(f, b === 'kick' && c.down ? 'sweep' : b);
  }
  f.buffer = null;
}

function updateFighter(f, o, dt) {
  f.bufferT -= dt;
  if (f.bufferT <= 0) f.buffer = null;
  f.safe = Math.max(0, f.safe - dt);
  f.flash = Math.max(0, f.flash - dt * 5);
  f.chainT -= dt;
  if (f.chainT <= 0) f.chain = 0;
  if (f.state !== 'guard') f.guard = Math.min(100, f.guard + 20 * dt);
  f.energy = Math.min(100, f.energy + 3 * dt);
  if (free(f) || f.state === 'jump') { if (grounded(f)) f.face = o.x >= f.x ? 1 : -1; }
  useButtons(f);
  const c = f.ctl;

  if (free(f)) {
    const dir = (c.right ? 1 : 0) - (c.left ? 1 : 0);
    if (c.down) { f.state = 'guard'; f.vx = 0; }
    else if (dir) { f.state = 'walk'; f.vx = dir * (dir === f.face ? 170 : 140); f.walk += dt * 9 * dir * f.face; }
    else { f.state = 'idle'; f.vx = 0; }
  } else if (f.state === 'attack') {
    const m = MOVES[f.move];
    f.t += dt;
    const active = f.t >= m.start && f.t < m.start + m.active;
    if (f.move === 'rush') f.vx = active && !f.hit ? f.face * 460 : 0;
    if (f.move === 'rise' && active && f.t - dt < m.start) { f.vy = 430; f.vx = f.face * 70; }
    if (active && m.reach === 0 && !f.hit) {
      f.hit = true;
      S.shots.push({ kind: f.move, owner: f.side, x: f.x + f.face * 40, dir: f.face, life: 3 });
    } else if (active && !f.hit) strike(f, o, m);
    if (f.t >= m.start + m.active + m.rec && grounded(f)) { f.state = 'idle'; f.move = null; }
    else if (f.move === 'air' && grounded(f) && f.t > 0.1) { f.state = 'idle'; f.move = null; }
  } else if (f.state === 'hurt' || f.state === 'dazed') {
    f.stun -= dt;
    f.vx *= Math.pow(0.02, dt);
    if (f.stun <= 0 && grounded(f)) f.state = 'idle';
  } else if (f.state === 'down') {
    f.stun -= dt;
    f.vx *= Math.pow(0.05, dt);
    if (f.stun <= 0 && grounded(f)) { f.state = 'idle'; f.safe = 0.5; }
  } else if (f.state === 'ko' || f.state === 'win') {
    f.vx *= Math.pow(0.05, dt);
  }

  if (f.y > 0 || f.vy > 0) {
    f.vy -= 1750 * dt;
    f.y += f.vy * dt;
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      if (f.state === 'jump') { f.state = 'idle'; f.vx = 0; }
    }
  }
  f.x = clamp(f.x + f.vx * dt, WALL, W - WALL);
}

/** Does this melee move reach the other fighter right now? */
function strike(f, o, m) {
  const dx = (o.x - f.x) * f.face;
  if (dx < -12 || dx > m.reach) return;
  if (f.move === 'sweep' && o.y > 14) return;
  if (o.y - f.y > 80 || f.y - o.y > 105) return;
  if (o.safe > 0 || o.state === 'down' || o.state === 'ko') return;
  f.hit = true;
  land(f, o, m, f.face);
}

/** A hit arrives: guarded, or taken. */
function land(f, o, m, dir) {
  const x = o.x - dir * 16;
  const y = FLOOR - o.y - (f.move === 'sweep' ? 20 : 95);
  if (o.state === 'guard' && o.face === -dir) {
    o.guard -= m.guard;
    o.x = clamp(o.x + dir * 12, WALL, W - WALL);
    if (m.reach === 0 || f.move === 'rush' || f.move === 'rise') o.hp = Math.max(1, o.hp - 2);
    f.energy = Math.min(100, f.energy + 3);
    burst(x, y, '#cfe8ff', 6, 120);
    sound.tone(180, 0.07, 'square', 0.14, 120);
    if (o.guard <= 0) {
      o.guard = 60;
      o.state = 'dazed';
      o.stun = 1.1;
      floatText('Guard broken!', clamp(o.x, 80, W - 80), y - 30, '#ffd166');
      sound.noise(0.3, 0.3, 1500);
    }
    return;
  }
  const dmg = Math.round(m.dmg * f.power);
  o.hp = Math.max(0, o.hp - dmg);
  o.chain++;
  o.chainT = 0.9;
  f.chain = o.chain;
  f.chainT = 0.9;
  o.flash = 1;
  o.move = null;
  f.energy = Math.min(100, f.energy + 9);
  o.energy = Math.min(100, o.energy + 7);
  if (f.side === 0) S.score += dmg * 10 * Math.min(3, o.chain);
  const fall = m.down || o.chain >= 3 || o.y > 0 || o.hp <= 0;
  o.state = fall ? 'down' : 'hurt';
  o.stun = fall ? 0.75 : m.stun;
  o.vx = dir * m.push;
  if (fall) { o.vy = Math.max(o.vy, 230); o.chain = 0; }
  burst(x, y, '#ffe08a', 10, 190, 5);
  if (o.chain > 1) floatText(o.chain + ' hits!', clamp(o.x, 80, W - 80), y - 30, '#fff');
  S.shake = reduceMotion ? 0 : dmg / 2;
  sound.noise(0.12, 0.35, 900);
  sound.tone(140, 0.12, 'sine', 0.25, 60);
}

function updateShots(dt) {
  for (const s of S.shots) {
    s.x += s.dir * (s.kind === 'wave' ? 310 : 265) * dt;
    s.life -= dt;
    const o = S.f[1 - s.owner];
    const low = s.kind === 'quake';
    if (Math.abs(o.x - s.x) < 24 && o.y < (low ? 22 : 75) && o.safe <= 0 && o.state !== 'down' && o.state !== 'ko') {
      s.life = 0;
      land(S.f[s.owner], o, MOVES[s.kind], s.dir);
    }
  }
  // Two shots that meet cancel each other
  for (const a of S.shots) for (const b of S.shots) if (a.owner !== b.owner && a.life > 0 && b.life > 0 && Math.abs(a.x - b.x) < 24) { a.life = b.life = 0; burst(a.x, FLOOR - 80, '#fff', 14, 200); }
  S.shots = S.shots.filter((s) => s.life > 0 && s.x > -30 && s.x < W + 30);
}

function updateGame(dt) {
  S.shake = Math.max(0, S.shake - dt * 30);
  const [a, b] = S.f;
  if (S.phase === 'intro') {
    S.timer -= dt;
    a.ctl = noControls();
    b.ctl = noControls();
    if (S.timer <= 0) { S.phase = 'fight'; S.timer = 0.7; S.banner = 'Go!'; sound.tone(660, 0.25, 'triangle', 0.2, 880); }
    return;
  }
  if (S.phase === 'fight') {
    S.timer -= dt;
    S.clock -= dt;
    feedControls(dt);
  } else {
    S.timer -= dt;
    a.ctl = noControls();
    b.ctl = noControls();
  }
  updateFighter(a, b, dt);
  updateFighter(b, a, dt);
  updateShots(dt);
  // Bodies do not overlap
  const gap = b.x - a.x;
  if (Math.abs(gap) < 40 && Math.abs(a.y - b.y) < 70) {
    const push = (40 - Math.abs(gap)) / 2;
    const s = gap >= 0 ? 1 : -1;
    a.x = clamp(a.x - s * push, WALL, W - WALL);
    b.x = clamp(b.x + s * push, WALL, W - WALL);
  }
  if (S.phase === 'fight' && (a.hp <= 0 || b.hp <= 0 || S.clock <= 0)) finishRound();
  else if (S.phase === 'over' && S.timer <= 0) nextRound();
}

function finishRound() {
  const [a, b] = S.f;
  S.phase = 'over';
  S.timer = ROUND.over;
  const winner = a.hp === b.hp ? null : a.hp > b.hp ? a : b;
  const ko = a.hp <= 0 || b.hp <= 0;
  S.shots = [];
  if (!winner) { S.banner = 'Draw!'; return; }
  const loser = winner === a ? b : a;
  winner.wins++;
  if (loser.hp <= 0) { loser.state = 'down'; loser.stun = 99; loser.move = null; }
  winner.state = 'win';
  winner.move = null;
  winner.vx = 0;
  S.banner = (ko ? 'Knockdown! ' : 'Time! ') + winner.look.name.split(' ')[0] + ' takes it';
  if (winner === a) S.score += 500 + a.hp * 10 + Math.round(Math.max(0, S.clock)) * 5;
  sound.tone(523, 0.18, 'triangle', 0.2);
  sound.tone(784, 0.3, 'triangle', 0.2, 0, 0.12);
}

function nextRound() {
  const [a, b] = S.f;
  if (a.wins < 2 && b.wins < 2) { newRound(); return; }
  if (S.two) {
    const w = a.wins >= 2 ? a : b;
    endLevel({ stars: 1, score: 0, title: `Player ${w.side + 1} wins!`, reason: `${w.look.name} takes the match ${a.wins} : ${b.wins}` });
    return;
  }
  const won = a.wins >= 2;
  endLevel({
    stars: won ? starsFor(b.wins, a.hp) : 0, score: S.score,
    title: won ? `${b.look.name} bows` : 'Bow and try again',
    reason: `Rounds ${a.wins} : ${b.wins}`,
  });
}

const starsFor = (roundsLost, hp) => 1 + (roundsLost === 0 ? 1 : 0) + (hp >= 50 ? 1 : 0);

/* ---------------------------------------------------------
   Computer opponent. It presses the same buttons a player
   does, after a short reaction time.
   --------------------------------------------------------- */
function makeBrain(cfg) {
  const brain = { cfg };
  resetBrain(brain);
  return brain;
}

function resetBrain(b) {
  Object.assign(b, { wait: 0.3, walk: 0, hold: 0, guardIn: -1, guardFor: 0, seen: 0, seenShot: null, punished: 0, combo: 0, jumpSeen: false, hurtSeen: false, counter: false, countered: 0 });
}

function think(brain, me, foe, dt) {
  const cfg = brain.cfg;
  const c = me.ctl;
  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 'right' : 'left';
  const away = toward === 'right' ? 'left' : 'right';
  c.left = c.right = c.down = false;

  // Just hit: decide once whether to cover up as soon as the stun is over
  if (me.state === 'hurt') {
    if (!brain.hurtSeen) {
      brain.hurtSeen = true;
      if (random() < cfg.guard * 1.2) { brain.hold = me.stun + 0.25 + cfg.guard * 0.3; brain.counter = true; }
    }
  } else brain.hurtSeen = false;
  if (me.state === 'guard' && foe.state === 'attack' && brain.countered !== foe.moveId) {
    brain.countered = foe.moveId;
    brain.counter = true;
  }
  // A blow stopped by the guard leaves the attacker open for a moment: answer it
  if (brain.counter && me.state === 'guard' && foe.state === 'attack' && foe.t > MOVES[foe.move].start + MOVES[foe.move].active && dist < 90) {
    brain.counter = false;
    if (random() < cfg.punish) { brain.hold = 0; if (dist < 70) c.punch = true; else c.kick = true; return; }
  }
  // Meet a walking rival at the tip of the foot, before their fists are in reach
  if (foe.state === 'walk' && dist > 70 && dist < 98 && free(me) && random() < cfg.punish * dt * 9) { c.kick = true; return; }

  // See an attack coming: decide once whether to guard it
  if (foe.state === 'attack' && foe.moveId !== brain.seen) {
    brain.seen = foe.moveId;
    const m = MOVES[foe.move];
    if (m.reach && dist < m.reach + (foe.move === 'rush' ? 140 : 20) && random() < cfg.guard) {
      brain.counter = true;
      brain.guardIn = cfg.react * 0.4;
      brain.guardFor = m.start + m.active + 0.05;
    }
  }
  const shot = S.shots.find((s) => s.owner !== me.side && Math.abs(s.x - me.x) < 150);
  if (shot && shot !== brain.seenShot) {
    brain.seenShot = shot;
    if (random() < cfg.guard + 0.15) {
      if (random() < 0.4) c.jump = true;
      else { brain.guardIn = cfg.react * 0.4; brain.guardFor = 0.6; }
    }
  }
  if (brain.guardIn >= 0) {
    brain.guardIn -= dt;
    if (brain.guardIn < 0) brain.hold = brain.guardFor;
  }
  if (brain.hold > 0) { brain.hold -= dt; c.down = true; return; }

  // A rising or a plain kick against a jumping rival
  if (foe.state === 'jump' && dist < 120) {
    if (!brain.jumpSeen) {
      brain.jumpSeen = true;
      if (random() < cfg.anti) { if (me.look.special === 'rise' && me.energy >= COST) c.special = true; else c.kick = true; }
    }
  } else brain.jumpSeen = false;

  // Punish a missed attack
  if (foe.state === 'attack' && !foe.hit && foe.t > MOVES[foe.move].start + MOVES[foe.move].active && brain.punished !== foe.moveId && dist < 90) {
    brain.punished = foe.moveId;
    if (random() < cfg.punish) { if (dist < 70) c.punch = true; else c.kick = true; }
  }
  // Follow a punch that landed
  if (me.state === 'attack' && me.move === 'punch' && me.hit && brain.combo !== me.moveId) {
    brain.combo = me.moveId;
    if (random() < cfg.combo) { if (me.chain >= 2) c.kick = true; else c.punch = true; }
  }

  brain.wait -= dt;
  if (brain.wait <= 0) {
    brain.wait = cfg.think * (0.6 + random() * 0.8);
    brain.walk = 0;
    const sp = me.look.special;
    const fits = sp === 'wave' || sp === 'quake' ? dist > 150 : sp === 'rush' ? dist > 80 && dist < 230 : dist < 70;
    if (me.energy >= COST && fits && random() < cfg.special) c.special = true;
    else if (dist > 84) {
      brain.walk = random() < 0.25 + cfg.aggr ? 1 : random() < 0.3 ? -1 : 0;
      if (dist < 170 && random() < cfg.aggr * 0.15) { c.jump = true; brain.walk = 1; }
    } else if (random() < cfg.aggr) {
      const r = random();
      if (r < 0.55 && dist < 72) c.punch = true;
      else if (r < 0.85) c.kick = true;
      else { c.down = true; c.kick = true; }
    } else {
      brain.walk = random() < 0.5 ? -1 : 0;
      if (random() < cfg.guard) brain.hold = 0.3;
    }
  }
  if (brain.walk > 0 && dist > 56) c[toward] = true;
  if (brain.walk < 0) c[away] = true;
  if (me.state === 'jump' && dist < 80 && !me.airUsed && me.vy < 100 && random() < cfg.aggr * 0.3) c.kick = true;
}

/** Fills in the buttons of both fighters for this step. */
function feedControls(dt) {
  applyKeys(S.f[0], 0);
  if (S.two) applyKeys(S.f[1], 1);
  else think(S.brain, S.f[1], S.f[0], dt);
}

const hudValues = () => [['Round', S.round], ['Time', Math.max(0, Math.ceil(S.clock))], ['Rounds', S.f[0].wins + ' : ' + S.f[1].wins], S.two ? ['Mode', '2P'] : ['Score', S.score]];

/* ---------------------------------------------------------
   Drawing: woodblock-print scenery, and fighters made of
   thick inked limbs posed by their hands and feet
   --------------------------------------------------------- */
const INK = '#231a16';

/** Where the middle joint goes, for a two-part limb from a to b. */
function joint(ax, ay, bx, by, len, bend) {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.min(Math.hypot(dx, dy) || 0.01, len * 2 - 0.1);
  const h = Math.sqrt(Math.max(0, len * len - d * d / 4));
  const ux = dx / (Math.hypot(dx, dy) || 1);
  const uy = dy / (Math.hypot(dx, dy) || 1);
  return [ax + ux * d / 2 - uy * h * bend, ay + uy * d / 2 + ux * h * bend, ax + ux * d, ay + uy * d];
}

function limb(c, a, b, len, bend, width, color, endColor) {
  const [mx, my, ex, ey] = joint(a[0], a[1], b[0], b[1], len, bend);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(mx, my); c.lineTo(ex, ey);
  c.strokeStyle = INK; c.lineWidth = width + 4; c.stroke();
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
  c.fillStyle = endColor; circle(c, ex, ey, width * 0.55); c.fill();
  c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
}

const mixPose = (a, b, k) => {
  const out = {};
  for (const key in a) out[key] = [lerp(a[key][0], (b[key] || a[key])[0], k), lerp(a[key][1], (b[key] || a[key])[1], k)];
  return out;
};
const STAND = { hip: [0, -66], chest: [3, -106], head: [8, -131], hf: [32, -104], hb: [14, -96], ff: [24, 0], fb: [-22, 0] };
const POSES = {
  guard: { hip: [-4, -52], chest: [-2, -90], head: [1, -114], hf: [22, -112], hb: [18, -92], ff: [22, 0], fb: [-24, 0] },
  punch: [{ hf: [4, -96], chest: [-2, -105] }, { chest: [14, -104], head: [20, -127], hf: [62, -106], hb: [4, -98] }],
  kick: [{ ff: [14, -40], chest: [-6, -104], head: [-2, -129] }, { hip: [6, -68], chest: [-18, -102], head: [-24, -125], ff: [72, -82], hf: [12, -110], hb: [-30, -82] }],
  sweep: [{ hip: [-6, -34], chest: [0, -70], head: [6, -94], ff: [10, -4], hf: [20, -40] }, { hip: [-8, -28], chest: [-12, -66], head: [-12, -90], ff: [68, -6], fb: [-26, 0], hf: [-30, -20], hb: [10, -54] }],
  air: [{ ff: [20, -40], fb: [-10, -34] }, { ff: [62, -40], fb: [-16, -36], chest: [-8, -104], head: [-6, -128] }],
  wave: [{ hf: [-22, -88], hb: [-28, -80], chest: [-6, -102] }, { hf: [52, -94], hb: [46, -86], chest: [14, -100], head: [20, -122] }],
  quake: [{ hf: [10, -170], hb: [-4, -166] }, { hip: [0, -40], chest: [16, -70], head: [28, -90], hf: [38, -4], hb: [28, -6] }],
  rush: [{ chest: [-14, -98], head: [-14, -122], hf: [-10, -90] }, { hip: [8, -56], chest: [30, -86], head: [44, -104], hf: [66, -86], hb: [-8, -70], fb: [-44, -8] }],
  rise: [{ hip: [0, -46], chest: [8, -82], head: [12, -106], hf: [18, -50] }, { chest: [8, -112], head: [8, -137], hf: [30, -178], hb: [-16, -84], ff: [18, -34], fb: [-12, -10] }],
  jump: { ff: [20, -30], fb: [-16, -22], hf: [30, -120], hb: [-22, -110] },
  hurt: { chest: [-16, -102], head: [-24, -124], hf: [8, -130], hb: [-36, -90] },
  dazed: { chest: [6, -96], head: [18, -112], hf: [20, -56], hb: [-10, -54] },
  down: { hip: [-6, -14], chest: [-42, -18], head: [-66, -22], hf: [-24, -4], hb: [-50, -2], ff: [42, -4], fb: [26, -2] },
  win: { hf: [26, -168], hb: [8, -84], chest: [0, -108], head: [2, -134] },
};

function poseOf(f, time) {
  const breathe = reduceMotion ? 0 : Math.sin(time * 4 + f.side * 2) * 1.6;
  let p = { ...STAND, chest: [3, -106 + breathe], head: [8, -131 + breathe], hf: [32, -104 + breathe] };
  if (f.state === 'walk') {
    const s = Math.sin(f.walk);
    p.ff = [2 + s * 24, -Math.max(0, Math.cos(f.walk)) * 9];
    p.fb = [-2 - s * 24, -Math.max(0, -Math.cos(f.walk)) * 9];
  } else if (f.state === 'attack') {
    const m = MOVES[f.move];
    const [wind, out] = POSES[f.move].map((part) => ({ ...p, ...part }));
    if (f.t < m.start) p = mixPose(mixPose(p, wind, Math.min(1, f.t / m.start * 1.6)), out, Math.max(0, f.t / m.start - 0.7) / 0.3);
    else if (f.t < m.start + m.active) p = out;
    else p = mixPose(out, p, clamp((f.t - m.start - m.active) / (m.rec || 0.1), 0, 1));
  } else if (POSES[f.state]) p = { ...p, ...POSES[f.state] };
  return p;
}

function drawFighter(c, f, time) {
  const L = f.look;
  const p = poseOf(f, time);
  c.fillStyle = 'rgba(35,26,22,.22)';
  c.beginPath(); c.ellipse(f.x, FLOOR + 4, 34 - Math.min(14, f.y / 10), 6, 0, 0, Math.PI * 2); c.fill();
  c.save();
  c.translate(f.x, FLOOR - f.y);
  c.scale(f.face, 1);
  if (f.safe > 0) c.globalAlpha = 0.6;
  const flash = f.flash > 0.5;
  const gi = flash ? '#fff' : L.gi;
  const skin = flash ? '#fff' : L.skin;
  const [hx, hy] = p.hip;
  const [cx, cy] = p.chest;
  limb(c, [cx - 6, cy + 4], p.hb, 25, 1, 12, gi, skin);
  limb(c, [hx - 5, hy], p.fb, 35, -1, 15, gi, skin);
  // Body and belt
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(hx, hy); c.lineTo(cx, cy);
  c.strokeStyle = INK; c.lineWidth = 34; c.stroke();
  c.strokeStyle = gi; c.lineWidth = 30; c.stroke();
  c.beginPath(); c.moveTo(cx + 9, cy - 8); c.lineTo(lerp(cx, hx, 0.55), lerp(cy, hy, 0.55)); c.strokeStyle = L.trim; c.lineWidth = 5; c.stroke();
  c.beginPath(); c.moveTo(hx - 14, hy - 6); c.lineTo(hx + 14, hy - 6); c.strokeStyle = L.trim; c.lineWidth = 8; c.stroke();
  c.beginPath(); c.moveTo(hx - 8, hy - 4); c.lineTo(hx - 18, hy + 14); c.lineWidth = 5; c.stroke();
  // Head, hair and headband
  const [ex, ey] = p.head;
  c.fillStyle = skin; circle(c, ex, ey, 17); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
  c.fillStyle = L.hair; c.beginPath(); c.arc(ex, ey, 17, Math.PI * 0.82, Math.PI * 1.9); c.fill();
  c.strokeStyle = L.trim; c.lineWidth = 6; c.beginPath(); c.moveTo(ex - 16, ey - 6); c.lineTo(ex + 16, ey - 8); c.stroke();
  const flap = reduceMotion ? 0 : Math.sin(time * 9 + f.side) * 4;
  c.lineWidth = 4; c.beginPath(); c.moveTo(ex - 16, ey - 6); c.lineTo(ex - 34, ey - 2 + flap); c.stroke();
  c.fillStyle = INK; c.fillRect(ex + 6, ey - 2, 4, f.state === 'hurt' || f.state === 'down' ? 2 : 5);
  limb(c, [hx + 6, hy], p.ff, 35, -1, 15, gi, skin);
  limb(c, [cx + 8, cy + 2], p.hf, 25, 1, 12, gi, skin);
  c.restore();
  c.globalAlpha = 1;
  if (f.state === 'guard') {
    c.strokeStyle = 'rgba(207,232,255,.85)'; c.lineWidth = 4;
    c.beginPath(); c.arc(f.x, FLOOR - 70, 52, f.face > 0 ? -0.9 : Math.PI - 0.9, f.face > 0 ? 0.9 : Math.PI + 0.9); c.stroke();
  }
  if (f.state === 'dazed') for (let i = 0; i < 3; i++) {
    const a = (reduceMotion ? 0 : time * 5) + i * 2.1;
    c.fillStyle = '#ffd166'; c.fillText('★', f.x + Math.cos(a) * 22, FLOOR - 140 + Math.sin(a) * 7);
  }
}

const PLACES = {
  garden: { sky: ['#f6e3bd', '#f2b880'], far: '#9db28a', floor: '#c9925a' },
  yard: { sky: ['#cfe0e3', '#f0d9b5'], far: '#a68a74', floor: '#b88a62' },
  bridge: { sky: ['#bcd8e8', '#e8eef0'], far: '#7c98ad', floor: '#a9784f' },
  cave: { sky: ['#3f4a52', '#7a7266'], far: '#2f383c', floor: '#8a7358' },
  roof: { sky: ['#2b2b55', '#d9795d'], far: '#3a3152', floor: '#8c4f45' },
};

function drawScene(c) {
  const P = PLACES[S.place];
  const g = c.createLinearGradient(0, 0, 0, FLOOR);
  g.addColorStop(0, P.sky[0]); g.addColorStop(1, P.sky[1]);
  c.fillStyle = g; c.fillRect(-12, -12, W + 24, H + 24);
  c.fillStyle = S.place === 'roof' || S.place === 'cave' ? '#f4efe2' : '#e0663f';
  circle(c, 500, 112, 38); c.fill();
  c.fillStyle = P.far;
  c.beginPath(); c.moveTo(-12, 300);
  [[70, 190], [150, 260], [260, 160], [370, 265], [470, 205], [560, 275], [652, 215]].forEach(([x, y]) => c.lineTo(x, y));
  c.lineTo(652, FLOOR); c.lineTo(-12, FLOOR); c.fill();
  if (S.place === 'garden') for (const x of [40, 588]) { c.fillStyle = '#5b3a2a'; c.fillRect(x - 5, 200, 10, 150); c.fillStyle = '#f29ab0'; for (const [dx, dy] of [[0, -10], [-24, 8], [24, 6], [6, 26]]) { circle(c, x + dx, 200 + dy, 24); c.fill(); } }
  if (S.place === 'yard' || S.place === 'roof') { c.fillStyle = '#5b2f27'; c.fillRect(20, 196, 14, 160); c.fillRect(606, 196, 14, 160); c.beginPath(); c.moveTo(-6, 200); c.quadraticCurveTo(50, 190, 74, 164); c.lineTo(80, 196); c.fill(); c.beginPath(); c.moveTo(646, 200); c.quadraticCurveTo(590, 190, 566, 164); c.lineTo(560, 196); c.fill(); }
  if (S.place === 'bridge') { c.strokeStyle = '#7a3b2e'; c.lineWidth = 8; c.beginPath(); c.moveTo(0, 318); c.lineTo(W, 318); c.stroke(); for (let x = 20; x < W; x += 75) c.strokeRect(x, 318, 4, 50); }
  if (S.place === 'cave') { c.fillStyle = '#1f2529'; for (let x = 0; x < W; x += 64) { c.beginPath(); c.moveTo(x, -12); c.lineTo(x + 30, 40 + (x % 3) * 12); c.lineTo(x + 64, -12); c.fill(); } }
  c.fillStyle = P.floor; c.fillRect(-12, FLOOR - 14, W + 24, H - FLOOR + 30);
  c.strokeStyle = INK; c.globalAlpha = 0.35; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-12, FLOOR - 14); c.lineTo(W + 12, FLOOR - 14);
  for (let x = -40; x <= W + 40; x += 80) { c.moveTo(x + 30, FLOOR - 14); c.lineTo(x, H); }
  c.stroke(); c.globalAlpha = 1;
}

function drawBars(c) {
  c.lineJoin = 'round';
  S.f.forEach((f, i) => {
    const x = i ? W - 16 : 16;
    const d = i ? -1 : 1;
    const bar = (y, h, part, color) => {
      c.fillStyle = INK; c.fillRect(x - 2 * d, y - 2, d * 254, h + 4);
      c.fillStyle = '#f4efe2'; c.fillRect(x, y, d * 250, h);
      c.fillStyle = color; c.fillRect(x, y, d * 250 * clamp(part, 0, 1), h);
    };
    bar(16, 16, f.hp / 100, f.hp > 30 ? '#4f9d5b' : '#d9482f');
    bar(38, 6, f.energy / 100, f.energy >= COST ? '#f2a20c' : '#8aa5bd');
    bar(50, 4, f.guard / 100, '#5b8bd0');
    c.textAlign = i ? 'right' : 'left';
    c.font = 'bold 16px ' + INFO.font;
    c.lineWidth = 4; c.strokeStyle = INK; c.fillStyle = '#fff';
    const label = f.look.name + (f.energy >= COST ? '  ✦' : '');
    c.strokeText(label, x, 74); c.fillText(label, x, 74);
    for (let n = 0; n < 2; n++) {
      c.fillStyle = n < f.wins ? '#f2a20c' : '#f4efe2';
      circle(c, x + d * (240 - n * 18), 67, 7); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    }
  });
  c.textAlign = 'center';
  c.fillStyle = INK; circle(c, W / 2, 36, 25); c.fill();
  c.fillStyle = '#f4efe2'; c.font = 'bold 22px ' + INFO.font;
  c.fillText(String(Math.max(0, Math.ceil(S.clock))), W / 2, 44);
}

function drawGame(c, time) {
  c.save();
  if (S.shake > 0 && game.state === 'playing') c.translate(Math.sin(time * 90) * S.shake, 0);
  drawScene(c);
  c.font = 'bold 18px ' + INFO.font;
  c.textAlign = 'center';
  // The one who is attacking is drawn in front
  const order = S.f[0].state === 'attack' ? [1, 0] : [0, 1];
  order.forEach((i) => drawFighter(c, S.f[i], time));
  for (const s of S.shots) {
    const color = S.f[s.owner].look.trim;
    if (s.kind === 'wave') {
      for (const [r, w, col] of [[20, 9, INK], [20, 5, color], [10, 4, '#fff']]) { c.strokeStyle = col; c.lineWidth = w; circle(c, s.x, FLOOR - 90, r); c.stroke(); }
    } else {
      c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = 2;
      c.beginPath(); c.moveTo(s.x - 26, FLOOR); c.lineTo(s.x - 12, FLOOR - 26); c.lineTo(s.x - 2, FLOOR - 10); c.lineTo(s.x + 10, FLOOR - 32); c.lineTo(s.x + 26, FLOOR); c.closePath(); c.fill(); c.stroke();
    }
  }
  c.restore();
  drawBars(c);
  if ((S.phase !== 'fight' || S.timer > 0) && (game.state === 'playing' || game.state === 'ending')) {
    c.textAlign = 'center';
    c.font = 'bold 34px ' + INFO.font;
    c.lineWidth = 7; c.strokeStyle = INK; c.fillStyle = '#ffe9b0';
    c.strokeText(S.banner, W / 2, 150); c.fillText(S.banner, W / 2, 150);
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
  if (EXTRA) $('extra-best').textContent = '';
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
  document.body.classList.toggle('two', S.two);
  resize();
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
   Input. Player 1: A D W S + F G H. Player 2: arrows + J K L.
   Against the computer, both sets drive your fighter.
   --------------------------------------------------------- */
const blankPad = () => ({ held: { left: 0, right: 0, down: 0 }, tap: { jump: false, punch: false, kick: false, special: false } });
const pads = [blankPad(), blankPad()];
const KEYS1 = { a: 'left', d: 'right', w: 'jump', s: 'down', f: 'punch', g: 'kick', h: 'special' };
const KEYS2 = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'down', j: 'punch', k: 'kick', l: 'special' };

/** Which player and which button a key means, or null. */
function keyMeaning(key) {
  if (key === ' ') return { p: 0, action: 'jump' };
  if (KEYS1[key]) return { p: 0, action: KEYS1[key] };
  if (KEYS2[key]) return { p: S && S.two ? 1 : 0, action: KEYS2[key] };
  return null;
}

/** Presses (on) or lets go of a button. Held buttons count how many keys or fingers hold them. */
function setPad(p, action, on, source) {
  const pad = pads[p];
  if (action in pad.held) {
    const set = pad.sources || (pad.sources = {});
    const list = set[action] || (set[action] = new Set());
    if (on) list.add(source); else list.delete(source);
    pad.held[action] = list.size;
  } else if (on) pad.tap[action] = true;
}

/** Copies what the player is pressing into the fighter. */
function applyKeys(f, p) {
  const pad = pads[p];
  for (const k in pad.held) f.ctl[k] = !!pad.held[k];
  for (const k in pad.tap) { f.ctl[k] = pad.tap[k]; pad.tap[k] = false; }
}

function releaseControls() {
  pads.forEach((pad, i) => { pads[i] = blankPad(); });
  document.querySelectorAll('.touch-btn.held').forEach((b) => b.classList.remove('held'));
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  sound.init();
  if (key === 'Escape') { goBack(); return; }
  if (key === 'm') { if (!e.repeat) toggleSound(); return; }
  if (game.state === 'playing') {
    const k = keyMeaning(key);
    if (k) { e.preventDefault(); if (!e.repeat) setPad(k.p, k.action, true, key); return; }
    if (key === 'p') pauseGame();
    if (key === 'r' && !e.repeat) restart();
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
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const k = keyMeaning(key);
  if (k) setPad(k.p, k.action, false, key);
});

document.querySelectorAll('.touch-btn').forEach((b) => {
  const action = b.dataset.control;
  const p = Number(b.dataset.player);
  const release = (e) => { setPad(p, action, false, 'touch' + e.pointerId); b.classList.remove('held'); };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.init();
    if (game.state !== 'playing') return;
    try { b.releasePointerCapture(e.pointerId); } catch (err) { /* nothing captured */ }
    setPad(p, action, true, 'touch' + e.pointerId);
    b.classList.add('held');
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => b.addEventListener(type, release));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
});

// Mouse or finger on the picture: the left button punches, the right one kicks
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.init();
  if (game.state !== 'playing' || S.two) return;
  setPad(0, e.button === 2 ? 'kick' : 'punch', true, 'mouse');
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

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
