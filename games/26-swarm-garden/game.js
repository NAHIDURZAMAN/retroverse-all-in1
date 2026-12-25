/* =========================================================
   26 · SWARM GARDEN: game.js
   A wave shooter: wasps fly in on curves, line up, and dive.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → flight paths → waves
             → object pools → fighting → drawing → shared shell
   ========================================================= */
'use strict';

const W = 540;
const H = 720;
const INFO = { id: 'swarm-garden', font: 'Cambria, "Hoefler Text", serif' };

/* ---------------------------------------------------------
   Levels. Each wave is a list of squads: 'kind × number @ way in'
     kinds: w – wasp · h – hornet (3 hits) · m – moth (flutters, drops dust) · f – firefly (fast, dives often)
     ways in: L, R – from the sides · T – loops from the top · X – two lines that cross
   dives: how many dives per second the whole swarm makes · par: seconds for the time star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Moonrise', text: 'Wasps loop in and line up. Pick them off before they dive.', waves: [['w8@L'], ['w8@R'], ['w6@X', 'w6@T']], dives: 0.35, par: 35 },
  { name: 'Clover Patch', text: 'Four waves. Yellow pollen makes your shots stronger.', waves: [['w8@T'], ['w8@L', 'w6@R'], ['w10@X'], ['w6@T', 'w8@L']], dives: 0.45, par: 45 },
  { name: 'Moth Dust', text: 'Moths flutter and shake down slow, sticky dust.', waves: [['m6@T'], ['w8@X', 'm6@L'], ['m8@R', 'w6@L'], ['m8@X', 'w8@T']], dives: 0.5, par: 45 },
  { name: 'Hornet Guard', text: 'Hornets need three hits.', waves: [['w10@L'], ['h4@T', 'w8@R'], ['h6@X', 'w6@T'], ['h8@L', 'w6@R']], dives: 0.5, par: 60 },
  { name: 'Firefly Dance', text: 'Fireflies dive fast and often. Watch their light.', waves: [['f8@L'], ['f8@R', 'w8@T'], ['f12@X'], ['f8@T', 'w8@X']], dives: 0.65, par: 48 },
  { name: 'Crossing Paths', text: 'Squads that cross in the middle of the sky.', waves: [['w12@X'], ['m8@X', 'f6@T'], ['h6@X', 'w8@X'], ['f8@X', 'h6@T']], dives: 0.65, par: 55 },
  { name: 'Rose Arbour', text: 'Five waves, and the roses are watching.', waves: [['w10@L', 'f6@T'], ['m10@R', 'w6@L'], ['h8@T', 'w8@L'], ['f10@X', 'm6@T'], ['h6@X', 'f8@R']], dives: 0.75, par: 70 },
  { name: 'Hornet Nest', text: 'You flew too close. Here come the hornets.', waves: [['h8@L'], ['h8@R', 'w8@X'], ['h10@X', 'f6@T'], ['h8@T', 'h8@X']], dives: 0.75, par: 85 },
  { name: 'Midnight Swarm', text: 'Full waves of everything.', waves: [['w12@X', 'f8@T'], ['m10@L', 'h6@T'], ['f12@X', 'w8@R'], ['h10@X', 'm6@T'], ['f10@L', 'h8@R']], dives: 0.9, par: 75 },
  { name: 'The Last Flower', text: 'Six waves between them and the last flower of the garden.', waves: [['w12@X', 'm8@T'], ['f14@X', 'w6@T'], ['h10@X', 'w8@L'], ['m12@X', 'f8@T'], ['h8@X', 'f6@L'], ['h8@T', 'f10@X']], dives: 0.75, par: 90 },
];
const EXTRA = null;
const starRules = (l) => ['Drive off every wave', 'Never lose a life', `Finish within ${formatTime(l.par)}`];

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
   Flight paths. A cubic Bézier curve has a start, an end and two
   "magnets" that pull it into shape; t runs from 0 to 1.
   --------------------------------------------------------- */
function bezier(p, t) {
  const u = 1 - t;
  const mix = (i) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i];
  return { x: mix(0), y: mix(1) };
}

/** The curves a squad follows on its way in. The last point is the bug's own place in the line-up. */
function wayIn(side, home) {
  if (side === 'L') return [[[-40, 420], [260, 520], [470, 380], [350, 240]], [[350, 240], [250, 120], [home.x, home.y - 60], [home.x, home.y]]];
  if (side === 'R') return [[[W + 40, 420], [W - 260, 520], [70, 380], [190, 240]], [[190, 240], [290, 120], [home.x, home.y - 60], [home.x, home.y]]];
  return [[[W / 2, -40], [W / 2 - 330, 170], [W / 2 - 60, 480], [W / 2 + 90, 300]], [[W / 2 + 90, 300], [W / 2 + 190, 170], [home.x, home.y - 80], [home.x, home.y]]];
}

/* ---------------------------------------------------------
   Waves
   --------------------------------------------------------- */
const KINDS = {
  w: { hp: 1, points: 20, dive: 1.9, color: '#f5c542', shots: 1 },
  h: { hp: 3, points: 50, dive: 2.1, color: '#e07b2a', shots: 2 },
  m: { hp: 1, points: 30, dive: 2.8, color: '#c7b6e6', shots: 1 },
  f: { hp: 1, points: 40, dive: 1.45, color: '#b6ff6a', shots: 0 },
};
const PLAYER_SPEED = 330;
let S = null;

/** "w6@L" → { kind: 'w', count: 6, side: 'L' } */
function readSquad(text) {
  const [, kind, count, side] = /^([whmf])(\d+)@([LRTX])$/.exec(text);
  return { kind, count: Number(count), side };
}

function startWave() {
  const squads = S.level.waves[S.wave].map(readSquad);
  const total = squads.reduce((sum, q) => sum + q.count, 0);
  const perRow = total > 14 ? 8 : 7;
  let place = 0;
  let wait = 0.6;
  for (const q of squads) {
    for (let i = 0; i < q.count; i++) {
      const row = Math.floor(place / perRow);
      const inRow = Math.min(perRow, total - row * perRow);
      const home = { x: W / 2 + (place % perRow - (inRow - 1) / 2) * 58, y: 90 + row * 48 };
      const side = q.side === 'X' ? (i % 2 ? 'R' : 'L') : q.side;
      S.bugs.push({ kind: q.kind, hp: KINDS[q.kind].hp, x: -100, y: -100, home, paths: wayIn(side, home), t: -wait - (q.side === 'X' ? Math.floor(i / 2) : i) * 0.16, mode: 'enter', flash: 0, angle: 0 });
      place++;
    }
    wait += 1.4;
  }
  S.dive = 3.5;
}

function setupLevel(level) {
  S = {
    level, wave: 0, bugs: [], pollen: [], x: W / 2, y: 600, tilt: 0, lives: 3, power: 1, safe: 1, cool: 0,
    time: 0, score: 0, dive: 3, pause: 0, aim: null, dragging: false, sway: 0, grab: null,
  };
  for (const pool of [shots, stings]) pool.forEach((p) => { p.live = false; });
  startWave();
}

/* ---------------------------------------------------------
   Object pools. Shots come and go many times a second. Instead of
   making new objects, a fixed set is used again and again.
   --------------------------------------------------------- */
const makePool = (size) => Array.from({ length: size }, () => ({ live: false, x: 0, y: 0, vx: 0, vy: 0, slow: false }));
const shots = makePool(60);       // yours
const stings = makePool(80);      // theirs

function launch(pool, x, y, vx, vy, slow = false) {
  const p = pool.find((o) => !o.live);
  if (p) Object.assign(p, { live: true, x, y, vx, vy, slow });
  return p;
}

function movePool(pool, dt) {
  for (const p of pool) {
    if (!p.live) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y < -20 || p.y > H + 20 || p.x < -20 || p.x > W + 20) p.live = false;
  }
}

/* ---------------------------------------------------------
   Fighting
   --------------------------------------------------------- */
function fire() {
  if (S.cool > 0) return;
  S.cool = 0.26;
  const y = S.y - 18;
  if (S.power === 1) launch(shots, S.x, y, 0, -620);
  if (S.power >= 2) { launch(shots, S.x - 8, y, 0, -620); launch(shots, S.x + 8, y, 0, -620); }
  if (S.power >= 3) { launch(shots, S.x - 12, y, -95, -600); launch(shots, S.x + 12, y, 95, -600); }
  sound.tone(720, 0.07, 'triangle', 0.1, 380);
}

function sting(b) {
  const slow = b.kind === 'm';
  const speed = slow ? 135 : 235;
  const a = clamp(Math.atan2(S.y - b.y, S.x - b.x), 0.5, Math.PI - 0.5);     // always downwards
  if (b.y < S.y - 90) launch(stings, b.x, b.y + 10, Math.cos(a) * speed, Math.sin(a) * speed, slow);
}

/** One bug leaves the line-up and dives past the ladybird on a curve. */
function startDive() {
  const ready = S.bugs.filter((b) => b.mode === 'line');
  if (!ready.length) return;
  const quick = ready.filter((b) => b.kind === 'f');
  const b = quick.length && random() < 0.5 ? pick(quick) : pick(ready);
  const side = b.x < W / 2 ? 1 : -1;
  b.mode = 'dive';
  b.t = 0;
  b.stings = KINDS[b.kind].shots;
  b.paths = [[[b.x, b.y], [b.x - side * 130, b.y + 170], [S.x + side * 160, 420], [clamp(S.x + rand(-60, 60), 20, W - 20), H + 40]]];
  sound.tone(500, 0.35, 'sawtooth', 0.05, 180);
}

function moveBug(b, dt) {
  b.flash -= dt;
  const oldX = b.x;
  const oldY = b.y;
  if (b.mode === 'line') {
    b.x = b.home.x + Math.sin(S.sway) * 26;
    b.y = b.home.y + Math.sin(S.sway * 2 + b.home.x / 60) * 5;
    b.angle = 0;
    return;
  }
  const entering = b.mode === 'enter';
  b.t += dt / (entering ? 1.15 : KINDS[b.kind].dive);
  if (b.t < 0) return;
  const leg = Math.floor(b.t);
  if (leg >= b.paths.length) {
    if (entering) { b.mode = 'line'; return; }
    // After a dive the bug comes back in from above
    b.mode = 'enter';
    b.t = 0;
    b.paths = [[[b.home.x, -60], [b.home.x, -20], [b.home.x, b.home.y - 60], [b.home.x, b.home.y]]];
    return;
  }
  const p = bezier(b.paths[leg], b.t - leg);
  b.x = p.x + (b.kind === 'm' && !entering ? Math.sin(S.time * 9) * 16 : 0);
  b.y = p.y;
  b.angle = Math.atan2(b.y - oldY, b.x - oldX) - Math.PI / 2;
  if (!entering && b.stings > 0 && b.t > 0.18 + (KINDS[b.kind].shots - b.stings) * 0.16) { b.stings--; sting(b); }
}

function hitBug(b) {
  b.hp--;
  b.flash = 0.1;
  if (b.hp > 0) { sound.tone(220, 0.06, 'square', 0.08); return; }
  b.dead = true;
  const points = KINDS[b.kind].points * (b.mode === 'line' ? 1 : 2);        // flying bugs are worth double
  S.score += points;
  if (b.mode !== 'line') floatText('+' + points, b.x, b.y, '#fff3a8');
  burst(b.x, b.y, KINDS[b.kind].color, 12);
  sound.noise(0.12, 0.2, 2200);
  S.kills = (S.kills || 0) + 1;
  if (S.kills % 9 === 0) S.pollen.push({ x: b.x, y: b.y });
}

function loseLife() {
  if (S.safe > 0 || game.state !== 'playing') return;
  S.lives--;
  S.power = Math.max(1, S.power - 1);
  S.safe = 2.2;
  burst(S.x, S.y, '#ff5a6e', 24, 220);
  sound.noise(0.4, 0.45, 700);
  for (const p of stings) p.live = false;
  if (S.lives <= 0) endLevel({ stars: 0, score: S.score, title: 'The swarm wins', reason: `Wave ${S.wave + 1} of ${S.level.waves.length}` });
}

function movePlayer(dt) {
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (dx || dy) S.aim = null;
  let step = PLAYER_SPEED * dt;
  if (S.aim) {
    dx = S.aim.x - S.x;
    dy = S.aim.y - S.y;
    step = Math.min(step * 1.3, Math.hypot(dx, dy));
  }
  const length = Math.hypot(dx, dy);
  if (length > 0.01) { S.x += dx / length * step; S.y += dy / length * step; }
  S.x = clamp(S.x, 22, W - 22);
  S.y = clamp(S.y, 420, H - 40);
  S.tilt = lerp(S.tilt, length > 0.01 ? clamp(dx / length, -1, 1) : 0, Math.min(1, dt * 10));
}

const starsFor = (lives, time, par) => 1 + (lives === 3 ? 1 : 0) + (time <= par ? 1 : 0);

function updateGame(dt) {
  S.time += dt;
  S.safe -= dt;
  S.cool -= dt;
  S.sway += dt * 1.1;
  movePlayer(dt);
  if (keys.fire || S.dragging) fire();
  movePool(shots, dt);
  movePool(stings, dt);
  for (const b of S.bugs) moveBug(b, dt);

  S.dive -= dt;
  if (S.dive <= 0) { startDive(); S.dive = rand(0.7, 1.3) / S.level.dives; }

  for (const s of shots) {
    if (!s.live) continue;
    const b = S.bugs.find((o) => !o.dead && Math.abs(o.x - s.x) < 19 && Math.abs(o.y - s.y) < 18);
    if (b) { s.live = false; hitBug(b); }
  }
  S.bugs = S.bugs.filter((b) => !b.dead);
  for (const p of stings) if (p.live && Math.hypot(p.x - S.x, p.y - S.y) < (p.slow ? 18 : 15)) { p.live = false; loseLife(); }
  for (const b of S.bugs) if (Math.hypot(b.x - S.x, b.y - S.y) < 27 && S.safe <= 0) { hitBug(b); loseLife(); }
  for (const p of S.pollen) {
    p.y += 110 * dt;
    if (Math.hypot(p.x - S.x, p.y - S.y) < 32) {
      p.taken = true;
      S.score += 50;
      if (S.power < 3) { S.power++; floatText('Stronger!', S.x, S.y - 30, '#fff3a8'); }
      sound.tone(660, 0.2, 'triangle', 0.2, 1320);
    }
  }
  S.pollen = S.pollen.filter((p) => !p.taken && p.y < H + 20);
  if (game.state !== 'playing' || S.bugs.length) return;

  S.pause += dt;
  if (S.pause < 0.8) return;
  S.pause = 0;
  S.wave++;
  if (S.wave < S.level.waves.length) { startWave(); return; }
  S.wave--;
  S.score += S.lives * 100;
  endLevel({ stars: starsFor(S.lives, S.time, S.level.par), score: S.score, title: 'The garden is safe', reason: `Time ${formatTime(S.time)} · par ${formatTime(S.level.par)}` });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') fire(); }

/** A mouse leads the ladybird; a finger drags it from wherever it touches, so it never hides it. */
function onPointer(type, x, y, kind) {
  if (type === 'down') { S.dragging = true; S.grab = { x: S.x - x, y: S.y - y }; }
  if (type === 'up') { S.dragging = false; if (kind !== 'mouse') S.aim = null; return; }
  if (kind === 'mouse') S.aim = { x, y: Math.max(y, 420) };
  else if (S.dragging) S.aim = { x: x + S.grab.x, y: y + S.grab.y };
}

const hudValues = () => [['Score', S.score], ['Wave', `${S.wave + 1}/${S.level.waves.length}`], ['Time', formatTime(S.time)], ['Lives', '●'.repeat(Math.max(0, S.lives))]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function wing(c, x, y, rx, ry, angle, color) {
  c.fillStyle = color;
  c.beginPath(); c.ellipse(x, y, rx, ry, angle, 0, 6.3); c.fill();
}

function drawBug(c, b, time) {
  const flap = reduceMotion ? 0.3 : Math.sin(time * 40 + b.home.x) * 0.35;
  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.mode === 'line' ? 0 : b.angle);
  const hit = b.flash > 0;
  if (b.kind === 'm') {
    const open = 0.75 + (reduceMotion ? 0 : Math.sin(time * 12 + b.home.x) * 0.25);
    wing(c, -11 * open, -3, 13 * open, 11, 0.4, hit ? '#fff' : '#c7b6e6'); wing(c, 11 * open, -3, 13 * open, 11, -0.4, hit ? '#fff' : '#c7b6e6');
    wing(c, -8 * open, 9, 8 * open, 8, 0, '#9d86cc'); wing(c, 8 * open, 9, 8 * open, 8, 0, '#9d86cc');
    c.fillStyle = '#5b4a7d'; c.fillRect(-2.5, -11, 5, 23);
  } else if (b.kind === 'f') {
    c.fillStyle = 'rgba(200,255,120,.22)'; circle(c, 0, 7, 21); c.fill();
    wing(c, -10, -4, 9, 5, 0.6 + flap, 'rgba(230,255,240,.65)'); wing(c, 10, -4, 9, 5, -0.6 - flap, 'rgba(230,255,240,.65)');
    c.fillStyle = '#3a3f2a'; c.beginPath(); c.ellipse(0, -4, 6, 10, 0, 0, 6.3); c.fill();
    c.fillStyle = '#d8ff7a'; circle(c, 0, 8, 7); c.fill();
  } else {
    const big = b.kind === 'h' ? 1.25 : 1;
    c.scale(big, big);
    wing(c, -12, -5, 11, 6, 0.5 + flap, 'rgba(235,245,255,.7)'); wing(c, 12, -5, 11, 6, -0.5 - flap, 'rgba(235,245,255,.7)');
    c.fillStyle = hit ? '#fff' : KINDS[b.kind].color; c.beginPath(); c.ellipse(0, 2, 8, 14, 0, 0, 6.3); c.fill();
    c.fillStyle = '#2a2018'; for (const y of [-3, 3, 9]) c.fillRect(-7.5, y, 15, 3);
    circle(c, 0, -11, 6); c.fill();
    c.fillStyle = '#fff'; circle(c, -3, -10, 2); c.fill(); circle(c, 3, -10, 2); c.fill();
  }
  c.restore();
}

function drawLadybird(c, time) {
  const flap = reduceMotion ? 0.2 : Math.sin(time * 45) * 0.25;
  c.save();
  c.translate(S.x, S.y);
  c.rotate(S.tilt * 0.3);
  wing(c, -16, 6, 15, 7, -0.5 + flap, 'rgba(240,250,255,.6)'); wing(c, 16, 6, 15, 7, 0.5 - flap, 'rgba(240,250,255,.6)');
  c.fillStyle = '#1c1a1f'; circle(c, 0, -13, 8); c.fill();
  c.fillStyle = '#d3263f'; circle(c, 0, 2, 15); c.fill();
  c.fillStyle = '#1c1a1f'; c.fillRect(-1.2, -12, 2.4, 29);
  for (const [x, y] of [[-7, -3], [7, -3], [-8, 7], [8, 7]]) { circle(c, x, y, 3); c.fill(); }
  c.fillStyle = '#fff'; circle(c, -3.5, -15, 2.2); c.fill(); circle(c, 3.5, -15, 2.2); c.fill();
  c.restore();
}

function drawGame(c, time) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#13233f'); g.addColorStop(0.6, '#1b4742'); g.addColorStop(1, '#1f5136');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,250,220,.12)'; circle(c, 440, 90, 78); c.fill();
  c.fillStyle = '#fbf4d6'; circle(c, 440, 90, 46); c.fill();
  // Leaves on both sides drift slowly past
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    const y = (i * 75 + (reduceMotion ? 0 : S.time * 22)) % 900 - 90;
    wing(c, side < 0 ? 4 : W - 4, y, 74, 21, side * (0.5 + (i % 3) * 0.2), i % 3 ? '#1d5a3d' : '#256b48');
  }
  // Flowers along the bottom
  for (let i = 0; i < 9; i++) {
    const x = 30 + i * 60;
    const y = H - 16 - (i * 37) % 26;
    c.strokeStyle = '#2f7d4f'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, H); c.lineTo(x, y); c.stroke();
    for (let k = 0; k < 5; k++) wing(c, x + Math.cos(k * 1.257) * 9, y + Math.sin(k * 1.257) * 9, 7, 7, 0, ['#e87ba4', '#f3a35c', '#b58ae0'][i % 3]);
    c.fillStyle = '#ffe28a'; circle(c, x, y, 5); c.fill();
  }

  for (const p of S.pollen) {
    c.fillStyle = 'rgba(255,220,90,.3)'; circle(c, p.x, p.y, 18); c.fill();
    c.fillStyle = '#ffd84a'; circle(c, p.x, p.y, 10); c.fill();
    c.fillStyle = '#fff6c9'; circle(c, p.x - 3, p.y - 3, 3); c.fill();
  }
  for (const b of S.bugs) if (b.mode !== 'enter' || b.t >= 0) drawBug(c, b, time);
  c.fillStyle = '#fff3a8';
  for (const s of shots) if (s.live) { c.beginPath(); c.ellipse(s.x, s.y, 3, 9, 0, 0, 6.3); c.fill(); }
  for (const p of stings) {
    if (!p.live) continue;
    c.fillStyle = p.slow ? '#e3d5ff' : '#ff8a5c';
    circle(c, p.x, p.y, p.slow ? 8 : 5); c.fill();
    c.fillStyle = '#fff'; circle(c, p.x, p.y, p.slow ? 4 : 2.2); c.fill();
  }
  if (S.safe <= 0 || Math.floor(S.safe * 10) % 2 === 0) drawLadybird(c, time);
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
