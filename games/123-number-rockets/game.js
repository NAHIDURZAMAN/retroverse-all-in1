/* =========================================================
   123 · NUMBER ROCKETS: game.js
   Solve the sum, then blast the space rock that shows the answer.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 levels and sums → 2 helpers and sound → 3 rocks and rocket
             → 4 controls → 5 drawing → 6 shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'number-rockets', font: '"Trebuchet MS", "Comic Neue", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Levels. make() returns one sum as [text, answer].
   lanes: rocks at once · need: sums to solve · speed: of the rocks (units/s)
   par: seconds for the third star · dots: draw counting dots
   --------------------------------------------------------- */
const whole = (a, b) => a + Math.floor(random() * (b - a + 1));
const add = (max) => { const s = whole(2, max), a = whole(1, s - 1); return [`${a} + ${s - a}`, s, [a, s - a]]; };
const sub = (max) => { const a = whole(2, max), b = whole(1, a); return [`${a} − ${b}`, a - b]; };
const times = (tables) => { const a = whole(1, 10), b = pick(tables); return [`${a} × ${b}`, a * b]; };
const share = (by) => { const b = pick(by), q = whole(1, 10); return [`${b * q} ÷ ${b}`, q]; };
const missing = (max) => { const s = whole(3, max), a = whole(1, s - 1); return [`${a} + ? = ${s}`, s - a]; };
const double = () => { const n = whole(2, 20); return random() < 0.5 ? [`Double ${n}`, n * 2] : [`Half of ${n * 2}`, n]; };

const LEVELS = [
  { name: 'First Launch', text: 'Add small numbers. Count the dots if you like, then tap the rock with the answer.', need: 8, lanes: 3, speed: 24, par: 60, dots: true, make: () => add(6) },
  { name: 'Ten Station', text: 'Adding up to 10.', need: 10, lanes: 3, speed: 27, par: 70, dots: true, make: () => add(10) },
  { name: 'Take-away Comet', text: 'Taking away, up to 10.', need: 10, lanes: 3, speed: 28, par: 75, make: () => sub(10) },
  { name: 'Twenty Nebula', text: 'Adding and taking away, up to 20.', need: 12, lanes: 4, speed: 29, par: 100, make: () => (random() < 0.5 ? add(20) : sub(20)) },
  { name: 'Mystery Moon', text: 'Find the missing number.', need: 10, lanes: 4, speed: 29, par: 95, make: () => missing(15) },
  { name: 'Mirror Planet', text: 'Doubles and halves.', need: 12, lanes: 4, speed: 30, par: 110, make: double },
  { name: 'Hopping Stars', text: 'Times tables of 2, 5 and 10.', need: 12, lanes: 4, speed: 31, par: 110, make: () => times([2, 5, 10]) },
  { name: 'Triple Galaxy', text: 'Times tables of 3 and 4.', need: 12, lanes: 5, speed: 30, par: 125, make: () => times([3, 4]) },
  { name: 'Sharing Ship', text: 'Sharing: divide by 2, 3, 4, 5 or 10.', need: 12, lanes: 5, speed: 30, par: 135, make: () => share([2, 3, 4, 5, 10]) },
  { name: 'Captain’s Mission', text: 'Every kind of sum, one last big flight!', need: 16, lanes: 5, speed: 34, par: 170, make: () => pick([() => add(30), () => sub(30), () => missing(20), double, () => times([2, 3, 4, 5, 10]), () => share([2, 3, 4, 5])])() },
];
const starRules = (l) => [`Solve all ${l.need} sums`, 'Make no more than 1 mistake', `Finish in ${formatTime(l.par)} or faster`];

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
   3. Rocks and rocket
   --------------------------------------------------------- */
const DANGER = 522;            // rocks that get this low hit the space station
const ROCKET_Y = 580;
let S = null;

const laneX = (lane) => (lane + 0.5) * W / S.level.lanes;
const starsFor = (mistakes, time, par) => 1 + (mistakes <= 1 ? 1 : 0) + (time <= par ? 1 : 0);

function setupLevel(level) {
  S = {
    level, q: null, rocks: [], shot: null, lane: Math.floor(level.lanes / 2), x: 0, solved: 0, shields: 4, mistakes: 0,
    streak: 0, score: 0, time: 0, wait: 0, note: '', noteTime: 0, shake: 0,
  };
  S.x = laneX(S.lane);
  newSum();
}

/** Wrong answers that look likely: close to the right one, and all different. */
function choices(answer, count) {
  const near = [answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10, answer + 3, answer - 3, answer + 5, answer + 4].filter((n) => n >= 0);
  const list = [answer];
  while (list.length < count) {
    const n = near.splice(Math.floor(random() * near.length), 1)[0];
    if (!list.includes(n)) list.push(n);
  }
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function newSum() {
  const last = S.q && S.q.text;
  let made = S.level.make();
  for (let i = 0; i < 8 && made[0] === last; i++) made = S.level.make();
  S.q = { text: made[0], answer: made[1], parts: S.level.dots ? made[2] : null };
  S.rocks = choices(S.q.answer, S.level.lanes).map((n, lane) => ({ lane, n, y: -20 - random() * 40, seed: random() * 9 }));
  S.shot = null;
}

function say(text) {
  S.note = text;
  S.noteTime = 2.2;
}

function updateGame(dt) {
  S.time += dt;
  S.noteTime = Math.max(0, S.noteTime - dt);
  S.shake = Math.max(0, S.shake - dt);
  S.x += clamp(laneX(S.lane) - S.x, -1800 * dt, 1800 * dt);
  if (S.wait > 0) {                       // a short breather between sums
    S.wait -= dt;
    if (S.wait <= 0) newSum();
    return;
  }
  for (const r of S.rocks) r.y += S.level.speed * dt;
  if (S.shot) {
    S.shot.y -= 900 * dt;
    const r = S.rocks.find((k) => k.lane === S.shot.lane && S.shot.y <= k.y + 28);
    if (r) { S.shot = null; hitRock(r); }
    else if (S.shot.y < -20) S.shot = null;
  }
  if (game.state !== 'playing' || S.wait > 0) return;
  const right = S.rocks.find((r) => r.n === S.q.answer);
  if (right && right.y >= DANGER) {
    loseShield();
    say(`It was ${S.q.text.includes('?') ? S.q.text.replace('?', S.q.answer) : S.q.text + ' = ' + S.q.answer}`);
    S.rocks = [];
    S.wait = 1.4;
  } else {
    for (const r of S.rocks.filter((k) => k.y >= DANGER)) { burst(laneX(r.lane), r.y, '#8f8aa8', 10, 120, 5); S.rocks.splice(S.rocks.indexOf(r), 1); }
  }
}

function hitRock(r) {
  const x = laneX(r.lane);
  if (r.n === S.q.answer) {
    S.solved++;
    S.streak++;
    S.score += 50 + Math.min(10, S.streak) * 5 + Math.round(Math.max(0, DANGER - r.y) / 10);
    burst(x, r.y, '#ffd23f', 34, 260, 7);
    for (const o of S.rocks) if (o !== r) burst(laneX(o.lane), o.y, '#7bdff2', 8, 140, 5);
    floatText(pick(['Great!', 'Yes!', 'Super!', 'Brilliant!']), clamp(x, 60, W - 60), r.y, '#ffd23f');
    S.rocks = [];
    S.wait = 0.7;
    [523, 784].forEach((f, i) => sound.tone(f, 0.14, 'sine', 0.22, 0, i * 0.08));
    sound.noise(0.2, 0.2, 1200);
    if (S.solved >= S.level.need) {
      S.score += S.shields * 100;
      endLevel({ stars: starsFor(S.mistakes, S.time, S.level.par), score: S.score, title: 'Mission complete!', reason: `${S.solved} sums in ${formatTime(S.time)}` });
    }
  } else {
    S.rocks.splice(S.rocks.indexOf(r), 1);
    burst(x, r.y, '#8f8aa8', 14, 150, 5);
    say(`Not ${r.n}. Try again!`);
    loseShield();
  }
}

function loseShield() {
  S.shields--;
  S.mistakes++;
  S.streak = 0;
  S.shake = 0.3;
  sound.tone(220, 0.3, 'triangle', 0.22, 110);
  if (S.shields <= 0) {
    S.shields = 0;
    endLevel({ stars: 0, score: S.score, title: 'Back to base', reason: `You solved ${S.solved} of ${S.level.need}. Have another go!` });
  }
}

function fire() {
  if (game.state !== 'playing' || S.shot || S.wait > 0) return;
  S.shot = { lane: S.lane, y: ROCKET_Y - 30 };
  sound.tone(300, 0.2, 'square', 0.08, 900);
}

function aim(lane) {
  if (lane >= 0 && lane < S.level.lanes) S.lane = lane;
}

/* ---------------------------------------------------------
   4. Controls
   --------------------------------------------------------- */
function onKey(key) {
  if (/^[1-5]$/.test(key)) {
    if (Number(key) <= S.level.lanes && !S.shot) { aim(Number(key) - 1); fire(); }
    return true;
  }
  return false;
}
function onPress(action) {
  if (action === 'left') aim(S.lane - 1);
  if (action === 'right') aim(S.lane + 1);
  if (action === 'fire' || action === 'up') fire();
}
function onPointer(type, x) {
  if (type !== 'down' || S.shot) return;
  aim(clamp(Math.floor(x / (W / S.level.lanes)), 0, S.level.lanes - 1));
  fire();
}

const hudValues = () => [['Sums', `${S.solved}/${S.level.need}`], ['Shields', '♥'.repeat(S.shields) || '–'], ['Time', formatTime(S.time)], ['Score', S.score]];

/* ---------------------------------------------------------
   5. Drawing: bright paper-cut space
   --------------------------------------------------------- */
const ROCK_COLORS = ['#ff7a7a', '#ffb347', '#8ee06e', '#62d2e8', '#c9a0ff'];
const STARS = Array.from({ length: 60 }, (_, i) => ({
  x: (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * W, y: (Math.sin(i * 78.233) * 12515.873 % 1 + 1) % 1 * (DANGER - 10), r: 1 + (i % 3) * 0.7,
}));

function drawRock(c, r, time) {
  const x = laneX(r.lane) + (reduceMotion ? 0 : Math.sin(time * 1.5 + r.seed) * 4);
  c.save();
  c.translate(x, r.y);
  c.fillStyle = ROCK_COLORS[r.lane];
  c.strokeStyle = '#fff'; c.lineWidth = 4;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const d = 34 + Math.sin(i * 2.3 + r.seed) * 4;
    c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(0,0,0,.12)';
  circle(c, -16, -14, 6); c.fill(); circle(c, 17, 13, 8); c.fill();
  c.fillStyle = '#1b1446';
  c.font = 'bold 30px ' + INFO.font;
  c.textAlign = 'center';
  c.fillText(r.n, 0, 11);
  c.restore();
}

function drawRocket(c, time) {
  c.save();
  c.translate(S.x, ROCKET_Y);
  if (!reduceMotion) { c.fillStyle = '#ffb347'; c.beginPath(); c.moveTo(-9, 26); c.lineTo(0, 44 + Math.sin(time * 30) * 5); c.lineTo(9, 26); c.fill(); }
  c.fillStyle = '#62d2e8';
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 13, 4); c.lineTo(s * 30, 30); c.lineTo(s * 12, 26); c.fill(); }
  c.fillStyle = '#fff';
  c.beginPath(); c.moveTo(0, -38); c.bezierCurveTo(22, -16, 20, 10, 13, 27); c.lineTo(-13, 27); c.bezierCurveTo(-20, 10, -22, -16, 0, -38); c.fill();
  c.fillStyle = '#ff5a5f';
  c.beginPath(); c.moveTo(0, -38); c.bezierCurveTo(8, -30, 12, -24, 14, -19); c.lineTo(-14, -19); c.bezierCurveTo(-12, -24, -8, -30, 0, -38); c.fill();
  c.fillStyle = '#1b1446'; circle(c, 0, -5, 8); c.fill();
  c.fillStyle = '#7bdff2'; circle(c, 0, -5, 5); c.fill();
  c.restore();
}

function drawDots(c, parts, y) {
  const [a, b] = parts;
  const step = 17;
  let x = W / 2 - (a + b + 1) * step / 2 + step / 2;
  for (let i = 0; i < a + b; i++) {
    c.fillStyle = i < a ? '#ff5a5f' : '#2f7fd8';
    circle(c, x, y, 6.5); c.fill();
    x += step * (i === a - 1 ? 2 : 1);
  }
}

function drawGame(c, time) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#151252'); g.addColorStop(1, '#3b2a8c');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.7)';
  for (const s of STARS) { circle(c, s.x, s.y, s.r); c.fill(); }
  c.fillStyle = '#ff9ecb'; circle(c, 420, 90, 34); c.fill();
  c.strokeStyle = '#ffe08a'; c.lineWidth = 6; c.beginPath(); c.ellipse(420, 90, 54, 13, -0.3, 0, Math.PI * 2); c.stroke();
  c.save();
  if (S.shake > 0 && !reduceMotion) c.translate(Math.sin(time * 80) * 5, 0);
  c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2;
  for (let i = 1; i < S.level.lanes; i++) { c.beginPath(); c.moveTo(i * W / S.level.lanes, 0); c.lineTo(i * W / S.level.lanes, DANGER); c.stroke(); }
  c.setLineDash([10, 9]); c.strokeStyle = '#ff7a7a';
  c.beginPath(); c.moveTo(0, DANGER + 14); c.lineTo(W, DANGER + 14); c.stroke(); c.setLineDash([]);
  for (const r of S.rocks) drawRock(c, r, time);
  if (S.shot) { c.fillStyle = '#ffd23f'; roundRect(c, laneX(S.shot.lane) - 5, S.shot.y - 12, 10, 24, 5); c.fill(); }
  drawRocket(c, time);
  c.restore();
  c.textAlign = 'center';
  c.fillStyle = 'rgba(255,255,255,.55)'; c.font = 'bold 15px ' + INFO.font;
  for (let i = 0; i < S.level.lanes; i++) c.fillText(i + 1, (i + 0.5) * W / S.level.lanes, DANGER + 6);
  c.fillStyle = '#fffaf0'; roundRect(c, 30, 624, W - 60, 68, 22); c.fill();
  c.strokeStyle = '#ffd23f'; c.lineWidth = 5; c.stroke();
  c.fillStyle = '#1b1446';
  c.font = 'bold 40px ' + INFO.font;
  const text = S.q.text.includes('?') || S.q.text.startsWith('D') || S.q.text.startsWith('H') ? S.q.text : S.q.text + ' = ?';
  c.fillText(text, W / 2, S.q.parts ? 662 : 672);
  if (S.q.parts) drawDots(c, S.q.parts, 679);
  if (S.noteTime > 0) {
    c.font = 'bold 22px ' + INFO.font;
    c.fillStyle = '#fff'; c.fillText(S.note, W / 2, 300);
  }
}

/* ---------------------------------------------------------
   6. Shared shell: saving, screens, input, main loop
   Saving: unlocked level, stars and best score per level
   --------------------------------------------------------- */
const STORAGE_KEY = 'retroverse:' + INFO.id;
let progress = { unlocked: 1, levels: {} };

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, unlocked: progress.unlocked, levels: progress.levels, soundOn: sound.on,
    }));
  } catch (e) { /* private mode: play without saving */ }
}

/** Reads the save and checks every value, so a damaged save can't break the game. */
function loadProgress() {
  progress = { unlocked: 1, levels: {} };
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || data.version !== 1) return;
  const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
  progress.unlocked = Math.max(1, whole(data.unlocked, LEVELS.length));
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
const game = { state: 'menu', level: 0, silent: false, result: null, endTimer: 0 };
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
  const level = LEVELS[index];
  $('intro-number').textContent = `Level ${index + 1} of ${LEVELS.length}`;
  $('intro-title').textContent = level.name;
  $('intro-text').textContent = level.text;
  $('intro-stars').innerHTML = starRules(level).map((rule) => `<li>★ ${rule}</li>`).join('');
  showScreen('intro');
}

function startLevel(index) {
  game.level = index;
  begin(LEVELS[index]);
}

function begin(level) {
  particles.length = 0;
  floaters.length = 0;
  game.result = null;
  setupLevel(level);
  $('hud-level').textContent = `${game.level + 1} · ${level.name}`;
  showScreen('playing');
  updateHud();
}

const restart = () => startLevel(game.level);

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
  if (won) {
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
  $('result-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= r.stars ? 'on' : ''}">★</span>`).join('');
  $('result-stars').setAttribute('aria-label', r.stars + ' of 3 stars');
  $('result-score').textContent = 'Score: ' + r.score;
  $('result-record').classList.toggle('hidden', !r.record);
  $('next-btn').classList.toggle('hidden', !r.won || game.level + 1 >= LEVELS.length);
  showScreen('result');
}

function goBack() {
  if (game.state === 'playing') pauseGame();
  else if (game.state === 'levels') showMenu();
  else if (game.state === 'paused' || game.state === 'result') showLevels();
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
