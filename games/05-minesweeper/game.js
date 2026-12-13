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

// All squares touching `index`, including diagonals (3 to 8 of them)
function neighbours(index) {
  const result = [];
  const row = rowOf(index);
  const col = colOf(index);
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue; // skip the square itself
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < state.rows && c >= 0 && c < state.cols) {
        result.push(r * state.cols + c);
      }
    }
  }
  return result;
}

function createCells(count) {
  const cells = [];
  for (let i = 0; i < count; i++) {
    cells.push({
      mine: false, adjacent: 0, revealed: false, flagged: false,
      revealAt: 0, flagAt: 0, explodeAt: 0, exploded: false, wrongFlag: false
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
  clearTimeout(resultTimer);
  if (difficulty) state.difficulty = difficulty;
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

  if (cell.mine) {
    lose(index);
    return;
  }

  const opened = floodReveal(index);
  playSound(opened > 1 ? 'cascade' : 'dig');
  checkWin();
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
  if (cell.revealed) return;
  cell.flagged = !cell.flagged;
  cell.flagAt = performance.now();
  state.flags += cell.flagged ? 1 : -1;
  playSound(cell.flagged ? 'flag' : 'unflag');
}

// CHORDING: clicking a revealed number whose flags are all placed
// reveals every other neighbour at once.
function chord(index) {
  if (state.phase !== 'playing') return;
  const cell = state.cells[index];
  if (!cell.revealed || cell.adjacent === 0) return;

  const around = neighbours(index);
  const flagged = around.filter(function (n) { return state.cells[n].flagged; }).length;
  if (flagged !== cell.adjacent) {
    // Not enough (or too many) flags: flash the neighbours as a hint
    state.chordHint = { index: index, until: performance.now() + 300 };
    playSound('invalid');
    return;
  }

  let opened = 0;
  for (const n of around) {
    const neighbour = state.cells[n];
    if (neighbour.revealed || neighbour.flagged) continue;
    if (neighbour.mine) {
      lose(n); // a flag was in the wrong place!
      return;
    }
    opened += floodReveal(n);
  }
  if (opened > 0) playSound(opened > 1 ? 'cascade' : 'dig');
  checkWin();
}

function checkWin() {
  if (state.revealedSafe === state.cells.length - state.mineCount) win();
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

function lose(index) {
  stopClock();
  state.phase = 'lost';
  const now = performance.now();
  state.cells[index].exploded = true;
  state.shakeUntil = now + 350;

  // The other mines "explode" one after another, nearest first
  const mines = [];
  state.cells.forEach(function (cell, i) {
    if (cell.mine) mines.push(i);
    if (cell.flagged && !cell.mine) cell.wrongFlag = true;
  });
  const distance = function (i) {
    return Math.hypot(rowOf(i) - rowOf(index), colOf(i) - colOf(index));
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
  let size = Math.floor(Math.min(availableWidth / state.cols, availableHeight / state.rows));
  size = Math.max(MIN_CELL, Math.min(MAX_CELL, size));
  cellSize = size;

  const dpr = window.devicePixelRatio || 1;
  const width = state.cols * size;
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
  const x = colOf(index) * s;
  const y = rowOf(index) * s;
  const checker = (rowOf(index) + colOf(index)) % 2;

  const showRevealed = cell.revealed && now >= cell.revealAt;
  const showMine = cell.mine && state.phase === 'lost' && !cell.flagged && now >= cell.explodeAt;

  if (showRevealed || showMine) {
    // Sea floor
    ctx.fillStyle = cell.exploded ? COLORS.exploded : COLORS.sand[checker];
    ctx.fillRect(x, y, s, s);
    drawSandGrains(index, x, y, s);

    if (showRevealed && cell.adjacent > 0) {
      ctx.fillStyle = NUMBER_COLORS[cell.adjacent];
      ctx.font = '800 ' + Math.round(s * 0.6) + 'px "Segoe UI", Ubuntu, "DejaVu Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(cell.adjacent), x + s / 2, y + s / 2 + 1);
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

  if (cell.flagged) drawBuoy(x, y, s, now - cell.flagAt, cell.wrongFlag);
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
      ctx.fillRect(colOf(n) * cellSize, rowOf(n) * cellSize, cellSize, cellSize);
    }
  }
}

function drawCursor(now) {
  if (!state.showCursor || !canPlay()) return;
  const x = colOf(state.cursor) * cellSize;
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
  draw(now);
  updateCounters();
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   8. INPUT
   ========================================================= */

function cellFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const col = Math.floor((event.clientX - rect.left) / rect.width * state.cols);
  const row = Math.floor((event.clientY - rect.top) / rect.height * state.rows);
  if (col < 0 || col >= state.cols || row < 0 || row >= state.rows) return -1;
  return row * state.cols + col;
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
  if (key === 'escape') { openMenu(); return; }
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

function showResult(won, seconds, isNewBest) {
  resultTimer = null;
  document.getElementById('result-title').textContent = won ? 'Ocean Cleared!' : 'Boom!';
  document.getElementById('result-text').textContent = won
    ? DIFFICULTIES[state.difficulty].label + ' in ' + seconds + ' s'
    : 'You hit a sea mine after ' + seconds + ' s';
  document.getElementById('new-best').hidden = !isNewBest;
  resultOverlay.hidden = false;
  document.getElementById('again-btn').focus({ preventScroll: true });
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
  else newGame();
});
document.getElementById('pause-btn').addEventListener('click', togglePause);
soundButton.addEventListener('click', toggleSound);
modeButton.addEventListener('click', toggleFlagMode);

/* =========================================================
   10. START-UP
   ========================================================= */

function init() {
  loadSettings();
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));

  // Show an untouched board behind the menu
  newGame(state.difficulty);
  openMenu();
  requestAnimationFrame(gameLoop);
}

init();
