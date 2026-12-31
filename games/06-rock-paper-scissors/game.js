/* =========================================================
   ROCK PAPER SCISSORS: Game 06 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas compared with Minesweeper:
     - A one-line WIN CHECK with modular arithmetic: (a - b + 3) % 3
     - A STATE MACHINE that drives the match: choose → countdown →
       reveal → next round (timed phases that can be paused)
     - The STRATEGY PATTERN: every rival is the same kind of object
       with a pick() method, but each one thinks differently
     - Simple "mind reading" AI: frequency tables and a MARKOV CHAIN
       that learns which move you tend to play after a pattern
     - LEVELS with unlocking and 1–3 stars, saved in localStorage
     - Drawing characters and hands from simple shapes on a canvas

   How this file is organised:
     1. Constants      (moves, rivals, timings)
     2. Game state     (+ page elements)
     3. Game rules     (who wins, points, stars)
     4. Rival brains   (predictors and strategies)
     5. The match      (state machine: rounds, pause, results)
     6. Sound effects
     7. Drawing        (panels, hands, faces, bubbles, bursts)
     8. Input          (keyboard, mouse, touch)
     9. User interface (overlays, HUD, level select, saving)
    10. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

// Moves are numbers, so the rules can be done with arithmetic.
// The order matters: each move beats the one BEFORE it (wrapping round).
const ROCK = 0;
const PAPER = 1;
const SCISSORS = 2;
const SPOCK = 3;    // only on the five-move levels
const LIZARD = 4;
const MOVE_NAMES = ['Rock', 'Paper', 'Scissors', 'Spock', 'Lizard'];

// "winner-loser" → what happened
const WIN_VERBS = {
  '1-0': 'Paper covers Rock',
  '0-2': 'Rock crushes Scissors',
  '2-1': 'Scissors cut Paper',
  '3-0': 'Spock vaporises Rock',
  '3-2': 'Spock smashes Scissors',
  '1-3': 'Paper disproves Spock',
  '4-3': 'Lizard poisons Spock',
  '4-1': 'Lizard eats Paper',
  '0-4': 'Rock crushes Lizard',
  '2-4': 'Scissors trim Lizard'
};

const WIN_WORDS = ['POW!', 'BAM!', 'WHAM!', 'KAPOW!', 'ZAP!', 'BOOM!'];
const LOSE_WORDS = ['OUCH!', 'OOF!', 'BONK!', 'YIKES!'];
const DRAW_WORDS = ['CLASH!', 'CLANK!', 'TIE!'];
const DRAW_LINES = ['Hmph. Again!', 'Great minds think alike…', 'A tie? Unacceptable!', 'Copycat!'];

// Points
const ROUND_POINTS = 100;   // for every round you win
const STREAK_BONUS = 50;    // extra for each win in a row after the first
const STAR_BONUS = 150;     // per star, when you win the match

// Timings (milliseconds). Shorter when the player prefers less motion.
const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;
const COUNTDOWN_WORDS = ['ROCK!', 'PAPER!', 'SCISSORS!', 'SHOOT!'];
const BEAT_MS = reducedMotion ? 90 : 260;            // one word of the countdown
const COUNTDOWN_MS = BEAT_MS * COUNTDOWN_WORDS.length;
const REVEAL_MS = reducedMotion ? 700 : 1300;       // how long the result stays up

const STORAGE_KEY = 'retroverse:rock-paper-scissors';
const SAVE_VERSION = 1;

const INK = '#141414';
const PLAYER_LOOK = { glove: '#ffd23f', cuff: '#1f6fe5', panel: '#a9d6ff' };
const DISPLAY_FONT = 'Impact, Haettenschweiler, "Arial Black", "DejaVu Sans Condensed", "Liberation Sans", sans-serif';
const BUBBLE_FONT = '"Comic Neue", "Comic Sans MS", "Chalkboard SE", "Segoe Print", "DejaVu Sans", sans-serif';

/*
  The first ten rivals = the first ten levels (40 more follow). Each one has:
    strategy  which "brain" it uses (see section 4)
    options   settings for that brain
    target    round wins needed to take the match ("first to N")
    noise     chance (0–1) of a random move instead, so a rival is
              never 100% predictable
    color / accent / feature   how its face and glove are drawn
*/
const RIVALS = [
  {
    name: 'Rookie Rocco', title: 'The Coin Flipper', strategy: 'random', target: 3,
    color: '#5cc96b', accent: '#1d6b2b', feature: 'cap',
    quote: 'Strategy? Nah. I just pick whatever!',
    hint: 'Picks completely at random. Nobody can read him, not even Rocco himself.',
    winLines: ['Lucky me!', 'Did I do that?'], loseLines: ['Aw, shucks.', 'Beginner’s bad luck!']
  },
  {
    name: 'Boulder Bess', title: 'The Rock Fan', strategy: 'favourite', options: { move: ROCK, chance: 0.6 }, target: 3,
    color: '#ee8a3c', accent: '#7a3a0c', feature: 'ponytail',
    quote: 'Rock is the best. Rock is ALWAYS the best!',
    hint: 'Has one favourite move and plays it most of the time. What beats it?',
    winLines: ['ROCK SOLID!', 'Told ya. Rock rules.'], loseLines: ['My poor rock!', 'That was a pebble.']
  },
  {
    name: 'Clockwork Kip', title: 'The Pattern Machine', strategy: 'cycle', options: { start: ROCK }, target: 3,
    color: '#5fc3d6', accent: '#2a5d75', feature: 'antenna',
    quote: 'Tick. Tock. Rock. Paper. Scissors. Tick. Tock.',
    hint: 'Plays the three moves in the same order, again and again. Spot the cycle.',
    winLines: ['CALCULATED.', 'Beep boop. Victory.'], loseLines: ['ERROR 404: WIN NOT FOUND.', 'Recalibrating…']
  },
  {
    name: 'Mimic Mo', title: 'The Copycat', strategy: 'copycat', target: 4,
    color: '#a66be0', accent: '#4b1f73', feature: 'split',
    quote: 'Anything you can do, I can do… exactly the same!',
    hint: 'Copies the move you played last round. So what will Mo play next?',
    winLines: ['Hee hee! Thanks for the idea!', 'Copy, paste, win!'], loseLines: ['Hey, no fair!', 'You changed it!']
  },
  {
    name: 'Captain Counter', title: 'The Hindsight Hero', strategy: 'counterLast', target: 4,
    color: '#ef4b55', accent: '#ffd23f', feature: 'star',
    quote: 'I saw what you did last time. Never again!',
    hint: 'Plays whatever would have beaten your last move. Stay one step ahead.',
    winLines: ['Justice is served!', 'Saw that coming!'], loseLines: ['Curses!', 'A temporary setback!']
  },
  {
    name: 'Professor Tally', title: 'The Bean Counter', strategy: 'frequency', target: 5,
    color: '#4a7fe0', accent: '#1b3b80', feature: 'glasses', mask: false,
    quote: 'I’ve been counting, and you have a favourite!',
    hint: 'Counts every move you make and counters the one you play most. Keep it balanced.',
    winLines: ['The numbers never lie.', 'Statistically speaking: mine!'], loseLines: ['An outlier!', 'Let me recount…']
  },
  {
    name: 'Madame Hunch', title: 'The Mind Reader', strategy: 'psych', target: 5,
    color: '#f2709c', accent: '#7b1f45', feature: 'swirl',
    quote: 'Winners repeat. Losers switch. I know you, darling.',
    hint: 'Expects you to repeat a move after a win and to switch after a loss. Do the opposite.',
    winLines: ['I saw it in the stars.', 'So predictable, darling.'], loseLines: ['The spirits lied!', 'My crystal ball is cloudy.']
  },
  {
    name: 'Oracle Ozzy', title: 'The Pattern Prophet', strategy: 'markov', target: 5,
    color: '#6d5ce0', accent: '#20175e', feature: 'gem',
    quote: 'Your last two moves tell me your next one.',
    hint: 'Remembers what you played after every pair of moves. Break your own habits.',
    winLines: ['As foretold.', 'Your future was easy to read.'], loseLines: ['That was not in the prophecy!', 'Hmm. A new pattern.']
  },
  {
    name: 'Shifty Shade', title: 'The Shape-Shifter', strategy: 'shifter', target: 6,
    color: '#7b8494', accent: '#22262e', feature: 'hood',
    quote: 'Losing? Then it’s time for a brand-new trick.',
    hint: 'Uses one trick until it loses a round, then switches to another one.',
    winLines: ['Now you see me…', 'Surprise!'], loseLines: ['New trick incoming…', 'Shifting…']
  },
  {
    name: 'Doctor Paradox', title: 'The Grandmaster', strategy: 'boss', target: 7, noise: 0.1,
    color: '#e0b030', accent: '#7a1020', feature: 'crown',
    quote: 'I have studied every rival you beat. All their tricks are mine.',
    hint: 'Runs every trick at once, keeps score of which one works, and uses the best. Stay unpredictable!',
    winLines: ['Checkmate, hero.', 'Every trick, perfected.'], loseLines: ['Impossible!', 'You… surprised me.']
  }
];

/* ---------------------------------------------------------
   Levels 11 to 50. Each adds a new trick, goal or rule.
   goal    'wins' (first to N, the default), 'streak' (N wins in a row),
           'draws' (N ties), 'lose' (lose N rounds on purpose), 'each' (win
           with every move), 'survive' (last N rounds), 'margin' (lead by N),
           'points' (score N hundred)
   allow   the match is lost when the "mistakes" reach this number
   moves   5 = Rock Paper Scissors Lizard Spock
   noRepeat, stock (uses of each move), drawsLose, head (rival starts
   ahead), clock (seconds to choose), ban (one move closed each round),
   double (every Nth round counts twice)
   --------------------------------------------------------- */
const TIERS = [
  ['Beginner', 1], ['Easy', 7], ['Normal', 13], ['Advanced', 19],
  ['Expert', 26], ['Master', 32], ['Challenge', 39], ['Ultimate', 45]
];

const HINTS = {
  random: 'Picks completely at random.',
  favourite: 'Loves one move and plays it most of the time.',
  cycle: 'Goes through the moves in order, again and again.',
  script: 'Repeats a secret sequence of moves. Watch until it comes round again.',
  copycat: 'Copies the move you played last round.',
  delayed: 'Copies the move you played two rounds ago.',
  ambush: 'Plays what beats your move from two rounds ago.',
  counterLast: 'Plays what would have beaten your last move.',
  winStay: 'Repeats a move that won. After anything else, moves one step along.',
  avoid: 'Never plays the same move twice in a row.',
  doubleBluff: 'Expects you to beat its last move, and beats that answer.',
  rarity: 'Counters the move you use least.',
  frequency: 'Counts your moves and counters your favourite.',
  psych: 'Expects you to repeat after a win and switch after a loss.',
  markov: 'Remembers what you play after each pair of moves.',
  shifter: 'Keeps one trick until it loses, then switches.',
  boss: 'Runs every trick at once and trusts the best one.'
};

const LOOKS = [
  ['#5cc96b', '#1d6b2b', 'cap'], ['#ee8a3c', '#7a3a0c', 'ponytail'], ['#5fc3d6', '#2a5d75', 'antenna'],
  ['#a66be0', '#4b1f73', 'split'], ['#ef4b55', '#ffd23f', 'star'], ['#4a7fe0', '#1b3b80', 'glasses'],
  ['#f2709c', '#7b1f45', 'swirl'], ['#7b8494', '#22262e', 'hood'], ['#e0b030', '#7a1020', 'crown'],
  ['#6d5ce0', '#20175e', 'gem'], ['#35b39a', '#0c4f43', 'cap'], ['#c98a62', '#5a3018', 'antenna']
];

function addRival(name, title, strategy, target, extra) {
  const look = LOOKS[(RIVALS.length * 5) % LOOKS.length];
  RIVALS.push(Object.assign({
    name: name, title: title, strategy: strategy, target: target,
    color: look[0], accent: look[1], feature: look[2],
    mask: look[2] !== 'glasses',
    quote: title + ' at your service. Ready?',
    hint: HINTS[strategy],
    winLines: ['Got you!', 'Too easy.'], loseLines: ['Well played.', 'How?!']
  }, extra));
}

// Easy
addRival('Lefty Lou', 'The Paper Fan', 'favourite', 4, { options: { move: PAPER, chance: 0.65 }, quote: 'Paper beats everything. Well, one thing.' });
addRival('Backwards Bo', 'The Rewinder', 'script', 4, { options: { seq: [ROCK, SCISSORS, PAPER] } });
// Normal
addRival('Twice Tess', 'The Doubler', 'script', 5, { options: { seq: [ROCK, ROCK, PAPER, PAPER, SCISSORS, SCISSORS] }, quote: 'Everything twice. Twice!' });
addRival('Sticky Sam', 'The Winner Keeper', 'winStay', 5);
addRival('Echo Edie', 'The Late Copy', 'delayed', 5);
addRival('Tie Tyrone', 'The Draw Master', 'cycle', 4, { options: { start: PAPER }, goal: 'draws', allow: 4, quote: 'Nobody has to lose. Can you tie me?' });
addRival('Upside Uma', 'The Contrary', 'counterLast', 4, { goal: 'lose', allow: 3, quote: 'Here, the loser wins. Lose to me, if you can!' });
addRival('Snip Sergio', 'The Scissor Fan', 'favourite', 5, { options: { move: SCISSORS, chance: 0.6 }, noRepeat: true });
// Advanced
addRival('Lizzie Scales', 'The Fifth Element', 'random', 4, { moves: 5, hint: 'Picks at random from five moves. Lizard and Spock join in!' });
addRival('Vulcan Vic', 'The Logician', 'favourite', 4, { moves: 5, options: { move: SPOCK, chance: 0.65 }, feature: 'antenna' });
addRival('Restless Rae', 'The Never-Twice', 'avoid', 5);
addRival('Hot Hand Hal', 'The Streak Breaker', 'cycle', 4, { options: { start: SCISSORS }, goal: 'streak', allow: 4 });
addRival('Penny Pincher', 'The Quartermaster', 'favourite', 4, { options: { move: ROCK, chance: 0.6 }, stock: 5 });
addRival('Sir Spindle', 'The Five-Spoke Wheel', 'cycle', 5, { moves: 5, options: { start: ROCK } });
addRival('Hasty Hattie', 'The Rusher', 'copycat', 5, { clock: 5 });
// Expert
addRival('Ambush Amir', 'The Long Memory', 'ambush', 5);
addRival('Rainbow Ria', 'The Collector', 'winStay', 3, { goal: 'each', allow: 5, quote: 'Show me you can win with every hand!' });
addRival('Sergeant Stone', 'The Gatekeeper', 'counterLast', 5, { ban: true });
addRival('Melody Max', 'The Songwriter', 'script', 6, { options: { seq: [ROCK, PAPER, ROCK, SCISSORS] } });
addRival('Grumpy Gus', 'The Tie Grabber', 'frequency', 5, { drawsLose: true, quote: 'Ties are MINE.' });
addRival('Marathon Mia', 'The Endurance Ace', 'psych', 12, { goal: 'survive', allow: 4 });
// Master
addRival('Double-Down Dee', 'The High Roller', 'markov', 6, { double: 3 });
addRival('Bluffer Bruno', 'The Second Guesser', 'doubleBluff', 5);
addRival('Rare Rosa', 'The Gap Hunter', 'rarity', 5);
addRival('Headstart Hugo', 'The Early Bird', 'script', 6, { options: { seq: [PAPER, SCISSORS, SCISSORS, ROCK, PAPER] }, head: 2 });
addRival('Doctor Gecko', 'The Lizard King', 'counterLast', 5, { moves: 5 });
addRival('Gap Gwen', 'The Tug of War', 'copycat', 4, { goal: 'margin', allow: 4, noRepeat: true });
addRival('Coin Cora', 'The Jackpot', 'winStay', 9, { goal: 'points', allow: 4 });
// Challenge
addRival('Mirror Moses', 'The Upside-Down Echo', 'delayed', 5, { goal: 'lose', allow: 2, moves: 5 });
addRival('Professor Plenty', 'The Five-Way Counter', 'frequency', 5, { moves: 5 });
addRival('Lockdown Lin', 'The Warden', 'winStay', 6, { ban: true, clock: 6 });
addRival('Perfect Percy', 'The Tie Artist', 'counterLast', 5, { goal: 'draws', allow: 3, noRepeat: true });
addRival('Stockpile Stan', 'The Rationer', 'script', 6, { options: { seq: [SCISSORS, ROCK, ROCK, PAPER] }, stock: 4 });
addRival('Seer Sofia', 'The Five-Move Prophet', 'markov', 5, { moves: 5 });
// Ultimate
addRival('The Juggler', 'The Full Set', 'psych', 5, { moves: 5, goal: 'each', allow: 6 });
addRival('Iron Ines', 'The Unbending', 'ambush', 4, { goal: 'streak', allow: 4, moves: 5 });
addRival('The Fog', 'The Long Night', 'shifter', 15, { goal: 'survive', allow: 5, noRepeat: true });
addRival('Midas Moreno', 'The Gold Rush', 'shifter', 12, { goal: 'points', allow: 5, double: 4 });
addRival('Count Contrary', 'The Topsy-Turvy Lord', 'shifter', 6, { goal: 'lose', allow: 4, ban: true });
addRival('Omega Paradox', 'The Final Puzzle', 'boss', 7, { moves: 5, noise: 0.1, head: 2, quote: 'Five moves. Every trick. One champion.' });

const LEVEL_COUNT = RIVALS.length;

// What the match asks of you, in words
function goalText(rival) {
  const n = rival.target;
  const goal = {
    wins: 'First to ' + n + ' round wins',
    streak: 'Win ' + n + ' rounds in a row',
    draws: 'Draw ' + n + ' rounds',
    lose: 'LOSE ' + n + ' rounds on purpose',
    each: 'Win with every one of the ' + (rival.moves || 3) + ' moves',
    survive: 'Survive ' + n + ' rounds',
    margin: 'Get ' + n + ' wins ahead',
    points: 'Score ' + n * 100 + ' points'
  }[rival.goal || 'wins'];
  const rules = [goal];
  if (rival.allow) rules.push('fail at ' + rival.allow + (rival.goal === 'lose' ? ' wins' : ' losses'));
  if (rival.moves === 5) rules.push('five moves');
  if (rival.noRepeat) rules.push('no move twice in a row');
  if (rival.stock) rules.push('only ' + rival.stock + ' of each move');
  if (rival.drawsLose) rules.push('draws go to the rival');
  if (rival.head) rules.push('rival starts ' + rival.head + ' ahead');
  if (rival.clock) rules.push(rival.clock + ' seconds to choose');
  if (rival.ban) rules.push('one move is closed each round');
  if (rival.double) rules.push('every ' + rival.double + 'th round counts double');
  return rules.join(' · ');
}

/* =========================================================
   2. GAME STATE (+ page elements)
   ========================================================= */

const state = {
  // 'menu' | 'levels' | 'intro' | 'choose' | 'countdown' | 'reveal' | 'paused' | 'result'
  phase: 'menu',
  phaseStart: 0,        // when the current phase began (performance.now())
  pausedFrom: null,     // which phase we paused
  pausedAt: 0,

  level: 1,             // the rival being played (1–10)
  levelCursor: 1,       // highlighted card in the level select
  unlocked: 1,          // highest level you may play
  levels: {},           // { "1": { stars, best }, ... }
  soundOn: true,

  match: null,          // scores and the rival's brain for the current match
  round: null,          // { player, rivalMove, outcome, word, gained }
  selected: ROCK,       // move highlighted by the keyboard / mouse
  bubble: '',           // what the rival is saying
  lastResult: null,
  lastBeat: -1,         // countdown word that last played a sound

  rng: Math.random      // the rivals' dice (tests swap in a predictable one)
};

let particles = [];     // little stars and "+150" texts

const $ = function (id) { return document.getElementById(id); };
const canvas = $('arena');
const ctx = canvas.getContext('2d');
const menuOverlay = $('menu');
const levelsOverlay = $('levels');
const introOverlay = $('intro');
const pauseOverlay = $('pause');
const resultOverlay = $('result');
const levelGrid = $('level-grid');
const choiceButtons = Array.from(document.querySelectorAll('.choice'));
const soundButton = $('sound-btn');
const pauseButton = $('pause-btn');
const verdictEl = $('verdict');

/* =========================================================
   3. GAME RULES
   ========================================================= */

/*
  Who wins? Put the moves on a clock face: 0 Rock, 1 Paper, 2 Scissors,
  3 Spock, 4 Lizard. A move wins when it is 1 or 3 steps ahead:
      d = (a - b + 5) % 5  →  0 = draw, odd = a wins, even = b wins
  (+5 keeps the number positive before %, because -1 % 5 is -1 in JS.)
*/
function outcome(a, b) {
  const d = (a - b + 5) % 5;          // also covers Lizard and Spock
  return d === 0 ? 0 : d % 2 ? 1 : 2;
}

// A move that beats `move` with five moves on the table (there are two)
function counter(move, moves, rng) {
  if (moves !== 5) return beats(move);
  return (move + (rng() < 0.5 ? 1 : 3)) % 5;
}

// The move that beats `move`: Rock → Paper, Paper → Scissors, Scissors → Rock
function beats(move) {
  return (move + 1) % 3;
}

function randomMove(rng, moves) {
  const n = moves || 3;
  return Math.min(n - 1, Math.floor(rng() * n));
}

// Index of the biggest number; ties are broken at random
function pickMax(values, rng) {
  const best = Math.max.apply(null, values);
  const winners = [];
  values.forEach(function (v, i) { if (v === best) winners.push(i); });
  return winners[Math.min(winners.length - 1, Math.floor(rng() * winners.length))];
}

// Points for winning a round, given the current win streak (1, 2, 3...)
function roundPoints(streak) {
  return ROUND_POINTS + STREAK_BONUS * (streak - 1);
}

// Stars for a won match: perfect = 3, lost at most half the target = 2, else 1
function starsFor(roundsLost, target) {
  if (roundsLost === 0) return 3;
  if (roundsLost <= Math.floor((target - 1) / 2)) return 2;
  return 1;
}

/* =========================================================
   4. RIVAL BRAINS
   ---------------------------------------------------------
   A PREDICTOR guesses what YOU will play next (or null if it
   has no idea yet). A STRATEGY turns that into the rival's move.
   Every strategy has the same shape, { pick(memory) } and
   optionally learn(memory), so the match code never needs to
   know which rival it is talking to. This is the "strategy
   pattern".

   `memory` holds the history of the match:
     player:   your moves so far          e.g. [0, 2, 2]
     rival:    the rival's moves so far
     outcomes: from YOUR side (1 you won, 2 rival won, 0 draw)
     mem:      the strategy's own notes
     options:  settings from the RIVALS table
     rng:      the dice
   Brains only ever see PAST rounds: the rival decides before you
   choose, so nobody can cheat.
   ========================================================= */

function lastOf(list) { return list[list.length - 1]; }

const PREDICTORS = {
  // "You'll play the same as last time"
  repeat: function (m) {
    return m.player.length ? lastOf(m.player) : null;
  },

  // "You'll play your favourite": a FREQUENCY TABLE of your moves
  favourite: function (m) {
    if (!m.player.length) return null;
    const counts = new Array(m.moves).fill(0);
    m.player.forEach(function (move) { counts[move]++; });
    return pickMax(counts, m.rng);
  },

  // Human habits: after a win people often repeat; after a loss they
  // often switch to the move that would have beaten the rival
  psych: function (m) {
    if (!m.player.length) return null;
    const last = lastOf(m.outcomes);
    if (last === 1) return lastOf(m.player);
    if (last === 2) return counter(lastOf(m.rival), m.moves, m.rng);
    return null; // after a draw: no idea
  },

  /*
    MARKOV CHAIN: "after you played A then B, what came next?"
    We look back through your history for every place where the
    same two moves appeared in a row, and count what followed.
    Not enough data? Fall back to one move of context, then to
    your favourite move.
  */
  markov: function (m) {
    const h = m.player;
    const n = h.length;
    if (n >= 3) {
      const a = h[n - 2];
      const b = h[n - 1];
      const counts = new Array(m.moves).fill(0);
      for (let i = 2; i < n; i++) {
        if (h[i - 2] === a && h[i - 1] === b) counts[h[i]]++;
      }
      if (counts.some(Boolean)) return pickMax(counts, m.rng);
    }
    if (n >= 2) {
      const b = h[n - 1];
      const counts = new Array(m.moves).fill(0);
      for (let i = 1; i < n; i++) {
        if (h[i - 1] === b) counts[h[i]]++;
      }
      if (counts.some(Boolean)) return pickMax(counts, m.rng);
    }
    return PREDICTORS.favourite(m);
  }
};

// Play whatever beats the prediction (or anything, if there isn't one)
function counterOf(prediction, m) {
  return prediction === null ? randomMove(m.rng, m.moves) : counter(prediction, m.moves, m.rng);
}

const SHIFTER_TRICKS = ['counterLast', 'frequency', 'psych', 'markov'];
const BOSS_PREDICTORS = ['repeat', 'favourite', 'psych', 'markov'];
const BOSS_MEMORY = 0.85; // older results count less: score = score × 0.85 + new

const STRATEGIES = {
  random: {
    pick: function (m) { return randomMove(m.rng, m.moves); }
  },

  favourite: {
    pick: function (m) {
      return m.rng() < m.options.chance ? m.options.move : randomMove(m.rng, m.moves);
    }
  },

  // Rock → Paper → Scissors → Rock …
  cycle: {
    pick: function (m) {
      return m.rival.length ? (lastOf(m.rival) + 1) % m.moves : m.options.start;
    }
  },

  copycat: {
    pick: function (m) {
      return m.player.length ? lastOf(m.player) : randomMove(m.rng, m.moves);
    }
  },

  script: {
    pick: function (m) { return m.options.seq[m.rival.length % m.options.seq.length]; }
  },

  delayed: {
    pick: function (m) {
      return m.player.length > 1 ? m.player[m.player.length - 2] : randomMove(m.rng, m.moves);
    }
  },

  ambush: {
    pick: function (m) { return counterOf(m.player.length > 1 ? m.player[m.player.length - 2] : null, m); }
  },

  winStay: {
    pick: function (m) {
      if (!m.rival.length) return ROCK;
      return lastOf(m.outcomes) === 2 ? lastOf(m.rival) : (lastOf(m.rival) + 1) % m.moves;
    }
  },

  avoid: {
    pick: function (m) {
      if (!m.rival.length) return randomMove(m.rng, m.moves);
      return (lastOf(m.rival) + 1 + randomMove(m.rng, m.moves - 1)) % m.moves;
    }
  },

  doubleBluff: {
    pick: function (m) { return counterOf(m.rival.length ? counter(lastOf(m.rival), m.moves, m.rng) : null, m); }
  },

  rarity: {
    pick: function (m) {
      if (!m.player.length) return randomMove(m.rng, m.moves);
      const counts = new Array(m.moves).fill(0);
      m.player.forEach(function (move) { counts[move]--; });
      return counterOf(pickMax(counts, m.rng), m);
    }
  },

  counterLast: {
    pick: function (m) { return counterOf(PREDICTORS.repeat(m), m); }
  },

  frequency: {
    pick: function (m) { return counterOf(PREDICTORS.favourite(m), m); }
  },

  psych: {
    pick: function (m) { return counterOf(PREDICTORS.psych(m), m); }
  },

  markov: {
    pick: function (m) { return counterOf(PREDICTORS.markov(m), m); }
  },

  // Keeps one trick until it LOSES a round, then moves to the next trick
  shifter: {
    pick: function (m) {
      if (m.mem.trick === undefined) m.mem.trick = 0;
      return STRATEGIES[SHIFTER_TRICKS[m.mem.trick]].pick(m);
    },
    learn: function (m) {
      if (lastOf(m.outcomes) === 1) m.mem.trick = (m.mem.trick + 1) % SHIFTER_TRICKS.length;
    }
  },

  /*
    The final boss. For each predictor it considers 3 answers:
      0: beat the prediction           (the normal counter)
      1: beat the move that beats it   (in case YOU are countering)
      2: play the prediction itself    (one more level of bluff)
    That is 4 × 3 = 12 candidate moves. After every round it scores
    each candidate as if it had been played (+1 win, −1 loss), and
    next time it trusts the candidate with the best recent score.
  */
  boss: {
    pick: function (m) {
      if (!m.mem.scores) m.mem.scores = new Array(BOSS_PREDICTORS.length * 3).fill(0);
      const candidates = [];
      BOSS_PREDICTORS.forEach(function (name) {
        const prediction = PREDICTORS[name](m);
        for (let r = 0; r < 3; r++) {
          candidates.push(prediction === null ? null : (prediction + 1 + r) % m.moves);
        }
      });
      m.mem.candidates = candidates;
      const usable = candidates.map(function (move, i) { return move === null ? -Infinity : m.mem.scores[i]; });
      if (usable.every(function (s) { return s === -Infinity; })) return randomMove(m.rng, m.moves);
      return candidates[pickMax(usable, m.rng)];
    },
    learn: function (m, playerMove) {
      const scores = m.mem.scores;
      (m.mem.candidates || []).forEach(function (move, i) {
        if (move === null) { scores[i] *= BOSS_MEMORY; return; }
        const result = outcome(move, playerMove);
        scores[i] = scores[i] * BOSS_MEMORY + (result === 1 ? 1 : result === 2 ? -1 : 0);
      });
    }
  }
};

// One brain per match: it remembers the history and asks its strategy
function createBrain(rival) {
  const strategy = STRATEGIES[rival.strategy];
  const memory = {
    player: [],
    rival: [],
    outcomes: [],
    mem: {},
    moves: rival.moves || 3,
    options: rival.options || {},
    rng: function () { return state.rng(); }
  };
  return {
    memory: memory,
    pick: function () {
      let move = strategy.pick(memory);
      if (rival.noise && memory.rng() < rival.noise) move = randomMove(memory.rng, memory.moves);
      return move;
    },
    learn: function (playerMove, rivalMove) {
      memory.player.push(playerMove);
      memory.rival.push(rivalMove);
      memory.outcomes.push(outcome(playerMove, rivalMove));
      if (strategy.learn) strategy.learn(memory, playerMove, rivalMove);
    }
  };
}

/* =========================================================
   5. THE MATCH (a state machine)
   ---------------------------------------------------------
     intro → choose → countdown → reveal → choose → … → result
   Timed phases end in update(), which runs every frame.
   ========================================================= */

function currentRival() {
  return RIVALS[state.level - 1];
}

function isMatchPhase(phase) {
  return phase === 'choose' || phase === 'countdown' || phase === 'reveal';
}

function enterPhase(phase) {
  state.phase = phase;
  state.phaseStart = performance.now();
  updateChoices();
}

function startMatch(level) {
  if (level) state.level = level;
  const rival = currentRival();
  state.match = {
    target: rival.target,
    you: 0,
    rival: rival.head || 0,
    history: [],         // your moves
    wonWith: [],         // the different moves you have won with
    goods: 0,            // rounds that helped the goal
    draws: 0,
    rounds: 0,
    points: 0,
    streak: 0,
    bestStreak: 0,
    brain: createBrain(rival)
  };
  state.bubble = rival.quote;
  state.lastResult = null;
  particles = [];
  hideAllOverlays();
  startRound();
  updateHud();
  focusChoice();
}

function startRound() {
  // The rival decides FIRST, using only what happened in earlier rounds
  state.round = {
    player: null,
    rivalMove: state.match.brain.pick(),
    outcome: null,
    word: '',
    gained: 0
  };
  if (allowedMoves().indexOf(state.selected) < 0) state.selected = allowedMoves()[0];
  enterPhase('choose');
  const banned = currentRival().ban ? ' ' + MOVE_NAMES[bannedMove()] + ' is closed.' : '';
  setVerdict('Round ' + (state.match.rounds + 1) + ': choose your move!' + banned, '');
}

function bannedMove() {
  return state.match.rounds % (currentRival().moves || 3);
}

// Which of your moves may be played this round
function allowedMoves() {
  const rival = currentRival();
  const match = state.match;
  const all = [0, 1, 2, 3, 4].slice(0, rival.moves || 3);
  if (!match) return all;
  return all.filter(function (move) {
    if (rival.stock && usesLeft(move) <= 0) return false;
    if (rival.ban && move === bannedMove()) return false;
    return !(rival.noRepeat && lastOf(match.history) === move);
  });
}

function usesLeft(move) {
  return currentRival().stock - state.match.history.filter(function (m) { return m === move; }).length;
}

// How far along the goal is, and how close to failing
function goalState() {
  const rival = currentRival();
  const match = state.match;
  const goal = rival.goal || 'wins';
  const have = {
    wins: match.you, streak: match.goodStreak || 0, draws: match.draws, lose: match.rival - (rival.head || 0),
    each: match.wonWith.length, survive: match.rounds, margin: Math.max(0, match.you - match.rival),
    points: Math.floor(match.points / 100)
  }[goal];
  const need = goal === 'each' ? (rival.moves || 3) : rival.target;
  const bad = goal === 'lose' ? match.you : match.rival + (rival.drawsLose ? match.draws : 0);
  const allow = rival.allow || rival.target;
  const stuck = match.history.length > 0 && allowedMoves().length === 0 && !rival.ban;
  const lost = bad >= allow || (stuck && have < need);
  return { have: have, need: need, bad: bad, allow: allow, won: !lost && have >= need, lost: lost };
}

// The player picks a move: start the "Rock! Paper! Scissors! Shoot!" countdown
function chooseMove(move) {
  if (state.phase !== 'choose') return false;
  if (allowedMoves().indexOf(move) < 0) { playSound('locked'); return false; }
  state.selected = move;
  state.round.player = move;
  state.lastBeat = -1;
  enterPhase('countdown');
  setVerdict('Rock… Paper… Scissors…', '');
  return true;
}

// Both moves are shown: score the round
function revealRound() {
  if (state.phase !== 'countdown') return false;
  const match = state.match;
  const round = state.round;
  const rival = currentRival();
  round.outcome = outcome(round.player, round.rivalMove);
  match.brain.learn(round.player, round.rivalMove);
  match.rounds++;
  match.history.push(round.player);
  const double = rival.double && match.rounds % rival.double === 0 ? 2 : 1;
  // A "good" round is one that helps the goal: usually a win
  const wanted = rival.goal === 'lose' ? 2 : rival.goal === 'draws' ? 0 : 1;
  const good = round.outcome === wanted;

  if (round.outcome === 1) {
    match.you += double;
    if (match.wonWith.indexOf(round.player) < 0) match.wonWith.push(round.player);
    round.word = randomItem(WIN_WORDS);
    state.bubble = randomItem(rival.loseLines);
  } else if (round.outcome === 2) {
    match.rival += double;
    round.word = randomItem(LOSE_WORDS);
    state.bubble = randomItem(rival.winLines);
  } else {
    match.draws++;
    round.word = randomItem(DRAW_WORDS);
    state.bubble = randomItem(DRAW_LINES);
  }
  if (good) {
    match.streak++;
    match.goodStreak = match.streak;
    match.bestStreak = Math.max(match.bestStreak, match.streak);
    round.gained = roundPoints(match.streak) * double;
    match.points += round.gained;
  } else if (round.outcome !== 0 || rival.goal === 'streak' || rival.goal === 'draws') {
    match.streak = 0;
    match.goodStreak = 0;
  }
  const points = good ? '! +' + round.gained + (match.streak >= 2 ? ' (streak ×' + match.streak + ')' : '') : '';
  if (round.outcome === 1) {
    setVerdict(WIN_VERBS[round.player + '-' + round.rivalMove] + (points || '. You take the round.'), 'win');
    playSound('win');
    if (good) spawnWinParticles(round.gained);
  } else if (round.outcome === 2) {
    setVerdict(WIN_VERBS[round.rivalMove + '-' + round.player] + (points || '. ' + rival.name + ' takes the round.'), 'lose');
    playSound('lose');
  } else {
    setVerdict('Both chose ' + MOVE_NAMES[round.player] + '. It’s a draw' + (points || '!'), 'draw');
    playSound('draw');
  }
  enterPhase('reveal');
  updateHud();
  return true;
}

// After the result has been on screen for a moment
function afterReveal() {
  if (state.phase !== 'reveal') return false;
  const goal = goalState();
  if (goal.won || goal.lost) {
    finishMatch();
  } else {
    startRound();
  }
  return true;
}

function finishMatch() {
  const match = state.match;
  const rival = currentRival();
  const goal = goalState();
  const won = goal.won;
  const stars = won ? starsFor(goal.bad, goal.allow) : 0;
  if (won) match.points += STAR_BONUS * stars;
  const newBest = won ? recordResult(state.level, stars, match.points) : false;

  state.lastResult = { won: won, stars: stars, points: match.points, newBest: newBest };
  state.bubble = won ? randomItem(rival.loseLines) : randomItem(rival.winLines);
  state.phase = 'result';
  updateChoices();
  updateHud();
  playSound(won ? 'victory' : 'defeat');
  showResult(state.lastResult);
}

// Saves stars / best score and unlocks the next level. Returns true for a new best.
function recordResult(level, stars, points) {
  const previous = state.levels[level];
  const newBest = !previous || points > previous.best;
  state.levels[level] = {
    stars: Math.max(previous ? previous.stars : 0, stars),
    best: Math.max(previous ? previous.best : 0, points)
  };
  state.unlocked = Math.max(state.unlocked, Math.min(LEVEL_COUNT, level + 1));
  saveProgress();
  return newBest;
}

function togglePause() {
  if (state.phase === 'paused') {
    // Shift the phase clock forward by the time spent paused
    state.phaseStart += performance.now() - state.pausedAt;
    state.phase = state.pausedFrom;
    state.pausedFrom = null;
    pauseOverlay.hidden = true;
    pauseButton.textContent = 'Pause';
    updateChoices();
    focusChoice();
    return true;
  }
  if (!isMatchPhase(state.phase)) return false;
  state.pausedFrom = state.phase;
  state.pausedAt = performance.now();
  state.phase = 'paused';
  pauseOverlay.hidden = false;
  pauseButton.textContent = 'Resume';
  updateChoices();
  $('resume-btn').focus({ preventScroll: true });
  return true;
}

function restartMatch() {
  if (state.phase === 'menu' || state.phase === 'levels') return false;
  playSound('click');
  startMatch(state.level);
  return true;
}

// Esc: one step back
function goBack() {
  if (state.phase === 'menu') return false;
  playSound('click');
  if (state.phase === 'levels') openMenu();
  else openLevels();
  return true;
}

// Called every frame: ends timed phases
function update(now) {
  if (state.phase === 'choose' && currentRival().clock) {
    const left = currentRival().clock - (now - state.phaseStart) / 1000;
    if (left <= 0) {
      const moves = allowedMoves();
      chooseMove(moves[randomMove(state.rng, moves.length)]); // too slow: a random move
    } else {
      setVerdict('Quick! Choose your move: ' + Math.ceil(left) + ' s', '');
    }
  } else if (state.phase === 'countdown') {
    const t = now - state.phaseStart;
    const beat = Math.floor(t / BEAT_MS);
    if (beat !== state.lastBeat && beat < COUNTDOWN_WORDS.length) {
      state.lastBeat = beat;
      playSound(beat < COUNTDOWN_WORDS.length - 1 ? 'beat' : 'shoot');
    }
    if (t >= COUNTDOWN_MS) revealRound();
  } else if (state.phase === 'reveal') {
    if (now - state.phaseStart >= REVEAL_MS) afterReveal();
  }
}

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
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

// A short burst of noise: the "smack" of a comic hit
function noise(duration, volume) {
  const ac = getAudioContext();
  if (!ac) return;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ac.createBufferSource();
  const gain = ac.createGain();
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(gain);
  gain.connect(ac.destination);
  source.start();
}

const SOUNDS = {
  click:   function () { tone(900, 0, 0.04, 'square', 0.03); },
  tick:    function () { tone(1200, 0, 0.025, 'square', 0.02); },
  beat:    function () { tone(260, 0, 0.08, 'square', 0.05, 200); },
  shoot:   function () { tone(520, 0, 0.12, 'square', 0.06, 780); },
  win:     function () { noise(0.12, 0.25); [523, 659, 784].forEach(function (f, i) { tone(f, 0.04 + i * 0.07, 0.14, 'triangle', 0.1); }); },
  lose:    function () { noise(0.1, 0.2); tone(330, 0.03, 0.3, 'sawtooth', 0.05, 140); },
  draw:    function () { tone(440, 0, 0.09, 'square', 0.04); tone(440, 0.1, 0.09, 'square', 0.04); },
  locked:  function () { tone(150, 0, 0.15, 'sawtooth', 0.05); },
  victory: function () { [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, i * 0.1, 0.2, 'triangle', 0.1); }); },
  defeat:  function () { [392, 370, 349, 262].forEach(function (f, i) { tone(f, i * 0.22, i === 3 ? 0.6 : 0.24, 'sawtooth', 0.05); }); }
};

function playSound(name) {
  if (!state.soundOn) return;
  try { SOUNDS[name](); } catch (error) { /* sound is optional */ }
}

/* =========================================================
   7. DRAWING
   ---------------------------------------------------------
   The canvas uses its own coordinate system: 800 × 450 on wide
   screens, 480 × 440 on phones (so text stays readable). The
   real pixel size is scaled to match the screen sharpness.
   ========================================================= */

let W = 800;
let H = 450;
let pixelScale = 1;
let dotPattern = null;

function resizeCanvas() {
  const width = Math.max(240, canvas.parentElement.clientWidth);
  const narrow = width < 560;
  W = narrow ? 480 : 800;
  H = narrow ? 440 : 450;
  const cssHeight = Math.round(width * H / W);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.height = cssHeight + 'px';
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  pixelScale = canvas.width / W;
  drawChoiceArt();
}

// Positions of everything, worked out from the canvas size
function sceneLayout() {
  const s = Math.min(W * 0.25, H * 0.38);       // hand size
  return {
    pad: 10,
    s: s,
    leftX: W * 0.26,
    rightX: W * 0.74,
    handY: H * 0.66,
    faceR: W > 600 ? 44 : 34,
    faceX: W - (W > 600 ? 78 : 56),
    faceY: W > 600 ? 84 : 66,
    burstR: Math.min(W, H) * 0.15
  };
}

// --- Small drawing helpers ---

function roundRectPath(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// Mixes two "#rrggbb" colours: amount 0 = first colour, 1 = second
function mixColor(hex, otherHex, amount) {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(otherHex.slice(1), 16);
  const channel = function (shift) {
    const x = (a >> shift) & 255;
    const y = (b >> shift) & 255;
    return Math.round(x + (y - x) * amount);
  };
  return 'rgb(' + channel(16) + ',' + channel(8) + ',' + channel(0) + ')';
}

// The halftone dot texture: a tiny canvas used as a repeating pattern
function getDotPattern() {
  if (!dotPattern) {
    const tile = document.createElement('canvas');
    tile.width = 10;
    tile.height = 10;
    const t = tile.getContext('2d');
    t.fillStyle = 'rgba(20, 20, 20, 0.13)';
    t.beginPath();
    t.arc(5, 5, 2, 0, Math.PI * 2);
    t.fill();
    dotPattern = ctx.createPattern(tile, 'repeat');
  }
  return dotPattern;
}

function starPath(c, x, y, outer, inner, points) {
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + i * Math.PI / points;
    if (i === 0) c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
}

function wrapText(c, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  words.forEach(function (word) {
    const test = line ? line + ' ' + word : word;
    if (c.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);
  return lines;
}

function easeOutBack(x) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/*
  A gloved hand, drawn upright from rounded rectangles.
  Coordinates are in "hand units": we scale the canvas by `size`,
  so 1 unit = size pixels. The thumb is on the left; `mirror`
  flips it for the rival on the right.
*/
function drawHand(c, move, x, y, size, look) {
  const FINGER_X = [-0.255, -0.085, 0.085, 0.255];   // index, middle, ring, little
  const FINGER_TOP = [-0.62, -0.7, -0.64, -0.5];
  c.save();
  c.translate(x, y);
  if (look.mirror) c.scale(-1, 1);
  c.rotate(look.tilt || 0);
  c.scale(size, size);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = INK;
  c.lineWidth = 0.05;

  function part(makePath, fill) {
    c.beginPath();
    makePath();
    c.fillStyle = fill;
    c.fill();
    c.stroke();
  }
  function straightFinger(i, angle) {
    part(function () {
      c.save();
      c.translate(FINGER_X[i], 0.05);
      c.rotate(angle);
      roundRectPath(c, -0.085, FINGER_TOP[i] - 0.05, 0.17, 0.07 - FINGER_TOP[i], 0.085);
      c.restore();
    }, look.glove);
  }
  function curledFinger(i) {
    const cx = FINGER_X[i];
    part(function () { roundRectPath(c, cx - 0.085, -0.25, 0.17, 0.3, 0.085); }, look.glove);
    c.beginPath();                       // a crease where the finger folds
    c.moveTo(cx - 0.045, -0.07);
    c.quadraticCurveTo(cx, -0.03, cx + 0.045, -0.07);
    c.lineWidth = 0.03;
    c.stroke();
    c.lineWidth = 0.05;
  }
  function palm() {
    part(function () { roundRectPath(c, -0.34, -0.14, 0.68, 0.66, 0.16); }, look.glove);
  }
  function thumbAcross(shiftX) {
    part(function () {
      c.save();
      c.translate(shiftX, 0.13);
      c.rotate(-0.12);
      roundRectPath(c, -0.26, -0.085, 0.44, 0.17, 0.085);
      c.restore();
    }, look.glove);
  }
  function thumbOut() {
    part(function () {
      c.save();
      c.translate(-0.27, 0.2);
      c.rotate(-0.85);
      roundRectPath(c, -0.085, -0.43, 0.17, 0.47, 0.085);
      c.restore();
    }, look.glove);
  }

  // Sleeve cuff
  part(function () { roundRectPath(c, -0.37, 0.46, 0.74, 0.32, 0.06); }, look.cuff);
  c.beginPath();
  c.moveTo(-0.37, 0.57);
  c.lineTo(0.37, 0.57);
  c.stroke();

  if (move === SPOCK) {
    thumbOut();
    [-0.24, -0.16, 0.16, 0.24].forEach(function (angle, i) { straightFinger(i, angle); });
    palm();
  } else if (move === LIZARD) {
    palm();
    part(function () { roundRectPath(c, -0.55, -0.56, 0.9, 0.3, 0.15); }, look.glove); // top jaw
    part(function () { roundRectPath(c, -0.5, -0.14, 0.68, 0.2, 0.1); }, look.glove);  // thumb jaw
    part(function () { c.arc(0.06, -0.45, 0.06, 0, Math.PI * 2); }, INK);              // eye
  } else if (move === PAPER) {
    thumbOut();
    [-0.12, -0.04, 0.04, 0.12].forEach(function (angle, i) { straightFinger(i, angle); });
    palm();
  } else if (move === SCISSORS) {
    straightFinger(0, -0.2);
    straightFinger(1, 0.16);
    palm();
    curledFinger(2);
    curledFinger(3);
    thumbAcross(0.02);
  } else {
    palm();
    for (let i = 0; i < 4; i++) curledFinger(i);
    thumbAcross(-0.14);
  }

  // A white shine line: the classic comic highlight
  c.beginPath();
  c.moveTo(-0.24, 0.02);
  c.quadraticCurveTo(-0.27, 0.22, -0.19, 0.38);
  c.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  c.lineWidth = 0.04;
  c.stroke();
  c.restore();
}

/*
  A rival's face: a coloured head, a mask, eyes and a mouth whose
  shape depends on the mood ('smug', 'happy', 'shock', 'sad').
  Again drawn in units: 1 unit = the head's radius.
*/
function drawFace(c, x, y, r, rival, mood) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = INK;
  c.lineWidth = 0.08;

  function shape(makePath, fill) {
    c.beginPath();
    makePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    c.stroke();
  }
  function circle(cx, cy, cr) { c.arc(cx, cy, cr, 0, Math.PI * 2); }

  // Things behind the head
  if (rival.feature === 'ponytail') shape(function () { circle(0.78, -0.58, 0.4); }, rival.accent);
  if (rival.feature === 'hood') shape(function () { circle(0, 0.02, 1.24); }, rival.accent);
  if (rival.feature === 'antenna') {
    shape(function () { c.moveTo(0, -0.95); c.lineTo(0.12, -1.42); });
    shape(function () { circle(0.13, -1.5, 0.15); }, '#ffd23f');
  }

  // Head
  shape(function () { circle(0, 0, 1); }, rival.color);

  // Mask across the eyes
  if (rival.mask !== false) {
    if (rival.feature === 'split') {
      c.save();
      c.beginPath();
      c.rect(-1.2, -1, 1.2, 2);
      c.clip();
      shape(function () { roundRectPath(c, -0.96, -0.44, 1.92, 0.52, 0.26); }, rival.accent);
      c.restore();
      c.save();
      c.beginPath();
      c.rect(0, -1, 1.2, 2);
      c.clip();
      shape(function () { roundRectPath(c, -0.96, -0.44, 1.92, 0.52, 0.26); }, '#ffd23f');
      c.restore();
    } else {
      shape(function () { roundRectPath(c, -0.96, -0.44, 1.92, 0.52, 0.26); }, rival.feature === 'hood' ? INK : rival.accent);
    }
  }

  // Eyes (looking left, towards you)
  const eyeR = mood === 'shock' ? 0.21 : 0.17;
  [-0.36, 0.36].forEach(function (ex) {
    shape(function () { c.ellipse(ex, -0.18, eyeR * 1.15, eyeR, 0, 0, Math.PI * 2); }, '#fff');
    c.beginPath();
    c.arc(ex - (mood === 'shock' ? 0 : 0.06), -0.16, mood === 'shock' ? 0.05 : 0.08, 0, Math.PI * 2);
    c.fillStyle = INK;
    c.fill();
  });

  // Eyebrows
  const brow = { smug: [0.1, -0.12], happy: [-0.05, -0.05], shock: [-0.12, -0.12], sad: [-0.14, 0.1] }[mood] || [0, 0];
  shape(function () {
    c.moveTo(-0.58, -0.5 + brow[0]); c.lineTo(-0.18, -0.5 + brow[1]);
    c.moveTo(0.18, -0.5 + brow[1]); c.lineTo(0.58, -0.5 + brow[0]);
  });

  // Mouth
  c.lineWidth = 0.09;
  if (mood === 'happy') {
    shape(function () { c.moveTo(-0.4, 0.3); c.quadraticCurveTo(0, 0.78, 0.4, 0.3); c.closePath(); }, '#7a1020');
  } else if (mood === 'shock') {
    shape(function () { c.ellipse(0, 0.47, 0.13, 0.18, 0, 0, Math.PI * 2); }, '#7a1020');
  } else if (mood === 'sad') {
    shape(function () { c.moveTo(-0.32, 0.58); c.quadraticCurveTo(0, 0.3, 0.32, 0.58); });
  } else {
    shape(function () { c.moveTo(-0.32, 0.47); c.quadraticCurveTo(0.1, 0.58, 0.36, 0.34); });
  }
  c.lineWidth = 0.08;

  // Things in front of the head
  switch (rival.feature) {
    case 'cap':
      shape(function () { c.arc(0, -0.36, 0.98, Math.PI, 0); c.closePath(); }, rival.accent);
      shape(function () { c.ellipse(-0.82, -0.38, 0.5, 0.13, 0, 0, Math.PI * 2); }, rival.accent);
      break;
    case 'antenna':
      shape(function () { circle(-1.02, 0, 0.14); }, '#d8dde3');
      shape(function () { circle(1.02, 0, 0.14); }, '#d8dde3');
      break;
    case 'star':
      shape(function () { starPath(c, 0, -0.7, 0.24, 0.1, 5); }, '#ffd23f');
      break;
    case 'glasses':
      c.lineWidth = 0.09;
      shape(function () { circle(-0.36, -0.18, 0.29); });
      shape(function () { circle(0.36, -0.18, 0.29); });
      shape(function () { c.moveTo(-0.08, -0.2); c.lineTo(0.08, -0.2); });
      break;
    case 'swirl':
      c.strokeStyle = rival.accent;
      c.lineWidth = 0.07;
      shape(function () {
        for (let a = 0; a < Math.PI * 4; a += 0.2) {
          const rr = 0.02 + a * 0.016;
          const px = Math.cos(a) * rr;
          const py = -0.72 + Math.sin(a) * rr;
          if (a === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
      });
      break;
    case 'gem':
      shape(function () { c.moveTo(0, -0.92); c.lineTo(0.15, -0.72); c.lineTo(0, -0.52); c.lineTo(-0.15, -0.72); c.closePath(); }, '#8ee8ff');
      break;
    case 'crown':
      shape(function () {
        c.moveTo(-0.55, -0.72);
        c.lineTo(-0.62, -1.28); c.lineTo(-0.3, -1.0); c.lineTo(0, -1.38);
        c.lineTo(0.3, -1.0); c.lineTo(0.62, -1.28); c.lineTo(0.55, -0.72);
        c.closePath();
      }, '#ffd23f');
      shape(function () { circle(0, -1.0, 0.08); }, '#ef3b36');
      break;
  }
  c.restore();
}

// A white speech bubble with a tail pointing at (tailX, tailY)
function drawBubble(c, text, x, y, w, tailX, tailY, fontSize) {
  c.font = '700 ' + fontSize + 'px ' + BUBBLE_FONT;
  const lines = wrapText(c, text, w - 26);
  const lineHeight = fontSize * 1.2;
  const h = lines.length * lineHeight + 18;
  const baseX = Math.min(x + w - 26, Math.max(x + 26, tailX - 40));
  const baseY = y + h / 2;
  const tail = function () {
    c.moveTo(baseX - 12, baseY);
    c.lineTo(tailX, tailY);
    c.lineTo(baseX + 12, baseY);
    c.closePath();
  };
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.fillStyle = '#fff';
  c.lineWidth = 7;          // double width: half gets covered below
  c.beginPath(); tail(); c.fill(); c.stroke();
  c.lineWidth = 3.5;
  c.beginPath(); roundRectPath(c, x, y, w, h, 18); c.fill(); c.stroke();
  c.beginPath(); tail(); c.fill(); // hides the bubble's outline where the tail joins
  c.fillStyle = INK;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  lines.forEach(function (line, i) {
    c.fillText(line, x + w / 2, y + 9 + lineHeight * (i + 0.5));
  });
}

// A spiky comic "explosion" with a word in it
function drawBurst(c, x, y, r, word, outer, inner, textColor, rotation) {
  if (r <= 1) return;
  c.save();
  c.translate(x, y);
  c.rotate(rotation || 0);
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.beginPath();
  for (let i = 0; i < 28; i++) {
    const rr = i % 2 === 0 ? r * (i % 4 === 0 ? 1.08 : 0.96) : r * 0.64;
    const a = (i / 28) * Math.PI * 2;
    if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
  c.fillStyle = outer;
  c.fill();
  c.stroke();
  c.beginPath();
  starPath(c, 0, 0, r * 0.78, r * 0.56, 10);
  c.fillStyle = inner;
  c.fill();

  let fontSize = r * 0.5;
  c.font = 'italic 900 ' + fontSize + 'px ' + DISPLAY_FONT;
  const width = c.measureText(word).width;
  if (width > r * 1.45) {
    fontSize *= (r * 1.45) / width;
    c.font = 'italic 900 ' + fontSize + 'px ' + DISPLAY_FONT;
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = Math.max(3, fontSize * 0.14);
  c.strokeStyle = INK;
  c.strokeText(word, 0, 2);
  c.fillStyle = textColor;
  c.fillText(word, 0, 2);
  c.restore();
}

// A yellow caption box, like the narration boxes in comics
function drawCaption(c, text, x, y, fill, color, fontSize) {
  c.font = '900 ' + fontSize + 'px ' + DISPLAY_FONT;
  const w = c.measureText(text).width + 18;
  const h = fontSize + 12;
  c.fillStyle = INK;
  c.fillRect(x + 3, y + 3, w, h);
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
  c.lineWidth = 2.5;
  c.strokeStyle = INK;
  c.strokeRect(x, y, w, h);
  c.fillStyle = color;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(text, x + 9, y + h / 2 + 1);
}

// The two slanted comic panels: yours on the left, the rival's on the right
function panelPath(c, side, pad) {
  const slant = W * 0.035;
  const gap = 7;
  c.beginPath();
  if (side === 'left') {
    c.moveTo(pad, pad);
    c.lineTo(W / 2 + slant - gap, pad);
    c.lineTo(W / 2 - slant - gap, H - pad);
    c.lineTo(pad, H - pad);
  } else {
    c.moveTo(W / 2 + slant + gap, pad);
    c.lineTo(W - pad, pad);
    c.lineTo(W - pad, H - pad);
    c.lineTo(W / 2 - slant + gap, H - pad);
  }
  c.closePath();
}

function drawPanels(rival, L, speedLines, burstX, burstY) {
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, W, H);
  ['left', 'right'].forEach(function (side) {
    ctx.save();
    panelPath(ctx, side, L.pad);
    ctx.clip();
    ctx.fillStyle = side === 'left' ? PLAYER_LOOK.panel : mixColor(rival.color, '#ffffff', 0.55);
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = getDotPattern();
    ctx.fillRect(0, 0, W, H);
    // Speed lines shoot out from the impact point during a reveal
    if (speedLines > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.5 * speedLines) + ')';
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(burstX, burstY);
        ctx.lineTo(burstX + Math.cos(a - 0.03) * W, burstY + Math.sin(a - 0.03) * W);
        ctx.lineTo(burstX + Math.cos(a + 0.03) * W, burstY + Math.sin(a + 0.03) * W);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
    panelPath(ctx, side, L.pad);
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'miter';
    ctx.stroke();
  });
}

function drawScene(now) {
  const phase = state.phase === 'paused' ? state.pausedFrom : state.phase;
  const t = (state.phase === 'paused' ? state.pausedAt : now) - state.phaseStart;
  const rival = currentRival();
  const round = state.round;
  const L = sceneLayout();
  const wide = W > 600;

  ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);

  const revealing = phase === 'reveal' && round && round.outcome !== null;
  const revealT = revealing ? Math.min(1, t / REVEAL_MS) : 0;
  const side = revealing ? (round.outcome === 1 ? -1 : round.outcome === 2 ? 1 : 0) : 0;
  const burstX = W / 2 + side * W * 0.07;
  const burstY = H * 0.44;

  drawPanels(rival, L, revealing ? 1 - revealT : 0, burstX, burstY);

  // Caption boxes
  drawCaption(ctx, 'YOU', L.pad + 12, L.pad + 12, '#ffd23f', INK, wide ? 22 : 20);
  if (state.match && state.match.streak >= 2 && phase !== 'menu' && phase !== 'levels' && phase !== 'intro') {
    drawCaption(ctx, 'STREAK ×' + state.match.streak, L.pad + 12, L.pad + (wide ? 52 : 48), '#ef3b36', '#fff', wide ? 17 : 15);
  }

  // The rival's face and what it says
  let mood = 'smug';
  if (revealing) mood = round.outcome === 2 ? 'happy' : round.outcome === 1 ? 'shock' : 'smug';
  if (phase === 'result' && state.lastResult) mood = state.lastResult.won ? 'sad' : 'happy';
  const bob = reducedMotion ? 0 : Math.sin(now / 420) * 2;
  drawFace(ctx, L.faceX, L.faceY + bob, L.faceR, rival, mood);
  if (state.bubble && phase !== 'countdown' && phase !== 'menu' && phase !== 'levels') {
    const bw = wide ? 250 : 210;
    const bx = L.faceX - L.faceR - 22 - bw;
    drawBubble(ctx, state.bubble, bx, L.pad + 14, bw, L.faceX - L.faceR * 0.9, L.faceY + L.faceR * 0.2, wide ? 18 : 17);
  }

  // Hands
  let playerMove = ROCK;
  let rivalMove = ROCK;
  let px = L.leftX;
  let rx = L.rightX;
  let py = L.handY;
  let ry = L.handY;
  let playerTilt = 0;
  let rivalTilt = 0;

  if (phase === 'countdown' && round) {
    const beat = t / BEAT_MS;
    if (beat < COUNTDOWN_WORDS.length - 1) {
      const lift = Math.abs(Math.sin(beat * Math.PI)) * L.s * 0.32;   // shake, shake, shake...
      py -= lift;
      ry -= lift;
    } else {
      playerMove = round.player;      // ...SHOOT!
      rivalMove = round.rivalMove;
    }
  } else if ((phase === 'reveal' || phase === 'result') && round && round.outcome !== null) {
    playerMove = round.player;
    rivalMove = round.rivalMove;
    if (revealing && !reducedMotion) {
      const lunge = easeOutBack(Math.min(1, t / 240)) * L.s * 0.22;
      px += lunge;
      rx -= lunge;
      const wobble = Math.sin(t / 35) * 0.16 * (1 - revealT);
      if (round.outcome === 1) { rivalTilt = wobble; playerTilt = -0.08; }
      if (round.outcome === 2) { playerTilt = wobble; rivalTilt = -0.08; }
    }
  } else if (!reducedMotion) {
    py += Math.sin(now / 520) * 4;
    ry += Math.sin(now / 520 + 1.3) * 4;
  }

  drawHand(ctx, playerMove, px, py, L.s, { glove: PLAYER_LOOK.glove, cuff: PLAYER_LOOK.cuff, tilt: playerTilt });
  drawHand(ctx, rivalMove, rx, ry, L.s, { glove: rival.color, cuff: rival.accent, mirror: true, tilt: rivalTilt });

  // Middle of the panel: VS, countdown words, or the impact burst
  if (phase === 'countdown') {
    const index = Math.min(COUNTDOWN_WORDS.length - 1, Math.floor(t / BEAT_MS));
    const pop = reducedMotion ? 1 : 1 + 0.3 * Math.max(0, 1 - (t % BEAT_MS) / BEAT_MS);
    drawShout(COUNTDOWN_WORDS[index], W / 2, H * 0.24, (wide ? 60 : 46) * pop);
  } else if (revealing) {
    const grow = reducedMotion ? 1 : easeOutBack(Math.min(1, t / 220));
    const colors = round.outcome === 1 ? ['#ef3b36', '#ffd23f', '#fff']
      : round.outcome === 2 ? [rival.accent, '#ffffff', mixColor(rival.color, '#000000', 0.15)]
        : ['#ffffff', '#cfd8e3', INK];
    drawBurst(ctx, burstX, burstY, L.burstR * grow, round.word, colors[0], colors[1], colors[2], -0.12 * side);
  } else if (phase !== 'result') {
    drawBurst(ctx, W / 2, H * 0.52, L.burstR * 0.62, 'VS', '#ffd23f', '#ffffff', '#ef3b36', -0.08);
  }

  drawParticles();
}

// Big comic lettering: yellow with an ink outline and a red drop shadow
function drawShout(text, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.05);
  ctx.font = 'italic 900 ' + size + 'px ' + DISPLAY_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.16;
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#ef3b36';
  ctx.strokeText(text, 5, 5);
  ctx.fillText(text, 5, 5);
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

// --- Particles: little stars and floating points ---

function spawnWinParticles(points) {
  if (reducedMotion) return;
  const L = sceneLayout();
  const cx = W / 2 - W * 0.07;
  const cy = H * 0.44;
  const colors = ['#ffd23f', '#ef3b36', '#ffffff', '#1f6fe5'];
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 160 + Math.random() * 220;
    particles.push({
      kind: 'star', x: cx, y: cy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 80,
      life: 0, max: 0.8 + Math.random() * 0.4, size: 5 + Math.random() * 6, color: colors[i % colors.length]
    });
  }
  particles.push({ kind: 'text', text: '+' + points, x: L.leftX, y: L.handY - L.s * 0.8, vx: 0, vy: -70, life: 0, max: 1.1, size: W > 600 ? 30 : 26 });
}

function updateParticles(dt) {
  particles.forEach(function (p) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'star') p.vy += 500 * dt; // gravity
  });
  particles = particles.filter(function (p) { return p.life < p.max; });
}

function drawParticles() {
  particles.forEach(function (p) {
    const fade = 1 - p.life / p.max;
    ctx.globalAlpha = Math.max(0, fade);
    if (p.kind === 'star') {
      ctx.beginPath();
      starPath(ctx, p.x, p.y, p.size, p.size * 0.4, 4);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
    } else {
      ctx.font = 'italic 900 ' + p.size + 'px ' + DISPLAY_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(p.text, p.x, p.y);
    }
  });
  ctx.globalAlpha = 1;
}

// The small hand pictures on the three move buttons
function drawChoiceArt() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  choiceButtons.forEach(function (button) {
    if (button.hidden) return;
    const art = button.querySelector('.choice-art');
    const size = art.clientWidth || 64;
    art.width = Math.round(size * dpr);
    art.height = Math.round(size * dpr);
    const c = art.getContext('2d');
    c.setTransform(art.width / 64, 0, 0, art.width / 64, 0, 0);
    c.clearRect(0, 0, 64, 64);
    drawHand(c, Number(button.dataset.move), 34, 34, 36, { glove: PLAYER_LOOK.glove, cuff: PLAYER_LOOK.cuff });
  });
}

// The rival's portrait on the intro screen
function drawPortrait(rival) {
  const portrait = $('intro-face');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const size = portrait.clientWidth || 112;
  portrait.width = Math.round(size * dpr);
  portrait.height = Math.round(size * dpr);
  const c = portrait.getContext('2d');
  c.setTransform(portrait.width / 112, 0, 0, portrait.width / 112, 0, 0);
  c.clearRect(0, 0, 112, 112);
  c.beginPath();
  starPath(c, 56, 56, 54, 42, 14);
  c.fillStyle = '#ffd23f';
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = INK;
  c.stroke();
  drawFace(c, 56, 62, 33, rival, 'smug');
}

let lastFrame = 0;

function gameLoop(now) {
  const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0;
  lastFrame = now;
  update(now);
  updateParticles(state.phase === 'paused' ? 0 : dt);
  drawScene(now);
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   8. INPUT
   ---------------------------------------------------------
   Buttons get "click", which fires for mouse, touch and pen
   alike. The keyboard is handled in one place below.
   ========================================================= */

choiceButtons.forEach(function (button) {
  const move = Number(button.dataset.move);
  button.addEventListener('click', function () {
    if (chooseMove(move)) playSound('click');
  });
  // Hovering or focusing a move highlights it
  button.addEventListener('pointerenter', function (event) {
    if (event.pointerType === 'mouse' && state.phase === 'choose') selectMove(move, false);
  });
  button.addEventListener('focus', function () {
    if (state.phase === 'choose') selectMove(move, false);
  });
});

function selectMove(move, moveFocus) {
  if (move !== state.selected) playSound('tick');
  state.selected = move;
  updateChoices();
  if (moveFocus) focusChoice();
}

function stepSelection(step) {
  const moves = currentRival().moves || 3;
  selectMove((state.selected + step + moves) % moves, true);
}

function focusChoice() {
  if (state.phase === 'choose') choiceButtons[state.selected].focus({ preventScroll: true });
}

// How many columns the level grid has right now (5 on wide screens, 2 on phones)
function levelColumns() {
  const columns = getComputedStyle(levelGrid).gridTemplateColumns.split(' ').filter(Boolean).length;
  return Math.max(1, columns);
}

function moveLevelCursor(step) {
  state.levelCursor = Math.max(1, Math.min(LEVEL_COUNT, state.levelCursor + step));
  const card = levelGrid.querySelector('[data-level="' + state.levelCursor + '"]');
  if (card) {
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'nearest' });
  }
  playSound('tick');
}

document.addEventListener('keydown', function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  // Enter / Space on a focused button already "clicks" it, so leave those alone
  const onButton = event.target && event.target.closest && event.target.closest('button, summary, a, input');
  const confirm = (key === 'Enter' || key === ' ') && !onButton;

  if (key === 'm') { toggleSound(); return; }
  if (key === 'p') { event.preventDefault(); togglePause(); return; }
  if (key === 'Escape') { goBack(); return; }
  if (key === 'r') { restartMatch(); return; }

  switch (state.phase) {
    case 'choose':
      if (/^[1-5]$/.test(key) && Number(key) <= (currentRival().moves || 3)) {
        event.preventDefault();
        if (chooseMove(Number(key) - 1)) playSound('click');
      } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
        event.preventDefault();
        stepSelection(-1);
      } else if (key === 'ArrowRight' || key === 'ArrowDown') {
        event.preventDefault();
        stepSelection(1);
      } else if (confirm) {
        event.preventDefault();
        if (chooseMove(state.selected)) playSound('click');
      }
      break;
    case 'levels':
      if (key === 'ArrowLeft') { event.preventDefault(); moveLevelCursor(-1); }
      else if (key === 'ArrowRight') { event.preventDefault(); moveLevelCursor(1); }
      else if (key === 'ArrowUp') { event.preventDefault(); moveLevelCursor(-levelColumns()); }
      else if (key === 'ArrowDown') { event.preventDefault(); moveLevelCursor(levelColumns()); }
      else if (confirm) { event.preventDefault(); openIntro(state.levelCursor); }
      break;
    case 'menu':
      if (confirm) { event.preventDefault(); playSound('click'); openLevels(); }
      break;
    case 'intro':
      if (confirm) { event.preventDefault(); playSound('click'); startMatch(state.level); }
      break;
    case 'result':
      if (confirm) { event.preventDefault(); nextOrRetry(); }
      break;
  }
});

// Switching tabs pauses a match
document.addEventListener('visibilitychange', function () {
  if (document.hidden && isMatchPhase(state.phase)) togglePause();
});

window.addEventListener('resize', resizeCanvas);

/* =========================================================
   9. USER INTERFACE
   ========================================================= */

const LOCK_SVG = '<svg class="lock-icon" viewBox="0 0 18 20" aria-hidden="true">' +
  '<path d="M4 9V6a5 5 0 0 1 10 0v3" fill="none" stroke="#141414" stroke-width="2.5"/>' +
  '<rect x="1.5" y="8.5" width="15" height="10" rx="2" fill="#ffd23f" stroke="#141414" stroke-width="2"/></svg>';

function hideAllOverlays() {
  [menuOverlay, levelsOverlay, introOverlay, pauseOverlay, resultOverlay].forEach(function (o) { o.hidden = true; });
  pauseButton.textContent = 'Pause';
}

function setVerdict(text, kind) {
  verdictEl.textContent = text;
  verdictEl.className = 'verdict' + (kind ? ' ' + kind : '');
}

function starsText(count) {
  let html = '';
  for (let i = 0; i < 3; i++) html += '<span class="star' + (i < count ? ' on' : '') + '">★</span>';
  return html;
}

function totalStars() {
  return Object.keys(state.levels).reduce(function (sum, key) { return sum + (state.levels[key].stars || 0); }, 0);
}

function renderPips(element, wins, target, label) {
  let html = '';
  for (let i = 0; i < target; i++) html += '<span class="pip' + (i < wins ? ' on' : '') + '"></span>';
  if (element.dataset.html !== html) {     // only touch the page when something changed
    element.innerHTML = html;
    element.dataset.html = html;
  }
  element.setAttribute('aria-label', label + ': ' + wins + ' of ' + target);
}

function updateHud() {
  const rival = currentRival();
  const match = state.match;
  const inMatch = match && state.phase !== 'intro';
  $('hud-level').textContent = state.level;
  const goal = inMatch ? goalState() : null;
  $('hud-rival').textContent = rival.name;
  $('hud-points').textContent = inMatch ? match.points : 0;
  const need = rival.goal === 'each' ? (rival.moves || 3) : rival.target;
  const allow = rival.allow || rival.target;
  const plain = !rival.goal;
  renderPips($('pips-you'), goal ? Math.min(need, goal.have) : 0, need, plain ? 'Your round wins' : 'Your goal');
  renderPips($('pips-rival'), goal ? Math.min(allow, goal.bad) : (rival.head || 0), allow, plain ? rival.name + ' round wins' : 'Mistakes');
  const streak = inMatch ? match.streak : 0;
  $('hud-streak').hidden = streak < 2;
  $('hud-streak-n').textContent = streak;
}

function updateChoices() {
  const active = state.phase === 'choose';
  const rival = currentRival();
  const moves = rival.moves || 3;
  const allowed = active ? allowedMoves() : [];
  choiceButtons.forEach(function (button, i) {
    const wasHidden = button.hidden;
    button.hidden = i >= moves;
    button.classList.toggle('selected', active && i === state.selected);
    button.setAttribute('aria-disabled', String(!active || allowed.indexOf(i) < 0));
    button.querySelector('.choice-left').textContent =
      rival.stock && state.match && i < moves ? '×' + usesLeft(i) : '';
    if (wasHidden && !button.hidden) drawChoiceArt();
  });
}

function openMenu() {
  state.phase = 'menu';
  state.match = null;
  hideAllOverlays();
  updateChoices();
  updateHud();
  $('total-stars').textContent = totalStars();
  setVerdict('Choose a rival to begin!', '');
  menuOverlay.hidden = false;
  $('play-btn').focus({ preventScroll: true });
}

function renderLevels() {
  levelGrid.innerHTML = '';
  RIVALS.forEach(function (rival, index) {
    const level = index + 1;
    const tier = TIERS.find(function (t) { return t[1] === level; });
    if (tier) {
      const heading = document.createElement('h3');
      heading.textContent = tier[0];
      levelGrid.appendChild(heading);
    }
    const locked = level > state.unlocked;
    const record = state.levels[level];
    const stars = record ? record.stars : 0;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'level-card' + (locked ? ' locked' : '');
    card.dataset.level = level;
    card.style.setProperty('--rival', rival.color);
    card.setAttribute('aria-label', locked
      ? 'Level ' + level + ': locked'
      : 'Level ' + level + ': ' + rival.name + ', ' + stars + ' of 3 stars');
    card.innerHTML = '<span class="level-num">' + level + '</span>' +
      '<span class="level-name">' + (locked ? '???' : rival.name) + '</span>' +
      '<span class="level-stars">' + starsText(stars) + '</span>' +
      (record ? '<span class="level-best">' + record.best + ' pts</span>' : '') + (locked ? LOCK_SVG : '');
    card.addEventListener('click', function () {
      state.levelCursor = level;
      openIntro(level);
    });
    levelGrid.appendChild(card);
  });
}

function openLevels() {
  state.phase = 'levels';
  state.match = null;
  hideAllOverlays();
  updateChoices();
  updateHud();
  renderLevels();
  if (state.levelCursor > state.unlocked) state.levelCursor = state.unlocked;
  setVerdict('Choose a rival to begin!', '');
  levelsOverlay.hidden = false;
  const card = levelGrid.querySelector('[data-level="' + state.levelCursor + '"]');
  if (card) {
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'center' });
  }
}

// Shows the rival's card. Returns false (and shakes the card) if the level is locked.
function openIntro(level) {
  if (level < 1 || level > LEVEL_COUNT) return false;
  if (level > state.unlocked) {
    playSound('locked');
    const card = levelGrid.querySelector('[data-level="' + level + '"]');
    if (card) {
      card.classList.remove('shake');
      void card.offsetWidth;               // restart the CSS animation
      card.classList.add('shake');
    }
    return false;
  }
  playSound('click');
  state.level = level;
  state.levelCursor = level;
  state.phase = 'intro';
  state.match = null;
  state.round = null;
  const rival = currentRival();
  const record = state.levels[level];
  state.bubble = rival.quote;
  hideAllOverlays();
  $('intro-level').textContent = 'Level ' + level + ' of ' + LEVEL_COUNT;
  $('intro-name').textContent = rival.name;
  $('intro-title').textContent = rival.title;
  $('intro-quote').textContent = '“' + rival.quote + '”';
  $('intro-hint').textContent = rival.hint;
  $('intro-target').innerHTML = goalText(rival) + '<br>Best: ' +
    starsText(record ? record.stars : 0) + (record ? ' ' + record.best + ' pts' : '');
  updateHud();
  updateChoices();
  setVerdict('Level ' + level + ': ' + rival.name, '');
  introOverlay.hidden = false;
  drawPortrait(rival);
  $('fight-btn').focus({ preventScroll: true });
  return true;
}

function showResult(result) {
  const rival = currentRival();
  const match = state.match;
  const champion = result.won && state.level === LEVEL_COUNT;
  $('result-title').textContent = champion ? 'Champion!' : result.won ? 'Victory!' : 'Defeated!';
  const score = rival.goal ? '' : ' ' + (result.won ? match.you + '–' + match.rival : match.rival + '–' + match.you);
  $('result-text').textContent = result.won
    ? 'You beat ' + rival.name + score + '!' + (champion ? ' All ' + LEVEL_COUNT + ' rivals defeated!' : '')
    : rival.name + ' wins' + score + '. Study the clue and try again!';
  $('result-stats').textContent = 'Points ' + result.points + ' · Draws ' + match.draws + ' · Best streak ×' + match.bestStreak;
  const starsBox = $('result-stars');
  Array.from(starsBox.children).forEach(function (star, i) { star.classList.toggle('on', i < result.stars); });
  starsBox.setAttribute('aria-label', result.stars + ' of 3 stars');
  starsBox.classList.remove('animate');
  void starsBox.offsetWidth;
  starsBox.classList.add('animate');
  $('new-best').hidden = !result.newBest;
  $('next-btn').hidden = !(result.won && state.level < LEVEL_COUNT);
  setVerdict(result.won ? 'Match won! ' + result.stars + ' star' + (result.stars === 1 ? '' : 's') + '.' : 'Match lost.',
    result.won ? 'win' : 'lose');
  resultOverlay.hidden = false;
  ($('next-btn').hidden ? $('retry-btn') : $('next-btn')).focus({ preventScroll: true });
}

function nextOrRetry() {
  playSound('click');
  if (state.lastResult && state.lastResult.won && state.level < LEVEL_COUNT) openIntro(state.level + 1);
  else startMatch(state.level);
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
      version: SAVE_VERSION,
      unlocked: state.unlocked,
      levels: state.levels,
      soundOn: state.soundOn
    }));
  } catch (error) { /* storage blocked: the game still works */ }
}

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || saved.version !== SAVE_VERSION) return;
    if (Number.isInteger(saved.unlocked)) state.unlocked = Math.max(1, Math.min(LEVEL_COUNT, saved.unlocked));
    if (saved.levels && typeof saved.levels === 'object') {
      for (let level = 1; level <= LEVEL_COUNT; level++) {
        const record = saved.levels[level];
        if (record && Number.isInteger(record.stars) && typeof record.best === 'number') {
          state.levels[level] = { stars: Math.max(0, Math.min(3, record.stars)), best: Math.max(0, record.best) };
        }
      }
    }
    // A save from when there were fewer levels: open the one after the last win
    if (state.levels[state.unlocked]) state.unlocked = Math.min(LEVEL_COUNT, state.unlocked + 1);
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
  } catch (error) { /* broken save: start fresh */ }
}

$('play-btn').addEventListener('click', function () { playSound('click'); openLevels(); });
$('levels-back-btn').addEventListener('click', function () { playSound('click'); openMenu(); });
$('fight-btn').addEventListener('click', function () { playSound('click'); startMatch(state.level); });
$('intro-back-btn').addEventListener('click', function () { playSound('click'); openLevels(); });
$('resume-btn').addEventListener('click', togglePause);
$('next-btn').addEventListener('click', nextOrRetry);
$('retry-btn').addEventListener('click', function () { playSound('click'); startMatch(state.level); });
$('result-levels-btn').addEventListener('click', function () { playSound('click'); openLevels(); });
$('result-menu-btn').addEventListener('click', function () { playSound('click'); openMenu(); });
pauseButton.addEventListener('click', togglePause);
$('restart-btn').addEventListener('click', restartMatch);
$('levels-btn').addEventListener('click', function () { playSound('click'); openLevels(); });
soundButton.addEventListener('click', toggleSound);

/* =========================================================
   10. START-UP
   ========================================================= */

function init() {
  loadProgress();
  state.level = state.unlocked;
  state.levelCursor = state.unlocked;
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  resizeCanvas();
  openMenu();
  requestAnimationFrame(gameLoop);
}

init();
