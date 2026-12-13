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
  return state.mode === 'pvp' || state.currentPlayer === HUMAN;
}

// Called when a human picks a square (mouse, touch or keyboard)
function handleHumanMove(index) {
  if (!isHumanTurn()) return;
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

function cellSize() {
  return boardSize / 3;
}

function cellCenter(index) {
  const size = cellSize();
  return {
    x: (index % 3) * size + size / 2,
    y: Math.floor(index / 3) * size + size / 2
  };
}

// Turns a point on the canvas into a square number (or -1 if outside)
function cellFromPoint(x, y) {
  const size = cellSize();
  const col = Math.floor(x / size);
  const row = Math.floor(y / size);
  if (col < 0 || col > 2 || row < 0 || row > 2) return -1;
  return row * 3 + col;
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

  const x = (target % 3) * size + inset;
  const y = Math.floor(target / 3) * size + inset;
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
  for (let i = 1; i <= 2; i++) {
    const offset = (size / 3) * i;
    ctx.moveTo(offset, pad);           // vertical lines grow downwards
    ctx.lineTo(offset, pad + length);
    ctx.moveTo(pad, offset);           // horizontal lines grow to the right
    ctx.lineTo(pad + length, offset);
  }
  ctx.stroke();
  ctx.restore();
}

function drawMarks(now) {
  for (let i = 0; i < 9; i++) {
    const mark = state.board[i];
    if (mark === null) continue;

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
  const c = cellCenter(state.winLine[2]);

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
  const col = (state.cursorCell % 3 + dx + 3) % 3; // wraps around the edges
  const row = (Math.floor(state.cursorCell / 3) + dy + 3) % 3;
  state.cursorCell = row * 3 + col;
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
    startRound();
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

  if (key >= '1' && key <= '9') {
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

  if (state.phase === 'menu') {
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
  startRound();
});

document.getElementById('restart-btn').addEventListener('click', function () {
  playSound('click');
  if (state.phase === 'menu') {
    startFromMenu(); // "Restart" from the menu simply starts the game
  } else {
    startRound();
  }
});

document.getElementById('menu-btn').addEventListener('click', openMenu);
document.getElementById('result-menu-btn').addEventListener('click', openMenu);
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
