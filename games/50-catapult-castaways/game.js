/* =========================================================
   50 · CATAPULT CASTAWAYS: game.js
   Fling coconuts at the forts of the seagulls who took your lunch.
   A small rigid-body physics engine, plain JavaScript and canvas.

   Sections: levels → helpers and sound → physics
             → turns and shots → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 520;
const INFO = { id: 'catapult-castaways', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };
const GROUND = 470;

/* ---------------------------------------------------------
   Levels. Heights are measured upward from the sand.
     L.post(x, base, height, material)   an upright piece
     L.plank(x, base, width, material)   a flat piece
     L.crate(x, base, size, material)    a square block
     L.gull(x, base)                     a gull standing there
     L.rock(x, base, width, height)      a rock that never moves
     L.hut(x, base, width, height, material)  two posts and a plank
   Materials: wood (bamboo), glass (bottles), stone.
   ammo: c coconut · t triple nut (tap to split) · p puffer (tap to burst)
   par: shots needed for three stars
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Fling', text: 'Drag back, let go, and knock the gull off its bamboo stand.', ammo: 'cccc', par: 1,
    build(L) { L.hut(440, 0, 90, 70, 'wood'); L.gull(440, 82); } },
  { name: 'Two Huts', text: 'Two gulls, two huts. A good bounce can get both.', ammo: 'cccc', par: 2,
    build(L) { L.hut(380, 0, 70, 60, 'wood'); L.gull(380, 0); L.hut(520, 0, 70, 80, 'wood'); L.gull(520, 92); } },
  { name: 'Bottle Tower', text: 'Bottle glass breaks at the slightest knock.', ammo: 'cccc', par: 1,
    build(L) { L.hut(470, 0, 90, 60, 'glass'); L.gull(470, 0); L.hut(470, 72, 80, 60, 'glass'); L.gull(470, 72); L.gull(470, 144); } },
  { name: 'Triple Trouble', text: 'New: the triple nut. Tap while it flies and it splits in three.', ammo: 'tttc', par: 2,
    build(L) { for (const x of [350, 450, 550]) { L.post(x, 0, 60, 'wood'); L.plank(x, 60, 50, 'wood'); L.gull(x, 72); } } },
  { name: 'Rock Shelter', text: 'Stone is heavy and tough. Aim for the weak side.', ammo: 'cccc', par: 2,
    build(L) { L.post(410, 0, 80, 'stone'); L.gull(465, 0); L.post(520, 0, 80, 'wood'); L.plank(465, 80, 140, 'wood'); L.gull(440, 92); L.crate(500, 92, 30, 'stone'); } },
  { name: 'The Cliff', text: 'The gulls moved up onto a rock. Rocks do not budge.', ammo: 'ccccc', par: 2,
    build(L) { L.rock(470, 0, 170, 100); L.hut(440, 100, 70, 60, 'wood'); L.gull(440, 100); L.gull(440, 172); L.crate(520, 100, 34, 'glass'); L.gull(520, 134); } },
  { name: 'Puffer Surprise', text: 'New: the puffer fish. Tap to make it burst!', ammo: 'ppcc', par: 2,
    build(L) { L.post(390, 0, 90, 'stone'); L.post(570, 0, 90, 'stone'); L.plank(480, 90, 200, 'wood'); L.gull(440, 0); L.gull(520, 0); L.hut(480, 102, 90, 50, 'wood'); L.gull(480, 102); } },
  { name: 'Twin Towers', text: 'Tall towers fall nicely if you hit them high or low.', ammo: 'tccpc', par: 2,
    build(L) { for (const x of [390, 540]) { L.hut(x, 0, 66, 60, 'wood'); L.gull(x, 0); L.hut(x, 72, 66, 60, x < 450 ? 'glass' : 'wood'); L.gull(x, 72); L.gull(x, 144); } } },
  { name: 'Behind the Wall', text: 'A stone wall guards the camp. Lob over it.', ammo: 'cctpcc', par: 3,
    build(L) { L.rock(330, 0, 26, 110); L.hut(450, 0, 80, 60, 'wood'); L.gull(450, 0); L.gull(450, 72); L.hut(560, 0, 70, 60, 'glass'); L.gull(560, 0); L.crate(560, 72, 36, 'wood'); } },
  { name: 'Gull Palace', text: 'The royal fort. Use everything you have!', ammo: 'ptpccc', par: 3,
    build(L) {
      L.hut(380, 0, 90, 60, 'stone'); L.gull(380, 0); L.hut(470, 0, 90, 60, 'wood'); L.gull(470, 0); L.hut(560, 0, 90, 60, 'stone'); L.gull(560, 0);
      L.hut(425, 72, 80, 60, 'wood'); L.gull(408, 72); L.hut(515, 72, 80, 60, 'wood'); L.gull(532, 72);
      L.hut(470, 144, 100, 50, 'glass'); L.gull(470, 144); L.gull(470, 206);
    } },
];
const EXTRA = null;
const starRules = (level) => ['Chase off every gull', `Use ${level.par + 1} shots or fewer`, `Use ${level.par} shot${level.par > 1 ? 's' : ''} or fewer`];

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
   Physics: boxes and circles that push each other apart.
   Sequential impulses with warm starting: every contact
   remembers how hard it pushed last step, so stacks stand still.
   --------------------------------------------------------- */
const GRAVITY = 500;
const ITERATIONS = 12;
const MATERIALS = {
  wood: { density: 1, hp: 320, color: '#d9a441', edge: '#7a5218', score: 100 },
  glass: { density: 0.8, hp: 110, color: 'rgba(130,225,190,.8)', edge: '#1d7d63', score: 80 },
  stone: { density: 2.4, hp: 1100, color: '#9aa3ad', edge: '#4c5661', score: 200 },
};

function makeBody(kind, x, y, o) {
  const b = { id: ++S.ids, kind, x, y, a: 0, vx: 0, vy: 0, w: 0, hw: 0, hh: 0, r: 0, im: 0, ii: 0, hp: Infinity, flash: 0, gone: false, mat: null, ...o };
  if (o.density) {
    const m = o.density * (b.r ? Math.PI * b.r * b.r : 4 * b.hw * b.hh) / 1000;
    b.im = 1 / m;
    b.ii = 1 / (b.r ? m * b.r * b.r / 2 : m * (b.hw * b.hw + b.hh * b.hh) / 3);
  }
  b.reach = b.r || Math.hypot(b.hw, b.hh);
  S.bodies.push(b);
  return b;
}

/** Corners of a box, going round, with the outward direction of each side. */
function corners(b) {
  const c = Math.cos(b.a), s = Math.sin(b.a);
  const p = [[-b.hw, -b.hh], [b.hw, -b.hh], [b.hw, b.hh], [-b.hw, b.hh]].map(([x, y]) => [b.x + c * x - s * y, b.y + s * x + c * y]);
  const n = [[s, -c], [c, s], [-s, c], [-c, -s]];
  return { p, n };
}

/** The side of one box that the other box is furthest outside of. */
function bestSide(A, B) {
  let best = -Infinity, side = 0;
  for (let i = 0; i < 4; i++) {
    let low = Infinity;
    for (const q of B.p) low = Math.min(low, (q[0] - A.p[i][0]) * A.n[i][0] + (q[1] - A.p[i][1]) * A.n[i][1]);
    if (low > best) { best = low; side = i; }
  }
  return { sep: best, side };
}

/** Keeps the part of a two-point segment with dot(point, d) <= limit. */
function clip(seg, dx, dy, limit, id) {
  const [a, b] = seg;
  const da = a.x * dx + a.y * dy - limit, db = b.x * dx + b.y * dy - limit;
  const out = seg.filter((q, i) => (i ? db : da) <= 0);
  if (da * db < 0) {
    const t = da / (da - db);
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, id });
  }
  return out;
}

/** Contact points between two boxes: normal points from a to b. */
function boxBox(a, b) {
  const A = corners(a), B = corners(b);
  const sa = bestSide(A, B), sb = bestSide(B, A);
  if (sa.sep > 0 || sb.sep > 0) return null;
  const flip = sb.sep > sa.sep + 0.05;
  const ref = flip ? B : A, inc = flip ? A : B, side = flip ? sb.side : sa.side;
  const n = ref.n[side];
  let k = 0, low = Infinity;
  for (let i = 0; i < 4; i++) {
    const d = inc.n[i][0] * n[0] + inc.n[i][1] * n[1];
    if (d < low) { low = d; k = i; }
  }
  const at = (P, i, id) => ({ x: P.p[i % 4][0], y: P.p[i % 4][1], id });
  const r1 = ref.p[side], r2 = ref.p[(side + 1) % 4];
  const tx = (r2[0] - r1[0]), ty = (r2[1] - r1[1]), len = Math.hypot(tx, ty), ux = tx / len, uy = ty / len;
  let seg = [at(inc, k, k), at(inc, k + 1, (k + 1) % 4)];
  seg = clip(seg, -ux, -uy, -(r1[0] * ux + r1[1] * uy), 4 + side);
  if (seg.length < 2) return null;
  seg = clip(seg, ux, uy, r2[0] * ux + r2[1] * uy, 8 + side);
  const points = [];
  for (const q of seg) {
    const sep = (q.x - r1[0]) * n[0] + (q.y - r1[1]) * n[1];
    if (sep <= 0) points.push({ x: q.x, y: q.y, sep, id: (flip ? 100 : 0) + side * 16 + q.id });
  }
  const s = flip ? -1 : 1;
  return points.length ? { nx: n[0] * s, ny: n[1] * s, points } : null;
}

/** Circle a against box or circle b. */
function circleHit(a, b) {
  if (b.r) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), sep = d - a.r - b.r;
    if (sep > 0) return null;
    const nx = d ? dx / d : 0, ny = d ? dy / d : 1;
    return { nx, ny, points: [{ x: a.x + nx * a.r, y: a.y + ny * a.r, sep, id: 0 }] };
  }
  const c = Math.cos(b.a), s = Math.sin(b.a);
  const dx = a.x - b.x, dy = a.y - b.y;
  const lx = c * dx + s * dy, ly = -s * dx + c * dy;
  let qx = clamp(lx, -b.hw, b.hw), qy = clamp(ly, -b.hh, b.hh);
  let ox, oy, sep;                                  // direction from the box out to the circle
  if (qx !== lx || qy !== ly) {
    const d = Math.hypot(lx - qx, ly - qy);
    sep = d - a.r; ox = (lx - qx) / d; oy = (ly - qy) / d;
  } else if (b.hw - Math.abs(lx) < b.hh - Math.abs(ly)) {
    ox = lx < 0 ? -1 : 1; oy = 0; qx = ox * b.hw; sep = -(b.hw - Math.abs(lx)) - a.r;
  } else {
    ox = 0; oy = ly < 0 ? -1 : 1; qy = oy * b.hh; sep = -(b.hh - Math.abs(ly)) - a.r;
  }
  if (sep > 0) return null;
  return { nx: -(c * ox - s * oy), ny: -(s * ox + c * oy), points: [{ x: b.x + c * qx - s * qy, y: b.y + s * qx + c * qy, sep, id: 0 }] };
}

function impulse(a, b, p, x, y) {
  a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (p.ax * y - p.ay * x) * a.ii;
  b.vx += x * b.im; b.vy += y * b.im; b.w += (p.bx * y - p.by * x) * b.ii;
}
const relX = (a, b, p) => b.vx - b.w * p.by - a.vx + a.w * p.ay;
const relY = (a, b, p) => b.vy + b.w * p.bx - a.vy - a.w * p.ax;

function stepWorld(dt) {
  const list = S.bodies;
  for (const b of list) if (b.im) b.vy += GRAVITY * dt;
  const found = [], hits = [], next = new Map();
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      let a = list[i], b = list[j];
      if ((!a.im && !b.im) || Math.abs(a.x - b.x) > a.reach + b.reach || Math.abs(a.y - b.y) > a.reach + b.reach) continue;
      if (b.r && !a.r) { const t = a; a = b; b = t; }
      const m = a.r ? circleHit(a, b) : boxBox(a, b);
      if (!m) continue;
      const key = a.id * 10000 + b.id;
      const old = S.contacts.get(key);
      const tx = -m.ny, ty = m.nx;
      let approach = 0;
      for (const p of m.points) {
        p.ax = p.x - a.x; p.ay = p.y - a.y; p.bx = p.x - b.x; p.by = p.y - b.y;
        const an = p.ax * m.ny - p.ay * m.nx, bn = p.bx * m.ny - p.by * m.nx;
        const at = p.ax * ty - p.ay * tx, bt = p.bx * ty - p.by * tx;
        p.mn = 1 / (a.im + b.im + a.ii * an * an + b.ii * bn * bn);
        p.mt = 1 / (a.im + b.im + a.ii * at * at + b.ii * bt * bt);
        const vn = relX(a, b, p) * m.nx + relY(a, b, p) * m.ny;
        approach = Math.max(approach, -vn);
        p.bias = 0.15 / dt * Math.max(0, -p.sep - 0.4);
        if (!old && vn < -60) p.bias = Math.max(p.bias, -0.2 * vn);
        const was = old && old.find((q) => q.id === p.id);
        p.pn = was ? was.pn : 0;
        p.pt = was ? was.pt : 0;
      }
      next.set(key, m.points);
      found.push({ a, b, m });
      if (!old && approach > 100) hits.push({ a, b, speed: approach });
    }
  }
  for (const { a, b, m } of found) for (const p of m.points) impulse(a, b, p, m.nx * p.pn - m.ny * p.pt, m.ny * p.pn + m.nx * p.pt);
  for (let it = 0; it < ITERATIONS; it++) {
    for (const { a, b, m } of found) {
      const tx = -m.ny, ty = m.nx;
      for (const p of m.points) {
        const vn = relX(a, b, p) * m.nx + relY(a, b, p) * m.ny;
        const pn = Math.max(0, p.pn + (p.bias - vn) * p.mn);
        impulse(a, b, p, m.nx * (pn - p.pn), m.ny * (pn - p.pn));
        p.pn = pn;
        const vt = relX(a, b, p) * tx + relY(a, b, p) * ty;
        const pt = clamp(p.pt - vt * p.mt, -0.7 * pn, 0.7 * pn);
        impulse(a, b, p, tx * (pt - p.pt), ty * (pt - p.pt));
        p.pt = pt;
      }
    }
  }
  S.contacts = next;
  for (const b of list) {
    if (!b.im) continue;
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
    if (b.r && b.touched) { b.vx *= 1 - 0.7 * dt; b.w *= 1 - 1.5 * dt; }   // rolling slows down
    if (b.kind === 'gull' && b.touched && Math.hypot(b.vx, b.vy) < 30) { b.vx *= 1 - 12 * dt; b.w *= 1 - 12 * dt; }   // gulls have feet
    if (b.flash > 0) b.flash -= dt * 4;
  }
  for (const { a, b } of found) { a.touched = true; b.touched = true; }
  for (const h of hits) {
    const force = (h.speed - 100) / (h.a.im + h.b.im);
    hurt(h.a, force);
    hurt(h.b, force);
    if (force > 40) sound.noise(0.08, Math.min(0.3, force / 900), 500);
  }
}

function hurt(body, force) {
  if (body.kind === 'shot') { if (body.ammo === 'p' && !body.fuse) body.fuse = 0.6; return; }
  if (body.gone || force <= 0) return;
  body.hp -= force;
  body.flash = 1;
  if (body.hp <= 0) destroy(body);
}

function destroy(b) {
  if (b.gone) return;
  b.gone = true;
  if (b.kind === 'gull') {
    S.gulls--;
    S.score += 500;
    floatText('Squawk! +500', b.x, b.y - 16, '#fff');
    burst(b.x, b.y, '#fff', 16, 170, 6);
    sound.tone(900, 0.25, 'sawtooth', 0.12, 350);
  } else if (b.kind === 'block') {
    S.score += MATERIALS[b.mat].score;
    burst(b.x, b.y, MATERIALS[b.mat].edge, 12, 150, 5);
    if (b.mat === 'glass') sound.tone(1600, 0.12, 'triangle', 0.15, 900);
    else sound.noise(0.18, 0.3, b.mat === 'wood' ? 900 : 350);
  }
}

/* ---------------------------------------------------------
   Turns and shots
   --------------------------------------------------------- */
let S = null;
const SLING = { x: 92, y: GROUND - 82 };
const MAX_SPEED = 660;
const AMMO = {
  c: { name: 'Coconut', r: 12, density: 4 },
  t: { name: 'Triple', r: 10, density: 4 },
  p: { name: 'Puffer', r: 13, density: 2 },
};

/** The helpers a level uses to put its fort together. */
function builder() {
  const block = (x, base, w, h, mat) => makeBody('block', x, GROUND - base - h / 2, { hw: w / 2, hh: h / 2, mat, density: MATERIALS[mat].density, hp: MATERIALS[mat].hp });
  const L = {
    post: (x, base, h, mat) => block(x, base, 14, h, mat),
    plank: (x, base, w, mat) => block(x, base, w, 12, mat),
    crate: (x, base, size, mat) => block(x, base, size, size, mat),
    hut(x, base, w, h, mat) { L.post(x - w / 2 + 7, base, h, mat); L.post(x + w / 2 - 7, base, h, mat); L.plank(x, base + h, w, mat); },
    gull: (x, base) => { S.gulls++; return makeBody('gull', x, GROUND - base - 13, { r: 13, density: 1, hp: 35 }); },
    rock: (x, base, w, h) => makeBody('rock', x, GROUND - base - h / 2, { hw: w / 2, hh: h / 2 }),
  };
  return L;
}

function setupLevel(level) {
  S = { level, bodies: [], contacts: new Map(), ids: 0, gulls: 0, score: 0, time: 0, used: 0, queue: [...level.ammo], flying: false, flight: 0, calm: 0, won: 0, aim: { angle: 40, power: 0.75 }, drag: null, trail: [], oldTrail: [] };
  makeBody('ground', 500, GROUND + 100, { hw: 1500, hh: 100 });
  level.build(builder());
}

const velocity = () => {
  const v = MAX_SPEED * S.aim.power, a = S.aim.angle * Math.PI / 180;
  return { vx: v * Math.cos(a), vy: -v * Math.sin(a) };
};

function fire() {
  if (S.flying || !S.queue.length || S.won) return;
  const ammo = S.queue.shift();
  const kind = AMMO[ammo];
  makeBody('shot', SLING.x, SLING.y, { r: kind.r, density: kind.density, ammo, special: ammo !== 'c', fuse: 0, ...velocity() });
  S.used++;
  S.flying = true;
  S.flight = S.calm = 0;
  S.oldTrail = S.trail;
  S.trail = [];
  S.drag = null;
  sound.tone(180, 0.25, 'triangle', 0.3, 520);
}

/** The second tap: split the triple nut, or burst the puffer. */
function special() {
  const shot = S.bodies.find((b) => b.kind === 'shot' && b.special);
  if (!shot) return;
  shot.special = false;
  if (shot.ammo === 'p') { explode(shot); return; }
  const speed = Math.hypot(shot.vx, shot.vy), angle = Math.atan2(shot.vy, shot.vx);
  for (const turn of [-0.2, 0.2]) {
    const side = Math.sign(turn) * 22;
    makeBody('shot', shot.x - Math.sin(angle) * side, shot.y + Math.cos(angle) * side, { r: shot.r, density: AMMO.t.density, ammo: 't', special: false, vx: Math.cos(angle + turn) * speed, vy: Math.sin(angle + turn) * speed });
  }
  sound.tone(600, 0.15, 'square', 0.12, 1200);
}

function explode(shot) {
  shot.gone = true;
  const R = 105;
  for (const b of S.bodies) {
    if (b === shot || !b.im || b.gone) continue;
    const dx = b.x - shot.x, dy = b.y - shot.y, d = Math.hypot(dx, dy) || 1;
    if (d > R + b.reach / 2) continue;
    const near = clamp(1 - (d - b.reach / 2) / R, 0.15, 1);
    b.vx += dx / d * 330 * near;
    b.vy += (dy / d * 330 - 90) * near;
    hurt(b, 420 * near);
  }
  burst(shot.x, shot.y, '#ffb703', 40, 300, 7);
  floatText('BOOM!', shot.x, shot.y, '#e85d04');
  sound.noise(0.5, 0.5, 500);
}

function updateGame(dt) {
  S.time += dt;
  if (!S.flying) {
    const turn = (keys.up ? 1 : 0) - (keys.down ? 1 : 0), pull = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    S.aim.angle = clamp(S.aim.angle + turn * 40 * dt, -20, 85);
    S.aim.power = clamp(S.aim.power + pull * 0.4 * dt, 0.2, 1);
  }
  if (!S.used) return;                    // the forts stand still until the first shot
  stepWorld(dt);
  for (const b of S.bodies) {
    if (b.kind === 'shot' && b.fuse && !b.gone && (b.fuse -= dt) <= 0) explode(b);
    if (b.im && !b.gone && (b.x > W + 40 || b.x < -60 || b.y > H + 100)) destroy(b), b.gone = true;
  }
  S.bodies = S.bodies.filter((b) => !b.gone);

  if (!S.gulls) {                         // let the dust settle for a moment, then celebrate
    S.won += dt;
    if (S.won > 1) finishLevel(true);
    return;
  }
  if (!S.flying) return;
  S.flight += dt;
  const lead = S.bodies.find((b) => b.kind === 'shot');
  if (lead && !lead.touched && S.trail.length < 90 && Math.floor(S.flight * 20) > S.trail.length) S.trail.push([lead.x, lead.y]);
  const moving = S.bodies.some((b) => b.im && (Math.hypot(b.vx, b.vy) > 14 || b.fuse > 0));
  S.calm = moving ? 0 : S.calm + dt;
  if (S.calm > 0.6 || S.flight > 7) {     // the turn is over
    S.bodies = S.bodies.filter((b) => b.kind !== 'shot');
    S.flying = false;
    if (!S.queue.length) finishLevel(false);
  }
}

const starsFor = (used, par) => (used <= par ? 3 : used <= par + 1 ? 2 : 1);

function finishLevel(won) {
  if (won) {
    S.score += S.queue.length * 1000;
    endLevel({ stars: starsFor(S.used, S.level.par), score: S.score, title: 'Lunch is yours!', reason: `Every gull is gone after ${S.used} shot${S.used > 1 ? 's' : ''}` });
  } else {
    endLevel({ stars: 0, score: S.score, title: 'The gulls are laughing', reason: `${S.gulls} gull${S.gulls > 1 ? 's are' : ' is'} still there` });
  }
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  if (action !== 'fire') return;
  if (S.flying) special(); else fire();
}
/** Drag back anywhere (like pulling the band) and let go. */
function onPointer(type, x, y) {
  if (type === 'down') {
    if (S.flying) special(); else S.drag = { x, y, pull: 0 };
  } else if (S.drag) {
    const dx = S.drag.x - x, dy = S.drag.y - y, d = Math.hypot(dx, dy);
    S.drag.pull = d;
    if (d > 8) {
      S.aim.angle = clamp(Math.atan2(-dy, dx) * 180 / Math.PI, -20, 85);
      S.aim.power = clamp(d / 110, 0.2, 1);
    }
    if (type === 'up') { if (d > 18) fire(); else S.drag = null; }
  }
}

const hudValues = () => [['Gulls', S.gulls], ['Shots', S.queue.length], ['Score', S.score], ['Next', S.queue.length ? AMMO[S.queue[0]].name : '–']];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawShot(c, x, y, ammo, r, a) {
  c.save(); c.translate(x, y); c.rotate(a);
  if (ammo === 'p') {
    c.strokeStyle = '#a85d00'; c.lineWidth = 2.5;
    for (let i = 0; i < 10; i++) { c.rotate(Math.PI / 5); c.beginPath(); c.moveTo(r - 2, 0); c.lineTo(r + 4, 0); c.stroke(); }
    c.fillStyle = '#ffc43d'; circle(c, 0, 0, r); c.fill(); c.stroke();
    c.fillStyle = '#fff'; circle(c, 4, -3, 4); c.fill(); c.fillStyle = '#222'; circle(c, 5, -3, 2); c.fill();
  } else {
    c.fillStyle = ammo === 't' ? '#5f8f2a' : '#7a4a22'; circle(c, 0, 0, r); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#2f1a08'; for (const [dx, dy] of [[-3, -3], [3, -3], [0, 2]]) { circle(c, dx, dy, 1.7); c.fill(); }
  }
  c.restore();
}

function drawGull(c, g, time) {
  c.save(); c.translate(g.x, g.y); c.rotate(g.a);
  const bob = reduceMotion ? 0 : Math.sin(time * 3 + g.id);
  c.fillStyle = '#fff'; circle(c, 0, 0, g.r); c.fill();
  c.strokeStyle = '#475569'; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = '#94a3b8'; c.beginPath(); c.ellipse(-4, 3 + bob, 8, 5, 0.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#111'; circle(c, 1, -4, 2); c.fill(); circle(c, 8, -4, 2); c.fill();
  c.fillStyle = '#f59e0b'; c.beginPath(); c.moveTo(3, -1); c.lineTo(17, 2); c.lineTo(3, 5); c.fill();
  if (g.hp < 20) { c.strokeStyle = '#dc2626'; c.beginPath(); c.moveTo(-8, -9); c.lineTo(-2, -5); c.stroke(); }
  c.restore();
}

function drawBlock(c, b) {
  const m = MATERIALS[b.mat];
  c.save(); c.translate(b.x, b.y); c.rotate(b.a);
  c.fillStyle = m.color; c.strokeStyle = m.edge; c.lineWidth = 2;
  roundRect(c, -b.hw + 1, -b.hh + 1, b.hw * 2 - 2, b.hh * 2 - 2, b.mat === 'stone' ? 5 : 3); c.fill(); c.stroke();
  c.lineWidth = 1.2;
  const tall = b.hh > b.hw, long = Math.max(b.hw, b.hh);
  c.beginPath();
  if (b.mat === 'wood') for (let k = -long + 18; k < long - 6; k += 20) { if (tall) { c.moveTo(-b.hw + 2, k); c.lineTo(b.hw - 2, k); } else { c.moveTo(k, -b.hh + 2); c.lineTo(k, b.hh - 2); } }
  if (b.mat === 'glass') { c.strokeStyle = 'rgba(255,255,255,.9)'; c.moveTo(-b.hw + 3, b.hh - 6); c.lineTo(-b.hw + 3, -b.hh + 4); c.lineTo(-b.hw + 10, -b.hh + 4); }
  if (b.hp < m.hp * 0.6) { c.moveTo(-b.hw * 0.6, -b.hh * 0.7); c.lineTo(0, 0); c.lineTo(-b.hw * 0.2, b.hh * 0.6); c.moveTo(0, 0); c.lineTo(b.hw * 0.6, b.hh * 0.2); }
  c.stroke();
  if (b.flash > 0) { c.globalAlpha = clamp(b.flash, 0, 1) * 0.5; c.fillStyle = '#fff'; c.fillRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2); }
  c.restore();
}

function drawScenery(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#62c3e0'); sky.addColorStop(1, '#ffe9b8');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff3b0'; circle(c, 530, 80, 34); c.fill();
  const drift = reduceMotion ? 0 : time * 6;
  c.fillStyle = 'rgba(255,255,255,.8)';
  for (const [x, y] of [[60, 70], [290, 120], [470, 45]]) {
    const cx = (x + drift) % (W + 120) - 60;
    for (const [dx, dy, r] of [[0, 0, 18], [20, -8, 22], [42, 0, 16]]) { circle(c, cx + dx, y + dy, r); c.fill(); }
  }
  c.fillStyle = '#2a9db5'; c.fillRect(0, 360, W, GROUND - 360);
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 2;
  for (let i = 0; i < 14; i++) { const x = (i * 97 + drift * 1.5) % W, y = 374 + (i * 31) % 80; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 9, y - 5, x + 18, y); c.stroke(); }
  c.fillStyle = '#f2cd7e'; c.fillRect(0, GROUND, W, H - GROUND);
  c.fillStyle = '#d9ac58'; c.fillRect(0, GROUND, W, 4);
  for (let i = 0; i < 40; i++) c.fillRect((i * 83) % W, GROUND + 9 + (i * 29) % 38, 3, 2);
  // A palm tree behind the catapult
  c.strokeStyle = '#8a5a2b'; c.lineWidth = 11; c.beginPath(); c.moveTo(22, GROUND); c.quadraticCurveTo(10, 370, 36, 290); c.stroke();
  c.strokeStyle = '#2f8f4e'; c.lineWidth = 8;
  for (const [ex, ey] of [[-30, 300], [0, 250], [60, 240], [95, 285], [70, 330]]) { c.beginPath(); c.moveTo(36, 290); c.quadraticCurveTo((36 + ex) / 2, ey - 30, ex, ey); c.stroke(); }
}

function drawGame(c, time) {
  drawScenery(c, time);
  const ready = !S.flying && S.queue.length && !S.won;
  const v = velocity();
  const pull = { x: SLING.x - v.vx / MAX_SPEED * 46, y: SLING.y - v.vy / MAX_SPEED * 46 };
  const fork = (dx, back) => {
    c.strokeStyle = back ? '#6b4018' : '#8a5a2b'; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(SLING.x, GROUND); c.lineTo(SLING.x, SLING.y + 34); c.lineTo(SLING.x + dx, SLING.y - 4); c.stroke();
  };
  const band = (dx) => {
    if (!ready) return;
    c.strokeStyle = '#b91c1c'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(SLING.x + dx, SLING.y - 4); c.lineTo(pull.x, pull.y); c.stroke();
  };
  fork(16, true); band(16);
  if (ready) drawShot(c, pull.x, pull.y, S.queue[0], AMMO[S.queue[0]].r, 0);
  band(-16); fork(-16, false);
  c.lineCap = 'butt';
  // Waiting ammunition lies on the sand
  S.queue.slice(ready ? 1 : 0).forEach((a, i) => drawShot(c, 130 + i * 24, GROUND + 18, a, 10, 0));

  c.fillStyle = 'rgba(255,255,255,.45)';
  for (const [x, y] of S.oldTrail) { circle(c, x, y, 2); c.fill(); }
  c.fillStyle = '#fff';
  for (const [x, y] of S.trail) { circle(c, x, y, 2.5); c.fill(); }
  if (ready) {                                      // a short preview of the flight
    c.fillStyle = '#7c2d12';
    for (let i = 1; i <= 9; i++) { const t = i * 0.055; circle(c, SLING.x + v.vx * t, SLING.y + v.vy * t + GRAVITY * t * t / 2, 3 - i * 0.2); c.fill(); }
  }
  for (const b of S.bodies) {
    if (b.kind === 'rock') {
      c.fillStyle = '#6b7280'; roundRect(c, b.x - b.hw, b.y - b.hh, b.hw * 2, b.hh * 2, 6); c.fill();
      c.fillStyle = '#4b5563'; for (let i = 0; i < b.hw * b.hh / 130; i++) c.fillRect(b.x - b.hw + 5 + (i * 41) % (b.hw * 2 - 12), b.y - b.hh + 8 + (i * 23) % (b.hh * 2 - 14), 7, 4);
      c.fillStyle = '#4d9a58'; c.fillRect(b.x - b.hw + 2, b.y - b.hh, b.hw * 2 - 4, 5);
    } else if (b.kind === 'block') drawBlock(c, b);
    else if (b.kind === 'gull') drawGull(c, b, time);
    else if (b.kind === 'shot') drawShot(c, b.x, b.y, b.ammo, b.r, b.a);
  }
  c.fillStyle = '#4a2c12'; c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center';
  if (game.state === 'playing') {
    if (ready && !S.used) c.fillText('Drag back and let go', 170, 250);
    if (S.flying && S.bodies.some((b) => b.kind === 'shot' && b.special)) c.fillText('Tap or Space!', W / 2, 40);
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
