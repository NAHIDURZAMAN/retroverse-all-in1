/* =========================================================
   131 · PENGUIN PUSH: game.js
   Shove blocks of ice across the floe to flatten the snow
   crabs, or wall them in until they give up.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 levels → 2 helpers and sound → 3 the floe
             → 4 penguin, crabs and ice → 5 drawing
             → 6 shared shell (saving, screens, input, loop)
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'penguin-push', font: '"Verdana", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Levels: 11 columns × 13 rows
     . snow · I ice block · X rock · P your start
     s crab · f quick crab · c chipper (breaks ice)
   speed: crabs (tiles/s) · wits: how often they head for you · par: seconds
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Shove', text: 'Face an ice block and press Space. It slides until it hits something.', speed: 1.3, wits: 0.3, par: 35, map: [
    '...........', '.I.I.I.I.I.', '...........', '.I..s....I.', '...........', '.I.I.I.I.I.', '.....P.....', '.I.I.I.I.I.', '...........', '.I....s..I.', '...........', '.I.I.I.I.I.', '...........'] },
  { name: 'Slippery Rows', text: 'A block with something behind it shatters instead of sliding.', speed: 1.5, wits: 0.4, par: 45, map: [
    's.........s', '.III.I.III.', '...........', '.I.I.I.I.I.', '.I.......I.', '...II.II...', '.....P.....', '...II.II...', '.I.......I.', '.I.I.I.I.I.', '...........', '.III.I.III.', '.....s.....'] },
  { name: 'Rocky Shore', text: 'Rocks never move. Use them as back stops.', speed: 1.7, wits: 0.45, par: 45, map: [
    's....I....s', '.X.I...I.X.', '..I..I..I..', '.I..XIX..I.', '..I.....I..', 'X..I.I.I..X', '.I...P...I.', 'X..I.I.I..X', '..I.....I..', '.I..XIX..I.', '..I..I..I..', '.X.I...I.X.', 's....I....s'] },
  { name: 'Quick Claws', text: 'The pink crab is fast. Keep a block between you.', speed: 1.8, wits: 0.5, par: 50, map: [
    's.........f', '.I.II.II.I.', '.I.......I.', '...I.I.I...', 'II.......II', '...I.X.I...', '.I...P...I.', '...I.X.I...', 'II.......II', '...I.I.I...', '.I.......I.', '.I.II.II.I.', 's.........s'] },
  { name: 'The Chipper', text: 'The golden crab breaks ice. Walls will not hold it for long.', speed: 1.8, wits: 0.55, par: 55, map: [
    's....c....s', '.IIIIIIIII.', '...........', '.I.I.I.I.I.', '.I.I.I.I.I.', '...........', 'IIII.P.IIII', '...........', '.I.I.I.I.I.', '.I.I.I.I.I.', '...........', '.IIIIIIIII.', '.....s.....'] },
  { name: 'Narrow Channels', text: 'Long straight lanes. Line two crabs up for a big bonus.', speed: 1.9, wits: 0.55, par: 60, map: [
    's...s.s...s', '.X.X.I.X.X.', '.I.I...I.I.', '.X.X.X.X.X.', '.I.......I.', '.X.XI.IX.X.', '.....P.....', '.X.XI.IX.X.', '.I.......I.', '.X.X.X.X.X.', '.I.I...I.I.', '.X.X.I.X.X.', '.....s.....'] },
  { name: 'Ice Garden', text: 'So much ice. Break a path when you need one.', speed: 2.0, wits: 0.55, par: 70, map: [
    's..I.I.I..f', '.II.....II.', '.I.II.II.I.', 'I..I...I..I', '..II.I.II..', 'I....I....I', '.II..P..II.', 'I....I....I', '..II.I.II..', 'I..I...I..I', '.I.II.II.I.', '.II.....II.', 'f..I.s.I..s'] },
  { name: 'Open Water', text: 'Little ice and nowhere to hide. Make each block count.', speed: 2.0, wits: 0.55, par: 60, map: [
    's....f....s', '...........', '..I..I..I..', '...........', '....I.I....', '.I.......I.', '...I.P.I...', '.I.......I.', '....I.I....', '...........', '..I..I..I..', '...........', 's....s....f'] },
  { name: 'Claw Council', text: 'Two chippers lead the pack.', speed: 2.1, wits: 0.6, par: 70, map: [
    'c.........c', '.I.III.I.I.', '.I.....I.I.', '...I.X...I.', '.III.X.III.', '...........', 'I.I..P..I.I', '...........', '.III.X.III.', '.I...X.I...', '.I.I.....I.', '.I.I.III.I.', 's....f....s'] },
  { name: 'The Long Winter', text: 'Every crab on the floe wants a word with you.', speed: 2.2, wits: 0.6, par: 70, map: [
    's..f.c.f..s', '.IX.I.I.XI.', '.I..I.I..I.', '...I...I...', 'XII.III.IIX', '...........', '.I.I.P.I.I.', '...........', 'XII.III.IIX', '...I...I...', '.I..I.I..I.', '.IX.I.I.XI.', 's..c.s.f..s'] },
];
const EXTRA = null;
const starRules = (level) => ['Get rid of every crab', 'Never lose a life', `Finish in ${formatTime(level.par)} or faster`];

/* ---------------------------------------------------------
   2. Helpers and sound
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
   3. The floe
   --------------------------------------------------------- */
const COLS = 11;
const ROWS = 13;
const TILE = 42;
const LEFT = (W - COLS * TILE) / 2;
const TOP = 96;
const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const WADDLE = 4.4;               // penguin, tiles per second
const SLIDE = 11;                 // ice blocks
const CHIP = 1.4;                 // seconds a chipper needs for one block
const GIVE_UP = 1.5;              // seconds walled in before a crab gives up
let S = null;

const inside = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
const cellAt = (c, r) => (inside(c, r) ? S.grid[r][c] : 'X');
const free = (c, r) => cellAt(c, r) === '.';
const walker = (c, r, speed) => ({ c, r, tc: c, tr: r, t: 0, moving: false, speed, x: c, y: r });
const px = (c) => LEFT + c * TILE + TILE / 2;
const py = (r) => TOP + r * TILE + TILE / 2;

function setupLevel(level) {
  S = {
    level, grid: [], foes: [], slides: [], growing: null, lives: 3, lost: 0, score: 0, time: 0, safe: 1.5,
    face: 'down', want: null, queued: null, touchDir: null, start: null, hero: null,
  };
  const speeds = { s: 1, f: 1.55, c: 0.85 };
  level.map.forEach((line, r) => {
    S.grid.push([...line].map((ch, c) => {
      if (ch === 'P') S.start = [c, r];
      if (speeds[ch]) S.foes.push({ ...walker(c, r, level.speed * speeds[ch]), type: ch, home: [c, r], dead: false, last: null, stuck: 0, chip: 0, target: null });
      return ch === 'I' || ch === 'X' ? ch : '.';
    }));
  });
  S.hero = walker(...S.start, WADDLE);
}

/* ---------------------------------------------------------
   4. Penguin, crabs and ice
   --------------------------------------------------------- */
function step(w, dt) {
  if (!w.moving) return;
  w.t += w.speed * dt;
  if (w.t >= 1) { w.c = w.tc; w.r = w.tr; w.t = 0; w.moving = false; }
  w.x = lerp(w.c, w.tc, w.t);
  w.y = lerp(w.r, w.tr, w.t);
}

function goTo(w, c, r) { w.tc = c; w.tr = r; w.t = 0; w.moving = true; }

function wantedDir() {
  if (S.want && keys[S.want]) return S.want;
  return Object.keys(DIRS).find((d) => keys[d]) || S.touchDir || S.queued;
}

function moveHero(dt) {
  const h = S.hero;
  if (h.moving) {
    const d = wantedDir();
    if (d && h.tc - h.c === -DIRS[d][0] && h.tr - h.r === -DIRS[d][1] && free(h.c, h.r)) {
      [h.c, h.tc, h.r, h.tr] = [h.tc, h.c, h.tr, h.r];
      h.t = 1 - h.t;
      S.face = d;
    }
    step(h, dt);
    if (h.moving) return;
  }
  const d = wantedDir();
  if (!d) return;
  S.queued = null;
  S.face = d;
  const c = h.c + DIRS[d][0];
  const r = h.r + DIRS[d][1];
  if (free(c, r)) goTo(h, c, r);
}

/** Shoves the block the penguin is facing: it slides, or shatters if something is behind it. */
function shove() {
  const h = S.hero;
  const [dc, dr] = DIRS[S.face];
  const c = (h.moving && h.t > 0.5 ? h.tc : h.c) + dc;
  const r = (h.moving && h.t > 0.5 ? h.tr : h.r) + dr;
  if (cellAt(c, r) !== 'I') { sound.tone(170, 0.07, 'square', 0.07); return; }
  S.grid[r][c] = '.';
  if (free(c + dc, r + dr) && !S.slides.some((b) => Math.round(b.x) === c + dc && Math.round(b.y) === r + dr)) {
    S.slides.push({ x: c, y: r, dc, dr, hits: 0 });
    sound.noise(0.25, 0.2, 1800);
  } else {
    shatter(c, r);
  }
}

function shatter(c, r) {
  S.grid[r][c] = '.';
  burst(px(c), py(r), '#bdeeff', 14, 140, 5);
  sound.noise(0.15, 0.3, 3000);
}

function moveSlide(b, dt) {
  const along = b.x * b.dc + b.y * b.dr;           // grows as the block moves
  const next = Math.floor(along + 1e-6) + 1;
  const go = Math.min(SLIDE * dt, next - along);
  b.x += b.dc * go;
  b.y += b.dr * go;
  for (const f of S.foes) {
    if (!f.dead && Math.abs(f.x - b.x) < 0.7 && Math.abs(f.y - b.y) < 0.7) {
      b.hits++;
      squash(f, 200 * b.hits);
    }
  }
  if (next - along - go > 1e-6) return;
  b.x = Math.round(b.x);
  b.y = Math.round(b.y);
  if (!free(b.x + b.dc, b.y + b.dr)) {
    S.grid[b.y][b.x] = 'I';
    S.slides.splice(S.slides.indexOf(b), 1);
    sound.tone(140, 0.15, 'triangle', 0.3, 60);
    checkWin();
  }
}

function squash(f, points) {
  f.dead = true;
  S.score += points;
  floatText('+' + points, px(f.x), py(f.y) - 8, '#1d5c8a');
  burst(px(f.x), py(f.y), '#ff6b4a', 16, 160, 5);
  sound.tone(330, 0.18, 'sawtooth', 0.12, 90);
}

function checkWin() {
  if (game.state !== 'playing' || S.foes.some((f) => !f.dead)) return;
  S.score += S.lives * 200 + Math.max(0, Math.round(S.level.par - S.time)) * 10;
  endLevel({ stars: starsFor(S.lost, S.time, S.level.par), score: S.score, title: 'The floe is yours!', reason: `All clear in ${formatTime(S.time)}` });
}

/** Where a crab goes next: usually towards the penguin. Chippers count ice as a slow way through. */
function chooseStep(f) {
  const chipper = f.type === 'c';
  const open = (c, r) => free(c, r) || (chipper && cellAt(c, r) === 'I');
  const options = Object.values(DIRS).map(([dc, dr]) => [f.c + dc, f.r + dr]).filter(([c, r]) => open(c, r));
  if (!options.length) return null;
  if (random() < S.level.wits) {
    const goal = S.hero.moving ? [S.hero.tc, S.hero.tr] : [S.hero.c, S.hero.r];
    const seen = new Set([f.c + ',' + f.r]);
    let edge = options.map((o) => ({ at: o, first: o }));
    edge.forEach((e) => seen.add(e.at + ''));
    while (edge.length) {
      const next = [];
      for (const e of edge) {
        if (e.at[0] === goal[0] && e.at[1] === goal[1]) return e.first;
        for (const [dc, dr] of Object.values(DIRS)) {
          const c = e.at[0] + dc;
          const r = e.at[1] + dr;
          if (!seen.has(c + ',' + r) && open(c, r)) { seen.add(c + ',' + r); next.push({ at: [c, r], first: e.first }); }
        }
      }
      edge = next;
    }
  }
  const ahead = options.filter(([c, r]) => !(f.last && c === f.last[0] && r === f.last[1]));
  return pick(ahead.length ? ahead : options);
}

function moveFoe(f, dt) {
  if (f.dead || S.safe > 0) return;
  if (f.target) {                                   // a chipper at work
    const [c, r] = f.target;
    if (cellAt(c, r) !== 'I') f.target = null;
    else if ((f.chip -= dt) <= 0) { shatter(c, r); f.target = null; }
    return;
  }
  if (!f.moving) {
    const to = chooseStep(f);
    if (!to) {                                      // walled in on every side
      if ((f.stuck += dt) >= GIVE_UP) { squash(f, 300); checkWin(); }
      return;
    }
    f.stuck = 0;
    if (cellAt(...to) === 'I') { f.target = to; f.chip = CHIP; return; }
    f.last = [f.c, f.r];
    goTo(f, ...to);
  }
  // A block that arrived in the way sends the crab back
  if (!free(f.tc, f.tr)) { [f.c, f.tc, f.r, f.tr] = [f.tc, f.c, f.tr, f.r]; f.t = 1 - f.t; }
  step(f, dt);
}

/** When ice runs short, new blocks freeze out of the snow, so a level can always be finished. */
function growIce(dt) {
  if (S.growing) {
    const g = S.growing;
    if ((g.wait -= dt) > 0) return;
    const near = (w) => Math.abs(w.x - g.c) < 1 && Math.abs(w.y - g.r) < 1;
    if (free(g.c, g.r) && !near(S.hero) && !S.foes.some((f) => !f.dead && near(f))) S.grid[g.r][g.c] = 'I';
    S.growing = null;
    return;
  }
  if (S.grid.flat().filter((v) => v === 'I').length >= 8) return;
  const spots = [];
  for (let r = 1; r < ROWS - 1; r++) {
    for (let c = 1; c < COLS - 1; c++) {
      if (free(c, r) && Math.abs(c - S.hero.x) + Math.abs(r - S.hero.y) > 2) spots.push([c, r]);
    }
  }
  if (spots.length) { const [c, r] = pick(spots); S.growing = { c, r, wait: 2 }; }
}

function loseLife() {
  if (game.state !== 'playing' || S.safe > 0) return;
  S.lives--;
  S.lost++;
  sound.tone(400, 0.5, 'triangle', 0.25, 90);
  burst(px(S.hero.x), py(S.hero.y), '#33425c', 20, 170, 4);
  if (S.lives <= 0) { endLevel({ stars: 0, score: S.score, title: 'Pinched!', reason: `Crabs left: ${S.foes.filter((f) => !f.dead).length}` }); return; }
  floatText('Pinched!', W / 2, TOP - 14, '#c2361f');
  S.safe = 2;
  S.hero = walker(...S.start, WADDLE);
  if (!free(...S.start)) shatter(...S.start);
  S.queued = S.touchDir = null;
  for (const f of S.foes) {
    if (f.dead) continue;
    if (!free(...f.home)) shatter(...f.home);
    Object.assign(f, walker(...f.home, f.speed), { last: null, target: null, stuck: 0 });
  }
}

function updateGame(dt) {
  S.time += dt;
  S.safe = Math.max(0, S.safe - dt);
  moveHero(dt);
  for (const b of [...S.slides]) moveSlide(b, dt);
  checkWin();
  if (game.state !== 'playing') return;
  for (const f of S.foes) {
    moveFoe(f, dt);
    if (!f.dead && S.safe <= 0 && Math.hypot(f.x - S.hero.x, f.y - S.hero.y) < 0.6) loseLife();
    if (game.state !== 'playing') return;
  }
  growIce(dt);
}

const starsFor = (lost, time, par) => 1 + (lost === 0 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  if (action === 'fire') { shove(); return; }
  S.want = S.queued = action;
}
function onPointer(type, x, y) {
  if (type === 'up') { S.touchDir = null; return; }
  if (type === 'move' && !S.touchDir) return;
  const dx = (x - LEFT) / TILE - S.hero.x - 0.5;
  const dy = (y - TOP) / TILE - S.hero.y - 0.5;
  if (Math.abs(dx) < 0.4 && Math.abs(dy) < 0.4) { if (type === 'down') shove(); return; }
  const d = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  // Tapping the block next to you shoves it
  if (type === 'down' && !S.hero.moving && Math.abs(dx) + Math.abs(dy) < 1.5 && cellAt(S.hero.c + DIRS[d][0], S.hero.r + DIRS[d][1]) === 'I') { S.face = d; shove(); return; }
  S.touchDir = d;
  if (type === 'down') S.queued = d;
}

const hudValues = () => [['Crabs', S.foes.filter((f) => !f.dead).length], ['Time', formatTime(S.time)], ['Score', S.score], ['Lives', S.lives]];

/* ---------------------------------------------------------
   5. Drawing
   --------------------------------------------------------- */
function drawIce(c, x, y) {
  c.fillStyle = '#69c3e8'; roundRect(c, x + 2, y + 2, TILE - 4, TILE - 4, 7); c.fill();
  c.fillStyle = '#b7ecff'; roundRect(c, x + 5, y + 4, TILE - 10, TILE - 12, 5); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 10, y + 22); c.lineTo(x + 10, y + 10); c.lineTo(x + 22, y + 10); c.stroke();
}

function drawHero(c, time) {
  const h = S.hero;
  c.save();
  c.translate(px(h.x), py(h.y));
  if (S.safe > 0 && !reduceMotion && Math.floor(time * 8) % 2) c.globalAlpha = 0.4;
  if (h.moving && !reduceMotion) c.rotate(Math.sin(time * 16) * 0.12);
  const [dc, dr] = DIRS[S.face];
  c.fillStyle = '#ffa32b'; for (const s of [-8, 8]) { circle(c, s, 16, 5); c.fill(); }
  c.fillStyle = '#1f2a44'; c.beginPath(); c.ellipse(0, 0, 15, 18, 0, 0, Math.PI * 2); c.fill();
  if (S.face !== 'up') {
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(dc * 4, 4, 9, 12, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1f2a44'; for (const s of [-4, 4]) { circle(c, s + dc * 6, -7, 3); c.fill(); }
    c.fillStyle = '#fff'; for (const s of [-4, 4]) { circle(c, s + dc * 7, -8, 1); c.fill(); }
    c.fillStyle = '#ffa32b'; c.beginPath(); c.moveTo(dc * 8 - 5, -3); c.lineTo(dc * 8 + 5, -3); c.lineTo(dc * 12, 4 + dr * 2); c.fill();
  }
  c.fillStyle = '#e8414f'; c.fillRect(-13, 1 - (S.face === 'up' ? 6 : 0) + 4, 26, 4);   // scarf
  c.restore();
}

function drawFoe(c, f, time) {
  if (f.dead) return;
  const x = px(f.x);
  const y = py(f.y);
  const wig = reduceMotion ? 0 : Math.sin(time * 10 + f.home[0] + f.home[1]) * 3;
  const color = { s: '#ec5a3b', f: '#e5408f', c: '#e7a515' }[f.type];
  c.strokeStyle = color; c.lineWidth = 3; c.beginPath();
  for (const s of [-1, 1]) {
    for (const k of [2, 8]) { c.moveTo(x + s * 10, y + k); c.lineTo(x + s * 19, y + k + 6 + wig * s / 2); }
    c.moveTo(x + s * 10, y - 2); c.lineTo(x + s * 15, y - 11 + wig);
  }
  c.stroke();
  c.fillStyle = color;
  for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * 15, y - 13 + wig, f.type === 'c' ? 8 : 6, -1.2, 4.4); c.lineTo(x + s * 15, y - 13 + wig); c.fill(); }
  c.beginPath(); c.ellipse(x, y + 4, 15, 11, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; circle(c, x - 5, y - 6, 4.5); c.fill(); circle(c, x + 5, y - 6, 4.5); c.fill();
  c.fillStyle = '#2b0f0a'; circle(c, x - 5, y - 6, 2); c.fill(); circle(c, x + 5, y - 6, 2); c.fill();
  if (f.stuck > 0) { c.fillStyle = '#1d5c8a'; c.font = 'bold 16px ' + INFO.font; c.textAlign = 'center'; c.fillText('?', x, y - 16); }
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0d2147'); sky.addColorStop(0.2, '#2a6f97'); sky.addColorStop(1, '#0d3b5c');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.35;
  ['#5cf2c4', '#9d7bff', '#5cf2c4'].forEach((color, i) => {
    c.strokeStyle = color; c.lineWidth = 10; c.beginPath();
    for (let x = 0; x <= W; x += 20) c.lineTo(x, 24 + i * 18 + Math.sin(x / 70 + i * 2 + (reduceMotion ? 0 : time * 0.5)) * 10);
    c.stroke();
  });
  c.globalAlpha = 1;
  c.fillStyle = '#fff'; c.font = 'bold 26px ' + INFO.font; c.textAlign = 'center'; c.fillText('PENGUIN PUSH', W / 2, 56);
  c.fillStyle = '#cfe9f7'; roundRect(c, LEFT - 8, TOP - 8, COLS * TILE + 16, ROWS * TILE + 16, 14); c.fill();
  for (let r = 0; r < ROWS; r++) {
    for (let col = 0; col < COLS; col++) {
      const x = LEFT + col * TILE;
      const y = TOP + r * TILE;
      c.fillStyle = (col + r) % 2 ? '#eef8fd' : '#e3f2fa'; c.fillRect(x, y, TILE, TILE);
      if (S.grid[r][col] === 'I') drawIce(c, x, y);
      if (S.grid[r][col] === 'X') {
        c.fillStyle = '#5d6b7d'; c.beginPath(); c.moveTo(x + 3, y + 38); c.lineTo(x + 10, y + 10); c.lineTo(x + 24, y + 3); c.lineTo(x + 38, y + 18); c.lineTo(x + 39, y + 38); c.closePath(); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x + 10, y + 10); c.lineTo(x + 24, y + 3); c.lineTo(x + 32, y + 12); c.lineTo(x + 20, y + 15); c.closePath(); c.fill();
      }
    }
  }
  if (S.growing) { c.globalAlpha = 0.35; drawIce(c, LEFT + S.growing.c * TILE, TOP + S.growing.r * TILE); c.globalAlpha = 1; }
  S.slides.forEach((b) => drawIce(c, LEFT + b.x * TILE, TOP + b.y * TILE));
  S.foes.forEach((f) => drawFoe(c, f, time));
  drawHero(c, time);
}

/* ---------------------------------------------------------
   6. Shared shell. Saving: unlocked level, stars and best score per level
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
