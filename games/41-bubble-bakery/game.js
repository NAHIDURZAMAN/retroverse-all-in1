/* =========================================================
   41 · BUBBLE BAKERY: game.js
   Shoot dough bubbles up into the oven. Three of a flavour
   pop, and whatever was hanging from them falls into the box.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the trays
             → aiming, popping, falling → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'bubble-bakery', font: 'Georgia, "DejaVu Serif", "Times New Roman", serif' };

/* ---------------------------------------------------------
   Levels. Rows are written in turn with 10 and 9 places.
     s strawberry · l lemon · m mint · b blueberry · p plum · c chocolate
     X burnt (never matches: make it fall) · B cinnamon bomb · . empty
   drop: the trays come down after this many shots without a pop
   shots: how many you have · par: [shots for 3 stars, shots for 2 stars]
   guide: how long the aiming line is (px)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Batch', text: 'Shoot three of a flavour together to pop them.', drop: 8, shots: 40, par: [12, 20], guide: 900, rows: ['ssllssllss', 'sllsslls.'.replace('.', 's'), 'mm..mm..mm', 'm...mm...'] },
  { name: 'Hanging Treats', text: 'Pop the top of a bunch and everything below falls too.', drop: 7, shots: 40, par: [14, 22], guide: 900, rows: ['ssssllssss', '.mm...mm.', '.bbm..bbm.', '.bb...bb.', '..b....b..', '..l...l..'] },
  { name: 'Layer Cake', text: 'Four flavours, in stripes. The line bounces off the walls.', drop: 7, shots: 45, par: [20, 30], guide: 700, rows: ['bbbbbbbbbb', 'sssssssss', 'lllllmmmmm', 'mmmmlllll', 'ss..bb..ss'] },
  { name: 'Cinnamon Surprise', text: 'A cinnamon bomb blows up everything around it.', drop: 7, shots: 40, par: [18, 28], guide: 700, rows: ['ppssllssbb', 'ppsBlsBbb', 'llmmppmmll', 'lmBmpmBml', 'ss.bb.bb.s', 's..b...b.'] },
  { name: 'Burnt Edges', text: 'Burnt buns never match. Cut them loose!', drop: 6, shots: 45, par: [20, 32], guide: 600, rows: ['ssllppllss', 'slmppmls.'.replace('.', 's'), 'mmXmbbmXmm', 'bXb.ss.Xb', 'bb..ll..bb', 'X...ll...'] },
  { name: 'The Twin Towers', text: 'Two tall stacks. Aim off the walls.', drop: 6, shots: 45, par: [22, 34], guide: 500, rows: ['mbpl..slbp', 'bmm...pps', 'bbm....ssp', '.ll....ll', '.sll..mmb.', '.ss....bb', '.pps..bll.', '.pp....ll'] },
  { name: 'Chocolate Box', text: 'Six flavours now. Swap with S or by tapping the next bun.', drop: 6, shots: 50, par: [26, 40], guide: 450, rows: ['ccsscclccs', 'csllccmms', 'ppllbbmmcc', 'ppmbbbcc.', 'ss.cccc.ll', 's...cc..l'] },
  { name: 'Hot Oven', text: 'The trays come down fast. Do not waste a shot.', drop: 4, shots: 50, par: [24, 38], guide: 400, rows: ['llbbssmmpp', 'lbbssmmpp', 'ppllbbssmm', 'pllbbssmm', 'mmpBllbBss'] },
  { name: 'Baker’s Maze', text: 'Burnt walls guard the sweet middle.', drop: 5, shots: 60, par: [28, 44], guide: 350, rows: ['ssmmccbbll', 'smmXcXbbl', 'XXppXXppXX', 'cpplXmss.', 'clXllmmXsm', 'cc.lbbm.s', '.b..XX..b.'] },
  { name: 'Grand Feast', text: 'The biggest bake of the year. Good luck!', drop: 5, shots: 65, par: [34, 52], guide: 300, rows: ['slmbpcslmb', 'sslmbpccs', 'ppBslXmbBc', 'pccsllmbb', 'mmXppBssXl', 'bmmpccsll', 'bbXllXppXc', 'ss..mm..c'] },
];
const EXTRA = null;
const starRules = (level) => ['Clear all the buns', `Use ${level.par[1]} shots or fewer`, `Use ${level.par[0]} shots or fewer`];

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
   The trays: a honeycomb of places. Even rows hold 10 buns,
   odd rows 9, shifted by half a bun.
   --------------------------------------------------------- */
const D = 44;                    // width of one bun
const R = D / 2;
const ROW_H = 38;
const TOP = 46;
const LEFT = 20;
const LINE = 556;                // a bun below this line ends the level
const GUN = { x: W / 2, y: 632 };
const SPEED = 950;               // flight speed (px/s)
const MAX_AIM = 1.38;            // furthest the oven peel turns (radians from straight up)
const FLAVOURS = {
  s: { color: '#f4557a', dark: '#b4234a', name: 'strawberry' },
  l: { color: '#ffd23e', dark: '#b98900', name: 'lemon' },
  m: { color: '#4fd1a5', dark: '#12805c', name: 'mint' },
  b: { color: '#5a9cf8', dark: '#22559f', name: 'blueberry' },
  p: { color: '#b277e8', dark: '#6b35a3', name: 'plum' },
  c: { color: '#a9714b', dark: '#5f3716', name: 'chocolate' },
};
let S = null;

const colsIn = (row) => (row % 2 ? 9 : 10);
const cellX = (row, col) => LEFT + R + col * D + (row % 2 ? R : 0);
const cellY = (row) => TOP + R + row * ROW_H + (S ? S.down * ROW_H : 0);
const key = (row, col) => row + ',' + col;

/** The places touching a place. */
function around(row, col) {
  const o = row % 2 ? 0 : -1;
  return [[row, col - 1], [row, col + 1], [row - 1, col + o], [row - 1, col + o + 1], [row + 1, col + o], [row + 1, col + o + 1]]
    .filter(([r, c]) => r >= 0 && c >= 0 && c < colsIn(r));
}

function setupLevel(level) {
  S = { level, grid: new Map(), down: 0, used: 0, dry: 0, score: 0, angle: 0, ball: null, next: null, spare: null, flying: null, falling: [], time: 0 };
  level.rows.forEach((text, row) => [...text].forEach((type, col) => {
    if (type !== '.' && col < colsIn(row)) S.grid.set(key(row, col), { row, col, type });
  }));
  S.ball = pickFlavour();
  S.next = pickFlavour();
}

/** The flavours still on the trays. You are never handed one that can't be used. */
function present() {
  const set = new Set();
  for (const b of S.grid.values()) if (FLAVOURS[b.type]) set.add(b.type);
  return [...set].sort();
}

function pickFlavour() {
  const list = present();
  return list.length ? list[Math.floor(random() * list.length)] : 's';
}

/** Buns that are not burnt or bombs: the level is clear when none are left. */
const bunsLeft = () => [...S.grid.values()].filter((b) => FLAVOURS[b.type]).length;

/* ---------------------------------------------------------
   Aiming, popping, falling
   --------------------------------------------------------- */

/** Flies an imaginary bun at this angle. Returns the path it takes and the place where it sticks. */
function trace(angle) {
  let x = GUN.x, y = GUN.y;
  let vx = Math.sin(angle);
  const vy = -Math.cos(angle);
  const path = [{ x, y }];
  const ceiling = cellY(0);
  const cells = [...S.grid.values()].map((b) => ({ x: cellX(b.row, b.col), y: cellY(b.row) }));
  const step = 4;
  for (let i = 0; i < 2000; i++) {
    const px = x, py = y;
    x += vx * step;
    y += vy * step;
    if (x < LEFT + R) { x = 2 * (LEFT + R) - x; vx = -vx; path.push({ x: LEFT + R, y }); }
    if (x > W - LEFT - R) { x = 2 * (W - LEFT - R) - x; vx = -vx; path.push({ x: W - LEFT - R, y }); }
    if (y <= ceiling) { y = ceiling; path.push({ x, y }); return { path, cell: freeCellNear(x, y) }; }
    if (cells.some((c) => (c.x - x) ** 2 + (c.y - y) ** 2 < (D * 0.82) ** 2)) {
      path.push({ x: px, y: py });
      return { path, cell: freeCellNear(px, py) };
    }
  }
  return { path, cell: freeCellNear(x, y) };
}

/** The empty place closest to a point that has something to hold on to. */
function freeCellNear(x, y) {
  let best = null, bd = Infinity;
  const guess = Math.round((y - cellY(0)) / ROW_H);
  for (let row = Math.max(0, guess - 2); row <= guess + 2; row++) {
    for (let col = 0; col < colsIn(row); col++) {
      if (S.grid.has(key(row, col))) continue;
      if (row > 0 && !around(row, col).some(([r, c]) => S.grid.has(key(r, c)))) continue;
      const d = (cellX(row, col) - x) ** 2 + (cellY(row) - y) ** 2;
      if (d < bd) { bd = d; best = { row, col }; }
    }
  }
  return best;
}

function fire() {
  if (S.flying || S.used >= S.level.shots) return;
  const t = trace(S.angle);
  if (!t.cell) return;
  let length = 0;
  for (let i = 1; i < t.path.length; i++) length += Math.hypot(t.path[i].x - t.path[i - 1].x, t.path[i].y - t.path[i - 1].y);
  S.flying = { path: t.path, cell: t.cell, type: S.ball, gone: 0, length };
  S.used++;
  S.ball = S.next;
  S.next = pickFlavour();
  sound.tone(300, 0.12, 'triangle', 0.18, 620);
}

function swap() {
  if (S.flying) return;
  [S.ball, S.next] = [S.next, S.ball];
  sound.tone(660, 0.07, 'sine', 0.15, 880);
}

function pointAlong(path, distance) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (distance <= len && len > 0) return { x: lerp(a.x, b.x, distance / len), y: lerp(a.y, b.y, distance / len) };
    distance -= len;
  }
  return path[path.length - 1];
}

/** All buns of the same flavour that touch, starting from one place. */
function cluster(start) {
  const type = S.grid.get(start).type;
  const found = new Set([start]);
  const todo = [start];
  while (todo.length) {
    const b = S.grid.get(todo.pop());
    for (const [r, c] of around(b.row, b.col)) {
      const k = key(r, c);
      if (!found.has(k) && S.grid.has(k) && S.grid.get(k).type === type) { found.add(k); todo.push(k); }
    }
  }
  return found;
}

/** Everything that no longer hangs from the top row. */
function loose() {
  const held = new Set();
  const todo = [];
  for (const [k, b] of S.grid) if (b.row === 0) { held.add(k); todo.push(b); }
  while (todo.length) {
    const b = todo.pop();
    for (const [r, c] of around(b.row, b.col)) {
      const k = key(r, c);
      if (!held.has(k) && S.grid.has(k)) { held.add(k); todo.push(S.grid.get(k)); }
    }
  }
  return [...S.grid.keys()].filter((k) => !held.has(k));
}

function remove(k, how) {
  const b = S.grid.get(k);
  S.grid.delete(k);
  const x = cellX(b.row, b.col), y = cellY(b.row);
  if (how === 'fall') {
    if (!game.silent) S.falling.push({ x, y, vx: (Math.random() - 0.5) * 90, vy: -60, type: b.type });
  } else {
    burst(x, y, FLAVOURS[b.type] ? FLAVOURS[b.type].color : '#ffb35c', 9, 140, 5);
  }
}

/** The shot has arrived: stick it, pop, drop, and move the trays. */
function land({ cell, type }) {
  const at = key(cell.row, cell.col);
  S.grid.set(at, { row: cell.row, col: cell.col, type });
  const pop = new Set();
  const same = cluster(at);
  if (same.size >= 3) same.forEach((k) => pop.add(k));
  // A bomb goes off when a bun lands next to it, and bombs set off bombs
  const bombs = around(cell.row, cell.col).map(([r, c]) => key(r, c)).filter((k) => S.grid.has(k) && S.grid.get(k).type === 'B');
  for (const k of pop) for (const [r, c] of around(S.grid.get(k).row, S.grid.get(k).col)) { const n = key(r, c); if (S.grid.has(n) && S.grid.get(n).type === 'B') bombs.push(n); }
  const done = new Set();
  while (bombs.length) {
    const k = bombs.pop();
    if (done.has(k)) continue;
    done.add(k);
    pop.add(k);
    const b = S.grid.get(k);
    for (const [r, c] of around(b.row, b.col)) {
      const n = key(r, c);
      if (!S.grid.has(n)) continue;
      if (S.grid.get(n).type === 'B') bombs.push(n);
      pop.add(n);
    }
  }
  if (done.size) { sound.noise(0.35, 0.4, 600); floatText('Boom!', cellX(cell.row, cell.col), cellY(cell.row), '#8a3b12'); }

  if (pop.size) {
    S.dry = 0;
    pop.forEach((k) => remove(k, 'pop'));
    const fell = loose();
    fell.forEach((k) => remove(k, 'fall'));
    const gain = pop.size * 10 + fell.length * fell.length * 5 + fell.length * 20;
    S.score += gain;
    floatText('+' + gain, clamp(cellX(cell.row, cell.col), 40, W - 40), cellY(cell.row) + 30, '#5f3716');
    [523, 659, 784].slice(0, Math.min(3, pop.size - 1)).forEach((f, i) => sound.tone(f, 0.1, 'sine', 0.2, 0, i * 0.05));
    if (fell.length > 3) sound.tone(900, 0.45, 'triangle', 0.15, 200, 0.1);
  } else {
    S.dry++;
    sound.tone(180, 0.08, 'triangle', 0.2);
    if (S.dry >= S.level.drop) {
      S.dry = 0;
      S.down++;
      sound.noise(0.25, 0.3, 250);
      floatText('The trays come down!', W / 2, LINE - 24, '#b4234a');
    }
  }
  settle();
}

function settle() {
  if (bunsLeft() === 0) {
    S.score += (S.level.shots - S.used) * 50;
    for (const k of [...S.grid.keys()]) remove(k, 'fall');
    endLevel({ stars: starsFor(S.used, S.level.par), score: S.score, title: 'All boxed up!', reason: `Cleared with ${S.used} shots` });
    return;
  }
  const low = [...S.grid.values()].some((b) => cellY(b.row) + R > LINE);
  if (low) endLevel({ stars: 0, score: S.score, title: 'Burnt!', reason: 'The buns reached the line' });
  else if (S.used >= S.level.shots) endLevel({ stars: 0, score: S.score, title: 'Out of dough', reason: `${bunsLeft()} buns were left` });
  else {
    // Never hand out a flavour that has gone from the trays
    const list = present();
    if (!list.includes(S.ball)) S.ball = pickFlavour();
    if (!list.includes(S.next)) S.next = pickFlavour();
  }
}

const starsFor = (used, par) => (used <= par[0] ? 3 : used <= par[1] ? 2 : 1);

function updateGame(dt) {
  S.time += dt;
  const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (turn) S.angle = clamp(S.angle + turn * dt * (keys.up ? 0.25 : 1.2), -MAX_AIM, MAX_AIM);
  if (S.flying) {
    S.flying.gone += SPEED * dt;
    if (S.flying.gone >= S.flying.length) {
      const shot = S.flying;
      S.flying = null;
      land(shot);
    }
  }
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  if (action === 'fire') fire();
  if (action === 'down') swap();
}
const NEXT = { x: 130, y: 650 };          // where the next bun waits
let swapping = false;                     // this press was on the next bun, not an aim
function onPointer(type, x, y, kind) {
  if (type === 'down') {
    swapping = Math.hypot(x - NEXT.x, y - NEXT.y) < 40;
    if (swapping) { swap(); return; }
  }
  if (swapping) { if (type === 'up') swapping = false; return; }
  if (y < GUN.y - 10) S.angle = clamp(Math.atan2(x - GUN.x, GUN.y - y), -MAX_AIM, MAX_AIM);
  // Mouse: click to shoot. Finger: aim while touching, shoot when letting go (slide below the peel to cancel)
  if (type === (kind === 'touch' ? 'up' : 'down') && y < GUN.y - 10) fire();
}

const hudValues = () => [['Buns', bunsLeft()], ['Shots', S.level.shots - S.used], ['Score', S.score], ['Drop in', S.level.drop - S.dry]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
/** A bun. Every flavour has its own topping, so colour is not the only clue. */
function drawBun(c, x, y, type, r = R - 1) {
  c.save();
  c.translate(x, y);
  c.scale(r / 21, r / 21);
  if (type === 'X') {
    c.fillStyle = '#3a302c'; circle(c, 0, 0, 21); c.fill();
    c.strokeStyle = '#7d6a60'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-12, -6); c.lineTo(-2, 1); c.lineTo(-6, 12); c.moveTo(-2, 1); c.lineTo(10, -3); c.lineTo(13, -12); c.stroke();
  } else if (type === 'B') {
    c.fillStyle = '#c8702c'; circle(c, 0, 0, 21); c.fill();
    c.strokeStyle = '#fff3dc'; c.lineWidth = 3.5;
    c.beginPath();
    for (let a = 0; a < 14; a += 0.3) c.lineTo(Math.cos(a) * a * 1.15, Math.sin(a) * a * 1.15);
    c.stroke();
  } else {
    const f = FLAVOURS[type];
    c.fillStyle = f.dark; circle(c, 0, 0, 21); c.fill();
    c.fillStyle = f.color; circle(c, -1, -1.5, 19); c.fill();
    c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(-7, -10, 7, 4, -0.6, 0, Math.PI * 2); c.fill();
    c.fillStyle = c.strokeStyle = '#fffaf0';
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.beginPath();
    if (type === 's') { c.moveTo(0, 10); c.bezierCurveTo(-13, 0, -7, -10, 0, -3); c.bezierCurveTo(7, -10, 13, 0, 0, 10); c.fill(); }
    if (type === 'l') { for (let i = 0; i < 6; i++) { c.moveTo(0, 1); c.lineTo(Math.cos(i * Math.PI / 3) * 9, 1 + Math.sin(i * Math.PI / 3) * 9); } c.stroke(); }
    if (type === 'm') { c.moveTo(-8, 8); c.quadraticCurveTo(-9, -9, 9, -8); c.quadraticCurveTo(10, 9, -8, 8); c.fill(); }
    if (type === 'b') { for (const [dx, dy] of [[0, -6], [-7, 5], [7, 5]]) { c.moveTo(dx + 4, dy); c.arc(dx, dy, 4, 0, Math.PI * 2); } c.fill(); }
    if (type === 'p') { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? 4 : 10; c.lineTo(Math.cos(a) * d, 1 + Math.sin(a) * d); } c.fill(); }
    if (type === 'c') { c.rect(-7, -6, 14, 14); c.stroke(); }
  }
  c.restore();
}

function drawGame(c, time) {
  // Tiled bakery wall
  c.fillStyle = '#fdf0d8';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(190,130,80,.18)';
  c.lineWidth = 2;
  for (let y = 0; y < H; y += 40) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    for (let x = (y / 40 % 2) * 30; x < W; x += 60) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 40); c.stroke(); }
  }
  // Oven walls and the iron bar the trays hang from
  c.fillStyle = '#9c4a2f';
  c.fillRect(0, 0, 14, H); c.fillRect(W - 14, 0, 14, H);
  const bar = TOP + S.down * ROW_H;
  c.fillStyle = '#5c4a48';
  c.fillRect(14, 0, W - 28, bar);
  c.fillStyle = '#e8a552';
  for (let x = 26; x < W - 20; x += 34) { circle(c, x, bar - 8, 3.5); c.fill(); }
  c.strokeStyle = '#d1495b'; c.lineWidth = 3; c.setLineDash([12, 9]);
  c.beginPath(); c.moveTo(14, LINE); c.lineTo(W - 14, LINE); c.stroke();
  c.setLineDash([]);

  for (const b of S.grid.values()) drawBun(c, cellX(b.row, b.col), cellY(b.row), b.type);
  for (const f of S.falling) drawBun(c, f.x, f.y, f.type);

  // Aiming line
  if (!S.flying && game.state === 'playing') {
    const { path } = trace(S.angle);
    c.fillStyle = FLAVOURS[S.ball].dark;
    for (let d = 40 + (reduceMotion ? 0 : (time * 30) % 18); d < S.level.guide; d += 18) {
      const p = pointAlong(path, d);
      if (p === path[path.length - 1]) break;
      circle(c, p.x, p.y, 3); c.fill();
    }
  }
  // The baker's peel
  c.save();
  c.translate(GUN.x, GUN.y);
  c.rotate(S.angle);
  c.fillStyle = '#c58b4e';
  roundRect(c, -6, -6, 12, 62, 6); c.fill();
  roundRect(c, -28, -30, 56, 36, 14); c.fill();
  c.restore();
  if (!S.flying) drawBun(c, GUN.x, GUN.y, S.ball);
  else { const p = pointAlong(S.flying.path, S.flying.gone); drawBun(c, p.x, p.y, S.flying.type); }

  c.fillStyle = '#e8c494'; circle(c, NEXT.x, NEXT.y, 28); c.fill();
  drawBun(c, NEXT.x, NEXT.y, S.next, 17);
  c.fillStyle = '#5f3716'; c.textAlign = 'center'; c.font = 'bold 14px ' + INFO.font;
  c.fillText('next ⇄', NEXT.x, NEXT.y + 44);
  c.fillText('oven drop', W - 100, NEXT.y + 2);
  for (let i = 0; i < S.level.drop; i++) {
    c.fillStyle = i < S.level.drop - S.dry ? '#d1495b' : '#e3cfb4';
    circle(c, W - 100 + (i - (S.level.drop - 1) / 2) * 12, NEXT.y + 18, 4.5); c.fill();
  }

  // Falling buns are only decoration, so they move here
  const dt = Math.min(0.05, Math.max(0, time - (S.drawn || time)));
  S.drawn = time;
  if (game.state !== 'paused') {
    for (const f of S.falling) { f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
    S.falling = S.falling.filter((f) => f.y < H + 30);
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
