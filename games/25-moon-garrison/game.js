/* =========================================================
   25 · MOON GARRISON: game.js
   A fixed shooter on an old green radar screen.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → pictures → helpers and sound → setting up
             → the march, shots and walls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 720;
const H = 660;
const INFO = { id: 'moon-garrison', font: '"Courier New", "DejaVu Sans Mono", monospace' };

/* ---------------------------------------------------------
   Levels. Every string is one row of invaders:
     a – crawler · b – shell (two hits) · c – spitter (aims at you) · d – splitter (breaks into two mites) · . – empty
   march: speed of the full block (px per second) · bombs: per second · walls: moon-rock walls
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Contact', text: 'Shoot every invader before the block reaches your cannon.', rows: ['aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa'], march: 22, bombs: 0.5, walls: 4 },
  { name: 'Hard Shells', text: 'The front row wears armour: two hits each.', rows: ['aaaaaaaa', 'aaaaaaaa', 'bbbbbbbb'], march: 24, bombs: 0.6, walls: 4 },
  { name: 'Spitters', text: 'The top row aims straight at your cannon. Keep moving!', rows: ['cccccccc', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa'], march: 24, bombs: 0.7, walls: 4 },
  { name: 'Arrowhead', text: 'A tight wedge, already half-way down.', rows: ['aaaaaaaaa', '.aabbbaa.', '..abbba..', '...bbb...', '....b....'], march: 30, bombs: 0.75, walls: 4, start: 110 },
  { name: 'Splitting Up', text: 'Splitters break into two quick mites that fall towards you.', rows: ['cccccccc', 'dddddddd', 'aaaaaaaa', 'aaaaaaaa'], march: 26, bombs: 0.7, walls: 4 },
  { name: 'No Cover', text: 'The walls are gone. Only your feet can save you now.', rows: ['cccccccc', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa'], march: 28, bombs: 0.75, walls: 0 },
  { name: 'Double Time', text: 'This block marches much faster.', rows: ['aaaaaaaaa', 'bbbbbbbbb', 'aaaaaaaaa', 'aaaaaaaaa'], march: 46, bombs: 0.8, walls: 3 },
  { name: 'Iron Curtain', text: 'Armour in front, spitters behind.', rows: ['ccccccccc', 'ccccccccc', 'bbbbbbbbb', 'bbbbbbbbb'], march: 27, bombs: 0.85, walls: 4 },
  { name: 'Mite Storm', text: 'Splitters all the way through.', rows: ['ddddddddd', 'aaaaaaaaa', 'ddddddddd', 'bbbbbbbbb'], march: 28, bombs: 0.7, walls: 4 },
  { name: 'Last Garrison', text: 'Fifty invaders, everything they have. Hold the moon.', rows: ['cccccccccc', 'dddddddddd', 'bbbbbbbbbb', 'aaaaaaaaaa', 'aaaaaaaaaa'], march: 26, bombs: 0.85, walls: 4 },
];
const EXTRA = null;
const starRules = () => ['Clear every invader', 'Never lose a cannon', 'Hit with at least 60% of your shots'];

/* ---------------------------------------------------------
   Pictures: two frames each, drawn from text (# = lit pixel)
   --------------------------------------------------------- */
const PICTURES = {
  a: [['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'],
    ['..#.....#..', '#..#...#..#', '#.#######.#', '###.###.###', '###########', '.#########.', '..#.....#..', '.#.......#.']],
  b: [['...#####...', '.#########.', '###########', '##..###..##', '###########', '..###.###..', '.##..#..##.', '#.........#'],
    ['...#####...', '.#########.', '###########', '##..###..##', '###########', '...##.##...', '..##.#.##..', '##.......##']],
  c: [['....###....', '...#####...', '..#######..', '.##.###.##.', '.#########.', '...#.#.#...', '..#.....#..', '.#.......#.'],
    ['....###....', '...#####...', '..#######..', '.##.###.##.', '.#########.', '..#..#..#..', '.#..#.#..#.', '....#.#....']],
  d: [['.###...###.', '#####.#####', '##.##.##.##', '###########', '.####.####.', '..##...##..', '.#..#.#..#.', '#....#....#'],
    ['.###...###.', '#####.#####', '##.##.##.##', '###########', '.####.####.', '..##...##..', '..#.#.#.#..', '.#...#...#.']],
  mite: [['.#.#.', '#####', '#.#.#', '#####', '#...#'], ['.#.#.', '#####', '#.#.#', '#####', '.#.#.']],
  ufo: [['.....#####.....', '...#########...', '.##.##.##.##.#.', '###############', '..###..#..###..', '...#.......#...']],
  cannon: [['......#......', '.....###.....', '.....###.....', '.###########.', '#############', '#############', '#############']],
};
const POINTS = { a: 10, b: 25, c: 30, d: 20, mite: 15 };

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
   Setting up
   --------------------------------------------------------- */
const PIXEL = 3;                         // size of one picture pixel
const SPACE_X = 52;
const SPACE_Y = 42;
const CANNON_Y = 610;
const CANNON_SPEED = 290;
const WALL_Y = 510;
let S = null;

function setupLevel(level) {
  const cols = level.rows[0].length;
  const left = (W - (cols - 1) * SPACE_X) / 2;
  const invaders = [];
  level.rows.forEach((row, r) => [...row].forEach((type, i) => {
    if (type !== '.') invaders.push({ type, x: left + i * SPACE_X, y: (level.start || 80) + r * SPACE_Y, hp: type === 'b' ? 2 : 1, flash: 0 });
  }));
  S = {
    level, invaders, total: invaders.length, mites: [], shots: [], bombs: [], walls: buildWalls(level.walls),
    x: W / 2, dir: 1, step: 0, lives: 3, safe: 1, cool: 0, bomb: 1.5, ufo: null, ufoTime: 14, rapid: 0,
    fired: 0, hit: 0, score: 0, time: 0, target: null, dragging: false,
  };
}

/** Each wall is a set of little blocks, so shots eat holes in it. */
function buildWalls(count) {
  const shape = ['..########..', '.##########.', '############', '############', '############', '####....####', '###......###'];
  const blocks = [];
  for (let w = 0; w < count; w++) {
    const middle = W * (w + 0.5) / count;
    shape.forEach((row, r) => [...row].forEach((ch, i) => {
      if (ch === '#') blocks.push({ x: middle + (i - 6) * 7, y: WALL_Y + r * 7, on: true });
    }));
  }
  return blocks;
}

/* ---------------------------------------------------------
   The march. The fewer invaders are left, the faster they go.
   --------------------------------------------------------- */
function marchSpeed() {
  const left = S.invaders.length / S.total;
  return S.level.march * (1 + 2.6 * (1 - left) ** 1.6);
}

function march(dt) {
  const move = marchSpeed() * S.dir * dt;
  let edge = false;
  for (const v of S.invaders) {
    v.x += move;
    v.flash -= dt;
    if ((S.dir > 0 && v.x > W - 32) || (S.dir < 0 && v.x < 32)) edge = true;
  }
  if (edge) {
    S.dir = -S.dir;
    for (const v of S.invaders) v.y += 15;
  }
  const beat = Math.floor(S.step);
  S.step += dt * marchSpeed() / 22;
  if (Math.floor(S.step) !== beat) sound.tone([98, 87, 78, 73][Math.floor(S.step) % 4], 0.09, 'square', 0.1);
}

/** Only the lowest invader of a column can drop a bomb. Spitters can always fire, and they aim. */
function dropBomb() {
  const spitters = S.invaders.filter((v) => v.type === 'c');
  if (spitters.length && random() < 0.45) {
    const v = pick(spitters);
    const time = (CANNON_Y - v.y) / 230;
    S.bombs.push({ x: v.x, y: v.y + 14, vx: clamp((S.x - v.x) / time, -130, 130), vy: 230, aimed: true });
    return;
  }
  const lowest = S.invaders.filter((v) => !S.invaders.some((o) => o !== v && Math.abs(o.x - v.x) < 20 && o.y > v.y));
  if (lowest.length) {
    const v = pick(lowest);
    S.bombs.push({ x: v.x, y: v.y + 14, vx: 0, vy: 200, aimed: false });
  }
}

/* ---------------------------------------------------------
   Shots
   --------------------------------------------------------- */
function fire() {
  if (S.cool > 0 || S.shots.length >= (S.rapid > 0 ? 5 : 2)) return;
  S.cool = S.rapid > 0 ? 0.16 : 0.36;
  S.shots.push({ x: S.x, y: CANNON_Y - 14 });
  S.fired++;
  sound.tone(880, 0.12, 'square', 0.09, 220);
}

const near = (a, b, w, h) => Math.abs(a.x - b.x) < w && Math.abs(a.y - b.y) < h;

/** Did something hit a wall? It breaks the block it touches and a few around it. */
function hitWall(p, radius) {
  const block = S.walls.find((b) => b.on && p.x >= b.x - 2 && p.x <= b.x + 9 && p.y >= b.y - 4 && p.y <= b.y + 11);
  if (!block) return false;
  for (const b of S.walls) if (Math.hypot(b.x - block.x, b.y - block.y) < radius) b.on = false;
  burst(p.x, p.y, '#6fae49', 5, 70);
  return true;
}

function hitInvader(v, shot) {
  S.hit++;
  shot.dead = true;
  if (--v.hp > 0) {
    v.flash = 0.12;
    sound.tone(200, 0.08, 'square', 0.12);
    return;
  }
  v.dead = true;
  S.score += POINTS[v.type];
  burst(v.x, v.y, '#b9ff8a', 12);
  sound.noise(0.14, 0.25, 1600);
  if (v.type === 'd') for (const side of [-1, 1]) S.mites.push({ type: 'mite', x: v.x + side * 12, y: v.y, side, start: v.x, time: 0 });
}

function updateShots(dt) {
  for (const s of S.shots) {
    s.y -= 560 * dt;
    const target = S.invaders.find((v) => !v.dead && near(v, s, 18, 14)) || S.mites.find((m) => !m.dead && near(m, s, 12, 12));
    if (target) {
      if (target.type === 'mite') target.hp = 1;
      hitInvader(target, s);
    } else if (S.ufo && near(S.ufo, s, 26, 12)) {
      s.dead = true;
      S.hit++;
      S.score += 100;
      S.rapid = 7;
      floatText('+100 rapid fire!', clamp(S.ufo.x, 90, W - 90), S.ufo.y + 26, '#ffd866');
      burst(S.ufo.x, S.ufo.y, '#ffd866', 20);
      sound.tone(440, 0.4, 'square', 0.12, 1300);
      S.ufo = null;
    } else if (hitWall(s, 8)) {
      s.dead = true;
    }
  }
  S.shots = S.shots.filter((s) => !s.dead && s.y > 0);
  S.invaders = S.invaders.filter((v) => !v.dead);
  S.mites = S.mites.filter((m) => !m.dead && m.y < H + 20);
}

function updateDangers(dt) {
  S.bomb -= dt;
  if (S.bomb <= 0) {
    dropBomb();
    S.bomb = rand(0.6, 1.4) / S.level.bombs;
  }
  for (const b of S.bombs) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (hitWall(b, 12)) b.dead = true;
    if (S.shots.some((s) => !s.dead && near(s, b, 7, 12) && (s.dead = true))) { b.dead = true; S.hit++; S.score += 5; }
    if (!b.dead && near(b, { x: S.x, y: CANNON_Y }, 20, 13)) { b.dead = true; loseCannon(); }
  }
  for (const m of S.mites) {
    m.time += dt;
    m.y += 92 * dt;
    m.x = clamp(m.start + m.side * (14 + Math.sin(m.time * 2.2) * 34), 14, W - 14);
    if (near(m, { x: S.x, y: CANNON_Y }, 22, 12)) { m.dead = true; loseCannon(); }
  }
  S.bombs = S.bombs.filter((b) => !b.dead && b.y < H);
}

function loseCannon() {
  if (S.safe > 0 || game.state !== 'playing') return;
  S.lives--;
  burst(S.x, CANNON_Y, '#ffd866', 26, 220);
  sound.noise(0.5, 0.5, 600);
  if (S.lives <= 0) { fail('The garrison has fallen'); return; }
  S.safe = 2.2;
  S.bombs = [];
}

function fail(title) {
  endLevel({ stars: 0, score: S.score, title, reason: `${S.invaders.length} invaders left` });
}

const accuracy = () => (S.fired ? S.hit / S.fired : 0);
const starsFor = (lives, acc) => 1 + (lives === 3 ? 1 : 0) + (acc >= 0.6 ? 1 : 0);

function updateGame(dt) {
  S.time += dt;
  S.safe -= dt;
  S.cool -= dt;
  S.rapid -= dt;

  let want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (want) S.target = null;
  else if (S.target !== null && Math.abs(S.target - S.x) > 3) want = Math.sign(S.target - S.x);
  S.x = clamp(S.x + want * CANNON_SPEED * dt, 24, W - 24);
  if (keys.fire || S.dragging) fire();

  march(dt);
  S.ufoTime -= dt;
  if (!S.ufo && S.ufoTime <= 0) {
    const dir = random() < 0.5 ? 1 : -1;
    S.ufo = { x: dir > 0 ? -30 : W + 30, y: 36, dir };
    S.ufoTime = rand(14, 22);
  }
  if (S.ufo) {
    S.ufo.x += S.ufo.dir * 120 * dt;
    if (S.ufo.x < -40 || S.ufo.x > W + 40) S.ufo = null;
  }
  updateShots(dt);
  updateDangers(dt);
  if (game.state !== 'playing') return;

  // Invaders grind through the walls, and win when they reach the cannon
  for (const v of S.invaders) {
    if (v.y > WALL_Y - 14) for (const b of S.walls) if (b.on && Math.abs(b.x - v.x) < 18 && Math.abs(b.y - v.y) < 14) b.on = false;
    if (v.y > CANNON_Y - 26) { fail('They have landed'); return; }
  }
  if (S.invaders.length === 0 && S.mites.length === 0) {
    S.score += S.lives * 100 + Math.round(accuracy() * 200);
    endLevel({ stars: starsFor(S.lives, accuracy()), score: S.score, title: 'Sector clear', reason: `Accuracy ${Math.round(accuracy() * 100)}%` });
  }
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') fire(); }
function onPointer(type, x, y, kind) {
  if (type === 'down') S.dragging = true;
  if (type === 'up') { S.dragging = false; if (kind !== 'mouse') S.target = null; }
  if (S.dragging || kind === 'mouse') S.target = x;
}

const hudValues = () => [['Score', S.score], ['Left', S.invaders.length], ['Hits', Math.round(accuracy() * 100) + '%'], ['Cannons', '▲'.repeat(Math.max(0, S.lives))]];

/* ---------------------------------------------------------
   Drawing: everything is green light on dark glass
   --------------------------------------------------------- */
function drawPicture(c, rows, x, y, size, color) {
  c.fillStyle = color;
  const left = Math.round(x - rows[0].length * size / 2);
  const top = Math.round(y - rows.length * size / 2);
  rows.forEach((row, r) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '#') c.fillRect(left + i * size, top + r * size, size + 0.3, size + 0.3);
  });
}

function drawGame(c, time) {
  c.fillStyle = '#081006';
  c.fillRect(0, 0, W, H);
  // Radar rings and a sweeping beam
  c.strokeStyle = 'rgba(120,200,80,.1)';
  c.lineWidth = 1.5;
  for (let r = 110; r < 600; r += 110) { circle(c, W / 2, H / 2, r); c.stroke(); }
  c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
  if (!reduceMotion) {
    c.fillStyle = 'rgba(140,240,90,.035)';
    c.beginPath(); c.moveTo(W / 2, H / 2); c.arc(W / 2, H / 2, 520, time * 0.8, time * 0.8 + 0.5); c.fill();
  }

  const frameNo = Math.floor(S.step) % 2;
  const shade = { a: '#9cf062', b: '#e6ffd0', c: '#6fdc6a', d: '#c5f04e' };
  for (const v of S.invaders) {
    const color = v.flash > 0 ? '#ffffff' : v.type === 'b' && v.hp === 1 ? '#7fa765' : shade[v.type];
    drawPicture(c, PICTURES[v.type][frameNo], v.x, v.y, PIXEL, color);
  }
  for (const m of S.mites) drawPicture(c, PICTURES.mite[Math.floor(m.time * 8) % 2], m.x, m.y, PIXEL, '#ecff9a');
  if (S.ufo) drawPicture(c, PICTURES.ufo[0], S.ufo.x, S.ufo.y, PIXEL, '#ffd866');

  c.fillStyle = '#5f9c3c';
  for (const b of S.walls) if (b.on) c.fillRect(b.x, b.y, 7.3, 7.3);
  c.fillStyle = '#e6ffd0';
  for (const s of S.shots) c.fillRect(s.x - 1.5, s.y - 8, 3, 14);
  for (const b of S.bombs) {
    c.fillStyle = b.aimed ? '#ffd866' : '#b9ff8a';
    const zig = Math.floor(b.y / 10) % 2 ? 3 : -3;
    c.fillRect(b.x - 2 + zig, b.y - 9, 4, 6);
    c.fillRect(b.x - 2 - zig, b.y - 3, 4, 6);
    c.fillRect(b.x - 2 + zig, b.y + 3, 4, 6);
  }
  if (S.safe <= 0 || Math.floor(S.safe * 10) % 2 === 0) drawPicture(c, PICTURES.cannon[0], S.x, CANNON_Y, PIXEL, S.rapid > 0 ? '#ffd866' : '#b9ff8a');
  c.fillStyle = '#4f8a33';
  c.fillRect(0, CANNON_Y + 18, W, 3);
  for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(30 + i * 61, CANNON_Y + 34, 9 + (i * 7) % 11, Math.PI, 0); c.stroke(); }

  // Scan lines and dark corners of the glass
  c.fillStyle = 'rgba(0,0,0,.16)';
  for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1.5);
  const glass = c.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 520);
  glass.addColorStop(0, 'rgba(0,0,0,0)'); glass.addColorStop(1, 'rgba(0,0,0,.35)');
  c.fillStyle = glass;
  c.fillRect(0, 0, W, H);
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
