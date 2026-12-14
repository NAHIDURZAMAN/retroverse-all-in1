/* =========================================================
   2048: Game 12 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas compared with the earlier games:
     - ONE SLIDE FUNCTION FOR FOUR DIRECTIONS: every move is
       "read each line from the wall it slides towards"
     - MERGING ONCE PER MOVE: 2 2 2 2 → 4 4, not 8
     - TILES AS OBJECTS WITH IDs, so each one can glide from
       where it was to where it is now (animation that follows
       the game logic instead of driving it)
     - WEIGHTED RANDOM spawns: a 2 nine times out of ten, else a 4
     - GAME OVER DETECTION: "can any move change the board?"
     - EXPECTIMAX: an AI for games with LUCK in them (the hint)
     - SWIPE GESTURES with Pointer Events
     - SAVING A GAME IN PROGRESS, so a long game survives a reload

   How this file is organised:
     1. Constants      (levels, tile names and colours, timings)
     2. Game state
     3. The rules on plain numbers (slide, merge, game over)
     4. Tiles that move (the same rules, with animation)
     5. Playing: moves, undo, hint, goals, stars
     6. The hint's brain (expectimax)
     7. Timer
     8. Sound effects
     9. Drawing
    10. Input
    11. User interface (screens, HUD, saving)
    12. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

const ROCK = -1;          // an asteroid: a cell no tile can enter or pass
const DIRS = ['up', 'down', 'left', 'right'];

// Every level: board size, the tile to make, and a par time for the third star.
// `rocks` are cell numbers (row × size + col); `moveLimit` caps the moves.
const LEVELS = [
  { name: 'First Light', size: 4, goal: 64, parSeconds: 60,
    intro: 'Slide all the tiles with the arrow keys or a swipe. Two tiles with the same number crash together and become one: 2 + 2 = 4, 4 + 4 = 8… Make a 64!' },
  { name: 'Twin Stars', size: 4, goal: 128, parSeconds: 110,
    intro: 'Make a 128. A tip: pick one corner and keep your biggest tile there.' },
  { name: 'Tiny Telescope', size: 3, goal: 64, parSeconds: 60,
    intro: 'Only 3 × 3 cells! The board fills up fast, so merge whenever you can.' },
  { name: 'Constellation', size: 4, goal: 256, parSeconds: 200,
    intro: 'Make a 256. Build a "snake": big tiles along one edge, getting smaller as they go.' },
  { name: 'Asteroid Corners', size: 4, goal: 128, parSeconds: 120, rocks: [0, 15],
    intro: 'Two asteroids sit in the corners. Tiles stop when they hit them, and nothing can pass through.' },
  { name: 'Low on Fuel', size: 4, goal: 256, parSeconds: 200, moveLimit: 160,
    intro: 'Only 160 moves of fuel. Every move counts: make a 256 before the tank is empty.' },
  { name: 'Wide Sky', size: 5, goal: 512, parSeconds: 380,
    intro: 'A big 5 × 5 sky with lots of room. Aim higher: make a 512.' },
  { name: 'Asteroid Field', size: 4, goal: 128, parSeconds: 130, rocks: [5, 10],
    intro: 'Asteroids in the middle of the board split the rows and columns in two. Plan around them!' },
  { name: 'Supernova', size: 4, goal: 1024, parSeconds: 720,
    intro: 'A long journey: make a 1024. Your game is saved after every move, so you can come back later.' },
  { name: 'The 2048 Galaxy', size: 4, goal: 2048, parSeconds: 1500,
    intro: 'The final level: the famous 2048 tile. Patience, a good corner, and a steady snake.' }
];

// Every tile is a body in space, from dust to a supernova
const TILE_NAMES = {
  2: 'Stardust', 4: 'Pebble', 8: 'Comet', 16: 'Moon', 32: 'Planet', 64: 'Ringed planet',
  128: 'Star', 256: 'Red giant', 512: 'Nebula', 1024: 'Galaxy', 2048: 'Supernova'
};

// Tile colours: [top, bottom, text]
const TILE_COLORS = {
  2: ['#5a5f9a', '#3d4178', '#eef0ff'],
  4: ['#6a58b8', '#4a3a92', '#f1ecff'],
  8: ['#3d7fd9', '#2a5fb0', '#ffffff'],
  16: ['#2bb5d6', '#1b87a8', '#ffffff'],
  32: ['#2fcf9f', '#1d9a76', '#ffffff'],
  64: ['#9ad94a', '#6aa82a', '#ffffff'],
  128: ['#ffe066', '#f2b632', '#4a3000'],
  256: ['#ffad4d', '#f27a1f', '#ffffff'],
  512: ['#ff6b6b', '#d93a5a', '#ffffff'],
  1024: ['#ff7ad9', '#c548b8', '#ffffff'],
  2048: ['#ffffff', '#c9e7ff', '#1d2a6b']
};
const BIG_TILE_COLORS = ['#7cf8ff', '#2a5fd9', '#ffffff'];   // 4096 and beyond

const TIMING = {
  slideMs: 110,       // tiles glide to their new cells
  popMs: 180,         // a merged tile "pops"
  resultMs: 1100,     // admire the board before the result screen
  hintMs: 1800        // the hint arrow shows this long
};

const STORAGE_KEY = 'retroverse:2048';

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

// The random number source. The tests swap it for a predictable one.
let random = Math.random;

/* =========================================================
   2. GAME STATE
   ========================================================= */

const state = {
  // 'menu' | 'levels' | 'intro' | 'playing' | 'paused' | 'over' | 'result'
  phase: 'menu',
  mode: 'levels',          // 'levels' or 'endless'

  levelIndex: 0,
  size: 4,
  goal: 64,
  moveLimit: 0,
  rocks: [],               // rocks[i] is true when cell i is an asteroid
  cells: [],               // cells[i] is a tile object, or null
  score: 0,
  moves: 0,
  undoStack: [],           // earlier boards (as numbers), newest last
  helpUsed: false,         // used Undo or Hint
  goalReached: false,      // endless mode: 2048 has been celebrated

  // Animation
  slideStart: 0,
  ghosts: [],              // tiles that merged away, still gliding into their partner
  hint: null,              // { dir, until }
  bump: null,              // { dir, until }: a move that changed nothing
  toast: null,             // { text, until }

  // Timer (milliseconds)
  clockStarted: false,
  clockRunning: false,
  startTime: 0,
  elapsedBefore: 0,

  lastResult: null,
  soundOn: true,
  progress: { unlocked: 1, levels: {}, endlessBest: 0, endlessTile: 0 },
  saved: null              // a game in progress, from the last visit
};

let tileCounter = 0;       // every tile gets a new id
let particles = [];
let resultTimer = null;

// The canvas uses its own coordinate system ("logical pixels") that is scaled to fit
const VIEW = 600;
const view = { scale: 1 };

/* =========================================================
   3. THE RULES ON PLAIN NUMBERS
   ---------------------------------------------------------
   A board is just an array of numbers: 0 = empty, ROCK = an
   asteroid, otherwise the tile's value. These functions never
   touch the screen, so the hint AI and the tests can use them.
   ========================================================= */

// The lines of a board for one direction. Each line lists its cells starting
// at the wall the tiles slide TOWARDS. Then "slide left" is the only rule we
// need: every direction is the same job on differently ordered lines.
function lineIndices(size, dir) {
  const lines = [];
  for (let i = 0; i < size; i++) {
    const line = [];
    for (let j = 0; j < size; j++) {
      let row, col;
      if (dir === 'left') { row = i; col = j; } else if (dir === 'right') { row = i; col = size - 1 - j; } else if (dir === 'up') { row = j; col = i; } else { row = size - 1 - j; col = i; }
      line.push(row * size + col);
    }
    lines.push(line);
  }
  return lines;
}

// Slide one stretch of numbers towards its start, merging equal neighbours ONCE:
// [2, 2, 2, 2] → [4, 4], never [8]. Returns the new values and the points made.
function slideNumbers(values) {
  const tiles = values.filter(function (v) { return v > 0; });
  const out = [];
  let points = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      out.push(tiles[i] * 2);
      points += tiles[i] * 2;
      i++;                          // the partner is used up
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < values.length) out.push(0);
  return { values: out, points: points };
}

// Move a whole board. Asteroids split a line into separate stretches.
function moveValues(board, size, dir) {
  const next = board.slice();
  let points = 0;
  let moved = false;
  lineIndices(size, dir).forEach(function (line) {
    let stretch = [];
    const flush = function () {
      const result = slideNumbers(stretch.map(function (i) { return next[i]; }));
      stretch.forEach(function (cell, k) {
        if (next[cell] !== result.values[k]) moved = true;
        next[cell] = result.values[k];
      });
      points += result.points;
      stretch = [];
    };
    line.forEach(function (cell) {
      if (board[cell] === ROCK) flush(); else stretch.push(cell);
    });
    flush();
  });
  return { board: next, points: points, moved: moved };
}

// Game over: no move in any direction changes the board
function canMove(board, size) {
  return DIRS.some(function (dir) { return moveValues(board, size, dir).moved; });
}

function emptyCount(board) {
  return board.filter(function (v) { return v === 0; }).length;
}

/* =========================================================
   4. TILES THAT MOVE
   ---------------------------------------------------------
   On screen, tiles must GLIDE, so each tile is an object that
   remembers where it came from: { id, value, r, c, fromR, fromC }.
   moveTiles() follows exactly the same rules as moveValues(),
   but moves the objects. The tests check that both agree.
   ========================================================= */

function newTile(value, r, c, born, kind) {
  return { id: ++tileCounter, value: value, r: r, c: c, fromR: r, fromC: c, born: born || 0, kind: kind || 'still' };
}

// The board as plain numbers
function boardValues() {
  return state.cells.map(function (tile, i) {
    if (state.rocks[i]) return ROCK;
    return tile ? tile.value : 0;
  });
}

// Build tiles from numbers (start of a level, Undo, loading a saved game)
function setBoardFromValues(values) {
  state.cells = values.map(function (v, i) {
    return v > 0 ? newTile(v, Math.floor(i / state.size), i % state.size) : null;
  });
  state.ghosts = [];
}

function moveTiles(dir) {
  const size = state.size;
  const now = performance.now();
  const slideMs = reducedMotion ? 0 : TIMING.slideMs;
  const next = new Array(size * size).fill(null);
  const ghosts = [];
  const merges = [];
  let points = 0;
  let moved = false;

  lineIndices(size, dir).forEach(function (line) {
    let stretch = [];
    const flush = function () {
      const tiles = stretch.map(function (i) { return state.cells[i]; }).filter(Boolean);
      let slot = 0;
      for (let t = 0; t < tiles.length; t++) {
        const tile = tiles[t];
        const target = stretch[slot];
        const r = Math.floor(target / size);
        const c = target % size;
        const partner = tiles[t + 1];
        if (partner && partner.value === tile.value) {
          // Both tiles glide to the target cell and disappear; a new, doubled tile pops up
          ghosts.push({ value: tile.value, fromR: tile.r, fromC: tile.c, r: r, c: c });
          ghosts.push({ value: partner.value, fromR: partner.r, fromC: partner.c, r: r, c: c });
          next[target] = newTile(tile.value * 2, r, c, now + slideMs, 'merge');
          points += tile.value * 2;
          merges.push(tile.value * 2);
          moved = true;
          t++;
        } else {
          if (tile.r !== r || tile.c !== c) moved = true;
          tile.fromR = tile.r;
          tile.fromC = tile.c;
          tile.r = r;
          tile.c = c;
          tile.kind = 'still';
          next[target] = tile;
        }
        slot++;
      }
      stretch = [];
    };
    line.forEach(function (cell) {
      if (state.rocks[cell]) flush(); else stretch.push(cell);
    });
    flush();
  });

  if (moved) {
    state.cells = next;
    state.ghosts = ghosts;
    state.slideStart = now;
  }
  return { moved: moved, points: points, merges: merges };
}

// A new tile in a random empty cell: a 2 nine times out of ten, otherwise a 4
function spawnTile(delay) {
  const empty = [];
  state.cells.forEach(function (tile, i) { if (!tile && !state.rocks[i]) empty.push(i); });
  if (empty.length === 0) return null;
  const cell = empty[Math.floor(random() * empty.length)];
  const value = random() < 0.9 ? 2 : 4;
  const tile = newTile(value, Math.floor(cell / state.size), cell % state.size, performance.now() + (delay || 0), 'new');
  state.cells[cell] = tile;
  return tile;
}

function highestTile() {
  return state.cells.reduce(function (best, tile) { return tile ? Math.max(best, tile.value) : best; }, 0);
}

/* =========================================================
   5. PLAYING
   ========================================================= */

function currentLevel() {
  return LEVELS[state.levelIndex];
}

function resetBoard(size, rocks) {
  clearTimeout(resultTimer);
  state.size = size;
  state.rocks = new Array(size * size).fill(false);
  (rocks || []).forEach(function (i) { state.rocks[i] = true; });
  state.cells = new Array(size * size).fill(null);
  state.score = 0;
  state.moves = 0;
  state.undoStack = [];
  state.helpUsed = false;
  state.goalReached = false;
  state.ghosts = [];
  state.hint = null;
  state.bump = null;
  state.toast = null;
  state.clockStarted = false;
  state.clockRunning = false;
  state.elapsedBefore = 0;
  state.lastResult = null;
  particles = [];
  spawnTile(0);
  spawnTile(0);
}

function setupLevel(index) {
  const level = LEVELS[index];
  state.mode = 'levels';
  state.levelIndex = index;
  state.goal = level.goal;
  state.moveLimit = level.moveLimit || 0;
  resetBoard(level.size, level.rocks);
  updateLabels();
}

function setupEndless() {
  state.mode = 'endless';
  state.goal = 2048;
  state.moveLimit = 0;
  resetBoard(4, []);
  updateLabels();
}

function enterPlay() {
  hideAllOverlays();
  state.phase = 'playing';
  if (state.clockStarted) startClock();
  saveProgress();
  canvas.focus({ preventScroll: true });
}

function startLevel(index) {
  setupLevel(index);
  enterPlay();
}

function startEndless() {
  setupEndless();
  enterPlay();
}

function restart() {
  playSound('click');
  if (state.mode === 'endless') startEndless(); else startLevel(state.levelIndex);
}

// One move by the player. Returns true if the board changed.
function playMove(dir) {
  if (state.phase !== 'playing') return false;
  const before = { values: boardValues(), score: state.score, moves: state.moves };
  const result = moveTiles(dir);
  if (!result.moved) {
    state.bump = { dir: dir, until: performance.now() + 160 };
    playSound('bump');
    return false;
  }
  state.undoStack.push(before);
  if (state.undoStack.length > 50) state.undoStack.shift();
  state.score += result.points;
  state.moves++;
  state.hint = null;
  if (!state.clockStarted) {             // the clock starts with the first move
    state.clockStarted = true;
    startClock();
  }
  spawnTile(reducedMotion ? 0 : TIMING.slideMs);

  if (result.merges.length) {
    const biggest = Math.max.apply(null, result.merges);
    playSound('merge', biggest);
    if (biggest >= 128) celebrateTile(biggest);
  } else {
    playSound('slide');
  }
  afterMove();
  return true;
}

function afterMove() {
  const top = highestTile();
  if (state.mode === 'levels') {
    if (top >= state.goal) { levelComplete(); return; }
    if (state.moveLimit && state.moves >= state.moveLimit) { gameEnded('fuel'); return; }
  } else if (top >= 2048 && !state.goalReached) {
    state.goalReached = true;
    showToast('Supernova! 2048 reached. Keep going!');
    spawnParticles(80);
    playSound('win');
  }
  if (!canMove(boardValues(), state.size)) { gameEnded('stuck'); return; }
  saveProgress();
}

function celebrateTile(value) {
  const name = TILE_NAMES[value];
  if (name) showToast(value + ': ' + name + '!');
}

function showToast(text) {
  state.toast = { text: text, until: performance.now() + 1400 };
}

// Undo: go back one move. It costs the "no help" star.
function undo() {
  if (state.phase !== 'playing' || state.undoStack.length === 0) {
    playSound('bump');
    return false;
  }
  const previous = state.undoStack.pop();
  setBoardFromValues(previous.values);
  state.score = previous.score;
  state.moves = previous.moves;
  state.hint = null;
  state.helpUsed = true;
  playSound('undo');
  saveProgress();
  return true;
}

// Hint: the expectimax AI suggests a direction. It costs the "no help" star.
function showHint() {
  if (state.phase !== 'playing') return null;
  const dir = bestDirection(boardValues(), state.size);
  if (!dir) return null;
  state.hint = { dir: dir, until: performance.now() + TIMING.hintMs };
  state.helpUsed = true;
  playSound('hint');
  return dir;
}

// Stars: 1 for reaching the goal, +1 without Undo or Hint, +1 within the par time
function starsFor(helpUsed, seconds, parSeconds) {
  return 1 + (helpUsed ? 0 : 1) + (seconds <= parSeconds ? 1 : 0);
}

function levelComplete() {
  stopClock();
  state.phase = 'over';
  const seconds = Math.floor(elapsedMs() / 1000);
  const stars = starsFor(state.helpUsed, seconds, currentLevel().parSeconds);
  const newBest = recordResult(state.levelIndex, stars, state.score);
  state.lastResult = { outcome: 'win', stars: stars, score: state.score, seconds: seconds, moves: state.moves, newBest: newBest, top: highestTile() };
  state.saved = null;
  saveProgress();
  spawnParticles(110);
  playSound('win');
  resultTimer = setTimeout(showResult, reducedMotion ? 400 : TIMING.resultMs);
}

// 'stuck' (no moves left) or 'fuel' (move limit reached)
function gameEnded(outcome) {
  stopClock();
  state.phase = 'over';
  const seconds = Math.floor(elapsedMs() / 1000);
  let newBest = false;
  if (state.mode === 'endless') {
    newBest = state.score > state.progress.endlessBest;
    state.progress.endlessBest = Math.max(state.progress.endlessBest, state.score);
    state.progress.endlessTile = Math.max(state.progress.endlessTile, highestTile());
  }
  state.lastResult = { outcome: outcome, stars: 0, score: state.score, seconds: seconds, moves: state.moves, newBest: newBest, top: highestTile() };
  state.saved = null;
  saveProgress();
  playSound('stuck');
  resultTimer = setTimeout(showResult, reducedMotion ? 400 : TIMING.resultMs);
}

// Save stars and best score; unlock the next level. Returns true for a new best score.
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
    if (state.clockStarted) startClock();
    canvas.focus({ preventScroll: true });
    playSound('click');
  }
}

/* =========================================================
   6. THE HINT'S BRAIN: EXPECTIMAX
   ---------------------------------------------------------
   Minimax (game 11) assumes the opponent picks the WORST move
   for you. Here the "opponent" is luck: a random tile appears
   in a random cell. So instead of the worst case we take the
   AVERAGE: every possible new tile, weighted by its chance
   (a 2 is 90%, a 4 is 10%). Max for my moves, Expected value
   for luck: EXPECTIMAX.
   ========================================================= */

// How good does a board look? Big tiles lined up in a "snake" from one
// corner score high, and empty cells give room to breathe.
function boardScore(board, size) {
  let snake = 0;
  let empty = 0;
  const cells = size * size;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const v = board[r * size + c];
      if (v === 0) { empty++; continue; }
      if (v < 0) continue;
      const order = r * size + (r % 2 ? size - 1 - c : c);   // snake order from the top-left corner
      snake += v * Math.pow(4, cells - order);
    }
  }
  return snake / Math.pow(4, cells - 2) + empty * 50;
}

// Best direction: try each move, then average over every possible new tile,
// assuming we then make our best next move.
function bestDirection(board, size) {
  let bestDir = null;
  let bestValue = -Infinity;
  DIRS.forEach(function (dir) {
    const after = moveValues(board, size, dir);
    if (!after.moved) return;
    const empty = [];
    after.board.forEach(function (v, i) { if (v === 0) empty.push(i); });
    let expected = 0;
    if (empty.length === 0) {
      expected = boardScore(after.board, size);
    } else {
      empty.forEach(function (cell) {
        [[2, 0.9], [4, 0.1]].forEach(function (pair) {
          const withTile = after.board.slice();
          withTile[cell] = pair[0];
          let best = -1e12;                      // no move left: a terrible outcome
          DIRS.forEach(function (next) {
            const m = moveValues(withTile, size, next);
            if (m.moved) best = Math.max(best, boardScore(m.board, size));
          });
          expected += pair[1] * best / empty.length;
        });
      });
    }
    if (expected > bestValue) { bestValue = expected; bestDir = dir; }
  });
  return bestDir;
}

/* =========================================================
   7. TIMER
   ========================================================= */

function startClock() {
  if (state.clockRunning) return;
  state.startTime = performance.now();
  state.clockRunning = true;
}

function stopClock() {
  if (state.clockRunning) {
    state.elapsedBefore += performance.now() - state.startTime;
    state.clockRunning = false;
  }
}

function elapsedMs() {
  return state.elapsedBefore + (state.clockRunning ? performance.now() - state.startTime : 0);
}

/* =========================================================
   8. SOUND EFFECTS (made with the Web Audio API, no files)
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
  slide: function () { tone(300, 0, 0.07, 'sine', 0.05, 220); },
  // Bigger tiles ring higher: one step up the scale per doubling
  merge: function (value) {
    const step = Math.log2(value || 4) - 2;
    const freq = 330 * Math.pow(2, step / 6);
    tone(freq, 0, 0.18, 'triangle', 0.09);
    tone(freq * 1.5, 0.04, 0.2, 'sine', 0.04);
  },
  bump: function () { tone(140, 0, 0.08, 'sine', 0.06); },
  undo: function () { tone(660, 0, 0.12, 'triangle', 0.06, 330); },
  hint: function () { tone(880, 0, 0.1, 'sine', 0.06); tone(1175, 0.08, 0.16, 'sine', 0.05); },
  win: function () { [523.25, 659.25, 783.99, 1046.5, 1568].forEach(function (f, i) { tone(f, i * 0.1, 0.5, 'sine', 0.08); }); },
  stuck: function () { tone(330, 0, 0.3, 'sine', 0.08, 220); tone(220, 0.25, 0.5, 'sine', 0.07, 147); },
  star: function () { tone(1318.5, 0, 0.35, 'sine', 0.07); tone(1975.5, 0.02, 0.25, 'sine', 0.03); },
  click: function () { tone(900, 0, 0.04, 'square', 0.03); }
};

function playSound(name, arg) {
  if (!state.soundOn) return;
  try { SOUNDS[name](arg); } catch (error) { /* sound is optional */ }
}

/* =========================================================
   9. DRAWING
   ========================================================= */

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const boardWrap = document.getElementById('board-wrap');

// The background stars never change, so we make them once
const STARS = [];
for (let i = 0; i < 90; i++) {
  STARS.push({ x: Math.random() * VIEW, y: Math.random() * VIEW, r: 0.4 + Math.random() * 1.3, phase: Math.random() * 6.28 });
}

function fitBoard() {
  const pageWidth = document.documentElement.clientWidth;
  const availableWidth = Math.min(pageWidth - 24, 600);
  const availableHeight = Math.max(260, window.innerHeight - 250);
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
  const size = state.size;
  const pad = 22;
  const gap = size >= 5 ? 10 : 14;
  const cell = (VIEW - pad * 2 - gap * (size - 1)) / size;
  return { pad: pad, gap: gap, cell: cell };
}

function cellX(g, c) { return g.pad + c * (g.cell + g.gap); }
function cellY(g, r) { return g.pad + r * (g.cell + g.gap); }

function roundRectPath(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function drawSpace(now) {
  const bg = ctx.createRadialGradient(VIEW * 0.3, VIEW * 0.2, 20, VIEW * 0.5, VIEW * 0.5, VIEW * 0.85);
  bg.addColorStop(0, '#2a2466');
  bg.addColorStop(0.55, '#141339');
  bg.addColorStop(1, '#080820');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW, VIEW);
  // A soft nebula
  const neb = ctx.createRadialGradient(VIEW * 0.78, VIEW * 0.82, 10, VIEW * 0.78, VIEW * 0.82, VIEW * 0.45);
  neb.addColorStop(0, 'rgba(255, 122, 217, 0.18)');
  neb.addColorStop(1, 'rgba(255, 122, 217, 0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, VIEW, VIEW);
  STARS.forEach(function (s) {
    const twinkle = reducedMotion ? 0.7 : 0.45 + 0.55 * Math.abs(Math.sin(now / 900 + s.phase));
    ctx.fillStyle = 'rgba(255, 255, 255, ' + twinkle.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawSlots(g) {
  for (let r = 0; r < state.size; r++) {
    for (let c = 0; c < state.size; c++) {
      const x = cellX(g, c);
      const y = cellY(g, r);
      if (state.rocks[r * state.size + c]) { drawAsteroid(x, y, g.cell); continue; }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      roundRectPath(x, y, g.cell, g.cell, g.cell * 0.14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160, 170, 255, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

// A lumpy grey asteroid with craters
function drawAsteroid(x, y, size) {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size * 0.42;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const angle = i / 12 * Math.PI * 2;
    const wobble = 0.82 + 0.18 * Math.sin(i * 2.7 + 1.3);
    const px = cx + Math.cos(angle) * r * wobble;
    const py = cy + Math.sin(angle) * r * wobble;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  grad.addColorStop(0, '#a7a3b8');
  grad.addColorStop(1, '#4e4a60');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 36, 56, 0.55)';
  [[-0.3, -0.1, 0.18], [0.25, 0.2, 0.14], [0.1, -0.35, 0.09]].forEach(function (k) {
    ctx.beginPath();
    ctx.arc(cx + k[0] * r, cy + k[1] * r, k[2] * r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

function tileColors(value) {
  return TILE_COLORS[value] || BIG_TILE_COLORS;
}

function drawTile(g, value, x, y, scale) {
  const colors = tileColors(value);
  const size = g.cell * scale;
  const tx = x + (g.cell - size) / 2;
  const ty = y + (g.cell - size) / 2;
  ctx.save();
  if (value >= 128) {
    ctx.shadowColor = colors[0];
    ctx.shadowBlur = Math.min(30, 8 + Math.log2(value) * 2);
  }
  const grad = ctx.createLinearGradient(0, ty, 0, ty + size);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(1, colors[1]);
  ctx.fillStyle = grad;
  roundRectPath(tx, ty, size, size, size * 0.16);
  ctx.fill();
  ctx.restore();

  // A sparkle highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  roundRectPath(tx + size * 0.08, ty + size * 0.06, size * 0.84, size * 0.22, size * 0.1);
  ctx.fill();

  // The number, smaller when it has more digits
  const digits = String(value).length;
  const fontSize = size * (digits <= 2 ? 0.42 : digits === 3 ? 0.36 : digits === 4 ? 0.28 : 0.22);
  ctx.fillStyle = colors[2];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 ' + Math.round(fontSize) + 'px ' + FONT;
  const showName = g.cell >= 90 && TILE_NAMES[value];
  ctx.fillText(String(value), tx + size / 2, ty + size * (showName ? 0.45 : 0.52));
  if (showName) {
    ctx.font = '700 ' + Math.round(size * 0.1) + 'px ' + FONT;
    ctx.globalAlpha = 0.85;
    ctx.fillText(TILE_NAMES[value], tx + size / 2, ty + size * 0.78);
    ctx.globalAlpha = 1;
  }
}

const FONT = '"Segoe UI", Ubuntu, "DejaVu Sans", Arial, sans-serif';

function drawTiles(g, now) {
  const slideMs = reducedMotion ? 0 : TIMING.slideMs;
  const t = slideMs ? Math.min(1, (now - state.slideStart) / slideMs) : 1;
  const k = easeOutCubic(t);

  // Tiles that merged away keep gliding into their partner until the slide ends
  if (t < 1) {
    state.ghosts.forEach(function (ghost) {
      const x = cellX(g, ghost.fromC + (ghost.c - ghost.fromC) * k);
      const y = cellY(g, ghost.fromR + (ghost.r - ghost.fromR) * k);
      drawTile(g, ghost.value, x, y, 1);
    });
  } else if (state.ghosts.length) {
    state.ghosts = [];
  }

  state.cells.forEach(function (tile) {
    if (!tile || now < tile.born) return;           // not born yet (waits for the slide)
    let x = cellX(g, tile.c);
    let y = cellY(g, tile.r);
    if (t < 1 && tile.kind === 'still') {
      x = cellX(g, tile.fromC + (tile.c - tile.fromC) * k);
      y = cellY(g, tile.fromR + (tile.r - tile.fromR) * k);
    }
    let scale = 1;
    const age = now - tile.born;
    if (!reducedMotion && tile.kind === 'merge' && age < TIMING.popMs) scale = 1 + 0.16 * Math.sin(Math.PI * age / TIMING.popMs);
    if (!reducedMotion && tile.kind === 'new' && age < TIMING.popMs) scale = 0.3 + 0.7 * easeOutCubic(age / TIMING.popMs);
    drawTile(g, tile.value, x, y, scale);
  });
}

// The hint: a big glowing arrow
function drawHint(now) {
  if (!state.hint) return;
  if (now > state.hint.until) { state.hint = null; return; }
  const angle = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[state.hint.dir];
  const pulse = 0.5 + 0.5 * Math.sin(now / 120);
  ctx.save();
  ctx.translate(VIEW / 2, VIEW / 2);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.55 + 0.3 * pulse;
  ctx.fillStyle = '#ffe066';
  ctx.shadowColor = '#ffe066';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.moveTo(-110, -34);
  ctx.lineTo(30, -34);
  ctx.lineTo(30, -80);
  ctx.lineTo(120, 0);
  ctx.lineTo(30, 80);
  ctx.lineTo(30, 34);
  ctx.lineTo(-110, 34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawToast(now) {
  if (!state.toast) return;
  if (now > state.toast.until) { state.toast = null; return; }
  const left = state.toast.until - now;
  const alpha = Math.min(1, left / 300, (1400 - left) / 150);
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.font = '800 24px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(state.toast.text).width + 40;
  ctx.fillStyle = 'rgba(8, 8, 32, 0.82)';
  roundRectPath(VIEW / 2 - w / 2, VIEW / 2 - 26, w, 52, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 224, 102, 0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe066';
  ctx.fillText(state.toast.text, VIEW / 2, VIEW / 2 + 1);
  ctx.restore();
}

// --- Shooting-star particles after a big moment ---

function spawnParticles(count) {
  if (reducedMotion) return;
  const colors = ['#ffe066', '#ff7ad9', '#7cf8ff', '#ffffff', '#9ad94a'];
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const speed = 120 + Math.random() * 380;
    particles.push({
      x: VIEW / 2, y: VIEW / 2,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      size: 1.5 + Math.random() * 3,
      color: colors[i % colors.length],
      life: 1.2 + Math.random() * 0.8
    });
  }
}

function updateParticles(dt) {
  particles.forEach(function (p) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.985;
    p.vy *= 0.985;
    p.life -= dt;
  });
  particles = particles.filter(function (p) { return p.life > 0; });
}

function drawParticles() {
  particles.forEach(function (p) {
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function draw(now) {
  const g = geometry();
  ctx.save();
  // A move that changed nothing nudges the board a little in that direction
  if (state.bump && now < state.bump.until && !reducedMotion) {
    const push = Math.sin(Math.PI * (state.bump.until - now) / 160) * 5;
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[state.bump.dir];
    ctx.translate(d[0] * push, d[1] * push);
  }
  drawSpace(now);
  drawSlots(g);
  drawTiles(g, now);
  drawHint(now);
  drawParticles();
  drawToast(now);
  ctx.restore();
}

let lastFrameTime = performance.now();

function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  updateParticles(dt);
  draw(now);
  updateHud();
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   10. INPUT
   ========================================================= */

const KEY_DIRS = {
  arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right'
};

// Swipes: remember where the finger went down, decide on the way up
let swipeStart = null;

canvas.addEventListener('pointerdown', function (event) {
  if (event.button > 0) return;
  canvas.focus({ preventScroll: true });
  swipeStart = { x: event.clientX, y: event.clientY };
  try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* not supported */ }
});

canvas.addEventListener('pointerup', function (event) {
  if (!swipeStart) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;   // too short: a tap, not a swipe
  if (Math.abs(dx) > Math.abs(dy)) playMove(dx > 0 ? 'right' : 'left');
  else playMove(dy > 0 ? 'down' : 'up');
});

canvas.addEventListener('pointercancel', function () { swipeStart = null; });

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
  if (key === 'r' && ['playing', 'over', 'result'].includes(state.phase)) {
    restart();
    return;
  }
  if (state.phase !== 'playing') return;

  if (KEY_DIRS[key]) {
    event.preventDefault();
    playMove(KEY_DIRS[key]);
  } else if (key === 'u') {
    undo();
  } else if (key === 'h') {
    showHint();
  }
});

document.addEventListener('visibilitychange', function () {
  if (document.hidden && state.phase === 'playing') togglePause();
});

window.addEventListener('resize', fitBoard);

/* =========================================================
   11. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const levelsOverlay = document.getElementById('levels');
const introOverlay = document.getElementById('intro');
const pauseOverlay = document.getElementById('pause');
const resultOverlay = document.getElementById('result');
const soundButton = document.getElementById('sound-btn');

function hideAllOverlays() {
  [menuOverlay, levelsOverlay, introOverlay, pauseOverlay, resultOverlay].forEach(function (overlay) {
    overlay.hidden = true;
  });
}

function formatTime(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function setText(id, text) {
  const element = document.getElementById(id);
  if (element.textContent !== text) element.textContent = text;
}

function setDisabled(id, disabled) {
  const element = document.getElementById(id);
  if (element.disabled !== disabled) element.disabled = disabled;
}

function updateLabels() {
  if (state.mode === 'endless') {
    setText('level-number', 'Endless');
    setText('level-title', 'Open Space');
  } else {
    setText('level-number', 'Level ' + (state.levelIndex + 1) + ' of ' + LEVELS.length);
    setText('level-title', currentLevel().name);
  }
  setText('goal-label', state.mode === 'endless' ? 'Best' : 'Goal');
  setText('moves-label', state.moveLimit ? 'Fuel' : 'Moves');
  setText('levels-btn', state.mode === 'endless' ? 'Menu' : 'Levels');
}

function updateHud() {
  setText('score', String(state.score));
  setText('goal', state.mode === 'endless' ? String(Math.max(state.progress.endlessBest, state.score)) : String(state.goal));
  const fuel = state.moveLimit ? state.moveLimit - state.moves : 0;
  setText('moves', String(state.moveLimit ? fuel : state.moves));
  document.getElementById('moves-counter').classList.toggle('warning', state.moveLimit > 0 && fuel <= 15);
  setText('timer', formatTime(Math.floor(elapsedMs() / 1000)));
  const playing = state.phase === 'playing';
  setDisabled('undo-btn', !(playing && state.undoStack.length > 0));
  setDisabled('hint-btn', !playing);
  setDisabled('pause-btn', !['playing', 'paused'].includes(state.phase));
  setDisabled('restart-btn', !['playing', 'paused', 'over', 'result'].includes(state.phase));
  setText('pause-btn', state.phase === 'paused' ? 'Resume' : 'Pause');
}

function totalStars() {
  return Object.keys(state.progress.levels).reduce(function (sum, key) {
    return sum + (state.progress.levels[key].stars || 0);
  }, 0);
}

function leaveCurrentScreen() {
  clearTimeout(resultTimer);
  stopClock();
  hideAllOverlays();
}

function openMenu() {
  if (state.phase === 'playing' || state.phase === 'paused') saveProgress();
  leaveCurrentScreen();
  state.phase = 'menu';
  setText('total-stars', totalStars() + ' / ' + LEVELS.length * 3 + ' stars');
  const best = state.progress.endlessBest;
  setText('endless-best', best ? 'Endless best: ' + best + ' (tile ' + state.progress.endlessTile + ')' : '');
  const continueButton = document.getElementById('continue-btn');
  continueButton.hidden = !state.saved;
  if (state.saved) {
    setText('continue-btn', 'Continue ' + (state.saved.mode === 'endless' ? 'Endless' : 'Level ' + (state.saved.levelIndex + 1)));
  }
  menuOverlay.hidden = false;
  (state.saved ? continueButton : document.getElementById('play-btn')).focus({ preventScroll: true });
}

function openLevels() {
  if (state.phase === 'playing' || state.phase === 'paused') saveProgress();
  leaveCurrentScreen();
  state.phase = 'levels';
  renderLevelGrid();
  levelsOverlay.hidden = false;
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
    tile.innerHTML = '<span class="num">' + level.goal + '</span>' +
      '<span class="name">' + (index + 1) + '. ' + level.name + '</span>' +
      (locked ? LOCK_SVG : '<span class="tile-stars">' + stars + '</span>');
    tile.setAttribute('aria-label', 'Level ' + (index + 1) + ', ' + level.name + ', make ' + level.goal +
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
    ['Make', level.goal + ' (' + TILE_NAMES[level.goal] + ')'],
    ['Par time', formatTime(level.parSeconds)]
  ];
  if (level.rocks) items.push(['Asteroids', String(level.rocks.length)]);
  if (level.moveLimit) items.push(['Fuel', level.moveLimit + ' moves']);
  const record = state.progress.levels[String(index + 1)];
  if (record && record.best) items.push(['Best', record.best + ' pts · ' + '★'.repeat(record.stars)]);
  items.forEach(function (item) {
    const li = document.createElement('li');
    li.innerHTML = item[0] + ': <b></b>';
    li.querySelector('b').textContent = item[1];
    facts.appendChild(li);
  });
  introOverlay.hidden = false;
  document.getElementById('intro-start').focus({ preventScroll: true });
  playSound('click');
}

function beginLevel() {
  if (state.phase !== 'intro') return;
  playSound('click');
  enterPlay();
}

// Pick up a saved game from the last visit
function continueGame() {
  const saved = state.saved;
  if (!saved) return;
  leaveCurrentScreen();
  if (saved.mode === 'endless') {
    setupEndless();
  } else {
    setupLevel(saved.levelIndex);
  }
  setBoardFromValues(saved.values);
  state.score = saved.score;
  state.moves = saved.moves;
  state.helpUsed = saved.helpUsed;
  state.goalReached = saved.goalReached;
  state.elapsedBefore = saved.elapsedMs;
  state.clockStarted = saved.moves > 0;
  playSound('click');
  enterPlay();
}

const RESULT_TITLES = {
  win: 'Goal Reached!',
  stuck: 'Out of Space',
  fuel: 'Out of Fuel'
};

function showResult() {
  resultTimer = null;
  const result = state.lastResult;
  if (!result) return;
  state.phase = 'result';
  hideAllOverlays();
  const endless = state.mode === 'endless';
  const won = result.outcome === 'win';
  const isLast = state.levelIndex === LEVELS.length - 1;

  let title = RESULT_TITLES[result.outcome];
  if (endless) title = 'Game Over';
  else if (won && isLast) title = 'Supernova!';
  setText('result-title', title);

  const starBox = document.getElementById('result-stars');
  starBox.hidden = endless;
  starBox.setAttribute('aria-label', result.stars + ' of 3 stars');
  starBox.querySelectorAll('.star').forEach(function (star, i) {
    star.classList.remove('on');
    void star.offsetWidth;   // restart the CSS animation
    if (i < result.stars) star.classList.add('on');
  });
  setText('result-score', String(result.score));
  document.getElementById('new-best').hidden = !result.newBest;

  let text;
  if (endless) {
    text = 'Biggest tile: ' + result.top + ' (' + (TILE_NAMES[result.top] || 'Beyond!') + ') · ' + result.moves + ' moves · ' + formatTime(result.seconds);
  } else if (won) {
    const parts = ['Made ' + state.goal + ' in ' + result.moves + ' moves · ' + formatTime(result.seconds)];
    parts.push(state.helpUsed ? 'used Undo or Hint' : '★ no help');
    parts.push(result.seconds <= currentLevel().parSeconds ? '★ beat the par time' : 'par time ' + formatTime(currentLevel().parSeconds));
    text = parts.join(' · ');
  } else if (result.outcome === 'fuel') {
    text = 'The fuel ran out after ' + state.moveLimit + ' moves. Biggest tile: ' + result.top + '.';
  } else {
    text = 'The board is full and no tiles can merge. Biggest tile: ' + result.top + '.';
  }
  setText('result-text', text);

  const nextButton = document.getElementById('next-btn');
  nextButton.hidden = endless || !won || isLast;
  setText('retry-btn', endless ? 'New game' : 'Retry');
  document.getElementById('result-levels').hidden = endless;
  resultOverlay.hidden = false;
  (nextButton.hidden ? document.getElementById('retry-btn') : nextButton).focus({ preventScroll: true });
  for (let i = 0; i < result.stars; i++) {
    setTimeout(function () { playSound('star'); }, reducedMotion ? 0 : 250 * i + 150);
  }
}

function goBack() {
  if (state.mode === 'endless' && ['playing', 'paused', 'over', 'result'].includes(state.phase)) { openMenu(); return; }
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

// --- Saving (localStorage keeps progress between visits) ---

// The game in progress, as plain numbers, so it can be continued later
function currentGameSnapshot() {
  if (!['playing', 'paused'].includes(state.phase) || state.moves === 0) return state.saved;
  return {
    mode: state.mode,
    levelIndex: state.levelIndex,
    values: boardValues(),
    score: state.score,
    moves: state.moves,
    helpUsed: state.helpUsed,
    goalReached: state.goalReached,
    elapsedMs: Math.round(elapsedMs())
  };
}

function saveProgress() {
  state.saved = currentGameSnapshot();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1,
      unlocked: state.progress.unlocked,
      levels: state.progress.levels,
      endlessBest: state.progress.endlessBest,
      endlessTile: state.progress.endlessTile,
      soundOn: state.soundOn,
      lastLevel: state.levelIndex + 1,
      current: state.saved
    }));
  } catch (error) { /* storage blocked: fine */ }
}

// A saved game is used only if it makes sense for its board
function validSavedGame(game) {
  if (!game || typeof game !== 'object' || !Array.isArray(game.values)) return null;
  const level = game.mode === 'endless' ? { size: 4, rocks: [] } : LEVELS[game.levelIndex];
  if (!level || (game.mode !== 'endless' && game.mode !== 'levels')) return null;
  if (game.values.length !== level.size * level.size) return null;
  const rocks = level.rocks || [];
  const ok = game.values.every(function (v, i) {
    if (rocks.includes(i)) return v === ROCK;
    return v === 0 || (Number.isInteger(v) && v >= 2 && (v & (v - 1)) === 0);
  });
  if (!ok || !Number.isInteger(game.moves) || game.moves < 1) return null;
  return {
    mode: game.mode,
    levelIndex: game.mode === 'endless' ? 0 : game.levelIndex,
    values: game.values,
    score: Math.max(0, Number(game.score) || 0),
    moves: game.moves,
    helpUsed: game.helpUsed === true,
    goalReached: game.goalReached === true,
    elapsedMs: Math.max(0, Number(game.elapsedMs) || 0)
  };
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
    state.progress.endlessBest = Math.max(0, Number(saved.endlessBest) || 0);
    state.progress.endlessTile = Math.max(0, Number(saved.endlessTile) || 0);
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
    if (Number.isInteger(saved.lastLevel)) {
      state.levelIndex = Math.max(0, Math.min(state.progress.unlocked - 1, saved.lastLevel - 1));
    }
    const game = validSavedGame(saved.current);
    state.saved = game && (game.mode === 'endless' || game.levelIndex < state.progress.unlocked) ? game : null;
  } catch (error) { /* start fresh */ }
}

document.getElementById('play-btn').addEventListener('click', openLevels);
document.getElementById('endless-btn').addEventListener('click', function () { playSound('click'); startEndless(); });
document.getElementById('continue-btn').addEventListener('click', continueGame);
document.getElementById('levels-back').addEventListener('click', openMenu);
document.getElementById('intro-start').addEventListener('click', beginLevel);
document.getElementById('intro-back').addEventListener('click', openLevels);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('pause-quit').addEventListener('click', function () { if (state.mode === 'endless') openMenu(); else openLevels(); });
document.getElementById('next-btn').addEventListener('click', function () { openIntro(state.levelIndex + 1); });
document.getElementById('retry-btn').addEventListener('click', restart);
document.getElementById('result-levels').addEventListener('click', openLevels);
document.getElementById('result-menu').addEventListener('click', openMenu);
document.getElementById('undo-btn').addEventListener('click', undo);
document.getElementById('hint-btn').addEventListener('click', showHint);
document.getElementById('restart-btn').addEventListener('click', restart);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('levels-btn').addEventListener('click', function () { if (state.mode === 'endless') openMenu(); else openLevels(); });
soundButton.addEventListener('click', toggleSound);

/* =========================================================
   12. START-UP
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
