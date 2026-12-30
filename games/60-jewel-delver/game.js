/* =========================================================
   60 · JEWEL DELVER: game.js
   Dig through caves, gather diamonds and mind the falling boulders.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the rules
             → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 600;
const INFO = { id: 'jewel-delver', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. Every picture is 12 squares wide and 15 deep.
     # – rock wall · B – old brickwork · . – soil · (space) – open tunnel
     o – boulder · * – diamond · P – you · E – way out
     k – key · d – locked gate · z – cave beetle
   need: diamonds that open the way out · par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Dig', text: 'Dig through the soil, gather diamonds, then find the glowing way out.', need: 4, par: 45, map: [
    '############',
    '#P.........#',
    '#..........#',
    '#...*......#',
    '#..........#',
    '#.......*..#',
    '#..BBBB....#',
    '#..........#',
    '#..*.......#',
    '#..........#',
    '#.......*..#',
    '#..........#',
    '#...*......#',
    '#.........E#',
    '############'] },
  { name: 'Loose Stones', text: 'Boulders fall when you dig under them. Never wait below a falling one.', need: 5, par: 60, map: [
    '############',
    '#P....o....#',
    '#..o..*..o.#',
    '#..*.......#',
    '#......o...#',
    '#.o....*...#',
    '#.*..BBB...#',
    '#..........#',
    '#...o...o..#',
    '#...*...*..#',
    '#..........#',
    '#..o..o....#',
    '#..*..*..o.#',
    '#.........E#',
    '############'] },
  { name: 'Shoulder to the Rock', text: 'Walk into a boulder from the side to push it, if there is room behind it.', need: 4, par: 70, map: [
    '############',
    '#P  o  .*..#',
    '#BBBBB ....#',
    '#..........#',
    '#..*..BBBBB#',
    '#.....B    #',
    '#BBBB.B o *#',
    '#.....BBBB.#',
    '#..o.......#',
    '#..*...o...#',
    '#BBBBBBBB..#',
    '#*  .......#',
    '#BBBBB.....#',
    '#.....*...E#',
    '############'] },
  { name: 'The Rockslide', text: 'Round things roll off each other. Look before you dig.', need: 7, par: 75, map: [
    '############',
    '#P...o.o...#',
    '#....o.*...#',
    '#.**.......#',
    '#BBBB...BBB#',
    '#..o.....o.#',
    '#..o..*..o.#',
    '#..*.....*.#',
    '#.....BB...#',
    '#.oo.......#',
    '#.**...o*o.#',
    '#......o.o.#',
    '#..BBB.....#',
    '#.*.......E#',
    '############'] },
  { name: 'The Locked Gate', text: 'A gate bars the deep vault. Its key lies somewhere in the upper tunnels.', need: 7, par: 80, map: [
    '############',
    '#P.....o...#',
    '#..*...*...#',
    '#......BBBB#',
    '#.o....B.k.#',
    '#.*....B...#',
    '#..........#',
    '#####d######',
    '#..........#',
    '#.o..*..o..#',
    '#.*.....*..#',
    '#.....o....#',
    '#..*..*..*.#',
    '#.........E#',
    '############'] },
  { name: 'Beetle Burrow', text: 'Cave beetles bite. Drop a boulder on one and it leaves a diamond behind.', need: 7, par: 90, map: [
    '############',
    '#P....o....#',
    '#..*.......#',
    '#......*...#',
    '#..BBBBBB..#',
    '#.....*....#',
    '#..........#',
    '#.   z    .#',
    '#..........#',
    '#..*....*..#',
    '#BBBB..BBBB#',
    '#..o....o..#',
    '#..*....*..#',
    '#....*....E#',
    '############'] },
  { name: 'Twin Shafts', text: 'Two narrow shafts, and a heavy roof over each.', need: 9, par: 95, map: [
    '############',
    '#..o.P..o..#',
    '#..*....*..#',
    '#BB..BB..BB#',
    '#.o..BB..o.#',
    '#.*..BB..*.#',
    '#.*..BB..*.#',
    '#....BB....#',
    '#BB..BB..BB#',
    '#.o......o.#',
    '#.*..oo..*.#',
    '#....**....#',
    '#BBB....BBB#',
    '#..*.....*E#',
    '############'] },
  { name: 'The Old Lock', text: 'Push, dig and unlock. The beetle guards the key.', need: 9, par: 120, map: [
    '############',
    '#P..o..*...#',
    '#..*.......#',
    '#BBBBBBB...#',
    '#k   z     #',
    '#.BBBBBBBB.#',
    '#..*..o..*.#',
    '#..........#',
    '#BBBBBBBBd##',
    '#*  .......#',
    '#BBBBBB..*.#',
    '#..o..*....#',
    '#..*..o..o.#',
    '#E....*..*.#',
    '############'] },
  { name: 'Beetle Galleries', text: 'Three galleries, three beetles, many diamonds.', need: 10, par: 130, map: [
    '############',
    '#P....o....#',
    '#.*..o*..*.#',
    '#..........#',
    '#.z       .#',
    '#.BBBBBBBB.#',
    '#..*.o..*..#',
    '#..........#',
    '#.       z.#',
    '#.BBBBBBBB.#',
    '#..o.*..o..#',
    '#..*.....*.#',
    '#.    z   .#',
    '#..*..*...E#',
    '############'] },
  { name: 'Heart of the Mountain', text: 'The last vault. Take your time, and take the diamonds.', need: 11, par: 180, map: [
    '############',
    '#P.o.o..*..#',
    '#..*.*..o..#',
    '#BBB...BBBB#',
    '#k..o.o...*#',
    '#.*..*..o..#',
    '#.     z  .#',
    '#####d######',
    '#..o...o...#',
    '#..*.*.*...#',
    '#BB..BB..BB#',
    '#.o..z   o.#',
    '#.*......*.#',
    '#..*.E..*..#',
    '############'] },
];
const EXTRA = null;
const starRules = (level) => [`Gather ${level.need} diamonds and reach the way out`, 'Take every diamond before you leave', `Finish in ${formatTime(level.par)} or faster`];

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
   The cave: pure rules, one step at a time
   --------------------------------------------------------- */
const COLS = 12;
const ROWS = 15;
const TICK = 0.15;                    // seconds between two steps of the cave
const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
const AROUND = ['up', 'right', 'down', 'left'];

function makeCave(level) {
  const cave = { grid: [], falling: new Set(), beetles: [], px: 1, py: 1, gems: 0, total: 0, keys: 0, need: level.need, ticks: 0, dead: '', out: false };
  level.map.forEach((line, y) => [...line].forEach((ch, x) => {
    if (ch === 'P') { cave.px = x; cave.py = y; ch = ' '; }
    if (ch === 'z') { cave.beetles.push({ x, y, dir: 1 }); ch = ' '; }
    if (ch === '*') cave.total++;
    cave.grid.push(ch);
  }));
  return cave;
}

const at = (x, y) => y * COLS + x;
const beetleAt = (cave, x, y) => cave.beetles.find((b) => b.x === x && b.y === y);
const isFree = (cave, x, y) => cave.grid[at(x, y)] === ' ' && !(cave.px === x && cave.py === y) && !beetleAt(cave, x, y);

/** The explorer tries one step. Returns what happened: '', 'dig', 'gem', 'key', 'push', 'gate', 'out' or 'walk'. */
function movePlayer(cave, dir) {
  const [dx, dy] = DIRS[dir];
  const x = cave.px + dx;
  const y = cave.py + dy;
  const i = at(x, y);
  const cell = cave.grid[i];
  let what = 'walk';
  if (cell === '#' || cell === 'B') return '';
  if (cell === 'E') {
    if (cave.gems < cave.need) return '';
    cave.out = true;
    what = 'out';
  } else if (cell === 'o') {
    if (dy || cave.falling.has(i) || !isFree(cave, x + dx, y)) return '';
    cave.grid[at(x + dx, y)] = 'o';
    cave.grid[i] = ' ';
    what = 'push';
  } else if (cell === 'd') {
    if (!cave.keys) return '';
    cave.keys--;
    what = 'gate';
  } else if (cell === '*') { cave.gems++; what = 'gem'; }
  else if (cell === 'k') { cave.keys++; what = 'key'; }
  else if (cell === '.') what = 'dig';
  cave.falling.delete(i);
  if (cell !== 'E') cave.grid[i] = ' ';
  cave.px = x;
  cave.py = y;
  return what;
}

/** Beetles keep their left side to the wall. */
function moveBeetles(cave) {
  for (const b of cave.beetles) {
    for (const turn of [3, 0, 1, 2]) {
      const d = (b.dir + turn) % 4;
      const [dx, dy] = DIRS[AROUND[d]];
      const x = b.x + dx;
      const y = b.y + dy;
      if (cave.grid[at(x, y)] !== ' ' || beetleAt(cave, x, y)) continue;
      b.x = x; b.y = y; b.dir = d;
      break;
    }
  }
}

/** Gravity: boulders and diamonds fall, and roll off other round things. Scans from the floor up. */
function fall(cave, events) {
  const done = new Set();
  for (let y = ROWS - 2; y > 0; y--) {
    for (let x = 1; x < COLS - 1; x++) {
      const i = at(x, y);
      const thing = cave.grid[i];
      if ((thing !== 'o' && thing !== '*') || done.has(i)) continue;
      const wasFalling = cave.falling.delete(i);
      const under = at(x, y + 1);
      let to = -1;
      if (isFree(cave, x, y + 1)) to = under;
      else if (wasFalling && cave.px === x && cave.py === y + 1) { cave.dead = 'A falling ' + (thing === 'o' ? 'boulder' : 'diamond') + ' hit you'; }
      else if (wasFalling && beetleAt(cave, x, y + 1)) {
        cave.beetles.splice(cave.beetles.indexOf(beetleAt(cave, x, y + 1)), 1);
        cave.grid[i] = ' ';
        cave.grid[under] = '*';
        done.add(under);
        events.push('squash');
        continue;
      } else if ('oB*'.includes(cave.grid[under])) {
        for (const s of [-1, 1]) {
          if (isFree(cave, x + s, y) && isFree(cave, x + s, y + 1)) { to = at(x + s, y); break; }
        }
      }
      if (to >= 0) {
        cave.grid[to] = thing;
        cave.grid[i] = ' ';
        cave.falling.add(to);
        done.add(to);
      } else if (wasFalling) events.push('thud');
    }
  }
}

const biting = (cave) => cave.beetles.some((b) => Math.abs(b.x - cave.px) + Math.abs(b.y - cave.py) === 0);

/** One step of the whole cave. dir: a direction or nothing. Returns the list of things that happened. */
function stepCave(cave, dir) {
  const events = [];
  if (cave.dead || cave.out) return events;
  cave.ticks++;
  if (dir) { const what = movePlayer(cave, dir); if (what) events.push(what); }
  if (cave.out) return events;
  if (biting(cave)) cave.dead = 'A cave beetle bit you';
  if (cave.ticks % 3 === 0) moveBeetles(cave);
  if (biting(cave)) cave.dead = 'A cave beetle bit you';
  if (!cave.dead) fall(cave, events);
  return events;
}

/* ---------------------------------------------------------
   Playing a level: keys and fingers become steps of the cave
   --------------------------------------------------------- */
const CELL = 40;
let S = null;

function setupLevel(level) {
  S = { level, cave: makeCave(level), time: 0, acc: 0, want: '', held: 0, drag: null, facing: 1, told: false };
}

/** The direction being held down right now, by key, button or finger. */
const heldDir = () => AROUND.find((d) => keys[d]) || (S.drag ? S.drag.dir : '');

function updateGame(dt) {
  const cave = S.cave;
  S.time += dt;
  S.acc += dt;
  S.held = heldDir() ? S.held + dt : 0;
  if (S.acc < TICK - 1e-9) return;
  S.acc = Math.max(0, S.acc - TICK);
  // A tap is one step. Holding starts walking after a short moment.
  const dir = S.want || (S.held > 0.2 ? heldDir() : '');
  S.want = '';
  if (dir === 'left') S.facing = -1;
  if (dir === 'right') S.facing = 1;
  for (const what of stepCave(cave, dir)) react(what);
  if (!S.told && cave.gems >= cave.need && !cave.out) {
    S.told = true;
    floatText('The way out is open!', W / 2, 60, '#ffe27a');
    [660, 880, 1175].forEach((f, i) => sound.tone(f, 0.18, 'sine', 0.18, 0, i * 0.09));
  }
  if (cave.dead) {
    sound.noise(0.4, 0.45, 600);
    burst(cave.px * CELL + 20, cave.py * CELL + 20, '#ff8a4c', 30, 220, 5);
    endLevel({ stars: 0, score: cave.gems * 100, title: 'Ouch!', reason: cave.dead });
  } else if (cave.out) {
    const stars = starsFor(cave.gems, cave.total, S.time, S.level.par);
    const score = 500 + cave.gems * 100 + Math.max(0, S.level.par - S.time) * 10;
    endLevel({ stars, score, title: 'Out into daylight!', reason: `${cave.gems} diamonds in ${formatTime(S.time)}` });
  }
}

const starsFor = (gems, total, time, par) => 1 + (gems >= total ? 1 : 0) + (time <= par ? 1 : 0);

function react(what) {
  const x = S.cave.px * CELL + 20;
  const y = S.cave.py * CELL + 20;
  if (what === 'dig') { sound.noise(0.07, 0.18, 900); burst(x, y, '#b98157', 4, 70, 3); }
  if (what === 'gem') { sound.tone(1047, 0.14, 'sine', 0.2, 1568); burst(x, y, '#7ef9ff', 10, 120, 3); }
  if (what === 'key' || what === 'gate') { sound.tone(520, 0.2, 'triangle', 0.2, 1040); burst(x, y, '#ffd166', 12, 110, 4); }
  if (what === 'push') sound.noise(0.12, 0.25, 350);
  if (what === 'thud') sound.tone(90, 0.1, 'sine', 0.3, 50);
  if (what === 'squash') { sound.noise(0.3, 0.35, 1400); sound.tone(784, 0.25, 'triangle', 0.2, 1568, 0.1); }
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  if (!DIRS[action]) return;
  S.want = action;
  S.held = 0;
}

/** Tap next to the explorer (or swipe) to walk that way. Keep holding to keep walking. */
function onPointer(type, x, y) {
  const toward = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));
  if (type === 'down') {
    const dx = x - (S.cave.px * CELL + 20);
    const dy = y - (S.cave.py * CELL + 20);
    S.drag = { x, y, dir: toward(dx, dy) };
    onPress(S.drag.dir);
  } else if (type === 'up') S.drag = null;
  else if (S.drag && Math.hypot(x - S.drag.x, y - S.drag.y) > 28) {
    const dir = toward(x - S.drag.x, y - S.drag.y);
    S.drag.x = x;
    S.drag.y = y;
    if (dir !== S.drag.dir) { S.drag.dir = dir; onPress(dir); }
  }
}

const hudValues = () => [['Gems', S.cave.gems + '/' + S.cave.need], ['All', S.cave.total], ['Time', formatTime(S.time)], ['Keys', S.cave.keys]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const speck = (x, y, n) => ((x * 73 + y * 151 + n * 37) % 31) / 31;   // the same dots every picture

function drawRock(c, x, y) {
  c.fillStyle = '#34505c'; c.fillRect(x, y, CELL, CELL);
  c.fillStyle = '#466a76'; roundRect(c, x + 2, y + 2, CELL - 5, CELL - 5, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x + 7, y + 5, CELL - 18, 3);
}

function drawBrick(c, x, y) {
  c.fillStyle = '#4a2a2c'; c.fillRect(x, y, CELL, CELL);
  c.fillStyle = '#9c5648';
  for (let r = 0; r < 4; r++) {
    const shift = r % 2 ? 10 : 0;
    for (let bx = -20 + shift; bx < CELL; bx += 20) {
      const left = Math.max(0, bx + 1);
      const right = Math.min(CELL, bx + 19);
      if (right > left) c.fillRect(x + left, y + r * 10 + 1, right - left, 8);
    }
  }
}

function drawSoil(c, x, y, gx, gy) {
  c.fillStyle = '#6b4632'; c.fillRect(x, y, CELL, CELL);
  for (let n = 0; n < 7; n++) {
    c.fillStyle = n % 2 ? '#8a5d3f' : '#4f3226';
    circle(c, x + 4 + speck(gx, gy, n) * 32, y + 4 + speck(gy, gx, n * 3 + 1) * 32, 1.5 + speck(gx, n, gy) * 2.5); c.fill();
  }
}

function drawBoulder(c, x, y) {
  c.fillStyle = '#8d97a5'; circle(c, x + 20, y + 20, 18.5); c.fill();
  c.fillStyle = '#b9c2cd'; circle(c, x + 15, y + 14, 8); c.fill();
  c.strokeStyle = '#59616f'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x + 24, y + 5); c.lineTo(x + 21, y + 17); c.lineTo(x + 30, y + 26); c.moveTo(x + 21, y + 17); c.lineTo(x + 12, y + 29); c.stroke();
}

function drawGem(c, x, y, time) {
  const cx = x + 20;
  const cy = y + 20;
  c.fillStyle = '#38d6e8';
  c.beginPath(); c.moveTo(cx - 14, cy - 5); c.lineTo(cx - 7, cy - 13); c.lineTo(cx + 7, cy - 13); c.lineTo(cx + 14, cy - 5); c.lineTo(cx, cy + 15); c.fill();
  c.fillStyle = '#b8fbff';
  c.beginPath(); c.moveTo(cx - 7, cy - 13); c.lineTo(cx + 7, cy - 13); c.lineTo(cx + 3, cy - 5); c.lineTo(cx - 3, cy - 5); c.fill();
  c.fillStyle = '#1aa9c4';
  c.beginPath(); c.moveTo(cx + 14, cy - 5); c.lineTo(cx + 3, cy - 5); c.lineTo(cx, cy + 15); c.fill();
  if (!reduceMotion && Math.sin(time * 3 + x * 0.13 + y * 0.07) > 0.9) {
    c.fillStyle = '#fff'; c.fillRect(cx - 9, cy - 12, 2, 10); c.fillRect(cx - 13, cy - 8, 10, 2);
  }
}

function drawExit(c, x, y, open, time) {
  c.fillStyle = '#2a1a14'; roundRect(c, x + 3, y + 2, 34, 38, 16); c.fill();
  if (open) {
    const glow = reduceMotion ? 0.85 : 0.7 + Math.sin(time * 5) * 0.3;
    c.globalAlpha = glow; c.fillStyle = '#ffe27a'; roundRect(c, x + 8, y + 7, 24, 33, 11); c.fill(); c.globalAlpha = 1;
  } else {
    c.fillStyle = '#7b5a3a'; roundRect(c, x + 8, y + 7, 24, 33, 11); c.fill();
    c.fillStyle = '#3a2718'; c.fillRect(x + 19, y + 8, 2, 32); circle(c, x + 26, y + 24, 2.5); c.fill();
  }
}

function drawKey(c, x, y) {
  c.strokeStyle = '#ffd166'; c.lineWidth = 4;
  circle(c, x + 13, y + 20, 7); c.stroke();
  c.beginPath(); c.moveTo(x + 20, y + 20); c.lineTo(x + 35, y + 20); c.moveTo(x + 29, y + 20); c.lineTo(x + 29, y + 28); c.moveTo(x + 34, y + 20); c.lineTo(x + 34, y + 26); c.stroke();
}

function drawGate(c, x, y) {
  c.fillStyle = '#b0892f';
  for (let i = 0; i < 4; i++) c.fillRect(x + 4 + i * 10, y, 4, CELL);
  c.fillRect(x, y + 8, CELL, 4); c.fillRect(x, y + 28, CELL, 4);
  c.fillStyle = '#ffd166'; circle(c, x + 20, y + 20, 6); c.fill();
  c.fillStyle = '#4a3510'; c.fillRect(x + 19, y + 18, 2, 6);
}

function drawBeetle(c, b, time) {
  const x = b.x * CELL + 20;
  const y = b.y * CELL + 20;
  const step = reduceMotion ? 0 : Math.sin(time * 14) * 3;
  c.strokeStyle = '#ffb4a2'; c.lineWidth = 2;
  for (const s of [-1, 1]) {
    c.beginPath();
    for (const k of [-8, 0, 8]) { c.moveTo(x + s * 8, y + k); c.lineTo(x + s * 18, y + k + (k ? step : -step)); }
    c.stroke();
  }
  c.fillStyle = '#d7263d'; circle(c, x, y + 2, 13); c.fill();
  c.fillStyle = '#3b0d18'; circle(c, x, y - 10, 7); c.fill();
  c.fillRect(x - 1, y - 8, 2, 22);
  c.fillStyle = '#fff'; circle(c, x - 3, y - 12, 2); c.fill(); circle(c, x + 3, y - 12, 2); c.fill();
}

function drawDelver(c, x, y, facing) {
  const cx = x + 20;
  c.fillStyle = '#3f7fc4'; roundRect(c, cx - 10, y + 22, 20, 14, 6); c.fill();        // overalls
  c.fillStyle = '#4a2d1f'; c.fillRect(cx - 11, y + 34, 9, 5); c.fillRect(cx + 2, y + 34, 9, 5);
  c.fillStyle = '#f2b98a'; circle(c, cx, y + 17, 10); c.fill();                        // face
  c.fillStyle = '#ff9f1c';                                                            // helmet
  c.beginPath(); c.arc(cx, y + 14, 13, Math.PI, 0); c.fill();
  c.fillRect(cx - 15, y + 13, 30, 3);
  c.fillStyle = '#fff6c2'; circle(c, cx + facing * 5, y + 7, 4); c.fill();
  c.fillStyle = '#2b1a12'; circle(c, cx + facing * 2 - 3, y + 19, 1.8); c.fill(); circle(c, cx + facing * 2 + 4, y + 19, 1.8); c.fill();
}

function drawGame(c, time) {
  const cave = S.cave;
  c.fillStyle = '#1c1210';
  c.fillRect(0, 0, W, H);
  for (let gy = 0; gy < ROWS; gy++) {
    for (let gx = 0; gx < COLS; gx++) {
      const cell = cave.grid[at(gx, gy)];
      const x = gx * CELL;
      const y = gy * CELL;
      if (cell === '#') drawRock(c, x, y);
      else if (cell === 'B') drawBrick(c, x, y);
      else if (cell === '.') drawSoil(c, x, y, gx, gy);
      else {
        c.fillStyle = '#271a17'; c.fillRect(x, y, CELL, CELL);
        if (cell === 'o') drawBoulder(c, x, y);
        else if (cell === '*') drawGem(c, x, y, time);
        else if (cell === 'E') drawExit(c, x, y, cave.gems >= cave.need, time);
        else if (cell === 'k') drawKey(c, x, y);
        else if (cell === 'd') drawGate(c, x, y);
      }
    }
  }
  for (const b of cave.beetles) drawBeetle(c, b, time);
  if (!cave.dead) drawDelver(c, cave.px * CELL, cave.py * CELL, S.facing);
  // Lantern light: the far corners are darker
  const lx = cave.px * CELL + 20;
  const ly = cave.py * CELL + 20;
  const light = c.createRadialGradient(lx, ly, 90, lx, ly, 560);
  light.addColorStop(0, 'rgba(0,0,0,0)');
  light.addColorStop(1, 'rgba(0,0,0,.45)');
  c.fillStyle = light;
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
