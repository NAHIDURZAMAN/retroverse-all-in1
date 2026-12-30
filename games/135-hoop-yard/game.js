/* =========================================================
   135 · HOOP YARD: game.js
   Basketball shooting in a back yard at sunset: pull, aim, arc.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the yard and the ball
             → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 660;
const INFO = { id: 'hoop-yard', font: '"Arial Rounded MT Bold", "Nunito", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. need: baskets to make · balls: shots you have
   miss: misses allowed for the second star · goal: the third star
   spots: where you shoot from (x), in turn · rimY: height of the rim
   slide / lift: the hoop moves [distance, speed] · wind: sideways push (px/s²)
   guard: a swatting scarecrow · bank: only shots off the board count
   clock: seconds per shot · guide: length of the aiming dots (seconds)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Chalk Line', text: 'Pull back and let go, like a catapult. The dots show the start of the arc.', need: 3, balls: 8, miss: 2, goal: { type: 'swish', n: 1 }, spots: [190], rimY: 290, guide: 0.6 },
  { name: 'Step Back', text: 'The chalk mark moves after each shot.', need: 4, balls: 9, miss: 2, goal: { type: 'swish', n: 2 }, spots: [200, 130, 165], rimY: 280, guide: 0.5 },
  { name: 'Far Fence', text: 'Long shots from the fence. High arcs drop in best.', need: 4, balls: 9, miss: 3, goal: { type: 'streak', n: 3 }, spots: [60, 90], rimY: 270, guide: 0.45 },
  { name: 'Off the Wood', text: 'Only shots that touch the backboard count here.', need: 4, balls: 10, miss: 3, goal: { type: 'streak', n: 3 }, spots: [150, 110, 200], rimY: 290, bank: true, guide: 0.5 },
  { name: 'Washing Line', text: 'The hoop rides up and down. Time your release.', need: 4, balls: 9, miss: 3, goal: { type: 'swish', n: 2 }, spots: [150, 100], rimY: 270, lift: [55, 1.1], guide: 0.4 },
  { name: 'Windy Roof', text: 'The wind pushes the ball. Watch the flag.', need: 5, balls: 11, miss: 3, goal: { type: 'swish', n: 2 }, spots: [160, 90, 130], rimY: 275, wind: 90, guide: 0.4 },
  { name: 'Old Scarecrow', text: 'The scarecrow swats low shots. Arc over it.', need: 5, balls: 10, miss: 3, goal: { type: 'streak', n: 3 }, spots: [100, 140, 70], rimY: 270, guard: { x: 255, top: 340, amp: 60, speed: 1.6 }, guide: 0.4 },
  { name: 'Ice Cart', text: 'The hoop rolls to and fro. Shoot where it will be.', need: 5, balls: 11, miss: 3, goal: { type: 'swish', n: 2 }, spots: [110, 150], rimY: 280, slide: [50, 0.9], guide: 0.35 },
  { name: 'Storm Warning', text: 'A gusty wind that turns round, and a rolling hoop.', need: 5, balls: 12, miss: 4, goal: { type: 'streak', n: 3 }, spots: [130, 80, 170], rimY: 270, slide: [30, 0.8], wind: 120, gusts: true, guide: 0.3 },
  { name: 'Last Light', text: 'Everything at once, and nine seconds for each shot.', need: 6, balls: 13, miss: 4, goal: { type: 'swish', n: 2 }, spots: [90, 140, 60, 170], rimY: 265, lift: [30, 1], wind: 70, gusts: true, guard: { x: 265, top: 350, amp: 50, speed: 1.9 }, clock: 9, guide: 0.3 },
];
const EXTRA = null;
const goalText = (g) => (g.type === 'swish' ? `Make ${g.n} clean swish${g.n > 1 ? 'es' : ''}` : `Make ${g.n} in a row`);
const starRules = (level) => [`Make ${level.need} baskets with ${level.balls} balls`, `Miss ${level.miss} times or fewer`, goalText(level.goal)];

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
   The yard
   --------------------------------------------------------- */
const GRAVITY = 900;
const BALL = 13;
const RIM = 27;                  // half the width of the hoop
const HOOP_X = 380;
const FLOOR = H - 52;
const RELEASE_Y = H - 170;
const MIN_V = 420;
const MAX_V = 1020;
let S = null;

function setupLevel(level) {
  S = {
    level, used: 0, made: 0, misses: 0, swishes: 0, streak: 0, bestStreak: 0, score: 0, time: 0,
    angle: 58, power: 0.55, ball: null, wait: 0, wind: 0, clock: 0, drag: null, call: '', callTime: 0, net: 0,
  };
  newShot();
}

const spotX = () => S.level.spots[S.used % S.level.spots.length];

function newShot() {
  S.ball = null;
  const w = S.level.wind || 0;
  S.wind = S.level.gusts ? rand(0.5, 1) * w * (random() < 0.5 ? -1 : 1) : w * (S.used % 4 < 2 ? 1 : -1);
  S.clock = S.level.clock || 0;
}

/** Where the hoop is at a moment in time. */
function hoopAt(level, t) {
  return {
    x: HOOP_X + (level.slide ? Math.sin(t * level.slide[1]) * level.slide[0] : 0),
    y: level.rimY + (level.lift ? Math.sin(t * level.lift[1]) * level.lift[0] : 0),
  };
}

/** Top of the scarecrow's arms at a moment in time (null if there is none). */
const guardTop = (level, t) => (level.guard ? level.guard.top + Math.sin(t * level.guard.speed) * level.guard.amp : null);

function makeBall(x, angle, power) {
  const v = MIN_V + (MAX_V - MIN_V) * power;
  const a = angle * Math.PI / 180;
  return { x, from: x, y: RELEASE_Y, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, age: 0, rim: false, board: false, made: false, dead: false, spin: 0 };
}

/** Pushes the ball out of a point of a solid thing and bounces it. True on contact. */
function bounceOff(b, px, py, thick, keep) {
  const dx = b.x - px;
  const dy = b.y - py;
  const d = Math.hypot(dx, dy);
  if (d >= BALL + thick || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  b.x = px + nx * (BALL + thick);
  b.y = py + ny * (BALL + thick);
  const into = b.vx * nx + b.vy * ny;
  if (into < 0) { b.vx -= (1 + keep) * into * nx; b.vy -= (1 + keep) * into * ny; }
  return into < -40;
}

/**
 * Moves a ball by dt. The same function flies the real ball and the imagined ones.
 * Returns 'rim', 'board', 'guard', 'floor', 'basket' or null.
 */
function flyBall(level, b, t, wind, dt) {
  const py = b.y;
  b.age += dt;
  b.vx += wind * dt;
  b.vy += GRAVITY * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.spin += b.vx * dt / BALL;
  const h = hoopAt(level, t);
  let event = null;
  if (bounceOff(b, h.x + RIM + 9, clamp(b.y, h.y - 92, h.y + 14), 3, 0.65)) { event = 'board'; b.board = true; }
  for (const side of [-1, 1]) if (bounceOff(b, h.x + side * RIM, h.y, 3, 0.6)) { event = 'rim'; b.rim = true; }
  const top = guardTop(level, t);
  if (top !== null && bounceOff(b, level.guard.x, clamp(b.y, top, FLOOR), 9, 0.4)) event = 'guard';
  if (py > h.y && b.y <= h.y && Math.abs(b.x - h.x) < RIM) b.under = true;    // up through the net: that one won't count
  if (!b.made && !b.under && py < h.y && b.y >= h.y && Math.abs(b.x - h.x) < RIM - 4) {
    b.made = true;
    b.vx *= 0.3;
    b.vy *= 0.6;
    event = 'basket';
  }
  if (b.y > FLOOR - BALL) { b.y = FLOOR - BALL; if (b.vy > 60) event = 'floor'; b.vy *= -0.55; b.vx *= 0.8; if (!b.floor) b.floor = 0.001; }
  if (b.floor) b.floor += dt;
  if (b.floor > 0.5 || b.x < -30 || b.x > W + 30 || b.age > 6) b.dead = true;
  return event;
}

/** Flies an imagined shot: { made, swish, bank }. Used by the tests. */
function tryShot(angle, power) {
  const b = makeBall(spotX(), angle, power);
  let t = S.time;
  while (!b.dead && !b.made) { t += STEP; flyBall(S.level, b, t, S.wind, STEP); }
  return { made: b.made, swish: b.made && !b.rim && !b.board, bank: b.made && b.board };
}

function shoot() {
  if (game.state !== 'playing' || S.ball || S.wait > 0) return;
  S.ball = makeBall(spotX(), S.angle, S.power);
  S.used++;
  S.drag = null;
  sound.noise(0.1, 0.12, 900);
  sound.tone(240, 0.12, 'sine', 0.1, 420);
}

function say(text) { S.call = text; S.callTime = 1.3; }

function shotOver(scored, ball) {
  const L = S.level;
  if (scored) {
    const swish = !ball.rim && !ball.board;
    S.made++;
    S.streak++;
    S.bestStreak = Math.max(S.bestStreak, S.streak);
    if (swish) S.swishes++;
    const points = (swish ? 150 : 100) + (S.streak - 1) * 25 + Math.round((HOOP_X - ball.from) / 4);
    S.score += points;
    say(swish ? 'Swish!' : ball.board ? 'Off the wood!' : 'In!');
  } else {
    S.misses++;
    S.streak = 0;
    say(ball && ball.made && L.bank && !ball.board ? 'Use the board!' : 'Missed');
    sound.tone(200, 0.2, 'triangle', 0.15, 130);
  }
  if (S.made >= L.need) {
    const got = L.goal.type === 'swish' ? S.swishes : S.bestStreak;
    const stars = 1 + (S.misses <= L.miss ? 1 : 0) + (got >= L.goal.n ? 1 : 0);
    S.score += (L.balls - S.used) * 50;
    endLevel({ stars, score: S.score, title: 'Nothing but yard!', reason: `${S.made} baskets, ${S.misses} misses, ${S.swishes} swishes` });
  } else if (L.need - S.made > L.balls - S.used) {
    endLevel({ stars: 0, score: S.score, title: 'Out of balls', reason: `${S.made} of ${L.need} baskets` });
  }
}

/** The first basket counts (on bank levels, only off the board). */
const counts = (b) => !S.level.bank || b.board;

function updateGame(dt) {
  S.time += dt;
  S.callTime = Math.max(0, S.callTime - dt);
  S.net = Math.max(0, S.net - dt * 3);
  const turn = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
  const push = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  if (turn) S.angle = clamp(S.angle + turn * 30 * dt, 20, 85);
  if (push) S.power = clamp(S.power + push * 0.25 * dt, 0, 1);
  const b = S.ball;
  if (!b) {
    if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0) newShot(); return; }
    if (S.level.clock && (S.clock -= dt) <= 0) {
      S.used++;
      S.wait = 0.6;
      shotOver(false, null);
    }
    return;
  }
  const event = flyBall(S.level, b, S.time, S.wind, dt);
  if (event === 'rim') sound.tone(330, 0.12, 'square', 0.1, 300);
  else if (event === 'board') sound.noise(0.08, 0.3, 500);
  else if (event === 'guard') sound.noise(0.15, 0.25, 1500);
  else if (event === 'floor') sound.tone(110, 0.08, 'sine', 0.25, 60);
  else if (event === 'basket') {
    S.net = 1;
    sound.noise(0.25, 0.2, 2600);
    sound.tone(660, 0.16, 'triangle', 0.15, 990);
    burst(b.x, b.y + 8, '#ffd166', 14, 130, 4);
    if (counts(b)) { b.scored = true; shotOver(true, b); }
  }
  if (b.dead && game.state === 'playing') {
    if (!b.scored) shotOver(false, b);
    S.ball = null;
    S.wait = 0.25;
  }
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') shoot(); }
function onPointer(type, x, y) {
  if (type === 'down') S.drag = { x, y, pulled: false };
  if (!S.drag) return;
  const dx = S.drag.x - x;
  const dy = S.drag.y - y;
  const length = Math.hypot(dx, dy);
  if (type !== 'down' && length > 18) {
    S.drag.pulled = true;
    S.angle = clamp(Math.atan2(-dy, dx) * 180 / Math.PI, 20, 85);
    S.power = clamp((length - 20) / 180, 0, 1);
  }
  if (type === 'up') {
    if (S.drag.pulled && length > 18) shoot();
    S.drag = null;
  }
}

const hudValues = () => [['Baskets', S.made + '/' + S.level.need], ['Balls', S.level.balls - S.used], ['Misses', S.misses], S.level.clock ? ['Clock', Math.ceil(Math.max(0, S.clock))] : ['Score', S.score]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawBall(c, x, y, spin) {
  c.save();
  c.translate(x, y);
  c.rotate(spin);
  c.fillStyle = '#e8751a'; circle(c, 0, 0, BALL); c.fill();
  c.strokeStyle = '#4a2108'; c.lineWidth = 1.5; c.stroke();
  c.beginPath(); c.moveTo(-BALL, 0); c.lineTo(BALL, 0); c.moveTo(0, -BALL); c.lineTo(0, BALL); c.stroke();
  c.beginPath(); c.arc(-BALL * 1.2, 0, BALL, -0.9, 0.9); c.stroke();
  c.beginPath(); c.arc(BALL * 1.2, 0, BALL, Math.PI - 0.9, Math.PI + 0.9); c.stroke();
  c.restore();
}

function drawGame(c, time) {
  // Evening sky, roofs and a brick yard
  const sky = c.createLinearGradient(0, 0, 0, FLOOR);
  sky.addColorStop(0, '#1d3461'); sky.addColorStop(0.65, '#8d5a97'); sky.addColorStop(1, '#f4a259');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fbe8a6'; circle(c, 90, 110, 26); c.fill();
  c.fillStyle = '#3c2a52';
  [[0, 90], [70, 140], [150, 70], [230, 115], [320, 80], [400, 150]].forEach(([x, h]) => {
    c.fillRect(x, FLOOR - 90 - h, 72, h + 90);
    c.beginPath(); c.moveTo(x, FLOOR - 90 - h); c.lineTo(x + 36, FLOOR - 120 - h); c.lineTo(x + 72, FLOOR - 90 - h); c.fill();
  });
  c.fillStyle = '#8c3b32'; c.fillRect(0, FLOOR - 90, W, 90);
  c.strokeStyle = 'rgba(255,220,190,.25)'; c.lineWidth = 1;
  for (let row = 0; row < 5; row++) {
    c.beginPath(); c.moveTo(0, FLOOR - 90 + row * 18); c.lineTo(W, FLOOR - 90 + row * 18); c.stroke();
    for (let x = (row % 2) * 24; x < W; x += 48) { c.beginPath(); c.moveTo(x, FLOOR - 90 + row * 18); c.lineTo(x, FLOOR - 72 + row * 18); c.stroke(); }
  }
  c.fillStyle = '#4f5d75'; c.fillRect(0, FLOOR, W, H - FLOOR);
  c.fillStyle = '#f4f1de'; c.fillRect(0, FLOOR, W, 3);
  c.fillRect(spotX() - 14, FLOOR + 12, 28, 5);

  // Flag for the wind
  if (S.level.wind) {
    const dir = Math.sign(S.wind), len = 16 + Math.abs(S.wind) * 0.35;
    c.fillStyle = '#f4f1de'; c.fillRect(238, 66, 4, 60);
    c.fillStyle = '#ef476f';
    c.beginPath(); c.moveTo(240, 68); c.lineTo(240 + dir * len, 78 + (reduceMotion ? 0 : Math.sin(time * 9) * 3)); c.lineTo(240, 90); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center';
    c.fillText(`Wind ${dir > 0 ? '→' : '←'} ${Math.round(Math.abs(S.wind))}`, 240, 142);
  }

  // Hoop on its post
  const h = hoopAt(S.level, S.time);
  const bx = h.x + RIM + 9;
  c.fillStyle = '#2d3142'; c.fillRect(bx + 6, h.y - 20, 8, FLOOR - h.y + 20);
  c.fillStyle = '#c9a227'; c.fillRect(bx - 3, h.y - 92, 9, 106);
  c.fillStyle = '#f4f1de'; c.fillRect(bx - 3, h.y - 44, 3, 40);
  c.strokeStyle = '#f4f1de'; c.lineWidth = 1.5;
  const sway = S.net * 8 * (reduceMotion ? 0 : Math.sin(time * 30));
  for (let i = 0; i <= 5; i++) {
    const x = h.x - RIM + i * RIM * 2 / 5;
    c.beginPath(); c.moveTo(x, h.y); c.lineTo(h.x + (x - h.x) * 0.55 + sway, h.y + 36); c.stroke();
  }
  for (const y of [13, 26]) { c.beginPath(); c.moveTo(h.x - RIM * (1 - y / 80) + sway * y / 36, h.y + y); c.lineTo(h.x + RIM * (1 - y / 80) + sway * y / 36, h.y + y); c.stroke(); }

  // Scarecrow
  const top = guardTop(S.level, S.time);
  if (top !== null) {
    const x = S.level.guard.x;
    c.fillStyle = '#6b4226'; c.fillRect(x - 4, top, 8, FLOOR - top);
    c.fillStyle = '#e9c46a'; circle(c, x, top, 12); c.fill();
    c.fillStyle = '#2d3142'; c.fillRect(x - 15, top - 15, 30, 6); c.fillRect(x - 8, top - 26, 16, 12);
    c.fillStyle = '#2a9d8f'; roundRect(c, x - 14, top + 14, 28, 40, 6); c.fill();
  }

  // The shooter
  const sx = S.ball ? S.ball.from || spotX() : spotX();
  c.strokeStyle = '#1b1b2f'; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath();
  c.moveTo(sx - 30, FLOOR); c.lineTo(sx - 20, FLOOR - 40); c.lineTo(sx - 10, FLOOR);
  c.moveTo(sx - 20, FLOOR - 40); c.lineTo(sx - 20, FLOOR - 78);
  c.lineTo(sx - 4, RELEASE_Y + (S.ball ? -8 : 14));
  c.stroke();
  c.lineCap = 'butt';
  c.fillStyle = '#f2c9a0'; circle(c, sx - 22, FLOOR - 94, 13); c.fill();
  c.fillStyle = '#ef476f'; c.fillRect(sx - 35, FLOOR - 109, 26, 7);

  if (S.ball) drawBall(c, S.ball.x, S.ball.y, S.ball.spin);
  else {
    drawBall(c, spotX(), RELEASE_Y, 0);
    if (S.wait <= 0 && game.state === 'playing') {
      const ghost = makeBall(spotX(), S.angle, S.power);
      c.fillStyle = '#fff';
      for (let t = 0, i = 0; t < S.level.guide; t += STEP, i++) {
        ghost.vx += S.wind * STEP; ghost.vy += GRAVITY * STEP; ghost.x += ghost.vx * STEP; ghost.y += ghost.vy * STEP;
        if (i % 7 === 6) { circle(c, ghost.x, ghost.y, 3); c.fill(); }
      }
    }
  }
  // The front of the rim is drawn over the ball
  c.strokeStyle = '#ff5d2e'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(h.x - RIM, h.y); c.lineTo(h.x + RIM + 9, h.y); c.stroke();

  c.textAlign = 'center';
  c.fillStyle = '#fff'; c.font = 'bold 15px ' + INFO.font;
  c.fillText(`Angle ${Math.round(S.angle)}°   Power ${Math.round(S.power * 100)}%`, W / 2, H - 14);
  if (S.level.bank) c.fillText('Backboard shots only', W / 2, 40);
  if (S.callTime > 0) { c.fillStyle = '#ffd166'; c.font = 'bold 32px ' + INFO.font; c.fillText(S.call, W / 2, 200); }
  if (S.drag && S.drag.pulled) {
    const a = S.angle * Math.PI / 180, len = 20 + S.power * 180;
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; c.setLineDash([6, 5]);
    c.beginPath(); c.moveTo(S.drag.x, S.drag.y); c.lineTo(S.drag.x - Math.cos(a) * len, S.drag.y + Math.sin(a) * len); c.stroke();
    c.setLineDash([]);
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
