/* =========================================================
   66 · SNIP & SNACK: game.js
   Snip the clotheslines so a dumpling swings, floats and
   bounces into the mouth of Bramble the hedgehog.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → setting the table
             → ropes and physics → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'snip-and-snack', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels. All places are [x, y] in game units (480 × 700).
     snack: the dumpling · pet: Bramble · ropes: [nailX, nailY]
     berries: three of them · bubbles: soap bubbles
     bellows: { x, y, dir: 'left' | 'right' | 'up' }
     thorns: [x, y, width, height] · buds: [x, y, reach]
     pads: [x, y, width, tilt] (mushroom caps) · walk: how far Bramble paces
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Snip', text: 'Swipe across the line, or press its number. The dumpling drops.', snack: [240, 180], pet: [240, 590], ropes: [[240, 60]], berries: [[240, 270], [240, 370], [240, 470]] },
  { name: 'Swing Over', text: 'Let it swing, then snip at just the right moment.', snack: [90, 250], pet: [390, 570], ropes: [[230, 110]], berries: [[237, 308], [363, 268], [388, 399]] },
  { name: 'Two Lines', text: 'Two lines hold it. Which one goes first, and when?', snack: [240, 300], pet: [90, 580], ropes: [[90, 150], [400, 190]], berries: [[173, 359], [135, 428], [108, 502]] },
  { name: 'Bubble Lift', text: 'A soap bubble carries the dumpling up. Tap it, or press Space, to pop it.', snack: [120, 260], pet: [360, 560], ropes: [[120, 130], [330, 160]], bubbles: [[180, 450]], berries: [[179, 337], [245, 385], [313, 463]] },
  { name: 'Puff Puff', text: 'Tap the bellows, or press its arrow, to blow the dumpling along.', snack: [130, 260], pet: [390, 560], ropes: [[130, 100]], bellows: [{ x: 45, y: 260, dir: 'right' }], berries: [[238, 295], [285, 368], [331, 475]] },
  { name: 'Bramble Patch', text: 'Keep the dumpling out of the thorns.', snack: [100, 180], pet: [405, 540], ropes: [[190, 80], [330, 110]], thorns: [[40, 500, 260, 24]], berries: [[237, 208], [316, 276], [364, 390]] },
  { name: 'Clinging Buds', text: 'A flower bud throws a new line when the dumpling comes close.', snack: [80, 160], pet: [380, 470], ropes: [[150, 80]], buds: [[300, 240, 90]], thorns: [[120, 600, 180, 24]], berries: [[227, 238], [330, 323], [397, 372]] },
  { name: 'Mushroom Spring', text: 'Mushroom caps are bouncy.', snack: [90, 170], pet: [420, 420], ropes: [[180, 90]], pads: [[240, 540, 130, 0.45]], thorns: [[300, 640, 170, 20]], berries: [[255, 189], [233, 365], [237, 504]] },
  { name: 'Moving Munch', text: 'Bramble will not sit still!', snack: [240, 250], pet: [240, 580], walk: 140, ropes: [[110, 130], [370, 130]], bellows: [{ x: 45, y: 420, dir: 'right' }, { x: 435, y: 420, dir: 'left' }], berries: [[297, 327], [325, 411], [346, 497]] },
  { name: 'Garden Feast', text: 'Lines, buds, bubbles and bellows. Dinner is served!', snack: [90, 210], pet: [400, 150], ropes: [[90, 90], [240, 130]], buds: [[300, 380, 90]], bubbles: [[380, 470]], bellows: [{ x: 45, y: 420, dir: 'right' }], thorns: [[30, 610, 420, 24]], berries: [[286, 294], [269, 464], [375, 342]] },
];
const EXTRA = null;
const starRules = () => ['Feed Bramble the dumpling', 'Pick up 2 berries on the way', 'Pick up all 3 berries'];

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
   Setting the table
   --------------------------------------------------------- */
const GRAVITY = 900;
const SNACK_R = 16;
const MOUTH_R = 34;              // how close the dumpling must come to be eaten
const BERRY_R = 30;
const BUBBLE_R = 30;
const PUFF_REACH = 190;
const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1] };
let S = null;

function setupLevel(level) {
  const [x, y] = level.snack;
  S = {
    level, time: 0, score: 0,
    snack: { x, y, px: x, py: y },
    ropes: level.ropes.map(([ax, ay]) => makeRope(ax, ay, Math.hypot(x - ax, y - ay))),
    berries: level.berries.map(([bx, by]) => ({ x: bx, y: by, got: false })),
    bubbles: (level.bubbles || []).map(([bx, by]) => ({ x: bx, y: by, used: false })),
    bellows: (level.bellows || []).map((b) => ({ ...b, cool: 0, squeeze: 0 })),
    buds: (level.buds || []).map(([bx, by, reach]) => ({ x: bx, y: by, reach, used: false })),
    pads: (level.pads || []).map(([px, py, w, tilt]) => ({ x: px, y: py, w, tilt, squash: 0 })),
    thorns: level.thorns || [],
    pet: { x: level.pet[0], y: level.pet[1], mood: 'wait' },
    floating: false, got: 0, scraps: [], swipe: null, trail: [],
  };
}

const makeRope = (ax, ay, len) => ({ ax, ay, len, cut: false });

/* ---------------------------------------------------------
   Ropes and physics. The dumpling remembers where it was one
   step ago (Verlet): speed is simply "now minus before".
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  const p = S.snack;
  const walk = S.level.walk || 0;
  S.pet.x = S.level.pet[0] + Math.sin(S.time * 1.4) * walk;

  const drag = S.floating ? 0.985 : 0.9992;
  const vx = (p.x - p.px) * drag;
  const vy = (p.y - p.py) * drag;
  p.px = p.x;
  p.py = p.y;
  p.x += vx;
  p.y += vy + (S.floating ? -260 : GRAVITY) * dt * dt;

  // A rope can only pull: move the dumpling back inside every rope's circle
  for (let pass = 0; pass < 8; pass++) {
    for (const r of S.ropes) {
      if (r.cut) continue;
      const dx = p.x - r.ax;
      const dy = p.y - r.ay;
      const d = Math.hypot(dx, dy);
      if (d <= r.len || d === 0) continue;
      p.x = r.ax + (dx / d) * r.len;
      p.y = r.ay + (dy / d) * r.len;
    }
  }

  for (const b of S.bellows) {
    b.cool = Math.max(0, b.cool - dt);
    b.squeeze = Math.max(0, b.squeeze - dt * 4);
  }
  for (const pad of S.pads) {
    pad.squash = Math.max(0, pad.squash - dt * 5);
    bounce(pad, dt);
  }
  for (const b of S.bubbles) {
    if (b.used || S.floating || Math.hypot(p.x - b.x, p.y - b.y) > BUBBLE_R) continue;
    b.used = true;
    S.floating = true;
    p.px = p.x - (p.x - p.px) * 0.25;
    p.py = p.y - (p.y - p.py) * 0.25;
    sound.tone(300, 0.25, 'sine', 0.2, 700);
  }
  for (const bud of S.buds) {
    const d = Math.hypot(p.x - bud.x, p.y - bud.y);
    if (bud.used || d > bud.reach) continue;
    bud.used = true;
    S.ropes.push(makeRope(bud.x, bud.y, Math.max(40, d)));
    sound.tone(180, 0.15, 'triangle', 0.25, 360);
  }
  for (const berry of S.berries) {
    if (berry.got || Math.hypot(p.x - berry.x, p.y - berry.y) > BERRY_R) continue;
    berry.got = true;
    S.got++;
    S.score += 100;
    burst(berry.x, berry.y, '#7b6cf6', 14, 150, 4);
    floatText('+100', berry.x, berry.y - 14, '#fff4c2');
    sound.tone([660, 784, 988][S.got - 1], 0.18, 'sine', 0.25);
  }
  updateScraps(dt);

  if (Math.hypot(p.x - S.pet.x, p.y - S.pet.y) < MOUTH_R) { feed(); return; }
  for (const [tx, ty, tw, th] of S.thorns) {
    const nx = clamp(p.x, tx, tx + tw);
    const ny = clamp(p.y, ty, ty + th);
    if (Math.hypot(p.x - nx, p.y - ny) < SNACK_R - 3) { fail('Ouch! The dumpling landed in the brambles'); return; }
  }
  if (p.y > H + 30 || p.y < -50 || p.x < -30 || p.x > W + 30) fail('The dumpling got away');
}

/** A mushroom cap is a springy line: flip the speed that goes into it. */
function bounce(pad, dt) {
  const p = S.snack;
  const ux = Math.cos(pad.tilt);
  const uy = Math.sin(pad.tilt);
  const dx = p.x - pad.x;
  const dy = p.y - pad.y;
  const along = dx * ux + dy * uy;
  const above = dx * uy - dy * ux;               // positive on the upper side
  if (Math.abs(along) > pad.w / 2 || above > SNACK_R || above < -10) return;
  const nx = uy;
  const ny = -ux;                                // the normal, pointing up
  let vx = p.x - p.px;
  let vy = p.y - p.py;
  const into = vx * nx + vy * ny;
  if (into >= 0) return;
  const out = Math.max(-into * 0.9, 460 * dt);
  vx += (out - into) * nx;
  vy += (out - into) * ny;
  p.x += (SNACK_R - above) * nx;
  p.y += (SNACK_R - above) * ny;
  p.px = p.x - vx;
  p.py = p.y - vy;
  pad.squash = 1;
  sound.tone(200, 0.18, 'sine', 0.25, 520);
}

/** Snips rope number i (0 = the first one). */
function cutRope(i) {
  const r = S.ropes[i];
  if (!r || r.cut || game.state !== 'playing') return false;
  const points = ropePoints(r);
  r.cut = true;
  // The two loose ends swing away, only for show
  const mid = points[points.length >> 1];
  S.scraps.push({ a: { x: r.ax, y: r.ay }, b: { x: mid.x, y: mid.y }, vy: 0, life: 0.7 });
  sound.noise(0.08, 0.3, 4000);
  burst(mid.x, mid.y, '#f7e2b5', 6, 90, 3);
  return true;
}

function popBubble() {
  if (!S.floating) return false;
  S.floating = false;
  burst(S.snack.x, S.snack.y, '#d7f4ff', 16, 170, 3);
  sound.noise(0.1, 0.3, 2500);
  return true;
}

/** Squeezes every pair of bellows that blows in this direction. */
function puff(dir) {
  let any = false;
  for (const b of S.bellows) {
    if (b.dir !== dir || b.cool > 0) continue;
    b.cool = 0.45;
    b.squeeze = 1;
    any = true;
    sound.noise(0.25, 0.3, 900);
    const [ux, uy] = DIRS[b.dir];
    const p = S.snack;
    const along = (p.x - b.x) * ux + (p.y - b.y) * uy;
    const aside = Math.abs((p.x - b.x) * uy - (p.y - b.y) * ux);
    burst(b.x + ux * 30, b.y + uy * 30, '#ffffff', 8, 160, 3);
    if (along < 0 || along > PUFF_REACH || aside > 55) continue;
    const push = 250 * (1 - along / 300) * STEP;
    p.px -= ux * push;
    p.py -= uy * push;
  }
  return any;
}

function feed() {
  S.pet.mood = 'happy';
  const stars = starsFor(S.got);
  S.score += 200 + Math.max(0, Math.round(300 - S.time * 10));
  S.snack.x = S.pet.x;
  S.snack.y = S.pet.y;
  burst(S.pet.x, S.pet.y - 20, '#ff9fb2', 22, 180, 5);
  sound.tone(220, 0.12, 'square', 0.12, 330, 0.02);
  endLevel({ stars, score: S.score, title: 'Yum!', reason: `Bramble munched it, with ${S.got} of 3 berries` });
}

function fail(reason) {
  S.pet.mood = 'sad';
  endLevel({ stars: 0, score: S.score, title: 'No snack yet', reason });
}

const starsFor = (berries) => Math.max(1, Math.min(3, berries));

function updateScraps(dt) {
  for (let i = S.scraps.length - 1; i >= 0; i--) {
    const s = S.scraps[i];
    s.life -= dt;
    s.vy += 700 * dt;
    s.b.y += s.vy * dt;
    s.b.x += (s.a.x - s.b.x) * dt * 3;
    if (s.life <= 0) S.scraps.splice(i, 1);
  }
}

/** The curve of a rope: the slacker it is, the more it sags. */
function ropePoints(r) {
  const p = S.snack;
  const slack = Math.max(0, r.len - Math.hypot(p.x - r.ax, p.y - r.ay));
  const sag = Math.sqrt(slack * r.len) * 0.55;
  const mx = (r.ax + p.x) / 2;
  const my = (r.ay + p.y) / 2 + sag * 1.6;
  const list = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const u = 1 - t;
    list.push({ x: u * u * r.ax + 2 * u * t * mx + t * t * p.x, y: u * u * r.ay + 2 * u * t * my + t * t * p.y });
  }
  return list;
}

/** Do the lines a–b and c–d cross? */
function crosses(a, b, c, d) {
  const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Cuts every rope that a swipe from a to b goes through. */
function swipeCut(a, b) {
  let n = 0;
  S.ropes.forEach((r, i) => {
    if (r.cut) return;
    const points = ropePoints(r);
    for (let k = 1; k < points.length; k++) {
      if (crosses(a, b, points[k - 1], points[k])) { if (cutRope(i)) n++; return; }
    }
  });
  return n;
}

/* ---------- Controls ----------
   1–9 snip a rope · Space pops the bubble · arrows squeeze the bellows
   Mouse and finger: swipe across a rope, tap a bubble or bellows */
function onKey(key) {
  if (key >= '1' && key <= '9') { cutRope(Number(key) - 1); return true; }
  return false;
}

function onPress(action) {
  if (action === 'fire') popBubble();
  else if (DIRS[action]) puff(action);
}

function onPointer(type, x, y) {
  const at = { x, y };
  if (type === 'down') {
    S.swipe = at;
    if (S.floating && Math.hypot(x - S.snack.x, y - S.snack.y) < BUBBLE_R + 18) { popBubble(); S.swipe = null; return; }
    const b = S.bellows.find((k) => Math.hypot(x - k.x, y - k.y) < 40);
    if (b) { puff(b.dir); S.swipe = null; }
  } else if (S.swipe) {
    swipeCut(S.swipe, at);
    S.trail.push({ x, y, life: 0.2 });
    S.swipe = type === 'up' ? null : at;
  }
}

const hudValues = () => [['Berries', `${S.got}/3`], ['Ropes', S.ropes.filter((r) => !r.cut).length], ['Time', formatTime(S.time)], ['Score', S.score]];

/* ---------------------------------------------------------
   Drawing: a washing-line garden on a warm evening
   --------------------------------------------------------- */
function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#3d5a80');
  sky.addColorStop(0.55, '#e59b7b');
  sky.addColorStop(1, '#f6d8a8');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,240,200,.85)'; circle(c, 390, 96, 34); c.fill();
  c.fillStyle = 'rgba(70,84,90,.35)';
  for (let i = 0; i < 6; i++) { circle(c, 20 + i * 95, 650 + (i % 2) * 20, 80); c.fill(); }
  // Picket fence
  c.fillStyle = '#8a5a44';
  for (let x = 8; x < W; x += 40) { roundRect(c, x, 628, 24, 80, 10); c.fill(); }
  c.fillRect(0, 654, W, 12);

  for (const [x, y, w, h] of S.thorns) drawThorns(c, x, y, w, h);
  for (const pad of S.pads) drawPad(c, pad);
  for (const b of S.bellows) drawBellows(c, b);
  for (const bud of S.buds) {
    c.setLineDash([5, 8]);
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5;
    if (!bud.used) { circle(c, bud.x, bud.y, bud.reach); c.stroke(); }
    c.setLineDash([]);
    c.fillStyle = '#ff7b9c';
    for (let i = 0; i < 5; i++) { circle(c, bud.x + Math.cos(i * 1.257) * 8, bud.y + Math.sin(i * 1.257) * 8, 7); c.fill(); }
    c.fillStyle = '#ffd166'; circle(c, bud.x, bud.y, 6); c.fill();
  }
  for (const b of S.berries) if (!b.got) drawBerry(c, b.x, b.y + (reduceMotion ? 0 : Math.sin(time * 3 + b.x) * 2));
  for (const b of S.bubbles) if (!b.used) drawBubble(c, b.x, b.y);
  drawPet(c, S.pet, time);

  S.ropes.forEach((r, i) => {
    if (!r.cut) {
      const points = ropePoints(r);
      c.lineCap = 'round';
      c.strokeStyle = '#5b3b2b'; c.lineWidth = 6;
      c.beginPath(); points.forEach((q, k) => (k ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke();
      c.strokeStyle = '#f7e2b5'; c.lineWidth = 3; c.setLineDash([7, 5]); c.stroke(); c.setLineDash([]);
    }
    c.fillStyle = '#4a3226'; circle(c, r.ax, r.ay, 11); c.fill();
    c.fillStyle = '#ffe8b8'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center'; c.fillText(String(i + 1), r.ax, r.ay + 5);
  });
  for (const s of S.scraps) {
    c.globalAlpha = clamp(s.life * 2, 0, 1);
    c.strokeStyle = '#f7e2b5'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(s.a.x, s.a.y); c.lineTo(s.b.x, s.b.y); c.stroke();
    c.globalAlpha = 1;
  }

  if (S.pet.mood !== 'happy') drawDumpling(c, S.snack.x, S.snack.y);
  if (S.floating) drawBubble(c, S.snack.x, S.snack.y);

  for (let i = S.trail.length - 1; i >= 0; i--) {
    const t = S.trail[i];
    t.life -= 1 / 60;
    if (t.life <= 0) { S.trail.splice(i, 1); continue; }
    c.fillStyle = 'rgba(255,255,255,.8)'; circle(c, t.x, t.y, t.life * 22); c.fill();
  }
}

function drawDumpling(c, x, y) {
  c.fillStyle = '#fff1d6';
  c.beginPath();
  c.moveTo(x - 17, y + 8);
  c.quadraticCurveTo(x - 18, y - 12, x, y - 17);
  c.quadraticCurveTo(x + 18, y - 12, x + 17, y + 8);
  c.quadraticCurveTo(x, y + 20, x - 17, y + 8);
  c.fill();
  c.strokeStyle = '#c98f5a'; c.lineWidth = 2; c.stroke();
  c.beginPath();
  for (const k of [-7, 0, 7]) { c.moveTo(x, y - 16); c.quadraticCurveTo(x + k, y - 10, x + k * 1.3, y - 4); }
  c.stroke();
  c.fillStyle = 'rgba(232,110,100,.45)';
  circle(c, x - 8, y + 4, 4); c.fill(); circle(c, x + 8, y + 4, 4); c.fill();
}

function drawBerry(c, x, y) {
  c.fillStyle = 'rgba(255,255,255,.35)'; circle(c, x, y, 17); c.fill();
  c.fillStyle = '#4b3fb0';
  for (const [dx, dy] of [[-5, 3], [5, 3], [0, -5]]) { circle(c, x + dx, y + dy, 7); c.fill(); }
  c.fillStyle = '#cfc8ff';
  for (const [dx, dy] of [[-7, 1], [3, 1], [-2, -7]]) { circle(c, x + dx, y + dy, 2); c.fill(); }
  c.fillStyle = '#3f8f4e'; c.beginPath(); c.ellipse(x + 5, y - 11, 7, 3, -0.6, 0, Math.PI * 2); c.fill();
}

function drawBubble(c, x, y) {
  c.fillStyle = 'rgba(190,232,255,.28)'; circle(c, x, y, BUBBLE_R); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.stroke();
  c.beginPath(); c.arc(x, y, BUBBLE_R - 6, 3.4, 4.5); c.stroke();
}

function drawThorns(c, x, y, w, h) {
  c.fillStyle = '#35542f';
  roundRect(c, x, y + 4, w, h - 4, 6); c.fill();
  c.fillStyle = '#24391f';
  for (let k = x + 6; k <= x + w - 6; k += 12) {
    c.beginPath(); c.moveTo(k - 6, y + 9); c.lineTo(k, y - 5); c.lineTo(k + 6, y + 9); c.fill();
  }
  c.fillStyle = '#c8334f';
  for (let k = x + 14; k < x + w - 6; k += 34) { circle(c, k, y + h / 2 + 3, 3); c.fill(); }
}

function drawPad(c, pad) {
  c.save();
  c.translate(pad.x, pad.y);
  c.rotate(pad.tilt);
  c.fillStyle = '#f3e3c3'; c.fillRect(-9, 6, 18, 22);
  c.fillStyle = '#d1495b';
  c.beginPath(); c.ellipse(0, 9, pad.w / 2, 14 - pad.squash * 5, 0, Math.PI, Math.PI * 2); c.fill();
  c.fillStyle = '#fff';
  for (const k of [-0.28, 0.05, 0.3]) { circle(c, k * pad.w, 3 + pad.squash * 3, 3); c.fill(); }
  c.restore();
}

function drawBellows(c, b) {
  const [ux, uy] = DIRS[b.dir];
  c.save();
  c.translate(b.x, b.y);
  c.rotate(Math.atan2(uy, ux));
  const wide = 22 - b.squeeze * 10;
  c.fillStyle = '#8d5a3b';
  c.beginPath(); c.moveTo(24, 0); c.lineTo(-18, -wide); c.quadraticCurveTo(-32, 0, -18, wide); c.closePath(); c.fill();
  c.strokeStyle = '#ffe2a8'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#555'; c.fillRect(22, -4, 12, 8);
  c.restore();
  c.fillStyle = '#fff'; c.font = 'bold 16px ' + INFO.font; c.textAlign = 'center';
  c.fillText({ left: '←', right: '→', up: '↑' }[b.dir], b.x - ux * 8, b.y - uy * 8 + 6);
}

/** Bramble: a round little hedgehog with an open, hopeful mouth. */
function drawPet(c, pet, time) {
  const { x, y, mood } = pet;
  const bob = reduceMotion ? 0 : Math.sin(time * 3) * 1.5;
  c.save();
  c.translate(x, y + bob);
  c.fillStyle = '#5e4030';
  c.beginPath();
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI * 0.85 + (i / 18) * Math.PI * 1.3;
    const r = i % 2 ? 46 : 33;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r + 4);
  }
  c.closePath(); c.fill();
  c.fillStyle = '#e9c39b'; circle(c, 0, 4, 31); c.fill();
  c.fillStyle = '#2b1c14';
  for (const s of [-12, 12]) {
    if (mood === 'happy') { c.strokeStyle = '#2b1c14'; c.lineWidth = 3; c.beginPath(); c.arc(s, -10, 5, Math.PI, Math.PI * 2); c.stroke(); }
    else { circle(c, s, -12, 4.5); c.fill(); c.fillStyle = '#fff'; circle(c, s + 1.5, -13.5, 1.5); c.fill(); c.fillStyle = '#2b1c14'; }
  }
  circle(c, 0, -3, 4); c.fill();
  c.fillStyle = '#7a2e35';
  if (mood === 'wait') { c.beginPath(); c.ellipse(0, 13, 11, 10, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#e8737f'; circle(c, 0, 18, 5); c.fill(); }
  else if (mood === 'happy') { c.beginPath(); c.arc(0, 7, 12, 0, Math.PI); c.fill(); }
  else { c.beginPath(); c.arc(0, 19, 9, Math.PI, Math.PI * 2); c.fill(); }
  c.fillStyle = 'rgba(232,110,100,.45)'; circle(c, -21, 4, 6); c.fill(); circle(c, 21, 4, 6); c.fill();
  c.fillStyle = '#5e4030'; circle(c, -16, 33, 7); c.fill(); circle(c, 16, 33, 7); c.fill();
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
