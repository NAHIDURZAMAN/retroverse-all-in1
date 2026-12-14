/* =========================================================
   SNAKES AND LADDERS: Game 14 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas compared with the earlier games:
     - A BOUSTROPHEDON BOARD: square numbers zig-zag up the board
       ("as the ox ploughs"), so square → (row, col) needs a
       little formula
     - LOOKUP TABLES: snakes and ladders as { from: to } objects
     - A TURN-BASED STATE MACHINE for several players
       (roll → choose → move → events → next player)
     - A SCHEDULER for timed steps that can be PAUSED and RESUMED
     - KEYFRAME ANIMATION: hops along squares, climbing a
       ladder, sliding down a snake along a Bézier curve
     - Computer players with different "personalities"
     - Probability: why choosing between two dice matters

   How this file is organised:
     1. Constants      (levels and boards, players, timings)
     2. Game state
     3. Board maths    (square numbers ↔ positions)
     4. Game rules     (moves, snakes, ladders, shields, places)
     5. Turns          (the state machine and the scheduler)
     6. Computer players
     7. Sound effects
     8. Drawing
     9. Input
    10. User interface (screens, panel, saving)
    11. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

// Every level: board size, opponents, and rules.
//   twoDice: roll two dice and choose one
//   exact:   you must land exactly on the last square (extra steps bounce back)
//   shields: squares with a leaf shield; a shield stops one snake bite
//   bots:    'random' players pick a die at random, 'smart' ones think about it
// Snakes go from their head [0] down to their tail [1]; ladders from [0] up to [1].
const LEVELS = [
  { name: 'Seedling Path', size: 5, bots: 1, skill: 'random',
    ladders: [[3, 11], [8, 19]], snakes: [[17, 4], [23, 13]],
    intro: 'Roll the die and race Coco the monkey to the top. Ladders carry you up; snakes slide you down. Roll a 6 and you go again!' },
  { name: 'Banana Grove', size: 6, bots: 1, skill: 'random',
    ladders: [[2, 15], [9, 20], [18, 29]], snakes: [[14, 5], [26, 12], [33, 22]],
    intro: 'A bigger grove with more snakes hiding in the bananas.' },
  { name: 'Two Dice', size: 6, bots: 1, skill: 'random', twoDice: true,
    ladders: [[4, 14], [11, 25], [21, 32]], snakes: [[17, 7], [28, 19], [35, 24]],
    intro: 'Now you roll TWO dice and choose ONE. Pick the die that lands on a ladder, or the one that dodges a snake!' },
  { name: 'Monkey Business', size: 7, bots: 2, skill: 'random', twoDice: true,
    ladders: [[3, 16], [10, 27], [22, 37], [30, 44]], snakes: [[19, 6], [33, 15], [41, 28], [47, 35]],
    intro: 'Kiki the parrot joins the race. Three explorers, one jungle.' },
  { name: 'Exact Landing', size: 7, bots: 2, skill: 'random', twoDice: true, exact: true,
    ladders: [[5, 18], [13, 31], [26, 40]], snakes: [[24, 9], [36, 20], [45, 30], [48, 38]],
    intro: 'New rule: you must land EXACTLY on the last square. Extra steps bounce you back, maybe onto a snake!' },
  { name: 'Leaf Shields', size: 8, bots: 2, skill: 'smart', twoDice: true, shields: [10, 26, 39, 53],
    ladders: [[4, 23], [12, 30], [28, 47], [42, 58]], snakes: [[21, 7], [35, 16], [50, 33], [62, 44]],
    intro: 'Land on a leaf to pick up a shield. A shield stops the next snake bite. And now the others think before they choose!' },
  { name: 'Snake Swamp', size: 8, bots: 2, skill: 'smart', twoDice: true, shields: [9, 22, 31, 49],
    ladders: [[6, 25], [19, 38], [40, 57]], snakes: [[15, 3], [27, 11], [34, 17], [46, 29], [55, 37], [61, 43]],
    intro: 'Six snakes, only three ladders. Collect shields and choose your dice carefully.' },
  { name: 'Four Explorers', size: 10, bots: 3, skill: 'smart', twoDice: true,
    ladders: [[4, 14], [9, 31], [21, 42], [28, 56], [51, 67], [63, 81], [71, 91]],
    snakes: [[17, 7], [54, 34], [62, 19], [66, 45], [87, 24], [93, 73], [95, 75], [98, 79]],
    intro: 'The full 100-square jungle, and Raja the tiger makes it four explorers.' },
  { name: 'Monsoon', size: 10, bots: 3, skill: 'smart', twoDice: true, exact: true, shields: [15, 44, 58, 80],
    ladders: [[3, 22], [11, 29], [20, 38], [36, 57], [52, 69], [60, 78], [74, 88]],
    snakes: [[27, 5], [40, 18], [49, 31], [66, 47], [83, 61], [89, 53], [94, 72], [97, 76], [99, 41]],
    intro: 'The monsoon brings snakes near the top, and you must land exactly on 100. The snake on 99 is the longest of all!' },
  { name: 'The Grand Jungle', size: 10, bots: 3, skill: 'smart', twoDice: true, exact: true, shields: [29, 40, 70, 88],
    ladders: [[2, 23], [8, 34], [19, 45], [33, 51], [50, 72], [63, 84], [77, 96]],
    snakes: [[16, 6], [31, 12], [47, 26], [56, 37], [64, 42], [79, 58], [86, 52], [91, 68], [95, 74], [98, 61], [99, 80]],
    intro: 'Eleven snakes, every rule, three clever rivals. The final expedition!' }
];

// The explorers: you first, then up to three computer players
const PLAYERS = [
  { name: 'You', color: '#ff5a5f', dark: '#b8232b', face: 'explorer' },
  { name: 'Coco', color: '#a0673f', dark: '#5e3a20', face: 'monkey' },
  { name: 'Kiki', color: '#2fbf71', dark: '#16804a', face: 'parrot' },
  { name: 'Raja', color: '#ffb020', dark: '#b36f00', face: 'tiger' }
];

const SNAKE_COLORS = [
  ['#6ccf5f', '#2e7d32'], ['#ff8a3d', '#b34d00'], ['#b57edc', '#6a3d9a'],
  ['#4fc3f7', '#0277bd'], ['#f06292', '#ad1457'], ['#ffd54f', '#c49000']
];

// Timings (an object, so the tests can speed them up). Multiplied by the speed setting.
const TIMING = {
  rollMs: 520,        // the dice tumble
  hopMs: 150,         // one square
  pathMs: 700,        // climbing a ladder or sliding down a snake
  botThinkMs: 450,    // a computer player waits a moment before rolling
  afterMoveMs: 280,   // a short pause before the next turn
  resultMs: 1300
};

const STORAGE_KEY = 'retroverse:snakes-and-ladders';
const MAX_SHIELDS = 2;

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
  levelIndex: 0,
  level: null,
  last: 25,                // the final square
  jumps: {},               // ladder bottoms → tops
  bites: {},               // snake heads → tails
  shieldSquares: [],

  players: [],             // [{ name, color, pos, shields, finished, place, isBot, skill, turns, ladders, bitten }]
  current: 0,              // whose turn
  stage: 'roll',           // 'roll' | 'rolling' | 'choose' | 'moving' | 'wait'
  dice: [],                // the values rolled this turn
  chosen: -1,              // which die was used
  finishedCount: 0,
  message: '',

  anim: null,              // { player, frames, start, total }
  rollStart: 0,
  pops: [],                // little floating texts: { text, x, y, color, start }

  speed: 1,                // 1 = normal, 0.45 = fast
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
   Square 1 is bottom-left. Numbers run left → right on the
   bottom row, then right → left on the next row, and so on:
   a zig-zag called "boustrophedon" (Greek: "as the ox turns
   when ploughing").
   ========================================================= */

// Square number → { row (0 = bottom), col (0 = left) }
function squareToCell(square, size) {
  const index = square - 1;
  const row = Math.floor(index / size);
  const along = index % size;
  const col = row % 2 === 0 ? along : size - 1 - along;   // odd rows run backwards
  return { row: row, col: col };
}

function geometry() {
  const pad = 14;
  const cell = (VIEW - pad * 2) / state.level.size;
  return { pad: pad, cell: cell };
}

// Centre of a square in canvas pixels. Explorers who haven't started yet (square 0) wait on square 1.
function squareCenter(g, square) {
  const size = state.level.size;
  const cell = squareToCell(Math.max(1, square), size);
  return {
    x: g.pad + (cell.col + 0.5) * g.cell,
    y: g.pad + (size - 1 - cell.row + 0.5) * g.cell
  };
}

/* =========================================================
   4. GAME RULES
   ========================================================= */

function buildLookup(pairs) {
  const table = {};
  (pairs || []).forEach(function (pair) { table[pair[0]] = pair[1]; });
  return table;
}

// Where does a player end up after moving `steps`? This is pure: it changes nothing,
// so the computer players (and the tests) can try moves "in their head".
function moveResult(player, steps) {
  const last = state.last;
  const path = [];
  let square = player.pos;
  let bounced = false;
  for (let i = 0; i < steps; i++) {
    if (square === last) { bounced = true; }
    square += bounced ? -1 : 1;
    path.push(square);
    // Without the exact-landing rule, reaching the last square ends the move
    if (!state.level.exact && square === last) break;
  }
  const landed = square;
  let final = landed;
  let event = null;
  let shields = player.shields;
  if (state.jumps[landed]) {
    final = state.jumps[landed];
    event = 'ladder';
  } else if (state.bites[landed]) {
    if (shields > 0) {
      shields--;
      event = 'shielded';
    } else {
      final = state.bites[landed];
      event = 'snake';
    }
  }
  let gotShield = false;
  if (state.shieldSquares.includes(final) && shields < MAX_SHIELDS) {
    shields++;
    gotShield = true;
  }
  return { path: path, landed: landed, final: final, event: event, shields: shields, gotShield: gotShield, bounced: bounced, finished: final === last };
}

// Places: 1st, 2nd… Stars: 1st = 3, 2nd = 2 (with 3+ explorers), any other finish = 1
function starsForPlace(place, playerCount) {
  if (place === 1) return 3;
  if (place === 2 && playerCount >= 3) return 2;
  return 1;
}

// Score: points for the place, a bonus for a quick finish, and 25 per ladder climbed
function computeScore(place, turns, ladders) {
  const placePoints = [1000, 600, 400, 250][place - 1] || 250;
  return placePoints + Math.max(0, 300 - turns * 15) + ladders * 25;
}

/* =========================================================
   5. TURNS: A STATE MACHINE AND A SCHEDULER
   ---------------------------------------------------------
   A turn goes:  roll → (choose) → moving → next player.
   Every timed step goes through schedule(), which remembers
   the step that is waiting (in `pending`). Pause cancels the timer but keeps
   the step; Resume starts it again. Nothing gets lost.
   ========================================================= */

const pending = { timer: null, fn: null };

function schedule(fn, ms) {
  clearTimeout(pending.timer);
  pending.fn = fn;
  pending.timer = setTimeout(function () {
    pending.timer = null;
    pending.fn = null;
    fn();
  }, Math.max(0, ms * state.speed));
}

function cancelSchedule() {
  clearTimeout(pending.timer);
  pending.timer = null;
  pending.fn = null;
}

function currentLevel() {
  return LEVELS[state.levelIndex];
}

function setupLevel(index) {
  cancelSchedule();
  const level = LEVELS[index];
  state.levelIndex = index;
  state.level = level;
  state.last = level.size * level.size;
  state.jumps = buildLookup(level.ladders);
  state.bites = buildLookup(level.snakes);
  state.shieldSquares = level.shields || [];
  state.players = PLAYERS.slice(0, level.bots + 1).map(function (p, i) {
    return {
      name: p.name, color: p.color, dark: p.dark, face: p.face,
      isBot: i > 0, skill: i > 0 ? level.skill : 'human',
      pos: 0, shields: 0, finished: false, place: 0,
      turns: 0, ladders: 0, bitten: 0
    };
  });
  state.current = 0;
  state.stage = 'roll';
  state.dice = [];
  state.chosen = -1;
  state.finishedCount = 0;
  state.anim = null;
  state.pops = [];
  state.lastResult = null;
  particles = [];
  setMessage('Roll the die to start!');
  updateLabels();
  renderPlayers();
  renderDice();
}

function enterPlay() {
  hideAllOverlays();
  state.phase = 'playing';
  saveProgress();
  startTurn();
}

function startLevel(index) {
  setupLevel(index);
  enterPlay();
}

function restart() {
  playSound('click');
  startLevel(state.levelIndex);
}

function startTurn() {
  if (state.phase !== 'playing') return;
  const player = state.players[state.current];
  state.stage = 'roll';
  state.dice = [];
  state.chosen = -1;
  renderDice();
  if (player.isBot) {
    setMessage(player.name + '\'s turn…');
    schedule(rollDice, TIMING.botThinkMs);
  } else {
    setMessage(state.level.twoDice ? 'Your turn: roll two dice!' : 'Your turn: roll the die!');
    document.getElementById('roll-btn').focus({ preventScroll: true });
  }
  renderPlayers();
}

// Roll for whoever's turn it is
function rollDice() {
  if (state.phase !== 'playing' || state.stage !== 'roll') return false;
  const player = state.players[state.current];
  if (player.turnStarted !== true) player.turns++;
  player.turnStarted = true;
  const count = state.level.twoDice ? 2 : 1;
  state.dice = [];
  for (let i = 0; i < count; i++) state.dice.push(1 + Math.floor(random() * 6));
  state.stage = 'rolling';
  state.rollStart = performance.now();
  playSound('roll');
  renderDice();
  schedule(afterRoll, reducedMotion ? 0 : TIMING.rollMs);
  return true;
}

function afterRoll() {
  const player = state.players[state.current];
  renderDice();
  if (state.dice.length === 1) {
    useDie(0);
  } else if (player.isBot) {
    useDie(botChooseDie(player, state.dice));
  } else {
    state.stage = 'choose';
    renderDice();
    quietFocus = true;
    document.getElementById('die-0').focus({ preventScroll: true });
    quietFocus = false;
    setMessage('You rolled ' + state.dice[0] + ' and ' + state.dice[1] + '. Choose one: ' + previewText(0) + ' · ' + previewText(1));
  }
}

// Move with die number `index` (0 or 1)
function useDie(index) {
  if (state.phase !== 'playing') return false;
  if (state.stage !== 'choose' && state.stage !== 'rolling') return false;
  if (index < 0 || index >= state.dice.length) return false;
  const player = state.players[state.current];
  const steps = state.dice[index];
  state.chosen = index;
  renderDice();
  const result = moveResult(player, steps);

  // The rules happen now; the animation catches up
  const from = player.pos;
  player.pos = result.final;
  player.shields = result.shields;
  if (result.event === 'ladder') player.ladders++;
  if (result.event === 'snake') player.bitten++;

  state.stage = 'moving';
  const duration = startMoveAnimation(state.current, from, result);
  describeMove(player, steps, result);
  schedule(function () { afterMove(steps, result); }, duration);
  return true;
}

function describeMove(player, steps, result) {
  const who = player.isBot ? player.name : 'You';
  let text = who + (player.isBot ? ' moves ' : ' move ') + steps + '.';
  if (result.bounced) text += ' Too far: bounce back!';
  if (result.event === 'ladder') text += ' A ladder! Up to ' + result.final + '!';
  if (result.event === 'snake') text += ' A snake! Down to ' + result.final + '.';
  if (result.event === 'shielded') text += ' A snake, but the shield blocks it!';
  if (result.gotShield) text += ' Picked up a leaf shield.';
  setMessage(text);
}

function afterMove(steps, result) {
  const player = state.players[state.current];
  state.anim = null;
  if (result.finished) {
    state.finishedCount++;
    player.finished = true;
    player.place = state.finishedCount;
    if (!player.isBot) { finishGame(); return; }
    setMessage(player.name + ' reaches ' + state.last + ' in place ' + player.place + '!');
    playSound('bot-finish');
    // Every computer player is home: you came last
    if (state.players.every(function (p) { return p.finished || !p.isBot; })) {
      state.players[0].place = state.finishedCount + 1;
      finishGame();
      return;
    }
  }
  renderPlayers();
  // A 6 means another turn (unless you just finished)
  if (steps === 6 && !player.finished) {
    player.turnStarted = true;
    setMessage((player.isBot ? player.name + ' rolled' : 'You rolled') + ' a 6: go again!');
    state.stage = 'wait';
    schedule(startTurnSamePlayer, TIMING.afterMoveMs);
    return;
  }
  player.turnStarted = false;
  state.stage = 'wait';
  schedule(nextPlayer, TIMING.afterMoveMs);
}

function startTurnSamePlayer() {
  startTurn();
}

function nextPlayer() {
  const count = state.players.length;
  for (let i = 1; i <= count; i++) {
    const candidate = (state.current + i) % count;
    if (!state.players[candidate].finished) {
      state.current = candidate;
      break;
    }
  }
  startTurn();
}

function finishGame() {
  cancelSchedule();
  state.phase = 'over';
  state.stage = 'wait';
  const you = state.players[0];
  const stars = starsForPlace(you.place, state.players.length);
  const score = computeScore(you.place, you.turns, you.ladders);
  const newBest = recordResult(state.levelIndex, stars, score);
  state.lastResult = { place: you.place, stars: stars, score: score, turns: you.turns, ladders: you.ladders, bitten: you.bitten, newBest: newBest };
  saveProgress();
  renderPlayers();
  if (you.place === 1) {
    setMessage('You reached ' + state.last + ' first!');
    spawnConfetti(90);
    playSound('win');
  } else {
    setMessage('You finished in place ' + you.place + '.');
    playSound('finish');
  }
  setTimeout(showResult, reducedMotion ? 400 : TIMING.resultMs * state.speed);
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

let pausedStep = null;

function togglePause() {
  if (state.phase === 'playing') {
    pausedStep = pending.fn;          // the step that was waiting, if any
    cancelSchedule();
    if (state.anim) state.anim = null;  // jump the token to its square
    state.phase = 'paused';
    pauseOverlay.hidden = false;
    document.getElementById('resume-btn').focus({ preventScroll: true });
    playSound('click');
  } else if (state.phase === 'paused') {
    state.phase = 'playing';
    pauseOverlay.hidden = true;
    if (pausedStep) schedule(pausedStep, 150);
    pausedStep = null;
    if (state.stage === 'roll' && !state.players[state.current].isBot) document.getElementById('roll-btn').focus({ preventScroll: true });
    playSound('click');
  }
}

/* =========================================================
   6. COMPUTER PLAYERS
   ---------------------------------------------------------
   'random' explorers pick a die without thinking.
   'smart' explorers try both dice "in their head" (moveResult
   changes nothing) and keep the better one: higher square,
   plus a little extra for shields and for a 6 (another turn).
   ========================================================= */

function dieValue(player, steps) {
  const result = moveResult(player, steps);
  return result.final + result.shields * 3 + (steps === 6 && !result.finished ? 3.5 : 0) + (result.finished ? 1000 : 0);
}

function botChooseDie(player, dice) {
  if (player.skill === 'random') return Math.floor(random() * dice.length);
  return dieValue(player, dice[1]) > dieValue(player, dice[0]) ? 1 : 0;
}

// The same thinking, offered to you when you hover a die: where would it take you?
function previewDie(index) {
  if (state.stage !== 'choose' || index < 0 || index >= state.dice.length) return null;
  return moveResult(state.players[state.current], state.dice[index]);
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

function noise(duration, volume) {
  const ac = getAudioContext();
  if (!ac) return;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
  const source = ac.createBufferSource();
  const gain = ac.createGain();
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(gain);
  gain.connect(ac.destination);
  source.start();
}

const SOUNDS = {
  roll: function () { for (let i = 0; i < 5; i++) setTimeout(function () { noise(0.04, 0.08); }, i * 70); },
  hop: function () { tone(520, 0, 0.06, 'triangle', 0.05, 700); },
  ladder: function () { [392, 494, 587, 784].forEach(function (f, i) { tone(f, i * 0.08, 0.14, 'triangle', 0.07); }); },
  snake: function () { tone(700, 0, 0.6, 'sawtooth', 0.04, 120); noise(0.5, 0.03); },
  shield: function () { tone(1046, 0, 0.12, 'sine', 0.07); tone(1568, 0.06, 0.2, 'sine', 0.05); },
  six: function () { tone(880, 0, 0.08, 'square', 0.03); tone(1175, 0.08, 0.1, 'square', 0.03); },
  win: function () { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, i * 0.1, 0.4, 'triangle', 0.08); }); },
  finish: function () { [392, 523.25, 659.25].forEach(function (f, i) { tone(f, i * 0.12, 0.35, 'triangle', 0.07); }); },
  'bot-finish': function () { tone(660, 0, 0.15, 'sine', 0.06); tone(880, 0.1, 0.2, 'sine', 0.05); },
  star: function () { tone(1318.5, 0, 0.35, 'sine', 0.07); tone(1975.5, 0.02, 0.25, 'sine', 0.03); },
  click: function () { tone(900, 0, 0.04, 'square', 0.03); }
};

function playSound(name) {
  if (!state.soundOn) return;
  try { SOUNDS[name](); } catch (error) { /* sound is optional */ }
}

/* =========================================================
   8. DRAWING
   ========================================================= */

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const boardWrap = document.getElementById('board-wrap');

function fitBoard() {
  const pageWidth = document.documentElement.clientWidth;
  const wide = pageWidth >= 880;
  const availableWidth = wide ? Math.min(pageWidth - 320, 600) : Math.min(pageWidth - 24, 600);
  const availableHeight = Math.max(260, window.innerHeight - (wide ? 190 : 250));
  const cssSize = Math.max(260, Math.floor(Math.min(availableWidth, availableHeight)));
  boardWrap.style.width = cssSize + 'px';
  canvas.style.height = cssSize + 'px';
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(cssSize * dpr);
  canvas.height = Math.round(cssSize * dpr);
  view.scale = cssSize / VIEW;
  ctx.setTransform(view.scale * dpr, 0, 0, view.scale * dpr, 0, 0);
}

// --- Snake shapes: a wavy cubic Bézier curve from head to tail ---

function snakeCurve(g, head, tail, index) {
  const a = squareCenter(g, head);
  const b = squareCenter(g, tail);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const wave = Math.min(g.cell * 1.1, length * 0.35) * (index % 2 ? 1 : -1);
  return [a,
    { x: a.x + dx * 0.33 + nx * wave, y: a.y + dy * 0.33 + ny * wave },
    { x: a.x + dx * 0.66 - nx * wave, y: a.y + dy * 0.66 - ny * wave },
    b];
}

function bezierPoint(p, t) {
  const u = 1 - t;
  return {
    x: u * u * u * p[0].x + 3 * u * u * t * p[1].x + 3 * u * t * t * p[2].x + t * t * t * p[3].x,
    y: u * u * u * p[0].y + 3 * u * u * t * p[1].y + 3 * u * t * t * p[2].y + t * t * t * p[3].y
  };
}

function snakeIndex(head) {
  return state.level.snakes.findIndex(function (s) { return s[0] === head; });
}

// --- Token animation: keyframes ---

// Builds the frames for a move and returns how long it takes
function startMoveAnimation(playerIndex, from, result) {
  const g = geometry();
  const frames = [];
  let previous = from;
  result.path.forEach(function (square) {
    frames.push({ type: 'hop', from: previous, to: square, ms: TIMING.hopMs });
    previous = square;
  });
  if (result.event === 'ladder') {
    frames.push({ type: 'line', from: squareCenter(g, result.landed), to: squareCenter(g, result.final), ms: TIMING.pathMs, sound: 'ladder' });
  } else if (result.event === 'snake') {
    frames.push({ type: 'curve', curve: snakeCurve(g, result.landed, result.final, snakeIndex(result.landed)), ms: TIMING.pathMs * 1.2, sound: 'snake' });
  } else if (result.event === 'shielded') {
    frames.push({ type: 'stay', at: result.landed, ms: 250, sound: 'shield' });
  }
  if (result.gotShield) frames.push({ type: 'stay', at: result.final, ms: 200, sound: 'shield' });
  if (reducedMotion) {
    frames.forEach(function (f) { if (f.sound) playSound(f.sound); });
    state.anim = null;
    return 60;
  }
  // Frames are timed in real milliseconds (already sped up); the return value is in
  // "normal speed" milliseconds, because schedule() applies the speed itself.
  let total = 0;
  frames.forEach(function (f) { f.ms *= state.speed; f.start = total; total += f.ms; });
  state.anim = { player: playerIndex, frames: frames, start: performance.now(), total: total, played: -1 };
  if (result.event === 'ladder') addPop('+' + (result.final - result.landed), result.final, '#2e7d32', total);
  if (result.event === 'snake') addPop('−' + (result.landed - result.final), result.final, '#c62828', total);
  return total / state.speed;
}

function addPop(text, square, color, delay) {
  state.pops.push({ text: text, square: square, color: color, start: performance.now() + delay });
}

// Where a player's token is drawn right now
function tokenPosition(g, index, now) {
  const anim = state.anim;
  const player = state.players[index];
  if (!anim || anim.player !== index) return { point: squareCenter(g, player.pos), lift: 0 };
  const t = now - anim.start;
  for (let i = 0; i < anim.frames.length; i++) {
    const f = anim.frames[i];
    if (t >= f.start + f.ms && i < anim.frames.length - 1) continue;
    const k = Math.max(0, Math.min(1, (t - f.start) / f.ms));
    if (i !== anim.played && t >= f.start) {
      anim.played = i;
      playSound(f.sound || 'hop');
    }
    if (f.type === 'hop') {
      const a = squareCenter(g, f.from);
      const b = squareCenter(g, f.to);
      return { point: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, lift: Math.sin(Math.PI * k) * g.cell * 0.35 };
    }
    if (f.type === 'line') {
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      return { point: { x: f.from.x + (f.to.x - f.from.x) * e, y: f.from.y + (f.to.y - f.from.y) * e }, lift: 0 };
    }
    if (f.type === 'curve') return { point: bezierPoint(f.curve, k * k), lift: 0 };
    return { point: squareCenter(g, f.at), lift: Math.sin(Math.PI * k) * g.cell * 0.15 };
  }
  return { point: squareCenter(g, player.pos), lift: 0 };
}

// --- The board ---

const SQUARE_COLORS = ['#f6e7b9', '#cfe8a9', '#f3d58f', '#b9e0a5'];

function drawBoard(g) {
  const size = state.level.size;
  ctx.fillStyle = '#5b3a1e';
  ctx.fillRect(0, 0, VIEW, VIEW);
  for (let square = 1; square <= state.last; square++) {
    const cell = squareToCell(square, size);
    const x = g.pad + cell.col * g.cell;
    const y = g.pad + (size - 1 - cell.row) * g.cell;
    ctx.fillStyle = SQUARE_COLORS[(cell.row + cell.col) % 2 + (cell.row % 2) * 2];
    ctx.fillRect(x, y, g.cell, g.cell);
    ctx.strokeStyle = 'rgba(91, 58, 30, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, g.cell - 1, g.cell - 1);
  }
  // Start and finish
  drawSquareBadge(g, 1, 'START', '#2e7d32');
  drawSquareBadge(g, state.last, 'FINISH', '#c62828');
  state.shieldSquares.forEach(function (square) { drawLeaf(g, square); });
  for (let square = 1; square <= state.last; square++) {
    const cell = squareToCell(square, size);
    const x = g.pad + cell.col * g.cell;
    const y = g.pad + (size - 1 - cell.row) * g.cell;
    ctx.fillStyle = 'rgba(70, 45, 20, 0.75)';
    ctx.font = '700 ' + Math.round(g.cell * 0.22) + 'px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(String(square), x + g.cell * 0.07, y + g.cell * 0.05);
  }
}

const FONT = '"Trebuchet MS", "Segoe UI", Ubuntu, "DejaVu Sans", sans-serif';

function drawSquareBadge(g, square, text, color) {
  const c = squareCenter(g, square);
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.18;
  ctx.fillRect(c.x - g.cell / 2, c.y - g.cell / 2, g.cell, g.cell);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.font = '800 ' + Math.round(g.cell * 0.15) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(text, c.x, c.y + g.cell * 0.45);
  ctx.restore();
}

function drawLeaf(g, square) {
  const c = squareCenter(g, square);
  ctx.save();
  ctx.translate(c.x, c.y + g.cell * 0.06);
  ctx.rotate(-0.6);
  ctx.fillStyle = 'rgba(46, 125, 50, 0.75)';
  ctx.beginPath();
  ctx.ellipse(0, 0, g.cell * 0.3, g.cell * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-g.cell * 0.28, 0);
  ctx.lineTo(g.cell * 0.28, 0);
  ctx.stroke();
  ctx.restore();
}

// Bamboo ladders: two rails with knuckles, and rungs
function drawLadder(g, bottom, top) {
  const a = squareCenter(g, bottom);
  const b = squareCenter(g, top);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  const nx = -dy / length * g.cell * 0.2;
  const ny = dx / length * g.cell * 0.2;
  ctx.save();
  ctx.lineCap = 'round';
  // Rungs first, so the rails cover their ends
  const rungs = Math.max(2, Math.floor(length / (g.cell * 0.42)));
  ctx.strokeStyle = '#a5782a';
  ctx.lineWidth = Math.max(3, g.cell * 0.07);
  for (let i = 1; i < rungs; i++) {
    const t = i / rungs;
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    ctx.beginPath();
    ctx.moveTo(px + nx, py + ny);
    ctx.lineTo(px - nx, py - ny);
    ctx.stroke();
  }
  [1, -1].forEach(function (side) {
    ctx.strokeStyle = '#6b8e23';
    ctx.lineWidth = Math.max(4, g.cell * 0.1);
    ctx.beginPath();
    ctx.moveTo(a.x + nx * side, a.y + ny * side);
    ctx.lineTo(b.x + nx * side, b.y + ny * side);
    ctx.stroke();
    ctx.strokeStyle = '#a4c639';
    ctx.lineWidth = Math.max(1.5, g.cell * 0.035);
    ctx.beginPath();
    ctx.moveTo(a.x + nx * side * 1.15, a.y + ny * side * 1.15);
    ctx.lineTo(b.x + nx * side * 1.15, b.y + ny * side * 1.15);
    ctx.stroke();
    // Bamboo knuckles
    ctx.fillStyle = '#4e6b1a';
    for (let i = 1; i < rungs * 2; i += 2) {
      const t = i / (rungs * 2);
      ctx.beginPath();
      ctx.arc(a.x + dx * t + nx * side, a.y + dy * t + ny * side, Math.max(2, g.cell * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.restore();
}

// A snake: a body that gets thinner towards the tail, stripes, and a friendly-ish face
function drawSnake(g, head, tail, index) {
  const curve = snakeCurve(g, head, tail, index);
  const colors = SNAKE_COLORS[index % SNAKE_COLORS.length];
  const steps = 48;
  const points = [];
  for (let i = 0; i <= steps; i++) points.push(bezierPoint(curve, i / steps));
  ctx.save();
  ctx.lineCap = 'round';
  // Outline, then body, then stripes
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < steps; i++) {
      const width = g.cell * (0.34 - 0.26 * i / steps);
      ctx.beginPath();
      ctx.moveTo(points[i].x, points[i].y);
      ctx.lineTo(points[i + 1].x, points[i + 1].y);
      if (pass === 0) { ctx.strokeStyle = colors[1]; ctx.lineWidth = width + 4; }
      else if (pass === 1) { ctx.strokeStyle = colors[0]; ctx.lineWidth = width; }
      else { if (i % 6 > 1) continue; ctx.strokeStyle = colors[1]; ctx.lineWidth = width * 0.75; }
      ctx.stroke();
    }
  }
  // Head
  const h = points[0];
  const n = points[3];
  const angle = Math.atan2(h.y - n.y, h.x - n.x);
  ctx.translate(h.x, h.y);
  ctx.rotate(angle);
  ctx.fillStyle = colors[0];
  ctx.strokeStyle = colors[1];
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, g.cell * 0.27, g.cell * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Tongue
  ctx.strokeStyle = '#d32f2f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(g.cell * 0.26, 0);
  ctx.lineTo(g.cell * 0.4, 0);
  ctx.lineTo(g.cell * 0.46, -g.cell * 0.05);
  ctx.moveTo(g.cell * 0.4, 0);
  ctx.lineTo(g.cell * 0.46, g.cell * 0.05);
  ctx.stroke();
  // Eyes
  [-1, 1].forEach(function (side) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(g.cell * 0.06, side * g.cell * 0.1, g.cell * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1b1b';
    ctx.beginPath();
    ctx.arc(g.cell * 0.085, side * g.cell * 0.1, g.cell * 0.035, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

// A round explorer token with a small face
function drawToken(g, player, x, y, lift, highlight, now) {
  const r = g.cell * 0.27;
  ctx.save();
  // Shadow on the board
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.85, r * (0.9 - lift / (g.cell * 2)), r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  y -= lift;
  if (highlight) {
    const pulse = reducedMotion ? 0.6 : 0.5 + 0.5 * Math.sin(now / 200);
    ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.5 + 0.5 * pulse).toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 4 + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.25, player.color);
  grad.addColorStop(1, player.dark);
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawFace(player.face, x, y, r);
  ctx.restore();
}

function drawFace(face, x, y, r) {
  ctx.fillStyle = '#1b1b1b';
  // Eyes and a smile, the same for everyone…
  [-1, 1].forEach(function (s) {
    ctx.beginPath();
    ctx.arc(x + s * r * 0.3, y - r * 0.08, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = '#1b1b1b';
  ctx.lineWidth = Math.max(1, r * 0.1);
  ctx.beginPath();
  ctx.arc(x, y + r * 0.1, r * 0.3, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  // …plus one thing that makes each explorer different
  if (face === 'explorer') {          // a safari hat brim
    ctx.fillStyle = '#e8d29b';
    ctx.fillRect(x - r * 0.75, y - r * 0.62, r * 1.5, r * 0.16);
    ctx.fillRect(x - r * 0.42, y - r * 0.95, r * 0.84, r * 0.36);
  } else if (face === 'monkey') {     // round ears
    ctx.fillStyle = '#5e3a20';
    [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.arc(x + s * r * 0.95, y - r * 0.1, r * 0.28, 0, Math.PI * 2); ctx.fill(); });
  } else if (face === 'parrot') {     // a beak
    ctx.fillStyle = '#ffb020';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.15, y + r * 0.05);
    ctx.lineTo(x + r * 0.15, y + r * 0.05);
    ctx.lineTo(x, y + r * 0.4);
    ctx.closePath();
    ctx.fill();
  } else if (face === 'tiger') {      // stripes
    ctx.strokeStyle = '#3b2200';
    ctx.lineWidth = Math.max(1, r * 0.12);
    [-1, 1].forEach(function (s) {
      ctx.beginPath(); ctx.moveTo(x + s * r * 0.55, y - r * 0.6); ctx.lineTo(x + s * r * 0.35, y - r * 0.35); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + s * r * 0.85, y - r * 0.2); ctx.lineTo(x + s * r * 0.6, y - r * 0.1); ctx.stroke();
    });
  }
}

function drawTokens(g, now) {
  // Tokens on the same square sit side by side
  const groups = {};
  state.players.forEach(function (p, i) {
    if (state.anim && state.anim.player === i) return;
    const key = Math.max(1, p.pos);
    (groups[key] = groups[key] || []).push(i);
  });
  const order = state.players.map(function (p, i) { return i; }).sort(function (a, b) { return (a === state.current) - (b === state.current); });
  order.forEach(function (i) {
    const p = state.players[i];
    const pos = tokenPosition(g, i, now);
    let x = pos.point.x;
    let y = pos.point.y;
    const group = groups[Math.max(1, p.pos)];
    if (group && group.length > 1 && !(state.anim && state.anim.player === i)) {
      const k = group.indexOf(i);
      const spread = g.cell * 0.22;
      x += (k % 2 ? 1 : -1) * spread * 0.9;
      y += (k < 2 ? -1 : 1) * spread * 0.7 + (group.length === 2 ? spread * 0.7 : 0);
    }
    drawToken(g, p, x, y, pos.lift, i === state.current && state.phase === 'playing', now);
  });
}

function drawPops(g, now) {
  state.pops = state.pops.filter(function (pop) { return now - pop.start < 1200; });
  state.pops.forEach(function (pop) {
    const t = now - pop.start;
    if (t < 0) return;
    const c = squareCenter(g, pop.square);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t / 1200);
    ctx.font = '800 ' + Math.round(g.cell * 0.4) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff';
    ctx.strokeText(pop.text, c.x, c.y - g.cell * 0.5 - t * 0.03);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, c.x, c.y - g.cell * 0.5 - t * 0.03);
    ctx.restore();
  });
}

// --- Confetti petals after a win ---

function spawnConfetti(count) {
  if (reducedMotion) return;
  const colors = ['#ff5a5f', '#ffb020', '#2fbf71', '#4fc3f7', '#b57edc', '#ffffff'];
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * VIEW, y: -20 - Math.random() * 300,
      vx: (Math.random() - 0.5) * 60, vy: 80 + Math.random() * 120,
      angle: Math.random() * 6, spin: (Math.random() - 0.5) * 6,
      color: colors[i % colors.length], life: 5
    });
  }
}

function updateParticles(dt) {
  particles.forEach(function (p) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.spin * dt; p.life -= dt;
  });
  particles = particles.filter(function (p) { return p.life > 0 && p.y < VIEW + 20; });
}

function drawParticles() {
  particles.forEach(function (p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.color;
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  });
}

function draw(now) {
  if (!state.level) return;
  const g = geometry();
  drawBoard(g);
  state.level.ladders.forEach(function (l) { drawLadder(g, l[0], l[1]); });
  state.level.snakes.forEach(function (s, i) { drawSnake(g, s[0], s[1], i); });
  drawTokens(g, now);
  drawPops(g, now);
  drawParticles();
}

let lastFrameTime = performance.now();

function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  updateParticles(dt);
  draw(now);
  updateDiceAnimation(now);
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   9. INPUT
   ========================================================= */

function humanCanRoll() {
  return state.phase === 'playing' && state.stage === 'roll' && !state.players[state.current].isBot;
}

function humanRoll() {
  if (!humanCanRoll()) return false;
  return rollDice();
}

function humanChoose(index) {
  if (state.phase !== 'playing' || state.stage !== 'choose' || state.players[state.current].isBot) return false;
  playSound('click');
  return useDie(index);
}

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

document.addEventListener('keydown', function (event) {
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  if (key === 'm') { toggleSound(); return; }
  if (key === 'escape') { goBack(); return; }
  if (key === 'p') { togglePause(); return; }
  if (key === 'f') { toggleSpeed(); return; }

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

  if (state.stage === 'choose' && (key === '1' || key === '2')) {
    humanChoose(Number(key) - 1);
  } else if ((key === ' ' || key === 'enter') && !isInteractiveElement(event.target) && humanCanRoll()) {
    event.preventDefault();
    humanRoll();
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
const speedButton = document.getElementById('speed-btn');

function hideAllOverlays() {
  [menuOverlay, levelsOverlay, introOverlay, pauseOverlay, resultOverlay].forEach(function (overlay) {
    overlay.hidden = true;
  });
}

function setText(id, text) {
  const element = document.getElementById(id);
  if (element.textContent !== text) element.textContent = text;
}

function setMessage(text) {
  state.message = text;
  setText('message', text);
}

function updateLabels() {
  setText('level-number', 'Level ' + (state.levelIndex + 1) + ' of ' + LEVELS.length);
  setText('level-title', currentLevel().name);
  setText('rule-text', ruleText(currentLevel()));
}

function ruleText(level) {
  const rules = [level.twoDice ? 'Roll 2 dice, use 1' : 'Roll 1 die'];
  if (level.exact) rules.push('exact finish');
  if (level.shields) rules.push('leaf shields');
  rules.push('6 = roll again');
  return rules.join(' · ');
}

// The players panel: colour, name, square, shields, place
function renderPlayers() {
  const list = document.getElementById('players');
  list.textContent = '';
  state.players.forEach(function (p, i) {
    const li = document.createElement('li');
    li.className = 'player' + (i === state.current && state.phase === 'playing' ? ' active' : '') + (p.finished ? ' finished' : '');
    li.style.setProperty('--token', p.color);
    const status = p.finished ? placeName(p.place) : (p.pos === 0 ? 'Start' : 'Square ' + p.pos);
    li.innerHTML = '<span class="token" aria-hidden="true"></span><b></b><span class="where"></span><span class="shields"></span>';
    li.querySelector('b').textContent = p.name;
    li.querySelector('.where').textContent = status;
    li.querySelector('.shields').textContent = p.shields ? '🍃'.repeat(p.shields) : '';
    li.querySelector('.shields').setAttribute('aria-label', p.shields + ' shields');
    list.appendChild(li);
  });
  const you = state.players[0];
  setText('your-square', String(you ? you.pos : 0));
  setText('your-turns', String(you ? you.turns : 0));
  setText('your-shields', String(you ? you.shields : 0));
  updateButtons();
}

function placeName(place) {
  return ['', '1st', '2nd', '3rd', '4th'][place] || place + 'th';
}

// --- Dice (DOM buttons with pips) ---

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function setDieFace(button, value) {
  if (button.dataset.value === String(value)) return;
  button.dataset.value = String(value);
  button.textContent = '';
  for (let i = 0; i < 9; i++) {
    const pip = document.createElement('span');
    if (PIPS[value] && PIPS[value].includes(i)) pip.className = 'pip';
    button.appendChild(pip);
  }
  button.setAttribute('aria-label', value ? 'Die showing ' + value : 'Die');
}

function renderDice() {
  const count = state.level && state.level.twoDice ? 2 : 1;
  for (let i = 0; i < 2; i++) {
    const button = document.getElementById('die-' + i);
    button.hidden = i >= count;
    if (state.stage !== 'rolling') setDieFace(button, state.dice[i] || 0);
    button.classList.toggle('rolling', state.stage === 'rolling');
    button.classList.toggle('choosable', state.stage === 'choose' && !state.players[state.current].isBot);
    button.classList.toggle('chosen', state.chosen === i);
    button.classList.toggle('unused', state.chosen >= 0 && state.chosen !== i);
    button.disabled = !(state.stage === 'choose' && !state.players[state.current].isBot);
  }
  updateButtons();
}

// While the dice tumble, show random faces
let lastDiceFlip = 0;
function updateDiceAnimation(now) {
  if (state.stage !== 'rolling' || now - lastDiceFlip < 70) return;
  lastDiceFlip = now;
  for (let i = 0; i < state.dice.length; i++) setDieFace(document.getElementById('die-' + i), 1 + Math.floor(Math.random() * 6));
}

function updateButtons() {
  const rollButton = document.getElementById('roll-btn');
  const can = humanCanRoll();
  if (rollButton.disabled !== !can) rollButton.disabled = !can;
  setText('roll-btn', state.level && state.level.twoDice ? 'Roll dice' : 'Roll');
  document.getElementById('pause-btn').disabled = !['playing', 'paused'].includes(state.phase);
  document.getElementById('restart-btn').disabled = !['playing', 'paused', 'over', 'result'].includes(state.phase);
  setText('pause-btn', state.phase === 'paused' ? 'Resume' : 'Pause');
}

// When you can choose, show where each die would take you
let quietFocus = false;

function previewText(index) {
  const preview = previewDie(index);
  if (!preview) return '';
  let text = state.dice[index] + ' → square ' + preview.landed;
  if (preview.event === 'ladder') text += ', ladder up to ' + preview.final + '!';
  if (preview.event === 'snake') text += ', snake down to ' + preview.final + '!';
  if (preview.event === 'shielded') text += ', snake blocked by your shield';
  if (preview.gotShield) text += ', picks up a shield';
  if (preview.bounced) text += ' (bounced back)';
  return text;
}

function showPreview(index) {
  if (quietFocus || !previewDie(index)) return;
  setMessage('Die ' + (index + 1) + ': ' + previewText(index));
}

function totalStars() {
  return Object.keys(state.progress.levels).reduce(function (sum, key) {
    return sum + (state.progress.levels[key].stars || 0);
  }, 0);
}

function leaveCurrentScreen() {
  cancelSchedule();
  pausedStep = null;
  state.anim = null;
  hideAllOverlays();
}

function openMenu() {
  leaveCurrentScreen();
  state.phase = 'menu';
  setText('total-stars', totalStars() + ' / ' + LEVELS.length * 3 + ' stars');
  menuOverlay.hidden = false;
  updateButtons();
  document.getElementById('play-btn').focus({ preventScroll: true });
}

function openLevels() {
  leaveCurrentScreen();
  state.phase = 'levels';
  renderLevelGrid();
  levelsOverlay.hidden = false;
  updateButtons();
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
  const rivals = PLAYERS.slice(1, level.bots + 1).map(function (p) { return p.name; }).join(', ');
  const items = [
    ['Board', level.size * level.size + ' squares'],
    ['Rivals', rivals + (level.skill === 'smart' ? ' (clever)' : '')],
    ['Dice', level.twoDice ? 'roll 2, choose 1' : 'one die'],
    ['Snakes / ladders', level.snakes.length + ' / ' + level.ladders.length]
  ];
  if (level.exact) items.push(['Finish', 'exactly on ' + level.size * level.size]);
  if (level.shields) items.push(['Leaf shields', level.shields.length + ' on the board']);
  const record = state.progress.levels[String(index + 1)];
  if (record && record.best) items.push(['Best', record.best + ' pts · ' + '★'.repeat(record.stars)]);
  items.forEach(function (item) {
    const li = document.createElement('li');
    li.innerHTML = item[0] + ': <b></b>';
    li.querySelector('b').textContent = item[1];
    facts.appendChild(li);
  });
  introOverlay.hidden = false;
  updateButtons();
  document.getElementById('intro-start').focus({ preventScroll: true });
  playSound('click');
}

function beginLevel() {
  if (state.phase !== 'intro') return;
  playSound('click');
  enterPlay();
}

const PLACE_TITLES = ['', 'First Place!', 'Second Place', 'Third Place', 'Fourth Place'];

function showResult() {
  const result = state.lastResult;
  if (!result || state.phase !== 'over') return;
  state.phase = 'result';
  hideAllOverlays();
  const isLast = state.levelIndex === LEVELS.length - 1;
  setText('result-title', result.place === 1 && isLast ? 'Jungle Champion!' : PLACE_TITLES[result.place]);
  const starBox = document.getElementById('result-stars');
  starBox.setAttribute('aria-label', result.stars + ' of 3 stars');
  starBox.querySelectorAll('.star').forEach(function (star, i) {
    star.classList.remove('on');
    void star.offsetWidth;
    if (i < result.stars) star.classList.add('on');
  });
  setText('result-score', String(result.score));
  document.getElementById('new-best').hidden = !result.newBest;
  const finishers = state.players.filter(function (p) { return p.finished; }).sort(function (a, b) { return a.place - b.place; });
  const order = finishers.map(function (p) { return placeName(p.place) + ' ' + p.name; });
  if (!state.players[0].finished) order.push(placeName(result.place) + ' You');
  setText('result-text', result.turns + ' turns · ' + result.ladders + (result.ladders === 1 ? ' ladder' : ' ladders') + ' · ' +
    result.bitten + (result.bitten === 1 ? ' snake bite' : ' snake bites') + '\n' + order.join(' · '));
  const nextButton = document.getElementById('next-btn');
  nextButton.hidden = isLast;
  resultOverlay.hidden = false;
  updateButtons();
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

function toggleSpeed() {
  state.speed = state.speed === 1 ? 0.45 : 1;
  speedButton.textContent = 'Speed: ' + (state.speed === 1 ? 'Normal' : 'Fast');
  speedButton.setAttribute('aria-pressed', String(state.speed !== 1));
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
      fast: state.speed !== 1,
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
    if (saved.fast === true) state.speed = 0.45;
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
document.getElementById('roll-btn').addEventListener('click', humanRoll);
[0, 1].forEach(function (i) {
  const die = document.getElementById('die-' + i);
  die.addEventListener('click', function () { humanChoose(i); });
  die.addEventListener('pointerenter', function () { showPreview(i); });
  die.addEventListener('focus', function () { showPreview(i); });
});
document.getElementById('restart-btn').addEventListener('click', restart);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('levels-btn').addEventListener('click', openLevels);
soundButton.addEventListener('click', toggleSound);
speedButton.addEventListener('click', toggleSpeed);

/* =========================================================
   11. START-UP
   ========================================================= */

function init() {
  loadProgress();
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  speedButton.textContent = 'Speed: ' + (state.speed === 1 ? 'Normal' : 'Fast');
  speedButton.setAttribute('aria-pressed', String(state.speed !== 1));
  fitBoard();
  setupLevel(state.levelIndex);   // a board behind the menu
  openMenu();
  requestAnimationFrame(gameLoop);
}

init();
