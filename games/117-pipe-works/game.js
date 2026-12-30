/* =========================================================
   117 · PIPE WORKS: game.js
   Turn the pipes until water from the pump reaches every
   planter with no leaks. Plain JavaScript and canvas.

   Sections: levels → helpers and sound → pipes
             → drawing → shared shell
   ========================================================= */
'use strict';

const W = 600;
const H = 680;
const INFO = { id: 'pipe-works', font: '"Segoe UI", "Trebuchet MS", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels. Each yard is built from its seed: first one tree of
   pipes that reaches every square, then every piece is turned
   by chance. So a yard can always be solved.
   size: squares per side · rocks: squares without pipe
   bolts: pieces already right that cannot turn
   wrap: pipes may leave one edge and come back on the other
   par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Drop', text: 'Tap a pipe to turn it. Lead the water from the pump to every planter.', size: 3, seed: 12, rocks: 0, bolts: 0, wrap: false, par: 40 },
  { name: 'Back Garden', text: 'Leave no open end: a leak keeps the job unfinished.', size: 4, seed: 24, rocks: 0, bolts: 0, wrap: false, par: 60 },
  { name: 'Rock Bed', text: 'Rocks take up some squares. The pipes go round them.', size: 5, seed: 31, rocks: 3, bolts: 0, wrap: false, par: 90 },
  { name: 'Bolted Down', text: 'Bolted pieces are already right. Build out from them.', size: 5, seed: 47, rocks: 0, bolts: 5, wrap: false, par: 100 },
  { name: 'Allotments', text: 'Pin a piece (F) once you are sure of it.', size: 6, seed: 53, rocks: 2, bolts: 0, wrap: false, par: 150 },
  { name: 'Stony Hill', text: 'Many rocks, narrow ways.', size: 7, seed: 68, rocks: 9, bolts: 2, wrap: false, par: 180 },
  { name: 'Round the Back', text: 'Now pipes can leave one side of the yard and come in on the other.', size: 5, seed: 79, rocks: 0, bolts: 3, wrap: true, par: 130 },
  { name: 'Market Garden', text: 'A big yard. Edges and corners are the easiest to settle.', size: 7, seed: 83, rocks: 0, bolts: 0, wrap: false, par: 240 },
  { name: 'Endless Orchard', text: 'Wrapping pipes and a few rocks.', size: 7, seed: 97, rocks: 3, bolts: 4, wrap: true, par: 270 },
  { name: 'The Great Waterworks', text: 'Eighty-one squares, joined at every edge. Good luck, plumber!', size: 9, seed: 105, rocks: 4, bolts: 6, wrap: true, par: 480 },
];
const EXTRA = null;
const starRules = (level) => ['Water every planter with no leaks', 'Stay within the turn limit', `Finish in ${formatTime(level.par)} or faster`];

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
   Pipes. A piece is four bits: which sides are open.
   1 = up · 2 = right · 4 = down · 8 = left
   --------------------------------------------------------- */
const BOARD = { x: 20, y: 20, size: 560 };
const BUTTONS = [{ id: 'undo', x: 40 }, { id: 'tool', x: 310 }];
const BY = 604;
const BW = 250;
const BH = 56;
const SIDES = [1, 2, 4, 8];
const TOOLS = ['right', 'left', 'pin'];
const TOOL_NAMES = { right: 'Tool: turn ↻', left: 'Tool: turn ↺', pin: 'Tool: pin 📌' };
let S = null;

/** A quarter turn clockwise; turns = 2 or 3 repeats it. */
function rotate(mask, turns = 1) {
  for (let i = 0; i < turns % 4; i++) mask = ((mask << 1) | (mask >> 3)) & 15;
  return mask;
}
const openings = (mask) => SIDES.filter((s) => mask & s).length;
const opposite = (side) => rotate(side, 2);

/** The square next door on one side, or -1. */
function neighbour(n, wrap, cell, side) {
  let x = cell % n + (side === 2 ? 1 : side === 8 ? -1 : 0);
  let y = Math.floor(cell / n) + (side === 4 ? 1 : side === 1 ? -1 : 0);
  if (wrap) { x = (x + n) % n; y = (y + n) % n; }
  return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1;
}

/** Builds a yard: rocks, a tree of pipes over all other squares, then random turns. */
function makeYard(level) {
  const rnd = makeRandom(level.seed);
  const n = level.size;
  const total = n * n;
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const pump = Math.floor(n / 2) * n + Math.floor(n / 2);

  // Rocks, but never so that some square is cut off
  const rocks = new Set();
  const connected = () => {
    const seen = new Set([pump]);
    for (const cell of seen) {
      for (const side of SIDES) {
        const next = neighbour(n, level.wrap, cell, side);
        if (next >= 0 && !rocks.has(next)) seen.add(next);
      }
    }
    return seen.size === total - rocks.size;
  };
  while (rocks.size < level.rocks) {
    const cell = Math.floor(rnd() * total);
    if (cell === pump || rocks.has(cell)) continue;
    rocks.add(cell);
    if (!connected()) rocks.delete(cell);
  }

  // Grow the tree from the pump. No piece gets four openings (turning it would do nothing).
  let answer = null;
  while (!answer) {
    const pipes = new Array(total).fill(0);
    const reached = new Set([pump]);
    for (;;) {
      const edges = [];
      for (const cell of reached) {
        if (openings(pipes[cell]) >= 3) continue;
        for (const side of SIDES) {
          const next = neighbour(n, level.wrap, cell, side);
          if (next >= 0 && !rocks.has(next) && !reached.has(next)) edges.push([cell, side, next]);
        }
      }
      if (!edges.length) break;
      // Favour the newest squares, which makes long winding pipes
      const [cell, side, next] = rnd() < 0.6 ? edges[edges.length - 1 - Math.floor(rnd() * Math.min(3, edges.length))] : pick(edges);
      pipes[cell] |= side;
      pipes[next] |= opposite(side);
      reached.add(next);
    }
    if (reached.size === total - rocks.size) answer = pipes;
  }

  const bolts = new Set();
  while (bolts.size < level.bolts) {
    const cell = Math.floor(rnd() * total);
    if (!rocks.has(cell)) bolts.add(cell);
  }

  const start = answer.map((mask, cell) => (!mask || bolts.has(cell) ? mask : rotate(mask, Math.floor(rnd() * 4))));
  return { n, pump, rocks, bolts, answer, start };
}

/** The fewest taps that bring a piece to a wanted shape (turning either way). */
function turnsNeeded(from, to) {
  let best = 4;
  for (let k = 0; k < 4; k++) if (rotate(from, k) === to) best = Math.min(best, k, 4 - k);
  return best;
}

/** Which squares hold water (and how far from the pump), and where it leaks. */
function flow() {
  const depth = new Array(S.n * S.n).fill(-1);
  const leaks = [];
  depth[S.pump] = 0;
  const queue = [S.pump];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    for (const side of SIDES) {
      if (!(S.pipes[cell] & side)) continue;
      const next = neighbour(S.n, S.level.wrap, cell, side);
      if (next < 0 || !(S.pipes[next] & opposite(side))) leaks.push([cell, side]);
      else if (depth[next] < 0) { depth[next] = depth[cell] + 1; queue.push(next); }
    }
  }
  return { depth, leaks, wet: queue.length };
}

const pipeCount = () => S.n * S.n - S.rocks.size;
const planters = () => S.answer.map((mask, cell) => cell).filter((cell) => cell !== S.pump && openings(S.answer[cell]) === 1);

/** Every square has water and no pipe end is open. */
const isSolved = () => S.water.wet === pipeCount() && S.water.leaks.length === 0;

function setupLevel(level) {
  const yard = makeYard(level);
  const par = yard.start.reduce((sum, mask, cell) => sum + turnsNeeded(mask, yard.answer[cell]), 0);
  S = {
    level, ...yard, pipes: yard.start.slice(), par, limit: Math.ceil(par * 1.25) + 3, turns: 0, time: 0,
    history: [], pins: new Set(), tool: 'right', cursor: yard.pump, showCursor: false, spin: {}, water: null, shown: [],
  };
  S.water = flow();
  S.shown = S.water.depth.map((d) => (d < 0 ? 0 : 1));
}

/** Turns one piece. way: 1 = clockwise, -1 = the other way. */
function turn(cell, way, record = true) {
  if (!S.pipes[cell] || S.bolts.has(cell) || (record && S.pins.has(cell))) { sound.tone(140, 0.08, 'square', 0.08); return false; }
  const before = S.water.wet;
  S.pipes[cell] = rotate(S.pipes[cell], way > 0 ? 1 : 3);
  if (record) { S.history.push([cell, way]); S.turns++; }
  if (!reduceMotion) S.spin[cell] = -way * Math.PI / 2;
  S.water = flow();
  sound.tone(300, 0.06, 'square', 0.07, 420);
  if (S.water.wet > before) sound.tone(500, 0.25, 'sine', 0.15, 900);
  checkWin();
  return true;
}

/** Takes the last turn back (it no longer counts). */
function undo() {
  const last = S.history.pop();
  if (!last) return;
  S.turns--;
  turn(last[0], -last[1], false);
}

function togglePin(cell) {
  if (!S.pipes[cell] || S.bolts.has(cell)) return;
  if (!S.pins.delete(cell)) S.pins.add(cell);
  sound.click();
}

function useTool(cell) {
  if (S.tool === 'pin') togglePin(cell);
  else turn(cell, S.tool === 'left' ? -1 : 1);
}

function nextTool() {
  S.tool = TOOLS[(TOOLS.indexOf(S.tool) + 1) % TOOLS.length];
  sound.click();
}

const starsFor = (turns, time, limit, par) => 1 + (turns <= limit ? 1 : 0) + (time <= par ? 1 : 0);

function checkWin() {
  if (!isSolved()) return;
  for (const cell of planters()) { const p = cellCentre(cell); burst(p.x, p.y, '#ff8fab', 10, 150, 6); }
  const score = Math.max(100, 1000 + pipeCount() * 40 - S.turns * 10 - Math.floor(S.time) * 3);
  endLevel({ stars: starsFor(S.turns, S.time, S.limit, S.level.par), score, title: 'The garden drinks!', reason: `${S.turns} turns in ${formatTime(S.time)}` });
}

function updateGame(dt) {
  S.time += dt;
  settle(dt);
}

/** Spinning pieces come to rest; water creeps along the pipes (only the look). */
function settle(dt) {
  for (const cell in S.spin) {
    const a = S.spin[cell];
    const b = a - Math.sign(a) * dt * 12;
    if (Math.sign(b) !== Math.sign(a)) delete S.spin[cell]; else S.spin[cell] = b;
  }
  S.water.depth.forEach((d, cell) => {
    if (d < 0) S.shown[cell] = 0;
    else if (reduceMotion) S.shown[cell] = 1;
    else if (d === 0 || S.water.depth.some((e, other) => e === d - 1 && S.shown[other] >= 1 && SIDES.some((s) => (S.pipes[cell] & s) && neighbour(S.n, S.level.wrap, cell, s) === other))) S.shown[cell] = Math.min(1, S.shown[cell] + dt * 14);
  });
}

/* ---------- Controls ---------- */
const cellSize = () => BOARD.size / S.n;
function cellCentre(cell) {
  const s = cellSize();
  return { x: BOARD.x + (cell % S.n + 0.5) * s, y: BOARD.y + (Math.floor(cell / S.n) + 0.5) * s };
}
function cellAt(x, y) {
  const col = Math.floor((x - BOARD.x) / cellSize());
  const row = Math.floor((y - BOARD.y) / cellSize());
  return col >= 0 && row >= 0 && col < S.n && row < S.n ? row * S.n + col : -1;
}

function onKey(key, e) {
  const side = { ArrowUp: 1, w: 1, ArrowRight: 2, d: 2, ArrowDown: 4, s: 4, ArrowLeft: 8, a: 8 }[key];
  if (side) {
    S.showCursor = true;
    S.cursor = neighbour(S.n, true, S.cursor, side);        // the cursor goes round the edges
    return true;
  }
  if (key === ' ' || key === 'Enter' || key === 'x' || key === 'f') {
    if (e.repeat) return true;
    S.showCursor = true;
    if (key === 'f') togglePin(S.cursor);
    else turn(S.cursor, key === 'x' || e.shiftKey ? -1 : 1);
    return true;
  }
  if (key === 'z' || key === 'Backspace') { undo(); return true; }
  if (key === 't') { if (!e.repeat) nextTool(); return true; }
  return false;
}
function onPress() {}
function onRelease() {}

function onPointer(type, x, y, e) {
  if (type !== 'down') return;
  const button = BUTTONS.find((b) => x >= b.x && x <= b.x + BW && y >= BY && y <= BY + BH);
  if (button) { if (button.id === 'undo') undo(); else nextTool(); return; }
  const cell = cellAt(x, y);
  if (cell < 0) return;
  S.showCursor = false;
  S.cursor = cell;
  if (e && e.button === 2) turn(cell, -1);
  else useTool(cell);
}

const hudValues = () => [['Water', S.water.wet + '/' + pipeCount()], ['Leaks', S.water.leaks.length], ['Turns', S.turns + '/' + S.limit], ['Time', formatTime(S.time)]];

/* ---------------------------------------------------------
   Drawing: copper pipes on a drawing-office blueprint
   --------------------------------------------------------- */
const END = { 1: [0, -1], 2: [1, 0], 4: [0, 1], 8: [-1, 0] };

function arms(c, mask, len, width, color) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  for (const side of SIDES) {
    if (!(mask & side)) continue;
    c.moveTo(0, 0);
    c.lineTo(END[side][0] * len, END[side][1] * len);
  }
  c.stroke();
  c.fillStyle = color;
  circle(c, 0, 0, width / 2); c.fill();
}

function drawPiece(c, cell, s, time) {
  const mask = S.pipes[cell];
  const p = cellCentre(cell);
  const wet = S.shown[cell];
  c.save();
  c.translate(p.x, p.y);
  if (S.pins.has(cell)) { c.fillStyle = 'rgba(255, 209, 102, .25)'; c.fillRect(-s / 2 + 2, -s / 2 + 2, s - 4, s - 4); }
  c.rotate(S.spin[cell] || 0);
  arms(c, mask, s / 2 - 1, s * 0.34, '#5d2f14');
  arms(c, mask, s / 2 - 1, s * 0.26, '#d98746');
  arms(c, mask, s / 2 - 1, s * 0.14, '#3a1f10');
  if (wet > 0) {
    c.globalAlpha = wet;
    arms(c, mask, s / 2 - 1, s * 0.14, '#38d6ff');
    if (!reduceMotion) { c.setLineDash([s * 0.06, s * 0.14]); c.lineDashOffset = -time * 30; arms(c, mask, s / 2 - 1, s * 0.05, '#c9f6ff'); c.setLineDash([]); }
    c.globalAlpha = 1;
  }
  // Collars where the pipe meets the next square
  c.fillStyle = '#8a4a22';
  for (const side of SIDES) {
    if (!(mask & side)) continue;
    const [dx, dy] = END[side];
    c.fillRect(dx * (s / 2 - s * 0.07) - (dx ? s * 0.035 : s * 0.17), dy * (s / 2 - s * 0.07) - (dy ? s * 0.035 : s * 0.17), dx ? s * 0.07 : s * 0.34, dy ? s * 0.07 : s * 0.34);
  }
  c.rotate(-(S.spin[cell] || 0));
  if (cell === S.pump) {
    c.fillStyle = '#c0392b'; circle(c, 0, 0, s * 0.29); c.fill();
    c.strokeStyle = '#ffd166'; c.lineWidth = s * 0.05; circle(c, 0, 0, s * 0.2); c.stroke();
    c.rotate(reduceMotion ? 0 : time);
    c.beginPath(); c.moveTo(-s * 0.2, 0); c.lineTo(s * 0.2, 0); c.moveTo(0, -s * 0.2); c.lineTo(0, s * 0.2); c.stroke();
  } else if (openings(mask) === 1) {
    // A planter: it blooms when the water arrives
    c.fillStyle = wet >= 1 ? '#2e8b57' : '#6b5b4b'; circle(c, 0, 0, s * 0.24); c.fill();
    if (wet >= 1) {
      c.fillStyle = '#ff8fab';
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4 - Math.PI / 2; circle(c, Math.cos(a) * s * 0.11, Math.sin(a) * s * 0.11, s * 0.085); c.fill(); }
      c.fillStyle = '#ffd166'; circle(c, 0, 0, s * 0.07); c.fill();
    } else { c.fillStyle = '#c9b18a'; circle(c, 0, 0, s * 0.08); c.fill(); }
  }
  if (S.bolts.has(cell) || S.pins.has(cell)) {
    c.fillStyle = S.bolts.has(cell) ? '#e8eef2' : '#ffd166';
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { circle(c, dx * s * 0.37, dy * s * 0.37, Math.max(3, s * 0.045)); c.fill(); }
  }
  c.restore();
}

function drawGame(c, time) {
  const s = cellSize();
  c.fillStyle = '#123a57';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(190, 230, 255, .09)'; c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i <= W; i += 20) { c.moveTo(i, 0); c.lineTo(i, H); }
  for (let i = 0; i <= H; i += 20) { c.moveTo(0, i); c.lineTo(W, i); }
  c.stroke();
  for (let cell = 0; cell < S.n * S.n; cell++) {
    const p = cellCentre(cell);
    c.fillStyle = S.bolts.has(cell) ? 'rgba(200, 220, 235, .22)' : 'rgba(200, 230, 255, .08)';
    roundRect(c, p.x - s / 2 + 2, p.y - s / 2 + 2, s - 4, s - 4, 6); c.fill();
    if (S.rocks.has(cell)) {
      c.fillStyle = '#7d8791'; circle(c, p.x - s * 0.08, p.y + s * 0.05, s * 0.26); c.fill();
      c.fillStyle = '#9aa4ad'; circle(c, p.x + s * 0.14, p.y - s * 0.02, s * 0.19); c.fill();
    } else drawPiece(c, cell, s, time);
  }
  // A dashed frame says that pipes wrap round to the other side
  c.strokeStyle = S.level.wrap ? '#7ee0ff' : '#cfe8ff';
  c.lineWidth = 3;
  if (S.level.wrap) c.setLineDash([12, 10]);
  c.strokeRect(BOARD.x - 5, BOARD.y - 5, BOARD.size + 10, BOARD.size + 10);
  c.setLineDash([]);
  // Drips at every leak
  c.fillStyle = '#38d6ff';
  for (const [cell, side] of S.water.leaks) {
    if (S.shown[cell] < 1) continue;
    const p = cellCentre(cell);
    for (let i = 0; i < 3; i++) {
      const t = reduceMotion ? i / 3 : (time * 1.6 + i / 3) % 1;
      circle(c, p.x + END[side][0] * s * (0.45 + t * 0.12) + (i - 1) * s * 0.07 * Math.abs(END[side][1]), p.y + END[side][1] * s * (0.45 + t * 0.12) + (i - 1) * s * 0.07 * Math.abs(END[side][0]) + t * t * s * 0.15, s * 0.035); c.fill();
    }
  }
  if (S.showCursor) {
    const p = cellCentre(S.cursor);
    c.strokeStyle = '#ffd166'; c.lineWidth = 4;
    c.strokeRect(p.x - s / 2 + 3, p.y - s / 2 + 3, s - 6, s - 6);
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 22px ' + INFO.font;
  for (const b of BUTTONS) {
    c.fillStyle = '#0c2a41'; roundRect(c, b.x, BY, BW, BH, 8); c.fill();
    c.strokeStyle = '#d98746'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#eaf7ff'; c.fillText(b.id === 'undo' ? '↶ Undo (Z)' : TOOL_NAMES[S.tool] + ' (T)', b.x + BW / 2, BY + BH / 2 + 1);
  }
  c.textBaseline = 'alphabetic';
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
  onRelease();       // drop whatever a finger or the mouse was doing
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  sound.init();
  if (key === 'Escape') { goBack(); return; }
  if (key === 'm') { if (!e.repeat) toggleSound(); return; }
  if (game.state === 'playing') {
    if (onKey(key, e)) { e.preventDefault(); return; }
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e);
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
  if (game.state === 'ending') { settle(dt); if ((game.endTimer -= dt) <= 0) showResult(); }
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
