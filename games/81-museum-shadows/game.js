/* =========================================================
   81 · MUSEUM SHADOWS: game.js
   Slip past night guards and bring the missing treasures home.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 missions · 2 helpers and sound · 3 effects · 4 the museum
             5 guards, sight and rules · 6 drawing · 7 saving · 8 screens
             9 input · 10 canvas size, loop and start-up
   ========================================================= */
'use strict';

const W = 480;
const H = 576;
const INFO = { id: 'museum-shadows', font: '"Palatino Linotype", Palatino, "Book Antiqua", "Noto Serif", serif' };

/* ---------------------------------------------------------
   1. Missions. Every map is 15 × 18 tiles.
     # wall   . floor   s shadow   c display case (you can see over it)
     S start  X way out  T treasure (take them all)   m sketch (bonus)
     K key    L locked door    z laser beam    p laser switch
   guards: path (tiles to walk between), speed (px/s), wait (seconds at each end),
           look (degrees a standing guard turns to; 0 = right, 90 = down)
   cams:   [x, y, from degrees, to degrees, seconds for one sweep]
   coins:  how many coins you may throw    laser: [seconds on, seconds off]
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'The Night Shift', text: 'A forger swapped the treasures. Take the real one back and leave by the green door. Stay out of the light cones.', par: 25, coins: 0,
    guards: [{ path: [[2, 8], [12, 8]], speed: 55, wait: 1.5 }],
    map: [
      '###############',
      '#......T......#',
      '#..c.......c..#',
      '#..c.......c..#',
      '#.............#',
      '####.......####',
      '#.....###.....#',
      '#..m..........#',
      '#.............#',
      '#..........m..#',
      '#.....###.....#',
      '####.......####',
      '#.............#',
      '#..c.......c..#',
      '#..c...m...c..#',
      '#.............#',
      '#X.....S......#',
      '###############'] },
  { name: 'Deep Shadows', text: 'The dark blue floor is shadow. A guard only notices you there from very close.', par: 30, coins: 0,
    guards: [{ path: [[1, 5], [13, 5]], speed: 62, wait: 1 }, { path: [[13, 11], [1, 11]], speed: 58, wait: 1.2 }],
    map: [
      '###############',
      '#m....#T#....m#',
      '#.....#.#.....#',
      '#..ss.....ss..#',
      '#..ss.....ss..#',
      '#.............#',
      '#ss..#####..ss#',
      '#ss..#####..ss#',
      '#....##m##....#',
      '#....##.##....#',
      '#..ss.....ss..#',
      '#.............#',
      '#..ss.....ss..#',
      '#.....###.....#',
      '#.....###.....#',
      '#..c.......c..#',
      '#S...........X#',
      '###############'] },
  { name: 'A Jingle in the Dark', text: 'Press Space to toss a coin. Guards who hear it go and look.', par: 30, coins: 3,
    guards: [{ path: [[7, 5]], look: [90], wait: 4 }, { path: [[2, 11], [12, 11]], speed: 60, wait: 1 }],
    map: [
      '###############',
      '#......T......#',
      '#....c...c....#',
      '###.........###',
      '#.....s.s.....#',
      '#.....#.#.....#',
      '#..m..#.#..m..#',
      '#.....s.s.....#',
      '######...######',
      '#ss.........ss#',
      '#..c.......c..#',
      '#.............#',
      '#..c.......c..#',
      '#ss...###...ss#',
      '#.....###.....#',
      '#..m..........#',
      '#X.....S......#',
      '###############'] },
  { name: 'The Locked Wing', text: 'The gold door needs the gold key. Find it first.', par: 45, coins: 1,
    guards: [{ path: [[1, 4], [6, 4]], speed: 55, wait: 1.5 }, { path: [[8, 9], [13, 9]], speed: 55, wait: 1.5 }, { path: [[2, 13], [12, 13]], speed: 62, wait: 1 }],
    map: [
      '###############',
      '#K....s#s....T#',
      '#..c...#...c..#',
      '#..c...#...c..#',
      '#......#......#',
      '#ss....#....ss#',
      '#......#......#',
      '###..#####L####',
      '#......#......#',
      '#..m...s......#',
      '#......#...m..#',
      '#####.....#####',
      '#ss.........ss#',
      '#.............#',
      '#..c..###..c..#',
      '#ss...###...ss#',
      '#S.....m.....X#',
      '###############'] },
  { name: 'The Glass Eyes', text: 'Cameras sweep back and forth. Cross behind them.', par: 40, coins: 1,
    guards: [{ path: [[2, 9], [12, 9]], speed: 66, wait: 0.8 }],
    cams: [[1, 4, -20, 80, 4], [13, 13, 160, 260, 4.5]],
    map: [
      '###############',
      '#m....sTs....m#',
      '#.....c.c.....#',
      '#.............#',
      '#.....###.....#',
      '#ss...###...ss#',
      '#.............#',
      '#####..s..#####',
      '#.............#',
      '#.............#',
      '#..c.......c..#',
      '#####..s..#####',
      '#ss.........ss#',
      '#.............#',
      '#.....###.....#',
      '#..m..###.....#',
      '#X.....S......#',
      '###############'] },
  { name: 'Red Threads', text: 'Laser beams blink. Cross while they are dark, or find the switch.', par: 45, coins: 1, laser: [2, 2],
    guards: [{ path: [[3, 2], [11, 2]], speed: 58, wait: 1.5 }, { path: [[13, 14], [1, 14]], speed: 60, wait: 1 }],
    map: [
      '###############',
      '#T...........T#',
      '#.............#',
      '#ss..#####..ss#',
      '#....#mpm#....#',
      '#....#...#....#',
      '#zzzz##.##zzzz#',
      '#.............#',
      '#..c...s...c..#',
      '#.............#',
      '######zzz######',
      '#.............#',
      '#..ss.....ss..#',
      '#.............#',
      '#.............#',
      '#..##..s..##..#',
      '#S..m.......X.#',
      '###############'] },
  { name: 'Two Keepers', text: 'Two treasures, two pairs of eyes in every hall.', par: 55, coins: 2,
    guards: [{ path: [[1, 3], [13, 3]], speed: 64, wait: 1 }, { path: [[4, 8], [4, 12]], speed: 45, wait: 2 }, { path: [[10, 12], [10, 8]], speed: 45, wait: 2 }, { path: [[13, 15], [3, 15]], speed: 60, wait: 1.5 }],
    map: [
      '###############',
      '#T..s..#..s..T#',
      '#...s..#..s...#',
      '#.............#',
      '#ss..ss.ss..ss#',
      '###.###.###.###',
      '#m...........m#',
      '#..##..s..##..#',
      '#.....###.....#',
      '#ss...#m#...ss#',
      '#.....#.#.....#',
      '#..##.....##..#',
      '#.............#',
      '###..#####..###',
      '#ss.........ss#',
      '#.............#',
      '#X..c..S..c...#',
      '###############'] },
  { name: 'The Long Gallery', text: 'A camera, a key and a long walk past the portraits.', par: 60, coins: 2,
    guards: [{ path: [[3, 2], [3, 14]], speed: 58, wait: 1 }, { path: [[11, 14], [11, 2]], speed: 58, wait: 1 }, { path: [[6, 9], [8, 9]], speed: 30, wait: 2.5 }],
    cams: [[7, 1, 40, 140, 4]],
    map: [
      '###############',
      '#K....#.#....T#',
      '#..s..#.#..s..#',
      '#.....s.s.....#',
      '#ss#.......#ss#',
      '#..#.......#..#',
      '#.....c.c.....#',
      '#ss#.......#ss#',
      '#..#..s.s..#..#',
      '#.............#',
      '#ss#.......#ss#',
      '#..#.......#..#',
      '#.....c.c.....#',
      '#ss#...m...#ss#',
      '#.............#',
      '####L#####....#',
      '#m...S.....m.X#',
      '###############'] },
  { name: 'Vault of Stars', text: 'Beams, cameras and a locked vault. Patience wins.', par: 70, coins: 2, laser: [1.8, 2.2],
    guards: [{ path: [[1, 7], [13, 7]], speed: 68, wait: 0.8 }, { path: [[13, 12], [1, 12]], speed: 64, wait: 0.8 }, { path: [[2, 2], [5, 4]], speed: 35, wait: 2 }],
    cams: [[13, 1, 90, 180, 3.5]],
    map: [
      '###############',
      '#m....s#......#',
      '#......#..c.c.#',
      '#......L......#',
      '#......#..cTc.#',
      '##..####......#',
      '#ss.........ss#',
      '#.............#',
      '#..##..s..##..#',
      '####zzz#zzz####',
      '#ss...s#s...ss#',
      '#.....m#......#',
      '#.............#',
      '#..##.....##..#',
      '#ss...###...ss#',
      '#K....###....m#',
      '#S...........X#',
      '###############'] },
  { name: 'The Crown of Dawn', text: 'The last and greatest treasure. Bring home all three before sunrise.', par: 100, coins: 3, laser: [2, 2.5],
    guards: [{ path: [[1, 4], [13, 4]], speed: 66, wait: 1 }, { path: [[3, 8], [3, 11]], speed: 40, wait: 2 }, { path: [[11, 11], [11, 8]], speed: 40, wait: 2 }, { path: [[13, 13], [1, 13]], speed: 70, wait: 1 }],
    cams: [[7, 1, 30, 150, 4], [1, 15, -60, 30, 4]],
    map: [
      '###############',
      '#T.s..#.#..s.T#',
      '#..s..#.#..s..#',
      '#.....s.s.....#',
      '#.............#',
      '#ss##.....##ss#',
      '###..##z##..###',
      '#K...#mTm#...p#',
      '#....#...#....#',
      '#ss..##L##..ss#',
      '#.............#',
      '#..s.......s..#',
      '#zz###...###zz#',
      '#.............#',
      '#ss..#.s.#..ss#',
      '#....#...#....#',
      '#X.m...S......#',
      '###############'] },
];
const EXTRA = null;
const starRules = () => ['Bring the treasures out', 'Collect every sketch', 'Never be noticed'];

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
   4. The museum
   --------------------------------------------------------- */
const TILE = 32;
const COLS = 15;
const ROWS = 18;
const SPEED = 120;               // your walking speed
const HALF = 10;                 // half the width of the player
const FOV = 70 * Math.PI / 180;
const RANGE = 4.2 * TILE;
let S = null;

const centre = (i) => i * TILE + TILE / 2;
const tileOf = (v) => Math.floor(v / TILE);
const at = (tx, ty) => (ty >= 0 && ty < ROWS && tx >= 0 && tx < COLS ? S.grid[ty][tx] : '#');
const blocksWalk = (tx, ty) => { const t = at(tx, ty); return t === '#' || t === 'c' || (t === 'L' && !S.key); };
const blocksSight = (tx, ty) => { const t = at(tx, ty); return t === '#' || (t === 'L' && !S.key); };

function setupLevel(level) {
  S = {
    level, grid: level.map.map((r) => [...r]), time: 0, items: [], guards: [], cams: [], coin: null, route: [],
    coins: level.coins, key: false, lasersOff: false, alert: 0, worst: 0, score: 0, p: null, exit: null,
  };
  S.grid.forEach((row, y) => row.forEach((t, x) => {
    if (t === 'S') S.p = { x: centre(x), y: centre(y), face: -Math.PI / 2, step: 0 };
    if (t === 'X') S.exit = { x: centre(x), y: centre(y) };
    if ('TmKp'.includes(t)) S.items.push({ type: t, x: centre(x), y: centre(y), taken: false });
  }));
  S.guards = level.guards.map((g) => {
    const [a, b] = g.path;
    const face = g.look ? g.look[0] * Math.PI / 180 : Math.atan2(b[1] - a[1], b[0] - a[0]);
    return { def: g, x: centre(a[0]), y: centre(a[1]), face, want: face, goal: g.path.length > 1 ? 1 : 0, wait: g.wait, look: 0, mode: 'patrol', walk: [], seen: false };
  });
  S.cams = (level.cams || []).map(([x, y, from, to, sweep]) => ({ x: centre(x), y: centre(y), from: from * Math.PI / 180, to: to * Math.PI / 180, sweep, face: from * Math.PI / 180, seen: false }));
}

const treasures = () => S.items.filter((i) => i.type === 'T');
const sketches = () => S.items.filter((i) => i.type === 'm');
const lasersLit = () => !S.lasersOff && !!S.level.laser && S.time % (S.level.laser[0] + S.level.laser[1]) < S.level.laser[0];

/** Shortest way over the floor, as a list of tiles. Empty if there is none. */
function findPath(from, to) {
  const id = (x, y) => y * COLS + x;
  const start = id(from[0], from[1]), end = id(to[0], to[1]);
  const before = new Map([[start, -1]]);
  const queue = [start];
  for (let q = 0; q < queue.length && !before.has(end); q++) {
    const x = queue[q] % COLS, y = Math.floor(queue[q] / COLS);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = id(x + dx, y + dy);
      if (before.has(n) || blocksWalk(x + dx, y + dy)) continue;
      before.set(n, queue[q]);
      queue.push(n);
    }
  }
  const path = [];
  if (!before.has(end)) return path;
  for (let n = end; n !== start; n = before.get(n)) path.unshift([n % COLS, Math.floor(n / COLS)]);
  return path;
}

/* ---------------------------------------------------------
   5. Guards, sight and rules
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  movePlayer(dt);
  takeThings();
  if (S.coin) {
    S.coin.t += dt;
    if (S.coin.t > 1.5) S.coin = null;
  }

  let rate = 0;
  for (const g of S.guards) {
    g.seen = canSee(g.x, g.y, g.face, RANGE);
    if (g.seen) {
      rate = Math.max(rate, 1.1 + 2.2 * Math.max(0, 1 - Math.hypot(S.p.x - g.x, S.p.y - g.y) / RANGE));
      g.want = Math.atan2(S.p.y - g.y, S.p.x - g.x);      // a suspicious guard stops and stares
    } else if (!(S.alert > 0.25 && g.stare)) moveGuard(g, dt);
    g.stare = g.seen || (g.stare && S.alert > 0.25);
    const turn = Math.atan2(Math.sin(g.want - g.face), Math.cos(g.want - g.face));
    g.face += clamp(turn, -5 * dt, 5 * dt);
  }
  for (const c of S.cams) {
    const k = (S.time / c.sweep) % 2;
    c.face = lerp(c.from, c.to, k > 1 ? 2 - k : k);
    c.seen = canSee(c.x, c.y, c.face, RANGE);
    if (c.seen) rate = Math.max(rate, 1.4);
  }

  const before = S.alert;
  S.alert = clamp(S.alert + (rate ? rate : -0.45) * dt, 0, 1);
  S.worst = Math.max(S.worst, S.alert);
  if (rate && before === 0) sound.tone(660, 0.18, 'square', 0.1, 990);
  if (S.alert >= 1) return caught('A guard saw you');
  if (lasersLit() && at(tileOf(S.p.x), tileOf(S.p.y)) === 'z') { S.worst = 1; return caught('You touched a laser beam'); }

  if (Math.hypot(S.p.x - S.exit.x, S.p.y - S.exit.y) < 12 && treasures().every((i) => i.taken)) getAway();
}

/** Is the player inside this cone, with nothing in the way? */
function canSee(x, y, face, range) {
  const dx = S.p.x - x, dy = S.p.y - y;
  const d = Math.hypot(dx, dy);
  if (d > range) return false;
  const dark = at(tileOf(S.p.x), tileOf(S.p.y)) === 's';
  if (dark && d > 46) return false;
  if (d > 22 && Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - face), Math.cos(Math.atan2(dy, dx) - face))) > FOV / 2) return false;
  return rayLength(x, y, dx / (d || 1), dy / (d || 1), d) >= d;
}

/** How far a look reaches in a direction before a wall stops it. */
function rayLength(x, y, ux, uy, max) {
  for (let d = 4; d < max; d += 4) if (blocksSight(tileOf(x + ux * d), tileOf(y + uy * d))) return d;
  return max;
}

/** Walks one guard towards a tile. True once there. */
function walkTo(g, tile, speed, dt) {
  const dx = centre(tile[0]) - g.x, dy = centre(tile[1]) - g.y;
  const d = Math.hypot(dx, dy);
  if (d <= speed * dt + 0.001) { g.x = centre(tile[0]); g.y = centre(tile[1]); return true; }
  g.x += dx / d * speed * dt;
  g.y += dy / d * speed * dt;
  g.want = Math.atan2(dy, dx);
  return false;
}

function moveGuard(g, dt) {
  const def = g.def, speed = def.speed || 55;
  if (g.mode === 'go' || g.mode === 'back') {             // on the way to a noise, or home again
    if (!g.walk.length) {
      if (g.mode === 'go') { g.mode = 'listen'; g.wait = 3; } else { g.mode = 'patrol'; g.wait = 0.5; if (def.look) g.want = def.look[g.look] * Math.PI / 180; }
    } else if (walkTo(g, g.walk[0], speed, dt)) g.walk.shift();
    return;
  }
  if (g.mode === 'listen') {
    g.wait -= dt;
    if (g.wait > 0) { g.want += 1.6 * dt; return; }
    g.mode = 'back';
    g.walk = findPath([tileOf(g.x), tileOf(g.y)], g.home);
    return;
  }
  if (g.wait > 0) { g.wait -= dt; return; }
  if (def.path.length > 1) {
    if (walkTo(g, def.path[g.goal], speed, dt)) { g.goal = (g.goal + 1) % def.path.length; g.wait = def.wait; }
  } else {
    g.look = (g.look + 1) % def.look.length;
    g.want = def.look[g.look] * Math.PI / 180;
    g.wait = def.wait;
  }
}

/** Throws a coin the way you are facing. Guards close to where it lands go to look. */
function throwCoin() {
  if (S.coins <= 0) return;
  S.coins--;
  const ux = Math.cos(S.p.face), uy = Math.sin(S.p.face);
  let x = S.p.x, y = S.p.y;
  for (let d = 8; d <= 4 * TILE; d += 8) {
    const nx = S.p.x + ux * d, ny = S.p.y + uy * d;
    if (blocksSight(tileOf(nx), tileOf(ny))) break;
    if (!blocksWalk(tileOf(nx), tileOf(ny))) { x = nx; y = ny; }
  }
  S.coin = { x, y, t: 0 };
  sound.tone(1500, 0.1, 'sine', 0.2, 2100);
  sound.tone(1900, 0.12, 'sine', 0.14, 0, 0.12);
  const spot = [tileOf(x), tileOf(y)];
  for (const g of S.guards) {
    if (Math.hypot(g.x - x, g.y - y) > 5.5 * TILE) continue;
    const here = [tileOf(g.x), tileOf(g.y)];
    if (g.mode === 'patrol') g.home = here;
    g.walk = findPath(here, spot);
    g.mode = 'go';
  }
}

/** Is the box at this spot inside something solid? */
function bumps(x, y) {
  for (const cx of [x - HALF, x + HALF - 0.01]) for (const cy of [y - HALF, y + HALF - 0.01]) if (blocksWalk(tileOf(cx), tileOf(cy))) return true;
  return false;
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
  p.face = Math.atan2(dy, dx);
  p.step += step;
  let moved = false;
  if (dx && !bumps(p.x + dx * step, p.y)) { p.x += dx * step; moved = true; }
  if (dy && !bumps(p.x, p.y + dy * step)) { p.y += dy * step; moved = true; }
  if (!moved) {                                           // caught on a corner: slide round it
    if (!dy) { const off = centre(tileOf(p.y)) - p.y; if (off && !bumps(p.x + dx * step, centre(tileOf(p.y)))) p.y += clamp(off, -step, step); }
    if (!dx) { const off = centre(tileOf(p.x)) - p.x; if (off && !bumps(centre(tileOf(p.x)), p.y + dy * step)) p.x += clamp(off, -step, step); }
  }
}

function takeThings() {
  for (const it of S.items) {
    if (it.taken || Math.hypot(S.p.x - it.x, S.p.y - it.y) > 16) continue;
    it.taken = true;
    let say = 'Sketch!';
    if (it.type === 'T') { say = 'Treasure!'; S.score += 500; }
    if (it.type === 'm') S.score += 150;
    if (it.type === 'K') { say = 'The gold key'; S.key = true; }
    if (it.type === 'p') { say = 'Lasers off'; S.lasersOff = true; }
    floatText(say, it.x, it.y - 14, '#ffe3a3');
    burst(it.x, it.y, '#ffe3a3', 12, 100, 3);
    sound.tone(it.type === 'T' ? 523 : 784, 0.25, 'triangle', 0.2, it.type === 'T' ? 1047 : 1175);
  }
}

const starsFor = (allSketches, worst) => 1 + (allSketches ? 1 : 0) + (worst < 0.3 ? 1 : 0);

function getAway() {
  const all = sketches().every((i) => i.taken);
  S.score += Math.max(0, Math.round((S.level.par * 2 - S.time) * 10)) + (S.worst < 0.3 ? 500 : 0);
  endLevel({ stars: starsFor(all, S.worst), score: S.score, title: 'Home safe!', reason: `${formatTime(S.time)}, ${sketches().filter((i) => i.taken).length} of ${sketches().length} sketches` });
}

function caught(reason) {
  sound.noise(0.25, 0.25, 900);
  endLevel({ stars: 0, score: S.score, title: 'Caught!', reason });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') throwCoin(); }
/** A tap or click walks there. Tapping where you stand stops you. */
function onPointer(type, x, y) {
  if (type !== 'down') return;
  const goal = [tileOf(x), tileOf(y)];
  const here = [tileOf(S.p.x), tileOf(S.p.y)];
  if (blocksWalk(goal[0], goal[1])) return;
  const path = findPath(here, goal);
  S.route = [here, ...path];
}

const hudValues = () => [['Treasure', treasures().filter((i) => i.taken).length + '/' + treasures().length], ['Sketches', sketches().filter((i) => i.taken).length + '/' + sketches().length], ['Time', formatTime(S.time)], ['Coins', S.coins]];

/* ---------------------------------------------------------
   6. Drawing: ink-blue halls, brass and lantern light
   --------------------------------------------------------- */
function drawCone(c, x, y, face, seen) {
  c.fillStyle = seen ? 'rgba(255,80,80,.42)' : 'rgba(255,214,120,.2)';
  c.beginPath();
  c.moveTo(x, y);
  for (let i = 0; i <= 24; i++) {
    const a = face - FOV / 2 + FOV * i / 24;
    const d = rayLength(x, y, Math.cos(a), Math.sin(a), RANGE);
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath();
  c.fill();
}

function drawTile(c, t, x, y) {
  const px = x * TILE, py = y * TILE;
  if (t === '#') {
    c.fillStyle = '#4a3550'; c.fillRect(px, py, TILE, TILE);
    c.fillStyle = '#6a4d68'; c.fillRect(px, py, TILE, 6);
    if (at(x, y + 1) !== '#' && x % 3 === 1 && y < ROWS - 1) { c.fillStyle = '#c9a25a'; c.fillRect(px + 7, py + 11, 18, 14); c.fillStyle = (x + y) % 2 ? '#3f7a78' : '#8a4350'; c.fillRect(px + 10, py + 14, 12, 8); }
    return;
  }
  c.fillStyle = (x + y) % 2 ? '#2e3a5c' : '#334064';
  c.fillRect(px, py, TILE, TILE);
  if (t === 's') { c.fillStyle = 'rgba(6,8,22,.68)'; c.fillRect(px, py, TILE, TILE); }
  if (t === 'c') {
    c.fillStyle = '#8a6a3c'; c.fillRect(px + 3, py + 8, 26, 21);
    c.fillStyle = 'rgba(160,220,255,.45)'; c.fillRect(px + 6, py + 3, 20, 18);
    c.fillStyle = '#e8d6a8'; circle(c, px + 16, py + 13, 4); c.fill();
  }
  if (t === 'L') {
    c.fillStyle = S.key ? 'rgba(201,162,90,.25)' : '#c9a25a'; c.fillRect(px + 1, py + 1, 30, 30);
    if (!S.key) { c.fillStyle = '#4a3550'; circle(c, px + 16, py + 13, 4); c.fill(); c.fillRect(px + 14, py + 14, 4, 10); }
  }
  if (t === 'z') {
    c.fillStyle = '#c9a25a'; c.fillRect(px, py + 13, 3, 6); c.fillRect(px + 29, py + 13, 3, 6);
    if (lasersLit()) { c.fillStyle = 'rgba(255,60,90,.35)'; c.fillRect(px, py + 12, TILE, 8); c.fillStyle = '#ff5d73'; c.fillRect(px, py + 15, TILE, 2); }
    else if (!S.lasersOff) { c.fillStyle = 'rgba(255,93,115,.25)'; for (let i = 4; i < TILE; i += 8) c.fillRect(px + i, py + 15, 3, 2); }
  }
}

function drawItem(c, it, time) {
  const bob = reduceMotion ? 0 : Math.sin(time * 3 + it.x) * 2;
  const { x } = it, y = it.y + bob;
  if (it.type === 'T') {
    c.fillStyle = 'rgba(255,220,130,.25)'; circle(c, x, y, 15); c.fill();
    c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(x - 10, y + 7); c.lineTo(x - 10, y - 7); c.lineTo(x - 4, y - 1); c.lineTo(x, y - 10); c.lineTo(x + 4, y - 1); c.lineTo(x + 10, y - 7); c.lineTo(x + 10, y + 7); c.fill();
  } else if (it.type === 'm') {
    c.fillStyle = '#f2e8d0'; c.fillRect(x - 7, y - 9, 14, 18);
    c.strokeStyle = '#8a4350'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 4, y + 4); c.lineTo(x, y - 4); c.lineTo(x + 4, y + 2); c.stroke();
  } else if (it.type === 'K') {
    c.strokeStyle = '#ffd166'; c.lineWidth = 3; circle(c, x - 5, y, 5); c.stroke(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 10, y); c.moveTo(x + 7, y); c.lineTo(x + 7, y + 6); c.stroke();
  } else {
    c.fillStyle = '#9aa4bd'; c.fillRect(x - 9, y - 9, 18, 18); c.fillStyle = '#ff5d73'; circle(c, x, y, 4); c.fill();
  }
}

function drawGame(c, time) {
  c.fillStyle = '#1b2140';
  c.fillRect(0, 0, W, H);
  S.grid.forEach((row, y) => row.forEach((t, x) => drawTile(c, t, x, y)));

  const open = treasures().every((i) => i.taken);
  const { x: ex, y: ey } = S.exit;
  c.fillStyle = open ? '#3fd29a' : '#2b6655'; c.fillRect(ex - 14, ey - 14, 28, 28);
  c.fillStyle = open ? '#0d3b2c' : '#9fc7ba'; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'center'; c.fillText('EXIT', ex, ey + 4);

  for (const it of S.items) if (!it.taken) drawItem(c, it, time);
  for (const g of S.guards) drawCone(c, g.x, g.y, g.face, g.seen);
  for (const cam of S.cams) {
    drawCone(c, cam.x, cam.y, cam.face, cam.seen);
    c.save(); c.translate(cam.x, cam.y); c.rotate(cam.face);
    c.fillStyle = '#c7cddd'; c.fillRect(-8, -6, 14, 12); c.fillStyle = cam.seen ? '#ff5d5d' : '#1b2140'; circle(c, 7, 0, 4); c.fill();
    c.restore();
  }
  if (S.coin) {
    c.fillStyle = '#ffd166'; circle(c, S.coin.x, S.coin.y, 4); c.fill();
    c.strokeStyle = `rgba(255,224,150,${1 - S.coin.t / 1.5})`; c.lineWidth = 2;
    circle(c, S.coin.x, S.coin.y, reduceMotion ? 20 : 8 + (S.coin.t * 60) % 50); c.stroke();
  }
  for (const g of S.guards) {
    c.save(); c.translate(g.x, g.y); c.rotate(g.face);
    c.fillStyle = '#8a4350'; circle(c, 0, 0, 11); c.fill();
    c.fillStyle = '#e8b896'; circle(c, 2, 0, 6); c.fill();
    c.fillStyle = '#241a2e'; c.fillRect(-4, -7, 6, 14);
    c.fillStyle = '#ffe3a3'; c.fillRect(9, 4, 7, 4);
    c.restore();
    if (g.seen || g.mode === 'go' || g.mode === 'listen') { c.fillStyle = g.seen ? '#ff5d5d' : '#ffd166'; c.font = 'bold 18px ' + INFO.font; c.fillText(g.seen ? '!' : '?', g.x, g.y - 15); }
  }

  const p = S.p;
  c.save(); c.translate(p.x, p.y);
  c.fillStyle = 'rgba(0,0,0,.35)'; circle(c, 1, 3, 10); c.fill();
  c.rotate(p.face);
  c.fillStyle = '#1fb5a8'; circle(c, 0, 0, 9); c.fill();
  c.fillStyle = '#0f4f55'; c.fillRect(-9, -5, 6, 10);
  c.fillStyle = '#f0c9a6'; circle(c, 2, 0, 5); c.fill();
  c.fillStyle = '#10142a'; c.fillRect(3, -5, 3, 10);
  c.restore();
  c.strokeStyle = '#9ff5ea'; c.lineWidth = 1.5; circle(c, p.x, p.y, 12); c.stroke();

  if (S.alert > 0) {
    c.fillStyle = 'rgba(10,8,20,.75)'; roundRect(c, W / 2 - 82, 8, 164, 16, 8); c.fill();
    c.fillStyle = S.alert > 0.6 ? '#ff5d5d' : '#ffd166'; roundRect(c, W / 2 - 79, 11, 158 * S.alert, 10, 5); c.fill();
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
