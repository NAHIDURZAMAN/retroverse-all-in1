/* =========================================================
   MEMORY MATCH: Game 07 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML + CSS. No canvas this time: every
   card is a real HTML element that flips with CSS 3D transforms.

   New ideas compared with Minesweeper:
     - Building the page FROM DATA: the cards are created by
       JavaScript from an array, not written in the HTML
     - CSS 3D TRANSFORMS: perspective, rotateY and
       backface-visibility make a card turn over
     - A small STATE MACHINE for "pick one card, pick a second,
       compare, then unlock", with a LOCK during the delay
     - setTimeout for short delays vs TIMESTAMPS for the clock
     - LEVELS: unlocking, stars, best scores, saved progress
     - Fitting a CSS grid to any screen size from JavaScript

   How this file is organised:
     1. Constants      (symbols, levels, timings)
     2. Game state
     3. The deck       (shuffle, building pairs, symbol art)
     4. Game rules     (flipping, matching, combos, twists, win/lose)
     5. Clock
     6. Sound effects
     7. Drawing the board (DOM, fitting the screen, effects)
     8. Input
     9. User interface (screens, level select, results, saving)
    10. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

// Every symbol is a small drawing in a 64 × 64 box (SVG).
// The game uses as many of them as a level needs (up to 18 pairs).
const INK = '#2a1b3d';
const SYMBOLS = [
  { id: 'moon', name: 'Moon', art:
    '<path d="M40 8a24 24 0 1 0 16 40A19 19 0 1 1 40 8z" fill="#3949ab"/>' +
    '<circle cx="50" cy="16" r="2.5" fill="#f4b400" stroke="none"/><circle cx="56" cy="27" r="1.8" fill="#f4b400" stroke="none"/>' },
  { id: 'star', name: 'Star', art:
    '<polygon points="32,5 39.5,23 59,24 44,37 49,56 32,45.5 15,56 20,37 5,24 24.5,23" fill="#f4b400"/>' +
    '<polygon points="32,17 35.5,26 45,27 37.5,33 40,42 32,37 24,42 26.5,33 19,27 28.5,26" fill="#fff3c4" stroke="none"/>' },
  { id: 'sun', name: 'Sun', art:
    '<g stroke="#ff7043" stroke-width="5" stroke-linecap="round"><path d="M32 4v9M32 51v9M4 32h9M51 32h9M12 12l6.5 6.5M45.5 45.5L52 52M12 52l6.5-6.5M45.5 18.5L52 12"/></g>' +
    '<circle cx="32" cy="32" r="14" fill="#ffca28"/><circle cx="32" cy="32" r="7" fill="#ff7043" stroke="none"/>' },
  { id: 'key', name: 'Key', art:
    '<circle cx="19" cy="32" r="11" fill="none" stroke="#607d8b" stroke-width="7"/>' +
    '<path d="M29 28h29v8h-6v8h-7v-8h-4v6h-7v-6h-5z" fill="#607d8b"/>' },
  { id: 'potion', name: 'Potion', art:
    '<path d="M25 6h14v5h-2v12c9 3.5 15 11 15 20a20 20 0 0 1-40 0c0-9 6-16.5 15-20V11h-2z" fill="#fdeef4"/>' +
    '<path d="M14.4 42h35.2a17.6 17.6 0 0 1-35.2 0z" fill="#d81b60" stroke="none"/>' +
    '<circle cx="26" cy="48" r="3" fill="#ffb3d1" stroke="none"/><circle cx="36" cy="53" r="2" fill="#ffb3d1" stroke="none"/>' },
  { id: 'owl', name: 'Owl', art:
    '<path d="M14 18l6 8M50 18l-6 8" stroke-width="4" stroke-linecap="round"/>' +
    '<ellipse cx="32" cy="38" rx="20" ry="22" fill="#8d6e63"/>' +
    '<ellipse cx="32" cy="45" rx="11" ry="12" fill="#d7ccc8"/>' +
    '<circle cx="24" cy="30" r="7.5" fill="#ffe082"/><circle cx="40" cy="30" r="7.5" fill="#ffe082"/>' +
    '<circle cx="24" cy="30" r="3.2" fill="' + INK + '" stroke="none"/><circle cx="40" cy="30" r="3.2" fill="' + INK + '" stroke="none"/>' +
    '<path d="M29 37h6l-3 5z" fill="#ff8f00" stroke-width="1.5"/>' },
  { id: 'eye', name: 'Eye', art:
    '<path d="M4 32Q32 6 60 32Q32 58 4 32z" fill="#fffdf6"/>' +
    '<circle cx="32" cy="32" r="12" fill="#00897b"/><circle cx="32" cy="32" r="5" fill="' + INK + '" stroke="none"/>' +
    '<circle cx="28" cy="28" r="2.5" fill="#fff" stroke="none"/>' },
  { id: 'candle', name: 'Candle', art:
    '<path d="M32 4c6 8 7 13 0 19-7-6-6-11 0-19z" fill="#ff9800"/><path d="M32 12c2.5 4 2.5 6.5 0 9-2.5-2.5-2.5-5 0-9z" fill="#fff59d" stroke="none"/>' +
    '<rect x="22" y="26" width="20" height="30" rx="2" fill="#fff8e1"/>' +
    '<path d="M22 31h9v6a2.5 2.5 0 0 1-5 0v-3h-4z" fill="#ffe0b2" stroke-width="1.5"/>' +
    '<rect x="14" y="55" width="36" height="5" rx="2" fill="#b48a36"/>' },
  { id: 'crystal', name: 'Crystal', art:
    '<polygon points="32,4 52,22 32,60 12,22" fill="#26c6da"/>' +
    '<path d="M12 22h40M24 22l8-18 8 18-8 38-8-38" fill="none" stroke-width="2"/>' +
    '<polygon points="24,22 32,4 40,22" fill="#b2ebf2" stroke="none" opacity="0.8"/>' },
  { id: 'feather', name: 'Feather', art:
    '<path d="M50 6C30 10 16 26 14 52c10-2 26-10 34-26 2-6 3-13 2-20z" fill="#1e88e5"/>' +
    '<path d="M50 6C38 20 26 36 10 60" fill="none" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M38 22l-10-1M33 30l-11 0M28 38l-9 1" stroke="#bbdefb" stroke-width="2"/>' },
  { id: 'hourglass', name: 'Hourglass', art:
    '<rect x="12" y="4" width="40" height="7" rx="2" fill="#37474f"/><rect x="12" y="53" width="40" height="7" rx="2" fill="#37474f"/>' +
    '<path d="M17 11h30c0 12-10 15-10 21s10 9 10 21H17c0-12 10-15 10-21s-10-9-10-21z" fill="#eceff1"/>' +
    '<path d="M22 16h20c-2 6-8 8-10 12-2-4-8-6-10-12zM21 51c1-6 6-9 11-11 5 2 10 5 11 11z" fill="#f4b400" stroke="none"/>' },
  { id: 'mushroom', name: 'Mushroom', art:
    '<path d="M24 34h16l3 22H21z" fill="#fff8e1"/>' +
    '<path d="M6 36C6 18 18 8 32 8s26 10 26 28z" fill="#8e24aa"/>' +
    '<circle cx="22" cy="22" r="4" fill="#f3e5f5" stroke="none"/><circle cx="38" cy="17" r="3" fill="#f3e5f5" stroke="none"/><circle cx="45" cy="29" r="3.5" fill="#f3e5f5" stroke="none"/><circle cx="16" cy="31" r="2.5" fill="#f3e5f5" stroke="none"/>' },
  { id: 'crown', name: 'Crown', art:
    '<path d="M8 20l12 12 12-20 12 20 12-12-5 30H13z" fill="#e53935"/>' +
    '<rect x="12" y="48" width="40" height="8" rx="2" fill="#f4b400"/>' +
    '<circle cx="8" cy="19" r="3.5" fill="#f4b400"/><circle cx="32" cy="10" r="3.5" fill="#f4b400"/><circle cx="56" cy="19" r="3.5" fill="#f4b400"/>' +
    '<circle cx="32" cy="38" r="4.5" fill="#4fc3f7"/>' },
  { id: 'flame', name: 'Flame', art:
    '<path d="M32 4c4 12 18 18 18 34a18 18 0 0 1-36 0c0-9 5-14 9-18 0 7 3 10 6 10-2-10 0-18 3-26z" fill="#ff6d00"/>' +
    '<path d="M32 30c3 6 9 9 9 17a9 9 0 0 1-18 0c0-6 5-9 9-17z" fill="#ffd54f" stroke="none"/>' },
  { id: 'leaf', name: 'Leaf', art:
    '<path d="M8 56C8 26 26 8 58 6c0 32-18 50-50 50z" fill="#43a047"/>' +
    '<path d="M8 56L46 18M22 42l-2-12M30 34l-1-12M22 42l12 1M30 34l12 0" fill="none" stroke-width="2.5" stroke-linecap="round"/>' },
  { id: 'snowflake', name: 'Snowflake', art:
    '<g stroke="#0288d1" stroke-width="4.5" stroke-linecap="round">' +
    '<path d="M32 5v54M8.6 18.5l46.8 27M8.6 45.5l46.8-27"/>' +
    '<path d="M25 9l7 7 7-7M25 55l7-7 7 7M9 27l9.5-1 -4-8.5M55 37l-9.5 1 4 8.5M9 37l9.5 1-4 8.5M55 27l-9.5-1 4-8.5"/></g>' },
  { id: 'lightning', name: 'Lightning', art:
    '<polygon points="38,3 12,36 29,36 22,61 52,24 35,24 44,3" fill="#fdd835"/>' },
  { id: 'planet', name: 'Planet', art:
    '<circle cx="32" cy="32" r="15" fill="#ec407a"/>' +
    '<ellipse cx="32" cy="32" rx="28" ry="9" fill="none" stroke="#7e57c2" stroke-width="4.5" transform="rotate(-20 32 32)"/>' +
    '<path d="M18 26a15 15 0 0 1 28 0" fill="none" stroke="#ec407a" stroke-width="5" transform="rotate(-20 32 32)"/>' }
];

// The emblem on the back of every card: a crescent and a star
const CARD_BACK_ART =
  '<svg viewBox="0 0 64 64" aria-hidden="true">' +
  '<path d="M38 8a24 24 0 1 0 18 40A19 19 0 1 1 38 8z" fill="#e8c66f"/>' +
  '<polygon points="46,20 48.5,26 55,26.5 50,30.5 51.5,37 46,33.5 40.5,37 42,30.5 37,26.5 43.5,26" fill="#fbe9b7"/>' +
  '</svg>';

// The 12 levels ("chapters"). cols × rows is the LANDSCAPE layout;
// on tall phone screens the grid is turned around automatically.
//   peekMs:       show every card for a moment before the start
//   moveLimit:    lose if you run out of moves
//   timeLimit:    seconds to clear the board (the clock starts on the first flip)
//   shuffleEvery: after this many misses, the face-down cards swap places
const LEVELS = [
  { name: 'First Page',      cols: 3, rows: 2,
    text: 'Flip two cards. If their symbols match, they stay open. Find all the pairs!' },
  { name: 'Dusty Shelves',   cols: 4, rows: 3,
    text: 'More cards on the shelf. Remember where each symbol hides.' },
  { name: 'Reading Room',    cols: 4, rows: 4,
    text: 'Find pairs one after another for a combo bonus.' },
  { name: 'Glimpse of Ink',  cols: 5, rows: 4, peekMs: 2600,
    text: 'Every card is shown for a moment before it turns over. Memorise what you can!' },
  { name: 'Counted Steps',   cols: 5, rows: 4, moveLimit: 24,
    text: 'Only a few moves this time. Run out and the chapter closes.' },
  { name: 'The Long Aisle',  cols: 6, rows: 4,
    text: 'Twenty-four cards. Take your time and build a mental map.' },
  { name: 'Burning Candle',  cols: 6, rows: 4, timeLimit: 75,
    text: 'The candle is burning down. Clear the board before it goes out.' },
  { name: "Owl's Glance",    cols: 6, rows: 5, peekMs: 3200,
    text: 'Thirty cards, shown for a short glance. Look closely!' },
  { name: 'Restless Books',  cols: 6, rows: 5, shuffleEvery: 3,
    text: 'These books get restless: after every few misses, the face-down cards swap places!' },
  { name: 'Grand Archive',   cols: 6, rows: 6,
    text: 'Thirty-six cards: the biggest shelf in the library.' },
  { name: 'Midnight Bell',   cols: 6, rows: 6, timeLimit: 150, moveLimit: 48,
    text: 'The bell is about to strike. Watch both the clock and your moves.' },
  { name: 'Forbidden Wing',  cols: 6, rows: 6, timeLimit: 200, shuffleEvery: 4,
    text: 'The final chapter: restless cards AND a burning candle. Good luck, librarian.' }
].map(function (level, index) {
  level.number = index + 1;
  level.pairs = (level.cols * level.rows) / 2;
  return level;
});

const MISMATCH_MS = 850;        // how long two wrong cards stay visible
const RESULT_DELAY_MS = 900;    // pause before the results screen
const MATCH_POINTS = 100;       // points for every pair
const COMBO_POINTS = 50;        // extra points per combo step (2nd match in a row: +50, 3rd: +100…)
const TIME_BONUS_PER_SECOND = 10;
const MOVE_BONUS_PER_MOVE = 25;
const PAR_SECONDS_PER_PAIR = 5; // untimed levels: time bonus for beating pairs × 5 s

// Stars: compare your moves with the number of pairs
//   3 stars: moves ≤ pairs × 1.8      2 stars: moves ≤ pairs × 2.6
// On timed levels you also need time left (40% for 3 stars, 15% for 2).
const STAR_MOVES = [1.8, 2.6];
const STAR_TIME = [0.4, 0.15];

const STORAGE_KEY = 'retroverse:memory-match';

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

/* =========================================================
   2. GAME STATE
   ========================================================= */

const state = {
  // 'menu' | 'levels' | 'intro' | 'peek' | 'playing' | 'paused' | 'won' | 'lost'
  phase: 'menu',
  level: LEVELS[0],

  cards: [],          // one object per card: { symbol, faceUp, matched }
  firstPick: -1,      // index of the first card turned this move (-1 = none)
  secondPick: -1,     // index of the second card (only during a mismatch)
  locked: false,      // true while a wrong pair is showing: no more flips allowed

  moves: 0,
  pairsFound: 0,
  misses: 0,
  combo: 0,           // matches in a row
  bestCombo: 0,
  score: 0,
  lossReason: '',

  // Clock (milliseconds), started by the first flip
  clockStarted: false,
  startTime: 0,
  elapsedBefore: 0,
  clockRunning: false,

  cursor: 0,          // keyboard focus ring
  showCursor: false,
  layout: { cols: 3, rows: 2 },

  soundOn: true,
  // Saved progress: which levels are open, stars and best score per level
  progress: { unlocked: 1, levels: {} },
  lastResult: null
};

let mismatchTimer = null;
let peekTimer = null;
let resultTimer = null;
let lastTickSecond = -1;

/* =========================================================
   3. THE DECK
   ========================================================= */

// Fisher–Yates shuffle: walk backwards and swap each item with a random
// item at or before it. Every order is equally likely. (Shuffles in place.)
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = list[i];
    list[i] = list[j];
    list[j] = temp;
  }
  return list;
}

// Picks `pairs` different symbols, puts each in the deck twice, and shuffles
function createDeck(pairs) {
  const chosen = shuffle(SYMBOLS.slice()).slice(0, pairs);
  const deck = [];
  for (const symbol of chosen) {
    deck.push({ symbol: symbol.id, faceUp: false, matched: false });
    deck.push({ symbol: symbol.id, faceUp: false, matched: false });
  }
  return shuffle(deck);
}

function symbolById(id) {
  return SYMBOLS.find(function (symbol) { return symbol.id === id; });
}

// The complete <svg> for one symbol. All drawings share the dark ink outline.
function symbolSvg(id) {
  return '<svg viewBox="0 0 64 64" aria-hidden="true">' +
    '<g stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round">' + symbolById(id).art + '</g></svg>';
}

/* =========================================================
   4. GAME RULES
   ========================================================= */

// Shows the intro screen for a level and deals a fresh, face-down deck behind it
function startLevel(number) {
  clearTimers();
  state.level = LEVELS[number - 1];
  resetBoard();
  state.phase = 'intro';
  hideAllOverlays();
  showIntro();
}

// Starts play (after the intro). Peek levels show every card first.
function beginLevel() {
  clearTimers();
  if (state.phase !== 'intro') resetBoard(); // Restart: deal a new deck
  hideAllOverlays();
  if (state.level.peekMs) {
    state.phase = 'peek';
    state.cards.forEach(function (card) { card.faceUp = true; });
    updateAllCards();
    playSound('peek');
    peekTimer = setTimeout(endPeek, state.level.peekMs);
  } else {
    state.phase = 'playing';
  }
  updateHud();
}

function endPeek() {
  clearTimeout(peekTimer);
  peekTimer = null;
  if (state.phase !== 'peek') return;
  state.cards.forEach(function (card) { card.faceUp = false; });
  updateAllCards();
  playSound('flip');
  state.phase = 'playing';
}

function resetBoard() {
  state.cards = createDeck(state.level.pairs);
  state.firstPick = -1;
  state.secondPick = -1;
  state.locked = false;
  state.moves = 0;
  state.pairsFound = 0;
  state.misses = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.score = 0;
  state.lossReason = '';
  state.clockStarted = false;
  state.clockRunning = false;
  state.elapsedBefore = 0;
  state.cursor = 0;
  lastTickSecond = -1;
  renderBoard();
  updateHud();
}

// THE STATE MACHINE. A move has three stages:
//   1. no card picked        → this card becomes firstPick
//   2. one card picked       → this card is the second: compare them
//   3. a wrong pair showing  → locked: ignore every click until it turns back
// Returns true if the card was turned over.
function flipCard(index) {
  if (state.phase !== 'playing' || state.locked) return false;
  const card = state.cards[index];
  if (!card || card.faceUp || card.matched) return false;

  if (!state.clockStarted) startClock();
  card.faceUp = true;
  updateCard(index);
  playSound('flip');

  if (state.firstPick === -1) {         // stage 1
    state.firstPick = index;
    return true;
  }

  // stage 2: two cards are up, that's one move
  state.moves++;
  const first = state.cards[state.firstPick];
  if (first.symbol === card.symbol) {
    handleMatch(state.firstPick, index);
  } else {
    handleMismatch(state.firstPick, index);
  }
  updateHud();
  return true;
}

function handleMatch(a, b) {
  state.cards[a].matched = true;
  state.cards[b].matched = true;
  state.firstPick = -1;
  state.pairsFound++;
  state.combo++;
  state.bestCombo = Math.max(state.bestCombo, state.combo);

  const points = MATCH_POINTS + COMBO_POINTS * (state.combo - 1);
  state.score += points;
  updateCard(a);
  updateCard(b);
  showFloatingText(b, '+' + points + (state.combo > 1 ? '  combo ×' + state.combo : ''));
  playSound(state.combo > 1 ? 'combo' : 'match');

  if (state.pairsFound === state.level.pairs) {
    endLevel(true);
  } else {
    checkMoveLimit();
  }
}

function handleMismatch(a, b) {
  state.secondPick = b;
  state.locked = true;       // stage 3: nothing can be flipped until resolveMismatch
  state.combo = 0;
  state.misses++;
  markWrong(a);
  markWrong(b);
  playSound('miss');
  mismatchTimer = setTimeout(resolveMismatch, MISMATCH_MS);
}

// Turns a wrong pair back over and unlocks the board
function resolveMismatch() {
  clearTimeout(mismatchTimer);
  mismatchTimer = null;
  if (!state.locked) return;
  const a = state.firstPick;
  const b = state.secondPick;
  state.cards[a].faceUp = false;
  state.cards[b].faceUp = false;
  state.firstPick = -1;
  state.secondPick = -1;
  state.locked = false;
  updateCard(a);
  updateCard(b);

  if (state.level.shuffleEvery && state.misses % state.level.shuffleEvery === 0) {
    reshuffleHidden();
  }
  checkMoveLimit();
}

// "Restless Books" twist: the symbols of the face-down cards swap places.
// Matched cards stay where they are.
function reshuffleHidden() {
  const hidden = [];
  state.cards.forEach(function (card, index) {
    if (!card.matched && !card.faceUp) hidden.push(index);
  });
  const symbols = shuffle(hidden.map(function (index) { return state.cards[index].symbol; }));
  hidden.forEach(function (index, i) { state.cards[index].symbol = symbols[i]; });
  hidden.forEach(function (index) { renderCardFace(index); });
  playShuffleEffect();
  playSound('shuffle');
}

function checkMoveLimit() {
  const limit = state.level.moveLimit;
  if (limit && state.phase === 'playing' && state.moves >= limit && state.pairsFound < state.level.pairs) {
    state.lossReason = 'moves';
    endLevel(false);
  }
}

// Called every frame by the loop: has the candle burned out?
function checkTimeLimit() {
  if (state.phase !== 'playing' || !state.level.timeLimit) return;
  if (timeLeftMs() <= 0) {
    state.lossReason = 'time';
    endLevel(false);
  }
}

// Stars for a finished level (1 to 3)
function computeStars(level, moves, elapsed) {
  let stars = 1;
  if (moves <= Math.round(level.pairs * STAR_MOVES[0])) stars = 3;
  else if (moves <= Math.round(level.pairs * STAR_MOVES[1])) stars = 2;

  if (level.timeLimit) {
    const fractionLeft = Math.max(0, level.timeLimit * 1000 - elapsed) / (level.timeLimit * 1000);
    const timeStars = fractionLeft >= STAR_TIME[0] ? 3 : fractionLeft >= STAR_TIME[1] ? 2 : 1;
    stars = Math.min(stars, timeStars);
  }
  return stars;
}

// Bonus points added when a level is cleared
function computeBonuses(level, moves, elapsed) {
  const seconds = elapsed / 1000;
  const parSeconds = level.timeLimit || level.pairs * PAR_SECONDS_PER_PAIR;
  return {
    time: Math.max(0, Math.round((parSeconds - seconds) * TIME_BONUS_PER_SECOND)),
    moves: level.moveLimit ? Math.max(0, level.moveLimit - moves) * MOVE_BONUS_PER_MOVE : 0
  };
}

function endLevel(won) {
  stopClock();
  clearTimeout(mismatchTimer);
  mismatchTimer = null;
  state.locked = false;
  state.phase = won ? 'won' : 'lost';
  const elapsed = elapsedMs();
  const level = state.level;
  const result = { won: won, level: level.number, matchPoints: state.score, stars: 0, total: state.score, newBest: false, bonus: { time: 0, moves: 0 } };

  if (won) {
    result.bonus = computeBonuses(level, state.moves, elapsed);
    result.total = state.score + result.bonus.time + result.bonus.moves;
    result.stars = computeStars(level, state.moves, elapsed);
    state.score = result.total;

    // Save: best stars and best score are kept separately
    const saved = state.progress.levels[level.number] || { stars: 0, best: 0 };
    result.newBest = result.total > saved.best;
    state.progress.levels[level.number] = {
      stars: Math.max(saved.stars, result.stars),
      best: Math.max(saved.best, result.total)
    };
    state.progress.unlocked = Math.max(state.progress.unlocked, Math.min(LEVELS.length, level.number + 1));
    saveProgress();
    celebrate();
    playSound('win');
  } else {
    // Show where everything was
    state.cards.forEach(function (card) { card.faceUp = true; });
    updateAllCards();
    playSound('lose');
  }
  state.lastResult = result;
  updateHud();
  resultTimer = setTimeout(function () { showResult(result); }, RESULT_DELAY_MS);
}

function clearTimers() {
  clearTimeout(mismatchTimer);
  clearTimeout(peekTimer);
  clearTimeout(resultTimer);
  mismatchTimer = null;
  peekTimer = null;
  resultTimer = null;
}

/* =========================================================
   5. CLOCK
   A clock built on TIMESTAMPS: elapsed = time saved before +
   (now − when it was last started). Pausing just saves the time
   so far. (setTimeout is fine for short one-off delays, like
   turning a wrong pair back over, but it drifts as a clock.)
   ========================================================= */

function startClock() {
  state.clockStarted = true;
  state.clockRunning = true;
  state.startTime = performance.now();
}

function stopClock() {
  if (!state.clockRunning) return;
  state.elapsedBefore += performance.now() - state.startTime;
  state.clockRunning = false;
}

function elapsedMs() {
  return state.elapsedBefore + (state.clockRunning ? performance.now() - state.startTime : 0);
}

function timeLeftMs() {
  return state.level.timeLimit ? Math.max(0, state.level.timeLimit * 1000 - elapsedMs()) : Infinity;
}

function formatTime(ms) {
  const total = Math.ceil(ms / 1000);
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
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

// A soft rush of noise, like pages riffling
function whoosh(duration, volume) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / data.length;
    data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * t); // swells, then fades
  }
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

const SOUNDS = {
  flip:    function () { whoosh(0.09, 0.25); tone(700, 0, 0.05, 'triangle', 0.04, 900); },
  match:   function () { tone(784, 0, 0.18, 'sine', 0.12); tone(1175, 0.08, 0.3, 'sine', 0.1); },
  combo:   function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, i * 0.06, 0.22, 'sine', 0.09); }); },
  miss:    function () { tone(330, 0, 0.18, 'triangle', 0.07, 220); },
  shuffle: function () { whoosh(0.5, 0.35); tone(400, 0, 0.5, 'sine', 0.05, 1200); },
  peek:    function () { [1047, 1319, 1568].forEach(function (f, i) { tone(f, i * 0.05, 0.4, 'sine', 0.05); }); },
  tick:    function () { tone(1500, 0, 0.03, 'square', 0.025); },
  win:     function () { [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) { tone(f, i * 0.09, 0.3, 'triangle', 0.09); }); },
  lose:    function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, i * 0.16, 0.3, 'triangle', 0.08); }); },
  click:   function () { tone(900, 0, 0.04, 'square', 0.03); }
};

function playSound(name) {
  if (!state.soundOn) return;
  try { SOUNDS[name](); } catch (error) { /* sound is optional */ }
}

/* =========================================================
   7. DRAWING THE BOARD
   The cards are HTML elements built from the state.cards array.
   CSS does the 3D flip: adding the class "flipped" turns a card.
   ========================================================= */

const stage = document.getElementById('stage');
const board = document.getElementById('board');
let cardElements = [];

// Builds one card:  .card > .card-inner > (.card-back + .card-front)
function createCardElement(index) {
  const element = document.createElement('div');
  element.className = 'card';
  element.setAttribute('role', 'button');
  element.tabIndex = -1;
  element.dataset.index = String(index);
  element.innerHTML =
    '<div class="card-inner">' +
      '<div class="card-face card-back">' + CARD_BACK_ART + '</div>' +
      '<div class="card-face card-front"></div>' +
    '</div>';
  return element;
}

// Throws away the old cards and builds new ones from state.cards
function renderBoard() {
  board.textContent = '';
  cardElements = state.cards.map(function (card, index) {
    const element = createCardElement(index);
    board.appendChild(element);
    return element;
  });
  state.cards.forEach(function (card, index) {
    renderCardFace(index);
    updateCard(index);
  });
  fitBoard();
}

function renderCardFace(index) {
  const front = cardElements[index].querySelector('.card-front');
  front.innerHTML = symbolSvg(state.cards[index].symbol);
  front.dataset.symbol = state.cards[index].symbol;
}

// Makes one card element match its data
function updateCard(index) {
  const card = state.cards[index];
  const element = cardElements[index];
  if (!element) return;
  const showing = card.faceUp || card.matched;
  element.classList.toggle('flipped', showing);
  element.classList.toggle('matched', card.matched);
  element.classList.toggle('cursor', state.showCursor && state.cursor === index);
  element.setAttribute('aria-label', 'Card ' + (index + 1) + ': ' +
    (card.matched ? symbolById(card.symbol).name + ', matched' : showing ? symbolById(card.symbol).name : 'face down'));
}

function updateAllCards() {
  state.cards.forEach(function (card, index) { updateCard(index); });
}

// Re-plays a CSS animation by removing and re-adding its class
function restartAnimation(element, className) {
  element.classList.remove(className);
  void element.offsetWidth; // reading a size forces the browser to notice the removal
  element.classList.add(className);
}

function markWrong(index) {
  restartAnimation(cardElements[index], 'wrong');
}

function playShuffleEffect() {
  restartAnimation(board, 'shuffling');
}

// Fits the grid to the space available. On a tall screen the grid
// is turned (e.g. 6 × 4 becomes 4 × 6) so the cards can be bigger.
function fitBoard() {
  const level = state.level;
  const style = getComputedStyle(stage);
  const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  const width = stage.clientWidth - padX;
  // Height: from the top of the stage to the bottom of the window, leaving room for the buttons
  const top = stage.getBoundingClientRect().top + window.scrollY;
  const height = Math.max(300, Math.min(760, window.innerHeight - top - 74)) - padY;

  const portrait = height > width * 1.05;
  const cols = portrait ? Math.min(level.cols, level.rows) : Math.max(level.cols, level.rows);
  const rows = (level.cols * level.rows) / cols;
  state.layout = { cols: cols, rows: rows };

  const ASPECT = 0.74; // card width ÷ height (like a tarot card)
  const gap = width < 420 ? 6 : 10;
  const byWidth = (width - gap * (cols - 1)) / cols;
  const byHeight = ((height - gap * (rows - 1)) / rows) * ASPECT;
  const cardW = Math.floor(Math.max(34, Math.min(byWidth, byHeight, 128)));
  const cardH = Math.floor(cardW / ASPECT);

  board.style.setProperty('--cols', String(cols));
  board.style.setProperty('--card-w', cardW + 'px');
  board.style.setProperty('--card-h', cardH + 'px');
  board.style.setProperty('--gap', gap + 'px');
}

// "+150" floating up from a card
function showFloatingText(index, text) {
  if (reducedMotion) return;
  const cardRect = cardElements[index].getBoundingClientRect();
  const stageRect = stage.getBoundingClientRect();
  const label = document.createElement('div');
  label.className = 'float-text';
  label.textContent = text;
  label.style.left = (cardRect.left - stageRect.left + cardRect.width / 2) + 'px';
  label.style.top = (cardRect.top - stageRect.top + cardRect.height / 2) + 'px';
  stage.appendChild(label);
  setTimeout(function () { label.remove(); }, 1200);
}

// Gold sparkles all over the board
function celebrate() {
  if (reducedMotion) return;
  for (let i = 0; i < 26; i++) {
    const spark = document.createElement('div');
    spark.className = 'spark';
    spark.style.left = (8 + Math.random() * 84) + '%';
    spark.style.top = (15 + Math.random() * 75) + '%';
    spark.style.animationDelay = (Math.random() * 0.7) + 's';
    stage.appendChild(spark);
    setTimeout(function () { spark.remove(); }, 2500);
  }
}

// The loop: keeps the clock display up to date and checks the time limit
function gameLoop() {
  if (state.phase === 'playing') {
    checkTimeLimit();
    updateClockDisplay();
  }
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   8. INPUT
   ========================================================= */

// Mouse and touch: a click (or tap) on a card flips it.
// One listener on the board handles every card ("event delegation").
board.addEventListener('click', function (event) {
  const element = event.target.closest('.card');
  if (!element) return;
  const index = Number(element.dataset.index);
  if (state.showCursor) {
    state.showCursor = false;
    updateAllCards();
  }
  state.cursor = index;
  flipCard(index);
});

// Pointer Events: a slight "press" for both mouse and finger
board.addEventListener('pointerdown', function (event) {
  const element = event.target.closest('.card');
  if (element && state.phase === 'playing') getAudioContext();
});

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

const CURSOR_KEYS = {
  arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0]
};

function moveCursor(dx, dy) {
  const cols = state.layout.cols;
  const rows = state.layout.rows;
  const col = Math.max(0, Math.min(cols - 1, (state.cursor % cols) + dx));
  const row = Math.max(0, Math.min(rows - 1, Math.floor(state.cursor / cols) + dy));
  const previous = state.cursor;
  state.cursor = row * cols + col;
  state.showCursor = true;
  updateCard(previous);
  updateCard(state.cursor);
}

document.addEventListener('keydown', function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();

  if (key === 'm') { toggleSound(); return; }
  if (key === 'escape') { goBack(); return; }
  if (key === 'p') { togglePause(); return; }

  if (state.phase === 'menu') {
    if (key === 'enter' && !isInteractiveElement(event.target)) { event.preventDefault(); openLevels(); }
    return;
  }
  if (state.phase === 'intro') {
    if (key === 'enter' && !isInteractiveElement(event.target)) { event.preventDefault(); playSound('click'); beginLevel(); }
    if (key === 'r') beginLevel();
    return;
  }
  if (key === 'r' && ['peek', 'playing', 'paused', 'won', 'lost'].includes(state.phase)) {
    restartLevel();
    return;
  }

  if (state.phase !== 'playing' && state.phase !== 'peek') return;

  if (CURSOR_KEYS[key]) {
    event.preventDefault();
    const [dx, dy] = CURSOR_KEYS[key];
    moveCursor(dx, dy);
    return;
  }

  if ((key === ' ' || key === 'enter') && !isInteractiveElement(event.target)) {
    event.preventDefault();
    if (!state.showCursor) {
      state.showCursor = true;
      updateCard(state.cursor);
    }
    flipCard(state.cursor);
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
const levelsOverlay = document.getElementById('levels');
const introOverlay = document.getElementById('intro');
const pauseOverlay = document.getElementById('pause');
const resultOverlay = document.getElementById('result');
const soundButton = document.getElementById('sound-btn');
const pauseButton = document.getElementById('pause-btn');

function hideAllOverlays() {
  menuOverlay.hidden = true;
  levelsOverlay.hidden = true;
  introOverlay.hidden = true;
  pauseOverlay.hidden = true;
  resultOverlay.hidden = true;
}

function updateHud() {
  const level = state.level;
  document.getElementById('hud-level').textContent = String(level.number);
  document.getElementById('hud-moves').textContent = level.moveLimit
    ? state.moves + '/' + level.moveLimit
    : String(state.moves);
  document.getElementById('hud-pairs').textContent = state.pairsFound + '/' + level.pairs;
  document.getElementById('hud-score').textContent = String(state.score);
  updateClockDisplay();
  const inGame = ['peek', 'playing', 'paused'].includes(state.phase);
  pauseButton.disabled = !inGame;
  pauseButton.textContent = state.phase === 'paused' ? 'Resume' : 'Pause';
  document.getElementById('restart-btn').disabled = !['peek', 'playing', 'paused', 'won', 'lost', 'intro'].includes(state.phase);
}

function updateClockDisplay() {
  const timed = Boolean(state.level.timeLimit);
  document.getElementById('time-label').textContent = timed ? 'Candle' : 'Time';
  const ms = timed ? timeLeftMs() : elapsedMs();
  document.getElementById('hud-time').textContent = timed ? formatTime(ms) : formatTime(Math.floor(ms / 1000) * 1000);
  const warning = timed && state.phase === 'playing' && ms <= 10000;
  document.getElementById('time-stat').classList.toggle('warning', warning);
  // A tick every second in the last 10 seconds
  if (warning && state.clockRunning) {
    const second = Math.ceil(ms / 1000);
    if (second !== lastTickSecond) {
      lastTickSecond = second;
      playSound('tick');
    }
  }
}

function starsHtml(count, total) {
  let html = '';
  for (let i = 0; i < total; i++) html += '<span class="star' + (i < count ? ' earned' : '') + '"></span>';
  return html;
}

function totalStars() {
  return Object.values(state.progress.levels).reduce(function (sum, level) { return sum + (level.stars || 0); }, 0);
}

function twistLabel(level) {
  if (level.shuffleEvery && level.timeLimit) return 'Restless · Timed';
  if (level.timeLimit && level.moveLimit) return 'Timed · Moves';
  if (level.shuffleEvery) return 'Restless';
  if (level.timeLimit) return 'Timed';
  if (level.moveLimit) return 'Moves';
  if (level.peekMs) return 'Peek';
  return '';
}

// --- Screens ---

function openMenu() {
  clearTimers();
  stopClock();
  state.phase = 'menu';
  hideAllOverlays();
  document.getElementById('total-stars').textContent = String(totalStars());
  document.getElementById('max-stars').textContent = String(LEVELS.length * 3);
  menuOverlay.hidden = false;
  updateHud();
  document.getElementById('play-btn').focus({ preventScroll: true });
}

function openLevels() {
  clearTimers();
  stopClock();
  state.phase = 'levels';
  hideAllOverlays();
  buildLevelGrid();
  levelsOverlay.hidden = false;
  updateHud();
  playSound('click');
  const current = document.querySelector('.level-tile[data-level="' + Math.min(state.progress.unlocked, LEVELS.length) + '"]');
  if (current) current.focus({ preventScroll: true });
}

// The level select grid, built from the LEVELS array and saved progress
function buildLevelGrid() {
  const grid = document.getElementById('level-grid');
  grid.textContent = '';
  for (const level of LEVELS) {
    const locked = level.number > state.progress.unlocked;
    const saved = state.progress.levels[level.number];
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'level-tile';
    tile.dataset.level = String(level.number);
    tile.disabled = locked;
    const twist = twistLabel(level);
    tile.innerHTML =
      '<span class="twist">' + twist + '</span>' +
      '<span class="num">' + level.number + '</span>' +
      '<span class="name">' + level.name + '</span>' +
      (locked
        ? '<span class="lock" aria-hidden="true"></span>'
        : '<span class="tile-stars">' + starsHtml(saved ? saved.stars : 0, 3) + '</span>');
    tile.setAttribute('aria-label', 'Level ' + level.number + ', ' + level.name +
      (locked ? ', locked' : ', ' + (saved ? saved.stars : 0) + ' of 3 stars'));
    tile.addEventListener('click', function () {
      if (level.number > state.progress.unlocked) return; // locked
      playSound('click');
      startLevel(level.number);
    });
    grid.appendChild(tile);
  }
}

function showIntro() {
  const level = state.level;
  document.getElementById('intro-eyebrow').textContent = 'Chapter ' + level.number + ' of ' + LEVELS.length;
  document.getElementById('intro-title').textContent = level.name;
  document.getElementById('intro-text').textContent = level.text;
  const rules = ['<li><b>' + level.cols * level.rows + '</b> cards · <b>' + level.pairs + '</b> pairs</li>'];
  if (level.peekMs) rules.push('<li>A <b>' + (level.peekMs / 1000).toFixed(1) + ' s</b> peek at the start</li>');
  if (level.moveLimit) rules.push('<li>Only <b>' + level.moveLimit + '</b> moves</li>');
  if (level.timeLimit) rules.push('<li><b>' + formatTime(level.timeLimit * 1000) + '</b> of candle light (starts on your first flip)</li>');
  if (level.shuffleEvery) rules.push('<li>Cards swap places after every <b>' + level.shuffleEvery + '</b> misses</li>');
  rules.push('<li>3 stars: <b>' + Math.round(level.pairs * STAR_MOVES[0]) + '</b> moves or fewer</li>');
  document.getElementById('intro-rules').innerHTML = rules.join('');
  introOverlay.hidden = false;
  updateHud();
  document.getElementById('intro-start').focus({ preventScroll: true });
}

function showResult(result) {
  resultTimer = null;
  const level = LEVELS[result.level - 1];
  document.getElementById('result-title').textContent = result.won
    ? (result.level === LEVELS.length ? 'The Library Is Yours!' : 'Chapter Complete!')
    : (state.lossReason === 'time' ? 'The Candle Burned Out' : 'Out of Moves');
  document.getElementById('result-stars').innerHTML = starsHtml(result.stars, 3).replace(/class="star/g, 'class="star big');
  document.getElementById('result-score').textContent = String(result.total);
  document.getElementById('new-best').hidden = !result.newBest;

  const rows = [
    ['Pairs', state.pairsFound + ' / ' + level.pairs],
    ['Moves', String(state.moves)],
    ['Best combo', '×' + state.bestCombo],
    ['Matches + combos', String(result.matchPoints)]
  ];
  if (result.won) {
    rows.push(['Time bonus', '+' + result.bonus.time]);
    if (level.moveLimit) rows.push(['Moves left bonus', '+' + result.bonus.moves]);
  }
  document.getElementById('result-breakdown').innerHTML = rows.map(function (row) {
    return '<li><span>' + row[0] + '</span><span>' + row[1] + '</span></li>';
  }).join('');

  const nextButton = document.getElementById('next-btn');
  nextButton.hidden = !result.won || result.level >= LEVELS.length;
  resultOverlay.hidden = false;
  const focusTarget = nextButton.hidden ? document.getElementById('retry-btn') : nextButton;
  focusTarget.focus({ preventScroll: true });
}

// --- Actions ---

function restartLevel() {
  playSound('click');
  clearTimers();
  state.phase = 'restarting';
  beginLevel();
}

function nextLevel() {
  if (state.level.number < LEVELS.length) startLevel(state.level.number + 1);
}

function togglePause() {
  if (state.phase === 'playing') {
    // A wrong pair that is still showing is turned over first
    if (state.locked) resolveMismatch();
    if (state.phase !== 'playing') return; // that may have ended the level
    stopClock();
    state.phase = 'paused';
    pauseOverlay.hidden = false;
    document.getElementById('resume-btn').focus({ preventScroll: true });
  } else if (state.phase === 'paused') {
    if (state.clockStarted) {
      state.clockRunning = true;
      state.startTime = performance.now();
    }
    state.phase = 'playing';
    pauseOverlay.hidden = true;
  } else {
    return;
  }
  playSound('click');
  updateHud();
}

// Esc: one screen back
function goBack() {
  if (state.phase === 'levels') openMenu();
  else if (state.phase !== 'menu') openLevels();
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  saveProgress();
  playSound('click');
}

// --- Saving and loading (localStorage keeps data between visits) ---

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1,
      unlocked: state.progress.unlocked,
      levels: state.progress.levels,
      soundOn: state.soundOn
    }));
  } catch (error) { /* storage blocked: progress lasts until the page closes */ }
}

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || saved.version !== 1) return;
    if (Number.isInteger(saved.unlocked)) {
      state.progress.unlocked = Math.max(1, Math.min(LEVELS.length, saved.unlocked));
    }
    if (saved.levels && typeof saved.levels === 'object') state.progress.levels = saved.levels;
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
  } catch (error) { /* start fresh */ }
}

document.getElementById('play-btn').addEventListener('click', openLevels);
document.getElementById('levels-back').addEventListener('click', function () { playSound('click'); openMenu(); });
document.getElementById('intro-start').addEventListener('click', function () { playSound('click'); beginLevel(); });
document.getElementById('intro-back').addEventListener('click', openLevels);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('next-btn').addEventListener('click', function () { playSound('click'); nextLevel(); });
document.getElementById('retry-btn').addEventListener('click', restartLevel);
document.getElementById('result-levels-btn').addEventListener('click', openLevels);
document.getElementById('result-menu-btn').addEventListener('click', function () { playSound('click'); openMenu(); });
pauseButton.addEventListener('click', togglePause);
document.getElementById('restart-btn').addEventListener('click', function () {
  if (state.phase === 'intro') beginLevel();
  else restartLevel();
});
document.getElementById('levels-btn').addEventListener('click', openLevels);
soundButton.addEventListener('click', toggleSound);

/* =========================================================
   10. START-UP
   ========================================================= */

loadProgress();
soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
soundButton.setAttribute('aria-pressed', String(state.soundOn));
// A face-down deck behind the title screen, for atmosphere
state.level = LEVELS[Math.min(state.progress.unlocked, LEVELS.length) - 1];
resetBoard();
openMenu();
requestAnimationFrame(gameLoop);
