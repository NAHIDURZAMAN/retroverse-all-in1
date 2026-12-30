/* =========================================================
   146 · BALLOON FIESTA: game.js
   Throw darts in an arc and pop every balloon with as few as you can.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers, sound and effects → setting up the field
             → dart physics → aiming and controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'balloon-fiesta', font: '"Comic Neue", "Chalkboard SE", "Trebuchet MS", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Levels
   balloons: groups made by row(), arc() and ring() below
     kind: n plain · t thick skin (2 hits) · f firework (pops neighbours) · g gift (+1 dart)
     sway: how far a group drifts from side to side
   walls: [x, y, width, height, 'wood' (darts stick) or 'spring' (darts bounce)]
   wind: sideways push (px/s²) · par: darts for three stars · darts: darts in the quiver
   --------------------------------------------------------- */
const row = (x, y, count, gap, kind = 'n', sway = 0) =>
  Array.from({ length: count }, (_, i) => ({ x: x + i * gap, y, kind, sway }));
const arc = (cx, cy, r, from, to, count, kind = 'n', sway = 0) =>
  Array.from({ length: count }, (_, i) => {
    const a = (from + (to - from) * i / (count - 1)) * Math.PI / 180;
    return { x: Math.round(cx + Math.cos(a) * r), y: Math.round(cy + Math.sin(a) * r), kind, sway };
  });
const ring = (cx, cy, r, count, kind = 'n', sway = 0) => arc(cx, cy, r, 0, 360 - 360 / count, count, kind, sway);

const LEVELS = [
  { name: 'Opening Parade', text: 'Drag to aim and let go. A dart flies on through several balloons.', par: 4, darts: 9, wind: 0, walls: [],
    balloons: [row(90, 330, 7, 50), row(140, 210, 5, 50)] },
  { name: 'Bunting', text: 'Follow the curve: a high arc can sweep a whole garland.', par: 5, darts: 10, wind: 0, walls: [],
    balloons: [arc(240, 420, 210, 215, 325, 8), arc(240, 320, 190, 220, 320, 6)] },
  { name: 'Firework Stall', text: 'Striped firework balloons pop everything around them.', par: 5, darts: 10, wind: 0, walls: [],
    balloons: [ring(130, 240, 46, 6), row(130, 240, 1, 0, 'f'), ring(350, 240, 46, 6), row(350, 240, 1, 0, 'f'), row(195, 130, 4, 30)] },
  { name: 'Thick Skins', text: 'Banded balloons need two hits. A gift balloon gives you one more dart.', par: 7, darts: 12, wind: 0, walls: [],
    balloons: [row(120, 300, 5, 60, 't'), row(150, 190, 4, 60), row(240, 100, 1, 0, 'g')] },
  { name: 'Garden Fence', text: 'Darts stick in wood. Lob them over the fence.', par: 6, darts: 11, wind: 0,
    walls: [[60, 390, 130, 18, 'wood'], [290, 390, 130, 18, 'wood']],
    balloons: [row(70, 320, 4, 36), row(302, 320, 4, 36), row(180, 180, 4, 40), row(70, 250, 2, 40), row(370, 250, 2, 40, 'n'), row(240, 100, 1, 0, 'g')] },
  { name: 'Breezy Day', text: 'The wind pushes your darts to the right. Aim a little left.', par: 6, darts: 11, wind: 170, walls: [],
    balloons: [arc(240, 300, 150, 180, 360, 9), row(150, 310, 4, 60), row(240, 90, 1, 0, 'f')] },
  { name: 'Drifting Ribbons', text: 'These balloons sway. Time your throw.', par: 7, darts: 12, wind: 0, walls: [],
    balloons: [row(90, 340, 6, 60, 'n', 40), row(120, 250, 5, 60, 'n', -50), row(150, 160, 4, 60, 't', 35), row(240, 80, 1, 0, 'g', 90)] },
  { name: 'Drum Skins', text: 'Red drums bounce your darts. Use them to reach the shelter.', par: 5, darts: 10, wind: 0,
    walls: [[150, 300, 180, 16, 'wood'], [0, 140, 14, 260, 'spring'], [466, 140, 14, 260, 'spring']],
    balloons: [row(180, 250, 4, 40), row(195, 205, 3, 45), row(50, 190, 3, 36), row(358, 190, 3, 36), row(240, 90, 1, 0, 'f'), row(195, 90, 2, 90)] },
  { name: 'Lantern Night', text: 'Fences, fireworks and a little wind from the right.', par: 8, darts: 13, wind: -110,
    walls: [[80, 420, 70, 16, 'wood'], [330, 420, 70, 16, 'wood'], [85, 236, 60, 14, 'wood'], [335, 236, 60, 14, 'wood']],
    balloons: [ring(240, 300, 50, 7), row(240, 300, 1, 0, 'f'), row(75, 180, 3, 40, 't'), row(325, 180, 3, 40, 't'), row(180, 110, 4, 40), row(70, 310, 2, 34), row(376, 310, 2, 34), row(240, 60, 1, 0, 'g')] },
  { name: 'Grand Fiesta', text: 'Every trick at once. Light up the whole sky!', par: 8, darts: 14, wind: 90,
    walls: [[0, 200, 14, 250, 'spring'], [466, 200, 14, 250, 'spring'], [190, 400, 100, 16, 'wood']],
    balloons: [arc(240, 330, 180, 195, 345, 9, 't'), row(120, 340, 2, 40), row(320, 340, 2, 40), ring(240, 250, 44, 6), row(240, 250, 1, 0, 'f'), row(110, 100, 6, 52, 'n', 25), row(70, 60, 1, 0, 'g'), row(410, 60, 1, 0, 'g')] },
];
const EXTRA = null;
const starRules = (level) => ['Pop every balloon', `Use ${level.par + 2} darts or fewer`, `Use ${level.par} darts or fewer`];

/* ---------------------------------------------------------
   2. Helpers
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
   3. Sound: every effect is made in code with the Web Audio API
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
   4. Particles and floating words (only decoration: they never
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
   5. Setting up the field
   --------------------------------------------------------- */
const R = 19;                        // radius of a balloon
const G = 620;                       // gravity (px/s²)
const HOME = { x: W / 2, y: H - 62 };  // where the darts are thrown from
const MAX_ANGLE = 75;                // degrees left or right of straight up
const COLORS = ['#ff5d73', '#ffb627', '#35c46a', '#3fa7ff', '#a66cff', '#ff7ac8'];
let S = null;

function setupLevel(level) {
  let id = 0;
  S = {
    level, time: 0, darts: level.darts, used: 0, score: 0, chain: 0, dart: null,
    angle: 0, power: 0.65, dragging: false,
    balloons: level.balloons.flat().map((b) => ({ id: id++, bx: b.x, x: b.x, y: b.y, kind: b.kind, sway: b.sway, hp: b.kind === 't' ? 2 : 1, color: id % COLORS.length })),
    walls: level.walls.map(([x, y, w, h, kind]) => ({ x, y, w, h, kind })),
  };
  moveBalloons();
}

function moveBalloons() {
  for (const b of S.balloons) if (b.sway) b.x = b.bx + Math.sin(S.time * 1.1) * b.sway;
}

/* ---------------------------------------------------------
   6. Dart physics. stepWorld() is the whole of the rules, so the
   tests can try a throw on a copy of the field
   --------------------------------------------------------- */
const speedFor = (power) => 520 + 560 * power;

function throwDart() {
  if (S.dart || S.darts <= 0) return false;
  const a = S.angle * Math.PI / 180;
  const v = speedFor(S.power);
  S.dart = { x: HOME.x, y: HOME.y, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, hit: [], age: 0, pops: 0 };
  S.darts--;
  S.used++;
  S.chain = 0;
  sound.noise(0.16, 0.2, 2400);
  return true;
}

function flyStep(d, wind, dt) {
  d.vx += wind * dt;
  d.vy += G * dt;
  d.x += d.vx * dt;
  d.y += d.vy * dt;
}

function stepWorld(dt) {
  S.time += dt;
  moveBalloons();
  const d = S.dart;
  if (!d) return;
  d.age += dt;
  flyStep(d, S.level.wind, dt);
  for (const b of S.balloons.slice()) {
    if (!S.balloons.includes(b) || d.hit.includes(b.id)) continue;
    if ((d.x - b.x) ** 2 + (d.y - b.y) ** 2 >= (R + 3) ** 2) continue;
    d.hit.push(b.id);
    d.pops++;
    const slow = b.hp > 1 ? 0.75 : 0.93;   // every balloon takes a little speed from the dart
    d.vx *= slow;
    d.vy *= slow;
    hitBalloon(b);
  }
  for (const w of S.walls) {
    if (d.x < w.x || d.x > w.x + w.w || d.y < w.y || d.y > w.y + w.h) continue;
    if (w.kind === 'wood') { S.dart = null; sound.tone(150, 0.08, 'triangle', 0.2); burst(d.x, d.y, '#c89b6a', 6, 90); return; }
    // A drum: turn the dart around on the side it came from
    const px = d.x - d.vx * dt;
    if (px < w.x || px > w.x + w.w) { d.vx = -d.vx; d.x = px; }
    else { d.vy = -d.vy; d.y -= d.vy * -dt; }
    sound.tone(210, 0.14, 'sine', 0.25, 420);
  }
  if (d.y > H + 20 || d.x < -40 || d.x > W + 40 || d.age > 6) S.dart = null;
}

function hitBalloon(b) {
  if (--b.hp > 0) { sound.tone(240, 0.07, 'square', 0.1); burst(b.x, b.y, '#ffffff', 5, 80); return; }
  popBalloon(b);
}

function popBalloon(b) {
  const at = S.balloons.indexOf(b);
  if (at < 0) return;
  S.balloons.splice(at, 1);
  S.chain++;
  const points = 50 * Math.min(10, S.chain);
  S.score += points;
  burst(b.x, b.y, COLORS[b.color], 12, 170, 5);
  floatText('+' + points, b.x, b.y - 8, '#3a1c4a');
  sound.noise(0.08, 0.35, 3200);
  sound.tone(330 * 2 ** (Math.min(12, S.chain) / 12), 0.1, 'triangle', 0.15);
  if (b.kind === 'g') { S.darts++; floatText('+1 dart', b.x, b.y + 16, '#b3005e'); }
  if (b.kind === 'f') {
    sound.noise(0.35, 0.4, 800);
    burst(b.x, b.y, '#ffd23f', 30, 320, 4);
    for (const n of S.balloons.filter((o) => (o.x - b.x) ** 2 + (o.y - b.y) ** 2 <= 76 ** 2)) popBalloon(n);
  }
}

const starsFor = (used, par) => (used <= par ? 3 : used <= par + 2 ? 2 : 1);

function updateGame(dt) {
  if (!S.dart) {
    const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const pull = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    S.angle = clamp(S.angle + turn * 32 * dt, -MAX_ANGLE, MAX_ANGLE);
    S.power = clamp(S.power + pull * 0.4 * dt, 0, 1);
  }
  stepWorld(dt);
  if (!S.balloons.length) {
    S.score += S.darts * 500;
    endLevel({ stars: starsFor(S.used, S.level.par), score: S.score, title: 'What a fiesta!', reason: `All popped with ${S.used} dart${S.used === 1 ? '' : 's'}` });
  } else if (!S.dart && S.darts <= 0) {
    endLevel({ stars: 0, score: S.score, title: 'Out of darts', reason: `${S.balloons.length} balloons are still floating` });
  }
}

/* ---------------------------------------------------------
   7. Aiming and controls
   --------------------------------------------------------- */
/** Points the throw at a place on the field: the direction gives the angle, the distance the power. */
function aimAt(x, y) {
  const dx = x - HOME.x;
  const dy = Math.max(1, HOME.y - y);
  S.angle = clamp(Math.atan2(dx, dy) * 180 / Math.PI, -MAX_ANGLE, MAX_ANGLE);
  S.power = clamp((Math.hypot(dx, dy) - 90) / 440, 0, 1);
}

const onKey = () => false;
function onPress(action) { if (action === 'fire') throwDart(); }
function onPointer(type, x, y, kind) {
  if (type === 'down') { S.dragging = true; aimAt(x, y); }
  else if (type === 'move') { if (S.dragging || kind === 'mouse') aimAt(x, y); }
  else if (S.dragging) { S.dragging = false; aimAt(x, y); if (y < HOME.y + 10) throwDart(); }   // let go below the thrower to cancel
}

const hudValues = () => [['Balloons', S.balloons.length], ['Darts', S.darts], ['Score', S.score], ['3★ darts', '≤ ' + S.level.par]];

/* ---------------------------------------------------------
   8. Drawing
   --------------------------------------------------------- */
function drawBalloon(c, b, time) {
  const bob = reduceMotion ? 0 : Math.sin(time * 2 + b.id) * 1.5;
  const x = b.x;
  const y = b.y + bob;
  c.strokeStyle = 'rgba(58,28,74,.45)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(x, y + R); c.quadraticCurveTo(x + 6, y + R + 10, x - 1, y + R + 20); c.stroke();
  c.fillStyle = b.kind === 'g' ? '#fff0a8' : COLORS[b.color];
  c.beginPath(); c.ellipse(x, y, R - 1, R + 2, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.moveTo(x, y + R); c.lineTo(x - 5, y + R + 7); c.lineTo(x + 5, y + R + 7); c.fill();
  c.save();
  c.beginPath(); c.ellipse(x, y, R - 1, R + 2, 0, 0, Math.PI * 2); c.clip();
  if (b.kind === 'f') { c.fillStyle = '#fff'; for (const s of [-12, 0, 12]) c.fillRect(x + s - 3, y - 24, 6, 48); }
  if (b.kind === 't') {
    c.strokeStyle = '#3a1c4a'; c.lineWidth = b.hp > 1 ? 5 : 2;
    c.beginPath(); c.moveTo(x - 22, y + 2); c.lineTo(x + 22, y + 2); c.stroke();
  }
  c.restore();
  if (b.kind === 'g') {
    c.fillStyle = '#b3005e'; c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center'; c.fillText('+1', x, y + 5);
    c.strokeStyle = '#b3005e'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, R - 1, R + 2, 0, 0, Math.PI * 2); c.stroke();
  }
  c.fillStyle = 'rgba(255,255,255,.5)';
  c.beginPath(); c.ellipse(x - 7, y - 9, 4, 7, 0.6, 0, Math.PI * 2); c.fill();
}

function drawDart(c, x, y, a) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.fillStyle = '#5a6272'; c.fillRect(-2, -2, 4, 8);
  c.beginPath(); c.moveTo(0, -12); c.lineTo(-2, -2); c.lineTo(2, -2); c.fill();
  c.fillStyle = '#0d8f8f'; c.fillRect(-3.5, 6, 7, 15);
  c.fillStyle = '#e8364f';
  c.beginPath(); c.moveTo(0, 19); c.lineTo(-10, 33); c.lineTo(0, 28); c.lineTo(10, 33); c.fill();
  c.restore();
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#8fd8ff'); sky.addColorStop(0.7, '#fde6c4'); sky.addColorStop(1, '#ffc9a0');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.65)';
  for (const [x, y, s] of [[60, 110, 1], [330, 60, 0.8], [400, 470, 1.2], [90, 450, 0.7]]) {
    const dx = reduceMotion ? 0 : ((time * 6 * s) % 620) - 70;
    for (const [ox, oy, r] of [[0, 0, 22], [24, -8, 28], [52, 0, 20]]) { circle(c, ((x + dx + 70) % 620) - 70 + ox * s, y + oy * s, r * s); c.fill(); }
  }
  // Fairground hills and a string of little flags
  c.fillStyle = '#7bc96f'; c.beginPath(); c.moveTo(0, H); c.lineTo(0, 610); c.quadraticCurveTo(120, 565, 250, 625); c.quadraticCurveTo(380, 575, 480, 605); c.lineTo(W, H); c.fill();
  for (let i = 0; i < 16; i++) {
    c.fillStyle = COLORS[i % 6];
    const x = i * 32, y = 10 + Math.sin(i / 16 * Math.PI) * 14;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26, y + 2); c.lineTo(x + 12, y + 22); c.fill();
  }

  for (const w of S.walls) {
    c.fillStyle = w.kind === 'wood' ? '#9a6b42' : '#e8364f';
    roundRect(c, w.x, w.y, w.w, w.h, 5); c.fill();
    c.strokeStyle = w.kind === 'wood' ? '#6b4426' : '#fff'; c.lineWidth = 2;
    c.beginPath();
    if (w.w > w.h) for (let x = w.x + 14; x < w.x + w.w - 6; x += 24) { c.moveTo(x, w.y + 4); c.lineTo(x + 8, w.y + w.h - 4); }
    else for (let y = w.y + 14; y < w.y + w.h - 6; y += 24) { c.moveTo(w.x + 3, y); c.lineTo(w.x + w.w - 3, y + 8); }
    c.stroke();
  }
  S.balloons.forEach((b) => drawBalloon(c, b, time));

  if (S.level.wind) {
    c.fillStyle = '#3a1c4a'; c.font = 'bold 16px ' + INFO.font; c.textAlign = 'left';
    const n = Math.abs(S.level.wind) > 130 ? 3 : 2;
    c.fillText('Wind ' + (S.level.wind > 0 ? '→'.repeat(n) : '←'.repeat(n)), 14, H - 18);
  }
  const a = S.angle * Math.PI / 180;
  if (!S.dart && S.darts > 0) {
    // The first part of the flight, as dots
    const p = { x: HOME.x, y: HOME.y, vx: Math.sin(a) * speedFor(S.power), vy: -Math.cos(a) * speedFor(S.power) };
    c.fillStyle = '#3a1c4a';
    for (let i = 1; i <= 54; i++) {
      flyStep(p, S.level.wind, 1 / 120);
      if (i % 6 === 0) { c.globalAlpha = 1 - i / 70; circle(c, p.x, p.y, 3); c.fill(); }
    }
    c.globalAlpha = 1;
    drawDart(c, HOME.x, HOME.y, a);
  }
  if (S.dart) drawDart(c, S.dart.x, S.dart.y, Math.atan2(S.dart.vx, -S.dart.vy));
  // The thrower's table with a power gauge
  c.fillStyle = '#9a6b42'; roundRect(c, HOME.x - 70, H - 28, 140, 18, 8); c.fill();
  c.fillStyle = '#ffe9b8'; c.fillRect(HOME.x - 60, H - 23, 120, 8);
  c.fillStyle = '#e8364f'; c.fillRect(HOME.x - 60, H - 23, 120 * S.power, 8);
  c.fillStyle = '#3a1c4a'; c.font = 'bold 16px ' + INFO.font; c.textAlign = 'right';
  c.fillText('Darts ' + S.darts, W - 14, H - 18);
}

/* ---------------------------------------------------------
   9. Saving: unlocked level, stars and best score per level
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
   10. Screens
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
   11. Input: keyboard, on-screen buttons and the canvas itself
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
   12. Canvas size: as large as fits, sharp on high-density screens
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
   13. Main loop: the rules always move in equal steps of 1/120 s,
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
   14. Start-up
   --------------------------------------------------------- */
loadProgress();
updateSoundButtons();
setupLevel(LEVELS[0]);     // a first scene to show behind the menu
resize();
showMenu();
requestAnimationFrame(frame);
