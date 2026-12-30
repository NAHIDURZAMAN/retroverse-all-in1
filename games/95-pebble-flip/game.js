/* =========================================================
   95 · PEBBLE FLIP: game.js
   Reversi on a mossy pond, against a patient heron.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → rules (pure functions)
             → computer player → turns → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 720;
const INFO = { id: 'pebble-flip', font: '"Palatino Linotype", Palatino, Georgia, serif' };

/* ---------------------------------------------------------
   Levels
   size: board width · depth: moves the Heron looks ahead
   slip: chance of a random move · end: solve perfectly when this few squares are left
   rocks: blocked squares · own: squares the Heron holds at the start
   margin: win by this many pebbles for 2 and 3 stars
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Little Pool', text: 'Trap the Heron’s white pebbles in a line between two dark ones, and they flip.', size: 6, depth: 1, slip: 0.8, end: 0, margin: [4, 10] },
  { name: 'Still Water', text: 'Corners can never be flipped back. Try to get one.', size: 6, depth: 1, slip: 0.45, end: 0, margin: [4, 10] },
  { name: 'Reed Bank', text: 'Still a small pool, but the Heron now thinks about your answer.', size: 6, depth: 2, slip: 0.25, end: 0, margin: [4, 10] },
  { name: 'The Wide Pond', text: 'The full pond of 8 × 8. Fewer pebbles early on is often better.', size: 8, depth: 1, slip: 0.3, end: 0, margin: [6, 16] },
  { name: 'Sunken Rocks', text: 'Rocks break the lines, and some squares become new corners.', size: 8, depth: 2, slip: 0.2, end: 4, rocks: [18, 21, 42, 45], margin: [6, 16] },
  { name: 'Lily Crossing', text: 'The Heron looks three moves ahead. Count your choices and take away theirs.', size: 8, depth: 3, slip: 0.15, end: 6, margin: [6, 16] },
  { name: 'Heron’s Turn', text: 'A small, sharp pool. The Heron moves first.', size: 6, depth: 4, slip: 0.05, end: 8, second: true, margin: [2, 8] },
  { name: 'A Stolen Corner', text: 'The Heron already sits in one corner. Win the other three.', size: 8, depth: 3, slip: 0.08, end: 7, own: [0], margin: [4, 12] },
  { name: 'Frog Island', text: 'An island in the middle of the edges, and a sharp-eyed Heron.', size: 8, depth: 4, slip: 0.04, end: 8, rocks: [3, 4, 59, 60], margin: [4, 12] },
  { name: 'The Old Heron', text: 'No mistakes now: five moves ahead, and a perfect ending.', size: 8, depth: 5, slip: 0, end: 10, margin: [2, 10] },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', size: 8, two: true, depth: 0, slip: 0, end: 0, margin: [1, 1] } };
const starRules = (l) => ['Win the game', `Win by ${l.margin[0]} pebbles or more`, `Win by ${l.margin[1]} pebbles or more, without hint or undo`];

/* ---------------------------------------------------------
   Helpers
   --------------------------------------------------------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const $ = (id) => document.getElementById(id);
const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/** A small seeded random number generator (mulberry32), so tests can repeat a game exactly. */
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
let random = Math.random;
const rand = (a, b) => a + random() * (b - a);
const pick = (list) => list[Math.floor(random() * list.length)];

/** Path of a rounded rectangle (works in browsers without ctx.roundRect). */
function roundRect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function circle(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds - m * 60);
  return m + ':' + (s < 10 ? '0' : '') + s;
}

/* ---------------------------------------------------------
   Sound: every effect is made in code with the Web Audio API
   --------------------------------------------------------- */
const sound = {
  ctx: null, master: null, noiseBuffer: null, on: true,

  /** Browsers only allow sound after a click or key press, so this is called from one. */
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.4;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, len);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },

  /** One note. slideTo bends the pitch; delay starts it later (seconds). */
  tone(freq, dur, type = 'square', vol = 0.15, slideTo = 0, delay = 0) {
    if (!this.ctx || !this.on || game.silent) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  /** A burst of filtered noise: hits, puffs and explosions. */
  noise(dur, vol = 0.3, freq = 1000) {
    if (!this.ctx || !this.on || game.silent) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur);
  },

  click() { this.tone(520, 0.05, 'triangle', 0.12); },
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.2, 0, i * 0.11)); },
  lose() { [392, 330, 247].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.2, f * 0.85, i * 0.2)); },
};

/* ---------------------------------------------------------
   Particles and floating words (only decoration: they never
   change the rules, so they use Math.random, not random)
   --------------------------------------------------------- */
const particles = [];
const floaters = [];

function burst(x, y, color, count = 10, speed = 140, size = 3) {
  if (game.silent) return;
  if (reduceMotion) count = Math.ceil(count / 3);
  for (let i = 0; i < count && particles.length < 400; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    const life = 0.35 + Math.random() * 0.4;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color, size: size * (0.6 + Math.random() * 0.8) });
  }
}

function floatText(text, x, y, color) {
  if (!game.silent) floaters.push({ text, x, y, color, life: 0.9 });
}

function updateEffects(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    floaters[i].life -= dt;
    floaters[i].y -= 40 * dt;
    if (floaters[i].life <= 0) floaters.splice(i, 1);
  }
}

function drawEffects(c) {
  for (const p of particles) {
    c.globalAlpha = clamp(p.life / p.max, 0, 1);
    c.fillStyle = p.color;
    c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  c.font = 'bold 17px ' + INFO.font;
  c.textAlign = 'center';
  for (const f of floaters) {
    c.globalAlpha = clamp(f.life * 2, 0, 1);
    c.fillStyle = f.color;
    c.fillText(f.text, f.x, f.y);
  }
  c.globalAlpha = 1;
}

/* ---------------------------------------------------------
   Rules. The board is one array, row by row.
   1 = dark (you), -1 = white (the Heron), 0 = empty, ROCK = blocked.
   --------------------------------------------------------- */
const ROCK = 9;
const DIRS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const sizeOf = (board) => Math.round(Math.sqrt(board.length));

function newBoard(size, rocks = [], own = []) {
  const board = new Array(size * size).fill(0);
  const m = size / 2;
  board[(m - 1) * size + m - 1] = -1;
  board[m * size + m] = -1;
  board[(m - 1) * size + m] = 1;
  board[m * size + m - 1] = 1;
  for (const i of rocks) board[i] = ROCK;
  for (const i of own) board[i] = -1;
  return board;
}

/** The pebbles that would turn over if `player` played on square i. */
function flips(board, i, player) {
  const out = [];
  if (board[i] !== 0) return out;
  const n = sizeOf(board);
  const x0 = i % n;
  const y0 = Math.floor(i / n);
  for (const [dx, dy] of DIRS) {
    let x = x0 + dx;
    let y = y0 + dy;
    const line = [];
    while (x >= 0 && y >= 0 && x < n && y < n && board[y * n + x] === -player) {
      line.push(y * n + x);
      x += dx;
      y += dy;
    }
    if (line.length && x >= 0 && y >= 0 && x < n && y < n && board[y * n + x] === player) out.push(...line);
  }
  return out;
}

const legalMoves = (board, player) => board.map((v, i) => i).filter((i) => board[i] === 0 && flips(board, i, player).length > 0);

/** Plays on a copy of the board. The original is never changed. */
function playMove(board, player, i) {
  const next = board.slice();
  const turned = flips(board, i, player);
  next[i] = player;
  for (const k of turned) next[k] = player;
  return { board: next, turned };
}

const count = (board, player) => board.reduce((n, v) => n + (v === player ? 1 : 0), 0);
const isOver = (board) => !legalMoves(board, 1).length && !legalMoves(board, -1).length;

/* ---------------------------------------------------------
   Computer player: negamax with alpha-beta pruning
   --------------------------------------------------------- */
const weightCache = {};

/** A square is a "corner" if no line through it can ever trap it. */
function weightsFor(board) {
  const key = board.map((v) => (v === ROCK ? 'r' : '.')).join('');
  if (weightCache[key]) return weightCache[key];
  const n = sizeOf(board);
  const open = (x, y) => x >= 0 && y >= 0 && x < n && y < n && board[y * n + x] !== ROCK;
  const axes = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const corner = board.map((v, i) => axes.every(([dx, dy]) => !open(i % n + dx, Math.floor(i / n) + dy) || !open(i % n - dx, Math.floor(i / n) - dy)));
  const list = board.map((v, i) => {
    const x = i % n;
    const y = Math.floor(i / n);
    if (corner[i]) return { w: 30, near: -1 };
    const near = DIRS.map(([dx, dy]) => (open(x + dx, y + dy) ? (y + dy) * n + x + dx : -1)).find((k) => k >= 0 && corner[k]);
    const edge = x === 0 || y === 0 || x === n - 1 || y === n - 1;
    return { w: edge ? 4 : 1, near: near === undefined ? -1 : near };
  });
  weightCache[key] = list;
  return list;
}

/** How good the board looks for `player`. */
function evaluate(board, player) {
  const weights = weightsFor(board);
  let value = 0;
  for (let i = 0; i < board.length; i++) {
    const v = board[i];
    if (v === 0 || v === ROCK) continue;
    const { w, near } = weights[i];
    value += v * (near >= 0 && board[near] === 0 ? -9 : w);
  }
  return value * player + 4 * (legalMoves(board, player).length - legalMoves(board, -player).length);
}

function orderedMoves(board, player) {
  const weights = weightsFor(board);
  return legalMoves(board, player).sort((a, b) => weights[b].w - weights[a].w);
}

function search(board, player, depth, alpha, beta, passed = false) {
  const moves = orderedMoves(board, player);
  if (!moves.length) {
    if (passed) return (count(board, player) - count(board, -player)) * 1000;
    return -search(board, -player, depth, -beta, -alpha, true);
  }
  if (depth <= 0) return evaluate(board, player);
  let best = -Infinity;
  for (const i of moves) {
    const value = -search(playMove(board, player, i).board, -player, depth - 1, -beta, -alpha);
    best = Math.max(best, value);
    alpha = Math.max(alpha, value);
    if (alpha >= beta) break;
  }
  return best;
}

/** The best square for `player`. end: look right to the finish when this few squares are empty. */
function bestMove(board, player, depth, end = 0) {
  const empty = count(board, 0);
  const look = empty <= end ? 99 : depth;
  let best = -1;
  let bestValue = -Infinity;
  for (const i of orderedMoves(board, player)) {
    const value = -search(playMove(board, player, i).board, -player, look - 1, -Infinity, -bestValue);
    if (best < 0 || value > bestValue) { best = i; bestValue = value; }
  }
  return best;
}

function chooseMove(board, player, level) {
  if (random() < level.slip) return pick(legalMoves(board, player));
  return bestMove(board, player, level.depth, level.end);
}

/* ---------------------------------------------------------
   Turns. S holds everything about the game being played.
   --------------------------------------------------------- */
let S = null;
const FLIP_TIME = reduceMotion ? 0.15 : 0.45;

function setupLevel(level) {
  S = {
    level, n: level.size, board: newBoard(level.size, level.rocks, level.own), turn: level.second ? -1 : 1,
    anim: null, think: 0.8, cursor: (level.size / 2 - 1) * level.size + level.size / 2 - 2, hint: -1, help: 0, history: [],
    message: level.second ? 'The Heron starts' : 'Your turn: dark pebbles',
  };
}

const isHuman = () => S.turn === 1 || !!S.level.two;
const nameOf = (player) => (S.level.two ? (player === 1 ? 'Dark' : 'White') : player === 1 ? 'You' : 'Heron');

function place(i) {
  if (S.anim || !flips(S.board, i, S.turn).length) return false;
  if (isHuman()) S.history.push({ board: S.board, turn: S.turn });
  const move = playMove(S.board, S.turn, i);
  S.board = move.board;
  S.anim = { t: FLIP_TIME, at: i, turned: move.turned, player: S.turn };
  S.hint = -1;
  const p = cellCenter(i);
  burst(p.x, p.y, '#bfe8d8', 8, 80);
  sound.tone(S.turn === 1 ? 300 : 420, 0.1, 'triangle', 0.22);
  move.turned.slice(0, 8).forEach((k, j) => sound.tone(500 + j * 45, 0.05, 'sine', 0.1, 0, 0.07 + j * 0.04));
  return true;
}

/** After the flipping: whose turn is it now? */
function nextTurn() {
  const turned = S.anim.turned.length;
  S.anim = null;
  S.think = 0.7;
  if (isOver(S.board)) { finishGame(); return; }
  const other = -S.turn;
  if (legalMoves(S.board, other).length) {
    S.turn = other;
    S.message = `${turned} flipped. ` + (isHuman() ? (S.level.two ? nameOf(S.turn) + '’s turn' : 'Your turn') : 'The Heron is thinking…');
  } else {
    S.message = `${nameOf(other)} cannot move: ${S.turn === 1 && !S.level.two ? 'go again!' : nameOf(S.turn) + ' again'}`;
    sound.tone(200, 0.2, 'sine', 0.2);
  }
}

function updateGame(dt) {
  if (S.anim) {
    S.anim.t -= dt;
    if (S.anim.t <= 0) nextTurn();
    return;
  }
  if (!isHuman()) {
    S.think -= dt;
    if (S.think <= 0) place(chooseMove(S.board, -1, S.level));
  }
}

function starsFor(diff, level, help) {
  if (diff <= 0) return 0;
  if (diff >= level.margin[1] && help === 0) return 3;
  return diff >= level.margin[0] ? 2 : 1;
}

function finishGame() {
  const dark = count(S.board, 1);
  const white = count(S.board, -1);
  const diff = dark - white;
  const reason = `${nameOf(1)} ${dark} : ${white} ${nameOf(-1)}`;
  if (S.level.two) {
    endLevel({ stars: 1, score: dark, title: diff === 0 ? 'A draw!' : nameOf(diff > 0 ? 1 : -1) + ' wins!', reason });
    return;
  }
  endLevel({
    stars: starsFor(diff, S.level, S.help), score: diff > 0 ? dark * 10 + diff * 20 : dark * 10,
    title: diff > 0 ? 'The pond is yours!' : diff === 0 ? 'A draw!' : 'The Heron wins', reason,
  });
}

function showHint() {
  if (S.anim || !isHuman()) return;
  S.hint = bestMove(S.board, S.turn, 4, 8);
  S.cursor = S.hint;
  S.help++;
  S.message = 'Hint: try the glowing square';
}

/** Takes back your last move (and the Heron's answer). */
function undo() {
  if (S.anim || !isHuman() || !S.history.length) return;
  const last = S.history.pop();
  S.board = last.board;
  S.turn = last.turn;
  S.hint = -1;
  S.help++;
  S.message = 'Move taken back';
  sound.click();
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  if (key === 'u') { undo(); return true; }
  return false;
}

function onPress(action) {
  if (action === 'fire') { if (isHuman()) place(S.cursor); return; }
  const n = S.n;
  let x = S.cursor % n;
  let y = Math.floor(S.cursor / n);
  if (action === 'left') x = (x + n - 1) % n;
  else if (action === 'right') x = (x + 1) % n;
  else if (action === 'up') y = (y + n - 1) % n;
  else if (action === 'down') y = (y + 1) % n;
  S.cursor = y * n + x;
}

const BOARD = { x: 20, y: 20, size: 600 };
const UNDO_BTN = { x: 400, y: 644, w: 104, h: 54 };
const HINT_BTN = { x: 516, y: 644, w: 104, h: 54 };
const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

function cellCenter(i) {
  const c = BOARD.size / S.n;
  return { x: BOARD.x + c * (i % S.n + 0.5), y: BOARD.y + c * (Math.floor(i / S.n) + 0.5), r: c / 2 };
}

function cellAt(x, y) {
  const c = BOARD.size / S.n;
  const col = Math.floor((x - BOARD.x) / c);
  const row = Math.floor((y - BOARD.y) / c);
  return col >= 0 && row >= 0 && col < S.n && row < S.n ? row * S.n + col : -1;
}

function onPointer(type, x, y) {
  const i = cellAt(x, y);
  if (i >= 0) S.cursor = i;
  if (type !== 'down') return;
  if (inside(HINT_BTN, x, y)) showHint();
  else if (inside(UNDO_BTN, x, y)) undo();
  else if (i >= 0 && isHuman()) place(i);
}

const hudValues = () => [[nameOf(1), count(S.board, 1)], [nameOf(-1), count(S.board, -1)], ['Turn', nameOf(S.turn)]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
/** A river pebble: dark slate or pale shell. squash < 1 while it turns over. */
function drawPebble(c, x, y, r, player, squash = 1) {
  c.fillStyle = 'rgba(0,20,15,.4)';
  c.beginPath(); c.ellipse(x + 2, y + 5, r * squash, r * 0.9, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = player === 1 ? '#2a2f3d' : '#f1ead8';
  c.beginPath(); c.ellipse(x, y, r * squash, r * 0.92, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = player === 1 ? '#6d7890' : '#b9a98a';
  c.lineWidth = 2;
  c.beginPath(); c.ellipse(x, y, r * 0.66 * squash, r * 0.6, 0, Math.PI * 0.9, Math.PI * 1.6); c.stroke();
  // Dark pebbles carry a speckle and white ones a ring, so they differ without colour
  if (player === 1) { c.fillStyle = '#8d98b0'; circle(c, x + r * 0.25 * squash, y + r * 0.25, r * 0.08); c.fill(); }
  else { c.beginPath(); c.ellipse(x, y, r * 0.3 * squash, r * 0.28, 0, 0, Math.PI * 2); c.stroke(); }
}

function drawGame(c, time) {
  c.fillStyle = '#1f3b34';
  c.fillRect(0, 0, W, H);
  const n = S.n;
  const cell = BOARD.size / n;
  const water = c.createLinearGradient(0, BOARD.y, BOARD.size, BOARD.y + BOARD.size);
  water.addColorStop(0, '#3d8a7c');
  water.addColorStop(1, '#2a675f');
  c.fillStyle = water;
  roundRect(c, BOARD.x - 8, BOARD.y - 8, BOARD.size + 16, BOARD.size + 16, 24); c.fill();
  c.strokeStyle = 'rgba(220,245,230,.25)';
  c.lineWidth = 2;
  for (let k = 1; k < n; k++) {
    c.beginPath();
    c.moveTo(BOARD.x + k * cell, BOARD.y); c.lineTo(BOARD.x + k * cell, BOARD.y + BOARD.size);
    c.moveTo(BOARD.x, BOARD.y + k * cell); c.lineTo(BOARD.x + BOARD.size, BOARD.y + k * cell);
    c.stroke();
  }
  // Ripples
  if (!reduceMotion) {
    for (let k = 0; k < 3; k++) {
      const t = (time * 0.25 + k / 3) % 1;
      c.strokeStyle = `rgba(230,255,245,${0.18 * (1 - t)})`;
      circle(c, 120 + k * 200, 140 + (k * 260) % 420, 10 + t * 80); c.stroke();
    }
  }
  const legal = !S.anim && isHuman() && game.state === 'playing' ? legalMoves(S.board, S.turn) : [];
  for (let i = 0; i < S.board.length; i++) {
    const p = cellCenter(i);
    const v = S.board[i];
    if (v === ROCK) {
      c.fillStyle = '#56645a';
      roundRect(c, p.x - p.r + 4, p.y - p.r + 6, p.r * 2 - 8, p.r * 2 - 10, p.r * 0.6); c.fill();
      c.fillStyle = '#7fa35c';
      circle(c, p.x - p.r * 0.2, p.y - p.r * 0.3, p.r * 0.28); c.fill();
    } else if (v) {
      const a = S.anim;
      if (a && a.turned.includes(i)) {
        const k = 1 - a.t / FLIP_TIME;
        drawPebble(c, p.x, p.y, p.r * 0.78, k < 0.5 ? -a.player : a.player, reduceMotion ? 1 : Math.max(0.08, Math.abs(Math.cos(k * Math.PI))));
      } else {
        drawPebble(c, p.x, p.y, p.r * 0.78, v);
      }
    } else if (legal.includes(i)) {
      c.fillStyle = S.turn === 1 ? 'rgba(20,28,40,.45)' : 'rgba(250,245,230,.6)';
      circle(c, p.x, p.y, p.r * 0.2); c.fill();
    }
    if (i === S.hint) {
      c.strokeStyle = '#ffe36e'; c.lineWidth = 6;
      circle(c, p.x, p.y, p.r * 0.75); c.stroke();
    }
  }
  if (game.state === 'playing' && isHuman()) {
    const p = cellCenter(S.cursor);
    c.strokeStyle = '#ffb86b';
    c.lineWidth = 4;
    roundRect(c, p.x - p.r + 3, p.y - p.r + 3, p.r * 2 - 6, p.r * 2 - 6, 10); c.stroke();
  }

  // Bottom bar: message, undo and hint
  c.fillStyle = 'rgba(0,0,0,.28)';
  roundRect(c, 20, 644, 368, 54, 27); c.fill();
  c.textAlign = 'center';
  c.fillStyle = '#f1ead8';
  c.font = '21px ' + INFO.font;
  c.fillText(S.message, 204, 678, 344);
  for (const [r, label, live] of [[UNDO_BTN, 'Undo', S.history.length > 0], [HINT_BTN, 'Hint', true]]) {
    c.fillStyle = live ? '#f3a866' : '#6f877c';
    roundRect(c, r.x, r.y, r.w, r.h, 27); c.fill();
    c.fillStyle = '#24140a';
    c.font = 'bold 22px ' + INFO.font;
    c.fillText(label, r.x + r.w / 2, r.y + 34);
  }
}

/* ---------------------------------------------------------
   Saving: unlocked level, stars and best score per level
   --------------------------------------------------------- */
const STORAGE_KEY = 'retroverse:' + INFO.id;
let progress = { unlocked: 1, levels: {}, extraBest: 0 };

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, unlocked: progress.unlocked, levels: progress.levels,
      extraBest: progress.extraBest, soundOn: sound.on,
    }));
  } catch (e) { /* private mode: play without saving */ }
}

/** Reads the save and checks every value, so a damaged save can't break the game. */
function loadProgress() {
  progress = { unlocked: 1, levels: {}, extraBest: 0 };
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || data.version !== 1) return;
  const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
  progress.unlocked = Math.max(1, whole(data.unlocked, LEVELS.length));
  progress.extraBest = whole(data.extraBest, 1e9);
  if (typeof data.soundOn === 'boolean') sound.on = data.soundOn;
  for (let n = 1; n <= LEVELS.length; n++) {
    const l = data.levels && data.levels[n];
    if (l && whole(l.stars, 3) > 0) progress.levels[n] = { stars: whole(l.stars, 3), best: whole(l.best, 1e9) };
  }
}

const totalStars = () => Object.values(progress.levels).reduce((sum, l) => sum + l.stars, 0);

/* ---------------------------------------------------------
   Screens
   game.state: menu · levels · intro · playing · paused · ending · result
   --------------------------------------------------------- */
const game = { state: 'menu', level: 0, extra: false, silent: false, result: null, endTimer: 0 };
const TIMING = { ending: 0.9 };      // seconds between the last move and the result screen
const canvas = $('game');
const ctx = canvas.getContext('2d');
let view = 1;                        // canvas pixels per game unit

function showScreen(state) {
  game.state = state;
  const screen = state === 'ending' ? 'playing' : state;
  document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === 'screen-' + screen));
  document.body.dataset.state = screen;
  releaseControls();
  const active = $('screen-' + screen);
  const focus = active && (active.querySelector('[data-focus]:not(.hidden)') || active.querySelector('button'));
  if (focus) focus.focus({ preventScroll: true });
  else if (document.activeElement) document.activeElement.blur();
}

function showMenu() {
  $('total-stars').textContent = totalStars() + ' / ' + LEVELS.length * 3 + ' ★';
  if (EXTRA) $('extra-best').textContent = EXTRA.score === false ? '' : 'Best: ' + progress.extraBest;
  showScreen('menu');
}

function showLevels() {
  const grid = $('level-grid');
  grid.textContent = '';
  LEVELS.forEach((level, i) => {
    const saved = progress.levels[i + 1];
    const stars = saved ? saved.stars : 0;
    const open = i < progress.unlocked;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'level-tile';
    b.disabled = !open;
    b.innerHTML = `<b>${open ? i + 1 : '🔒'}</b><span>${level.name}</span><i>${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</i>`;
    b.setAttribute('aria-label', `Level ${i + 1}, ${level.name}, ${open ? stars + ' of 3 stars' : 'locked'}`);
    if (i === Math.min(progress.unlocked, LEVELS.length) - 1) b.dataset.focus = '';
    b.addEventListener('click', () => { sound.click(); showIntro(i); });
    grid.appendChild(b);
  });
  showScreen('levels');
}

function showIntro(index) {
  game.level = index;
  game.extra = false;
  const level = LEVELS[index];
  $('intro-number').textContent = `Level ${index + 1} of ${LEVELS.length}`;
  $('intro-title').textContent = level.name;
  $('intro-text').textContent = level.text;
  $('intro-stars').innerHTML = starRules(level).map((rule) => `<li>★ ${rule}</li>`).join('');
  showScreen('intro');
}

function startLevel(index) {
  game.level = index;
  game.extra = false;
  begin(LEVELS[index]);
}

function startExtra() {
  game.extra = true;
  begin(EXTRA.level);
}

function begin(level) {
  particles.length = 0;
  floaters.length = 0;
  game.result = null;
  setupLevel(level);
  $('hud-level').textContent = game.extra ? EXTRA.name : `${game.level + 1} · ${level.name}`;
  showScreen('playing');
  updateHud();
}

const restart = () => (game.extra ? startExtra() : startLevel(game.level));

function pauseGame() {
  if (game.state === 'playing') showScreen('paused');
}

function resumeGame() {
  if (game.state === 'paused') { lastFrame = 0; showScreen('playing'); }
}

/** Called by the rules when a level is over. stars: 0 = not cleared. */
function endLevel({ stars, score, title, reason }) {
  if (game.state !== 'playing') return;
  score = Math.max(0, Math.round(score));
  const won = stars > 0;
  let record = false;
  if (game.extra) {
    record = EXTRA.score !== false && score > progress.extraBest;
    if (record) progress.extraBest = score;
  } else if (won) {
    const n = game.level + 1;
    const old = progress.levels[n] || { stars: 0, best: 0 };
    record = score > old.best;
    progress.levels[n] = { stars: Math.max(stars, old.stars), best: Math.max(score, old.best) };
    progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, n + 1));
  }
  game.result = { won, stars, score, title, reason, record };
  saveProgress();
  if (won) sound.win(); else sound.lose();
  game.endTimer = TIMING.ending;
  game.state = 'ending';
  releaseControls();
}

function showResult() {
  const r = game.result;
  $('result-title').textContent = r.title || (r.won ? 'Level clear!' : 'Try again!');
  $('result-reason').textContent = r.reason || '';
  $('result-stars').innerHTML = game.extra ? '' : [1, 2, 3].map((n) => `<span class="${n <= r.stars ? 'on' : ''}">★</span>`).join('');
  $('result-stars').setAttribute('aria-label', r.stars + ' of 3 stars');
  $('result-score').textContent = game.extra && EXTRA.score === false ? '' : 'Score: ' + r.score;
  $('result-record').classList.toggle('hidden', !r.record);
  $('next-btn').classList.toggle('hidden', game.extra || !r.won || game.level + 1 >= LEVELS.length);
  showScreen('result');
}

function goBack() {
  if (game.state === 'playing') pauseGame();
  else if (game.state === 'levels') showMenu();
  else if (game.state === 'paused' || game.state === 'result') { if (game.extra) showMenu(); else showLevels(); }
  else if (game.state === 'intro') showLevels();
}

function toggleSound() {
  sound.on = !sound.on;
  updateSoundButtons();
  saveProgress();
  sound.click();
}

function updateSoundButtons() {
  document.querySelectorAll('.sound-btn').forEach((b) => {
    b.textContent = sound.on ? '🔊' : '🔇';
    b.setAttribute('aria-pressed', String(sound.on));
  });
}

function updateHud() {
  hudValues().forEach(([label, value], i) => {
    const cell = $('hud-' + i);
    if (cell.dataset.label !== label) { cell.dataset.label = label; cell.firstChild.textContent = label; }
    if (cell.lastChild.textContent !== String(value)) cell.lastChild.textContent = value;
  });
}

/* ---------------------------------------------------------
   Input: keyboard, on-screen buttons and the canvas itself
   keys.left, keys.fire … are true while held down
   --------------------------------------------------------- */
const keys = { left: false, right: false, up: false, down: false, fire: false };
const KEY_MAP = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
  ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ' ': 'fire', Enter: 'fire',
};

function releaseControls() {
  for (const k in keys) keys[k] = false;
  document.querySelectorAll('.touch-btn.held').forEach((b) => b.classList.remove('held'));
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  sound.init();
  if (key === 'Escape') { goBack(); return; }
  if (key === 'm') { if (!e.repeat) toggleSound(); return; }
  if (game.state === 'playing') {
    if (!e.repeat && onKey(key)) { e.preventDefault(); return; }
    if (key === 'p') { pauseGame(); return; }
    if (key === 'r') { if (!e.repeat) restart(); return; }
    const action = KEY_MAP[key];
    if (action) {
      e.preventDefault();
      if (!e.repeat) { keys[action] = true; onPress(action); }
    }
    return;
  }
  if (key === 'p' && game.state === 'paused') { resumeGame(); return; }
  if (key === 'r' && (game.state === 'paused' || game.state === 'result')) { restart(); return; }
  // Arrow keys walk through the buttons of the open screen
  const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[key];
  const screen = document.querySelector('.screen.active');
  if (step && screen) {
    const list = [...screen.querySelectorAll('button:not(:disabled):not(.hidden)')];
    const at = list.indexOf(document.activeElement);
    if (list.length) list[(at + step + list.length) % list.length].focus();
    e.preventDefault();
  }
});

document.addEventListener('keyup', (e) => {
  const action = KEY_MAP[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (action) keys[action] = false;
});

document.querySelectorAll('.touch-btn').forEach((b) => {
  const action = b.dataset.control;
  const release = () => { keys[action] = false; b.classList.remove('held'); };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.init();
    if (game.state !== 'playing') return;
    keys[action] = true;
    b.classList.add('held');
    onPress(action);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => b.addEventListener(type, release));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
});

/** Turns a mouse or finger position into game units and passes it to the rules. */
function sendPointer(type, e) {
  if (game.state !== 'playing') return;
  const box = canvas.getBoundingClientRect();
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType);
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.init();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer */ }
  sendPointer('down', e);
});
canvas.addEventListener('pointermove', (e) => sendPointer('move', e));
canvas.addEventListener('pointerup', (e) => sendPointer('up', e));
canvas.addEventListener('pointercancel', (e) => sendPointer('up', e));

/** Connects a button to what it does. */
function bind(id, action) {
  $(id).addEventListener('click', () => { sound.init(); sound.click(); action(); });
}
bind('play-btn', () => (progress.unlocked === 1 && totalStars() === 0 ? showIntro(0) : showLevels()));
bind('levels-btn', showLevels);
if (EXTRA) bind('extra-btn', startExtra);
bind('levels-back', showMenu);
bind('intro-start', () => startLevel(game.level));
bind('intro-back', showLevels);
bind('pause-btn', pauseGame);
bind('resume-btn', resumeGame);
bind('restart-btn', () => restart());
bind('quit-btn', goBack);
bind('next-btn', () => showIntro(game.level + 1));
bind('retry-btn', () => restart());
bind('result-back', goBack);
document.querySelectorAll('.sound-btn').forEach((b) => b.addEventListener('click', () => { sound.init(); toggleSound(); if (game.state === 'playing') b.blur(); }));

window.addEventListener('blur', releaseControls);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

/* ---------------------------------------------------------
   Canvas size: as large as fits, sharp on high-density screens
   --------------------------------------------------------- */
function resize() {
  const bars = $('hud').offsetHeight + $('touch').offsetHeight + 24;
  const scale = Math.max(0.2, Math.min((window.innerWidth - 16) / W, (window.innerHeight - bars) / H, 1.6));
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
  $('hud').style.width = Math.max(Math.floor(W * scale), Math.min(window.innerWidth - 16, 340)) + 'px';
  canvas.width = Math.floor(W * scale * density);
  canvas.height = Math.floor(H * scale * density);
  view = canvas.width / W;
}
window.addEventListener('resize', resize);

/* ---------------------------------------------------------
   Main loop: the rules always move in equal steps of 1/120 s,
   so the game plays the same on slow and fast screens
   --------------------------------------------------------- */
const STEP = 1 / 120;
let lastFrame = 0;
let unspent = 0;     // time not yet simulated

function frame(now) {
  requestAnimationFrame(frame);
  const dt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0;
  lastFrame = now;
  if (game.state === 'playing') {
    unspent += dt;
    while (unspent >= STEP && game.state === 'playing') { unspent -= STEP; updateGame(STEP); }
    updateHud();
  } else {
    unspent = 0;
  }
  if (game.state === 'ending' && (game.endTimer -= dt) <= 0) showResult();
  if (game.state === 'playing' || game.state === 'ending') updateEffects(dt);
  if (game.state !== 'paused') drawFrame(now / 1000);
}

function drawFrame(time) {
  ctx.setTransform(view, 0, 0, view, 0, 0);
  drawGame(ctx, time);
  drawEffects(ctx);
}

/* ---------------------------------------------------------
   Start-up
   --------------------------------------------------------- */
loadProgress();
updateSoundButtons();
setupLevel(LEVELS[0]);     // a first scene to show behind the menu
resize();
showMenu();
requestAnimationFrame(frame);
