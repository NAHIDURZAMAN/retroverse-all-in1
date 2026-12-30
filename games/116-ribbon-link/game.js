/* =========================================================
   116 · RIBBON LINK: game.js
   Sew a ribbon between each pair of matching buttons until the
   whole cloth is covered. Plain JavaScript and canvas.

   Sections: levels → helpers and sound → the cloth and its
             ribbons → drawing → shared shell
   ========================================================= */
'use strict';

const W = 600;
const H = 680;
const INFO = { id: 'ribbon-link', font: '"Palatino Linotype", "Book Antiqua", Palatino, serif' };

/* ---------------------------------------------------------
   Levels. Every ribbon is written as "start square:steps"
   (U R D L). Its two ends are the pair of buttons; the steps
   are the answer, used by Hint and by the tests. Each board
   was checked by a computer search to have one tidy answer.
   seams: "a-b" = no ribbon can pass between squares a and b.
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Stitch', text: 'Drag from a button to its twin. Then fill every square of the cloth.', size: 5, ribbons: '12:UR 13:RUULLLLD 6:DDRRRD 23:LLLUU', seams: '' },
  { name: 'Two by Two', text: 'Five ribbons. Ribbons may never cross: drawing over one snips it.', size: 5, ribbons: '12:DR 13:ULU 3:RDDDDL 22:LLUUUU 1:DDD', seams: '' },
  { name: 'Sampler', text: 'Start with the ribbon that has the fewest ways to go.', size: 6, ribbons: '12:RRDDL 19:LDDRRRUR 34:RUUUUULLLL 0:DRRRRD 15:DR', seams: '' },
  { name: 'Button Box', text: 'Six pairs. Look at the corners first.', size: 6, ribbons: '13:LUUR 7:RDDLLDDR 25:RDRRRUU 17:LDDL 21:UURR 5:LLL', seams: '' },
  { name: 'Wide Cloth', text: 'A bigger cloth. Edges are a good place to begin.', size: 7, ribbons: '30:LLDDRRRRUR 47:RUUUUUUL 12:DDDL 25:UUULLD 10:DLLUUL 7:DDRRRDDLL', seams: '' },
  { name: 'Seven Buttons', text: 'Seven ribbons to thread side by side.', size: 7, ribbons: '24:LLLUUURRD 8:DRRUU 4:RRDDD 34:LUUUL 18:DDDRR 48:LLLLUL 43:LUURRRD', seams: '' },
  { name: 'Seams', text: 'Dark stitched seams: no ribbon can pass through them.', size: 7, ribbons: '46:LLLLUUUUUUR 8:DDDDRRRRDR 41:UUL 33:LLLUUUURRR 6:DDLLDL 17:URR', seams: '4-11 17-18 7-8 25-26 37-44' },
  { name: 'Quilt', text: 'Eight ribbons on a large quilt.', size: 8, ribbons: '36:UUUURRRDDL 14:LDDRRDDDDL 61:LLLLLU 40:UUUUURRRDDL 10:LDDDDR 34:UR 35:DRRUR 46:DLLLLL', seams: '' },
  { name: 'Patchwork', text: 'Seams and long ribbons together.', size: 8, ribbons: '27:DRD 43:LUUURU 10:URRDDRRU 13:URRDDDLD 39:DDDLLLLL 57:LUUUUUUUR 9:DDDDDRRRRR 46:LUUL', seams: '36-37 27-28 28-36 19-20 41-42 38-46 46-47 50-58' },
  { name: 'Grand Tapestry', text: 'Nine ribbons, eighty-one squares. Take your time.', size: 9, ribbons: '68:LUUURRD 50:DRDR 61:UUULLLLDDDDL 74:RRRRRRUUUU 35:ULU 17:ULLDDLLL 20:DDDDLDDL 63:UURUUUURRRR 5:LLLLLDDDD', seams: '36-37 73-74 64-65 5-14 56-65 42-43' },
];
const EXTRA = null;
const spare = 3;     // strokes allowed beyond one per ribbon, for the second star
const starRules = (level) => ['Join every pair and fill every square', `Use ${level.ribbons.split(' ').length + spare} strokes or fewer`, 'Use no hints'];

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
   The cloth and its ribbons
   --------------------------------------------------------- */
const BOARD = { x: 20, y: 20, size: 560 };
const BUTTONS = [
  { id: 'undo', x: 40, label: '↶ Undo (Z)' },
  { id: 'clear', x: 220, label: '✂ Clear (C)' },
  { id: 'hint', x: 400, label: '✦ Hint (H)' },
];
const BY = 604;
const BW = 160;
const BH = 56;
const COLORS = ['#d7263d', '#1b6ec2', '#2e933c', '#f2a900', '#7b3fb5', '#00868b', '#e8601c', '#c2408f', '#5d4a37', '#4b5563'];
const MARKS = ['●', '▲', '■', '★', '♥', '♦', '✚', '☾', '✿', '♪'];
let S = null;

/** Turns "12:UR 13:RU…" into lists of squares. */
function parseRibbons(text, n) {
  const step = { U: -n, R: 1, D: n, L: -1 };
  return text.split(' ').map((part) => {
    const [start, moves] = part.split(':');
    const cells = [Number(start)];
    for (const m of moves) cells.push(cells[cells.length - 1] + step[m]);
    return cells;
  });
}

const seamKey = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);

function setupLevel(level) {
  const n = level.size;
  const solution = parseRibbons(level.ribbons, n);
  S = {
    level, n, solution, ends: solution.map((p) => [p[0], p[p.length - 1]]),
    paths: solution.map(() => []), seams: new Set(level.seams ? level.seams.split(' ') : []),
    active: -1, holder: null, before: null, history: [], last: -1, moves: 0, hints: 0, time: 0, cursor: 0, showCursor: false,
  };
}

const adjacent = (a, b) => Math.abs(a % S.n - b % S.n) + Math.abs(Math.floor(a / S.n) - Math.floor(b / S.n)) === 1;
const endColor = (cell) => S.ends.findIndex((e) => e.includes(cell));
const pathColor = (cell) => S.paths.findIndex((p) => p.includes(cell));
const linked = (c) => {
  const p = S.paths[c];
  return p.length > 1 && S.ends[c].includes(p[0]) && S.ends[c].includes(p[p.length - 1]);
};
const linkedCount = () => S.paths.filter((p, c) => linked(c)).length;
const filled = () => S.paths.reduce((sum, p) => sum + (p.length > 1 ? p.length : 0), 0);
const snapshot = () => S.paths.map((p) => p.slice());
const same = (a, b) => a.join('|') === b.join('|');

/** Picks up a ribbon at a button or anywhere along it. */
function grab(cell) {
  const end = endColor(cell);
  const color = end >= 0 ? end : pathColor(cell);
  if (color < 0) return false;
  S.before = snapshot();
  S.active = color;
  if (end >= 0) S.paths[color] = [cell];
  else S.paths[color].length = S.paths[color].indexOf(cell) + 1;
  S.cursor = cell;
  sound.tone(330 + color * 45, 0.08, 'sine', 0.18);
  return true;
}

/** Pulls the held ribbon one square further (or back). Returns false if it can't go there. */
function stepTo(cell) {
  const path = S.paths[S.active];
  const tip = path[path.length - 1];
  if (!adjacent(tip, cell) || S.seams.has(seamKey(tip, cell))) return false;
  const at = path.indexOf(cell);
  if (at >= 0) path.length = at + 1;                        // pulled back over itself
  else {
    if (path.length > 1 && S.ends[S.active].includes(tip)) return false;       // already joined
    const end = endColor(cell);
    if (end >= 0 && end !== S.active) return false;           // another pair's button
    const other = pathColor(cell);
    if (other >= 0) {                                         // snip the ribbon in the way
      S.paths[other].length = S.paths[other].indexOf(cell);
      if (S.paths[other].length < 2) S.paths[other] = [];
      sound.noise(0.08, 0.2, 2500);
    }
    path.push(cell);
    sound.tone(392 * 2 ** ((path.length % 12) / 12), 0.05, 'triangle', 0.08);
    if (linked(S.active)) {
      const p = cellCentre(cell);
      burst(p.x, p.y, COLORS[S.active], 16, 150, 6);
      sound.tone(660, 0.18, 'sine', 0.2, 990);
    }
  }
  S.cursor = cell;
  return true;
}

/** Lets go: counts one stroke (going on with the same ribbon is free). */
function drop() {
  if (S.active < 0) return;
  const color = S.active;
  S.active = -1;
  S.holder = null;
  if (S.paths[color].length < 2) S.paths[color] = [];
  if (same(S.paths, S.before)) return;
  S.history.push(S.before);
  if (color !== S.last) { S.moves++; S.last = color; }
  checkWin();
}

function undo() {
  drop();
  if (!S.history.length) return;
  S.paths = S.history.pop();
  S.last = -1;
  sound.click();
}

function clearCloth() {
  drop();
  if (!filled()) return;
  S.history.push(snapshot());
  S.paths = S.solution.map(() => []);
  S.last = -1;
  sound.noise(0.2, 0.2, 1800);
}

/** Lays one ribbon the right way. Costs the third star. */
function hint() {
  drop();
  const shape = (p) => p.slice().sort((a, b) => a - b).join();
  const color = S.solution.findIndex((sol, c) => !linked(c) || shape(S.paths[c]) !== shape(sol));
  if (color < 0) return;
  S.history.push(snapshot());
  const cells = S.solution[color];
  S.paths.forEach((p, c) => {
    if (c === color) return;
    const at = p.findIndex((cell) => cells.includes(cell));
    if (at >= 0) p.length = at;
    if (p.length < 2) S.paths[c] = [];
  });
  S.paths[color] = cells.slice();
  S.hints++;
  S.last = -1;
  sound.tone(880, 0.3, 'sine', 0.2, 1320);
  checkWin();
}

const starsFor = (moves, hints, pairs) => 1 + (moves <= pairs + spare ? 1 : 0) + (hints === 0 ? 1 : 0);

function checkWin() {
  if (linkedCount() !== S.ends.length || filled() !== S.n * S.n) return;
  const score = Math.max(100, 1000 + S.n * S.n * 50 - Math.floor(S.time) * 5 - S.moves * 30 - S.hints * 500);
  for (let c = 0; c < S.ends.length; c++) { const p = cellCentre(S.ends[c][0]); burst(p.x, p.y, COLORS[c], 12, 200, 6); }
  endLevel({ stars: starsFor(S.moves, S.hints, S.ends.length), score, title: 'Beautifully sewn!', reason: `${S.moves} strokes in ${formatTime(S.time)}` });
}

function updateGame(dt) { S.time += dt; }

/* ---------- Controls ---------- */
const cellSize = () => BOARD.size / S.n;
function cellCentre(cell) {
  const s = cellSize();
  return { x: BOARD.x + (cell % S.n + 0.5) * s, y: BOARD.y + (Math.floor(cell / S.n) + 0.5) * s };
}
function cellAt(x, y) {
  const col = Math.floor((x - BOARD.x) / cellSize());
  const row = Math.floor((y - BOARD.y) / cellSize());
  return col >= 0 && row >= 0 && col < S.n && row < S.n ? row * S.n + col : -1;
}

/** A fast finger can skip squares, so the ribbon walks there one square at a time. */
function pullTowards(cell) {
  for (let i = 0; i < S.n * 2 && S.active >= 0; i++) {
    const tip = S.paths[S.active][S.paths[S.active].length - 1];
    if (tip === cell) return;
    const dx = cell % S.n - tip % S.n;
    const dy = Math.floor(cell / S.n) - Math.floor(tip / S.n);
    const across = dx ? tip + Math.sign(dx) : -1;
    const down = dy ? tip + Math.sign(dy) * S.n : -1;
    const order = Math.abs(dx) >= Math.abs(dy) ? [across, down] : [down, across];
    if (!order.some((next) => next >= 0 && stepTo(next))) return;
  }
}

function onKey(key, e) {
  const move = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] }[key];
  if (move) {
    S.showCursor = true;
    const col = clamp(S.cursor % S.n + move[0], 0, S.n - 1);
    const row = clamp(Math.floor(S.cursor / S.n) + move[1], 0, S.n - 1);
    const cell = row * S.n + col;
    if (S.active < 0) S.cursor = cell;
    else if (cell !== S.cursor && stepTo(cell) && linked(S.active)) drop();
    return true;
  }
  if (key === ' ' || key === 'Enter') {
    if (e.repeat) return true;
    S.showCursor = true;
    if (S.active >= 0) drop(); else grab(S.cursor);
    return true;
  }
  if (key === 'z' || key === 'Backspace') { undo(); return true; }
  if (key === 'c') { if (!e.repeat) clearCloth(); return true; }
  if (key === 'h') { if (!e.repeat) hint(); return true; }
  return false;
}
function onPress() {}

function onPointer(type, x, y, e) {
  const id = e && e.pointerId !== undefined ? e.pointerId : 0;
  if (type === 'down') {
    if (e && e.button > 0) return;
    const button = BUTTONS.find((b) => x >= b.x && x <= b.x + BW && y >= BY && y <= BY + BH);
    if (button) { ({ undo, clear: clearCloth, hint })[button.id](); return; }
    if (S.active >= 0) { if (S.holder !== null) return; drop(); }     // one finger at a time
    S.showCursor = false;
    const cell = cellAt(x, y);
    if (cell >= 0 && grab(cell)) S.holder = id;
  } else if (S.holder === id && S.active >= 0) {
    const cell = cellAt(x, y);
    if (cell >= 0) pullTowards(cell);
    if (type === 'up') drop();
  }
}

function onRelease() {
  if (S && S.active >= 0) {
    S.paths = S.before;
    S.active = -1;
    S.holder = null;
  }
}

const hudValues = () => [['Pairs', linkedCount() + '/' + S.ends.length], ['Filled', Math.round(100 * filled() / (S.n * S.n)) + '%'], ['Strokes', S.moves], ['Time', formatTime(S.time)]];

/* ---------------------------------------------------------
   Drawing: linen, satin ribbons and sewn-on buttons
   --------------------------------------------------------- */
function line(c, cells, width, color) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  cells.forEach((cell, i) => { const p = cellCentre(cell); if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); });
  c.stroke();
}

function drawGame(c, time) {
  const s = cellSize();
  c.fillStyle = '#e9dcc3';
  c.fillRect(0, 0, W, H);
  // The weave of the linen
  c.fillStyle = 'rgba(120, 90, 50, .07)';
  for (let i = 0; i < W; i += 8) { c.fillRect(i, 0, 2, H); c.fillRect(0, i + 4, W, 2); }
  c.fillStyle = '#f6eedd';
  roundRect(c, BOARD.x - 8, BOARD.y - 8, BOARD.size + 16, BOARD.size + 16, 14); c.fill();
  c.setLineDash([9, 7]);
  c.strokeStyle = '#a5805a'; c.lineWidth = 2;
  roundRect(c, BOARD.x - 14, BOARD.y - 14, BOARD.size + 28, BOARD.size + 28, 18); c.stroke();
  c.setLineDash([]);

  S.paths.forEach((p, color) => {
    if (p.length < 2) return;
    c.globalAlpha = 0.16;
    c.fillStyle = COLORS[color];
    for (const cell of p) c.fillRect(BOARD.x + (cell % S.n) * s + 2, BOARD.y + Math.floor(cell / S.n) * s + 2, s - 4, s - 4);
    c.globalAlpha = 1;
  });
  c.strokeStyle = 'rgba(120, 90, 50, .35)'; c.lineWidth = 1.5;
  c.beginPath();
  for (let i = 0; i <= S.n; i++) {
    c.moveTo(BOARD.x + i * s, BOARD.y); c.lineTo(BOARD.x + i * s, BOARD.y + BOARD.size);
    c.moveTo(BOARD.x, BOARD.y + i * s); c.lineTo(BOARD.x + BOARD.size, BOARD.y + i * s);
  }
  c.stroke();

  c.lineCap = 'round'; c.lineJoin = 'round';
  S.paths.forEach((p, color) => {
    if (p.length < 2) return;
    line(c, p, s * 0.42, 'rgba(70, 40, 20, .3)');
    line(c, p, s * 0.36, COLORS[color]);
    line(c, p, s * 0.09, 'rgba(255, 255, 255, .35)');     // the shine of satin
  });

  // Seams: thick dark stitching between two squares
  for (const key of S.seams) {
    const [a, b] = key.split('-').map(Number);
    const p = cellCentre(a);
    const q = cellCentre(b);
    const mx = (p.x + q.x) / 2;
    const my = (p.y + q.y) / 2;
    const vertical = b - a === 1;
    const dx = vertical ? 0 : s / 2;
    const dy = vertical ? s / 2 : 0;
    c.strokeStyle = '#4a2f1b'; c.lineWidth = 7;
    c.beginPath(); c.moveTo(mx - dx, my - dy); c.lineTo(mx + dx, my + dy); c.stroke();
    c.setLineDash([3, 9]); c.strokeStyle = '#f6eedd'; c.lineWidth = 2; c.stroke(); c.setLineDash([]);
  }

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  S.ends.forEach((ends, color) => {
    const done = linked(color);
    for (const cell of ends) {
      const p = cellCentre(cell);
      const beat = color === S.active && !reduceMotion ? 1 + Math.sin(time * 8) * 0.05 : 1;
      c.fillStyle = 'rgba(70, 40, 20, .3)'; circle(c, p.x + 2, p.y + 3, s * 0.34 * beat); c.fill();
      c.fillStyle = COLORS[color]; circle(c, p.x, p.y, s * 0.34 * beat); c.fill();
      c.strokeStyle = done ? '#fff' : 'rgba(255,255,255,.45)'; c.lineWidth = done ? 4 : 2; circle(c, p.x, p.y, s * 0.27 * beat); c.stroke();
      c.fillStyle = '#fff'; c.font = `bold ${Math.round(s * 0.34)}px ${INFO.font}`; c.fillText(MARKS[color], p.x, p.y + 1);
    }
  });

  if (S.showCursor) {
    c.strokeStyle = '#2b1a0e'; c.lineWidth = S.active >= 0 ? 6 : 3;
    c.strokeRect(BOARD.x + (S.cursor % S.n) * s + 4, BOARD.y + Math.floor(S.cursor / S.n) * s + 4, s - 8, s - 8);
  }

  c.font = 'bold 21px ' + INFO.font;
  for (const b of BUTTONS) {
    c.fillStyle = '#7a4e2d'; roundRect(c, b.x, BY, BW, BH, 14); c.fill();
    c.setLineDash([6, 5]); c.strokeStyle = '#f6eedd'; c.lineWidth = 1.5; roundRect(c, b.x + 5, BY + 5, BW - 10, BH - 10, 10); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#fff7e8'; c.fillText(b.label, b.x + BW / 2, BY + BH / 2 + 1);
  }
  c.textBaseline = 'alphabetic';
  c.lineCap = 'butt';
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
  onRelease();       // drop whatever a finger or the mouse was doing
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  sound.init();
  if (key === 'Escape') { goBack(); return; }
  if (key === 'm') { if (!e.repeat) toggleSound(); return; }
  if (game.state === 'playing') {
    if (onKey(key, e)) { e.preventDefault(); return; }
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e);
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
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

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
