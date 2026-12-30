/* =========================================================
   98 · MILL MASTERS: game.js
   Nine men's morris in a windmill yard, against Quill the owl
   or a friend. Plain JavaScript and canvas, no libraries.

   Sections: 1 levels · 2 helpers, sound, effects · 3 rules (pure)
             4 computer player · 5 turns and controls · 6 drawing
             7 saving, screens, input and the main loop
   ========================================================= */
'use strict';

const W = 720;
const H = 800;
const INFO = { id: 'mill-masters', font: '"Trebuchet MS", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Levels
   men: stones each · depth: how far Quill looks · slip: chance of a random move
   keep: stones you must still have for the second and third star
   board: a position to start from, 24 points (o yours, x Quill's),
          outer ring first, then middle, then inner, each clockwise from top left
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Grind', text: 'Six stones each. Line up three to make a mill, then take one of Quill’s stones.', men: 6, depth: 1, slip: 0.7, keep: [4, 5] },
  { name: 'Short Sacks', text: 'Seven stones each. When all are down, slide them along the lines.', men: 7, depth: 1, slip: 0.45, keep: [4, 6] },
  { name: 'The Full Yard', text: 'The classic nine stones. Down to three, a side may fly anywhere.', men: 9, depth: 2, slip: 0.4, keep: [5, 7] },
  { name: 'Owl Goes First', text: 'Quill places the first stone today. Block the pairs early.', men: 9, depth: 2, slip: 0.25, second: true, keep: [5, 7] },
  { name: 'Clipped Wings', text: 'Nobody flies. Trap your rival so it cannot move and you win.', men: 9, depth: 2, slip: 0.2, noFly: true, keep: [4, 7] },
  { name: 'Spare Stone', text: 'Quill has nine stones, you have only eight. Play it tidy.', men: 9, mine: 8, depth: 3, slip: 0.15, keep: [4, 6] },
  { name: 'Swinging Gate', text: 'A half-played game, your move. Find the mill that can open and close.', depth: 3, slip: 0.1, keep: [4, 5],
    board: 'oo.x...o' + 'x.xo.o..' + '.x.o.x..' },
  { name: 'Night Shift', text: 'Quill looks further ahead now. Keep your stones free to move.', men: 9, depth: 3, slip: 0.06, keep: [4, 6] },
  { name: 'Storm on the Hill', text: 'Quill moves first and hardly ever slips.', men: 9, depth: 4, slip: 0.03, second: true, keep: [3, 5] },
  { name: 'Master Miller', text: 'Quill at full strength. One careless stone is enough.', men: 9, depth: 5, slip: 0, keep: [3, 5] },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', men: 9, two: true, depth: 0, slip: 0 } };
const starRules = (l) => ['Win the game', `Win with ${l.keep[0]} stones or more left`, `Win with ${l.keep[1]} stones or more, without hint or undo`];

/* ---------------------------------------------------------
   2. Helpers, sound and effects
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
   3. Rules. 24 points: three square rings of eight.
   Point r*8+k: ring r (0 outer), k runs clockwise from the top left.
   A state is { b: points (0 empty, 1 you, 2 rival), hand, turn, fly }.
   A move is { from (-1 = place from hand), to, take (-1 = nothing) }.
   --------------------------------------------------------- */
const NEIGHBOURS = [];
const MILLS = [];
for (let r = 0; r < 3; r++) {
  for (let k = 0; k < 8; k++) {
    const list = [r * 8 + (k + 1) % 8, r * 8 + (k + 7) % 8];
    if (k % 2 === 1) {                       // the middle of a side also joins the next ring
      if (r > 0) list.push((r - 1) * 8 + k);
      if (r < 2) list.push((r + 1) * 8 + k);
    }
    NEIGHBOURS.push(list);
  }
  for (const k of [0, 2, 4, 6]) MILLS.push([r * 8 + k, r * 8 + k + 1, r * 8 + (k + 2) % 8]);
}
for (const k of [1, 3, 5, 7]) MILLS.push([k, 8 + k, 16 + k]);
const MILLS_AT = NEIGHBOURS.map((_, i) => MILLS.filter((m) => m.includes(i)));

function newState(level) {
  const b = new Array(24).fill(0);
  const hand = level.board ? [0, 0] : [level.mine || level.men, level.men];
  if (level.board) [...level.board].forEach((ch, i) => { b[i] = ch === 'o' ? 1 : ch === 'x' ? 2 : 0; });
  return { b, hand, turn: level.second ? 1 : 0, fly: !level.noFly };
}

const cloneState = (s) => ({ b: s.b.slice(), hand: s.hand.slice(), turn: s.turn, fly: s.fly });
const stateKey = (s) => s.b.join('') + s.turn + s.hand.join(',');
const onBoard = (s, p) => s.b.reduce((n, v) => n + (v === p + 1 ? 1 : 0), 0);
const stonesOf = (s, p) => onBoard(s, p) + s.hand[p];
const inMill = (b, i) => b[i] !== 0 && MILLS_AT[i].some((m) => m.every((j) => b[j] === b[i]));
const canFly = (s, p) => s.fly && s.hand[p] === 0 && onBoard(s, p) === 3;

/** The stones player p may take: not in a mill, unless every stone is in one. */
function takeable(s, p) {
  const all = [];
  for (let i = 0; i < 24; i++) if (s.b[i] === 2 - p) all.push(i);
  const free = all.filter((i) => !inMill(s.b, i));
  return free.length ? free : all;
}

/** Where a stone of the player to move can go from a point. */
function targetsOf(s, from) {
  const open = canFly(s, s.turn) ? s.b.map((_, i) => i) : NEIGHBOURS[from];
  return open.filter((i) => s.b[i] === 0);
}

/** Would this place or slide close a mill? */
function closesMill(s, from, to) {
  const me = s.turn + 1;
  return MILLS_AT[to].some((m) => m.every((j) => j === to || (j !== from && s.b[j] === me)));
}

function legalMoves(s) {
  const p = s.turn;
  const list = [];
  let victims = null;
  const add = (from, to) => {
    if (!closesMill(s, from, to)) { list.push({ from, to, take: -1 }); return; }
    if (!victims) victims = takeable(s, p);
    if (!victims.length) list.push({ from, to, take: -1 });
    for (const take of victims) list.push({ from, to, take });
  };
  if (s.hand[p] > 0) {
    for (let i = 0; i < 24; i++) if (s.b[i] === 0) add(-1, i);
  } else {
    for (let i = 0; i < 24; i++) if (s.b[i] === p + 1) for (const to of targetsOf(s, i)) add(i, to);
  }
  return list;
}

/** Plays a move on a copy of the state. The original is never changed. */
function playMove(s, m) {
  const next = cloneState(s);
  if (m.from < 0) next.hand[s.turn]--; else next.b[m.from] = 0;
  next.b[m.to] = s.turn + 1;
  if (m.take >= 0) next.b[m.take] = 0;
  next.turn = 1 - s.turn;
  return next;
}

/** True if the side to move has lost: too few stones, or nowhere to go. */
function hasLost(s) {
  const p = s.turn;
  if (stonesOf(s, p) < 3) return true;
  if (s.hand[p] > 0) return false;
  const fly = canFly(s, p);
  for (let i = 0; i < 24; i++) {
    if (s.b[i] !== p + 1) continue;
    if (fly || NEIGHBOURS[i].some((j) => s.b[j] === 0)) return false;
  }
  return true;
}

/* ---------------------------------------------------------
   4. Computer player: negamax with alpha-beta pruning,
   searching one move deeper each round until its budget is spent.
   --------------------------------------------------------- */
const WIN = 100000;

/** How good the position is for the side to move. */
function evaluate(s) {
  const b = s.b;
  const me = s.turn + 1;
  let score = 0;
  for (const m of MILLS) {
    let mine = 0;
    let theirs = 0;
    for (const i of m) { if (b[i] === me) mine++; else if (b[i]) theirs++; }
    if (!theirs) score += mine === 3 ? 26 : mine === 2 ? 14 : 0;
    if (!mine) score -= theirs === 3 ? 26 : theirs === 2 ? 14 : 0;
  }
  for (let i = 0; i < 24; i++) {
    if (!b[i]) continue;
    let free = 0;
    for (const j of NEIGHBOURS[i]) if (!b[j]) free++;
    const worth = 110 + free * 4 - (free === 0 ? 6 : 0);
    score += b[i] === me ? worth : -worth;
  }
  return score + (s.hand[s.turn] - s.hand[1 - s.turn]) * 110;
}

let nodes = 0;
function search(s, depth, alpha, beta, ply, budget) {
  nodes++;
  if (hasLost(s)) return -WIN + ply;
  if (depth <= 0 || nodes > budget) return evaluate(s);
  const moves = legalMoves(s);
  moves.sort((x, y) => (y.take >= 0) - (x.take >= 0));     // try captures first: more cut-offs
  for (const m of moves) {
    const value = -search(playMove(s, m), depth - 1, -beta, -alpha, ply + 1, budget);
    if (value >= beta) return value;
    if (value > alpha) alpha = value;
  }
  return alpha;
}

/** The best move found. seen: positions already played, which it avoids repeating. */
function bestMove(s, depth, budget = 120000, seen = {}) {
  let moves = legalMoves(s).map((m) => ({ m, v: 0, tie: random() }));
  nodes = 0;
  for (let d = 1; d <= depth; d++) {
    let alpha = -Infinity;
    const scored = [];
    for (const entry of moves) {
      const next = playMove(s, entry.m);
      const repeat = seen[stateKey(next)] ? 60 : 0;
      const v = -search(next, d - 1, -Infinity, -(alpha - 1 + repeat), 1, budget) - repeat;
      if (nodes > budget && d > 1) break;
      scored.push({ m: entry.m, v, tie: entry.tie });
      if (v > alpha) alpha = v;
    }
    if (nodes > budget && d > 1) {
      // Keep the unfinished round only if it already found something better
      const top = scored.sort((x, y) => y.v - x.v || x.tie - y.tie)[0];
      return top && top.v > -WIN / 2 ? top.m : moves[0].m;
    }
    moves = scored.sort((x, y) => y.v - x.v || x.tie - y.tie);
  }
  return moves[0].m;
}

function chooseMove(s, level, seen) {
  if (random() < level.slip) {
    const moves = legalMoves(s);
    const takes = moves.filter((m) => m.take >= 0);
    return pick(takes.length ? takes : moves);     // even a careless owl takes what it can
  }
  return bestMove(s, level.depth, 120000, seen);
}

/* ---------------------------------------------------------
   5. Turns and controls. S holds the game being played.
   --------------------------------------------------------- */
let S = null;
const SLIDE_TIME = reduceMotion ? 0.05 : 0.32;
const QUIET_LIMIT = 60;          // turns without a capture before a draw

function setupLevel(level) {
  const state = newState(level);
  S = {
    level, state, selected: -1, pending: null, anim: null, think: 0.7, cursor: 0, hover: -1,
    hint: null, helped: false, quiet: 0, plies: 0, seen: { [stateKey(state)]: 1 }, history: [],
    message: '',
  };
  S.message = isHuman() ? turnText() : 'Quill starts';
}

const isHuman = () => S.state.turn === 0 || S.level.two;
const nameOf = (p) => (S.level.two ? 'Player ' + (p + 1) : p === 0 ? 'You' : 'Quill');

function turnText() {
  const s = S.state;
  const who = S.level.two ? nameOf(s.turn) + ': ' : '';
  if (S.pending) return who + 'Mill! Take a marked stone';
  if (s.hand[s.turn] > 0) return who + 'Place a stone';
  return who + (canFly(s, s.turn) ? 'Fly: move to any empty point' : 'Slide a stone');
}

/** The human picks a point: place, select, move or take, depending on the moment. */
function choose(i) {
  if (game.state !== 'playing' || S.anim || !isHuman() || i < 0) return false;
  const s = S.state;
  if (S.pending) {
    if (!takeable(s, s.turn).includes(i)) return false;
    commit({ from: S.pending.from, to: S.pending.to, take: i }, false);
    return true;
  }
  let from = -1;
  if (s.hand[s.turn] === 0) {
    if (s.b[i] === s.turn + 1) {
      S.selected = S.selected === i ? -1 : i;
      sound.tone(440, 0.05, 'triangle', 0.14);
      return true;
    }
    from = S.selected;
    if (from < 0 || !targetsOf(s, from).includes(i)) return false;
  } else if (s.b[i] !== 0) return false;
  S.hint = null;
  if (closesMill(s, from, i) && takeable(s, s.turn).length) {
    S.pending = { from, to: i };
    S.selected = -1;
    S.message = turnText();
    sound.tone(523, 0.2, 'triangle', 0.2, 784);
    return true;
  }
  commit({ from, to: i, take: -1 }, true);
  return true;
}

/** Makes a whole move. slide: show the stone travelling first. */
function commit(move, slide) {
  if (isHuman()) S.history.push({ state: cloneState(S.state), quiet: S.quiet, plies: S.plies, seen: { ...S.seen } });
  S.selected = -1;
  S.hint = null;
  S.anim = { move, t: slide ? 0 : SLIDE_TIME };
  S.pending = null;
  sound.noise(0.07, 0.25, 900);
}

function updateGame(dt) {
  if (S.anim) {
    S.anim.t += dt;
    if (S.anim.t >= SLIDE_TIME) land();
    return;
  }
  if (!isHuman()) {
    S.think -= dt;
    if (S.think <= 0) commit(chooseMove(S.state, S.level, S.seen), true);
  }
}

function land() {
  const m = S.anim.move;
  const mover = S.state.turn;
  const placing = m.from < 0;
  S.anim = null;
  S.state = playMove(S.state, m);
  S.plies++;
  S.think = 0.6;
  S.quiet = m.take >= 0 || placing ? 0 : S.quiet + 1;
  sound.tone(placing ? 300 : 260, 0.09, 'triangle', 0.2, 220);
  if (m.take >= 0) {
    const p = pointXY(m.take);
    burst(p.x, p.y, mover === 0 ? '#c8553d' : '#f4ead2', 18);
    floatText('Mill!', p.x, p.y - 34, '#ffe08a');
    sound.tone(392, 0.25, 'square', 0.1, 784);
  }
  const key = stateKey(S.state);
  S.seen[key] = (S.seen[key] || 0) + 1;
  if (hasLost(S.state)) { endGame(mover); return; }
  if (S.seen[key] >= 3 || S.quiet >= QUIET_LIMIT) { endGame(-1); return; }
  S.message = isHuman() ? turnText() : 'Quill is thinking…';
  if (m.take >= 0 && !S.level.two) S.message = mover === 0 ? 'You took a stone!' : 'Quill took a stone. ' + turnText();
}

function starsFor(left, level, helped) {
  if (left >= level.keep[1] && !helped) return 3;
  return left >= level.keep[0] ? 2 : 1;
}

/** winner: 0, 1, or -1 for a draw. */
function endGame(winner) {
  const s = S.state;
  const reason = winner < 0 ? 'Too long without a capture, or the same position three times.'
    : stonesOf(s, 1 - winner) < 3 ? `${nameOf(1 - winner)}: only two stones left.` : `${nameOf(1 - winner)}: no stone can move.`;
  if (S.level.two) {
    endLevel({ stars: 1, score: 0, title: winner < 0 ? 'A draw!' : nameOf(winner) + ' wins!', reason });
    return;
  }
  const left = stonesOf(s, 0);
  const stars = winner === 0 ? starsFor(left, S.level, S.helped) : 0;
  endLevel({
    stars, score: winner === 0 ? 1000 + left * 100 + Math.max(0, 120 - S.plies) * 5 : 0,
    title: winner < 0 ? 'A draw!' : winner === 0 ? 'You win!' : 'Quill wins!', reason,
  });
}

function undo() {
  if (game.state !== 'playing' || S.anim || !isHuman()) return;
  if (S.pending) { S.pending = null; S.message = turnText(); return; }
  const last = S.history.pop();
  if (!last) return;
  Object.assign(S, last, { selected: -1, hint: null, helped: true });
  S.message = turnText();
  sound.tone(300, 0.1, 'sine', 0.15, 200);
}

function showHint() {
  if (game.state !== 'playing' || S.anim || !isHuman() || S.pending) return;
  S.hint = bestMove(S.state, 4, 100000, S.seen);
  S.helped = true;
  S.selected = S.hint.from;
  S.message = S.hint.take >= 0 ? 'Hint: go to the glowing point and take the ringed stone' : 'Hint: try the glowing point';
}

function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  if (key === 'z' || key === 'Backspace') { undo(); return true; }
  return false;
}

/** The nearest point in the pressed direction, so arrows walk the board naturally. */
function neighbourInDirection(from, action) {
  const a = pointXY(from);
  const dx = action === 'left' ? -1 : action === 'right' ? 1 : 0;
  const dy = action === 'up' ? -1 : action === 'down' ? 1 : 0;
  let best = from;
  let bestCost = Infinity;
  for (let i = 0; i < 24; i++) {
    const p = pointXY(i);
    const along = (p.x - a.x) * dx + (p.y - a.y) * dy;
    const across = Math.abs((p.x - a.x) * dy) + Math.abs((p.y - a.y) * dx);
    if (along > 1 && along + across * 2.5 < bestCost) { bestCost = along + across * 2.5; best = i; }
  }
  return best;
}

function onPress(action) {
  if (!isHuman()) return;
  S.hover = -1;
  if (action === 'fire') { choose(S.cursor); return; }
  S.cursor = neighbourInDirection(S.cursor, action);
  S.keyboard = true;
}

const BUTTONS = [
  { x: 430, y: 736, w: 125, h: 50, label: '↶ Undo (Z)', run: () => undo() },
  { x: 567, y: 736, w: 125, h: 50, label: 'Hint (H)', run: () => showHint() },
];

function onPointer(type, x, y) {
  S.hover = -1;
  for (let i = 0; i < 24; i++) {
    const p = pointXY(i);
    if (Math.hypot(p.x - x, p.y - y) < 44) S.hover = i;
  }
  if (type !== 'down') return;
  S.keyboard = false;
  if (S.hover >= 0) { S.cursor = S.hover; choose(S.hover); return; }
  for (const b of BUTTONS) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) b.run();
}

const hudValues = () => [
  [nameOf(0), stonesOf(S.state, 0)], [nameOf(1), stonesOf(S.state, 1)], ['Turn', nameOf(S.state.turn)],
];

/* ---------------------------------------------------------
   6. Drawing
   --------------------------------------------------------- */
const CENTER = { x: 360, y: 415 };
const HALF = [270, 180, 90];
const STEPS = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];

function pointXY(i) {
  const half = HALF[Math.floor(i / 8)];
  const [dx, dy] = STEPS[i % 8];
  return { x: CENTER.x + dx * half, y: CENTER.y + dy * half };
}

function drawStone(c, x, y, player, r = 30) {
  c.fillStyle = 'rgba(0,0,0,.35)';
  circle(c, x + 2, y + 5, r); c.fill();
  c.fillStyle = player === 0 ? '#f4ead2' : '#c8553d';
  circle(c, x, y, r); c.fill();
  c.strokeStyle = player === 0 ? '#9a8a66' : '#6e2416';
  c.lineWidth = 3;
  circle(c, x, y, r - 2); c.stroke();
  // Each side has its own mark, so colour is not the only difference
  c.lineWidth = r / 9;
  if (player === 0) {
    circle(c, x, y, r * 0.45); c.stroke();
  } else {
    c.beginPath();
    for (const [dx, dy] of [[1, 0], [0, 1]]) { c.moveTo(x - dx * r * 0.5, y - dy * r * 0.5); c.lineTo(x + dx * r * 0.5, y + dy * r * 0.5); }
    c.stroke();
  }
}

function drawScene(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#16233f'); sky.addColorStop(0.6, '#3d5a73'); sky.addColorStop(1, '#27463a');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#f7f1cf';
  circle(c, 660, 46, 22); c.fill();
  // The windmill
  c.fillStyle = '#1c2b38';
  c.beginPath(); c.moveTo(42, 130); c.lineTo(56, 52); c.lineTo(92, 52); c.lineTo(106, 130); c.fill();
  c.strokeStyle = '#e9dcb8';
  c.lineWidth = 6;
  const turn = reduceMotion ? 0.5 : time * 0.6;
  for (let i = 0; i < 4; i++) {
    const a = turn + i * Math.PI / 2;
    c.beginPath(); c.moveTo(74, 54); c.lineTo(74 + Math.cos(a) * 48, 54 + Math.sin(a) * 48); c.stroke();
  }
  // Quill the owl
  if (!S.level.two) {
    const blink = !reduceMotion && time % 4 < 0.15;
    c.fillStyle = '#8a6a48';
    circle(c, 590, 76, 26); c.fill();
    c.beginPath(); c.moveTo(566, 66); c.lineTo(568, 40); c.lineTo(588, 54); c.moveTo(614, 66); c.lineTo(612, 40); c.lineTo(592, 54); c.fill();
    for (const dx of [-10, 10]) {
      c.fillStyle = '#ffe9a8';
      circle(c, 590 + dx, 70, 9); c.fill();
      c.fillStyle = '#20150c';
      c.fillRect(590 + dx - 4, blink ? 69 : 66, 8, blink ? 2 : 8);
    }
    c.fillStyle = '#e0a030';
    c.beginPath(); c.moveTo(585, 80); c.lineTo(595, 80); c.lineTo(590, 90); c.fill();
  }
}

function drawGame(c, time) {
  const s = S.state;
  drawScene(c, time);
  c.textAlign = 'center';
  // Stones still in hand
  for (const p of [0, 1]) {
    for (let k = 0; k < s.hand[p]; k++) drawStone(c, p === 0 ? 160 + k * 22 : 500 - k * 22, p === 0 ? 40 : 90, p, 14);
  }

  c.fillStyle = 'rgba(0,0,0,.35)';
  roundRect(c, 46, 109, 628, 628, 28); c.fill();
  const wood = c.createLinearGradient(0, 100, 0, 728);
  wood.addColorStop(0, '#b98a52'); wood.addColorStop(1, '#8b5f34');
  c.fillStyle = wood;
  roundRect(c, 46, 101, 628, 628, 28); c.fill();

  c.strokeStyle = '#3d2614';
  c.lineWidth = 7;
  c.lineCap = 'round';
  for (const half of HALF) c.strokeRect(CENTER.x - half, CENTER.y - half, half * 2, half * 2);
  for (const k of [1, 3, 5, 7]) {
    const a = pointXY(k);
    const b = pointXY(16 + k);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
  }
  // Glow along finished mills
  c.strokeStyle = 'rgba(255,224,138,.75)';
  c.lineWidth = 9;
  for (const m of MILLS) {
    if (!s.b[m[0]] || !m.every((i) => s.b[i] === s.b[m[0]])) continue;
    const a = pointXY(m[0]);
    const b = pointXY(m[2]);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
  }

  const active = game.state === 'playing' && isHuman() && !S.anim;
  const victims = active && S.pending ? takeable(s, s.turn) : [];
  const targets = active && !S.pending && S.selected >= 0 ? targetsOf(s, S.selected) : [];
  const moving = S.anim ? S.anim.move : S.pending;
  for (let i = 0; i < 24; i++) {
    const p = pointXY(i);
    c.fillStyle = '#3d2614';
    circle(c, p.x, p.y, 11); c.fill();
    if (s.b[i] && !(moving && moving.from === i)) drawStone(c, p.x, p.y, s.b[i] - 1);
    if (targets.includes(i)) { c.fillStyle = 'rgba(255,240,180,.8)'; circle(c, p.x, p.y, 13); c.fill(); }
    const ring = (color, width, r) => { c.strokeStyle = color; c.lineWidth = width; circle(c, p.x, p.y, r); c.stroke(); };
    if (victims.includes(i)) ring('#ff4d3d', 5, 37);
    if (S.selected === i) ring('#fff27a', 5, 36);
    if (S.hint && S.hint.to === i) ring('#7dffb0', 6, 27);
    if (S.hint && S.hint.take === i) ring('#7dffb0', 4, 40);
    if (active && (S.hover === i || (S.keyboard && S.cursor === i))) ring('#ffffff', 3, 42);
  }
  if (S.pending) { const p = pointXY(S.pending.to); drawStone(c, p.x, p.y, s.turn); }
  if (S.anim) {
    const m = S.anim.move;
    const b = pointXY(m.to);
    const a = m.from >= 0 ? pointXY(m.from) : { x: b.x, y: b.y - 60 };
    const t = clamp(S.anim.t / SLIDE_TIME, 0, 1);
    drawStone(c, lerp(a.x, b.x, t), lerp(a.y, b.y, t), s.turn);
  }

  c.fillStyle = 'rgba(10,18,32,.75)';
  roundRect(c, 20, 736, 400, 50, 25); c.fill();
  c.fillStyle = '#fdf3d6';
  c.font = '19px ' + INFO.font;
  c.fillText(S.message, 220, 768, 372);
  for (const b of BUTTONS) {
    c.fillStyle = '#e9c46a';
    roundRect(c, b.x, b.y, b.w, b.h, 25); c.fill();
    c.fillStyle = '#2b2110';
    c.font = 'bold 18px ' + INFO.font;
    c.fillText(b.label, b.x + b.w / 2, b.y + 32);
  }
}

/* ---------------------------------------------------------
   7. Saving: unlocked level, stars and best score per level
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
