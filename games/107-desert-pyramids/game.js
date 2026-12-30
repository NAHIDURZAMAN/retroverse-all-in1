/* =========================================================
   107 · DESERT PYRAMIDS: game.js
   Pyramid solitaire among the dunes: lift away pairs of stone
   tablets that add up to 13 until the pyramid is gone.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 levels → 2 helpers and sound → 3 rules and solver
             → 4 turns and controls → 5 drawing and stars → 6–11 shared shell
   ========================================================= */
'use strict';

let W = 960;                 // the desert changes shape for tall (phone) screens
let H = 700;
const INFO = { id: 'desert-pyramids', font: 'Georgia, "Times New Roman", serif' };
const WIDE = { w: 960, h: 700 };

/* ---------------------------------------------------------
   1. Levels
   shape: which pyramid · suits: how many suits of ace to king are used
   passes: times through the draw pile (0 = no limit)
   deal: shuffle number · sol: one way to win (used for hints, stars and tests)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Dune', text: 'A small pyramid. Tap two open tablets that add up to 13. A king is 13 by itself.', shape: 'dune', suits: 2, passes: 0, deal: 107000,
    sol: 'd p8+w d d d d d p9+w p5 d d d p7+w p4 p2+p6 d d d d d d d d d d d p3+w d d p1+w p0+w' },
  { name: 'Camel Ridge', text: 'Five rows, and a shorter draw pile. Ace is 1, jack 11, queen 12.', shape: 'ridge', suits: 2, passes: 0, deal: 108005,
    sol: 'p12 d d p10+w d d d p11+w p6+p13 p8+w d d d d d d p7+w p3+p14 d d d d p9+w d p5+w d p4+w p1 d p2+w d p0+w' },
  { name: 'Twin Dunes', text: 'Two pyramids share one draw pile. Look at both before you spend a tablet.', shape: 'twins', suits: 3, passes: 0, deal: 109000,
    sol: 'p18 p12+p13 p6+p19 p11+p16 d w d p14+w d d d p15+w p7+p8 p2+p3 d w d d d d d p17+w p9+p10 d d d p0+w d d d d d d d d d p5+w d p4+w d d d d p1+w' },
  { name: 'The Step Tomb', text: 'Six rows, and only three trips through the draw pile.', shape: 'tomb', suits: 3, passes: 3, deal: 110000,
    sol: 'p15+p17 d w d d p16+w p11+p18 p12+p20 p7+w d p10+w d d p19+w d p14+w d d d d d p6+w d d d d d p13+w p9 d p3+w d d d p8+w p5 d d d p4+w d p1+w d p2+w d d d d d p0+w' },
  { name: 'The Great Pyramid', text: 'Seven rows and the whole deck. Turn the draw pile as often as you like.', shape: 'great', suits: 4, passes: 0, deal: 111005,
    sol: 'p27 p22+p26 d d d d w d d d p20+w d p24+w d w d d d w d d d p25+w p18+w d d d p23+w p17+p21 d d d d p15+w d d d d p19+w d d d d p12+w d d d d d d p14+w d p13+w d p8+w d d d d p9+w p5+p16 d d d d d p10+w d p11+w p6+w d d p7+w p4+w p2+p3 d p1+w p0+w' },
  { name: 'Three Sisters', text: 'Three peaks on one broad base. Three trips through the pile.', shape: 'sisters', suits: 4, passes: 3, deal: 112012,
    sol: 'p20+p24 p21+p23 d p18+w d p27+w d p11+w d p22+w d d d d p12+w d d d d p13+w d w d d p14+w d p26+w d p25+w p6+p16 d d w d p17+w d p19+w p9 p10+w p3+p15 p5+p7 d p1+w d p8+w d w d d d d d d p2+w d p4+w d p0+w' },
  { name: 'The Hourglass', text: 'Narrow in the middle: free the waist to reach the top half.', shape: 'hourglass', suits: 4, passes: 3, deal: 113000,
    sol: 'p22+p23 d p25+w d p18+w d d p21+w p17+p24 p19+w d d d d p20+w d d d w d d d p15+w d p16+w p13+p14 p12 d d p10+w d d w d d d d d d d d d p9+w d p11+w d p6+w d p5+w p0+p8 d d d d p4+w d d d p7+w p2 p1+p3' },
  { name: 'The Mesa', text: 'A wide, flat plateau of thirty tablets.', shape: 'mesa', suits: 4, passes: 3, deal: 114001,
    sol: 'p24 d p22+w d p26+w d d d p29+w d d d w d p23+w d d d d d d d w d p16+w d d d p28+w p21+p25 d p17+w p10+p15 p9+p27 p18+p20 p4+p14 d d d d d d p19+w p12+w d p11+w p5+p13 d p7+w d p0+w d p6+w p1+p8 p3 d d d d d p2+w' },
  { name: 'Sandstorm', text: 'The great pyramid again, with three trips through the pile.', shape: 'great', suits: 4, passes: 3, deal: 115004,
    sol: 'p21+p27 d d p22+w p15+p26 d d w d d d p20+w d d d p23+w d p24+w d d p25+w p18+w d d d d d d d d p16+w d p19+w p13+w d d d d d p17+w d d p11+w d d d p10+w d p14+w p9 d d d p6+w d p12+w d d d d p8+w d d p7+w p4 d p3+w p1+p5 p2 p0+w' },
  { name: 'Last Sunset', text: 'The great pyramid with only two trips. Every tablet counts.', shape: 'great', suits: 4, passes: 2, deal: 116007,
    sol: 'd d p23+w d p27+w d d p22+w d p21+w d d d d d p26+w d p16+w d d w d d w d w d d w d d p24+w p17+p25 p18+p20 p19+w p12+p14 d d d d d d p13+w p8+p11 d p7+w d p4+w d d d p9+w p5+p15 p2+w d p10+w d d p6+w p3+w d p1+w p0+w' },
];
const EXTRA = null;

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
   3. Rules (pure functions). A tablet is { id, r, s }: rank 1 = ace,
   11 jack, 12 queen, 13 king. A shape lists, row by row, where each
   tablet of the pyramid sits (in half tablet widths). A tablet is
   covered by the tablets one row lower, half a width to each side.
   A move is a short string:
     "d"      turn the draw pile (or gather it up again)
     "p5"     lift the king at pyramid place 5     "w"  lift the king on the waste
     "p3+p7"  lift a pair that makes 13            "p3+w"  pair with the waste
   --------------------------------------------------------- */
const run = (from, n) => Array.from({ length: n }, (_, i) => from + i * 2);
const SHAPES = {
  dune: [run(3, 1), run(2, 2), run(1, 3), run(0, 4)],
  ridge: [run(4, 1), run(3, 2), run(2, 3), run(1, 4), run(0, 5)],
  twins: [0, 1, 2, 3].map((r) => [...run(3 - r, r + 1), ...run(11 - r, r + 1)]),
  tomb: [0, 1, 2, 3, 4, 5].map((r) => run(5 - r, r + 1)),
  great: [0, 1, 2, 3, 4, 5, 6].map((r) => run(6 - r, r + 1)),
  sisters: [[3, 9, 15], [2, 4, 8, 10, 14, 16], run(1, 9), run(0, 10)],
  hourglass: [run(0, 5), run(1, 4), run(2, 3), run(3, 2), run(2, 3), run(1, 4), run(0, 5)],
  mesa: [run(4, 4), run(3, 5), run(2, 6), run(1, 7), run(0, 8)],
};

/** The places of a shape, each with the places that cover it. */
function placesOf(name) {
  const list = [];
  SHAPES[name].forEach((row, r) => row.forEach((x) => list.push({ x, row: r, over: [] })));
  for (const a of list) list.forEach((b, i) => { if (b.row === a.row + 1 && Math.abs(b.x - a.x) === 1) a.over.push(i); });
  return list;
}

function shuffled(list, seed) {
  const next = makeRandom(seed);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function dealState(level) {
  const deck = [];
  for (let s = 0; s < level.suits; s++) for (let r = 1; r <= 13; r++) deck.push({ id: deck.length, r, s });
  shuffled(deck, level.deal);
  const places = placesOf(level.shape);
  const pyr = deck.splice(0, places.length);
  return { level, places, pyr, stock: deck, waste: [], used: 0 };
}

/** Is there a tablet at place i with nothing lying on it? */
const isFree = (s, i) => !!s.pyr[i] && s.places[i].over.every((j) => !s.pyr[j]);
const topOf = (list) => list[list.length - 1];
const leftCount = (s) => s.pyr.reduce((n, c) => n + (c ? 1 : 0), 0);
const isWon = (s) => leftCount(s) === 0;
const canDraw = (s) => s.stock.length > 0 || (s.waste.length > 0 && (!s.level.passes || s.used + 1 < s.level.passes));

/** The tablet named by "p3" or "w", if it may be lifted now. */
function freeTablet(s, name) {
  if (name === 'w') return topOf(s.waste) || null;
  if (name[0] !== 'p') return null;
  const i = Number(name.slice(1));
  return isFree(s, i) ? s.pyr[i] : null;
}

/** Plays one move on a copy of the state. Returns null when the move is not allowed. */
function applyMove(state, move) {
  const next = Object.assign({}, state);
  if (move === 'd') {
    if (!canDraw(state)) return null;
    if (state.stock.length) {
      next.stock = state.stock.slice(0, -1);
      next.waste = state.waste.concat(topOf(state.stock));
    } else {
      next.stock = state.waste.slice().reverse();
      next.waste = [];
      next.used = state.used + 1;
    }
    return next;
  }
  const names = move.split('+');
  if (names.length > 2 || names[0] === names[1]) return null;
  const tablets = names.map((n) => freeTablet(state, n));
  if (tablets.some((t) => !t) || tablets.reduce((sum, t) => sum + t.r, 0) !== 13) return null;
  next.pyr = state.pyr.slice();
  for (const n of names) {
    if (n === 'w') next.waste = state.waste.slice(0, -1);
    else next.pyr[Number(n.slice(1))] = null;
  }
  return next;
}

/** Every allowed move, the most useful first. */
function listMoves(state) {
  const free = [];
  for (let i = 0; i < state.pyr.length; i++) if (isFree(state, i)) free.push(i);
  const w = topOf(state.waste);
  const kings = free.filter((i) => state.pyr[i].r === 13).map((i) => 'p' + i);
  if (w && w.r === 13) kings.push('w');
  const pairs = [];
  free.forEach((i, a) => free.slice(a + 1).forEach((j) => { if (state.pyr[i].r + state.pyr[j].r === 13) pairs.push(`p${i}+p${j}`); }));
  if (w) for (const i of free) if (state.pyr[i].r + w.r === 13) pairs.push(`p${i}+w`);
  return [...kings, ...pairs, ...(canDraw(state) ? ['d'] : [])];
}

/** A short text that is equal for equal positions. */
function stateKey(s) {
  const ids = (list) => list.map((c) => (c ? String.fromCharCode(48 + c.id) : ' ')).join('');
  return ids(s.pyr) + '/' + ids(s.stock) + '/' + ids(s.waste) + '/' + (s.level.passes ? s.used : 0);
}

/**
 * Depth-first search for a way to clear the pyramid.
 * Returns the list of moves, null if there is none, or undefined if it gave up.
 */
function solve(start, limit = 100000) {
  const seen = new Set();
  const path = [];
  let nodes = 0;
  const search = (s) => {
    if (isWon(s)) return true;
    if (++nodes > limit) return false;
    const key = stateKey(s);
    if (seen.has(key)) return false;
    seen.add(key);
    let moves = listMoves(s);
    if (moves.length && moves[0] !== 'd' && !moves[0].includes('+')) moves = [moves[0]];   // lifting a king never hurts
    for (const m of moves) {
      path.push(m);
      if (search(applyMove(s, m))) return true;
      path.pop();
    }
    return false;
  };
  if (search(start)) return path;
  return nodes > limit ? undefined : null;
}

/* ---------------------------------------------------------
   4. Turns and controls. S.state is the position (never changed
   in place), so undo only needs a list of old positions.
   A tablet on screen is named "p5" (pyramid), "w" (waste) or "s" (draw pile).
   --------------------------------------------------------- */
let S = null;
const STUCK = 'No moves left. Undo (U) or restart (R).';

function setupLevel(level) {
  S = {
    level, state: dealState(level), history: [], moves: 0, hints: 0, time: 0,
    sel: null, hint: null, cursor: 's', keyboard: false, message: '', messageTime: 0, flying: [], slide: 0,
  };
  // Remember the positions along one known solution: hints are best from there
  S.route = new Map();
  let s = S.state;
  for (const move of level.sol.split(' ')) {
    S.route.set(stateKey(s), move);
    s = applyMove(s, move);
    if (!s) break;
  }
}

function say(text) { S.message = text; S.messageTime = 4; }
const buzz = () => sound.tone(160, 0.12, 'square', 0.08);

/** Makes a move if it is allowed. Everything the player does ends up here. */
function play(move) {
  if (game.state !== 'playing') return false;
  const next = applyMove(S.state, move);
  if (!next) return false;
  const before = S.state;
  S.history.push(before);
  S.state = next;
  S.moves++;
  S.sel = null;
  S.hint = null;
  S.message = '';
  if (move === 'd') {
    sound.noise(0.09, 0.22, 2000);
    S.slide = reduceMotion ? 0 : 1;
  } else {
    const L = layout();
    for (const name of move.split('+')) {
      const at = L.where[name];
      const card = name === 'w' ? topOf(before.waste) : before.pyr[Number(name.slice(1))];
      if (!game.silent) S.flying.push({ card, x: at.x, y: at.y, time: reduceMotion ? 0.05 : 0.45 });
      burst(at.x + at.w / 2, at.y + at.h / 2, '#ffd98a', 9, 120, 4);
    }
    sound.tone(330 + (28 - leftCount(next)) * 14, 0.16, 'triangle', 0.2, 660 + (28 - leftCount(next)) * 14);
  }
  if (isWon(next)) finishGame();
  else if (!listMoves(next).length) say(STUCK);
  keepCursor();
  return true;
}

function undo() {
  if (game.state !== 'playing' || !S.history.length) return false;
  S.state = S.history.pop();
  S.moves++;                        // taking a move back is a move too
  S.sel = null;
  S.hint = null;
  S.message = '';
  S.flying.length = 0;
  sound.tone(330, 0.09, 'triangle', 0.12, 220);
  keepCursor();
  return true;
}

function finishGame() {
  const par = parFor(S.level);
  const stars = starsFor(S.moves, S.hints, par);
  const score = Math.max(100, 3000 + S.state.places.length * 40 - S.moves * 5 - Math.floor(S.time) - S.hints * 100);
  burst(W / 2, H * 0.35, '#ffd98a', 60, 320, 6);
  endLevel({ stars, score, title: 'The sands are clear!', reason: `${S.moves} moves in ${formatTime(S.time)}` });
}

function drawStock() {
  S.sel = null;
  if (!play('d')) { say(S.state.waste.length ? 'No more trips through the draw pile' : 'The draw pile is empty'); buzz(); }
}

/** A tap or Space on a tablet. */
function choose(name) {
  if (name === 's') { drawStock(); return; }
  const card = freeTablet(S.state, name);
  if (!card) {
    S.sel = null;
    if (name !== 'w') say('That tablet is still covered');
    buzz();
    return;
  }
  if (S.sel === name) { S.sel = null; return; }
  if (card.r === 13) { play(name); return; }
  if (S.sel && play(`${S.sel}+${name}`)) return;
  if (S.sel) say(`Those make ${freeTablet(S.state, S.sel).r + card.r}, not 13`);
  S.sel = name;
  sound.tone(600, 0.04, 'triangle', 0.1);
}

function showHint() {
  if (game.state !== 'playing') return;
  let move = S.route.get(stateKey(S.state));
  if (!move) {
    const found = solve(S.state, 20000);
    if (found === null) { say('No way through from here. Undo (U) a few moves.'); return; }
    move = found ? found[0] : listMoves(S.state)[0];
  }
  if (!move) { say(STUCK); return; }
  S.hints++;
  S.sel = null;
  S.hint = move === 'd' ? ['s'] : move.split('+');
  say(move === 'd' ? 'Hint: turn the draw pile' : 'Hint: lift the green tablets');
}

function updateGame(dt) {
  S.time += dt;
  if (S.messageTime > 0 && (S.messageTime -= dt) <= 0) S.message = '';
  if (S.slide > 0) S.slide = Math.max(0, S.slide - dt * 6);
  for (let i = S.flying.length - 1; i >= 0; i--) if ((S.flying[i].time -= dt) <= 0) S.flying.splice(i, 1);
}

const hudValues = () => [['Moves', S.moves], ['Time', formatTime(S.time)], ['Left', leftCount(S.state)]];

function onKey(key) {
  S.keyboard = true;
  if (key === 'h') { showHint(); return true; }
  if (key === 'u' || key === 'z') { undo(); return true; }
  if (key === 'd') { drawStock(); return true; }
  return false;
}

/** The places the keyboard can go: open tablets from left to right, then the two piles. */
function openNames() {
  const s = S.state;
  const open = [];
  for (let i = 0; i < s.pyr.length; i++) if (isFree(s, i)) open.push(i);
  open.sort((a, b) => s.places[a].x - s.places[b].x || s.places[a].row - s.places[b].row);
  return open.map((i) => 'p' + i);
}

function keepCursor() {
  if (S.cursor === 's' || S.cursor === 'w' || freeTablet(S.state, S.cursor)) return;
  S.cursor = openNames()[0] || 's';
}

function onPress(action) {
  S.keyboard = true;
  if (action === 'fire') { choose(S.cursor); return; }
  const open = openNames();
  const piles = ['s', 'w'];
  if (action === 'up') { if (piles.includes(S.cursor) && open.length) S.cursor = open[0]; return; }
  if (action === 'down') { if (!piles.includes(S.cursor)) S.cursor = 's'; return; }
  const row = piles.includes(S.cursor) ? piles : open;
  const at = row.indexOf(S.cursor);
  S.cursor = row[(at + (action === 'right' ? 1 : -1) + row.length) % row.length];
}

/** The tablet or pile under a point (the lowest row wins where two overlap). */
function hitTest(x, y) {
  const L = layout();
  const inside = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  if (inside(L.where.s)) return 's';
  if (inside(L.where.w)) return 'w';
  for (let i = S.state.pyr.length - 1; i >= 0; i--) if (S.state.pyr[i] && inside(L.where['p' + i])) return 'p' + i;
  return null;
}

/** Mouse and touch: tap a tablet, then its partner. */
function onPointer(type, x, y) {
  if (type !== 'down') return;
  S.keyboard = false;
  const L = layout();
  for (const b of L.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { if (b.id === 'undo') undo(); else showHint(); return; }
  }
  const name = hitTest(x, y);
  if (!name) { S.sel = null; return; }
  choose(name);
}

/* ---------------------------------------------------------
   5. Drawing: sandstone tablets under a desert evening
   --------------------------------------------------------- */
function layout() {
  const st = S.state;
  const tall = H > W;
  const gap = tall ? 5 : 8;
  const across = Math.max(...st.places.map((p) => p.x)) / 2 + 1;
  const rows = Math.max(...st.places.map((p) => p.row)) + 1;
  const barH = tall ? 80 : 52;
  const barY = H - barH - 10;
  const msgY = barY - (tall ? 56 : 0);
  const over = tall ? 0.62 : 0.52;                  // how much of a row shows above the next one
  const room = (tall ? msgY : barY) - 14 - 60;      // pyramid, piles and their captions
  const cw = Math.floor(Math.min(tall ? 112 : 96, (W - 20 - (across - 1) * gap) / across, room / (1.42 * (2 + (rows - 1) * over))));
  const ch = Math.round(cw * 1.42);
  const step = Math.round(ch * over);
  const unit = (cw + gap) / 2;
  const left = (W - (across * cw + (across - 1) * gap)) / 2;
  const height = ch + (rows - 1) * step;
  const topY = tall ? Math.max(20, (msgY - 40 - ch - height) / 2) : 14;
  const where = {};
  st.places.forEach((p, i) => { where['p' + i] = { x: left + p.x * unit, y: topY + p.row * step, w: cw, h: ch }; });
  const pileW = cw;
  const pileH = ch;
  const pileY = Math.min(msgY - pileH - (tall ? 40 : 26), topY + height + (tall ? 50 : 12));
  where.s = { x: W / 2 - pileW - 16, y: pileY, w: pileW, h: pileH };
  where.w = { x: W / 2 + 16, y: pileY, w: pileW, h: pileH };
  const bw = tall ? 340 : 150;
  const buttons = [
    { id: 'undo', text: 'Undo (U)', x: tall ? 12 : W - 2 * bw - 22, y: barY, w: bw, h: barH },
    { id: 'hint', text: 'Hint (H)', x: W - bw - 12, y: barY, w: bw, h: barH },
  ];
  const msg = tall ? { x: 12, y: msgY, w: W - 24, h: 48 } : { x: 12, y: barY, w: W - 2 * bw - 46, h: barH };
  return { tall, cw, ch, where, buttons, msg };
}

const RANK_NAMES = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const MARKS = ['#b3401e', '#1c6b82', '#6a3d8f', '#3f6b2a'];

/** The four desert signs that stand in for suits: sun, water drop, star and palm. s = size. */
function drawSign(c, suit, x, y, s) {
  const r = s / 2;
  c.fillStyle = c.strokeStyle = MARKS[suit];
  c.beginPath();
  if (suit === 0) {
    c.lineWidth = Math.max(1.5, s * 0.1);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      c.moveTo(x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66);
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.stroke();
    circle(c, x, y, r * 0.46); c.fill();
  } else if (suit === 1) {
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x + r * 1.1, y + r * 0.3, x, y + r);
    c.quadraticCurveTo(x - r * 1.1, y + r * 0.3, x, y - r);
    c.fill();
  } else if (suit === 2) {
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 - Math.PI / 2;
      const d = i % 2 ? r * 0.34 : r;
      c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.fill();
  } else {
    c.lineWidth = Math.max(1.5, s * 0.14);
    c.moveTo(x, y + r); c.quadraticCurveTo(x + r * 0.2, y + r * 0.2, x, y - r * 0.3);
    for (const d of [-1, 1]) {
      c.moveTo(x, y - r * 0.3); c.quadraticCurveTo(x + d * r * 0.6, y - r, x + d * r, y - r * 0.1);
      c.moveTo(x, y - r * 0.3); c.quadraticCurveTo(x + d * r * 0.5, y - r * 0.2, x + d * r * 0.7, y + r * 0.4);
    }
    c.stroke();
  }
}

function drawCard(c, card, b, open) {
  const { x, y, w, h } = b;
  c.fillStyle = 'rgba(40,15,30,.35)';
  roundRect(c, x + 2, y + 4, w, h, w * 0.12); c.fill();
  roundRect(c, x, y, w, h, w * 0.12);
  c.fillStyle = open ? '#fdecc0' : '#cfa872';
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = open ? '#9a6428' : '#7d5530';
  c.stroke();
  c.fillStyle = '#35190f';
  c.textAlign = 'left';
  c.font = `bold ${Math.round(w * 0.42)}px ${INFO.font}`;
  c.fillText(RANK_NAMES[card.r], x + w * 0.08, y + w * 0.4, w * 0.56);
  drawSign(c, card.s, x + w * 0.76, y + w * 0.24, w * 0.3);
  drawSign(c, card.s, x + w / 2, y + h * 0.68, w * 0.5);
  if (card.r === 1 || card.r > 10) {          // letters also say what they are worth
    c.fillStyle = '#35190f';
    c.textAlign = 'center';
    c.font = `${Math.round(w * 0.2)}px ${INFO.font}`;
    c.fillText(`= ${card.r}`, x + w / 2, y + w * 0.6);
  }
}

function ring(c, b, color, dash) {
  c.lineWidth = 5;
  c.strokeStyle = color;
  c.setLineDash(dash || []);
  roundRect(c, b.x - 3, b.y - 3, b.w + 6, b.h + 6, b.w * 0.14);
  c.stroke();
  c.setLineDash([]);
}

function drawDesert(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#24143f'); sky.addColorStop(0.45, '#8a3d5c'); sky.addColorStop(0.75, '#e08a4a'); sky.addColorStop(1, '#f0b362');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffe9b0';
  for (let i = 0; i < 40; i++) {
    c.globalAlpha = reduceMotion ? 0.6 : 0.45 + 0.4 * Math.sin(time * 1.5 + i);
    c.fillRect((i * 193) % W, (i * 71) % (H * 0.32), 2.5, 2.5);
  }
  c.globalAlpha = 0.85;
  circle(c, W * 0.86, H * 0.55, 54); c.fill();
  c.globalAlpha = 1;
  const dune = (base, amp, color, shift) => {
    c.fillStyle = color;
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 30; x += 30) c.lineTo(x, H * base + Math.sin(x / 150 + shift) * amp + Math.sin(x / 67 + shift * 2) * amp * 0.3);
    c.lineTo(W, H); c.fill();
  };
  dune(0.68, 38, '#b8663b', 1);
  dune(0.77, 30, '#9c5232', 3.4);
  dune(0.87, 24, '#7d4029', 5);
}

function drawGame(c, time) {
  const L = layout();
  const s = S.state;
  drawDesert(c, time);
  for (let i = 0; i < s.pyr.length; i++) if (s.pyr[i]) drawCard(c, s.pyr[i], L.where['p' + i], isFree(s, i));

  // Draw pile and waste
  const { s: stock, w: waste } = L.where;
  for (const b of [stock, waste]) {
    roundRect(c, b.x, b.y, b.w, b.h, b.w * 0.12);
    c.fillStyle = 'rgba(30,10,25,.35)'; c.fill();
    c.strokeStyle = 'rgba(255,225,160,.55)'; c.lineWidth = 2; c.stroke();
  }
  c.textAlign = 'center';
  if (s.stock.length) {
    roundRect(c, stock.x, stock.y, stock.w, stock.h, stock.w * 0.12);
    c.fillStyle = '#7b3f26'; c.fill();
    c.strokeStyle = '#ffd98a'; c.lineWidth = 2.5; c.stroke();
    // Card back: a little pyramid under the sun
    const cx = stock.x + stock.w / 2;
    c.fillStyle = '#ffd98a';
    c.beginPath(); c.moveTo(cx, stock.y + stock.h * 0.4); c.lineTo(cx + stock.w * 0.34, stock.y + stock.h * 0.78); c.lineTo(cx - stock.w * 0.34, stock.y + stock.h * 0.78); c.fill();
    circle(c, cx, stock.y + stock.h * 0.24, stock.w * 0.12); c.fill();
  } else {
    c.fillStyle = 'rgba(255,225,160,.85)';
    c.font = `bold ${Math.round(stock.w * 0.5)}px ${INFO.font}`;
    c.fillText(canDraw(s) ? '↻' : '✕', stock.x + stock.w / 2, stock.y + stock.h / 2 + stock.w * 0.17);
  }
  if (s.waste.length > 1) drawCard(c, s.waste[s.waste.length - 2], waste, true);
  if (s.waste.length) drawCard(c, topOf(s.waste), { x: waste.x - (waste.w + 32) * S.slide * S.slide, y: waste.y, w: waste.w, h: waste.h }, true);
  c.fillStyle = '#fff0cc';
  c.textAlign = 'center';
  c.font = `${L.tall ? 24 : 15}px ${INFO.font}`;
  const trips = S.level.passes ? ` · ${S.level.passes - s.used} trip${S.level.passes - s.used === 1 ? '' : 's'}` : '';
  const under = stock.y + stock.h + (L.tall ? 30 : 17);
  c.textAlign = 'right';
  c.fillText(`Draw (D): ${s.stock.length}${trips}`, stock.x + stock.w, under);
  c.textAlign = 'left';
  c.fillText('Make 13', waste.x, under);

  // Tablets on their way out
  for (const f of S.flying) {
    const t = clamp(f.time / 0.45, 0, 1);
    c.globalAlpha = t;
    drawCard(c, f.card, { x: f.x, y: f.y - (1 - t) * 60, w: L.where.p0.w, h: L.where.p0.h }, true);
  }
  c.globalAlpha = 1;

  if (S.sel) ring(c, L.where[S.sel], '#ffffff');
  if (S.hint) for (const name of S.hint) ring(c, L.where[name], '#3ee08a');
  if (S.keyboard && game.state === 'playing') ring(c, L.where[S.cursor], '#56d6ff', [9, 6]);

  const m = L.msg;
  c.fillStyle = 'rgba(36,14,30,.82)';
  roundRect(c, m.x, m.y, m.w, m.h, m.h / 2); c.fill();
  c.fillStyle = '#ffeec6';
  c.textAlign = 'center';
  c.font = `${L.tall ? 25 : 18}px ${INFO.font}`;
  c.fillText(S.message || S.level.name, m.x + m.w / 2, m.y + m.h / 2 + 7, m.w - 24);
  for (const b of L.buttons) {
    c.globalAlpha = b.id === 'undo' && !S.history.length ? 0.5 : 1;
    c.fillStyle = '#ffd98a';
    roundRect(c, b.x, b.y, b.w, b.h, b.h / 2); c.fill();
    c.fillStyle = '#35190f';
    c.font = `bold ${L.tall ? 28 : 19}px ${INFO.font}`;
    c.fillText(b.text, b.x + b.w / 2, b.y + b.h / 2 + 7);
    c.globalAlpha = 1;
  }
}

/* ---------- Stars ---------- */
/** par: move limits for 2 and 3 stars, set from the length of a known solution. */
function parFor(level) {
  const n = level.sol.split(' ').length;
  return [Math.ceil(n * 1.4 / 5) * 5 + 5, Math.ceil(n * 1.1 / 5) * 5];
}

function starsFor(moves, hints, par) {
  if (moves <= par[1] && hints === 0) return 3;
  return moves <= par[0] ? 2 : 1;
}

const starRules = (l) => ['Clear the pyramid', `Finish within ${parFor(l)[0]} moves`, `Finish within ${parFor(l)[1]} moves, without a hint`];

/* ---------------------------------------------------------
   6. Saving: unlocked level, stars and best score per level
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
   7. Screens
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
   8. Input: keyboard, on-screen buttons and the canvas itself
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
   9. Canvas size: a wide table on wide screens, a tall one on
   phones held upright, as large as fits and sharp
   --------------------------------------------------------- */
function resize() {
  const bars = $('hud').offsetHeight + $('touch').offsetHeight + 24;
  const availW = window.innerWidth - 16;
  const availH = Math.max(200, window.innerHeight - bars);
  const tall = window.innerWidth < window.innerHeight;
  W = tall ? 720 : WIDE.w;
  H = tall ? Math.round(clamp(720 * availH / availW, 900, 1500)) : WIDE.h;
  const scale = Math.max(0.2, Math.min(availW / W, availH / H, 1.6));
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
  $('hud').style.width = Math.max(Math.floor(W * scale), Math.min(window.innerWidth - 16, 340)) + 'px';
  canvas.width = Math.floor(W * scale * density);
  canvas.height = Math.floor(H * scale * density);
  view = canvas.width / W;
  if (S) { S.snap = true; S.drag = null; }
}
window.addEventListener('resize', resize);

/* ---------------------------------------------------------
   10. Main loop: the rules always move in equal steps of 1/120 s,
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
   11. Start-up
   --------------------------------------------------------- */
loadProgress();
updateSoundButtons();
setupLevel(LEVELS[0]);     // a first scene to show behind the menu
resize();
showMenu();
requestAnimationFrame(frame);
