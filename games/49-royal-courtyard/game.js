/* =========================================================
   49 · ROYAL COURTYARD: game.js
   Chess on the flagstones against the Castellan, or two
   players on one screen. Plain JavaScript and canvas.

   Sections: levels → helpers and sound → rules (pure functions)
             → computer player → turns of play → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 720;
const INFO = { id: 'royal-courtyard', font: 'Palatino, "Book Antiqua", Georgia, serif' };

/* ---------------------------------------------------------
   Levels. You play the light pieces and move first.
   depth: how far the Castellan looks · nodes: how long it may think
   slip: chance of a random move · noise: how unsure it is
   without: squares of dark pieces that start off the board
   par: win within this many moves for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'The Open Gate', text: 'The Castellan has lost his queen. Win by checkmate: attack the king so it cannot escape.', without: ['d8'], depth: 1, nodes: 3000, slip: 0.45, noise: 80, par: 50 },
  { name: 'Herb Garden', text: 'The Castellan plays without both rooks. Castle early to keep your own king safe.', without: ['a8', 'h8'], depth: 1, nodes: 3000, slip: 0.35, noise: 60, par: 55 },
  { name: 'Fountain Square', text: 'The Castellan is missing a rook. Do not leave pieces where they can be taken for free.', without: ['a8'], depth: 1, nodes: 4000, slip: 0.3, noise: 50, par: 55 },
  { name: 'The Stable Yard', text: 'He is one knight short, and now he looks a move further ahead.', without: ['b8'], depth: 2, nodes: 10000, slip: 0.25, noise: 40, par: 60 },
  { name: 'Even Ground', text: 'A full set on both sides. Fight for the four squares in the middle.', without: [], depth: 1, nodes: 8000, slip: 0.2, noise: 40, par: 60 },
  { name: 'Long Gallery', text: 'The Castellan watches your replies before he moves.', without: [], depth: 2, nodes: 15000, slip: 0.14, noise: 30, par: 60 },
  { name: 'Bell Tower', text: 'Fewer slips from him now. Look for forks: one piece attacking two.', without: [], depth: 2, nodes: 20000, slip: 0.07, noise: 24, par: 60 },
  { name: 'The Armoury', text: 'He thinks three moves ahead and rarely forgets a piece.', without: [], depth: 3, nodes: 25000, slip: 0.05, noise: 20, par: 65 },
  { name: 'Great Hall', text: 'No more careless slips. Every mistake of yours will be noticed.', without: [], depth: 3, nodes: 40000, slip: 0, noise: 14, par: 70 },
  { name: 'The Throne', text: 'The Castellan at his very best. Take your time.', without: [], depth: 4, nodes: 60000, slip: 0, noise: 6, par: 80 },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', two: true, without: [], depth: 0, nodes: 0, slip: 0, noise: 0, par: 0 } };
const starRules = (l) => ['Checkmate the Castellan', 'Win without hints or take-backs', `Also win within ${l.par} moves`];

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
   Rules. The board is 64 squares, 0 = a8 … 63 = h1.
   Light pieces are positive, dark pieces negative.
   turn: 1 light, -1 dark · castle: bits K Q k q
   --------------------------------------------------------- */
const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const LETTERS = 'pnbrqk';
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const squareName = (i) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
const squareIndex = (name) => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]);

function fromFen(fen) {
  const [rows, turn, castle = '-', ep = '-', half = '0', full = '1'] = fen.split(' ');
  const b = new Array(64).fill(0);
  let i = 0;
  for (const ch of rows) {
    if (ch === '/') continue;
    if (ch >= '1' && ch <= '8') { i += Number(ch); continue; }
    const kind = LETTERS.indexOf(ch.toLowerCase()) + 1;
    b[i++] = ch === ch.toLowerCase() ? -kind : kind;
  }
  let bits = 0;
  'KQkq'.split('').forEach((c, k) => { if (castle.includes(c)) bits |= 1 << k; });
  return {
    b, turn: turn === 'w' ? 1 : -1, castle: bits, ep: ep === '-' ? -1 : squareIndex(ep),
    half: Number(half), full: Number(full), kw: b.indexOf(KING), kb: b.indexOf(-KING),
  };
}

// For every square: where knights and kings can go, and the squares along each of the 8 rays
const KNIGHT_TO = [], KING_TO = [], RAYS = [];
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];   // 4 straight, then 4 diagonal
for (let i = 0; i < 64; i++) {
  const r = Math.floor(i / 8), c = i % 8;
  const inside = (y, x) => y >= 0 && y < 8 && x >= 0 && x < 8;
  KNIGHT_TO.push([[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
    .filter(([y, x]) => inside(r + y, c + x)).map(([y, x]) => i + y * 8 + x));
  KING_TO.push(DIRS.filter(([y, x]) => inside(r + y, c + x)).map(([y, x]) => i + y * 8 + x));
  RAYS.push(DIRS.map(([y, x]) => {
    const ray = [];
    for (let k = 1; inside(r + y * k, c + x * k); k++) ray.push(i + (y * 8 + x) * k);
    return ray;
  }));
}

/** Is square `sq` attacked by the side `by`? */
function attacked(pos, sq, by) {
  const b = pos.b;
  const c = sq % 8;
  const back = sq + 8 * by;                       // where an attacking pawn would stand
  if (back >= 0 && back < 64) {
    if (c > 0 && b[back - 1] === by * PAWN) return true;
    if (c < 7 && b[back + 1] === by * PAWN) return true;
  }
  for (const to of KNIGHT_TO[sq]) if (b[to] === by * KNIGHT) return true;
  for (const to of KING_TO[sq]) if (b[to] === by * KING) return true;
  for (let d = 0; d < 8; d++) {
    for (const to of RAYS[sq][d]) {
      const p = b[to] * by;
      if (b[to] === 0) continue;
      if (p === QUEEN || p === (d < 4 ? ROOK : BISHOP)) return true;
      break;
    }
  }
  return false;
}

const inCheck = (pos, side = pos.turn) => attacked(pos, side === 1 ? pos.kw : pos.kb, -side);

/** Every move by the rules of movement; some may leave the own king in check. */
function pseudoMoves(pos, capturesOnly = false) {
  const { b, turn } = pos;
  const list = [];
  const add = (from, to, flag) => list.push({ from, to, promo: 0, flag });
  for (let from = 0; from < 64; from++) {
    const piece = b[from] * turn;
    if (piece <= 0) continue;
    if (piece === PAWN) {
      const step = -8 * turn;
      const r = Math.floor(from / 8), c = from % 8;
      const last = r === (turn === 1 ? 1 : 6);
      const push = (to, flag) => {
        if (last) for (const promo of [QUEEN, KNIGHT, ROOK, BISHOP]) list.push({ from, to, promo, flag });
        else add(from, to, flag);
      };
      const one = from + step;
      if (b[one] === 0 && (!capturesOnly || last)) {
        push(one);
        if (r === (turn === 1 ? 6 : 1) && b[one + step] === 0) add(from, one + step, 'double');
      }
      for (const dc of [-1, 1]) {
        if (c + dc < 0 || c + dc > 7) continue;
        const to = one + dc;
        if (b[to] * turn < 0) push(to);
        else if (to === pos.ep) add(from, to, 'ep');
      }
    } else if (piece === KNIGHT || piece === KING) {
      for (const to of (piece === KNIGHT ? KNIGHT_TO : KING_TO)[from]) {
        if (b[to] * turn < 0 || (b[to] === 0 && !capturesOnly)) add(from, to);
      }
    } else {
      const first = piece === BISHOP ? 4 : 0, end = piece === ROOK ? 4 : 8;
      for (let d = first; d < end; d++) {
        for (const to of RAYS[from][d]) {
          if (b[to] === 0) { if (!capturesOnly) add(from, to); continue; }
          if (b[to] * turn < 0) add(from, to);
          break;
        }
      }
    }
  }
  if (!capturesOnly) {
    // Castling: king and rook unmoved, the way clear, and the king never passes through check
    const home = turn === 1 ? 60 : 4;
    const shift = turn === 1 ? 0 : 2;
    if (b[home] === turn * KING && !attacked(pos, home, -turn)) {
      if (pos.castle & (1 << shift) && b[home + 3] === turn * ROOK && !b[home + 1] && !b[home + 2]
        && !attacked(pos, home + 1, -turn) && !attacked(pos, home + 2, -turn)) add(home, home + 2, 'ck');
      if (pos.castle & (2 << shift) && b[home - 4] === turn * ROOK && !b[home - 1] && !b[home - 2] && !b[home - 3]
        && !attacked(pos, home - 1, -turn) && !attacked(pos, home - 2, -turn)) add(home, home - 2, 'cq');
    }
  }
  return list;
}

// Which castling rights survive when a piece leaves or lands on a square
const KEEP = new Array(64).fill(15);
KEEP[60] = 12; KEEP[63] = 14; KEEP[56] = 13; KEEP[4] = 3; KEEP[7] = 11; KEEP[0] = 7;

/** Plays a move on the position and returns what is needed to take it back. */
function makeMove(pos, m) {
  const { b, turn } = pos;
  const piece = b[m.from];
  const undo = { piece, taken: b[m.to], castle: pos.castle, ep: pos.ep, half: pos.half };
  b[m.to] = m.promo ? turn * m.promo : piece;
  b[m.from] = 0;
  pos.half = Math.abs(piece) === PAWN || undo.taken ? 0 : pos.half + 1;
  pos.ep = -1;
  if (m.flag === 'ep') { undo.taken = b[m.to + 8 * turn]; b[m.to + 8 * turn] = 0; }
  if (m.flag === 'ck') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = 0; }
  if (m.flag === 'cq') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = 0; }
  if (m.flag === 'double') {
    // Only remember the square when an enemy pawn stands ready to use it
    const c = m.to % 8;
    if ((c > 0 && b[m.to - 1] === -turn * PAWN) || (c < 7 && b[m.to + 1] === -turn * PAWN)) pos.ep = (m.from + m.to) / 2;
  }
  if (piece === KING) pos.kw = m.to;
  if (piece === -KING) pos.kb = m.to;
  pos.castle &= KEEP[m.from] & KEEP[m.to];
  if (turn === -1) pos.full++;
  pos.turn = -turn;
  return undo;
}

function unmakeMove(pos, m, undo) {
  const b = pos.b;
  const turn = -pos.turn;
  pos.turn = turn;
  b[m.from] = undo.piece;
  b[m.to] = m.flag === 'ep' ? 0 : undo.taken;
  if (m.flag === 'ep') b[m.to + 8 * turn] = undo.taken;
  if (m.flag === 'ck') { b[m.to + 1] = b[m.to - 1]; b[m.to - 1] = 0; }
  if (m.flag === 'cq') { b[m.to - 2] = b[m.to + 1]; b[m.to + 1] = 0; }
  if (undo.piece === KING) pos.kw = m.from;
  if (undo.piece === -KING) pos.kb = m.from;
  pos.castle = undo.castle;
  pos.ep = undo.ep;
  pos.half = undo.half;
  if (turn === -1) pos.full--;
}

function legalMoves(pos) {
  const side = pos.turn;
  return pseudoMoves(pos).filter((m) => {
    const undo = makeMove(pos, m);
    const fine = !inCheck(pos, side);
    unmakeMove(pos, m, undo);
    return fine;
  });
}

/** Counts every line of play `depth` moves long. The tests compare it with published numbers. */
function perft(pos, depth) {
  const side = pos.turn;
  let n = 0;
  for (const m of pseudoMoves(pos)) {
    const undo = makeMove(pos, m);
    if (!inCheck(pos, side)) n += depth === 1 ? 1 : perft(pos, depth - 1);
    unmakeMove(pos, m, undo);
  }
  return n;
}

const positionKey = (pos) => pos.b.join(',') + ' ' + pos.turn + ' ' + pos.castle + ' ' + pos.ep;

/** Neither side can ever give mate: bare kings, one minor piece, or only same-coloured bishops. */
function deadPosition(pos) {
  const minors = [];
  for (let i = 0; i < 64; i++) {
    const p = Math.abs(pos.b[i]);
    if (p === PAWN || p === ROOK || p === QUEEN) return false;
    if (p === KNIGHT || p === BISHOP) minors.push({ p, shade: (Math.floor(i / 8) + i % 8) % 2 });
  }
  return minors.length <= 1 || minors.every((m) => m.p === BISHOP && m.shade === minors[0].shade);
}

/** null while the game goes on, else 'mate', 'stalemate', 'repetition', 'fifty' or 'material'. */
function outcome(pos, keys = []) {
  if (legalMoves(pos).length === 0) return inCheck(pos) ? 'mate' : 'stalemate';
  if (deadPosition(pos)) return 'material';
  if (pos.half >= 100) return 'fifty';
  const now = positionKey(pos);
  if (keys.filter((k) => k === now).length >= 3) return 'repetition';
  return null;
}

/* ---------------------------------------------------------
   Computer player: alpha-beta search that keeps looking at
   captures until the board is quiet
   --------------------------------------------------------- */
const VALUE = [0, 100, 320, 330, 500, 900, 0];
const MATE = 100000;

/** How good the position is for the side to move, in hundredths of a pawn. */
function evaluate(pos) {
  const b = pos.b;
  let score = 0, heavy = 0, whiteMaterial = 0, blackMaterial = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p) continue;
    const kind = Math.abs(p);
    if (kind !== PAWN) heavy += VALUE[kind];
    if (p > 0) whiteMaterial += VALUE[kind]; else blackMaterial += VALUE[kind];
  }
  const ending = heavy <= 2600;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p) continue;
    const kind = Math.abs(p);
    const r = Math.floor(i / 8), c = i % 8;
    const rank = p > 0 ? 7 - r : r;              // 0 = own back row
    const centre = 6 - Math.abs(r - 3.5) - Math.abs(c - 3.5);   // 0 in a corner … 5 in the middle
    let v = VALUE[kind];
    if (kind === PAWN) v += rank * (ending ? 14 : 4) + (c > 1 && c < 6 ? rank * 4 : 0);
    else if (kind === KNIGHT) v += centre * 9 - 20;
    else if (kind === BISHOP) v += centre * 5 - (rank === 0 ? 15 : 0);
    else if (kind === ROOK) v += rank === 6 ? 20 : 0;
    else if (kind === QUEEN) v += centre * 2;
    else v += ending ? centre * 8 : -rank * 18 + (c === 1 || c === 6 ? 25 : c === 2 ? 12 : 0);
    score += p > 0 ? v : -v;
  }
  // Far ahead in an ending: drive the losing king to the edge and bring your own close
  if (ending && Math.abs(whiteMaterial - blackMaterial) >= 300) {
    const sign = whiteMaterial > blackMaterial ? 1 : -1;
    const strong = sign > 0 ? pos.kw : pos.kb;
    const weak = sign > 0 ? pos.kb : pos.kw;
    const edge = Math.abs(Math.floor(weak / 8) - 3.5) + Math.abs(weak % 8 - 3.5);
    const apart = Math.abs(Math.floor(weak / 8) - Math.floor(strong / 8)) + Math.abs(weak % 8 - strong % 8);
    score += sign * (edge * 20 + (14 - apart) * 8);
  }
  return score * pos.turn;
}

/** Likely good moves first, so alpha-beta can cut off sooner. */
function order(pos, moves, first) {
  const rank = (m) => (first && m.from === first.from && m.to === first.to && m.promo === first.promo ? 1e6 : 0)
    + (pos.b[m.to] ? 10 * VALUE[Math.abs(pos.b[m.to])] - VALUE[Math.abs(pos.b[m.from])] / 10 + 1000 : 0)
    + (m.promo ? VALUE[m.promo] : 0);
  return moves.map((m) => [rank(m), m]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

const budget = { nodes: 0, max: Infinity };

function quiet(pos, alpha, beta) {
  budget.nodes++;
  const stand = evaluate(pos);
  if (stand >= beta) return stand;
  let best = stand;
  alpha = Math.max(alpha, stand);
  const side = pos.turn;
  for (const m of order(pos, pseudoMoves(pos, true))) {
    const undo = makeMove(pos, m);
    let score = null;
    if (!inCheck(pos, side)) score = -quiet(pos, -beta, -alpha);
    unmakeMove(pos, m, undo);
    if (score === null) continue;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

function search(pos, depth, alpha, beta, ply) {
  if (pos.half >= 100) return 0;
  const side = pos.turn;
  const checked = inCheck(pos);
  if (checked && ply < 8) depth++;               // never stop looking in the middle of a check
  if (depth <= 0) return quiet(pos, alpha, beta);
  budget.nodes++;
  let best = -Infinity;
  for (const m of order(pos, pseudoMoves(pos))) {
    const undo = makeMove(pos, m);
    let score = null;
    if (!inCheck(pos, side)) score = -search(pos, depth - 1, -beta, -alpha, ply + 1);
    unmakeMove(pos, m, undo);
    if (score === null) continue;
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta || budget.nodes > budget.max) break;
  }
  if (best === -Infinity) return checked ? ply - MATE : 0;
  return best;
}

/**
 * Picks a move. Searches 1 move deep, then 2, and so on up to `depth`,
 * and stops early when the thinking budget is used up.
 */
function chooseMove(pos, { depth, nodes, slip = 0, noise = 0 }, keys = []) {
  let moves = order(pos, legalMoves(pos));
  if (!moves.length) return null;
  if (slip && random() < slip) return pick(moves);
  const doubt = moves.map(() => (noise ? (random() * 2 - 1) * noise : 0));
  const doubtOf = new Map(moves.map((m, i) => [m, doubt[i]]));
  let best = moves[0];
  budget.nodes = 0;
  for (let d = 1; d <= depth; d++) {
    budget.max = d === 1 ? Infinity : nodes;
    let top = -Infinity, found = null;
    for (const m of moves) {
      const undo = makeMove(pos, m);
      let score;
      if (keys.filter((k) => k === positionKey(pos)).length >= 2) score = 0;     // this would repeat: a draw
      else score = -search(pos, d - 1, -Infinity, -(top - doubtOf.get(m)), 1);
      unmakeMove(pos, m, undo);
      if (budget.nodes > budget.max) break;
      if (score + doubtOf.get(m) > top) { top = score + doubtOf.get(m); found = m; }
    }
    if (found && budget.nodes <= budget.max) {
      best = found;
      moves = [best, ...moves.filter((m) => m !== best)];
    } else break;
  }
  return best;
}

/* ---------------------------------------------------------
   Turns. S holds everything about the game being played.
   --------------------------------------------------------- */
let S = null;
const SLIDE = 0.2;
const BOARD = { x: 20, y: 60, size: 75 };
const BUTTONS = { hint: { x: 390, y: 668, w: 108, h: 44, label: 'Hint (H)' }, undo: { x: 508, y: 668, w: 112, h: 44, label: 'Undo (U)' } };

function setupLevel(level) {
  const pos = fromFen(START_FEN);
  for (const name of level.without) pos.b[squareIndex(name)] = 0;
  // Castling is only possible while the rook is there
  if (!pos.b[7]) pos.castle &= ~4;
  if (!pos.b[0]) pos.castle &= ~8;
  S = {
    level, pos, keys: [positionKey(pos)], history: [], legal: legalMoves(pos),
    picked: -1, cursor: 52, promo: null, slide: null, think: 0.4, hint: null, helped: false,
    taken: { 1: [], '-1': [] }, last: null, check: false,
    message: 'Your move',
  };
  if (level.two) S.message = 'Light to move';
}

const isHuman = () => S.pos.turn === 1 || S.level.two;
const sideName = (side) => (S.level.two ? (side === 1 ? 'Light' : 'Dark') : side === 1 ? 'You' : 'The Castellan');
const movesFrom = (sq) => S.legal.filter((m) => m.from === sq);

/** Plays a legal move on the board and checks whether the game is over. */
function playTurn(m) {
  const side = S.pos.turn;
  const undo = makeMove(S.pos, m);
  S.history.push({ move: m, undo });
  S.keys.push(positionKey(S.pos));
  if (undo.taken) S.taken[side].push(Math.abs(undo.taken));
  S.last = m;
  S.picked = -1;
  S.promo = null;
  S.hint = null;
  S.legal = legalMoves(S.pos);
  S.slide = { from: m.from, to: m.to, t: 0 };
  S.think = 0.45;
  S.check = inCheck(S.pos);
  if (undo.taken) sound.noise(0.14, 0.35, 900); else sound.tone(240, 0.07, 'triangle', 0.25, 160);
  if (S.check) sound.tone(880, 0.22, 'triangle', 0.18, 660, 0.08);
  S.message = S.level.two ? `${sideName(S.pos.turn)} to move` : S.pos.turn === 1 ? 'Your move' : 'The Castellan is thinking…';
  if (S.check) S.message = 'Check! ' + S.message;
  const end = outcome(S.pos, S.keys);
  if (end) finishGame(end, side);
}

/** A move asked for by the player: from one square to another, maybe naming the new piece. */
function tryMove(from, to, promo = 0) {
  if (S.slide || !isHuman()) return false;
  const found = S.legal.filter((m) => m.from === from && m.to === to);
  if (!found.length) return false;
  if (found[0].promo && !promo) {
    S.promo = { from, to, cursor: 0 };
    S.message = 'Choose the new piece';
    return true;
  }
  playTurn(found.find((m) => m.promo === promo) || found[0]);
  return true;
}

/** Choosing a square: pick up your piece, or set it down. */
function choose(sq) {
  if (S.slide || !isHuman() || S.promo) return;
  if (S.picked >= 0 && tryMove(S.picked, sq)) return;
  if (S.pos.b[sq] * S.pos.turn > 0 && sq !== S.picked) {
    S.picked = sq;
    sound.tone(520, 0.05, 'triangle', 0.12);
  } else {
    S.picked = -1;
  }
}

function takeBack() {
  if (S.slide || !S.history.length || !isHuman()) return;
  const count = S.level.two ? 1 : 2;
  if (S.history.length < count) return;
  for (let i = 0; i < count; i++) {
    const { move, undo } = S.history.pop();
    unmakeMove(S.pos, move, undo);
    if (undo.taken) S.taken[S.pos.turn].pop();
    S.keys.pop();
  }
  S.helped = true;
  S.legal = legalMoves(S.pos);
  S.picked = -1;
  S.promo = null;
  S.hint = null;
  S.check = inCheck(S.pos);
  S.last = S.history.length ? S.history[S.history.length - 1].move : null;
  S.message = 'Move taken back';
  sound.tone(300, 0.1, 'sine', 0.15, 200);
}

function showHint() {
  if (S.slide || !isHuman() || S.promo) return;
  S.hint = chooseMove(S.pos, { depth: 3, nodes: 30000 }, S.keys);
  S.helped = true;
  S.message = 'Hint: try the glowing squares';
}

function starsFor(level, moves, helped) {
  if (helped) return 1;
  return moves <= level.par ? 3 : 2;
}

const DRAWS = { stalemate: 'Stalemate: no legal move, but no check.', repetition: 'The same position came up three times.', fifty: 'Fifty moves each without a capture or pawn move.', material: 'Not enough pieces left to give checkmate.' };

/** `mover` is the side that made the last move. */
function finishGame(end, mover) {
  const moves = Math.ceil(S.history.length / 2);
  if (end !== 'mate') {
    S.message = 'A draw';
    endLevel({ stars: S.level.two ? 1 : 0, score: 0, title: 'A draw!', reason: DRAWS[end] });
    return;
  }
  S.message = 'Checkmate!';
  if (S.level.two) {
    endLevel({ stars: 1, score: moves, title: sideName(mover) + ' wins!', reason: `Checkmate in ${moves} moves.` });
    return;
  }
  const won = mover === 1;
  endLevel({
    stars: won ? starsFor(S.level, moves, S.helped) : 0,
    score: won ? 1000 + Math.max(0, 150 - moves) * 10 + (S.helped ? 0 : 500) : 0,
    title: won ? 'Checkmate! You win!' : 'Checkmate',
    reason: won ? `The Castellan's king is trapped after ${moves} moves.` : 'Your king is trapped.',
  });
}

function updateGame(dt) {
  if (S.slide) {
    S.slide.t += dt;
    if (S.slide.t >= SLIDE) S.slide = null;
    return;
  }
  if (!isHuman()) {
    S.think -= dt;
    if (S.think <= 0) playTurn(chooseMove(S.pos, S.level, S.keys));
  }
}

/* ---------- Controls ---------- */
const PROMOS = [QUEEN, ROOK, BISHOP, KNIGHT];
const promoBox = (i) => ({ x: 140 + i * 92, y: 320, w: 84, h: 92 });

function onKey(key) {
  if (S.promo) {
    const i = ['q', 'r', 'b', 'n'].indexOf(key);
    if (i >= 0) { tryMove(S.promo.from, S.promo.to, PROMOS[i]); return true; }
    if (key === 'Backspace') { S.promo = null; return true; }
  }
  if (key === 'h') { showHint(); return true; }
  if (key === 'u') { takeBack(); return true; }
  if (key === 'Backspace') { S.picked = -1; return true; }
  return false;
}

function onPress(action) {
  if (!isHuman()) return;
  if (S.promo) {
    if (action === 'fire') tryMove(S.promo.from, S.promo.to, PROMOS[S.promo.cursor]);
    else S.promo.cursor = (S.promo.cursor + (action === 'left' || action === 'up' ? 3 : 1)) % 4;
    return;
  }
  if (action === 'fire') { choose(S.cursor); return; }
  let r = Math.floor(S.cursor / 8), c = S.cursor % 8;
  if (action === 'left') c = (c + 7) % 8;
  if (action === 'right') c = (c + 1) % 8;
  if (action === 'up') r = (r + 7) % 8;
  if (action === 'down') r = (r + 1) % 8;
  S.cursor = r * 8 + c;
}

const inBox = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
function squareAt(x, y) {
  const c = Math.floor((x - BOARD.x) / BOARD.size), r = Math.floor((y - BOARD.y) / BOARD.size);
  return c >= 0 && c < 8 && r >= 0 && r < 8 ? r * 8 + c : -1;
}

/** Click a piece then a square, or drag it there. */
function onPointer(type, x, y) {
  if (type === 'down') {
    if (S.promo) {
      const i = PROMOS.findIndex((_, k) => inBox(promoBox(k), x, y));
      if (i >= 0) tryMove(S.promo.from, S.promo.to, PROMOS[i]); else S.promo = null;
      return;
    }
    if (inBox(BUTTONS.hint, x, y)) { showHint(); return; }
    if (inBox(BUTTONS.undo, x, y)) { takeBack(); return; }
    const sq = squareAt(x, y);
    if (sq >= 0) { S.cursor = sq; choose(sq); }
  } else if (type === 'up' && S.picked >= 0) {
    const sq = squareAt(x, y);
    if (sq >= 0 && sq !== S.picked) tryMove(S.picked, sq);
  }
}

const material = (side) => S.pos.b.reduce((sum, p) => sum + (p * side > 0 ? VALUE[Math.abs(p)] / 100 : 0), 0);
const hudValues = () => {
  const diff = Math.round(material(1) - material(-1));
  return [['Move', S.pos.full], ['Material', diff > 0 ? '+' + diff : String(diff)], ['Turn', S.level.two ? sideName(S.pos.turn) : S.pos.turn === 1 ? 'You' : 'Castellan']];
};

/* ---------------------------------------------------------
   Drawing: a walled courtyard with flagstones and ivy.
   Each piece is drawn in a box 100 wide and tall.
   --------------------------------------------------------- */
function shape(c, points) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
  c.stroke();
}
const ball = (c, x, y, r) => { circle(c, x, y, r); c.fill(); c.stroke(); };
const slab = (c, x, y, w, h) => { roundRect(c, x, y, w, h, 4); c.fill(); c.stroke(); };

const PIECE_ART = {
  [PAWN](c) { shape(c, [[36, 78], [44, 48], [56, 48], [64, 78]]); slab(c, 36, 44, 28, 8); ball(c, 50, 34, 13); slab(c, 28, 76, 44, 12); },
  [ROOK](c) { shape(c, [[33, 76], [37, 40], [63, 40], [67, 76]]); shape(c, [[28, 42], [28, 18], [38, 18], [38, 26], [45, 26], [45, 18], [55, 18], [55, 26], [62, 26], [62, 18], [72, 18], [72, 42]]); slab(c, 25, 76, 50, 12); },
  [KNIGHT](c) { shape(c, [[32, 78], [34, 62], [52, 48], [38, 52], [26, 56], [20, 46], [38, 26], [46, 22], [48, 10], [57, 20], [70, 30], [76, 52], [70, 78]]); slab(c, 25, 76, 52, 12); c.fillStyle = c.strokeStyle; circle(c, 43, 34, 3.5); c.fill(); },
  [BISHOP](c) {
    shape(c, [[35, 78], [43, 60], [57, 60], [65, 78]]);
    c.beginPath(); c.moveTo(50, 16); c.bezierCurveTo(78, 36, 70, 56, 60, 62); c.lineTo(40, 62); c.bezierCurveTo(30, 56, 22, 36, 50, 16); c.fill(); c.stroke();
    ball(c, 50, 13, 6); c.beginPath(); c.moveTo(58, 30); c.lineTo(45, 46); c.stroke(); slab(c, 26, 76, 48, 12);
  },
  [QUEEN](c) { shape(c, [[32, 76], [20, 30], [37, 50], [36, 20], [50, 46], [64, 20], [63, 50], [80, 30], [68, 76]]); ball(c, 20, 27, 6); ball(c, 36, 17, 6); ball(c, 64, 17, 6); ball(c, 80, 27, 6); ball(c, 50, 22, 6); slab(c, 25, 76, 50, 12); },
  [KING](c) {
    shape(c, [[33, 76], [22, 46], [32, 36], [50, 44], [68, 36], [78, 46], [67, 76]]);
    shape(c, [[46, 42], [46, 27], [36, 27], [36, 19], [46, 19], [46, 8], [54, 8], [54, 19], [64, 19], [64, 27], [54, 27], [54, 42]]);
    slab(c, 25, 76, 50, 12);
  },
};

function drawPiece(c, piece, x, y, size) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  c.fillStyle = 'rgba(0,0,0,.22)';
  c.beginPath(); c.ellipse(52, 89, 30, 7, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = piece > 0 ? '#fff6e2' : '#2e2a47';
  c.strokeStyle = piece > 0 ? '#4a3220' : '#e8c987';
  c.lineWidth = 3.2;
  c.lineJoin = 'round';
  PIECE_ART[Math.abs(piece)](c);
  c.restore();
}

const squareXY = (i) => ({ x: BOARD.x + (i % 8) * BOARD.size, y: BOARD.y + Math.floor(i / 8) * BOARD.size });

function drawGame(c, time) {
  const s = BOARD.size;
  c.fillStyle = '#3d5a3a';
  c.fillRect(0, 0, W, H);
  // Ivy leaves along the walls (always in the same places)
  for (let i = 0; i < 150; i++) {
    const x = (i * 97) % W, y = (i * 193) % H;
    c.fillStyle = i % 2 ? '#4f7443' : '#345032';
    c.beginPath(); c.ellipse(x, y, 9, 5, i, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#b98a62';
  roundRect(c, BOARD.x - 10, BOARD.y - 10, s * 8 + 20, s * 8 + 20, 10); c.fill();

  for (let i = 0; i < 64; i++) {
    const { x, y } = squareXY(i);
    const dark = (Math.floor(i / 8) + i % 8) % 2;
    c.fillStyle = dark ? '#a96f4c' : '#eedcb4';
    c.fillRect(x, y, s, s);
    c.fillStyle = dark ? 'rgba(255,255,255,.07)' : 'rgba(120,80,40,.07)';
    c.fillRect(x + 4 + (i * 7) % 40, y + 6 + (i * 11) % 44, 18, 12);
    if (S.last && (i === S.last.from || i === S.last.to)) { c.fillStyle = 'rgba(240,200,60,.35)'; c.fillRect(x, y, s, s); }
    if (i === S.picked) { c.fillStyle = 'rgba(70,150,90,.6)'; c.fillRect(x, y, s, s); }
    if (S.check && S.pos.b[i] === S.pos.turn * KING) { c.fillStyle = 'rgba(210,40,30,.65)'; c.fillRect(x + 3, y + 3, s - 6, s - 6); }
    if (S.hint && (i === S.hint.from || i === S.hint.to)) { c.strokeStyle = '#fff36b'; c.lineWidth = 5; c.strokeRect(x + 4, y + 4, s - 8, s - 8); }
  }
  c.fillStyle = '#4a2f1c';
  c.font = '13px ' + INFO.font;
  c.textAlign = 'left';
  for (let i = 0; i < 8; i++) {
    c.fillText(8 - i, BOARD.x + 2, BOARD.y + i * s + 14);
    c.fillText('abcdefgh'[i], BOARD.x + i * s + s - 10, BOARD.y + 8 * s - 3);
  }

  for (let i = 0; i < 64; i++) {
    const piece = S.pos.b[i];
    if (!piece) continue;
    let { x, y } = squareXY(i);
    if (S.slide && S.slide.to === i && !reduceMotion) {
      const a = squareXY(S.slide.from);
      const k = clamp(S.slide.t / SLIDE, 0, 1);
      x = lerp(a.x, x, k);
      y = lerp(a.y, y, k);
    }
    drawPiece(c, piece, x, y, s);
  }

  // Where the picked piece may go
  if (S.picked >= 0) {
    for (const m of movesFrom(S.picked)) {
      const { x, y } = squareXY(m.to);
      c.fillStyle = c.strokeStyle = 'rgba(30,100,55,.75)';
      c.lineWidth = 5;
      circle(c, x + s / 2, y + s / 2, S.pos.b[m.to] ? s / 2 - 5 : 11);
      if (S.pos.b[m.to]) c.stroke(); else c.fill();
    }
  }
  if (isHuman() && game.state === 'playing') {
    const { x, y } = squareXY(S.cursor);
    c.strokeStyle = '#1f4fd1';
    c.lineWidth = 3;
    c.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);
  }

  // Pieces captured so far, and the message line
  c.fillStyle = 'rgba(245,232,200,.92)';
  roundRect(c, 20, 6, 600, 42, 10); c.fill();
  S.taken[1].forEach((p, i) => drawPiece(c, -p, 24 + i * 17, 10, 32));
  S.taken[-1].forEach((p, i) => drawPiece(c, p, 584 - i * 17, 10, 32));
  roundRect(c, 20, 668, 360, 44, 10); c.fillStyle = 'rgba(245,232,200,.92)'; c.fill();
  c.fillStyle = '#3b2414';
  c.font = 'bold 20px ' + INFO.font;
  c.textAlign = 'center';
  c.fillText(S.message, 200, 697, 340);
  for (const b of Object.values(BUTTONS)) {
    c.fillStyle = '#e7b65a';
    roundRect(c, b.x, b.y, b.w, b.h, 10); c.fill();
    c.fillStyle = '#3b2414';
    c.font = 'bold 18px ' + INFO.font;
    c.fillText(b.label, b.x + b.w / 2, b.y + 29);
  }

  if (S.promo) {
    c.fillStyle = 'rgba(30,20,10,.55)';
    c.fillRect(BOARD.x, BOARD.y, s * 8, s * 8);
    PROMOS.forEach((p, i) => {
      const box = promoBox(i);
      c.fillStyle = '#f3e2b6';
      roundRect(c, box.x, box.y, box.w, box.h, 10); c.fill();
      c.lineWidth = i === S.promo.cursor ? 5 : 1.5;
      c.strokeStyle = i === S.promo.cursor ? '#1f4fd1' : '#4a2f1c';
      c.stroke();
      drawPiece(c, p * S.pos.turn, box.x + 4, box.y + 4, 76);
      c.fillStyle = '#3b2414';
      c.font = 'bold 14px ' + INFO.font;
      c.fillText('QRBN'[i], box.x + box.w / 2, box.y + box.h - 3);
    });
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
const TIMING = { ending: 1.6 };      // seconds to admire the last move before the result screen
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
