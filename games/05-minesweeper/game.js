/* =========================================================
   MINESWEEPER: Game 05 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas compared with Brick Breaker:
     - FLOOD FILL: revealing an empty area spreads to its neighbours
       (done with a queue, which is "breadth-first search")
     - NEIGHBOURS on a grid, and counting them
     - A fair RANDOM SHUFFLE (Fisher–Yates) to place mines
     - The first click is always safe (mines are placed AFTER it)
     - Right-click, middle-click, long-press and a "flag mode"
     - A TIMER that can pause, and best times per difficulty

   How this file is organised:
     1. Constants
     2. Game state
     3. The board      (cells, neighbours, placing mines)
     4. Game rules     (reveal, flood fill, flags, chording, win/lose)
     5. Timer
     6. Sound effects
     7. Drawing
     8. Input
     9. User interface
    10. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

const DIFFICULTIES = {
  beginner:     { label: 'Beginner',     rows: 9,  cols: 9,  mines: 10 },
  intermediate: { label: 'Intermediate', rows: 16, cols: 16, mines: 40 },
  expert:       { label: 'Expert',       rows: 16, cols: 30, mines: 99 }
};

// Colour for each number 1..8 (index 0 is unused)
const NUMBER_COLORS = [null, '#1d5fd1', '#18864b', '#d63a2f', '#6d3fc9', '#a1520f', '#0e7a8a', '#222222', '#6b7280'];

const COLORS = {
  water: ['#1d6fb0', '#1a66a4'],   // checkerboard of covered tiles
  waterLight: '#4a9ad8',
  waterDark: '#134f80',
  sand: ['#f1dfb4', '#ead39f'],    // checkerboard of revealed tiles
  mine: '#1b2433',
  buoy: '#ff6f61',
  exploded: '#ff8a7a',
  cursor: '#3fbf9f'
};

const MIN_CELL = 20;            // smallest tile size in pixels
const MAX_CELL = 44;            // largest tile size in pixels
const REVEAL_WAVE_MS = 22;      // delay per step of the flood-fill wave
const REVEAL_POP_MS = 160;      // how long a tile takes to "pop" open
const LONG_PRESS_MS = 420;      // touch: hold this long to place a flag

const STORAGE_KEY = 'my-game-collection.minesweeper.v1';
const LEVEL_KEY = 'retroverse:minesweeper';   // level mode: stars and best times

/* =========================================================
   1b. THE 50 LEVELS
   Each row: name, rows, cols, mines, then what makes it different:
     n      what a number counts: 'square' (8 around), 'cross' (4 sides),
            'diag' (4 corners), 'knight' (chess knight jumps), 'star'
            (2 squares along each line), 'hex' (6, brick layout), 'wrap'
            (8 around, edges join up)
     shape  outline of the sea floor (squares outside it are rock)
     goal   'clear' (open every safe square), 'pearls' (open the pearl
            squares), 'buoy' (put a buoy on every mine, and nowhere else)
     time   seconds allowed    digs   digs allowed beyond a careful player
     lives  mines you survive  fog    share of numbers shown as "?"
     noFlag buoys are not allowed
   ========================================================= */

const TIERS = [
  ['Beginner', 1], ['Easy', 7], ['Normal', 13], ['Advanced', 19],
  ['Expert', 26], ['Master', 32], ['Challenge', 39], ['Ultimate', 45]
];

function L(name, rows, cols, mines, extra) {
  return Object.assign({ name: name, rows: rows, cols: cols, mines: mines, n: 'square', shape: 'full', goal: 'clear' }, extra);
}

const LEVELS = [
  // Beginner
  L('First Dive', 6, 6, 4),
  L('Sandbar', 7, 7, 7),
  L('Buoy School', 6, 6, 5, { goal: 'buoy' }),
  L('Pearl Hunt', 7, 7, 8, { goal: 'pearls' }),
  L('Diamond Reef', 9, 9, 7, { shape: 'diamond' }),
  L('Spare Tank', 8, 7, 10, { lives: 3 }),
  // Easy
  L('Ring Atoll', 8, 8, 8, { shape: 'ring' }),
  L('Four Sides', 7, 7, 8, { n: 'cross' }),
  L('Against the Tide', 8, 8, 9, { time: 150 }),
  L('Bare Hands', 8, 7, 8, { noFlag: true }),
  L('Plus Lagoon', 9, 9, 8, { shape: 'plus', goal: 'pearls' }),
  L('Brick Shoal', 8, 7, 9, { n: 'hex' }),
  // Normal
  L('Round the World', 8, 8, 11, { n: 'wrap' }),
  L('Murky Water', 9, 8, 12, { fog: 0.15 }),
  L('Corner Gazers', 8, 8, 10, { n: 'diag' }),
  L('Short of Air', 9, 9, 12, { digs: 6 }),
  L('Pillar Garden', 9, 9, 11, { shape: 'pillars' }),
  L('Sweetheart Bay', 9, 9, 10, { shape: 'heart', goal: 'buoy' }),
  // Advanced
  L('Seahorse Jumps', 8, 8, 10, { n: 'knight' }),
  L('Hourglass', 11, 9, 13, { shape: 'hourglass', time: 180 }),
  L('Long Sight', 9, 8, 10, { n: 'star' }),
  L('Honeycomb Pearls', 10, 9, 15, { n: 'hex', goal: 'pearls', lives: 2 }),
  L('Twin Channels', 11, 9, 13, { shape: 'channels' }),
  L('Silent Sweep', 9, 9, 12, { noFlag: true, shape: 'ring' }),
  L('Endless Buoys', 9, 9, 14, { n: 'wrap', goal: 'buoy' }),
  // Expert
  L('Stair Trench', 11, 9, 13, { shape: 'stairs', fog: 0.1 }),
  L('Cross Currents', 10, 9, 14, { n: 'cross', time: 170 }),
  L('Knight Diamond', 11, 9, 11, { n: 'knight', shape: 'diamond' }),
  L('Frugal Diver', 11, 9, 18, { digs: 4, n: 'hex' }),
  L('Sunken Frame', 11, 9, 14, { shape: 'frame', goal: 'pearls' }),
  L('Deep Ledger', 11, 9, 20),
  // Master
  L('Globe Fog', 10, 9, 15, { n: 'wrap', fog: 0.15 }),
  L('Diagonal Heart', 11, 9, 12, { n: 'diag', shape: 'heart' }),
  L('Hex Buoys', 11, 9, 18, { n: 'hex', goal: 'buoy', time: 240 }),
  L('Long Sight Pillars', 11, 9, 13, { n: 'star', shape: 'pillars' }),
  L('Blind Knight', 9, 9, 12, { n: 'knight', noFlag: true }),
  L('Pearl Sprint', 12, 9, 20, { goal: 'pearls', time: 120 }),
  L('One Breath Ring', 11, 9, 15, { shape: 'ring', digs: 3, fog: 0.08 }),
  // Challenge
  L('Wrapped Knight', 9, 9, 12, { n: 'knight', goal: 'pearls', shape: 'full', lives: 2 }),
  L('Cross Fog', 11, 9, 16, { n: 'cross', fog: 0.12, shape: 'pillars' }),
  L('Globe Trotter', 12, 9, 17, { n: 'wrap', digs: 3, shape: 'channels' }),
  L('Honey Hourglass', 13, 9, 18, { n: 'hex', shape: 'hourglass', noFlag: true }),
  L('Star Chart', 11, 9, 15, { n: 'star', goal: 'buoy' }),
  L('Riptide', 12, 9, 22, { time: 200, fog: 0.08 }),
  // Ultimate
  L('Kraken Heart', 12, 9, 17, { shape: 'heart', n: 'hex', fog: 0.12, time: 220 }),
  L('Corner Maze', 12, 9, 17, { n: 'diag', shape: 'stairs', goal: 'buoy' }),
  L('Seahorse Frame', 13, 9, 15, { n: 'knight', shape: 'frame', digs: 4 }),
  L('Ghost Globe', 12, 9, 18, { n: 'wrap', noFlag: true, fog: 0.1 }),
  L('Far Horizon', 13, 9, 19, { n: 'star', time: 300, digs: 4 }),
  L('The Abyss', 13, 9, 25, { n: 'hex', fog: 0.08, time: 300 })
];

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

/* =========================================================
   2. GAME STATE
   ========================================================= */

const state = {
  phase: 'menu',        // 'menu' | 'ready' | 'playing' | 'paused' | 'won' | 'lost'
  difficulty: 'beginner',
  rows: 9,
  cols: 9,
  mineCount: 10,

  // One object per square:
  // { mine, adjacent, revealed, flagged, revealAt, flagAt, explodeAt, exploded, wrongFlag }
  cells: [],
  flags: 0,
  revealedSafe: 0,      // safe squares revealed so far

  // Timer (milliseconds)
  startTime: 0,         // when the clock was last started / resumed
  elapsedBefore: 0,     // time collected before the last start

  flagMode: false,      // when true, a tap places a flag instead of digging
  soundOn: true,
  best: {},             // best time in seconds per difficulty

  cursor: 0,            // keyboard cursor
  showCursor: false,
  hover: -1,            // square under the mouse
  topo: 'square',       // what a number counts (see LEVELS)
  level: 0,             // level being played (0 = classic game)
  lives: 1,
  digs: 0,              // digs used
  digLimit: 0,          // 0 = no limit
  hintsUsed: 0,
  mistakes: 0,
  hint: -1,             // square the hint points at
  unlocked: 1,
  levels: {},           // { "1": { stars, best } }
  lossReason: '',
  chordHint: null,      // { index, until }: flashes neighbours after a failed chord
  shakeUntil: 0
};

let particles = [];     // bubbles after a win
let resultTimer = null;
let cellSize = 36;      // pixels per square (depends on the screen)

/* =========================================================
   3. THE BOARD
   Squares are stored in a 1D array: index = row * cols + col
   ========================================================= */

function rowOf(index) { return Math.floor(index / state.cols); }
function colOf(index) { return index % state.cols; }

const OFFSETS = {
  square: [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]],
  cross:  [[-1, 0], [0, -1], [0, 1], [1, 0]],
  diag:   [[-1, -1], [-1, 1], [1, -1], [1, 1]],
  knight: [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]],
  star:   [[-2, 0], [-1, 0], [0, -2], [0, -1], [0, 1], [0, 2], [1, 0], [2, 0]]
};

// All squares that a number on `index` counts. In a classic game these are
// the 8 squares touching it (3 in a corner, 5 on an edge).
function neighbours(index) {
  const result = [];
  const row = rowOf(index);
  const col = colOf(index);
  let offsets = OFFSETS[state.topo] || OFFSETS.square;
  if (state.topo === 'hex') { // odd rows are shifted half a square to the right
    const side = row % 2 ? 0 : -1;
    offsets = [[0, -1], [0, 1], [-1, side], [-1, side + 1], [1, side], [1, side + 1]];
  }
  for (const [dr, dc] of offsets) {
    let r = row + dr;
    let c = col + dc;
    if (state.topo === 'wrap') {
      r = (r + state.rows) % state.rows;
      c = (c + state.cols) % state.cols;
    }
    if (r < 0 || r >= state.rows || c < 0 || c >= state.cols) continue;
    const n = r * state.cols + c;
    if (!(state.cells[n] && state.cells[n].rock)) result.push(n);
  }
  return result;
}

function createCells(count) {
  const cells = [];
  for (let i = 0; i < count; i++) {
    cells.push({
      mine: false, adjacent: 0, revealed: false, flagged: false,
      revealAt: 0, flagAt: 0, explodeAt: 0, exploded: false, wrongFlag: false,
      rock: false, fog: false, pearl: false, defused: false
    });
  }
  return cells;
}

// Fisher–Yates shuffle: every order is equally likely
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = list[i];
    list[i] = list[j];
    list[j] = temp;
  }
  return list;
}

// Mines are placed AFTER the first click, never on or next to it,
// so the first click always opens up an area.
function placeMines(safeIndex) {
  const forbidden = new Set(neighbours(safeIndex));
  forbidden.add(safeIndex);

  let candidates = [];
  for (let i = 0; i < state.cells.length; i++) {
    if (!forbidden.has(i)) candidates.push(i);
  }
  // (Only for tiny boards: if there isn't room, just protect the clicked square)
  if (candidates.length < state.mineCount) {
    candidates = [];
    for (let i = 0; i < state.cells.length; i++) if (i !== safeIndex) candidates.push(i);
  }

  shuffle(candidates);
  for (let i = 0; i < state.mineCount; i++) {
    state.cells[candidates[i]].mine = true;
  }

  // Count the mines around every square
  for (let i = 0; i < state.cells.length; i++) {
    state.cells[i].adjacent = neighbours(i).filter(function (n) { return state.cells[n].mine; }).length;
  }
}

/* =========================================================
   4. GAME RULES
   ========================================================= */

function newGame(difficulty) {
  if (!difficulty && state.level) { startLevel(state.level); return; } // R / New game replays the level
  clearTimeout(resultTimer);
  if (difficulty) state.difficulty = difficulty;
  state.level = 0;
  state.topo = 'square';
  state.lives = 1;
  state.digLimit = 0;
  state.digs = 0;
  state.hint = -1;
  const settings = DIFFICULTIES[state.difficulty];

  state.rows = settings.rows;
  state.cols = settings.cols;
  // A wide board on a tall (portrait) screen is turned upright
  if (state.cols > state.rows && window.innerWidth < window.innerHeight) {
    state.rows = settings.cols;
    state.cols = settings.rows;
  }
  state.mineCount = settings.mines;
  state.cells = createCells(state.rows * state.cols);
  state.flags = 0;
  state.revealedSafe = 0;
  state.elapsedBefore = 0;
  state.phase = 'ready'; // the clock starts on the first reveal
  state.cursor = Math.floor(state.rows / 2) * state.cols + Math.floor(state.cols / 2);
  state.chordHint = null;
  particles = [];

  hideAllOverlays();
  setStatusIcon('');
  updateLevelBar();
  fitBoard();
  canvas.focus({ preventScroll: true });
}

function canPlay() {
  return state.phase === 'ready' || state.phase === 'playing';
}

// Dig up one square
function reveal(index) {
  if (!canPlay()) return;
  const cell = state.cells[index];
  if (cell.revealed || cell.flagged) return;

  if (state.phase === 'ready') {
    placeMines(index);
    state.phase = 'playing';
    startClock();
  }

  state.hint = -1;
  state.digs += 1;
  if (cell.mine) {
    hitMine(index);
  } else {
    const opened = floodReveal(index);
    playSound(opened > 1 ? 'cascade' : 'dig');
    checkWin();
  }
  checkDigs();
}

// A level can give spare lives: the mine is made safe and buoyed instead
function hitMine(index) {
  if (state.lives <= 1) {
    lose(index);
    return;
  }
  const cell = state.cells[index];
  state.lives -= 1;
  state.mistakes += 1;
  cell.defused = true;
  if (!cell.flagged) { cell.flagged = true; state.flags += 1; }
  cell.flagAt = performance.now();
  state.shakeUntil = cell.flagAt + 350;
  playSound('boom');
  checkWin();
}

function checkDigs() {
  if (state.phase === 'playing' && state.digLimit && state.digs >= state.digLimit) {
    lose(-1, 'You ran out of digs');
  }
}

// FLOOD FILL with a queue (breadth-first search).
// Reveal the square; if it has no neighbouring mines (a "0"), all its
// neighbours are safe too, so add them to the queue, and so on.
// `distance` (steps from the start) makes the reveal ripple outwards.
function floodReveal(start) {
  const now = performance.now();
  const queue = [{ index: start, distance: 0 }];
  const queued = new Set([start]);
  let head = 0; // reading position in the queue (faster than queue.shift())
  let opened = 0;

  while (head < queue.length) {
    const item = queue[head];
    head += 1;
    const cell = state.cells[item.index];
    if (cell.revealed || cell.flagged || cell.mine) continue;

    cell.revealed = true;
    cell.revealAt = now + item.distance * REVEAL_WAVE_MS;
    state.revealedSafe += 1;
    opened += 1;

    if (cell.adjacent === 0) {
      for (const n of neighbours(item.index)) {
        if (!queued.has(n)) {
          queued.add(n);
          queue.push({ index: n, distance: item.distance + 1 });
        }
      }
    }
  }
  return opened;
}

function toggleFlag(index) {
  if (!canPlay()) return;
  const cell = state.cells[index];
  if (cell.revealed || cell.rock || cell.defused) return;
  if (state.level && LEVELS[state.level - 1].noFlag) { playSound('invalid'); return; }
  cell.flagged = !cell.flagged;
  cell.flagAt = performance.now();
  state.flags += cell.flagged ? 1 : -1;
  state.hint = -1;
  playSound(cell.flagged ? 'flag' : 'unflag');
  if (state.level) checkWin();
}

// CHORDING: clicking a revealed number whose flags are all placed
// reveals every other neighbour at once.
function chord(index) {
  if (state.phase !== 'playing') return;
  const cell = state.cells[index];
  if (!cell.revealed || cell.adjacent === 0 || cell.fog) return;

  const around = neighbours(index);
  const flagged = around.filter(function (n) { return state.cells[n].flagged; }).length;
  if (flagged !== cell.adjacent) {
    // Not enough (or too many) flags: flash the neighbours as a hint
    state.chordHint = { index: index, until: performance.now() + 300 };
    playSound('invalid');
    return;
  }

  state.digs += 1;
  let opened = 0;
  for (const n of around) {
    const neighbour = state.cells[n];
    if (neighbour.revealed || neighbour.flagged) continue;
    if (neighbour.mine) {
      hitMine(n); // a flag was in the wrong place!
      if (state.phase !== 'playing') return;
      continue;
    }
    opened += floodReveal(n);
  }
  if (opened > 0) playSound(opened > 1 ? 'cascade' : 'dig');
  checkWin();
  checkDigs();
}

function checkWin() {
  if (state.phase !== 'playing') return;
  const goal = state.level ? LEVELS[state.level - 1].goal : 'clear';
  let done;
  if (goal === 'pearls') {
    done = state.cells.every(function (c) { return !c.pearl || c.revealed; });
  } else if (goal === 'buoy') {
    done = state.cells.every(function (c) { return c.mine === c.flagged; });
  } else {
    done = state.revealedSafe === state.cells.filter(function (c) { return !c.rock; }).length - state.mineCount;
  }
  if (done) win();
}

function win() {
  stopClock();
  state.phase = 'won';
  const now = performance.now();

  // Put a buoy on every mine
  state.cells.forEach(function (cell, i) {
    if (cell.mine && !cell.flagged) {
      cell.flagged = true;
      cell.flagAt = now + (i % 7) * 40;
    }
  });
  state.flags = state.mineCount;

  const seconds = Math.max(1, Math.round(state.elapsedBefore / 1000));
  if (state.level) { winLevel(seconds); return; }
  const previous = state.best[state.difficulty];
  const isNewBest = previous === undefined || seconds < previous;
  if (isNewBest) {
    state.best[state.difficulty] = seconds;
    saveSettings();
  }

  setStatusIcon('won');
  spawnBubbles(40);
  playSound('win');
  resultTimer = setTimeout(function () { showResult(true, seconds, isNewBest); }, 1000);
}

function lose(index, reason) {   // index -1: out of time or digs
  stopClock();
  state.phase = 'lost';
  state.lossReason = reason || '';
  const now = performance.now();
  if (index >= 0) state.cells[index].exploded = true;
  state.shakeUntil = now + 350;

  // The other mines "explode" one after another, nearest first
  const mines = [];
  state.cells.forEach(function (cell, i) {
    if (cell.mine) mines.push(i);
    if (cell.flagged && !cell.mine) cell.wrongFlag = true;
  });
  const distance = function (i) {
    const from = Math.max(0, index);
    return Math.hypot(rowOf(i) - rowOf(from), colOf(i) - colOf(from));
  };
  mines.sort(function (a, b) { return distance(a) - distance(b); });
  const step = Math.min(45, 1400 / mines.length);
  mines.forEach(function (i, order) {
    state.cells[i].explodeAt = now + order * step;
  });

  setStatusIcon('lost');
  playSound('boom');
  const seconds = Math.round(state.elapsedBefore / 1000);
  resultTimer = setTimeout(function () { showResult(false, seconds, false); }, Math.min(1400, mines.length * step) + 700);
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
    startClock();
    pauseOverlay.hidden = true;
    canvas.focus({ preventScroll: true });
    playSound('click');
  }
}

/* =========================================================
   4b. LEVEL MODE
   A level's board is built from its number, so it is the same on
   every visit. Boards are only accepted when the solver below can
   finish them by logic alone: you never have to guess.
   ========================================================= */

// A small seeded random generator (mulberry32)
function seeded(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Is square (r, c) sea floor in this shape?  x and y run from -1 to 1
const SHAPES = {
  full:      function () { return true; },
  diamond:   function (x, y) { return Math.abs(x) + Math.abs(y) <= 1.3; },
  ring:      function (x, y) { return Math.max(Math.abs(x), Math.abs(y)) > 0.3; },
  plus:      function (x, y) { return Math.abs(x) <= 0.5 || Math.abs(y) <= 0.5; },
  pillars:   function (x, y, r, c) { return !(r % 3 === 1 && c % 3 === 1); },
  heart:     function (x, y) { return y < 0.05 ? !(y < -0.7 && (Math.abs(x) < 0.2 || Math.abs(x) > 0.85)) : Math.abs(x) <= 1.15 - y; },
  hourglass: function (x, y) { return Math.abs(x) <= 0.3 + Math.abs(y); },
  channels:  function (x, y, r, c) { return !(c % 4 === 3 && r % 5 !== 2 && r % 5 !== 3); },
  stairs:    function (x, y) { return Math.abs(x - y) <= 1.0; },
  frame:     function (x, y) { return Math.max(Math.abs(x), Math.abs(y)) > 0.45; }
};

function makeBoard(level, attempt) {
  const spec = LEVELS[level - 1];
  const rng = seeded(level * 100003 + attempt);
  const pickOf = function (list) { return list[Math.floor(rng() * list.length)]; };
  state.rows = spec.rows;
  state.cols = spec.cols;
  state.topo = spec.n;
  state.mineCount = spec.mines;
  state.cells = createCells(spec.rows * spec.cols);
  state.cells.forEach(function (cell, i) {
    const r = rowOf(i);
    const c = colOf(i);
    cell.rock = !SHAPES[spec.shape](c / (spec.cols - 1) * 2 - 1, r / (spec.rows - 1) * 2 - 1, r, c);
  });
  const floor = state.cells.map(function (c, i) { return c.rock ? -1 : i; }).filter(function (i) { return i >= 0; });
  const starts = [pickOf(floor)];
  if (spec.n === 'diag') {
    // corner numbers never link the two colours of a chequered floor: open one of each
    const colour = function (i) { return (rowOf(i) + colOf(i)) % 2; };
    starts.push(pickOf(floor.filter(function (i) { return colour(i) !== colour(starts[0]); })));
  }
  const start = starts[0];
  const safe = new Set(starts);
  starts.forEach(function (i) { neighbours(i).forEach(function (n) { safe.add(n); }); });
  const free = floor.filter(function (i) { return !safe.has(i); });
  for (let m = 0; m < spec.mines; m++) {
    state.cells[free.splice(Math.floor(rng() * free.length), 1)[0]].mine = true;
  }
  for (const i of floor) {
    state.cells[i].adjacent = neighbours(i).filter(function (n) { return state.cells[n].mine; }).length;
  }
  if (spec.fog) {
    for (const i of floor) state.cells[i].fog = starts.indexOf(i) < 0 && state.cells[i].adjacent > 0 && rng() < spec.fog;
  }
  if (spec.goal === 'pearls') {
    // pearls lie far from the start
    const dist = function (i) { return Math.abs(rowOf(i) - rowOf(start)) + Math.abs(colOf(i) - colOf(start)); };
    const far = floor.filter(function (i) { return !state.cells[i].mine && neighbours(i).length; })
      .sort(function (a, b) { return dist(b) - dist(a); }).slice(0, 14);
    for (let p = 0; p < 4 && far.length; p++) state.cells[far.splice(Math.floor(rng() * far.length), 1)[0]].pearl = true;
  }
  return starts;
}

// What logic can tell from the numbers on show: { safe: Set, mines: Set }.
// `known` holds mines already worked out.
function deduce(open, known) {
  const unknown = function (i) { return !open.has(i) && !known.has(i); };
  const clues = [];
  for (const i of open) {
    const cell = state.cells[i];
    if (cell.fog) continue;
    const around = neighbours(i);
    const set = around.filter(unknown);
    if (set.length) clues.push({ set: set, count: cell.adjacent - around.filter(function (n) { return known.has(n); }).length });
  }
  const rest = [];
  state.cells.forEach(function (cell, i) { if (!cell.rock && unknown(i)) rest.push(i); });
  if (rest.length) clues.push({ set: rest, count: state.mineCount - known.size });
  const safe = new Set();
  const mines = new Set();
  const settle = function (set, count) {
    if (count === 0) set.forEach(function (n) { safe.add(n); });
    else if (count === set.length) set.forEach(function (n) { mines.add(n); });
  };
  for (const a of clues) settle(a.set, a.count);
  if (safe.size || mines.size) return { safe: safe, mines: mines };
  // Compare pairs: if clue A's squares all belong to clue B, look at the difference
  const all = clues.slice();
  const seen = new Set(all.map(function (c) { return c.set.join(); }));
  for (let pass = 0; pass < 2 && !safe.size && !mines.size; pass++) {
    const list = all.slice();
    for (const a of list) {
      for (const b of list) {
        if (a.set.length >= b.set.length || !a.set.every(function (n) { return b.set.indexOf(n) >= 0; })) continue;
        const diff = b.set.filter(function (n) { return a.set.indexOf(n) < 0; });
        const key = diff.join();
        if (seen.has(key)) continue;
        seen.add(key);
        all.push({ set: diff, count: b.count - a.count });
        settle(diff, b.count - a.count);
      }
    }
  }
  return { safe: safe, mines: mines };
}

// Plays the current board by logic from the open `starts`. Returns the number of digs
// needed, or 0 if it would have to guess.
function solveBoard(starts) {
  const spec = LEVELS[state.level - 1];
  const open = new Set();
  const known = new Set();
  const flood = function (from) {
    const queue = [from];
    while (queue.length) {
      const i = queue.pop();
      if (open.has(i)) continue;
      open.add(i);
      if (state.cells[i].adjacent === 0) queue.push.apply(queue, neighbours(i));
    }
  };
  const done = function () {
    if (spec.goal === 'pearls') return state.cells.every(function (c, i) { return !c.pearl || open.has(i); });
    if (spec.goal === 'buoy') return known.size === state.mineCount;
    return state.cells.every(function (c, i) { return c.rock || c.mine || open.has(i); });
  };
  starts.forEach(flood);
  let digs = 0;
  while (!done()) {
    const found = deduce(open, known);
    if (!found.safe.size && !found.mines.size) return 0;
    found.mines.forEach(function (n) { known.add(n); });
    for (const n of found.safe) {
      if (!open.has(n) && !done()) { digs += 1; flood(n); }
    }
  }
  return digs || 0.5; // 0.5: solved, but no digging needed
}

const boardCache = {}; // level -> { attempt, digs }

// Builds level `level` into state.cells and returns its starting squares
function buildLevel(level) {
  state.level = level;
  let found = boardCache[level];
  for (let attempt = 0; !found && attempt < 6000; attempt++) {
    // boards that open (nearly) everything at once are no fun
    const digs = solveBoard(makeBoard(level, attempt));
    if (digs >= 4) found = boardCache[level] = { attempt: attempt, digs: Math.ceil(digs) };
  }
  if (!found) found = boardCache[level] = { attempt: 0, digs: 99 }; // never happens: the tests check
  return makeBoard(level, found.attempt);
}

function startLevel(level) {
  if (level < 1 || level > LEVELS.length || level > state.unlocked) return false;
  clearTimeout(resultTimer);
  const spec = LEVELS[level - 1];
  const starts = buildLevel(level);
  state.flags = 0;
  state.revealedSafe = 0;
  state.elapsedBefore = 0;
  state.lives = spec.lives || 1;
  state.digs = 0;
  state.digLimit = spec.digs ? boardCache[level].digs + spec.digs : 0;
  state.mistakes = 0;
  state.hintsUsed = 0;
  state.hint = -1;
  state.chordHint = null;
  state.cursor = starts[0];
  state.hover = -1;
  particles = [];
  starts.forEach(floodReveal);
  state.phase = 'playing';
  hideAllOverlays();
  setStatusIcon('');
  updateLevelBar();
  fitBoard();
  startClock();
  canvas.focus({ preventScroll: true });
  return true;
}

// Seconds for a three-star finish
function parSeconds(level) {
  const spec = LEVELS[level - 1];
  return spec.time ? Math.round(spec.time * 0.6) : 30 + spec.mines * 8;
}

// One star for winning, one for no hint and no mine hit, one for being quick
function levelStars(seconds) {
  return 1 + (state.hintsUsed === 0 && state.mistakes === 0 ? 1 : 0) + (seconds <= parSeconds(state.level) ? 1 : 0);
}

function winLevel(seconds) {
  const stars = levelStars(seconds);
  const previous = state.levels[state.level];
  const isNewBest = !previous || seconds < previous.best;
  state.levels[state.level] = {
    stars: Math.max(previous ? previous.stars : 0, stars),
    best: previous ? Math.min(previous.best, seconds) : seconds
  };
  state.unlocked = Math.max(state.unlocked, Math.min(LEVELS.length, state.level + 1));
  saveLevels();
  setStatusIcon('won');
  spawnBubbles(40);
  playSound('win');
  resultTimer = setTimeout(function () { showResult(true, seconds, isNewBest, stars); }, 1000);
}

function showHint() {
  if (!state.level || state.phase !== 'playing') return false;
  const open = new Set();
  const known = new Set();
  state.cells.forEach(function (c, i) {
    if (c.revealed) open.add(i);
    if (c.defused) known.add(i);
  });
  for (let pass = 0; pass < state.cells.length; pass++) {
    const found = deduce(open, known);
    let target = [...found.safe].find(function (i) { return !state.cells[i].flagged; });
    if (target === undefined && !LEVELS[state.level - 1].noFlag) {
      target = [...found.mines].find(function (i) { return !state.cells[i].flagged; });
    }
    if (target === undefined) {
      // a buoy in the wrong place
      const wrong = state.cells.findIndex(function (c) { return c.flagged && !c.mine; });
      if (wrong >= 0) target = wrong;
    }
    if (target !== undefined) {
      state.hint = state.cursor = target;
      state.hintsUsed += 1;
      return true;
    }
    if (!found.mines.size) break;
    found.mines.forEach(function (i) { known.add(i); });
  }
  return false;
}

const NEIGHBOUR_TEXT = {
  square: '', cross: 'Numbers count the 4 side squares', diag: 'Numbers count the 4 corner squares',
  knight: 'Numbers count knight-move squares', star: 'Numbers count 2 squares up, down, left, right',
  hex: 'Brick grid: numbers count 6 squares', wrap: 'Edges wrap around'
};

function levelRules(spec) {
  const goal = { clear: 'Open every safe square', pearls: 'Open all the pearls', buoy: 'Buoy every mine, nothing else' }[spec.goal];
  const rules = [goal];
  if (NEIGHBOUR_TEXT[spec.n]) rules.push(NEIGHBOUR_TEXT[spec.n]);
  if (spec.fog) rules.push('Some numbers are "?"');
  if (spec.noFlag) rules.push('No buoys');
  return rules.join(' · ');
}

function updateLevelBar() {
  const bar = document.getElementById('level-bar');
  const hintButton = document.getElementById('hint-btn');
  if (!bar) return;
  bar.hidden = hintButton.hidden = !state.level;
  if (!state.level) return;
  const spec = LEVELS[state.level - 1];
  const extra = [];
  if (spec.time) extra.push('⏱ ' + Math.max(0, Math.ceil(spec.time - elapsedMs() / 1000)) + ' s left');
  if (state.digLimit) extra.push('⛏ ' + Math.max(0, state.digLimit - state.digs) + ' digs');
  if (spec.lives) extra.push('♥ ' + state.lives);
  const text = 'Level ' + state.level + ': ' + spec.name + '\n' + levelRules(spec) + (extra.length ? '\n' + extra.join('  ') : '');
  if (bar.textContent !== text) bar.textContent = text;
}

function checkTime() {
  const spec = state.level && LEVELS[state.level - 1];
  if (spec && spec.time && state.phase === 'playing' && elapsedMs() >= spec.time * 1000) {
    lose(-1, 'Time is up');
  }
}

function openLevels() {
  clearTimeout(resultTimer);
  if (state.phase === 'playing') stopClock();
  state.phase = 'levels';
  hideAllOverlays();
  const grid = document.getElementById('level-grid');
  grid.textContent = '';
  let current = null;
  LEVELS.forEach(function (spec, i) {
    const level = i + 1;
    const tier = TIERS.find(function (t) { return t[1] === level; });
    if (tier) {
      const h = document.createElement('h3');
      h.textContent = tier[0];
      grid.appendChild(h);
    }
    const record = state.levels[level];
    const locked = level > state.unlocked;
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'level-tile' + (locked ? ' locked' : '');
    tile.dataset.level = level;
    tile.disabled = locked;
    tile.innerHTML = '<b>' + level + '</b><span>' + (locked ? '🔒' : '★★★'.slice(0, record ? record.stars : 0) + '☆☆☆'.slice(record ? record.stars : 0)) +
      '</span><small>' + (record ? record.best + ' s' : '&nbsp;') + '</small>';
    tile.setAttribute('aria-label', 'Level ' + level + (locked ? ': locked' : ': ' + spec.name + ', ' + (record ? record.stars : 0) + ' of 3 stars'));
    tile.addEventListener('click', function () { playSound('click'); startLevel(level); });
    grid.appendChild(tile);
    if (level === state.unlocked) current = tile;
  });
  document.getElementById('levels').hidden = false;
  current.focus({ preventScroll: true });
  current.scrollIntoView({ block: 'center' });
}

function saveLevels() {
  try {
    localStorage.setItem(LEVEL_KEY, JSON.stringify({ version: 1, unlocked: state.unlocked, levels: state.levels }));
  } catch (error) { /* storage blocked: fine */ }
}

function loadLevels() {
  try {
    const saved = JSON.parse(localStorage.getItem(LEVEL_KEY));
    if (!saved || saved.version !== 1) return;
    for (let level = 1; level <= LEVELS.length; level++) {
      const r = saved.levels && saved.levels[level];
      if (r && Number.isInteger(r.stars) && typeof r.best === 'number') {
        state.levels[level] = { stars: Math.max(0, Math.min(3, r.stars)), best: Math.max(0, r.best) };
      }
    }
    if (Number.isInteger(saved.unlocked)) state.unlocked = Math.max(1, Math.min(LEVELS.length, saved.unlocked));
    if (state.levels[state.unlocked]) state.unlocked = Math.min(LEVELS.length, state.unlocked + 1);
  } catch (error) { /* broken save: start fresh */ }
}

/* =========================================================
   5. TIMER
   We don't count seconds with setInterval (it can drift).
   We remember WHEN the clock started and subtract.
   ========================================================= */

function startClock() {
  state.startTime = performance.now();
}

function stopClock() {
  if (state.phase === 'playing') {
    state.elapsedBefore += performance.now() - state.startTime;
  }
}

function elapsedMs() {
  if (state.phase === 'playing') {
    return state.elapsedBefore + (performance.now() - state.startTime);
  }
  return state.elapsedBefore;
}

/* =========================================================
   6. SOUND EFFECTS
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
  const ctx = getAudioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

// A burst of random noise: perfect for an explosion
function noise(duration, volume) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length); // fades out
  }
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

const SOUNDS = {
  dig:     function () { tone(520, 0, 0.05, 'triangle', 0.08, 700); },
  cascade: function () { tone(300, 0, 0.25, 'sine', 0.12, 900); },
  flag:    function () { tone(880, 0, 0.05, 'square', 0.04); },
  unflag:  function () { tone(600, 0, 0.05, 'square', 0.03, 400); },
  invalid: function () { tone(160, 0, 0.12, 'sawtooth', 0.04); },
  boom:    function () { noise(0.6, 0.35); tone(120, 0, 0.5, 'sine', 0.3, 40); },
  win:     function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.09, 0.18, 'triangle', 0.1); }); },
  click:   function () { tone(900, 0, 0.04, 'square', 0.03); }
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

// Choose a square size that fits the window, then size the canvas
function fitBoard() {
  const availableWidth = document.documentElement.clientWidth - 40;
  const availableHeight = window.innerHeight - 300; // room for title, counters, buttons
  const across = state.cols + (state.topo === 'hex' ? 0.5 : 0);
  let size = Math.floor(Math.min(availableWidth / across, availableHeight / state.rows));
  // Level boards are narrow, so they may scroll down instead of shrinking
  if (state.level) size = Math.max(Math.min(30, Math.floor(availableWidth / across)), size);
  size = Math.max(MIN_CELL, Math.min(MAX_CELL, size));
  cellSize = size;

  const dpr = window.devicePixelRatio || 1;
  const width = Math.ceil(across * size);
  const height = state.rows * size;
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function draw(now) {
  ctx.save();
  if (now < state.shakeUntil && !reducedMotion) {
    ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  }
  ctx.fillStyle = COLORS.waterDark;
  ctx.fillRect(-10, -10, canvas.width + 20, canvas.height + 20);

  for (let i = 0; i < state.cells.length; i++) {
    drawCell(i, now);
  }
  drawChordHint(now);
  drawCursor(now);
  drawParticles();
  ctx.restore();
}

function drawCell(index, now) {
  const cell = state.cells[index];
  const s = cellSize;
  const x = cellX(index);
  const y = rowOf(index) * s;
  if (cell.rock) { drawRock(x, y, s); return; }
  const checker = (rowOf(index) + colOf(index)) % 2;

  const showRevealed = cell.revealed && now >= cell.revealAt;
  const showMine = cell.mine && state.phase === 'lost' && !cell.flagged && now >= cell.explodeAt;

  if (showRevealed || showMine) {
    // Sea floor
    ctx.fillStyle = cell.exploded ? COLORS.exploded : COLORS.sand[checker];
    ctx.fillRect(x, y, s, s);
    drawSandGrains(index, x, y, s);

    if (showRevealed && (cell.adjacent > 0 || cell.fog)) {
      ctx.fillStyle = NUMBER_COLORS[cell.fog ? 8 : cell.adjacent];
      ctx.font = '800 ' + Math.round(s * 0.6) + 'px "Segoe UI", Ubuntu, "DejaVu Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cell.fog ? '?' : String(cell.adjacent), x + s / 2, y + s / 2 + 1);
    }
    if (showMine) drawMine(x, y, s, now - cell.explodeAt);

    // The water tile shrinks away as the square opens ("pop")
    const t = (now - cell.revealAt) / REVEAL_POP_MS;
    if (showRevealed && t < 1 && !reducedMotion) {
      const shrink = s * t * 0.5;
      ctx.globalAlpha = 1 - t;
      drawWater(x + shrink, y + shrink, s - shrink * 2, checker, false);
      ctx.globalAlpha = 1;
    }
  } else {
    drawWater(x, y, s, checker, index === state.hover && canPlay());
  }

  if (cell.pearl) drawPearl(x, y, s, showRevealed);
  if (cell.flagged) drawBuoy(x, y, s, now - cell.flagAt, cell.wrongFlag);
  if (index === state.hint) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, y + 2, s - 4, s - 4);
  }
}

function cellX(index) {
  return colOf(index) * cellSize + (state.topo === 'hex' && rowOf(index) % 2 ? cellSize / 2 : 0);
}

function drawRock(x, y, s) {
  ctx.fillStyle = '#04162c';
  ctx.fillRect(x, y, s, s);
  ctx.fillStyle = '#0d2945';
  ctx.beginPath();
  ctx.arc(x + s / 2, y + s / 2, s * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

// A pearl marks a goal square: white and glowing while still under water
function drawPearl(x, y, s, found) {
  ctx.fillStyle = found ? 'rgba(255, 255, 255, 0.6)' : '#fff4fb';
  ctx.beginPath();
  ctx.arc(found ? x + s * 0.8 : x + s / 2, found ? y + s * 0.2 : y + s / 2, s * (found ? 0.12 : 0.22), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c04f9a';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawWater(x, y, s, checker, highlighted) {
  ctx.fillStyle = COLORS.water[checker];
  ctx.fillRect(x, y, s, s);
  // Bevel: light top-left edge, dark bottom-right edge
  const edge = Math.max(2, s * 0.08);
  ctx.fillStyle = COLORS.waterLight;
  ctx.fillRect(x, y, s, edge);
  ctx.fillRect(x, y, edge, s);
  ctx.fillStyle = COLORS.waterDark;
  ctx.fillRect(x, y + s - edge, s, edge);
  ctx.fillRect(x + s - edge, y, edge, s);
  // A small wave
  if (checker === 0 && s > 18) {
    ctx.strokeStyle = 'rgba(232, 246, 255, 0.22)';
    ctx.lineWidth = Math.max(1.5, s * 0.06);
    ctx.beginPath();
    ctx.moveTo(x + s * 0.25, y + s * 0.55);
    ctx.quadraticCurveTo(x + s * 0.375, y + s * 0.42, x + s * 0.5, y + s * 0.55);
    ctx.quadraticCurveTo(x + s * 0.625, y + s * 0.68, x + s * 0.75, y + s * 0.55);
    ctx.stroke();
  }
  if (highlighted) {
    ctx.fillStyle = 'rgba(232, 246, 255, 0.18)';
    ctx.fillRect(x, y, s, s);
  }
}

// Two tiny dots per sand tile, always in the same spots for the same square
function drawSandGrains(index, x, y, s) {
  ctx.fillStyle = 'rgba(120, 90, 40, 0.18)';
  const a = (index * 37) % 100 / 100;
  const b = (index * 61) % 100 / 100;
  ctx.fillRect(x + s * (0.15 + a * 0.7), y + s * (0.15 + b * 0.7), 2, 2);
  ctx.fillRect(x + s * (0.15 + b * 0.7), y + s * (0.15 + a * 0.6), 2, 2);
}

// A buoy marks a flagged square. `age` = ms since it was placed (for the drop animation).
function drawBuoy(x, y, s, age, wrong) {
  const drop = reducedMotion ? 1 : Math.min(1, Math.max(0, age) / 150);
  const offset = (1 - drop) * -s * 0.4;
  const cx = x + s / 2;
  const base = y + s * 0.72 + offset;

  // pole
  ctx.strokeStyle = '#1b2433';
  ctx.lineWidth = Math.max(1.5, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(cx, base);
  ctx.lineTo(cx, y + s * 0.2 + offset);
  ctx.stroke();
  // little flag
  ctx.fillStyle = COLORS.buoy;
  ctx.beginPath();
  ctx.moveTo(cx, y + s * 0.2 + offset);
  ctx.lineTo(cx + s * 0.28, y + s * 0.3 + offset);
  ctx.lineTo(cx, y + s * 0.4 + offset);
  ctx.closePath();
  ctx.fill();
  // float: red and white half-ball
  ctx.fillStyle = COLORS.buoy;
  ctx.beginPath();
  ctx.ellipse(cx, base, s * 0.24, s * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - s * 0.08, base - s * 0.13, s * 0.16, s * 0.26);

  if (wrong) {
    // A wrongly flagged square after losing
    ctx.strokeStyle = '#d00000';
    ctx.lineWidth = Math.max(2, s * 0.08);
    ctx.beginPath();
    ctx.moveTo(x + s * 0.2, y + s * 0.2);
    ctx.lineTo(x + s * 0.8, y + s * 0.8);
    ctx.moveTo(x + s * 0.8, y + s * 0.2);
    ctx.lineTo(x + s * 0.2, y + s * 0.8);
    ctx.stroke();
  }
}

// A spiky sea mine. `age` = ms since it exploded (for the shock ring)
function drawMine(x, y, s, age) {
  const cx = x + s / 2;
  const cy = y + s / 2;
  const r = s * 0.24;

  ctx.strokeStyle = COLORS.mine;
  ctx.lineWidth = Math.max(1.5, s * 0.07);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    ctx.moveTo(cx + Math.cos(angle) * r * 0.8, cy + Math.sin(angle) * r * 0.8);
    ctx.lineTo(cx + Math.cos(angle) * r * 1.45, cy + Math.sin(angle) * r * 1.45);
  }
  ctx.stroke();

  ctx.fillStyle = COLORS.mine;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.35, cy - r * 0.35, r * 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Shock ring right after it appears
  if (age < 400 && !reducedMotion) {
    const t = age / 400;
    ctx.strokeStyle = 'rgba(255, 111, 97, ' + (1 - t) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r + t * s, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawChordHint(now) {
  const hint = state.chordHint;
  if (hint === null || now > hint.until) return;
  ctx.fillStyle = 'rgba(255, 111, 97, 0.35)';
  for (const n of neighbours(hint.index)) {
    const cell = state.cells[n];
    if (!cell.revealed && !cell.flagged) {
      ctx.fillRect(cellX(n), rowOf(n) * cellSize, cellSize, cellSize);
    }
  }
}

function drawCursor(now) {
  if (!state.showCursor || !canPlay()) return;
  const x = cellX(state.cursor);
  const y = rowOf(state.cursor) * cellSize;
  ctx.save();
  ctx.strokeStyle = COLORS.cursor;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 4]);
  ctx.lineDashOffset = -now / 50;
  ctx.strokeRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
  ctx.restore();
}

// --- Bubbles after a win ---

function spawnBubbles(count) {
  if (reducedMotion) return;
  const width = state.cols * cellSize;
  const height = state.rows * cellSize;
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * width,
      y: height * (0.4 + Math.random() * 0.6),
      r: 3 + Math.random() * 7,
      vy: -(50 + Math.random() * 110),
      wobble: Math.random() * Math.PI * 2,
      life: 1.5 + Math.random()
    });
  }
}

function updateParticles(dt) {
  for (const p of particles) {
    p.y += p.vy * dt;
    p.wobble += dt * 5;
    p.x += Math.sin(p.wobble) * 0.6;
    p.life -= dt;
  }
  particles = particles.filter(function (p) { return p.life > 0; });
}

function drawParticles() {
  ctx.strokeStyle = 'rgba(232, 246, 255, 0.85)';
  ctx.lineWidth = 2;
  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// --- The loop: draw + keep the counters up to date ---

let lastFrameTime = performance.now();

function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  updateParticles(dt);
  checkTime();
  draw(now);
  updateCounters();
  updateLevelBar();
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   8. INPUT
   ========================================================= */

function cellFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const across = state.cols + (state.topo === 'hex' ? 0.5 : 0);
  const row = Math.floor((event.clientY - rect.top) / rect.height * state.rows);
  const shift = state.topo === 'hex' && row % 2 ? 0.5 : 0;
  const col = Math.floor((event.clientX - rect.left) / rect.width * across - shift);
  if (col < 0 || col >= state.cols || row < 0 || row >= state.rows) return -1;
  const index = row * state.cols + col;
  return state.cells[index].rock ? -1 : index;
}

// The main action: reveal, or chord on a number, or flag in flag mode
function primaryAction(index) {
  state.cursor = index;
  const cell = state.cells[index];
  if (cell.revealed) chord(index);
  else if (state.flagMode) toggleFlag(index);
  else reveal(index);
}

function flagAction(index) {
  state.cursor = index;
  if (!state.cells[index].revealed) toggleFlag(index);
}

let press = null;       // the current mouse/finger press
let pressTimer = null;  // long-press timer for touch screens
let lastPointerType = 'mouse';

canvas.addEventListener('pointerdown', function (event) {
  lastPointerType = event.pointerType;
  if (event.button === 2) return;             // right button: see 'contextmenu'
  if (event.button === 1) event.preventDefault(); // middle button: no auto-scroll
  const index = cellFromEvent(event);
  if (index === -1) return;

  press = { index: index, x: event.clientX, y: event.clientY, button: event.button, longPressed: false, cancelled: false };

  // Touch: holding a finger down places a flag
  if (event.pointerType !== 'mouse') {
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function () {
      if (press === null || press.cancelled) return;
      press.longPressed = true;
      flagAction(press.index);
      if (navigator.vibrate) {
        try { navigator.vibrate(20); } catch (error) { /* not supported */ }
      }
    }, LONG_PRESS_MS);
  }
});

canvas.addEventListener('pointermove', function (event) {
  state.hover = cellFromEvent(event);
  if (event.pointerType === 'mouse') state.showCursor = false;
  // Moving the finger cancels a tap / long-press
  if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) {
    press.cancelled = true;
    clearTimeout(pressTimer);
  }
});

canvas.addEventListener('pointerup', function (event) {
  clearTimeout(pressTimer);
  if (press === null) return;
  const current = press;
  press = null;
  if (current.longPressed || current.cancelled) return;
  if (cellFromEvent(event) !== current.index) return; // released on another square

  if (current.button === 1) chord(current.index);
  else primaryAction(current.index);
});

canvas.addEventListener('pointerleave', function () {
  state.hover = -1;
  clearTimeout(pressTimer);
  press = null;
});

canvas.addEventListener('pointercancel', function () {
  clearTimeout(pressTimer);
  press = null;
});

// Right-click flags. (On phones a long press can also fire 'contextmenu';
// the long-press timer already handles that, so ignore it there.)
canvas.addEventListener('contextmenu', function (event) {
  event.preventDefault();
  if (lastPointerType !== 'mouse') return;
  const index = cellFromEvent(event);
  if (index !== -1) flagAction(index);
});

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

const CURSOR_KEYS = {
  arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0]
};

document.addEventListener('keydown', function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();

  if (key === 'm') { toggleSound(); return; }
  if (key === 'escape') {
    if (state.level && state.phase !== 'levels') openLevels(); else openMenu();
    return;
  }
  if (state.phase === 'levels') return;
  if (key === 'h') { showHint(); return; }
  if (key === 'p') { togglePause(); return; }

  if (state.phase === 'menu') {
    if (key === 'enter' && !isInteractiveElement(event.target)) startFromMenu();
    return;
  }

  if (key === 'r') { playSound('click'); newGame(); return; }

  if (!canPlay()) return;

  if (CURSOR_KEYS[key]) {
    event.preventDefault();
    const [dx, dy] = CURSOR_KEYS[key];
    const col = Math.max(0, Math.min(state.cols - 1, colOf(state.cursor) + dx));
    const row = Math.max(0, Math.min(state.rows - 1, rowOf(state.cursor) + dy));
    state.cursor = row * state.cols + col;
    state.showCursor = true;
    return;
  }

  if ((key === ' ' || key === 'enter') && !isInteractiveElement(event.target)) {
    event.preventDefault();
    state.showCursor = true;
    primaryAction(state.cursor);
    return;
  }

  if (key === 'f') {
    state.showCursor = true;
    flagAction(state.cursor);
  }
});

// Pause when the tab is hidden, so the clock doesn't run
document.addEventListener('visibilitychange', function () {
  if (document.hidden && state.phase === 'playing') togglePause();
});

window.addEventListener('resize', function () {
  fitBoard();
});

/* =========================================================
   9. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const pauseOverlay = document.getElementById('pause');
const resultOverlay = document.getElementById('result');
const soundButton = document.getElementById('sound-btn');
const modeButton = document.getElementById('mode-btn');

function hideAllOverlays() {
  menuOverlay.hidden = true;
  pauseOverlay.hidden = true;
  resultOverlay.hidden = true;
  document.getElementById('levels').hidden = true;
}

// 3-digit counter display, e.g. 7 -> "007", -2 -> "-02"
function pad3(number) {
  if (number < 0) return '-' + String(Math.min(99, -number)).padStart(2, '0');
  return String(Math.min(999, number)).padStart(3, '0');
}

function updateCounters() {
  document.getElementById('mines-left').textContent = pad3(state.mineCount - state.flags);
  document.getElementById('timer').textContent = pad3(Math.floor(elapsedMs() / 1000));
}

function setStatusIcon(kind) {
  document.getElementById('status-icon').className = 'new-icon ' + kind;
  document.getElementById('status-text').textContent =
    kind === 'won' ? 'Cleared! New game' : kind === 'lost' ? 'Boom! New game' : 'New game';
}

function showResult(won, seconds, isNewBest, stars) {
  resultTimer = null;
  const starBox = document.getElementById('result-stars');
  starBox.hidden = !(state.level && won);
  starBox.textContent = won && stars ? '★★★'.slice(0, stars) + '☆☆☆'.slice(stars) : '';
  starBox.setAttribute('aria-label', (stars || 0) + ' of 3 stars');
  document.getElementById('next-btn').hidden = !(state.level && won && state.level < LEVELS.length);
  document.getElementById('levels-btn-2').hidden = !state.level;
  document.getElementById('result-title').textContent = won ? 'Ocean Cleared!' : 'Boom!';
  document.getElementById('result-text').textContent = won
    ? DIFFICULTIES[state.difficulty].label + ' in ' + seconds + ' s'
    : 'You hit a sea mine after ' + seconds + ' s';
  if (!won && state.lossReason) {
    document.getElementById('result-title').textContent = state.lossReason === 'Time is up' ? 'Time!' : 'Out of air!';
    document.getElementById('result-text').textContent = state.lossReason;
  }
  if (won && state.level) {
    document.getElementById('result-text').textContent = 'Level ' + state.level + ' in ' + seconds + ' s';
  }
  document.getElementById('new-best').hidden = !isNewBest;
  resultOverlay.hidden = false;
  const next = document.getElementById('next-btn');
  (next.hidden ? document.getElementById('again-btn') : next).focus({ preventScroll: true });
}

function updateBestTimes() {
  document.querySelectorAll('[data-best]').forEach(function (element) {
    const best = state.best[element.dataset.best];
    element.textContent = 'Best: ' + (best === undefined ? '—' : best + ' s');
  });
}

function openMenu() {
  clearTimeout(resultTimer);
  if (state.phase === 'playing') stopClock();
  state.phase = 'menu';
  hideAllOverlays();
  updateBestTimes();
  document.querySelector('input[name="difficulty"][value="' + state.difficulty + '"]').checked = true;
  menuOverlay.hidden = false;
  document.getElementById('start-btn').focus({ preventScroll: true });
}

function startFromMenu() {
  const chosen = document.querySelector('input[name="difficulty"]:checked').value;
  playSound('click');
  newGame(chosen);
  saveSettings();
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  saveSettings();
  playSound('click');
}

function toggleFlagMode() {
  state.flagMode = !state.flagMode;
  document.getElementById('mode-text').textContent = state.flagMode ? 'Flag' : 'Dig';
  modeButton.setAttribute('aria-pressed', String(state.flagMode));
  playSound('click');
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      difficulty: state.difficulty, soundOn: state.soundOn, best: state.best
    }));
  } catch (error) { /* storage blocked: fine */ }
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return;
    if (DIFFICULTIES[saved.difficulty]) state.difficulty = saved.difficulty;
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
    if (saved.best && typeof saved.best === 'object') state.best = saved.best;
  } catch (error) { /* start fresh */ }
}

document.getElementById('start-btn').addEventListener('click', startFromMenu);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('again-btn').addEventListener('click', function () { playSound('click'); newGame(); });
document.getElementById('menu-btn').addEventListener('click', openMenu);
document.getElementById('menu-btn-2').addEventListener('click', openMenu);
document.getElementById('view-btn').addEventListener('click', function () {
  resultOverlay.hidden = true;
  document.getElementById('new-btn').focus({ preventScroll: true });
});
document.getElementById('new-btn').addEventListener('click', function () {
  playSound('click');
  if (state.phase === 'menu') startFromMenu();
  else if (state.phase === 'levels') startLevel(state.unlocked);
  else newGame();
});
document.getElementById('levels-open-btn').addEventListener('click', function () { playSound('click'); openLevels(); });
document.getElementById('levels-back-btn').addEventListener('click', function () { playSound('click'); state.level = 0; newGame(state.difficulty); openMenu(); });
document.getElementById('levels-btn-2').addEventListener('click', function () { playSound('click'); openLevels(); });
document.getElementById('next-btn').addEventListener('click', function () { playSound('click'); startLevel(state.level + 1); });
document.getElementById('hint-btn').addEventListener('click', showHint);
document.getElementById('pause-btn').addEventListener('click', togglePause);
soundButton.addEventListener('click', toggleSound);
modeButton.addEventListener('click', toggleFlagMode);

/* =========================================================
   10. START-UP
   ========================================================= */

function init() {
  loadSettings();
  loadLevels();
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));

  // Show an untouched board behind the menu
  newGame(state.difficulty);
  openMenu();
  requestAnimationFrame(gameLoop);
}

init();
