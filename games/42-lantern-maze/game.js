/* =========================================================
   42 · LANTERN MAZE: game.js
   Gather every firefly in a hedge maze while four wisps,
   each with its own habits, hunt your lantern.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → growing the maze
             → moving → wisps → rules and controls → drawing
             → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 544;
const INFO = { id: 'lantern-maze', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. Every hedge maze grows from its own seed, so it is
   always the same, mirrored, and has no dead ends.
     wisps: how many hunt you (in the order of WISPS)
     speed: of the wisps (you do 5 cells a second) · fright: seconds they flee after lamp oil
     rest/hunt: seconds they visit their corner / hunt · smart: how often they pick the best turn
     open: extra gaps in the hedges · tunnels: rows that wrap around · par: seconds
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Gate Garden', text: 'Gather every firefly. One wisp, Cinder, follows right behind you.', seed: 11, wisps: 1, speed: 3.2, fright: 9, rest: 7, hunt: 14, smart: 0.7, open: 12, tunnels: [], par: 80 },
  { name: 'Frosted Path', text: 'Sleet joins in. It does not follow: it cuts in ahead of you.', seed: 23, wisps: 2, speed: 3.3, fright: 8, rest: 7, hunt: 15, smart: 0.72, open: 10, tunnels: [], par: 85 },
  { name: 'Moon Gates', text: 'Walk out of one side of the garden and come in at the other.', seed: 37, wisps: 2, speed: 3.5, fright: 8, rest: 6, hunt: 16, smart: 0.76, open: 9, tunnels: [9], par: 85 },
  { name: 'Fern Court', text: 'Fern works with Cinder to close the path from the far side.', seed: 41, wisps: 3, speed: 3.5, fright: 7.5, rest: 7, hunt: 17, smart: 0.78, open: 10, tunnels: [5], par: 90 },
  { name: 'Twin Arches', text: 'Two ways around. Save the lamp oil for a crowded corner.', seed: 58, wisps: 3, speed: 3.7, fright: 7, rest: 6, hunt: 18, smart: 0.8, open: 9, tunnels: [3, 13], par: 95 },
  { name: 'Plum Orchard', text: 'Plum is shy: it rushes in from far off, then loses its nerve.', seed: 64, wisps: 4, speed: 3.7, fright: 7, rest: 6, hunt: 18, smart: 0.82, open: 10, tunnels: [9], par: 100 },
  { name: 'Narrow Hedges', text: 'Fewer gaps in the hedges. Think two turns ahead.', seed: 72, wisps: 4, speed: 3.8, fright: 6.5, rest: 6, hunt: 19, smart: 0.84, open: 5, tunnels: [7], par: 105 },
  { name: 'Windy Terrace', text: 'The wisps are quicker and rest less.', seed: 86, wisps: 4, speed: 4.1, fright: 6, rest: 5, hunt: 20, smart: 0.87, open: 9, tunnels: [5, 11], par: 105 },
  { name: 'Midnight Walk', text: 'The lamp oil burns out quickly here.', seed: 93, wisps: 4, speed: 4.2, fright: 4.5, rest: 5, hunt: 22, smart: 0.9, open: 8, tunnels: [9], par: 115 },
  { name: 'Festival Night', text: 'Every wisp is wide awake. Light up the whole garden!', seed: 107, wisps: 4, speed: 4.1, fright: 5, rest: 5, hunt: 20, smart: 0.9, open: 12, tunnels: [3, 13], par: 120 },
];
const EXTRA = null;
const starRules = (level) => ['Gather every firefly', 'Keep all three flames', `Finish in ${formatTime(level.par)} or faster`];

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
   Growing the maze
   --------------------------------------------------------- */
const COLS = 15;
const ROWS = 17;
const CELL = 32;
const SPEED = 5;                              // your speed, in cells a second
const DIRS = { up: { x: 0, y: -1 }, left: { x: -1, y: 0 }, down: { x: 0, y: 1 }, right: { x: 1, y: 0 } };
const DIR_LIST = Object.values(DIRS);
const HOME = { x: 7, y: 7 };                  // where the wisps come from
const START = { x: 7, y: 13 };
// The four wisps. Each one aims somewhere else (see targetFor)
const WISPS = [
  { name: 'Cinder', color: '#ff6b4a', corner: { x: 13, y: 1 }, wait: 1.5 },
  { name: 'Sleet', color: '#7fd8ff', corner: { x: 1, y: 1 }, wait: 4 },
  { name: 'Fern', color: '#8ee36b', corner: { x: 13, y: 15 }, wait: 8 },
  { name: 'Plum', color: '#d79bff', corner: { x: 1, y: 15 }, wait: 12 },
];
let S = null;

const key = (x, y) => y * COLS + x;
const wrapX = (x) => (x + COLS) % COLS;
const isOpen = (x, y) => y >= 0 && y < ROWS && !S.walls.has(key(wrapX(x), y));
const opposite = (a, b) => !!a && !!b && a.x === -b.x && a.y === -b.y;

/**
 * Grows one hedge maze: a random walk joins every crossing of the left half,
 * the right half is its mirror image, then every dead end gets a second way out.
 */
function buildMaze(level) {
  const grow = makeRandom(level.seed);
  const walls = new Set();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) walls.add(key(x, y));
  const carve = (x, y) => { walls.delete(key(x, y)); walls.delete(key(COLS - 1 - x, y)); };
  const inside = (x, y) => x > 0 && x < COLS - 1 && y > 0 && y < ROWS - 1;
  const choose = (list) => list[Math.floor(grow() * list.length)];

  const seen = new Set([key(1, 1)]);
  const path = [{ x: 1, y: 1 }];
  carve(1, 1);
  while (path.length) {
    const at = path[path.length - 1];
    const next = DIR_LIST.filter((d) => {
      const x = at.x + 2 * d.x, y = at.y + 2 * d.y;
      return inside(x, y) && x <= HOME.x && !seen.has(key(x, y));
    });
    if (!next.length) { path.pop(); continue; }
    const d = choose(next);
    const to = { x: at.x + 2 * d.x, y: at.y + 2 * d.y };
    carve(at.x + d.x, at.y + d.y);
    carve(to.x, to.y);
    seen.add(key(to.x, to.y));
    path.push(to);
  }
  // The den of the wisps and your starting place are always roomy
  for (const x of [5, 6, 7]) { carve(x, HOME.y); carve(x, START.y); }
  for (const t of level.tunnels) { carve(0, t); carve(1, t); }
  // A few extra gaps
  for (let i = 0, done = 0; i < 400 && done < level.open / 2; i++) {
    const x = 1 + Math.floor(grow() * HOME.x), y = 1 + Math.floor(grow() * (ROWS - 2));
    if ((x + y) % 2 === 1 && walls.has(key(x, y))) { carve(x, y); done++; }
  }
  // No dead ends: a cell with only one way out gets another one
  for (let y = 1; y < ROWS - 1; y += 2) {
    for (let x = 1; x <= HOME.x; x += 2) {
      const shut = DIR_LIST.filter((d) => walls.has(key(x + d.x, y + d.y)) && inside(x + 2 * d.x, y + 2 * d.y));
      const exits = DIR_LIST.filter((d) => !walls.has(key(x + d.x, y + d.y))).length;
      if (exits < 2 && shut.length) { const d = choose(shut); carve(x + d.x, y + d.y); }
    }
  }
  return walls;
}

function setupLevel(level) {
  S = {
    level, walls: null, flies: new Set(), oil: new Set(), time: 0, score: 0, lives: 3, lost: 0,
    fright: 0, chain: 0, phase: 'rest', phaseTime: level.rest, ready: 0, me: null, wisps: [], swipe: null,
  };
  S.walls = buildMaze(level);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!S.walls.has(key(x, y)) && !(y === HOME.y && Math.abs(x - HOME.x) <= 2) && !(x === START.x && y === START.y)) S.flies.add(key(x, y));
    }
  }
  for (const [x, y] of [[1, 3], [13, 3], [1, 13], [13, 13]]) { S.flies.delete(key(x, y)); S.oil.add(key(x, y)); }
  placeActors();
}

/** Puts you and the wisps back at their starting places (at the start and after being caught). */
function placeActors() {
  S.me = { x: START.x, y: START.y, dir: null, want: null, face: DIRS.left, t: 0 };
  S.wisps = WISPS.slice(0, S.level.wisps).map((kind, i) => ({ kind, id: i, x: HOME.x, y: HOME.y, dir: null, t: 0, wait: kind.wait, scared: false, home: false }));
  S.fright = 0;
  S.phase = 'rest';
  S.phaseTime = S.level.rest;
  S.ready = 1.5;
}

/* ---------------------------------------------------------
   Moving: everyone walks from cell to cell. t says how far
   (0 to 1) they are on the way to the next one.
   --------------------------------------------------------- */
/** Walks an actor on. choose() is asked for a direction each time a cell is reached. */
function walk(a, distance, choose, arrive) {
  while (distance > 1e-9) {
    if (a.t === 0) {
      a.dir = choose(a);
      if (!a.dir) return;
    }
    const step = Math.min(distance, 1 - a.t);
    a.t += step;
    distance -= step;
    if (a.t >= 1 - 1e-9) {
      a.x = wrapX(a.x + a.dir.x);
      a.y += a.dir.y;
      a.t = 0;
      if (arrive) arrive(a);
    }
  }
}

/** Turns an actor around in the middle of a step. */
function reverse(a) {
  if (!a.dir) return;
  if (a.t > 0) { a.x = wrapX(a.x + a.dir.x); a.y += a.dir.y; a.t = 1 - a.t; }
  a.dir = { x: -a.dir.x, y: -a.dir.y };
}

const spot = (a) => ({ x: a.x + (a.dir ? a.dir.x * a.t : 0), y: a.y + (a.dir ? a.dir.y * a.t : 0) });

/** How far apart two actors are, the short way around the tunnels. */
function gap(a, b) {
  const p = spot(a), q = spot(b);
  let dx = Math.abs(p.x - q.x) % COLS;
  if (dx > COLS / 2) dx = COLS - dx;
  return Math.hypot(dx, p.y - q.y);
}

/** Number of steps from every cell to the goal (for wisps going home, and for test robots). */
function distances(goals, blocked = new Set()) {
  const far = new Array(COLS * ROWS).fill(Infinity);
  const queue = [];
  for (const g of goals) { far[key(g.x, g.y)] = 0; queue.push(g); }
  for (const p of queue) {
    for (const d of DIR_LIST) {
      const x = wrapX(p.x + d.x), y = p.y + d.y, k = key(x, y);
      if (isOpen(x, y) && !blocked.has(k) && far[k] === Infinity) { far[k] = far[key(p.x, p.y)] + 1; queue.push({ x, y }); }
    }
  }
  return far;
}

/* ---------------------------------------------------------
   Wisps: the same legs, four different heads
   --------------------------------------------------------- */
/** The cell a wisp is heading for while it hunts. */
function targetFor(w) {
  const me = S.me, f = me.face;
  if (S.phase === 'rest') return w.kind.corner;
  if (w.id === 0) return { x: me.x, y: me.y };                                  // Cinder: straight at you
  if (w.id === 1) return { x: me.x + 4 * f.x, y: me.y + 4 * f.y };              // Sleet: four cells ahead of you
  if (w.id === 2) {                                                              // Fern: the far side of you, seen from Cinder
    const c = S.wisps[0];
    return { x: 2 * (me.x + 2 * f.x) - c.x, y: 2 * (me.y + 2 * f.y) - c.y };
  }
  return Math.hypot(w.x - me.x, w.y - me.y) > 6 ? { x: me.x, y: me.y } : w.kind.corner;   // Plum: brave only from far away
}

/** Picks a way at a crossing. A wisp never turns straight back unless it has to. */
function wispTurn(w) {
  let ways = DIR_LIST.filter((d) => isOpen(w.x + d.x, w.y + d.y));
  const onward = ways.filter((d) => !opposite(d, w.dir));
  if (onward.length) ways = onward;
  if (w.home) {
    const far = distances([HOME]);
    return ways.slice().sort((a, b) => far[key(wrapX(w.x + a.x), w.y + a.y)] - far[key(wrapX(w.x + b.x), w.y + b.y)])[0];
  }
  if (random() > (w.scared ? 0.6 : S.level.smart)) return pick(ways);
  const goal = w.scared ? S.me : targetFor(w);
  const score = (d) => Math.hypot(w.x + d.x - goal.x, w.y + d.y - goal.y) * (w.scared ? -1 : 1);
  return ways.slice().sort((a, b) => score(a) - score(b))[0];
}

function moveWisp(w, dt) {
  if (w.wait > 0) { w.wait -= dt; return; }
  if (w.home) {
    // Going home, a wisp takes the shortest way, even backwards
    walk(w, 9 * dt, (a) => { if (a.x === HOME.x && a.y === HOME.y) return null; a.dir = null; return wispTurn(a); });
    if (w.x === HOME.x && w.y === HOME.y && w.t === 0) { w.home = false; w.dir = null; w.wait = 2; }
    return;
  }
  walk(w, (w.scared ? S.level.speed * 0.6 : S.level.speed) * dt, wispTurn);
}

/* ---------------------------------------------------------
   Rules
   --------------------------------------------------------- */
function updateGame(dt) {
  if (S.ready > 0) { S.ready -= dt; return; }
  S.time += dt;

  if (S.fright > 0) {
    S.fright -= dt;
    if (S.fright <= 0) { S.fright = 0; for (const w of S.wisps) w.scared = false; }
  } else {
    S.phaseTime -= dt;
    if (S.phaseTime <= 0) {
      S.phase = S.phase === 'rest' ? 'hunt' : 'rest';
      S.phaseTime = S.phase === 'rest' ? S.level.rest : S.level.hunt;
      for (const w of S.wisps) if (!w.home && w.wait <= 0) reverse(w);
    }
  }

  const me = S.me;
  if (me.want && me.dir && me.t > 0 && opposite(me.want, me.dir)) { reverse(me); me.face = me.dir; }
  walk(me, SPEED * dt, (a) => {
    const d = a.want && isOpen(a.x + a.want.x, a.y + a.want.y) ? a.want : a.dir && isOpen(a.x + a.dir.x, a.y + a.dir.y) ? a.dir : null;
    if (d) a.face = d;
    return d;
  }, gather);
  if (game.state !== 'playing') return;

  for (const w of S.wisps) {
    moveWisp(w, dt);
    if (w.home || w.wait > 0 || gap(w, me) > 0.65) continue;
    if (w.scared) snuff(w); else { caught(); return; }
  }
}

/** Takes whatever lies in the cell you have just reached. */
function gather() {
  const k = key(S.me.x, S.me.y);
  if (S.flies.delete(k)) {
    S.score += 10;
    if (S.flies.size % 2) sound.tone(880 + (S.flies.size % 8) * 40, 0.05, 'sine', 0.1);
    burst((S.me.x + 0.5) * CELL, (S.me.y + 0.5) * CELL, '#e9ff8a', 4, 60, 3);
  }
  if (S.oil.delete(k)) lampOil();
  if (!S.flies.size) {
    S.score += S.lives * 200;
    endLevel({ stars: starsFor(S.lost, S.time, S.level.par), score: S.score, title: 'The garden glows!', reason: `Every firefly is home after ${formatTime(S.time)}` });
  }
}

/** Lamp oil: the lantern blazes up and the wisps run from it. */
function lampOil() {
  S.score += 50;
  S.fright = S.level.fright;
  S.chain = 0;
  for (const w of S.wisps) if (!w.home) { if (!w.scared && w.wait <= 0) reverse(w); w.scared = true; }
  floatText('Blaze!', (S.me.x + 0.5) * CELL, S.me.y * CELL, '#ffd166');
  sound.tone(220, 0.45, 'sawtooth', 0.15, 880);
}

function snuff(w) {
  const points = 100 * 2 ** S.chain++;
  S.score += points;
  w.scared = false;
  w.home = true;
  w.dir = null;
  if (w.t > 0.5) { const p = spot(w); w.x = wrapX(Math.round(p.x)); w.y = Math.round(p.y); }
  w.t = 0;
  floatText('+' + points, (w.x + 0.5) * CELL, w.y * CELL, w.kind.color);
  sound.tone(500, 0.18, 'square', 0.12, 1200);
}

function caught() {
  S.lives--;
  S.lost++;
  burst((S.me.x + 0.5) * CELL, (S.me.y + 0.5) * CELL, '#ffd166', 30, 180, 4);
  sound.tone(420, 0.5, 'triangle', 0.25, 80);
  if (S.lives <= 0) endLevel({ stars: 0, score: S.score, title: 'Your lantern went out', reason: `${S.flies.size} fireflies were still out` });
  else placeActors();
}

const starsFor = (lost, time, par) => 1 + (lost === 0 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (DIRS[action]) S.me.want = DIRS[action]; }

/** A swipe turns that way; a plain tap or click turns towards the tapped spot. */
function onPointer(type, x, y) {
  if (type === 'down') { S.swipe = { x, y, used: false }; return; }
  const from = S.swipe;
  if (!from) return;
  const towards = (dx, dy) => { S.me.want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS.right : DIRS.left) : (dy > 0 ? DIRS.down : DIRS.up); };
  if (Math.hypot(x - from.x, y - from.y) > 22) {
    towards(x - from.x, y - from.y);
    S.swipe = { x, y, used: true };              // keep swiping without lifting the finger
  }
  if (type === 'up') {
    if (!S.swipe.used) { const p = spot(S.me); towards(x - (p.x + 0.5) * CELL, y - (p.y + 0.5) * CELL); }
    S.swipe = null;
  }
}

const hudValues = () => [['Fireflies', S.flies.size], ['Time', formatTime(S.time)], ['Score', S.score], ['Flames', S.lives]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawHedges(c) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!S.walls.has(key(x, y))) continue;
      const px = x * CELL, py = y * CELL;
      c.fillStyle = '#1f6b52';
      roundRect(c, px + 2, py + 2, CELL - 4, CELL - 4, 9); c.fill();
      // Join neighbouring hedge blocks into one long hedge
      if (x + 1 < COLS && S.walls.has(key(x + 1, y))) c.fillRect(px + CELL - 8, py + 2, 16, CELL - 4);
      if (y + 1 < ROWS && S.walls.has(key(x, y + 1))) c.fillRect(px + 2, py + CELL - 8, CELL - 4, 16);
      c.fillStyle = '#2f8a64';
      for (const [lx, ly] of [[10, 10], [22, 15], [13, 23]]) { circle(c, px + lx + ((x * 7 + y * 3) % 5) - 2, py + ly, 4); c.fill(); }
      if ((x * 11 + y * 5) % 13 === 0) { c.fillStyle = '#ff9fc4'; circle(c, px + 21, py + 9, 2.5); c.fill(); }
    }
  }
}

function drawWisp(c, w, time) {
  const p = spot(w);
  const x = (p.x + 0.5) * CELL, y = (p.y + 0.5) * CELL + (reduceMotion ? 0 : Math.sin(time * 5 + w.id) * 1.5);
  const blink = w.scared && S.fright < 2 && Math.floor(time * 6) % 2;
  const color = w.scared ? (blink ? '#ffffff' : '#4a5bb0') : w.kind.color;
  c.globalAlpha = w.wait > 0 ? 0.5 : 1;
  if (!w.home) {
    // A flame-shaped spirit; each one has its own crest, so colour is not the only clue
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - 12, y + 2);
    c.quadraticCurveTo(x - 12, y - 9, x - 4, y - 10);
    if (w.id === 0) c.lineTo(x, y - 17); else if (w.id === 1) { c.lineTo(x - 6, y - 16); c.lineTo(x, y - 11); c.lineTo(x + 6, y - 16); }
    else if (w.id === 2) c.quadraticCurveTo(x + 9, y - 20, x + 4, y - 10); else { c.arc(x, y - 13, 4, Math.PI * 0.8, Math.PI * 0.2); }
    c.quadraticCurveTo(x + 12, y - 9, x + 12, y + 2);
    c.lineTo(x + 11, y + 13); c.lineTo(x + 5, y + 8); c.lineTo(x, y + 13); c.lineTo(x - 5, y + 8); c.lineTo(x - 11, y + 13);
    c.closePath(); c.fill();
  }
  const d = w.dir || { x: 0, y: 0 };
  for (const s of [-4.5, 4.5]) {
    c.fillStyle = '#fff'; circle(c, x + s, y - 2, 3.6); c.fill();
    c.fillStyle = '#14202b'; circle(c, x + s + d.x * 1.6, y - 2 + d.y * 1.6, 1.8); c.fill();
  }
  c.globalAlpha = 1;
}

function drawMe(c, time) {
  const p = spot(S.me);
  const x = (p.x + 0.5) * CELL, y = (p.y + 0.5) * CELL;
  const glow = S.fright > 0 ? 46 : 26;
  const g = c.createRadialGradient(x, y, 4, x, y, glow);
  g.addColorStop(0, 'rgba(255,214,110,.65)'); g.addColorStop(1, 'rgba(255,214,110,0)');
  c.fillStyle = g; circle(c, x, y, glow); c.fill();
  // A round paper lantern with a little face that looks where you are going
  c.fillStyle = '#ffb43a'; circle(c, x, y, 12); c.fill();
  c.strokeStyle = '#c4541c'; c.lineWidth = 1.5;
  c.beginPath(); c.ellipse(x, y, 6, 12, 0, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#7a2e12'; c.fillRect(x - 6, y - 15, 12, 4); c.fillRect(x - 6, y + 11, 12, 4);
  const f = S.me.face;
  c.fillStyle = '#3a1606';
  for (const s of [-4, 4]) { circle(c, x + s + f.x * 3, y - 1 + f.y * 3, 2); c.fill(); }
  if (!reduceMotion) { c.fillStyle = '#fff3c4'; circle(c, x, y - 17 + Math.sin(time * 9), 1.8); c.fill(); }
}

function drawGame(c, time) {
  c.fillStyle = '#0b1622';
  c.fillRect(0, 0, W, H);
  for (let y = 0; y < ROWS; y++) for (let x = (y % 2); x < COLS; x += 2) { c.fillStyle = '#102030'; c.fillRect(x * CELL, y * CELL, CELL, CELL); }
  drawHedges(c);
  for (const k of S.flies) {
    const x = (k % COLS + 0.5) * CELL, y = (Math.floor(k / COLS) + 0.5) * CELL;
    c.fillStyle = 'rgba(233,255,138,.25)'; circle(c, x, y, reduceMotion ? 6 : 6 + Math.sin(time * 3 + k) * 1.5); c.fill();
    c.fillStyle = '#e9ff8a'; circle(c, x, y, 2.6); c.fill();
  }
  for (const k of S.oil) {
    const x = (k % COLS + 0.5) * CELL, y = (Math.floor(k / COLS) + 0.5) * CELL;
    const s = reduceMotion ? 1 : 1 + Math.sin(time * 5) * 0.1;
    c.fillStyle = '#ffd166'; circle(c, x, y + 3, 8 * s); c.fill();
    c.fillRect(x - 3, y - 11, 6, 9);
    c.fillStyle = '#c4541c'; c.fillRect(x - 4, y - 13, 8, 3); circle(c, x, y + 4, 3); c.fill();
  }
  drawMe(c, time);
  S.wisps.forEach((w) => drawWisp(c, w, time));
  if (S.ready > 0 && game.state === 'playing') {
    c.fillStyle = 'rgba(8,16,24,.85)'; roundRect(c, W / 2 - 150, 9 * CELL - 4, 300, 36, 10); c.fill();
    c.fillStyle = '#ffe9a8'; c.font = 'bold 17px ' + INFO.font; c.textAlign = 'center';
    c.fillText('Ready… arrows, swipe or tap', W / 2, 9 * CELL + 20);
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
