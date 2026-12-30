/* =========================================================
   96 · FIVE STONES: game.js
   Line up five river stones in a raked sand garden, against
   Sorrel the heron or a friend. Plain JavaScript and canvas,
   no libraries.

   Sections: 1 levels → 2 helpers and sound → 3 effects
             → 4 rules → 5 computer player → 6 turns
             → 7 drawing → 8 shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 700;
const INFO = { id: 'five-stones', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Levels
   size: lines per side · depth: how far Sorrel looks ahead · slip: chance of a careless move
   guard: how much Sorrel cares about blocking you · vcf: how many forcing "fours" in a row she can plan
   rocks: points nobody can use · stones: stones on the board at the start [x, y, player]
   second: Sorrel moves first · par: most stones of yours for 2 and 3 stars
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Still Pond', text: 'A small garden. Get five of your dark stones in an unbroken row.', size: 9, depth: 1, slip: 0.55, guard: 0.5, vcf: 0, par: [14, 9] },
  { name: 'Reed Bank', text: 'Sorrel is paying a little more attention. Two lines at once beat her.', size: 9, depth: 1, slip: 0.35, guard: 0.7, vcf: 0, par: [15, 10] },
  { name: 'Wider Sand', text: 'A bigger garden: eleven lines each way, and room to build.', size: 11, depth: 1, slip: 0.22, guard: 0.85, vcf: 0, par: [23, 18] },
  { name: 'Mossy Rocks', text: 'Mossy rocks block some points. No line can pass through them.', size: 11, depth: 1, slip: 0.15, guard: 0.9, vcf: 0, par: [20, 12], rocks: [[3, 3], [7, 3], [3, 7], [7, 7]] },
  { name: 'Heron First', text: 'Sorrel places the first stone today. Block early, then strike.', size: 11, depth: 1, slip: 0.12, guard: 1, vcf: 0, second: true, par: [22, 13] },
  { name: 'Spring Shoot', text: 'A head start for you: two stones already lie side by side. Make them five.', size: 13, depth: 2, slip: 0.12, guard: 1, vcf: 0, par: [16, 10], stones: [[5, 6, 0], [6, 6, 0], [6, 4, 1]] },
  { name: 'Stepping Stones', text: 'A line of rocks crosses the garden. Find the way around it.', size: 13, depth: 2, slip: 0.07, guard: 1, vcf: 2, par: [24, 14], rocks: [[2, 10], [4, 8], [6, 6], [8, 4], [10, 2]] },
  { name: 'Evening Tide', text: 'Sorrel has two stones down already and looks further ahead.', size: 13, depth: 2, slip: 0.05, guard: 1, vcf: 3, par: [27, 20], stones: [[6, 6, 1], [7, 7, 1], [5, 8, 0]] },
  { name: 'Full Garden', text: 'The great garden of fifteen lines. Sorrel rarely slips now.', size: 15, depth: 3, slip: 0.02, guard: 1, vcf: 4, par: [28, 16] },
  { name: 'The Old Heron', text: 'Sorrel plays her very best. Build two threats at the same moment.', size: 15, depth: 4, slip: 0, guard: 1.1, vcf: 6, par: [30, 17] },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', size: 15, two: true, depth: 0, slip: 0, guard: 1, vcf: 0, par: [1, 1] } };
const starRules = (l) => ['Make five in a row', `Win using ${l.par[0]} stones or fewer`, `Win using ${l.par[1]} stones or fewer, with no hint or undo`];

/* ---------------------------------------------------------
   2. Helpers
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
   3. Effects: particles and floating words (only decoration: they never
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
   4. Rules. The board is one array of size × size points:
   0 empty · 1 dark stone (player 0) · 2 light stone (player 1) · 3 rock
   --------------------------------------------------------- */
const ROCK = 3;
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

function newBoard(size, rocks = [], stones = []) {
  const board = new Array(size * size).fill(0);
  for (const [x, y] of rocks) board[y * size + x] = ROCK;
  for (const [x, y, p] of stones) board[y * size + x] = p + 1;
  return board;
}

/** The winning line through point i (five or more of one colour), or null. */
function winLine(board, size, i) {
  const who = board[i];
  if (who !== 1 && who !== 2) return null;
  const x = i % size;
  const y = Math.floor(i / size);
  for (const [dx, dy] of DIRS) {
    const line = [i];
    for (const s of [1, -1]) {
      for (let k = 1; ; k++) {
        const a = x + dx * k * s;
        const b = y + dy * k * s;
        if (a < 0 || b < 0 || a >= size || b >= size || board[b * size + a] !== who) break;
        if (s > 0) line.push(b * size + a); else line.unshift(b * size + a);
      }
    }
    if (line.length >= 5) return line;
  }
  return null;
}

const boardFull = (board) => !board.includes(0);

/* ---------------------------------------------------------
   5. Computer player: reading the shapes a stone would make,
   then alpha-beta search over the most promising points.
   --------------------------------------------------------- */
const windowCache = {};

/** Every stretch of five points on a board of this size. A game is won by filling one. */
function windowsOf(size) {
  if (windowCache[size]) return windowCache[size];
  const all = [];
  const through = Array.from({ length: size * size }, () => []);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      DIRS.forEach(([dx, dy], d) => {
        const ex = x + dx * 4;
        const ey = y + dy * 4;
        if (ex < 0 || ex >= size || ey < 0 || ey >= size) return;
        const cells = [0, 1, 2, 3, 4].map((k) => (y + dy * k) * size + x + dx * k);
        all.push(cells);
        for (const c of cells) through[c].push({ cells, d });
      });
    }
  }
  return (windowCache[size] = { all, through });
}

/**
 * What would a stone of this colour at point i make?
 * five · fours (points that would then complete five) · threes (lines one move from an open four)
 */
function shapeAt(board, size, i, player) {
  const mine = player + 1;
  const { through } = windowsOf(size);
  const fives = new Set();
  const lineOfThree = new Set();
  let five = false;
  let value = 0;
  const near = [[], [], [], []];
  for (const w of through[i]) {
    let own = 1;
    let empty = -1;
    let blocked = false;
    for (const c of w.cells) {
      if (c === i) continue;
      if (board[c] === mine) own++;
      else if (board[c] === 0) empty = c;
      else { blocked = true; break; }
    }
    if (blocked) continue;
    value += [0, 1, 6, 30, 120, 0][own];
    if (own === 5) five = true;
    else if (own === 4) fives.add(empty);
    else if (own === 3) near[w.d].push(w.cells);
  }
  // An "open three": somewhere on that line one more stone makes two ways to finish
  near.forEach((list, d) => {
    if (!list.length) return;
    const tried = new Set();
    for (const cells of list) {
      for (const p of cells) {
        if (p === i || board[p] !== 0 || tried.has(p)) continue;
        tried.add(p);
        const ends = new Set();
        for (const w of through[p]) {
          if (w.d !== d) continue;
          let own = 0;
          let empty = -1;
          let blocked = false;
          for (const c of w.cells) {
            if (c === i || c === p || board[c] === mine) own++;
            else if (board[c] === 0) empty = c;
            else { blocked = true; break; }
          }
          if (!blocked && own === 4) ends.add(empty);
        }
        if (ends.size >= 2) lineOfThree.add(d);
      }
    }
  });
  return { five, fours: fives.size, threes: lineOfThree.size, value };
}

function shapeScore(s) {
  if (s.five) return 1000000;
  if (s.fours >= 2) return 60000;
  if (s.fours && s.threes) return 40000;
  if (s.threes >= 2) return 9000;
  return s.fours * 900 + s.threes * 800 + s.value;
}

/** Empty points near the stones already played (or the middle of an empty board). */
function candidates(board, size) {
  const list = [];
  let any = false;
  for (let i = 0; i < board.length; i++) {
    if (board[i] === 1 || board[i] === 2) any = true;
    if (board[i] !== 0) continue;
    const x = i % size;
    const y = Math.floor(i / size);
    let close = false;
    for (let dy = -2; dy <= 2 && !close; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const a = x + dx;
        const b = y + dy;
        if (a < 0 || b < 0 || a >= size || b >= size) continue;
        const v = board[b * size + a];
        if (v === 1 || v === 2) { close = true; break; }
      }
    }
    if (close) list.push(i);
  }
  if (any && list.length) return list;
  const empty = [];
  for (let i = 0; i < board.length; i++) if (board[i] === 0) empty.push(i);
  if (!empty.length) return [];
  const mid = (size - 1) / 2;
  const far = (i) => Math.abs((i % size) - mid) + Math.abs(Math.floor(i / size) - mid);
  return [empty.reduce((best, i) => (far(i) < far(best) ? i : best))];
}

/** Points sorted by how good they are for attacking and for blocking. */
function rankMoves(board, size, player, guard) {
  const mid = (size - 1) / 2;
  return candidates(board, size).map((i) => {
    const own = shapeAt(board, size, i, player);
    const other = shapeAt(board, size, i, 1 - player);
    const centre = mid * 2 - Math.abs((i % size) - mid) - Math.abs(Math.floor(i / size) - mid);
    return { i, own, other, score: shapeScore(own) + shapeScore(other) * guard * 0.9 + centre * 0.1 };
  }).sort((a, b) => b.score - a.score);
}

/** How good the whole board is for the player about to move. */
function evaluate(board, size, player) {
  const worth = [0, 1, 8, 60, 500, 100000];
  let mine = 0;
  let theirs = 0;
  for (const cells of windowsOf(size).all) {
    let a = 0;
    let b = 0;
    let rock = false;
    for (const c of cells) {
      const v = board[c];
      if (v === player + 1) a++;
      else if (v === 2 - player) b++;
      else if (v === ROCK) rock = true;
    }
    if (rock || (a && b)) continue;
    mine += worth[a];
    theirs += worth[b];
  }
  return mine * 1.3 - theirs;       // moving next is an advantage
}

/** Points where this player would make five right now. */
function winningPoints(board, size, player) {
  return candidates(board, size).filter((i) => shapeAt(board, size, i, player).five);
}

/**
 * "Victory by fours": only play moves that threaten five, so the other side
 * has one answer each time. Returns the first move of a forced win, or -1.
 */
function forcedWin(board, size, player, depth, budget = { nodes: 1500 }) {
  const wins = winningPoints(board, size, player);
  if (wins.length) return wins[0];
  if (depth <= 0) return -1;
  const threats = winningPoints(board, size, 1 - player);
  for (const i of candidates(board, size)) {
    if (threats.length && !threats.includes(i)) continue;
    if (shapeAt(board, size, i, player).fours === 0 || budget.nodes-- <= 0) continue;
    board[i] = player + 1;
    const ends = winningPoints(board, size, player);
    let won = ends.length >= 2;
    if (ends.length === 1 && !winningPoints(board, size, 1 - player).length) {
      board[ends[0]] = 2 - player;
      won = forcedWin(board, size, player, depth - 1, budget) >= 0;
      board[ends[0]] = 0;
    }
    board[i] = 0;
    if (won) return i;
  }
  return -1;
}

/**
 * Like forcedWin, but open threes count as threats too. The defender may block
 * next to the threat or answer with a four of their own. Returns a move or -1.
 */
function threatWin(board, size, player, depth, budget = { nodes: 500 }) {
  const wins = winningPoints(board, size, player);
  if (wins.length) return wins[0];
  const other = 1 - player;
  if (winningPoints(board, size, other).length || depth <= 0) return -1;
  const threats = candidates(board, size)
    .map((i) => ({ i, s: shapeAt(board, size, i, player) }))
    .filter((m) => m.s.fours || m.s.threes)
    .sort((a, b) => shapeScore(b.s) - shapeScore(a.s))
    .slice(0, 8);
  for (const { i } of threats) {
    if (budget.nodes-- <= 0) return -1;
    board[i] = player + 1;
    let replies = winningPoints(board, size, player);
    if (!replies.length) {
      replies = candidates(board, size).filter((p) =>
        shapeAt(board, size, p, player).fours >= 2 || shapeAt(board, size, p, other).fours > 0);
    }
    const won = winningPoints(board, size, other).length === 0 && replies.length > 0 && replies.every((p) => {
      board[p] = other + 1;
      const still = threatWin(board, size, player, depth - 1, budget) >= 0;
      board[p] = 0;
      return still;
    });
    board[i] = 0;
    if (won) return i;
  }
  return -1;
}

function search(board, size, player, depth, alpha, beta) {
  if (depth === 0) return evaluate(board, size, player);
  const moves = rankMoves(board, size, player, 1);
  if (!moves.length) return 0;
  if (moves[0].own.five) return 1e7 + depth;
  // A four must be answered, so there is nothing else to look at
  const list = moves[0].other.five ? moves.slice(0, 1) : moves.slice(0, 8);
  let best = -Infinity;
  for (const m of list) {
    board[m.i] = player + 1;
    const value = -search(board, size, 1 - player, depth - 1, -beta, -alpha);
    board[m.i] = 0;
    best = Math.max(best, value);
    alpha = Math.max(alpha, value);
    if (alpha >= beta) break;
  }
  return best;
}

/** The computer's move. level: { depth, slip, guard, vcf } */
function chooseMove(board, size, player, level) {
  const work = board.slice();
  const moves = rankMoves(work, size, player, level.guard);
  if (!moves.length) return -1;
  const win = moves.find((m) => m.own.five);
  if (win) return win.i;
  const block = moves.find((m) => m.other.five);
  if (block && !(level.slip > 0.3 && random() < level.slip / 2)) return block.i;
  if (random() < level.slip) return pick(moves.slice(0, 7)).i;
  if (level.vcf) {
    const forced = forcedWin(work, size, player, level.vcf);
    if (forced >= 0) return forced;
  }
  if (level.depth < 2 || moves[0].score >= 9000) return moves[0].i;
  let best = moves[0].i;
  let bestValue = -Infinity;
  for (const m of moves.slice(0, 10)) {
    work[m.i] = player + 1;
    const value = -search(work, size, 1 - player, level.depth - 1, -Infinity, -bestValue + 1) + m.score * 0.01;
    work[m.i] = 0;
    if (value > bestValue) { bestValue = value; best = m.i; }
  }
  return best;
}

/** A strong move for either side, planning ahead with threats: used for hints and by the tests. */
function bestMove(board, size, player) {
  const work = board.slice();
  const now = rankMoves(work, size, player, 1);
  if (now.length && (now[0].own.five || now[0].other.five)) return (now.find((m) => m.own.five) || now[0]).i;
  const forced = forcedWin(work, size, player, 8);
  if (forced >= 0) return forced;
  const threat = threatWin(work, size, player, 4);
  if (threat >= 0) return threat;
  // Stop the other side's plan before it starts
  const theirs = threatWin(work, size, 1 - player, 3);
  if (theirs >= 0) {
    const safe = now.slice(0, 10).find((m) => {
      work[m.i] = player + 1;
      const still = threatWin(work, size, 1 - player, 3) >= 0;
      work[m.i] = 0;
      return !still;
    });
    if (safe) return safe.i;
  }
  return chooseMove(board, size, player, { depth: 4, slip: 0, guard: 1, vcf: 0 });
}

/* ---------------------------------------------------------
   6. Turns. S holds everything about the game being played.
   --------------------------------------------------------- */
let S = null;
const THINK_TIME = 0.45;

function setupLevel(level) {
  const size = level.size;
  const mid = Math.floor(size / 2);
  S = {
    level, size, board: newBoard(size, level.rocks, level.stones), turn: level.second ? 1 : 0,
    history: [], think: THINK_TIME, cursor: mid * size + mid, hover: -1, armed: -1, hint: -1, helps: 0, last: -1,
    used: [0, 0], line: null, drop: 0,
    message: level.second ? 'Sorrel starts' : 'Your turn: place a dark stone',
  };
}

const isHuman = () => S.turn === 0 || !!S.level.two;
const nameOf = (player) => (S.level.two ? ['Dark', 'Light'][player] : player === 0 ? 'You' : 'Sorrel');

/** Places a stone for whoever's turn it is. */
function place(i, computer = false) {
  if (game.state !== 'playing' || S.board[i] !== 0 || isHuman() === computer) return false;
  const who = S.turn;
  S.board[i] = who + 1;
  S.history.push({ i, who });
  S.used[who]++;
  S.last = i;
  S.hint = -1;
  S.armed = -1;
  S.drop = reduceMotion ? 0 : 0.18;
  sound.noise(0.07, 0.3, who ? 2400 : 1500);
  sound.tone(who ? 420 : 300, 0.08, 'sine', 0.2);
  const p = pointPosition(i);
  burst(p.x, p.y, '#cbb488', 7, 90, 3);
  S.line = winLine(S.board, S.size, i);
  if (S.line || boardFull(S.board)) { finishGame(); return true; }
  S.turn = 1 - who;
  S.think = THINK_TIME;
  if (shapeThreat(i)) {
    S.message = `${nameOf(who)} made four! `;
    sound.tone(740, 0.2, 'triangle', 0.15, 980, 0.05);
  } else S.message = '';
  S.message += S.level.two ? nameOf(S.turn) + ' to play' : S.turn === 0 ? 'Your turn' : 'Sorrel is thinking…';
  return true;
}

/** Is there now a four through the stone just placed, waiting for one more? */
function shapeThreat(i) {
  const mine = S.board[i];
  return windowsOf(S.size).through[i].some(({ cells }) =>
    cells.filter((c) => S.board[c] === mine).length === 4 && cells.some((c) => S.board[c] === 0));
}

/** Takes back your last stone (and Sorrel's answer). */
function undo() {
  if (game.state !== 'playing' || !isHuman()) return false;
  if (!S.history.some((m) => S.level.two || m.who === 0)) return false;
  let m;
  do {
    m = S.history.pop();
    S.board[m.i] = 0;
    S.used[m.who]--;
  } while (!S.level.two && m.who !== 0);
  S.turn = m.who;
  S.last = S.history.length ? S.history[S.history.length - 1].i : -1;
  S.hint = -1;
  S.armed = -1;
  S.line = null;
  S.helps++;
  S.message = 'Taken back';
  sound.tone(360, 0.1, 'sine', 0.15, 240);
  return true;
}

function updateGame(dt) {
  if (S.drop > 0) S.drop = Math.max(0, S.drop - dt);
  if (!isHuman()) {
    S.think -= dt;
    if (S.think <= 0) place(chooseMove(S.board, S.size, 1, S.level), true);
  }
}

function starsFor(won, stones, level, helps) {
  if (!won) return 0;
  if (stones <= level.par[1] && helps === 0) return 3;
  return stones <= level.par[0] ? 2 : 1;
}

function finishGame() {
  const winner = S.line ? S.board[S.line[0]] - 1 : -1;
  if (S.line) for (const i of S.line) { const p = pointPosition(i); burst(p.x, p.y, '#ffd86b', 8, 120, 4); }
  const stones = S.used[winner < 0 ? 0 : winner];
  const reason = winner < 0 ? 'The garden is full.' : `Five in a row with ${stones} stones.`;
  S.message = winner < 0 ? 'A draw' : 'Five in a row!';
  if (S.level.two) {
    endLevel({ stars: 1, score: stones, title: winner < 0 ? 'A draw!' : nameOf(winner) + ' wins!', reason });
    return;
  }
  const won = winner === 0;
  endLevel({
    stars: starsFor(won, stones, S.level, S.helps),
    score: won ? 500 + S.size * 20 + Math.max(0, 60 - stones) * 15 : 0,
    title: won ? 'You win!' : winner < 0 ? 'A draw!' : 'Sorrel wins!', reason,
  });
}

function showHint() {
  if (game.state !== 'playing' || !isHuman()) return;
  S.hint = bestMove(S.board, S.size, S.turn);
  S.cursor = S.hint;
  S.helps++;
  S.message = 'Hint: try the ringed point';
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  if (key === 'u') { undo(); return true; }
  return false;
}

function onPress(action) {
  if (!isHuman()) return;
  const n = S.size;
  let x = S.cursor % n;
  let y = Math.floor(S.cursor / n);
  if (action === 'fire') { S.showCursor = true; place(S.cursor); return; }
  if (action === 'left') x = (x + n - 1) % n;
  if (action === 'right') x = (x + 1) % n;
  if (action === 'up') y = (y + n - 1) % n;
  if (action === 'down') y = (y + 1) % n;
  S.cursor = y * n + x;
  S.armed = -1;
  S.showCursor = true;
}

const BUTTONS = [
  { x: 402, y: 648, w: 104, h: 42, label: 'Undo (U)', run: undo },
  { x: 518, y: 648, w: 104, h: 42, label: 'Hint (H)', run: showHint },
];

function onPointer(type, x, y, kind) {
  const cell = cellSize();
  const gx = Math.round((x - BOARD.x - cell / 2) / cell);
  const gy = Math.round((y - BOARD.y - cell / 2) / cell);
  const inside = gx >= 0 && gy >= 0 && gx < S.size && gy < S.size;
  S.hover = inside ? gy * S.size + gx : -1;
  if (type !== 'down') return;
  const button = BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y - 4 && y <= b.y + b.h + 4);
  if (button) { button.run(); return; }
  if (!inside || !isHuman() || S.board[S.hover] !== 0) return;
  S.cursor = S.hover;
  S.showCursor = false;
  // Small points on a phone: the first tap marks the point, the second places the stone
  if (kind === 'touch' && S.size >= 13 && S.armed !== S.hover) {
    S.armed = S.hover;
    S.message = 'Tap again to place';
    sound.click();
    return;
  }
  place(S.hover);
}

const hudValues = () => [[nameOf(0), S.used[0]], [nameOf(1), S.used[1]], ['Turn', nameOf(S.turn)]];

/* ---------------------------------------------------------
   7. Drawing: a raked sand garden inside a cedar frame
   --------------------------------------------------------- */
const BOARD = { x: 20, y: 20, side: 600 };
const cellSize = () => BOARD.side / S.size;

function pointPosition(i) {
  const cell = cellSize();
  return { x: BOARD.x + cell * (i % S.size + 0.5), y: BOARD.y + cell * (Math.floor(i / S.size) + 0.5) };
}

function drawStone(c, x, y, r, player) {
  c.fillStyle = 'rgba(60,40,20,.35)';
  circle(c, x + r * 0.14, y + r * 0.22, r); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, player ? '#ffffff' : '#6d7f86');
  g.addColorStop(1, player ? '#c9c3b4' : '#17242a');
  c.fillStyle = g;
  circle(c, x, y, r); c.fill();
}

function drawRock(c, x, y, r) {
  c.fillStyle = '#77756a';
  c.beginPath();
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2;
    const d = r * (1.02 + 0.14 * Math.sin(k * 5 + x));
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9);
  }
  c.closePath(); c.fill();
  c.fillStyle = '#5f7a3a';
  circle(c, x - r * 0.3, y - r * 0.35, r * 0.38); c.fill();
  circle(c, x + r * 0.15, y - r * 0.5, r * 0.26); c.fill();
}

function drawGame(c, time) {
  const n = S.size;
  const cell = cellSize();
  const r = cell * 0.42;
  c.fillStyle = '#4a2c1c';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#7b4a2b';
  roundRect(c, 6, 6, W - 12, 628, 14); c.fill();
  c.fillStyle = '#e4d3aa';
  roundRect(c, BOARD.x - 4, BOARD.y - 4, BOARD.side + 8, BOARD.side + 8, 8); c.fill();
  // Raked sand: soft wavy furrows
  c.strokeStyle = 'rgba(150,120,72,.16)';
  c.lineWidth = 3;
  for (let y = 0; y < 40; y++) {
    c.beginPath();
    for (let x = 0; x <= 600; x += 25) c.lineTo(BOARD.x + x, BOARD.y + 8 + y * 15 + Math.sin(x / 70 + y * 0.18) * 4);
    c.stroke();
  }
  // Lines and star points
  c.strokeStyle = 'rgba(86,60,34,.55)';
  c.lineWidth = 1.5;
  const first = BOARD.x + cell / 2;
  const end = BOARD.x + BOARD.side - cell / 2;
  c.beginPath();
  for (let k = 0; k < n; k++) {
    const at = first + k * cell;
    c.moveTo(first, at); c.lineTo(end, at);
    c.moveTo(at, first); c.lineTo(at, end);
  }
  c.stroke();
  c.fillStyle = 'rgba(86,60,34,.8)';
  const mid = Math.floor(n / 2);
  const star = n > 9 ? 3 : 2;
  for (const [x, y] of [[mid, mid], [star, star], [n - 1 - star, star], [star, n - 1 - star], [n - 1 - star, n - 1 - star]]) {
    const p = pointPosition(y * n + x);
    circle(c, p.x, p.y, 3); c.fill();
  }

  for (let i = 0; i < S.board.length; i++) {
    const v = S.board[i];
    if (!v) continue;
    const p = pointPosition(i);
    if (v === ROCK) { drawRock(c, p.x, p.y, r); continue; }
    drawStone(c, p.x, p.y, r * (i === S.last ? 1 + S.drop * 2 : 1), v - 1);
    if (i === S.last) {
      c.fillStyle = '#d9532c';
      circle(c, p.x, p.y, Math.max(3, r * 0.2)); c.fill();
    }
  }

  const playing = game.state === 'playing' && isHuman();
  const ghost = S.armed >= 0 ? S.armed : S.hover;
  if (playing && ghost >= 0 && S.board[ghost] === 0) {
    const p = pointPosition(ghost);
    c.globalAlpha = S.armed >= 0 ? 0.65 : 0.4;
    drawStone(c, p.x, p.y, r, S.turn);
    c.globalAlpha = 1;
  }
  if (playing && S.showCursor) {
    const p = pointPosition(S.cursor);
    c.strokeStyle = '#1f6f78';
    c.lineWidth = 3.5;
    c.strokeRect(p.x - cell * 0.46, p.y - cell * 0.46, cell * 0.92, cell * 0.92);
  }
  if (S.hint >= 0) {
    const p = pointPosition(S.hint);
    c.strokeStyle = '#d9532c';
    c.lineWidth = 4;
    circle(c, p.x, p.y, r * (reduceMotion ? 1 : 1 + Math.sin(time * 6) * 0.12)); c.stroke();
  }
  if (S.line) {
    const a = pointPosition(S.line[0]);
    const b = pointPosition(S.line[S.line.length - 1]);
    c.strokeStyle = '#ffd86b';
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    c.lineCap = 'butt';
  }

  // Sorrel the heron, the message and the buttons
  if (!S.level.two) drawHeron(c, time, 34, 670);
  c.textAlign = 'center';
  c.fillStyle = '#f6e9cc';
  c.font = 'bold 19px ' + INFO.font;
  c.fillText(S.message, S.level.two ? 200 : 228, 676, S.level.two ? 370 : 320);
  for (const b of BUTTONS) {
    c.fillStyle = '#e4d3aa';
    roundRect(c, b.x, b.y, b.w, b.h, 21); c.fill();
    c.fillStyle = '#3b2314';
    c.font = 'bold 16px ' + INFO.font;
    c.fillText(b.label, b.x + b.w / 2, b.y + 27);
  }
}

function drawHeron(c, time, x, y) {
  const bob = reduceMotion ? 0 : Math.sin(time * 2) * 1.5;
  c.strokeStyle = '#d9a441';
  c.lineWidth = 2;
  c.beginPath(); c.moveTo(x - 4, y + 10); c.lineTo(x - 4, y + 24); c.moveTo(x + 5, y + 10); c.lineTo(x + 5, y + 24); c.stroke();
  c.fillStyle = '#8fb4bd';
  c.beginPath(); c.ellipse(x, y + 5, 17, 10, -0.25, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#8fb4bd';
  c.lineWidth = 6;
  c.beginPath(); c.moveTo(x + 9, y + 2); c.quadraticCurveTo(x + 20, y - 8, x + 12, y - 17 + bob); c.stroke();
  circle(c, x + 13, y - 18 + bob, 6); c.fill();
  c.fillStyle = '#d9a441';
  c.beginPath(); c.moveTo(x + 17, y - 21 + bob); c.lineTo(x + 34, y - 16 + bob); c.lineTo(x + 17, y - 15 + bob); c.fill();
  c.fillStyle = '#10181b';
  circle(c, x + 14, y - 19 + bob, 1.6); c.fill();
}

/* ---------------------------------------------------------
   8. Shared shell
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
