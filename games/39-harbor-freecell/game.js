/* =========================================================
   39 · HARBOR FREECELL: game.js
   FreeCell on a quay at dawn: stow every crate card on its pier.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → rules (pure functions)
             → solver → turns → controls → drawing → shared shell
   ========================================================= */
'use strict';

let W = 900;              // the board is wide on desktops and tall on phones (see resize)
let H = 640;
const INFO = { id: 'harbor-freecell', font: '"Trebuchet MS", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. Every deal is a fixed seed, so it is always the same.
   ranks: highest card · cols: columns · cells: free moorings
   par: moves allowed for the second and third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Rowboat', text: 'A little deck, Ace to Six. Build each pier up from the Ace, and stack columns downwards in alternating colours.', ranks: 6, cols: 6, cells: 4, seed: 11, par: 30 },
  { name: 'Fishing Smack', text: 'Ace to Eight. The four moorings on the left each hold one card for a while.', ranks: 8, cols: 6, cells: 4, seed: 23, par: 40 },
  { name: 'Ferry', text: 'Ace to Ten over eight columns. An empty column lets you carry longer stacks.', ranks: 10, cols: 8, cells: 4, seed: 7, par: 50 },
  { name: 'First Freighter', text: 'The full deck of 52, with a friendly loading order.', ranks: 13, cols: 8, cells: 4, seed: 2244, par: 80 },
  { name: 'Spice Run', text: 'A full deck. Look for the Aces and Twos before you move anything.', ranks: 13, cols: 8, cells: 4, seed: 41, par: 95 },
  { name: 'Morning Fog', text: 'A full deck with the low cards buried deep.', ranks: 13, cols: 8, cells: 4, seed: 2454, par: 110 },
  { name: 'Narrow Quay', text: 'Ace to Ten, but only two moorings. Empty a column early.', ranks: 10, cols: 8, cells: 2, seed: 5, par: 60 },
  { name: 'Low Tide', text: 'A full deck with three moorings.', ranks: 13, cols: 8, cells: 3, seed: 12, par: 90 },
  { name: 'Storm Warning', text: 'Three moorings and an awkward cargo. Plan several moves ahead.', ranks: 13, cols: 8, cells: 3, seed: 77, par: 90 },
  { name: 'The Lighthouse', text: 'A full deck and only two moorings. The harbour master’s own test.', ranks: 13, cols: 8, cells: 2, seed: 3, par: 130 },
];
const EXTRA = { name: 'Open sea', score: true, level: { name: 'Open sea', ranks: 13, cols: 8, cells: 4, seed: 0, par: 120 } };
const starRules = (l) => ['Send every card to its pier', `Finish in ${l.par} moves or fewer`, `Finish in ${l.par} moves or fewer, without undo or hint`];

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
   Rules. A card is a number: (rank - 1) * 4 + suit.
   Suits: 0 spades, 1 hearts, 2 clubs, 3 diamonds (odd = red).
   A state is { cells: [card or -1], found: [top rank per suit],
   cols: [[cards, last one is on top]] }.
   A move is { from, to, n }: 't3' column, 'c1' mooring, 'f' pier.
   --------------------------------------------------------- */
const rankOf = (card) => (card >> 2) + 1;
const suitOf = (card) => card & 3;
const isRed = (card) => (card & 1) === 1;
const fits = (card, under) => rankOf(under) === rankOf(card) + 1 && isRed(under) !== isRed(card);

function deal(level, seed = level.seed) {
  const rnd = makeRandom(seed);
  const deck = [];
  for (let i = 0; i < level.ranks * 4; i++) deck.push(i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const cols = Array.from({ length: level.cols }, () => []);
  deck.forEach((card, i) => cols[i % level.cols].push(card));
  return { cells: new Array(level.cells).fill(-1), found: [0, 0, 0, 0], cols };
}

const cloneState = (s) => ({ cells: s.cells.slice(), found: s.found.slice(), cols: s.cols.map((c) => c.slice()) });
const canHome = (s, card) => s.found[suitOf(card)] === rankOf(card) - 1;

/** How many cards at the end of a column form a movable run. */
function runLength(col) {
  if (!col.length) return 0;
  let n = 1;
  while (n < col.length && fits(col[col.length - n], col[col.length - n - 1])) n++;
  return n;
}

/** The most cards one move can carry, using empty moorings and columns. */
function maxCarry(s, toEmptyColumn) {
  const cells = s.cells.filter((c) => c < 0).length;
  let columns = s.cols.filter((c) => !c.length).length;
  if (toEmptyColumn) columns--;
  return (cells + 1) * (1 << Math.max(0, columns));
}

/** The cards a move would pick up, or null if nothing is there. */
function lifted(s, from, n) {
  const i = Number(from.slice(1));
  if (from[0] === 'c') return n === 1 && s.cells[i] >= 0 ? [s.cells[i]] : null;
  if (from[0] === 't' && n >= 1 && n <= runLength(s.cols[i])) return s.cols[i].slice(-n);
  return null;
}

function isLegal(s, { from, to, n }) {
  const cards = from === to ? null : lifted(s, from, n);
  if (!cards) return false;
  const i = Number(to.slice(1));
  if (to === 'f') return n === 1 && canHome(s, cards[0]);
  if (to[0] === 'c') return n === 1 && s.cells[i] === -1;
  const col = s.cols[i];
  if (n > maxCarry(s, !col.length)) return false;
  return !col.length || fits(cards[0], col[col.length - 1]);
}

/** Plays a legal move on the state itself. */
function applyMove(s, { from, to, n }) {
  const cards = lifted(s, from, n);
  const i = Number(from.slice(1));
  if (from[0] === 'c') s.cells[i] = -1; else s.cols[i].length -= n;
  const j = Number(to.slice(1));
  if (to === 'f') s.found[suitOf(cards[0])]++;
  else if (to[0] === 'c') s.cells[j] = cards[0];
  else s.cols[j].push(...cards);
}

/** A card is safe to send home when nothing could ever need to sit on it. */
function safeHome(s, card) {
  if (!canHome(s, card)) return false;
  const r = rankOf(card);
  const other = isRed(card) ? [0, 2] : [1, 3];
  return r <= 2 || other.every((suit) => s.found[suit] >= r - 1);
}

/** The next card that can safely go home by itself, as a move, or null. */
function autoMove(s) {
  for (let i = 0; i < s.cells.length; i++) if (s.cells[i] >= 0 && safeHome(s, s.cells[i])) return { from: 'c' + i, to: 'f', n: 1 };
  for (let i = 0; i < s.cols.length; i++) {
    const col = s.cols[i];
    if (col.length && safeHome(s, col[col.length - 1])) return { from: 't' + i, to: 'f', n: 1 };
  }
  return null;
}

/** Every sensible move (equal choices, like two empty moorings, appear once). */
function legalMoves(s) {
  const list = [];
  const freeCell = s.cells.indexOf(-1);
  const freeCol = s.cols.findIndex((c) => !c.length);
  const sources = [];
  s.cells.forEach((card, i) => { if (card >= 0) sources.push(['c' + i, 1]); });
  s.cols.forEach((col, i) => { for (let n = 1, max = runLength(col); n <= max; n++) sources.push(['t' + i, n]); });
  for (const [from, n] of sources) {
    const add = (to) => { const m = { from, to, n }; if (isLegal(s, m)) list.push(m); };
    add('f');
    s.cols.forEach((col, j) => { if (col.length) add('t' + j); });
    const wholeColumn = from[0] === 't' && s.cols[Number(from.slice(1))].length === n;
    if (freeCol >= 0 && !wholeColumn) add('t' + freeCol);
    if (freeCell >= 0 && from[0] === 't' && n === 1) add('c' + freeCell);
  }
  return list;
}

const homeCount = (s) => s.found.reduce((a, b) => a + b, 0);

/* ---------------------------------------------------------
   Solver: best-first search. It always grows the most promising
   position next. Used for hints (and by the tests).
   --------------------------------------------------------- */
const stateKey = (s) => s.found.join() + '|' + s.cells.slice().sort().join() + '|' + s.cols.map((c) => c.join()).sort().join('/');

/** Lower is better: cards still out, cards in the way, and full moorings. */
function cost(s, ranks) {
  let value = (ranks * 4 - homeCount(s)) * 5;
  for (const col of s.cols) {
    for (let i = 0; i < col.length; i++) {
      const card = col[i];
      if (rankOf(card) === s.found[suitOf(card)] + 1) value += (col.length - 1 - i) * 3;
      if (i && !fits(card, col[i - 1])) value += 3;
    }
    if (!col.length) value -= 12;
  }
  for (const card of s.cells) if (card >= 0) value += 7;
  return value;
}

/** Returns a list of moves that wins from here, or null if none was found. */
function solve(start, ranks, limit = 60000) {
  const heap = [];
  const push = (node) => {
    let i = heap.push(node) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up].rank <= node.rank) break;
      heap[i] = heap[up];
      i = up;
    }
    heap[i] = node;
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1].rank < heap[c].rank) c++;
        if (heap[c].rank >= last.rank) break;
        heap[i] = heap[c];
        i = c;
      }
      heap[i] = last;
    }
    return top;
  };
  const seen = new Set([stateKey(start)]);
  push({ s: cloneState(start), rank: 0, depth: 0, move: null, parent: null, autos: [] });
  for (let count = 0; heap.length && count < limit; count++) {
    const node = pop();
    for (const move of legalMoves(node.s)) {
      const s = cloneState(node.s);
      applyMove(s, move);
      const autos = [];
      for (let a = autoMove(s); a; a = autoMove(s)) { applyMove(s, a); autos.push(a); }
      const key = stateKey(s);
      if (seen.has(key)) continue;
      seen.add(key);
      const child = { s, move, parent: node, autos, depth: node.depth + 1 };
      if (homeCount(s) === ranks * 4) {
        const path = [];
        for (let at = child; at.parent; at = at.parent) path.unshift(at.move);
        return path;
      }
      child.rank = cost(s, ranks) + child.depth * 0.6;
      push(child);
    }
  }
  return null;
}

/* ---------------------------------------------------------
   Turns. S holds everything about the game being played.
   --------------------------------------------------------- */
let S = null;
const AUTO_TIME = 0.14;

function setupLevel(level) {
  const seed = level.seed || 1 + Math.floor(random() * 1e9);
  S = {
    level, board: deal(level, seed), total: level.ranks * 4, moves: 0, time: 0, history: [],
    undos: 0, hints: 0, selected: null, hint: null, drag: null, auto: 0.5,
    cursor: { row: 1, i: 0, n: 1 }, keyboard: false, message: 'Tap a card, then tap where it should go',
  };
}

const snapshot = () => ({ board: cloneState(S.board), moves: S.moves });

/** The player’s move. Returns false (and changes nothing) if it is not allowed. */
function tryMove(move) {
  if (!isLegal(S.board, move)) return false;
  S.history.push(snapshot());
  applyMove(S.board, move);
  S.moves++;
  S.selected = null;
  S.hint = null;
  S.auto = AUTO_TIME;
  S.message = '';
  if (move.to === 'f') sound.tone(520 + rankOf(topHome(S.board)) * 30, 0.12, 'triangle', 0.18);
  else sound.noise(0.07, 0.25, 1800);
  checkEnd();
  return true;
}

/** The highest card on the piers (only used to pick a note). */
function topHome(s) {
  const suit = s.found.indexOf(Math.max(...s.found));
  return (Math.max(1, s.found[suit]) - 1) * 4 + suit;
}

function undo() {
  const last = S.history.pop();
  if (!last) return false;
  S.board = last.board;
  S.moves = last.moves;
  S.undos++;
  S.selected = null;
  S.hint = null;
  S.auto = 1.2;                 // give a moment before cards sail home again
  S.message = 'Move taken back';
  sound.tone(300, 0.1, 'sine', 0.15, 220);
  return true;
}

function showHint() {
  const path = solve(S.board, S.level.ranks, 25000);
  S.hints++;
  S.selected = null;
  if (path && path.length) {
    S.hint = path[0];
    S.message = 'Hint: move the glowing cards';
  } else {
    S.hint = null;
    S.message = 'No way found from here. Try undo';
  }
}

function starsFor(moves, level, undos, hints) {
  if (moves > level.par) return 1;
  return undos || hints ? 2 : 3;
}

function checkEnd() {
  if (homeCount(S.board) === S.total) {
    const score = S.total * 20 + Math.max(0, S.level.par * 2 - S.moves) * 10 + Math.max(0, 900 - Math.floor(S.time));
    endLevel({ stars: starsFor(S.moves, S.level, S.undos, S.hints), score, title: 'All stowed!', reason: `${S.moves} moves in ${formatTime(S.time)}` });
  } else if (!legalMoves(S.board).length) {
    S.message = 'No moves left. Undo (Z) or restart (R)';
  }
}

function updateGame(dt) {
  S.time += dt;
  S.auto -= dt;
  if (S.auto > 0 || S.drag) return;
  const move = autoMove(S.board);
  if (!move) return;
  applyMove(S.board, move);
  if (S.selected && !lifted(S.board, S.selected.from, S.selected.n)) S.selected = null;
  S.hint = null;
  S.auto = AUTO_TIME;
  sound.tone(660 + homeCount(S.board) * 8, 0.1, 'triangle', 0.15);
  checkEnd();
}

const hudValues = () => [['Moves', S.moves], ['Home', `${homeCount(S.board)}/${S.total}`], ['Time', formatTime(S.time)]];

/* ---------------------------------------------------------
   Where everything is
   --------------------------------------------------------- */
function metrics() {
  const tall = H > W;
  const cw = tall ? 68 : 92;
  const gap = tall ? 6 : 14;
  const left = (W - 8 * cw - 7 * gap) / 2;
  return { tall, cw, ch: Math.round(cw * 1.4), gap, left, top: 14, colTop: 14 + Math.round(cw * 1.4) + 30, fan: tall ? 34 : 36, bar: H - 56 };
}

/** Left edge and top of an empty slot: 't0' column, 'c0' mooring, 'f0'–'f3' piers. */
function slotPosition(id) {
  const m = metrics();
  const i = Number(id.slice(1));
  if (id[0] === 'c') return { x: m.left + i * (m.cw + m.gap), y: m.top };
  if (id[0] === 'f') return { x: m.left + (4 + i) * (m.cw + m.gap), y: m.top };
  const n = S.board.cols.length;
  const x = (W - n * m.cw - (n - 1) * m.gap) / 2;
  return { x: x + i * (m.cw + m.gap), y: m.colTop };
}

/** Vertical distance between cards in a column, squeezed so long columns still fit. */
function fanOf(i) {
  const m = metrics();
  const room = m.bar - 8 - m.colTop - m.ch;
  return Math.min(m.fan, room / Math.max(1, S.board.cols[i].length - 1));
}

function cardPosition(id, index) {
  const p = slotPosition(id);
  if (id[0] === 't') p.y += index * fanOf(Number(id.slice(1)));
  return p;
}

/** What is at this point: { id, n } where n is the number of cards from the top. */
function hitTest(x, y) {
  const m = metrics();
  const inside = (p, h) => x >= p.x - m.gap / 2 && x < p.x + m.cw + m.gap / 2 && y >= p.y && y < p.y + h;
  for (let i = 0; i < S.board.cells.length; i++) if (inside(slotPosition('c' + i), m.ch)) return { id: 'c' + i, n: 1 };
  for (let i = 0; i < 4; i++) if (inside(slotPosition('f' + i), m.ch)) return { id: 'f', n: 1 };
  for (let i = 0; i < S.board.cols.length; i++) {
    const p = slotPosition('t' + i);
    const len = S.board.cols[i].length;
    const fan = fanOf(i);
    if (!inside(p, m.bar - p.y - 4)) continue;
    const index = Math.max(0, Math.min(len - 1, Math.floor((y - p.y) / fan)));
    return { id: 't' + i, n: len ? len - index : 0 };
  }
  return null;
}

/* ---------- Controls ---------- */
/** Picks up, moves or puts down. Used by taps and by the keyboard. */
function choose(spot) {
  const sel = S.selected;
  if (sel && spot.id === sel.from && (spot.n === sel.n || spot.id[0] === 'c')) {
    // Tapping the same card again sends it home, or to a free mooring
    if (!tryMove({ from: sel.from, to: 'f', n: 1 })) {
      const free = S.board.cells.indexOf(-1);
      if (sel.n !== 1 || sel.from[0] !== 't' || !tryMove({ from: sel.from, to: 'c' + free, n: 1 })) S.selected = null;
    }
    return;
  }
  if (sel && spot.id !== sel.from && tryMove({ from: sel.from, to: spot.id, n: sel.n })) return;
  // Tapping a column with a longer selection than fits: say why
  if (sel && spot.id[0] === 't' && spot.id !== sel.from) {
    const col = S.board.cols[Number(spot.id.slice(1))];
    const cards = lifted(S.board, sel.from, sel.n);
    if (cards && (!col.length || fits(cards[0], col[col.length - 1]))) {
      S.message = `Only ${maxCarry(S.board, !col.length)} cards can move there now`;
      sound.tone(160, 0.12, 'square', 0.08);
      return;
    }
  }
  const n = spot.id[0] === 't' ? spot.n : 1;
  if (spot.id !== 'f' && n > 0 && lifted(S.board, spot.id, n)) {
    S.selected = { from: spot.id, n };
    S.hint = null;
    S.message = '';
    sound.click();
  } else {
    if (sel) sound.tone(160, 0.12, 'square', 0.08);
    S.selected = null;
  }
}

function onKey(key) {
  if (key === 'z' || key === 'u' || key === 'Backspace') { undo(); return true; }
  if (key === 'h') { showHint(); return true; }
  return false;
}

/** The pile under the keyboard cursor. */
function cursorSpot() {
  const c = S.cursor;
  if (c.row === 1) return { id: 't' + c.i, n: S.board.cols[c.i].length ? c.n : 0 };
  const cells = S.board.cells.length;
  return c.i < cells ? { id: 'c' + c.i, n: 1 } : { id: 'f', n: 1 };
}

function onPress(action) {
  const c = S.cursor;
  S.keyboard = true;
  if (action === 'fire') { choose(cursorSpot()); c.n = Math.max(1, Math.min(c.n, c.row ? runLength(S.board.cols[c.i]) : 1)); return; }
  const top = S.board.cells.length + 4;
  if (action === 'left' || action === 'right') {
    const count = c.row ? S.board.cols.length : top;
    c.i = (c.i + (action === 'right' ? 1 : count - 1)) % count;
    c.n = 1;
  } else if (action === 'up') {
    if (c.row === 1 && c.n < runLength(S.board.cols[c.i])) c.n++;
    else if (c.row === 1) { c.row = 0; c.i = Math.min(c.i, top - 1); c.n = 1; }
  } else if (action === 'down') {
    if (c.row === 0) { c.row = 1; c.i = Math.min(c.i, S.board.cols.length - 1); c.n = 1; }
    else if (c.n > 1) c.n--;
  }
}

const BUTTONS = { undo: () => ({ x: W - 250, y: H - 50, w: 112, h: 42 }), hint: () => ({ x: W - 126, y: H - 50, w: 112, h: 42 }) };
const within = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

function onPointer(type, x, y) {
  if (type === 'down') {
    S.keyboard = false;
    S.drag = null;
    if (within(BUTTONS.undo(), x, y)) { undo(); return; }
    if (within(BUTTONS.hint(), x, y)) { showHint(); return; }
    const spot = hitTest(x, y);
    if (!spot) { S.selected = null; return; }
    const before = S.selected;
    const sameAgain = before && spot.id === before.from && (spot.n === before.n || spot.id[0] === 'c');
    if (!sameAgain) choose(spot);
    const sel = S.selected;
    if (sel && sel.from === spot.id) {
      const col = spot.id[0] === 't' ? S.board.cols[Number(spot.id.slice(1))] : null;
      const p = cardPosition(sel.from, col ? col.length - sel.n : 0);
      S.drag = { dx: x - p.x, dy: y - p.y, x, y, sx: x, sy: y, moved: false, again: sameAgain, spot };
    }
    return;
  }
  const d = S.drag;
  if (!d) return;
  d.x = x;
  d.y = y;
  if (Math.hypot(x - d.sx, y - d.sy) > 9) d.moved = true;
  if (type !== 'up') return;
  S.drag = null;
  if (!d.moved) { if (d.again) choose(d.spot); return; }
  // Drop where the middle of the dragged card is
  const m = metrics();
  const target = hitTest(x - d.dx + m.cw / 2, y - d.dy + m.ch * 0.3) || hitTest(x, y);
  if (target && S.selected && target.id !== S.selected.from) tryMove({ from: S.selected.from, to: target.id, n: S.selected.n });
}

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const SUIT_COLORS = ['#14324a', '#c2412d', '#14324a', '#c2412d'];
const RANK_NAMES = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const shownAt = new Map();     // where each card is drawn: it glides to its place
let shownBoard = null;
let lastDraw = 0;

/** Suit shapes drawn as paths, so they look the same on every system. */
function drawSuit(c, suit, x, y, r) {
  c.fillStyle = SUIT_COLORS[suit];
  c.beginPath();
  if (suit === 1) {
    c.moveTo(x, y + r);
    c.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.7, y - r * 1.45, x, y - r * 0.45);
    c.bezierCurveTo(x + r * 0.7, y - r * 1.45, x + r * 1.7, y - r * 0.2, x, y + r);
  } else if (suit === 3) {
    c.moveTo(x, y - r * 1.15); c.lineTo(x + r * 0.85, y); c.lineTo(x, y + r * 1.15); c.lineTo(x - r * 0.85, y);
  } else if (suit === 0) {
    c.moveTo(x, y - r);
    c.bezierCurveTo(x + r * 1.7, y + r * 0.2, x + r * 0.7, y + r * 1.1, x, y + r * 0.35);
    c.bezierCurveTo(x - r * 0.7, y + r * 1.1, x - r * 1.7, y + r * 0.2, x, y - r);
  } else {
    for (const [dx, dy] of [[0, -0.5], [-0.52, 0.25], [0.52, 0.25]]) {
      c.moveTo(x + dx * r + r * 0.48, y + dy * r);
      c.arc(x + dx * r, y + dy * r, r * 0.48, 0, Math.PI * 2);
    }
  }
  c.fill();
  if (suit === 2) { c.beginPath(); c.arc(x, y, r * 0.25, 0, Math.PI * 2); c.fill(); }
  if (suit === 0 || suit === 2) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + r * 0.38, y + r * 1.1); c.lineTo(x - r * 0.38, y + r * 1.1); c.fill();
  }
}

function drawCard(c, card, x, y, mark) {
  const m = metrics();
  const s = m.cw / 92;
  c.fillStyle = 'rgba(5,25,40,.3)';
  roundRect(c, x + 1, y + 3, m.cw, m.ch, 9); c.fill();
  c.fillStyle = mark === 'sel' ? '#ffe9a3' : '#fbf6ea';
  roundRect(c, x, y, m.cw, m.ch, 9); c.fill();
  c.strokeStyle = mark === 'hint' ? '#ffb000' : mark === 'sel' ? '#d97706' : 'rgba(20,50,74,.35)';
  c.lineWidth = mark ? 4 : 1.2;
  c.stroke();
  const rank = rankOf(card);
  const suit = suitOf(card);
  c.fillStyle = SUIT_COLORS[suit];
  c.textAlign = 'left';
  c.font = `bold ${Math.round(30 * s + 1)}px ${INFO.font}`;
  c.fillText(RANK_NAMES[rank], x + 6 * s + 1, y + 30 * s + 1);
  drawSuit(c, suit, x + m.cw - 17 * s, y + 18 * s + 1, 11 * s);
  const cx = x + m.cw / 2;
  const cy = y + m.ch * 0.66;
  if (rank > 10) {
    // Harbour picture cards: a little boat, an anchor wheel, a lighthouse
    c.strokeStyle = SUIT_COLORS[suit];
    c.fillStyle = SUIT_COLORS[suit];
    c.lineWidth = 3 * s;
    c.beginPath();
    if (rank === 11) {
      c.moveTo(cx - 26 * s, cy + 8 * s); c.lineTo(cx + 26 * s, cy + 8 * s); c.lineTo(cx + 16 * s, cy + 22 * s); c.lineTo(cx - 16 * s, cy + 22 * s); c.closePath();
      c.fill(); c.beginPath(); c.moveTo(cx - 2 * s, cy + 4 * s); c.lineTo(cx - 2 * s, cy - 28 * s); c.lineTo(cx + 20 * s, cy + 2 * s); c.closePath(); c.fill();
    } else if (rank === 12) {
      c.arc(cx, cy, 17 * s, 0, Math.PI * 2);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 25 * s, cy + Math.sin(a) * 25 * s); }
      c.stroke();
    } else {
      c.moveTo(cx - 15 * s, cy + 24 * s); c.lineTo(cx - 8 * s, cy - 14 * s); c.lineTo(cx + 8 * s, cy - 14 * s); c.lineTo(cx + 15 * s, cy + 24 * s); c.closePath();
      c.fill(); c.fillRect(cx - 7 * s, cy - 25 * s, 14 * s, 9 * s);
      c.beginPath(); c.moveTo(cx - 28 * s, cy - 28 * s); c.lineTo(cx - 12 * s, cy - 21 * s); c.moveTo(cx + 28 * s, cy - 28 * s); c.lineTo(cx + 12 * s, cy - 21 * s); c.stroke();
    }
  } else {
    drawSuit(c, suit, cx, cy, 20 * s);
  }
}

function drawSlot(c, id, label, glow) {
  const m = metrics();
  const p = slotPosition(id);
  c.fillStyle = 'rgba(8,38,58,.28)';
  roundRect(c, p.x, p.y, m.cw, m.ch, 9); c.fill();
  c.strokeStyle = glow ? '#ffd257' : 'rgba(255,255,255,.55)';
  c.lineWidth = glow ? 4 : 2;
  c.setLineDash(id[0] === 'c' && !glow ? [7, 6] : []);
  c.stroke();
  c.setLineDash([]);
  if (label !== undefined) drawSuit(c, label, p.x + m.cw / 2, p.y + m.ch / 2, m.cw * 0.2);
}

function drawScene(c, time) {
  const m = metrics();
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#f6b98b'); sky.addColorStop(0.22, '#8fc3c9'); sky.addColorStop(0.6, '#2f7a91'); sky.addColorStop(1, '#154158');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,255,255,.16)';
  c.lineWidth = 2;
  const drift = reduceMotion ? 0 : time * 12;
  for (let row = 0; row < 9; row++) {
    const y = m.colTop + 20 + row * ((H - m.colTop) / 9);
    c.beginPath();
    for (let x = 0; x <= W; x += 15) c.lineTo(x, y + Math.sin((x + drift + row * 55) / 34) * 4);
    c.stroke();
  }
  // The quay behind the moorings and piers
  c.fillStyle = '#8a5a3b';
  c.fillRect(0, m.colTop - 22, W, 12);
  c.fillStyle = '#5f3b27';
  for (let x = 12; x < W; x += 74) c.fillRect(x, m.colTop - 16, 10, 20);
}

function drawGame(c, time) {
  const b = S.board;
  const m = metrics();
  const dt = Math.min(0.05, Math.max(0, time - lastDraw));
  lastDraw = time;
  if (shownBoard !== S) { shownAt.clear(); shownBoard = S; }
  drawScene(c, time);
  const hint = S.hint;
  const hintTo = (id) => !!hint && hint.to === id;
  b.cells.forEach((card, i) => drawSlot(c, 'c' + i, undefined, hintTo('c' + i)));
  for (let i = 0; i < 4; i++) drawSlot(c, 'f' + i, i, hint && hint.to === 'f');
  b.cols.forEach((col, i) => drawSlot(c, 't' + i, undefined, !col.length && hintTo('t' + i)));

  const later = [];       // gliding and dragged cards are drawn on top
  const place = (card, target, mark, dragged) => {
    let at = shownAt.get(card);
    if (!at || reduceMotion || dragged || game.silent) at = { x: target.x, y: target.y };
    else {
      const k = 1 - Math.exp(-dt * 22);
      at = { x: lerp(at.x, target.x, k), y: lerp(at.y, target.y, k) };
    }
    shownAt.set(card, at);
    if (dragged || Math.hypot(at.x - target.x, at.y - target.y) > 3) later.push([card, at, mark]);
    else drawCard(c, card, at.x, at.y, mark);
  };
  const drawPile = (id, cards) => cards.forEach((card, index) => {
    const fromTop = cards.length - index;
    let mark = '';
    if (S.selected && S.selected.from === id && fromTop <= S.selected.n) mark = 'sel';
    else if (hint && hint.from === id && fromTop <= hint.n) mark = 'hint';
    else if (hint && hint.to === id && fromTop === 1) mark = 'hint';
    let p = cardPosition(id, index);
    const dragged = mark === 'sel' && S.drag && S.drag.moved;
    if (dragged) p = { x: S.drag.x - S.drag.dx, y: S.drag.y - S.drag.dy + (S.selected.n - fromTop) * m.fan };
    place(card, p, mark, dragged);
  });
  b.found.forEach((top, suit) => {
    for (let r = Math.max(1, top - 1); r <= top; r++) place((r - 1) * 4 + suit, slotPosition('f' + suit), '', false);
  });
  b.cells.forEach((card, i) => { if (card >= 0) drawPile('c' + i, [card]); });
  b.cols.forEach((col, i) => drawPile('t' + i, col));
  for (const [card, at, mark] of later) drawCard(c, card, at.x, at.y, mark);

  if (S.keyboard) {
    const spot = cursorSpot();
    const id = spot.id === 'f' ? 'f' + (S.cursor.i - b.cells.length) : spot.id;
    const len = id[0] === 't' ? b.cols[S.cursor.i].length : 0;
    const p = cardPosition(id, len ? len - spot.n : 0);
    const h = len ? m.ch + (spot.n - 1) * fanOf(S.cursor.i) : m.ch;
    c.strokeStyle = '#fff';
    c.lineWidth = 3;
    roundRect(c, p.x - 4, p.y - 4, m.cw + 8, h + 8, 12); c.stroke();
  }

  c.fillStyle = 'rgba(6,28,44,.55)';
  roundRect(c, 14, H - 50, W - 276, 42, 21); c.fill();
  c.fillStyle = '#fdf3df';
  c.textAlign = 'center';
  c.font = `${m.tall ? 17 : 19}px ${INFO.font}`;
  c.fillText(S.message || S.level.name, 14 + (W - 276) / 2, H - 23, W - 296);
  for (const [key, label] of [['undo', '↶ Undo'], ['hint', 'Hint']]) {
    const r = BUTTONS[key]();
    c.fillStyle = '#f2a93b';
    roundRect(c, r.x, r.y, r.w, r.h, 21); c.fill();
    c.fillStyle = '#14324a';
    c.font = `bold 19px ${INFO.font}`;
    c.fillText(label, r.x + r.w / 2, r.y + 28);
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
  const bars = $('hud').offsetHeight + $('touch').offsetHeight + 20;
  const tall = window.innerHeight > window.innerWidth * 1.1;
  W = tall ? 600 : 900;
  H = tall ? clamp(Math.round(600 * (window.innerHeight - bars) / (window.innerWidth - 12)), 760, 1080) : 640;
  const scale = Math.max(0.2, Math.min((window.innerWidth - 12) / W, (window.innerHeight - bars) / H, 1.6));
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
