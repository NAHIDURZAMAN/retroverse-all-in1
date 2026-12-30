/* =========================================================
   51 · BOUNCY BURROW: game.js
   Bounce a rolled-up dormouse through tunnels full of golden
   rings and thorns. Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the ball and the
             tunnels → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 480;
const INFO = { id: 'bouncy-burrow', font: 'Verdana, "Noto Sans", "Segoe UI", sans-serif' };
const TILE = 40;

/* ---------------------------------------------------------
   Levels: 12 rows of tiles each (spaces are only for reading)
     # earth   S start   o ring   E door (opens with all rings)
     ^ thorns  v hanging thorns   M springy mushroom
     C checkpoint lantern   B crumbling clay   ~ water
     b beetle (walks to and fro)   . air
   par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Wake Up, Nib', text: 'Roll with the arrows, bounce with up. Collect every ring, then find the door.', par: 30, map: [
    '########## ########## ##########',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .....o.... .........#',
    '#......... ....###... .........#',
    '#.S....o.. .......... ..o....E.#',
    '########## ########## ##########'] },
  { name: 'Thorn Patch', text: 'Thorns pop a sleepy dormouse. Bounce over them!', par: 35, map: [
    '########## ########## ##########',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .o........ .o.......#',
    '#......... .......... .........#',
    '#.S....... ....C..... .....^^E.#',
    '######^^## ##^^^##### ##########'] },
  { name: 'The Steps', text: 'Climb two rows at a time. Lanterns remember where you were.', par: 40, map: [
    '########## ########## ##########',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... ......o... .........#',
    '#......... .......... .........#',
    '#......... ....###### .........#',
    '#......... .o........ .......o.#',
    '#......... ##........ .........#',
    '#.......o. .......... ....##...#',
    '#.S...##.. .......C.. .o.....E.#',
    '########## #####^^### ##########'] },
  { name: 'Mushroom Ring', text: 'Land on a mushroom to fly high.', par: 40, map: [
    '########## ########## ##########',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......o.. .......... ..o......#',
    '#......... .......... .........#',
    '#......### ####...... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... ....#....#',
    '#......... .......... ....#....#',
    '#.S.M..... .o..C...M. ....#..E.#',
    '########## ####^^#### ##########'] },
  { name: 'Beetle Row', text: 'Beetles march to and fro. Hop right over them.', par: 40, map: [
    '########## ########## ##########',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .......... .........#',
    '#......... .o........ .........#',
    '#......... ###....... .o.......#',
    '#......... .......... .........#',
    '#.S...b.o. .....C.b.. .....b.E.#',
    '########## ########## ##########'] },
  { name: 'Root Cellar', text: 'Roots with thorns hang low. Small bounces!', par: 45, map: [
    '########## ########## ########## ##########',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......### ####...... .......### ##.......#',
    '#......vvv vvvv...... .......vvv vv.......#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... o......... .......... .........#',
    '#.S....... ..o....C.. ..o....... .o.....E.#',
    '########## ########^^ ########## ##########'] },
  { name: 'Old Clay', text: 'Cracked clay crumbles soon after you touch it. Keep moving!', par: 45, map: [
    '########## ########## ########## ##########',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... ......o... .........#',
    '#......... .o...o.... .......... .........#',
    '#......... .......... ......BB.. .........#',
    '#.S....... .......... .C........ ...o...E.#',
    '########BB BBBBBBBB## ####^^^^## ##########'] },
  { name: 'Underground Lake', text: 'A curled dormouse floats. Bob up and bounce out.', par: 50, map: [
    '########## ########## ########## ##########',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .....o.... .......... .o.......#',
    '#......#~~ ~~~~~~~~~~ ~~#....... .........#',
    '#.S..#.#~~ ~~~~o~~~~~ ~~#.C..o.. ....b..E.#',
    '########## ########## ########## ##########'] },
  { name: 'Deep Shaft', text: 'Mushrooms, ledges and thorns. Look before you leap.', par: 60, map: [
    '########## ########## ########## ##########',
    '#......... .......... .......... .........#',
    '#......... .......... .......... .........#',
    '#......... .......... ..o....... .........#',
    '#......... ..o....... .......... .........#',
    '#......... .......... #####..... ......o..#',
    '#......... #####..... .......... .........#',
    '#......... .......... .......... .....####.',
    '#......... .......... .......##. .........#',
    '#.....##.. .......... .......... ..##.....#',
    '#.S.....o. .M..C..... M...C..... .......E.#',
    '########## ##^^####^^ #####^^^## ####^^####'] },
  { name: 'Home at Last', text: 'The long tunnel home. Everything you have learned!', par: 80, map: [
    '########## ########## ########## ########## ##########',
    '#......... .......... .......... .......... .........#',
    '#......... .......... .......... .......... .........#',
    '#......... .......... .......... .......... .........#',
    '#......... .......... ....o..... .......... .........#',
    '#......... .......... .......... .......... .........#',
    '#......... .......... ...####... .......... .........#',
    '#......... .......... .......... .......... .........#',
    '#......... .o........ .......... .......... ..o......#',
    '#......... ###....... .......... .......... .........#',
    '#.S....o.. .....C.b.. .M....C... ~~~~o~~~~. .C..b..E.#',
    '#####^^### ########## ^^######^^ ########## ##########'] },
];
const EXTRA = null;
const starRules = (level) => ['Collect every ring and reach the door', 'Never lose a life', `Finish in ${formatTime(level.par)} or faster`];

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
   The ball and the tunnels
   --------------------------------------------------------- */
const R = 13;
const GRAVITY = 1100;
const JUMP = 510;       // rises almost three rows
const SPRING = 800;     // rises seven rows
const ROLL = 210;
const LIVES = 5;
let S = null;

function setupLevel(level) {
  const map = level.map.map((row) => [...row.replace(/ /g, '')]);
  S = { level, map, cols: map[0].length, rows: map.length, rings: [], beetles: [], lamps: [], door: null, got: 0, lives: LIVES, lost: 0, time: 0, camera: 0, hint: 0, crumbling: new Map(), ball: null, spawn: null };
  map.forEach((row, r) => row.forEach((t, c) => {
    const x = c * TILE + TILE / 2, y = r * TILE + TILE / 2;
    if (t === 'S') S.spawn = { x, y: (r + 1) * TILE - R };
    else if (t === 'o') S.rings.push({ x, y, got: false });
    else if (t === 'b') S.beetles.push({ x, y: (r + 1) * TILE - 11, from: x, dir: 1 });
    else if (t === 'C') S.lamps.push({ x, y, lit: false });
    else if (t === 'E') S.door = { x, y };
    else return;
    row[c] = '.';
  }));
  respawn();
}

function respawn() {
  S.ball = { x: S.spawn.x, y: S.spawn.y, vx: 0, vy: 0, ground: true, spin: 0, squash: 0, wet: false };
  for (const [key, c] of S.crumbling) S.map[c.r][c.c] = 'B', S.crumbling.delete(key);
  S.camera = clamp(S.ball.x - W / 2, 0, S.cols * TILE - W);
}

const tileAt = (c, r) => (c < 0 || c >= S.cols || r < 0 ? '#' : r >= S.rows ? '.' : S.map[r][c]);
const solid = (t) => t === '#' || t === 'M' || t === 'B';

/** The first solid tile under a square of the ball's size at x, y. */
function blocked(x, y) {
  for (let r = Math.floor((y - R) / TILE); r <= Math.floor((y + R - 0.001) / TILE); r++) {
    for (let c = Math.floor((x - R) / TILE); c <= Math.floor((x + R - 0.001) / TILE); c++) {
      if (solid(tileAt(c, r))) return { c, r, t: tileAt(c, r) };
    }
  }
  return null;
}

function updateGame(dt) {
  S.time += dt;
  if (S.hint > 0) S.hint -= dt;
  moveBall(dt);
  for (const b of S.beetles) {
    const nx = b.x + b.dir * 55 * dt, ahead = Math.floor((nx + b.dir * 14) / TILE), row = Math.floor(b.y / TILE);
    if (solid(tileAt(ahead, row)) || !solid(tileAt(ahead, row + 1)) || Math.abs(nx - b.from) > 100) b.dir *= -1;
    else b.x = nx;
  }
  for (const [key, k] of S.crumbling) {
    k.t -= dt;
    if (k.t <= 0 && S.map[k.r][k.c] === 'B') {
      S.map[k.r][k.c] = '.';
      burst((k.c + 0.5) * TILE, (k.r + 0.5) * TILE, '#c98a52', 12, 100, 6);
      sound.noise(0.15, 0.25, 500);
      k.t = 4;                                     // the clay grows back after a while
    } else if (k.t <= 0) {
      const b = S.ball, x = k.c * TILE, y = k.r * TILE;
      if (b.x + R <= x || b.x - R >= x + TILE || b.y + R <= y || b.y - R >= y + TILE) { S.map[k.r][k.c] = 'B'; S.crumbling.delete(key); }
    }
  }
  touchThings();
  S.camera += (clamp(S.ball.x - W / 2, 0, S.cols * TILE - W) - S.camera) * Math.min(1, 8 * dt);
}

function moveBall(dt) {
  const b = S.ball;
  const push = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const jump = keys.up || keys.fire;
  if (push) b.vx = clamp(b.vx + push * 1300 * dt, -ROLL, ROLL);
  else b.vx -= clamp(b.vx, -900 * dt, 900 * dt);

  b.wet = tileAt(Math.floor(b.x / TILE), Math.floor(b.y / TILE)) === '~';
  if (b.wet) {
    b.vy -= 650 * dt;                              // a curled dormouse floats
    b.vy *= 1 - 3 * dt;
    b.ground = false;
    const surface = tileAt(Math.floor(b.x / TILE), Math.floor((b.y - R - 6) / TILE)) !== '~';
    if (jump && surface) { b.vy = -JUMP; sound.tone(300, 0.15, 'sine', 0.2, 600); }
    else if (jump) b.vy -= 400 * dt;
  } else {
    b.vy = Math.min(700, b.vy + GRAVITY * dt);
    if (jump && b.ground) { b.vy = -JUMP; b.ground = false; sound.tone(260, 0.12, 'sine', 0.2, 520); }
  }

  let nx = b.x + b.vx * dt;
  let hit = blocked(nx, b.y);
  if (hit) { nx = b.vx > 0 ? hit.c * TILE - R : (hit.c + 1) * TILE + R; b.vx *= -0.25; }
  b.x = nx;

  let ny = b.y + b.vy * dt;
  hit = blocked(b.x, ny);
  if (!hit) { b.ground = false; b.y = ny; }
  else if (b.vy < 0) { b.y = (hit.r + 1) * TILE + R; b.vy = 0; }
  else {
    b.y = hit.r * TILE - R;
    const speed = b.vy;
    // A mushroom under either edge of the ball springs it
    const spring = tileAt(Math.floor(b.x / TILE), hit.r) === 'M';
    for (const x of [b.x - R, b.x + R - 0.001]) {
      const c = Math.floor(x / TILE);
      if (tileAt(c, hit.r) === 'B' && !S.crumbling.has(c + ',' + hit.r)) S.crumbling.set(c + ',' + hit.r, { c, r: hit.r, t: 0.45 });
    }
    b.ground = false;
    if (spring) { b.vy = -SPRING; b.squash = 1; sound.tone(200, 0.35, 'triangle', 0.3, 900); }
    else if (jump) { b.vy = -JUMP; b.squash = 1; sound.tone(260, 0.12, 'sine', 0.2, 520); }
    else if (speed > 250) { b.vy = -speed * 0.35; b.squash = 0.7; sound.tone(180, 0.07, 'sine', 0.15); }
    else { b.vy = 0; b.ground = true; }
  }
  b.spin += b.vx * dt / R;
  if (b.squash > 0) b.squash = Math.max(0, b.squash - dt * 6);
}

/** Does the ball overlap the rectangle? */
function touches(x, y, w, h) {
  const b = S.ball;
  return Math.hypot(b.x - clamp(b.x, x, x + w), b.y - clamp(b.y, y, y + h)) < R - 2;
}

function touchThings() {
  const b = S.ball;
  for (let r = Math.floor((b.y - R) / TILE); r <= Math.floor((b.y + R) / TILE); r++) {
    for (let c = Math.floor((b.x - R) / TILE); c <= Math.floor((b.x + R) / TILE); c++) {
      const t = tileAt(c, r);
      if ((t === '^' && touches(c * TILE + 4, r * TILE + 22, TILE - 8, 18)) || (t === 'v' && touches(c * TILE + 4, r * TILE, TILE - 8, 18))) return die();
    }
  }
  if (b.y > S.rows * TILE + R) return die();
  if (S.beetles.some((k) => touches(k.x - 13, k.y - 8, 26, 19))) return die();
  for (const k of S.rings) {
    if (k.got || Math.hypot(k.x - b.x, k.y - b.y) > R + 13) continue;
    k.got = true;
    S.got++;
    burst(k.x, k.y, '#ffcf4d', 14, 150, 4);
    sound.tone(660 * 2 ** (S.got / 12), 0.2, 'triangle', 0.2);
    if (S.got === S.rings.length) { floatText('The door is open!', b.x, b.y - 30, '#b6e35a'); sound.tone(880, 0.4, 'sine', 0.2, 1320); }
  }
  for (const l of S.lamps) {
    if (l.lit || Math.abs(l.x - b.x) > 24 || Math.abs(l.y - b.y) > 45) continue;
    l.lit = true;
    S.spawn = { x: l.x, y: l.y + TILE / 2 - R };
    floatText('Checkpoint', l.x, l.y - 30, '#ffcf4d');
    sound.tone(523, 0.25, 'sine', 0.2, 784);
  }
  if (Math.abs(S.door.x - b.x) < 18 && Math.abs(S.door.y - b.y) < 26) {
    if (S.got === S.rings.length) {
      const stars = starsFor(S.lost, S.time, S.level.par);
      endLevel({ stars, score: 1000 + S.got * 200 + S.lives * 300 + Math.max(0, S.level.par - S.time) * 20, title: 'Snug and safe!', reason: `Through the door after ${formatTime(S.time)}` });
    } else if (S.hint <= 0) {
      S.hint = 2;
      floatText(`${S.rings.length - S.got} ring${S.rings.length - S.got > 1 ? 's' : ''} to go`, S.door.x - 30, S.door.y - 36, '#fff');
    }
  }
}

function die() {
  S.lives--;
  S.lost++;
  burst(S.ball.x, Math.min(S.ball.y, H - 8), '#d9a066', 24, 200, 6);
  sound.tone(400, 0.35, 'sawtooth', 0.15, 80);
  if (S.lives <= 0) endLevel({ stars: 0, score: S.got * 200, title: 'Time for a nap', reason: `Rings found: ${S.got} of ${S.rings.length}` });
  else respawn();
}

const starsFor = (lost, time, par) => 1 + (lost === 0 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
const onPress = () => {};
const onPointer = () => {};

const hudValues = () => [['Rings', S.got + '/' + S.rings.length], ['Time', formatTime(S.time)], ['Par', formatTime(S.level.par)], ['Lives', S.lives]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawTile(c, t, col, row, time) {
  const x = col * TILE, y = row * TILE;
  if (t === '#') {
    c.fillStyle = '#6a4428'; c.fillRect(x, y, TILE, TILE);
    c.fillStyle = '#7e5332';
    circle(c, x + 10 + (col * 13 + row * 7) % 14, y + 14, 5); c.fill();
    circle(c, x + 30 - (col * 5 + row * 11) % 9, y + 30, 3.5); c.fill();
    if (row > 0 && !solid(tileAt(col, row - 1))) {   // moss grows on top
      c.fillStyle = '#6f9b32'; c.fillRect(x, y, TILE, 7);
      for (let i = 4; i < TILE; i += 11) { circle(c, x + i, y + 7, 3); c.fill(); }
    }
  } else if (t === 'M') {
    c.fillStyle = '#f1dcc0'; c.fillRect(x + 12, y + 16, 16, 24);
    c.fillStyle = '#e4572e'; c.beginPath(); c.ellipse(x + 20, y + 18, 21, 18, 0, Math.PI, 0); c.fill();
    c.fillStyle = '#fff'; for (const [dx, dy] of [[11, 10], [23, 6], [31, 13]]) { circle(c, x + dx, y + dy, 3); c.fill(); }
  } else if (t === 'B') {
    c.fillStyle = '#c98a52'; roundRect(c, x + 1, y + 1, TILE - 2, TILE - 2, 6); c.fill();
    c.strokeStyle = '#70431f'; c.lineWidth = 2; c.beginPath();
    c.moveTo(x + 8, y + 1); c.lineTo(x + 18, y + 17); c.lineTo(x + 11, y + 30); c.moveTo(x + 18, y + 17); c.lineTo(x + 34, y + 24); c.lineTo(x + 30, y + 39); c.stroke();
  } else if (t === '^' || t === 'v') {
    c.fillStyle = '#e9e4d0'; c.strokeStyle = '#8b2f4a'; c.lineWidth = 2;
    const base = t === '^' ? y + TILE : y, tip = t === '^' ? y + 20 : y + 20;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x + i * 13.3, base); c.lineTo(x + i * 13.3 + 6.6, tip); c.lineTo(x + i * 13.3 + 13.3, base); c.fill(); c.stroke(); }
  } else if (t === '~') {
    c.fillStyle = 'rgba(70,170,210,.55)'; c.fillRect(x, y, TILE, TILE);
    if (tileAt(col, row - 1) !== '~') {
      c.fillStyle = '#c8f1ff';
      for (let i = 0; i < TILE; i += 4) c.fillRect(x + i, y + (reduceMotion ? 0 : Math.sin(time * 3 + (x + i) / 14) * 2), 4, 3);
    }
  }
}

function drawGame(c, time) {
  c.fillStyle = '#2b1a12';
  c.fillRect(0, 0, W, H);
  const cam = S.camera;
  // Far-away roots and glow worms move slower than the tunnel
  c.strokeStyle = '#40281a'; c.lineWidth = 9;
  for (let i = 0; i < 14; i++) { const x = i * 130 - cam * 0.4; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 50, 90, x - 40, 150, x + 25, 250 + (i % 3) * 50); c.stroke(); }
  c.fillStyle = '#e8ff9a';
  for (let i = 0; i < 34; i++) { c.globalAlpha = reduceMotion ? 0.4 : 0.25 + 0.25 * Math.sin(time * 2 + i * 2.4); circle(c, (i * 97) % 1200 - cam * 0.25, 60 + (i * 61) % 360, 2); c.fill(); }
  c.globalAlpha = 1;
  c.save();
  c.translate(-Math.round(cam), 0);
  const d = S.door, open = S.got === S.rings.length;
  c.fillStyle = '#8a5a2b'; circle(c, d.x, d.y - 4, 26); c.fill();
  c.fillStyle = open ? '#ffe9a0' : '#4f7a35'; circle(c, d.x, d.y - 4, 20); c.fill();
  c.fillStyle = open ? '#b6e35a' : '#ffcf4d'; circle(c, d.x + 10, d.y - 4, 3); c.fill();
  for (const l of S.lamps) {
    c.fillStyle = '#8a6a3f'; c.fillRect(l.x - 3, l.y - 8, 6, 28);
    if (l.lit) { c.fillStyle = 'rgba(255,207,77,.25)'; circle(c, l.x, l.y - 14, 24); c.fill(); }
    c.fillStyle = l.lit ? '#ffcf4d' : '#776655'; roundRect(c, l.x - 9, l.y - 24, 18, 20, 6); c.fill();
  }
  for (let r = 0; r < S.rows; r++) for (let col = Math.floor(cam / TILE); col <= Math.min(S.cols - 1, Math.floor((cam + W) / TILE) + 1); col++) if (S.map[r][col] !== '.') drawTile(c, S.map[r][col], col, r, time);
  for (const k of S.rings) {
    if (k.got) continue;
    const wide = reduceMotion ? 11 : 4 + 7 * Math.abs(Math.cos(time * 2.5 + k.x));
    c.strokeStyle = '#ffcf4d'; c.lineWidth = 5; c.beginPath(); c.ellipse(k.x, k.y, wide, 13, 0, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#fff6c9'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(k.x, k.y, wide, 13, 0, 3.4, 4.6); c.stroke();
  }
  for (const k of S.beetles) {
    c.fillStyle = '#201428'; c.beginPath(); c.ellipse(k.x, k.y + 2, 15, 11, 0, Math.PI, 0); c.fill(); c.fillRect(k.x - 15, k.y + 1, 30, 5);
    c.fillStyle = '#7b4bb0'; c.beginPath(); c.ellipse(k.x - 3, k.y - 2, 6, 4, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; circle(c, k.x + k.dir * 11, k.y - 2, 2.5); c.fill();
    c.strokeStyle = '#201428'; c.lineWidth = 2; for (const s of [-9, 0, 9]) { c.beginPath(); c.moveTo(k.x + s, k.y + 5); c.lineTo(k.x + s + (reduceMotion ? 0 : Math.sin(time * 12 + s) * 3), k.y + 11); c.stroke(); }
  }
  drawNib(c);
  c.restore();
}

/** Nib: a curled-up dormouse. The fur turns as it rolls; the face stays the right way up. */
function drawNib(c) {
  const b = S.ball;
  c.save();
  c.translate(b.x, b.y + b.squash * 3);
  c.scale(1 + b.squash * 0.18, 1 - b.squash * 0.18);
  c.fillStyle = '#e0a15e'; circle(c, 0, 0, R + 1); c.fill();
  c.save(); c.rotate(b.spin);
  c.strokeStyle = '#a5642e'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.arc(0, 0, 8, 0.3, 3.8); c.stroke();      // the tail wrapped round
  c.restore();
  const look = b.vx > 10 ? 2 : b.vx < -10 ? -2 : 0;
  c.fillStyle = '#e0a15e'; circle(c, -8, -11, 5); c.fill(); circle(c, 8, -11, 5); c.fill();
  c.fillStyle = '#f7c7b5'; circle(c, -8, -11, 2.5); c.fill(); circle(c, 8, -11, 2.5); c.fill();
  c.fillStyle = '#1c0f08'; circle(c, look - 4, -3, 2.4); c.fill(); circle(c, look + 5, -3, 2.4); c.fill();
  c.fillStyle = '#d9607a'; circle(c, look + 0.5, 2, 2); c.fill();
  c.restore();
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
