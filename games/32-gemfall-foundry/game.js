/* =========================================================
   32 · GEMFALL FOUNDRY: game.js
   Cast falling ingots into full rows, forge them and free the gems.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the mould (rules)
             → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 420;
const H = 640;
const INFO = { id: 'gemfall-foundry', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels
     goal  – rows to forge, gems to free and/or slag to clear away
     shapes – which ingots are poured (see SHAPES)
     fall  – seconds per row · gem: chance that an ingot carries a gem
     preset – slag already in the mould, bottom rows last: # slag, @ slag with a gem
     par   – ingots for the second star · heat: the pile may reach this many rows (third star)
     limit – no more ingots than this (0 = no limit)
   --------------------------------------------------------- */
const EASY = ['bar2', 'bar3', 'bend3', 'block'];
const MID = [...EASY, 'bar4', 'hookL', 'hookR'];
const ALL = [...MID, 'tee', 'stepL', 'stepR'];
const LEVELS = [
  { name: 'First Pour', text: 'Small ingots. Fill a row from wall to wall and it is forged.', shapes: EASY, goal: { rows: 6 }, fall: 0.9, gem: 0, par: 26, heat: 8, limit: 0, preset: [] },
  { name: 'Elbow Room', text: 'Long bars and hooked ingots join in. Turn them to fit.', shapes: MID, goal: { rows: 9 }, fall: 0.8, gem: 0, par: 32, heat: 8, limit: 0, preset: [] },
  { name: 'First Gems', text: 'Some ingots carry gems. Forge their rows to set them free.', shapes: MID, goal: { gems: 6 }, fall: 0.75, gem: 0.45, par: 30, heat: 9, limit: 0, preset: [] },
  { name: 'Slag Floor', text: 'Old slag covers the floor. Forge every bit of it away.', shapes: MID, goal: { slag: true }, fall: 0.7, gem: 0, par: 36, heat: 9, limit: 0, preset: ['#..##....', '##.###.##', '.####.###', '###.##..#', '#.####.##', '####..###', '##.######'] },
  { name: 'Three Prongs', text: 'Tee ingots arrive. Gaps can be tucked under.', shapes: [...MID, 'tee'], goal: { rows: 14 }, fall: 0.62, gem: 0, par: 48, heat: 9, limit: 0, preset: [] },
  { name: 'Twisted Metal', text: 'Stepped ingots are awkward. Plan where they rest.', shapes: ALL, goal: { rows: 16 }, fall: 0.55, gem: 0, par: 56, heat: 10, limit: 0, preset: [] },
  { name: 'Buried Treasure', text: 'Gems are locked in the slag. Dig all of them out.', shapes: ALL, goal: { gems: 8 }, fall: 0.55, gem: 0, par: 30, heat: 10, limit: 0, preset: ['@##.###@#', '##@#.####', '#@####.@#', '###.@####', '.@#####@#'] },
  { name: 'Short Supply', text: 'Only 42 ingots are left in the yard. Waste nothing.', shapes: ALL, goal: { rows: 12 }, fall: 0.5, gem: 0, par: 36, heat: 8, limit: 42, preset: [] },
  { name: 'White Heat', text: 'The furnace roars and the ingots fall fast.', shapes: ALL, goal: { rows: 20 }, fall: 0.28, gem: 0, par: 68, heat: 10, limit: 0, preset: [] },
  { name: 'Master Smith', text: 'Slag, gems and twenty rows. Show what you have learned.', shapes: ALL, goal: { rows: 20, gems: 10, slag: true }, fall: 0.34, gem: 0.3, par: 70, heat: 11, limit: 0, preset: ['##@.#####', '####.#@##', '#@#####.#', '##.##@###'] },
];
const EXTRA = {
  name: 'Endless Furnace',
  level: { name: 'Endless Furnace', text: '', shapes: ALL, goal: {}, fall: 0.7, gem: 0.2, par: 0, heat: 16, limit: 0, preset: [], endless: true },
};

function goalText(level) {
  const parts = [];
  if (level.goal.rows) parts.push(`forge ${level.goal.rows} rows`);
  if (level.goal.gems) parts.push(`free ${level.goal.gems} gems`);
  if (level.goal.slag) parts.push('clear all the slag');
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
const starRules = (level) => [
  goalText(level) + (level.limit ? ` with ${level.limit} ingots` : ''),
  `Use ${level.par} ingots or fewer`,
  `Never let the pile rise above ${level.heat} rows`,
];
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
   The mould: 9 columns by 16 rows. A cell is null or
   { metal, gem, slag }. Row 0 is the top.
   --------------------------------------------------------- */
const COLS = 9;
const ROWS = 16;
const SHAPES = {
  bar2: { metal: '#c9d6df', cells: ['##', '..'] },
  bar3: { metal: '#f2a65a', cells: ['...', '###', '...'] },
  bend3: { metal: '#7fd1ae', cells: ['#.', '##'] },
  block: { metal: '#f4d35e', cells: ['##', '##'] },
  bar4: { metal: '#8ecae6', cells: ['....', '####', '....', '....'] },
  hookL: { metal: '#b392f0', cells: ['#..', '###', '...'] },
  hookR: { metal: '#f28482', cells: ['..#', '###', '...'] },
  tee: { metal: '#e5989b', cells: ['.#.', '###', '...'] },
  stepL: { metal: '#a7c957', cells: ['##.', '.##', '...'] },
  stepR: { metal: '#dda15e', cells: ['.##', '##.', '...'] },
};
const ROW_POINTS = [0, 100, 300, 500, 800];
const LOCK_DELAY = 0.5;
let S = null;

function makeIngot(kind) {
  const rows = SHAPES[kind].cells;
  const cells = [];
  rows.forEach((line, y) => [...line].forEach((ch, x) => { if (ch === '#') cells.push({ x, y, gem: false }); }));
  return { kind, size: rows.length, metal: SHAPES[kind].metal, cells };
}

/** Takes the next ingot from a shuffled bag, so no shape stays away for long. */
function drawIngot() {
  if (!S.bag.length) {
    S.bag = [...S.level.shapes];
    for (let i = S.bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [S.bag[i], S.bag[j]] = [S.bag[j], S.bag[i]]; }
  }
  const ingot = makeIngot(S.bag.pop());
  S.plain++;
  const wantsGems = S.level.gem > 0;
  if (wantsGems && (random() < S.level.gem || S.plain >= 4)) { pick(ingot.cells).gem = true; S.plain = 0; }
  return ingot;
}

function setupLevel(level) {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  level.preset.forEach((line, i) => [...line].forEach((ch, x) => {
    if (ch !== '.') grid[ROWS - level.preset.length + i][x] = { metal: '#6b6560', gem: ch === '@', slag: true };
  }));
  S = {
    level, grid, bag: [], plain: 0, piece: null, next: null, held: null, canHold: true,
    used: 0, rows: 0, gems: 0, score: 0, combo: 0, peak: 0, fall: 0, lock: 0, resets: 0,
    repeat: 0, repeatDir: 0, flashes: [], time: 0, target: null, drag: null,
  };
  S.peak = pileHeight();
  S.next = drawIngot();
  spawn(S.next);
  S.next = drawIngot();
}

/** True if the ingot fits at (px, py): inside the walls and not on top of metal. */
function fits(ingot, px, py) {
  return ingot.cells.every((c) => {
    const x = px + c.x;
    const y = py + c.y;
    return x >= 0 && x < COLS && y < ROWS && (y < 0 || !S.grid[y][x]);
  });
}

/** Puts an ingot at the top of the mould. False if there is no room. */
function spawn(ingot) {
  const top = Math.min(...ingot.cells.map((c) => c.y));
  S.piece = { ...ingot, cells: ingot.cells.map((c) => ({ ...c })), x: Math.floor((COLS - ingot.size) / 2), y: -top };
  S.fall = 0;
  S.lock = 0;
  S.resets = 0;
  return fits(S.piece, S.piece.x, S.piece.y);
}

function move(dx) {
  const p = S.piece;
  if (!fits(p, p.x + dx, p.y)) return false;
  p.x += dx;
  nudge();
  sound.tone(240, 0.03, 'square', 0.04);
  return true;
}

/** Moving or turning on the ground gives a little more time, but not for ever. */
function nudge() {
  if (S.lock > 0 && S.resets < 12) { S.lock = 0; S.resets++; }
}

/** Turns the ingot a quarter turn (1 = clockwise). Near a wall it is pushed aside if needed. */
function rotate(dir = 1) {
  const p = S.piece;
  const turned = {
    ...p,
    cells: p.cells.map((c) => (dir > 0 ? { x: p.size - 1 - c.y, y: c.x, gem: c.gem } : { x: c.y, y: p.size - 1 - c.x, gem: c.gem })),
  };
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [0, 1]]) {
    if (fits(turned, p.x + dx, p.y + dy)) {
      turned.x = p.x + dx;
      turned.y = p.y + dy;
      S.piece = turned;
      nudge();
      sound.tone(330, 0.05, 'triangle', 0.08);
      return true;
    }
  }
  return false;
}

function ghostY() {
  const p = S.piece;
  let y = p.y;
  while (fits(p, p.x, y + 1)) y++;
  return y;
}

function hardDrop() {
  const y = ghostY();
  S.score += (y - S.piece.y) * 2;
  S.piece.y = y;
  sound.noise(0.12, 0.3, 500);
  lockIngot();
}

/** Keeps the current ingot for later, or swaps it with the kept one (once per ingot). */
function hold() {
  if (!S.canHold) return false;
  const current = makeIngot(S.piece.kind);
  // gems travel with the ingot: keep them on the same cell of the unturned shape
  if (S.piece.cells.some((c) => c.gem)) current.cells[0].gem = true;
  const other = S.held;
  S.held = current;
  if (other) spawn(other);
  else { spawn(S.next); S.next = drawIngot(); }
  S.canHold = false;
  sound.tone(500, 0.1, 'sine', 0.15, 700);
  return true;
}

function pileHeight() {
  const y = S.grid.findIndex((row) => row.some(Boolean));
  return y < 0 ? 0 : ROWS - y;
}

const slagLeft = () => S.grid.reduce((n, row) => n + row.filter((c) => c && c.slag).length, 0);

function goalMet() {
  const g = S.level.goal;
  if (S.level.endless) return false;
  return S.rows >= (g.rows || 0) && S.gems >= (g.gems || 0) && (!g.slag || slagLeft() === 0);
}

const starsFor = (used, peak, level) => 1 + (used <= level.par ? 1 : 0) + (peak <= level.heat ? 1 : 0);

/** The ingot sets: full rows are forged, the goal is checked and the next ingot comes. */
function lockIngot() {
  const p = S.piece;
  let above = false;
  for (const c of p.cells) {
    if (p.y + c.y < 0) above = true;
    else S.grid[p.y + c.y][p.x + c.x] = { metal: p.metal, gem: c.gem, slag: false };
  }
  S.used++;
  S.canHold = true;
  S.target = null;

  const full = [];
  S.grid.forEach((row, y) => { if (row.every(Boolean)) full.push(y); });
  if (full.length) forgeRows(full);
  else S.combo = 0;
  S.peak = Math.max(S.peak, pileHeight());

  if (goalMet()) {
    S.score += Math.max(0, S.level.par - S.used) * 40;
    endLevel({ stars: starsFor(S.used, S.peak, S.level), score: S.score, title: 'Masterwork!', reason: `${S.used} ingots, highest pile ${S.peak} rows` });
    return;
  }
  if (S.level.limit && S.used >= S.level.limit) { fail('The yard is empty', 'No ingots are left'); return; }
  const ok = spawn(S.next);
  S.next = drawIngot();
  if (above || !ok) fail('The mould overflowed', 'The pile reached the top');
}

function fail(title, reason) {
  endLevel({ stars: 0, score: S.score, title, reason });
}

function forgeRows(full) {
  let gems = 0;
  for (const y of full) {
    S.grid[y].forEach((cell, x) => {
      if (cell.gem) { gems++; burst(cellX(x) + CELL / 2, cellY(y) + CELL / 2, '#7df9ff', 16, 220, 5); }
      burst(cellX(x) + CELL / 2, cellY(y) + CELL / 2, '#ffb347', 4, 150, 4);
    });
    S.flashes.push({ y, life: 0.35 });
  }
  for (const y of full) { S.grid.splice(y, 1); S.grid.unshift(Array(COLS).fill(null)); }
  S.rows += full.length;
  S.gems += gems;
  S.combo++;
  const points = ROW_POINTS[Math.min(4, full.length)] + (S.combo - 1) * 50 + gems * 150;
  S.score += points;
  floatText('+' + points, LEFT + COLS * CELL / 2, cellY(full[0]), '#ffe29a');
  sound.noise(0.25, 0.25, 1800);
  for (let i = 0; i < full.length + 1; i++) sound.tone(392 * 2 ** (i * 4 / 12), 0.18, 'triangle', 0.18, 0, i * 0.06);
  if (gems) sound.tone(1320, 0.3, 'sine', 0.2, 1760, 0.12);
}

const fallTime = () => (S.level.endless ? Math.max(0.12, S.level.fall - Math.floor(S.rows / 8) * 0.07) : S.level.fall);

function updateGame(dt) {
  S.time += dt;
  for (const f of S.flashes) f.life -= dt;
  S.flashes = S.flashes.filter((f) => f.life > 0);

  // Holding left or right repeats the step after a short wait
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (dir !== S.repeatDir) { S.repeatDir = dir; S.repeat = 0.18; }
  else if (dir && (S.repeat -= dt) <= 0) { S.repeat += 0.06; move(dir); }

  if (S.target !== null) steer();

  const p = S.piece;
  if (fits(p, p.x, p.y + 1)) {
    S.lock = 0;
    S.fall += dt;
    const step = keys.down ? Math.min(0.045, fallTime()) : fallTime();
    while (S.fall >= step && fits(S.piece, S.piece.x, S.piece.y + 1)) {
      S.fall -= step;
      S.piece.y++;
      if (keys.down) S.score += 1;
    }
  } else {
    S.fall = 0;
    S.lock += dt;
    if (S.lock >= LOCK_DELAY) { sound.noise(0.08, 0.2, 400); lockIngot(); }
  }
}

/* ---------------------------------------------------------
   Controls
   --------------------------------------------------------- */
const onKey = (key) => {
  if (key === 'z') { rotate(-1); return true; }
  if (key === 'x') { rotate(1); return true; }
  if (key === 'c') { hold(); return true; }
  return false;
};

function onPress(action) {
  if (action === 'left') move(-1);
  if (action === 'right') move(1);
  if (action === 'up') rotate(1);
  if (action === 'fire') hardDrop();
  if (action === 'hold') hold();
  S.target = null;
}

/** The column under the middle of the ingot. */
function middleColumn() {
  const xs = S.piece.cells.map((c) => c.x);
  return S.piece.x + (Math.min(...xs) + Math.max(...xs) + 1) / 2;
}

/** Walks the ingot towards the column the mouse points at. */
function steer() {
  for (let i = 0; i < COLS; i++) {
    const off = S.target - middleColumn();
    if (Math.abs(off) <= 0.5 || !move(Math.sign(off))) break;
  }
}

function onPointer(type, x, y, kind, button) {
  const inHold = x > PANEL && y > 190 && y < 280;
  if (kind !== 'touch') {
    S.target = x < PANEL ? clamp((x - LEFT) / CELL, 0, COLS) : null;
    if (S.target !== null) steer();
    if (type === 'down') {
      if (inHold) hold();
      else if (button === 2) rotate(1);
      else if (x < PANEL) hardDrop();
    }
    return;
  }
  // Finger: drag sideways to move, tap to turn, flick down to drop
  if (type === 'down') S.drag = { x, y, ox: x, oy: y, moved: false, time: S.time, piece: S.used };
  const d = S.drag;
  if (!d || d.piece !== S.used) return;
  while (Math.abs(x - d.x) >= CELL) {
    const step = Math.sign(x - d.x);
    move(step);
    d.x += step * CELL;
    d.moved = true;
  }
  if (type === 'up') {
    S.drag = null;
    if (y - d.oy > CELL * 2.5 && y - d.oy > Math.abs(x - d.ox) && S.time - d.time < 0.5) hardDrop();
    else if (!d.moved && Math.hypot(x - d.ox, y - d.oy) < 14) { if (inHold) hold(); else rotate(1); }
  }
}

const hudValues = () => {
  const g = S.level.goal;
  return [
    ['Rows', g.rows ? `${Math.min(S.rows, g.rows)}/${g.rows}` : S.rows],
    ['Gems', g.gems ? `${Math.min(S.gems, g.gems)}/${g.gems}` : S.gems],
    ['Ingots', S.level.limit ? S.level.limit - S.used + ' left' : S.used],
    ['Score', S.score],
  ];
};

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const CELL = 36;
const LEFT = 14;
const TOP = 48;
const PANEL = LEFT + COLS * CELL + 10;
const cellX = (x) => LEFT + x * CELL;
const cellY = (y) => TOP + y * CELL;

/** One cast block with a bevel, rivets for slag and a cut stone for gems. */
function drawBlock(c, x, y, size, cell, time) {
  const b = size * 0.14;
  c.fillStyle = cell.metal;
  c.fillRect(x + 1, y + 1, size - 2, size - 2);
  c.fillStyle = 'rgba(255,255,255,.4)';
  c.beginPath(); c.moveTo(x + 1, y + 1); c.lineTo(x + size - 1, y + 1); c.lineTo(x + size - 1 - b, y + 1 + b); c.lineTo(x + 1 + b, y + 1 + b); c.lineTo(x + 1 + b, y + size - 1 - b); c.lineTo(x + 1, y + size - 1); c.fill();
  c.fillStyle = 'rgba(0,0,0,.3)';
  c.beginPath(); c.moveTo(x + size - 1, y + size - 1); c.lineTo(x + 1, y + size - 1); c.lineTo(x + 1 + b, y + size - 1 - b); c.lineTo(x + size - 1 - b, y + size - 1 - b); c.lineTo(x + size - 1 - b, y + 1 + b); c.lineTo(x + size - 1, y + 1); c.fill();
  if (cell.slag && !cell.gem) {
    c.fillStyle = '#453f3b';
    circle(c, x + size * 0.34, y + size * 0.4, size * 0.08); c.fill();
    circle(c, x + size * 0.66, y + size * 0.63, size * 0.11); c.fill();
  }
  if (cell.gem) {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const r = size * 0.32;
    c.fillStyle = '#14c8e0';
    c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r, cy - r * 0.25); c.lineTo(cx, cy + r); c.lineTo(cx - r, cy - r * 0.25); c.closePath(); c.fill();
    c.strokeStyle = '#063a45'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#dffcff';
    c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r * 0.45, cy - r * 0.25); c.lineTo(cx - r * 0.45, cy - r * 0.25); c.fill();
    if (!reduceMotion && Math.sin(time * 3 + x * 0.3 + y * 0.2) > 0.93) { c.fillStyle = '#fff'; c.fillRect(cx - 1, cy - r - 4, 2, 9); c.fillRect(cx - 5, cy - r, 10, 2); }
  }
}

/** A small picture of an ingot, centred in a panel box. */
function drawMini(c, ingot, cx, cy, time) {
  const xs = ingot.cells.map((k) => k.x);
  const ys = ingot.cells.map((k) => k.y);
  const s = 13;
  const x0 = cx - (Math.min(...xs) + Math.max(...xs) + 1) * s / 2;
  const y0 = cy - (Math.min(...ys) + Math.max(...ys) + 1) * s / 2;
  for (const k of ingot.cells) drawBlock(c, x0 + k.x * s, y0 + k.y * s, s, { metal: ingot.metal, gem: k.gem }, time);
}

function drawGame(c, time) {
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1c1210'); bg.addColorStop(1, '#4a1c0c');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  // Brick wall of the foundry
  c.strokeStyle = 'rgba(255,180,120,.07)';
  c.lineWidth = 2;
  for (let y = 0; y < H; y += 24) {
    c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    for (let x = (y / 24) % 2 ? 0 : 30; x < W; x += 60) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 24); c.stroke(); }
  }
  // Sparks rising from the furnace
  if (!reduceMotion) {
    c.fillStyle = '#ffb347';
    for (let i = 0; i < 18; i++) {
      const y = H - ((time * (20 + i * 3) + i * 97) % H);
      c.globalAlpha = 0.5 * (y / H);
      c.fillRect((i * 131) % W + Math.sin(time + i) * 8, y, 3, 3);
    }
    c.globalAlpha = 1;
  }

  c.fillStyle = '#ffe2c2';
  c.textAlign = 'center';
  c.font = 'bold 15px ' + INFO.font;
  c.fillText(S.level.endless ? 'Forge as long as you can' : goalText(S.level), LEFT + COLS * CELL / 2, 30);

  c.fillStyle = 'rgba(8,4,3,.72)';
  c.fillRect(LEFT, TOP, COLS * CELL, ROWS * CELL);
  c.strokeStyle = 'rgba(255,200,150,.09)';
  c.lineWidth = 1;
  for (let x = 1; x < COLS; x++) { c.beginPath(); c.moveTo(cellX(x), TOP); c.lineTo(cellX(x), cellY(ROWS)); c.stroke(); }
  for (let y = 1; y < ROWS; y++) { c.beginPath(); c.moveTo(LEFT, cellY(y)); c.lineTo(cellX(COLS), cellY(y)); c.stroke(); }

  // The heat line of the third star
  if (!S.level.endless) {
    const y = cellY(ROWS - S.level.heat);
    c.strokeStyle = S.peak > S.level.heat ? '#7a5a50' : '#ff6b35';
    c.lineWidth = 2;
    c.setLineDash([8, 6]);
    c.beginPath(); c.moveTo(LEFT, y); c.lineTo(cellX(COLS), y); c.stroke();
    c.setLineDash([]);
  }

  S.grid.forEach((row, y) => row.forEach((cell, x) => { if (cell) drawBlock(c, cellX(x), cellY(y), CELL, cell, time); }));

  const p = S.piece;
  if (game.state !== 'ending' && game.state !== 'result') {
    const gy = ghostY();
    c.strokeStyle = p.metal;
    c.lineWidth = 2;
    for (const k of p.cells) {
      if (gy + k.y >= 0) c.strokeRect(cellX(p.x + k.x) + 3, cellY(gy + k.y) + 3, CELL - 6, CELL - 6);
    }
    for (const k of p.cells) if (p.y + k.y >= 0) drawBlock(c, cellX(p.x + k.x), cellY(p.y + k.y), CELL, { metal: p.metal, gem: k.gem }, time);
  }
  for (const f of S.flashes) {
    c.globalAlpha = clamp(f.life / 0.35, 0, 1);
    c.fillStyle = '#fff1c9';
    c.fillRect(LEFT, cellY(f.y), COLS * CELL, CELL);
  }
  c.globalAlpha = 1;
  // The iron rim of the mould
  c.strokeStyle = '#8d6a56';
  c.lineWidth = 6;
  c.beginPath(); c.moveTo(LEFT - 4, TOP); c.lineTo(LEFT - 4, cellY(ROWS) + 4); c.lineTo(cellX(COLS) + 4, cellY(ROWS) + 4); c.lineTo(cellX(COLS) + 4, TOP); c.stroke();

  const box = (label, y, ingot) => {
    c.fillStyle = 'rgba(8,4,3,.72)';
    roundRect(c, PANEL, y, W - PANEL - 6, 82, 10); c.fill();
    c.fillStyle = '#ffc99a';
    c.font = '12px ' + INFO.font;
    c.fillText(label, PANEL + (W - PANEL - 6) / 2, y + 17);
    if (ingot) drawMini(c, ingot, PANEL + (W - PANEL - 6) / 2, y + 50, time);
  };
  box('NEXT', TOP, S.next);
  box(S.canHold ? 'KEEP (C)' : 'KEPT', 190, S.held);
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
canvas.addEventListener('pointercancel', () => { S.drag = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (game.state === 'playing') rotate(e.deltaY > 0 ? 1 : -1);
}, { passive: false });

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
