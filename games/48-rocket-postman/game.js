/* =========================================================
   48 · ROCKET POSTMAN: game.js
   Pip-Parcel the postman flies the evening round with a
   rocket satchel: hold to rise, let go to fall.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → routes (course builder)
             → flight and hits → turns of play → drawing → shared shell
   ========================================================= */
'use strict';

const W = 900;
const H = 480;
const INFO = { id: 'rocket-postman', font: '"Trebuchet MS", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Levels
   speed: how fast you fly · secs: length of the route
   gap: smallest opening at an obstacle · space: distance between obstacles
   types: what can stand in the way · seed: which route is built
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Delivery', text: 'Hold to fire your satchel rocket, let go to drop. Hop over the chimneys and scoop up letters.', speed: 190, secs: 28, gap: 230, space: 460, types: ['chimney'], seed: 11, sky: 0 },
  { name: 'Baker Street Signs', text: 'Shop signs hang from above now. Duck under them.', speed: 200, secs: 32, gap: 220, space: 430, types: ['chimney', 'sign'], seed: 22, sky: 0 },
  { name: 'Narrow Lanes', text: 'Chimneys and signs at the same spot: thread the gap.', speed: 210, secs: 36, gap: 200, space: 420, types: ['chimney', 'sign', 'pair'], seed: 33, sky: 1 },
  { name: 'Gull Harbor', text: 'Gulls bob up and down. Blue bubbles save you from one bump.', speed: 220, secs: 38, gap: 200, space: 400, types: ['chimney', 'gull', 'sign'], seed: 44, sky: 1, shields: true },
  { name: 'Spark Coils', text: 'Spark coils flicker on and off. Pass while they are dark, or go around.', speed: 225, secs: 40, gap: 190, space: 400, types: ['zap', 'chimney', 'pair'], seed: 55, sky: 2, shields: true },
  { name: 'Windy Bridge', text: 'Green streaks are gusts that push you up or down.', speed: 235, secs: 42, gap: 190, space: 390, types: ['chimney', 'sign', 'gull', 'pair'], seed: 66, sky: 2, wind: true, shields: true },
  { name: 'Kite Festival', text: 'Kites swoop widely over the rooftops. Watch their rhythm.', speed: 245, secs: 45, gap: 185, space: 380, types: ['gull', 'gull', 'sign', 'pair'], seed: 77, sky: 1, wind: true, shields: true },
  { name: 'Thunder Quarter', text: 'Coils, gusts and tight roofs under a dark sky.', speed: 255, secs: 48, gap: 180, space: 380, types: ['zap', 'zap', 'pair', 'gull'], seed: 88, sky: 3, wind: true, shields: true },
  { name: 'Express Post', text: 'Express delivery: the rocket is turned up high.', speed: 295, secs: 45, gap: 185, space: 420, types: ['chimney', 'sign', 'pair', 'zap', 'gull'], seed: 99, sky: 2, wind: true, shields: true },
  { name: 'The Midnight Round', text: 'The longest round in town. Every letter is waiting.', speed: 280, secs: 60, gap: 170, space: 390, types: ['pair', 'zap', 'gull', 'chimney', 'sign'], seed: 110, sky: 3, wind: true, shields: true },
];
const EXTRA = { name: 'Night shift', level: { name: 'Night shift', endless: true, speed: 240, secs: 0, gap: 190, space: 400, types: ['chimney', 'sign', 'pair', 'gull', 'zap'], seed: 0, sky: 3, wind: true, shields: true } };
const starRules = () => ['Reach the mailbox', 'Collect at least 55% of the letters', 'Collect 80% of the letters without a single bump'];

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
   Routes. A route is built from a seed, so a level is always
   the same. x is measured in world units from the start.
   --------------------------------------------------------- */
const CEIL = 30;
const GROUND = 440;
const PX = 180;            // where the postman sits on screen
const R = 16;              // the postman's hit circle
const GRAVITY = 900;
const THRUST = 1750;
const VMAX = 330;

function newCourse(level, seed) {
  const course = {
    level, rnd: makeRandom(seed), obstacles: [], letters: [], shields: [], winds: [],
    x: 620, lastX: 260, lastY: 260, count: 0,
    end: level.endless ? Infinity : level.speed * level.secs,
  };
  extendCourse(course, level.endless ? 2000 : course.end - 250);
  return course;
}

/** Adds obstacles and letters until the route reaches `until`. */
function extendCourse(course, until) {
  const { level, rnd } = course;
  while (course.x < until) {
    const x = course.x;
    const type = level.types[Math.floor(rnd() * level.types.length)];
    const gap = level.gap;
    // The opening wanders up and down, but never faster than a postman can follow
    const reach = Math.min(170, (x - course.lastX) * 0.4);
    const y = clamp(course.lastY + (rnd() * 2 - 1) * reach, CEIL + gap / 2 + 25, GROUND - gap / 2 - 25);
    const top = y - gap / 2;
    const bottom = y + gap / 2;
    const chimney = () => course.obstacles.push({ kind: 'chimney', x: x - 30, w: 60, y0: bottom, y1: GROUND });
    const sign = () => course.obstacles.push({ kind: 'sign', x: x - 32, w: 64, y0: CEIL, y1: top });
    if (type === 'chimney') chimney();
    else if (type === 'sign') sign();
    else if (type === 'pair') { chimney(); sign(); }
    else if (type === 'gull') {
      const side = y < (CEIL + GROUND) / 2 ? 1 : -1;
      course.obstacles.push({ kind: 'gull', x, r: 18, y: y + side * (gap / 2 + 12), amp: 30 + rnd() * 25, rate: 1.6 + rnd() * 1.4, phase: rnd() * 6.28 });
    } else if (type === 'zap') {
      const low = rnd() < 0.5;
      course.obstacles.push({ kind: 'zap', x: x - 7, w: 14, y0: low ? bottom : CEIL, y1: low ? GROUND : top, period: 1.6, on: 0.9, phase: rnd() * 1.6 });
    }
    // A trail of letters from the last opening to this one
    const from = course.lastX + 70;
    const n = Math.max(2, Math.min(4, Math.floor((x - from - 50) / 70)));
    for (let i = 0; i < n; i++) {
      const k = (i + 1) / (n + 1);
      const s = k * k * (3 - 2 * k);
      course.letters.push({ x: lerp(from, x - 30, k), y: lerp(course.lastY, y, s), taken: false });
    }
    course.letters.push({ x, y, taken: false });
    course.count++;
    if (level.shields && course.count % 5 === 3) course.shields.push({ x: x + 110, y, taken: false });
    if (level.wind && course.count % 4 === 2) {
      course.winds.push({ x0: x + 60, x1: x + level.space - 70, force: rnd() < 0.5 ? -330 : 330 });
    }
    course.lastX = x;
    course.lastY = y;
    course.x += level.space * (0.92 + rnd() * 0.2);
  }
}

/* ---------------------------------------------------------
   Flight and hits (pure functions: the tests fly them too)
   --------------------------------------------------------- */
function windAt(course, x) {
  for (const w of course.winds) if (x >= w.x0 && x <= w.x1) return w.force;
  return 0;
}

/** One step of flight. `body` is {y, vy, dist}; it is changed in place. */
function fly(course, body, hold, dt) {
  const acc = GRAVITY - (hold ? THRUST : 0) + windAt(course, body.dist + PX);
  body.vy = clamp(body.vy + acc * dt, -VMAX, VMAX);
  body.y += body.vy * dt;
  if (body.y > GROUND - R) { body.y = GROUND - R; body.vy = 0; }
  if (body.y < CEIL + R) { body.y = CEIL + R; body.vy = 0; }
  body.dist += course.level.speed * dt;
}

/** Obstacles move with the route clock: the same place is always the same moment. */
const gullY = (o, t) => o.y + Math.sin(t * o.rate + o.phase) * o.amp;
const zapOn = (o, t) => (t + o.phase) % o.period < o.on;

function hitAt(course, dist, y) {
  const x = dist + PX;
  const t = dist / course.level.speed;
  for (const o of course.obstacles) {
    if (o.x - x > 80) break;                    // the list is in order along the route
    if (o.kind === 'gull') {
      if (Math.hypot(o.x - x, gullY(o, t) - y) < o.r + R - 3) return o;
    } else if (o.x + o.w > x - R && (o.kind !== 'zap' || zapOn(o, t))) {
      const nx = clamp(x, o.x, o.x + o.w);
      const ny = clamp(y, o.y0, o.y1);
      if (Math.hypot(nx - x, ny - y) < R - 2) return o;
    }
  }
  return null;
}

const touches = (item, x, y) => Math.abs(item.x - x) < 26 && Math.abs(item.y - y) < 30;

/* ---------------------------------------------------------
   Play. S holds everything about the flight in progress.
   --------------------------------------------------------- */
let S = null;

function setupLevel(level) {
  const seed = level.endless ? Math.floor(random() * 1e9) : level.seed;
  S = {
    level, course: newCourse(level, seed), y: 300, vy: 0, dist: 0, held: false,
    letters: 0, lives: 3, hits: 0, safe: 0, shield: false, puff: 0, ready: 1,
  };
}

const holding = () => keys.fire || keys.up || S.held;

function updateGame(dt) {
  // A short "ready" moment so the first press doesn't arrive too late
  if (S.ready > 0) {
    S.ready -= dt;
    if (holding()) S.ready = 0;
    return;
  }
  const hold = holding();
  fly(S.course, S, hold, dt);
  const x = S.dist + PX;
  if (hold && (S.puff -= dt) <= 0) {
    S.puff = 0.07;
    burst(PX - 16, S.y + 20, '#ffb347', 3, 60, 5);
    sound.noise(0.07, 0.07, 700);
  }
  for (const l of S.course.letters) {
    if (l.x - x > 40) break;
    if (!l.taken && touches(l, x, S.y)) {
      l.taken = true;
      S.letters++;
      sound.tone(760 + (S.letters % 6) * 60, 0.08, 'triangle', 0.12);
      burst(l.x - S.dist, l.y, '#fff1c9', 4, 70, 3);
    }
  }
  for (const p of S.course.shields) {
    if (!p.taken && touches(p, x, S.y)) { p.taken = true; S.shield = true; sound.tone(440, 0.25, 'sine', 0.2, 880); }
  }
  S.safe = Math.max(0, S.safe - dt);
  if (S.safe === 0 && hitAt(S.course, S.dist, S.y)) bump();
  if (game.state !== 'playing') return;
  if (S.level.endless) {
    extendCourse(S.course, x + 1500);
    prune(S.course, x - 400);
  } else if (x >= S.course.end) {
    finishRoute();
  }
}

/** The night shift never ends, so things left far behind are thrown away. */
function prune(course, before) {
  while (course.obstacles.length && course.obstacles[0].x < before) course.obstacles.shift();
  while (course.letters.length && course.letters[0].x < before) course.letters.shift();
  while (course.shields.length && course.shields[0].x < before) course.shields.shift();
  while (course.winds.length && course.winds[0].x1 < before) course.winds.shift();
}

function bump() {
  S.safe = 1.4;
  S.hits++;
  sound.noise(0.25, 0.35, 500);
  burst(PX, S.y, '#ff6b4a', 16);
  if (S.shield) {
    S.shield = false;
    floatText('Bubble popped!', PX + 40, S.y - 30, '#d7f1ff');
    return;
  }
  S.lives--;
  floatText('Ouch!', PX + 20, S.y - 30, '#fff');
  if (S.lives <= 0) {
    if (S.level.endless) {
      endLevel({ stars: 1, score: scoreNow(), title: 'Shift over!', reason: `${Math.floor(S.dist / 20)} m flown, ${S.letters} letters` });
    } else {
      endLevel({ stars: 0, score: scoreNow(), title: 'Parcel dropped!', reason: 'Three bumps: the round starts again.' });
    }
  }
}

const scoreNow = () => S.letters * 50 + (S.level.endless ? Math.floor(S.dist / 20) : S.lives * 500);

function starsFor(share, hits) {
  if (share >= 0.8 && hits === 0) return 3;
  return share >= 0.55 ? 2 : 1;
}

function finishRoute() {
  const total = S.course.letters.length;
  endLevel({
    stars: starsFor(S.letters / total, S.hits), score: scoreNow() + 1000,
    title: 'Delivered!', reason: `${S.letters} of ${total} letters, ${S.hits} bump${S.hits === 1 ? '' : 's'}`,
  });
}

/* ---------- Controls ---------- */
function onKey() { return false; }
function onPress() {}
function onPointer(type) {
  if (type === 'down') S.held = true;
  else if (type === 'up') S.held = false;
}

const hudValues = () => [
  ['Letters', S.letters],
  ['Parcels', '♥'.repeat(Math.max(0, S.lives)) + '♡'.repeat(3 - Math.max(0, S.lives))],
  S.level.endless ? ['Metres', Math.floor(S.dist / 20)] : ['Route', Math.min(100, Math.floor((S.dist + PX) / S.course.end * 100)) + '%'],
];

/* ---------------------------------------------------------
   Drawing: an evening round over a harbor town
   --------------------------------------------------------- */
const SKIES = [
  ['#9fd8e8', '#ffe9bd', '#7c9bb5'],
  ['#77c3df', '#d9f0e4', '#6489a6'],
  ['#6d5a93', '#ffae7a', '#5a4772'],
  ['#14203f', '#3f5282', '#1f2c50'],
];

function envelope(c, x, y, w) {
  const h = w * 0.66;
  c.fillStyle = '#fffaf0';
  c.fillRect(x - w / 2, y - h / 2, w, h);
  c.strokeStyle = '#8a5a3c';
  c.lineWidth = 1.5;
  c.strokeRect(x - w / 2, y - h / 2, w, h);
  c.beginPath();
  c.moveTo(x - w / 2, y - h / 2);
  c.lineTo(x, y + h * 0.1);
  c.lineTo(x + w / 2, y - h / 2);
  c.stroke();
  c.fillStyle = '#d1402f';
  circle(c, x, y + h * 0.08, w * 0.11);
  c.fill();
}

function drawTown(c, dist, level) {
  const sky = SKIES[level.sky];
  const g = c.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, sky[0]);
  g.addColorStop(1, sky[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.fillStyle = level.sky === 3 ? '#f4f0d0' : '#fff3c2';
  circle(c, 740, 90, 34);
  c.fill();
  // Two layers of far rooftops slide by slowly
  for (const [rate, base, alpha] of [[0.15, 300, 0.4], [0.35, 360, 0.75]]) {
    c.globalAlpha = alpha;
    c.fillStyle = sky[2];
    const offset = (dist * rate) % 110;
    const first = Math.floor(dist * rate / 110);
    for (let i = 0; i < 10; i++) {
      const k = (first + i) * 7 % 5;
      const x = i * 110 - offset;
      const y = base - k * 18;
      c.fillRect(x, y, 100, GROUND - y);
      c.beginPath();
      c.moveTo(x - 4, y);
      c.lineTo(x + 50, y - 34 - (k % 2) * 14);
      c.lineTo(x + 104, y);
      c.fill();
    }
  }
  c.globalAlpha = 1;
  // Cobbled quay and a top wire
  c.fillStyle = '#6b4a3a';
  c.fillRect(0, GROUND, W, H - GROUND);
  c.fillStyle = '#86604a';
  for (let x = -(dist % 48); x < W; x += 48) {
    roundRect(c, x + 3, GROUND + 7, 40, 13, 6); c.fill();
    roundRect(c, x + 27, GROUND + 24, 40, 12, 6); c.fill();
  }
  c.strokeStyle = 'rgba(40,30,30,.6)';
  c.lineWidth = 3;
  c.beginPath(); c.moveTo(0, CEIL - 4); c.lineTo(W, CEIL - 4); c.stroke();
}

function drawObstacle(c, o, sx, t) {
  if (o.kind === 'chimney') {
    c.fillStyle = '#b0503a';
    c.fillRect(sx, o.y0, o.w, o.y1 - o.y0);
    c.strokeStyle = '#7d3425';
    c.lineWidth = 2;
    for (let y = o.y0 + 24, row = 0; y < o.y1; y += 16, row++) {
      c.beginPath(); c.moveTo(sx, y); c.lineTo(sx + o.w, y); c.stroke();
      c.beginPath(); c.moveTo(sx + (row % 2 ? 20 : 40), y); c.lineTo(sx + (row % 2 ? 20 : 40), y + 16); c.stroke();
    }
    c.fillStyle = '#4a2c25';
    c.fillRect(sx - 6, o.y0, o.w + 12, 14);
  } else if (o.kind === 'sign') {
    c.strokeStyle = '#3b2b25';
    c.lineWidth = 3;
    for (const dx of [12, o.w - 12]) { c.beginPath(); c.moveTo(sx + dx, CEIL - 4); c.lineTo(sx + dx, o.y1 - 46); c.stroke(); }
    c.fillStyle = '#2f6d62';
    roundRect(c, sx, o.y1 - 52, o.w, 52, 8); c.fill();
    c.strokeStyle = '#f2d79a';
    c.lineWidth = 3;
    roundRect(c, sx + 5, o.y1 - 47, o.w - 10, 42, 5); c.stroke();
    c.fillStyle = '#f2d79a';
    circle(c, sx + o.w / 2, o.y1 - 26, 11); c.fill();
    if (o.y1 - 52 > CEIL) { c.fillStyle = 'rgba(47,109,98,.55)'; c.fillRect(sx + 8, CEIL, o.w - 16, o.y1 - 52 - CEIL); }
  } else if (o.kind === 'gull') {
    const y = gullY(o, t);
    const flap = reduceMotion ? 6 : Math.sin(t * 12) * 11;
    c.fillStyle = '#fdfdf7';
    c.strokeStyle = '#33404e';
    c.lineWidth = 2;
    c.beginPath(); c.ellipse(sx, y, 20, 12, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(sx - 6, y - 4); c.lineTo(sx + 12, y - 18 - flap); c.lineTo(sx + 10, y); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#f0a62f';
    c.beginPath(); c.moveTo(sx - 18, y - 2); c.lineTo(sx - 30, y + 3); c.lineTo(sx - 17, y + 5); c.fill();
    c.fillStyle = '#1b1b1b';
    circle(c, sx - 11, y - 3, 2.2); c.fill();
  } else {
    const on = zapOn(o, t);
    const x = sx + o.w / 2;
    c.fillStyle = '#caa24a';
    for (const y of [o.y0, o.y1]) { circle(c, x, y, 13); c.fill(); }
    c.strokeStyle = on ? '#fff36b' : 'rgba(255,243,107,.28)';
    c.lineWidth = on ? 6 : 2;
    c.beginPath();
    c.moveTo(x, o.y0);
    const wob = on && !reduceMotion ? Math.floor(t * 20) : 0;
    for (let y = o.y0 + 18, i = 0; y < o.y1; y += 18, i++) c.lineTo(x + ((i + wob) % 2 ? 8 : -8), y);
    c.lineTo(x, o.y1);
    c.stroke();
  }
}

function drawPostman(c, y, time) {
  const flying = holding() && game.state === 'playing';
  if (S.safe > 0 && Math.floor(S.safe * 10) % 2) c.globalAlpha = 0.45;
  c.save();
  c.translate(PX, y);
  c.rotate(clamp(S.vy / 1600, -0.18, 0.18));
  // The rocket satchel
  c.fillStyle = '#c9cfd6';
  roundRect(c, -23, -8, 13, 28, 6); c.fill();
  c.fillStyle = '#d1402f';
  c.fillRect(-23, -2, 13, 5);
  if (flying) {
    const f = reduceMotion ? 20 : 18 + Math.random() * 12;
    c.fillStyle = '#ff9d2e';
    c.beginPath(); c.moveTo(-22, 20); c.lineTo(-16, 20 + f); c.lineTo(-11, 20); c.fill();
    c.fillStyle = '#ffe27a';
    c.beginPath(); c.moveTo(-20, 20); c.lineTo(-16, 20 + f * 0.55); c.lineTo(-13, 20); c.fill();
  }
  // Boots, coat, head and cap
  c.fillStyle = '#3a2a22';
  const step = y >= GROUND - R - 1 && !reduceMotion ? Math.sin(time * 14) * 4 : 0;
  c.fillRect(-9 + step, 15, 9, 8);
  c.fillRect(3 - step, 15, 9, 8);
  c.fillStyle = '#2d4f86';
  roundRect(c, -12, -5, 25, 23, 9); c.fill();
  c.fillStyle = '#a6703d';
  roundRect(c, -4, 4, 16, 12, 3); c.fill();
  envelope(c, 4, 3, 10);
  c.fillStyle = '#f2c39a';
  circle(c, 2, -13, 10); c.fill();
  c.fillStyle = '#d1402f';
  c.beginPath(); c.arc(2, -16, 11, Math.PI, 0); c.fill();
  c.fillRect(2, -18, 16, 4);
  c.fillStyle = '#20150f';
  circle(c, 7, -12, 2); c.fill();
  c.restore();
  c.globalAlpha = 1;
  if (S.shield) {
    c.strokeStyle = 'rgba(190,235,255,.9)';
    c.lineWidth = 3;
    circle(c, PX, y, 31); c.stroke();
  }
}

function drawGame(c, time) {
  const course = S.course;
  const t = S.dist / S.level.speed;
  drawTown(c, S.dist, S.level);
  for (const w of course.winds) {
    const a = w.x0 - S.dist;
    const b = w.x1 - S.dist;
    if (b < 0 || a > W) continue;
    c.strokeStyle = 'rgba(150,240,190,.65)';
    c.lineWidth = 3;
    const dir = Math.sign(w.force);
    const drift = reduceMotion ? 0 : (time * 90 * dir) % 80;
    for (let x = a + 20; x < b; x += 55) {
      for (let y = 70 + drift; y < GROUND - 20; y += 80) {
        if (y < CEIL + 10) continue;
        c.beginPath();
        c.moveTo(x - 7, y - 7 * dir); c.lineTo(x, y); c.lineTo(x + 7, y - 7 * dir);
        c.stroke();
      }
    }
  }
  for (const o of course.obstacles) {
    const sx = o.x - S.dist;
    if (sx > W + 40) break;
    if (sx > -90) drawObstacle(c, o, sx, t);
  }
  for (const l of course.letters) {
    const sx = l.x - S.dist;
    if (sx > W + 20) break;
    if (!l.taken && sx > -20) envelope(c, sx, l.y + (reduceMotion ? 0 : Math.sin(time * 4 + l.x) * 2), 22);
  }
  for (const p of course.shields) {
    const sx = p.x - S.dist;
    if (p.taken || sx < -30 || sx > W + 30) continue;
    c.fillStyle = 'rgba(140,215,255,.55)';
    circle(c, sx, p.y, 15); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
  }
  // The mailbox at the end of the route
  const end = course.end - S.dist;
  if (end < W + 80) {
    c.fillStyle = '#5a3b2c';
    c.fillRect(end + 16, GROUND - 70, 10, 70);
    c.fillStyle = '#d1402f';
    roundRect(c, end - 6, GROUND - 130, 56, 70, 22); c.fill();
    envelope(c, end + 22, GROUND - 92, 30);
    c.strokeStyle = 'rgba(255,255,255,.7)';
    c.setLineDash([10, 10]);
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(end, CEIL); c.lineTo(end, GROUND - 135); c.stroke();
    c.setLineDash([]);
  }
  drawPostman(c, S.y, time);
  if (S.ready > 0 && game.state === 'playing') {
    c.fillStyle = 'rgba(30,20,40,.7)';
    roundRect(c, W / 2 - 170, 120, 340, 46, 23); c.fill();
    c.fillStyle = '#fff6e0';
    c.font = 'bold 20px ' + INFO.font;
    c.textAlign = 'center';
    c.fillText('Get ready: hold to fly', W / 2, 150);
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
  if (S) S.held = false;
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
