/* =========================================================
   67 · THIRSTY GARDEN: game.js
   Dig channels through the soil so the pond water finds its
   way down to the flowers.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the ground
             → flowing water → digging → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'thirsty-garden', font: '"Gill Sans", "Trebuchet MS", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels: 16 × 22 blocks of ground, one letter each.
     . soil (can be dug) · : air · # rock · w pond water
     p flower pot · * sleeping seed · d iron drain · h hot stone
     s salt · I pipe mouth · O pipe end
   need: drops each pot block must drink · par: blocks to dig for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Drops', text: 'Drag a finger or the mouse through the soil to dig. Water only runs down and sideways.', need: 14, par: 17, map: [
    '::::::::::::::::',
    '................',
    '......wwww......',
    '......wwww......',
    '......wwww......',
    '................',
    '................',
    '................',
    '.......*........',
    '................',
    '................',
    '........*.......',
    '................',
    '................',
    '................',
    '.......*........',
    '................',
    '................',
    '................',
    '.......pp.......',
    '................',
    '################',
  ] },
  { name: 'Round the Rock', text: 'Rock cannot be dug. Find a way round it.', need: 14, par: 33, map: [
    '::::::::::::::::',
    '................',
    '..wwww..........',
    '..wwww..........',
    '..wwww..........',
    '................',
    '................',
    '.........*......',
    '................',
    '###########.*...',
    '###########.....',
    '................',
    '................',
    '................',
    '................',
    '.........*......',
    '................',
    '................',
    '................',
    '...pp...........',
    '................',
    '################',
  ] },
  { name: 'Two Friends', text: 'Two thirsty plants. Share the water between them.', need: 16, par: 35, map: [
    '::::::::::::::::',
    '................',
    '.....wwwwww.....',
    '.....wwwwww.....',
    '.....wwwwww.....',
    '.....wwwwww.....',
    '................',
    '................',
    '................',
    '.......*........',
    '................',
    '......####......',
    '......####......',
    '...*..####..*...',
    '......####......',
    '......####......',
    '......####......',
    '................',
    '................',
    '..pp........pp..',
    '................',
    '################',
  ] },
  { name: 'Zigzag', text: 'Three stone shelves. Weave your way down.', need: 16, par: 50, map: [
    '::::::::::::::::',
    '................',
    '.www............',
    '.www............',
    '.www............',
    '................',
    '.......*........',
    '############....',
    '................',
    '................',
    '................',
    '.........*......',
    '....############',
    '................',
    '................',
    '................',
    '........*.......',
    '########........',
    '................',
    '............pp..',
    '................',
    '################',
  ] },
  { name: 'Leaky Ground', text: 'Iron drains swallow water. Keep well away from them.', need: 18, par: 24, map: [
    '::::::::::::::::',
    '................',
    '......wwww......',
    '......wwww......',
    '......wwww......',
    '................',
    '................',
    '................',
    '.......*...#####',
    '................',
    '................',
    '...*............',
    '................',
    '......ddddd.....',
    '................',
    '................',
    '...*............',
    '................',
    '................',
    '..pp............',
    '................',
    '################',
  ] },
  { name: 'Twin Ponds', text: 'One pond is not enough. Bring both together.', need: 44, par: 42, map: [
    '::::::::::::::::',
    '................',
    '.www........www.',
    '.www........www.',
    '.....######.....',
    '.....######.....',
    '.....######.....',
    '.....######.....',
    '..*..######..*..',
    '.....######.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.......*........',
    '................',
    '................',
    '................',
    '.......pp.......',
    '................',
    '################',
  ] },
  { name: 'Hot Stones', text: 'Glowing stones boil water away. Give them room.', need: 22, par: 40, map: [
    '::::::::::::::::',
    '................',
    '......wwwww.....',
    '......wwwww.....',
    '......wwwww.....',
    '................',
    '................',
    '.............*..',
    '................',
    '.....hhhhhh.....',
    '................',
    '................',
    '....*...........',
    '................',
    '................',
    '.......hhhh.....',
    '.......hhhh.....',
    '................',
    '.........*......',
    '.............pp.',
    '................',
    '################',
  ] },
  { name: 'Salt Pocket', text: 'Water that runs through salt will hurt your plant. Do not let it in.', need: 22, par: 36, map: [
    '::::::::::::::::',
    '................',
    '..wwww..........',
    '..wwww..........',
    '..wwww..........',
    '................',
    '..........*.....',
    '................',
    '................',
    '................',
    '...ssss.........',
    '...ssss....*....',
    '................',
    '................',
    '........########',
    '................',
    '................',
    '.....*..........',
    '................',
    '............pp..',
    '................',
    '################',
  ] },
  { name: 'The Old Pipe', text: 'A solid stone floor. But the old pipe still works.', need: 24, par: 28, map: [
    '::::::::::::::::',
    '................',
    '..wwww..........',
    '..wwww..........',
    '..wwww..........',
    '................',
    '................',
    '......*.........',
    '................',
    '............I...',
    '................',
    '################',
    '################',
    '................',
    '...O............',
    '................',
    '.....*..........',
    '.........*......',
    '................',
    '............pp..',
    '................',
    '################',
  ] },
  { name: 'Grand Garden', text: 'Two ponds, two plants, and every trick in the ground.', need: 34, par: 40, map: [
    '::::::::::::::::',
    '.......##.......',
    '.wwww..##..wwww.',
    '.wwww..##..wwww.',
    '.wwww..##..wwww.',
    '.......##.......',
    '.......##.......',
    '....*..##.......',
    '.......##.......',
    'ss.....##.......',
    '................',
    '........*.......',
    '................',
    '....dddddddd....',
    '................',
    '.............*..',
    '................',
    '......hhhh......',
    '......hhhh......',
    '.pp..........pp.',
    '................',
    '################',
  ] },
];
const EXTRA = null;
const starRules = (level) => ['Water every flower', 'Wake all 3 seeds with water', `Dig ${level.par} blocks or fewer`];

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
   The ground. Every block is 3 × 3 little water cells, so
   water looks and moves like water.
   --------------------------------------------------------- */
const COLS = 16;
const ROWS = 22;
const BLOCK = 30;
const TOP = 36;
const WC = COLS * 3;
const WR = ROWS * 3;
const CELL = BLOCK / 3;
const FLOW = 1 / 30;                  // seconds between two moves of the water
let S = null;

const inside = (col, row) => col >= 0 && col < COLS && row >= 0 && row < ROWS;
const blockAt = (col, row) => (inside(col, row) ? S.ground[row * COLS + col] : '#');

function setupLevel(level) {
  S = {
    level, time: 0, score: 0, dug: 0, tick: 0, acc: 0, done: 0, lost: 0, quiet: 0, salted: false,
    ground: level.map.join('').split(''),
    water: new Uint8Array(WC * WR),       // 0 nothing · 1 fresh · 2 salty
    dir: new Int8Array(WC * WR),
    pots: [], seeds: [], pipeEnd: null,
    cursor: { col: 7, row: 6 }, finger: null, repeat: 0, flash: 0,
  };
  S.ground.forEach((t, i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    if (t === 'p') S.pots.push({ col, row, got: 0 });
    if (t === '*') S.seeds.push({ col, row, awake: false });
    if (t === 'O') S.pipeEnd = { col, row };
    if (t === 'w') {
      for (let y = 0; y < 3; y++) {
        for (let x = 0; x < 3; x++) {
          const k = (row * 3 + y) * WC + col * 3 + x;
          S.water[k] = 1;
          S.dir[k] = random() < 0.5 ? -1 : 1;
        }
      }
    }
  });
  S.cursor.col = level.map[2].indexOf('w') + 1;                 // the trowel starts under the pond
  S.need = S.pots.length * level.need;
}

const potAt = (col, row) => S.pots.find((p) => p.col === col && p.row === row);

/** Can water be in this block? */
function isOpen(col, row) {
  const t = blockAt(col, row);
  if (t === 'p') return potAt(col, row).got < S.level.need;
  return t === ':' || t === 'w' || t === '*' || t === 's' || t === 'd' || t === 'I' || t === 'O';
}

const openCell = (x, y) => x >= 0 && x < WC && y < WR && isOpen(Math.floor(x / 3), Math.floor(y / 3));
const free = (x, y) => openCell(x, y) && !S.water[y * WC + x];

/* ---------------------------------------------------------
   Flowing water: each drop falls, else slides down a slope,
   else runs along the floor until it finds a way down
   --------------------------------------------------------- */
function flowStep() {
  S.tick++;
  const moved = new Uint8Array(WC * WR);
  for (let y = WR - 1; y >= 0; y--) {
    for (let n = 0; n < WC; n++) {
      const x = S.tick % 2 ? n : WC - 1 - n;
      const k = y * WC + x;
      if (!S.water[k] || moved[k]) continue;
      if (touchesHot(x, y) && random() < 0.12) { dry(k, x, y); continue; }
      const d = S.dir[k] || 1;
      let tx = x;
      let ty = y;
      if (free(x, y + 1)) ty = y + 1;
      else if (openCell(x + d, y) && free(x + d, y + 1)) { tx = x + d; ty = y + 1; }
      else if (openCell(x - d, y) && free(x - d, y + 1)) { tx = x - d; ty = y + 1; S.dir[k] = -d; }
      else if (free(x + d, y)) tx = x + d;
      else { S.dir[k] = -d; if (free(x - d, y)) tx = x - d; }
      if (tx !== x || ty !== y) moveDrop(k, tx, ty, moved);
    }
  }
}

const touchesHot = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
  const col = Math.floor((x + dx) / 3);
  const row = Math.floor((y + dy) / 3);
  return inside(col, row) && blockAt(col, row) === 'h';
});

function dry(k, x, y) {
  S.water[k] = 0;
  S.lost++;
  burst(x * CELL + CELL / 2, TOP + y * CELL, '#ffffff', 2, 30, 4);
}

/** Moves one drop and lets the block it arrives in do its work. */
function moveDrop(k, x, y, moved) {
  let salt = S.water[k];
  const dir = S.dir[k];
  const col = Math.floor(x / 3);
  const row = Math.floor(y / 3);
  const t = blockAt(col, row);
  S.water[k] = 0;
  if (t === 'd') { S.lost++; return; }
  if (t === 'p') { drink(potAt(col, row), salt); return; }
  if (t === 's' && salt === 1) { salt = 2; sound.tone(150, 0.05, 'square', 0.03); }
  if (t === '*') wake(col, row);
  if (t === 'I' && S.pipeEnd) {
    // Out of the other end of the pipe, if there is room there
    const ex = S.pipeEnd.col * 3 + (x % 3);
    for (let ey = S.pipeEnd.row * 3 + 2; ey >= S.pipeEnd.row * 3; ey--) {
      if (free(ex, ey)) { x = ex; y = ey; break; }
    }
  }
  const to = y * WC + x;
  S.water[to] = salt;
  S.dir[to] = dir;
  moved[to] = 1;
}

function drink(pot, salt) {
  S.quiet = 0;
  if (salt === 2) { S.salted = true; return; }
  pot.got++;
  if (pot.got % 4 === 1) sound.tone(500 + pot.got * 18, 0.08, 'sine', 0.12);
  if (pot.got === S.level.need) {
    S.score += 100;
    burst(pot.col * BLOCK + 15, TOP + pot.row * BLOCK, '#ff8fab', 16, 140, 5);
    sound.tone(523, 0.3, 'triangle', 0.2, 784);
  }
}

function wake(col, row) {
  const seed = S.seeds.find((s) => s.col === col && s.row === row);
  if (!seed || seed.awake) return;
  seed.awake = true;
  S.score += 50;
  burst(col * BLOCK + 15, TOP + row * BLOCK + 15, '#b7f27a', 12, 120, 4);
  floatText('+50', col * BLOCK + 15, TOP + row * BLOCK, '#f4ffd8');
  sound.tone(880, 0.2, 'sine', 0.2, 1320);
}

const drunk = () => S.pots.reduce((sum, p) => sum + p.got, 0);
const inGround = () => S.water.reduce((sum, v) => sum + (v === 1 ? 1 : 0), 0);
const allWatered = () => S.pots.every((p) => p.got >= S.level.need);
const starsFor = (seeds, dug, par) => 1 + (seeds >= 3 ? 1 : 0) + (dug <= par ? 1 : 0);

function updateGame(dt) {
  S.time += dt;
  S.quiet += dt;
  S.flash = Math.max(0, S.flash - dt);
  holdKeys(dt);
  S.acc += dt;
  while (S.acc >= FLOW) { S.acc -= FLOW; flowStep(); }

  if (S.salted) { lose('Salty water reached your flower'); return; }
  if (allWatered()) {
    // A moment longer, so the last drops can still reach a seed
    S.done += dt;
    if (S.done >= 1.5) {
      const seeds = S.seeds.filter((s) => s.awake).length;
      S.score += 200 + Math.max(0, S.level.par - S.dug) * 10 + Math.min(100, inGround());
      endLevel({ stars: starsFor(seeds, S.dug, S.level.par), score: S.score, title: 'In bloom!', reason: `${seeds} of 3 seeds woke · ${S.dug} blocks dug` });
    }
  } else if (S.tick % 15 === 0 && drunk() + inGround() < S.need) {
    lose('Not enough water is left');
  }
}

const lose = (reason) => endLevel({ stars: 0, score: S.score, title: 'The garden is dry', reason });

/* ---------------------------------------------------------
   Digging
   --------------------------------------------------------- */
function dig(col, row) {
  if (game.state !== 'playing' || blockAt(col, row) !== '.') return false;
  S.ground[row * COLS + col] = ':';
  S.dug++;
  S.quiet = 0;
  burst(col * BLOCK + 15, TOP + row * BLOCK + 15, '#b9835a', 5, 70, 5);
  sound.noise(0.07, 0.18, 800);
  return true;
}

/** Digs from one block to another without leaving gaps: a finger can move fast. */
function digLine(a, b) {
  let { col, row } = a;
  dig(col, row);
  while (col !== b.col || row !== b.row) {
    // One side step at a time, so the channel is always joined edge to edge
    if (Math.abs(b.col - col) > Math.abs(b.row - row)) col += Math.sign(b.col - col);
    else row += Math.sign(b.row - row);
    dig(col, row);
  }
}

function onPointer(type, x, y) {
  const col = clamp(Math.floor(x / BLOCK), 0, COLS - 1);
  const row = Math.floor((y - TOP) / BLOCK);
  if (type === 'up') { S.finger = null; return; }
  if (type === 'move' && !S.finger) return;
  if (row < 0 || row >= ROWS) return;
  const at = { col, row };
  digLine(S.finger || at, at);
  S.finger = at;
  S.cursor = { col, row };
}

/* Keyboard: the arrows move the trowel, Space or Enter digs (hold it and steer) */
const STEPS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

function moveCursor(action) {
  const [dx, dy] = STEPS[action];
  S.cursor = { col: clamp(S.cursor.col + dx, 0, COLS - 1), row: clamp(S.cursor.row + dy, 0, ROWS - 1) };
  S.flash = 4;
  if (keys.fire) dig(S.cursor.col, S.cursor.row);
}

function onPress(action) {
  if (action === 'fire') { S.flash = 4; dig(S.cursor.col, S.cursor.row); }
  else { S.repeat = 0.25; moveCursor(action); }
}

function holdKeys(dt) {
  const action = Object.keys(STEPS).find((k) => keys[k]);
  if (!action) return;
  if ((S.repeat -= dt) <= 0) { S.repeat = 0.09; moveCursor(action); }
}

const onKey = () => false;

const hudValues = () => [
  ['Flowers', `${S.pots.filter((p) => p.got >= S.level.need).length}/${S.pots.length}`],
  ['Seeds', `${S.seeds.filter((s) => s.awake).length}/3`],
  ['Dug', `${S.dug}/${S.level.par}`],
  ['Score', S.score],
];

/* ---------------------------------------------------------
   Drawing: a slice through the garden, seen from the side
   --------------------------------------------------------- */
/** A steady number from 0 to 1 for a block, for pebbles and speckles. */
const grain = (col, row, n) => ((col * 73 + row * 151 + n * 37) % 97) / 97;

function drawGame(c, time) {
  c.fillStyle = '#9fd8e8';
  c.fillRect(0, 0, W, TOP + BLOCK);
  c.fillStyle = '#fff';
  for (const [x, y] of [[60, 18], [84, 14], [104, 20], [330, 30], [354, 24], [376, 32]]) { circle(c, x, y, 13); c.fill(); }
  c.fillStyle = '#ffd34e'; circle(c, 444, 24, 15); c.fill();
  c.fillStyle = '#3b2a22';
  c.fillRect(0, TOP + BLOCK, W, H - TOP - BLOCK);
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) drawBlock(c, col, row, time);
  c.fillStyle = '#6aa84f';
  for (let x = 0; x < W; x += 12) {
    if (blockAt(Math.floor(x / BLOCK), 1) === '.') { c.beginPath(); c.moveTo(x, TOP + BLOCK + 3); c.lineTo(x + 6, TOP + BLOCK - 8); c.lineTo(x + 12, TOP + BLOCK + 3); c.fill(); }
  }
  drawWater(c);
  for (const s of S.seeds) drawSeed(c, s);
  for (const p of S.pots) drawPot(c, p);
  if (S.flash > 0 && game.state === 'playing') {
    c.strokeStyle = '#fff'; c.lineWidth = 3;
    roundRect(c, S.cursor.col * BLOCK + 2, TOP + S.cursor.row * BLOCK + 2, BLOCK - 4, BLOCK - 4, 6); c.stroke();
  }
  // Water with nowhere left to go: remind the player that a fresh start is one key away
  if (S.quiet > 12 && game.state === 'playing') {
    c.fillStyle = 'rgba(0,0,0,.6)'; roundRect(c, W / 2 - 170, H - 38, 340, 28, 14); c.fill();
    c.fillStyle = '#fff'; c.font = '15px ' + INFO.font; c.textAlign = 'center';
    c.fillText('Stuck? Dig on, or press R (or pause) to restart', W / 2, H - 19);
  }
}

function drawBlock(c, col, row, time) {
  const t = blockAt(col, row);
  const x = col * BLOCK;
  const y = TOP + row * BLOCK;
  if (row === 0) return;
  if (t === '.') {
    c.fillStyle = (col + row) % 2 ? '#a8714a' : '#a06a45';
    c.fillRect(x, y, BLOCK, BLOCK);
    c.fillStyle = 'rgba(60,35,20,.45)';
    for (let n = 0; n < 3; n++) { circle(c, x + 4 + grain(col, row, n) * 22, y + 4 + grain(row, col, n + 3) * 22, 1.8); c.fill(); }
  } else if (t === '#') {
    c.fillStyle = '#6f7480';
    c.fillRect(x, y, BLOCK, BLOCK);
    c.fillStyle = '#8b919e'; roundRect(c, x + 3, y + 3, BLOCK - 8, BLOCK - 10, 8); c.fill();
  } else if (t === 'h') {
    c.fillStyle = '#5a1f1a'; c.fillRect(x, y, BLOCK, BLOCK);
    c.fillStyle = '#ff6b35';
    circle(c, x + 15, y + 15, 9 + (reduceMotion ? 0 : Math.sin(time * 4 + col) * 1.5)); c.fill();
    c.fillStyle = '#ffd166'; circle(c, x + 15, y + 15, 4); c.fill();
  } else if (t === 'd') {
    c.fillStyle = '#23272e'; c.fillRect(x, y, BLOCK, BLOCK);
    c.fillStyle = '#9aa3ad';
    for (let k = 3; k < BLOCK; k += 8) c.fillRect(x + k, y + 2, 3, BLOCK - 4);
    c.fillRect(x, y, BLOCK, 3);
  } else if (t === 's') {
    c.fillStyle = '#e9e4f0';
    for (let n = 0; n < 6; n++) c.fillRect(x + 2 + grain(col, row, n) * 24, y + 2 + grain(row, col, n + 5) * 24, 4, 4);
  } else if (t === 'I' || t === 'O') {
    c.strokeStyle = '#c8872f'; c.lineWidth = 5;
    circle(c, x + 15, y + 15, 14); c.stroke();
    c.fillStyle = '#fff3d6'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center';
    c.fillText(t === 'I' ? 'IN' : 'OUT', x + 15, y + 20);
  }
}

function drawWater(c) {
  for (const [value, color] of [[1, '#3aa0e8'], [2, '#b9a7d8']]) {
    c.fillStyle = color;
    c.beginPath();
    for (let k = 0; k < S.water.length; k++) {
      if (S.water[k] !== value) continue;
      const x = (k % WC) * CELL + CELL / 2;
      const y = TOP + Math.floor(k / WC) * CELL + CELL / 2;
      c.moveTo(x + 6.6, y);
      c.arc(x, y, 6.6, 0, Math.PI * 2);
    }
    c.fill();
  }
}

function drawSeed(c, s) {
  const x = s.col * BLOCK + 15;
  const y = TOP + s.row * BLOCK + 18;
  c.fillStyle = '#d9a441';
  c.beginPath(); c.ellipse(x, y, 7, 9, 0.4, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#fff1c1'; c.lineWidth = 1.5; c.stroke();
  if (s.awake) {
    c.strokeStyle = '#57a639'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x, y - 6); c.quadraticCurveTo(x - 2, y - 14, x + 2, y - 18); c.stroke();
    c.fillStyle = '#8fdc5a';
    for (const d of [-1, 1]) { c.beginPath(); c.ellipse(x + 2 + d * 6, y - 18, 6, 3, d * -0.5, 0, Math.PI * 2); c.fill(); }
  } else {
    c.fillStyle = '#fff'; c.font = 'bold 10px ' + INFO.font; c.textAlign = 'center'; c.fillText('z', x + 9, y - 8);
  }
}

/** A flower pot that stands up straighter and blooms as it drinks. */
function drawPot(c, p) {
  const x = p.col * BLOCK + 15;
  const y = TOP + p.row * BLOCK;
  const full = clamp(p.got / S.level.need, 0, 1);
  c.fillStyle = '#d2603a';
  c.beginPath(); c.moveTo(x - 14, y + 14); c.lineTo(x + 14, y + 14); c.lineTo(x + 9, y + 30); c.lineTo(x - 9, y + 30); c.fill();
  c.fillStyle = '#e8805a'; c.fillRect(x - 15, y + 11, 30, 5);
  const bend = (1 - full) * 10;
  c.strokeStyle = full >= 1 ? '#3f8f3a' : '#8a8a3f'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x, y + 12); c.quadraticCurveTo(x, y - 4, x + bend, y - 8 + bend); c.stroke();
  c.fillStyle = full >= 1 ? '#ff6f91' : '#b58a7a';
  for (let i = 0; i < 6; i++) { circle(c, x + bend + Math.cos(i * 1.047) * (3 + full * 5), y - 8 + bend + Math.sin(i * 1.047) * (3 + full * 5), 3 + full * 2); c.fill(); }
  c.fillStyle = '#ffd34e'; circle(c, x + bend, y - 8 + bend, 3.5); c.fill();
  // How much it still wants
  c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(x - 11, y + 20, 22, 5);
  c.fillStyle = '#7fd0ff'; c.fillRect(x - 11, y + 20, 22 * full, 5);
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
