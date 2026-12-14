/* =========================================================
   WORD SEARCH: Game 13 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas compared with the earlier games:
     - DIRECTION VECTORS: the 8 directions as [dRow, dCol] pairs,
       so one loop can read a word any way it runs
     - A PUZZLE GENERATOR: place words with backtracking-style
       retries, prefer overlaps, fill the gaps, then CHECK that
       every word appears exactly once
     - A SEEDED RANDOM NUMBER GENERATOR (mulberry32): the same
       seed always makes the same puzzle, so everyone gets the
       same Daily puzzle
     - SNAPPING a drag to the nearest of 8 directions (Math.atan2)
     - Selecting by DRAG, by TWO TAPS, or with the KEYBOARD
     - A word list in the DOM next to a canvas grid

   How this file is organised:
     1. Constants      (levels, word pools, colours, timings)
     2. Game state
     3. Random numbers (seeded)
     4. The puzzle generator
     5. Game rules     (selecting, checking, hints, stars)
     6. Timer
     7. Sound effects
     8. Drawing
     9. Input
    10. User interface (screens, HUD, word list, saving)
    11. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

// The 8 directions as [dRow, dCol]. Rows grow DOWN the screen.
const RIGHT = [0, 1], DOWN = [1, 0], DOWN_RIGHT = [1, 1], UP_RIGHT = [-1, 1];
const LEFT = [0, -1], UP = [-1, 0], UP_LEFT = [-1, -1], DOWN_LEFT = [1, -1];
const EASY_DIRS = [RIGHT, DOWN];
const DIAGONAL_DIRS = [RIGHT, DOWN, DOWN_RIGHT, UP_RIGHT];
const BACKWARD_DIRS = [RIGHT, DOWN, DOWN_RIGHT, UP_RIGHT, LEFT];
const ALL_DIRS = [RIGHT, DOWN, DOWN_RIGHT, UP_RIGHT, LEFT, UP, UP_LEFT, DOWN_LEFT];

// Every level: grid size, how many words, which directions, and a word pool.
// A new set of words is drawn from the pool every time you play.
const LEVELS = [
  { name: 'Garden Gate', size: 8, count: 5, dirs: EASY_DIRS, parSeconds: 60,
    pool: ['ROSE', 'TULIP', 'SEED', 'ROOT', 'LEAF', 'STEM', 'SOIL', 'DAISY', 'LILY', 'MOSS', 'HERB', 'VINE'],
    intro: 'Find the hidden words. Drag across a word from its first letter to its last. Here they only run → across and ↓ down.' },
  { name: 'Fruit Orchard', size: 9, count: 6, dirs: EASY_DIRS, parSeconds: 80,
    pool: ['APPLE', 'PEAR', 'PLUM', 'CHERRY', 'MANGO', 'PEACH', 'LEMON', 'GRAPE', 'FIG', 'KIWI', 'GUAVA', 'BANANA'],
    intro: 'A bigger orchard. Tip: look for an unusual letter in a word, like the Y in CHERRY, then check around it.' },
  { name: 'Birdwatching', size: 10, count: 7, dirs: DIAGONAL_DIRS, parSeconds: 110,
    pool: ['ROBIN', 'OWL', 'EAGLE', 'HERON', 'FINCH', 'CROW', 'SPARROW', 'PARROT', 'SWAN', 'WREN', 'MAGPIE', 'PIGEON', 'HAWK'],
    intro: 'Now words can also run diagonally: ↘ and ↗.' },
  { name: 'Pond Life', size: 10, count: 8, dirs: DIAGONAL_DIRS, parSeconds: 130,
    pool: ['FROG', 'NEWT', 'DUCK', 'REED', 'TADPOLE', 'SNAIL', 'CARP', 'MINNOW', 'BEETLE', 'ALGAE', 'TURTLE', 'LILYPAD', 'OTTER'],
    intro: 'Eight creatures live in this pond, across, down and diagonally.' },
  { name: 'Weather Station', size: 11, count: 8, dirs: BACKWARD_DIRS, parSeconds: 160,
    pool: ['RAIN', 'SNOW', 'CLOUD', 'STORM', 'WIND', 'FROST', 'THUNDER', 'SUNNY', 'FOG', 'HAIL', 'BREEZE', 'MIST', 'RAINBOW'],
    intro: 'Watch out: some words now run BACKWARDS, from right to left ←.' },
  { name: 'Insect Hotel', size: 11, count: 9, dirs: ALL_DIRS, parSeconds: 200,
    pool: ['ANT', 'BEE', 'MOTH', 'WASP', 'LADYBIRD', 'CRICKET', 'CICADA', 'MANTIS', 'FIREFLY', 'TERMITE', 'APHID', 'HORNET', 'BEETLE'],
    intro: 'Words can run in all 8 directions: forwards, backwards, up, down and every diagonal.' },
  { name: 'Forest Trail', size: 12, count: 10, dirs: ALL_DIRS, parSeconds: 240,
    pool: ['OAK', 'PINE', 'MAPLE', 'BIRCH', 'FERN', 'ACORN', 'BADGER', 'FOX', 'DEER', 'MUSHROOM', 'SQUIRREL', 'CEDAR', 'WILLOW', 'HEDGEHOG'],
    intro: 'A long walk through the woods: ten words, all directions.' },
  { name: 'Secret Seeds', size: 12, count: 9, dirs: ALL_DIRS, parSeconds: 270, secret: true,
    pool: ['SUNFLOWER', 'PUMPKIN', 'CARROT', 'BEAN', 'ONION', 'POTATO', 'TOMATO', 'PEPPER', 'CORN', 'RADISH', 'SPINACH', 'GARLIC', 'CABBAGE'],
    intro: 'The seed packets are torn! The list only shows each word\'s FIRST LETTER and length. They are all vegetables.' },
  { name: 'Speed Picking', size: 12, count: 10, dirs: ALL_DIRS, parSeconds: 180, timeLimit: 240,
    pool: ['BASIL', 'MINT', 'THYME', 'SAGE', 'PARSLEY', 'ROSEMARY', 'DILL', 'CHIVES', 'OREGANO', 'FENNEL', 'LAVENDER', 'CORIANDER'],
    intro: 'Pick all ten herbs in 4 minutes before the rain comes!' },
  { name: 'Grand Greenhouse', size: 14, count: 14, dirs: ALL_DIRS, parSeconds: 420,
    pool: ['ORCHID', 'CACTUS', 'BAMBOO', 'PALM', 'IVY', 'BEGONIA', 'ALOE', 'BONSAI', 'JASMINE', 'LOTUS', 'PEONY', 'IRIS', 'POPPY', 'MARIGOLD', 'VIOLET', 'DAHLIA', 'CAMELLIA', 'HIBISCUS'],
    intro: 'The biggest notebook page: 14 plants hidden in a 14 × 14 grid, in every direction.' }
];

// The Daily puzzle mixes every pool
const DAILY = { size: 12, count: 10, dirs: ALL_DIRS };

// Letters used to fill the gaps: common letters appear more often, like in real words
const FILL_LETTERS = 'AAAAABBCCDDEEEEEEFFGGHHIIIIIJKLLLMMNNNNOOOOOPPQRRRRSSSSTTTTTUUUVWWXYYZ';

// Watercolour marker colours for found words: [fill, edge]
const MARKERS = [
  ['rgba(255, 196, 87, 0.5)', '#d98e04'],
  ['rgba(126, 211, 151, 0.5)', '#2f8a4e'],
  ['rgba(124, 182, 255, 0.5)', '#2f6fc4'],
  ['rgba(255, 140, 160, 0.5)', '#c93f5c'],
  ['rgba(186, 150, 255, 0.5)', '#6d45c9'],
  ['rgba(112, 214, 214, 0.5)', '#1f8a8a'],
  ['rgba(255, 166, 110, 0.5)', '#c9601b']
];

const MISSED_MARKER = ['rgba(150, 140, 130, 0.35)', '#7a6f66'];   // words you didn't find in time

const TIMING = {
  wrongMs: 450,       // a wrong selection fades out
  hintMs: 3000,       // a hint ring glows this long
  resultMs: 1100
};

const STORAGE_KEY = 'retroverse:word-search';

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

/* =========================================================
   2. GAME STATE
   ========================================================= */

const state = {
  // 'menu' | 'levels' | 'intro' | 'playing' | 'paused' | 'over' | 'result'
  phase: 'menu',
  mode: 'levels',          // 'levels' or 'daily'
  levelIndex: 0,

  size: 8,
  grid: [],                // grid[row * size + col] is a letter
  words: [],               // [{ word, row, col, dir, found, color }]
  secret: false,
  timeLimit: 0,
  parSeconds: 60,

  anchor: null,            // first cell of the selection: { r, c }
  end: null,               // the cell the selection reaches now
  dragging: false,
  cursor: { r: 0, c: 0 },  // keyboard cursor
  showCursor: false,
  wrong: null,             // { from, to, until }: a selection that was not a word
  hint: null,              // { r, c, until }
  hintsUsed: 0,

  clockRunning: false,
  startTime: 0,
  elapsedBefore: 0,

  lastResult: null,
  soundOn: true,
  progress: { unlocked: 1, levels: {}, daily: {} }   // daily: { "2026-12-14": bestSeconds }
};

let particles = [];
let resultTimer = null;

const VIEW = 600;
const view = { scale: 1 };

/* =========================================================
   3. RANDOM NUMBERS (SEEDED)
   ---------------------------------------------------------
   Math.random() gives different numbers every time. A SEEDED
   generator gives the SAME sequence for the same seed. That is
   how everyone gets the same Daily puzzle: the seed is the date.
   mulberry32 is a tiny, well-known generator: it mixes a 32-bit
   number with multiplications and shifts.
   ========================================================= */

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

// "2026-12-14" → a number, the same for everyone on that day
function seedFromText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function todayText() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// Fisher–Yates shuffle (from Minesweeper), with a chosen random source
function shuffled(list, rng) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = copy[i]; copy[i] = copy[j]; copy[j] = t;
  }
  return copy;
}

/* =========================================================
   4. THE PUZZLE GENERATOR
   ========================================================= */

// Pick `count` words that fit, skipping any word hidden inside another
// (ANT inside MANTIS would be found twice).
function chooseWords(pool, count, size, rng) {
  const chosen = [];
  shuffled(pool, rng).forEach(function (word) {
    if (chosen.length >= count || word.length > size) return;
    const reversed = word.split('').reverse().join('');
    const clash = chosen.some(function (other) {
      return other.includes(word) || word.includes(other) || other.includes(reversed) || reversed.includes(other);
    });
    if (!clash) chosen.push(word);
  });
  return chosen;
}

// Can `word` go at (row, col) in direction `dir`? Returns how many letters it
// shares with words already there, or -1 if it does not fit.
function fitScore(grid, size, word, row, col, dir) {
  const endR = row + dir[0] * (word.length - 1);
  const endC = col + dir[1] * (word.length - 1);
  if (endR < 0 || endR >= size || endC < 0 || endC >= size) return -1;
  let shared = 0;
  for (let i = 0; i < word.length; i++) {
    const cell = grid[(row + dir[0] * i) * size + col + dir[1] * i];
    if (cell === word[i]) shared++;
    else if (cell !== '') return -1;
  }
  return shared === word.length ? -1 : shared;    // never hide a word completely inside another
}

// How many times does `word` appear in the grid, reading in all 8 directions?
function countWord(grid, size, word) {
  let count = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r * size + c] !== word[0]) continue;
      ALL_DIRS.forEach(function (dir) {
        for (let i = 1; i < word.length; i++) {
          const rr = r + dir[0] * i;
          const cc = c + dir[1] * i;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size || grid[rr * size + cc] !== word[i]) return;
        }
        count++;
      });
    }
  }
  return count;
}

// Build a puzzle: place the longest words first (they are hardest to fit),
// fill the gaps, and start again if anything goes wrong.
function generatePuzzle(size, wordList, dirs, rng) {
  const words = wordList.slice().sort(function (a, b) { return b.length - a.length; });
  for (let attempt = 0; attempt < 300; attempt++) {
    const grid = new Array(size * size).fill('');
    const placed = [];
    let failed = false;

    for (let w = 0; w < words.length && !failed; w++) {
      const word = words[w];
      const options = [];
      let bestShared = 0;
      dirs.forEach(function (dir) {
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            const shared = fitScore(grid, size, word, r, c, dir);
            if (shared < 0) continue;
            options.push({ row: r, col: c, dir: dir, shared: shared });
            if (shared > bestShared) bestShared = shared;
          }
        }
      });
      if (options.length === 0) { failed = true; break; }
      // Half the time, prefer a spot that crosses another word: denser, trickier puzzles
      const crossing = options.filter(function (o) { return o.shared === bestShared; });
      const pool = bestShared > 0 && rng() < 0.5 ? crossing : options;
      const spot = pool[Math.floor(rng() * pool.length)];
      for (let i = 0; i < word.length; i++) {
        grid[(spot.row + spot.dir[0] * i) * size + spot.col + spot.dir[1] * i] = word[i];
      }
      placed.push({ word: word, row: spot.row, col: spot.col, dir: spot.dir });
    }
    if (failed) continue;

    for (let i = 0; i < grid.length; i++) {
      if (grid[i] === '') grid[i] = FILL_LETTERS[Math.floor(rng() * FILL_LETTERS.length)];
    }
    // The random letters must not spell a second copy of any word
    if (placed.every(function (p) { return countWord(grid, size, p.word) === 1; })) {
      // Keep the list in the order of the pool's shuffle, not by length
      placed.sort(function (a, b) { return wordList.indexOf(a.word) - wordList.indexOf(b.word); });
      return { grid: grid, placed: placed };
    }
  }
  return null;
}

/* =========================================================
   5. GAME RULES
   ========================================================= */

function currentLevel() {
  return LEVELS[state.levelIndex];
}

function wordEnd(w) {
  return { r: w.row + w.dir[0] * (w.word.length - 1), c: w.col + w.dir[1] * (w.word.length - 1) };
}

function resetPuzzle(size, puzzle) {
  clearTimeout(resultTimer);
  state.size = size;
  state.grid = puzzle.grid;
  state.words = puzzle.placed.map(function (p) {
    return { word: p.word, row: p.row, col: p.col, dir: p.dir, found: false, missed: false, color: 0 };
  });
  state.anchor = null;
  state.end = null;
  state.dragging = false;
  state.cursor = { r: 0, c: 0 };
  state.wrong = null;
  state.hint = null;
  state.hintsUsed = 0;
  state.clockRunning = false;
  state.elapsedBefore = 0;
  state.lastResult = null;
  particles = [];
  renderWordList();
}

function setupLevel(index, rng) {
  const level = LEVELS[index];
  const random = rng || Math.random;
  state.mode = 'levels';
  state.levelIndex = index;
  state.secret = !!level.secret;
  state.timeLimit = level.timeLimit || 0;
  state.parSeconds = level.parSeconds;
  let puzzle = null;
  while (!puzzle) {
    const words = chooseWords(level.pool, level.count, level.size, random);
    puzzle = generatePuzzle(level.size, words, level.dirs, random);
  }
  resetPuzzle(level.size, puzzle);
  updateLabels();
}

// Every word from every level, without repeats
function allWords() {
  const set = new Set();
  LEVELS.forEach(function (level) { level.pool.forEach(function (w) { set.add(w); }); });
  return Array.from(set);
}

function setupDaily(dateText) {
  const rng = makeRandom(seedFromText('daily ' + dateText));
  state.mode = 'daily';
  state.dailyDate = dateText;
  state.secret = false;
  state.timeLimit = 0;
  state.parSeconds = 0;
  let puzzle = null;
  while (!puzzle) {
    const words = chooseWords(allWords(), DAILY.count, DAILY.size, rng);
    puzzle = generatePuzzle(DAILY.size, words, DAILY.dirs, rng);
  }
  resetPuzzle(DAILY.size, puzzle);
  updateLabels();
}

function enterPlay() {
  hideAllOverlays();
  state.phase = 'playing';
  startClock();
  saveProgress();
  canvas.focus({ preventScroll: true });
}

function startLevel(index, rng) {
  setupLevel(index, rng);
  enterPlay();
}

function startDaily() {
  setupDaily(todayText());
  enterPlay();
}

function restart() {
  playSound('click');
  if (state.mode === 'daily') startDaily(); else startLevel(state.levelIndex);
}

// The cells from a to b, if they lie on one straight line (across, down or diagonal)
function cellsBetween(a, b) {
  const dr = b.r - a.r;
  const dc = b.c - a.c;
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  const cells = [];
  for (let i = 0; i <= steps; i++) {
    cells.push({ r: a.r + Math.sign(dr) * i, c: a.c + Math.sign(dc) * i });
  }
  return cells;
}

// Check a selection from a to b. Selecting a word backwards counts too.
// Returns the word found, or null.
function trySelection(a, b) {
  if (state.phase !== 'playing') return null;
  const cells = cellsBetween(a, b);
  if (!cells || cells.length < 2) return null;
  const match = state.words.find(function (w) {
    if (w.found) return false;
    const start = { r: w.row, c: w.col };
    const end = wordEnd(w);
    const same = function (p, q) { return p.r === q.r && p.c === q.c; };
    return (same(a, start) && same(b, end)) || (same(a, end) && same(b, start));
  });
  if (!match) {
    state.wrong = { from: a, to: b, until: performance.now() + TIMING.wrongMs };
    playSound('wrong');
    return null;
  }
  match.found = true;
  match.color = state.words.filter(function (w) { return w.found; }).length - 1;
  state.hint = null;
  markWordInList(match);
  playSound('found', state.words.filter(function (w) { return w.found; }).length);
  spawnLeaves(8, cellCenter(geometry(), (a.r + b.r) / 2, (a.c + b.c) / 2));
  if (state.words.every(function (w) { return w.found; })) puzzleComplete();
  else saveProgress();
  return match.word;
}

// Hint: a ring around the first letter of a word you haven't found. Costs a star.
function showHint() {
  if (state.phase !== 'playing') return null;
  const left = state.words.filter(function (w) { return !w.found; });
  if (!left.length) return null;
  const target = left[0];        // always the same word until it is found, so repeated hints help
  state.hint = { r: target.row, c: target.col, until: performance.now() + TIMING.hintMs };
  state.hintsUsed++;
  playSound('hint');
  return target.word;
}

// Stars: 1 for finishing, +1 without hints, +1 within the par time
function starsFor(hintsUsed, seconds, parSeconds) {
  return 1 + (hintsUsed === 0 ? 1 : 0) + (seconds <= parSeconds ? 1 : 0);
}

// Score: 100 per word and 10 per letter, plus 2 points for every second under par. Hints halve it.
function computeScore(words, seconds, parSeconds, hintsUsed) {
  const letters = words.reduce(function (sum, w) { return sum + w.word.length; }, 0);
  const score = words.length * 100 + letters * 10 + Math.max(0, parSeconds - seconds) * 2;
  return hintsUsed ? Math.round(score / 2) : score;
}

function puzzleComplete() {
  stopClock();
  state.phase = 'over';
  state.anchor = null;
  state.end = null;
  const seconds = Math.floor(elapsedMs() / 1000);
  if (state.mode === 'daily') {
    const previous = state.progress.daily[state.dailyDate];
    const newBest = !previous || seconds < previous;
    if (newBest) state.progress.daily[state.dailyDate] = seconds;
    state.lastResult = { outcome: 'win', stars: 0, score: 0, seconds: seconds, newBest: newBest };
  } else {
    const stars = starsFor(state.hintsUsed, seconds, state.parSeconds);
    const score = computeScore(state.words, seconds, state.parSeconds, state.hintsUsed);
    const newBest = recordResult(state.levelIndex, stars, score);
    state.lastResult = { outcome: 'win', stars: stars, score: score, seconds: seconds, newBest: newBest };
  }
  saveProgress();
  spawnLeaves(60, null);
  playSound('win');
  resultTimer = setTimeout(showResult, reducedMotion ? 400 : TIMING.resultMs);
}

function timeUp() {
  stopClock();
  state.phase = 'over';
  state.anchor = null;
  state.end = null;
  const found = state.words.filter(function (w) { return w.found; }).length;
  state.lastResult = { outcome: 'time', stars: 0, score: 0, seconds: state.timeLimit, newBest: false, found: found };
  playSound('timeup');
  resultTimer = setTimeout(showResult, reducedMotion ? 400 : TIMING.resultMs);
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
    state.anchor = null;
    state.end = null;
    state.dragging = false;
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
}

/* =========================================================
   6. TIMER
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
   7. SOUND EFFECTS (made with the Web Audio API, no files)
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

// A pentatonic scale: each word found plays the next note, so a puzzle "plays a tune"
const SCALE = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

const SOUNDS = {
  tick: function () { tone(1200, 0, 0.025, 'square', 0.015); },
  found: function (n) {
    const f = SCALE[((n || 1) - 1) % SCALE.length];
    tone(f, 0, 0.25, 'triangle', 0.1);
    tone(f * 2, 0.05, 0.2, 'sine', 0.03);
  },
  wrong: function () { tone(220, 0, 0.12, 'sawtooth', 0.04, 180); },
  hint: function () { tone(988, 0, 0.1, 'sine', 0.06); tone(1319, 0.08, 0.15, 'sine', 0.05); },
  win: function () { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, i * 0.12, 0.5, 'triangle', 0.08); }); },
  timeup: function () { tone(392, 0, 0.3, 'triangle', 0.08, 300); tone(262, 0.25, 0.5, 'triangle', 0.08, 200); },
  star: function () { tone(1318.5, 0, 0.35, 'sine', 0.07); tone(1975.5, 0.02, 0.25, 'sine', 0.03); },
  click: function () { tone(900, 0, 0.04, 'square', 0.03); }
};

function playSound(name, arg) {
  if (!state.soundOn) return;
  try { SOUNDS[name](arg); } catch (error) { /* sound is optional */ }
}

/* =========================================================
   8. DRAWING
   ========================================================= */

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const boardWrap = document.getElementById('board-wrap');

// Little paper fibres, made once
const FIBRES = [];
for (let i = 0; i < 160; i++) {
  FIBRES.push({ x: Math.random() * VIEW, y: Math.random() * VIEW, len: 3 + Math.random() * 7, angle: Math.random() * Math.PI });
}

function fitBoard() {
  const pageWidth = document.documentElement.clientWidth;
  const wide = pageWidth >= 860;
  const availableWidth = wide ? Math.min(pageWidth - 300, 600) : Math.min(pageWidth - 24, 600);
  const availableHeight = Math.max(260, window.innerHeight - (wide ? 200 : 250));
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
  const pad = 18;
  const cell = (VIEW - pad * 2) / state.size;
  return { pad: pad, cell: cell };
}

function cellCenter(g, r, c) {
  return { x: g.pad + (c + 0.5) * g.cell, y: g.pad + (r + 0.5) * g.cell };
}

function drawPaper() {
  const bg = ctx.createLinearGradient(0, 0, VIEW, VIEW);
  bg.addColorStop(0, '#fbf4e2');
  bg.addColorStop(1, '#f1e4c6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW, VIEW);
  ctx.strokeStyle = 'rgba(140, 110, 60, 0.12)';
  ctx.lineWidth = 1;
  FIBRES.forEach(function (f) {
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x + Math.cos(f.angle) * f.len, f.y + Math.sin(f.angle) * f.len);
    ctx.stroke();
  });
  // Faint blue grid, like squared notebook paper
  const g = geometry();
  ctx.strokeStyle = 'rgba(80, 130, 190, 0.13)';
  for (let i = 0; i <= state.size; i++) {
    const p = g.pad + i * g.cell;
    ctx.beginPath(); ctx.moveTo(g.pad, p); ctx.lineTo(VIEW - g.pad, p); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p, g.pad); ctx.lineTo(p, VIEW - g.pad); ctx.stroke();
  }
}

// A rounded "capsule" from one cell to another, like a marker stroke
function drawCapsule(g, a, b, fill, edge, dashed) {
  const p = cellCenter(g, a.r, a.c);
  const q = cellCenter(g, b.r, b.c);
  const width = g.cell * 0.78;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = fill;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(q.x + (p.x === q.x && p.y === q.y ? 0.01 : 0), q.y);
  ctx.stroke();
  // The outline: a slightly wider stroke "behind" would hide the fill, so we draw two thin lines
  const angle = Math.atan2(q.y - p.y, q.x - p.x);
  const nx = -Math.sin(angle) * width / 2;
  const ny = Math.cos(angle) * width / 2;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  if (dashed) ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(p.x + nx, p.y + ny);
  ctx.lineTo(q.x + nx, q.y + ny);
  ctx.arc(q.x, q.y, width / 2, angle + Math.PI / 2, angle - Math.PI / 2, true);
  ctx.lineTo(p.x - nx, p.y - ny);
  ctx.arc(p.x, p.y, width / 2, angle - Math.PI / 2, angle + Math.PI / 2, true);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawFound(g) {
  state.words.forEach(function (w) {
    if (!w.found && !w.missed) return;
    const m = w.missed ? MISSED_MARKER : MARKERS[w.color % MARKERS.length];
    drawCapsule(g, { r: w.row, c: w.col }, wordEnd(w), m[0], m[1], w.missed);
  });
}

function drawSelection(g, now) {
  if (state.wrong) {
    if (now > state.wrong.until) state.wrong = null;
    else {
      const alpha = (state.wrong.until - now) / TIMING.wrongMs;
      drawCapsule(g, state.wrong.from, state.wrong.to, 'rgba(230, 80, 80, ' + (0.35 * alpha).toFixed(3) + ')', 'rgba(190, 40, 40, ' + alpha.toFixed(3) + ')', false);
    }
  }
  if (state.anchor) {
    const end = state.end || state.anchor;
    drawCapsule(g, state.anchor, end, 'rgba(255, 236, 120, 0.55)', '#8a6d1d', true);
  }
}

const LETTER_FONT = '"Courier New", Courier, "Liberation Mono", "DejaVu Sans Mono", monospace';

function drawLetters(g) {
  ctx.fillStyle = '#3b2f2a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 ' + Math.round(g.cell * 0.56) + 'px ' + LETTER_FONT;
  for (let r = 0; r < state.size; r++) {
    for (let c = 0; c < state.size; c++) {
      const p = cellCenter(g, r, c);
      ctx.fillText(state.grid[r * state.size + c], p.x, p.y + 1);
    }
  }
}

function drawCursorAndHint(g, now) {
  if (state.showCursor && state.phase === 'playing') {
    const x = g.pad + state.cursor.c * g.cell;
    const y = g.pad + state.cursor.r * g.cell;
    ctx.strokeStyle = '#2f6fc4';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 3, y + 3, g.cell - 6, g.cell - 6);
  }
  if (state.hint) {
    if (now > state.hint.until) { state.hint = null; return; }
    const p = cellCenter(g, state.hint.r, state.hint.c);
    const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(now / 130);
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 142, 4, ' + (0.5 + 0.5 * pulse).toFixed(3) + ')';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#ffc457';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(p.x, p.y, g.cell * (0.48 + pulse * 0.1), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// --- Falling leaves ---

const LEAF_COLORS = ['#6aa84f', '#93c47d', '#e69138', '#f1c232', '#cc4125'];

function spawnLeaves(count, at) {
  if (reducedMotion) return;
  for (let i = 0; i < count; i++) {
    particles.push({
      x: at ? at.x : Math.random() * VIEW,
      y: at ? at.y : -20 - Math.random() * 200,
      vx: (Math.random() - 0.5) * (at ? 160 : 40),
      vy: at ? -60 - Math.random() * 80 : 40 + Math.random() * 60,
      angle: Math.random() * 6.28,
      spin: (Math.random() - 0.5) * 4,
      sway: Math.random() * 6.28,
      size: at ? 5 + Math.random() * 4 : 7 + Math.random() * 6,
      color: LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)],
      life: at ? 1.1 : 5
    });
  }
}

function updateParticles(dt) {
  particles.forEach(function (p) {
    p.vy += 60 * dt;
    p.sway += dt * 3;
    p.x += (p.vx + Math.sin(p.sway) * 30) * dt;
    p.y += p.vy * dt;
    p.angle += p.spin * dt;
    p.life -= dt;
  });
  particles = particles.filter(function (p) { return p.life > 0 && p.y < VIEW + 30; });
}

function drawParticles() {
  particles.forEach(function (p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-p.size, 0);
    ctx.lineTo(p.size, 0);
    ctx.stroke();
    ctx.restore();
  });
}

function draw(now) {
  if (!state.grid.length) return;
  const g = geometry();
  drawPaper();
  drawFound(g);
  drawSelection(g, now);
  drawLetters(g);
  drawCursorAndHint(g, now);
  drawParticles();
}

let lastFrameTime = performance.now();

function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  if (state.phase === 'playing' && state.timeLimit && elapsedMs() >= state.timeLimit * 1000) timeUp();
  updateParticles(dt);
  draw(now);
  updateHud();
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   9. INPUT
   Three ways to select a word, all ending in trySelection():
     - drag from the first letter to the last
     - tap the first letter, then tap the last
     - keyboard: move, Space on the first letter, move, Space again
   ========================================================= */

function cellAtPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const g = geometry();
  const x = (event.clientX - rect.left) / rect.width * VIEW;
  const y = (event.clientY - rect.top) / rect.height * VIEW;
  const c = Math.floor((x - g.pad) / g.cell);
  const r = Math.floor((y - g.pad) / g.cell);
  return { r: Math.max(0, Math.min(state.size - 1, r)), c: Math.max(0, Math.min(state.size - 1, c)), x: x, y: y };
}

// While dragging, snap the end to the nearest of the 8 directions
function snapEnd(anchor, point) {
  const g = geometry();
  const start = cellCenter(g, anchor.r, anchor.c);
  const dx = point.x - start.x;
  const dy = point.y - start.y;
  const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);   // nearest 45°
  const stepC = Math.round(Math.cos(angle));
  const stepR = Math.round(Math.sin(angle));
  // How far along that direction? Use the longer of the two distances, in cells
  let steps = Math.round(Math.max(Math.abs(dx) * Math.abs(stepC), Math.abs(dy) * Math.abs(stepR)) / g.cell);
  // Stay inside the grid
  while (steps > 0) {
    const r = anchor.r + stepR * steps;
    const c = anchor.c + stepC * steps;
    if (r >= 0 && r < state.size && c >= 0 && c < state.size) break;
    steps--;
  }
  return { r: anchor.r + stepR * steps, c: anchor.c + stepC * steps };
}

let pointerPress = null;   // { cell, pointerId, startedWithAnchor }

canvas.addEventListener('pointerdown', function (event) {
  if (event.button > 0 || state.phase !== 'playing') return;
  canvas.focus({ preventScroll: true });
  const cell = cellAtPoint(event);
  state.showCursor = false;
  if (state.anchor && !state.dragging) {
    // Second tap of a two-tap selection: wait for pointerup
    pointerPress = { cell: cell, pointerId: event.pointerId, startedWithAnchor: true };
  } else {
    state.anchor = { r: cell.r, c: cell.c };
    state.end = { r: cell.r, c: cell.c };
    state.dragging = true;
    pointerPress = { cell: cell, pointerId: event.pointerId, startedWithAnchor: false };
    playSound('tick');
  }
  try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* not supported */ }
});

canvas.addEventListener('pointermove', function (event) {
  if (!state.dragging || !state.anchor || state.phase !== 'playing') return;
  const end = snapEnd(state.anchor, cellAtPoint(event));
  if (!state.end || end.r !== state.end.r || end.c !== state.end.c) {
    state.end = end;
    playSound('tick');
  }
});

canvas.addEventListener('pointerup', function (event) {
  if (!pointerPress || state.phase !== 'playing') { pointerPress = null; return; }
  const current = pointerPress;
  pointerPress = null;
  if (current.startedWithAnchor) {
    // Two-tap mode: the second tap ends the selection (it must be in a straight line)
    const end = snapEnd(state.anchor, cellAtPoint(event));
    finishSelection(state.anchor, end);
    return;
  }
  state.dragging = false;
  const end = state.end;
  if (!end || (end.r === state.anchor.r && end.c === state.anchor.c)) {
    // A tap, not a drag: keep the first letter marked and wait for the second tap
    return;
  }
  finishSelection(state.anchor, end);
});

canvas.addEventListener('pointercancel', function () {
  pointerPress = null;
  state.dragging = false;
  state.anchor = null;
  state.end = null;
});

function finishSelection(a, b) {
  state.anchor = null;
  state.end = null;
  state.dragging = false;
  if (a.r === b.r && a.c === b.c) return null;
  return trySelection(a, b);
}

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

const KEY_STEPS = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] };

document.addEventListener('keydown', function (event) {
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  if (key === 'm') { toggleSound(); return; }
  if (key === 'escape') {
    if (state.phase === 'playing' && state.anchor) { state.anchor = null; state.end = null; state.dragging = false; return; }
    goBack();
    return;
  }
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

  if (KEY_STEPS[key]) {
    event.preventDefault();
    state.showCursor = true;
    state.cursor = {
      r: Math.max(0, Math.min(state.size - 1, state.cursor.r + KEY_STEPS[key][0])),
      c: Math.max(0, Math.min(state.size - 1, state.cursor.c + KEY_STEPS[key][1]))
    };
    if (state.anchor) {
      // Keep the selection straight: follow the cursor only along a valid line
      if (cellsBetween(state.anchor, state.cursor)) state.end = { r: state.cursor.r, c: state.cursor.c };
    }
    playSound('tick');
  } else if ((key === ' ' || key === 'enter') && !isInteractiveElement(event.target)) {
    event.preventDefault();
    state.showCursor = true;
    if (!state.anchor) {
      state.anchor = { r: state.cursor.r, c: state.cursor.c };
      state.end = { r: state.cursor.r, c: state.cursor.c };
      playSound('tick');
    } else {
      finishSelection(state.anchor, state.end || state.anchor);
    }
  } else if (key === 'h') {
    showHint();
  }
});

document.addEventListener('visibilitychange', function () {
  if (document.hidden && state.phase === 'playing') togglePause();
});

window.addEventListener('resize', fitBoard);

/* =========================================================
   10. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const levelsOverlay = document.getElementById('levels');
const introOverlay = document.getElementById('intro');
const pauseOverlay = document.getElementById('pause');
const resultOverlay = document.getElementById('result');
const soundButton = document.getElementById('sound-btn');
const wordList = document.getElementById('word-list');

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

// How a word is shown in the list: the whole word, or (secret level) its first letter and blanks
function listLabel(w) {
  if (w.found || !state.secret) return w.word;
  return w.word[0] + ' ' + '_ '.repeat(w.word.length - 1).trim();
}

function renderWordList() {
  wordList.textContent = '';
  state.words.forEach(function (w, i) {
    const li = document.createElement('li');
    li.dataset.index = String(i);
    li.textContent = listLabel(w);
    if (state.secret) li.classList.add('secret');
    wordList.appendChild(li);
  });
}

function markWordInList(w) {
  const li = wordList.querySelector('[data-index="' + state.words.indexOf(w) + '"]');
  if (!li) return;
  li.textContent = w.word;
  li.classList.add(w.missed ? 'missed' : 'found');
  li.style.setProperty('--mark', (w.missed ? MISSED_MARKER : MARKERS[w.color % MARKERS.length])[0]);
}

function updateLabels() {
  if (state.mode === 'daily') {
    setText('level-number', 'Daily puzzle');
    setText('level-title', state.dailyDate);
  } else {
    setText('level-number', 'Level ' + (state.levelIndex + 1) + ' of ' + LEVELS.length);
    setText('level-title', currentLevel().name);
  }
  setText('time-label', state.timeLimit ? 'Left' : 'Time');
  setText('levels-btn', state.mode === 'daily' ? 'Menu' : 'Levels');
}

function updateHud() {
  const found = state.words.filter(function (w) { return w.found; }).length;
  setText('found', found + '/' + state.words.length);
  const seconds = Math.floor(elapsedMs() / 1000);
  const shown = state.timeLimit ? Math.max(0, state.timeLimit - seconds) : seconds;
  setText('timer', formatTime(shown));
  document.getElementById('time-counter').classList.toggle('warning', state.timeLimit > 0 && shown <= 30);
  setText('hints', String(state.hintsUsed));
  const playing = state.phase === 'playing';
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
  state.anchor = null;
  state.end = null;
  state.dragging = false;
  hideAllOverlays();
}

function openMenu() {
  leaveCurrentScreen();
  state.phase = 'menu';
  setText('total-stars', totalStars() + ' / ' + LEVELS.length * 3 + ' stars');
  const best = state.progress.daily[todayText()];
  setText('daily-best', best !== undefined ? 'Today\'s best: ' + formatTime(best) : 'A new puzzle every day');
  menuOverlay.hidden = false;
  document.getElementById('play-btn').focus({ preventScroll: true });
}

function openLevels() {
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
    tile.innerHTML = '<span class="num">' + (index + 1) + '</span>' +
      '<span class="name">' + level.name + '</span>' +
      (locked ? LOCK_SVG : '<span class="tile-stars">' + stars + '</span>');
    tile.setAttribute('aria-label', 'Level ' + (index + 1) + ', ' + level.name +
      (locked ? ', locked' : ', ' + record.stars + ' of 3 stars'));
    tile.addEventListener('click', function () { openIntro(index); });
    grid.appendChild(tile);
  });
}

const DIRECTION_NAMES = {};
DIRECTION_NAMES[EASY_DIRS.length] = '→ ↓';
DIRECTION_NAMES[DIAGONAL_DIRS.length] = '→ ↓ ↘ ↗';
DIRECTION_NAMES[BACKWARD_DIRS.length] = '→ ↓ ↘ ↗ ←';
DIRECTION_NAMES[ALL_DIRS.length] = 'all 8';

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
    ['Grid', level.size + ' × ' + level.size],
    ['Words', String(level.count)],
    ['Directions', DIRECTION_NAMES[level.dirs.length]],
    level.timeLimit ? ['Time limit', formatTime(level.timeLimit)] : ['Par time', formatTime(level.parSeconds)]
  ];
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

function showResult() {
  resultTimer = null;
  const result = state.lastResult;
  if (!result) return;
  state.phase = 'result';
  hideAllOverlays();
  const daily = state.mode === 'daily';
  const won = result.outcome === 'win';
  const isLast = state.levelIndex === LEVELS.length - 1;

  let title = won ? 'Page Complete!' : 'Time\'s Up!';
  if (daily && won) title = 'Daily Puzzle Solved!';
  if (!daily && won && isLast) title = 'Greenhouse Complete!';
  setText('result-title', title);

  const starBox = document.getElementById('result-stars');
  starBox.hidden = daily;
  starBox.setAttribute('aria-label', result.stars + ' of 3 stars');
  starBox.querySelectorAll('.star').forEach(function (star, i) {
    star.classList.remove('on');
    void star.offsetWidth;
    if (i < result.stars) star.classList.add('on');
  });
  document.getElementById('result-score-line').hidden = daily || !won;
  setText('result-score', String(result.score));
  document.getElementById('new-best').hidden = !result.newBest;

  let text;
  if (daily) {
    text = 'All ' + state.words.length + ' words in ' + formatTime(result.seconds) + '. Come back tomorrow for a new puzzle!';
  } else if (won) {
    text = 'All ' + state.words.length + ' words in ' + formatTime(result.seconds) +
      ' · ' + (state.hintsUsed ? state.hintsUsed + (state.hintsUsed === 1 ? ' hint' : ' hints') : '★ no hints') +
      ' · ' + (result.seconds <= state.parSeconds ? '★ beat the par time' : 'par time ' + formatTime(state.parSeconds));
  } else {
    text = 'You found ' + result.found + ' of ' + state.words.length + ' words. The missing ones are now marked.';
    state.words.forEach(function (w) { if (!w.found) { w.missed = true; markWordInList(w); } });
  }
  setText('result-text', text);

  const nextButton = document.getElementById('next-btn');
  nextButton.hidden = daily || !won || isLast;
  setText('retry-btn', daily ? 'Play again' : (won ? 'New puzzle' : 'Retry'));
  document.getElementById('result-levels').hidden = daily;
  resultOverlay.hidden = false;
  (nextButton.hidden ? document.getElementById('retry-btn') : nextButton).focus({ preventScroll: true });
  for (let i = 0; i < result.stars; i++) {
    setTimeout(function () { playSound('star'); }, reducedMotion ? 0 : 250 * i + 150);
  }
}

function goBack() {
  if (state.mode === 'daily' && ['playing', 'paused', 'over', 'result'].includes(state.phase)) { openMenu(); return; }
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
      daily: state.progress.daily,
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
    if (saved.daily && typeof saved.daily === 'object') {
      // Keep only well-formed days, and only the last 60 of them
      const days = Object.keys(saved.daily).filter(function (d) {
        return /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(saved.daily[d]) && saved.daily[d] >= 0;
      }).sort().slice(-60);
      days.forEach(function (d) { state.progress.daily[d] = saved.daily[d]; });
    }
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
    if (Number.isInteger(saved.lastLevel)) {
      state.levelIndex = Math.max(0, Math.min(state.progress.unlocked - 1, saved.lastLevel - 1));
    }
  } catch (error) { /* start fresh */ }
}

document.getElementById('play-btn').addEventListener('click', openLevels);
document.getElementById('daily-btn').addEventListener('click', function () { playSound('click'); startDaily(); });
document.getElementById('levels-back').addEventListener('click', openMenu);
document.getElementById('intro-start').addEventListener('click', beginLevel);
document.getElementById('intro-back').addEventListener('click', openLevels);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('pause-quit').addEventListener('click', function () { if (state.mode === 'daily') openMenu(); else openLevels(); });
document.getElementById('next-btn').addEventListener('click', function () { openIntro(state.levelIndex + 1); });
document.getElementById('retry-btn').addEventListener('click', restart);
document.getElementById('result-levels').addEventListener('click', openLevels);
document.getElementById('result-menu').addEventListener('click', openMenu);
document.getElementById('hint-btn').addEventListener('click', showHint);
document.getElementById('restart-btn').addEventListener('click', restart);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('levels-btn').addEventListener('click', function () { if (state.mode === 'daily') openMenu(); else openLevels(); });
soundButton.addEventListener('click', toggleSound);

/* =========================================================
   11. START-UP
   ========================================================= */

function init() {
  loadProgress();
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  fitBoard();
  setupLevel(state.levelIndex);   // a page behind the menu
  openMenu();
  requestAnimationFrame(gameLoop);
}

init();
