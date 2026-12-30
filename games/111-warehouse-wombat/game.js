/* =========================================================
   111 · WAREHOUSE WOMBAT: game.js
   Shove every crate onto a delivery mark. Crates can only be
   pushed, never pulled. Plain JavaScript and canvas.

   Sections: levels → helpers and sound → warehouse rules
             → playing → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 680;
const INFO = { id: 'warehouse-wombat', font: '"Trebuchet MS", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Levels
   # wall · . delivery mark · $ crate · * crate on a mark
   @ wombat · + wombat on a mark
   par: fewest possible steps (found by a computer search)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Shift', par: 5, text: 'Walk into a crate to push it. Put it on the yellow mark.',
    map: ['#######', '#     #', '#  .  #', '#     #', '# $   #', '# @   #', '#######'] },
  { name: 'Loading Bay', par: 20, text: 'One crate, one mark. Think about which side to push from.',
    map: ['#######', '#     #', '#     #', '# ##$##', '#.  @ #', '#######'] },
  { name: 'Around the Post', par: 33, text: 'Two crates now. Crates cannot be pulled, so keep them out of corners.',
    map: ['#######', '#     #', '#  #  #', '#   $@#', '# ..$##', '#    ##', '#######'] },
  { name: 'Morning Rush', par: 34, text: 'A post stands in the way. Undo (Z) as often as you like.',
    map: ['########', '##.. ###', '# #    #', '#      #', '#@$  $ #', '# ##   #', '########'] },
  { name: 'Tea Break', par: 57, text: 'Three crates for one little bay. Order matters.',
    map: ['########', '#   #  #', '# $ #  #', '## ..  #', '#  $.$ #', '# #@ ###', '########'] },
  { name: 'Crooked Aisles', par: 51, text: 'Three marks in a winding room. Leave yourself space to walk behind a crate.',
    map: ['########', '#  #   #', '#  # $ #', '#    $##', '# .  $@#', '##.  # #', '# .  ###', '########'] },
  { name: 'Cage Corner', par: 71, text: 'A tight room: a crate against the wrong wall stays there.',
    map: ['#########', '#  # # .#', '# ##   .#', '#    .  #', '##$@$  ##', '# $$#  .#', '#       #', '#########'] },
  { name: 'Long Way Round', par: 62, text: 'Some crates have to move away from their mark first.',
    map: ['#########', '#     . #', '#   #   #', '#  ##.###', '#   $$$ #', '#  #.@  #', '# ####  #', '#########'] },
  { name: 'Stocktake', par: 68, text: 'Four crates, narrow gaps. Plan before you push.',
    map: ['#########', '#   # ###', '# ##  # #', '# $   . #', '#.## $  #', '#.. $$# #', '#   @ # #', '#     # #', '#########'] },
  { name: 'The Big Delivery', par: 80, text: 'Five crates. The busiest day of the year.',
    map: ['#########', '#  ######', '# $..# ##', '# $$$   #', '# #@  . #', '#  $.  ##', '# #    .#', '#########'] },
];
const EXTRA = null;
for (const l of LEVELS) {
  l.three = Math.ceil(l.par * 1.2) + 2;
  l.two = Math.ceil(l.par * 1.8) + 4;
}
const starRules = (l) => ['Deliver every crate', `Use ${l.two} steps or fewer`, `Use ${l.three} steps or fewer (best possible: ${l.par})`];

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
   Warehouse rules. A room is a grid stored as one array, so
   the cell below `i` is `i + width`.
   --------------------------------------------------------- */
function parseRoom(map) {
  const width = map[0].length;
  const room = { width, height: map.length, wall: [], goals: [], boxes: [], player: 0 };
  map.join('').split('').forEach((ch, i) => {
    room.wall[i] = ch === '#';
    if (ch === '.' || ch === '*' || ch === '+') room.goals.push(i);
    if (ch === '$' || ch === '*') room.boxes.push(i);
    if (ch === '@' || ch === '+') room.player = i;
  });
  return room;
}

const offset = (dir, width) => ({ up: -width, down: width, left: -1, right: 1 })[dir];

/** What one step would do: null if blocked, else the new positions. */
function stepRoom(room, player, boxes, dir) {
  const d = offset(dir, room.width);
  const to = player + d;
  if (room.wall[to]) return null;
  const at = boxes.indexOf(to);
  if (at < 0) return { player: to, boxes, pushed: -1 };
  if (room.wall[to + d] || boxes.includes(to + d)) return null;
  const next = boxes.slice();
  next[at] = to + d;
  return { player: to, boxes: next, pushed: at };
}

const allDelivered = (room, boxes) => boxes.every((b) => room.goals.includes(b));

/** A crate in a corner can never move again. */
function cornered(room, cell) {
  if (room.goals.includes(cell)) return false;
  const w = room.width;
  return (room.wall[cell - 1] || room.wall[cell + 1]) && (room.wall[cell - w] || room.wall[cell + w]);
}

/** Shortest walk to a cell without pushing anything, as a list of directions. */
function walkPath(room, from, to, boxes) {
  if (room.wall[to] || boxes.includes(to)) return null;
  const seen = new Map([[from, null]]);
  const queue = [from];
  for (let k = 0; k < queue.length; k++) {
    if (queue[k] === to) {
      const path = [];
      for (let at = to; seen.get(at); at = seen.get(at)[0]) path.unshift(seen.get(at)[1]);
      return path;
    }
    for (const dir of ['up', 'down', 'left', 'right']) {
      const n = queue[k] + offset(dir, room.width);
      if (!room.wall[n] && !boxes.includes(n) && !seen.has(n)) { seen.set(n, [queue[k], dir]); queue.push(n); }
    }
  }
  return null;
}

function starsFor(steps, level) {
  if (steps <= level.three) return 3;
  return steps <= level.two ? 2 : 1;
}

/* ---------------------------------------------------------
   Playing. S holds everything about the shift being worked.
   --------------------------------------------------------- */
let S = null;
const STEP_TIME = 0.11;
const REPEAT_FIRST = 0.26;

function setupLevel(level) {
  const room = parseRoom(level.map);
  const size = Math.floor(Math.min(600 / room.width, 560 / room.height));
  S = {
    level, room, size, x: (W - size * room.width) / 2, y: 20 + (560 - size * room.height) / 2,
    player: room.player, boxes: room.boxes.slice(), history: [], steps: 0, pushes: 0,
    facing: 1, anim: null, queue: [], timer: 0, held: 0, solved: false,
    message: 'Push every crate onto a mark',
  };
}

function move(dir) {
  if (S.solved) return false;
  if (dir === 'left') S.facing = -1;
  if (dir === 'right') S.facing = 1;
  const next = stepRoom(S.room, S.player, S.boxes, dir);
  if (!next) { sound.noise(0.05, 0.12, 300); return false; }
  S.history.push({ player: S.player, boxes: S.boxes, pushed: next.pushed >= 0 });
  S.anim = reduceMotion ? null : { player: S.player, boxes: S.boxes, t: 0 };
  S.player = next.player;
  S.boxes = next.boxes;
  S.steps++;
  if (next.pushed >= 0) {
    S.pushes++;
    const cell = S.boxes[next.pushed];
    sound.noise(0.12, 0.25, 600);
    if (S.room.goals.includes(cell)) {
      const p = cellPosition(cell);
      burst(p.x, p.y, '#ffd23f', 14);
      sound.tone(660, 0.18, 'triangle', 0.2, 990);
      S.message = 'Delivered!';
    } else if (cornered(S.room, cell)) {
      sound.tone(160, 0.3, 'sawtooth', 0.12, 90);
      S.message = 'That crate is stuck in a corner. Undo (Z)';
    } else {
      S.message = 'Heave!';
    }
    if (allDelivered(S.room, S.boxes)) solve();
  } else {
    sound.tone(170, 0.04, 'triangle', 0.1);
  }
  return true;
}

function solve() {
  S.solved = true;
  S.queue.length = 0;
  S.message = 'All delivered!';
  endLevel({
    stars: starsFor(S.steps, S.level), score: Math.max(100, 3000 - S.steps * 10),
    title: 'All delivered!', reason: `${S.steps} steps, ${S.pushes} pushes`,
  });
}

function undo() {
  const last = S.history.pop();
  if (!last || S.solved) return false;
  S.player = last.player;
  S.boxes = last.boxes;
  S.steps--;
  if (last.pushed) S.pushes--;
  S.anim = null;
  S.queue.length = 0;
  S.message = 'Undone';
  sound.tone(440, 0.07, 'triangle', 0.14, 300);
  return true;
}

function updateGame(dt) {
  if (S.anim && (S.anim.t += dt) >= STEP_TIME) S.anim = null;
  // Walking to a tapped square
  if (S.queue.length) {
    S.timer -= dt;
    if (S.timer <= 0) { move(S.queue.shift()); S.timer = STEP_TIME; }
    return;
  }
  // Holding a direction keeps walking
  const dir = ['left', 'right', 'up', 'down'].find((d) => keys[d]);
  if (!dir) { S.held = 0; return; }
  S.held += dt;
  if (S.held >= REPEAT_FIRST) { S.held -= STEP_TIME + 0.03; move(dir); }
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'z' || key === 'u' || key === 'Backspace') { undo(); return true; }
  return false;
}

function onPress(action) {
  S.queue.length = 0;
  S.held = 0;
  if (action === 'undo') undo();
  else if (action !== 'fire') move(action);
}

const UNDO_BUTTON = { x: 480, y: 606, w: 140, h: 52 };

/** Tap a floor square to walk there, or a neighbouring crate to push it. */
function onPointer(type, x, y) {
  if (type !== 'down') return;
  const b = UNDO_BUTTON;
  if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { undo(); return; }
  const cx = Math.floor((x - S.x) / S.size);
  const cy = Math.floor((y - S.y) / S.size);
  if (cx < 0 || cy < 0 || cx >= S.room.width || cy >= S.room.height) return;
  const cell = cy * S.room.width + cx;
  S.queue.length = 0;
  const near = ['up', 'down', 'left', 'right'].find((d) => S.player + offset(d, S.room.width) === cell);
  if (near) { move(near); return; }
  const path = walkPath(S.room, S.player, cell, S.boxes);
  if (path) { S.queue = path; S.timer = 0; }
}

const delivered = () => S.boxes.filter((b) => S.room.goals.includes(b)).length;
const hudValues = () => [['Steps', S.steps], ['Crates', `${delivered()}/${S.boxes.length}`], ['3 ★', '≤ ' + S.level.three]];

/* ---------------------------------------------------------
   Drawing: a tin-shed warehouse in the bush
   --------------------------------------------------------- */
function cellPosition(i) {
  return { x: S.x + (i % S.room.width + 0.5) * S.size, y: S.y + (Math.floor(i / S.room.width) + 0.5) * S.size };
}

/** Only walls that touch the floor are drawn. */
function wallShows(i) {
  const { wall, width, height } = S.room;
  const x = i % width;
  const y = Math.floor(i / width);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (x + dx >= 0 && x + dx < width && y + dy >= 0 && y + dy < height && !wall[i + dy * width + dx]) return true;
    }
  }
  return false;
}

function drawCrate(c, x, y, s, home) {
  c.fillStyle = 'rgba(0,0,0,.3)';
  roundRect(c, x - s * 0.4, y - s * 0.34, s * 0.84, s * 0.82, 5); c.fill();
  c.fillStyle = home ? '#5fae5a' : '#d9913f';
  roundRect(c, x - s * 0.42, y - s * 0.42, s * 0.84, s * 0.84, 5); c.fill();
  c.strokeStyle = home ? '#2c6a35' : '#8a5320';
  c.lineWidth = s * 0.08;
  c.strokeRect(x - s * 0.32, y - s * 0.32, s * 0.64, s * 0.64);
  c.beginPath();
  if (home) { c.moveTo(x - s * 0.2, y); c.lineTo(x - s * 0.05, y + s * 0.16); c.lineTo(x + s * 0.23, y - s * 0.16); c.strokeStyle = '#fff'; }
  else { c.moveTo(x - s * 0.3, y + s * 0.3); c.lineTo(x + s * 0.3, y - s * 0.3); }
  c.stroke();
}

function drawWombat(c, x, y, s, facing, time) {
  const bob = reduceMotion ? 0 : Math.sin(time * 4) * s * 0.015;
  c.save();
  c.translate(x, y + bob);
  c.scale(facing, 1);
  const oval = (color, ex, ey, rx, ry) => { c.fillStyle = color; c.beginPath(); c.ellipse(ex * s, ey * s, rx * s, ry * s, 0, 0, Math.PI * 2); c.fill(); };
  oval('rgba(0,0,0,.25)', 0, 0.36, 0.38, 0.08);
  oval('#5b4638', -0.18, 0.31, 0.11, 0.09);
  oval('#5b4638', 0.18, 0.31, 0.11, 0.09);
  oval('#8a6f5a', -0.06, 0.08, 0.34, 0.28);           // body
  oval('#f08a24', -0.08, 0.14, 0.27, 0.15);           // safety vest
  oval('#fff3a0', -0.08, 0.14, 0.27, 0.035);
  oval('#8a6f5a', 0.12, -0.14, 0.27, 0.24);           // head
  oval('#6d5444', -0.06, -0.34, 0.07, 0.09);
  oval('#6d5444', 0.27, -0.34, 0.07, 0.09);
  oval('#b89c85', 0.24, -0.06, 0.16, 0.12);           // muzzle
  oval('#2b1f19', 0.33, -0.09, 0.075, 0.055);
  oval('#2b1f19', 0.08, -0.18, 0.033, 0.04);
  oval('#2b1f19', 0.25, -0.2, 0.033, 0.04);
  c.restore();
}

function drawGame(c, time) {
  c.fillStyle = '#31453b';
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.05)';
  for (let x = 0; x < W; x += 24) c.fillRect(x, 0, 9, H);

  const { room, size: s } = S;
  for (let i = 0; i < room.wall.length; i++) {
    const p = cellPosition(i);
    const x = p.x - s / 2;
    const y = p.y - s / 2;
    if (room.wall[i]) {
      if (!wallShows(i)) continue;
      c.fillStyle = '#9fb3b0';
      c.fillRect(x, y, s, s);
      c.fillStyle = '#7d9693';
      for (let k = 0; k < 4; k++) c.fillRect(x + (k + 0.5) * s / 4, y, s / 10, s);
      c.fillStyle = '#c9d8d5';
      c.fillRect(x, y, s, s * 0.14);
      continue;
    }
    c.fillStyle = (i % room.width + Math.floor(i / room.width)) % 2 ? '#c9b18b' : '#d3bd98';
    c.fillRect(x, y, s, s);
    if (room.goals.includes(i)) {
      c.strokeStyle = '#f5c400';
      c.lineWidth = s * 0.09;
      c.strokeRect(x + s * 0.14, y + s * 0.14, s * 0.72, s * 0.72);
      c.fillStyle = '#e0a800';
      circle(c, p.x, p.y, s * 0.11); c.fill();
    }
  }

  // Positions slide smoothly from the step before
  const t = S.anim ? S.anim.t / STEP_TIME : 1;
  const at = (now, before) => {
    const a = cellPosition(before);
    const b = cellPosition(now);
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
  };
  S.boxes.forEach((b, k) => {
    const p = at(b, S.anim ? S.anim.boxes[k] : b);
    drawCrate(c, p.x, p.y, s, room.goals.includes(b));
  });
  const me = at(S.player, S.anim ? S.anim.player : S.player);
  drawWombat(c, me.x, me.y, s, S.facing, time);

  c.fillStyle = 'rgba(12,24,18,.6)';
  roundRect(c, 20, 606, 440, 52, 26); c.fill();
  c.fillStyle = '#fdf3d0';
  c.textAlign = 'center';
  c.font = 'bold 19px ' + INFO.font;
  c.fillText(S.message, 240, 639, 410);
  const b = UNDO_BUTTON;
  c.fillStyle = '#f5c400';
  roundRect(c, b.x, b.y, b.w, b.h, 26); c.fill();
  c.fillStyle = '#2b1f19';
  c.fillText('↶ Undo (Z)', b.x + b.w / 2, 639);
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
