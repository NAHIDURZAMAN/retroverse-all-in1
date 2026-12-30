/* =========================================================
   115 · LANTERN LOOPS: game.js
   Hang lanterns between the posts so that they make one single
   loop. A number says how many sides of its square are lit.
   Plain JavaScript and canvas.

   Sections: festival squares → helpers and sound → loop rules
             → playing → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 760;
const INFO = { id: 'lantern-loops', font: '"Palatino Linotype", Palatino, Georgia, serif' };

/* ---------------------------------------------------------
   Festival squares
   clues: 0-3 lit sides, . no number
   inside: 1 for the squares inside the answer loop
   Every square was checked by a computer to have one answer.
   par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Light', par: 60, text: 'Make one closed loop. Each number says how many of its sides are lit.',
    clues: ['3332', '1.1.', '1.21', '3.00'], inside: ['1010', '1111', '1100', '1000'] },
  { name: 'Tea Stall', par: 100, text: 'A 0 has no lit sides: cross them out (right click, long press or X).',
    clues: ['.131.', '32300', '20.21', '..1.3', '.33.2'], inside: ['11100', '01000', '11100', '11111', '01010'] },
  { name: 'Drum Circle', par: 140, text: 'Every post has two lanterns or none. No forks, no loose ends.',
    clues: ['.101.', '2....', '30..2', '22.01', '.2.12'], inside: ['00000', '01010', '11111', '01111', '00111'] },
  { name: 'Paper Lane', par: 180, text: 'A 3 next to a 0 gives a lot away. Look for such pairs.',
    clues: ['.13.31', '02.22.', '...313', '1.1.1.', '.2101.', '32.33.'], inside: ['001010', '001010', '011011', '001110', '111111', '100101'] },
  { name: 'River Steps', par: 240, text: 'Fewer numbers now. Corners of the square are a good place to start.',
    clues: ['3..02.', '...2..', '20.11.', '.101.3', '3322..', '..3..0'], inside: ['110001', '010011', '111110', '111111', '101000', '001000'] },
  { name: 'Night Market', par: 330, text: 'Do not close a small loop early: there can be only one.',
    clues: ['..21310', '20...20', '1......', '3..13..', '11..12.', '02.11..', '.32323.'], inside: ['0100100', '1110100', '1111110', '1011000', '0011111', '0011100', '0110110'] },
  { name: 'Temple Yard', par: 420, text: 'Think where a loose end can still go.',
    clues: ['0.1.1.1', '..2322.', '2......', '.323..1', '1.11...', '.1.3.3.', '3.31..1'], inside: ['0000010', '0111010', '1100011', '1001011', '1111111', '1110101', '1010000'] },
  { name: 'Dragon Bridge', par: 540, text: 'A wide square. Every loose end must find a partner.',
    clues: ['..002...', '.00..1.2', '0.22.1.2', '0.2..12.', '.20..2.2', '3.0..21.', '..22.1.3', '.2.2.1..'],
    inside: ['00000101', '00001101', '00011101', '00111111', '01110001', '11110111', '00100110', '11101111'] },
  { name: 'Harvest Fair', par: 720, text: 'The loop wanders far. Cross out what cannot be.',
    clues: ['132.3.3.0', '.22.1..0.', '.1..1..00', '.0..03.0.', '1.1....0.', '2..1.31.1', '2..01...3', '...102..3', '.2..3..2.'],
    inside: ['010101100', '010111000', '110110000', '111111000', '111110000', '100111000', '101110011', '101111110', '101010011'] },
  { name: 'Festival Finale', par: 900, text: 'The whole town square, one loop of light.',
    clues: ['.1..21.0..', '.211......', '12.12.32..', '........10', '.11..3....', '.10.1.1322', '3..1...2.1', '23.1.22.2.', '21.1..1...', '2..321..01'],
    inside: ['1001100000', '1001100000', '1101101000', '1101001100', '0111101000', '0111111011', '1111011111', '0011000001', '1111111101', '1110111000'] },
];
const EXTRA = null;
const starRules = (l) => ['Light one loop that matches every number', 'Use no hints', `Finish within ${formatTime(l.par)}`];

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
   Loop rules. Edges are numbered in one list: first all the
   level ones, row by row, then all the upright ones.
   An edge is 0 (dark), 1 (lit) or 2 (crossed out).
   --------------------------------------------------------- */
function parseSquare(level) {
  const width = level.clues[0].length;
  const height = level.clues.length;
  const flat = width * (height + 1);
  const count = flat + (width + 1) * height;
  const clues = level.clues.join('').split('').map((ch) => (ch === '.' ? -1 : Number(ch)));
  const cells = [];
  const ends = [];                       // the two posts of every edge
  const posts = [];                      // the edges at every post
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      cells.push([y * width + x, (y + 1) * width + x, flat + y * (width + 1) + x, flat + y * (width + 1) + x + 1]);
    }
  }
  for (let y = 0; y <= height; y++) for (let x = 0; x < width; x++) ends[y * width + x] = [y * (width + 1) + x, y * (width + 1) + x + 1];
  for (let y = 0; y < height; y++) for (let x = 0; x <= width; x++) ends[flat + y * (width + 1) + x] = [y * (width + 1) + x, (y + 1) * (width + 1) + x];
  for (let p = 0; p < (width + 1) * (height + 1); p++) posts.push([]);
  ends.forEach((pair, e) => pair.forEach((p) => posts[p].push(e)));
  // The answer: the edges where inside meets outside
  const into = (x, y) => (x >= 0 && y >= 0 && x < width && y < height && level.inside[y][x] === '1' ? 1 : 0);
  const answer = [];
  for (let e = 0; e < count; e++) {
    let x, y, other;
    if (e < flat) { x = e % width; y = Math.floor(e / width); other = into(x, y - 1); }
    else { x = (e - flat) % (width + 1); y = Math.floor((e - flat) / (width + 1)); other = into(x - 1, y); }
    answer.push(into(x, y) !== other ? 1 : 0);
  }
  return { width, height, flat, count, clues, cells, ends, posts, answer };
}

const litAround = (edges, list) => list.reduce((n, e) => n + (edges[e] === 1 ? 1 : 0), 0);

/** True when the lit edges form exactly one loop and every number is right. */
function isSolved(square, edges) {
  if (square.cells.some((list, i) => square.clues[i] >= 0 && litAround(edges, list) !== square.clues[i])) return false;
  if (square.posts.some((list) => { const n = litAround(edges, list); return n !== 0 && n !== 2; })) return false;
  const lit = [];
  for (let e = 0; e < square.count; e++) if (edges[e] === 1) lit.push(e);
  if (!lit.length) return false;
  // Walk along the loop from the first edge: it must pass every lit edge
  let edge = lit[0];
  let post = square.ends[edge][1];
  let steps = 1;
  for (;;) {
    edge = square.posts[post].find((e) => e !== edge && edges[e] === 1);
    if (edge === lit[0]) break;
    post = square.ends[edge][0] === post ? square.ends[edge][1] : square.ends[edge][0];
    steps++;
  }
  return steps === lit.length;
}

function starsFor(hints, seconds, level) {
  return 1 + (hints === 0 ? 1 : 0) + (seconds <= level.par ? 1 : 0);
}

/* ---------------------------------------------------------
   Playing. S holds everything about the square being lit.
   The keyboard cursor moves on a half-step grid: (u, v) with
   one of them odd is an edge.
   --------------------------------------------------------- */
let S = null;
const LONG_PRESS = 0.4;

function setupLevel(level) {
  const square = parseSquare(level);
  const size = Math.floor(560 / Math.max(square.width, square.height));
  S = {
    level, square, size, x: (W - size * square.width) / 2, y: 40 + (560 - size * square.height) / 2,
    edges: new Array(square.count).fill(0), locked: new Set(), history: [], hints: 0, time: 0,
    u: 1, v: 0, crossing: false, press: null, solved: false,
    message: 'Tap between two posts to hang a lantern',
  };
}

/** The edge at cursor position (u, v), or -1 on a post or in a square. */
function edgeAt(u, v) {
  const { width, flat } = S.square;
  if (u % 2 === 1 && v % 2 === 0) return (v / 2) * width + (u - 1) / 2;
  if (u % 2 === 0 && v % 2 === 1) return flat + ((v - 1) / 2) * (width + 1) + u / 2;
  return -1;
}

/** Lights (mark 1) or crosses (mark 2) an edge; doing it again clears it. */
function toggle(e, mark) {
  if (S.solved || e < 0 || S.locked.has(e)) return false;
  S.history.push([e, S.edges[e]]);
  S.edges[e] = S.edges[e] === mark ? 0 : mark;
  if (S.edges[e] === 1) {
    const forked = S.square.ends[e].some((p) => litAround(S.edges, S.square.posts[p]) > 2);
    sound.tone(forked ? 180 : 520 + (e % 5) * 60, 0.1, forked ? 'sawtooth' : 'triangle', 0.14, forked ? 120 : 760);
    S.message = forked ? 'A post can hold only two lanterns' : 'Lantern lit';
    const p = edgePosition(e);
    burst(p.x, p.y, forked ? '#ff6b6b' : '#ffcf6b', 8, 70);
  } else {
    sound.tone(S.edges[e] ? 220 : 300, 0.05, 'triangle', 0.12);
    S.message = S.edges[e] ? 'Crossed out' : 'Cleared';
  }
  checkSolved();
  return true;
}

function checkSolved() {
  if (S.solved || !isSolved(S.square, S.edges)) return;
  S.solved = true;
  S.message = 'The festival shines!';
  S.edges.forEach((v, e) => { if (v === 1) { const p = edgePosition(e); burst(p.x, p.y, pick(['#ffcf6b', '#ff8a5c', '#fff2b0']), 4); } });
  endLevel({
    stars: starsFor(S.hints, S.time, S.level),
    score: Math.max(100, 1000 + Math.round((S.level.par * 2 - S.time) * 3) - S.hints * 200),
    title: 'The festival shines!', reason: `${formatTime(S.time)}, ${S.hints} hint${S.hints === 1 ? '' : 's'}`,
  });
}

function undo() {
  if (S.solved) return false;
  const last = S.history.pop();
  if (!last) return false;
  S.edges[last[0]] = last[1];
  S.message = 'Undone';
  sound.tone(440, 0.07, 'triangle', 0.14, 300);
  return true;
}

/** Puts out a wrong lantern first; otherwise lights one that belongs to the loop. */
function hint() {
  if (S.solved) return false;
  const { answer } = S.square;
  let e = S.edges.findIndex((v, i) => v === 1 && !answer[i]);
  if (e >= 0) {
    S.edges[e] = 2;
    S.message = 'That lantern did not belong';
  } else {
    const missing = answer.map((v, i) => (v && S.edges[i] !== 1 ? i : -1)).filter((i) => i >= 0);
    if (!missing.length) return false;
    const touching = missing.find((i) => S.square.ends[i].some((p) => litAround(S.edges, S.square.posts[p]) === 1));
    e = touching === undefined ? missing[0] : touching;
    S.edges[e] = 1;
    S.message = 'The lamplighter lit one for you';
  }
  S.hints++;
  S.locked.add(e);
  S.history.length = 0;
  sound.tone(880, 0.2, 'sine', 0.18, 1320);
  const p = edgePosition(e);
  burst(p.x, p.y, '#9ee7ff', 16);
  checkSolved();
  return true;
}

function toggleMode() {
  S.crossing = !S.crossing;
  S.message = S.crossing ? 'Taps now cross out' : 'Taps now hang lanterns';
  sound.click();
}

function updateGame(dt) {
  S.time += dt;
  if (S.press && (S.press.t += dt) >= LONG_PRESS) {
    const e = S.press.edge;
    S.press = null;
    toggle(e, 2);
  }
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'x') { toggle(edgeAt(S.u, S.v), 2); return true; }
  if (key === 'u' || key === 'z' || key === 'Backspace') { undo(); return true; }
  if (key === 'h') { hint(); return true; }
  if (key === 'c') { toggleMode(); return true; }
  return false;
}

function onPress(action) {
  if (action === 'fire') { toggle(edgeAt(S.u, S.v), 1); return; }
  const { width, height } = S.square;
  if (action === 'left') S.u = Math.max(0, S.u - 1);
  if (action === 'right') S.u = Math.min(2 * width, S.u + 1);
  if (action === 'up') S.v = Math.max(0, S.v - 1);
  if (action === 'down') S.v = Math.min(2 * height, S.v + 1);
}

const TOOLS = [
  { id: 'mode', run: toggleMode },
  { id: 'undo', label: '↶ Undo', run: undo },
  { id: 'hint', label: '✦ Hint', run: hint },
].map((t, i) => ({ ...t, x: 20 + i * 204, y: 636, w: 192, h: 70 }));

/** The edge nearest to a point, or -1 when it is too far from all of them. */
function nearestEdge(x, y) {
  let best = -1;
  let dist = S.size * 0.6;
  for (let e = 0; e < S.square.count; e++) {
    const p = edgePosition(e);
    const d = Math.abs(p.x - x) + Math.abs(p.y - y);
    if (d < dist) { dist = d; best = e; }
  }
  return best;
}

function onPointer(type, x, y, kind, button) {
  if (type === 'up') {
    const press = S.press;
    S.press = null;
    if (press) toggle(press.edge, S.crossing ? 2 : 1);
    return;
  }
  if (type !== 'down') return;
  const tool = TOOLS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (tool) { tool.run(); return; }
  const e = nearestEdge(x, y);
  if (e < 0) return;
  const [a] = S.square.ends[e];
  const { width, flat } = S.square;
  const px = a % (width + 1);
  const py = Math.floor(a / (width + 1));
  S.u = 2 * px + (e < flat ? 1 : 0);
  S.v = 2 * py + (e < flat ? 0 : 1);
  if (kind === 'touch') S.press = { edge: e, t: 0 };     // a long press crosses out
  else toggle(e, button === 2 || S.crossing ? 2 : 1);
}

const hudValues = () => [['Time', formatTime(S.time)], ['Hints', S.hints], ['3 ★', formatTime(S.level.par)]];

/* ---------------------------------------------------------
   Drawing: a night festival
   --------------------------------------------------------- */
function postPosition(p) {
  const w = S.square.width + 1;
  return { x: S.x + (p % w) * S.size, y: S.y + Math.floor(p / w) * S.size };
}

function edgePosition(e) {
  const a = postPosition(S.square.ends[e][0]);
  const b = postPosition(S.square.ends[e][1]);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function drawLantern(c, x, y, r, color) {
  c.fillStyle = 'rgba(255,190,80,.18)';
  circle(c, x, y, r * 2.1); c.fill();
  c.fillStyle = color;
  c.beginPath(); c.ellipse(x, y, r, r * 1.15, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,248,200,.85)';
  c.beginPath(); c.ellipse(x, y, r * 0.42, r * 0.6, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#5a1f2e';
  c.fillRect(x - r * 0.55, y - r * 1.35, r * 1.1, r * 0.35);
  c.fillRect(x - r * 0.55, y + r, r * 1.1, r * 0.35);
}

function drawGame(c, time) {
  c.fillStyle = '#141235';
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    c.fillStyle = `rgba(255,255,230,${0.15 + (i % 5) * 0.08})`;
    c.fillRect((i * 137) % W, (i * 89) % H, 2, 2);
  }
  const { square, size: s, edges } = S;
  c.fillStyle = '#211c4a';
  roundRect(c, S.x - 16, S.y - 16, square.width * s + 32, square.height * s + 32, 18); c.fill();

  c.textAlign = 'center';
  c.font = `bold ${Math.round(s * 0.46)}px ${INFO.font}`;
  square.clues.forEach((clue, i) => {
    if (clue < 0) return;
    const n = litAround(edges, square.cells[i]);
    c.fillStyle = n === clue ? '#6f6a9e' : n > clue ? '#ff7a7a' : '#f6efff';
    c.fillText(String(clue), S.x + (i % square.width + 0.5) * s, S.y + (Math.floor(i / square.width) + 0.66) * s);
  });

  for (let e = 0; e < square.count; e++) {
    const a = postPosition(square.ends[e][0]);
    const b = postPosition(square.ends[e][1]);
    const m = edgePosition(e);
    if (edges[e] === 1) {
      c.strokeStyle = S.locked.has(e) ? '#9ee7ff' : '#e9b45c';
      c.lineWidth = Math.max(3, s * 0.06);
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      const glow = reduceMotion ? 0 : Math.sin(time * 3 + e) * s * 0.008;
      for (const t of [0.3, 0.7]) drawLantern(c, lerp(a.x, b.x, t), lerp(a.y, b.y, t), s * 0.095 + glow, t < 0.5 ? '#ff8a3d' : '#ff5c6c');
    } else if (edges[e] === 2) {
      const r = s * 0.09;
      c.strokeStyle = S.locked.has(e) ? '#9ee7ff' : '#8e88bd';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(m.x - r, m.y - r); c.lineTo(m.x + r, m.y + r);
      c.moveTo(m.x + r, m.y - r); c.lineTo(m.x - r, m.y + r);
      c.stroke();
    } else {
      c.strokeStyle = 'rgba(190,180,255,.16)';
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
  }
  square.posts.forEach((list, p) => {
    const at = postPosition(p);
    c.fillStyle = litAround(edges, list) > 2 ? '#ff5c5c' : '#d8c9a3';
    circle(c, at.x, at.y, Math.max(4, s * 0.075)); c.fill();
  });

  c.strokeStyle = '#7df0d0';
  c.lineWidth = 3;
  circle(c, S.x + S.u * s / 2, S.y + S.v * s / 2, s * 0.2); c.stroke();

  for (const b of TOOLS) {
    const on = b.id === 'mode' && S.crossing;
    c.fillStyle = on ? '#b8b0ff' : '#ffd98a';
    roundRect(c, b.x, b.y, b.w, b.h, 35); c.fill();
    c.fillStyle = '#2a1638';
    c.font = 'bold 24px ' + INFO.font;
    c.fillText(b.id === 'mode' ? (S.crossing ? '✕ Crossing' : '🏮 Lighting') : b.label, b.x + b.w / 2, b.y + 44, b.w - 16);
  }
  c.fillStyle = '#f6efff';
  c.font = 'bold 19px ' + INFO.font;
  c.fillText(S.message, W / 2, 740, 600);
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
  if (S) S.press = null;          // a half-finished touch is forgotten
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.button);
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.init();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer */ }
  sendPointer('down', e);
});
canvas.addEventListener('pointermove', (e) => sendPointer('move', e));
canvas.addEventListener('pointerup', (e) => sendPointer('up', e));
canvas.addEventListener('pointercancel', () => { S.press = null; });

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
