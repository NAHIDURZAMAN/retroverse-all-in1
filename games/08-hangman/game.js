/* =========================================================
   HANGMAN: Game 08 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   A friendly chalkboard version: instead of a gallows, Pip the
   explorer floats in a basket under balloons. Every wrong letter
   pops a balloon. Pop them all and Pip parachutes down.

   New ideas compared with Minesweeper:
     - STRINGS: upper-casing, looping over characters, counting
     - A SET to remember which letters were guessed
     - Creating many buttons from code (the on-screen keyboard)
     - FILTERING key presses: only A–Z count as guesses
     - Picking random words WITHOUT REPEATS (a shuffled "bag")
     - LEVELS with unlocking, stars and saved progress
     - Simple animation with "tweening" (moving from A to B over time)

   How this file is organised:
     1. Constants      (levels, word lists, scoring, timing)
     2. Game state
     3. Words          (checking lists, the random word bag)
     4. Game rules     (guessing, hints, solving, levels)
     5. Saving progress
     6. Sound effects
     7. Drawing        (the chalk scene: Pip, balloons, parachute)
     8. Input          (physical keyboard, on-screen keyboard)
     9. User interface (word, keyboard, HUD, overlays, level select)
    10. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

// Every level uses one word list. Later levels give Pip fewer
// balloons, fewer hints, and longer or trickier words.
const LEVELS = [
  { name: 'Fruits',           list: 'fruits',     balloons: 8, hints: 2, maxLength: 6 },
  { name: 'Animals',          list: 'animals',    balloons: 8, hints: 2, maxLength: 8 },
  { name: 'Colours & Shapes', list: 'colours',    balloons: 8, hints: 2 },
  { name: 'Sports',           list: 'sports',     balloons: 7, hints: 2 },
  { name: 'Bangladesh',       list: 'bangladesh', balloons: 7, hints: 1 },
  { name: 'Countries',        list: 'countries',  balloons: 7, hints: 1 },
  { name: 'Space',            list: 'space',      balloons: 6, hints: 1 },
  { name: 'Jobs',             list: 'jobs',       balloons: 6, hints: 1 },
  { name: 'Science',          list: 'science',    balloons: 6, hints: 1, minLength: 6 },
  { name: 'Tricky Words',     list: 'tricky',     balloons: 5, hints: 1 }
];

// Only the letters A–Z and single spaces. Spaces are shown from the start.
const WORD_LISTS = {
  fruits: ['APPLE', 'BANANA', 'MANGO', 'GRAPE', 'LEMON', 'CHERRY', 'PEACH', 'ORANGE', 'GUAVA', 'PAPAYA',
    'KIWI', 'MELON', 'LYCHEE', 'PLUM', 'PEAR', 'LIME', 'DATE', 'FIG', 'COCONUT', 'PINEAPPLE', 'JACKFRUIT',
    'APRICOT', 'WATERMELON'],
  animals: ['TIGER', 'ELEPHANT', 'GIRAFFE', 'MONKEY', 'RABBIT', 'ZEBRA', 'DOLPHIN', 'PENGUIN', 'KANGAROO',
    'CROCODILE', 'PANDA', 'CAMEL', 'PARROT', 'TURTLE', 'SQUIRREL', 'OCTOPUS', 'HEDGEHOG', 'BUFFALO', 'CHEETAH',
    'OWL', 'FOX', 'DONKEY', 'LIZARD'],
  colours: ['CIRCLE', 'SQUARE', 'TRIANGLE', 'PURPLE', 'YELLOW', 'ORANGE', 'RECTANGLE', 'HEXAGON', 'OVAL',
    'DIAMOND', 'MAROON', 'TURQUOISE', 'SILVER', 'CRIMSON', 'PENTAGON', 'CYLINDER', 'SPHERE', 'INDIGO',
    'VIOLET', 'MAGENTA', 'CUBE', 'PYRAMID'],
  sports: ['FOOTBALL', 'CRICKET', 'TENNIS', 'HOCKEY', 'KABADDI', 'BADMINTON', 'SWIMMING', 'VOLLEYBALL',
    'BASKETBALL', 'ARCHERY', 'CYCLING', 'BOXING', 'WRESTLING', 'CHESS', 'GOLF', 'RUGBY', 'BASEBALL', 'KARATE',
    'ROWING', 'TABLE TENNIS', 'SKATING', 'HIGH JUMP'],
  bangladesh: ['DHAKA', 'CHATTOGRAM', 'SYLHET', 'KHULNA', 'RAJSHAHI', 'BARISHAL', 'RANGPUR', 'MYMENSINGH',
    'PADMA', 'MEGHNA', 'JAMUNA', 'KARNAPHULI', 'SUNDARBANS', 'HILSA', 'BIRYANI', 'FUCHKA', 'PITHA',
    'MISHTI DOI', 'RICKSHAW', 'SHAPLA', 'JAMDANI', 'BANGLA'],
  countries: ['BRAZIL', 'CANADA', 'JAPAN', 'EGYPT', 'FRANCE', 'GERMANY', 'INDIA', 'NEPAL', 'BHUTAN', 'MEXICO',
    'NORWAY', 'KENYA', 'AUSTRALIA', 'ARGENTINA', 'MALAYSIA', 'INDONESIA', 'PORTUGAL', 'NEW ZEALAND',
    'SOUTH KOREA', 'SWEDEN', 'VIETNAM', 'MOROCCO'],
  space: ['PLANET', 'GALAXY', 'COMET', 'ASTEROID', 'NEBULA', 'JUPITER', 'SATURN', 'MERCURY', 'NEPTUNE',
    'URANUS', 'ROCKET', 'ASTRONAUT', 'TELESCOPE', 'ECLIPSE', 'ORBIT', 'SATELLITE', 'METEOR', 'MILKY WAY',
    'BLACK HOLE', 'CONSTELLATION', 'SUPERNOVA', 'SPACE STATION'],
  jobs: ['DOCTOR', 'TEACHER', 'FARMER', 'PILOT', 'ENGINEER', 'NURSE', 'CARPENTER', 'ELECTRICIAN', 'PLUMBER',
    'ARCHITECT', 'JOURNALIST', 'FIREFIGHTER', 'PHOTOGRAPHER', 'MECHANIC', 'DENTIST', 'LIBRARIAN', 'SCIENTIST',
    'PROGRAMMER', 'CHEF', 'BAKER', 'TAILOR', 'FISHERMAN'],
  science: ['MOLECULE', 'ELECTRON', 'GRAVITY', 'ENERGY', 'MAGNET', 'OXYGEN', 'HYDROGEN', 'PHOTOSYNTHESIS',
    'MICROSCOPE', 'FRICTION', 'VOLCANO', 'EVOLUTION', 'CHEMISTRY', 'PHYSICS', 'BIOLOGY', 'NEUTRON', 'PROTON',
    'BACTERIA', 'SKELETON', 'THERMOMETER', 'CRYSTAL', 'VELOCITY'],
  tricky: ['RHYTHM', 'JUKEBOX', 'ZIGZAG', 'PUZZLE', 'BUZZWORD', 'KAYAK', 'WALTZ', 'SPHINX', 'QUIZ', 'JINX',
    'FJORD', 'GLYPH', 'CRYPT', 'NYMPH', 'PIXEL', 'VORTEX', 'BANJO', 'QUARTZ', 'SYMPHONY', 'XYLOPHONE', 'YACHT',
    'JAZZ', 'OXYGEN']
};

const WORDS_PER_LEVEL = 3;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// Scoring
const POINTS_PER_LETTER = 10;   // for every place a guessed letter appears
const WORD_BONUS = 50;          // for solving a word
const BALLOON_BONUS = 20;       // for every balloon still flying when you solve it
const HINT_COST = 30;           // a hint takes points away

// Stars depend on the wrong guesses across all 3 words of a level
const STAR_LIMITS = [
  { stars: 3, maxWrong: 2 },
  { stars: 2, maxWrong: 6 },
  { stars: 1, maxWrong: Infinity }
];

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

// Milliseconds. An object, so the tests can make it faster.
const TIMING = {
  wordWon: reducedMotion ? 900 : 1700,   // pause after solving a word
  wordLost: reducedMotion ? 1200 : 2900, // pause after the last balloon pops
  enter: reducedMotion ? 0 : 900,        // Pip rises into view
  flyAway: reducedMotion ? 0 : 1500,     // Pip floats off the top
  fall: reducedMotion ? 0 : 2400,        // Pip parachutes to the ground
  pop: 450                               // balloon burst effect
};

const BALLOON_COLORS = ['#ff9fc2', '#ffe58a', '#9fd8ff', '#b6f2a2', '#ffbf80', '#cdb4ff', '#8ff0e0', '#ffb3a7'];
const CHALK = '#f4f1e6';

const STORAGE_KEY = 'retroverse:hangman';

/* =========================================================
   2. GAME STATE
   ========================================================= */

const state = {
  phase: 'menu',      // 'menu' | 'levels' | 'playing' | 'paused' | 'between' | 'falling' | 'result'
  levelIndex: 0,      // 0 = Level 1
  words: [],          // the 3 words of this level
  wordIndex: 0,       // which of them we're on (0, 1, 2)
  word: 'BALLOON',    // the current word (upper case)

  guessed: new Set(), // every letter tried for this word, e.g. {'A', 'T'}
  hinted: new Set(),  // letters that a hint revealed
  wrong: 0,           // wrong guesses for this word
  balloonsLeft: 8,
  hintsLeft: 2,

  wrongTotal: 0,      // wrong guesses across the whole level (for stars)
  hintsUsed: 0,       // hints used across the whole level
  score: 0,           // score of this level

  progress: { unlocked: 1, levels: {} }, // saved between visits
  soundOn: true
};

let pendingTimer = null;   // the "next word" / "show result" timer

/* =========================================================
   3. WORDS
   ========================================================= */

// Fisher–Yates shuffle: every order is equally likely
function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Letters only, ignoring spaces: "TABLE TENNIS" has 11 letters
function letterCount(word) {
  return word.replace(/ /g, '').length;
}

// The words a level may use (some levels only take short or long words)
function wordsForLevel(levelIndex) {
  const level = LEVELS[levelIndex];
  return WORD_LISTS[level.list].filter(function (word) {
    const length = letterCount(word);
    return length >= (level.minLength || 0) && length <= (level.maxLength || Infinity);
  });
}

// Checks every list. Returns a list of problems (empty = all good).
function validateWordLists() {
  const problems = [];
  Object.keys(WORD_LISTS).forEach(function (name) {
    const seen = new Set();
    WORD_LISTS[name].forEach(function (word) {
      if (!/^[A-Z]+( [A-Z]+)*$/.test(word)) problems.push(name + ': bad word "' + word + '"');
      if (seen.has(word)) problems.push(name + ': duplicate "' + word + '"');
      seen.add(word);
    });
    if (WORD_LISTS[name].length < 15) problems.push(name + ': fewer than 15 words');
  });
  LEVELS.forEach(function (level, i) {
    if (!WORD_LISTS[level.list]) problems.push('level ' + (i + 1) + ': missing list');
    else if (wordsForLevel(i).length < WORDS_PER_LEVEL * 3) problems.push('level ' + (i + 1) + ': too few words');
  });
  return problems;
}

// A "bag" of shuffled words per level. We take words out one by one,
// so you see every word once before any word comes back.
const wordBags = {};

function pickWords(levelIndex, count) {
  const picked = [];
  while (picked.length < count) {
    if (!wordBags[levelIndex] || wordBags[levelIndex].length === 0) {
      wordBags[levelIndex] = shuffle(wordsForLevel(levelIndex));
    }
    const word = wordBags[levelIndex].pop();
    if (!picked.includes(word)) picked.push(word); // never twice in one level
  }
  return picked;
}

/* =========================================================
   4. GAME RULES
   ========================================================= */

function isUnlocked(levelIndex) {
  return levelIndex >= 0 && levelIndex < LEVELS.length && levelIndex < state.progress.unlocked;
}

// Start a level. `forcedWords` lets the tests choose the words.
function startLevel(levelIndex, forcedWords) {
  if (!isUnlocked(levelIndex)) return false;
  clearTimeout(pendingTimer);
  state.levelIndex = levelIndex;
  state.words = forcedWords ? forcedWords.map(function (w) { return w.toUpperCase(); })
                            : pickWords(levelIndex, WORDS_PER_LEVEL);
  state.wordIndex = 0;
  state.wrongTotal = 0;
  state.hintsUsed = 0;
  state.score = 0;
  hideAllOverlays();
  startWord();
  return true;
}

function restartLevel() {
  playSound('click');
  startLevel(state.levelIndex);
}

// Set up the current word with a full bunch of balloons
function startWord() {
  const level = LEVELS[state.levelIndex];
  state.word = state.words[state.wordIndex];
  state.guessed = new Set();
  state.hinted = new Set();
  state.wrong = 0;
  state.balloonsLeft = level.balloons;
  state.hintsLeft = level.hints;
  state.phase = 'playing';

  resetBalloons(level.balloons);
  setSceneMode(reducedMotion ? 'float' : 'enter');   // Pip rises into view with new balloons
  hideBanner();
  setMessage('Guess a letter!', '');
  renderWord(null);
  updateKeyboard();
  updateHud();

  // A clicked button keeps the focus, and Space would "click" it again.
  // Drop that focus so Space means "pause" during play.
  if (document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur();
}

// How many times a letter appears in the word: "BANANA" has 3 A's
function countLetter(word, letter) {
  let count = 0;
  for (const char of word) {
    if (char === letter) count++;
  }
  return count;
}

function isWordSolved() {
  for (const char of state.word) {
    if (char !== ' ' && !state.guessed.has(char)) return false;
  }
  return true;
}

// The heart of the game. Returns what happened:
// 'correct' | 'wrong' | 'repeat' | 'ignored'
function guessLetter(input) {
  if (state.phase !== 'playing' || typeof input !== 'string') return 'ignored';
  const letter = input.toUpperCase();
  if (!/^[A-Z]$/.test(letter)) return 'ignored';   // digits, symbols, "é"…

  if (state.guessed.has(letter)) {
    setMessage('You already tried ' + letter + '.', '');
    playSound('repeat');
    flashKey(letter);
    return 'repeat';
  }

  state.guessed.add(letter);
  const count = countLetter(state.word, letter);

  if (count > 0) {
    state.score += count * POINTS_PER_LETTER;
    setMessage(count === 1 ? 'Yes! One ' + letter + '.' : 'Great! ' + count + ' × ' + letter + '.', 'good');
    playSound('correct');
    renderWord(letter);
    updateKeyboard();
    updateHud();
    if (isWordSolved()) wordSolved();
    return 'correct';
  }

  // Wrong: pop a balloon
  state.wrong++;
  state.wrongTotal++;
  state.balloonsLeft--;
  popBalloon();
  setMessage('No ' + letter + ' in this word. Pop!', 'bad');
  playSound('pop');
  updateKeyboard();
  updateHud();
  if (state.balloonsLeft <= 0) wordLost();
  return 'wrong';
}

// A hint reveals every copy of one hidden letter, for a price
function useHint() {
  if (state.phase !== 'playing') return false;
  if (state.hintsLeft <= 0) {
    setMessage('No hints left for this word.', 'bad');
    playSound('repeat');
    return false;
  }
  const hidden = [];
  for (const char of state.word) {
    if (char !== ' ' && !state.guessed.has(char) && !hidden.includes(char)) hidden.push(char);
  }
  if (hidden.length === 0) return false;

  const letter = hidden[Math.floor(Math.random() * hidden.length)];
  state.guessed.add(letter);
  state.hinted.add(letter);
  state.hintsLeft--;
  state.hintsUsed++;
  state.score = Math.max(0, state.score - HINT_COST);
  setMessage('Hint: the word has ' + letter + '.', 'good');
  playSound('hint');
  renderWord(letter);
  updateKeyboard();
  updateHud();
  if (isWordSolved()) wordSolved();
  return letter;
}

function wordSolved() {
  const bonus = WORD_BONUS + state.balloonsLeft * BALLOON_BONUS;
  state.score += bonus;
  state.phase = 'between';
  setSceneMode('flyaway');
  showBanner('Solved! +' + bonus);
  playSound('word');
  updateHud();
  updateKeyboard();

  pendingTimer = setTimeout(function () {
    if (state.wordIndex < state.words.length - 1) {
      state.wordIndex++;
      startWord();
    } else {
      levelComplete();
    }
  }, TIMING.wordWon);
}

function wordLost() {
  state.phase = 'falling';
  setSceneMode('fall');
  renderWord(null, true);   // show the letters you missed
  setMessage('Out of balloons! Pip opens a parachute…', 'bad');
  playSound('fall');
  updateKeyboard();
  updateHud();
  pendingTimer = setTimeout(levelFailed, TIMING.wordLost);
}

// 0–2 wrong = 3 stars, 3–6 = 2 stars, more = 1 star
function starsFor(wrongTotal) {
  for (const rule of STAR_LIMITS) {
    if (wrongTotal <= rule.maxWrong) return rule.stars;
  }
  return 1;
}

function levelComplete() {
  state.phase = 'result';
  const key = String(state.levelIndex + 1);
  const stars = starsFor(state.wrongTotal);
  const old = state.progress.levels[key] || { stars: 0, best: 0 };
  const isNewBest = state.score > old.best;

  state.progress.levels[key] = {
    stars: Math.max(old.stars, stars),
    best: Math.max(old.best, state.score)
  };
  state.progress.unlocked = Math.min(LEVELS.length, Math.max(state.progress.unlocked, state.levelIndex + 2));
  saveProgress();
  playSound(stars === 3 ? 'perfect' : 'level');
  showResult(true, stars, isNewBest);
}

function levelFailed() {
  state.phase = 'result';
  showResult(false, 0, false);
}

function togglePause() {
  if (state.phase === 'playing') {
    state.phase = 'paused';
    pauseOverlay.hidden = false;
    document.getElementById('resume-btn').focus({ preventScroll: true });
  } else if (state.phase === 'paused') {
    state.phase = 'playing';
    pauseOverlay.hidden = true;
    if (document.activeElement) document.activeElement.blur();
  } else {
    return;
  }
  playSound('click');
  updateHud();
}

/* =========================================================
   5. SAVING PROGRESS
   The format is shared by every RetroVerse game:
   { version, unlocked, levels: { "1": { stars, best } }, soundOn }
   ========================================================= */

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1,
      unlocked: state.progress.unlocked,
      levels: state.progress.levels,
      soundOn: state.soundOn
    }));
  } catch (error) { /* storage blocked: the game still works */ }
}

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || saved.version !== 1) return;
    if (Number.isInteger(saved.unlocked)) {
      state.progress.unlocked = Math.max(1, Math.min(LEVELS.length, saved.unlocked));
    }
    if (saved.levels && typeof saved.levels === 'object') {
      Object.keys(saved.levels).forEach(function (key) {
        const entry = saved.levels[key];
        const number = Number(key);
        if (Number.isInteger(number) && number >= 1 && number <= LEVELS.length && entry &&
            typeof entry.stars === 'number' && typeof entry.best === 'number') {
          state.progress.levels[key] = {
            stars: Math.max(0, Math.min(3, Math.round(entry.stars))),
            best: Math.max(0, entry.best)
          };
        }
      });
    }
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
  } catch (error) { /* broken data: start fresh */ }
}

function totalStars() {
  return Object.values(state.progress.levels).reduce(function (sum, entry) { return sum + entry.stars; }, 0);
}

/* =========================================================
   6. SOUND EFFECTS
   Made with the Web Audio API: no sound files needed.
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

// A short burst of noise: the "pop" of a balloon
function noise(duration, volume) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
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
  correct: function () { tone(660, 0, 0.07, 'triangle', 0.09, 880); tone(990, 0.06, 0.08, 'triangle', 0.06); },
  pop:     function () { noise(0.12, 0.3); tone(240, 0, 0.12, 'square', 0.04, 90); },
  repeat:  function () { tone(220, 0, 0.1, 'sine', 0.06, 180); },
  hint:    function () { [784, 988, 1175].forEach(function (f, i) { tone(f, i * 0.06, 0.12, 'sine', 0.07); }); },
  word:    function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.08, 0.16, 'triangle', 0.09); }); },
  level:   function () { [392, 523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.1, 0.2, 'triangle', 0.09); }); },
  perfect: function () {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.09, 0.2, 'triangle', 0.09); });
  },
  // A slide whistle going down: Pip floats to the ground
  fall:    function () { tone(900, 0, 1.3, 'sine', 0.08, 220); },
  click:   function () { tone(900, 0, 0.04, 'square', 0.03); }
};

function playSound(name) {
  if (!state.soundOn) return;
  try { SOUNDS[name](); } catch (error) { /* sound is optional */ }
}

/* =========================================================
   7. DRAWING
   The scene is drawn in "chalk": every line is stroked twice,
   the second time thinner, fainter and slightly shifted.
   ========================================================= */

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
let sceneW = 600;   // size in CSS pixels
let sceneH = 240;

const scene = {
  mode: 'float',    // 'enter' | 'float' | 'flyaway' | 'fall' | 'landed'
  modeAt: 0,        // when the mode started (ms)
  balloons: [],     // { color, popped, popAt }
  particles: [],    // chalk dust
  pops: []          // "POP!" words { x, y, at }
};

function resizeScene() {
  const rect = canvas.getBoundingClientRect();
  sceneW = Math.max(200, rect.width);
  sceneH = Math.max(120, rect.height);
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(sceneW * ratio);
  canvas.height = Math.round(sceneH * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function resetBalloons(count) {
  scene.balloons = [];
  for (let i = 0; i < count; i++) {
    scene.balloons.push({ color: BALLOON_COLORS[i % BALLOON_COLORS.length], popped: false, popAt: 0 });
  }
}

function setSceneMode(mode) {
  scene.mode = mode;
  scene.modeAt = performance.now();
}

// A repeatable "random" number from 0 to 1 for a seed (so chalk wobble doesn't flicker)
function hash(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Smooth start and end: 0 → 1
function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
function easeIn(t) { return t * t * t; }

// How far (0 → 1) the current scene mode has got
function modeProgress(now, duration) {
  if (duration <= 0) return 1;
  // A frame's timestamp can be a little OLDER than modeAt, so keep it within 0 … 1
  return Math.max(0, Math.min(1, (now - scene.modeAt) / duration));
}

// Stroke a path in chalk. `build(ox, oy)` draws the path shifted by (ox, oy).
function chalk(build, color, width, seed) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.88;
  ctx.lineWidth = width;
  ctx.beginPath();
  build(0, 0);
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = Math.max(1, width * 0.55);
  ctx.beginPath();
  build((hash(seed) - 0.5) * 1.8, (hash(seed + 1) - 0.5) * 1.8);
  ctx.stroke();
  ctx.restore();
}

// Where the top middle of the basket is right now
function basketPosition(now) {
  const s = sceneH / 220;                 // drawing scale
  const flyY = sceneH * 0.72;
  const groundY = sceneH - 14 * s;
  const basketH = 30 * s;
  const bob = reducedMotion ? 0 : Math.sin(now / 650) * 4 * s;
  const drift = reducedMotion ? 0 : Math.sin(now / 1400) * 6 * s;
  let x = sceneW / 2 + drift;
  let y = flyY + bob;

  if (scene.mode === 'enter') {
    const p = easeOut(modeProgress(now, TIMING.enter));
    y = sceneH + 40 * s + (flyY - sceneH - 40 * s) * p + bob * p;
  } else if (scene.mode === 'flyaway') {
    const p = easeIn(modeProgress(now, TIMING.flyAway));
    y = flyY + (-sceneH * 0.3 - 160 * s - flyY) * p;
  } else if (scene.mode === 'fall' || scene.mode === 'landed') {
    const p = scene.mode === 'landed' ? 1 : easeInOut(modeProgress(now, TIMING.fall));
    if (p >= 1 && scene.mode === 'fall') scene.mode = 'landed';
    y = flyY + (groundY - basketH - flyY) * p;
    x = sceneW / 2 + (reducedMotion ? 0 : Math.sin(now / 380) * 12 * s * (1 - p));
  }
  return { x: x, y: y, s: s };
}

// Each balloon has a fixed place in the bunch above the knot
function balloonOffset(index, count, s) {
  const t = count === 1 ? 0.5 : index / (count - 1);
  const angle = -0.95 + 1.9 * t;
  const distance = (index % 2 === 0 ? 60 : 84) * s;
  return { dx: Math.sin(angle) * distance, dy: -Math.cos(angle) * distance };
}

function knotPosition(basket) {
  return { x: basket.x, y: basket.y - 38 * basket.s };
}

function balloonPosition(index, now) {
  const basket = basketPosition(now);
  const knot = knotPosition(basket);
  const offset = balloonOffset(index, scene.balloons.length, basket.s);
  const sway = reducedMotion ? 0 : Math.sin(now / 900 + index) * 2 * basket.s;
  return { x: knot.x + offset.dx + sway, y: knot.y + offset.dy, s: basket.s };
}

function popBalloon() {
  const flying = [];
  scene.balloons.forEach(function (b, i) { if (!b.popped) flying.push(i); });
  if (flying.length === 0) return;
  const index = flying[Math.floor(Math.random() * flying.length)];
  const now = performance.now();
  const balloon = scene.balloons[index];
  balloon.popped = true;
  balloon.popAt = now;

  const pos = balloonPosition(index, now);
  scene.pops.push({ x: pos.x, y: pos.y, at: now });
  if (!reducedMotion) spawnDust(pos.x, pos.y, balloon.color, 14);
}

function spawnDust(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 110;
    scene.particles.push({
      x: x, y: y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0.5 + Math.random() * 0.5, size: 1.5 + Math.random() * 2.5, color: color
    });
  }
}

function updateParticles(dt) {
  scene.particles.forEach(function (p) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 140 * dt;      // chalk dust falls
    p.life -= dt;
  });
  scene.particles = scene.particles.filter(function (p) { return p.life > 0; });
}

/* ---------- The background doodles ---------- */
function drawBackground(now) {
  const s = sceneH / 240;
  const groundY = sceneH - 14 * s;

  // Rolling hills along the bottom
  chalk(function (ox, oy) {
    ctx.moveTo(0 + ox, groundY + oy);
    for (let x = 0; x <= sceneW; x += 12) {
      ctx.lineTo(x + ox, groundY - Math.sin(x / 70) * 5 * s - Math.sin(x / 23) * 1.5 * s + oy);
    }
  }, 'rgba(182, 242, 162, 0.8)', 2.2 * s, 3);

  // Grass ticks
  for (let i = 0; i < 26; i++) {
    const x = hash(i + 50) * sceneW;
    const y = groundY - Math.sin(x / 70) * 5 * s - Math.sin(x / 23) * 1.5 * s;
    chalk(function (ox, oy) {
      ctx.moveTo(x + ox, y + oy);
      ctx.lineTo(x - 3 * s + ox, y - 7 * s + oy);
      ctx.moveTo(x + ox, y + oy);
      ctx.lineTo(x + 3 * s + ox, y - 6 * s + oy);
    }, 'rgba(182, 242, 162, 0.55)', 1.4 * s, i);
  }

  // A tree on the left
  const tx = Math.min(sceneW * 0.12, 90 * s);
  chalk(function (ox, oy) {
    ctx.moveTo(tx + ox, groundY + oy);
    ctx.lineTo(tx + ox, groundY - 40 * s + oy);
  }, 'rgba(255, 191, 128, 0.8)', 4 * s, 7);
  chalk(function (ox, oy) {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const cx = tx + Math.cos(a) * 13 * s + ox;
      const cy = groundY - 56 * s + Math.sin(a) * 10 * s + oy;
      ctx.moveTo(cx + 10 * s, cy);
      ctx.arc(cx, cy, 10 * s, 0, Math.PI * 2);
    }
  }, 'rgba(182, 242, 162, 0.75)', 1.8 * s, 9);

  // The sun, slowly turning
  const sx = sceneW - Math.min(sceneW * 0.1, 60 * s);
  const sy = 34 * s;
  const turn = reducedMotion ? 0 : now / 6000;
  chalk(function (ox, oy) {
    ctx.moveTo(sx + 14 * s + ox, sy + oy);
    ctx.arc(sx + ox, sy + oy, 14 * s, 0, Math.PI * 2);
    for (let k = 0; k < 10; k++) {
      const a = turn + (k / 10) * Math.PI * 2;
      ctx.moveTo(sx + Math.cos(a) * 20 * s + ox, sy + Math.sin(a) * 20 * s + oy);
      ctx.lineTo(sx + Math.cos(a) * 28 * s + ox, sy + Math.sin(a) * 28 * s + oy);
    }
  }, 'rgba(255, 229, 138, 0.85)', 2 * s, 11);

  // Two drifting clouds
  for (let c = 0; c < 2; c++) {
    const speed = reducedMotion ? 0 : (6 + c * 4) * s;
    const span = sceneW + 160 * s;
    const cx = ((hash(c + 20) * span + (now / 1000) * speed) % span) - 80 * s;
    const cy = (30 + c * 34) * s;
    chalk(function (ox, oy) {
      ctx.moveTo(cx - 30 * s + ox, cy + 8 * s + oy);
      ctx.lineTo(cx + 30 * s + ox, cy + 8 * s + oy);
      ctx.arc(cx + 22 * s + ox, cy + oy, 9 * s, Math.PI * 0.5, Math.PI * 1.5, true);
      ctx.arc(cx + ox, cy - 6 * s + oy, 13 * s, 0, Math.PI, true);
      ctx.arc(cx - 22 * s + ox, cy + oy, 9 * s, Math.PI * 1.5, Math.PI * 0.5, true);
    }, 'rgba(244, 241, 230, 0.5)', 1.8 * s, 13 + c);
  }

  // A couple of birds
  for (let b = 0; b < 2; b++) {
    const bx = sceneW * (0.24 + b * 0.08) + (reducedMotion ? 0 : Math.sin(now / 1500 + b) * 8 * s);
    const by = (46 + b * 12) * s;
    const flap = reducedMotion ? 0 : Math.sin(now / 160 + b * 2) * 2 * s;
    chalk(function (ox, oy) {
      ctx.moveTo(bx - 7 * s + ox, by - 3 * s - flap + oy);
      ctx.quadraticCurveTo(bx - 3 * s + ox, by - 4 * s + oy, bx + ox, by + oy);
      ctx.quadraticCurveTo(bx + 3 * s + ox, by - 4 * s + oy, bx + 7 * s + ox, by - 3 * s - flap + oy);
    }, 'rgba(244, 241, 230, 0.6)', 1.4 * s, 17 + b);
  }
}

/* ---------- Balloons ---------- */
function drawBalloon(index, now) {
  const balloon = scene.balloons[index];
  const pos = balloonPosition(index, now);
  const s = pos.s;
  const rx = 15 * s;
  const ry = 18 * s;
  const knot = knotPosition(basketPosition(now));

  if (balloon.popped) {
    // A short burst: chalk lines flying outwards
    const age = Math.max(0, (now - balloon.popAt) / TIMING.pop);
    if (age >= 1) return;
    chalk(function (ox, oy) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const r1 = (8 + age * 16) * s;
        const r2 = r1 + 7 * s;
        ctx.moveTo(pos.x + Math.cos(a) * r1 + ox, pos.y + Math.sin(a) * r1 + oy);
        ctx.lineTo(pos.x + Math.cos(a) * r2 + ox, pos.y + Math.sin(a) * r2 + oy);
      }
    }, balloon.color, 2 * s, index + 40);
    return;
  }

  // The string from the knot
  chalk(function (ox, oy) {
    ctx.moveTo(knot.x + ox, knot.y + oy);
    ctx.quadraticCurveTo((knot.x + pos.x) / 2 + 4 * s + ox, (knot.y + pos.y + ry) / 2 + oy, pos.x + ox, pos.y + ry + 3 * s + oy);
  }, 'rgba(244, 241, 230, 0.6)', 1.1 * s, index + 60);

  // Chalk filling: hatch lines clipped to the balloon shape
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = balloon.color;
  ctx.globalAlpha = 0.28;
  ctx.fillRect(pos.x - rx, pos.y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = balloon.color;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  for (let k = -ry * 2; k < ry * 2; k += 4.5 * s) {
    ctx.moveTo(pos.x - rx, pos.y + k);
    ctx.lineTo(pos.x + rx, pos.y + k - rx * 1.2);
  }
  ctx.stroke();
  ctx.restore();

  // Outline, knot and a shine
  chalk(function (ox, oy) {
    ctx.ellipse(pos.x + ox, pos.y + oy, rx, ry, 0, 0, Math.PI * 2);
    ctx.moveTo(pos.x - 3 * s + ox, pos.y + ry + 4 * s + oy);
    ctx.lineTo(pos.x + ox, pos.y + ry + oy);
    ctx.lineTo(pos.x + 3 * s + ox, pos.y + ry + 4 * s + oy);
  }, balloon.color, 2.2 * s, index + 80);
  chalk(function (ox, oy) {
    ctx.arc(pos.x - 5 * s + ox, pos.y - 6 * s + oy, 6 * s, Math.PI * 1.1, Math.PI * 1.6);
  }, CHALK, 1.6 * s, index + 90);
}

/* ---------- Parachute ---------- */
function drawParachute(basket, now) {
  const s = basket.s;
  const open = scene.mode === 'landed' ? 1 : easeOut(modeProgress(now, TIMING.fall * 0.2));
  const cx = basket.x;
  const cy = basket.y - 72 * s;
  const w = 58 * s * (0.3 + 0.7 * open);
  const h = 34 * s * (0.3 + 0.7 * open);

  // Striped canopy: pink and yellow panels
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, w, h, 0, Math.PI, Math.PI * 2);
  ctx.clip();
  // Nearly opaque: see-through panels would mix with the green board and look grey
  ctx.globalAlpha = 0.92;
  for (let k = 0; k < 4; k++) {
    ctx.fillStyle = k % 2 === 0 ? '#ffa8c8' : '#ffe896';
    ctx.fillRect(cx - w + (k * w) / 2, cy - h, w / 2, h);
  }
  ctx.restore();

  chalk(function (ox, oy) {
    ctx.ellipse(cx + ox, cy + oy, w, h, 0, Math.PI, Math.PI * 2);
    // scalloped bottom edge
    for (let k = 0; k < 4; k++) {
      const x1 = cx - w + (k * 2 * w) / 4;
      ctx.moveTo(x1 + ox, cy + oy);
      ctx.quadraticCurveTo(x1 + w / 4 + ox, cy + 8 * s + oy, x1 + w / 2 + ox, cy + oy);
    }
    // stripes
    ctx.moveTo(cx + ox, cy - h + oy);
    ctx.lineTo(cx + ox, cy + oy);
    ctx.moveTo(cx - w * 0.5 + ox, cy - h * 0.86 + oy);
    ctx.lineTo(cx - w * 0.5 + ox, cy + oy);
    ctx.moveTo(cx + w * 0.5 + ox, cy - h * 0.86 + oy);
    ctx.lineTo(cx + w * 0.5 + ox, cy + oy);
    // cords to the basket
    ctx.moveTo(cx - w + ox, cy + oy);
    ctx.lineTo(basket.x - 22 * s + ox, basket.y + oy);
    ctx.moveTo(cx + w + ox, cy + oy);
    ctx.lineTo(basket.x + 22 * s + ox, basket.y + oy);
  }, '#ff9fc2', 2 * s, 101);
}

/* ---------- Pip and the basket ---------- */
function drawPip(basket, now) {
  const s = basket.s;
  const x = basket.x;
  const y = basket.y;
  const flying = scene.mode === 'float' || scene.mode === 'enter';
  const happy = scene.mode === 'flyaway';
  const worried = scene.mode === 'fall';

  // Ropes from the basket up to the knot (only while there are balloons)
  if (scene.mode !== 'fall' && scene.mode !== 'landed') {
    const knot = knotPosition(basket);
    chalk(function (ox, oy) {
      ctx.moveTo(x - 22 * s + ox, y + oy);
      ctx.lineTo(knot.x + ox, knot.y + oy);
      ctx.moveTo(x + 22 * s + ox, y + oy);
      ctx.lineTo(knot.x + ox, knot.y + oy);
    }, 'rgba(244, 241, 230, 0.7)', 1.3 * s, 120);
  }

  // Head, peeking over the rim
  const headY = y - 10 * s;
  ctx.save();
  ctx.fillStyle = '#ffd9b8';
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.arc(x, headY, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  chalk(function (ox, oy) {
    ctx.arc(x + ox, headY + oy, 11 * s, 0, Math.PI * 2);
  }, CHALK, 2 * s, 130);

  // Explorer hat: a dome with a brim
  chalk(function (ox, oy) {
    ctx.arc(x + ox, headY - 5 * s + oy, 10 * s, Math.PI, Math.PI * 2);
    ctx.moveTo(x - 15 * s + ox, headY - 5 * s + oy);
    ctx.lineTo(x + 15 * s + ox, headY - 5 * s + oy);
  }, '#ffe58a', 2.4 * s, 140);

  // Face
  ctx.save();
  ctx.fillStyle = CHALK;
  ctx.beginPath();
  ctx.arc(x - 4 * s, headY + 1 * s, 1.6 * s, 0, Math.PI * 2);
  ctx.arc(x + 4 * s, headY + 1 * s, 1.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  chalk(function (ox, oy) {
    if (worried) {
      ctx.arc(x + ox, headY + 6 * s + oy, 2.4 * s, 0, Math.PI * 2);           // "oh!"
    } else if (happy) {
      ctx.arc(x + ox, headY + 4 * s + oy, 4.5 * s, 0.1 * Math.PI, 0.9 * Math.PI); // big smile
    } else {
      ctx.arc(x + ox, headY + 4 * s + oy, 3.2 * s, 0.2 * Math.PI, 0.8 * Math.PI);
    }
  }, CHALK, 1.4 * s, 150);

  // Arms: waving when happy, holding the rim otherwise
  const wave = reducedMotion ? 0 : Math.sin(now / 120) * 3 * s;
  chalk(function (ox, oy) {
    if (happy) {
      ctx.moveTo(x - 9 * s + ox, y + 2 * s + oy);
      ctx.lineTo(x - 18 * s + ox, y - 18 * s + wave + oy);
      ctx.moveTo(x + 9 * s + ox, y + 2 * s + oy);
      ctx.lineTo(x + 18 * s + ox, y - 18 * s - wave + oy);
    } else {
      ctx.moveTo(x - 9 * s + ox, y + 4 * s + oy);
      ctx.lineTo(x - 14 * s + ox, y + oy);
      ctx.moveTo(x + 9 * s + ox, y + 4 * s + oy);
      ctx.lineTo(x + 14 * s + ox, y + (flying ? 0 : -2 * s) + oy);
    }
  }, CHALK, 2 * s, 160);

  // The basket: a woven trapezoid
  const top = 24 * s;
  const bottom = 18 * s;
  const h = 30 * s;
  ctx.save();
  ctx.fillStyle = '#ffbf80';
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.moveTo(x - top, y);
  ctx.lineTo(x + top, y);
  ctx.lineTo(x + bottom, y + h);
  ctx.lineTo(x - bottom, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  chalk(function (ox, oy) {
    ctx.moveTo(x - top + ox, y + oy);
    ctx.lineTo(x + top + ox, y + oy);
    ctx.lineTo(x + bottom + ox, y + h + oy);
    ctx.lineTo(x - bottom + ox, y + h + oy);
    ctx.closePath();
    // weave
    for (let k = 1; k < 3; k++) {
      const yy = y + (h * k) / 3;
      const half = top - ((top - bottom) * k) / 3;
      ctx.moveTo(x - half + ox, yy + oy);
      ctx.lineTo(x + half + ox, yy + oy);
    }
    for (let k = -2; k <= 2; k++) {
      ctx.moveTo(x + k * 9 * s + ox, y + oy);
      ctx.lineTo(x + k * 7 * s + ox, y + h + oy);
    }
  }, '#ffbf80', 2 * s, 170);
}

function drawPops(now) {
  scene.pops = scene.pops.filter(function (p) { return now - p.at < 700; });
  scene.pops.forEach(function (p) {
    const age = Math.max(0, (now - p.at) / 700);
    ctx.save();
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = '#ffe58a';
    ctx.font = 'bold ' + Math.round(16 * (sceneH / 240)) + 'px ' +
      'Chalkduster, "Chalkboard SE", "Segoe Print", "Comic Sans MS", "Noto Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POP!', p.x, p.y - age * 24);
    ctx.restore();
  });
}

function drawParticles() {
  scene.particles.forEach(function (p) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
    ctx.restore();
  });
}

function drawScene(now) {
  ctx.clearRect(0, 0, sceneW, sceneH);
  drawBackground(now);
  const basket = basketPosition(now);
  if (scene.mode === 'fall' || scene.mode === 'landed') drawParachute(basket, now);
  for (let i = 0; i < scene.balloons.length; i++) drawBalloon(i, now);
  drawPip(basket, now);
  drawParticles();
  drawPops(now);
}

let lastFrame = performance.now();
function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (scene.mode === 'enter' && modeProgress(now, TIMING.enter) >= 1) scene.mode = 'float';
  if (scene.mode === 'flyaway' && !reducedMotion && Math.random() < 0.3) {
    const basket = basketPosition(now);
    spawnDust(basket.x + (Math.random() - 0.5) * 60, basket.y + 20, '#ffe58a', 1);
  }
  updateParticles(dt);
  drawScene(now);
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   8. INPUT
   ========================================================= */

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

document.addEventListener('keydown', function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key;
  const lower = key.toLowerCase();

  if (key === 'Escape') { openMenu(); return; }
  if (key === '0') { toggleSound(); return; }

  // Space pauses, unless a button has the focus (then Space presses it)
  if (key === ' ' || key === 'Spacebar') {
    if (isInteractiveElement(event.target)) return;
    if (state.phase === 'playing' || state.phase === 'paused') {
      event.preventDefault();
      togglePause();
    }
    return;
  }

  const onButton = isInteractiveElement(event.target);

  switch (state.phase) {
    case 'playing':
      if (key === '1' || key === '?' || key === '/') {
        event.preventDefault();
        useHint();
      } else if (/^[a-z]$/i.test(key)) {   // only single letters A–Z are guesses
        event.preventDefault();
        guessLetter(key);
      }
      break;
    case 'paused':
      if (lower === 'r') restartLevel();
      else if (lower === 'l') openLevels();
      break;
    case 'result':
      if (lower === 'r') restartLevel();
      else if (lower === 'l') openLevels();
      else if (key === 'Enter' && !onButton) resultPrimaryAction();
      break;
    case 'menu':
      if (key === 'Enter' && !onButton) openLevels();
      break;
    case 'levels':
      if (key === 'Enter' && !onButton) { playSound('click'); startLevel(state.progress.unlocked - 1); }
      break;
  }
});

// Pause when the tab is hidden
document.addEventListener('visibilitychange', function () {
  if (document.hidden && state.phase === 'playing') togglePause();
});

window.addEventListener('resize', function () {
  resizeScene();
  fitWord();
});

/* =========================================================
   9. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const levelsOverlay = document.getElementById('levels');
const pauseOverlay = document.getElementById('pause');
const resultOverlay = document.getElementById('result');
const wordEl = document.getElementById('word');
const keyboardEl = document.getElementById('keyboard');
const messageEl = document.getElementById('message');
const bannerEl = document.getElementById('banner');
const hintButton = document.getElementById('hint-btn');
const soundButton = document.getElementById('sound-btn');

function hideAllOverlays() {
  menuOverlay.hidden = true;
  levelsOverlay.hidden = true;
  pauseOverlay.hidden = true;
  resultOverlay.hidden = true;
}

function setMessage(text, kind) {
  messageEl.textContent = text;
  messageEl.className = 'message' + (kind ? ' ' + kind : '');
}

function showBanner(text) {
  bannerEl.textContent = text;
  bannerEl.hidden = false;
}

function hideBanner() {
  bannerEl.hidden = true;
}

/* ---------- The word on the board ---------- */
// newLetter: the letter just revealed (it gets a "writing" animation)
// showMissed: after losing, also show the letters nobody found
function renderWord(newLetter, showMissed) {
  wordEl.textContent = '';
  state.word.split(' ').forEach(function (part) {
    const partEl = document.createElement('span');
    partEl.className = 'word-part';
    for (const char of part) {
      const slot = document.createElement('span');
      slot.className = 'slot';
      if (state.guessed.has(char)) {
        slot.classList.add('revealed');
        if (state.hinted.has(char)) slot.classList.add('hinted');
        const letter = document.createElement('span');
        letter.textContent = char;
        if (char !== newLetter) letter.style.animation = 'none';
        slot.appendChild(letter);
      } else if (showMissed) {
        slot.classList.add('missed');
        slot.textContent = char;
      }
      partEl.appendChild(slot);
    }
    wordEl.appendChild(partEl);
  });
  wordEl.setAttribute('aria-label', 'Word: ' + shownWord().split('').join(' '));
  fitWord();
}

// The word as the player sees it, e.g. "B_N_N_" (spaces stay spaces)
function shownWord() {
  let text = '';
  for (const char of state.word) {
    text += char === ' ' || state.guessed.has(char) ? char : '_';
  }
  return text;
}

// Make the letter slots as big as possible without wrapping inside a word
function fitWord() {
  const available = wordEl.clientWidth || 300;
  const longest = Math.max.apply(null, state.word.split(' ').map(function (p) { return p.length; }));
  const size = Math.floor(available / (longest * 1.16));
  wordEl.style.setProperty('--slot', Math.max(14, Math.min(44, size)) + 'px');
}

/* ---------- The on-screen keyboard ---------- */
function buildKeyboard() {
  for (const letter of ALPHABET) {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = 'key';
    key.textContent = letter;
    key.dataset.letter = letter;
    key.tabIndex = -1;                 // you type with real keys; these are for mouse and touch
    key.setAttribute('aria-label', 'Letter ' + letter);
    // Stop the button from taking the focus (so Space still pauses)
    key.addEventListener('pointerdown', function (event) { event.preventDefault(); });
    key.addEventListener('click', function () { guessLetter(letter); });
    keyboardEl.appendChild(key);
  }
}

function keyFor(letter) {
  return keyboardEl.querySelector('[data-letter="' + letter + '"]');
}

function updateKeyboard() {
  for (const letter of ALPHABET) {
    const key = keyFor(letter);
    const used = state.guessed.has(letter);
    key.disabled = used;
    key.classList.toggle('right', used && state.word.includes(letter));
    key.classList.toggle('wrong', used && !state.word.includes(letter));
  }
}

// A tiny shake on a key you already used
function flashKey(letter) {
  const key = keyFor(letter);
  if (!key || reducedMotion || !key.animate) return;
  key.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' },
    { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 220 });
}

/* ---------- Status line ---------- */
function updateHud() {
  const level = LEVELS[state.levelIndex];
  document.getElementById('hud-level').textContent = 'Level ' + (state.levelIndex + 1);
  document.getElementById('hud-category').textContent = level.name;
  document.getElementById('hud-word').textContent = (state.wordIndex + 1) + '/' + WORDS_PER_LEVEL;
  document.getElementById('hud-score').textContent = state.score;
  document.getElementById('balloons-left').textContent = state.balloonsLeft;
  document.getElementById('balloons-max').textContent = level.balloons;
  document.getElementById('hints-left').textContent = state.hintsLeft;
  hintButton.disabled = state.phase !== 'playing' || state.hintsLeft <= 0;
}

/* ---------- Menu ---------- */
function openMenu() {
  clearTimeout(pendingTimer);
  state.phase = 'menu';
  hideAllOverlays();
  hideBanner();
  document.getElementById('total-stars').textContent = totalStars();
  const continueButton = document.getElementById('continue-btn');
  const cleared = Object.keys(state.progress.levels).length > 0;
  continueButton.hidden = !cleared;
  continueButton.textContent = 'Continue: Level ' + state.progress.unlocked;
  menuOverlay.hidden = false;
  document.getElementById('play-btn').focus({ preventScroll: true });
}

/* ---------- Level select ---------- */
function openLevels() {
  clearTimeout(pendingTimer);
  playSound('click');
  state.phase = 'levels';
  hideAllOverlays();
  hideBanner();
  renderLevelGrid();
  levelsOverlay.hidden = false;
  const current = document.querySelector('.level-card[data-level="' + (state.progress.unlocked - 1) + '"]');
  if (current) current.focus({ preventScroll: true });
}

function starsHtml(count) {
  let html = '';
  for (let i = 0; i < 3; i++) html += '<span class="star' + (i < count ? ' on' : '') + '"></span>';
  return html;
}

function renderLevelGrid() {
  const grid = document.getElementById('level-grid');
  grid.textContent = '';
  LEVELS.forEach(function (level, i) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'level-card';
    card.dataset.level = i;
    const saved = state.progress.levels[String(i + 1)];
    const unlocked = isUnlocked(i);
    const nameEl = '<span class="level-name">' + level.name + '</span>';
    if (unlocked) {
      card.innerHTML = '<span class="level-num">' + (i + 1) + '</span>' + nameEl +
        '<span class="level-stars">' + starsHtml(saved ? saved.stars : 0) + '</span>';
      card.setAttribute('aria-label', 'Level ' + (i + 1) + ', ' + level.name + ', ' + (saved ? saved.stars : 0) + ' stars');
      card.addEventListener('click', function () { playSound('click'); startLevel(i); });
    } else {
      card.classList.add('locked');
      card.disabled = true;
      card.innerHTML = '<span class="level-num">' + (i + 1) + '</span>' + nameEl + '<span class="lock"></span>';
      card.setAttribute('aria-label', 'Level ' + (i + 1) + ', locked');
    }
    grid.appendChild(card);
  });
}

/* ---------- Result ---------- */
function showResult(success, stars, isNewBest) {
  pendingTimer = null;
  hideBanner();
  const level = LEVELS[state.levelIndex];
  const isLast = state.levelIndex === LEVELS.length - 1;
  document.getElementById('result-title').textContent =
    !success ? 'Grounded!' : stars === 3 ? 'Perfect!' : 'Level Complete!';
  document.getElementById('result-category').textContent = 'Level ' + (state.levelIndex + 1) + ' · ' + level.name;
  const starsEl = document.getElementById('result-stars');
  starsEl.querySelectorAll('.star').forEach(function (star, i) { star.classList.toggle('on', i < stars); });
  starsEl.setAttribute('aria-label', stars + (stars === 1 ? ' star' : ' stars'));
  document.getElementById('result-score').textContent = success ? state.score : 0;
  document.getElementById('new-best').hidden = !isNewBest;
  document.getElementById('result-text').textContent = success
    ? 'Wrong guesses: ' + state.wrongTotal + ' · Hints: ' + state.hintsUsed + (isLast ? ' · You cleared every level!' : '')
    : 'The word was ' + state.word + '. Pip landed safely. Try again!';

  const nextButton = document.getElementById('next-btn');
  nextButton.hidden = !success || isLast;
  resultOverlay.hidden = false;
  (nextButton.hidden ? document.getElementById('retry-btn') : nextButton).focus({ preventScroll: true });
}

function resultPrimaryAction() {
  const nextButton = document.getElementById('next-btn');
  playSound('click');
  if (!nextButton.hidden) startLevel(state.levelIndex + 1);
  else startLevel(state.levelIndex);
}

/* ---------- Sound ---------- */
function updateSoundButton() {
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  updateSoundButton();
  saveProgress();
  playSound('click');
}

/* ---------- Buttons ---------- */
document.getElementById('play-btn').addEventListener('click', openLevels);
document.getElementById('continue-btn').addEventListener('click', function () {
  playSound('click');
  startLevel(state.progress.unlocked - 1);
});
document.getElementById('levels-back-btn').addEventListener('click', openMenu);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('pause-restart-btn').addEventListener('click', restartLevel);
document.getElementById('pause-levels-btn').addEventListener('click', openLevels);
document.getElementById('next-btn').addEventListener('click', function () {
  playSound('click');
  startLevel(state.levelIndex + 1);
});
document.getElementById('retry-btn').addEventListener('click', restartLevel);
document.getElementById('result-levels-btn').addEventListener('click', openLevels);
document.getElementById('result-menu-btn').addEventListener('click', openMenu);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('restart-btn').addEventListener('click', function () {
  if (state.phase === 'menu' || state.phase === 'levels') return;
  restartLevel();
});
document.getElementById('levels-btn').addEventListener('click', openLevels);
document.getElementById('menu-btn').addEventListener('click', openMenu);
hintButton.addEventListener('click', useHint);
soundButton.addEventListener('click', toggleSound);

/* =========================================================
   10. START-UP
   ========================================================= */

loadProgress();
updateSoundButton();
buildKeyboard();
resizeScene();
resetBalloons(LEVELS[0].balloons);
renderWord(null);
updateKeyboard();
updateHud();
openMenu();
requestAnimationFrame(gameLoop);
