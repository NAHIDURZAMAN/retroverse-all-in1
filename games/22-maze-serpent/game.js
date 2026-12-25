/* =========================================================
   22 · MAZE SERPENT: game.js
   Snake in a maze: tunnels, portals, beetles and a locked gate.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building a maze
             → moving → drawing → shared shell
   ========================================================= */
'use strict';

const COLS = 24;
const ROWS = 18;
const CELL = 32;
const W = COLS * CELL;
const H = ROWS * CELL;
const INFO = { id: 'maze-serpent', font: 'Optima, Candara, "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels. Walls are rectangles of cells: [x, y, width, height].
   open: true = no outer wall, you come back on the other side
   portals: two cells joined together · beetles: walk from a to b and back
   start: head cell and direction · gate: the exit · figs: how many to eat
   speed: cells per second · par: seconds for the time star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Temple Yard', text: 'Eat six figs. Then the gate opens: slip through it to finish.', walls: [[7, 5, 1, 8], [16, 5, 1, 8]],
    start: [3, 15, 1, 0], gate: [12, 1], figs: 6, speed: 6, par: 28 },
  { name: 'Four Pillars', text: 'Mind the four thick pillars.', walls: [[5, 4, 4, 3], [15, 4, 4, 3], [5, 11, 4, 3], [15, 11, 4, 3]],
    start: [3, 8, 1, 0], gate: [12, 16], figs: 8, speed: 6.5, par: 38 },
  { name: 'Open Water', text: 'No outer walls! Leave on one side and you return on the other.', walls: [[0, 0, 5, 1], [0, 0, 1, 4], [19, 0, 5, 1], [23, 0, 1, 4], [0, 17, 5, 1], [0, 14, 1, 4], [19, 17, 5, 1], [23, 14, 1, 4], [9, 8, 6, 2]],
    open: true, start: [4, 12, 1, 0], gate: [12, 6], figs: 9, speed: 7, par: 30 },
  { name: 'The Long Halls', text: 'Long corridors with a way round at each end.', walls: [[3, 4, 14, 1], [7, 7, 14, 1], [3, 10, 14, 1], [7, 13, 14, 1]],
    start: [3, 2, 1, 0], gate: [21, 15], figs: 9, speed: 7, par: 45 },
  { name: 'Twin Portals', text: 'A wall cuts the temple in two. Only the portals lead across.', walls: [[12, 1, 1, 16], [5, 6, 3, 1], [17, 11, 3, 1]],
    portals: [[9, 3], [15, 14]], start: [3, 14, 1, 0], gate: [20, 3], figs: 9, speed: 7, par: 38 },
  { name: 'Beetle Walk', text: 'Scarab beetles walk up and down. Never touch one with your head.', walls: [[5, 5, 1, 8], [18, 5, 1, 8]],
    beetles: [[9, 3, 9, 14], [14, 14, 14, 3]], start: [2, 15, 1, 0], gate: [12, 1], figs: 9, speed: 7, par: 38 },
  { name: 'The Cross', text: 'Four rooms, joined in the middle and around the edge.', walls: [[11, 3, 2, 4], [11, 11, 2, 4], [4, 8, 5, 2], [15, 8, 5, 2]],
    open: true, beetles: [[2, 2, 2, 15]], start: [6, 13, 1, 0], gate: [11, 8], figs: 11, speed: 7.5, par: 40 },
  { name: 'Spiral Shrine', text: 'The gate waits in the heart of a spiral.', walls: [[4, 3, 16, 1], [19, 4, 1, 11], [4, 14, 15, 1], [4, 7, 1, 7], [5, 7, 10, 1], [14, 8, 1, 3]],
    start: [2, 16, 1, 0], gate: [10, 11], figs: 10, speed: 7.5, par: 68 },
  { name: 'Portal Garden', text: 'Beetles, open edges and a pair of portals.', walls: [[6, 4, 1, 10], [17, 4, 1, 10], [10, 6, 4, 1], [10, 11, 4, 1]],
    open: true, portals: [[3, 9], [20, 9]], beetles: [[8, 8, 15, 8], [15, 2, 8, 2]], start: [2, 15, 1, 0], gate: [12, 9], figs: 12, speed: 8, par: 38 },
  { name: "Serpent King's Maze", text: 'The great maze: narrow, quick and guarded.', walls: [[3, 3, 7, 1], [14, 3, 7, 1], [3, 4, 1, 4], [20, 4, 1, 4], [7, 6, 10, 1], [3, 10, 1, 5], [20, 10, 1, 5], [3, 14, 7, 1], [14, 14, 7, 1], [7, 11, 10, 1]],
    beetles: [[6, 8, 17, 8], [17, 9, 6, 9]], start: [2, 16, 1, 0], gate: [12, 4], figs: 14, speed: 8.5, par: 55 },
];
const EXTRA = null;
const starRules = (l) => ['Eat every fig and leave through the gate', 'Never crash', `Finish within ${formatTime(l.par)}`];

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
   Building a maze. Cells are numbers: key = y × COLS + x,
   so a Set can answer "is there a wall here?" at once.
   --------------------------------------------------------- */
const key = (x, y) => y * COLS + x;
const GROW = 2;                // cells gained per fig
const START_LENGTH = 4;
let S = null;

function buildWalls(level) {
  const walls = new Set();
  const add = ([x, y, w, h]) => {
    for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) walls.add(key(i, j));
  };
  level.walls.forEach(add);
  if (!level.open) [[0, 0, COLS, 1], [0, ROWS - 1, COLS, 1], [0, 0, 1, ROWS], [COLS - 1, 0, 1, ROWS]].forEach(add);
  return walls;
}

function setupLevel(level) {
  S = {
    level, walls: buildWalls(level), eaten: 0, lives: 3, time: 0, score: 0, open: false,
    beetles: (level.beetles || []).map(([ax, ay, bx, by]) => ({
      x: ax, y: ay, px: ax, py: ay, ax, ay, bx, by, dx: Math.sign(bx - ax), dy: Math.sign(by - ay),
    })),
    fig: null, wait: 1,
  };
  placeSerpent();
  placeFig();
}

/** Puts the serpent back on its start cell. Eaten figs stay eaten. */
function placeSerpent() {
  const [x, y, dx, dy] = S.level.start;
  S.body = Array.from({ length: START_LENGTH }, () => ({ x, y }));    // body[0] is the head
  S.old = S.body.map((p) => ({ ...p }));
  S.dir = { x: dx, y: dy };
  S.turns = [];
  S.grow = 0;
  S.progress = 0;       // 0 … 1: how far into the next cell
  S.wait = 1;
}

/** A fig falls on a random free cell that is not in a dead corner or on a beetle's path. */
function placeFig() {
  const taken = new Set(S.body.map((p) => key(p.x, p.y)));
  const free = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (S.walls.has(key(x, y)) || taken.has(key(x, y)) || portalExit(x, y) || isGate(x, y)) continue;
      if (S.beetles.some((b) => (x === b.ax && b.ax === b.bx) || (y === b.ay && b.ay === b.by))) continue;
      const exits = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !S.walls.has(key((x + dx + COLS) % COLS, (y + dy + ROWS) % ROWS)));
      if (exits.length >= 2) free.push({ x, y });
    }
  }
  S.fig = pick(free);
}

const isGate = (x, y) => S.level.gate[0] === x && S.level.gate[1] === y;

/** The cell on the other side if (x, y) is a portal, otherwise null. */
function portalExit(x, y) {
  const p = S.level.portals;
  if (!p) return null;
  if (p[0][0] === x && p[0][1] === y) return p[1];
  if (p[1][0] === x && p[1][1] === y) return p[0];
  return null;
}

/** Where a step leads: round the edge of an open maze, and through portals. */
function nextCell(from, dir) {
  let x = (from.x + dir.x + COLS) % COLS;
  let y = (from.y + dir.y + ROWS) % ROWS;
  const exit = portalExit(x, y);
  if (exit) { x = exit[0]; y = exit[1]; }
  return { x, y };
}

/* ---------------------------------------------------------
   Moving: the serpent lives on cells; drawing slides between them
   --------------------------------------------------------- */
function turn(dx, dy) {
  // Compare with the last turn still waiting, so two quick turns both count
  const last = S.turns[S.turns.length - 1] || S.dir;
  if (dx === -last.x && dy === -last.y) return;      // no U-turns
  if (dx === last.x && dy === last.y) return;
  if (S.turns.length < 2) S.turns.push({ x: dx, y: dy });
}

function moveBeetles() {
  for (const b of S.beetles) {
    b.px = b.x;
    b.py = b.y;
    const atEnd = (b.x === b.bx && b.y === b.by && Math.sign(b.bx - b.ax) === b.dx && Math.sign(b.by - b.ay) === b.dy) ||
      (b.x === b.ax && b.y === b.ay && Math.sign(b.ax - b.bx) === b.dx && Math.sign(b.ay - b.by) === b.dy);
    const blocked = S.body.some((p, i) => i > 0 && p.x === b.x + b.dx && p.y === b.y + b.dy);
    if (atEnd || blocked) { b.dx = -b.dx; b.dy = -b.dy; } else { b.x += b.dx; b.y += b.dy; }
  }
}

function tick() {
  S.ticks = (S.ticks || 0) + 1;
  if (S.turns.length) S.dir = S.turns.shift();
  const head = nextCell(S.body[0], S.dir);
  if (S.ticks % 2 === 0) moveBeetles();              // beetles are half as fast
  else S.beetles.forEach((b) => { b.px = b.x; b.py = b.y; });

  // The tail tip moves away in this same tick, so it doesn't count (unless the serpent grows)
  const solid = S.grow > 0 ? S.body : S.body.slice(0, -1);
  const bitten = solid.some((p, i) => i > 0 && p.x === head.x && p.y === head.y);
  if (S.walls.has(key(head.x, head.y)) || bitten || onBeetle(head)) { crash(); return; }

  S.old = S.body.map((p) => ({ ...p }));
  S.body.unshift(head);
  if (S.grow > 0) S.grow--; else S.body.pop();

  if (S.fig && head.x === S.fig.x && head.y === S.fig.y) eat();
  else if (S.open && isGate(head.x, head.y)) leave();
}

const onBeetle = (p) => S.beetles.some((b) => (b.x === p.x && b.y === p.y) || (b.px === p.x && b.py === p.y));
const center = (p) => [p.x * CELL + CELL / 2, p.y * CELL + CELL / 2];

function eat() {
  S.eaten++;
  S.grow += GROW;
  S.score += 50;
  burst(...center(S.fig), '#8e3b6d', 12);
  sound.tone(300, 0.1, 'triangle', 0.25, 600);
  if (S.eaten >= S.level.figs) {
    S.fig = null;
    S.open = true;
    floatText('The gate is open!', W / 2, H / 2, '#c4552d');
    sound.tone(523, 0.3, 'triangle', 0.2, 1046, 0.1);
  } else {
    placeFig();
  }
}

function crash() {
  S.lives--;
  burst(...center(S.body[0]), '#c4552d', 20, 200);
  sound.noise(0.3, 0.4, 900);
  if (S.lives <= 0) {
    endLevel({ stars: 0, score: S.score, title: 'The serpent sleeps', reason: `${S.eaten} of ${S.level.figs} figs eaten` });
    return;
  }
  placeSerpent();
  // A fig may now lie under the serpent, and that is fine: only the gate matters there
}

const starsFor = (lives, time, par) => 1 + (lives === 3 ? 1 : 0) + (time <= par ? 1 : 0);

function leave() {
  S.score += S.lives * 100 + Math.max(0, Math.round((S.level.par - S.time) * 5));
  endLevel({ stars: starsFor(S.lives, S.time, S.level.par), score: S.score, title: 'Out of the maze!', reason: `Time ${formatTime(S.time)} · par ${formatTime(S.level.par)}` });
}

function updateGame(dt) {
  if (S.wait > 0) {                         // a moment to look before every start
    S.wait -= dt;
    if (S.turns.length) S.wait = 0;
    return;
  }
  S.time += dt;
  S.progress += dt * S.level.speed * (keys.fire ? 1.7 : 1);
  if (S.progress >= 1) { S.progress -= 1; tick(); }
}

/* ---------- Controls ---------- */
const onKey = () => false;
const DIRECTIONS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
function onPress(action) { if (DIRECTIONS[action]) turn(...DIRECTIONS[action]); }

let swipe = null;
function onPointer(type, x, y) {
  if (type === 'down') swipe = { x, y };
  if (type === 'up') swipe = null;
  if (type !== 'move' || !swipe) return;
  const dx = x - swipe.x;
  const dy = y - swipe.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
  if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy));
  swipe = { x, y };                          // one long drag can make several turns
}

const hudValues = () => [['Figs', `${S.eaten}/${S.level.figs}`], ['Time', formatTime(S.time)], ['Score', S.score], ['Lives', '●'.repeat(Math.max(0, S.lives))]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawTile(c, x, y, colors, seed) {
  c.fillStyle = colors[(x * 7 + y * 13 + seed) % colors.length];
  c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
}

function drawGame(c, time) {
  c.fillStyle = '#b9a47c';
  c.fillRect(0, 0, W, H);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!S.walls.has(key(x, y))) { drawTile(c, x, y, ['#ecdcb8', '#e8d6ae', '#eedfc0', '#e5d2a8'], 0); continue; }
      drawTile(c, x, y, ['#1f6b6b', '#257878', '#1a5f62', '#2b8080'], 0);
      c.fillStyle = 'rgba(255,255,255,.14)';
      c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, 5);
      c.fillStyle = 'rgba(0,0,0,.2)';
      c.fillRect(x * CELL + 1, y * CELL + CELL - 6, CELL - 2, 5);
    }
  }
  (S.level.portals || []).forEach(([x, y]) => {
    const [cx, cy] = center({ x, y });
    for (let i = 3; i > 0; i--) {
      c.fillStyle = ['#fff3cf', '#e39b2d', '#7a3f8f'][i - 1];
      circle(c, cx, cy, i * 5 + (reduceMotion ? 0 : Math.sin(time * 4 + i))); c.fill();
    }
  });
  const [gx, gy] = center({ x: S.level.gate[0], y: S.level.gate[1] });
  c.fillStyle = S.open ? '#f0a92e' : '#8d7a58';
  roundRect(c, gx - 14, gy - 14, 28, 28, 12); c.fill();
  c.fillStyle = S.open ? '#fff3cf' : '#5e5038';
  roundRect(c, gx - 8, gy - 8, 16, 22, 8); c.fill();
  if (!S.open) { c.fillStyle = '#8d7a58'; c.fillRect(gx - 4, gy - 8, 2.5, 22); c.fillRect(gx + 2, gy - 8, 2.5, 22); }

  if (S.fig) {
    const [x, y] = center(S.fig);
    const r = 10 + (reduceMotion ? 0 : Math.sin(time * 5));
    c.fillStyle = '#8e3b6d';
    circle(c, x, y + 2, r); c.fill();
    c.beginPath(); c.moveTo(x - 7, y - 4); c.lineTo(x, y - 14); c.lineTo(x + 7, y - 4); c.fill();
    c.fillStyle = '#c987ac';
    circle(c, x - 3, y, 3); c.fill();
  }

  const t = clamp(S.progress, 0, 1);
  for (const b of S.beetles) {
    const x = b.x * CELL + CELL / 2;
    const y = b.y * CELL + CELL / 2;
    c.strokeStyle = '#2b2a26'; c.lineWidth = 2;
    for (const d of [-7, 0, 7]) { c.beginPath(); c.moveTo(x - 13, y + d); c.lineTo(x + 13, y + d); c.stroke(); }
    c.fillStyle = '#b3282d'; circle(c, x, y, 10); c.fill();
    c.fillStyle = '#2b2a26'; circle(c, x + b.dx * 8, y + b.dy * 8, 5); c.fill();
    c.fillRect(x - 1, y - 9, 2, 18);
  }

  // The serpent: a chain of tiles, each sliding from its old cell to its new one
  for (let i = S.body.length - 1; i >= 0; i--) {
    const to = S.body[i];
    const from = S.old[Math.min(i, S.old.length - 1)];
    const near = Math.abs(to.x - from.x) + Math.abs(to.y - from.y) === 1;   // not across an edge or portal
    const x = (near ? lerp(from.x, to.x, t) : to.x) * CELL + CELL / 2;
    const y = (near ? lerp(from.y, to.y, t) : to.y) * CELL + CELL / 2;
    const r = i === 0 ? 14 : Math.max(8, 13 - i * 0.12);
    c.fillStyle = '#7c2f16';
    roundRect(c, x - r, y - r, r * 2, r * 2, i === 0 ? 9 : 7); c.fill();
    c.fillStyle = i === 0 ? '#d9632f' : ['#e07b3c', '#efb04f', '#c4552d'][i % 3];
    roundRect(c, x - r + 2, y - r + 2, r * 2 - 4, r * 2 - 4, 6); c.fill();
    if (i === 0) {
      const side = { x: -S.dir.y, y: S.dir.x };
      for (const s of [-1, 1]) {
        c.fillStyle = '#fff'; circle(c, x + S.dir.x * 4 + side.x * 6 * s, y + S.dir.y * 4 + side.y * 6 * s, 4); c.fill();
        c.fillStyle = '#222'; circle(c, x + S.dir.x * 5.5 + side.x * 6 * s, y + S.dir.y * 5.5 + side.y * 6 * s, 2); c.fill();
      }
    }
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
