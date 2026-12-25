/* =========================================================
   19 · MANCALA: game.js
   The ancient sowing game against Baba the tortoise.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → rules (pure functions)
             → computer player → turns → drawing → shared shell
   ========================================================= */
'use strict';

const W = 900;
const H = 480;
const INFO = { id: 'mancala', font: 'Georgia, serif' };

/* ---------------------------------------------------------
   Levels
   pits: pits per side · seeds: seeds in each pit at the start
   depth: how many moves Baba looks ahead · slip: chance of a random move
   margin: win by this many seeds for 2 and 3 stars
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Seeds', text: 'A tiny board. End a move in your own store and you go again!', pits: 4, seeds: 3, depth: 1, slip: 0.6, margin: [4, 8] },
  { name: 'Riverbank', text: 'Five pits each. End in an empty pit of yours to capture the seeds opposite.', pits: 5, seeds: 3, depth: 1, slip: 0.35, margin: [5, 10] },
  { name: 'Under the Acacia', text: 'The full board of six pits, with three seeds in each.', pits: 6, seeds: 3, depth: 2, slip: 0.3, margin: [5, 10] },
  { name: 'Market Day', text: 'The classic game: six pits, four seeds.', pits: 6, seeds: 4, depth: 2, slip: 0.2, margin: [6, 12] },
  { name: 'Baba Goes First', text: 'Baba makes the first move today. Watch out for captures.', pits: 6, seeds: 4, depth: 3, slip: 0.15, second: true, margin: [4, 10] },
  { name: 'Crowded Pots', text: 'A small board full of seeds. One scoop can go all the way round.', pits: 4, seeds: 5, depth: 4, slip: 0.1, margin: [4, 8] },
  { name: 'Harvest Moon', text: 'Five seeds in every pit, and Baba is wide awake.', pits: 6, seeds: 5, depth: 4, slip: 0.05, margin: [4, 10] },
  { name: 'Head Start', text: 'Baba begins with 4 seeds in his store. Catch up!', pits: 6, seeds: 4, depth: 4, slip: 0.05, bonus: 4, margin: [4, 8] },
  { name: 'Rainy Season', text: 'Six seeds in every pit: long scoops and big captures.', pits: 6, seeds: 6, depth: 5, slip: 0, margin: [4, 8] },
  { name: 'The Old Baobab', text: 'Baba plays his very best game, thinking seven moves ahead.', pits: 6, seeds: 4, depth: 7, slip: 0, margin: [3, 6] },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', pits: 6, seeds: 4, two: true, depth: 0, slip: 0, margin: [1, 1] } };
const starRules = (l) => ['Win the game', `Win by ${l.margin[0]} seeds or more`, `Win by ${l.margin[1]} seeds or more, without a hint`];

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
   Rules. The board is one array that runs round the table:
     0 … n-1      your pits
     n            your store
     n+1 … 2n     Baba's pits
     2n+1         Baba's store
   --------------------------------------------------------- */
const pitsOf = (board) => board.length / 2 - 1;
const storeOf = (n, player) => (player === 0 ? n : 2 * n + 1);
const ownsPit = (n, player, i) => (player === 0 ? i >= 0 && i < n : i > n && i <= 2 * n);

function newBoard(pits, seeds, bonus = 0) {
  const board = new Array(2 * pits + 2).fill(seeds);
  board[pits] = 0;
  board[2 * pits + 1] = bonus;
  return board;
}

function legalMoves(board, player) {
  const n = pitsOf(board);
  const list = [];
  for (let i = 0; i < n; i++) {
    const pit = player === 0 ? i : n + 1 + i;
    if (board[pit] > 0) list.push(pit);
  }
  return list;
}

/** Plays one move on a copy of the board. The original board is never changed. */
function playMove(board, player, pit) {
  const n = pitsOf(board);
  const next = board.slice();
  const skip = storeOf(n, 1 - player);     // you never sow into the other store
  const path = [];
  let hand = next[pit];
  next[pit] = 0;
  let at = pit;
  while (hand > 0) {
    at = (at + 1) % next.length;
    if (at === skip) continue;
    next[at]++;
    hand--;
    path.push(at);
  }
  // Capture: the last seed fell into an empty pit of your own, with seeds opposite
  const opposite = 2 * n - at;
  let captured = 0;
  if (ownsPit(n, player, at) && next[at] === 1 && next[opposite] > 0) {
    captured = next[opposite] + 1;
    next[storeOf(n, player)] += captured;
    next[at] = 0;
    next[opposite] = 0;
  }
  const again = at === storeOf(n, player);
  // When one side is empty the game ends and the other side keeps its own seeds
  const over = legalMoves(next, 0).length === 0 || legalMoves(next, 1).length === 0;
  if (over) {
    for (let i = 0; i < n; i++) {
      next[n] += next[i];
      next[i] = 0;
      next[2 * n + 1] += next[n + 1 + i];
      next[n + 1 + i] = 0;
    }
  }
  return { board: next, path, captured, again, over, last: at, opposite };
}

/* ---------------------------------------------------------
   Computer player: minimax with alpha-beta pruning.
   A positive value is good for you (player 0), negative is good for Baba.
   --------------------------------------------------------- */
function search(board, player, depth, alpha, beta) {
  const n = pitsOf(board);
  if (depth === 0) return board[n] - board[2 * n + 1];
  let best = player === 0 ? -Infinity : Infinity;
  for (const pit of legalMoves(board, player)) {
    const move = playMove(board, player, pit);
    const value = move.over
      ? (move.board[n] - move.board[2 * n + 1]) * 10        // a finished game counts for more than a guess
      : search(move.board, move.again ? player : 1 - player, depth - 1, alpha, beta);
    if (player === 0) { best = Math.max(best, value); alpha = Math.max(alpha, best); }
    else { best = Math.min(best, value); beta = Math.min(beta, best); }
    if (beta <= alpha) break;                               // the other player would never allow this
  }
  return best;
}

function bestMove(board, player, depth) {
  const n = pitsOf(board);
  let best = -1;
  let bestValue = 0;
  for (const pit of legalMoves(board, player)) {
    const move = playMove(board, player, pit);
    let value = move.over
      ? (move.board[n] - move.board[2 * n + 1]) * 10
      : search(move.board, move.again ? player : 1 - player, depth - 1, -Infinity, Infinity);
    if (player === 1) value = -value;
    if (best < 0 || value > bestValue) { best = pit; bestValue = value; }
  }
  return best;
}

function chooseMove(board, player, level) {
  if (random() < level.slip) return pick(legalMoves(board, player));
  return bestMove(board, player, level.depth);
}

/* ---------------------------------------------------------
   Turns. S holds everything about the game being played.
   S.shown is the board on screen; it follows the sowing animation.
   --------------------------------------------------------- */
let S = null;
const DROP_TIME = 0.17;

function setupLevel(level) {
  const board = newBoard(level.pits, level.seeds, level.bonus || 0);
  S = {
    level, n: level.pits, board, shown: board.slice(), turn: level.second ? 1 : 0,
    move: null, step: 0, timer: 0, think: 0.8, cursor: 0, hover: -1, hint: -1, hints: 0,
    message: level.second ? 'Baba starts' : 'Your turn: choose a pit',
  };
}

/** Starts sowing from a pit, if that is allowed right now. */
function sow(pit) {
  if (S.move || !legalMoves(S.board, S.turn).includes(pit)) return false;
  S.move = playMove(S.board, S.turn, pit);
  S.from = pit;
  S.step = 0;
  S.timer = DROP_TIME;
  S.hint = -1;
  S.shown[pit] = 0;
  sound.noise(0.08, 0.2, 1500);
  return true;
}

const isHuman = () => S.turn === 0 || S.level.two;
const nameOf = (player) => (S.level.two ? 'Player ' + (player + 1) : player === 0 ? 'You' : 'Baba');

function updateGame(dt) {
  if (S.move) {
    S.timer -= dt;
    if (S.timer > 0) return;
    if (S.step < S.move.path.length) {
      const pit = S.move.path[S.step++];
      S.shown[pit]++;
      S.timer = DROP_TIME;
      sound.tone(330 + S.step * 25, 0.07, 'triangle', 0.18);
      if (S.step === S.move.path.length) S.timer = 0.3;
      return;
    }
    finishMove();
    return;
  }
  if (!isHuman()) {
    S.think -= dt;
    if (S.think <= 0) sow(chooseMove(S.board, 1, S.level));
  }
}

function finishMove() {
  const { board, captured, again, over, last } = S.move;
  const who = nameOf(S.turn);
  S.board = board;
  S.shown = board.slice();
  S.move = null;
  S.think = 0.8;
  if (captured) {
    const p = pitPosition(last);
    burst(p.x, p.y, '#ffd98a', 16);
    floatText('+' + captured, p.x, p.y - 40, '#fff3c4');
    sound.tone(392, 0.25, 'triangle', 0.2, 784);
  }
  if (over) { finishGame(); return; }
  if (again) {
    S.message = who === 'You' ? 'In your store: go again!' : who + ' goes again';
    sound.tone(660, 0.18, 'triangle', 0.18, 880);
  } else {
    S.turn = 1 - S.turn;
    S.message = S.level.two ? nameOf(S.turn) + ': choose a pit' : S.turn === 0 ? 'Your turn: choose a pit' : 'Baba is thinking…';
    if (captured) S.message = `${who} captured ${captured}! ` + S.message;
    S.cursor = S.turn === 0 ? 0 : S.n + 1;
  }
}

function starsFor(diff, level, hints) {
  if (diff <= 0) return 0;
  if (diff >= level.margin[1] && hints === 0) return 3;
  return diff >= level.margin[0] ? 2 : 1;
}

function finishGame() {
  const mine = S.board[S.n];
  const theirs = S.board[2 * S.n + 1];
  const diff = mine - theirs;
  const reason = `${nameOf(0)} ${mine} : ${theirs} ${nameOf(1)}`;
  if (S.level.two) {
    endLevel({ stars: 1, score: mine, title: diff === 0 ? 'A draw!' : nameOf(diff > 0 ? 0 : 1) + ' wins!', reason });
    return;
  }
  endLevel({
    stars: starsFor(diff, S.level, S.hints), score: diff > 0 ? mine * 10 + diff * 20 : mine * 10,
    title: diff > 0 ? 'You win!' : diff === 0 ? 'A draw!' : 'Baba wins!', reason,
  });
}

function showHint() {
  if (S.move || !isHuman()) return;
  S.hint = bestMove(S.board, S.turn, 6);
  S.hints++;
  S.message = 'Hint: try the glowing pit';
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  const digit = Number(key);
  if (key !== ' ' && digit >= 1 && digit <= S.n && isHuman()) {
    sow(S.turn === 0 ? digit - 1 : S.n + digit);
    return true;
  }
  return false;
}

function onPress(action) {
  if (!isHuman()) return;
  const first = S.turn === 0 ? 0 : S.n + 1;
  if (action === 'fire') { sow(S.cursor); return; }
  // The far row runs right to left, so left and right swap there
  let step = action === 'right' ? 1 : action === 'left' ? -1 : 0;
  if (S.turn === 1) step = -step;
  S.cursor = first + (S.cursor - first + step + S.n) % S.n;
}

function onPointer(type, x, y) {
  S.hover = -1;
  for (let i = 0; i < S.board.length; i++) {
    const p = pitPosition(i);
    if (!p.store && Math.hypot(p.x - x, p.y - y) < p.r + 8) S.hover = i;
  }
  if (type === 'down' && S.hover >= 0 && isHuman()) sow(S.hover);
  if (type === 'down' && Math.hypot(x - W / 2, y - 442) < 200 && Math.abs(y - 442) < 24 && x > W / 2 + 90) showHint();
}

const hudValues = () => [[nameOf(0), S.shown[S.n]], [nameOf(1), S.shown[2 * S.n + 1]], ['Turn', nameOf(S.turn)]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function pitPosition(i) {
  const n = S.n;
  if (i === n) return { x: 805, y: 225, r: 48, store: true };
  if (i === 2 * n + 1) return { x: 95, y: 225, r: 48, store: true };
  const gap = 580 / n;
  const column = i < n ? i : 2 * n - i;
  return { x: 160 + gap * (column + 0.5), y: i < n ? 305 : 145, r: Math.min(46, gap / 2 - 5), store: false };
}

const SEED_COLORS = ['#e9503f', '#f2b134', '#3f9c8f', '#6b4fa0', '#f0ead6', '#2f6f9f'];

/** Seeds sit in a sunflower spiral, so any number of them looks natural. */
function drawSeeds(c, count, p) {
  const tall = p.store ? 1.7 : 1;
  const spread = Math.min(11, (p.r - 9) / Math.sqrt(Math.max(1, count)));
  for (let k = 0; k < count; k++) {
    const a = k * 2.399963;       // the golden angle
    const d = spread * Math.sqrt(k + 0.4);
    const x = p.x + Math.cos(a) * d;
    const y = p.y + Math.sin(a) * d * tall;
    c.fillStyle = 'rgba(0,0,0,.35)';
    circle(c, x + 1.5, y + 2.5, 8); c.fill();
    c.fillStyle = SEED_COLORS[(k * 7 + 3) % SEED_COLORS.length];
    circle(c, x, y, 8); c.fill();
    c.fillStyle = 'rgba(255,255,255,.5)';
    circle(c, x - 2.5, y - 2.5, 2.4); c.fill();
  }
}

function drawBaba(c, time, x, y) {
  const nod = reduceMotion ? 0 : Math.sin(time * 2) * 2;
  c.fillStyle = '#6d8a3a';
  circle(c, x + 34, y - 6 + nod, 12); c.fill();
  c.fillRect(x - 26, y + 6, 11, 11);
  c.fillRect(x + 12, y + 6, 11, 11);
  c.fillStyle = '#4e3a1c';
  c.beginPath(); c.arc(x, y + 8, 30, Math.PI, 0); c.fill();
  c.fillStyle = '#8a6a30';
  for (const dx of [-14, 0, 14]) { circle(c, x + dx, y - 6 + Math.abs(dx) / 3, 6); c.fill(); }
  c.fillStyle = '#1d1408';
  circle(c, x + 38, y - 9 + nod, 2); c.fill();
}

function drawGame(c, time) {
  const n = S.n;
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#f3b56b'); sky.addColorStop(0.5, '#c96a3a'); sky.addColorStop(1, '#5a2818');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffe2a6';
  circle(c, 690, 42, 26); c.fill();
  if (!S.level.two) drawBaba(c, time, 95, 44);

  // The board
  c.fillStyle = 'rgba(0,0,0,.35)';
  roundRect(c, 24, 80, W - 48, 300, 90); c.fill();
  const wood = c.createLinearGradient(0, 70, 0, 372);
  wood.addColorStop(0, '#a4632f'); wood.addColorStop(1, '#6d3a19');
  c.fillStyle = wood;
  roundRect(c, 24, 72, W - 48, 300, 90); c.fill();
  c.strokeStyle = 'rgba(60,28,10,.28)';
  c.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.moveTo(70, 96 + i * 32);
    c.bezierCurveTo(300, 82 + i * 34, 600, 112 + i * 30, W - 70, 94 + i * 32);
    c.stroke();
  }

  const legal = S.move || !isHuman() || game.state !== 'playing' ? [] : legalMoves(S.board, S.turn);
  c.textAlign = 'center';
  for (let i = 0; i < S.shown.length; i++) {
    const p = pitPosition(i);
    const target = S.hover >= 0 && ownsPit(n, S.turn, S.hover) ? S.hover : S.cursor;
    const chosen = legal.includes(i) && i === target;
    c.fillStyle = '#3f1f0c';
    if (p.store) roundRect(c, p.x - p.r, p.y - 105, p.r * 2, 210, 46); else circle(c, p.x, p.y, p.r);
    c.fill();
    c.lineWidth = chosen || i === S.hint ? 5 : 2.5;
    c.strokeStyle = i === S.hint ? '#fff27a' : chosen ? '#ffd27a' : legal.includes(i) ? 'rgba(255,210,122,.55)' : 'rgba(255,220,170,.2)';
    c.stroke();
    drawSeeds(c, S.shown[i], p);
    c.fillStyle = '#ffe9c4';
    c.font = 'bold 19px ' + INFO.font;
    const labelY = p.store ? p.y + 132 : i < n ? p.y + p.r + 18 : p.y - p.r - 8;
    c.fillText(S.shown[i], p.x, labelY);
  }

  // The hand that is sowing
  if (S.move) {
    const left = S.move.path.length - S.step;
    const p = pitPosition(S.step ? S.move.path[S.step - 1] : S.from);
    if (left > 0) drawSeeds(c, left, { x: p.x, y: p.y - 58, r: 26, store: false });
  }

  c.fillStyle = 'rgba(40,16,6,.6)';
  roundRect(c, W / 2 - 280, 418, 350, 46, 23); c.fill();
  c.fillStyle = '#ffeccb';
  c.font = '18px ' + INFO.font;
  c.fillText(S.message, W / 2 - 105, 447, 330);
  c.fillStyle = '#f2b134';
  roundRect(c, W / 2 + 95, 418, 130, 46, 23); c.fill();
  c.fillStyle = '#42230f';
  c.font = 'bold 18px ' + INFO.font;
  c.fillText('Hint (H)', W / 2 + 160, 447);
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
