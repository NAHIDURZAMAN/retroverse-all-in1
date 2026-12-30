/* =========================================================
   82 · RELIC WARDEN: game.js
   Walk the old temples with a sword, open the chests, beat the
   guardians and carry the relics home.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 temples · 2 helpers and sound · 3 effects · 4 rooms
             5 sword, guardians and rules · 6 drawing · 7 saving
             8 screens · 9 input · 10 canvas size, loop and start-up
   ========================================================= */
'use strict';

const W = 480;
const H = 416;
const INFO = { id: 'relic-warden', font: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif' };

/* ---------------------------------------------------------
   1. Temples. Every room is 15 × 13 tiles, built from a shape:
     # stone   . floor   ^ spikes (up and down)   ~ water
   plan: how the rooms sit next to each other (neighbours are joined by doors).
   rooms: shape, foes, items (c chest, k key, h heart, R relic), boss.
   foes: b beetle   w wisp   s spitting idol   g golem   h hopper
   locks: pairs of rooms whose shared door needs a key. S is where you start.
   --------------------------------------------------------- */
const SHAPES = {
  open: [], pillars: ['#5,4', '#9,4', '#5,8', '#9,8', '#2,2', '#12,2', '#2,10', '#12,10'],
  moat: ['~5,4', '~6,4', '~8,4', '~9,4', '~5,8', '~6,8', '~8,8', '~9,8', '~5,5', '~9,5', '~5,7', '~9,7'],
  halls: ['#3,4', '#4,4', '#5,4', '#9,4', '#10,4', '#11,4', '#3,8', '#4,8', '#5,8', '#9,8', '#10,8', '#11,8'],
  spikes: ['^5,2', '^5,3', '^5,4', '^9,2', '^9,3', '^9,4', '^5,8', '^5,9', '^5,10', '^9,8', '^9,9', '^9,10'],
  gate: ['^5,5', '^5,6', '^5,7', '^9,5', '^9,6', '^9,7', '#5,4', '#9,4', '#5,8', '#9,8'],
  arena: ['#2,2', '#12,2', '#2,10', '#12,10'],
};
const room = (shape, foes = '', items = '', boss = '') => ({ shape, foes, items, boss });

const LEVELS = [
  { name: 'The Sunken Door', text: 'Swing your sword with Space. Open the chest and find the Jade Seal.', par: 45,
    plan: ['SAB'], rooms: { S: room('open'), A: room('pillars', 'bb', 'c'), B: room('open', 'b', 'R') } },
  { name: 'The Key of Reeds', text: 'Locked doors need a key. Search the side rooms.', par: 70,
    plan: ['.K.', 'SAB'], locks: ['AB'],
    rooms: { S: room('open', '', 'c'), A: room('halls', 'bbw'), K: room('moat', 'ww', 'kc'), B: room('pillars', 'bbb', 'R') } },
  { name: 'The Clay Colossus', text: 'When it lowers its head, step aside. A colossus that hits a wall is dazed.', par: 80,
    plan: ['CAB'], rooms: { C: room('spikes', 'ww', 'c'), A: room('open', 'bbh', 'h'), B: room('arena', '', 'cR', 'colossus') }, start: 'A' },
  { name: 'Spitting Stones', text: 'Stone idols spit glowing orbs. Your sword can knock them away.', par: 90,
    plan: ['KSA.', '..BC'], locks: ['BC'],
    rooms: { S: room('open'), A: room('halls', 'sbb', 'c'), K: room('pillars', 'sww', 'kh'), B: room('moat', 'ssb', 'c'), C: room('open', 'hhs', 'cR') } },
  { name: 'The Moon Moth', text: 'The great moth throws rings of light. Stay between them.', par: 100,
    plan: ['.K.', 'SAB'], locks: ['AB'],
    rooms: { S: room('open', '', 'h'), A: room('spikes', 'bbhw', 'c'), K: room('halls', 'sgw', 'kc'), B: room('arena', '', 'cR', 'moth') } },
  { name: 'The Thorn Walk', text: 'Spikes rise and fall. Watch the rhythm, then walk.', par: 100,
    plan: ['SGA', 'K.B', 'C.D'], locks: ['AB'],
    rooms: { S: room('open'), G: room('gate', 'ww', 'c'), A: room('spikes', 'hhb', 'h'), K: room('spikes', 'sbb', 'c'), C: room('moat', 'gww', 'kc'), B: room('gate', 'ggs'), D: room('pillars', 'hhss', 'cR') } },
  { name: 'The Gatewarden', text: 'It steps through the air. Strike, then chase.', par: 110,
    plan: ['KAB', '.S.'], locks: ['AB'],
    rooms: { S: room('open', '', 'h'), A: room('halls', 'ggh', 'c'), K: room('gate', 'sswb', 'kch'), B: room('arena', '', 'cR', 'warden') } },
  { name: 'Twin Keys', text: 'Two locks, two keys, and a long way round.', par: 140,
    plan: ['KAL', '.S.', '.BC'], locks: ['SB', 'BC'],
    rooms: { S: room('open'), A: room('moat', 'bbs', 'c'), K: room('halls', 'ggw', 'kh'), L: room('spikes', 'hhw', 'kc'), B: room('gate', 'sgbb', 'ch'), C: room('pillars', 'ggss', 'cR') } },
  { name: 'The Deep Vault', text: 'Every guardian of the temple waits below.', par: 160,
    plan: ['SAB', 'DKC', 'E..'], locks: ['DE'],
    rooms: { S: room('open', '', 'h'), A: room('halls', 'gbbw', 'c'), D: room('moat', 'sswh', 'ch'), K: room('pillars', 'ggh', 'k'), C: room('gate', 'hhss', 'c'), B: room('spikes', 'ggww', 'ch'), E: room('arena', 'ggssh', 'cR') } },
  { name: 'The Ash King', text: 'The last guardian wakes. Win back the Sun Crown.', par: 170,
    plan: ['KAL', '.S.', '.BC'], locks: ['SB', 'BC'],
    rooms: { S: room('open', '', 'h'), A: room('halls', 'ggs', 'ch'), K: room('spikes', 'hhww', 'kc'), L: room('gate', 'ssbb', 'kc'), B: room('moat', 'ggsh', 'ch'), C: room('arena', '', 'cR', 'king') } },
];
const EXTRA = null;
const starRules = () => ['Carry the relic out', 'Open every chest', 'Lose no more than two hearts'];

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
   4. Rooms
   --------------------------------------------------------- */
const TILE = 32;
const COLS = 15;
const ROWS = 13;
const SPEED = 125;               // walking speed
const HALF = 10;                 // half the width of the warden
const MAX_HP = 6;
const REACH = 46;                // how far the sword reaches
const SWING = 0.2;               // seconds the blade is out
const COOL = 0.3;                // seconds between swings
let S = null;

const centre = (i) => i * TILE + TILE / 2;
const tileOf = (v) => Math.floor(v / TILE);
const SIDES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DOOR = { up: [7, 0], down: [7, 12], left: [0, 6], right: [14, 6] };
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
const FOE_SPOTS = [[4, 3], [10, 3], [4, 9], [10, 9], [7, 3], [7, 9], [3, 6], [11, 6]];
const CHEST_SPOTS = [[2, 3], [12, 3], [2, 9], [12, 9]];
const FOES = {
  b: { hp: 2, speed: 50, r: 11 }, w: { hp: 1, speed: 46, r: 10 }, s: { hp: 3, speed: 0, r: 12 },
  g: { hp: 4, speed: 36, r: 13 }, h: { hp: 2, speed: 150, r: 11 },
};
const BOSSES = {
  colossus: { hp: 14, r: 24, name: 'Clay Colossus' }, moth: { hp: 14, r: 22, name: 'Moon Moth' },
  warden: { hp: 16, r: 18, name: 'Gatewarden' }, king: { hp: 24, r: 24, name: 'Ash King' },
};

function makeFoe(type, x, y) {
  const d = FOES[type] || BOSSES[type];
  return { type, boss: !FOES[type], x, y, r: d.r, hp: d.hp, max: d.hp, t: rand(0.8, 1.6), mode: 'idle', vx: 0, vy: 0, hurt: 0, kx: 0, ky: 0, hits: 0 };
}

/** Builds every room of a temple from its plan. */
function buildRooms(level) {
  const rooms = {};
  level.plan.forEach((row, gy) => [...row].forEach((id, gx) => {
    if (id === '.') return;
    rooms[id] = { id, gx, gy, def: level.rooms[id], doors: {}, foes: [], items: [], shots: [] };
  }));
  const lockList = level.locks || [];
  for (const r of Object.values(rooms)) {
    for (const [side, [dx, dy]] of Object.entries(SIDES)) {
      const other = Object.values(rooms).find((o) => o.gx === r.gx + dx && o.gy === r.gy + dy);
      if (other) r.doors[side] = { to: other.id, locked: lockList.some((p) => p.includes(r.id) && p.includes(other.id)) };
    }
    r.grid = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (__, x) => (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 ? '#' : '.')));
    for (const code of SHAPES[r.def.shape]) {
      const [x, y] = code.slice(1).split(',').map(Number);
      r.grid[y][x] = code[0];
    }
    for (const side in r.doors) r.grid[DOOR[side][1]][DOOR[side][0]] = '.';
    [...r.def.foes].forEach((t, i) => r.foes.push(makeFoe(t, centre(FOE_SPOTS[i][0]), centre(FOE_SPOTS[i][1]))));
    if (r.def.boss) r.foes.push(makeFoe(r.def.boss, centre(7), centre(4)));
    let chest = 0;
    for (const t of r.def.items) {
      let spot = [7, 6];                          // the key lies in the middle
      if (t === 'c') spot = CHEST_SPOTS[chest++];
      if (t === 'h') spot = [7, 9];
      if (t === 'R') spot = [7, 2];
      r.items.push({ type: t, x: centre(spot[0]), y: centre(spot[1]), taken: false });
    }
  }
  return rooms;
}

function setupLevel(level) {
  S = {
    level, rooms: null, room: null, time: 0, keys: 0, chests: 0, allChests: 0, lost: 0, score: 0, route: [], goal: null, shake: 0,
    p: { x: centre(7), y: centre(6), face: -Math.PI / 2, hp: MAX_HP, swing: 0, cool: 0, safe: 0, step: 0 },
  };
  S.rooms = buildRooms(level);
  S.room = S.rooms[level.start || 'S'];
  S.allChests = [...level.plan.join('')].filter((c) => c !== '.').reduce((n, id) => n + [...level.rooms[id].items].filter((i) => i === 'c').length, 0);
  S.seen = new Set([S.room.id]);
}

const at = (tx, ty) => (ty >= 0 && ty < ROWS && tx >= 0 && tx < COLS ? S.room.grid[ty][tx] : null);
const sealed = () => S.room.foes.some((f) => f.boss && f.hp > 0);
/** The door on a tile, if there is one. */
const doorAt = (tx, ty) => Object.keys(S.room.doors).find((s) => DOOR[s][0] === tx && DOOR[s][1] === ty);

/** Can the warden not stand on this tile? Beyond an open doorway is free. */
function blocksWalk(tx, ty) {
  const side = doorAt(tx, ty);
  if (side) return S.room.doors[side].locked || sealed();
  const t = at(tx, ty);
  if (t === null) return !((tx === 7 && (ty < 0 || ty >= ROWS)) || (ty === 6 && (tx < 0 || tx >= COLS)));
  return t === '#' || t === '~';
}

const spikesUp = () => S.time % 3 >= 1.8;

/** Shortest way over the floor of this room, as a list of tiles. */
function findPath(from, to) {
  const id = (x, y) => y * COLS + x;
  const start = id(from[0], from[1]), end = id(to[0], to[1]);
  const before = new Map([[start, -1]]);
  const queue = [start];
  for (let q = 0; q < queue.length && !before.has(end); q++) {
    const x = queue[q] % COLS, y = Math.floor(queue[q] / COLS);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || before.has(id(nx, ny)) || blocksWalk(nx, ny)) continue;
      before.set(id(nx, ny), queue[q]);
      queue.push(id(nx, ny));
    }
  }
  const path = [];
  if (!before.has(end)) return path;
  for (let n = end; n !== start; n = before.get(n)) path.unshift([n % COLS, Math.floor(n / COLS)]);
  return path;
}

/* ---------------------------------------------------------
   5. Sword, guardians and rules
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  S.shake = Math.max(0, S.shake - dt);
  const p = S.p;
  p.cool = Math.max(0, p.cool - dt);
  p.safe = Math.max(0, p.safe - dt);
  if (keys.fire && p.cool <= 0) swing();
  movePlayer(dt);
  if (leaveRoom()) return;
  if (p.swing > 0) { p.swing -= dt; strike(); }
  takeThings();
  if (game.state !== 'playing') return;
  for (const f of S.room.foes) if (f.hp > 0) moveFoe(f, dt);
  moveShots(dt);
  if (at(tileOf(p.x), tileOf(p.y)) === '^' && spikesUp()) hurt(1, p.x, p.y + 1);
}

function swing() {
  const p = S.p;
  if (p.cool > 0) return;
  p.cool = COOL;
  p.swing = SWING;
  S.swingId = (S.swingId || 0) + 1;
  sound.noise(0.09, 0.18, 2600);
}

/** Is a point within the arc of the blade? */
function inBlade(x, y, r) {
  const p = S.p;
  const d = Math.hypot(x - p.x, y - p.y);
  if (d > REACH + r) return false;
  const a = Math.atan2(y - p.y, x - p.x) - p.face;
  return d < 18 + r || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1.35;
}

function strike() {
  const p = S.p;
  for (const f of S.room.foes) {
    if (f.hp <= 0 || f.struck === S.swingId || !inBlade(f.x, f.y, f.r)) continue;
    f.struck = S.swingId;
    f.hp -= f.type === 'colossus' && f.mode === 'dazed' ? 2 : 1;
    f.hurt = 0.18;
    f.hits++;
    const a = Math.atan2(f.y - p.y, f.x - p.x);
    if (!f.boss) { f.kx = Math.cos(a) * 260; f.ky = Math.sin(a) * 260; }
    burst(f.x, f.y, '#e9d8a6', 8, 110, 4);
    sound.tone(180, 0.09, 'square', 0.14, 90);
    if (f.hp <= 0) fell(f);
  }
  S.room.shots = S.room.shots.filter((s) => {
    if (!inBlade(s.x, s.y, 5)) return true;
    burst(s.x, s.y, '#8ff7d0', 6, 80, 3);
    sound.tone(900, 0.06, 'triangle', 0.14, 1400);
    return false;
  });
}

/** A guardian crumbles to dust. */
function fell(f) {
  f.hp = 0;
  S.score += f.boss ? 800 : 25;
  burst(f.x, f.y, '#c8a97e', f.boss ? 60 : 16, f.boss ? 220 : 120, 5);
  sound.noise(f.boss ? 0.6 : 0.2, 0.25, 700);
  if (f.boss) {
    floatText(BOSSES[f.type].name + ' falls!', W / 2, 90, '#ffd166');
    S.room.shots.length = 0;
    for (const o of S.room.foes) o.hp = 0;
  } else if (S.p.hp < MAX_HP && random() < 0.3) {
    S.room.items.push({ type: 'h', x: f.x, y: f.y, taken: false, drop: true });
  }
}

/** Takes half hearts from the warden. */
function hurt(amount, fromX, fromY) {
  const p = S.p;
  if (p.safe > 0 || game.state !== 'playing') return;
  p.hp -= amount;
  S.lost += amount;
  p.safe = 1.1;
  S.shake = 0.2;
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  for (let d = 4; d <= 20; d += 4) {
    const nx = p.x + Math.cos(a) * 4, ny = p.y + Math.sin(a) * 4;
    if (!bumps(nx, ny)) { p.x = nx; p.y = ny; }
  }
  sound.tone(220, 0.22, 'sawtooth', 0.16, 110);
  burst(p.x, p.y, '#ff8a70', 8, 90, 3);
  if (p.hp <= 0) endLevel({ stars: 0, score: S.score, title: 'Driven back!', reason: 'The guardians were too strong this time.' });
}

/** Moves a guardian, stopping at stone. Flyers cross everything inside the walls. */
function push(f, vx, vy, dt, flies) {
  let hit = false;
  for (const axis of ['x', 'y']) {
    const next = f[axis] + (axis === 'x' ? vx : vy) * dt;
    const x = axis === 'x' ? next : f.x, y = axis === 'y' ? next : f.y;
    const r = Math.min(f.r, 14) - 1;
    let free = x - r >= TILE && x + r <= W - TILE && y - r >= TILE && y + r <= H - TILE;
    if (free && !flies) for (const cx of [x - r, x + r]) for (const cy of [y - r, y + r]) { const t = at(tileOf(cx), tileOf(cy)); if (t === '#' || t === '~') free = false; }
    if (free) f[axis] = next; else hit = true;
  }
  return hit;
}

function shoot(f, angle, speed) {
  S.room.shots.push({ x: f.x + Math.cos(angle) * f.r, y: f.y + Math.sin(angle) * f.r, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
  sound.tone(700, 0.08, 'sine', 0.08, 350);
}

function moveFoe(f, dt) {
  const p = S.p;
  f.hurt = Math.max(0, f.hurt - dt);
  f.t -= dt;
  const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy) || 1;
  const speed = (FOES[f.type] || {}).speed || 0;
  if (Math.abs(f.kx) + Math.abs(f.ky) > 4) {          // knocked back by the sword
    push(f, f.kx, f.ky, dt, f.type === 'w');
    f.kx *= Math.pow(0.002, dt); f.ky *= Math.pow(0.002, dt);
    return;
  }
  if (f.type === 'b') {                               // beetles wander, then rush when in line
    if (f.mode === 'rush') {
      if (push(f, f.vx, f.vy, dt) || f.t <= 0) { f.mode = 'idle'; f.t = 1; f.vx = f.vy = 0; }
    } else {
      if (f.t <= 0) { const a = Math.floor(rand(0, 4)) * Math.PI / 2; f.vx = Math.cos(a) * speed; f.vy = Math.sin(a) * speed; f.t = rand(0.6, 1.5); }
      if (push(f, f.vx, f.vy, dt)) f.t = 0;
      if (d < 170 && (Math.abs(dx) < 10 || Math.abs(dy) < 10) && f.t < 0.4) { f.mode = 'rush'; f.t = 0.9; f.vx = Math.abs(dx) < 10 ? 0 : Math.sign(dx) * 145; f.vy = Math.abs(dx) < 10 ? Math.sign(dy) * 145 : 0; }
    }
  } else if (f.type === 'w') {
    push(f, dx / d * speed, dy / d * speed, dt, true);
  } else if (f.type === 'g') {
    push(f, dx / d * speed, dy / d * speed, dt);
  } else if (f.type === 'h') {                        // hoppers crouch, then leap
    if (f.mode === 'leap') {
      push(f, f.vx, f.vy, dt, true);
      if (f.t <= 0) { f.mode = 'idle'; f.t = rand(0.9, 1.4); }
    } else if (f.t <= 0) {
      const a = Math.atan2(dy, dx) + rand(-0.4, 0.4);
      f.mode = 'leap'; f.t = 0.4; f.vx = Math.cos(a) * speed; f.vy = Math.sin(a) * speed;
    }
  } else if (f.type === 's') {
    if (f.t <= 0) { shoot(f, Math.atan2(dy, dx), 105); f.t = 2.2; }
  } else {
    moveBoss(f, dt, dx, dy, d);
  }
  if (f.hp > 0 && Math.hypot(p.x - f.x, p.y - f.y) < f.r + 8 && !(f.type === 'colossus' && f.mode === 'dazed')) hurt(f.boss ? 2 : 1, f.x, f.y);
}

function ring(f, n, speed, turn = 0) {
  for (let i = 0; i < n; i++) shoot(f, turn + i * Math.PI * 2 / n, speed);
}

function moveBoss(f, dt, dx, dy, d) {
  const angry = f.hp <= f.max / 2;
  if (f.type === 'colossus' || (f.type === 'king' && f.mode !== 'ring')) {
    if (f.mode === 'idle') {
      push(f, dx / d * 38, dy / d * 38, dt);
      if (f.t <= 0) { f.mode = 'aim'; f.t = 0.75; const a = Math.atan2(dy, dx); f.vx = Math.cos(a) * 270; f.vy = Math.sin(a) * 270; sound.tone(90, 0.5, 'sawtooth', 0.12, 160); }
    } else if (f.mode === 'aim') {
      if (f.t <= 0) { f.mode = 'charge'; f.t = 1.6; }
    } else if (f.mode === 'charge') {
      if (push(f, f.vx, f.vy, dt) || f.t <= 0) { f.mode = 'dazed'; f.t = angry ? 1.3 : 1.8; S.shake = 0.3; sound.noise(0.3, 0.3, 300); }
    } else if (f.t <= 0) {
      if (f.type === 'king') { f.mode = 'ring'; f.t = 2; f.rings = 0; } else { f.mode = 'idle'; f.t = angry ? 0.8 : 1.6; }
    }
  } else if (f.type === 'moth') {
    f.phase = (f.phase || 0) + dt;
    push(f, (W / 2 + Math.sin(f.phase * 0.9) * 130 - f.x) * 1.5, (H / 2 - 40 + Math.sin(f.phase * 1.7) * 80 - f.y) * 1.5, dt, true);
    if (f.t <= 0) { ring(f, angry ? 10 : 8, 85, f.phase); f.t = angry ? 2.1 : 2.8; }
  } else if (f.type === 'warden') {
    push(f, dx / d * 30, dy / d * 30, dt, true);
    if (f.t <= 0) {
      const a = Math.atan2(dy, dx);
      for (const off of angry ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.3, 0, 0.3]) shoot(f, a + off, 110);
      f.t = angry ? 1.7 : 2.3;
    }
    if (f.hits >= 3) {                                  // steps through the air
      f.hits = 0;
      const spots = [[3, 3], [11, 3], [3, 9], [11, 9], [7, 6]].filter(([x, y]) => Math.hypot(centre(x) - S.p.x, centre(y) - S.p.y) > 130);
      const [x, y] = pick(spots);
      burst(f.x, f.y, '#b69cff', 16, 120, 4);
      f.x = centre(x); f.y = centre(y); f.t = 0.9;
      sound.tone(300, 0.3, 'sine', 0.16, 900);
    }
  } else {                                              // the king's ring of embers
    if (f.t <= 0) {
      ring(f, 10, 90, f.rings * 0.3);
      f.rings++;
      f.t = 0.9;
      if (f.rings >= (angry ? 3 : 2)) { f.mode = 'idle'; f.t = 1.2; }
      if (angry && S.room.foes.filter((o) => o.type === 'w' && o.hp > 0).length === 0) S.room.foes.push(makeFoe('w', centre(2), centre(6)), makeFoe('w', centre(12), centre(6)));
    }
  }
}

function moveShots(dt) {
  const p = S.p;
  S.room.shots = S.room.shots.filter((s) => {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < TILE || s.x > W - TILE || s.y < TILE || s.y > H - TILE || at(tileOf(s.x), tileOf(s.y)) === '#') return false;
    if (Math.hypot(p.x - s.x, p.y - s.y) < 12) { hurt(1, s.x - s.vx, s.y - s.vy); return false; }
    return true;
  });
}

/** Is the box at this spot inside something solid? */
function bumps(x, y) {
  for (const cx of [x - HALF, x + HALF - 0.01]) for (const cy of [y - HALF, y + HALF - 0.01]) if (blocksWalk(tileOf(cx), tileOf(cy))) return true;
  return false;
}

/** Spends a key when the warden leans on a locked door. */
function tryUnlock(dx, dy) {
  const p = S.p;
  for (const off of [-HALF + 1, HALF - 1]) {
    const tx = tileOf(p.x + dx * (HALF + 3) + (dy ? off : 0)), ty = tileOf(p.y + dy * (HALF + 3) + (dx ? off : 0));
    const side = doorAt(tx, ty);
    if (!side || !S.room.doors[side].locked || S.keys < 1 || sealed()) continue;
    S.keys--;
    S.room.doors[side].locked = false;
    S.rooms[S.room.doors[side].to].doors[OPPOSITE[side]].locked = false;
    floatText('Unlocked', centre(tx), centre(ty) + 8, '#ffd166');
    sound.tone(440, 0.2, 'triangle', 0.2, 880);
  }
}

function movePlayer(dt) {
  const p = S.p;
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  let step = SPEED * dt;
  if (dx || dy) S.route = [];
  else if (S.route.length) {                              // walking to a tapped spot, tile by tile
    const tx = centre(S.route[0][0]) - p.x, ty = centre(S.route[0][1]) - p.y;
    const d = Math.hypot(tx, ty);
    if (d < 0.5) { S.route.shift(); return; }
    dx = tx / d; dy = ty / d;
    step = Math.min(step, d);
  }
  if (!dx && !dy) return;
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  if (p.swing <= 0) p.face = Math.atan2(dy, dx);
  p.step += step;
  if (dx) tryUnlock(Math.sign(dx), 0);
  if (dy) tryUnlock(0, Math.sign(dy));
  let moved = false;
  if (dx && !bumps(p.x + dx * step, p.y)) { p.x += dx * step; moved = true; }
  if (dy && !bumps(p.x, p.y + dy * step)) { p.y += dy * step; moved = true; }
  if (!moved) {                                           // caught on a corner: slide round it
    if (!dy) { const off = centre(tileOf(p.y)) - p.y; if (off && !bumps(p.x + dx * step, centre(tileOf(p.y)))) p.y += clamp(off, -step, step); }
    if (!dx) { const off = centre(tileOf(p.x)) - p.x; if (off && !bumps(centre(tileOf(p.x)), p.y + dy * step)) p.x += clamp(off, -step, step); }
  }
}

/** Walking out of a doorway enters the next room. */
function leaveRoom() {
  const p = S.p;
  const side = p.y < 8 ? 'up' : p.y > H - 8 ? 'down' : p.x < 8 ? 'left' : p.x > W - 8 ? 'right' : null;
  if (!side || !S.room.doors[side]) return false;
  S.room.shots.length = 0;
  S.room = S.rooms[S.room.doors[side].to];
  S.seen.add(S.room.id);
  S.route = [];
  const [tx, ty] = DOOR[OPPOSITE[side]];
  const [sx, sy] = SIDES[side];
  p.x = centre(tx + sx); p.y = centre(ty + sy);
  p.safe = Math.max(p.safe, 0.9);
  p.swing = 0;
  for (const f of S.room.foes) if (f.hp > 0) f.t = Math.max(f.t, 1);
  if (sealed()) floatText(BOSSES[S.room.def.boss].name, W / 2, 80, '#ff9f80');
  return true;
}

/** Chests, keys, hearts and the relic. The relic waits until its guardian has fallen. */
function takeThings() {
  for (const it of S.room.items) {
    if (it.taken || Math.hypot(S.p.x - it.x, S.p.y - it.y) > 18) continue;
    if (it.type === 'R' && S.room.foes.some((f) => f.hp > 0)) continue;
    if (it.type === 'h' && S.p.hp >= MAX_HP) continue;
    it.taken = true;
    let say = 'Treasure!';
    if (it.type === 'c') { S.chests++; S.score += 150; }
    if (it.type === 'k') { S.keys++; say = 'A key'; }
    if (it.type === 'h') { S.p.hp = Math.min(MAX_HP, S.p.hp + 2); say = '+♥'; }
    if (it.type === 'R') return claim();
    floatText(say, it.x, it.y - 14, '#ffe3a3');
    burst(it.x, it.y, '#ffd166', 12, 100, 3);
    sound.tone(784, 0.2, 'triangle', 0.2, 1175);
  }
}

const starsFor = (chests, all, lost) => 1 + (chests >= all ? 1 : 0) + (lost <= 4 ? 1 : 0);

function claim() {
  S.score += 1000 + S.p.hp * 100 + Math.max(0, Math.round((S.level.par * 2 - S.time) * 5));
  endLevel({ stars: starsFor(S.chests, S.allChests, S.lost), score: S.score, title: 'Relic recovered!', reason: `${formatTime(S.time)}, ${S.chests} of ${S.allChests} chests, ${S.lost / 2} hearts lost` });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') swing(); }
/** A tap near you or on a guardian swings that way; anywhere else walks there. */
function onPointer(type, x, y) {
  if (type !== 'down') return;
  const p = S.p;
  const foe = S.room.foes.find((f) => f.hp > 0 && Math.hypot(f.x - x, f.y - y) < f.r + 14 && Math.hypot(f.x - p.x, f.y - p.y) < REACH + f.r + 16);
  if (foe || Math.hypot(x - p.x, y - p.y) < 34) {
    S.route = [];
    const tx = foe ? foe.x : x, ty = foe ? foe.y : y;
    if (Math.hypot(tx - p.x, ty - p.y) > 4) p.face = Math.atan2(ty - p.y, tx - p.x);
    swing();
    return;
  }
  const goal = [clamp(tileOf(x), 0, COLS - 1), clamp(tileOf(y), 0, ROWS - 1)];
  const side = doorAt(goal[0], goal[1]);
  const here = [tileOf(p.x), tileOf(p.y)];
  const inner = side ? [goal[0] - SIDES[side][0], goal[1] - SIDES[side][1]] : goal;
  if (blocksWalk(inner[0], inner[1])) return;
  S.route = [here, ...findPath(here, inner)];
  if (side) S.route.push(goal, [goal[0] + SIDES[side][0], goal[1] + SIDES[side][1]]);
}

const hearts = () => '♥'.repeat(Math.floor(S.p.hp / 2)) + (S.p.hp % 2 ? '♡' : '') || '–';
const hudValues = () => [['Health', hearts()], ['Chests', S.chests + '/' + S.allChests], ['Keys', S.keys], ['Time', formatTime(S.time)]];

/* ---------------------------------------------------------
   6. Drawing: sandstone, jade and torchlight
   --------------------------------------------------------- */
function drawTile(c, t, x, y) {
  const px = x * TILE, py = y * TILE;
  c.fillStyle = (x + y) % 2 ? '#8d6f55' : '#94765a';
  c.fillRect(px, py, TILE, TILE);
  if (t === '#') {
    c.fillStyle = '#4b3a4e'; c.fillRect(px, py, TILE, TILE);
    c.fillStyle = '#6d546a'; c.fillRect(px + 2, py + 2, TILE - 4, 9);
    c.fillStyle = '#5c475c'; c.fillRect(px + 2, py + 14, 13, 16); c.fillRect(px + 17, py + 14, 13, 16);
  } else if (t === '~') {
    c.fillStyle = '#1e6f7a'; c.fillRect(px, py, TILE, TILE);
    c.fillStyle = '#4fb3b0'; const o = reduceMotion ? 0 : Math.sin(S.time * 2 + x + y) * 4;
    c.fillRect(px + 6 + o, py + 9, 12, 2); c.fillRect(px + 12 - o, py + 22, 12, 2);
  } else if (t === '^') {
    c.fillStyle = '#5d4a3c'; c.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    const up = spikesUp();
    const warn = !up && S.time % 3 > 1.4;
    c.fillStyle = up ? '#f1f0e6' : warn ? '#d9a066' : '#3c2f26';
    for (let i = 0; i < 4; i++) {
      const sx = px + 9 + (i % 2) * 14, sy = py + 12 + Math.floor(i / 2) * 14;
      c.beginPath(); c.moveTo(sx - 4, sy + 4); c.lineTo(sx, sy - (up ? 8 : warn ? 2 : 0)); c.lineTo(sx + 4, sy + 4); c.fill();
    }
  }
}

function drawDoors(c) {
  for (const [side, door] of Object.entries(S.room.doors)) {
    const px = DOOR[side][0] * TILE, py = DOOR[side][1] * TILE;
    c.fillStyle = '#2a1e2c'; c.fillRect(px, py, TILE, TILE);
    if (door.locked) {
      c.fillStyle = '#c99a3b'; c.fillRect(px + 2, py + 2, 28, 28);
      c.fillStyle = '#2a1e2c'; circle(c, px + 16, py + 13, 4); c.fill(); c.fillRect(px + 14, py + 14, 4, 10);
    } else if (sealed()) {
      c.fillStyle = '#b9b0a4'; for (let i = 4; i < TILE; i += 8) c.fillRect(px + i, py + 2, 3, 28);
    } else {
      const [sx, sy] = SIDES[side];
      c.fillStyle = '#e9d8a6'; c.beginPath();
      c.moveTo(px + 16 + sx * 9, py + 16 + sy * 9);
      c.lineTo(px + 16 - sx * 4 + sy * 8, py + 16 - sy * 4 + sx * 8);
      c.lineTo(px + 16 - sx * 4 - sy * 8, py + 16 - sy * 4 - sx * 8);
      c.fill();
    }
  }
}

function drawItem(c, it, time) {
  const { x, y } = it;
  if (it.type === 'c') {
    c.fillStyle = it.taken ? '#5a4232' : '#9c5a2e'; c.fillRect(x - 12, y - 7, 24, 17);
    c.fillStyle = '#e3b04b'; c.fillRect(x - 12, y - 2, 24, 3);
    if (it.taken) { c.fillStyle = '#2a1e2c'; c.fillRect(x - 10, y - 11, 20, 8); } else { c.fillStyle = '#7a4320'; c.fillRect(x - 12, y - 11, 24, 8); c.fillStyle = '#ffd166'; c.fillRect(x - 3, y - 5, 6, 8); }
    return;
  }
  if (it.taken) return;
  const bob = reduceMotion ? 0 : Math.sin(time * 4 + x) * 2;
  if (it.type === 'k') {
    c.strokeStyle = '#ffd166'; c.lineWidth = 3; circle(c, x - 5, y + bob, 5); c.stroke(); c.beginPath(); c.moveTo(x, y + bob); c.lineTo(x + 10, y + bob); c.moveTo(x + 7, y + bob); c.lineTo(x + 7, y + 6 + bob); c.stroke();
  } else if (it.type === 'h') {
    c.fillStyle = '#ff6b6b'; circle(c, x - 4, y - 2 + bob, 5); c.fill(); circle(c, x + 4, y - 2 + bob, 5); c.fill();
    c.beginPath(); c.moveTo(x - 9, y + bob); c.lineTo(x, y + 9 + bob); c.lineTo(x + 9, y + bob); c.fill();
  } else if (!S.room.foes.some((f) => f.hp > 0)) {
    c.fillStyle = 'rgba(143,247,208,.3)'; circle(c, x, y, 18 + bob); c.fill();
    c.fillStyle = '#3fd29a'; c.beginPath(); c.moveTo(x, y - 13); c.lineTo(x + 10, y); c.lineTo(x, y + 13); c.lineTo(x - 10, y); c.fill();
    c.fillStyle = '#ffd166'; circle(c, x, y, 4); c.fill();
  }
}

function eyes(c, x, y, gap, color = '#fff3c4') {
  c.fillStyle = color;
  c.fillRect(x - gap - 2, y - 2, 4, 4);
  c.fillRect(x + gap - 2, y - 2, 4, 4);
}

function drawFoe(c, f, time) {
  const { x, y, r } = f;
  c.fillStyle = 'rgba(0,0,0,.28)'; circle(c, x + 2, y + 5, r * 0.9); c.fill();
  const flash = f.hurt > 0;
  const paint = (color) => { c.fillStyle = flash ? '#fff' : color; };
  if (f.type === 'b') {
    paint('#2f7d5d'); circle(c, x, y, r); c.fill();
    c.strokeStyle = '#163c2e'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke();
    eyes(c, x, y - 4, 4);
  } else if (f.type === 'w') {
    const o = reduceMotion ? 0 : Math.sin(time * 6 + x) * 2;
    paint('rgba(150,220,255,.85)'); circle(c, x, y + o, r); c.fill();
    paint('rgba(150,220,255,.4)'); circle(c, x, y + o, r + 5); c.fill();
    eyes(c, x, y + o, 4, '#1c3a57');
  } else if (f.type === 's') {
    paint('#a59a8c'); c.fillRect(x - 11, y - 14, 22, 27);
    paint('#7d7266'); c.fillRect(x - 13, y + 8, 26, 7); c.fillRect(x - 8, y - 18, 16, 5);
    eyes(c, x, y - 6, 5, f.t < 0.5 ? '#ff5d5d' : '#2a1e2c');
    c.fillStyle = f.t < 0.5 ? '#8ff7d0' : '#2a1e2c'; circle(c, x, y + 3, 3); c.fill();
  } else if (f.type === 'g') {
    paint('#b5653f'); roundRect(c, x - r, y - r, r * 2, r * 2, 6); c.fill();
    paint('#8a4a2c'); c.fillRect(x - r - 4, y - 2, 6, 12); c.fillRect(x + r - 2, y - 2, 6, 12);
    eyes(c, x, y - 4, 5);
  } else if (f.type === 'h') {
    const squash = f.mode === 'leap' ? -3 : f.t < 0.3 ? 3 : 0;
    paint('#8a5fb0'); circle(c, x, y + squash, r); c.fill();
    c.fillRect(x - 11, y - 14 + squash, 5, 8); c.fillRect(x + 6, y - 14 + squash, 5, 8);
    eyes(c, x, y - 2 + squash, 4);
  } else {
    drawBoss(c, f, time, paint);
  }
}

function drawBoss(c, f, time, paint) {
  const { x, y, r } = f;
  if (f.type === 'colossus') {
    paint(f.mode === 'aim' ? '#e0784a' : '#a8603c'); roundRect(c, x - r, y - r, r * 2, r * 2, 10); c.fill();
    paint('#e9d8a6'); c.beginPath(); c.moveTo(x - r, y - r + 6); c.lineTo(x - r - 10, y - r - 10); c.lineTo(x - r + 10, y - r); c.moveTo(x + r, y - r + 6); c.lineTo(x + r + 10, y - r - 10); c.lineTo(x + r - 10, y - r); c.fill();
    eyes(c, x, y - 6, 9, f.mode === 'dazed' ? '#2a1e2c' : '#fff3c4');
    paint('#6d3a22'); c.fillRect(x - 12, y + 8, 24, 5);
  } else if (f.type === 'moth') {
    const flap = reduceMotion ? 0 : Math.sin(time * 10) * 6;
    paint('#cdb8ff'); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 40, y - 22 - flap); c.lineTo(x - 30, y + 18 + flap); c.lineTo(x, y); c.lineTo(x + 40, y - 22 - flap); c.lineTo(x + 30, y + 18 + flap); c.fill();
    paint('#6a548f'); circle(c, x, y, 13); c.fill(); c.fillRect(x - 5, y, 10, 22);
    eyes(c, x, y - 4, 5);
  } else if (f.type === 'warden') {
    paint('#4c3b78'); c.beginPath(); c.moveTo(x, y - r - 10); c.lineTo(x + r + 4, y + r); c.lineTo(x - r - 4, y + r); c.fill();
    paint('#e9d8a6'); circle(c, x, y - 2, 9); c.fill();
    eyes(c, x, y - 3, 4, '#7a1f4a');
  } else {
    paint(f.mode === 'aim' ? '#8a2e3b' : '#3b2b36'); circle(c, x, y, r); c.fill();
    paint('#ffb347'); c.beginPath(); c.moveTo(x - 18, y - 16); c.lineTo(x - 20, y - 36); c.lineTo(x - 8, y - 26); c.lineTo(x, y - 40); c.lineTo(x + 8, y - 26); c.lineTo(x + 20, y - 36); c.lineTo(x + 18, y - 16); c.fill();
    eyes(c, x, y - 4, 8, f.mode === 'dazed' ? '#777' : '#ff8a3d');
  }
  if (f.mode === 'dazed') { c.fillStyle = '#ffd166'; for (let i = 0; i < 3; i++) { const a = time * 4 + i * 2.1; circle(c, x + Math.cos(a) * 18, y - r - 6 + Math.sin(a) * 4, 3); c.fill(); } }
}

function drawWarden(c) {
  const p = S.p;
  if (p.swing > 0) {
    const k = 1 - p.swing / SWING;
    const a = p.face - 1.3 + 2.6 * k;
    c.fillStyle = 'rgba(255,250,220,.4)'; c.beginPath(); c.moveTo(p.x, p.y); c.arc(p.x, p.y, REACH, p.face - 1.3, a); c.fill();
    c.strokeStyle = '#eef6ff'; c.lineWidth = 4; c.beginPath(); c.moveTo(p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10); c.lineTo(p.x + Math.cos(a) * REACH, p.y + Math.sin(a) * REACH); c.stroke();
  }
  if (p.safe > 0 && !reduceMotion && Math.floor(p.safe * 12) % 2) c.globalAlpha = 0.4;
  c.save(); c.translate(p.x, p.y);
  c.fillStyle = 'rgba(0,0,0,.3)'; circle(c, 2, 5, 10); c.fill();
  c.rotate(p.face);
  c.fillStyle = '#c4453c'; c.beginPath(); c.moveTo(-4, -9); c.lineTo(-15, 0); c.lineTo(-4, 9); c.fill();
  c.fillStyle = '#1f9d8b'; circle(c, 0, 0, 10); c.fill();
  c.fillStyle = '#f0c9a6'; circle(c, 2, 0, 6); c.fill();
  c.fillStyle = '#e3b04b'; c.fillRect(-4, -7, 5, 14);
  if (p.swing <= 0) { c.fillStyle = '#dfe8f2'; c.fillRect(4, 8, 14, 3); c.fillStyle = '#e3b04b'; c.fillRect(2, 6, 3, 7); }
  c.restore();
  c.globalAlpha = 1;
}

function drawMap(c) {
  const rooms = Object.values(S.rooms);
  for (const r of rooms) {
    c.fillStyle = r === S.room ? '#ffd166' : S.seen.has(r.id) ? 'rgba(233,216,166,.75)' : 'rgba(233,216,166,.28)';
    c.fillRect(8 + r.gx * 11, 8 + r.gy * 9, 9, 7);
  }
}

function drawGame(c, time) {
  c.save();
  if (S.shake > 0 && !reduceMotion) c.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
  S.room.grid.forEach((row, y) => row.forEach((t, x) => drawTile(c, t, x, y)));
  drawDoors(c);
  for (const tx of [3, 11]) {                             // torches
    const flick = reduceMotion ? 0 : Math.sin(time * 9 + tx) * 2;
    c.fillStyle = 'rgba(255,170,60,.22)'; circle(c, centre(tx), 18, 20 + flick); c.fill();
    c.fillStyle = '#ffb347'; circle(c, centre(tx), 14, 5 + flick / 2); c.fill();
    c.fillStyle = '#4a2f22'; c.fillRect(centre(tx) - 2, 17, 4, 10);
  }
  for (const it of S.room.items) drawItem(c, it, time);
  for (const f of S.room.foes) if (f.hp > 0) drawFoe(c, f, time);
  drawWarden(c);
  for (const s of S.room.shots) {
    c.fillStyle = 'rgba(143,247,208,.35)'; circle(c, s.x, s.y, 9); c.fill();
    c.fillStyle = '#d9fff0'; circle(c, s.x, s.y, 4); c.fill();
  }
  c.restore();
  drawMap(c);
  const boss = S.room.foes.find((f) => f.boss && f.hp > 0);
  if (boss) {
    c.fillStyle = 'rgba(20,10,20,.75)'; roundRect(c, W / 2 - 104, H - 26, 208, 18, 8); c.fill();
    c.fillStyle = '#ff7a5c'; roundRect(c, W / 2 - 101, H - 23, 202 * Math.max(0.03, boss.hp / boss.max), 12, 5); c.fill();
  }
}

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
