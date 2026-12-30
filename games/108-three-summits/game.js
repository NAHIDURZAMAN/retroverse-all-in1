/* =========================================================
   108 · THREE SUMMITS: game.js
   A three-peaks card patience on a mountain at dawn.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → rules (pure functions)
             → solver → turns and controls → layout and drawing
             → shared shell
   ========================================================= */
'use strict';

let W = 960;                 // the table changes shape for tall (phone) screens
let H = 700;
const INFO = { id: 'three-summits', font: '"Trebuchet MS", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels
   shape: which mountain (see SHAPES) · stock: cards in the pack
   wrap: may a king and an ace follow each other · hidden: covered cards face down
   undos: undo steps allowed · keep: pack cards left over for 2 and 3 stars
   eager: how long the chains of the built-in solution are (easier when high)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Base Camp', text: 'Three little hills. Play a card that is one higher or one lower than the top of your pile.', shape: 'hills', stock: 10, wrap: true, hidden: false, undos: 99, keep: [3, 6], eager: 0.92, seed: 11 },
  { name: 'Pine Trail', text: 'Taller hills. A card is free when nothing lies on top of it.', shape: 'ridges', stock: 14, wrap: true, hidden: false, undos: 99, keep: [3, 7], eager: 0.9, seed: 23 },
  { name: 'Three Sisters', text: 'The full three peaks. Kings and aces still follow each other.', shape: 'peaks', stock: 20, wrap: true, hidden: false, undos: 99, keep: [4, 9], eager: 0.9, seed: 37 },
  { name: 'Morning Mist', text: 'Covered cards now lie face down until you free them.', shape: 'peaks', stock: 19, wrap: true, hidden: true, undos: 99, keep: [3, 7], eager: 0.88, seed: 41 },
  { name: 'Steep Scree', text: 'No more going round the corner: nothing follows a king except a queen.', shape: 'peaks', stock: 18, wrap: false, hidden: false, undos: 10, keep: [2, 6], eager: 0.85, seed: 53 },
  { name: 'Cloud Line', text: 'Hidden cards, a lighter pack and only eight undos.', shape: 'peaks', stock: 18, wrap: true, hidden: true, undos: 8, keep: [2, 4], eager: 0.84, seed: 67 },
  { name: 'The Long Ridge', text: 'A mountain five cards deep. Think about which branch to open.', shape: 'massif', stock: 12, wrap: true, hidden: false, undos: 8, keep: [2, 5], eager: 0.95, seed: 71 },
  { name: 'Thin Air', text: 'Hidden cards and no corner turns. Count what has gone before you choose.', shape: 'peaks', stock: 16, wrap: false, hidden: true, undos: 6, keep: [2, 5], eager: 0.82, seed: 83 },
  { name: 'Whiteout', text: 'The deep mountain, face down.', shape: 'massif', stock: 12, wrap: true, hidden: true, undos: 5, keep: [2, 4], eager: 0.95, seed: 97 },
  { name: 'The Summit', text: 'Deep, hidden, no corner turns and just three undos. Plant your flag!', shape: 'massif', stock: 11, wrap: false, hidden: true, undos: 3, keep: [2, 4], eager: 0.94, seed: 101 },
];
const EXTRA = null;
const starRules = (l) => ['Clear the mountain', `Keep ${l.keep[0]} cards or more in the pack`, `Keep ${l.keep[1]} or more, without a hint`];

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
   Rules. A card is a number 0…51: rank = card % 13 + 1,
   suit = card / 13. A mountain is a list of places; x counts
   half cards from the left, row counts from the top. A place
   is free when the cards below it (row + 1, x ± 1) are gone.
   --------------------------------------------------------- */
const rankOf = (card) => (card % 13) + 1;
const suitOf = (card) => Math.floor(card / 13);
const RANK_NAMES = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['♠', '♥', '♣', '♦'];

const SHAPES = {
  hills: [[2, 8, 14], [1, 3, 7, 9, 13, 15]],
  ridges: [[3, 9, 15], [2, 4, 8, 10, 14, 16], [1, 3, 5, 7, 9, 11, 13, 15, 17]],
  peaks: [[3, 9, 15], [2, 4, 8, 10, 14, 16], [1, 3, 5, 7, 9, 11, 13, 15, 17], [0, 2, 4, 6, 8, 10, 12, 14, 16, 18]],
  massif: [[3, 9, 15], [2, 4, 8, 10, 14, 16], [1, 3, 5, 7, 9, 11, 13, 15, 17], [0, 2, 4, 6, 8, 10, 12, 14, 16, 18], [1, 3, 5, 7, 9, 11, 13, 15, 17]],
};

/** The places of a mountain, each with the list of places lying on top of it. */
function shapeOf(name) {
  const places = [];
  SHAPES[name].forEach((row, r) => row.forEach((x) => places.push({ x, row: r })));
  for (const p of places) {
    p.over = [];
    places.forEach((q, j) => { if (q.row === p.row + 1 && Math.abs(q.x - p.x) === 1) p.over.push(j); });
  }
  return places;
}

const follows = (a, b, wrap) => {
  const d = Math.abs(rankOf(a) - rankOf(b));
  return d === 1 || (wrap && d === 12);
};
/** Is place i uncovered? gone[j] is true when place j has been cleared. */
const isFree = (places, gone, i) => !gone[i] && places[i].over.every((j) => gone[j]);

/**
 * Deals a level so that it can always be cleared: the game is played
 * forwards on an empty mountain, and every card is chosen to fit the
 * move being made. The same moves are the built-in solution.
 */
function makeDeal(level) {
  const places = shapeOf(level.shape);
  for (let attempt = 0; attempt < 5000; attempt++) {
    const rnd = makeRandom(level.seed * 1000 + attempt);
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const tableau = new Array(places.length).fill(-1);
    const gone = new Array(places.length).fill(false);
    const first = deck.pop();
    const stock = [];
    const solution = [];
    let top = first;
    let left = places.length;
    while (left > 0 && stock.length <= level.stock - level.keep[1]) {
      const free = places.map((_, i) => i).filter((i) => isFree(places, gone, i));
      const fits = deck.filter((c) => follows(c, top, level.wrap));
      if (fits.length && rnd() < level.eager) {
        const at = free[Math.floor(rnd() * free.length)];
        top = fits[Math.floor(rnd() * fits.length)];
        deck.splice(deck.indexOf(top), 1);
        tableau[at] = top;
        gone[at] = true;
        left--;
        solution.push(at);
      } else {
        if (!deck.length) break;
        top = deck.pop();
        stock.push(top);
        solution.push('d');
      }
    }
    if (left === 0 && stock.length <= level.stock - level.keep[1]) {
      while (stock.length < level.stock) stock.push(deck.pop());
      return { places, tableau, first, stock, solution, wrap: level.wrap };
    }
  }
  throw new Error('no deal for ' + level.name);
}

/* ---------------------------------------------------------
   Solver (for hints): tries every order, remembering the
   positions that led nowhere. Returns the list of moves that
   clears the mountain, null if there is none, or undefined
   when it gave up looking.
   --------------------------------------------------------- */
function solve(deal, gone, used, top, limit = 120000) {
  const { places, tableau, stock, wrap } = deal;
  const dead = new Set();
  const state = gone.slice();
  const path = [];
  let nodes = 0;
  let left = state.filter((g) => !g).length;
  function walk(at, pile) {
    if (left === 0) return true;
    if (++nodes > limit) return false;
    const key = state.map((g) => (g ? 1 : 0)).join('') + ':' + at + ':' + rankOf(pile);
    if (dead.has(key)) return false;
    for (let i = places.length - 1; i >= 0; i--) {
      if (!isFree(places, state, i) || !follows(tableau[i], pile, wrap)) continue;
      state[i] = true; left--; path.push(i);
      if (walk(at, tableau[i])) return true;
      state[i] = false; left++; path.pop();
    }
    if (at < stock.length) {
      path.push('d');
      if (walk(at + 1, stock[at])) return true;
      path.pop();
    }
    dead.add(key);
    return false;
  }
  if (walk(used, top)) return path;
  return nodes > limit ? undefined : null;
}

/* ---------------------------------------------------------
   Turns. S holds everything about the game being played.
   --------------------------------------------------------- */
let S = null;

function setupLevel(level) {
  const deal = makeDeal(level);
  S = {
    level, deal, gone: deal.places.map(() => false), used: 0, top: deal.first, chain: 0, points: 0,
    history: [], undos: level.undos, hints: 0, hint: null, cursor: 'stock', hover: null, fly: null, shake: null,
    message: 'Play one higher or one lower', stuck: false,
  };
}

const freeCards = () => S.deal.places.map((_, i) => i).filter((i) => isFree(S.deal.places, S.gone, i));
const playable = () => freeCards().filter((i) => follows(S.deal.tableau[i], S.top, S.deal.wrap));
const packLeft = () => S.deal.stock.length - S.used;
const remember = () => S.history.push({ gone: S.gone.slice(), used: S.used, top: S.top, chain: S.chain, points: S.points });

/** Moves a free card from the mountain onto your pile, if it fits. */
function playCard(i) {
  if (!isFree(S.deal.places, S.gone, i)) return false;
  if (!follows(S.deal.tableau[i], S.top, S.deal.wrap)) {
    S.shake = { at: i, t: 0.3 };
    sound.tone(150, 0.12, 'sawtooth', 0.08);
    return false;
  }
  remember();
  const from = cardBox(i);
  S.gone[i] = true;
  S.top = S.deal.tableau[i];
  S.chain++;
  S.points += S.chain * 10;
  S.fly = { card: S.top, x: from.x, y: from.y, t: 0 };
  S.hint = null;
  S.message = S.chain > 2 ? `Chain of ${S.chain}!` : 'Keep climbing';
  sound.tone(330 * Math.pow(2, Math.min(S.chain, 16) / 12), 0.12, 'triangle', 0.2);
  if (S.chain > 2) floatText('×' + S.chain, from.x + from.w / 2, from.y, '#ffe08a');
  burst(from.x + from.w / 2, from.y + from.h / 2, '#fff6dc', 8, 120);
  afterMove();
  return true;
}

function drawCard() {
  if (packLeft() <= 0) return false;
  remember();
  const from = slots().stock;
  S.top = S.deal.stock[S.used++];
  S.chain = 0;
  S.fly = { card: S.top, x: from.x, y: from.y, t: 0 };
  S.hint = null;
  S.message = packLeft() ? 'A fresh card' : 'That was the last card in the pack';
  sound.noise(0.09, 0.22, 2200);
  afterMove();
  return true;
}

function undo() {
  if (!S.history.length || S.undos <= 0) return false;
  Object.assign(S, S.history.pop());
  S.undos--;
  S.fly = null;
  S.hint = null;
  S.stuck = false;
  S.message = 'Took one step back';
  sound.click();
  return true;
}

function starsFor(left, level, hints) {
  if (left >= level.keep[1] && hints === 0) return 3;
  return left >= level.keep[0] ? 2 : 1;
}

function afterMove() {
  if (S.gone.every(Boolean)) {
    const left = packLeft();
    endLevel({ stars: starsFor(left, S.level, S.hints), score: S.points + left * 100 - S.hints * 50, title: 'Summit reached!', reason: `${left} card${left === 1 ? '' : 's'} left in the pack` });
    return;
  }
  S.stuck = packLeft() === 0 && playable().length === 0;
  if (!S.stuck) return;
  if (S.undos > 0 && S.history.length) S.message = 'No moves left: undo, or give up';
  else giveUp();
}

function giveUp() {
  endLevel({ stars: 0, score: S.points, title: 'Snowed in', reason: `${S.gone.filter((g) => !g).length} cards were still on the mountain` });
}

function showHint() {
  const path = solve(S.deal, S.gone, S.used, S.top);
  S.hints++;
  if (path && path.length) {
    S.hint = path[0] === 'd' ? 'stock' : path[0];
    S.message = path[0] === 'd' ? 'Hint: draw from the pack' : 'Hint: play the glowing card';
  } else if (path === null) {
    S.hint = 'undo';
    S.message = 'No way up from here: try undoing';
  } else {
    S.hint = playable().length ? playable()[0] : packLeft() ? 'stock' : 'undo';
    S.message = 'Hint: try this';
  }
  if (S.hint !== 'undo') S.cursor = S.hint;
}

function updateGame(dt) {
  if (S.fly && (S.fly.t += dt / (reduceMotion ? 0.05 : 0.22)) >= 1) S.fly = null;
  if (S.shake && (S.shake.t -= dt) <= 0) S.shake = null;
}

/* ---------- Controls ---------- */
function activate(target) {
  if (target === 'stock') drawCard();
  else if (target === 'undo') undo();
  else if (target === 'hint') showHint();
  else if (target === 'giveup') giveUp();
  else if (target !== null) playCard(target);
}

function onKey(key) {
  if (key === 'd') { drawCard(); return true; }
  if (key === 'u' || key === 'z') { undo(); return true; }
  if (key === 'h') { showHint(); return true; }
  if (key === 'g' && S.stuck) { giveUp(); return true; }
  return false;
}

function onPress(action) {
  if (action === 'fire') { activate(S.cursor); return; }
  // left/right walk through the pack and the free cards, from left to right
  const list = ['stock', ...freeCards().sort((a, b) => S.deal.places[a].x - S.deal.places[b].x || S.deal.places[a].row - S.deal.places[b].row)];
  const step = action === 'right' || action === 'down' ? 1 : -1;
  const at = list.indexOf(S.cursor);
  S.cursor = list[at < 0 ? 0 : (at + step + list.length) % list.length];
}

/** What is under the pointer: a card number, 'stock', a button, or null. */
function hitTest(x, y) {
  const inside = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  const at = slots();
  for (const b of at.buttons) if (inside(b)) return b.id;
  if (inside(at.stock)) return 'stock';
  for (let i = S.gone.length - 1; i >= 0; i--) if (!S.gone[i] && inside(cardBox(i))) return i;
  return null;
}

function onPointer(type, x, y) {
  S.hover = hitTest(x, y);
  if (type !== 'down' || S.hover === null) return;
  if (typeof S.hover === 'number' && !isFree(S.deal.places, S.gone, S.hover)) return;
  activate(S.hover);
}

const hudValues = () => [['Pack', packLeft()], ['Undos', S.undos >= 99 ? '∞' : S.undos], ['Score', S.points]];

/* ---------------------------------------------------------
   Layout and drawing
   --------------------------------------------------------- */
function metrics() {
  const tall = H > W;
  const gap = 4;
  const cw = Math.floor((W - 16 - 9 * gap) / 10);
  const ch = Math.round(cw * 1.42);
  const rows = SHAPES[S.level.shape].length;
  const step = Math.round(ch * (tall ? 0.88 : 0.5));
  const height = ch + (rows - 1) * step;
  const bh = tall ? 80 : 54;
  const big = tall ? 1.6 : 1.25;
  const pileTop = H - bh - (tall ? 76 : 44) - Math.round(ch * big);
  const top = Math.max(16, Math.round((pileTop - height) / 2));
  return { tall, gap, cw, ch, step, top, bh, pileTop, big };
}

function cardBox(i) {
  const m = metrics();
  const p = S.deal.places[i];
  return { x: 8 + p.x * (m.cw + m.gap) / 2, y: m.top + p.row * m.step, w: m.cw, h: m.ch };
}

function slots() {
  const m = metrics();
  const w = Math.round(m.cw * m.big);
  const h = Math.round(m.ch * m.big);
  const bw = m.tall ? 210 : 160;
  const list = [{ id: 'undo', text: 'Undo (U)' }, { id: 'hint', text: 'Hint (H)' }];
  if (S.stuck) list.push({ id: 'giveup', text: 'Give up (G)' });
  const x0 = (W - list.length * bw - (list.length - 1) * 14) / 2;
  const buttons = list.map((b, k) => ({ ...b, x: x0 + k * (bw + 14), y: H - m.bh - 8, w: bw, h: m.bh }));
  return { stock: { x: W / 2 - w - 24, y: m.pileTop, w, h }, waste: { x: W / 2 + 24, y: m.pileTop, w, h }, buttons };
}

function drawFace(c, card, x, y, w, h) {
  c.fillStyle = '#fff8ea';
  roundRect(c, x, y, w, h, w * 0.1); c.fill();
  c.strokeStyle = '#8b7f9c'; c.lineWidth = 1.5; c.stroke();
  const red = suitOf(card) % 2 === 1;
  c.fillStyle = red ? '#c0362f' : '#232c4e';
  c.textAlign = 'left';
  c.font = `bold ${Math.round(w * 0.38)}px ${INFO.font}`;
  c.fillText(RANK_NAMES[rankOf(card)], x + w * 0.09, y + w * 0.4);
  c.textAlign = 'right';
  c.font = `${Math.round(w * 0.34)}px ${INFO.font}`;
  c.fillText(SUITS[suitOf(card)], x + w * 0.93, y + w * 0.39);
  c.textAlign = 'center';
  c.font = `${Math.round(w * 0.62)}px ${INFO.font}`;
  c.fillText(SUITS[suitOf(card)], x + w / 2, y + h * 0.82);
}

function drawBack(c, x, y, w, h) {
  c.fillStyle = '#32497e';
  roundRect(c, x, y, w, h, w * 0.1); c.fill();
  c.strokeStyle = '#fff1d8'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#e59a7b';
  circle(c, x + w * 0.68, y + h * 0.36, w * 0.11); c.fill();
  c.fillStyle = '#d9e4f7';
  c.beginPath();
  c.moveTo(x + w * 0.1, y + h * 0.75);
  c.lineTo(x + w * 0.4, y + h * 0.38);
  c.lineTo(x + w * 0.55, y + h * 0.58);
  c.lineTo(x + w * 0.67, y + h * 0.47);
  c.lineTo(x + w * 0.9, y + h * 0.75);
  c.closePath(); c.fill();
}

function ring(c, box, color) {
  c.strokeStyle = color;
  c.lineWidth = 5;
  roundRect(c, box.x - 3, box.y - 3, box.w + 6, box.h + 6, box.w * 0.12); c.stroke();
}

function drawScenery(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1b2449'); sky.addColorStop(0.55, '#5a5f93'); sky.addColorStop(0.78, '#dd9378'); sky.addColorStop(1, '#3a2e47');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff';
  for (let i = 0; i < 40; i++) {
    c.globalAlpha = 0.25 + (reduceMotion ? 0.2 : 0.2 * Math.sin(time * 1.3 + i));
    c.fillRect((i * 197) % W, (i * 89) % (H * 0.32), 2, 2);
  }
  c.globalAlpha = 1;
  const range = (base, rise, color, shift) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, H);
    for (let i = 0; i <= 8; i++) c.lineTo(i * W / 8, base - (i % 2 ? rise : rise * 0.25) - ((i * shift) % 40));
    c.lineTo(W, H);
    c.closePath(); c.fill();
  };
  range(H * 0.72, H * 0.2, '#6b5b8c', 17);
  range(H * 0.82, H * 0.14, '#4a416c', 29);
  range(H * 0.93, H * 0.1, '#2e2a4a', 11);
}

function drawGame(c, time) {
  drawScenery(c, time);
  const m = metrics();
  const at = slots();
  const live = game.state === 'playing';
  for (let i = 0; i < S.gone.length; i++) {
    if (S.gone[i]) continue;
    const box = cardBox(i);
    if (S.shake && S.shake.at === i && !reduceMotion) box.x += Math.sin(S.shake.t * 70) * 5;
    const free = isFree(S.deal.places, S.gone, i);
    c.fillStyle = 'rgba(10,10,30,.3)';
    roundRect(c, box.x + 2, box.y + 4, box.w, box.h, box.w * 0.1); c.fill();
    if (S.level.hidden && !free) drawBack(c, box.x, box.y, box.w, box.h);
    else {
      drawFace(c, S.deal.tableau[i], box.x, box.y, box.w, box.h);
      if (!free) { c.fillStyle = 'rgba(40,44,90,.28)'; roundRect(c, box.x, box.y, box.w, box.h, box.w * 0.1); c.fill(); }
    }
    if (live && free && (S.hover === i || S.cursor === i)) ring(c, box, '#ff9d6e');
    if (S.hint === i) ring(c, box, '#fff06a');
  }

  // The pack
  const st = at.stock;
  if (packLeft()) {
    for (let k = Math.min(3, packLeft() - 1); k >= 0; k--) drawBack(c, st.x - k * 3, st.y - k * 3, st.w, st.h);
  } else {
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2;
    roundRect(c, st.x, st.y, st.w, st.h, 10); c.stroke();
  }
  if (live && (S.cursor === 'stock' || S.hover === 'stock')) ring(c, st, '#ff9d6e');
  if (S.hint === 'stock') ring(c, st, '#fff06a');
  c.fillStyle = '#fff4e4';
  c.textAlign = 'center';
  c.font = `bold ${m.tall ? 26 : 18}px ${INFO.font}`;
  c.fillText('Pack ' + packLeft(), st.x + st.w / 2, st.y + st.h + (m.tall ? 34 : 22));

  // Your pile, with the card still flying towards it on top
  const pile = at.waste;
  c.fillText('Your pile', pile.x + pile.w / 2, pile.y + pile.h + (m.tall ? 34 : 22));
  if (S.fly) {
    const before = S.history.length ? S.history[S.history.length - 1].top : S.deal.first;
    drawFace(c, before, pile.x, pile.y, pile.w, pile.h);
    const k = 1 - Math.pow(1 - clamp(S.fly.t, 0, 1), 3);
    drawFace(c, S.fly.card, lerp(S.fly.x, pile.x, k), lerp(S.fly.y, pile.y, k), lerp(m.cw, pile.w, k), lerp(m.ch, pile.h, k));
  } else drawFace(c, S.top, pile.x, pile.y, pile.w, pile.h);

  c.textAlign = 'center';
  c.fillStyle = '#fff4e4';
  c.font = `${m.tall ? 28 : 18}px ${INFO.font}`;
  if (m.tall) c.fillText(S.message, W / 2, m.pileTop - 36, W - 30);
  else c.fillText(S.message, Math.min(W - 160, pile.x + pile.w + 160), pile.y + pile.h / 2 + 6, 300);

  for (const b of at.buttons) {
    c.fillStyle = b.id === 'giveup' ? '#e59a7b' : 'rgba(255,244,228,.92)';
    roundRect(c, b.x, b.y, b.w, b.h, 14); c.fill();
    if (S.hint === b.id) ring(c, b, '#fff06a');
    c.fillStyle = '#232c4e';
    c.font = `bold ${m.tall ? 28 : 19}px ${INFO.font}`;
    c.textAlign = 'center';
    c.fillText(b.text, b.x + b.w / 2, b.y + b.h / 2 + (m.tall ? 10 : 7));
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
   Canvas size: wide screens get a wide table, phones held
   upright get a tall one, so pieces stay as large as possible
   --------------------------------------------------------- */
function resize() {
  const bars = $('hud').offsetHeight + $('touch').offsetHeight + 24;
  const availW = window.innerWidth - 16;
  const availH = Math.max(200, window.innerHeight - bars);
  const tall = window.innerWidth < window.innerHeight;
  W = tall ? 720 : 960;
  H = tall ? Math.round(clamp(720 * availH / availW, 900, 1500)) : 700;
  const scale = Math.max(0.2, Math.min(availW / W, availH / H, 1.6));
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
