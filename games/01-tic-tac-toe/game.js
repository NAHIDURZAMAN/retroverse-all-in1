/* =========================================================
   TIC TAC TOE: Game 01 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   How this file is organised:
     1. Constants      (colours, timings, the 8 winning lines)
     2. Game state     (one object holding everything that changes)
     3. Game rules     (placing marks, checking for a winner)
     4. Computer AI    (easy / medium / hard)
     5. Sound effects  (generated with the Web Audio API)
     6. Drawing        (canvas rendering and animations)
     7. Input          (mouse, touch and keyboard)
     8. User interface (menus, scoreboard, status text, saving)
     9. Start-up
    10. Level mode    (50 levels: rules, then screens)
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

const COLORS = {
  background: '#140e30',
  dots: 'rgba(255, 255, 255, 0.05)',
  grid: '#7b6cf6',
  X: '#3ef2ff',
  O: '#ff4fa3',
  win: '#ffd23f',
  shadow: '#05030f',
  hover: 'rgba(255, 255, 255, 0.06)',
  cursor: 'rgba(255, 255, 255, 0.85)'
};

// Animation lengths in milliseconds
const GRID_ANIM_MS = 450;      // grid lines "grow" at the start of a round
const MARK_ANIM_MS = 260;      // an X or O is "drawn" stroke by stroke
const WIN_LINE_ANIM_MS = 420;  // the golden line through three in a row
const CPU_DELAY_MS = 520;      // the computer "thinks" before it moves
const RESULT_DELAY_MS = 1100;  // pause before the result screen appears
const SHAKE_MS = 400;          // board shake on a draw

// The board is a list of 9 squares, numbered like this:
//
//    0 | 1 | 2
//   ---+---+---
//    3 | 4 | 5
//   ---+---+---
//    6 | 7 | 8
//
// These are all 8 ways to get three in a row.
const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
  [0, 4, 8], [2, 4, 6]             // diagonals
];

// In "vs CPU" mode the human always plays X and the computer plays O.
const HUMAN = 'X';
const CPU = 'O';

const STORAGE_KEY = 'my-game-collection.tic-tac-toe.v1';

// If the player asked their OS for less motion, skip shake and confetti.
const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

/* =========================================================
   2. GAME STATE
   Everything that can change while playing lives here.
   Keeping it in one place makes the game easy to reason about.
   ========================================================= */

const state = {
  board: Array(9).fill(null),   // each square is 'X', 'O' or null (empty)
  currentPlayer: 'X',           // whose turn it is
  roundStarter: 'X',            // who starts this round (alternates)
  mode: 'cpu',                  // 'cpu' or 'pvp' (two players)
  difficulty: 'medium',         // 'easy' | 'medium' | 'hard'
  phase: 'menu',                // 'menu' | 'playing' | 'over'
  winner: null,                 // 'X' | 'O' | 'draw' | null
  winLine: null,                // e.g. [0, 4, 8] when someone wins
  cpuThinking: false,           // true while the CPU is waiting to move
  soundOn: true,
  level: null,                  // the running level game (null in the normal modes)
  scores: {},                   // { 'pvp': {X, O, draw}, 'cpu-hard': {...}, ... }

  // Animation bookkeeping (timestamps from performance.now())
  placedAt: Array(9).fill(0),   // when each mark was placed
  roundStartedAt: 0,
  roundEndedAt: 0,
  shakeUntil: 0,

  // Input helpers
  hoverCell: -1,                // square under the mouse (-1 = none)
  cursorCell: 4,                // keyboard cursor, starts in the centre
  showCursor: false             // only show the cursor after a key press
};

let particles = [];   // confetti pieces for the win celebration
let cpuTimer = null;  // setTimeout id for the CPU move
let resultTimer = null; // setTimeout id for the result screen

/* =========================================================
   3. GAME RULES
   ========================================================= */

function otherPlayer(player) {
  return player === 'X' ? 'O' : 'X';
}

// Returns the indexes of all empty squares, e.g. [0, 2, 5]
function getEmptyCells(board) {
  const empty = [];
  for (let i = 0; i < board.length; i++) {
    if (board[i] === null) {
      empty.push(i);
    }
  }
  return empty;
}

// Looks at a board and decides if the game is over.
// Returns:
//   { player: 'X' or 'O', line: [a, b, c] }   someone has three in a row
//   { player: 'draw', line: null }            board is full, nobody won
//   null                                      game still in progress
function checkResult(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] !== null && board[a] === board[b] && board[a] === board[c]) {
      return { player: board[a], line: line };
    }
  }
  if (getEmptyCells(board).length === 0) {
    return { player: 'draw', line: null };
  }
  return null;
}

// Can a human click or press a key to move right now?
function isHumanTurn() {
  if (state.phase !== 'playing' || state.cpuThinking) return false;
  if (state.level) return state.level.turn === HUMAN;
  return state.mode === 'pvp' || state.currentPlayer === HUMAN;
}

// Called when a human picks a square (mouse, touch or keyboard)
function handleHumanMove(index) {
  if (!isHumanTurn()) return;
  if (state.level) {
    levelTap(index);
    return;
  }
  if (state.board[index] !== null) {
    playSound('invalid'); // square already taken
    return;
  }
  placeMark(index);
}

// Puts the current player's mark on a square, then either ends the
// round or passes the turn to the other player.
function placeMark(index) {
  if (state.phase !== 'playing' || state.board[index] !== null) return;

  state.board[index] = state.currentPlayer;
  state.placedAt[index] = performance.now();
  playSound(state.currentPlayer === 'X' ? 'placeX' : 'placeO');

  const result = checkResult(state.board);
  if (result) {
    endRound(result);
  } else {
    state.currentPlayer = otherPlayer(state.currentPlayer);
    updateStatus();
    maybeScheduleCpuMove();
  }
}

// Clears the board and begins a new round
function startRound() {
  clearTimers();
  leaveLevel();
  state.board = Array(9).fill(null);
  state.placedAt = Array(9).fill(0);
  state.winner = null;
  state.winLine = null;
  state.cpuThinking = false;
  state.currentPlayer = state.roundStarter;
  state.phase = 'playing';
  state.roundStartedAt = performance.now();
  particles = [];

  resultOverlay.hidden = true;
  menuOverlay.hidden = true;
  canvas.focus({ preventScroll: true }); // so keyboard controls work right away

  updateScoreboard();
  updateStatus();
  maybeScheduleCpuMove(); // the CPU may be the one starting
}

// Called once when somebody wins or the board fills up
function endRound(result) {
  const now = performance.now();
  state.phase = 'over';
  state.winner = result.player;
  state.winLine = result.line;
  state.roundEndedAt = now;

  // Update the score and remember it
  const scoreName = result.player === 'draw' ? 'draw' : result.player;
  currentScores()[scoreName] += 1;
  saveSettings();
  updateScoreboard();
  bumpScore(scoreName);
  updateStatus();

  // Sound and effects
  if (result.player === 'draw') {
    playSound('draw');
    state.shakeUntil = now + SHAKE_MS;
  } else if (state.mode === 'cpu' && result.player === CPU) {
    playSound('lose');
  } else {
    playSound('win');
    spawnConfetti(result.line, result.player);
  }

  // Be fair: the other player starts the next round
  state.roundStarter = otherPlayer(state.roundStarter);

  resultTimer = setTimeout(showResult, RESULT_DELAY_MS);
}

// Cancel any pending CPU move or result screen
function clearTimers() {
  clearTimeout(cpuTimer);
  clearTimeout(resultTimer);
  cpuTimer = null;
  resultTimer = null;
}

/* =========================================================
   4. COMPUTER OPPONENT
   ========================================================= */

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// If it's the computer's turn, wait a moment and then let it move.
function maybeScheduleCpuMove() {
  if (state.mode !== 'cpu' || state.phase !== 'playing' || state.currentPlayer !== CPU) {
    return;
  }
  state.cpuThinking = true;
  updateStatus();

  cpuTimer = setTimeout(function () {
    cpuTimer = null;
    state.cpuThinking = false;
    placeMark(chooseCpuMove(state.board, state.difficulty));
  }, CPU_DELAY_MS);
}

function chooseCpuMove(board, difficulty) {
  const empty = getEmptyCells(board);

  // EASY: pick any empty square at random.
  if (difficulty === 'easy') {
    return randomItem(empty);
  }

  // MEDIUM: win if possible, block the player if needed, otherwise random.
  if (difficulty === 'medium') {
    const winningMove = findWinningMove(board, CPU);
    if (winningMove !== -1) return winningMove;

    const blockingMove = findWinningMove(board, HUMAN);
    if (blockingMove !== -1) return blockingMove;

    return randomItem(empty);
  }

  // HARD: look at every possible future game (minimax). It never loses.
  return findBestMove(board);
}

// Returns a square where `player` would win immediately, or -1.
function findWinningMove(board, player) {
  for (const index of getEmptyCells(board)) {
    const testBoard = board.slice(); // copy, so the real board isn't touched
    testBoard[index] = player;
    const result = checkResult(testBoard);
    if (result && result.player === player) {
      return index;
    }
  }
  return -1;
}

// MINIMAX: the CPU imagines every possible way the rest of the game
// could go. It assumes the human always plays their best move, and
// picks the move that is best for itself in the worst case.
//
// Scores:  CPU wins  -> positive (bigger when the win comes sooner)
//          Human wins -> negative (smaller when the loss comes later)
//          Draw      -> 0
function minimax(board, player, depth) {
  const result = checkResult(board);
  if (result) {
    if (result.player === CPU) return 10 - depth;
    if (result.player === HUMAN) return depth - 10;
    return 0;
  }

  let bestScore = player === CPU ? -Infinity : Infinity;

  for (const index of getEmptyCells(board)) {
    board[index] = player;                                  // try the move
    const score = minimax(board, otherPlayer(player), depth + 1);
    board[index] = null;                                    // undo it

    if (player === CPU) {
      bestScore = Math.max(bestScore, score); // CPU wants the highest score
    } else {
      bestScore = Math.min(bestScore, score); // human wants the lowest score
    }
  }
  return bestScore;
}

function findBestMove(board) {
  const workBoard = board.slice();
  let bestScore = -Infinity;
  let bestMoves = [];

  for (const index of getEmptyCells(workBoard)) {
    workBoard[index] = CPU;
    const score = minimax(workBoard, HUMAN, 1);
    workBoard[index] = null;

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [index];
    } else if (score === bestScore) {
      bestMoves.push(index); // remember ties so the CPU isn't predictable
    }
  }
  return randomItem(bestMoves);
}

/* =========================================================
   5. SOUND EFFECTS
   Retro "chip" sounds made from simple waves, so there are no
   audio files to load. Browsers only allow sound after the
   player has clicked or pressed a key, so the audio engine is
   created on first use.
   ========================================================= */

let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null; // very old browser: play silently
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

// Plays one beep.
//   freq     start pitch in Hz      delay    seconds from now
//   duration seconds                type     'square' | 'triangle' | 'sawtooth' | 'sine'
//   volume   0 to 1                 endFreq  optional pitch to slide to
function tone(freq, delay, duration, type, volume, endFreq) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const startTime = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);
  }

  // Start at `volume` and fade out quickly, which gives a short "blip"
  gain.gain.setValueAtTime(volume, startTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

const SOUNDS = {
  placeX:  function () { tone(620, 0, 0.09, 'square', 0.05, 900); },
  placeO:  function () { tone(440, 0, 0.12, 'triangle', 0.12, 300); },
  move:    function () { tone(1400, 0, 0.025, 'square', 0.015); },
  invalid: function () { tone(150, 0, 0.16, 'sawtooth', 0.05, 90); },
  click:   function () { tone(900, 0, 0.04, 'square', 0.03); },
  win: function () {
    [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.09, 0.15, 'square', 0.05); });
  },
  lose: function () {
    [392, 330, 262, 196].forEach(function (f, i) { tone(f, i * 0.13, 0.2, 'triangle', 0.12); });
  },
  draw: function () {
    tone(330, 0, 0.14, 'square', 0.04);
    tone(311, 0.18, 0.22, 'square', 0.04);
  }
};

function playSound(name) {
  if (!state.soundOn) return;
  try {
    SOUNDS[name]();
  } catch (error) {
    // Sound is a bonus. Never let an audio problem stop the game.
  }
}

/* =========================================================
   6. DRAWING
   The whole board is redrawn about 60 times per second by
   requestAnimationFrame. Each draw function reads the state
   and paints it, so animations are just "how far along are we?".
   ========================================================= */

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
let boardSize = 480; // size of the board in CSS pixels (updated on resize)

// Match the canvas resolution to its on-screen size so it stays sharp
// on high-DPI screens (devicePixelRatio is 2 on many laptops/phones).
function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  boardSize = canvas.getBoundingClientRect().width || 480;
  canvas.width = Math.round(boardSize * dpr);
  canvas.height = Math.round(boardSize * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // draw in CSS pixels from now on
}

// --- Small helpers ---

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

// Starts fast and slows down at the end, so motion feels smooth
function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

// How far an animation has got: 0 = just started, 1 = finished
function progress(startTime, duration, now) {
  return clamp01((now - startTime) / duration);
}

// Squares across the board: 3 normally, up to 6 in level mode
function gridSize() {
  return state.level ? LEVELS[state.level.number - 1].size : 3;
}

function cellSize() {
  return boardSize / gridSize();
}

function cellCenter(index) {
  const size = cellSize();
  return {
    x: (index % gridSize()) * size + size / 2,
    y: Math.floor(index / gridSize()) * size + size / 2
  };
}

// Turns a point on the canvas into a square number (or -1 if outside)
function cellFromPoint(x, y) {
  const size = cellSize();
  const col = Math.floor(x / size);
  const row = Math.floor(y / size);
  const n = gridSize();
  if (col < 0 || col >= n || row < 0 || row >= n) return -1;
  return row * n + col;
}

function roundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- The main draw function ---

function draw(now) {
  const size = boardSize;
  ctx.save();

  // Shake the board a little after a draw
  if (now < state.shakeUntil && !reducedMotion) {
    const strength = (state.shakeUntil - now) / SHAKE_MS * 6;
    ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
  }

  drawBackground(size);
  drawLevelSquares();
  drawHighlights(now);
  drawGrid(now, size);
  drawMarks(now);
  drawWinLine(now);
  drawParticles();

  ctx.restore();
}

function drawBackground(size) {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(-10, -10, size + 20, size + 20); // a bit larger, for the shake

  // A faint dot pattern, like an old arcade screen
  ctx.fillStyle = COLORS.dots;
  const step = size / 24;
  for (let x = step / 2; x < size; x += step) {
    for (let y = step / 2; y < size; y += step) {
      ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
  }
}

// Hover highlight, keyboard cursor and a "ghost" preview of the next mark
function drawHighlights(now) {
  if (state.phase !== 'playing') return;

  const size = cellSize();
  const inset = size * 0.08;

  // Which square is the player pointing at?
  let target = state.hoverCell;
  if (state.showCursor) target = state.cursorCell;
  if (target === -1) return;

  if (state.level && LEVELS[state.level.number - 1].gravity && state.board[target] === null) {
    target = dropCell(state.level, target); // show where the mark would land
  }

  const x = (target % gridSize()) * size + inset;
  const y = Math.floor(target / gridSize()) * size + inset;
  const w = size - inset * 2;

  // Soft background highlight
  ctx.fillStyle = COLORS.hover;
  roundedRect(x, y, w, w, 12);
  ctx.fill();

  // Keyboard cursor: dashed outline with "marching ants"
  if (state.showCursor) {
    ctx.save();
    ctx.strokeStyle = COLORS.cursor;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -now / 40;
    roundedRect(x, y, w, w, 12);
    ctx.stroke();
    ctx.restore();
  }

  // Ghost mark: shows where your mark will go
  if (isHumanTurn() && state.board[target] === null) {
    ctx.save();
    ctx.globalAlpha = 0.2;
    drawMark(state.currentPlayer, target, 1, 1, false);
    ctx.restore();
  }
}

function drawGrid(now, size) {
  const p = easeOutCubic(progress(state.roundStartedAt, GRID_ANIM_MS, now));
  const pad = size * 0.05;
  const length = (size - pad * 2) * p;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(4, size * 0.016);
  ctx.strokeStyle = COLORS.grid;
  ctx.shadowColor = COLORS.grid;
  ctx.shadowBlur = 12;

  ctx.beginPath();
  for (let i = 1; i < gridSize(); i++) {
    const offset = cellSize() * i;
    ctx.moveTo(offset, pad);           // vertical lines grow downwards
    ctx.lineTo(offset, pad + length);
    ctx.moveTo(pad, offset);           // horizontal lines grow to the right
    ctx.lineTo(pad + length, offset);
  }
  ctx.stroke();
  ctx.restore();
}

function drawMarks(now) {
  for (let i = 0; i < state.board.length; i++) {
    const mark = state.board[i];
    if (mark === null || mark === '#') continue;

    const p = progress(state.placedAt[i], MARK_ANIM_MS, now);
    const isWinningMark = state.winLine !== null && state.winLine.includes(i);

    // Winning marks pulse; the others fade back after a win
    let scale = 1;
    ctx.save();
    if (state.phase === 'over' && state.winLine !== null) {
      if (isWinningMark) {
        scale = 1 + Math.sin(now / 130) * 0.06;
      } else {
        ctx.globalAlpha = 0.3;
      }
    }
    if (isAboutToVanish(i)) ctx.globalAlpha = 0.4;
    drawMark(mark, i, p, scale, true);
    ctx.restore();
  }
}

// Draws one X or O.
//   amount: 0..1, how much of the mark is drawn (for the animation)
//   scale:  1 = normal size
//   glow:   add the neon glow and the hard pixel shadow
function drawMark(mark, index, amount, scale, glow) {
  const center = cellCenter(index);
  const radius = cellSize() * 0.27 * scale;
  const width = cellSize() * 0.1;
  const color = COLORS[mark];

  // Draw the shape twice: first a dark "shadow" copy offset
  // down-right (the pixel-art drop shadow), then the neon colour.
  const passes = glow ? [{ offset: 4, color: COLORS.shadow, blur: 0 }, { offset: 0, color: color, blur: 18 }]
                      : [{ offset: 0, color: color, blur: 0 }];

  for (const pass of passes) {
    ctx.save();
    ctx.translate(pass.offset, pass.offset);
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.strokeStyle = pass.color;
    ctx.shadowColor = pass.color;
    ctx.shadowBlur = pass.blur;

    ctx.beginPath();
    if (mark === 'X') {
      // First stroke for the first half of the animation, second stroke for the rest
      const first = easeOutCubic(clamp01(amount * 2));
      const second = easeOutCubic(clamp01(amount * 2 - 1));
      const left = center.x - radius;
      const right = center.x + radius;
      const top = center.y - radius;
      const bottom = center.y + radius;

      ctx.moveTo(left, top);
      ctx.lineTo(left + (right - left) * first, top + (bottom - top) * first);
      if (second > 0) {
        ctx.moveTo(right, top);
        ctx.lineTo(right - (right - left) * second, top + (bottom - top) * second);
      }
    } else {
      // O: an arc that sweeps around clockwise from the top
      const start = -Math.PI / 2;
      ctx.arc(center.x, center.y, radius, start, start + Math.PI * 2 * easeOutCubic(amount));
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawWinLine(now) {
  if (state.winLine === null) return;

  const p = easeOutCubic(progress(state.roundEndedAt, WIN_LINE_ANIM_MS, now));
  const a = cellCenter(state.winLine[0]);
  const c = cellCenter(state.winLine[state.winLine.length - 1]);
  // A line that wraps round the edge can't be drawn as one stroke
  const span = (state.winLine.length - 1) * cellSize() * 1.01;
  if (Math.abs(c.x - a.x) > span || Math.abs(c.y - a.y) > span) return;

  // Stretch the line a little past the first and last square
  const dx = c.x - a.x;
  const dy = c.y - a.y;
  const length = Math.hypot(dx, dy);
  const extra = cellSize() * 0.35;
  const ux = dx / length;
  const uy = dy / length;
  const startX = a.x - ux * extra;
  const startY = a.y - uy * extra;
  const endX = c.x + ux * extra;
  const endY = c.y + uy * extra;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = cellSize() * 0.07;
  ctx.strokeStyle = COLORS.win;
  ctx.shadowColor = COLORS.win;
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(startX + (endX - startX) * p, startY + (endY - startY) * p);
  ctx.stroke();
  ctx.restore();
}

// --- Confetti particles ---

function spawnConfetti(line, player) {
  if (reducedMotion) return;
  const colors = [COLORS.win, COLORS[player], '#ffffff'];

  for (const index of line) {
    const center = cellCenter(index);
    for (let i = 0; i < 16; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 260;
      particles.push({
        x: center.x,
        y: center.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 160, // a little upward kick
        size: 3 + Math.floor(Math.random() * 4),
        color: randomItem(colors),
        life: 1.2 + Math.random() * 0.6,   // seconds left to live
        maxLife: 1.8
      });
    }
  }
}

// Move each particle according to its speed and gravity.
// dt = seconds since the last frame.
function updateParticles(dt) {
  const gravity = 700;
  for (const p of particles) {
    p.vy += gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  particles = particles.filter(function (p) { return p.life > 0; });
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = clamp01(p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size); // square = pixel look
  }
  ctx.globalAlpha = 1;
}

// --- The game loop ---

let lastFrameTime = performance.now();

function gameLoop(now) {
  // Cap dt so a hidden/inactive tab doesn't make particles jump
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  updateParticles(dt);
  draw(now);
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   7. INPUT
   ========================================================= */

// Convert a mouse/touch position into a square number
function cellFromPointerEvent(event) {
  const rect = canvas.getBoundingClientRect();
  return cellFromPoint(event.clientX - rect.left, event.clientY - rect.top);
}

canvas.addEventListener('pointermove', function (event) {
  state.hoverCell = cellFromPointerEvent(event);
  state.showCursor = false; // mouse takes over from the keyboard cursor
});

canvas.addEventListener('pointerleave', function () {
  state.hoverCell = -1;
});

canvas.addEventListener('pointerup', function (event) {
  // On touch screens there is no "hover", so clear it after the tap
  if (event.pointerType !== 'mouse') state.hoverCell = -1;
});

// "click" fires for mouse clicks and finger taps alike
canvas.addEventListener('click', function (event) {
  const cell = cellFromPointerEvent(event);
  if (cell === -1) return;
  state.cursorCell = cell;
  handleHumanMove(cell);
});

// Arrow keys and WASD move the keyboard cursor: [column change, row change]
const CURSOR_KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0]
};

function moveCursor(dx, dy) {
  const n = gridSize();
  const col = (state.cursorCell % n + dx + n) % n; // wraps around the edges
  const row = (Math.floor(state.cursorCell / n) + dy + n) % n;
  state.cursorCell = row * n + col;
  state.showCursor = true;
  playSound('move');
}

// Is the focused element a button/link/etc. that handles Enter itself?
function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

document.addEventListener('keydown', function (event) {
  // Leave browser shortcuts like Ctrl+R or Ctrl+1 alone
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key;

  // Shortcuts that work everywhere
  if (key === 'm' || key === 'M') {
    toggleSound();
    return;
  }
  if (key === 'Escape') {
    openMenu();
    return;
  }

  // In the menu, let the menu's own buttons and radios handle the keys
  if (state.phase === 'menu') return;

  if (key === 'r' || key === 'R') {
    playSound('click');
    if (state.level) startLevel(state.level.number);
    else startRound();
    return;
  }

  // Once a round is over, only R / Esc / the result buttons do anything
  if (state.phase !== 'playing') return;

  if (CURSOR_KEYS[key]) {
    event.preventDefault(); // stop arrow keys from scrolling the page
    moveCursor(CURSOR_KEYS[key][0], CURSOR_KEYS[key][1]);
    return;
  }

  if (key === 'Enter' || key === ' ') {
    if (isInteractiveElement(event.target)) return; // let the button do its job
    event.preventDefault(); // stop Space from scrolling the page
    state.showCursor = true;
    handleHumanMove(state.cursorCell);
    return;
  }

  if (key >= '1' && key <= '9' && gridSize() === 3) {
    const cell = Number(key) - 1;
    state.cursorCell = cell;
    handleHumanMove(cell);
  }
});

/* =========================================================
   8. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const resultOverlay = document.getElementById('result');
const resultTitle = document.getElementById('result-title');
const resultText = document.getElementById('result-text');
const statusText = document.getElementById('status');
const difficultyGroup = document.getElementById('difficulty-group');
const soundButton = document.getElementById('sound-btn');

const scoreElements = {
  X: document.getElementById('score-x'),
  O: document.getElementById('score-o'),
  draw: document.getElementById('score-draw')
};

// --- Saving and loading (localStorage keeps data between visits) ---

// Each mode/difficulty keeps its own score, e.g. 'pvp' or 'cpu-hard'
function scoreKey() {
  return state.mode === 'pvp' ? 'pvp' : 'cpu-' + state.difficulty;
}

function currentScores() {
  const key = scoreKey();
  if (!state.scores[key]) {
    state.scores[key] = { X: 0, O: 0, draw: 0 };
  }
  return state.scores[key];
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      mode: state.mode,
      difficulty: state.difficulty,
      soundOn: state.soundOn,
      scores: state.scores
    }));
  } catch (error) {
    // Storage can be blocked (e.g. private windows). The game still works.
  }
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return;
    if (saved.mode === 'cpu' || saved.mode === 'pvp') state.mode = saved.mode;
    if (['easy', 'medium', 'hard'].includes(saved.difficulty)) state.difficulty = saved.difficulty;
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
    if (saved.scores && typeof saved.scores === 'object') state.scores = saved.scores;
  } catch (error) {
    // Missing or broken data: start fresh.
  }
}

// --- Screen updates ---

function playerName(player) {
  if (state.mode === 'cpu') return player === HUMAN ? 'You' : 'CPU';
  return 'Player ' + player;
}

function updateStatus() {
  let text = '';
  let style = '';

  if (state.level) {
    text = levelStatusText();
    style = state.level.done ? 'gold' : state.level.turn === 'X' ? 'turn-x' : 'turn-o';
  } else if (state.phase === 'menu') {
    text = 'Choose a mode to start';
  } else if (state.phase === 'playing') {
    if (state.cpuThinking) {
      text = 'CPU is thinking…';
    } else if (state.mode === 'cpu') {
      text = 'Your turn: place an X';
    } else {
      text = 'Player ' + state.currentPlayer + "'s turn";
    }
    style = state.currentPlayer === 'X' ? 'turn-x' : 'turn-o';
  } else if (state.winner === 'draw') {
    text = "It's a draw!";
    style = 'gold';
  } else {
    text = state.mode === 'cpu' && state.winner === HUMAN ? 'You win!' : playerName(state.winner) + ' wins!';
    style = 'gold';
  }

  statusText.textContent = text;
  statusText.className = 'status ' + style;

  // Light up the scoreboard card of the player whose turn it is
  const playing = state.phase === 'playing';
  document.getElementById('card-x').classList.toggle('active', playing && state.currentPlayer === 'X');
  document.getElementById('card-o').classList.toggle('active', playing && state.currentPlayer === 'O');
}

function updateScoreboard() {
  const scores = currentScores();
  scoreElements.X.textContent = scores.X;
  scoreElements.O.textContent = scores.O;
  scoreElements.draw.textContent = scores.draw;

  document.getElementById('label-x').textContent = state.mode === 'cpu' ? 'You · X' : 'Player X';
  document.getElementById('label-o').textContent = state.mode === 'cpu' ? 'CPU · O' : 'Player O';

}

// Make a score number "pop" when it goes up
function bumpScore(name) {
  const element = scoreElements[name];
  element.classList.remove('bump');
  void element.offsetWidth; // forces the browser to restart the CSS animation
  element.classList.add('bump');
}

function showResult() {
  resultTimer = null;
  let title;
  let style;

  if (state.winner === 'draw') {
    title = 'Draw!';
    style = 'draw';
  } else if (state.mode === 'cpu') {
    title = state.winner === HUMAN ? 'You Win!' : 'CPU Wins';
    style = state.winner === 'X' ? 'win-x' : 'win-o';
  } else {
    title = state.winner + ' Wins!';
    style = state.winner === 'X' ? 'win-x' : 'win-o';
  }

  resultTitle.textContent = title;
  resultTitle.className = 'overlay-title ' + style;
  resultText.textContent = 'Next round: ' + playerName(state.roundStarter) + ' start' +
    (state.mode === 'cpu' && state.roundStarter === HUMAN ? '' : 's');
  resultOverlay.hidden = false;
  document.getElementById('again-btn').focus({ preventScroll: true });
}

function openMenu() {
  clearTimers();
  leaveLevel();
  state.phase = 'menu';
  state.cpuThinking = false;
  resultOverlay.hidden = true;
  menuOverlay.hidden = false;
  syncMenuWithState();
  updateScoreboard();
  updateStatus();
  document.getElementById('start-btn').focus({ preventScroll: true });
}

// Put the radio buttons in the menu in line with the current settings
function syncMenuWithState() {
  document.querySelector('input[name="mode"][value="' + state.mode + '"]').checked = true;
  document.querySelector('input[name="difficulty"][value="' + state.difficulty + '"]').checked = true;
  difficultyGroup.hidden = state.mode !== 'cpu';
}

function startFromMenu() {
  state.mode = document.querySelector('input[name="mode"]:checked').value;
  state.difficulty = document.querySelector('input[name="difficulty"]:checked').value;
  state.roundStarter = 'X'; // a fresh match always starts with X
  saveSettings();
  playSound('click');
  startRound();
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  saveSettings();
  playSound('click');
}

// Resetting takes two clicks so a score isn't wiped by accident:
// the first click "arms" the button, the second one (within 3 s) resets.
const resetButton = document.getElementById('reset-btn');
let resetArmed = false;
let resetTimer = null;

function disarmReset() {
  resetArmed = false;
  clearTimeout(resetTimer);
  resetButton.textContent = 'Reset Score';
}

function resetScores() {
  if (!resetArmed) {
    resetArmed = true;
    resetButton.textContent = 'Sure? Click again';
    resetTimer = setTimeout(disarmReset, 3000);
    playSound('click');
    return;
  }
  disarmReset();
  state.scores[scoreKey()] = { X: 0, O: 0, draw: 0 };
  saveSettings();
  updateScoreboard();
  playSound('invalid');
}

// --- Button wiring ---

document.getElementById('start-btn').addEventListener('click', startFromMenu);

document.getElementById('again-btn').addEventListener('click', function () {
  playSound('click');
  if (state.level) nextFromResult();
  else startRound();
});

document.getElementById('restart-btn').addEventListener('click', function () {
  playSound('click');
  if (state.phase === 'menu') {
    startFromMenu(); // "Restart" from the menu simply starts the game
  } else {
    if (state.level) startLevel(state.level.number);
    else startRound();
  }
});

document.getElementById('menu-btn').addEventListener('click', openMenu);
document.getElementById('result-menu-btn').addEventListener('click', function () {
  if (state.level) openLevels();
  else openMenu();
});
soundButton.addEventListener('click', toggleSound);
resetButton.addEventListener('click', resetScores);

// Hide the difficulty choice when "2 Players" is selected
document.querySelectorAll('input[name="mode"]').forEach(function (radio) {
  radio.addEventListener('change', function () {
    difficultyGroup.hidden = radio.value !== 'cpu';
    playSound('move');
  });
});

document.querySelectorAll('input[name="difficulty"]').forEach(function (radio) {
  radio.addEventListener('change', function () { playSound('move'); });
});

/* =========================================================
   10. LEVEL MODE: rules (pure functions, no screen, no timers)
   ---------------------------------------------------------
   A level is a small puzzle. The computer in level mode has no
   randomness: the same moves always get the same answers, so a
   level can be learned (and a test robot can prove it winnable).
   ========================================================= */
/* LEVEL-LOGIC-START */

const TIERS = [
  { name: 'Beginner', from: 1, to: 7 },
  { name: 'Easy', from: 8, to: 13 },
  { name: 'Normal', from: 14, to: 19 },
  { name: 'Advanced', from: 20, to: 26 },
  { name: 'Expert', from: 27, to: 32 },
  { name: 'Master', from: 33, to: 38 },
  { name: 'Challenge', from: 39, to: 44 },
  { name: 'Ultimate', from: 45, to: 50 }
];

// size = board width, k = marks in a row. `map` rows: X O preset marks,
// # blocked square, * gold square, . empty.
const LEVELS = [
  // Beginner
  { name: 'First Line', size: 3, k: 3, ai: 'rookie', goal: 'win' },
  { name: 'Second Move', size: 3, k: 3, ai: 'rookie', goal: 'win', cpuFirst: true },
  { name: 'The Blocker', size: 3, k: 3, ai: 'blocker', goal: 'win' },
  { name: 'Hold the Line', size: 3, k: 3, ai: 'greedy', goal: 'draw', cpuFirst: true },
  { name: 'Head Start', size: 3, k: 3, ai: 'guard', goal: 'win', map: 'X../.../...' },
  { name: 'More Room', size: 4, k: 3, ai: 'rookie', goal: 'win' },
  { name: 'Back to Front', size: 3, k: 3, ai: 'rookie', goal: 'misere' },
  // Easy
  { name: 'Quick Hands', size: 3, k: 3, ai: 'blocker', goal: 'win', limit: 4, cpuFirst: true },
  { name: 'Falling Marks', size: 4, k: 3, ai: 'blocker', goal: 'win', gravity: true },
  { name: 'Cut Corners', size: 4, k: 3, ai: 'guard', goal: 'win', map: '#..#/..../..../#..#' },
  { name: 'The Perfect Rival', size: 3, k: 3, ai: 'perfect', goal: 'draw' },
  { name: 'Golden Square', size: 3, k: 3, ai: 'blocker', goal: 'gold', map: '.../.../..*' },
  { name: 'Two Moves Left', size: 3, k: 3, ai: 'smart', goal: 'win', limit: 2, map: '.X./XOO/.OX' },
  // Normal
  { name: 'Four Across', size: 4, k: 4, ai: 'rookie', goal: 'win' },
  { name: 'Vanishing Act', size: 3, k: 3, ai: 'guard', goal: 'win', vanish: 3 },
  { name: 'Sharp Start', size: 4, k: 3, ai: 'guard', goal: 'win', cpuFirst: true },
  { name: 'Perfect Defence', size: 3, k: 3, ai: 'perfect', goal: 'draw', cpuFirst: true },
  { name: 'Hot Potato', size: 4, k: 3, ai: 'guard', goal: 'misere' },
  { name: 'Wide Open', size: 5, k: 4, ai: 'blocker', goal: 'win' },
  // Advanced
  { name: 'Line Count', size: 4, k: 3, ai: 'guard', goal: 'score' },
  { name: 'Round the Edge', size: 4, k: 4, ai: 'guard', goal: 'win', wrap: true },
  { name: 'Stacking Four', size: 5, k: 4, ai: 'guard', goal: 'win', gravity: true },
  { name: 'Double Trouble', size: 5, k: 3, ai: 'guard', goal: 'double' },
  { name: 'Short Memory', size: 4, k: 3, ai: 'guard', goal: 'win', vanish: 4, cpuFirst: true },
  { name: 'Twice as Fast', size: 5, k: 4, ai: 'rookie', goal: 'win', cpuTwice: true },
  { name: 'Treasure Row', size: 5, k: 4, ai: 'guard', goal: 'gold', map: '*...*/...../...../...../*...*' },
  // Expert
  { name: 'Hole in the Middle', size: 5, k: 4, ai: 'smart', goal: 'win', map: '...../...../..#../...../.....' },
  { name: 'Stone Wall', size: 4, k: 4, ai: 'sharp', goal: 'draw', cpuFirst: true },
  { name: 'Do Not Touch', size: 5, k: 3, ai: 'guard', goal: 'misere', cpuFirst: true },
  { name: 'Find the Fork', size: 4, k: 3, ai: 'sharp', goal: 'win', limit: 3, map: 'O.../...X/X..O/.OX.' },
  { name: 'Donut World', size: 5, k: 4, ai: 'smart', goal: 'win', wrap: true, cpuFirst: true },
  { name: 'Line Harvest', size: 5, k: 3, ai: 'smart', goal: 'score' },
  // Master
  { name: 'Grand Board', size: 6, k: 4, ai: 'smart', goal: 'win' },
  { name: 'Deep Drop', size: 5, k: 4, ai: 'smart', goal: 'win', gravity: true, cpuFirst: true },
  { name: 'Ghost Duel', size: 3, k: 3, ai: 'sharp', goal: 'win', vanish: 3, cpuFirst: true },
  { name: 'Long Siege', size: 6, k: 4, ai: 'sharp', goal: 'survive', limit: 12, cpuFirst: true },
  { name: 'Five Alive', size: 6, k: 5, ai: 'guard', goal: 'win' },
  { name: 'Against the Clock', size: 5, k: 4, ai: 'smart', goal: 'win', limit: 6 },
  // Challenge
  { name: 'Two on One', size: 6, k: 5, ai: 'smart', goal: 'survive', limit: 6, cpuTwice: true },
  { name: 'Endless Field', size: 6, k: 4, ai: 'sharp', goal: 'win', wrap: true },
  { name: 'Poison Lines', size: 6, k: 3, ai: 'smart', goal: 'misere' },
  { name: 'Twin Fours', size: 6, k: 4, ai: 'smart', goal: 'double' },
  { name: 'The Long Combo', size: 5, k: 4, ai: 'sharp', goal: 'win', limit: 4, map: 'X..O./...X./OXX../.O.../O....' },
  { name: 'Territory War', size: 6, k: 4, ai: 'sharp', goal: 'score' },
  // Ultimate
  { name: 'Gravity Master', size: 6, k: 4, ai: 'sharp', goal: 'win', gravity: true },
  { name: 'The Maze', size: 6, k: 4, ai: 'guard', goal: 'win', map: '...#../.#..../....#./.#..../....#./..#...' },
  { name: 'Double Turn', size: 6, k: 5, ai: 'sharp', goal: 'win', youTwice: true, cpuFirst: true },
  { name: 'Fading Fortress', size: 5, k: 4, ai: 'sharp', goal: 'win', vanish: 5 },
  { name: 'Four Crowns', size: 6, k: 4, ai: 'sharp', goal: 'gold', map: '*....*/....../....../....../....../*....*' },
  { name: 'The Grand Final', size: 6, k: 4, ai: 'sharp', goal: 'double', wrap: true, cpuFirst: true }
];

// Your moves in a very good solution of each level (3 stars if you match it)
const LEVEL_PARS = [
  3, 3, 4, 3, 3, 3, 4, 4, 4, 3,
  5, 4, 2, 4, 5, 3, 4, 5, 4, 8,
  5, 6, 5, 3, 4, 4, 8, 8, 8, 2,
  5, 13, 5, 6, 5, 12, 5, 5, 6, 5,
  15, 7, 3, 18, 6, 4, 7, 5, 10, 7
];

const lineCache = {};

// Every possible line of k squares on the board (edges join up when `wrap`)
function levelLines(level) {
  const key = level.size + '/' + level.k + '/' + (level.wrap ? 'w' : '');
  if (lineCache[key]) return lineCache[key];
  const n = level.size;
  const seen = new Set();
  const lines = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
        const line = [];
        for (let i = 0; i < level.k; i++) {
          let cx = x + dx * i;
          let cy = y + dy * i;
          if (level.wrap) {
            cx = (cx + n) % n;
            cy = (cy + n) % n;
          }
          if (cx < 0 || cx >= n || cy >= n) break;
          line.push(cy * n + cx);
        }
        if (line.length < level.k) continue;
        const id = line.slice().sort(function (a, b) { return a - b; }).join();
        if (!seen.has(id)) {
          seen.add(id);
          lines.push(line);
        }
      }
    }
  }
  lines.at = Array.from({ length: n * n }, function () { return []; });
  for (const line of lines) for (const i of line) lines.at[i].push(line);
  lineCache[key] = lines;
  return lines;
}

function newLevelGame(number) {
  const level = LEVELS[number - 1];
  const map = level.map ? level.map.replace(/\//g, '') : '.'.repeat(level.size * level.size);
  const game = {
    number: number,
    board: Array.from(map, function (c) { return c === 'X' || c === 'O' || c === '#' ? c : null; }),
    gold: [],
    order: { X: [], O: [] },   // oldest mark first (for vanishing marks)
    moves: 0,                  // marks you have placed
    turn: level.cpuFirst ? 'O' : 'X',
    left: 1,                   // marks still to place this turn
    done: null,                // 'win' | 'lose'
    line: null
  };
  for (let i = 0; i < map.length; i++) {
    if (map[i] === '*') game.gold.push(i);
    if (map[i] === 'X' || map[i] === 'O') game.order[map[i]].push(i);
  }
  if (level.youTwice && game.turn === 'X') game.left = 2;
  if (level.cpuTwice && game.turn === 'O') game.left = 2;
  return game;
}

function cloneGame(game) {
  return {
    number: game.number, board: game.board.slice(), gold: game.gold,
    order: { X: game.order.X.slice(), O: game.order.O.slice() },
    moves: game.moves, turn: game.turn, left: game.left, done: game.done, line: game.line
  };
}

// The squares that can be played. With gravity only the lowest empty one per column.
function openCells(game) {
  const level = LEVELS[game.number - 1];
  const cells = [];
  if (!level.gravity) {
    for (let i = 0; i < game.board.length; i++) if (game.board[i] === null) cells.push(i);
    return cells;
  }
  for (let x = 0; x < level.size; x++) {
    const cell = dropCell(game, x);
    if (cell !== -1) cells.push(cell);
  }
  return cells;
}

// With gravity, a tap anywhere in a column drops the mark to the bottom
function dropCell(game, index) {
  const n = LEVELS[game.number - 1].size;
  for (let y = n - 1; y >= 0; y--) {
    const cell = y * n + (index % n);
    if (game.board[cell] === null) return cell;
  }
  return -1;
}

function fullLines(game, player) {
  return levelLines(LEVELS[game.number - 1]).filter(function (line) {
    return line.every(function (i) { return game.board[i] === player; });
  });
}

// Puts the mark of whoever's turn it is on `index` and applies the level's rules
function levelPlace(game, index) {
  const level = LEVELS[game.number - 1];
  const player = game.turn;
  game.board[index] = player;
  game.order[player].push(index);
  if (level.vanish && game.order[player].length > level.vanish) {
    game.board[game.order[player].shift()] = null;
  }
  if (player === 'X') game.moves++;

  const lines = fullLines(game, player);
  const me = player === 'X';
  if (level.goal === 'misere') {
    if (lines.length) endLevelGame(game, me ? 'lose' : 'win', lines[0]);
  } else if (level.goal === 'double') {
    if (lines.length >= 2) endLevelGame(game, me ? 'win' : 'lose', lines[0]);
  } else if (level.goal === 'gold' && me) {
    const gold = lines.find(function (line) { return line.some(function (i) { return game.gold.includes(i); }); });
    if (gold) endLevelGame(game, 'win', gold);
  } else if (level.goal !== 'score' && lines.length) {
    endLevelGame(game, me ? 'win' : 'lose', lines[0]);
  }
  if (game.done) return;

  if (openCells(game).length === 0) {
    let result = level.goal === 'draw' || level.goal === 'survive' ? 'win' : 'lose';
    if (level.goal === 'score') result = fullLines(game, 'X').length > fullLines(game, 'O').length ? 'win' : 'lose';
    endLevelGame(game, result, null);
    return;
  }
  if (me && level.limit && level.goal !== 'survive' && game.moves >= level.limit) {
    endLevelGame(game, 'lose', null);
    return;
  }

  game.left--;
  if (game.left > 0) return;
  game.turn = me ? 'O' : 'X';
  game.left = (game.turn === 'X' ? level.youTwice : level.cpuTwice) ? 2 : 1;
  if (game.turn === 'X' && level.goal === 'survive' && game.moves >= level.limit) endLevelGame(game, 'win', null);
}

function endLevelGame(game, result, line) {
  game.done = result;
  game.line = line;
}

// A repeatable "random" number from the position, so the rival never surprises twice
function positionHash(game, salt) {
  let h = 2166136261 ^ (game.number * 31 + salt);
  for (const c of game.board) h = Math.imul(h ^ (c === null ? 46 : c.charCodeAt(0)), 16777619);
  return (h >>> 0) % 100003;
}

// Would `player` complete a line by playing `index`?
function makesLine(game, index, player) {
  const level = LEVELS[game.number - 1];
  // With vanishing marks, placing a new one first lifts the oldest
  const lifted = level.vanish && game.order[player].length >= level.vanish ? game.order[player][0] : -1;
  return levelLines(level).at[index].some(function (line) {
    return line.every(function (i) { return i === index || (i !== lifted && game.board[i] === player); });
  });
}

// How useful a square is for `player`: longer unblocked lines count much more
function squareValue(game, index, player) {
  let value = 0;
  for (const line of levelLines(LEVELS[game.number - 1]).at[index]) {
    let mine = 0;
    let dead = false;
    for (const i of line) {
      if (game.board[i] === player) mine++;
      else if (game.board[i] !== null) dead = true;
    }
    if (!dead) value += Math.pow(5, mine);
  }
  return value;
}

// How many different squares would win next turn after `player` plays `index`
function threatsAfter(game, index, player) {
  const level = LEVELS[game.number - 1];
  const spots = new Set();
  for (const line of levelLines(level).at[index]) {
    let gap = -1;
    let gaps = 0;
    for (const i of line) {
      if (i === index || game.board[i] === player) continue;
      gap = game.board[i] === null ? i : -2;
      gaps++;
    }
    // with gravity, only a square that can be reached next turn counts
    if (gaps === 1 && gap >= 0 && (!level.gravity || dropCell(game, gap) === gap)) spots.add(gap);
  }
  return spots.size;
}

function chooseLevelMove(game) {
  const level = LEVELS[game.number - 1];
  const cells = openCells(game);
  const pick = function (list) { return list[positionHash(game, 7) % list.length]; };
  const best = function (list, score) {
    let top = -Infinity;
    let choices = [];
    for (const i of list) {
      const s = score(i);
      if (s > top) {
        top = s;
        choices = [i];
      } else if (s === top) choices.push(i);
    }
    return pick(choices);
  };

  if (level.goal === 'misere') {
    const safe = cells.filter(function (i) { return !makesLine(game, i, 'O'); });
    const list = safe.length ? safe : cells;
    return level.ai === 'smart' ? best(list, function (i) { return -squareValue(game, i, 'O'); }) : pick(list);
  }
  if (level.ai === 'perfect') {
    return best(cells, function (i) {
      const board = game.board.slice();
      board[i] = 'O';
      return minimax(board, 'X', 1);
    });
  }
  if (level.ai === 'rookie') return pick(cells);

  if (level.ai !== 'blocker' && level.goal !== 'score') {
    const win = cells.find(function (i) { return makesLine(game, i, 'O'); });
    if (win !== undefined) return win;
  }
  if (level.ai !== 'greedy' && level.goal !== 'score') {
    const block = cells.find(function (i) { return makesLine(game, i, 'X'); });
    if (block !== undefined) return block;
  }
  if (level.ai === 'blocker' || level.ai === 'guard') return pick(cells);
  if (level.ai === 'greedy') return best(cells, function (i) { return squareValue(game, i, 'O'); });
  return best(cells, function (i) {
    let value = squareValue(game, i, 'O') * 1.1 + squareValue(game, i, 'X');
    if (level.ai === 'sharp' && level.goal !== 'score') {
      if (threatsAfter(game, i, 'O') > 1) value += 5000;
      if (threatsAfter(game, i, 'X') > 1) value += 2000;
    }
    return value;
  });
}
/* LEVEL-LOGIC-END */

/* =========================================================
   11. LEVEL MODE: screens, saving and playing
   ---------------------------------------------------------
   Progress has its own key, so the scores of the normal modes
   are never touched.
   ========================================================= */

const LEVEL_KEY = 'retroverse:tic-tac-toe';
const levelScreen = document.getElementById('level-screen');
const appElement = document.querySelector('.app');
const levelTries = {};          // tries per level since the page opened
let levelDelay = CPU_DELAY_MS;  // the tests set 0 so the rival answers at once

function loadProgress() {
  const fresh = { version: 1, unlocked: 1, levels: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(LEVEL_KEY));
    if (!saved || saved.version !== 1 || typeof saved.levels !== 'object' || !saved.levels) return fresh;
    let unlocked = Math.max(1, Math.floor(saved.unlocked) || 1);
    // A finished level always opens the next one, even in a save made with fewer levels
    for (const key of Object.keys(saved.levels)) {
      if (saved.levels[key] && saved.levels[key].stars > 0) unlocked = Math.max(unlocked, Number(key) + 1);
    }
    return { version: 1, unlocked: Math.min(LEVELS.length, unlocked), levels: saved.levels };
  } catch (error) {
    return fresh;
  }
}

let progressData = loadProgress();

function saveProgress() {
  try {
    localStorage.setItem(LEVEL_KEY, JSON.stringify(progressData));
  } catch (error) {
    // Storage blocked: levels still work for this visit.
  }
}

// Winning goals are ranked by moves; holding and counting goals by tries
function countsMoves(level) {
  return level.goal === 'win' || level.goal === 'misere' || level.goal === 'gold' || level.goal === 'double';
}

function levelStars(number) {
  const level = LEVELS[number - 1];
  if (!countsMoves(level)) return Math.max(1, 4 - (levelTries[number] || 1));
  const moves = state.level.moves;
  const par = LEVEL_PARS[number - 1];
  return moves <= par ? 3 : moves <= par + 2 ? 2 : 1;
}

function goalText(level) {
  const row = level.k + ' in a row';
  const text = {
    win: 'Get ' + row + (level.limit ? ' within ' + level.limit + ' moves' : ''),
    draw: 'Never let the CPU get ' + row,
    survive: 'Survive ' + level.limit + ' moves without the CPU getting ' + row,
    misere: 'Force the CPU to make ' + row + '. Make it yourself and you lose',
    score: 'When the board is full, own more lines of ' + level.k + ' than the CPU',
    double: 'Be first to make TWO lines of ' + level.k,
    gold: 'Make ' + row + ' through a gold square'
  }[level.goal];
  const twists = [];
  if (level.wrap) twists.push('lines wrap round the edges');
  if (level.gravity) twists.push('marks fall down');
  if (level.vanish) twists.push('only your newest ' + level.vanish + ' marks stay (same for the CPU)');
  if (level.cpuTwice) twists.push('the CPU places two marks a turn');
  if (level.youTwice) twists.push('you place two marks a turn');
  return text + (twists.length ? ' · ' + twists.join(' · ') : '');
}

function tierOf(number) {
  return TIERS.find(function (t) { return number >= t.from && number <= t.to; }).name;
}

function renderLevels() {
  const list = document.getElementById('level-list');
  list.textContent = '';
  let total = 0;
  for (const tier of TIERS) {
    const heading = document.createElement('h3');
    heading.textContent = tier.name;
    const grid = document.createElement('div');
    grid.className = 'level-grid';
    for (let n = tier.from; n <= tier.to; n++) {
      const record = progressData.levels[n];
      const stars = record ? record.stars : 0;
      total += stars;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'level-tile' + (stars ? ' done' : '');
      button.dataset.level = n;
      button.disabled = n > progressData.unlocked;
      button.setAttribute('aria-label', 'Level ' + n + ', ' + LEVELS[n - 1].name +
        (button.disabled ? ', locked' : ', ' + stars + ' of 3 stars'));
      const num = document.createElement('b');
      num.textContent = n;
      const mark = document.createElement('small');
      mark.textContent = button.disabled ? '🔒' : '★'.repeat(stars) + '☆'.repeat(3 - stars);
      button.append(num, mark);
      button.addEventListener('click', function () {
        playSound('click');
        startLevel(n);
      });
      grid.appendChild(button);
    }
    list.append(heading, grid);
  }
  document.getElementById('level-total').textContent = '★ ' + total + ' / ' + LEVELS.length * 3;
}

function openLevels() {
  openMenu();
  menuOverlay.hidden = true;
  renderLevels();
  levelScreen.hidden = false;
  appElement.classList.add('picking');
  const current = levelScreen.querySelector('[data-level="' + progressData.unlocked + '"]');
  if (current) {
    current.focus({ preventScroll: true });
    current.scrollIntoView({ block: 'center' });
  }
}

// Puts the ordinary 3x3 game back (also hides the level screen)
function leaveLevel() {
  levelScreen.hidden = true;
  appElement.classList.remove('picking', 'in-level');
  document.getElementById('level-bar').hidden = true;
  document.getElementById('again-btn').textContent = 'Play Again';
  document.getElementById('result-menu-btn').textContent = 'Menu';
  if (!state.level) return;
  state.level = null;
  state.board = Array(9).fill(null);
  state.placedAt = Array(9).fill(0);
  state.winLine = null;
  state.winner = null;
  state.cursorCell = 4;
  particles = [];
}

function startLevel(number) {
  if (number < 1 || number > LEVELS.length || number > progressData.unlocked) return;
  clearTimers();
  leaveLevel();
  const level = LEVELS[number - 1];
  levelTries[number] = (levelTries[number] || 0) + 1;
  state.level = newLevelGame(number);
  state.board = state.level.board;
  state.placedAt = Array(state.board.length).fill(0);
  state.winner = null;
  state.winLine = null;
  state.cpuThinking = false;
  state.currentPlayer = state.level.turn;
  state.cursorCell = Math.floor(level.size / 2) * level.size + Math.floor(level.size / 2);
  state.hoverCell = -1;
  state.phase = 'playing';
  state.roundStartedAt = performance.now();
  particles = [];

  appElement.classList.add('in-level');
  document.getElementById('level-bar').hidden = false;
  document.getElementById('level-title').textContent =
    'Level ' + number + ' · ' + tierOf(number) + ' · ' + level.name;
  document.getElementById('level-goal').textContent = goalText(level);
  menuOverlay.hidden = true;
  resultOverlay.hidden = true;
  resizeCanvas();
  canvas.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  continueLevel();
}

function levelTap(index) {
  const game = state.level;
  const cell = LEVELS[game.number - 1].gravity ? dropCell(game, index) : index;
  if (cell === -1 || state.board[cell] !== null) {
    playSound('invalid');
    return;
  }
  playLevelMark(cell);
}

function playLevelMark(cell) {
  state.placedAt[cell] = performance.now();
  playSound(state.level.turn === 'X' ? 'placeX' : 'placeO');
  levelPlace(state.level, cell);
  continueLevel();
}

// After every mark: end the level, wait for you, or let the CPU answer
function continueLevel() {
  const game = state.level;
  if (game.done) {
    completeLevel();
    return;
  }
  state.currentPlayer = game.turn;
  state.cpuThinking = game.turn === CPU;
  updateStatus();
  if (!state.cpuThinking) return;
  const answer = function () {
    cpuTimer = null;
    state.cpuThinking = false;
    playLevelMark(chooseLevelMove(state.level));
  };
  if (levelDelay > 0) cpuTimer = setTimeout(answer, levelDelay);
  else answer();
}

function completeLevel() {
  const game = state.level;
  const number = game.number;
  const level = LEVELS[number - 1];
  const won = game.done === 'win';
  let stars = 0;
  state.phase = 'over';
  state.cpuThinking = false;
  state.winner = won ? HUMAN : CPU;
  state.winLine = game.line;
  state.roundEndedAt = performance.now();

  if (won) {
    stars = levelStars(number);
    const score = countsMoves(level) ? game.moves : levelTries[number];
    const old = progressData.levels[number];
    progressData.levels[number] = {
      stars: Math.max(stars, old ? old.stars : 0),
      best: old && old.best ? Math.min(old.best, score) : score
    };
    progressData.unlocked = Math.max(progressData.unlocked, Math.min(LEVELS.length, number + 1));
    saveProgress();
    playSound('win');
    if (game.line) spawnConfetti(game.line, HUMAN);
  } else {
    playSound('lose');
    state.shakeUntil = state.roundEndedAt + SHAKE_MS;
  }
  updateStatus();

  const show = function () {
    resultTimer = null;
    resultTitle.textContent = won ? (number === LEVELS.length ? 'All Clear!' : 'Level Clear') : 'Try Again';
    resultTitle.className = 'overlay-title ' + (won ? 'draw' : 'win-o');
    const best = progressData.levels[number] && progressData.levels[number].best;
    resultText.textContent = won
      ? '★'.repeat(stars) + '☆'.repeat(3 - stars) + ' · Best: ' + best + (countsMoves(level) ? ' moves' : ' tries')
      : goalText(level).split(' · ')[0];
    document.getElementById('again-btn').textContent =
      won && number < LEVELS.length ? 'Next Level' : 'Replay';
    document.getElementById('result-menu-btn').textContent = 'Levels';
    resultOverlay.hidden = false;
    document.getElementById('again-btn').focus({ preventScroll: true });
  };
  if (levelDelay > 0) resultTimer = setTimeout(show, RESULT_DELAY_MS);
  else show();
}

function nextFromResult() {
  const number = state.level.number;
  const next = state.level.done === 'win' && number < LEVELS.length;
  startLevel(next ? number + 1 : number);
}

function levelStatusText() {
  const game = state.level;
  const level = LEVELS[game.number - 1];
  if (game.done) return game.done === 'win' ? 'Goal reached!' : 'Not this time';
  if (state.cpuThinking) return 'CPU is thinking…';
  let text = 'Your turn';
  if (level.youTwice) text += ' (' + game.left + ' left)';
  if (level.limit) text += ' · move ' + (game.moves + 1) + '/' + level.limit;
  if (level.goal === 'score') {
    text += ' · lines ' + fullLines(game, 'X').length + '-' + fullLines(game, 'O').length;
  }
  if (level.goal === 'double') {
    text += ' · lines ' + fullLines(game, 'X').length + '/2';
  }
  return text;
}

// Blocked and gold squares are painted under the marks
function drawLevelSquares() {
  if (!state.level) return;
  const size = cellSize();
  const n = gridSize();
  for (let i = 0; i < state.board.length; i++) {
    const x = (i % n) * size + size * 0.1;
    const y = Math.floor(i / n) * size + size * 0.1;
    if (state.board[i] === '#') {
      ctx.fillStyle = '#4a3f86';
      roundedRect(x, y, size * 0.8, size * 0.8, 6);
      ctx.fill();
    }
    if (state.level.gold.includes(i)) {
      ctx.fillStyle = 'rgba(255, 210, 63, 0.28)';
      roundedRect(x, y, size * 0.8, size * 0.8, 6);
      ctx.fill();
      ctx.strokeStyle = COLORS.win;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

// The mark that will disappear when its owner places the next one is faded
function isAboutToVanish(index) {
  const game = state.level;
  if (!game || game.done) return false;
  const vanish = LEVELS[game.number - 1].vanish;
  const mark = game.board[index];
  return !!vanish && !!game.order[mark] && game.order[mark].length >= vanish && game.order[mark][0] === index;
}

document.getElementById('levels-btn').addEventListener('click', function () {
  playSound('click');
  openLevels();
});
document.getElementById('levels-back').addEventListener('click', function () {
  playSound('click');
  openMenu();
});

/* =========================================================
   9. START-UP
   ========================================================= */

function init() {
  loadSettings();
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  syncMenuWithState();
  updateScoreboard();
  updateStatus();

  resizeCanvas();
  // Re-measure whenever the board changes size (window resize, phone rotation)
  if (window.ResizeObserver) {
    new ResizeObserver(resizeCanvas).observe(canvas);
  } else {
    window.addEventListener('resize', resizeCanvas);
  }

  requestAnimationFrame(gameLoop);
}

init();
