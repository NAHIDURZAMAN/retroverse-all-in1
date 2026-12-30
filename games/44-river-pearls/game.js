/* =========================================================
   44 · RIVER PEARLS: game.js
   Shoot coloured pearls into a chain that drifts down a river.
   Three or more of a colour pop. Don't let it reach the whirlpool!
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the river (path)
             → the chain → shooting → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 660;
const INFO = { id: 'river-pearls', font: '"Trebuchet MS", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels
   path: corners of the river (rounded when it is built), or a spiral
   gun: where the otter sits · count: pearls in the chain · colors: how many colours
   speed: of the chain (px/s) · par: seconds for the third star · powers: chance of a special pearl
   --------------------------------------------------------- */
const spiral = (cx, cy, r0, r1, turns, from) => {
  const pts = [];
  const n = Math.ceil(turns * 36);
  for (let i = 0; i <= n; i++) {
    const a = from + (i / n) * turns * Math.PI * 2;
    const r = r0 + (r1 - r0) * (i / n);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
};
const LEVELS = [
  { name: 'First Ripple', text: 'Aim and shoot. Three pearls of one colour in a row pop.', colors: 3, count: 32, speed: 16, par: 45, powers: 0, gun: [240, 320], path: [[-30, 80], [430, 80], [430, 570], [60, 570], [60, 250]] },
  { name: 'Horseshoe Bay', text: 'Swap your two pearls to get the colour you need.', colors: 3, count: 40, speed: 18, par: 60, powers: 0.04, gun: [240, 340], path: [[-30, 610], [50, 610], [50, 70], [430, 70], [430, 610], [140, 610]] },
  { name: 'The Meander', text: 'Pop one group and the gap may close into another. That is a combo!', colors: 4, count: 45, speed: 18, par: 70, powers: 0.06, gun: [240, 560], path: [[-30, 60], [430, 60], [430, 170], [50, 170], [50, 280], [430, 280], [430, 390], [80, 390]] },
  { name: 'Twin Banks', text: 'Glowing pearls are special: pop them for a surprise.', colors: 4, count: 52, speed: 19, par: 90, powers: 0.1, gun: [240, 370], path: [[-30, 610], [170, 610], [170, 505], [60, 505], [60, 405], [170, 405], [170, 305], [60, 305], [60, 60], [420, 60], [420, 305], [310, 305], [310, 405], [420, 405], [420, 505], [310, 505], [310, 610], [440, 610]] },
  { name: 'Snail Shell', text: 'The river curls inward. The otter watches from the middle.', colors: 4, count: 60, speed: 19, par: 100, powers: 0.08, gun: [240, 330], path: spiral(240, 330, 228, 105, 2.1, Math.PI) },
  { name: 'Reed Stairs', text: 'Five colours now. Keep the front of the chain short.', colors: 5, count: 58, speed: 19, par: 110, powers: 0.1, gun: [240, 70], path: [[-30, 600], [60, 600], [60, 180], [150, 180], [150, 600], [240, 600], [240, 180], [330, 180], [330, 600], [430, 600], [430, 90]] },
  { name: 'Otter’s Lap', text: 'A long way round, and a quicker current.', colors: 5, count: 68, speed: 21, par: 130, powers: 0.1, gun: [240, 330], path: [[-30, 40], [440, 40], [440, 620], [40, 620], [40, 120], [360, 120], [360, 540], [120, 540], [120, 260]] },
  { name: 'Deep Curl', text: 'A tighter spiral. Special pearls can save you.', colors: 5, count: 74, speed: 20, par: 140, powers: 0.12, gun: [240, 330], path: spiral(240, 330, 230, 90, 2.5, 0) },
  { name: 'White Water', text: 'Six colours in the rapids. Think one pearl ahead.', colors: 6, count: 66, speed: 20, par: 150, powers: 0.12, gun: [240, 575], path: [[-30, 50], [430, 50], [430, 140], [50, 140], [50, 230], [430, 230], [430, 320], [50, 320], [50, 410], [430, 410], [430, 500], [150, 500]] },
  { name: 'The Great Whirlpool', text: 'The longest river of all. Good luck, little otter!', colors: 6, count: 85, speed: 20, par: 180, powers: 0.14, gun: [240, 330], path: spiral(240, 330, 232, 80, 2.9, Math.PI / 2) },
];
const EXTRA = null;
const starRules = (level) => ['Pop every pearl', 'Keep the chain out of the last quarter of the river', `Finish in ${formatTime(level.par)} or faster`];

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
   The river: corners → a smooth line, measured every 2 px
   --------------------------------------------------------- */
const R = 14;                 // radius of a pearl
const D = R * 2;              // distance between two touching pearls
const SHOT_SPEED = 900;
const DANGER = 0.75;          // share of the river that costs the second star
const COLORS = ['#ff5d73', '#ffd23f', '#4fd1ff', '#7be06b', '#c792ff', '#ff9a3c'];

/** Cuts every corner with a curve, then walks along the line in equal steps. */
function buildPath(corners, round = 46) {
  const line = [corners[0]];
  for (let i = 1; i < corners.length - 1; i++) {
    const [ax, ay] = corners[i - 1];
    const [bx, by] = corners[i];
    const [cx, cy] = corners[i + 1];
    const d1 = Math.hypot(ax - bx, ay - by);
    const d2 = Math.hypot(cx - bx, cy - by);
    const k1 = Math.min(round, d1 / 2) / d1;
    const k2 = Math.min(round, d2 / 2) / d2;
    const p = [bx + (ax - bx) * k1, by + (ay - by) * k1];
    const q = [bx + (cx - bx) * k2, by + (cy - by) * k2];
    for (let n = 0; n <= 10; n++) {
      const t = n / 10;
      const u = 1 - t;
      line.push([u * u * p[0] + 2 * u * t * bx + t * t * q[0], u * u * p[1] + 2 * u * t * by + t * t * q[1]]);
    }
  }
  line.push(corners[corners.length - 1]);
  const pts = [line[0]];
  let left = 2;
  for (let i = 1; i < line.length; i++) {
    let [x, y] = line[i - 1];
    const [tx, ty] = line[i];
    let d = Math.hypot(tx - x, ty - y);
    while (d >= left) {
      x += (tx - x) * (left / d);
      y += (ty - y) * (left / d);
      pts.push([x, y]);
      d -= left;
      left = 2;
    }
    left -= d;
  }
  return pts;
}

/** The point of the river at distance s from its source. */
function pointAt(s) {
  const i = clamp(s / 2, 0, S.path.length - 1.001);
  const a = Math.floor(i);
  const [x1, y1] = S.path[a];
  const [x2, y2] = S.path[a + 1];
  return { x: lerp(x1, x2, i - a), y: lerp(y1, y2, i - a) };
}

/* ---------------------------------------------------------
   The chain. S.chain[0] is the front pearl (nearest the whirlpool);
   each pearl only remembers how far along the river it is (s).
   --------------------------------------------------------- */
let S = null;

function setupLevel(level) {
  const path = buildPath(level.path);
  S = {
    level, path, length: (path.length - 1) * 2, gun: { x: level.gun[0], y: level.gun[1] },
    chain: [], toCome: level.count, shot: null, angle: -Math.PI / 2, next: [0, 0],
    time: 0, score: 0, combo: 0, reach: 0, slow: 0, back: 0, cool: 0, turn: 0, losing: false, aiming: false,
  };
  S.next = [randomColor(), randomColor()];
}

function makePearl(s) {
  S.toCome--;
  // Now and then the same colour twice, so there is something to shoot at
  const last = S.chain[S.chain.length - 1];
  const color = last && random() < 0.45 ? last.color : Math.floor(random() * S.level.colors);
  const power = random() < S.level.powers ? pick(['bomb', 'slow', 'back']) : null;
  return { s, color, power, ox: 0, oy: 0, pull: 0, feed: false };
}

/** Only colours that are still in the river are handed to the otter. */
function randomColor() {
  const there = [...new Set(S.chain.map((p) => p.color))];
  return there.length ? pick(there) : Math.floor(random() * S.level.colors);
}

function fixShooter() {
  if (!S.chain.length || S.toCome > 0) return;
  const there = new Set(S.chain.map((p) => p.color));
  S.next = S.next.map((c) => (there.has(c) ? c : randomColor()));
}

const touching = (i) => S.chain[i].s - S.chain[i + 1].s < D + 0.6;

/** No two pearls may overlap: the ones behind push the ones in front. */
function pushForward() {
  const c = S.chain;
  for (let i = c.length - 2; i >= 0; i--) if (c[i].s < c[i + 1].s + D) c[i].s = c[i + 1].s + D;
}

function moveChain(dt) {
  const c = S.chain;
  // The intro: the first pearls rush in until a third of the river is filled
  const rushing = S.time < 8 && c.length && c[0].s < S.length * 0.3 && S.toCome > 0;
  let speed = rushing ? 150 : S.level.speed;
  if (!rushing && c.length && c[0].s > S.length * 0.8) speed *= 0.6;   // a last chance near the end
  if (S.slow > 0) speed *= 0.35;
  if (S.back > 0) speed = -70;

  if (!c.length && S.toCome > 0) c.push(makePearl(0));
  if (!c.length) return;
  // Fresh pearls that have to catch up with the chain are marked "feed"
  let last = c.length - 1;
  while (last > 0 && c[last].feed) last--;
  if (S.toCome > 0 && !c[c.length - 1].feed && c[c.length - 1].s > D * 2) c.push({ ...makePearl(0), feed: true });
  if (last < c.length - 1) {
    c[c.length - 1].s += 260 * dt;
    if (c[last].s - c[last + 1].s <= D) for (let i = last + 1; i < c.length; i++) c[i].feed = false;
  }
  c[last].s += speed * dt;
  if (speed < 0) {
    for (let i = last - 1; i >= 0 && touching(i); i--) c[i].s = c[i + 1].s + D;
  }
  pushForward();
  while (S.toCome > 0 && c[c.length - 1].s >= D && c[c.length - 1].s <= D * 2) c.push({ ...makePearl(c[c.length - 1].s - D), feed: c[c.length - 1].feed });
  if (S.toCome > 0 && c[c.length - 1].feed && c[c.length - 1].s > D * 2) c.push({ ...makePearl(c[c.length - 1].s - D), feed: true });

  // Two ends of the same colour pull each other together across a gap
  for (let i = c.length - 2; i >= 0; i--) {
    const front = c[i];
    const behind = c[i + 1];
    if (touching(i)) {
      if (front.pull) { front.pull = 0; checkMatch(i, true); return; }
      continue;
    }
    if (front.color !== behind.color || behind.feed) { front.pull = 0; continue; }
    front.pull = Math.min(520, front.pull + 900 * dt);
    const step = Math.min(front.pull * dt, front.s - behind.s - D);
    let j = i;
    do { c[j].s -= step; j--; } while (j >= 0 && c[j].s - c[j + 1].s < D + 0.6 + step);
  }
  for (const p of c) { p.ox *= Math.pow(0.0001, dt); p.oy *= Math.pow(0.0001, dt); }
}

/** Pops the group around pearl i if it has three or more of one colour. */
function checkMatch(i, chained) {
  const c = S.chain;
  if (!c[i]) return false;
  const color = c[i].color;
  let a = i;
  let b = i;
  while (a > 0 && c[a - 1].color === color && touching(a - 1)) a--;
  while (b < c.length - 1 && c[b + 1].color === color && touching(b)) b++;
  if (b - a < 2) { if (!chained) S.combo = 0; return false; }
  S.combo = chained ? S.combo + 1 : 1;
  popPearls(c.slice(a, b + 1));
  return true;
}

function popPearls(group) {
  const gone = new Set(group);
  // Bombs take their neighbours along (a bomb can set off another)
  for (const p of gone) {
    if (p.power !== 'bomb') continue;
    const at = pointAt(p.s);
    for (const q of S.chain) {
      const o = pointAt(q.s);
      if (q.s > 0 && Math.hypot(o.x - at.x, o.y - at.y) < D * 2.3) gone.add(q);
    }
    sound.noise(0.35, 0.35, 600);
    burst(at.x, at.y, '#fff2b0', 26, 260, 4);
  }
  let mid = null;
  for (const p of gone) {
    const at = pointAt(p.s);
    mid = mid || at;
    burst(at.x, at.y, COLORS[p.color], 8, 150, 5);
    if (p.power === 'slow') { S.slow = 7; floatText('Calm water', at.x, at.y - 16, '#bff3ff'); }
    if (p.power === 'back') { S.back = 1.6; floatText('Back stream', at.x, at.y - 16, '#ffd6ff'); }
  }
  const points = gone.size * 10 * Math.max(1, S.combo);
  S.score += points;
  floatText(S.combo > 1 ? `Combo ${S.combo}!  +${points}` : '+' + points, clamp(mid.x, 70, W - 70), mid.y, '#fff');
  sound.tone(420 * 2 ** (Math.min(S.combo, 6) / 6), 0.18, 'sine', 0.25, 900);
  S.chain = S.chain.filter((p) => !gone.has(p));
  fixShooter();
}

/* ---------------------------------------------------------
   Shooting
   --------------------------------------------------------- */
function shoot() {
  if (S.shot || S.cool > 0 || S.losing) return false;
  const color = S.next[0];
  S.shot = { x: S.gun.x + Math.cos(S.angle) * 30, y: S.gun.y + Math.sin(S.angle) * 30, vx: Math.cos(S.angle) * SHOT_SPEED, vy: Math.sin(S.angle) * SHOT_SPEED, color };
  S.next = [S.next[1], randomColor()];
  S.cool = 0.18;
  sound.tone(300, 0.12, 'triangle', 0.18, 620);
  return true;
}

function swapPearls() {
  if (S.losing) return;
  S.next.reverse();
  sound.tone(660, 0.06, 'sine', 0.15);
}

/** The pearl of the chain that a flying pearl at (x, y) touches, or -1. */
function hitAt(x, y) {
  let best = -1;
  let near = D - 3;
  for (let i = 0; i < S.chain.length; i++) {
    const p = S.chain[i];
    if (p.s < 0) continue;
    const q = pointAt(p.s);
    const d = Math.hypot(q.x - x, q.y - y);
    if (d < near) { near = d; best = i; }
  }
  return best;
}

/** Squeezes the flying pearl into the chain, in front of or behind pearl i. */
function insertPearl(i, shot) {
  const hit = S.chain[i];
  const front = pointAt(hit.s + R);
  const behind = pointAt(hit.s - R);
  const ahead = Math.hypot(front.x - shot.x, front.y - shot.y) < Math.hypot(behind.x - shot.x, behind.y - shot.y);
  const at = ahead ? i : i + 1;
  const p = { s: ahead ? hit.s + D : hit.s, color: shot.color, power: null, ox: 0, oy: 0, pull: 0, feed: hit.feed };
  S.chain.splice(at, 0, p);
  // Pearls in front move up to make room
  for (let j = at - 1; j >= 0; j--) if (S.chain[j].s < S.chain[j + 1].s + D) S.chain[j].s = S.chain[j + 1].s + D;
  const q = pointAt(p.s);
  p.ox = shot.x - q.x;
  p.oy = shot.y - q.y;
  sound.tone(240, 0.07, 'triangle', 0.2);
  checkMatch(at, false);
}

function moveShot(dt) {
  const s = S.shot;
  if (!s) return;
  for (let n = 0; n < 2; n++) {
    s.x += s.vx * dt / 2;
    s.y += s.vy * dt / 2;
    const i = hitAt(s.x, s.y);
    if (i >= 0) { S.shot = null; insertPearl(i, s); return; }
  }
  if (s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20) { S.shot = null; S.combo = 0; }
}

function updateGame(dt) {
  S.time += dt;
  S.slow = Math.max(0, S.slow - dt);
  S.back = Math.max(0, S.back - dt);
  S.cool = Math.max(0, S.cool - dt);
  if (S.losing) {          // everything rushes into the whirlpool
    for (const p of S.chain) p.s += 900 * dt;
    S.chain = S.chain.filter((p) => p.s < S.length);
    if (!S.chain.length) endLevel({ stars: 0, score: S.score, title: 'Swallowed!', reason: `${S.toCome + S.leftAtEnd} pearls were left` });
    return;
  }
  // Turning with the keys: slow at first for fine aiming, then fast
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  S.turn = dir ? S.turn + dt : 0;
  if (dir) S.angle += dir * Math.min(3.2, 0.5 + S.turn * 4) * dt;
  moveShot(dt);
  moveChain(dt);
  if (!S.chain.length) {
    if (S.toCome <= 0) win();
    return;
  }
  const head = S.chain[0].s / S.length;
  S.reach = Math.max(S.reach, head);
  if (head >= 1) {
    S.losing = true;
    S.leftAtEnd = S.chain.length;
    S.shot = null;
    sound.tone(500, 0.9, 'sawtooth', 0.12, 60);
  }
}

const starsFor = (reach, time, par) => 1 + (reach <= DANGER ? 1 : 0) + (time <= par ? 1 : 0);

function win() {
  S.score += Math.max(0, Math.round((1 - S.reach) * 1000));
  endLevel({ stars: starsFor(S.reach, S.time, S.level.par), score: S.score, title: 'River cleared!', reason: `All pearls popped in ${formatTime(S.time)}` });
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'x' || key === 'Shift') { swapPearls(); return true; }
  return false;
}
function onPress(action) {
  if (action === 'fire' || action === 'up') shoot();
  if (action === 'down') swapPearls();
}
function onPointer(type, x, y, kind, button) {
  const onGun = Math.hypot(x - S.gun.x, y - S.gun.y) < 34;
  if (type === 'down') {
    if (button === 2 || onGun) { swapPearls(); S.aiming = false; return; }
    S.aiming = true;
  }
  if (!onGun && (type !== 'up' || S.aiming)) S.angle = Math.atan2(y - S.gun.y, x - S.gun.x);
  // A mouse shoots on the click; a finger aims first and shoots when it lets go
  if (S.aiming && type === (kind === 'touch' ? 'up' : 'down')) shoot();
  if (type === 'up') S.aiming = false;
}

const hudValues = () => [['Pearls', S.chain.length + S.toCome], ['Time', formatTime(S.time)], ['Score', S.score], ['River', Math.round(clamp(S.chain.length ? S.chain[0].s / S.length : 0, 0, 1) * 100) + '%']];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawPearl(c, x, y, color, power, time, r = R) {
  if (power) {
    c.fillStyle = 'rgba(255,255,255,' + (reduceMotion ? 0.4 : 0.3 + Math.sin(time * 6) * 0.2) + ')';
    circle(c, x, y, r + 4); c.fill();
  }
  c.fillStyle = COLORS[color]; circle(c, x, y, r - 0.5); c.fill();
  c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(x, y, r - 0.5, 0.2, Math.PI - 0.2); c.fill();
  c.fillStyle = 'rgba(255,255,255,.75)'; circle(c, x - r * 0.35, y - r * 0.4, r * 0.2); c.fill();
  // A different mark for every colour, so colour is never the only clue
  c.save();
  c.translate(x, y + 1);
  c.scale(r / 14, r / 14);
  c.strokeStyle = c.fillStyle = 'rgba(20,20,45,.62)';
  c.lineWidth = 2.4;
  c.beginPath();
  if (power) {
    c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center';
    c.fillText(power === 'bomb' ? '✸' : power === 'slow' ? '◔' : '↶', 0, 5);
  } else if (color === 0) c.arc(0, 0, 3.5, 0, 7), c.fill();
  else if (color === 1) { c.moveTo(0, -6); c.lineTo(5.5, 4); c.lineTo(-5.5, 4); c.closePath(); c.fill(); }
  else if (color === 2) { c.arc(0, 0, 5, 0, 7); c.stroke(); }
  else if (color === 3) c.fillRect(-4, -4, 8, 8);
  else if (color === 4) { c.moveTo(-5, -5); c.lineTo(5, 5); c.moveTo(5, -5); c.lineTo(-5, 5); c.stroke(); }
  else { c.moveTo(-6, 0); c.lineTo(6, 0); c.moveTo(0, -6); c.lineTo(0, 6); c.stroke(); }
  c.restore();
}

function strokePath(c, width, color) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  S.path.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}

function drawGame(c, time) {
  const t = reduceMotion ? 0 : time;
  c.fillStyle = '#2f6b4a';
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(160,220,140,.16)';                    // tufts of grass
  for (let i = 0; i < 70; i++) { circle(c, (i * 137) % W, (i * 271) % H, 3 + (i % 5) * 2); c.fill(); }

  c.lineCap = 'round';
  c.lineJoin = 'round';
  strokePath(c, D + 16, '#c9a96b');
  strokePath(c, D + 6, '#1f5f7a');
  strokePath(c, D - 6, '#2a7a96');
  c.setLineDash([6, 34]);
  c.lineDashOffset = -t * 30;
  strokePath(c, 3, 'rgba(200,245,255,.5)');
  c.setLineDash([]);

  // The whirlpool at the end
  const end = pointAt(S.length);
  c.save();
  c.translate(end.x, end.y);
  c.rotate(t * 2);
  c.fillStyle = '#0b2533'; circle(c, 0, 0, R + 9); c.fill();
  c.strokeStyle = S.chain.length && S.chain[0].s > S.length * DANGER ? '#ff5d73' : '#8fd8ec';
  c.lineWidth = 3;
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 6 + i * 6, i * 2, i * 2 + 3.6); c.stroke(); }
  c.restore();

  // The flag that marks the last quarter
  const flag = pointAt(S.length * DANGER);
  c.strokeStyle = '#3a2a1a'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(flag.x + 14, flag.y - 2); c.lineTo(flag.x + 14, flag.y - 28); c.stroke();
  c.fillStyle = '#ff5d73'; c.beginPath(); c.moveTo(flag.x + 14, flag.y - 28); c.lineTo(flag.x + 28, flag.y - 23); c.lineTo(flag.x + 14, flag.y - 18); c.fill();

  for (let i = S.chain.length - 1; i >= 0; i--) {
    const p = S.chain[i];
    if (p.s <= 0) continue;
    const q = pointAt(p.s);
    drawPearl(c, q.x + p.ox, q.y + p.oy, p.color, p.power, t);
  }
  drawAim(c);
  drawOtter(c, t);
  if (S.shot) drawPearl(c, S.shot.x, S.shot.y, S.shot.color, null, t);
}

/** A dotted line that stops where the pearl would hit. */
function drawAim(c) {
  if (S.losing) return;
  c.fillStyle = COLORS[S.next[0]];
  for (let d = 42; d < 700; d += 14) {
    const x = S.gun.x + Math.cos(S.angle) * d;
    const y = S.gun.y + Math.sin(S.angle) * d;
    if (x < 0 || x > W || y < 0 || y > H) break;
    if (hitAt(x, y) >= 0) { c.strokeStyle = '#fff'; c.lineWidth = 2; circle(c, x, y, R); c.stroke(); break; }
    circle(c, x, y, 2.5); c.fill();
  }
}

function drawOtter(c, t) {
  const { x, y } = S.gun;
  c.fillStyle = '#8d8f98'; circle(c, x, y + 4, 34); c.fill();      // the rock
  c.fillStyle = '#a9abb5'; circle(c, x - 6, y - 2, 26); c.fill();
  c.save();
  c.translate(x, y);
  c.rotate(S.angle + Math.PI / 2);
  c.fillStyle = '#7a4a2b';
  c.beginPath(); c.ellipse(0, 10, 17, 22, 0, 0, 7); c.fill();     // body
  c.beginPath(); c.ellipse(Math.sin(t * 3) * 4, 32, 5, 11, 0, 0, 7); c.fill();   // tail
  circle(c, -11, -12, 6); c.fill(); circle(c, 11, -12, 6); c.fill();   // ears
  circle(c, 0, -5, 15); c.fill();                                   // head
  c.fillStyle = '#e8c9a0'; c.beginPath(); c.ellipse(0, -10, 9, 7, 0, 0, 7); c.fill();
  c.fillStyle = '#231408';
  circle(c, -6, -7, 2.2); c.fill(); circle(c, 6, -7, 2.2); c.fill(); circle(c, 0, -14, 2.8); c.fill();
  c.restore();
  if (!S.losing) {
    drawPearl(c, x + Math.cos(S.angle) * 28, y + Math.sin(S.angle) * 28, S.next[0], null, t, 12);
    drawPearl(c, x - Math.cos(S.angle) * 14, y - Math.sin(S.angle) * 14, S.next[1], null, t, 8);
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.button);
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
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
