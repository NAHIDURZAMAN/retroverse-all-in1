/* =========================================================
   SUDOKU: Game 15 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas compared with the earlier games:
     - ONE set of rules for 4 × 4, 6 × 6 and 9 × 9 boards
       (boxes of 2 × 2, 2 × 3 and 3 × 3)
     - BITMASKS: the digits still allowed in a row, column
       or box stored as the bits of one number
     - A BACKTRACKING SOLVER that picks the most constrained
       cell first, used three ways: to build a full board,
       to count solutions, and to check a puzzle is fair
     - A PUZZLE GENERATOR that removes digits while the
       puzzle still has exactly ONE solution
     - An UNDO stack of snapshots, and pencil-mark notes

   How this file is organised:
     1. Constants      (levels, timings)
     2. Game state
     3. Board maths    (rows, columns, boxes, peers)
     4. The solver and the generator
     5. Playing        (placing digits, notes, hints, undo)
     6. Sound effects
     7. Drawing
     8. Input
     9. User interface (screens, number pad, saving)
    10. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

// size: the board is size × size. box: [rows, cols] of one box.
// givens: how many digits are filled in at the start (fewer = harder).
// par: seconds for the time star. maxMistakes: 0 means no limit.
const LEVELS = [
  { name: 'First Sketch', size: 4, box: [2, 2], givens: 8, par: 60, maxMistakes: 0,
    intro: 'Fill the board so every row, every column and every 2 × 2 box has the digits 1 to 4 exactly once.' },
  { name: 'Rough Draft', size: 4, box: [2, 2], givens: 6, par: 90, maxMistakes: 0,
    intro: 'Fewer digits to start with. Look for the row, column or box that is nearly full.' },
  { name: 'Floor Plan', size: 6, box: [2, 3], givens: 20, par: 180, maxMistakes: 0,
    intro: 'A 6 × 6 board with boxes of 2 rows × 3 columns. Use the digits 1 to 6.' },
  { name: 'Side Elevation', size: 6, box: [2, 3], givens: 15, par: 300, maxMistakes: 0,
    intro: 'A trickier 6 × 6. If you are not sure, try Notes: pencil in the digits a square could be.' },
  { name: 'Ground Floor', size: 9, box: [3, 3], givens: 40, par: 480, maxMistakes: 0,
    intro: 'The real thing: a 9 × 9 board with 3 × 3 boxes. Plenty of digits to help you start.' },
  { name: 'First Floor', size: 9, box: [3, 3], givens: 35, par: 600, maxMistakes: 0,
    intro: 'A few more empty squares. Scan each digit across the boxes to find where it must go.' },
  { name: 'Pencil Marks', size: 9, box: [3, 3], givens: 31, par: 720, maxMistakes: 0,
    intro: 'Time for notes! Press N (or the Notes button) and pencil in candidates. Correct digits clear the notes around them.' },
  { name: 'Careful Builder', size: 9, box: [3, 3], givens: 30, par: 720, maxMistakes: 3,
    intro: 'New rule: only 3 mistakes allowed. A fourth wrong digit and the plan is rejected!' },
  { name: 'Skyscraper', size: 9, box: [3, 3], givens: 27, par: 900, maxMistakes: 0,
    intro: 'A hard puzzle. You will need notes and patience.' },
  { name: 'Master Architect', size: 9, box: [3, 3], givens: 25, par: 1080, maxMistakes: 3,
    intro: 'The hardest blueprint, and only 3 mistakes allowed. Good luck, architect!' }
];

const TIMING = {
  wrongMs: 600,     // a wrong digit flashes
  resultMs: 1400    // the finished board shines before the result screen
};

const STORAGE_KEY = 'retroverse:sudoku';

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

// The random number source. The tests swap it for a seeded one.
let random = Math.random;

// A small seeded random generator (mulberry32): the same seed gives the same puzzle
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

/* =========================================================
   2. GAME STATE
   ========================================================= */

const state = {
  // 'menu' | 'levels' | 'intro' | 'playing' | 'paused' | 'over' | 'result'
  phase: 'menu',
  levelIndex: 0,
  dims: null,             // { n, br, bc }
  grid: [],               // the digits on the board (0 = empty)
  solution: [],
  givens: [],             // true for the starting digits
  notes: [],              // pencil marks: one bitmask per square
  selected: 0,
  notesMode: false,
  mistakes: 0,
  hintsUsed: 0,
  history: [],            // undo snapshots
  flash: null,            // { index, start } a wrong digit
  units: [],              // finished rows/columns/boxes shining: { cells, start }
  winTime: 0,

  clockRunning: false,
  clockStart: 0,
  elapsedBefore: 0,

  soundOn: true,
  lastResult: null,
  progress: { unlocked: 1, levels: {} }
};

let particles = [];

const VIEW = 600;
const view = { scale: 1 };

/* =========================================================
   3. BOARD MATHS
   ---------------------------------------------------------
   Squares are numbered 0 … n×n-1, row by row.
   A square's PEERS are the other squares in its row, its
   column and its box: none of them may hold the same digit.
   ========================================================= */

function makeDims(size, box) {
  return { n: size, br: box[0], bc: box[1] };
}

function boxOf(dims, row, col) {
  const boxesPerRow = dims.n / dims.bc;
  return Math.floor(row / dims.br) * boxesPerRow + Math.floor(col / dims.bc);
}

// The squares of every row, column and box ("units")
function unitsFor(dims) {
  const n = dims.n;
  const rows = [], cols = [], boxes = [];
  for (let i = 0; i < n; i++) { rows.push([]); cols.push([]); boxes.push([]); }
  for (let index = 0; index < n * n; index++) {
    const r = Math.floor(index / n);
    const c = index % n;
    rows[r].push(index);
    cols[c].push(index);
    boxes[boxOf(dims, r, c)].push(index);
  }
  return { rows: rows, cols: cols, boxes: boxes };
}

function peersOf(dims, index) {
  const n = dims.n;
  const r = Math.floor(index / n);
  const c = index % n;
  const b = boxOf(dims, r, c);
  const peers = [];
  for (let i = 0; i < n * n; i++) {
    if (i === index) continue;
    const ri = Math.floor(i / n);
    const ci = i % n;
    if (ri === r || ci === c || boxOf(dims, ri, ci) === b) peers.push(i);
  }
  return peers;
}

const bit = function (digit) { return 1 << (digit - 1); };

function digitsInMask(mask, n) {
  const digits = [];
  for (let d = 1; d <= n; d++) if (mask & bit(d)) digits.push(d);
  return digits;
}

function shuffled(list, rng) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = copy[i]; copy[i] = copy[j]; copy[j] = t;
  }
  return copy;
}

/* =========================================================
   4. THE SOLVER AND THE GENERATOR
   ---------------------------------------------------------
   For every row, column and box we keep a BITMASK of the
   digits already used: bit 0 = digit 1, bit 1 = digit 2 …
   The digits a square can still take are then one line:
       free = all & ~(rowUsed | colUsed | boxUsed)
   The solver always fills the square with the FEWEST
   choices first ("most constrained first"), which makes it
   fast enough to run hundreds of times while generating.
   ========================================================= */

// Fills `grid` (changed in place) and returns how many solutions it found, stopping at `limit`.
// With an rng, digits are tried in random order: that's how a random full board is built.
// When it stops at the limit, the grid holds the last solution found.
function solve(grid, dims, limit, rng) {
  const n = dims.n;
  const all = (1 << n) - 1;
  const rowUsed = new Array(n).fill(0);
  const colUsed = new Array(n).fill(0);
  const boxUsed = new Array(n).fill(0);
  const boxIds = [];
  const empties = [];
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n);
    const c = i % n;
    const b = boxOf(dims, r, c);
    boxIds.push(b);
    const v = grid[i];
    if (!v) { empties.push(i); continue; }
    const m = bit(v);
    if ((rowUsed[r] | colUsed[c] | boxUsed[b]) & m) return 0;   // the starting digits clash
    rowUsed[r] |= m; colUsed[c] |= m; boxUsed[b] |= m;
  }
  let count = 0;

  function step(remaining) {
    if (remaining === 0) { count++; return count >= limit; }
    // Find the empty square with the fewest possible digits
    let best = -1, bestMask = 0, bestCount = 99;
    for (let k = 0; k < empties.length; k++) {
      const i = empties[k];
      if (grid[i]) continue;
      const free = all & ~(rowUsed[Math.floor(i / n)] | colUsed[i % n] | boxUsed[boxIds[i]]);
      let bits = 0;
      for (let f = free; f; f &= f - 1) bits++;
      if (bits < bestCount) { best = i; bestMask = free; bestCount = bits; if (bits <= 1) break; }
    }
    if (bestCount === 0) return false;   // a dead end: back up
    let digits = digitsInMask(bestMask, n);
    if (rng) digits = shuffled(digits, rng);
    const r = Math.floor(best / n), c = best % n, b = boxIds[best];
    for (let k = 0; k < digits.length; k++) {
      const m = bit(digits[k]);
      grid[best] = digits[k];
      rowUsed[r] |= m; colUsed[c] |= m; boxUsed[b] |= m;
      if (step(remaining - 1)) return true;
      rowUsed[r] &= ~m; colUsed[c] &= ~m; boxUsed[b] &= ~m;
      grid[best] = 0;
    }
    return false;
  }

  step(empties.length);
  return count;
}

function countSolutions(grid, dims, limit) {
  return solve(grid.slice(), dims, limit || 2);
}

// A new puzzle: a random full board, then remove digits one by one in random order,
// putting each back if removing it would allow a second solution.
function generatePuzzle(dims, givens, rng) {
  const n = dims.n;
  const solution = new Array(n * n).fill(0);
  solve(solution, dims, 1, rng);
  const puzzle = solution.slice();
  let filled = n * n;
  const order = shuffled(Array.from({ length: n * n }, function (_, i) { return i; }), rng);
  for (let k = 0; k < order.length && filled > givens; k++) {
    const i = order[k];
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions(puzzle, dims, 2) !== 1) puzzle[i] = keep;
    else filled--;
  }
  return { puzzle: puzzle, solution: solution };
}

/* =========================================================
   5. PLAYING
   ========================================================= */

let unitCache = null;
let peerCache = [];

function currentLevel() {
  return LEVELS[state.levelIndex];
}

function setupLevel(index, rng) {
  const level = LEVELS[index];
  state.levelIndex = index;
  state.dims = makeDims(level.size, level.box);
  const made = generatePuzzle(state.dims, level.givens, rng || random);
  state.grid = made.puzzle.slice();
  state.solution = made.solution;
  state.givens = made.puzzle.map(function (v) { return v !== 0; });
  state.notes = new Array(level.size * level.size).fill(0);
  state.selected = state.givens.indexOf(false);
  state.notesMode = false;
  state.mistakes = 0;
  state.hintsUsed = 0;
  state.history = [];
  state.flash = null;
  state.units = [];
  state.winTime = 0;
  state.lastResult = null;
  state.clockRunning = false;
  state.elapsedBefore = 0;
  particles = [];
  unitCache = unitsFor(state.dims);
  peerCache = [];
  for (let i = 0; i < level.size * level.size; i++) peerCache.push(peersOf(state.dims, i));
  buildPad();
  updateHud();
}

function enterPlay() {
  hideAllOverlays();
  state.phase = 'playing';
  startClock();
  saveProgress();
  updateHud();
  canvas.focus({ preventScroll: true });
}

function startLevel(index, rng) {
  setupLevel(index, rng);
  enterPlay();
}

function restart() {
  playSound('click');
  startLevel(state.levelIndex);
}

// --- The clock ---

function startClock() {
  if (state.clockRunning) return;
  state.clockRunning = true;
  state.clockStart = performance.now();
}

function stopClock() {
  if (!state.clockRunning) return;
  state.elapsedBefore += performance.now() - state.clockStart;
  state.clockRunning = false;
}

function elapsedSeconds() {
  const ms = state.elapsedBefore + (state.clockRunning ? performance.now() - state.clockStart : 0);
  return Math.floor(ms / 1000);
}

// --- Rules ---

function canEdit(index) {
  return state.phase === 'playing' && index >= 0 && index < state.grid.length && !state.givens[index];
}

function isWrong(index) {
  return state.grid[index] !== 0 && state.grid[index] !== state.solution[index];
}

function isSolved() {
  return state.grid.every(function (v, i) { return v === state.solution[i]; });
}

// Squares whose digit also appears among their peers (shown in red)
function conflicts() {
  const bad = new Set();
  state.grid.forEach(function (v, i) {
    if (!v) return;
    peerCache[i].forEach(function (p) { if (state.grid[p] === v) bad.add(i); });
  });
  return bad;
}

// How many of each digit are placed correctly (the number pad shows what's left)
function placedCount(digit) {
  let count = 0;
  state.grid.forEach(function (v, i) { if (v === digit && state.solution[i] === digit) count++; });
  return count;
}

function snapshot(index) {
  state.history.push({ index: index, grid: state.grid.slice(), notes: state.notes.slice() });
  if (state.history.length > 300) state.history.shift();
}

// Put a digit (or a note) in the selected square. Returns what happened.
function enterDigit(digit) {
  const i = state.selected;
  const n = state.dims.n;
  if (!canEdit(i) || digit < 1 || digit > n) return 'blocked';
  if (state.notesMode) {
    if (state.grid[i]) return 'blocked';
    snapshot(i);
    state.notes[i] ^= bit(digit);
    playSound('note');
    updateHud();
    return 'note';
  }
  if (state.grid[i] === digit) return 'same';
  snapshot(i);
  state.grid[i] = digit;
  state.notes[i] = 0;
  if (digit !== state.solution[i]) {
    state.mistakes++;
    state.flash = { index: i, start: performance.now() };
    playSound('wrong');
    updateHud();
    const level = currentLevel();
    if (level.maxMistakes && state.mistakes > level.maxMistakes) finishLevel('mistakes');
    return 'wrong';
  }
  // A correct digit rubs out that note from its row, column and box
  peerCache[i].forEach(function (p) { state.notes[p] &= ~bit(digit); });
  playSound('place');
  celebrateUnits(i);
  updateHud();
  if (isSolved()) finishLevel('win');
  return 'correct';
}

function erase() {
  const i = state.selected;
  if (!canEdit(i) || (!state.grid[i] && !state.notes[i])) return false;
  snapshot(i);
  state.grid[i] = 0;
  state.notes[i] = 0;
  playSound('erase');
  updateHud();
  return true;
}

function undo() {
  if (state.phase !== 'playing' || state.history.length === 0) return false;
  const last = state.history.pop();
  state.grid = last.grid;
  state.notes = last.notes;
  state.selected = last.index;
  playSound('erase');
  updateHud();
  return true;
}

function toggleNotes() {
  if (state.phase !== 'playing') return;
  state.notesMode = !state.notesMode;
  playSound('click');
  updateHud();
}

// A hint fills in the selected square, or (if that one is already right)
// the empty square with the fewest possible digits: the most "obvious" one.
function hint() {
  if (state.phase !== 'playing') return -1;
  let target = state.selected;
  if (!canEdit(target) || state.grid[target] === state.solution[target]) {
    target = -1;
    let fewest = 99;
    for (let i = 0; i < state.grid.length; i++) {
      if (state.givens[i] || state.grid[i] === state.solution[i]) continue;
      let used = 0;
      peerCache[i].forEach(function (p) { if (state.grid[p] && !isWrong(p)) used |= bit(state.grid[p]); });
      const options = digitsInMask(((1 << state.dims.n) - 1) & ~used, state.dims.n).length;
      if (options < fewest) { fewest = options; target = i; }
    }
  }
  if (target < 0) return -1;
  snapshot(target);
  state.hintsUsed++;
  state.selected = target;
  const digit = state.solution[target];
  state.grid[target] = digit;
  state.notes[target] = 0;
  peerCache[target].forEach(function (p) { state.notes[p] &= ~bit(digit); });
  playSound('hint');
  celebrateUnits(target);
  updateHud();
  if (isSolved()) finishLevel('win');
  return target;
}

// When a row, column or box is complete and correct, it shines for a moment
function celebrateUnits(index) {
  const n = state.dims.n;
  const r = Math.floor(index / n);
  const c = index % n;
  const groups = [unitCache.rows[r], unitCache.cols[c], unitCache.boxes[boxOf(state.dims, r, c)]];
  groups.forEach(function (cells) {
    if (cells.every(function (i) { return state.grid[i] === state.solution[i]; })) {
      state.units.push({ cells: cells, start: performance.now() });
      playSound('unit');
    }
  });
}

function select(index) {
  if (state.phase !== 'playing' || index < 0 || index >= state.grid.length) return;
  state.selected = index;
  updateHud();
}

function moveSelection(dr, dc) {
  const n = state.dims.n;
  const r = Math.min(n - 1, Math.max(0, Math.floor(state.selected / n) + dr));
  const c = Math.min(n - 1, Math.max(0, state.selected % n + dc));
  select(r * n + c);
}

// --- Stars and score ---

function starsFor(mistakes, hints, seconds, par) {
  return 1 + (mistakes === 0 && hints === 0 ? 1 : 0) + (seconds <= par ? 1 : 0);
}

function computeScore(cells, seconds, par, mistakes, hints) {
  const score = cells * 10 + Math.max(0, par - seconds) * 2 - mistakes * 30 - hints * 50;
  return Math.max(50, score);
}

function finishLevel(outcome) {
  stopClock();
  state.phase = 'over';
  const level = currentLevel();
  const seconds = elapsedSeconds();
  if (outcome === 'win') {
    const stars = starsFor(state.mistakes, state.hintsUsed, seconds, level.par);
    const score = computeScore(level.size * level.size, seconds, level.par, state.mistakes, state.hintsUsed);
    const newBest = recordResult(state.levelIndex, stars, score);
    state.lastResult = { outcome: 'win', stars: stars, score: score, seconds: seconds, newBest: newBest };
    state.winTime = performance.now();
    spawnSparkles(70);
    playSound('win');
  } else {
    state.lastResult = { outcome: 'mistakes', stars: 0, score: 0, seconds: seconds, newBest: false };
    playSound('lose');
  }
  saveProgress();
  updateHud();
  setTimeout(showResult, reducedMotion ? 400 : TIMING.resultMs);
}

function recordResult(index, stars, score) {
  const key = String(index + 1);
  const previous = state.progress.levels[key] || { stars: 0, best: 0 };
  const newBest = score > previous.best;
  state.progress.levels[key] = {
    stars: Math.max(previous.stars, stars),
    best: Math.max(previous.best, score)
  };
  state.progress.unlocked = Math.max(state.progress.unlocked, Math.min(LEVELS.length, index + 2));
  return newBest;
}

function togglePause() {
  if (state.phase === 'playing') {
    stopClock();
    state.phase = 'paused';
    pauseOverlay.hidden = false;
    document.getElementById('resume-btn').focus({ preventScroll: true });
    playSound('click');
  } else if (state.phase === 'paused') {
    state.phase = 'playing';
    pauseOverlay.hidden = true;
    startClock();
    canvas.focus({ preventScroll: true });
    playSound('click');
  }
  updateHud();
}

/* =========================================================
   6. SOUND EFFECTS (made with the Web Audio API, no files)
   ========================================================= */

let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, delay, duration, type, volume, endFreq) {
  const ac = getAudioContext();
  if (!ac) return;
  const start = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

const SOUNDS = {
  place: function () { tone(660, 0, 0.08, 'triangle', 0.06); },
  note: function () { tone(1200, 0, 0.04, 'sine', 0.03); },
  erase: function () { tone(300, 0, 0.08, 'triangle', 0.04, 200); },
  wrong: function () { tone(220, 0, 0.18, 'square', 0.04, 160); },
  hint: function () { tone(880, 0, 0.1, 'sine', 0.05); tone(1320, 0.08, 0.15, 'sine', 0.04); },
  unit: function () { [784, 988, 1175].forEach(function (f, i) { tone(f, i * 0.06, 0.18, 'triangle', 0.04); }); },
  win: function () { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, i * 0.1, 0.4, 'triangle', 0.07); }); },
  lose: function () { [392, 330, 262].forEach(function (f, i) { tone(f, i * 0.15, 0.35, 'triangle', 0.06); }); },
  star: function () { tone(1318.5, 0, 0.35, 'sine', 0.07); tone(1975.5, 0.02, 0.25, 'sine', 0.03); },
  click: function () { tone(900, 0, 0.04, 'square', 0.03); }
};

function playSound(name) {
  if (!state.soundOn) return;
  try { SOUNDS[name](); } catch (error) { /* sound is optional */ }
}

/* =========================================================
   7. DRAWING
   ========================================================= */

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const boardWrap = document.getElementById('board-wrap');
const FONT = '"Trebuchet MS", "Segoe UI", Ubuntu, "DejaVu Sans", sans-serif';

function fitBoard() {
  const pageWidth = document.documentElement.clientWidth;
  const wide = pageWidth >= 880;
  const availableWidth = wide ? Math.min(pageWidth - 320, 600) : Math.min(pageWidth - 24, 600);
  const availableHeight = Math.max(260, window.innerHeight - (wide ? 190 : 300));
  const cssSize = Math.max(260, Math.floor(Math.min(availableWidth, availableHeight)));
  boardWrap.style.width = cssSize + 'px';
  canvas.style.height = cssSize + 'px';
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(cssSize * dpr);
  canvas.height = Math.round(cssSize * dpr);
  view.scale = cssSize / VIEW;
  ctx.setTransform(view.scale * dpr, 0, 0, view.scale * dpr, 0, 0);
}

function geometry() {
  const pad = 16;
  return { pad: pad, cell: (VIEW - pad * 2) / state.dims.n };
}

function cellRect(g, index) {
  const n = state.dims.n;
  return { x: g.pad + (index % n) * g.cell, y: g.pad + Math.floor(index / n) * g.cell };
}

function drawBackground() {
  ctx.fillStyle = '#17497f';
  ctx.fillRect(0, 0, VIEW, VIEW);
  // Fine blueprint grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= VIEW; x += 15) {
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, VIEW); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, x + 0.5); ctx.lineTo(VIEW, x + 0.5); ctx.stroke();
  }
}

function drawHighlights(g, now) {
  const n = state.dims.n;
  const sel = state.selected;
  const sr = Math.floor(sel / n), sc = sel % n, sb = boxOf(state.dims, sr, sc);
  const selDigit = state.grid[sel];
  const bad = conflicts();
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n), c = i % n;
    const p = cellRect(g, i);
    let fill = null;
    if (r === sr || c === sc || boxOf(state.dims, r, c) === sb) fill = 'rgba(255, 255, 255, 0.07)';
    if (selDigit && state.grid[i] === selDigit) fill = 'rgba(255, 216, 102, 0.22)';
    if (bad.has(i)) fill = 'rgba(255, 99, 99, 0.3)';
    if (i === sel) fill = 'rgba(255, 216, 102, 0.42)';
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(p.x, p.y, g.cell, g.cell); }
  }
  // Finished rows/columns/boxes shine for a moment
  state.units = state.units.filter(function (u) { return now - u.start < 700; });
  state.units.forEach(function (u) {
    const a = 0.35 * (1 - (now - u.start) / 700);
    ctx.fillStyle = 'rgba(140, 220, 255, ' + a.toFixed(3) + ')';
    u.cells.forEach(function (i) { const p = cellRect(g, i); ctx.fillRect(p.x, p.y, g.cell, g.cell); });
  });
  // The whole board ripples when it's solved
  if (state.winTime) {
    const t = (now - state.winTime) / 1000;
    for (let i = 0; i < n * n; i++) {
      const d = Math.hypot(Math.floor(i / n) - (n - 1) / 2, i % n - (n - 1) / 2) / n;
      const a = Math.max(0, 0.45 - Math.abs(t * 1.4 - d) * 2.2);
      if (a > 0) { const p = cellRect(g, i); ctx.fillStyle = 'rgba(255, 216, 102, ' + a.toFixed(3) + ')'; ctx.fillRect(p.x, p.y, g.cell, g.cell); }
    }
  }
}

function drawGridLines(g) {
  const n = state.dims.n;
  const size = g.cell * n;
  for (let k = 0; k <= n; k++) {
    const thickRow = k % state.dims.br === 0;
    const thickCol = k % state.dims.bc === 0;
    ctx.strokeStyle = thickRow ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = thickRow ? 3 : 1;
    ctx.beginPath(); ctx.moveTo(g.pad, g.pad + k * g.cell); ctx.lineTo(g.pad + size, g.pad + k * g.cell); ctx.stroke();
    ctx.strokeStyle = thickCol ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = thickCol ? 3 : 1;
    ctx.beginPath(); ctx.moveTo(g.pad + k * g.cell, g.pad); ctx.lineTo(g.pad + k * g.cell, g.pad + size); ctx.stroke();
  }
}

function drawDigits(g, now) {
  const n = state.dims.n;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < n * n; i++) {
    const p = cellRect(g, i);
    const v = state.grid[i];
    if (v) {
      let dx = 0;
      if (state.flash && state.flash.index === i && !reducedMotion) {
        const t = (now - state.flash.start) / TIMING.wrongMs;
        if (t < 1) dx = Math.sin(t * Math.PI * 6) * 5 * (1 - t);
      }
      if (state.givens[i]) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 ' + Math.round(g.cell * 0.56) + 'px ' + FONT;
      } else {
        ctx.fillStyle = isWrong(i) ? '#ff8a8a' : '#ffd866';
        ctx.font = '400 ' + Math.round(g.cell * 0.56) + 'px ' + FONT;
      }
      ctx.fillText(String(v), p.x + g.cell / 2 + dx, p.y + g.cell * 0.54);
      if (isWrong(i)) {
        ctx.strokeStyle = 'rgba(255, 138, 138, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x + g.cell * 0.28, p.y + g.cell * 0.78);
        ctx.lineTo(p.x + g.cell * 0.72, p.y + g.cell * 0.78);
        ctx.stroke();
      }
    } else if (state.notes[i]) {
      // Notes sit in a little grid inside the square, the same shape as a box
      const rows = state.dims.br, cols = state.dims.bc;
      ctx.fillStyle = 'rgba(190, 225, 255, 0.95)';
      ctx.font = '600 ' + Math.round(g.cell * 0.22) + 'px ' + FONT;
      for (let d = 1; d <= n; d++) {
        if (!(state.notes[i] & bit(d))) continue;
        const nr = Math.floor((d - 1) / cols), nc = (d - 1) % cols;
        ctx.fillText(String(d), p.x + (nc + 0.5) * g.cell / cols, p.y + (nr + 0.55) * g.cell / rows);
      }
    }
  }
}

// Keyboard focus ring and pencil mode marker on the selected square
function drawSelection(g) {
  const p = cellRect(g, state.selected);
  ctx.strokeStyle = state.notesMode ? '#8ce0ff' : '#ffd866';
  ctx.lineWidth = 3;
  ctx.setLineDash(state.notesMode ? [6, 4] : []);
  ctx.strokeRect(p.x + 2.5, p.y + 2.5, g.cell - 5, g.cell - 5);
  ctx.setLineDash([]);
}

function spawnSparkles(count) {
  if (reducedMotion) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 80 + Math.random() * 260;
    particles.push({ x: VIEW / 2, y: VIEW / 2, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.2 + Math.random() * 0.6, color: i % 3 ? '#ffd866' : '#8ce0ff' });
  }
}

function updateParticles(dt) {
  particles.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97; p.life -= dt; });
  particles = particles.filter(function (p) { return p.life > 0; });
}

function drawParticles() {
  particles.forEach(function (p) {
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function draw(now) {
  if (!state.dims) return;
  const g = geometry();
  drawBackground();
  drawHighlights(g, now);
  drawGridLines(g);
  drawDigits(g, now);
  if (state.phase === 'playing') drawSelection(g);
  drawParticles();
}

let lastFrameTime = performance.now();
let lastShownSeconds = -1;

function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  updateParticles(dt);
  draw(now);
  const seconds = elapsedSeconds();
  if (seconds !== lastShownSeconds) { lastShownSeconds = seconds; setText('timer', formatTime(seconds)); }
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   8. INPUT
   ========================================================= */

function cellAtPoint(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = (clientX - rect.left) / rect.width * VIEW;
  const y = (clientY - rect.top) / rect.height * VIEW;
  const g = geometry();
  const n = state.dims.n;
  const c = Math.floor((x - g.pad) / g.cell);
  const r = Math.floor((y - g.pad) / g.cell);
  if (r < 0 || c < 0 || r >= n || c >= n) return -1;
  return r * n + c;
}

canvas.addEventListener('pointerdown', function (event) {
  if (state.phase !== 'playing') return;
  const index = cellAtPoint(event.clientX, event.clientY);
  if (index >= 0) { select(index); playSound('click'); }
});

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

document.addEventListener('keydown', function (event) {
  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && key === 'z') {
    event.preventDefault();
    undo();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  if (key === 'm') { toggleSound(); return; }
  if (key === 'escape') { goBack(); return; }
  if (key === 'p') { togglePause(); return; }

  if (state.phase === 'menu') {
    if (key === 'enter' && !isInteractiveElement(event.target)) openLevels();
    return;
  }
  if (state.phase === 'intro') {
    if (key === 'enter' && !isInteractiveElement(event.target)) beginLevel();
    return;
  }
  if (key === 'r' && ['playing', 'over', 'result'].includes(state.phase)) { restart(); return; }
  if (state.phase !== 'playing') return;

  const moves = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] };
  if (moves[key]) {
    event.preventDefault();
    moveSelection(moves[key][0], moves[key][1]);
  } else if (/^[1-9]$/.test(key)) {
    enterDigit(Number(key));
  } else if (key === 'backspace' || key === 'delete' || key === '0') {
    event.preventDefault();
    erase();
  } else if (key === 'n') {
    toggleNotes();
  } else if (key === 'h') {
    hint();
  } else if (key === 'u') {
    undo();
  }
});

document.addEventListener('visibilitychange', function () {
  if (document.hidden && state.phase === 'playing') togglePause();
});

window.addEventListener('resize', fitBoard);

/* =========================================================
   9. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const levelsOverlay = document.getElementById('levels');
const introOverlay = document.getElementById('intro');
const pauseOverlay = document.getElementById('pause');
const resultOverlay = document.getElementById('result');
const soundButton = document.getElementById('sound-btn');
const pad = document.getElementById('pad');

function hideAllOverlays() {
  [menuOverlay, levelsOverlay, introOverlay, pauseOverlay, resultOverlay].forEach(function (overlay) {
    overlay.hidden = true;
  });
}

function setText(id, text) {
  const element = document.getElementById(id);
  if (element.textContent !== text) element.textContent = text;
}

function formatTime(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

// The number pad: one button per digit, showing how many are still to place
function buildPad() {
  pad.textContent = '';
  const n = state.dims.n;
  pad.style.setProperty('--cols', n === 4 ? 2 : 3);
  pad.style.setProperty('--n', n);
  for (let d = 1; d <= n; d++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pad-btn';
    button.dataset.digit = String(d);
    button.innerHTML = '<b>' + d + '</b><small></small>';
    button.addEventListener('click', function () { enterDigit(d); canvas.focus({ preventScroll: true }); });
    pad.appendChild(button);
  }
}

function updateHud() {
  if (!state.dims) return;
  const level = currentLevel();
  setText('level-number', 'Level ' + (state.levelIndex + 1) + ' of ' + LEVELS.length);
  setText('level-title', level.name);
  setText('mistakes', level.maxMistakes ? state.mistakes + '/' + level.maxMistakes : String(state.mistakes));
  document.getElementById('mistakes-counter').classList.toggle('warning', level.maxMistakes > 0 && state.mistakes >= level.maxMistakes);
  setText('hints', String(state.hintsUsed));
  const n = state.dims.n;
  pad.querySelectorAll('.pad-btn').forEach(function (button) {
    const d = Number(button.dataset.digit);
    const left = n - placedCount(d);
    button.querySelector('small').textContent = left ? String(left) : '✓';
    button.classList.toggle('done', left === 0);
    button.setAttribute('aria-label', (state.notesMode ? 'Note ' : 'Digit ') + d + ', ' + left + ' left');
  });
  const playing = state.phase === 'playing';
  const notesButton = document.getElementById('notes-btn');
  notesButton.setAttribute('aria-pressed', String(state.notesMode));
  setText('notes-btn', 'Notes: ' + (state.notesMode ? 'On' : 'Off'));
  pad.classList.toggle('notes', state.notesMode);
  document.getElementById('undo-btn').disabled = !playing || state.history.length === 0;
  document.getElementById('hint-btn').disabled = !playing;
  document.getElementById('erase-btn').disabled = !playing;
  notesButton.disabled = !playing;
  document.getElementById('pause-btn').disabled = !['playing', 'paused'].includes(state.phase);
  document.getElementById('restart-btn').disabled = !['playing', 'paused', 'over', 'result'].includes(state.phase);
  setText('pause-btn', state.phase === 'paused' ? 'Resume' : 'Pause');
  const r = Math.floor(state.selected / n) + 1, c = state.selected % n + 1;
  setText('status', 'Row ' + r + ', column ' + c + ': ' + (state.grid[state.selected] ? state.grid[state.selected] + (state.givens[state.selected] ? ' (given)' : '') : 'empty'));
}

function totalStars() {
  return Object.keys(state.progress.levels).reduce(function (sum, key) {
    return sum + (state.progress.levels[key].stars || 0);
  }, 0);
}

function leaveCurrentScreen() {
  stopClock();
  hideAllOverlays();
}

function openMenu() {
  leaveCurrentScreen();
  state.phase = 'menu';
  setText('total-stars', totalStars() + ' / ' + LEVELS.length * 3 + ' stars');
  menuOverlay.hidden = false;
  updateHud();
  document.getElementById('play-btn').focus({ preventScroll: true });
}

function openLevels() {
  leaveCurrentScreen();
  state.phase = 'levels';
  renderLevelGrid();
  levelsOverlay.hidden = false;
  updateHud();
  const focusTile = document.querySelector('.level-tile.current') || document.querySelector('.level-tile');
  focusTile.focus({ preventScroll: true });
  playSound('click');
}

const LOCK_SVG = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

function renderLevelGrid() {
  const grid = document.getElementById('level-grid');
  grid.textContent = '';
  LEVELS.forEach(function (level, index) {
    const locked = index + 1 > state.progress.unlocked;
    const record = state.progress.levels[String(index + 1)] || { stars: 0, best: 0 };
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'level-tile' + (index === state.levelIndex ? ' current' : '');
    tile.dataset.level = String(index + 1);
    tile.disabled = locked;
    let stars = '';
    for (let s = 1; s <= 3; s++) stars += '<span' + (s <= record.stars ? ' class="on"' : '') + '>★</span>';
    tile.innerHTML = '<span class="num">' + (index + 1) + '</span>' +
      '<span class="name">' + level.name + '</span>' +
      (locked ? LOCK_SVG : '<span class="tile-stars">' + stars + '</span>');
    tile.setAttribute('aria-label', 'Level ' + (index + 1) + ', ' + level.name +
      (locked ? ', locked' : ', ' + record.stars + ' of 3 stars'));
    tile.addEventListener('click', function () { openIntro(index); });
    grid.appendChild(tile);
  });
}

function openIntro(index) {
  if (index + 1 > state.progress.unlocked) return;
  leaveCurrentScreen();
  setupLevel(index);
  state.phase = 'intro';
  const level = LEVELS[index];
  setText('intro-number', 'Level ' + (index + 1));
  setText('intro-title', level.name);
  setText('intro-text', level.intro);
  const facts = document.getElementById('intro-facts');
  facts.textContent = '';
  const items = [
    ['Board', level.size + ' × ' + level.size],
    ['Digits', '1–' + level.size],
    ['Given', level.givens + ' of ' + level.size * level.size],
    ['Par', formatTime(level.par)]
  ];
  if (level.maxMistakes) items.push(['Mistakes allowed', String(level.maxMistakes)]);
  const record = state.progress.levels[String(index + 1)];
  if (record && record.best) items.push(['Best', record.best + ' pts · ' + '★'.repeat(record.stars)]);
  items.forEach(function (item) {
    const li = document.createElement('li');
    li.innerHTML = item[0] + ': <b></b>';
    li.querySelector('b').textContent = item[1];
    facts.appendChild(li);
  });
  introOverlay.hidden = false;
  updateHud();
  document.getElementById('intro-start').focus({ preventScroll: true });
  playSound('click');
}

function beginLevel() {
  if (state.phase !== 'intro') return;
  playSound('click');
  enterPlay();
}

function showResult() {
  const result = state.lastResult;
  if (!result || state.phase !== 'over') return;
  state.phase = 'result';
  hideAllOverlays();
  const isLast = state.levelIndex === LEVELS.length - 1;
  const won = result.outcome === 'win';
  setText('result-title', won ? (isLast ? 'Master Architect!' : 'Blueprint Approved!') : 'Plan Rejected');
  const starBox = document.getElementById('result-stars');
  starBox.setAttribute('aria-label', result.stars + ' of 3 stars');
  starBox.querySelectorAll('.star').forEach(function (star, i) {
    star.classList.remove('on');
    void star.offsetWidth;
    if (i < result.stars) star.classList.add('on');
  });
  setText('result-score', String(result.score));
  document.getElementById('result-score-line').hidden = !won;
  document.getElementById('new-best').hidden = !result.newBest;
  const level = currentLevel();
  setText('result-text', won
    ? 'Solved in ' + formatTime(result.seconds) + ' (par ' + formatTime(level.par) + ') · ' +
      state.mistakes + (state.mistakes === 1 ? ' mistake' : ' mistakes') + ' · ' +
      state.hintsUsed + (state.hintsUsed === 1 ? ' hint' : ' hints')
    : 'More than ' + level.maxMistakes + ' wrong digits. Take your time and try a new puzzle!');
  const nextButton = document.getElementById('next-btn');
  nextButton.hidden = isLast || !won;
  resultOverlay.hidden = false;
  updateHud();
  (nextButton.hidden ? document.getElementById('retry-btn') : nextButton).focus({ preventScroll: true });
  for (let i = 0; i < result.stars; i++) {
    setTimeout(function () { playSound('star'); }, reducedMotion ? 0 : 250 * i + 150);
  }
}

function goBack() {
  if (['playing', 'paused', 'over', 'result', 'intro'].includes(state.phase)) { openLevels(); return; }
  if (state.phase === 'levels') openMenu();
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  saveProgress();
  playSound('click');
}

// --- Saving ---

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1,
      unlocked: state.progress.unlocked,
      levels: state.progress.levels,
      soundOn: state.soundOn,
      lastLevel: state.levelIndex + 1
    }));
  } catch (error) { /* storage blocked: fine */ }
}

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || saved.version !== 1) return;
    if (Number.isInteger(saved.unlocked)) state.progress.unlocked = Math.max(1, Math.min(LEVELS.length, saved.unlocked));
    if (saved.levels && typeof saved.levels === 'object') {
      Object.keys(saved.levels).forEach(function (key) {
        const record = saved.levels[key];
        const index = Number(key);
        if (Number.isInteger(index) && index >= 1 && index <= LEVELS.length && record && typeof record === 'object') {
          state.progress.levels[key] = {
            stars: Math.max(0, Math.min(3, Number(record.stars) || 0)),
            best: Math.max(0, Number(record.best) || 0)
          };
        }
      });
    }
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
    if (Number.isInteger(saved.lastLevel)) {
      state.levelIndex = Math.max(0, Math.min(state.progress.unlocked - 1, saved.lastLevel - 1));
    }
  } catch (error) { /* start fresh */ }
}

document.getElementById('play-btn').addEventListener('click', openLevels);
document.getElementById('levels-back').addEventListener('click', openMenu);
document.getElementById('intro-start').addEventListener('click', beginLevel);
document.getElementById('intro-back').addEventListener('click', openLevels);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('pause-quit').addEventListener('click', openLevels);
document.getElementById('next-btn').addEventListener('click', function () { openIntro(state.levelIndex + 1); });
document.getElementById('retry-btn').addEventListener('click', restart);
document.getElementById('result-levels').addEventListener('click', openLevels);
document.getElementById('result-menu').addEventListener('click', openMenu);
document.getElementById('notes-btn').addEventListener('click', function () { toggleNotes(); canvas.focus({ preventScroll: true }); });
document.getElementById('erase-btn').addEventListener('click', function () { erase(); canvas.focus({ preventScroll: true }); });
document.getElementById('hint-btn').addEventListener('click', function () { hint(); canvas.focus({ preventScroll: true }); });
document.getElementById('undo-btn').addEventListener('click', function () { undo(); canvas.focus({ preventScroll: true }); });
document.getElementById('restart-btn').addEventListener('click', restart);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('levels-btn').addEventListener('click', openLevels);
soundButton.addEventListener('click', toggleSound);

/* =========================================================
   10. START-UP
   ========================================================= */

function init() {
  loadProgress();
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  fitBoard();
  setupLevel(state.levelIndex);   // a board behind the menu
  openMenu();
  requestAnimationFrame(gameLoop);
}

init();
