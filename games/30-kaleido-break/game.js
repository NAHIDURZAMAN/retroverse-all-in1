/* =========================================================
   30 · KALEIDO BREAK: game.js
   Break mirrored windows of coloured glass with a ball of light.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building the window
             → ball, bar and gifts → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'kaleido-break', font: 'Optima, Candara, "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. Only the LEFT half of each window is written down:
   the game mirrors it, like a kaleidoscope.
     r o g b v – coloured glass · H – thick glass (2 hits) · X – lead (never breaks)
     * – fire glass (explodes) · . – nothing
   slide: rows that move from side to side (row numbers) · speed: of the ball (px/s) · par: seconds
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Petal', text: 'Catch the ball with the bar. Where it hits decides where it flies.', speed: 330, par: 100, slide: [], map: ['....r', '...ro', '..rog', '.rogo', '..rog', '...ro', '....r'] },
  { name: 'Rose Window', text: 'Falling gifts change the game. Catch the bright ones!', speed: 345, par: 125, slide: [], map: ['..vvb', '.vbbg', 'vbggo', 'bgoor', 'vbggo', '.vbbg', '..vvb'] },
  { name: 'Fireflies', text: 'Fire glass explodes and takes its neighbours with it.', speed: 355, par: 110, slide: [], map: ['oo.oo', 'o*o*o', 'ooroo', 'bb*bb', 'ooroo', 'o*o*o', 'oo.oo'] },
  { name: 'Thick Ice', text: 'Frosted glass needs two hits.', speed: 360, par: 150, slide: [], map: ['H.b.H', 'bHbHb', '.bHb.', 'bHgHb', '.bHb.', 'bHbHb', 'H.b.H'] },
  { name: 'Lead Lines', text: 'Lead never breaks. Find the way around.', speed: 370, par: 140, slide: [], map: ['ggggg', 'gooog', 'X.X.X', '.....', 'vvvvv', 'v*rrv', 'XX...'] },
  { name: 'Shutters', text: 'Two rows slide from side to side.', speed: 375, par: 145, slide: [2, 5], map: ['.rrrr', '.oooo', '..HHH', '.....', '.gggg', '..bbb', '.vvvv'] },
  { name: 'Butterfly', text: 'A big one, with thick wings.', speed: 385, par: 175, slide: [], map: ['Hv..r', 'vbv.r', 'vb*vr', 'vbbvH', '.vbvr', '.v*vr', 'vb.vr', 'Hv..r'] },
  { name: 'The Lantern', text: 'Break in from below, then let the ball dance on top.', speed: 395, par: 160, slide: [0], map: ['..rrr', '.....', 'XXooo', 'Xogg*', 'Xoggg', 'Xogg*', 'XHH..', '.....'] },
  { name: 'Moving Mosaic', text: 'Every second row is sliding.', speed: 405, par: 185, slide: [1, 3, 5, 7], map: ['ggggg', '.b*bb', 'ggggg', '.vvHv', 'rrrrr', '.oo*o', 'rrrrr', '.HvvH'] },
  { name: 'Grand Kaleidoscope', text: 'All the glass in the world. Shine on!', speed: 415, par: 250, slide: [4], map: ['HrorH', 'rogor', 'og*go', 'gbbbg', '.HHH.', 'gbbbg', 'og*go', 'rogor', 'XrorX'] },
];
const EXTRA = null;
const starRules = (level) => ['Break all the glass', 'Never lose the last ball', `Finish in ${formatTime(level.par)} or faster`];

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
   Building the window
   --------------------------------------------------------- */
const COLS = 10;
const BW = 44;
const BH = 25;
const LEFT = 20;
const TOP = 60;
const BAR_Y = H - 46;
const R = 7;                     // radius of the ball
const COLORS = { r: '#ef476f', o: '#ff9f45', g: '#06d6a0', b: '#4cc9f0', v: '#b388ff', H: '#dfefff', X: '#5b5670', '*': '#ffd166' };
// The falling gifts: letter on the drop, color, how often, what they are called
const GIFTS = {
  wide: { sign: '↔', color: '#4cc9f0', weight: 3, say: 'Wide bar' },
  multi: { sign: '⁂', color: '#ef476f', weight: 3, say: 'Three balls' },
  laser: { sign: '⇡', color: '#ffd166', weight: 2, say: 'Light beams' },
  slow: { sign: '◔', color: '#06d6a0', weight: 2, say: 'Slow motion' },
  glue: { sign: '●', color: '#ff9f45', weight: 2, say: 'Sticky bar' },
  life: { sign: '♥', color: '#ff8fab', weight: 1, say: 'Extra ball' },
};
let S = null;

const mirror = (half) => half + [...half].reverse().join('');

function setupLevel(level) {
  S = {
    level, bar: { x: W / 2, w: 84 }, balls: [], bricks: [], gifts: [], beams: [], lives: 3, lost: 0, score: 0, combo: 0,
    time: 0, wide: 0, laser: 0, slow: 0, glue: 0, cool: 0, quiet: 0, pointer: null, sinceGift: 0,
  };
  level.map.forEach((half, row) => [...mirror(half)].forEach((type, col) => {
    if (type !== '.') S.bricks.push({ type, row, col, x: LEFT + col * BW, y: TOP + row * BH, hp: type === 'H' ? 2 : 1, slide: level.slide.includes(row), flash: 0 });
  }));
  S.left = S.bricks.filter((b) => b.type !== 'X').length;
  newBall();
}

function newBall() {
  S.balls = [{ x: S.bar.x, y: BAR_Y - R - 1, vx: 0, vy: 0, stuck: true, off: 12 }];
  S.combo = 0;
}

/* ---------------------------------------------------------
   Ball, bar and gifts
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  for (const k of ['wide', 'laser', 'slow', 'glue', 'cool']) S[k] = Math.max(0, S[k] - dt);
  moveBar(dt);
  for (const b of S.bricks) {
    if (b.slide) b.x = LEFT + b.col * BW + Math.sin(S.time * 0.9 + b.row) * 20;
    if (b.flash > 0) b.flash -= dt * 4;
  }
  for (const ball of S.balls) moveBall(ball, dt);
  if (game.state !== 'playing') return;
  S.balls = S.balls.filter((b) => b.y < H + 20);
  if (!S.balls.length) loseBall();

  for (const g of S.gifts) {
    g.y += 150 * dt;
    if (g.y > BAR_Y - 14 && g.y < BAR_Y + 18 && Math.abs(g.x - S.bar.x) < S.bar.w / 2 + 14) { g.y = H + 99; takeGift(g.kind); }
  }
  S.gifts = S.gifts.filter((g) => g.y < H + 20);

  if (S.laser > 0 && keys.fire) shootBeams();
  for (const b of S.beams) {
    b.y -= 640 * dt;
    const hit = S.bricks.find((k) => b.x > k.x && b.x < k.x + BW && b.y > k.y && b.y < k.y + BH);
    if (hit) { b.y = -99; hitBrick(hit); }
  }
  S.beams = S.beams.filter((b) => b.y > 0);

  // If nothing has broken for a long time, the ball gets a small push out of its loop
  S.quiet += dt;
  if (S.quiet > 9) {
    S.quiet = 5;
    for (const b of S.balls) if (!b.stuck) aimBall(b, Math.atan2(b.vy, b.vx) + rand(-0.5, 0.5));
  }
}

function moveBar(dt) {
  const goal = S.wide > 0 ? 134 : 84;
  S.bar.w += (goal - S.bar.w) * Math.min(1, 10 * dt);
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (dir) { S.bar.x += dir * 520 * dt; S.pointer = null; }
  if (S.pointer !== null) S.bar.x += clamp(S.pointer - S.bar.x, -1500 * dt, 1500 * dt);
  S.bar.x = clamp(S.bar.x, S.bar.w / 2 + 6, W - S.bar.w / 2 - 6);
}

const ballSpeed = () => (S.level.speed + Math.min(90, S.time * 0.6)) * (S.slow > 0 ? 0.65 : 1);

/** Sends a ball off at an angle, but never almost flat: that would take forever to come back. */
function aimBall(ball, angle) {
  const v = ballSpeed();
  let vy = Math.sin(angle);
  if (Math.abs(vy) < 0.28) vy = 0.28 * (vy < 0 ? -1 : 1);
  ball.vx = Math.sqrt(1 - vy * vy) * (Math.cos(angle) < 0 ? -1 : 1) * v;
  ball.vy = vy * v;
}

function moveBall(ball, dt) {
  if (ball.stuck) {
    ball.x = S.bar.x + ball.off;
    ball.y = BAR_Y - R - 1;
    return;
  }
  const now = Math.hypot(ball.vx, ball.vy);
  const k = ballSpeed() / now;                               // keep every ball at the right speed
  ball.x += ball.vx * k * dt;
  ball.y += ball.vy * k * dt;
  if (ball.x < R + 4) { ball.x = R + 4; ball.vx = Math.abs(ball.vx); tick(300); }
  if (ball.x > W - R - 4) { ball.x = W - R - 4; ball.vx = -Math.abs(ball.vx); tick(300); }
  if (ball.y < R + 4) { ball.y = R + 4; ball.vy = Math.abs(ball.vy); tick(300); }

  if (ball.vy > 0 && ball.y > BAR_Y - R && ball.y < BAR_Y + 12 && Math.abs(ball.x - S.bar.x) < S.bar.w / 2 + R) {
    const side = clamp((ball.x - S.bar.x) / (S.bar.w / 2), -1, 1);
    ball.y = BAR_Y - R;
    aimBall(ball, -Math.PI / 2 + side * 1.05);               // the middle sends it up, the ends send it sideways
    S.combo = 0;
    tick(220);
    if (S.glue > 0) { ball.stuck = true; ball.off = ball.x - S.bar.x; }
  }

  for (const b of S.bricks) {
    // The point of the brick nearest to the ball tells whether they touch, and on which side
    const nx = clamp(ball.x, b.x, b.x + BW);
    const ny = clamp(ball.y, b.y, b.y + BH);
    const dx = ball.x - nx;
    const dy = ball.y - ny;
    if (dx * dx + dy * dy >= R * R) continue;
    if (Math.abs(dx) > Math.abs(dy)) { ball.vx = Math.abs(ball.vx) * Math.sign(dx); ball.x = nx + Math.sign(dx) * R; }
    else { const s = Math.sign(dy) || -Math.sign(ball.vy); ball.vy = Math.abs(ball.vy) * s; ball.y = (s < 0 ? b.y : b.y + BH) + s * R; }
    hitBrick(b);
    break;
  }
}

const tick = (f) => sound.tone(f, 0.05, 'triangle', 0.12);

function hitBrick(b) {
  b.flash = 1;
  if (b.type === 'X') { tick(150); return; }
  S.quiet = 0;
  if (--b.hp > 0) { tick(420); return; }
  breakBrick(b);
  if (S.left <= 0 && game.state === 'playing') {
    S.score += S.lives * 100;
    endLevel({ stars: starsFor(S.lost, S.time, S.level.par), score: S.score, title: 'Brilliant!', reason: `The window is open after ${formatTime(S.time)}` });
  }
}

function breakBrick(b) {
  const at = S.bricks.indexOf(b);
  if (at < 0) return;
  S.bricks.splice(at, 1);
  S.left--;
  S.combo++;
  S.score += 10 * Math.min(8, S.combo);
  burst(b.x + BW / 2, b.y + BH / 2, COLORS[b.type], 9, 130, 5);
  sound.tone(440 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, S.combo - 1)] / 12), 0.12, 'sine', 0.2);
  if (b.type === '*') {
    sound.noise(0.3, 0.35, 700);
    burst(b.x + BW / 2, b.y + BH / 2, '#ffd166', 20, 240, 4);
    // Neighbours are hit too. Fire next to fire makes a chain.
    for (const n of S.bricks.filter((k) => Math.abs(k.row - b.row) <= 1 && Math.abs(k.col - b.col) <= 1 && k.type !== 'X')) breakBrick(n);
  }
  // A gift now and then, and at the latest after 12 bricks without one
  S.sinceGift++;
  if (random() < 0.13 || S.sinceGift > 11) { S.sinceGift = 0; S.gifts.push({ x: b.x + BW / 2, y: b.y, kind: pickGift() }); }
}

function pickGift() {
  let r = random() * Object.values(GIFTS).reduce((sum, g) => sum + g.weight, 0);
  for (const kind in GIFTS) if ((r -= GIFTS[kind].weight) < 0) return kind;
  return 'wide';
}

function takeGift(kind) {
  S.score += 25;
  floatText(GIFTS[kind].say, clamp(S.bar.x, 70, W - 70), BAR_Y - 26, GIFTS[kind].color);
  sound.tone(520, 0.2, 'sine', 0.2, 1040);
  if (kind === 'wide') S.wide = 16;
  if (kind === 'laser') S.laser = 9;
  if (kind === 'slow') S.slow = 10;
  if (kind === 'glue') S.glue = 14;
  if (kind === 'life') S.lives = Math.min(5, S.lives + 1);
  if (kind === 'multi') {
    const from = S.balls.find((b) => !b.stuck) || S.balls[0];
    if (from.stuck) launch();
    for (const turn of [-0.4, 0.4]) {
      if (S.balls.length >= 9) break;
      const b = { x: from.x, y: from.y, stuck: false, off: 0 };
      aimBall(b, Math.atan2(from.vy, from.vx) + turn);
      S.balls.push(b);
    }
  }
}

function launch() {
  let any = false;
  for (const b of S.balls) {
    if (!b.stuck) continue;
    b.stuck = false;
    any = true;
    aimBall(b, -Math.PI / 2 + clamp(b.off / (S.bar.w / 2), -1, 1) * 1.05);
  }
  if (any) tick(350);
}

function shootBeams() {
  if (S.cool > 0) return;
  S.cool = 0.32;
  for (const s of [-1, 1]) S.beams.push({ x: S.bar.x + s * (S.bar.w / 2 - 8), y: BAR_Y - 10 });
  sound.tone(1100, 0.08, 'square', 0.06, 500);
}

function loseBall() {
  S.lives--;
  S.lost++;
  S.wide = S.laser = S.slow = S.glue = 0;
  S.gifts = [];
  sound.tone(300, 0.4, 'triangle', 0.25, 90);
  if (S.lives <= 0) endLevel({ stars: 0, score: S.score, title: 'The light went out', reason: `${S.left} panes were left` });
  else newBall();
}

const starsFor = (lost, time, par) => 1 + (lost === 0 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire' || action === 'up') launch(); }
function onPointer(type, x, y, kind) {
  S.pointer = x;
  if (type === 'down') keys.fire = true;                    // hold to fire the beams
  if (type === 'up') keys.fire = false;
  if (type === (kind === 'touch' ? 'up' : 'down')) launch();     // on a phone: aim first, launch when letting go
}

const hudValues = () => [['Glass', S.left], ['Time', formatTime(S.time)], ['Score', S.score], ['Balls', S.lives]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawPane(c, b, time) {
  const { x, y } = b;
  const color = COLORS[b.type];
  c.fillStyle = color;
  c.globalAlpha = 0.85;
  roundRect(c, x + 1.5, y + 1.5, BW - 3, BH - 3, 4); c.fill();
  c.globalAlpha = 1;
  c.save();
  c.clip();
  // Each pane is cut into facets; the right half of the window is a mirror image
  const flip = b.col >= COLS / 2 ? -1 : 1;
  c.translate(x + BW / 2, y + BH / 2);
  c.scale(flip, 1);
  c.fillStyle = 'rgba(255,255,255,.28)';
  c.beginPath(); c.moveTo(-BW / 2, -BH / 2); c.lineTo(6, -BH / 2); c.lineTo(-10, BH / 2); c.lineTo(-BW / 2, BH / 2); c.fill();
  c.fillStyle = 'rgba(0,0,0,.18)';
  c.beginPath(); c.moveTo(BW / 2, BH / 2); c.lineTo(BW / 2, -4); c.lineTo(-2, BH / 2); c.fill();
  if (b.type === '*') {
    c.fillStyle = '#c1121f';
    circle(c, 0, 0, 6 + (reduceMotion ? 0 : Math.sin(time * 6 + b.col) * 1.5)); c.fill();
    c.fillStyle = '#fff'; circle(c, 0, 0, 2.5); c.fill();
  }
  if (b.type === 'H') {
    c.strokeStyle = b.hp > 1 ? '#8fb6d9' : '#34506b';
    c.lineWidth = b.hp > 1 ? 1.5 : 2;
    c.beginPath();
    if (b.hp > 1) { c.moveTo(-14, -8); c.lineTo(14, 8); c.moveTo(14, -8); c.lineTo(-14, 8); }
    else { c.moveTo(-18, -4); c.lineTo(-4, 2); c.lineTo(2, -9); c.moveTo(-4, 2); c.lineTo(3, 11); c.moveTo(-1, 3); c.lineTo(17, 0); }
    c.stroke();
  }
  if (b.type === 'X') { c.fillStyle = '#8b86a3'; for (const s of [-14, 14]) { circle(c, s, 0, 3); c.fill(); } }
  c.restore();
  if (b.flash > 0) { c.globalAlpha = clamp(b.flash, 0, 1) * 0.7; c.fillStyle = '#fff'; roundRect(c, x + 1.5, y + 1.5, BW - 3, BH - 3, 4); c.fill(); c.globalAlpha = 1; }
}

function drawGame(c, time) {
  c.fillStyle = '#120c22';
  c.fillRect(0, 0, W, H);
  // Slowly turning rays, twelve times the same: the inside of a kaleidoscope
  c.save();
  c.translate(W / 2, 175);
  c.rotate(reduceMotion ? 0 : time * 0.03);
  const hues = ['#ef476f', '#4cc9f0', '#06d6a0', '#b388ff'];
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6);
    c.globalAlpha = 0.07;
    c.fillStyle = hues[i % 4];
    c.beginPath(); c.moveTo(0, 0); c.lineTo(700, -90); c.lineTo(700, 90); c.fill();
    c.globalAlpha = 0.09;
    c.beginPath(); c.moveTo(150, 0); c.lineTo(220, -34); c.lineTo(310, 0); c.lineTo(220, 34); c.fill();
  }
  c.restore();
  c.globalAlpha = 1;
  c.strokeStyle = '#6d5f94'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(2, H); c.lineTo(2, 2); c.lineTo(W - 2, 2); c.lineTo(W - 2, H); c.stroke();

  S.bricks.forEach((b) => drawPane(c, b, time));
  for (const g of S.gifts) {
    c.fillStyle = GIFTS[g.kind].color; circle(c, g.x, g.y, 14); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#1f1633'; c.font = 'bold 17px ' + INFO.font; c.textAlign = 'center'; c.fillText(GIFTS[g.kind].sign, g.x, g.y + 6);
  }
  c.fillStyle = '#ffe9a8';
  for (const b of S.beams) c.fillRect(b.x - 2, b.y - 10, 4, 18);

  const { x, w } = S.bar;
  const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, '#ef476f'); g.addColorStop(0.5, S.glue > 0 ? '#ff9f45' : '#fff3d1'); g.addColorStop(1, '#4cc9f0');
  c.fillStyle = g; roundRect(c, x - w / 2, BAR_Y, w, 13, 6.5); c.fill();
  if (S.laser > 0) { c.fillStyle = '#ffd166'; c.fillRect(x - w / 2 + 5, BAR_Y - 7, 6, 9); c.fillRect(x + w / 2 - 11, BAR_Y - 7, 6, 9); }

  for (const b of S.balls) {
    c.fillStyle = 'rgba(255,240,190,.22)'; circle(c, b.x, b.y, R + 8); c.fill();
    c.fillStyle = '#fff8e0'; circle(c, b.x, b.y, R); c.fill();
  }
  if (S.balls.some((b) => b.stuck) && game.state === 'playing') {
    c.fillStyle = '#f3e9ff'; c.font = '16px ' + INFO.font; c.textAlign = 'center'; c.fillText('Space or tap to launch', W / 2, H - 100);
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
