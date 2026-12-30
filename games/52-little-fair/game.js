/* =========================================================
   52 · LITTLE FAIR: game.js
   Four gentle stalls at a village fair: bake to order, find
   twins, count ducks and finish the pattern.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → pictures → rounds
             → rules → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 640;
const INFO = { id: 'little-fair', font: '"Trebuchet MS", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Levels
   rounds: the puzzles of the level, in order
   three / two: most mistakes allowed for 3 and 2 stars
   --------------------------------------------------------- */
const cake = (layers, flavors, hide = 0) => ({ type: 'cake', layers, flavors, hide });
const match = (cols, rows) => ({ type: 'match', cols, rows });
const count = (ducks, ask) => ({ type: 'count', ducks, ask });
const pattern = (rule, choices) => ({ type: 'pattern', rule, choices });
const LEVELS = [
  { name: 'Cake Cart', text: 'Bake what the picture shows: sponge, icing, then a topping. Press Serve!', three: 0, two: 2, rounds: [cake(1, 2), cake(1, 2), cake(1, 3)] },
  { name: 'Twin Tents', text: 'Turn over two cards. Find every pair of twins.', three: 3, two: 6, rounds: [match(3, 2), match(4, 2)] },
  { name: 'Duck Pond', text: 'Count the ducks. Tap a duck to put a number on it.', three: 0, two: 2, rounds: [count(4, 'all'), count(5, 'all'), count(7, 'all')] },
  { name: 'Bunting Line', text: 'The flags repeat. Which one comes next?', three: 0, two: 2, rounds: [pattern('AB', 2), pattern('AB', 3), pattern('AAB', 3)] },
  { name: 'Taller Cakes', text: 'Two sponges now. Stack them from the bottom up.', three: 0, two: 2, rounds: [cake(2, 3), cake(2, 3), cake(2, 4)] },
  { name: 'Colour Ducks', text: 'Only count the ducks of the colour you are asked for.', three: 0, two: 2, rounds: [count(8, 'colour'), count(9, 'colour'), count(10, 'hat')] },
  { name: 'Big Tent', text: 'More cards, more twins. Remember where they hide.', three: 6, two: 11, rounds: [match(4, 3), match(4, 4)] },
  { name: 'Tricky Bunting', text: 'Longer patterns. Look for the part that repeats.', three: 0, two: 2, rounds: [pattern('ABC', 3), pattern('ABB', 4), pattern('AABB', 4), pattern('ABCD', 4)] },
  { name: 'Memory Bakery', text: 'The order card closes soon. Remember it, or press Peek.', three: 1, two: 3, rounds: [cake(2, 4, 5), cake(3, 4, 6), cake(3, 4, 6)] },
  { name: 'Fair Finale', text: 'Every stall in one go: bake, count, continue and match.', three: 4, two: 8, rounds: [cake(3, 4), count(11, 'sum'), pattern('ABCB', 4), match(4, 3)] },
];
const EXTRA = null;
const starRules = (l) => ['Finish every puzzle', `No more than ${l.two} mistakes`, l.three === 0 ? 'No mistakes at all' : l.three === 1 ? 'No more than 1 mistake' : `No more than ${l.three} mistakes`];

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
   Pictures: everything is drawn with simple shapes
   --------------------------------------------------------- */
const FLAVORS = [['Vanilla', '#f6dc8b'], ['Cocoa', '#8a5232'], ['Berry', '#d8587f'], ['Mint', '#7cc99a']];
const ICINGS = [['Snow', '#fffdf6'], ['Rose', '#ff9ec4'], ['Sky', '#8fd0ff'], ['Lemon', '#ffe45c']];
const TOPPINGS = ['Cherry', 'Star', 'Candle', 'Sprinkles'];
const DUCKS = [['yellow', '#ffd23f'], ['red', '#ef5b5b'], ['blue', '#4d9de0']];
const PICTURES = ['balloon', 'kite', 'drum', 'star', 'flower', 'fish', 'apple', 'moon'];

function starPath(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const d = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath();
}

function poly(c, color, points) {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y]) => c.lineTo(x, y));
  c.closePath();
  c.fill();
}

/** One of the eight fair pictures, centred on (x, y) with radius r. */
function drawPicture(c, name, x, y, r) {
  c.lineWidth = Math.max(2, r / 10);
  c.strokeStyle = '#3a2a55';
  if (name === 'balloon') {
    c.fillStyle = '#ef5b5b'; c.beginPath(); c.ellipse(x, y - r * 0.2, r * 0.6, r * 0.72, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(x, y + r * 0.5); c.quadraticCurveTo(x - r * 0.3, y + r * 0.75, x, y + r); c.stroke();
  } else if (name === 'kite') {
    poly(c, '#4d9de0', [[x, y - r], [x + r * 0.7, y - r * 0.2], [x, y + r * 0.6], [x - r * 0.7, y - r * 0.2]]);
    c.beginPath(); c.moveTo(x, y - r); c.lineTo(x, y + r * 0.6); c.moveTo(x, y + r * 0.6); c.lineTo(x + r * 0.4, y + r); c.stroke();
  } else if (name === 'drum') {
    c.fillStyle = '#e9772e'; c.fillRect(x - r * 0.75, y - r * 0.3, r * 1.5, r);
    c.fillStyle = '#ffe9c4'; c.beginPath(); c.ellipse(x, y - r * 0.3, r * 0.75, r * 0.28, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x - r * 0.75, y - r * 0.3); c.lineTo(x - r * 0.25, y + r * 0.7); c.lineTo(x + r * 0.25, y - r * 0.03); c.lineTo(x + r * 0.75, y + r * 0.7); c.stroke();
  } else if (name === 'star') {
    c.fillStyle = '#f5b700'; starPath(c, x, y, r); c.fill();
  } else if (name === 'flower') {
    c.fillStyle = '#b06ad9';
    for (let i = 0; i < 6; i++) { circle(c, x + Math.cos(i * Math.PI / 3) * r * 0.55, y + Math.sin(i * Math.PI / 3) * r * 0.55, r * 0.38); c.fill(); }
    c.fillStyle = '#ffd23f'; circle(c, x, y, r * 0.35); c.fill();
  } else if (name === 'fish') {
    c.fillStyle = '#21a89a'; c.beginPath(); c.ellipse(x - r * 0.1, y, r * 0.7, r * 0.48, 0, 0, Math.PI * 2); c.fill();
    poly(c, '#21a89a', [[x + r * 0.45, y], [x + r, y - r * 0.5], [x + r, y + r * 0.5]]);
    c.fillStyle = '#fff'; circle(c, x - r * 0.45, y - r * 0.1, r * 0.13); c.fill();
  } else if (name === 'apple') {
    c.fillStyle = '#68b045'; circle(c, x - r * 0.25, y + r * 0.1, r * 0.6); c.fill(); circle(c, x + r * 0.25, y + r * 0.1, r * 0.6); c.fill();
    c.beginPath(); c.moveTo(x, y - r * 0.35); c.lineTo(x + r * 0.1, y - r * 0.85); c.stroke();
  } else {
    c.fillStyle = '#8a7bd8'; c.beginPath(); c.arc(x, y, r * 0.85, 0.5 * Math.PI, 1.5 * Math.PI);
    c.quadraticCurveTo(x + r * 0.9, y, x, y + r * 0.85); c.fill();
  }
}

function drawTopping(c, kind, x, y, s) {
  if (kind === 0) {
    c.fillStyle = '#d3243b'; circle(c, x, y - 10 * s, 11 * s); c.fill();
    c.strokeStyle = '#3f7d2c'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(x, y - 20 * s); c.quadraticCurveTo(x + 4 * s, y - 32 * s, x + 13 * s, y - 33 * s); c.stroke();
  } else if (kind === 1) {
    c.fillStyle = '#f5a800'; starPath(c, x, y - 15 * s, 17 * s); c.fill();
  } else if (kind === 2) {
    c.fillStyle = '#4d9de0'; c.fillRect(x - 4 * s, y - 28 * s, 8 * s, 28 * s);
    c.fillStyle = '#ff9f1c'; c.beginPath(); c.ellipse(x, y - 37 * s, 5 * s, 9 * s, 0, 0, Math.PI * 2); c.fill();
  } else if (kind === 3) {
    ['#ef5b5b', '#4d9de0', '#3bb273', '#b06ad9', '#f5a800'].forEach((col, i) => {
      for (let k = 0; k < 2; k++) { c.fillStyle = col; circle(c, x + (i * 16 - 34 + k * 7) * s, y - (3 + ((i + k) % 3) * 6) * s, 3.5 * s); c.fill(); }
    });
  }
}

/** A cake: layers are flavour numbers from the bottom up; icing and topping may be -1 (none yet). */
function drawCake(c, cakeData, x, bottom, s) {
  const { layers, icing, topping } = cakeData;
  c.fillStyle = '#cfd6e6'; c.beginPath(); c.ellipse(x, bottom, 78 * s, 11 * s, 0, 0, Math.PI * 2); c.fill();
  let y = bottom - 3 * s;
  let width = 120 * s;
  layers.forEach((f, i) => {
    width = (120 - i * 20) * s;
    c.fillStyle = FLAVORS[f][1];
    roundRect(c, x - width / 2, y - 34 * s, width, 34 * s, 8 * s); c.fill();
    c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(x - width / 2 + 3 * s, y - 6 * s, width - 6 * s, 3 * s);
    y -= 34 * s;
  });
  if (icing >= 0 && layers.length) {
    c.fillStyle = ICINGS[icing][1];
    c.strokeStyle = 'rgba(58,42,85,.3)'; c.lineWidth = 1.5;
    roundRect(c, x - width / 2 - 3 * s, y - 6 * s, width + 6 * s, 16 * s, 8 * s); c.fill(); c.stroke();
    for (let i = 0; i < 5; i++) { circle(c, x - width / 2 + (i + 0.5) * width / 5, y + 10 * s, 6 * s); c.fill(); }
  }
  if (topping >= 0 && layers.length) drawTopping(c, topping, x, y - 4 * s, s);
}

function drawDuck(c, x, y, color, hat) {
  c.fillStyle = color;
  c.beginPath(); c.ellipse(x - 3, y + 8, 27, 18, 0, 0, Math.PI * 2); c.fill();
  circle(c, x + 15, y - 11, 14); c.fill();
  poly(c, color, [[x - 24, y + 2], [x - 36, y - 10], [x - 14, y - 2]]);
  poly(c, '#ff8a00', [[x + 27, y - 12], [x + 41, y - 7], [x + 27, y - 3]]);
  c.fillStyle = '#20163a'; circle(c, x + 19, y - 15, 2.8); c.fill();
  if (hat) {
    c.fillStyle = '#20163a'; c.fillRect(x + 1, y - 27, 28, 5); c.fillRect(x + 7, y - 42, 16, 16);
    c.fillStyle = '#fff'; c.fillRect(x + 7, y - 31, 16, 4);
  }
}

/* ---------------------------------------------------------
   Rounds. Each maker fills S.round with a new puzzle.
   --------------------------------------------------------- */
let S = null;

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
const int = (a, b) => a + Math.floor(random() * (b - a + 1));
const range = (n) => Array.from({ length: n }, (_, i) => i);

const MAKERS = {
  cake(spec) {
    const order = { layers: range(spec.layers).map(() => int(0, spec.flavors - 1)), icing: int(0, spec.flavors - 1), topping: int(0, spec.flavors - 1) };
    return { order, made: { layers: [], icing: -1, topping: -1 }, peek: spec.hide, customer: int(0, 2), message: 'Bake the cake in the picture' };
  },
  match(spec) {
    const pairs = spec.cols * spec.rows / 2;
    const names = shuffle(PICTURES.slice()).slice(0, pairs);
    return { cards: shuffle([...names, ...names]).map((name) => ({ name, up: false, done: false })), open: [], hideIn: 0, message: 'Find the twins' };
  },
  count(spec) {
    const cells = shuffle(range(20)).slice(0, spec.ducks);
    const ducks = cells.map((cell) => ({
      x: 100 + (cell % 5) * 110 + int(-12, 12), y: 130 + Math.floor(cell / 5) * 90 + int(-10, 10),
      color: spec.ask === 'all' ? 0 : int(0, 2), hat: spec.ask === 'hat' && random() < 0.45, mark: 0,
    }));
    let wants = () => true;
    let question = 'How many ducks?';
    if (spec.ask === 'colour') {
      const col = pick(ducks).color;
      wants = (d) => d.color === col;
      question = `How many ${DUCKS[col][0]} ducks?`;
    } else if (spec.ask === 'hat') {
      pick(ducks).hat = true;
      wants = (d) => d.hat;
      question = 'How many ducks wear a hat?';
    } else if (spec.ask === 'sum') {
      const a = pick(ducks).color;
      const b = (a + int(1, 2)) % 3;
      wants = (d) => d.color === a || d.color === b;
      question = `${DUCKS[a][0]} ducks and ${DUCKS[b][0]} ducks together?`;
      question = question[0].toUpperCase() + question.slice(1);
    }
    const answer = ducks.filter(wants).length;
    const low = Math.max(1, answer - int(0, Math.min(3, answer - 1)));
    return { ducks, answer, question, options: range(4).map((i) => low + i), wrong: [], marks: 0, message: question };
  },
  pattern(spec) {
    const letters = [...new Set(spec.rule)];
    const colours = shuffle(PICTURES.slice());
    const parts = {};
    letters.forEach((letter, i) => { parts[letter] = colours[i]; });
    const length = Math.max(6, spec.rule.length * 2 + 1);
    const sequence = range(length).map((i) => parts[spec.rule[i % spec.rule.length]]);
    const answer = sequence.pop();
    const others = colours.filter((n) => n !== answer).slice(0, spec.choices - 1);
    return { sequence, answer, options: shuffle([answer, ...others]), wrong: [], message: 'What comes next?' };
  },
};

/* ---------------------------------------------------------
   Rules
   --------------------------------------------------------- */
function setupLevel(level) {
  S = { level, index: -1, mistakes: 0, wait: 0, focus: 0, hover: null, type: '', round: null, buttons: [] };
  nextRound();
}

function nextRound() {
  S.index++;
  const spec = S.level.rounds[S.index];
  S.type = spec.type;
  S.spec = spec;
  S.round = MAKERS[spec.type](spec);
  S.wait = 0;
  layout();
  S.focus = 0;
}

function solved(x, y) {
  S.wait = 1.1;
  burst(x, y, '#f5a800', 24, 200, 6);
  [660, 880, 1100].forEach((f, i) => sound.tone(f, 0.14, 'triangle', 0.18, 0, i * 0.08));
}

function mistake(message, x, y) {
  S.mistakes++;
  S.round.message = message;
  floatText('Oops!', x, y, '#b3261e');
  sound.tone(240, 0.22, 'sine', 0.2, 180);
}

/** Which parts of the baked cake differ from the order. An empty list means it is right. */
function cakeErrors(order, made) {
  const list = [];
  if (order.layers.join() !== made.layers.join()) list.push('sponge');
  if (order.icing !== made.icing) list.push('icing');
  if (order.topping !== made.topping) list.push('topping');
  return list;
}

function serve() {
  const r = S.round;
  if (!r.made.layers.length) { r.message = 'Pick a sponge first'; return; }
  const errors = cakeErrors(r.order, r.made);
  if (errors.length) { mistake('Not quite: check the ' + errors.join(' and '), 450, 200); return; }
  r.message = 'Yummy! Thank you!';
  solved(450, 220);
}

function flipCard(i) {
  const r = S.round;
  const card = r.cards[i];
  if (r.hideIn > 0) hideOpen();
  if (card.up || card.done) return;
  card.up = true;
  r.open.push(i);
  sound.tone(500, 0.06, 'triangle', 0.15);
  if (r.open.length < 2) return;
  const [a, b] = r.open.map((n) => r.cards[n]);
  if (a.name === b.name) {
    a.done = b.done = true;
    r.open = [];
    r.message = 'Twins!';
    sound.tone(784, 0.18, 'triangle', 0.18, 1046);
    if (r.cards.every((c) => c.done)) solved(W / 2, 300);
  } else {
    mistake('Not twins. Remember them!', W / 2, 90);
    r.hideIn = 1;
  }
}

function hideOpen() {
  const r = S.round;
  for (const i of r.open) r.cards[i].up = false;
  r.open = [];
  r.hideIn = 0;
}

function markDuck(d) {
  if (d.mark) return;
  d.mark = ++S.round.marks;
  sound.tone(400 + d.mark * 40, 0.08, 'triangle', 0.18);
}

function answer(value, x, y) {
  const r = S.round;
  if (r.wrong.includes(value)) return;
  if (value === r.answer) {
    if (S.type === 'pattern') r.sequence.push(value);
    r.message = 'That is right!';
    r.solvedNow = true;
    solved(x, y);
  } else {
    r.wrong.push(value);
    mistake('Try another one', x, y - 30);
  }
}

/** Builds the list of things that can be tapped in this round. */
function layout() {
  const r = S.round;
  const list = [];
  const add = (x, y, w, h, act, draw, extra) => list.push({ x, y, w, h, act, draw, ...extra });
  if (S.type === 'cake') {
    const n = S.spec.flavors;
    const x0 = 366 - n * 46;
    const column = range(n).map((i) => [i, x0 + i * 92]);
    for (const [i, x] of column) {
      add(x, 340, 84, 66, () => {
        if (r.made.layers.length >= S.spec.layers) r.made.layers.pop();
        r.made.layers.push(i);
        sound.tone(300 + i * 60, 0.09, 'triangle', 0.18);
      }, (c) => { c.fillStyle = FLAVORS[i][1]; roundRect(c, x + 16, 350, 52, 30, 8); c.fill(); }, { label: FLAVORS[i][0] });
    }
    for (const [i, x] of column) {
      add(x, 414, 84, 66, () => { r.made.icing = i; sound.tone(600 + i * 60, 0.09, 'sine', 0.18); }, (c) => {
        c.fillStyle = ICINGS[i][1]; c.strokeStyle = '#3a2a55'; c.lineWidth = 2;
        circle(c, x + 42, 440, 17); c.fill(); c.stroke();
      }, { label: ICINGS[i][0] });
    }
    for (const [i, x] of column) {
      add(x, 488, 84, 66, () => { r.made.topping = i; sound.tone(800 + i * 80, 0.09, 'triangle', 0.15); },
        (c) => drawTopping(c, i, x + 42, 532, 0.75), { label: TOPPINGS[i] });
    }
    add(150, 568, 120, 56, () => { r.made = { layers: [], icing: -1, topping: -1 }; sound.noise(0.1, 0.2, 800); }, null, { text: 'Clear' });
    add(370, 568, 150, 56, serve, null, { text: 'Serve ✓', go: true });
    if (S.spec.hide) add(64, 278, 160, 44, () => { if (r.peek <= 0) r.peek = 3; }, null, { text: 'Peek' });
  } else if (S.type === 'match') {
    const { cols, rows } = S.spec;
    const size = Math.min(130, (W - 40) / cols, 500 / rows);
    r.cards.forEach((card, i) => {
      const x = W / 2 - cols * size / 2 + (i % cols) * size + 5;
      const y = 340 - rows * size / 2 + Math.floor(i / cols) * size + 5;
      const s = size - 10;
      add(x, y, s, s, () => flipCard(i), (c) => {
        if (card.up || card.done) { drawPicture(c, card.name, x + s / 2, y + s / 2, s * 0.34); return; }
        c.fillStyle = '#7b4fb0'; roundRect(c, x + 5, y + 5, s - 10, s - 10, 10); c.fill();
        c.fillStyle = '#ffd23f'; starPath(c, x + s / 2, y + s / 2, s * 0.2); c.fill();
      }, { card: true });
    });
  } else if (S.type === 'count') {
    r.options.forEach((value, i) => add(72 + i * 130, 530, 106, 82, () => answer(value, 125 + i * 130, 540), null, { text: String(value), value }));
    for (const d of r.ducks) add(d.x - 36, d.y - 36, 72, 66, () => markDuck(d), null, { soft: true });
  } else {
    const n = r.options.length;
    r.options.forEach((value, i) => {
      const x = W / 2 - n * 64 + i * 128 + 9;
      add(x, 440, 110, 110, () => answer(value, x + 55, 450), (c) => drawPicture(c, value, x + 55, 495, 36), { value });
    });
  }
  S.buttons = list;
}

const focusable = () => S.buttons.filter((b) => !b.soft);

function activate(b) {
  if (S.wait > 0 || !b) return false;
  b.act();
  return true;
}

function updateGame(dt) {
  const r = S.round;
  if (S.type === 'match' && r.hideIn > 0 && (r.hideIn -= dt) <= 0) hideOpen();
  if (S.type === 'cake' && r.peek > 0) r.peek -= dt;
  if (S.wait > 0 && (S.wait -= dt) <= 0) {
    if (S.index + 1 < S.level.rounds.length) nextRound();
    else finishGame();
  }
}

function starsFor(mistakes, level) {
  return mistakes <= level.three ? 3 : mistakes <= level.two ? 2 : 1;
}

function finishGame() {
  const m = S.mistakes;
  endLevel({
    stars: starsFor(m, S.level), score: S.level.rounds.length * 200 - m * 15 + 100,
    title: 'Hooray!', reason: m === 0 ? 'Not a single mistake!' : `Finished with ${m} mistake${m === 1 ? '' : 's'}.`,
  });
}

/* ---------- Controls ---------- */
function onKey(key) {
  const n = key.length === 1 && key >= '1' && key <= '9' ? Number(key) : 0;
  if (!n) return false;
  const b = focusable()[n - 1];
  if (b) activate(b);
  return true;
}

function onPress(action) {
  const list = focusable();
  if (action === 'fire') { activate(list[S.focus]); return; }
  const from = list[S.focus] || list[0];
  const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[action];
  const cx = (b) => b.x + b.w / 2;
  const cy = (b) => b.y + b.h / 2;
  let best = -1;
  let bestCost = Infinity;
  list.forEach((b, i) => {
    const along = (cx(b) - cx(from)) * dx + (cy(b) - cy(from)) * dy;
    const side = Math.abs((cx(b) - cx(from)) * dy) + Math.abs((cy(b) - cy(from)) * dx);
    if (along > 4 && along + side * 2 < bestCost) { bestCost = along + side * 2; best = i; }
  });
  if (best >= 0) S.focus = best;
  S.keyboard = true;
}

const hit = (x, y) => S.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);

function onPointer(type, x, y) {
  S.hover = hit(x, y) || null;
  if (type === 'down') { S.keyboard = false; activate(S.hover); }
}

const hudValues = () => [['Puzzle', `${S.index + 1}/${S.level.rounds.length}`], ['Oops', S.mistakes], ['Stars', '★'.repeat(starsFor(S.mistakes, S.level))]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawBackdrop(c) {
  c.fillStyle = '#bfe9ff'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#d9f2c4'; c.fillRect(0, 300, W, H - 300);
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 2 ? '#fff4e0' : '#ff8f70';
    c.fillRect(i * 64, 0, 64, 62);
    circle(c, i * 64 + 32, 62, 32); c.fill();
  }
}

function drawMessage(c, text) {
  c.fillStyle = '#fffdf6'; roundRect(c, 60, 18, W - 120, 50, 25); c.fill();
  c.fillStyle = '#3a2a55'; c.font = 'bold 24px ' + INFO.font; c.textAlign = 'center';
  c.fillText(text, W / 2, 51, W - 150);
}

function drawCustomer(c, kind, x, y) {
  const fur = ['#b9815a', '#e9e3f5', '#7fc86b'][kind];
  c.fillStyle = fur;
  if (kind === 1) { c.beginPath(); c.ellipse(x - 17, y - 38, 9, 25, -0.2, 0, Math.PI * 2); c.ellipse(x + 17, y - 38, 9, 25, 0.2, 0, Math.PI * 2); c.fill(); }
  else { circle(c, x - 25, y - 24, kind ? 15 : 13); c.fill(); circle(c, x + 25, y - 24, kind ? 15 : 13); c.fill(); }
  circle(c, x, y, 34); c.fill();
  c.fillStyle = '#20163a';
  const eyeY = kind === 2 ? y - 24 : y - 7;
  const eyeX = kind === 2 ? 24 : 13;
  circle(c, x - eyeX, eyeY, 4.5); c.fill(); circle(c, x + eyeX, eyeY, 4.5); c.fill();
  c.strokeStyle = '#20163a'; c.lineWidth = 3;
  c.beginPath(); c.arc(x, y + 5, 13, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
}

function drawGame(c, time) {
  const r = S.round;
  drawBackdrop(c);
  drawMessage(c, r.message);
  if (S.type === 'cake') {
    c.fillStyle = '#fffdf6'; roundRect(c, 40, 106, 208, 224, 18); c.fill();
    drawCustomer(c, r.customer, 144, 152);
    if (!S.spec.hide || r.peek > 0) drawCake(c, r.order, 144, 310 - (S.spec.hide ? 34 : 0), S.spec.hide ? 0.68 : 0.82);
    else { c.fillStyle = '#7b4fb0'; c.font = 'bold 64px ' + INFO.font; c.textAlign = 'center'; c.fillText('?', 144, 255); }
    c.fillStyle = '#a66a3f'; c.fillRect(300, 308, 310, 16);
    drawCake(c, r.made, 455, 306, 1.15);
  } else if (S.type === 'count') {
    c.fillStyle = '#57b8d9'; roundRect(c, 24, 90, W - 48, 420, 120); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 3;
    for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(100 + (i * 173) % 460, 130 + i * 62, 22, 0.2, Math.PI - 0.2); c.stroke(); }
    r.ducks.forEach((d, i) => {
      const y = d.y + (reduceMotion ? 0 : Math.sin(time * 2 + i) * 3);
      drawDuck(c, d.x, y, DUCKS[d.color][1], d.hat);
      if (d.mark) {
        c.fillStyle = '#fff'; circle(c, d.x - 22, y - 22, 14); c.fill();
        c.fillStyle = '#20163a'; c.font = 'bold 18px ' + INFO.font; c.textAlign = 'center'; c.fillText(d.mark, d.x - 22, y - 16);
      }
    });
  } else if (S.type === 'pattern') {
    const all = r.solvedNow ? r.sequence : [...r.sequence, null];
    const size = Math.min(84, (W - 30) / all.length);
    c.strokeStyle = '#3a2a55'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, 215); c.quadraticCurveTo(W / 2, 250, W, 215); c.stroke();
    all.forEach((name, i) => {
      const x = W / 2 - all.length * size / 2 + i * size;
      c.fillStyle = name ? '#fffdf6' : '#ffe45c';
      poly(c, c.fillStyle, [[x + 3, 232], [x + size - 3, 232], [x + size - 3, 320], [x + size / 2, 340], [x + 3, 320]]);
      if (name) drawPicture(c, name, x + size / 2, 278, size * 0.34);
      else { c.fillStyle = '#3a2a55'; c.font = 'bold 40px ' + INFO.font; c.textAlign = 'center'; c.fillText('?', x + size / 2, 292); }
    });
  }

  const list = focusable();
  for (const b of S.buttons) {
    if (b.soft) continue;
    const gone = r.wrong && r.wrong.includes(b.value);
    c.globalAlpha = gone ? 0.3 : 1;
    c.fillStyle = b.go ? '#2f9e57' : b.card && (S.round.cards[S.buttons.indexOf(b)].done) ? '#fff3b0' : '#fffdf6';
    roundRect(c, b.x, b.y, b.w, b.h, 14); c.fill();
    const chosen = (S.keyboard && list[S.focus] === b) || (!S.keyboard && S.hover === b);
    c.strokeStyle = chosen ? '#e4572e' : 'rgba(58,42,85,.25)'; c.lineWidth = chosen ? 6 : 2; c.stroke();
    if (b.draw) b.draw(c);
    c.textAlign = 'center';
    if (b.text) {
      c.fillStyle = b.go ? '#fff' : '#3a2a55'; c.font = `bold ${b.value ? 44 : 24}px ${INFO.font}`;
      c.fillText(b.text, b.x + b.w / 2, b.y + b.h / 2 + (b.value ? 15 : 9));
    }
    if (b.label) { c.fillStyle = '#3a2a55'; c.font = '12px ' + INFO.font; c.fillText(b.label, b.x + b.w / 2, b.y + b.h - 5); }
    c.globalAlpha = 1;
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
