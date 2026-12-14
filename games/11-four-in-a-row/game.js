/* =========================================================
   FOUR IN A ROW: Game 11 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas compared with the earlier games:
     - A 2D GRID STORED IN A 1D ARRAY: cell = row × cols + col
     - GRAVITY: each column remembers its height, so a candy
       always lands on the lowest free cell
     - WIN DETECTION in four directions from the last move only
     - A GAME-TREE AI: minimax (written as "negamax") with
       ALPHA-BETA PRUNING, a HEURISTIC that scores unfinished
       boards, MOVE ORDERING (centre first) and ITERATIVE
       DEEPENING with a TIME BUDGET, so the robot never freezes
       the page for long
     - Difficulty from DEPTH and deliberate MISTAKES
     - Falling with GRAVITY (½·g·t²) and a little bounce

   How this file is organised:
     1. Constants      (levels, colours, timings)
     2. Game state
     3. The board      (grid, gravity, four-in-a-row check)
     4. The robot's brain (heuristic, negamax, alpha-beta)
     5. Game rules     (turns, undo, hints, end of game, stars)
     6. Timer
     7. Sound effects
     8. Drawing
     9. Input
    10. User interface (screens, HUD, saving)
    11. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

const EMPTY = 0;
const PINK = 1;      // you: strawberry swirls
const MINT = 2;      // Whisk the robot (or player 2): mint drops
const BLOCK = 3;     // a chocolate block: nobody's candy, it just takes up room

const NEED = 4;      // how many in a row win
const WIN_SCORE = 100000;
const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]];   // →  ↑  ↗  ↘

// Every level: board size, who starts, and how clever Whisk is.
//   depth:   how many moves ahead Whisk looks
//   mistake: the chance that Whisk plays a random column instead
//   timeMs:  the most time Whisk may think (iterative deepening stops there)
//   par:     win in this many of YOUR moves (or fewer) for three stars
// `preset` is a starting position, drawn top row first: P = pink, M = mint, # = chocolate.
const LEVELS = [
  { name: 'Taste Test', cols: 7, rows: 6, first: PINK, depth: 1, mistake: 0.5, par: 9,
    intro: 'Drop strawberry swirls into the rack. Line up four in a row (across, up, or diagonally) before Whisk does. Whisk is still half asleep.' },
  { name: 'Sugar Rush', cols: 7, rows: 6, first: PINK, depth: 2, mistake: 0.3, par: 10,
    intro: 'Whisk has had some sugar and now blocks most of your obvious lines. Try to build two threats at once.' },
  { name: 'Gumdrop Lane', cols: 7, rows: 6, first: PINK, depth: 3, mistake: 0.15, par: 11,
    intro: 'Whisk looks three moves ahead. The middle column is the strongest: it is part of the most lines.' },
  { name: 'The Mini Mixer', cols: 6, rows: 5, first: PINK, depth: 4, mistake: 0.1, par: 9,
    intro: 'A smaller 6 × 5 rack. There is less room, so every candy counts and draws are easier.' },
  { name: 'Whisk Goes First', cols: 7, rows: 6, first: MINT, depth: 4, mistake: 0.06, par: 12,
    intro: 'This time Whisk drops the first candy. Going second is harder: defend first, then strike.' },
  { name: 'Chocolate Blocks', cols: 7, rows: 6, first: PINK, depth: 5, mistake: 0.04, par: 12,
    blocks: [[1, 0], [3, 0], [3, 1], [5, 0]],
    intro: 'Chocolate blocks are stuck in the rack. They belong to nobody and break any line that goes through them.' },
  { name: 'The Big Vat', cols: 9, rows: 7, first: PINK, depth: 5, mistake: 0.03, par: 13, timeMs: 700,
    intro: 'A huge 9 × 7 rack. More room means more ways to win, and more ways to lose.' },
  { name: 'Secret Recipe', cols: 7, rows: 6, first: PINK, depth: 8, mistake: 0, par: 3, moveLimit: 3,
    preset: ['.......', '.......', '.......', '.M.MM..', '.P.PP.M', '.P.MPMP'],
    intro: 'A puzzle! Whisk defends perfectly, but there is a way to win in 3 moves. Find it. Hint: make two threats at once.' },
  { name: 'Night Shift', cols: 7, rows: 6, first: MINT, depth: 6, mistake: 0, par: 15, timeMs: 700,
    intro: 'The factory is dark and Whisk never makes careless mistakes any more. Whisk goes first.' },
  { name: 'Master Mixer', cols: 7, rows: 6, first: PINK, depth: 10, mistake: 0, par: 18, timeMs: 800,
    intro: 'Whisk at full power, looking up to 10 moves ahead. You go first, and with perfect play the first player can always win.' }
];

// Whisk's skill shown on the level intro (by search depth)
const SKILL_NAMES = ['', 'Sleepy', 'Learning', 'Awake', 'Sharp', 'Clever', 'Expert', 'Expert', 'Perfect defender', 'Perfect defender', 'Master'];

// Candy colours: [light, main, dark]
const CANDY = {
  1: { name: 'Strawberry', light: '#ffd6e7', main: '#ff5d9e', dark: '#b8165a', glow: 'rgba(255, 93, 158, 0.75)' },
  2: { name: 'Mint', light: '#d5fff0', main: '#34d399', dark: '#0f7a52', glow: 'rgba(52, 211, 153, 0.75)' }
};
const SPRINKLE_COLORS = ['#ff5d9e', '#34d399', '#ffd166', '#7c5cff', '#4cc9f0', '#ff8c42', '#ffffff'];

// Timings (an object, so the tests can speed them up)
const TIMING = {
  thinkMs: 450,       // Whisk "thinks" at least this long before choosing…
  aimMs: 300,         // …then slides the candy over the chosen column…
  resultMs: 1500,     // …and after the last move we admire the board before the result
  hintMs: 2600        // how long a hint glows
};
const GRAVITY = 5200;         // logical pixels per second² for falling candies
const HINT_DEPTH = 8;         // how far ahead the hint looks
const HINT_TIME_MS = 450;

const STORAGE_KEY = 'retroverse:four-in-a-row';

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

/* =========================================================
   2. GAME STATE
   ========================================================= */

const state = {
  // 'menu' | 'levels' | 'intro' | 'playing' | 'paused' | 'over' | 'result'
  phase: 'menu',
  mode: 'levels',          // 'levels' (you against Whisk) or 'duo' (two players, one screen)

  levelIndex: 0,
  board: null,             // see createBoard()
  turn: PINK,
  history: [],             // every move as { col, row, player }: used by Undo
  myMoves: 0,              // candies YOU dropped (levels mode) or all candies (duo)
  par: 9,
  moveLimit: 0,            // 0 = no limit
  helpUsed: false,         // used Undo or Hint: costs a star

  cursor: 3,               // keyboard column
  showCursor: false,
  hover: -1,               // column under the mouse, or -1
  hint: null,              // { col, until }
  flash: null,             // { col, until }: a full column was clicked
  shakeUntil: 0,

  aiThinking: false,
  aim: null,               // Whisk sliding a candy: { from, to, start, duration }
  aimCol: 3,               // where Whisk's candy waits between turns
  falling: {},             // cell index → { start, fromY, toY } for candies in the air
  winLine: null,           // [[col, row], …] of the winning line
  outcome: null,           // 'win' | 'loss' | 'draw' | 'limit' (levels) or the duo winner
  mood: 'idle',            // Whisk's face: idle | thinking | happy | sad | worried
  moodUntil: 0,

  // Timer (milliseconds)
  clockRunning: false,
  startTime: 0,
  elapsedBefore: 0,

  lastResult: null,
  duoScore: { 1: 0, 2: 0, draws: 0 },
  duoFirst: PINK,          // in duo mode the starting player swaps every game

  soundOn: true,
  progress: { unlocked: 1, levels: {} }   // saved between visits
};

let particles = [];        // sprinkles after a win
let resultTimer = null;
let aiTimer = null;
let aiToken = 0;           // bumps whenever a pending robot move must be cancelled

// The canvas uses its own coordinate system ("logical pixels") that is scaled to fit.
// Wide screens get a 960 × 620 factory, narrow phones a taller 600 × 800 one.
const view = { w: 960, h: 620, scale: 1, narrow: false };

/* =========================================================
   3. THE BOARD
   ---------------------------------------------------------
   The grid is ONE array: cells[row * cols + col]. Row 0 is the
   BOTTOM row, because candies fall down. heights[col] is how
   many cells of that column are filled, so the next candy in
   that column lands on row heights[col]. That is "gravity" in
   one number.
   ========================================================= */

function createBoard(cols, rows, blocks) {
  const board = {
    cols: cols,
    rows: rows,
    cells: new Array(cols * rows).fill(EMPTY),
    heights: new Array(cols).fill(0),
    count: 0,          // candies dropped
    open: 0,           // how many cells can ever be filled (the board is full when count === open)
    windows: [],       // every group of 4 cells in a line (used by the heuristic)
    order: []          // columns from the centre outwards (search the best moves first)
  };
  (blocks || []).forEach(function (b) { board.cells[b[1] * cols + b[0]] = BLOCK; });
  recountBoard(board);

  // Every possible line of 4 that does not cross a chocolate block
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      DIRECTIONS.forEach(function (d) {
        const endC = c + d[0] * (NEED - 1);
        const endR = r + d[1] * (NEED - 1);
        if (endC < 0 || endC >= cols || endR < 0 || endR >= rows) return;
        const window = [];
        for (let k = 0; k < NEED; k++) window.push((r + d[1] * k) * cols + c + d[0] * k);
        if (window.some(function (i) { return board.cells[i] === BLOCK; })) return;
        board.windows.push(window);
      });
    }
  }

  const middle = (cols - 1) / 2;
  board.order = [];
  for (let c = 0; c < cols; c++) board.order.push(c);
  board.order.sort(function (a, b) { return Math.abs(a - middle) - Math.abs(b - middle) || a - b; });
  return board;
}

// Work out heights, count and open from the cells (after blocks or a preset are placed)
function recountBoard(board) {
  board.count = 0;
  board.open = 0;
  for (let c = 0; c < board.cols; c++) {
    let height = 0;
    for (let r = 0; r < board.rows; r++) {
      const v = board.cells[r * board.cols + c];
      if (v !== EMPTY) height = r + 1;
      if (v === PINK || v === MINT) board.count++;
    }
    board.heights[c] = height;
    let candies = 0;
    for (let r = 0; r < height; r++) {
      const v = board.cells[r * board.cols + c];
      if (v === PINK || v === MINT) candies++;
    }
    board.open += board.rows - height + candies;
  }
}

// A level's board, with its chocolate blocks and preset candies
function boardForLevel(level) {
  const blocks = (level.blocks || []).slice();
  const candies = [];
  if (level.preset) {
    level.preset.forEach(function (line, i) {
      const row = level.rows - 1 - i;            // the first string is the TOP row
      for (let col = 0; col < level.cols; col++) {
        const ch = line[col];
        if (ch === '#') blocks.push([col, row]);
        else if (ch === 'P') candies.push([col, row, PINK]);
        else if (ch === 'M') candies.push([col, row, MINT]);
      }
    });
  }
  const board = createBoard(level.cols, level.rows, blocks);
  candies.forEach(function (c) { board.cells[c[1] * level.cols + c[0]] = c[2]; });
  recountBoard(board);
  return board;
}

function cellAt(board, col, row) {
  return board.cells[row * board.cols + col];
}

function canDrop(board, col) {
  return col >= 0 && col < board.cols && board.heights[col] < board.rows;
}

// Drop a candy: it lands on the lowest free cell. Returns the row.
function drop(board, col, player) {
  const row = board.heights[col];
  board.cells[row * board.cols + col] = player;
  board.heights[col]++;
  board.count++;
  return row;
}

// Take the top candy of a column back out (used by Undo and by the AI's search)
function undrop(board, col) {
  board.heights[col]--;
  board.cells[board.heights[col] * board.cols + col] = EMPTY;
  board.count--;
}

function isFull(board) {
  return board.count >= board.open;
}

// The line of 4 or more through (col, row) for `player`, or null.
// Only the LAST move can have made a new line, so we only look through that cell:
// for each direction, walk forwards and backwards while the candies match.
function lineThrough(board, col, row, player) {
  for (let d = 0; d < DIRECTIONS.length; d++) {
    const dc = DIRECTIONS[d][0];
    const dr = DIRECTIONS[d][1];
    const line = [[col, row]];
    for (let sign = 1; sign >= -1; sign -= 2) {
      let c = col + dc * sign;
      let r = row + dr * sign;
      while (c >= 0 && c < board.cols && r >= 0 && r < board.rows && board.cells[r * board.cols + c] === player) {
        if (sign === 1) line.push([c, r]); else line.unshift([c, r]);
        c += dc * sign;
        r += dr * sign;
      }
    }
    if (line.length >= NEED) return line;
  }
  return null;
}

// Would dropping in `col` win for `player`? (Try it, look, take it back.)
function wouldWin(board, col, player) {
  if (!canDrop(board, col)) return false;
  const row = drop(board, col, player);
  const wins = lineThrough(board, col, row, player) !== null;
  undrop(board, col);
  return wins;
}

function legalColumns(board) {
  return board.order.filter(function (col) { return canDrop(board, col); });
}

/* =========================================================
   4. THE ROBOT'S BRAIN
   ---------------------------------------------------------
   MINIMAX: "I pick the move that is best for me, assuming you
   then pick the move that is best for you, and so on."
   NEGAMAX is the same idea in one function: a position that is
   worth +5 for me is worth −5 for you, so we just flip the sign.

   ALPHA-BETA PRUNING skips moves that cannot change the answer:
   once we know a move is worse than one we already have, we
   stop looking at the rest of it.

   Looking all the way to the end is far too slow (there are
   about 4.5 trillion Four in a Row positions), so after `depth`
   moves we GUESS how good the board is with a HEURISTIC.
   ========================================================= */

// Heuristic: how good is this board for `player`? Every window of 4 that only
// one side can still complete is worth points: more candies, more points.
function evaluate(board, player) {
  const other = 3 - player;
  let score = 0;
  const windows = board.windows;
  for (let w = 0; w < windows.length; w++) {
    let mine = 0;
    let theirs = 0;
    for (let k = 0; k < NEED; k++) {
      const v = board.cells[windows[w][k]];
      if (v === player) mine++;
      else if (v === other) theirs++;
    }
    if (mine && theirs) continue;          // blocked: nobody can use this window
    if (mine === 3) score += 6;
    else if (mine === 2) score += 2;
    else if (theirs === 3) score -= 6;
    else if (theirs === 2) score -= 2;
  }
  // The centre column is part of the most lines
  const centre = Math.floor(board.cols / 2);
  for (let r = 0; r < board.rows; r++) {
    const v = board.cells[r * board.cols + centre];
    if (v === player) score += 3;
    else if (v === other) score -= 3;
  }
  return score;
}

// Negamax with alpha-beta. Returns the score for `player`, who is about to move.
// Wins found sooner score higher (WIN_SCORE − ply), so the robot wins quickly
// and, when it is losing, holds out as long as it can.
function negamax(board, depth, alpha, beta, player, ply, search) {
  search.nodes++;
  if ((search.nodes & 1023) === 0 && performance.now() > search.deadline) search.aborted = true;
  if (search.aborted) return 0;

  const order = board.order;
  for (let i = 0; i < order.length; i++) {
    if (wouldWin(board, order[i], player)) return WIN_SCORE - ply;   // I can win right now
  }
  if (isFull(board)) return 0;                                       // a draw
  if (depth === 0) return evaluate(board, player);                   // stop and guess

  let best = -Infinity;
  for (let i = 0; i < order.length; i++) {
    const col = order[i];
    if (!canDrop(board, col)) continue;
    drop(board, col, player);
    const score = -negamax(board, depth - 1, -beta, -alpha, 3 - player, ply + 1, search);
    undrop(board, col);
    if (search.aborted) return 0;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;        // PRUNE: the opponent will never allow this line
  }
  return best;
}

// Iterative deepening: search 1 move ahead, then 2, then 3… and keep the answer of
// the deepest search that finished before the time ran out.
// Returns { col, cols (all equally good columns), score, depth, nodes }.
function searchBestMove(board, player, maxDepth, timeMs) {
  const legal = legalColumns(board);
  const search = { nodes: 0, deadline: performance.now() + (timeMs || 600), aborted: false };
  let result = { col: legal[0], cols: [legal[0]], score: 0, depth: 0, nodes: 0 };

  for (let depth = 1; depth <= maxDepth; depth++) {
    let best = -Infinity;
    let bestCols = [];
    for (let i = 0; i < legal.length; i++) {
      const col = legal[i];
      const row = drop(board, col, player);
      let score;
      if (lineThrough(board, col, row, player)) {
        score = WIN_SCORE;
      } else {
        // alpha = best − 1: moves that are exactly as good as the best still get an
        // exact score, so we can choose randomly between them
        score = -negamax(board, depth - 1, -Infinity, -(best - 1), 3 - player, 1, search);
      }
      undrop(board, col);
      if (search.aborted) break;
      if (score > best) { best = score; bestCols = [col]; } else if (score === best) bestCols.push(col);
    }
    if (search.aborted) break;
    result = { col: bestCols[0], cols: bestCols, score: best, depth: depth, nodes: search.nodes };
    if (Math.abs(best) >= WIN_SCORE - 100) break;     // a forced win or loss: no need to look deeper
  }
  result.nodes = search.nodes;
  return result;
}

// Whisk's move for the current level: sometimes a "mistake", otherwise the search
function pickAiMove(board, level) {
  const legal = legalColumns(board);
  if (Math.random() < (level.mistake || 0)) {
    return legal[Math.floor(Math.random() * legal.length)];
  }
  const found = searchBestMove(board, MINT, level.depth, level.timeMs || 600);
  return found.cols[Math.floor(Math.random() * found.cols.length)];
}

/* =========================================================
   5. GAME RULES
   ========================================================= */

function currentLevel() {
  return LEVELS[state.levelIndex];
}

function isRobotTurn() {
  return state.mode === 'levels' && state.turn === MINT;
}

// Reset everything that belongs to one game
function resetGame(board, firstPlayer) {
  cancelAi();
  clearTimeout(resultTimer);
  state.board = board;
  state.turn = firstPlayer;
  state.history = [];
  state.myMoves = 0;
  state.helpUsed = false;
  state.hint = null;
  state.flash = null;
  state.falling = {};
  state.winLine = null;
  state.outcome = null;
  state.aim = null;
  state.aimCol = Math.floor(board.cols / 2);
  state.cursor = Math.floor(board.cols / 2);
  state.mood = 'idle';
  state.clockRunning = false;
  state.elapsedBefore = 0;
  state.lastResult = null;
  particles = [];
}

// Set up a level (the board shows its start position)
function setupLevel(index) {
  const level = LEVELS[index];
  state.mode = 'levels';
  state.levelIndex = index;
  state.par = level.par;
  state.moveLimit = level.moveLimit || 0;
  resetGame(boardForLevel(level), level.first);
  updateLabels();
}

// Two players on one screen. The first player swaps every game.
function setupDuo() {
  state.mode = 'duo';
  state.par = 0;
  state.moveLimit = 0;
  resetGame(createBoard(7, 6), state.duoFirst);
  updateLabels();
}

// Start playing straight away (Retry, R, Begin)
function enterPlay() {
  hideAllOverlays();
  state.phase = 'playing';
  startClock();
  if (state.mode === 'levels') saveProgress();
  canvas.focus({ preventScroll: true });
  if (isRobotTurn()) scheduleAi();
}

function startLevel(index) {
  fitBoard();
  setupLevel(index);
  enterPlay();
}

function startDuo() {
  fitBoard();
  setupDuo();
  enterPlay();
}

function restart() {
  playSound('click');
  if (state.mode === 'duo') startDuo(); else startLevel(state.levelIndex);
}

// A person drops a candy (mouse, touch or keyboard)
function humanDrop(col) {
  if (state.phase !== 'playing' || isRobotTurn()) return false;
  state.cursor = col;
  return playMove(col);
}

// Drop a candy for whoever's turn it is. Returns true if the move happened.
function playMove(col) {
  if (state.phase !== 'playing') return false;
  const board = state.board;
  if (!canDrop(board, col)) {
    state.flash = { col: col, until: performance.now() + 450 };
    state.shakeUntil = performance.now() + 250;
    playSound('full');
    return false;
  }
  const player = state.turn;
  const row = drop(board, col, player);
  state.history.push({ col: col, row: row, player: player });
  if (state.mode === 'duo' || player === PINK) state.myMoves++;
  state.hint = null;
  startFall(col, row, player);

  const line = lineThrough(board, col, row, player);
  if (line) {
    state.winLine = line;
    finishGame(state.mode === 'duo' ? player : (player === PINK ? 'win' : 'loss'));
    return true;
  }
  if (isFull(board)) {
    finishGame('draw');
    return true;
  }
  if (state.moveLimit && player === PINK && state.myMoves >= state.moveLimit) {
    finishGame('limit');               // the puzzle had to be solved in fewer moves
    return true;
  }

  state.turn = 3 - player;
  if (state.mode === 'levels') {
    // Whisk worries when you threaten to win next move
    if (player === PINK && legalColumns(board).some(function (c) { return wouldWin(board, c, PINK); })) setMood('worried', 1600);
    if (isRobotTurn()) scheduleAi();
  }
  return true;
}

// --- Whisk's turn: think, aim, drop ---

function scheduleAi() {
  const token = ++aiToken;
  state.aiThinking = true;
  if (state.mood !== 'worried') setMood('thinking', 0);   // a worried face stays a moment longer
  aiTimer = setTimeout(function () {
    if (token !== aiToken || state.phase !== 'playing' || !isRobotTurn()) return;
    const col = pickAiMove(state.board, currentLevel());
    // Slide the candy over to the chosen column, then let go
    state.aim = { from: state.aimCol, to: col, start: performance.now(), duration: reducedMotion ? 0 : TIMING.aimMs };
    aiTimer = setTimeout(function () {
      if (token !== aiToken || state.phase !== 'playing') return;
      state.aim = null;
      state.aimCol = col;
      state.aiThinking = false;
      if (state.mood === 'thinking') state.mood = 'idle';
      playMove(col);
    }, reducedMotion ? 0 : TIMING.aimMs);
  }, TIMING.thinkMs);
}

function cancelAi() {
  aiToken++;
  clearTimeout(aiTimer);
  state.aiThinking = false;
  if (state.aim) state.aimCol = state.aim.to;
  state.aim = null;
  if (state.mood === 'thinking') state.mood = 'idle';
}

function setMood(mood, ms) {
  state.mood = mood;
  state.moodUntil = ms ? performance.now() + ms : 0;
}

// --- Undo and hints ---

// Levels: take back your last candy (and Whisk's answer). Duo: take back one candy.
// Using it costs a star.
function undo() {
  if (state.phase !== 'playing') return false;
  const history = state.history;
  const hasPinkMove = history.some(function (m) { return m.player === PINK; });
  if (history.length === 0 || (state.mode === 'levels' && !hasPinkMove)) {
    playSound('full');
    return false;
  }
  cancelAi();
  let last;
  do {
    last = history.pop();
    undrop(state.board, last.col);
    delete state.falling[last.row * state.board.cols + last.col];
    if (state.mode === 'duo' || last.player === PINK) state.myMoves--;
  } while (state.mode === 'levels' && last.player !== PINK);
  state.turn = last.player;
  state.cursor = last.col;
  state.hint = null;
  if (state.mode === 'levels') state.helpUsed = true;
  setMood('idle', 0);
  playSound('undo');
  return true;
}

// Hint: the AI searches for YOUR best column. In levels it costs a star.
function showHint() {
  if (state.phase !== 'playing' || isRobotTurn()) return -1;
  const found = searchBestMove(state.board, state.turn, HINT_DEPTH, HINT_TIME_MS);
  state.hint = { col: found.col, until: performance.now() + TIMING.hintMs };
  state.cursor = found.col;
  if (state.mode === 'levels') state.helpUsed = true;
  playSound('hint');
  return found.col;
}

// --- The end of a game ---

// Stars: 3 for a win within par, 2 for a slower win. Undo or Hint costs one.
function starsFor(moves, par, helpUsed) {
  let stars = moves <= par ? 3 : 2;
  if (helpUsed) stars -= 1;
  return Math.max(1, stars);
}

// Score: 500 for the win, 20 for every cell still empty, up to 300 for speed.
// Help halves it.
function computeScore(emptyCells, seconds, helpUsed) {
  const timeBonus = Math.max(0, Math.round(300 * (1 - seconds / 150)));
  const score = 500 + emptyCells * 20 + timeBonus;
  return helpUsed ? Math.round(score / 2) : score;
}

function finishGame(outcome) {
  cancelAi();
  stopClock();
  state.phase = 'over';
  state.outcome = outcome;
  state.hint = null;
  const seconds = Math.floor(elapsedMs() / 1000);
  const board = state.board;

  if (state.mode === 'duo') {
    if (outcome === 'draw') state.duoScore.draws++; else state.duoScore[outcome]++;
    state.duoFirst = 3 - state.duoFirst;
    state.lastResult = { outcome: outcome, stars: 0, score: 0, seconds: seconds, moves: state.myMoves, newBest: false };
    if (outcome !== 'draw') spawnSprinkles(70);
    playSound(outcome === 'draw' ? 'draw' : 'win');
  } else if (outcome === 'win') {
    const stars = starsFor(state.myMoves, state.par, state.helpUsed);
    const score = computeScore(board.open - board.count, seconds, state.helpUsed);
    const newBest = recordResult(state.levelIndex, stars, score);
    state.lastResult = { outcome: 'win', stars: stars, score: score, seconds: seconds, moves: state.myMoves, newBest: newBest };
    setMood('sad', 0);
    spawnSprinkles(90);
    playSound('win');
  } else {
    state.lastResult = { outcome: outcome, stars: 0, score: 0, seconds: seconds, moves: state.myMoves, newBest: false };
    setMood(outcome === 'loss' ? 'happy' : 'idle', 0);
    playSound(outcome === 'draw' ? 'draw' : 'lose');
  }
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
  saveProgress();
  return newBest;
}

let pausedTurnWasRobot = false;

function togglePause() {
  if (state.phase === 'playing') {
    pausedTurnWasRobot = isRobotTurn();
    cancelAi();
    stopClock();
    state.phase = 'paused';
    pauseOverlay.hidden = false;
    document.getElementById('resume-btn').focus({ preventScroll: true });
    playSound('click');
  } else if (state.phase === 'paused') {
    state.phase = 'playing';
    pauseOverlay.hidden = true;
    startClock();
    if (pausedTurnWasRobot && isRobotTurn()) scheduleAi();
    canvas.focus({ preventScroll: true });
    playSound('click');
  }
}

/* =========================================================
   6. TIMER
   Remember WHEN the clock started and subtract (like Minesweeper).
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

const SOUNDS = {
  // A candy clicking into the rack: lower for Whisk's mint
  land1: function () { tone(520, 0, 0.09, 'triangle', 0.12, 300); tone(1400, 0, 0.03, 'square', 0.02); },
  land2: function () { tone(430, 0, 0.09, 'triangle', 0.12, 250); tone(1200, 0, 0.03, 'square', 0.02); },
  full:  function () { tone(180, 0, 0.14, 'sawtooth', 0.05, 140); },
  undo:  function () { tone(700, 0, 0.12, 'triangle', 0.07, 350); },
  hint:  function () { tone(880, 0, 0.1, 'sine', 0.07); tone(1320, 0.08, 0.16, 'sine', 0.06); },
  // A happy major arpeggio, like a music box
  win:   function () { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, i * 0.09, 0.35, 'triangle', 0.09); }); },
  // Whisk's victory beeps
  lose:  function () { [392, 349.23, 311.13, 261.63].forEach(function (f, i) { tone(f, i * 0.16, 0.22, 'square', 0.035); }); },
  draw:  function () { tone(440, 0, 0.18, 'sine', 0.08); tone(440, 0.2, 0.25, 'sine', 0.06); },
  star:  function () { tone(1318.5, 0, 0.35, 'sine', 0.07); tone(1975.5, 0.02, 0.25, 'sine', 0.03); },
  beep:  function () { tone(990, 0, 0.05, 'square', 0.02); },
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

// Size the canvas to the window, sharp on high-density screens
function fitBoard() {
  const pageWidth = document.documentElement.clientWidth;
  view.narrow = pageWidth < 640;
  view.w = view.narrow ? 600 : 960;
  view.h = view.narrow ? 800 : 620;
  const availableWidth = Math.min(pageWidth - 24, 960);
  const availableHeight = Math.max(280, window.innerHeight - 270);
  const cssWidth = Math.max(280, Math.floor(Math.min(availableWidth, availableHeight * view.w / view.h)));
  const cssHeight = Math.round(cssWidth * view.h / view.w);
  boardWrap.style.width = cssWidth + 'px';
  canvas.style.height = cssHeight + 'px';
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  view.scale = cssWidth / view.w;
  ctx.setTransform(view.scale * dpr, 0, 0, view.scale * dpr, 0, 0);
}

// Where everything goes, in logical pixels (depends on the board size)
function geometry() {
  const board = state.board;
  const cols = board.cols;
  const rows = board.rows;
  let cell, top;
  if (view.narrow) {
    const header = 150;                                  // the two players above the rack
    cell = Math.min((view.w - 44) / cols, (view.h - header - 70) / (rows + 1));
    top = header + (view.h - header - 40 - cell * (rows + 1)) / 2;
  } else {
    cell = Math.min((view.w - 400) / cols, (view.h - 70) / (rows + 1));
    top = (view.h - 30 - cell * (rows + 1)) / 2;
  }
  const width = cell * cols;
  const x0 = (view.w - width) / 2;
  return {
    cell: cell,
    radius: cell * 0.38,
    x0: x0,
    dropY: top + cell * 0.5,          // where a candy waits before it drops
    y0: top + cell,                   // top of the rack
    width: width,
    height: cell * rows,
    pad: cell * 0.2
  };
}

function colX(g, col) {
  return g.x0 + g.cell * (col + 0.5);
}

function rowY(g, row) {
  return g.y0 + g.cell * (state.board.rows - 1 - row + 0.5);   // row 0 is at the bottom
}

// --- Falling candies: y = y0 + ½·g·t², then a tiny bounce ---

const BOUNCE_MS = 170;

function startFall(col, row, player) {
  const g = geometry();
  const key = row * state.board.cols + col;
  const fromY = g.dropY;                 // every candy starts from the waiting spot above the rack
  const toY = rowY(g, row);
  const fallMs = Math.sqrt(2 * Math.max(0, toY - fromY) / GRAVITY) * 1000;
  if (reducedMotion) {
    playSound(player === PINK ? 'land1' : 'land2');
    return;
  }
  state.falling[key] = { start: performance.now(), fromY: fromY, toY: toY, fallMs: fallMs, player: player, landed: false };
}

// The y position of a falling candy, or null once it has settled
function fallingY(key, now, g) {
  const f = state.falling[key];
  if (!f) return null;
  const t = now - f.start;
  if (t < f.fallMs) {
    const s = t / 1000;
    return f.fromY + 0.5 * GRAVITY * s * s;
  }
  if (!f.landed) {
    f.landed = true;
    playSound(f.player === PINK ? 'land1' : 'land2');
  }
  const b = t - f.fallMs;
  if (b < BOUNCE_MS) return f.toY - Math.sin(Math.PI * b / BOUNCE_MS) * g.cell * 0.1;
  delete state.falling[key];
  return null;
}

// --- Shapes ---

function roundRectPath(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A round candy. Strawberry has a white swirl, mint has white sprinkles,
// so they look different even without colour.
function drawCandy(x, y, r, player, alpha, spin) {
  const c = CANDY[player];
  ctx.save();
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.translate(x, y);

  const body = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  body.addColorStop(0, c.light);
  body.addColorStop(0.45, c.main);
  body.addColorStop(1, c.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(spin || 0);
  if (player === PINK) {
    // Swirl: three white arms
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = r * 0.16;
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (let s = 0; s <= 14; s++) {
        const t = s / 14;
        const angle = arm * Math.PI * 2 / 3 + t * 2.4;
        const radius = r * 0.12 + t * r * 0.64;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else {
    // Sprinkles: a ring of little white sticks and a white centre dot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.rotate(i * Math.PI * 2 / 7);
      ctx.translate(r * 0.56, 0);
      ctx.rotate(0.9 + i);
      ctx.beginPath();
      roundRectPath(-r * 0.13, -r * 0.05, r * 0.26, r * 0.1, r * 0.05);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(-(spin || 0));

  // Glossy highlight and rim
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.42, r * 0.28, r * 0.15, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath();
  ctx.arc(0, 0, r - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// A chocolate block filling one cell
function drawChocolate(x, y, size) {
  const half = size / 2;
  ctx.save();
  const grad = ctx.createLinearGradient(x - half, y - half, x + half, y + half);
  grad.addColorStop(0, '#8a5236');
  grad.addColorStop(1, '#4a2617');
  ctx.fillStyle = grad;
  ctx.beginPath();
  roundRectPath(x - half, y - half, size, size, size * 0.14);
  ctx.fill();
  // Four little squares, like a real chocolate bar
  const q = size * 0.36;
  for (let i = 0; i < 4; i++) {
    const qx = x - half + size * 0.1 + (i % 2) * (q + size * 0.08);
    const qy = y - half + size * 0.1 + Math.floor(i / 2) * (q + size * 0.08);
    ctx.fillStyle = 'rgba(255, 210, 170, 0.12)';
    ctx.beginPath();
    roundRectPath(qx, qy, q, q, q * 0.18);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(qx + 2, qy + q - 3, q - 4, 3);
  }
  ctx.restore();
}

// --- The factory ---

function drawBackground(now) {
  const bg = ctx.createLinearGradient(0, 0, 0, view.h);
  bg.addColorStop(0, '#fff3e6');
  bg.addColorStop(1, '#ffd6e0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, view.w, view.h);

  // Soft diagonal candy stripes on the wall
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 140, 180, 0.09)';
  ctx.lineWidth = 26;
  for (let x = -view.h; x < view.w + view.h; x += 70) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + view.h, view.h);
    ctx.stroke();
  }
  ctx.restore();

  // A candy-cane pipe along the top
  const pipeY = 10;
  const pipeH = 16;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, pipeY, view.w, pipeH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, pipeY, view.w, pipeH);
  ctx.clip();
  ctx.fillStyle = '#ff7aa8';
  const shift = reducedMotion ? 0 : (now / 40) % 32;
  for (let x = -32; x < view.w + 32; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x + shift, pipeY + pipeH);
    ctx.lineTo(x + shift + 14, pipeY);
    ctx.lineTo(x + shift + 26, pipeY);
    ctx.lineTo(x + shift + 12, pipeY + pipeH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.fillRect(0, pipeY + pipeH, view.w, 3);

  // A conveyor belt along the bottom, carrying gumdrops
  const beltY = view.h - 24;
  ctx.fillStyle = '#6b4f8f';
  ctx.fillRect(0, beltY, view.w, 24);
  ctx.fillStyle = '#4b3570';
  const roll = reducedMotion ? 0 : (now / 25) % 40;
  for (let x = -40; x < view.w + 40; x += 40) {
    ctx.fillRect(x + roll, beltY + 4, 20, 3);
  }
  const gumColors = ['#ff5d9e', '#ffd166', '#34d399', '#7c5cff', '#4cc9f0'];
  const drift = reducedMotion ? 0 : (now / 25) % 120;
  for (let i = -1; i < view.w / 120 + 1; i++) {
    const gx = i * 120 + drift + 30;
    ctx.fillStyle = gumColors[((i % 5) + 5) % 5];
    ctx.beginPath();
    ctx.moveTo(gx - 11, beltY);
    ctx.quadraticCurveTo(gx - 11, beltY - 18, gx, beltY - 18);
    ctx.quadraticCurveTo(gx + 11, beltY - 18, gx + 11, beltY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(gx - 4, beltY - 12, 3, 2, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The rack: a grape-purple frame with round holes. We draw the candies first and
// the frame on top, so the candies look as if they sit INSIDE the rack.
function drawRackBack(g) {
  ctx.fillStyle = '#2d1f4e';
  ctx.beginPath();
  roundRectPath(g.x0 - g.pad, g.y0 - g.pad, g.width + g.pad * 2, g.height + g.pad * 2, g.pad * 1.4);
  ctx.fill();
}

function drawRackFront(g, now) {
  const board = state.board;
  const x = g.x0 - g.pad;
  const y = g.y0 - g.pad;
  const w = g.width + g.pad * 2;
  const h = g.height + g.pad * 2;
  ctx.save();
  // The frame with holes: the "evenodd" rule leaves every circle empty
  ctx.beginPath();
  roundRectPath(x, y, w, h, g.pad * 1.4);
  for (let col = 0; col < board.cols; col++) {
    for (let row = 0; row < board.rows; row++) {
      const cx = colX(g, col);
      const cy = rowY(g, row);
      ctx.moveTo(cx + g.radius + 2, cy);
      ctx.arc(cx, cy, g.radius + 2, 0, Math.PI * 2);
    }
  }
  const frame = ctx.createLinearGradient(0, y, 0, y + h);
  frame.addColorStop(0, '#9b7bea');
  frame.addColorStop(0.5, '#7454d1');
  frame.addColorStop(1, '#4e33a3');
  ctx.fillStyle = frame;
  ctx.shadowColor = 'rgba(60, 30, 90, 0.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.fill('evenodd');
  ctx.restore();

  // A soft rim around each hole
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 2;
  for (let col = 0; col < board.cols; col++) {
    for (let row = 0; row < board.rows; row++) {
      ctx.beginPath();
      ctx.arc(colX(g, col), rowY(g, row), g.radius + 2, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }
  // Glossy top edge and little feet
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  roundRectPath(x + g.pad, y + 4, w - g.pad * 2, 5, 3);
  ctx.fill();
  ctx.fillStyle = '#4e33a3';
  [x + g.pad * 0.6, x + w - g.pad * 2.6].forEach(function (fx) {
    ctx.beginPath();
    roundRectPath(fx, y + h - 4, g.pad * 2, g.pad * 1.2, 6);
    ctx.fill();
  });

  // A full column that was clicked flashes red
  if (state.flash && now < state.flash.until) {
    const alpha = (state.flash.until - now) / 450;
    ctx.fillStyle = 'rgba(255, 70, 90, ' + (0.35 * alpha).toFixed(3) + ')';
    ctx.fillRect(colX(g, state.flash.col) - g.cell / 2, g.y0 - g.pad, g.cell, g.height + g.pad * 2);
  }
}

// Every candy and chocolate block in the rack
function drawCells(g, now) {
  const board = state.board;
  for (let row = 0; row < board.rows; row++) {
    for (let col = 0; col < board.cols; col++) {
      const v = cellAt(board, col, row);
      if (v === EMPTY) continue;
      const x = colX(g, col);
      if (v === BLOCK) { drawChocolate(x, rowY(g, row), g.cell - 4); continue; }
      const key = row * board.cols + col;
      const y = fallingY(key, now, g);
      drawCandy(x, y === null ? rowY(g, row) : y, g.radius, v, 1, (col * 7 + row * 3) * 0.7);
    }
  }
}

// Where the next candy would land: a column highlight and a dotted ring
function drawAim(g, now) {
  const board = state.board;
  if (state.phase !== 'playing') return;

  if (isRobotTurn()) {
    // Whisk's candy waits (thinking) or slides over to its column
    let col = state.aimCol;
    if (state.aim) {
      const t = state.aim.duration ? Math.min(1, (now - state.aim.start) / state.aim.duration) : 1;
      const k = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      col = state.aim.from + (state.aim.to - state.aim.from) * k;
    }
    const bob = reducedMotion || state.aim ? 0 : Math.sin(now / 160) * 3;
    drawCandy(g.x0 + g.cell * (col + 0.5), g.dropY + bob, g.radius, MINT, 0.95, now / 900);
    return;
  }

  const col = state.hover >= 0 ? state.hover : state.cursor;
  if (col < 0 || col >= board.cols) return;
  const x = colX(g, col);
  const playable = canDrop(board, col);

  ctx.fillStyle = playable ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 70, 90, 0.12)';
  ctx.fillRect(x - g.cell / 2, g.y0, g.cell, g.height);

  if (playable) {
    const ly = rowY(g, board.heights[col]);
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = CANDY[state.turn].main;
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(now / 200);
    ctx.beginPath();
    ctx.arc(x, ly, g.radius - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const bob = reducedMotion ? 0 : Math.sin(now / 220) * 3;
  drawCandy(x, g.dropY + bob, g.radius, state.turn, playable ? 1 : 0.4, now / 1200);

  // Keyboard cursor: a small arrow above the waiting candy
  if (state.showCursor) {
    ctx.fillStyle = '#4a2c2a';
    ctx.beginPath();
    ctx.moveTo(x - 9, g.dropY - g.radius - 14);
    ctx.lineTo(x + 9, g.dropY - g.radius - 14);
    ctx.lineTo(x, g.dropY - g.radius - 4);
    ctx.closePath();
    ctx.fill();
  }
}

// A hint: the suggested column glows
function drawHint(g, now) {
  if (!state.hint) return;
  if (now > state.hint.until) { state.hint = null; return; }
  const x = colX(g, state.hint.col);
  const pulse = 0.5 + 0.5 * Math.sin(now / 150);
  ctx.save();
  const glow = ctx.createLinearGradient(0, g.y0, 0, g.y0 + g.height);
  glow.addColorStop(0, 'rgba(255, 209, 102, ' + (0.55 * pulse + 0.2).toFixed(3) + ')');
  glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - g.cell / 2, g.y0 - g.pad, g.cell, g.height);
  ctx.restore();
}

// The winning line: glowing rings and a ribbon through the candies
function drawWinLine(g, now) {
  if (!state.winLine) return;
  const line = state.winLine;
  const player = cellAt(state.board, line[0][0], line[0][1]);
  const pulse = 0.5 + 0.5 * Math.sin(now / 140);
  ctx.save();
  line.forEach(function (p) {
    ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.6 + 0.4 * pulse).toFixed(3) + ')';
    ctx.lineWidth = 5;
    ctx.shadowColor = CANDY[player].glow;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(colX(g, p[0]), rowY(g, p[1]), g.radius + 1, 0, Math.PI * 2);
    ctx.stroke();
  });
  const first = line[0];
  const last = line[line.length - 1];
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = g.cell * 0.12;
  ctx.lineCap = 'round';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(colX(g, first[0]), rowY(g, first[1]));
  ctx.lineTo(colX(g, last[0]), rowY(g, last[1]));
  ctx.stroke();
  ctx.restore();
}

// --- The players: you on the left, Whisk (or player 2) on the right ---

function playerSpots(g) {
  if (view.narrow) {
    return { left: { x: 130, y: 80, size: 1 }, right: { x: view.w - 130, y: 80, size: 1 } };
  }
  const sideW = g.x0 - g.pad;
  return {
    left: { x: sideW / 2, y: view.h * 0.46, size: 1.25 },
    right: { x: view.w - sideW / 2, y: view.h * 0.46, size: 1.25 }
  };
}

function drawPlayers(g, now) {
  const spots = playerSpots(g);
  const active = state.phase === 'playing' || state.phase === 'paused';
  const duo = state.mode === 'duo';

  drawPlayerBadge(spots.left, PINK, duo ? 'Strawberry' : 'You', active && state.turn === PINK, now,
    duo ? String(state.duoScore[PINK]) : null);
  if (duo) {
    drawPlayerBadge(spots.right, MINT, 'Mint', active && state.turn === MINT, now, String(state.duoScore[MINT]));
  } else {
    drawRobot(spots.right, now, active && state.turn === MINT);
  }
}

function drawPlayerBadge(spot, player, label, isTurn, now, wins) {
  const s = spot.size;
  const r = 34 * s;
  ctx.save();
  if (isTurn) {
    const pulse = reducedMotion ? 0.6 : 0.5 + 0.5 * Math.sin(now / 250);
    ctx.strokeStyle = CANDY[player].main;
    ctx.globalAlpha = 0.35 + 0.4 * pulse;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, r + 10 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  drawCandy(spot.x, spot.y, r, player, 1, now / (isTurn ? 700 : 3000));
  drawLabel(spot.x, spot.y + 78 * s, label, isTurn);
  if (wins !== null) {
    ctx.fillStyle = '#4a2c2a';
    ctx.font = '800 ' + Math.round(15 * s) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(wins + (wins === '1' ? ' win' : ' wins'), spot.x, spot.y + 106 * s);
  }
  ctx.restore();
}

const FONT = '"Trebuchet MS", "Segoe UI", Ubuntu, "DejaVu Sans", sans-serif';

function drawLabel(x, y, text, highlighted) {
  ctx.save();
  ctx.font = '800 17px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = highlighted ? '#4a2c2a' : 'rgba(74, 44, 42, 0.12)';
  ctx.beginPath();
  roundRectPath(x - w / 2, y - 13, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = highlighted ? '#fff6ec' : '#4a2c2a';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}

// Whisk: a little mixer robot with an LED face that changes with its mood
function drawRobot(spot, now, isTurn) {
  const s = spot.size;
  if (state.moodUntil && now > state.moodUntil) { state.mood = state.aiThinking ? 'thinking' : 'idle'; state.moodUntil = 0; }
  const mood = state.mood;
  const bob = reducedMotion ? 0 : Math.sin(now / 400) * 2 * s;
  const x = spot.x;
  const y = spot.y + bob;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // Turn ring
  if (isTurn) {
    const pulse = reducedMotion ? 0.6 : 0.5 + 0.5 * Math.sin(now / 250);
    ctx.strokeStyle = CANDY[MINT].main;
    ctx.globalAlpha = 0.35 + 0.4 * pulse;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -2, 52 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Antenna (blinks while thinking)
  ctx.strokeStyle = '#8b98b8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.lineTo(0, -50);
  ctx.stroke();
  const blink = mood === 'thinking' ? (Math.floor(now / 180) % 2 === 0) : false;
  ctx.fillStyle = blink ? '#ff5d9e' : (mood === 'happy' ? '#34d399' : '#ffd166');
  ctx.beginPath();
  ctx.arc(0, -53, 6, 0, Math.PI * 2);
  ctx.fill();

  // Head
  const head = ctx.createLinearGradient(0, -38, 0, 22);
  head.addColorStop(0, '#eef2fb');
  head.addColorStop(1, '#aab6d3');
  ctx.fillStyle = head;
  ctx.beginPath();
  roundRectPath(-42, -38, 84, 62, 18);
  ctx.fill();
  ctx.strokeStyle = '#7d89aa';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Ear bolts
  ctx.fillStyle = '#ff7aa8';
  ctx.beginPath(); ctx.arc(-44, -8, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(44, -8, 6, 0, Math.PI * 2); ctx.fill();

  // Screen face
  ctx.fillStyle = '#1f2440';
  ctx.beginPath();
  roundRectPath(-32, -28, 64, 42, 10);
  ctx.fill();
  drawRobotFace(mood, now);

  // Body with a mixing bowl and a whisk
  ctx.fillStyle = '#c9d2e8';
  ctx.beginPath();
  roundRectPath(-30, 28, 60, 32, 10);
  ctx.fill();
  ctx.fillStyle = '#ff7aa8';
  ctx.beginPath();
  ctx.arc(0, 44, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8b98b8';
  ctx.lineWidth = 3;
  const wave = reducedMotion ? 0 : Math.sin(now / (mood === 'thinking' ? 90 : 300)) * 0.35;
  ctx.save();
  ctx.translate(30, 40);
  ctx.rotate(-0.6 + wave);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(22, 0); ctx.stroke();
  ctx.lineWidth = 1.6;
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    ctx.ellipse(32, 0, 11, 4 + Math.abs(k) * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  drawLabel(x, spot.y + 78 * s, 'Whisk', isTurn);
}

function drawRobotFace(mood, now) {
  ctx.save();
  ctx.strokeStyle = '#5ef2c2';
  ctx.fillStyle = '#5ef2c2';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.shadowColor = '#5ef2c2';
  ctx.shadowBlur = 8;
  const blinking = !reducedMotion && mood === 'idle' && now % 3200 < 130;
  if (mood === 'happy') {
    // ^ ^ and a big smile
    [-13, 13].forEach(function (ex) {
      ctx.beginPath(); ctx.moveTo(ex - 6, -8); ctx.lineTo(ex, -14); ctx.lineTo(ex + 6, -8); ctx.stroke();
    });
    ctx.beginPath(); ctx.arc(0, 0, 9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else if (mood === 'sad') {
    // > < and a wobbly mouth
    ctx.beginPath(); ctx.moveTo(-19, -15); ctx.lineTo(-11, -10); ctx.lineTo(-19, -5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(19, -15); ctx.lineTo(11, -10); ctx.lineTo(19, -5); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 8, 8, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
  } else if (mood === 'worried') {
    [-13, 13].forEach(function (ex) { ctx.beginPath(); ctx.arc(ex, -9, 5, 0, Math.PI * 2); ctx.fill(); });
    ctx.beginPath(); ctx.moveTo(-20, -19); ctx.lineTo(-8, -16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20, -19); ctx.lineTo(8, -16); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 4, 4, 3, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (mood === 'thinking') {
    // Eyes look up and to the side; three dots "type" below
    [-13, 13].forEach(function (ex) { ctx.beginPath(); roundRectPath(ex - 1, -17, 7, 7, 2); ctx.fill(); });
    const dots = Math.floor(now / 250) % 4;
    for (let i = 0; i < dots; i++) { ctx.beginPath(); ctx.arc(-8 + i * 8, 4, 2.4, 0, Math.PI * 2); ctx.fill(); }
  } else {
    [-13, 13].forEach(function (ex) {
      ctx.beginPath();
      if (blinking) { ctx.moveTo(ex - 5, -9); ctx.lineTo(ex + 5, -9); ctx.stroke(); } else { roundRectPath(ex - 4, -14, 8, 10, 3); ctx.fill(); }
    });
    ctx.beginPath(); ctx.moveTo(-7, 4); ctx.lineTo(7, 4); ctx.stroke();
  }
  ctx.restore();
}

// --- Sprinkles after a win ---

function spawnSprinkles(count) {
  if (reducedMotion) return;
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * view.w,
      y: -20 - Math.random() * view.h * 0.4,
      vx: (Math.random() - 0.5) * 80,
      vy: 120 + Math.random() * 160,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 8,
      color: SPRINKLE_COLORS[Math.floor(Math.random() * SPRINKLE_COLORS.length)],
      life: 4
    });
  }
}

function updateParticles(dt) {
  particles.forEach(function (p) {
    p.vy += 160 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.spin * dt;
    p.life -= dt;
  });
  particles = particles.filter(function (p) { return p.life > 0 && p.y < view.h + 20; });
}

function drawParticles() {
  particles.forEach(function (p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    roundRectPath(-7, -2.5, 14, 5, 2.5);
    ctx.fill();
    ctx.restore();
  });
}

function draw(now) {
  if (!state.board) return;
  const g = geometry();
  ctx.save();
  if (now < state.shakeUntil && !reducedMotion) {
    ctx.translate((Math.random() - 0.5) * 6, 0);
  }
  drawBackground(now);
  drawPlayers(g, now);
  drawRackBack(g);
  drawHint(g, now);
  drawCells(g, now);
  drawRackFront(g, now);
  drawWinLine(g, now);
  drawAim(g, now);
  drawParticles();
  ctx.restore();
}

// --- The loop: draw + keep the counters up to date ---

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
   9. INPUT
   Clicks, taps and keys all end up in humanDrop(col).
   ========================================================= */

// Pointer position in logical canvas pixels
function pointFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * view.w,
    y: (event.clientY - rect.top) / rect.height * view.h
  };
}

// Which column is under this point? (-1 when outside the rack)
function columnAtPoint(point) {
  if (!state.board) return -1;
  const g = geometry();
  const col = Math.floor((point.x - g.x0) / g.cell);
  return col >= 0 && col < state.board.cols ? col : -1;
}

canvas.addEventListener('pointermove', function (event) {
  if (event.pointerType === 'touch') return;      // fingers don't hover
  state.hover = columnAtPoint(pointFromEvent(event));
  if (state.hover >= 0) {
    state.cursor = state.hover;
    state.showCursor = false;
  }
});

canvas.addEventListener('pointerleave', function () {
  state.hover = -1;
});

canvas.addEventListener('pointerdown', function (event) {
  if (event.button > 0) return;
  canvas.focus({ preventScroll: true });
  const col = columnAtPoint(pointFromEvent(event));
  if (col < 0 || state.phase !== 'playing') return;
  state.showCursor = false;
  humanDrop(col);
});

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

function moveCursor(step) {
  if (!state.board) return;
  state.showCursor = true;
  state.hover = -1;
  state.cursor = (state.cursor + step + state.board.cols) % state.board.cols;
  playSound('beep');
}

document.addEventListener('keydown', function (event) {
  const key = event.key.toLowerCase();

  // Ctrl+Z / Cmd+Z = undo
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

  if (/^[1-9]$/.test(key)) {
    const col = Number(key) - 1;
    if (col < state.board.cols) { state.showCursor = true; humanDrop(col); }
  } else if (key === 'arrowleft' || key === 'a') {
    event.preventDefault();
    moveCursor(-1);
  } else if (key === 'arrowright' || key === 'd') {
    event.preventDefault();
    moveCursor(1);
  } else if ((key === ' ' || key === 'enter' || key === 'arrowdown' || key === 's') && !isInteractiveElement(event.target)) {
    event.preventDefault();
    state.showCursor = true;
    humanDrop(state.cursor);
  } else if (key === 'u') {
    undo();
  } else if (key === 'h') {
    showHint();
  }
});

// Pause when the tab is hidden, so the clock doesn't run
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

// Labels that change only when the level or mode changes
function updateLabels() {
  const duo = state.mode === 'duo';
  if (duo) {
    setText('level-number', 'Two players');
    setText('level-title', 'Strawberry vs Mint');
  } else {
    setText('level-number', 'Level ' + (state.levelIndex + 1) + ' of ' + LEVELS.length);
    setText('level-title', currentLevel().name);
  }
  setText('moves-label', duo ? 'Candies' : 'Moves');
  setText('par-label', duo ? 'Score' : (state.moveLimit ? 'Limit' : 'Par'));
}

function turnText() {
  if (state.phase === 'over' || state.phase === 'result') {
    const o = state.outcome;
    if (o === 'win') return 'You win!';
    if (o === 'loss') return 'Whisk wins';
    if (o === 'draw') return 'Draw';
    if (o === 'limit') return 'Out of moves';
    if (o === PINK || o === MINT) return CANDY[o].name + ' wins!';
    return '';
  }
  if (state.phase === 'paused') return 'Paused';
  if (state.mode === 'duo') return CANDY[state.turn].name + "'s turn";
  return state.turn === PINK ? 'Your turn' : 'Whisk is thinking…';
}

function updateHud() {
  if (!state.board) return;
  const duo = state.mode === 'duo';
  setText('moves', String(state.myMoves));
  setText('par', duo ? state.duoScore[PINK] + '–' + state.duoScore[MINT] : String(state.moveLimit || state.par));
  setText('timer', formatTime(Math.floor(elapsedMs() / 1000)));
  setText('turn-text', turnText());
  const pill = document.getElementById('turn');
  const who = state.phase === 'over' || state.phase === 'result' ? 'done' : (state.turn === PINK ? 'pink' : 'mint');
  if (pill.dataset.who !== who) pill.dataset.who = who;
  const parCounter = document.getElementById('par-counter');
  const overPar = !duo && state.phase === 'playing' && (state.moveLimit
    ? state.moveLimit - state.myMoves <= 1
    : state.myMoves >= state.par);
  parCounter.classList.toggle('warning', overPar);

  const myTurn = state.phase === 'playing' && !isRobotTurn();
  setDisabled('undo-btn', !(state.phase === 'playing' && (duo ? state.history.length > 0 : state.history.some(function (m) { return m.player === PINK; }))));
  setDisabled('hint-btn', !myTurn);
  setDisabled('pause-btn', !['playing', 'paused'].includes(state.phase));
  setDisabled('restart-btn', !['playing', 'paused', 'over', 'result'].includes(state.phase));
  setText('pause-btn', state.phase === 'paused' ? 'Resume' : 'Pause');
  setText('levels-btn', duo ? 'Menu' : 'Levels');
}

function totalStars() {
  return Object.keys(state.progress.levels).reduce(function (sum, key) {
    return sum + (state.progress.levels[key].stars || 0);
  }, 0);
}

// --- Screens ---

function leaveCurrentScreen() {
  clearTimeout(resultTimer);
  cancelAi();
  stopClock();
  hideAllOverlays();
}

function openMenu() {
  leaveCurrentScreen();
  state.phase = 'menu';
  setText('total-stars', totalStars() + ' / ' + LEVELS.length * 3 + ' stars');
  menuOverlay.hidden = false;
  document.getElementById('play-btn').focus({ preventScroll: true });
}

function openLevels() {
  leaveCurrentScreen();
  if (state.mode === 'duo') setupLevel(Math.min(state.levelIndex, state.progress.unlocked - 1));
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

function openIntro(index) {
  if (index + 1 > state.progress.unlocked) return;
  leaveCurrentScreen();
  fitBoard();
  setupLevel(index);           // the board behind shows the start position
  state.phase = 'intro';
  const level = LEVELS[index];
  setText('intro-number', 'Level ' + (index + 1));
  setText('intro-title', level.name);
  setText('intro-text', level.intro);
  const facts = document.getElementById('intro-facts');
  facts.textContent = '';
  const items = [
    ['Rack', level.cols + ' × ' + level.rows],
    ['First move', level.first === PINK ? 'You' : 'Whisk'],
    ['Whisk', SKILL_NAMES[Math.min(level.depth, SKILL_NAMES.length - 1)]],
    level.moveLimit ? ['Win within', level.moveLimit + ' moves'] : ['Par for ★★★', level.par + ' moves']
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

const RESULT_TITLES = {
  win: 'Sweet Victory!',
  loss: 'Whisk Wins',
  draw: 'A Sticky Draw',
  limit: 'Recipe Failed'
};

function showResult() {
  resultTimer = null;
  const result = state.lastResult;
  if (!result) return;
  state.phase = 'result';
  hideAllOverlays();
  const duo = state.mode === 'duo';
  const isLast = state.levelIndex === LEVELS.length - 1;
  const won = !duo && result.outcome === 'win';

  let title;
  if (duo) title = result.outcome === 'draw' ? 'It\'s a Draw!' : CANDY[result.outcome].name + ' Wins!';
  else title = won && isLast ? 'Master Mixer Beaten!' : RESULT_TITLES[result.outcome];
  setText('result-title', title);

  const starBox = document.getElementById('result-stars');
  starBox.hidden = duo;
  starBox.setAttribute('aria-label', result.stars + ' of 3 stars');
  starBox.querySelectorAll('.star').forEach(function (star, i) {
    star.classList.remove('on');
    void star.offsetWidth;   // restart the CSS animation
    if (i < result.stars) star.classList.add('on');
  });
  document.getElementById('result-score-line').hidden = !won;
  setText('result-score', String(result.score));
  document.getElementById('new-best').hidden = !result.newBest;

  let text;
  if (duo) {
    text = 'Strawberry ' + state.duoScore[PINK] + ' · Mint ' + state.duoScore[MINT] + ' · Draws ' + state.duoScore.draws;
  } else if (won) {
    text = 'Won in ' + result.moves + ' moves (par ' + state.par + ') · ' + formatTime(result.seconds) +
      (state.helpUsed ? ' · used Undo or Hint' : '');
  } else if (result.outcome === 'loss') {
    text = 'Whisk lined up four. Try again: watch for its threats!';
  } else if (result.outcome === 'limit') {
    text = 'The recipe needs a win within ' + state.moveLimit + ' moves. Look for a double threat.';
  } else {
    text = 'The rack is full and nobody has four in a row.';
  }
  setText('result-text', text);

  const nextButton = document.getElementById('next-btn');
  nextButton.hidden = !won || isLast;
  setText('retry-btn', duo ? 'Play again' : 'Retry');
  document.getElementById('result-levels').hidden = duo;
  resultOverlay.hidden = false;
  (nextButton.hidden ? document.getElementById('retry-btn') : nextButton).focus({ preventScroll: true });
  for (let i = 0; i < result.stars; i++) {
    setTimeout(function () { playSound('star'); }, reducedMotion ? 0 : 250 * i + 150);
  }
}

// Esc: one step back
function goBack() {
  if (state.mode === 'duo' && ['playing', 'paused', 'over', 'result'].includes(state.phase)) { openMenu(); return; }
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
document.getElementById('duo-btn').addEventListener('click', function () { playSound('click'); startDuo(); });
document.getElementById('levels-back').addEventListener('click', openMenu);
document.getElementById('intro-start').addEventListener('click', beginLevel);
document.getElementById('intro-back').addEventListener('click', openLevels);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('pause-levels').addEventListener('click', function () { if (state.mode === 'duo') openMenu(); else openLevels(); });
document.getElementById('next-btn').addEventListener('click', function () { openIntro(state.levelIndex + 1); });
document.getElementById('retry-btn').addEventListener('click', restart);
document.getElementById('result-levels').addEventListener('click', openLevels);
document.getElementById('result-menu').addEventListener('click', openMenu);
document.getElementById('undo-btn').addEventListener('click', undo);
document.getElementById('hint-btn').addEventListener('click', showHint);
document.getElementById('restart-btn').addEventListener('click', restart);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('levels-btn').addEventListener('click', function () { if (state.mode === 'duo') openMenu(); else openLevels(); });
soundButton.addEventListener('click', toggleSound);

/* =========================================================
   11. START-UP
   ========================================================= */

function init() {
  loadProgress();
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  fitBoard();
  setupLevel(state.levelIndex);   // show a rack behind the menu
  openMenu();
  requestAnimationFrame(gameLoop);
}

init();
