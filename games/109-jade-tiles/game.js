/* =========================================================
   109 · JADE TILES: game.js
   Pair up stacked picture tiles in a garden pavilion.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → rules (pure functions)
             → turns and controls → tile art and drawing
             → shared shell
   ========================================================= */
'use strict';

let W = 960;                 // the table changes shape for tall (phone) screens
let H = 700;
const INFO = { id: 'jade-tiles', font: '"Palatino Linotype", "Book Antiqua", Georgia, serif' };

/* ---------------------------------------------------------
   Levels
   layers: blocks of tiles [x, y, across, down, layer], in half-tile units
   kinds: how many different pictures · mixes: how often you may mix
   shade: are blocked tiles darkened · par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Lily Pond', text: 'Match two free tiles with the same picture. A tile is free when nothing lies on it and its left or right side is open.', layers: [[2, 0, 4, 1, 0], [0, 2, 6, 2, 0], [2, 6, 4, 1, 0]], kinds: 8, mixes: 3, shade: true, par: 100, seed: 5 },
  { name: 'Stepping Stones', text: 'Your first stack: free the tiles underneath by taking the top ones.', layers: [[0, 0, 6, 4, 0], [2, 2, 4, 2, 1], [4, 3, 2, 2, 2]], kinds: 10, mixes: 3, shade: true, par: 140, seed: 8 },
  { name: 'Moon Gate', text: 'A ring with a gate in the middle. Both sides of the ring open up.', layers: [[2, 0, 6, 2, 0], [0, 4, 2, 4, 0], [12, 4, 2, 4, 0], [2, 12, 6, 2, 0], [4, 1, 4, 1, 1], [1, 5, 1, 3, 1], [13, 5, 1, 3, 1], [4, 13, 4, 1, 1]], kinds: 14, mixes: 3, shade: true, par: 200, seed: 13 },
  { name: 'Twin Towers', text: 'Two towers side by side. Do not leave one tower for last.', layers: [[0, 0, 4, 5, 0], [10, 0, 4, 5, 0], [1, 3, 3, 2, 1], [11, 3, 3, 2, 1], [8, 4, 1, 2, 0], [2, 3, 2, 2, 2], [12, 3, 2, 2, 2]], kinds: 16, mixes: 2, shade: true, par: 230, seed: 21 },
  { name: 'Pagoda', text: 'Four floors, each smaller than the one below.', layers: [[0, 0, 7, 7, 0], [2, 2, 5, 3, 1], [4, 3, 3, 2, 2], [5, 4, 2, 1, 3]], kinds: 20, mixes: 2, shade: true, par: 270, seed: 55 },
  { name: 'Bridge', text: 'A long bridge with high rails. Long rows open only from their ends.', layers: [[0, 0, 10, 2, 0], [2, 4, 8, 2, 0], [0, 8, 10, 2, 0], [2, 0, 8, 1, 1], [2, 10, 8, 1, 1], [4, 5, 6, 1, 1], [6, 5, 4, 1, 2]], kinds: 18, mixes: 2, shade: false, par: 320, seed: 34 },
  { name: 'Carp Streams', text: 'No more shading: look for yourself which tiles are free.', layers: [[0, 0, 9, 2, 0], [2, 4, 9, 2, 0], [0, 8, 9, 2, 0], [2, 12, 9, 2, 0], [4, 1, 5, 1, 1], [6, 5, 5, 1, 1], [4, 9, 5, 1, 1], [6, 13, 3, 1, 1]], kinds: 22, mixes: 2, shade: false, par: 380, seed: 89 },
  { name: 'Tea House', text: 'A broad roof over deep walls. Uncover the middle early.', layers: [[0, 2, 10, 6, 0], [2, 3, 8, 3, 1], [4, 4, 6, 2, 2]], kinds: 24, mixes: 1, shade: false, par: 420, seed: 144 },
  { name: 'Stone Lantern', text: 'Tall and narrow in the middle. Only one mix if you get stuck.', layers: [[4, 0, 6, 2, 0], [0, 4, 10, 5, 0], [4, 14, 6, 1, 0], [6, 0, 4, 2, 1], [4, 6, 6, 3, 1], [6, 7, 4, 2, 2], [8, 8, 2, 1, 3], [2, 4, 2, 1, 1], [14, 4, 2, 1, 1]], kinds: 24, mixes: 1, shade: false, par: 470, seed: 233 },
  { name: 'Jade Dragon', text: 'The great stack: a hundred and twenty tiles, five layers, one mix.', layers: [[0, 0, 10, 8, 0], [2, 2, 6, 4, 1], [4, 4, 4, 2, 2], [5, 4, 3, 2, 3], [6, 5, 2, 1, 4]], kinds: 24, mixes: 1, shade: false, par: 560, seed: 377 },
];
const EXTRA = null;
const starRules = (l) => ['Clear every tile', 'Clear them without mixing', `No mix, no hint, and within ${formatTime(l.par)}`];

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
   Rules. A tile has a place {x, y, z}: x and y count half
   tiles, z counts layers. A tile is two units wide and tall.
   --------------------------------------------------------- */
function buildLayout(layers) {
  const places = [];
  for (const [x0, y0, across, down, z] of layers) {
    for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) places.push({ x: x0 + i * 2, y: y0 + j * 2, z });
  }
  return places.sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
}

/** Free: nothing above it, and the left or the right side is open. */
function isFree(places, alive, i) {
  if (!alive[i]) return false;
  const p = places[i];
  let left = false;
  let right = false;
  for (let j = 0; j < places.length; j++) {
    if (j === i || !alive[j]) continue;
    const q = places[j];
    const dx = q.x - p.x;
    if (Math.abs(q.y - p.y) >= 2) continue;
    if (q.z > p.z && Math.abs(dx) < 2) return false;
    if (q.z === p.z && dx === -2) left = true;
    if (q.z === p.z && dx === 2) right = true;
  }
  return !(left && right);
}

/**
 * Finds an order in which all living tiles can be taken away in pairs,
 * by removing random free pairs from the stack. Returns the pairs,
 * or null if this shape can't be emptied.
 */
function pairOrder(places, alive, rnd) {
  for (let attempt = 0; attempt < 300; attempt++) {
    const left = alive.slice();
    let count = left.filter(Boolean).length;
    const pairs = [];
    while (count > 0) {
      const free = [];
      for (let i = 0; i < places.length; i++) if (isFree(places, left, i)) free.push(i);
      if (free.length < 2) break;
      // Higher tiles go first more often, so that the deal rarely runs into a corner
      const take = () => {
        const a = Math.floor(rnd() * free.length);
        const b = Math.floor(rnd() * free.length);
        return free.splice(places[free[a]].z >= places[free[b]].z ? a : b, 1)[0];
      };
      const pair = [take(), take()];
      left[pair[0]] = false;
      left[pair[1]] = false;
      pairs.push(pair);
      count -= 2;
    }
    if (count === 0) return pairs;
  }
  return null;
}

/** Deals a level: pictures are laid on in pairs along a solving order. */
function makeDeal(level) {
  const places = buildLayout(level.layers);
  const rnd = makeRandom(level.seed * 977);
  const solution = pairOrder(places, places.map(() => true), rnd);
  if (!solution) throw new Error('no deal for ' + level.name);
  const pictures = solution.map((_, i) => i % level.kinds);
  for (let i = pictures.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pictures[i], pictures[j]] = [pictures[j], pictures[i]]; }
  const faces = new Array(places.length);
  solution.forEach(([a, b], k) => { faces[a] = pictures[k]; faces[b] = pictures[k]; });
  return { places, faces, solution };
}

/** All pairs of matching free tiles. */
function matches(places, faces, alive) {
  const free = places.map((_, i) => i).filter((i) => isFree(places, alive, i));
  const list = [];
  free.forEach((a, k) => free.slice(k + 1).forEach((b) => { if (faces[a] === faces[b]) list.push([a, b]); }));
  return list;
}

/** New pictures for the living tiles that can certainly be cleared, or null. */
function mixFaces(places, faces, alive, rnd) {
  const order = pairOrder(places, alive, rnd);
  if (!order) return null;
  const counts = {};
  faces.forEach((f, i) => { if (alive[i]) counts[f] = (counts[f] || 0) + 1; });
  const pictures = [];
  for (const f in counts) for (let k = 0; k < counts[f]; k += 2) pictures.push(Number(f));
  for (let i = pictures.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pictures[i], pictures[j]] = [pictures[j], pictures[i]]; }
  const next = faces.slice();
  order.forEach(([a, b], k) => { next[a] = pictures[k]; next[b] = pictures[k]; });
  return { faces: next, order };
}

/* ---------------------------------------------------------
   Turns. S holds everything about the game being played.
   --------------------------------------------------------- */
let S = null;

function setupLevel(level) {
  const deal = makeDeal(level);
  S = {
    level, places: deal.places, faces: deal.faces.slice(), solution: deal.solution,
    alive: deal.places.map(() => true), left: deal.places.length, time: 0, history: [],
    mixes: level.mixes, mixed: 0, hints: 0, hint: [], picked: -1, cursor: -1, hover: -1,
    ghosts: [], shake: null, stuck: false, message: 'Find two matching free tiles',
  };
}

/** Selects a tile; a second tile with the same picture takes both away. */
function select(i) {
  if (i < 0 || !S.alive[i]) return false;
  if (!isFree(S.places, S.alive, i)) {
    S.shake = { at: i, t: 0.3 };
    S.message = 'That tile is held fast';
    sound.tone(140, 0.12, 'sawtooth', 0.07);
    return false;
  }
  if (S.picked === i) { S.picked = -1; sound.click(); return true; }
  if (S.picked < 0 || S.faces[S.picked] !== S.faces[i]) {
    S.picked = i;
    S.message = 'Now find its twin';
    sound.tone(620, 0.06, 'triangle', 0.14);
    return true;
  }
  removePair(S.picked, i);
  return true;
}

function removePair(a, b) {
  S.history.push([a, b]);
  for (const i of [a, b]) {
    S.alive[i] = false;
    const box = tileBox(i);
    S.ghosts.push({ i, t: 0 });
    burst(box.x + box.w / 2, box.y + box.h / 2, '#bff3d2', 10, 130);
  }
  S.left -= 2;
  S.picked = -1;
  S.hint = [];
  S.message = S.left + ' tiles to go';
  sound.tone(523, 0.14, 'sine', 0.2);
  sound.tone(784, 0.2, 'sine', 0.16, 0, 0.08);
  checkBoard();
}

function starsFor(mixed, hints, time, level) {
  if (mixed > 0) return 1;
  return hints === 0 && time <= level.par ? 3 : 2;
}

function checkBoard() {
  if (S.left === 0) {
    const bonus = Math.max(0, Math.round((S.level.par - S.time) * 5));
    endLevel({
      stars: starsFor(S.mixed, S.hints, S.time, S.level),
      score: S.places.length * 10 + bonus - S.hints * 30 - S.mixed * 100, title: 'The table is clear!', reason: 'Time ' + formatTime(S.time),
    });
    return;
  }
  S.stuck = matches(S.places, S.faces, S.alive).length === 0;
  if (!S.stuck) return;
  S.message = S.mixes > 0 ? 'No pairs left: mix (X) or undo (U)' : 'No pairs left: undo (U), or give up';
}

function mix() {
  if (S.mixes <= 0) return false;
  const result = mixFaces(S.places, S.faces, S.alive, random);
  if (!result) {
    S.message = 'These stacks cannot be mixed: undo (U)';
    return false;
  }
  S.faces = result.faces;
  S.mixes--;
  S.mixed++;
  S.picked = -1;
  S.hint = [];
  S.stuck = false;
  S.message = 'The tiles are mixed';
  sound.noise(0.35, 0.25, 1800);
  return true;
}

function undo() {
  const pair = S.history.pop();
  if (!pair) return false;
  pair.forEach((i) => { S.alive[i] = true; });
  S.left += 2;
  S.picked = -1;
  S.hint = [];
  S.ghosts = [];
  S.stuck = false;
  S.message = 'Put the last pair back';
  sound.click();
  return true;
}

function showHint() {
  const list = matches(S.places, S.faces, S.alive);
  if (!list.length) { checkBoard(); return; }
  // Prefer the pair that frees the highest tiles
  list.sort((a, b) => S.places[b[0]].z + S.places[b[1]].z - S.places[a[0]].z - S.places[a[1]].z);
  S.hint = list[0];
  S.hints++;
  S.picked = -1;
  S.cursor = list[0][0];
  S.message = 'Hint: the two glowing tiles';
}

function giveUp() {
  endLevel({ stars: 0, score: (S.places.length - S.left) * 10, title: 'No pairs left', reason: S.left + ' tiles remained' });
}

function updateGame(dt) {
  S.time += dt;
  for (const g of S.ghosts) g.t += dt / (reduceMotion ? 0.05 : 0.3);
  S.ghosts = S.ghosts.filter((g) => g.t < 1);
  if (S.shake && (S.shake.t -= dt) <= 0) S.shake = null;
}

/* ---------- Controls ---------- */
function activate(target) {
  if (target === 'undo') undo();
  else if (target === 'hint') showHint();
  else if (target === 'mix') mix();
  else if (target === 'giveup') giveUp();
  else if (typeof target === 'number') select(target);
}

function onKey(key) {
  if (key === 'u' || key === 'z') { undo(); return true; }
  if (key === 'h') { showHint(); return true; }
  if (key === 'x') { mix(); return true; }
  if (key === 'g' && S.stuck) { giveUp(); return true; }
  return false;
}

/** Arrows jump to the nearest free tile in that direction. */
function onPress(action) {
  const free = S.places.map((_, i) => i).filter((i) => isFree(S.places, S.alive, i));
  if (!free.includes(S.cursor)) { S.cursor = free.length ? free[0] : -1; if (action !== 'fire') return; }
  if (action === 'fire') { select(S.cursor); return; }
  const from = S.places[S.cursor];
  const [ux, uy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[action];
  let best = -1;
  let score = Infinity;
  for (const i of free) {
    const dx = S.places[i].x - from.x;
    const dy = S.places[i].y - from.y;
    const along = dx * ux + dy * uy;
    if (along <= 0) continue;
    const s = along + Math.abs(dx * uy - dy * ux) * 3;
    if (s < score) { score = s; best = i; }
  }
  if (best >= 0) S.cursor = best;
  else S.cursor = free[(free.indexOf(S.cursor) + (ux + uy > 0 ? 1 : -1) + free.length) % free.length];
}

/** What is under the pointer: a tile number, a button id, or -1. */
function hitTest(x, y) {
  const inside = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  for (const b of buttons()) if (inside(b)) return b.id;
  for (let i = S.places.length - 1; i >= 0; i--) if (S.alive[i] && inside(tileBox(i))) return i;
  return -1;
}

function onPointer(type, x, y) {
  S.hover = hitTest(x, y);
  if (type === 'down') activate(S.hover);
}

const hudValues = () => [['Tiles', S.left], ['Mixes', S.mixes], ['Time', formatTime(S.time)]];

/* ---------------------------------------------------------
   Layout
   --------------------------------------------------------- */
function metrics() {
  const tall = H > W;
  const bh = tall ? 80 : 50;
  const area = { x: 8, y: 8, w: W - 16, h: H - bh - (tall ? 96 : 66) };
  const maxX = Math.max(...S.places.map((p) => p.x));
  const maxY = Math.max(...S.places.map((p) => p.y));
  const maxZ = Math.max(...S.places.map((p) => p.z));
  const cols = maxX / 2 + 1;
  const rows = maxY / 2 + 1;
  const tw = Math.floor(Math.min(area.w / (cols + maxZ * 0.13 + 0.1), area.h / (rows * 1.3 + maxZ * 0.13 + 0.2), 96));
  const th = Math.round(tw * 1.3);
  const lift = Math.round(tw * 0.13);
  return {
    tall, bh, tw, th, lift,
    left: Math.round(area.x + (area.w - cols * tw - maxZ * lift) / 2) + maxZ * lift,
    top: Math.round(area.y + (area.h - rows * th - maxZ * lift) / 2) + maxZ * lift,
  };
}

/** Where the face of a tile is drawn; higher layers sit up and to the left. */
function tileBox(i, m = metrics()) {
  const p = S.places[i];
  return { x: m.left + p.x / 2 * m.tw - p.z * m.lift, y: m.top + p.y / 2 * m.th - p.z * m.lift, w: m.tw, h: m.th };
}

function buttons() {
  const m = metrics();
  const list = [{ id: 'undo', text: 'Undo (U)' }, { id: 'hint', text: 'Hint (H)' }, { id: 'mix', text: `Mix (X) ${S.mixes}` }];
  if (S.stuck) list.push({ id: 'giveup', text: 'Give up (G)' });
  const bw = m.tall ? 164 : 150;
  const x0 = (W - list.length * bw - (list.length - 1) * 10) / 2;
  return list.map((b, k) => ({ ...b, x: x0 + k * (bw + 10), y: H - m.bh - 8, w: bw, h: m.bh }));
}

/* ---------------------------------------------------------
   Tile art: 24 pictures of our own, each with its own shape
   as well as its own colour. Drawn in a box from -1 to 1.
   --------------------------------------------------------- */
const INK = { red: '#c2392b', blue: '#2458a6', green: '#1f7a4a', gold: '#b97a05', plum: '#7b3f8c', dark: '#2c3338', teal: '#0f7c86' };

function shape(c, color, points) {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath(); c.fill();
}
function dot(c, color, x, y, r) { c.fillStyle = color; circle(c, x, y, r); c.fill(); }
function oval(c, color, x, y, rx, ry, turn = 0) { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); c.fill(); }
function line(c, color, width, points) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}
function star(c, color, n, outer, inner) {
  shape(c, color, Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = i * Math.PI / n - Math.PI / 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }));
}

const ART = [
  // sun
  (c) => { star(c, INK.gold, 10, 1, 0.55); dot(c, INK.red, 0, 0, 0.42); },
  // crescent moon
  (c) => { c.fillStyle = INK.blue; c.beginPath(); c.arc(0, 0, 0.85, 0.4 * Math.PI, 1.6 * Math.PI); c.quadraticCurveTo(-0.1, 0, 0.27, 0.81); c.fill(); dot(c, INK.gold, 0.55, -0.35, 0.16); },
  // mountain
  (c) => { shape(c, INK.dark, [[-1, 0.7], [-0.25, -0.7], [0.4, 0.7]]); shape(c, INK.teal, [[-0.1, 0.7], [0.45, -0.3], [1, 0.7]]); shape(c, '#fff', [[-0.45, -0.33], [-0.25, -0.7], [-0.05, -0.3], [-0.25, -0.4]]); },
  // waves
  (c) => { for (const y of [-0.55, 0, 0.55]) line(c, INK.blue, 0.2, [[-0.9, y], [-0.45, y - 0.28], [0, y], [0.45, y - 0.28], [0.9, y]]); },
  // blossom
  (c) => { for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4 - Math.PI / 2; dot(c, '#d8578a', Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.38); } dot(c, INK.gold, 0, 0, 0.3); },
  // leaf
  (c) => { c.fillStyle = INK.green; c.beginPath(); c.moveTo(0, -1); c.quadraticCurveTo(1, -0.1, 0, 0.8); c.quadraticCurveTo(-1, -0.1, 0, -1); c.fill(); line(c, '#e9f5e0', 0.1, [[0, -0.7], [0, 0.6]]); line(c, INK.green, 0.14, [[0, 0.7], [0, 1]]); },
  // koi
  (c) => { oval(c, '#e2661b', -0.15, 0, 0.7, 0.42); shape(c, '#e2661b', [[0.4, 0], [1, -0.55], [0.82, 0], [1, 0.55]]); oval(c, '#fff', -0.05, -0.12, 0.25, 0.18); dot(c, INK.dark, -0.55, -0.08, 0.09); },
  // paper lantern
  (c) => { oval(c, INK.red, 0, 0, 0.68, 0.62); c.fillStyle = INK.dark; c.fillRect(-0.36, -0.8, 0.72, 0.2); c.fillRect(-0.36, 0.56, 0.72, 0.2); line(c, INK.gold, 0.12, [[0, -0.6], [0, 0.56]]); line(c, INK.gold, 0.1, [[0, 0.8], [0, 1]]); line(c, INK.dark, 0.08, [[0, -1], [0, -0.8]]); },
  // bamboo
  (c) => { for (const x of [-0.4, 0.3]) for (const y of [-0.9, -0.25, 0.4]) { c.fillStyle = INK.green; c.fillRect(x - 0.17, y, 0.34, 0.54); } shape(c, INK.teal, [[0.45, -0.3], [1, -0.7], [0.8, -0.15]]); },
  // drop
  (c) => { c.fillStyle = INK.teal; c.beginPath(); c.moveTo(0, -1); c.quadraticCurveTo(0.95, 0.25, 0.55, 0.65); c.arc(0, 0.3, 0.65, 0.55, Math.PI - 0.55); c.quadraticCurveTo(-0.95, 0.25, 0, -1); c.fill(); dot(c, '#d8f4f6', -0.22, 0.3, 0.17); },
  // mushroom
  (c) => { c.fillStyle = INK.red; c.beginPath(); c.arc(0, 0, 0.9, Math.PI, 0); c.fill(); c.fillStyle = '#a7855a'; c.fillRect(-0.3, 0, 0.6, 0.8); dot(c, '#fff', -0.4, -0.35, 0.15); dot(c, '#fff', 0.25, -0.55, 0.13); dot(c, '#fff', 0.5, -0.18, 0.11); },
  // butterfly
  (c) => { for (const s of [-1, 1]) { oval(c, INK.plum, s * 0.5, -0.32, 0.5, 0.38, s * -0.5); oval(c, '#c06bb4', s * 0.42, 0.4, 0.36, 0.3, s * 0.5); } oval(c, INK.dark, 0, 0, 0.11, 0.7); line(c, INK.dark, 0.08, [[-0.3, -0.95], [0, -0.6], [0.3, -0.95]]); },
  // fan
  (c) => { c.fillStyle = INK.plum; c.beginPath(); c.moveTo(0, 0.75); c.arc(0, 0.75, 1.3, Math.PI * 1.22, Math.PI * 1.78); c.closePath(); c.fill(); for (const x of [-0.55, -0.2, 0.2, 0.55]) line(c, '#f3e3f6', 0.07, [[0, 0.75], [x, -0.35]]); dot(c, INK.gold, 0, 0.75, 0.18); },
  // bell
  (c) => { c.fillStyle = INK.gold; c.beginPath(); c.moveTo(-0.85, 0.5); c.quadraticCurveTo(-0.5, 0.3, -0.5, -0.2); c.arc(0, -0.2, 0.5, Math.PI, 0); c.quadraticCurveTo(0.5, 0.3, 0.85, 0.5); c.closePath(); c.fill(); dot(c, INK.dark, 0, 0.72, 0.2); dot(c, INK.gold, 0, -0.82, 0.15); },
  // key
  (c) => { line(c, INK.dark, 0.22, [[0, -0.2], [0, 0.85]]); line(c, INK.dark, 0.18, [[0, 0.45], [0.42, 0.45]]); line(c, INK.dark, 0.18, [[0, 0.82], [0.5, 0.82]]); c.strokeStyle = INK.gold; c.lineWidth = 0.24; circle(c, 0, -0.55, 0.36); c.stroke(); },
  // kite
  (c) => { shape(c, INK.red, [[0, -1], [0.7, -0.25], [0, 0.45]]); shape(c, INK.blue, [[0, -1], [-0.7, -0.25], [0, 0.45]]); line(c, INK.dark, 0.08, [[0, 0.45], [0.25, 0.65], [-0.15, 0.82], [0.1, 1]]); },
  // teacup
  (c) => { c.fillStyle = INK.teal; c.beginPath(); c.moveTo(-0.75, -0.1); c.lineTo(0.55, -0.1); c.quadraticCurveTo(0.5, 0.8, -0.1, 0.8); c.quadraticCurveTo(-0.7, 0.8, -0.75, -0.1); c.fill(); c.strokeStyle = INK.teal; c.lineWidth = 0.16; circle(c, 0.66, 0.2, 0.22); c.stroke(); for (const x of [-0.4, 0.15]) line(c, INK.dark, 0.1, [[x, -0.35], [x + 0.18, -0.6], [x, -0.9]]); },
  // feather
  (c) => { oval(c, INK.blue, 0.1, -0.15, 0.36, 0.9, 0.65); line(c, '#fff', 0.09, [[0.55, -0.75], [-0.4, 0.5]]); line(c, INK.dark, 0.12, [[-0.35, 0.45], [-0.75, 0.95]]); },
  // flame
  (c) => { c.fillStyle = INK.red; c.beginPath(); c.moveTo(0.1, -1); c.quadraticCurveTo(1.15, 0.2, 0.45, 0.72); c.quadraticCurveTo(0, 1.05, -0.45, 0.72); c.quadraticCurveTo(-1.05, 0.15, -0.35, -0.45); c.quadraticCurveTo(-0.3, 0, -0.05, 0.05); c.quadraticCurveTo(-0.25, -0.55, 0.1, -1); c.fill(); oval(c, '#f5b21a', 0.02, 0.48, 0.28, 0.38); },
  // snowflake
  (c) => { for (let k = 0; k < 6; k++) { c.save(); c.rotate(k * Math.PI / 3); line(c, '#3b87c4', 0.14, [[0, 0], [0, -0.95]]); line(c, '#3b87c4', 0.12, [[-0.22, -0.82], [0, -0.6], [0.22, -0.82]]); c.restore(); } },
  // cherries
  (c) => { line(c, INK.green, 0.12, [[-0.45, 0.35], [0.15, -0.8], [0.5, 0.2]]); oval(c, INK.green, 0.48, -0.72, 0.34, 0.17, 0.4); dot(c, INK.red, -0.45, 0.45, 0.4); dot(c, INK.red, 0.5, 0.35, 0.4); },
  // spiral shell
  (c) => { dot(c, '#e7a977', 0, 0, 0.88); const pts = []; for (let a = 0; a < 14; a += 0.4) pts.push([Math.cos(a) * a * 0.062, Math.sin(a) * a * 0.062]); line(c, '#6e3b23', 0.13, pts); },
  // heart knot
  (c) => { c.fillStyle = '#c92a5a'; c.beginPath(); c.moveTo(0, 0.9); c.bezierCurveTo(-1.6, -0.15, -0.65, -1.25, 0, -0.45); c.bezierCurveTo(0.65, -1.25, 1.6, -0.15, 0, 0.9); c.fill(); },
  // umbrella
  (c) => { c.fillStyle = INK.green; c.beginPath(); c.arc(0, 0, 0.95, Math.PI, 0); c.quadraticCurveTo(0.63, -0.3, 0.32, 0); c.quadraticCurveTo(0, -0.3, -0.32, 0); c.quadraticCurveTo(-0.63, -0.3, -0.95, 0); c.fill(); line(c, INK.dark, 0.13, [[0, -0.1], [0, 0.75], [-0.18, 0.92], [-0.34, 0.74]]); },
];

function drawArt(c, kind, x, y, size) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  ART[kind % ART.length](c);
  c.restore();
}

function drawTile(c, i, m, alpha = 1) {
  const box = tileBox(i, m);
  if (S.shake && S.shake.at === i && !reduceMotion) box.x += Math.sin(S.shake.t * 70) * 4;
  const r = m.tw * 0.14;
  c.globalAlpha = alpha;
  // The sides: jade under ivory
  c.fillStyle = '#0d5642';
  roundRect(c, box.x + m.lift, box.y + m.lift, box.w, box.h, r); c.fill();
  c.fillStyle = '#d9cfa9';
  roundRect(c, box.x + m.lift / 2, box.y + m.lift / 2, box.w, box.h, r); c.fill();
  const picked = S.picked === i;
  c.fillStyle = picked ? '#ffe9a3' : '#f8f3e1';
  roundRect(c, box.x, box.y, box.w - 1, box.h - 1, r); c.fill();
  c.strokeStyle = '#8f8a6c'; c.lineWidth = 1; c.stroke();
  drawArt(c, S.faces[i], box.x + box.w / 2, box.y + box.h / 2, m.tw * 0.36);
  c.globalAlpha = 1;
}

function ring(c, box, color, width = 4) {
  c.strokeStyle = color;
  c.lineWidth = width;
  roundRect(c, box.x - 1, box.y - 1, box.w + 1, box.h + 1, box.w * 0.15); c.stroke();
}

function drawGame(c, time) {
  const m = metrics();
  const table = c.createLinearGradient(0, 0, W, H);
  table.addColorStop(0, '#1d6655'); table.addColorStop(1, '#08302a');
  c.fillStyle = table;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(214,240,220,.07)';
  c.lineWidth = 3;
  for (let k = 1; k <= 9; k++) { circle(c, W * 0.12, H * 0.16, k * 46); c.stroke(); circle(c, W * 0.92, H * 0.8, k * 38); c.stroke(); }

  // Places are sorted by layer, row and column, so later tiles overlap earlier ones
  for (let i = 0; i < S.places.length; i++) {
    if (!S.alive[i]) continue;
    drawTile(c, i, m);
    if (S.level.shade && !isFree(S.places, S.alive, i)) {
      const box = tileBox(i, m);
      c.fillStyle = 'rgba(16,50,44,.38)';
      roundRect(c, box.x, box.y, box.w - 1, box.h - 1, m.tw * 0.14); c.fill();
    }
  }
  for (const g of S.ghosts) if (!S.alive[g.i]) drawTile(c, g.i, m, clamp(1 - g.t, 0, 1));

  const glow = reduceMotion ? 5 : 5 + Math.sin(time * 6);
  if (S.picked >= 0) ring(c, tileBox(S.picked, m), '#f0a500', 5);
  for (const i of S.hint) if (S.alive[i]) ring(c, tileBox(i, m), '#fff36b', glow);
  if (game.state === 'playing') {
    if (typeof S.hover === 'number' && S.hover >= 0 && isFree(S.places, S.alive, S.hover)) ring(c, tileBox(S.hover, m), '#7fe0ff', 3);
    if (S.cursor >= 0 && S.alive[S.cursor]) ring(c, tileBox(S.cursor, m), '#ff8a65');
  }

  c.textAlign = 'center';
  c.fillStyle = '#eefbf3';
  c.font = `${m.tall ? 28 : 18}px ${INFO.font}`;
  c.fillText(S.message, W / 2, H - m.bh - (m.tall ? 30 : 20), W - 30);
  for (const b of buttons()) {
    const off = (b.id === 'mix' && S.mixes <= 0) || (b.id === 'undo' && !S.history.length);
    c.fillStyle = b.id === 'giveup' ? '#f0c7a0' : off ? 'rgba(203,229,207,.45)' : '#cbe5cf';
    roundRect(c, b.x, b.y, b.w, b.h, 10); c.fill();
    c.fillStyle = '#10352c';
    c.font = `bold ${m.tall ? 26 : 19}px ${INFO.font}`;
    c.fillText(b.text, b.x + b.w / 2, b.y + b.h / 2 + (m.tall ? 9 : 7), b.w - 12);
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
