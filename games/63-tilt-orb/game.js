/* =========================================================
   63 · TILT ORB: game.js
   A wooden labyrinth toy: tilt the board, roll the brass orb
   past the holes into the cup. Plain JavaScript and canvas.

   Sections: boards → helpers and sound → building the board
             → tilting and rolling → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'tilt-orb', font: 'Georgia, "Palatino Linotype", "Noto Serif", serif' };

/* ---------------------------------------------------------
   Boards: 15 × 21 squares.
   # wall · . wood · O hole · S start · G cup · * amber bead
   i ice · m moss · < > ^ v sloping floor · B brass pin
   K key · D gate · C checkpoint flag
   par: the time shown in the score
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Roll', text: 'Tilt the board and roll the orb into the cup. Pick up the amber beads on the way.', par: 40, map: [
    '###############',
    '#S............#',
    '#.............#',
    '#.........*...#',
    '###########...#',
    '#.............#',
    '#......O......#',
    '#.............#',
    '#...###########',
    '#.............#',
    '#...*.....O...#',
    '#.............#',
    '###########...#',
    '#.............#',
    '#.....O.......#',
    '#.............#',
    '#...###########',
    '#.............#',
    '#........*....#',
    '#...........G.#',
    '###############'] },
  { name: 'Knot Holes', text: 'Black holes swallow the orb. Slow down when you pass them.', par: 45, map: [
    '###############',
    '#S....#.......#',
    '#.....#...*...#',
    '#..O..#.......#',
    '#.....#...O...#',
    '#.....#.......#',
    '#.........#...#',
    '#.........#...#',
    '#######O..#...#',
    '#.........#...#',
    '#..*......#..O#',
    '#...O..####...#',
    '#......#......#',
    '#......#......#',
    '####...#...O..#',
    '#......#......#',
    '#.O....#####..#',
    '#.........#...#',
    '#...#..O..#...#',
    '#*..#.......G.#',
    '###############'] },
  { name: 'Green Moss', text: 'Green moss is slow and safe. Bare wood is fast.', par: 45, map: [
    '###############',
    '#S..mm....O...#',
    '#...mm........#',
    '#...mm....*...#',
    '###########...#',
    '#O....mm......#',
    '#.....mm..O...#',
    '#..*..mm......#',
    '#...###########',
    '#.....O.......#',
    '#mm.......mm..#',
    '#mm...O...mm..#',
    '###########...#',
    '#.....mm......#',
    '#..O..mm...O..#',
    '#.....mm......#',
    '#...###########',
    '#.......O.....#',
    '#.mm..........#',
    '#*mm....O...G.#',
    '###############'] },
  { name: 'Frozen Pond', text: 'The orb slides on ice. Start braking early.', par: 55, map: [
    '###############',
    '#S....#...*...#',
    '#.....#.......#',
    '#.....#..iii..#',
    '#..i..#..iOi..#',
    '#..i..#..iii..#',
    '#..i.....iii..#',
    '#..i..........#',
    '####iiii#######',
    '#...iiii......#',
    '#.O.iiii...O..#',
    '#...iiii......#',
    '#######iiii...#',
    '#..*...iiii...#',
    '#......iiii.O.#',
    '#..O..........#',
    '#.....###.....#',
    '#iii..#*..iii.#',
    '#iOi..#...iOi.#',
    '#iii......iiiG#',
    '###############'] },
  { name: 'Brass Pins', text: 'Brass pins bounce the orb away. Watch where it flies.', par: 55, map: [
    '###############',
    '#S............#',
    '#....B....B...#',
    '#.............#',
    '#..B....B...*.#',
    '#.............#',
    '##########....#',
    '#.O...........#',
    '#.....B..B....#',
    '#..*..........#',
    '#.....B..B..O.#',
    '#....##########',
    '#.............#',
    '#..B...O...B..#',
    '#.............#',
    '#......B......#',
    '##########....#',
    '#.......#.....#',
    '#.O..B..#..B..#',
    '#*............G',
    '###############'] },
  { name: 'Slopes', text: 'Arrows show a sloping floor that pulls the orb along.', par: 60, map: [
    '###############',
    '#S....>>>>....#',
    '#.....>>>>..*.#',
    '#..O.......O..#',
    '###########...#',
    '#.....<<<<....#',
    '#..*..<<<<....#',
    '#...O......O..#',
    '#...###########',
    '#...vvv.......#',
    '#...vvv..O....#',
    '#.O.......^^^.#',
    '#.........^^^.#',
    '########..#####',
    '#.....>>......#',
    '#..O..>>...O..#',
    '#.....>>......#',
    '#..####..####.#',
    '#..#*.^^.....O#',
    '#.....^^..O..G#',
    '###############'] },
  { name: 'Little Key', text: 'The cup is behind a gate. Fetch the brass key first.', par: 70, map: [
    '###############',
    '#S.....#......#',
    '#......#...K..#',
    '#..O...#......#',
    '#..........O..#',
    '#......#......#',
    '####...####..##',
    '#*.....#......#',
    '#......#..O...#',
    '#..O...#......#',
    '#......#...*..#',
    '#...O.........#',
    '########...####',
    '#.....O.......#',
    '#.............#',
    '#..*..##...O..#',
    '#.....##......#',
    '###########DD##',
    '#.....O.......#',
    '#..........G..#',
    '###############'] },
  { name: 'Winding Way', text: 'A long path between many holes. Checkpoint flags keep your place.', par: 80, map: [
    '###############',
    '#S...O....O...#',
    '#.............#',
    '#..O....O....O#',
    '############..#',
    '#O....O.....*.#',
    '#.............#',
    '#...O....O....#',
    '#..############',
    '#C.......O....#',
    '#....O......O.#',
    '#.O.....O.....#',
    '###########...#',
    '#..*...O......#',
    '#......C......#',
    '#O...O....O...#',
    '#..############',
    '#.......O.....#',
    '#....O.....O..#',
    '#*.O.....O...G#',
    '###############'] },
  { name: 'Ice and Iron', text: 'Ice, pins and holes together. Gentle hands win.', par: 80, map: [
    '###############',
    '#S.....#..*...#',
    '#......#......#',
    '#..B...#..B.O.#',
    '#.....iiii....#',
    '#.O...iiii....#',
    '#......#......#',
    '####iii########',
    '#C..iii...iiiK#',
    '#...iii.O.iii.#',
    '#.O.......iii.#',
    '#########.....#',
    '#..*...iii..B.#',
    '#..O...iii....#',
    '#..B...iii..O.#',
    '#...###########',
    '#....<<<<.....#',
    '#..O.<<<<..O..#',
    '########DDD####',
    '#*...........G#',
    '###############'] },
  { name: 'The Old Labyrinth', text: 'Everything the toymaker knows. Take your time.', par: 110, map: [
    '###############',
    '#S...O...>>>..#',
    '#........>>>.*#',
    '#..B..O.......#',
    '###########...#',
    '#C..iiii....O.#',
    '#.O.iiii......#',
    '#...iiii..B...#',
    '#..############',
    '#..mm..O.....K#',
    '#..mm.....O...#',
    '#O....vv......#',
    '#.....vv..#####',
    '#..B......#*..#',
    '#....O....#...#',
    '#..####.......#',
    '#C.....^^..O..#',
    '#..O...^^.....#',
    '########DDD####',
    '#*..........G.#',
    '###############'] },
];
const EXTRA = null;
const starRules = (level) => ['Roll into the cup', 'Pick up all 3 amber beads', `Never fall, and finish in ${formatTime(level.par)} or faster`];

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
   Building the board
   --------------------------------------------------------- */
const CELL = 32;
const TOP = 14;              // space above the board
const R = 10.5;              // radius of the orb
const HOLE = 11;             // the orb falls when its middle is this close to the middle of a hole
const PIN = 10;
const ORBS = 5;
const ACCEL = 620;
const MAX_SPEED = 330;
const SLOPE = 300;
const SLOPES = { '<': [-1, 0], '>': [1, 0], '^': [0, -1], v: [0, 1] };
let S = null;

const center = (col, row) => ({ x: col * CELL + CELL / 2, y: TOP + row * CELL + CELL / 2 });

function setupLevel(level) {
  S = {
    level, map: level.map.map((row) => [...row]), orb: { x: 0, y: 0, vx: 0, vy: 0 }, tilt: { x: 0, y: 0 }, drag: null,
    holes: [], pins: [], beads: [], got: 0, key: false, keyAt: null, cup: null, flags: [], spawn: null, falls: 0, falling: 0, time: 0, roll: 0,
  };
  S.map.forEach((row, r) => row.forEach((ch, c) => {
    const p = center(c, r);
    if (ch === 'S') S.spawn = p;
    if (ch === 'O') S.holes.push(p);
    if (ch === 'B') S.pins.push({ ...p, flash: 0 });
    if (ch === '*') S.beads.push({ ...p, taken: false });
    if (ch === 'G') S.cup = p;
    if (ch === 'K') S.keyAt = p;
    if (ch === 'C') S.flags.push({ ...p, on: false });
  }));
  respawn();
}

function respawn() {
  Object.assign(S.orb, { x: S.spawn.x, y: S.spawn.y, vx: 0, vy: 0 });
  S.tilt.x = S.tilt.y = 0;
  S.falling = 0;
}

const cellAt = (x, y) => {
  const row = S.map[Math.floor((y - TOP) / CELL)];
  return (row && row[Math.floor(x / CELL)]) || '#';
};
const solid = (ch) => ch === '#' || (ch === 'D' && !S.key);

/* ---------------------------------------------------------
   Tilting and rolling
   --------------------------------------------------------- */
/** Where the player wants the board: keys win, otherwise the dragging finger or mouse. */
function wantedTilt() {
  const x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (x || y) { const n = Math.hypot(x, y); return { x: x / n, y: y / n }; }
  if (!S.drag) return { x: 0, y: 0 };
  const dx = (S.drag.x - S.drag.fromX) / 70;
  const dy = (S.drag.y - S.drag.fromY) / 70;
  const n = Math.max(1, Math.hypot(dx, dy));
  return { x: dx / n, y: dy / n };
}

function updateGame(dt) {
  for (const p of S.pins) p.flash = Math.max(0, p.flash - dt * 4);
  if (S.falling > 0) {
    S.falling -= dt;
    if (S.falling <= 0) {
      if (S.falls >= ORBS) endLevel({ stars: 0, score: S.got * 200, title: 'No orbs left', reason: `All ${ORBS} fell through the board` });
      else respawn();
    }
    return;
  }
  S.time += dt;
  const want = wantedTilt();
  const turn = Math.min(1, 12 * dt);
  S.tilt.x += (want.x - S.tilt.x) * turn;
  S.tilt.y += (want.y - S.tilt.y) * turn;

  const b = S.orb;
  const floor = cellAt(b.x, b.y);
  const slope = SLOPES[floor] || [0, 0];
  const grip = floor === 'i' ? 0.6 : 1;                     // on ice the tilt bites less
  const drag = floor === 'i' ? 0.25 : floor === 'm' ? 5 : 1.8;
  b.vx += (S.tilt.x * ACCEL * grip + slope[0] * SLOPE) * dt;
  b.vy += (S.tilt.y * ACCEL * grip + slope[1] * SLOPE) * dt;
  const slow = Math.exp(-drag * dt);
  b.vx *= slow; b.vy *= slow;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > MAX_SPEED) { b.vx *= MAX_SPEED / speed; b.vy *= MAX_SPEED / speed; }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  S.roll += speed * dt / R;
  hitWalls(b);
  hitPins(b);
  visit(b);
}

/** Pushes the orb out of every wall square around it. */
function hitWalls(b) {
  const col = Math.floor(b.x / CELL);
  const row = Math.floor((b.y - TOP) / CELL);
  // Straight neighbours first, so a flat wall made of two squares never catches the orb
  for (const [dc, dr] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const line = S.map[row + dr];
    const ch = (line && line[col + dc]) || '#';
    if (!solid(ch)) continue;
    const x = (col + dc) * CELL;
    const y = TOP + (row + dr) * CELL;
    const dx = b.x - clamp(b.x, x, x + CELL);
    const dy = b.y - clamp(b.y, y, y + CELL);
    const d = Math.hypot(dx, dy);
    if (d >= R || d === 0) continue;
    bounce(b, dx / d, dy / d, R - d, 0.25);
  }
}

function bounce(b, nx, ny, push, e) {
  b.x += nx * push;
  b.y += ny * push;
  const into = b.vx * nx + b.vy * ny;
  if (into >= 0) return;
  b.vx -= (1 + e) * into * nx;
  b.vy -= (1 + e) * into * ny;
  if (into < -70) sound.noise(0.05, Math.min(0.25, -into / 900), 700);
}

function hitPins(b) {
  for (const p of S.pins) {
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d >= R + PIN || d === 0) continue;
    const nx = (b.x - p.x) / d;
    const ny = (b.y - p.y) / d;
    bounce(b, nx, ny, R + PIN - d, 0.8);
    const out = b.vx * nx + b.vy * ny;
    if (out < 150) { b.vx += (150 - out) * nx; b.vy += (150 - out) * ny; }
    p.flash = 1;
    sound.tone(880, 0.08, 'triangle', 0.12, 660);
  }
}

const near = (b, p, d) => Math.hypot(b.x - p.x, b.y - p.y) < d;

function visit(b) {
  if (S.holes.some((h) => near(b, h, HOLE))) {
    const h = S.holes.find((k) => near(b, k, HOLE));
    b.x = h.x; b.y = h.y; b.vx = b.vy = 0;
    S.falls++;
    S.falling = 0.8;
    S.drag = null;
    sound.tone(420, 0.5, 'sine', 0.25, 70);
    return;
  }
  for (const bead of S.beads) {
    if (bead.taken || !near(b, bead, R + 7)) continue;
    bead.taken = true;
    S.got++;
    burst(bead.x, bead.y, '#ffb627', 14, 120, 4);
    floatText(`Bead ${S.got} / 3`, bead.x, bead.y - 10, '#3a1f0b');
    sound.tone(660 * (1 + S.got * 0.12), 0.18, 'triangle', 0.2, 1320);
  }
  if (S.keyAt && !S.key && near(b, S.keyAt, R + 8)) {
    S.key = true;
    floatText('The gate is open!', S.keyAt.x, S.keyAt.y - 10, '#3a1f0b');
    sound.tone(520, 0.25, 'square', 0.1, 1040);
  }
  for (const f of S.flags) {
    if (f.on || !near(b, f, 18)) continue;
    f.on = true;
    S.spawn = { x: f.x, y: f.y };
    floatText('Checkpoint', f.x, f.y - 10, '#3a1f0b');
    sound.tone(440, 0.2, 'sine', 0.2, 660);
  }
  if (near(b, S.cup, 12)) {
    const stars = starsFor(S.got, S.falls, S.time, S.level.par);
    const score = 1000 + S.got * 500 + Math.max(0, S.level.par * 2 - S.time) * 10 - S.falls * 200;
    burst(S.cup.x, S.cup.y, '#ffb627', 30, 180, 5);
    endLevel({ stars, score, title: 'In the cup!', reason: `${formatTime(S.time)} · ${S.got} of 3 beads · ${S.falls} ${S.falls === 1 ? 'fall' : 'falls'}` });
  }
}

const starsFor = (beads, falls, time, par) => 1 + (beads === 3 ? 1 : 0) + (falls === 0 && time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {}
function onPointer(type, x, y, kind, id = 1) {
  if (type === 'down') S.drag = { id, fromX: x, fromY: y, x, y };
  else if (S.drag && S.drag.id === id) {
    if (type === 'up') S.drag = null;
    else { S.drag.x = x; S.drag.y = y; }
  }
}

const hudValues = () => [['Beads', `${S.got}/3`], ['Time', formatTime(S.time)], ['Falls', S.falls], ['Orbs', ORBS - S.falls]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawSquare(c, ch, x, y, col, row, time) {
  if (ch === '#') {
    c.fillStyle = (col * 7 + row * 3) % 4 ? '#6b3a17' : '#75401b';
    c.fillRect(x, y, CELL, CELL);
    c.fillStyle = 'rgba(255,220,160,.25)';
    c.fillRect(x, y, CELL, 3);
    c.fillStyle = 'rgba(0,0,0,.3)';
    c.fillRect(x, y + CELL - 4, CELL, 4);
    return;
  }
  if (ch === 'i') { c.fillStyle = '#cfeaf2'; c.fillRect(x, y, CELL, CELL); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 6, y + 18); c.lineTo(x + 18, y + 6); c.stroke(); }
  if (ch === 'm') { c.fillStyle = '#7a9a4a'; c.fillRect(x, y, CELL, CELL); c.fillStyle = '#5f7d36'; for (let i = 0; i < 5; i++) { circle(c, x + 5 + (i * 11 + col * 5) % 23, y + 5 + (i * 17 + row * 3) % 23, 3); c.fill(); } }
  if (SLOPES[ch]) {
    const [dx, dy] = SLOPES[ch];
    const slide = reduceMotion ? 0 : (time * 14) % 10 - 5;
    c.fillStyle = 'rgba(120,60,20,.16)'; c.fillRect(x, y, CELL, CELL);
    c.save();
    c.translate(x + CELL / 2 + dx * slide, y + CELL / 2 + dy * slide);
    c.rotate(Math.atan2(dy, dx));
    c.strokeStyle = '#8a4b1d'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-4, -7); c.lineTo(5, 0); c.lineTo(-4, 7); c.stroke();
    c.restore();
  }
  if (ch === 'D') {
    if (S.key) { c.fillStyle = 'rgba(90,60,30,.25)'; c.fillRect(x, y + 13, CELL, 6); return; }
    c.fillStyle = '#3f4650'; c.fillRect(x, y + 4, CELL, CELL - 8);
    c.fillStyle = '#aab4c0'; for (let i = 3; i < CELL; i += 9) c.fillRect(x + i, y + 4, 4, CELL - 8);
  }
}

function drawGame(c, time) {
  const wood = c.createLinearGradient(0, 0, W, H);
  wood.addColorStop(0, '#e8bd7e'); wood.addColorStop(0.5, '#dba966'); wood.addColorStop(1, '#c99351');
  c.fillStyle = wood;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(120,70,25,.18)';
  c.lineWidth = 2;
  for (let i = 0; i < 24; i++) {                                 // wood grain
    c.beginPath();
    for (let x = 0; x <= W; x += 40) c.lineTo(x, i * 31 + Math.sin(x * 0.015 + i * 2.3) * 9);
    c.stroke();
  }
  S.map.forEach((row, r) => row.forEach((ch, col) => drawSquare(c, ch, col * CELL, TOP + r * CELL, col, r, time)));

  for (const h of S.holes) {
    c.fillStyle = '#8a5a2b'; circle(c, h.x, h.y, 14.5); c.fill();
    c.fillStyle = '#170b05'; circle(c, h.x, h.y + 1, 12.5); c.fill();
  }
  const cup = S.cup;
  c.fillStyle = '#c8901f'; circle(c, cup.x, cup.y, 15); c.fill();
  c.fillStyle = '#2f6b4f'; circle(c, cup.x, cup.y, 11); c.fill();
  c.fillStyle = '#fff3d1'; c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center'; c.fillText('★', cup.x, cup.y + 5);

  for (const f of S.flags) {
    c.fillStyle = '#3a1f0b'; c.fillRect(f.x - 7, f.y - 12, 2.5, 24);
    c.fillStyle = f.on ? '#2f8f5b' : '#b23a2e';
    c.beginPath(); c.moveTo(f.x - 5, f.y - 12); c.lineTo(f.x + 11, f.y - 7); c.lineTo(f.x - 5, f.y - 1); c.fill();
  }
  for (const bead of S.beads) {
    if (bead.taken) continue;
    const bob = reduceMotion ? 0 : Math.sin(time * 4 + bead.x) * 1.2;
    c.fillStyle = 'rgba(0,0,0,.2)'; circle(c, bead.x + 2, bead.y + 4, 7); c.fill();
    c.fillStyle = '#ff8c1a'; circle(c, bead.x, bead.y + bob, 7); c.fill();
    c.fillStyle = '#ffe08a'; circle(c, bead.x - 2, bead.y - 2 + bob, 2.5); c.fill();
  }
  if (S.keyAt && !S.key) {
    const { x, y } = S.keyAt;
    c.strokeStyle = '#7a5208'; c.lineWidth = 4;
    circle(c, x - 6, y, 6); c.stroke();
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 12, y); c.moveTo(x + 8, y); c.lineTo(x + 8, y + 6); c.moveTo(x + 12, y); c.lineTo(x + 12, y + 6); c.stroke();
  }
  for (const p of S.pins) {
    c.fillStyle = 'rgba(0,0,0,.25)'; circle(c, p.x + 3, p.y + 4, PIN); c.fill();
    c.fillStyle = p.flash > 0 ? '#ff7a66' : '#a92f22'; circle(c, p.x, p.y, PIN + 1 + p.flash * 2); c.fill();   // rubber ring
    c.fillStyle = '#e9c56a'; circle(c, p.x, p.y, 5.5); c.fill();                                              // brass screw
    c.strokeStyle = '#5a3a08'; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x - 4, p.y + 3); c.lineTo(p.x + 4, p.y - 3); c.stroke();
  }

  // The orb: it shrinks into the hole when it falls
  const b = S.orb;
  const size = S.falling > 0 ? R * clamp(S.falling / 0.8 - 0.3, 0, 1) : R;
  if (size > 0) {
    c.fillStyle = 'rgba(0,0,0,.3)'; circle(c, b.x + 3 - S.tilt.x * 3, b.y + 4 - S.tilt.y * 3, size); c.fill();
    const shine = c.createRadialGradient(b.x - 3 - S.tilt.x * 2, b.y - 4 - S.tilt.y * 2, 1, b.x, b.y, size);
    shine.addColorStop(0, '#fffbe6'); shine.addColorStop(0.35, '#f2c94c'); shine.addColorStop(1, '#7a5208');
    c.fillStyle = shine; circle(c, b.x, b.y, size); c.fill();
  }

  // The tilt level: a bubble that shows how the board leans
  c.fillStyle = 'rgba(58,31,11,.75)'; circle(c, W - 16, H - 14, 12); c.fill();
  c.fillStyle = '#b9e86b'; circle(c, W - 16 + S.tilt.x * 7, H - 14 + S.tilt.y * 7, 4); c.fill();
  if (S.drag) {
    c.strokeStyle = 'rgba(58,31,11,.55)'; c.lineWidth = 3;
    circle(c, S.drag.fromX, S.drag.fromY, 70); c.stroke();
    c.beginPath(); c.moveTo(S.drag.fromX, S.drag.fromY); c.lineTo(S.drag.x, S.drag.y); c.stroke();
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.pointerId);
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
