/* =========================================================
   113 · MOSAIC CLUES: game.js
   A number-clue picture puzzle in a tile workshop. The numbers
   beside each row and column say how many tiles to lay.
   Every picture is hand-made here. No image files, no libraries.

   Sections: levels → helpers and sound → clue logic
             → playing → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 720;
const INFO = { id: 'mosaic-clues', font: '"Palatino Linotype", Palatino, Georgia, serif' };

/* ---------------------------------------------------------
   Levels
   art: one string per row; "." is bare plaster, a letter is a
   tile of that glaze colour (shown when the picture is done).
   three / two: most seconds allowed for 3 and 2 stars
   Each picture can be solved by logic alone, so it has only
   one answer (the tests check this).
   --------------------------------------------------------- */
const GLAZE = {
  r: '#c0392b', w: '#e9dcc0', b: '#1f4e8c', m: '#6f4a35', c: '#d9a066', g: '#4f7d46', s: '#8aa6b8',
  o: '#e07a22', k: '#22201f', n: '#8a5a3b', y: '#e8b420', p: '#8e4f86', q: '#c9772e', d: '#5b3a29',
};
const LEVELS = [
  { name: 'Sweet Heart', three: 60, two: 150, text: 'Each number is a run of tiles in that row or column. A 5 fills a whole row of five.',
    art: ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'] },
  { name: 'Paper Boat', three: 60, two: 150, text: 'Two numbers mean two runs with at least one gap between them. Mark sure gaps with ✕.',
    art: ['..m..', '..ww.', '..www', 'bbbbb', '.bbbb'] },
  { name: 'Toadstool', three: 120, two: 300, text: 'Seven across. A run longer than half the line always covers the middle.',
    art: ['..rrr..', '.rwrrr.', 'rrrrwrr', 'rrrrrrr', '..ccc..', '..ccc..', '.ggggg.'] },
  { name: 'Morning Cup', three: 180, two: 420, text: 'Start with the longest numbers, then let the crossing lines finish the job.',
    art: ['..s..s..', '.s..s...', '..s..s..', '........', 'bbbbbb..', 'bwwwwbbb', 'bbbbbbbb', '.bbbb...'] },
  { name: 'River Fish', three: 300, two: 720, text: 'Ten by ten. A 0 means the whole line stays bare: cross it out first.',
    art: ['..........', '....ooo...', '..oooooo.o', '.okooooooo', 'oooooooooo', 'oooooooooo', '.ooooooooo', '..oooooo.o', '....ooo...', '..........'] },
  { name: 'Cottage', three: 300, two: 720, text: 'A little home with a lawn. Count the gaps between runs too.',
    art: ['....rr....', '...rrrr..s', '..rrrrrr.s', '.rrrrrrrrs', 'rrrrrrrrrr', '.cccccccc.', '.cbbccddc.', '.cbbccddc.', '.ccccccdc.', 'gggggggggg'] },
  { name: 'Night Owl', three: 480, two: 1080, text: 'Who is watching? Twelve by twelve.',
    art: ['.n........n.', '.nn......nn.', '.nnnnnnnnnn.', 'n...nnnn...n', 'n.y.nnnn.y.n', 'n...noon...n', 'nnnnnoonnnnn', 'nnccccccccnn', 'nnc.cc.cc.nn', '.nccccccccn.', '..nnnnnnnn..', '...oo..oo...'] },
  { name: 'Garden Snail', three: 480, two: 1080, text: 'A slow traveller. Work in from the edges.',
    art: ['............', '....ppppp...', '...ppppppp..', '..ppqqqqppp.', '..pqqppqqpp.', 'k.ppqpppqpp.', '.kppqqqqqpp.', 'ggpppppppp..', 'ggg.ppppp...', 'ggggggggggg.', 'gggggggggggg', '............'] },
  { name: 'Sky Balloon', three: 720, two: 1500, text: 'Fifteen by fifteen: take your time and count carefully.',
    art: ['.....rrrrr.....', '...rryyyyyrr...', '..ryyyrrryyyr..', '.rryyrrrrryyrr.', '.rryyrrrrryyrr.', '.rryyrrrrryyrr.', '..ryyrrrrryyr..', '...ryyrrryyr...', '....ryyyyyr....', '.....rrrrr.....', '.....s...s.....', '.....s...s.....', '.....nnnnn.....', '.....nnnnn.....', '......nnn......'] },
  { name: 'Marmalade Cat', three: 780, two: 1600, text: 'The masterpiece of the workshop.',
    art: ['.o.........o...', '.oo.......oo...', '.ooo.....ooo...', '.ooooooooooo...', 'ooooooooooooo..', 'oo..ooooo..oo..', 'oo.kooooo.koo..', 'oooooorooooooo.', 'ooooowwwoooooo.', '.ooooooooooo...', '...ooooooo.....', '..ooooooooo..o.', '..ooooooooo..oo', '..oo.ooo.oo..oo', '..oo.ooo.oooooo'] },
];
const EXTRA = { name: 'Kiln surprise', score: false, level: { name: 'Kiln surprise', three: 240, two: 600, free: true } };
const starRules = (l) => ['Finish the mosaic', `Finish within ${formatTime(l.two)} with at most 2 helps`, `Finish within ${formatTime(l.three)} with no help`];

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
   Clue logic. A cell is 1 (tile), 0 (surely bare) or -1 (unknown).
   --------------------------------------------------------- */
/** The lengths of the runs of tiles in a line. */
function runs(line) {
  const out = [];
  let n = 0;
  for (const v of line) {
    if (v === 1) n++;
    else if (n) { out.push(n); n = 0; }
  }
  if (n) out.push(n);
  return out;
}

/** Tries every way to place the runs and keeps what all of them agree on.
    Returns the improved line, or null if the runs cannot fit. */
function solveLine(clue, line) {
  const n = line.length;
  const canTile = Array(n).fill(false);
  const canBare = Array(n).fill(false);
  const memo = new Map();
  const place = (i, j) => {
    const key = i * 64 + j;
    if (memo.has(key)) return memo.get(key);
    let fits = false;
    if (i >= n) {
      fits = j === clue.length;
    } else {
      if (line[i] !== 1 && place(i + 1, j)) { fits = true; canBare[i] = true; }
      const end = i + clue[j];
      if (j < clue.length && end <= n && line[end] !== 1 && !line.slice(i, end).includes(0) && place(Math.min(n, end + 1), j + 1)) {
        fits = true;
        canTile.fill(true, i, end);
        if (end < n) canBare[end] = true;
      }
    }
    memo.set(key, fits);
    return fits;
  };
  if (!place(0, 0)) return null;
  return line.map((v, i) => (canTile[i] && canBare[i] ? -1 : canTile[i] ? 1 : 0));
}

/** Solves as far as line-by-line logic can go. complete: nothing is left unknown. */
function solveByLogic(rowClues, colClues) {
  const grid = rowClues.map(() => colClues.map(() => -1));
  let changed = true;
  while (changed) {
    changed = false;
    for (let y = 0; y < rowClues.length; y++) {
      const out = solveLine(rowClues[y], grid[y]);
      if (!out) return { grid, complete: false };
      out.forEach((v, x) => { if (v !== grid[y][x]) { grid[y][x] = v; changed = true; } });
    }
    for (let x = 0; x < colClues.length; x++) {
      const out = solveLine(colClues[x], grid.map((row) => row[x]));
      if (!out) return { grid, complete: false };
      out.forEach((v, y) => { if (v !== grid[y][x]) { grid[y][x] = v; changed = true; } });
    }
  }
  return { grid, complete: grid.every((row) => row.every((v) => v >= 0)) };
}

const solutionOf = (art) => art.map((row) => [...row].map((ch) => (ch === '.' ? 0 : 1)));
const rowCluesOf = (grid) => grid.map((row) => runs(row));
const colCluesOf = (grid) => grid[0].map((_, x) => runs(grid.map((row) => row[x])));

/** A random mirrored mosaic that logic alone can solve. */
function randomArt(size, rng) {
  for (let tries = 0; tries < 2000; tries++) {
    const art = [];
    for (let y = 0; y < size; y++) {
      const half = Array.from({ length: Math.ceil(size / 2) }, () => (rng() < 0.58 ? 'b' : '.'));
      art.push(half.join('') + half.slice(0, size >> 1).reverse().join(''));
    }
    const sol = solutionOf(art);
    if (solveByLogic(rowCluesOf(sol), colCluesOf(sol)).complete) return art;
  }
  return ['b'.repeat(size), ...Array(size - 1).fill('.'.repeat(size))];
}

function starsFor(seconds, level, helps) {
  if (seconds <= level.three && helps === 0) return 3;
  return seconds <= level.two && helps <= 2 ? 2 : 1;
}

/* ---------------------------------------------------------
   Playing. S holds everything about the board on the bench.
   --------------------------------------------------------- */
let S = null;

function setupLevel(level) {
  const art = level.free ? randomArt(8, random) : level.art;
  const sol = solutionOf(art);
  const rows = sol.length;
  const cols = sol[0].length;
  const rowClues = rowCluesOf(sol);
  const colClues = colCluesOf(sol);
  const most = (list) => Math.max(1, ...list.map((c) => c.length));
  // Room for the numbers, then as large a tile as fits
  const left = 24 + most(rowClues) * 26;
  const top = 20 + most(colClues) * 22;
  const size = Math.min(72, (624 - left) / cols, (600 - top) / rows);
  S = {
    level, art, sol, rows, cols, rowClues, colClues, size,
    x: left + (624 - left - size * cols) / 2, y: top,
    grid: sol.map((row) => row.map(() => -1)),
    time: 0, helps: 0, history: [], stroke: null, marking: false, wrong: [],
    cursor: { x: 0, y: 0 }, showCursor: false, solved: false,
  };
}

/** Sets one cell; changes made in one stroke are undone together. */
function setCell(x, y, value, step) {
  if (S.grid[y][x] === value) return false;
  step.push([x, y, S.grid[y][x]]);
  S.grid[y][x] = value;
  S.wrong = [];
  if (value === 1) sound.tone(300 + ((x + y) % 8) * 30, 0.06, 'triangle', 0.18);
  else sound.noise(0.05, 0.15, value === 0 ? 2500 : 900);
  return true;
}

/** Solved when every row and column shows its numbers. */
function isDone() {
  const tiles = S.grid.map((row) => row.map((v) => (v === 1 ? 1 : 0)));
  return JSON.stringify(rowCluesOf(tiles)) === JSON.stringify(S.rowClues)
    && JSON.stringify(colCluesOf(tiles)) === JSON.stringify(S.colClues);
}

function checkDone() {
  if (S.solved || !isDone()) return;
  S.solved = true;
  S.stroke = null;
  for (let y = 0; y < S.rows; y++) {
    for (let x = 0; x < S.cols; x++) if (S.sol[y][x] && (x + y) % 3 === 0) burst(S.x + (x + 0.5) * S.size, S.y + (y + 0.5) * S.size, '#fff1c4', 4, 80);
  }
  const stars = starsFor(S.time, S.level, S.helps);
  const score = Math.max(100, S.rows * S.cols * 20 - Math.floor(S.time) - S.helps * 100);
  const name = S.level.free ? 'a kiln surprise' : S.level.name;
  endLevel({ stars, score, title: 'Mosaic finished!', reason: `You laid ${name} in ${formatTime(S.time)}` });
}

/** One key press or tap: a tile (1) or a cross (0); doing it again takes it away. */
function toggleCell(x, y, kind) {
  if (S.solved) return;
  const step = [];
  setCell(x, y, S.grid[y][x] === kind ? -1 : kind, step);
  if (step.length) S.history.push(step);
  checkDone();
}

function undo() {
  if (S.solved) return;
  const step = S.history.pop();
  if (!step) return;
  for (let i = step.length - 1; i >= 0; i--) { const [x, y, v] = step[i]; S.grid[y][x] = v; }
  S.wrong = [];
  S.stroke = null;
  sound.tone(300, 0.1, 'triangle', 0.14, 220);
}

/** Lays or clears one certain cell, in the row that needs most help. */
function hint() {
  if (S.solved) return;
  const missing = (y) => S.sol[y].filter((v, x) => S.grid[y][x] !== v).length;
  const need = S.sol.map((_, y) => missing(y));
  const y = need.indexOf(Math.max(...need));
  if (!need[y]) return;
  // Tiles first, so that a hint always builds the picture
  let x = S.sol[y].findIndex((v, i) => v === 1 && S.grid[y][i] !== 1);
  if (x < 0) x = S.sol[y].findIndex((v, i) => S.grid[y][i] !== v);
  S.helps++;
  const step = [];
  setCell(x, y, S.sol[y][x], step);
  S.history.push(step);
  S.cursor = { x, y };
  S.showCursor = true;
  checkDone();
}

/** Points out tiles and crosses that are wrong. */
function check() {
  if (S.solved) return;
  S.wrong = [];
  S.grid.forEach((row, y) => row.forEach((v, x) => { if (v >= 0 && v !== S.sol[y][x]) S.wrong.push([x, y]); }));
  S.helps++;
  floatText(S.wrong.length ? `${S.wrong.length} to fix` : 'All good so far', W / 2, 600, '#7a2e1d');
  sound.tone(S.wrong.length ? 180 : 700, 0.2, 'triangle', 0.16);
}

function toggleMode() {
  S.marking = !S.marking;
  sound.click();
}

function updateGame(dt) {
  S.time += dt;
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'x' || key === 'c' || key === 'h' || key === 'z' || key === 'f' || key === 'Backspace') {
    if (key === 'x') { S.showCursor = true; toggleCell(S.cursor.x, S.cursor.y, 0); }
    else if (key === 'c') check();
    else if (key === 'h') hint();
    else if (key === 'f') toggleMode();
    else undo();
    return true;
  }
  return false;
}

function onPress(action) {
  if (!S.showCursor) { S.showCursor = true; if (action !== 'fire') return; }
  const c = S.cursor;
  if (action === 'fire') toggleCell(c.x, c.y, S.marking ? 0 : 1);
  else if (action === 'left') c.x = (c.x + S.cols - 1) % S.cols;
  else if (action === 'right') c.x = (c.x + 1) % S.cols;
  else if (action === 'up') c.y = (c.y + S.rows - 1) % S.rows;
  else if (action === 'down') c.y = (c.y + 1) % S.rows;
}

const BUTTONS = [
  { x: 16, y: 638, w: 188, h: 62, label: () => (S.marking ? 'Mode: ✕ (F)' : 'Mode: tile (F)'), run: toggleMode },
  { x: 214, y: 638, w: 130, h: 62, label: () => 'Undo (Z)', run: undo },
  { x: 354, y: 638, w: 130, h: 62, label: () => 'Check (C)', run: check },
  { x: 494, y: 638, w: 130, h: 62, label: () => 'Hint (H)', run: hint },
];

function cellAt(x, y) {
  const cx = Math.floor((x - S.x) / S.size);
  const cy = Math.floor((y - S.y) / S.size);
  return cx >= 0 && cy >= 0 && cx < S.cols && cy < S.rows ? { x: cx, y: cy } : null;
}

/** Tap, click or drag across the board. The first cell decides what the whole stroke does.
    button 2 is the right mouse button, which lays crosses. */
function onPointer(type, x, y, kind, button) {
  if (type === 'up') {
    S.stroke = null;
    return;
  }
  const cell = cellAt(x, y);
  if (type === 'down') {
    S.showCursor = false;
    const b = BUTTONS.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (b) { b.run(); return; }
    if (!cell || S.solved) return;
    const mark = button === 2 || S.marking ? 0 : 1;
    const value = S.grid[cell.y][cell.x] === mark ? -1 : mark;
    S.stroke = { value, from: S.grid[cell.y][cell.x], step: [] };
    S.history.push(S.stroke.step);
  }
  if (cell) S.cursor = cell;
  if (!S.stroke || !cell) return;
  // Dragging only changes cells that looked like the first one, so nothing is painted over by accident
  if (S.grid[cell.y][cell.x] === S.stroke.from) {
    setCell(cell.x, cell.y, S.stroke.value, S.stroke.step);
    checkDone();
  }
}

// Letting go anywhere ends a stroke, even if the game was paused in the middle of it
window.addEventListener('pointerup', () => { if (S) S.stroke = null; });

const hudValues = () => [['Time', formatTime(S.time)], ['3 ★', '≤ ' + formatTime(S.level.three)], ['Helps', S.helps]];

/* ---------------------------------------------------------
   Drawing: glazed tiles on a plaster board in a workshop
   --------------------------------------------------------- */
function drawNumbers(c, clue, done, x, y, dx, dy) {
  const list = clue.length ? clue : [0];
  list.forEach((n, i) => {
    const back = list.length - 1 - i;
    c.fillStyle = done ? 'rgba(74,44,31,.38)' : '#4a2c1f';
    c.fillText(n, x - back * dx, y - back * dy);
  });
}

function drawTile(c, x, y, s, color) {
  c.fillStyle = color;
  roundRect(c, x + 1, y + 1, s - 2, s - 2, s * 0.14);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.22)';
  roundRect(c, x + s * 0.16, y + s * 0.12, s * 0.55, s * 0.14, s * 0.07);
  c.fill();
}

function drawGame(c) {
  c.fillStyle = '#e9d9bd';
  c.fillRect(0, 0, W, H);
  // Flecks in the plaster
  const r = makeRandom(113);
  c.fillStyle = 'rgba(122,72,42,.16)';
  for (let i = 0; i < 260; i++) c.fillRect(r() * W, r() * H, 2 + r() * 3, 2);
  const s = S.size;
  const bw = s * S.cols;
  const bh = s * S.rows;
  c.fillStyle = '#b45f3c';
  roundRect(c, S.x - 8, S.y - 8, bw + 16, bh + 16, 10);
  c.fill();
  c.fillStyle = '#fbf3e0';
  c.fillRect(S.x, S.y, bw, bh);

  const cur = S.cursor;
  if (!S.solved && S.showCursor) {
    c.fillStyle = 'rgba(31,78,140,.13)';
    c.fillRect(8, S.y + cur.y * s, S.x + bw - 8, s);
    c.fillRect(S.x + cur.x * s, 8, s, S.y + bh - 8);
  }

  for (let y = 0; y < S.rows; y++) {
    for (let x = 0; x < S.cols; x++) {
      const px = S.x + x * s;
      const py = S.y + y * s;
      if (S.solved) {
        if (S.sol[y][x]) drawTile(c, px, py, s, GLAZE[S.art[y][x]]);
      } else if (S.grid[y][x] === 1) {
        drawTile(c, px, py, s, '#1f4e8c');
      } else if (S.grid[y][x] === 0) {
        c.strokeStyle = '#a5533a';
        c.lineWidth = Math.max(2, s * 0.09);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(px + s * 0.3, py + s * 0.3); c.lineTo(px + s * 0.7, py + s * 0.7);
        c.moveTo(px + s * 0.7, py + s * 0.3); c.lineTo(px + s * 0.3, py + s * 0.7);
        c.stroke();
      }
    }
  }

  if (!S.solved) {
    // Grout lines, heavier every five
    for (let i = 0; i <= S.cols; i++) { c.fillStyle = i % 5 === 0 ? '#8a5034' : '#cdb597'; c.fillRect(S.x + i * s - 1, S.y, i % 5 === 0 ? 3 : 1, bh); }
    for (let i = 0; i <= S.rows; i++) { c.fillStyle = i % 5 === 0 ? '#8a5034' : '#cdb597'; c.fillRect(S.x, S.y + i * s - 1, bw, i % 5 === 0 ? 3 : 1); }
  }

  for (const [x, y] of S.wrong) {
    c.strokeStyle = '#e11d2e';
    c.lineWidth = 4;
    circle(c, S.x + (x + 0.5) * s, S.y + (y + 0.5) * s, s * 0.34);
    c.stroke();
  }
  if (!S.solved && S.showCursor) {
    c.strokeStyle = '#e8a317';
    c.lineWidth = 4;
    c.strokeRect(S.x + cur.x * s + 2, S.y + cur.y * s + 2, s - 4, s - 4);
  }

  const font = Math.round(clamp(s * 0.62, 18, 26));
  c.font = `bold ${font}px ${INFO.font}`;
  c.textBaseline = 'middle';
  c.textAlign = 'right';
  S.rowClues.forEach((clue, y) => {
    const done = String(runs(S.grid[y])) === String(clue);
    drawNumbers(c, clue, done, S.x - 14, S.y + (y + 0.5) * s + 1, 26, 0);
  });
  c.textAlign = 'center';
  S.colClues.forEach((clue, x) => {
    const done = String(runs(S.grid.map((row) => row[x]))) === String(clue);
    drawNumbers(c, clue, done, S.x + (x + 0.5) * s, S.y - 21, 0, 22);
  });

  for (const b of BUTTONS) {
    const active = b.run === toggleMode && S.marking;
    c.fillStyle = active ? '#a5533a' : '#1f4e8c';
    roundRect(c, b.x, b.y, b.w, b.h, 12);
    c.fill();
    c.fillStyle = '#fbf3e0';
    c.font = 'bold 22px ' + INFO.font;
    c.fillText(b.label(), b.x + b.w / 2, b.y + b.h / 2 + 1, b.w - 12);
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.button);
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.init();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer */ }
  sendPointer('down', e);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());   // right click lays a cross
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
