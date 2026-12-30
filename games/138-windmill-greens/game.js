/* =========================================================
   138 · WINDMILL GREENS: game.js
   Mini golf in a garden: sails, toadstools, ponds, rolling
   logs and mole tunnels. Plain JavaScript and canvas.

   Sections: 1 holes → 2 helpers and sound → 3 the course
             → 4 the ball → 5 controls → 6 drawing
             → 7 shared shell (saving, screens, input, loop)
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'windmill-greens', font: 'Georgia, "Noto Serif", "Times New Roman", serif' };

/* ---------------------------------------------------------
   1. Holes. All positions are in game units (480 × 700).
     lawn: corners of the green   walls: [x1, y1, x2, y2]
     bumpers: [x, y, radius]      mills: turning sails (spin in radians/s)
     logs: rolling logs that slide left and right
     water / sand: [x, y, w, h]   slopes: [x, y, w, h, push x, push y]
     pipes: mole tunnels (in → out, the ball leaves in direction dir)
   --------------------------------------------------------- */
const box = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
const LEVELS = [
  { name: 'The Front Lawn', text: 'Drag back from anywhere and let go to putt. Pick up the golden clover on the way.', par: 2,
    lawn: box(140, 60, 340, 640), start: [240, 580], hole: [240, 140], clover: [200, 340] },
  { name: 'Round the Corner', text: 'The green bends. Bank off the wooden edge or take two easy strokes.', par: 3,
    lawn: [[60, 60], [420, 60], [420, 640], [260, 640], [260, 220], [60, 220]], start: [340, 590], hole: [120, 140], clover: [385, 100] },
  { name: 'Toadstool Patch', text: 'Red toadstools are springy: the ball bounces off them faster than it came.', par: 3,
    lawn: box(80, 50, 400, 650), start: [240, 600], hole: [240, 100], clover: [115, 230],
    bumpers: [[240, 420, 26], [170, 310, 24], [310, 310, 24], [240, 200, 24]] },
  { name: 'The Little Windmill', text: 'Watch the sails turn and putt when the way is clear.', par: 3,
    lawn: box(100, 50, 380, 650), start: [240, 590], hole: [240, 130], clover: [340, 240],
    walls: [[100, 360, 196, 360], [284, 360, 380, 360]], mills: [{ x: 240, y: 310, len: 74, blades: 4, spin: 1.3 }] },
  { name: 'Duck Pond', text: 'A ball in the water goes back where it was, and costs one extra stroke.', par: 3,
    lawn: box(60, 50, 420, 650), start: [140, 580], hole: [140, 130], clover: [330, 350],
    water: [[60, 300, 230, 100], [370, 300, 50, 100]] },
  { name: 'Sandy Bunkers', text: 'Sand stops a ball quickly. Go round it, or hit much harder.', par: 3,
    lawn: box(80, 50, 400, 650), start: [240, 600], hole: [300, 120], clover: [120, 300],
    sand: [[80, 420, 210, 80], [190, 250, 210, 80], [80, 100, 100, 100]], bumpers: [[345, 440, 20]] },
  { name: 'Rolling Hillside', text: 'Arrows show which way the ground leans. The ball curves downhill.', par: 3,
    lawn: box(90, 50, 390, 650), start: [240, 600], hole: [170, 130], clover: [340, 220],
    slopes: [[90, 440, 300, 80, 0, 230], [90, 260, 300, 120, 240, 0]] },
  { name: 'Rolling Logs', text: 'Two logs roll from side to side. Time your putt.', par: 3,
    lawn: box(100, 50, 380, 650), start: [240, 600], hole: [240, 110], clover: [135, 350],
    logs: [{ x: 240, y: 440, w: 110, range: 80, speed: 1.3, phase: 0 }, { x: 240, y: 260, w: 110, range: 80, speed: 1.7, phase: 2 }] },
  { name: 'Mole Tunnels', text: 'A fence shuts off the flag. Only the moles know the way through.', par: 3,
    lawn: box(60, 50, 420, 650), start: [240, 600], hole: [350, 110], clover: [110, 130],
    walls: [[60, 350, 420, 350]], water: [[250, 190, 170, 50]],
    pipes: [{ in: [360, 430], out: [130, 310], dir: -1.5708 }, { in: [110, 430], out: [370, 320], dir: 3.1416 }] },
  { name: 'The Great Windmill', text: 'Ponds, toadstools and the biggest sails in the county. Good luck!', par: 4,
    lawn: box(60, 50, 420, 650), start: [240, 610], hole: [240, 100], clover: [95, 200],
    water: [[60, 420, 120, 80], [300, 420, 120, 80]], bumpers: [[135, 320, 20], [345, 320, 20]],
    mills: [{ x: 240, y: 230, len: 92, blades: 4, spin: -1.1 }], sand: [[300, 70, 70, 70]] },
];
const EXTRA = null;
const strokeLimit = (level) => level.par + 4;
const starRules = (level) => [`Sink the ball within ${strokeLimit(level)} strokes`, `Finish in par (${level.par}) or better`, 'Pick up the golden clover'];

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
   3. The course
   --------------------------------------------------------- */
const R = 8;                  // radius of the ball
const WALL = 4;               // half thickness of walls, sails and logs
const CUP = 13;               // radius of the hole
const SUBSTEPS = 4;           // small moves, so a fast ball never jumps through a wall
let S = null;

function setupLevel(level) {
  const lawn = level.lawn;
  S = {
    level,
    walls: lawn.map((p, i) => [...p, ...lawn[(i + 1) % lawn.length]]).concat(level.walls || []),
    ball: { x: level.start[0], y: level.start[1], vx: 0, vy: 0 },
    last: { x: level.start[0], y: level.start[1] },
    clover: false, strokes: 0, time: 0, moving: false, sunk: false, still: 0, rolling: 0,
    aim: -Math.PI / 2, power: 0.5, held: 0, drag: null, splash: null,
  };
}

const inRect = (p, r) => p.x > r[0] && p.x < r[0] + r[2] && p.y > r[1] && p.y < r[1] + r[3];
const inAny = (p, list) => !!list && list.some((r) => inRect(p, r));
const logX = (log, t) => log.x + Math.sin(t * log.speed + log.phase) * log.range;

/* ---------------------------------------------------------
   4. The ball
   --------------------------------------------------------- */
/** Bounce the ball off a point of something solid that itself moves with speed (ux, uy). */
function bounce(px, py, reach, ux, uy, spring) {
  const b = S.ball;
  const dx = b.x - px;
  const dy = b.y - py;
  const d = Math.hypot(dx, dy);
  if (d >= reach || d === 0) return 0;
  const nx = dx / d;
  const ny = dy / d;
  b.x = px + nx * reach;
  b.y = py + ny * reach;
  const hit = (b.vx - ux) * nx + (b.vy - uy) * ny;        // speed towards the thing
  if (hit >= 0) return 0;
  b.vx -= (1 + spring) * hit * nx;
  b.vy -= (1 + spring) * hit * ny;
  S.moving = true;
  return -hit;
}

/** Nearest point on the line from (x1, y1) to (x2, y2). */
function nearest(x1, y1, x2, y2, p) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = clamp(((p.x - x1) * dx + (p.y - y1) * dy) / (dx * dx + dy * dy), 0, 1);
  return [x1 + dx * t, y1 + dy * t];
}

function collide() {
  const level = S.level;
  const b = S.ball;
  let knock = 0;
  for (const w of S.walls) {
    const [px, py] = nearest(w[0], w[1], w[2], w[3], b);
    knock = Math.max(knock, bounce(px, py, R + WALL, 0, 0, 0.8));
  }
  for (const [x, y, r] of level.bumpers || []) {
    const hit = bounce(x, y, R + r, 0, 0, 1);
    if (hit > 0) {
      const s = Math.hypot(b.vx, b.vy);
      const faster = clamp(s * 1.15, 160, 800) / s;
      b.vx *= faster; b.vy *= faster;
      sound.tone(240, 0.12, 'sine', 0.2, 480);
    }
  }
  for (const m of level.mills || []) {
    knock = Math.max(knock, bounce(m.x, m.y, R + 15, 0, 0, 0.7));
    for (let i = 0; i < m.blades; i++) {
      const a = S.time * m.spin + i * Math.PI * 2 / m.blades;
      const [px, py] = nearest(m.x, m.y, m.x + Math.cos(a) * m.len, m.y + Math.sin(a) * m.len, b);
      // a point on a turning sail moves sideways: faster the farther from the middle
      knock = Math.max(knock, bounce(px, py, R + WALL, -(py - m.y) * m.spin, (px - m.x) * m.spin, 0.6));
    }
  }
  for (const log of level.logs || []) {
    const x = logX(log, S.time);
    const [px, py] = nearest(x - log.w / 2, log.y, x + log.w / 2, log.y, b);
    const ux = Math.cos(S.time * log.speed + log.phase) * log.range * log.speed;
    knock = Math.max(knock, bounce(px, py, R + 7, ux, 0, 0.6));
  }
  if (knock > 90) sound.tone(170 + Math.min(200, knock / 3), 0.06, 'triangle', 0.14);
}

function shoot(angle, power) {
  if (S.moving || S.sunk || game.state !== 'playing') return false;
  const speed = 100 + clamp(power, 0.08, 1) * 800;
  S.last = { x: S.ball.x, y: S.ball.y };
  S.ball.vx = Math.cos(angle) * speed;
  S.ball.vy = Math.sin(angle) * speed;
  S.strokes++;
  S.moving = true;
  S.still = 0;
  S.rolling = 0;
  sound.tone(150, 0.08, 'square', 0.18, 90);
  return true;
}

function roll(h) {
  const level = S.level;
  const b = S.ball;
  if (S.moving) {
    let steep = false;
    for (const s of level.slopes || []) {
      if (!inRect(b, s)) continue;
      steep = true;
      b.vx += s[4] * h;
      b.vy += s[5] * h;
    }
    const sandy = inAny(b, level.sand);
    const speed = Math.hypot(b.vx, b.vy);
    const slower = Math.max(0, speed - (sandy ? 700 + speed * 2.2 : 130 + speed * 0.55) * h);
    if (speed > 0) { b.vx *= slower / speed; b.vy *= slower / speed; }
    b.x += b.vx * h;
    b.y += b.vy * h;
    S.still = slower < (steep ? 16 : 7) ? S.still + h : 0;
    S.rolling += h;
  }
  collide();
}

/** Water, tunnels and the cup: checked after every small move. */
function places(h) {
  const level = S.level;
  const b = S.ball;
  if (!S.clover && Math.hypot(b.x - level.clover[0], b.y - level.clover[1]) < R + 11) {
    S.clover = true;
    burst(level.clover[0], level.clover[1], '#ffd84d', 16, 150, 4);
    floatText('Clover!', level.clover[0], level.clover[1] - 16, '#fff3b0');
    sound.tone(660, 0.25, 'sine', 0.2, 1320);
  }
  if (!S.moving) return;
  if (inAny(b, level.water)) {
    sound.noise(0.35, 0.35, 900);
    burst(b.x, b.y, '#bfe9ff', 18, 150, 4);
    floatText('Splash! +1', clamp(b.x, 80, W - 80), b.y - 14, '#e8f7ff');
    S.strokes++;
    Object.assign(b, { x: S.last.x, y: S.last.y, vx: 0, vy: 0 });
    stopBall();
    return;
  }
  for (const p of level.pipes || []) {
    if (Math.hypot(b.x - p.in[0], b.y - p.in[1]) < 16) {
      const speed = clamp(Math.hypot(b.vx, b.vy), 220, 520);
      b.x = p.out[0]; b.y = p.out[1];
      b.vx = Math.cos(p.dir) * speed; b.vy = Math.sin(p.dir) * speed;
      sound.tone(500, 0.3, 'sine', 0.2, 150);
    }
  }
  const dx = level.hole[0] - b.x;
  const dy = level.hole[1] - b.y;
  const d = Math.hypot(dx, dy);
  const speed = Math.hypot(b.vx, b.vy);
  if (d < CUP && speed < 380) { sink(); return; }
  if (d < CUP + 7 && d > 0) { b.vx += dx / d * 500 * h; b.vy += dy / d * 500 * h; }   // the rim pulls a little
}

function stopBall() {
  S.moving = false;
  S.ball.vx = S.ball.vy = 0;
  if (S.strokes >= strokeLimit(S.level)) {
    endLevel({ stars: 0, score: 0, title: 'Out of strokes', reason: `${S.strokes} strokes, and the ball is still on the lawn` });
  }
}

const starsFor = (strokes, par, clover) => 1 + (strokes <= par ? 1 : 0) + (clover ? 1 : 0);
const NAMES = ['Ace! Hole in one', 'Lovely putt', 'Hole out'];

function sink() {
  const level = S.level;
  S.sunk = true;
  S.moving = false;
  Object.assign(S.ball, { x: level.hole[0], y: level.hole[1], vx: 0, vy: 0 });
  burst(level.hole[0], level.hole[1], '#ffffff', 24, 190, 4);
  sound.tone(880, 0.15, 'sine', 0.25, 300);
  if (S.strokes > strokeLimit(level)) { stopBall(); return; }
  const under = level.par - S.strokes;
  endLevel({
    stars: starsFor(S.strokes, level.par, S.clover),
    score: (level.par + 5 - S.strokes) * 200 + (S.clover ? 300 : 0),
    title: NAMES[S.strokes === 1 ? 0 : under >= 0 ? 1 : 2],
    reason: `${S.strokes} ${S.strokes === 1 ? 'stroke' : 'strokes'} on a par ${level.par}`,
  });
}

/* ---------------------------------------------------------
   5. Controls
   --------------------------------------------------------- */
function updateGame(dt) {
  if (!S.sunk && !S.moving) {
    const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    S.held = turn ? S.held + dt : 0;
    S.aim += turn * Math.min(2.6, 0.35 + S.held * 2.2) * dt;        // slow at first, for fine aim
    S.power = clamp(S.power + ((keys.up ? 1 : 0) - (keys.down ? 1 : 0)) * 0.6 * dt, 0.08, 1);
  }
  const h = dt / SUBSTEPS;
  for (let i = 0; i < SUBSTEPS && !S.sunk && game.state === 'playing'; i++) {
    S.time += h;
    roll(h);
    places(h);
    if (S.moving && (S.still > 0.35 || S.rolling > 14)) stopBall();
  }
}

const onKey = () => false;
function onPress(action) { if (action === 'fire') shoot(S.aim, S.power); }

/** Drag back like a slingshot: the ball flies the other way. */
function onPointer(type, x, y) {
  if (type === 'down') { S.drag = { x, y, pulled: false }; return; }
  if (!S.drag) return;
  const dx = S.drag.x - x;
  const dy = S.drag.y - y;
  const length = Math.hypot(dx, dy);
  S.drag.pulled = length > 14;
  if (S.drag.pulled) {
    S.aim = Math.atan2(dy, dx);
    S.power = clamp(length / 190, 0.08, 1);
  }
  if (type === 'up') {
    if (S.drag.pulled) shoot(S.aim, S.power);
    S.drag = null;
  }
}

const hudValues = () => [['Par', S.level.par], ['Strokes', S.strokes + '/' + strokeLimit(S.level)], ['Power', Math.round(S.power * 100) + '%'], ['Clover', S.clover ? '🍀' : '–']];

/* ---------------------------------------------------------
   6. Drawing
   --------------------------------------------------------- */
function lawnPath(c) {
  c.beginPath();
  S.level.lawn.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

function drawGarden(c) {
  c.fillStyle = '#2f5d3a';
  c.fillRect(0, 0, W, H);
  // flower beds round the lawn: the same places every time
  const petals = ['#ff8fa3', '#ffd166', '#f4f1de', '#c8a2ff'];
  for (let i = 0; i < 130; i++) {
    const x = (i * 197 + 31) % W;
    const y = (i * 331 + i * i * 7) % H;
    c.fillStyle = i % 3 ? '#3b7247' : '#27502f';
    circle(c, x, y, 9 + (i % 5) * 2); c.fill();
    if (i % 4 === 0) {
      c.fillStyle = petals[i % 16 / 4 | 0];
      for (let k = 0; k < 5; k++) { circle(c, x + Math.cos(k * 1.256) * 4, y + Math.sin(k * 1.256) * 4, 2.6); c.fill(); }
      c.fillStyle = '#e07a1f'; circle(c, x, y, 2); c.fill();
    }
  }
}

function drawGame(c, time) {
  const level = S.level;
  drawGarden(c);
  lawnPath(c);
  c.fillStyle = '#79c267';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = 'rgba(255,255,255,.09)';
  for (let y = 0; y < H; y += 56) c.fillRect(0, y, W, 28);          // mowing stripes
  for (const [x, y, w, h] of level.sand || []) {
    c.fillStyle = '#e9d29a'; roundRect(c, x, y, w, h, 18); c.fill();
    c.fillStyle = '#c9a866';
    for (let i = 0; i < w * h / 320; i++) c.fillRect(x + 6 + (i * 47) % (w - 12), y + 6 + (i * 29) % (h - 12), 2, 2);
  }
  for (const [x, y, w, h] of level.water || []) {
    c.fillStyle = '#3f9fd6'; c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5;
    const sway = reduceMotion ? 0 : Math.sin(time * 2) * 4;
    for (let wy = y + 16; wy < y + h - 4; wy += 24) {
      for (let wx = x + 10; wx < x + w - 20; wx += 46) { c.beginPath(); c.arc(wx + 10 + sway, wy, 10, 0.25 * Math.PI, 0.75 * Math.PI); c.stroke(); }
    }
  }
  for (const [x, y, w, h, ax, ay] of level.slopes || []) {
    c.fillStyle = 'rgba(20,70,30,.22)'; c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3;
    const a = Math.atan2(ay, ax);
    const flow = reduceMotion ? 0 : (time * 18) % 14;
    for (let px = x + 30; px < x + w; px += 60) {
      for (let py = y + 24; py < y + h; py += 46) {
        c.save(); c.translate(px, py); c.rotate(a);
        c.beginPath(); c.moveTo(flow - 12, -8); c.lineTo(flow - 4, 0); c.lineTo(flow - 12, 8); c.stroke();
        c.restore();
      }
    }
  }
  c.restore();

  // tee and cup
  c.fillStyle = 'rgba(255,255,255,.35)'; roundRect(c, level.start[0] - 22, level.start[1] - 12, 44, 24, 6); c.fill();
  const [hx, hy] = level.hole;
  c.fillStyle = '#143d1f'; circle(c, hx, hy, CUP + 2); c.fill();
  c.fillStyle = '#06150a'; circle(c, hx, hy + 1, CUP - 2); c.fill();

  // mole tunnels
  (level.pipes || []).forEach((p, i) => {
    const color = i ? '#8e5fc4' : '#d1663b';
    for (const [[x, y], into] of [[p.in, true], [p.out, false]]) {
      c.fillStyle = '#6b4a2f'; circle(c, x, y, 19); c.fill();
      c.fillStyle = '#1d120a'; circle(c, x, y, 12); c.fill();
      c.strokeStyle = color; c.lineWidth = 4; circle(c, x, y, 17); c.stroke();
      c.fillStyle = '#fff'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center';
      c.fillText(into ? String(i + 1) : '↥', x, y + 5);
    }
  });

  if (!S.clover) {
    const [x, y] = level.clover;
    const grow = reduceMotion ? 1 : 1 + Math.sin(time * 4) * 0.08;
    c.fillStyle = '#ffd84d'; c.strokeStyle = '#7a5b00'; c.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) { circle(c, x + Math.cos(k * Math.PI / 2 + 0.78) * 6 * grow, y + Math.sin(k * Math.PI / 2 + 0.78) * 6 * grow, 6 * grow); c.fill(); c.stroke(); }
    c.fillStyle = '#fff6c2'; circle(c, x, y, 3); c.fill();
  }

  // wooden edges
  c.lineCap = 'round';
  for (const [color, width, lift] of [['rgba(0,0,0,.28)', 11, 4], ['#a5673f', 10, 0], ['#d79a63', 4, -1.5]]) {
    c.strokeStyle = color; c.lineWidth = width;
    for (const w of S.walls) { c.beginPath(); c.moveTo(w[0], w[1] + lift); c.lineTo(w[2], w[3] + lift); c.stroke(); }
  }

  for (const [x, y, r] of level.bumpers || []) {
    c.fillStyle = 'rgba(0,0,0,.25)'; circle(c, x + 3, y + 5, r); c.fill();
    c.fillStyle = '#d8382f'; circle(c, x, y, r); c.fill();
    c.strokeStyle = '#8f1f1a'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#fff5e8';
    for (const [dx, dy, s] of [[-0.4, -0.35, 0.22], [0.35, -0.15, 0.17], [-0.1, 0.4, 0.2]]) { circle(c, x + dx * r, y + dy * r, s * r); c.fill(); }
  }

  for (const log of level.logs || []) {
    const x = logX(log, S.time) - log.w / 2;
    c.fillStyle = '#7a4a25'; roundRect(c, x - 7, log.y - 9, log.w + 14, 18, 9); c.fill();
    c.strokeStyle = '#4e2e15'; c.lineWidth = 2; c.stroke();
    c.beginPath(); for (let i = 16; i < log.w - 10; i += 24) { c.moveTo(x + i, log.y - 4); c.lineTo(x + i + 12, log.y - 4); c.moveTo(x + i - 6, log.y + 3); c.lineTo(x + i + 4, log.y + 3); } c.stroke();
    c.fillStyle = '#d7a56a'; circle(c, x + 1, log.y, 6); c.fill();
  }

  for (const m of level.mills || []) {
    c.fillStyle = 'rgba(0,0,0,.2)'; circle(c, m.x + 4, m.y + 7, 24); c.fill();
    for (let i = 0; i < m.blades; i++) {
      c.save();
      c.translate(m.x, m.y);
      c.rotate(S.time * m.spin + i * Math.PI * 2 / m.blades);
      c.fillStyle = '#f7efd8'; c.fillRect(14, -WALL - 1, m.len - 14 + WALL, WALL * 2 + 2);
      c.strokeStyle = '#8b5a33'; c.lineWidth = 1.5; c.strokeRect(14, -WALL - 1, m.len - 14 + WALL, WALL * 2 + 2);
      c.beginPath(); for (let x = 24; x < m.len; x += 11) { c.moveTo(x, -WALL); c.lineTo(x, WALL); } c.stroke();
      c.restore();
    }
    c.fillStyle = '#b8452f'; circle(c, m.x, m.y, 16); c.fill();
    c.strokeStyle = '#f7efd8'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#3a2418'; circle(c, m.x, m.y, 4); c.fill();
  }

  // the flag leans out of the way when the ball comes near
  const near = Math.hypot(S.ball.x - hx, S.ball.y - hy) < 50;
  c.globalAlpha = near ? 0.35 : 1;
  c.strokeStyle = '#f7efd8'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx, hy - 42); c.stroke();
  const flap = reduceMotion ? 0 : Math.sin(time * 5) * 2.5;
  c.fillStyle = '#e4572e';
  c.beginPath(); c.moveTo(hx + 1, hy - 42); c.lineTo(hx + 26, hy - 35 + flap); c.lineTo(hx + 1, hy - 26); c.fill();
  c.globalAlpha = 1;

  const b = S.ball;
  if (!S.moving && !S.sunk && (game.state === 'playing' || game.state === 'menu' || game.state === 'intro')) {
    const length = 30 + S.power * 130;
    c.fillStyle = `hsl(${Math.round(60 - S.power * 60)}, 95%, 62%)`;
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1;
    for (let d = 18; d < length; d += 13) { circle(c, b.x + Math.cos(S.aim) * d, b.y + Math.sin(S.aim) * d, 3.5 - d / length); c.fill(); c.stroke(); }
    if (S.drag && S.drag.pulled) {
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - Math.cos(S.aim) * S.power * 90, b.y - Math.sin(S.aim) * S.power * 90); c.stroke();
    }
  }
  const small = S.sunk ? 0.65 : 1;
  c.fillStyle = 'rgba(0,0,0,.3)'; circle(c, b.x + 2, b.y + 3, R * small); c.fill();
  c.fillStyle = '#fdfdf6'; circle(c, b.x, b.y, R * small); c.fill();
  c.fillStyle = '#cfd4c4'; circle(c, b.x + 2, b.y + 2, 1.5); c.fill(); circle(c, b.x - 2, b.y + 3, 1.2); c.fill(); circle(c, b.x + 3, b.y - 2, 1.2); c.fill();

  c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center';
  if (game.state === 'playing' && S.strokes === 0) {
    c.fillStyle = 'rgba(20,40,24,.85)'; roundRect(c, 16, H - 26, W - 32, 23, 11); c.fill();
    c.fillStyle = '#fff'; c.fillText('Drag back and let go, or aim with the arrows and press Space', W / 2, H - 9);
  }
}

/* ---------------------------------------------------------
   7. Shared shell. Saving: unlocked level, stars and best score per level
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
