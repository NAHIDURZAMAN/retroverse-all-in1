/* =========================================================
   112 · FIREFLY SWITCH: game.js
   Every jar in the night meadow must glow. Touching a jar
   flips it and the jars beside it. No image files, no libraries.

   Sections: levels → helpers and sound → puzzle rules
             → playing → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 720;
const INFO = { id: 'firefly-switch', font: '"Trebuchet MS", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Levels
   map: o = jar (flips itself + the jars above, below, left, right)
        x = moth jar (flips itself + the four diagonal jars)
        . = no jar here
   wrap: the edges join, so the left side touches the right
   par: the fewest touches that solve it (checked when the level is built)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Glow', map: ['ooo', 'ooo', 'ooo'], par: 2, seed: 3, text: 'Touch a jar: it and its neighbours flip between glowing and asleep. Wake every jar.' },
  { name: 'Porch Step', map: ['ooo', 'ooo', 'ooo'], par: 4, seed: 8, text: 'The order of your touches never matters, only which jars you choose.' },
  { name: 'Long Bench', map: ['oooo', 'oooo', 'oooo'], par: 4, seed: 5, text: 'A wider shelf. Corners flip only three jars.' },
  { name: 'Pond Ring', map: ['ooooo', 'o...o', 'o...o', 'o...o', 'ooooo'], par: 6, seed: 12, text: 'Jars in a ring around the pond. Nothing flips across the water.' },
  { name: 'Clover Patch', map: ['.ooo.', 'ooooo', 'ooooo', 'ooooo', '.ooo.'], par: 6, seed: 21, text: 'Work row by row: fix a sleeping jar by touching the one below it.' },
  { name: 'Moth Visitors', map: ['oooo', 'oxxo', 'oxxo', 'oooo'], par: 6, seed: 17, text: 'Violet moth jars marked ✕ flip the jars on their diagonals instead.' },
  { name: 'Wide Meadow', map: ['ooooo', 'ooooo', 'ooooo', 'ooooo', 'ooooo'], par: 8, seed: 31, text: 'Twenty-five jars. Chase the dark ones downwards.' },
  { name: 'Round the World', map: ['ooooo', 'ooooo', 'ooooo', 'ooooo'], wrap: true, par: 7, seed: 44, text: 'The edges are joined: a jar on the left also flips its partner on the far right.' },
  { name: 'Lantern Cross', map: ['xo.ox', 'ooooo', '.oxo.', 'ooooo', 'xo.ox'], par: 9, seed: 57, text: 'Both kinds of jar together. Watch the dots to see what each touch will flip.' },
  { name: 'Midsummer Night', map: ['.oooo.', 'oooooo', 'ooxxoo', 'ooxxoo', 'oooooo', '.oooo.'], par: 11, seed: 71, text: 'The great festival: thirty-two jars.' },
];
const EXTRA = { name: 'Random meadow', score: false, level: { name: 'Random meadow', map: ['ooooo', 'ooooo', 'ooooo', 'ooooo', 'ooooo'], par: 0, free: true } };
const twoLimit = (par) => Math.ceil(par * 1.6) + 1;
const starRules = (l) => ['Light every jar', `Use ${twoLimit(l.par)} touches or fewer`, `Use ${l.par} touches or fewer, without a hint`];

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
   Puzzle rules. The board is a list of jars; lit[i] is 1 or 0.
   Each jar has a mask: the bits of the jars its touch flips.
   --------------------------------------------------------- */
function makeBoard(level) {
  const rows = level.map.length;
  const cols = level.map[0].length;
  const jars = [];
  const at = {};
  level.map.forEach((line, y) => [...line].forEach((ch, x) => {
    if (ch !== '.') { at[x + ',' + y] = jars.length; jars.push({ x, y, moth: ch === 'x' }); }
  }));
  const masks = jars.map((jar) => {
    const steps = jar.moth ? [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] : [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
    let mask = 0n;
    for (const [dx, dy] of steps) {
      let x = jar.x + dx;
      let y = jar.y + dy;
      if (level.wrap) { x = (x + cols) % cols; y = (y + rows) % rows; }
      const j = at[x + ',' + y];
      if (j !== undefined) mask |= 1n << BigInt(j);
    }
    return mask;
  });
  return { rows, cols, jars, masks };
}

const bitsOf = (mask, n) => Array.from({ length: n }, (_, i) => Number((mask >> BigInt(i)) & 1n));

/** The shortest set of jars to touch so that every bit of `need` flips, or null.
    Solved as equations over 0 and 1 (Gaussian elimination). */
function solve(masks, need) {
  const n = masks.length;
  const rows = [];
  for (let cell = 0; cell < n; cell++) {
    let who = 0n;
    masks.forEach((m, press) => { if ((m >> BigInt(cell)) & 1n) who |= 1n << BigInt(press); });
    rows.push({ who, v: Number((need >> BigInt(cell)) & 1n) });
  }
  const pivots = [];
  const free = [];
  let r = 0;
  for (let col = 0; col < n; col++) {
    const bit = 1n << BigInt(col);
    const p = rows.findIndex((row, i) => i >= r && row.who & bit);
    if (p < 0) { free.push(col); continue; }
    [rows[r], rows[p]] = [rows[p], rows[r]];
    rows.forEach((row, i) => { if (i !== r && row.who & bit) { row.who ^= rows[r].who; row.v ^= rows[r].v; } });
    pivots.push(col);
    r++;
  }
  if (rows.slice(r).some((row) => row.v)) return null;
  let best = null;
  // Try every choice for the free jars and keep the shortest answer
  for (let pick = 0; pick < 1 << free.length; pick++) {
    const on = free.filter((_, k) => (pick >> k) & 1);
    pivots.forEach((col, i) => {
      let v = rows[i].v;
      for (const f of on) if ((rows[i].who >> BigInt(f)) & 1n) v ^= 1;
      if (v) on.push(col);
    });
    if (!best || on.length < best.length) best = on;
  }
  return best.sort((a, b) => a - b);
}

/** A start position whose shortest solution is exactly `par` touches. */
function scramble(board, par, rng) {
  const n = board.masks.length;
  const all = (1n << BigInt(n)) - 1n;
  for (let tries = 0; tries < 5000; tries++) {
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const need = order.slice(0, par).reduce((s, i) => s ^ board.masks[i], 0n);
    const best = solve(board.masks, need);
    if (best.length === par) return bitsOf(all ^ need, n);
  }
  return null;
}

function starsFor(moves, par, hinted) {
  if (moves <= par && !hinted) return 3;
  return moves <= twoLimit(par) ? 2 : 1;
}

/* ---------------------------------------------------------
   Playing. S holds everything about the meadow on screen.
   --------------------------------------------------------- */
let S = null;

function setupLevel(level) {
  const board = makeBoard(level);
  let lit;
  let par = level.par;
  if (level.free) {
    // Any random set of touches is solvable; its shortest solution sets the target
    do { const need = board.masks.filter(() => random() < 0.45).reduce((s, m) => s ^ m, 0n); lit = bitsOf(((1n << BigInt(board.jars.length)) - 1n) ^ need, board.jars.length); par = solve(board.masks, need).length; }
    while (par < 4);
    level = { ...level, par };
  } else {
    lit = scramble(board, par, makeRandom(level.seed));
  }
  const size = Math.min(130, 560 / Math.max(board.cols, board.rows));
  S = {
    level, board, lit, start: lit.slice(), par, size,
    x: (W - size * board.cols) / 2, y: 30 + (560 - size * board.rows) / 2,
    moves: 0, time: 0, clock: 0, history: [], hint: -1, hinted: false, solved: false,
    cursor: 0, showCursor: false, hover: -1, flash: {},
  };
}

function needMask() {
  return S.lit.reduce((s, v, i) => (v ? s : s | (1n << BigInt(i))), 0n);
}

function flip(jar) {
  bitsOf(S.board.masks[jar], S.lit.length).forEach((bit, i) => {
    if (bit) { S.lit[i] ^= 1; S.flash[i] = 0.3; }
  });
}

const jarCentre = (i) => [S.x + (S.board.jars[i].x + 0.5) * S.size, S.y + (S.board.jars[i].y + 0.5) * S.size];

function touchJar(jar) {
  if (S.solved || jar < 0 || jar >= S.lit.length) return false;
  flip(jar);
  S.moves++;
  S.history.push(jar);
  S.hint = -1;
  const lit = S.lit[jar];
  const [x, y] = jarCentre(jar);
  burst(x, y, lit ? '#e6ff7a' : '#7f9ad8', 9, 110, 4);
  sound.tone(lit ? 660 + (jar % 7) * 55 : 330 + (jar % 7) * 25, 0.18, 'sine', 0.2);
  sound.tone(lit ? 1320 : 165, 0.09, 'triangle', 0.06);
  if (S.lit.every(Boolean)) win();
  return true;
}

function win() {
  S.solved = true;
  for (let i = 0; i < S.lit.length; i++) burst(...jarCentre(i), '#fff3a0', 5, 90, 3);
  const stars = starsFor(S.moves, S.par, S.hinted);
  const score = Math.max(100, 500 + S.par * 200 - (S.moves - S.par) * 80 - Math.floor(S.time) * 3 - (S.hinted ? 200 : 0));
  endLevel({ stars, score, title: 'The meadow glows!', reason: `${S.moves} touches (best possible ${S.par}) in ${formatTime(S.time)}` });
}

function undo() {
  if (S.solved || !S.history.length) return;
  flip(S.history.pop());
  S.moves--;
  S.hint = -1;
  sound.tone(300, 0.1, 'triangle', 0.14, 220);
}

/** Rings one jar that belongs to a shortest solution from here. */
function showHint() {
  if (S.solved) return;
  const best = solve(S.board.masks, needMask());
  if (!best || !best.length) return;
  S.hint = best[0];
  S.hinted = true;
  sound.tone(880, 0.15, 'sine', 0.14, 1200);
}

function updateGame(dt) {
  S.time += dt;
  for (const k in S.flash) if ((S.flash[k] -= dt) <= 0) delete S.flash[k];
}

/* ---------- Controls ---------- */
/** Moves the cursor to the nearest jar in that direction, skipping gaps. */
function moveCursor(dir) {
  const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
  const here = S.board.jars[S.cursor];
  let best = -1;
  let score = Infinity;
  S.board.jars.forEach((j, i) => {
    const along = (j.x - here.x) * dx + (j.y - here.y) * dy;
    const side = Math.abs((j.x - here.x) * dy) + Math.abs((j.y - here.y) * dx);
    if (along > 0 && along + side * 3 < score) { score = along + side * 3; best = i; }
  });
  if (best >= 0) S.cursor = best;
}

function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  if (key === 'z' || key === 'u' || key === 'Backspace') { undo(); return true; }
  return false;
}

function onPress(action) {
  if (!S.showCursor) { S.showCursor = true; if (action !== 'fire') return; }
  if (action === 'fire') touchJar(S.cursor);
  else moveCursor(action);
}

const BUTTONS = [
  { x: 110, y: 632, w: 190, h: 58, label: () => 'Undo (Z)', run: undo },
  { x: 340, y: 632, w: 190, h: 58, label: () => 'Hint (H)', run: showHint },
];

function jarAt(x, y) {
  const cx = Math.floor((x - S.x) / S.size);
  const cy = Math.floor((y - S.y) / S.size);
  return S.board.jars.findIndex((j) => j.x === cx && j.y === cy);
}

function onPointer(type, x, y, kind) {
  const jar = jarAt(x, y);
  S.hover = kind === 'touch' ? -1 : jar;
  if (type !== 'down') return;
  S.showCursor = false;
  const b = BUTTONS.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  if (b) { b.run(); return; }
  if (jar >= 0) { S.cursor = jar; touchJar(jar); }
}

const hudValues = () => [['Touches', S.moves], ['3 ★', '≤ ' + S.par], ['Awake', S.lit.filter(Boolean).length + '/' + S.lit.length]];

/* ---------------------------------------------------------
   Drawing: glass jars in a night meadow
   --------------------------------------------------------- */
const scenery = (() => {
  const r = makeRandom(112);
  return {
    stars: Array.from({ length: 90 }, () => [r() * W, r() * H * 0.7, 0.6 + r() * 1.4]),
    grass: Array.from({ length: 110 }, () => [r() * W, 24 + r() * 60, (r() - 0.5) * 26]),
  };
})();

function drawMeadow(c) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1030');
  g.addColorStop(0.65, '#16294a');
  g.addColorStop(1, '#0d2b26');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(230,236,255,.6)';
  for (const [x, y, r] of scenery.stars) { circle(c, x, y, r); c.fill(); }
  c.strokeStyle = '#1d4a38';
  c.lineWidth = 3;
  c.lineCap = 'round';
  for (const [x, len, lean] of scenery.grass) { c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x, H - len * 0.6, x + lean, H - len); c.stroke(); }
}

function drawJar(c, i, time) {
  const jar = S.board.jars[i];
  const [cx, cy] = jarCentre(i);
  const s = S.size;
  const lit = S.lit[i] === 1;
  const flash = S.flash[i] && !reduceMotion ? S.flash[i] / 0.3 : 0;
  c.save();
  c.translate(cx, cy);
  const k = 1 + flash * 0.07;
  c.scale(k, k);
  if (lit) {
    const glow = c.createRadialGradient(0, s * 0.05, s * 0.05, 0, s * 0.05, s * 0.55);
    glow.addColorStop(0, 'rgba(230,255,120,.55)');
    glow.addColorStop(1, 'rgba(230,255,120,0)');
    c.fillStyle = glow;
    c.fillRect(-s * 0.55, -s * 0.5, s * 1.1, s * 1.1);
  }
  // Glass, neck and cork
  c.fillStyle = lit ? '#d9ee6a' : 'rgba(70,94,150,.35)';
  roundRect(c, -s * 0.32, -s * 0.25, s * 0.64, s * 0.66, s * 0.2);
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = jar.moth ? '#c59bff' : lit ? '#fbffd0' : '#6d86bd';
  c.stroke();
  c.fillStyle = jar.moth ? '#8d5fd3' : '#9a6b43';
  roundRect(c, -s * 0.2, -s * 0.37, s * 0.4, s * 0.13, 4);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)';
  roundRect(c, -s * 0.25, -s * 0.16, s * 0.07, s * 0.4, s * 0.035);
  c.fill();
  // The fireflies: flying when awake, resting at the bottom when asleep
  for (let f = 0; f < 3; f++) {
    const t = reduceMotion ? 0 : time * (1.3 + f * 0.4);
    const x = lit ? Math.cos(t + f * 2.1 + i) * s * 0.17 : (f - 1) * s * 0.14;
    const y = lit ? s * 0.07 + Math.sin(t * 1.3 + f * 2.1 + i) * s * 0.18 : s * 0.3;
    c.fillStyle = lit ? '#3d3a10' : '#8ea3cf';
    circle(c, x, y, s * 0.033);
    c.fill();
    if (lit) {
      c.fillStyle = 'rgba(255,255,255,.9)';
      circle(c, x - s * 0.035, y - s * 0.03, s * 0.022);
      circle(c, x + s * 0.035, y - s * 0.03, s * 0.022);
      c.fill();
    }
  }
  if (jar.moth) {
    c.fillStyle = lit ? '#4b2384' : '#d9c2ff';
    c.font = `bold ${Math.round(s * 0.2)}px ${INFO.font}`;
    c.textAlign = 'center';
    c.fillText('✕', 0, -s * 0.07);
  }
  c.restore();
}

function drawRing(c, i, color, dash) {
  const [cx, cy] = jarCentre(i);
  const s = S.size;
  c.strokeStyle = color;
  c.lineWidth = 4;
  c.setLineDash(dash);
  roundRect(c, cx - s * 0.45, cy - s * 0.45, s * 0.9, s * 0.9, 14);
  c.stroke();
  c.setLineDash([]);
}

function drawGame(c, time) {
  drawMeadow(c);
  S.board.jars.forEach((_, i) => drawJar(c, i, time));
  const aim = S.showCursor ? S.cursor : S.hover;
  if (aim >= 0 && !S.solved) {
    bitsOf(S.board.masks[aim], S.lit.length).forEach((bit, i) => {
      if (!bit) return;
      const [x, y] = jarCentre(i);
      c.fillStyle = '#ffffff';
      circle(c, x, y + S.size * 0.46, 5);
      c.fill();
    });
    if (S.showCursor) drawRing(c, aim, '#ffffff', []);
  }
  if (S.hint >= 0) drawRing(c, S.hint, '#ff9ed0', [10, 7]);

  c.textAlign = 'center';
  for (const b of BUTTONS) {
    c.fillStyle = '#ffe9a8';
    roundRect(c, b.x, b.y, b.w, b.h, 29);
    c.fill();
    c.fillStyle = '#14204a';
    c.font = 'bold 21px ' + INFO.font;
    c.fillText(b.label(), b.x + b.w / 2, b.y + 37);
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.button);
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
