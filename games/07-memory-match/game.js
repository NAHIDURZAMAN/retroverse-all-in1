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

// The 50 levels ("chapters"). cols × rows is the LANDSCAPE layout;
// on tall phone screens the grid is turned around automatically.
//   peekMs:       show every card for a moment before the start
//   moveLimit:    lose if you run out of moves
//   timeLimit:    seconds to clear the board (the clock starts on the first flip)
//   shuffleEvery: after this many misses, the face-down cards swap places
//   shape:        a picture of the table ('#' = card, '.' = gap) instead of cols × rows
//   group: 3      cards come in threes
//   cursed:       number of inkblot cards with no twin (flipping one costs a move)
//   chains:       { groups, after }: that many sets stay chained until `after` sets are found
//   order:        sets must be found in the order shown
//   wanted:       only this many marked symbols have to be found
//   colours:      every symbol comes in two colours: symbol AND colour must match
//   swapEvery:    after this many misses two face-down cards visibly trade places
//   walkEvery:    after this many misses every face-down card moves one place on
//   missLimit:    lose after this many wrong turns
//   rival:        { memory, recall }: a ghost takes turns with you; find more sets than it
const SHAPES = {
  diamond:   ['..##..', '.####.', '######', '######', '.####.', '..##..'],
  ring:      ['######', '#....#', '#....#', '#....#', '######'],
  cross:     ['.##.', '.##.', '####', '####', '.##.', '.##.'],
  pyramid:   ['..##..', '.####.', '######', '######'],
  heart:     ['.#..#.', '######', '######', '.####.', '..##..'],
  towers:    ['##..##', '##..##', '##..##', '######', '##..##'],
  hourglass: ['######', '.####.', '..##..', '.####.', '######'],
  stairs:    ['#.....', '##....', '###...', '####..', '#####.', '######'],
  lantern:   ['..##..', '.####.', '######', '######', '.####.', '.####.'],
  globe:     ['.####.', '######', '######', '######', '######', '.####.'],
  dome:      ['.####.', '######', '######', '######', '######', '######']
};

// Level screen headings: [name, last level of the tier]
const TIERS = [['Beginner', 6], ['Easy', 12], ['Normal', 18], ['Advanced', 25],
  ['Expert', 31], ['Master', 37], ['Challenge', 44], ['Ultimate', 50]];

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
    text: 'The final chapter: restless cards AND a burning candle. Good luck, librarian.' },

  // --- Normal ---
  { name: 'Three of a Kind', cols: 4, rows: 3, group: 3,
    text: 'These spell cards come in threes. Turn over three of the same symbol to keep them.' },
  { name: 'Diamond Desk',    shape: 'diamond',
    text: 'A diamond-shaped table. Use its corners as landmarks.' },
  { name: 'Spilled Ink',     cols: 5, rows: 4, cursed: 2,
    text: 'Two cards are cursed inkblots with no twin. Touching one costs an extra move: remember where they are.' },
  { name: 'Chained Tomes',   cols: 4, rows: 4, chains: { groups: 3, after: 2 },
    text: 'Some books are chained shut. Find two pairs elsewhere and the chains fall off.' },
  { name: "Librarian's List", cols: 4, rows: 3, order: true,
    text: 'Return the pairs in the order on the list. The strip above the cards shows which one is next.' },
  { name: 'Ghostly Guest',   cols: 6, rows: 3, rival: { memory: 3, recall: 0.5 },
    text: 'A forgetful ghost takes turns with you. A match earns another turn. Finish with more pairs than the ghost.' },
  // --- Advanced ---
  { name: 'Two Inks',        cols: 4, rows: 4, colours: true,
    text: 'Each symbol comes in gold ink and in violet ink. Both the symbol and the ink must match.' },
  { name: 'Trading Places',  cols: 5, rows: 4, swapEvery: 2,
    text: 'After every second miss two hidden cards trade places. They glow as they move, so follow them.' },
  { name: 'Treasure Index',  cols: 6, rows: 4, wanted: 3, moveLimit: 30,
    text: 'Only the three pairs on the index matter. Find them before your moves run out.' },
  { name: 'Heart of Stories', shape: 'heart', peekMs: 2000,
    text: 'A heart of twenty cards, shown only briefly.' },
  { name: 'Moving Walkway',  cols: 4, rows: 4, walkEvery: 3,
    text: 'After every third miss each hidden card steps one place along, reading left to right. The last wraps to the first.' },
  { name: 'Careful Hands',   cols: 5, rows: 4, missLimit: 14,
    text: 'These pages are fragile. Too many wrong turns and the chapter closes.' },
  { name: 'Triple Shelf',    cols: 6, rows: 3, group: 3, peekMs: 3500,
    text: 'Six sets of three, with a short glance first.' },
  // --- Expert ---
  { name: 'Ring of Order',   shape: 'ring', order: true, peekMs: 3000,
    text: 'A ring of books, to be returned in list order.' },
  { name: 'Cursed Crossing', shape: 'cross', cursed: 2, timeLimit: 90,
    text: 'A crossroads with two inkblots, lit by a single candle.' },
  { name: 'Hourglass Duel',  shape: 'hourglass', rival: { memory: 5, recall: 0.6 },
    text: 'The ghost remembers a little more now. Beat it on the hourglass table.' },
  { name: 'Iron Bindings',   cols: 6, rows: 5, chains: { groups: 6, after: 6 }, moveLimit: 42,
    text: 'Six pairs are chained until you find six others, and your moves are counted.' },
  { name: 'Ink Alchemy',     cols: 6, rows: 4, colours: true, timeLimit: 130,
    text: 'Two inks and one candle. Look at the colour as well as the symbol.' },
  { name: 'Spiral Stairs',   shape: 'stairs', group: 3, moveLimit: 36,
    text: 'Seven sets of three climb the stairs.' },
  // --- Master ---
  { name: 'Shifting Pyramid', shape: 'pyramid', swapEvery: 1,
    text: 'Every miss makes two hidden cards trade places. Watch the glow.' },
  { name: 'Twin Towers',     shape: 'towers', timeLimit: 110, peekMs: 2000,
    text: 'Two towers of books, one short candle.' },
  { name: 'Secret Catalogue', shape: 'globe', wanted: 4, cursed: 4, moveLimit: 44,
    text: 'Four inkblots guard four wanted pairs.' },
  { name: 'Triple Inks',     cols: 6, rows: 4, group: 3, colours: true,
    text: 'Sets of three, in two inks. Gold and violet never mix.' },
  { name: 'Endless Walk',    cols: 6, rows: 3, walkEvery: 2,
    text: 'After every second miss all hidden cards step one place along.' },
  { name: 'Lantern Rival',   shape: 'lantern', rival: { memory: 6, recall: 0.65 },
    text: 'Thirteen pairs and a sharper ghost.' },
  // --- Challenge ---
  { name: 'The Long List',   cols: 6, rows: 4, order: true, peekMs: 3500,
    text: 'Twelve pairs, strictly in order.' },
  { name: 'Glass Floor',     cols: 6, rows: 5, cursed: 2, missLimit: 24, peekMs: 2000,
    text: 'Few mistakes allowed, and two inkblots to step around.' },
  { name: 'Blotted Triples', cols: 5, rows: 4, group: 3, cursed: 2, timeLimit: 140,
    text: 'Six sets of three and two inkblots against the candle.' },
  { name: 'Dancing Inks',    cols: 6, rows: 5, colours: true, swapEvery: 3,
    text: 'Two inks, and the cards trade places.' },
  { name: 'Chain Walk',      cols: 6, rows: 6, chains: { groups: 6, after: 6 }, walkEvery: 4,
    text: 'Chained books on a moving floor.' },
  { name: 'Diamond Dash',    shape: 'diamond', timeLimit: 90, moveLimit: 32,
    text: 'The diamond again, now against both candle and counter.' },
  { name: 'Phantom Scholar', cols: 6, rows: 5, rival: { memory: 7, recall: 0.7 },
    text: 'The ghost has been studying. Fifteen pairs, most wins.' },
  // --- Ultimate ---
  { name: 'Inked Orders',    cols: 6, rows: 4, order: true, colours: true,
    text: 'The list asks for a symbol in a certain ink. Read it closely.' },
  { name: 'Thirty-Six Sisters', cols: 6, rows: 6, group: 3, missLimit: 48, peekMs: 4000,
    text: 'Twelve sets of three on the biggest shelf.' },
  { name: 'Hex of the Wing', cols: 6, rows: 6, cursed: 4, chains: { groups: 5, after: 5 }, swapEvery: 3,
    text: 'Inkblots, chains and trading places together.' },
  { name: 'Master Phantom',  shape: 'dome', colours: true, rival: { memory: 6, recall: 0.65 },
    text: 'Seventeen pairs in two inks against the master ghost.' },
  { name: 'Ordered Triples', cols: 6, rows: 5, group: 3, order: true, peekMs: 4500,
    text: 'Ten sets of three, returned in the order on the list.' },
  { name: 'The Last Page',   cols: 6, rows: 6, colours: true, cursed: 4, chains: { groups: 4, after: 6 }, walkEvery: 5, timeLimit: 240,
    text: 'Everything the library knows: two inks, inkblots, chains, a walking floor and the final candle.' }
].map(function (level, index) {
  level.number = index + 1;
  if (level.shape) {
    level.mask = SHAPES[level.shape];
    level.cols = level.mask[0].length;
    level.rows = level.mask.length;
  }
  level.size = level.mask ? level.mask.join('').split('#').length - 1 : level.cols * level.rows;
  level.group = level.group || 2;
  level.cursed = level.cursed || 0;
  level.pairs = (level.size - level.cursed) / level.group; // number of sets to find
  level.tier = TIERS.find(function (tier) { return level.number <= tier[1]; })[0];
  return level;
});

const MISMATCH_MS = 850;        // how long two wrong cards stay visible
const RESULT_DELAY_MS = 900;    // pause before the results screen
const GHOST_MS = 750;           // pause before each card the rival ghost turns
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
  positions: [],      // grid column and row of every card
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

  cardsFound: 0,      // sets cleared by anyone (opens chains)
  rivalFound: 0,      // sets taken by the ghost
  turn: 'you',        // 'you' | 'ghost'
  ghostMemory: [],    // card positions the ghost still remembers
  order: [],          // symbol ids in the order they must be found
  wanted: [],         // symbol ids that have to be found
  lastMoves: [],      // [from, to] for cards that just changed places
  shuffles: 0,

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
let ghostTimer = null;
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

// Picks `sets` different symbols, puts each in the deck `group` times, and shuffles.
// With two inks, a card's symbol is written "moon" or "moon~violet".
function createDeck(sets, group, colours, cursed) {
  let ids = shuffle(SYMBOLS.map(function (symbol) { return symbol.id; }));
  if (colours) {
    ids = [];
    shuffle(SYMBOLS.slice()).slice(0, Math.ceil(sets / 2)).forEach(function (symbol) {
      ids.push(symbol.id, symbol.id + '~violet');
    });
  }
  const deck = [];
  ids.slice(0, sets).forEach(function (id) {
    for (let k = 0; k < (group || 2); k++) deck.push({ symbol: id, faceUp: false, matched: false });
  });
  for (let k = 0; k < (cursed || 0); k++) deck.push({ symbol: 'inkblot', faceUp: false, matched: false, cursed: true });
  return shuffle(deck);
}

const INKBLOT = { id: 'inkblot', name: 'Cursed inkblot', art:
  '<path d="M32 8c8 0 7 10 14 11s12 6 8 13 6 14-2 19-12-2-18 4-14 3-15-5-14-6-11-14 2-8 5-15 11-13 19-13z" fill="#111" />' +
  '<circle cx="25" cy="30" r="4" fill="#ff5252" stroke="none"/><circle cx="40" cy="30" r="4" fill="#ff5252" stroke="none"/>' +
  '<circle cx="55" cy="55" r="4" fill="#111"/>' };

function symbolById(id) {
  if (id === 'inkblot') return INKBLOT;
  return SYMBOLS.find(function (symbol) { return symbol.id === id.split('~')[0]; });
}

function symbolName(id) {
  if (!state.level.colours || id === 'inkblot') return symbolById(id).name;
  return (id.indexOf('~') > 0 ? 'Violet ' : 'Gold ') + symbolById(id).name;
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
  const level = state.level;
  state.cards = createDeck(level.pairs, level.group, level.colours, level.cursed);
  state.firstPick = -1;
  state.locked = false;
  state.moves = 0;
  state.pairsFound = 0;
  state.cardsFound = 0;
  state.rivalFound = 0;
  state.turn = 'you';
  state.ghostMemory = [];
  state.lastMoves = [];
  state.shuffles = 0;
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

  const symbols = shuffle(Array.from(new Set(state.cards.filter(function (card) {
    return !card.cursed;
  }).map(function (card) { return card.symbol; }))));
  state.order = level.order ? symbols : [];
  state.wanted = level.wanted ? symbols.slice(0, level.wanted) : [];
  if (level.chains) {
    const chained = symbols.filter(function (id) { return state.wanted.indexOf(id) < 0; });
    // In list order the chained sets must come after the chains have opened
    (level.order ? symbols.slice(level.chains.after) : chained).slice(0, level.chains.groups).forEach(function (id) {
      state.cards.forEach(function (card) { if (card.symbol === id) card.chained = true; });
    });
  }
  renderBoard();
  updateHud();
}

// How many sets have to be found to clear this level
function goalCount() {
  return state.level.wanted || state.level.pairs;
}

// Cards turned up but not yet kept
function openCards() {
  const open = [];
  state.cards.forEach(function (card, index) { if (card.faceUp && !card.matched) open.push(index); });
  return open;
}

// THE STATE MACHINE. A move has three stages:
//   1. no card picked        → this card becomes firstPick
//   2. some cards picked     → compare them with this one (a set is 2 or 3 cards)
//   3. a wrong set showing   → locked: ignore every click until it turns back
// Returns true if the card was turned over. `byGhost` is the rival's turn.
function flipCard(index, byGhost) {
  if (state.phase !== 'playing' || state.locked) return false;
  if ((state.turn === 'ghost') !== Boolean(byGhost)) return false;
  const card = state.cards[index];
  if (!card || card.faceUp || card.matched || card.chained) return false;

  if (!state.clockStarted) startClock();
  card.faceUp = true;
  updateCard(index);
  playSound('flip');
  if (state.level.rival) rememberCard(index);

  const open = openCards();
  if (card.cursed) {                    // an inkblot: the move is wasted, and one more
    state.moves += 2;
    handleMismatch(open);
  } else if (open.length === 1) {       // stage 1
    state.firstPick = index;
    return true;
  } else if (open.some(function (i) { return state.cards[i].symbol !== card.symbol; })) {
    state.moves++;
    handleMismatch(open);
  } else if (open.length === state.level.group) {
    state.moves++;
    if (state.level.order && card.symbol !== state.order[state.pairsFound]) handleMismatch(open);
    else handleMatch(open);
  }
  updateHud();
  return true;
}

function handleMatch(open) {
  const last = open[open.length - 1];
  const symbol = state.cards[last].symbol;
  const ghost = state.turn === 'ghost';
  open.forEach(function (i) { state.cards[i].matched = true; });
  state.firstPick = -1;
  state.cardsFound++;
  if (ghost) {
    state.rivalFound++;
    playSound('miss');
  } else {
    if (!state.level.wanted || state.wanted.indexOf(symbol) >= 0) state.pairsFound++;
    state.combo++;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const points = MATCH_POINTS + COMBO_POINTS * (state.combo - 1);
    state.score += points;
    showFloatingText(last, '+' + points + (state.combo > 1 ? '  combo ×' + state.combo : ''));
    playSound(state.combo > 1 ? 'combo' : 'match');
  }
  open.forEach(updateCard);
  openChains();

  if (state.level.rival) {
    if (state.cardsFound === state.level.pairs) {
      const won = state.pairsFound > state.rivalFound;
      if (!won) state.lossReason = 'rival';
      endLevel(won);
    } else if (ghost) {
      scheduleGhost();
    }
  } else if (state.pairsFound === goalCount()) {
    endLevel(true);
  } else {
    checkMoveLimit();
  }
}

function openChains() {
  const chains = state.level.chains;
  if (!chains || state.cardsFound < chains.after) return;
  state.cards.forEach(function (card, index) {
    if (!card.chained) return;
    card.chained = false;
    updateCard(index);
  });
}

function handleMismatch(open) {
  state.locked = true;       // stage 3: nothing can be flipped until resolveMismatch
  state.combo = 0;
  state.misses++;
  open.forEach(markWrong);
  playSound('miss');
  mismatchTimer = setTimeout(resolveMismatch, MISMATCH_MS);
}

// Turns a wrong set back over and unlocks the board
function resolveMismatch() {
  clearTimeout(mismatchTimer);
  mismatchTimer = null;
  if (!state.locked) return;
  openCards().forEach(function (i) {
    state.cards[i].faceUp = false;
    updateCard(i);
  });
  state.firstPick = -1;
  state.locked = false;
  state.lastMoves = [];

  const level = state.level;
  const every = function (n) { return n && state.misses % n === 0; };
  if (every(level.shuffleEvery)) reshuffleHidden();
  if (every(level.swapEvery)) swapHidden();
  if (every(level.walkEvery)) walkHidden();
  if (level.missLimit && state.misses >= level.missLimit && state.phase === 'playing') {
    state.lossReason = 'misses';
    endLevel(false);
    return;
  }
  checkMoveLimit();
  if (level.rival && state.phase === 'playing') {
    state.turn = state.turn === 'you' ? 'ghost' : 'you';
    if (state.turn === 'ghost') scheduleGhost();
  }
  updateHud();
}

function hiddenCards() {
  const hidden = [];
  state.cards.forEach(function (card, index) {
    if (!card.matched && !card.faceUp) hidden.push(index);
  });
  return hidden;
}

// "Restless Books" twist: the symbols of the face-down cards swap places.
// Matched cards stay where they are.
function reshuffleHidden() {
  const hidden = hiddenCards();
  const faces = shuffle(hidden.map(function (index) { return cardFace(index); }));
  hidden.forEach(function (index, i) { setCardFace(index, faces[i]); });
  state.shuffles++;
  state.ghostMemory = [];
  playShuffleEffect();
  playSound('shuffle');
}

// The part of a card that travels when cards change places
function cardFace(index) {
  const card = state.cards[index];
  return { symbol: card.symbol, cursed: Boolean(card.cursed), chained: Boolean(card.chained) };
}

function setCardFace(index, face) {
  Object.assign(state.cards[index], face);
  renderCardFace(index);
  updateCard(index);
}

// Moves card faces along [from, to] pairs and shows where they went
function moveFaces(moves) {
  const faces = moves.map(function (move) { return cardFace(move[0]); });
  moves.forEach(function (move, i) {
    setCardFace(move[1], faces[i]);
    restartAnimation(cardElements[move[1]], 'moved');
  });
  state.lastMoves = moves;
  state.ghostMemory = state.ghostMemory.map(function (at) {
    const move = moves.find(function (m) { return m[0] === at; });
    return move ? move[1] : at;
  });
  playSound('shuffle');
}

function swapHidden() {
  const hidden = shuffle(hiddenCards());
  if (hidden.length >= 2) moveFaces([[hidden[0], hidden[1]], [hidden[1], hidden[0]]]);
}

function walkHidden() {
  const hidden = hiddenCards();
  if (hidden.length >= 2) {
    moveFaces(hidden.map(function (from, i) { return [from, hidden[(i + 1) % hidden.length]]; }));
  }
}

/* ---------- The rival ghost ---------- */
function rememberCard(index) {
  state.ghostMemory = state.ghostMemory.filter(function (at) { return at !== index; });
  state.ghostMemory.push(index);
  if (state.ghostMemory.length > state.level.rival.memory) state.ghostMemory.shift();
}

function scheduleGhost() {
  clearTimeout(ghostTimer);
  ghostTimer = setTimeout(ghostStep, GHOST_MS);
}

// The ghost turns one card: a remembered partner if it can recall one, otherwise any card
function ghostStep() {
  clearTimeout(ghostTimer);
  ghostTimer = null;
  if (state.phase !== 'playing' || state.turn !== 'ghost' || state.locked) return false;
  const hidden = hiddenCards().filter(function (i) { return !state.cards[i].chained; });
  const known = state.ghostMemory.filter(function (i) { return hidden.indexOf(i) >= 0 && !state.cards[i].cursed; });
  const open = openCards();
  let pick = -1;
  if (Math.random() < state.level.rival.recall) {
    const found = known.find(function (i) {
      const symbol = state.cards[i].symbol;
      return open.length ? symbol === state.cards[open[0]].symbol
        : known.some(function (j) { return j !== i && state.cards[j].symbol === symbol; });
    });
    if (found !== undefined) pick = found;
  }
  if (pick < 0) {
    const unknown = hidden.filter(function (i) { return state.ghostMemory.indexOf(i) < 0; });
    const pool = unknown.length ? unknown : hidden;
    pick = pool[Math.floor(Math.random() * pool.length)];
  }
  flipCard(pick, true);
  if (state.phase === 'playing' && state.turn === 'ghost' && !state.locked && openCards().length) scheduleGhost();
  return true;
}

function checkMoveLimit() {
  const limit = state.level.moveLimit;
  if (limit && state.phase === 'playing' && state.moves >= limit && state.pairsFound < goalCount()) {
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

// The most moves that still earn `stars` (2 or 3) stars
function starMoves(level, stars) {
  let factor = STAR_MOVES[3 - stars];
  if (level.group === 3) factor = stars === 3 ? 3.2 : 4.6;
  if (level.order) factor = stars === 3 ? (level.group === 3 ? 4 : 2.4) : (level.group === 3 ? 5.5 : 3.2);
  if (level.wanted) factor = stars === 3 ? 0.9 : 1.4;
  return Math.round(level.pairs * factor);
}

// Stars for a finished level (1 to 3)
function computeStars(level, moves, elapsed) {
  let stars = 1;
  if (moves <= starMoves(level, 3)) stars = 3;
  else if (moves <= starMoves(level, 2)) stars = 2;
  if (level.rival) {
    // A duel is judged by how far ahead of the ghost you finish
    const lead = state.pairsFound - state.rivalFound;
    stars = lead >= Math.ceil(level.pairs * 0.4) ? 3 : lead >= 3 ? 2 : 1;
  }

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
  clearTimeout(ghostTimer);
  mismatchTimer = null;
  state.locked = false;
  state.turn = 'you';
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
  clearTimeout(ghostTimer);
  ghostTimer = null;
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
  board.classList.toggle('two-inks', Boolean(state.level.colours));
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
  const id = state.cards[index].symbol;
  front.innerHTML = symbolSvg(id);
  front.dataset.symbol = id;
  front.classList.toggle('violet', id.indexOf('~violet') > 0);
  front.classList.toggle('cursed', id === 'inkblot');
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
  element.classList.toggle('chained', Boolean(card.chained));
  element.setAttribute('aria-label', 'Card ' + (index + 1) + ': ' +
    (card.matched ? symbolName(card.symbol) + ', matched' : showing ? symbolName(card.symbol) : card.chained ? 'chained' : 'face down'));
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
  let cols = portrait ? Math.min(level.cols, level.rows) : Math.max(level.cols, level.rows);
  let rows = level.size / cols;
  state.positions = state.cards.map(function (card, i) { return { c: i % cols, r: Math.floor(i / cols) }; });
  if (level.mask) {
    // A shaped table is turned by swapping its rows and columns
    const turn = portrait ? level.cols > level.rows : level.rows > level.cols;
    cols = turn ? level.rows : level.cols;
    rows = turn ? level.cols : level.rows;
    const spots = [];
    level.mask.forEach(function (line, r) {
      for (let c = 0; c < line.length; c++) {
        if (line[c] === '#') spots.push(turn ? { c: r, r: c } : { c: c, r: r });
      }
    });
    spots.sort(function (a, b) { return a.r - b.r || a.c - b.c; });
    state.positions = spots;
  }
  state.layout = { cols: cols, rows: rows };
  cardElements.forEach(function (element, i) {
    const spot = state.positions[i];
    element.style.gridColumn = String(spot.c + 1);
    element.style.gridRow = String(spot.r + 1);
  });

  const ASPECT = 0.74; // card width ÷ height (like a tarot card)
  const gap = width < 340 ? 4 : width < 420 ? 6 : 10;
  const byWidth = (width - gap * (cols - 1)) / cols;
  const byHeight = ((height - gap * (rows - 1)) / rows) * ASPECT;
  // Never narrower than a fingertip while the width allows it (the page can scroll)
  const cardW = Math.floor(Math.max(34, Math.min(44, byWidth), Math.min(byWidth, byHeight, 128)));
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

// The next card in that direction; on shaped tables gaps are stepped over
function moveCursor(dx, dy) {
  const from = state.positions[state.cursor];
  const previous = state.cursor;
  let best = -1;
  let bestCost = Infinity;
  state.positions.forEach(function (spot, i) {
    const along = (spot.c - from.c) * dx + (spot.r - from.r) * dy;
    const across = Math.abs((spot.c - from.c) * dy) + Math.abs((spot.r - from.r) * dx);
    const cost = across * 10 + along;
    if (along > 0 && (across === 0 || state.level.mask) && cost < bestCost) { best = i; bestCost = cost; }
  });
  if (best >= 0) state.cursor = best;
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
  document.getElementById('hud-pairs').textContent = state.pairsFound + '/' + goalCount();
  document.getElementById('pairs-label').textContent = level.group === 3 ? 'Sets' : 'Pairs';
  updateGoalStrip();
  document.getElementById('hud-score').textContent = String(state.score);
  updateClockDisplay();
  const inGame = ['peek', 'playing', 'paused'].includes(state.phase);
  pauseButton.disabled = !inGame;
  pauseButton.textContent = state.phase === 'paused' ? 'Resume' : 'Pause';
  document.getElementById('restart-btn').disabled = !['peek', 'playing', 'paused', 'won', 'lost', 'intro'].includes(state.phase);
}

// The line above the cards that tells what this level asks for right now
function updateGoalStrip() {
  const level = state.level;
  const strip = document.getElementById('goal');
  const chip = function (id) {
    return '<span class="chip' + (id.indexOf('~violet') > 0 ? ' violet' : '') + '" title="' + symbolName(id) + '">' + symbolSvg(id) + '</span>';
  };
  const parts = [];
  if (level.order) {
    parts.push('<span>Next:</span>' + state.order.slice(state.pairsFound, state.pairsFound + 4).map(chip).join(''));
  }
  if (level.wanted) {
    parts.push('<span>Find:</span>' + state.wanted.filter(function (id) {
      return !state.cards.some(function (card) { return card.matched && card.symbol === id; });
    }).map(chip).join(''));
  }
  if (level.rival) {
    parts.push('<span><b>You ' + state.pairsFound + '</b> · Ghost ' + state.rivalFound + '</span><span class="turn">' +
      (state.turn === 'you' ? 'Your turn' : 'Ghost’s turn') + '</span>');
  }
  if (level.missLimit) parts.push('<span>Mistakes left: <b>' + Math.max(0, level.missLimit - state.misses) + '</b></span>');
  if (level.chains && state.cardsFound < level.chains.after) {
    parts.push('<span>Chains open in <b>' + (level.chains.after - state.cardsFound) + '</b></span>');
  }
  const html = parts.join('');
  if (strip.dataset.html !== html) {
    strip.dataset.html = html;
    strip.innerHTML = html;
  }
  strip.hidden = !parts.length;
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
  const tags = [];
  if (level.rival) tags.push('Duel');
  if (level.group === 3) tags.push('Triples');
  if (level.order) tags.push('Order');
  if (level.wanted) tags.push('Hunt');
  if (level.colours) tags.push('Inks');
  if (level.cursed) tags.push('Blots');
  if (level.chains) tags.push('Chains');
  if (level.swapEvery) tags.push('Swaps');
  if (level.walkEvery) tags.push('Walk');
  if (level.shuffleEvery) tags.push('Restless');
  if (level.missLimit) tags.push('Fragile');
  if (level.timeLimit) tags.push('Timed');
  if (level.moveLimit) tags.push('Moves');
  if (level.peekMs) tags.push('Peek');
  if (level.shape) tags.push('Shape');
  return tags.slice(0, 2).join(' · ');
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
  if (current) {
    current.focus({ preventScroll: true });
    levelsOverlay.scrollTop = Math.max(0, current.offsetTop - levelsOverlay.clientHeight / 2);
  }
}

// The level select grid, built from the LEVELS array and saved progress
function buildLevelGrid() {
  const grid = document.getElementById('level-grid');
  grid.textContent = '';
  let tier = '';
  for (const level of LEVELS) {
    if (level.tier !== tier) {
      tier = level.tier;
      const heading = document.createElement('h3');
      heading.className = 'tier';
      heading.textContent = tier;
      grid.appendChild(heading);
    }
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
  const sets = level.group === 3 ? 'sets of three' : 'pairs';
  const rules = ['<li><b>' + level.size + '</b> cards · <b>' + level.pairs + '</b> ' + sets + '</li>'];
  if (level.cursed) rules.push('<li><b>' + level.cursed + '</b> cursed inkblots: each costs <b>2</b> moves</li>');
  if (level.wanted) rules.push('<li>Find the <b>' + level.wanted + '</b> marked pairs</li>');
  if (level.order) rules.push('<li>Collect them in the <b>listed order</b></li>');
  if (level.colours) rules.push('<li>Symbol <b>and</b> ink colour must match</li>');
  if (level.chains) rules.push('<li>Chains open after <b>' + level.chains.after + '</b> ' + sets + '</li>');
  if (level.rival) rules.push('<li>Beat the ghost: take <b>more pairs</b></li>');
  if (level.swapEvery) rules.push('<li>Two cards trade places every <b>' + level.swapEvery + '</b> miss' + (level.swapEvery > 1 ? 'es' : '') + '</li>');
  if (level.walkEvery) rules.push('<li>Hidden cards step along every <b>' + level.walkEvery + '</b> misses</li>');
  if (level.missLimit) rules.push('<li>The chapter closes at <b>' + level.missLimit + '</b> mistakes</li>');
  if (level.peekMs) rules.push('<li>A <b>' + (level.peekMs / 1000).toFixed(1) + ' s</b> peek at the start</li>');
  if (level.moveLimit) rules.push('<li>Only <b>' + level.moveLimit + '</b> moves</li>');
  if (level.timeLimit) rules.push('<li><b>' + formatTime(level.timeLimit * 1000) + '</b> of candle light (starts on your first flip)</li>');
  if (level.shuffleEvery) rules.push('<li>Cards swap places after every <b>' + level.shuffleEvery + '</b> misses</li>');
  rules.push(level.rival
    ? '<li>3 stars: finish <b>' + Math.ceil(level.pairs * 0.4) + '</b> pairs ahead</li>'
    : '<li>3 stars: <b>' + starMoves(level, 3) + '</b> moves or fewer</li>');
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
    : { time: 'The Candle Burned Out', moves: 'Out of Moves', misses: 'Too Many Mistakes', rival: 'The Ghost Wins' }[state.lossReason];
  document.getElementById('result-stars').innerHTML = starsHtml(result.stars, 3).replace(/class="star/g, 'class="star big');
  document.getElementById('result-score').textContent = String(result.total);
  document.getElementById('new-best').hidden = !result.newBest;

  const rows = [
    [level.group === 3 ? 'Sets' : 'Pairs', state.pairsFound + ' / ' + (level.wanted || level.pairs)],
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
    clearTimeout(ghostTimer);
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
    if (state.turn === 'ghost') scheduleGhost();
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
    // Saves from when there were fewer chapters: a cleared last chapter opens the next one
    const last = state.progress.levels[state.progress.unlocked];
    if (last && last.stars > 0) state.progress.unlocked = Math.min(LEVELS.length, state.progress.unlocked + 1);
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
