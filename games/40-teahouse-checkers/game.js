/* =========================================================
   40 · TEAHOUSE CHECKERS: game.js
   Draughts against Master Pekoe, the teahouse cat, or a friend.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → rules (pure functions)
             → computer player → turns → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 720;
const H = 780;
const INFO = { id: 'teahouse-checkers', font: '"Palatino Linotype", Palatino, "Book Antiqua", serif' };

/* ---------------------------------------------------------
   Levels
   depth: moves Pekoe looks ahead · slip: chance of a random move
   keep: pieces left for the second and third star
   rows: your board from the top, if it is not the usual opening
         (o/O = your man/king, x/X = Pekoe’s, . = empty)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Steep', text: 'Move diagonally forward. If you can jump, you must. Reach the far side to be crowned.', depth: 1, slip: 0.6, keep: [3, 6] },
  { name: 'Small Cups', text: 'Only eight pieces each. Every cup counts.', depth: 1, slip: 0.35, keep: [2, 4],
    rows: ['.x.x.x.x', 'x.x.x.x.', '........', '........', '........', '........', '.o.o.o.o', 'o.o.o.o.'] },
  { name: 'Jasmine', text: 'The full board. Keep your back row at home so he cannot crown.', depth: 2, slip: 0.3, keep: [4, 7] },
  { name: 'The Crowned Guest', text: 'You begin with a king. It moves and jumps backwards too: use it well.', depth: 3, slip: 0.2, keep: [4, 7],
    rows: ['.x.x.x.x', 'x.x.x.x.', '.x.x.x.x', '........', '...O....', 'o...o.o.', '.o.o.o.o', 'o.o.o.o.'] },
  { name: 'Pekoe Pours First', text: 'Pekoe makes the first move today. Watch for double jumps.', depth: 3, slip: 0.15, second: true, keep: [4, 7] },
  { name: 'Two Kettles', text: 'An endgame: your two kings and two men against his four men.', depth: 4, slip: 0.1, keep: [2, 4],
    rows: ['.x...x..', '........', '...x.x..', '........', '........', '..O.O...', '.......o', 'o.......'] },
  { name: 'Oolong', text: 'The full board, and Pekoe now looks five moves ahead.', depth: 5, slip: 0.08, keep: [2, 4] },
  { name: 'Short-handed', text: 'You are one piece down. Trade carefully and aim for a crown.', depth: 4, slip: 0.08, keep: [2, 4],
    rows: ['.x.x.x.x', 'x.x.x.x.', '.x.x.x.x', '........', '........', 'o.o.o.o.', '.o.o.o.o', '..o.o.o.'] },
  { name: 'Smoked Leaf', text: 'Pekoe rarely slips now. Plan your jumps two at a time.', depth: 6, slip: 0.03, keep: [2, 4] },
  { name: 'Master’s Pot', text: 'Pekoe at his very best: seven moves ahead, and no mistakes.', depth: 7, slip: 0, keep: [1, 3] },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', two: true, depth: 0, slip: 0, keep: [1, 1] } };
const starRules = (l) => ['Win the game', `Win with ${l.keep[0]} or more pieces left`, `Win with ${l.keep[1]} or more pieces left, without undo or hint`];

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
   Rules (English draughts). The board is 64 squares, row by row:
     0 empty · 1 your man · 2 your king · -1 Pekoe’s man · -2 Pekoe’s king
   You move up the board. side is 1 (you) or -1 (Pekoe).
   A move is { path: [start, landing, …], caps: [captured squares] }.
   --------------------------------------------------------- */
const OPENING = ['.x.x.x.x', 'x.x.x.x.', '.x.x.x.x', '........', '........', 'o.o.o.o.', '.o.o.o.o', 'o.o.o.o.'];
const PIECES = { '.': 0, o: 1, O: 2, x: -1, X: -2 };
const parseBoard = (rows) => rows.join('').split('').map((ch) => PIECES[ch]);
const DARK = [];
for (let i = 0; i < 64; i++) if (((i >> 3) + (i & 7)) % 2 === 1) DARK.push(i);

/** For every square, the [next, beyond] pairs in each diagonal direction. */
const RAYS = [];
for (let i = 0; i < 64; i++) {
  RAYS.push([[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([dr, dc]) => {
    const step = (k) => {
      const r = (i >> 3) + dr * k;
      const c = (i & 7) + dc * k;
      return r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1;
    };
    return [step(1), step(2)];
  }));
}
// Directions 0 and 1 go up the board, 2 and 3 go down
const directions = (piece) => (piece === 1 ? [0, 1] : piece === -1 ? [2, 3] : [0, 1, 2, 3]);
const crownRow = (side) => (side === 1 ? 0 : 7);

/** All the ways to go on jumping from a square. */
function jumpsFrom(board, piece, at, path, caps, list) {
  let found = false;
  for (const d of directions(piece)) {
    const [over, land] = RAYS[at][d];
    if (land < 0 || board[land] !== 0 || board[over] * piece >= 0 || caps.includes(over)) continue;
    found = true;
    path.push(land);
    caps.push(over);
    // A man that reaches the far row is crowned, and the turn ends there
    if (Math.abs(piece) === 1 && (land >> 3) === crownRow(Math.sign(piece))) list.push({ path: path.slice(), caps: caps.slice() });
    else jumpsFrom(board, piece, land, path, caps, list);
    path.pop();
    caps.pop();
  }
  if (!found && caps.length) list.push({ path: path.slice(), caps: caps.slice() });
}

/** Every legal move for a side. Jumps are compulsory. */
function legalMoves(board, side) {
  const jumps = [];
  for (const i of DARK) {
    const piece = board[i];
    if (piece * side <= 0) continue;
    board[i] = 0;                       // the jumping piece has left its square
    jumpsFrom(board, piece, i, [i], [], jumps);
    board[i] = piece;
  }
  if (jumps.length) return jumps;
  const list = [];
  for (const i of DARK) {
    const piece = board[i];
    if (piece * side <= 0) continue;
    for (const d of directions(piece)) {
      const to = RAYS[i][d][0];
      if (to >= 0 && board[to] === 0) list.push({ path: [i, to], caps: [] });
    }
  }
  return list;
}

/** The board after a move, as a new array. */
function playMove(board, move) {
  const next = board.slice();
  const from = move.path[0];
  const to = move.path[move.path.length - 1];
  let piece = next[from];
  next[from] = 0;
  for (const c of move.caps) next[c] = 0;
  if (Math.abs(piece) === 1 && (to >> 3) === crownRow(Math.sign(piece))) piece *= 2;
  next[to] = piece;
  return next;
}

const countPieces = (board, side) => board.reduce((n, p) => n + (p * side > 0 ? 1 : 0), 0);

/* ---------------------------------------------------------
   Computer player: negamax with alpha-beta pruning
   --------------------------------------------------------- */
/** How good the board looks for `side`. */
function evaluate(board, side) {
  let score = 0;
  const mine = [];
  const theirs = [];
  let material = 0;
  for (const i of DARK) {
    const p = board[i];
    if (!p) continue;
    const who = Math.sign(p);
    const r = i >> 3;
    const c = i & 7;
    let v;
    if (Math.abs(p) === 2) v = 165 + (r > 1 && r < 6 && c > 0 && c < 7 ? 8 : 0);
    else {
      const advance = who === 1 ? 7 - r : r;
      v = 100 + advance * 3 + (advance === 0 ? 9 : 0) + (c > 1 && c < 6 ? 3 : 0);
    }
    score += v * who;
    material += who;
    (who === side ? mine : theirs).push(i);
  }
  score *= side;
  const total = mine.length + theirs.length;
  // When ahead, trade pieces; in the endgame, kings must go after the enemy
  score += Math.sign(material * side) * (24 - total) * 4;
  if (total <= 10 && material !== 0) {
    const hunters = material * side > 0 ? mine : theirs;
    const prey = material * side > 0 ? theirs : mine;
    let distance = 0;
    for (const h of hunters) {
      if (Math.abs(board[h]) !== 2) continue;
      for (const p of prey) distance += Math.max(Math.abs((h >> 3) - (p >> 3)), Math.abs((h & 7) - (p & 7)));
    }
    score -= Math.sign(material * side) * distance * 3;
  }
  return score;
}

function search(board, side, depth, alpha, beta) {
  const moves = legalMoves(board, side);
  if (!moves.length) return -10000 - depth;                 // no move: lost, sooner is worse
  // Never stop in the middle of an exchange
  if (depth <= 0 && (!moves[0].caps.length || depth < -8)) return evaluate(board, side);
  for (const move of moves) {
    const value = -search(playMove(board, move), -side, depth - 1, -beta, -alpha);
    if (value > alpha) alpha = value;
    if (alpha >= beta) break;
  }
  return alpha;
}

/** The best move; equal moves are chosen between at random. */
function bestMove(board, side, depth) {
  let best = null;
  let bestValue = -Infinity;
  let equal = 0;
  for (const move of legalMoves(board, side)) {
    const value = -search(playMove(board, move), -side, depth - 1, -Infinity, -bestValue + 1);
    if (value > bestValue) { best = move; bestValue = value; equal = 1; }
    else if (value === bestValue && random() < 1 / ++equal) best = move;
  }
  return best;
}

function chooseMove(board, side, level) {
  const moves = legalMoves(board, side);
  if (moves.length === 1) return moves[0];
  if (random() < level.slip) return pick(moves);
  return bestMove(board, side, level.depth);
}

/* ---------------------------------------------------------
   Turns. S holds everything about the game being played.
   S.anim is the move being shown; the board changes when it ends.
   --------------------------------------------------------- */
let S = null;
const HOP_TIME = 0.24;
const QUIET_LIMIT = 80;      // moves (both sides) without a jump or a man moving = draw

function setupLevel(level) {
  S = {
    level, board: parseBoard(level.rows || OPENING), turn: level.second ? -1 : 1,
    selected: -1, steps: [], anim: null, think: 0.7, quiet: 0, history: [], undos: 0, hints: 0,
    hint: null, cursor: 40, keyboard: false,
    message: level.second ? 'Pekoe pours first…' : 'Your move: tap a cup',
  };
}

const isHuman = () => S.turn === 1 || S.level.two;
const nameOf = (side) => (S.level.two ? (side === 1 ? 'Red' : 'Green') : side === 1 ? 'You' : 'Pekoe');

/** Starts showing a move that is already known to be legal. */
function startMove(move) {
  if (isHuman()) S.history.push({ board: S.board.slice(), turn: S.turn, quiet: S.quiet });
  S.anim = { move, piece: S.board[move.path[0]], hop: 0, t: 0 };
  S.selected = -1;
  S.steps = [];
  S.hint = null;
}

/** The moves that match the squares chosen so far. */
function matching(steps) {
  return legalMoves(S.board, S.turn).filter((m) => steps.every((sq, i) => m.path[i] === sq));
}

/** A click or Space on a square: pick a piece, then where it lands (hop by hop). */
function choose(sq) {
  if (S.anim || !isHuman()) return false;
  if (S.selected >= 0) {
    const sofar = [S.selected, ...S.steps];
    const list = matching(sofar);
    const k = sofar.length;
    let next = list.filter((m) => m.path[k] === sq);
    // Tapping the far end of a multi-jump works too, when only one route leads there
    const ends = list.filter((m) => m.path[m.path.length - 1] === sq);
    if (!next.length && ends.length === 1) next = ends;
    if (next.length) {
      if (next[0].path[next[0].path.length - 1] === sq && (next.length === 1 || next[0].path.length === k + 1)) { startMove(next[0]); return true; }
      S.steps.push(sq);
      S.message = 'Keep jumping!';
      sound.click();
      return true;
    }
  }
  if (S.board[sq] * S.turn > 0) {
    if (matching([sq]).length) {
      S.selected = sq;
      S.steps = [];
      S.hint = null;
      S.message = 'Now tap a dot';
      sound.click();
      return true;
    }
    const jump = legalMoves(S.board, S.turn).some((m) => m.caps.length);
    S.message = jump ? 'You must jump!' : 'That cup cannot move';
    sound.tone(160, 0.12, 'square', 0.08);
  }
  S.selected = -1;
  S.steps = [];
  return false;
}

function updateGame(dt) {
  const a = S.anim;
  if (a) {
    a.t += dt;
    if (a.t < HOP_TIME) return;
    a.t = 0;
    const taken = a.move.caps[a.hop];
    if (taken !== undefined) {
      const p = squareCenter(taken);
      burst(p.x, p.y, a.piece > 0 ? '#8fc7a3' : '#e57b62', 12);
      sound.noise(0.12, 0.3, 2400);
    } else sound.tone(240, 0.07, 'triangle', 0.25, 180);
    a.hop++;
    if (a.hop >= a.move.path.length - 1) finishMove();
    return;
  }
  if (!isHuman()) {
    S.think -= dt;
    if (S.think <= 0) startMove(chooseMove(S.board, -1, S.level));
  }
}

function finishMove() {
  const { move, piece } = S.anim;
  S.anim = null;
  S.board = playMove(S.board, move);
  const end = move.path[move.path.length - 1];
  if (S.board[end] !== piece) {
    const p = squareCenter(end);
    floatText('Crowned!', p.x, p.y - 30, '#ffe08a');
    sound.tone(523, 0.3, 'triangle', 0.2, 1047);
  }
  S.quiet = move.caps.length || Math.abs(piece) === 1 ? 0 : S.quiet + 1;
  S.turn = -S.turn;
  S.think = 0.6;
  S.cursor = end;
  const replies = legalMoves(S.board, S.turn);
  if (!replies.length) { finishGame(-S.turn); return; }
  if (S.quiet >= QUIET_LIMIT) { finishGame(0); return; }
  const jump = replies[0].caps.length ? ' You must jump!' : '';
  if (S.level.two) S.message = `${nameOf(S.turn)} to move.${jump}`;
  else S.message = S.turn === 1 ? 'Your move.' + jump : 'Pekoe is thinking…';
}

function starsFor(winner, left, level, helped) {
  if (winner !== 1) return 0;
  if (left >= level.keep[1] && !helped) return 3;
  return left >= level.keep[0] ? 2 : 1;
}

/** winner: 1 you, -1 Pekoe, 0 a draw. */
function finishGame(winner) {
  const mine = countPieces(S.board, 1);
  const theirs = countPieces(S.board, -1);
  const reason = `${nameOf(1)} ${mine} : ${theirs} ${nameOf(-1)}`;
  if (S.level.two) {
    endLevel({ stars: 1, score: mine, title: winner ? nameOf(winner) + ' wins!' : 'A draw!', reason });
    return;
  }
  endLevel({
    stars: starsFor(winner, mine, S.level, S.undos + S.hints > 0),
    score: winner === 1 ? 500 + mine * 100 : mine * 10,
    title: winner === 1 ? 'You win!' : winner === 0 ? 'A draw!' : 'Pekoe wins!', reason,
  });
}

/** Takes back your last move (and Pekoe’s answer). */
function undo() {
  if (S.anim || !isHuman() || !S.history.length) return false;
  const last = S.history.pop();
  S.board = last.board;
  S.turn = last.turn;
  S.quiet = last.quiet;
  S.selected = -1;
  S.steps = [];
  S.hint = null;
  S.undos++;
  S.message = 'Move taken back';
  sound.tone(300, 0.1, 'sine', 0.15, 220);
  return true;
}

function showHint() {
  if (S.anim || !isHuman()) return;
  S.hint = bestMove(S.board, S.turn, 7);
  S.selected = -1;
  S.steps = [];
  S.hints++;
  S.message = 'Hint: follow the glowing squares';
}

const hudValues = () => [[nameOf(1), countPieces(S.board, 1)], [nameOf(-1), countPieces(S.board, -1)], ['Turn', nameOf(S.turn)]];

/* ---------- Controls ---------- */
const CELL = 80;
const BOARD_X = 40;
const BOARD_Y = 40;
const squareCenter = (i) => ({ x: BOARD_X + (i & 7) * CELL + CELL / 2, y: BOARD_Y + (i >> 3) * CELL + CELL / 2 });
const BUTTONS = { undo: { x: 462, y: 714, w: 112, h: 46 }, hint: { x: 586, y: 714, w: 112, h: 46 } };
const within = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

function onKey(key) {
  if (key === 'z' || key === 'u' || key === 'Backspace') { undo(); return true; }
  if (key === 'h') { showHint(); return true; }
  return false;
}

function onPress(action) {
  S.keyboard = true;
  if (action === 'fire') { choose(S.cursor); return; }
  let r = S.cursor >> 3;
  let c = S.cursor & 7;
  if (action === 'left') c = (c + 7) % 8;
  else if (action === 'right') c = (c + 1) % 8;
  else if (action === 'up') r = (r + 7) % 8;
  else if (action === 'down') r = (r + 1) % 8;
  S.cursor = r * 8 + c;
}

function onPointer(type, x, y) {
  if (type !== 'down') return;
  S.keyboard = false;
  if (within(BUTTONS.undo, x, y)) { undo(); return; }
  if (within(BUTTONS.hint, x, y)) { showHint(); return; }
  const c = Math.floor((x - BOARD_X) / CELL);
  const r = Math.floor((y - BOARD_Y) / CELL);
  if (c >= 0 && c < 8 && r >= 0 && r < 8) choose(r * 8 + c);
}

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
/** A piece is a teacup lid seen from above: cinnabar for you, jade for Pekoe. */
function drawPiece(c, piece, x, y, lift = 0) {
  const red = piece > 0;
  c.fillStyle = 'rgba(0,0,0,.35)';
  circle(c, x + 2, y + 5 + lift * 0.3, 31); c.fill();
  y -= lift;
  c.fillStyle = red ? '#7e2318' : '#1f5a47';
  circle(c, x, y + 3, 31); c.fill();
  c.fillStyle = red ? '#c0402d' : '#55a582';
  circle(c, x, y - 1, 31); c.fill();
  c.strokeStyle = red ? '#f3c7a5' : '#e4f4e4';
  c.lineWidth = 2;
  circle(c, x, y - 1, 23); c.stroke();
  if (Math.abs(piece) === 2) {
    // A golden lotus marks a king
    c.fillStyle = '#ffd35c';
    for (const [dx, tip] of [[-15, -6], [-8, -13], [0, -17], [8, -13], [15, -6]]) {
      c.beginPath();
      c.moveTo(x, y + 9);
      c.quadraticCurveTo(x + dx - 7, y + tip + 9, x + dx, y + tip - 1);
      c.quadraticCurveTo(x + dx + 7, y + tip + 9, x, y + 9);
      c.fill();
    }
  } else {
    // A tea leaf on the lid
    c.fillStyle = red ? '#f3c7a5' : '#e4f4e4';
    c.beginPath();
    c.moveTo(x - 11, y + 9);
    c.quadraticCurveTo(x - 10, y - 13, x + 11, y - 11);
    c.quadraticCurveTo(x + 10, y + 10, x - 11, y + 9);
    c.fill();
    c.strokeStyle = red ? '#c0402d' : '#55a582';
    c.beginPath(); c.moveTo(x - 10, y + 8); c.lineTo(x + 7, y - 7); c.stroke();
  }
}

/** Master Pekoe: a round cat behind a steaming pot. */
function drawPekoe(c, time, x, y) {
  const blink = !reduceMotion && time % 4 < 0.12;
  c.fillStyle = '#e8b56b';
  circle(c, x, y, 27); c.fill();
  for (const side of [-1, 1]) {
    c.beginPath(); c.moveTo(x + side * 25, y - 8); c.lineTo(x + side * 22, y - 34); c.lineTo(x + side * 7, y - 24); c.fill();
  }
  c.strokeStyle = '#3a2414';
  c.fillStyle = '#3a2414';
  c.lineWidth = 2;
  for (const side of [-1, 1]) {
    if (blink) { c.beginPath(); c.moveTo(x + side * 6, y - 5); c.lineTo(x + side * 14, y - 5); c.stroke(); }
    else { circle(c, x + side * 10, y - 5, 3.2); c.fill(); }
    for (const dy of [3, 9]) { c.beginPath(); c.moveTo(x + side * 9, y + 6); c.lineTo(x + side * 34, y + dy); c.stroke(); }
  }
  circle(c, x, y + 4, 3); c.fill();
}

function drawSteam(c, time, x, y) {
  c.strokeStyle = 'rgba(255,255,255,.5)';
  c.lineWidth = 3;
  for (let k = 0; k < 3; k++) {
    const sway = reduceMotion ? 0 : Math.sin(time * 1.6 + k * 2) * 5;
    c.beginPath();
    c.moveTo(x + k * 13, y);
    c.bezierCurveTo(x + k * 13 - 8 + sway, y - 12, x + k * 13 + 8 - sway, y - 22, x + k * 13 + sway, y - 34);
    c.stroke();
  }
}

function drawGame(c, time) {
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#31594a'); bg.addColorStop(1, '#173027');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#4a2418';
  roundRect(c, BOARD_X - 22, BOARD_Y - 22, CELL * 8 + 44, CELL * 8 + 44, 26); c.fill();
  c.strokeStyle = '#d9a95a';
  c.lineWidth = 2;
  roundRect(c, BOARD_X - 9, BOARD_Y - 9, CELL * 8 + 18, CELL * 8 + 18, 6); c.stroke();

  for (let i = 0; i < 64; i++) {
    const dark = ((i >> 3) + (i & 7)) % 2 === 1;
    const x = BOARD_X + (i & 7) * CELL;
    const y = BOARD_Y + (i >> 3) * CELL;
    c.fillStyle = dark ? '#8a5633' : '#eedfba';
    c.fillRect(x, y, CELL, CELL);
    c.strokeStyle = dark ? 'rgba(0,0,0,.13)' : 'rgba(150,110,60,.18)';
    c.lineWidth = 1;
    for (let k = 14; k < CELL; k += 22) { c.beginPath(); c.moveTo(x, y + k + (i % 5)); c.lineTo(x + CELL, y + k - (i % 3)); c.stroke(); }
  }
  const mark = (i, color) => { c.fillStyle = color; c.fillRect(BOARD_X + (i & 7) * CELL, BOARD_Y + (i >> 3) * CELL, CELL, CELL); };
  if (S.hint) for (const sq of S.hint.path) mark(sq, 'rgba(255,214,70,.55)');

  const playable = !S.anim && isHuman() && game.state === 'playing';
  const moves = playable ? legalMoves(S.board, S.turn) : [];
  const movable = new Set(moves.map((m) => m.path[0]));
  let dots = [];
  if (S.selected >= 0 && playable) {
    mark(S.selected, 'rgba(255,214,70,.45)');
    for (const sq of S.steps) mark(sq, 'rgba(255,214,70,.3)');
    const k = S.steps.length + 1;
    dots = matching([S.selected, ...S.steps]).map((m) => m.path[k]);
  }

  const a = S.anim;
  const hidden = a ? new Set(a.move.caps.slice(0, a.hop)) : new Set();
  for (const i of DARK) {
    if (!S.board[i] || hidden.has(i) || (a && i === a.move.path[0])) continue;
    const p = squareCenter(i);
    drawPiece(c, S.board[i], p.x, p.y, i === S.selected ? 6 : 0);
    if (movable.has(i) && i !== S.selected) {
      c.strokeStyle = '#ffd35c';
      c.lineWidth = 3;
      circle(c, p.x, p.y - 1, 35); c.stroke();
    }
  }
  for (const sq of dots) {
    const p = squareCenter(sq);
    c.fillStyle = 'rgba(255,236,160,.92)';
    circle(c, p.x, p.y, 13); c.fill();
  }
  if (a) {
    const from = squareCenter(a.move.path[a.hop]);
    const to = squareCenter(a.move.path[a.hop + 1]);
    const t = clamp(a.t / HOP_TIME, 0, 1);
    const arc = reduceMotion ? 0 : Math.sin(Math.PI * t) * (a.move.caps.length ? 34 : 8);
    drawPiece(c, a.piece, lerp(from.x, to.x, t), lerp(from.y, to.y, t), arc);
  }
  if (S.keyboard) {
    c.strokeStyle = '#fff';
    c.lineWidth = 4;
    c.strokeRect(BOARD_X + (S.cursor & 7) * CELL + 3, BOARD_Y + (S.cursor >> 3) * CELL + 3, CELL - 6, CELL - 6);
  }

  // The bottom shelf: Pekoe, the message and two buttons
  if (!S.level.two) drawPekoe(c, time, 56, 738);
  drawSteam(c, time, 92, 722);
  c.fillStyle = '#f4efe0';
  c.textAlign = 'center';
  c.font = '23px ' + INFO.font;
  c.fillText(S.message, 290, 744, 300);
  for (const [key, label] of [['undo', '↶ Undo'], ['hint', 'Hint']]) {
    const r = BUTTONS[key];
    c.fillStyle = '#d9a95a';
    roundRect(c, r.x, r.y, r.w, r.h, 12); c.fill();
    c.fillStyle = '#2c1a0e';
    c.font = 'bold 21px ' + INFO.font;
    c.fillText(label, r.x + r.w / 2, r.y + 31);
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
  const scale = Math.max(0.2, Math.min((window.innerWidth - 12) / W, (window.innerHeight - bars) / H, 1.4));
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
