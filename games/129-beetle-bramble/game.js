/* =========================================================
   129 · BEETLE BRAMBLE: game.js
   A little beetle holds the forest floor against a many-legged crawler
   that winds down between the toadstools. Plain JavaScript and canvas.

   Sections: levels → helpers and sound → the forest floor
             → crawlers → other creatures and the beetle → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'beetle-bramble', font: '"Trebuchet MS", "DejaVu Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels
     crawlers: the length of each crawler, one after another · speed: steps per second
     shrooms: toadstools at the start · cricket / snail / acorn: seconds between visits (0 = never)
     par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Morning Dew', text: 'Squirt the crawler before it reaches you. Each piece you hit leaves a toadstool.', crawlers: [8], speed: 6, shrooms: 16, cricket: 0, snail: 0, acorn: 0, par: 30 },
  { name: 'Split Ends', text: 'Hit it in the middle and you have two crawlers. Heads are worth more.', crawlers: [10, 8], speed: 7, shrooms: 22, cricket: 0, snail: 0, acorn: 0, par: 50 },
  { name: 'The Cricket', text: 'A cricket hops through your patch and nibbles toadstools. Keep clear!', crawlers: [10, 10], speed: 7.5, shrooms: 26, cricket: 9, snail: 0, acorn: 0, par: 55 },
  { name: 'Acorn Fall', text: 'Falling acorns sprout new toadstools. Three hits crack one.', crawlers: [12, 9], speed: 8, shrooms: 24, cricket: 11, snail: 0, acorn: 6, par: 60 },
  { name: 'Snail Trail', text: 'The snail turns toadstools purple. A crawler that bumps one dives straight down.', crawlers: [12, 10], speed: 8, shrooms: 30, cricket: 12, snail: 8, acorn: 0, par: 60 },
  { name: 'Thicket', text: 'So many toadstools that the crawler comes down fast.', crawlers: [10, 10, 8], speed: 8.5, shrooms: 52, cricket: 9, snail: 0, acorn: 0, par: 75 },
  { name: 'Quick Legs', text: 'These ones are in a hurry.', crawlers: [8, 8, 8], speed: 11, shrooms: 26, cricket: 10, snail: 14, acorn: 0, par: 70 },
  { name: 'Long Fellow', text: 'The longest crawler in the wood.', crawlers: [22, 8], speed: 9, shrooms: 32, cricket: 9, snail: 12, acorn: 9, par: 80 },
  { name: 'Dusk', text: 'Everyone is out tonight.', crawlers: [12, 12, 10], speed: 10, shrooms: 36, cricket: 8, snail: 10, acorn: 8, par: 95 },
  { name: 'The Bramble Heart', text: 'Hold the deepest patch of the forest.', crawlers: [12, 12, 10, 10], speed: 10, shrooms: 42, cricket: 8, snail: 9, acorn: 8, par: 110 },
];
const EXTRA = null;
const starRules = (level) => ['Clear every crawler', 'Never get caught', `Finish in ${formatTime(level.par)} or faster`];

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
   The forest floor: a grid of 15 × 21 squares
   --------------------------------------------------------- */
const CELL = 32;
const COLS = 15;
const ROWS = 21;
const TOP = 20;
const ZONE = 16;                 // the beetle lives in rows 16 to 20
const cx = (c) => c * CELL + CELL / 2;
const cy = (r) => TOP + r * CELL + CELL / 2;
const START = { x: W / 2, y: cy(ROWS - 1) };
let S = null;

/** Toadstools are stored by square: S.shrooms[row][col] is null or { hp, poison }. */
const shroomAt = (c, r) => (r >= 0 && r < ROWS && c >= 0 && c < COLS ? S.shrooms[r][c] : null);
function plant(c, r) {
  if (r >= 1 && r < ROWS - 1 && c >= 0 && c < COLS && !S.shrooms[r][c]) S.shrooms[r][c] = { hp: 3, poison: false };
}

function setupLevel(level) {
  S = {
    level, time: 0, score: 0, lives: 3, caught: 0, wave: 0, chains: [], step: 0, shots: [], cool: 0, safe: 1.5, pause: 0,
    bug: { x: START.x, y: START.y }, pointer: null,
    cricket: null, snail: null, acorn: null,
    cricketIn: level.cricket, snailIn: level.snail, acornIn: level.acorn,
    shrooms: Array.from({ length: ROWS }, () => Array(COLS).fill(null)),
  };
  for (let n = 0, tries = 0; n < level.shrooms && tries < 999; tries++) {
    const c = Math.floor(random() * COLS);
    const r = 1 + Math.floor(random() * (ROWS - 4));
    if (!S.shrooms[r][c]) { plant(c, r); n++; }
  }
  newCrawler();
}

/* ---------------------------------------------------------
   Crawlers: a chain of segments. The head chooses the way,
   each other segment steps where the one in front was.
   --------------------------------------------------------- */
function makeChain(length, col, dir) {
  const chain = [];
  for (let i = 0; i < length; i++) {
    const c = col - dir * i;       // the tail starts outside the floor and walks in
    chain.push({ c, r: 0, pc: c, pr: 0, dx: dir, dy: 1, dive: false });
  }
  return chain;
}

function newCrawler() {
  const dir = random() < 0.5 ? 1 : -1;
  S.chains.push(makeChain(S.level.crawlers[S.wave], dir > 0 ? 0 : COLS - 1, dir));
}

function moveHead(h) {
  const inside = h.c >= 0 && h.c < COLS;
  const ahead = h.c + h.dx;
  const block = shroomAt(ahead, h.r);
  if (h.dive) {                                   // poisoned: straight down
    h.r++;
    if (h.r >= ROWS - 1) { h.r = ROWS - 1; h.dive = false; }
    return;
  }
  if (inside && (ahead < 0 || ahead >= COLS || block)) {
    if (block && block.poison) h.dive = true;
    if (h.r + h.dy >= ROWS) h.dy = -1;           // at the very bottom it climbs again,
    if (h.dy < 0 && h.r + h.dy < ZONE) h.dy = 1; // but stays in the beetle's patch
    h.r += h.dy;
    h.dx = -h.dx;
    return;
  }
  h.c = ahead;
}

function stepChains() {
  for (const chain of S.chains) {
    for (const s of chain) { s.pc = s.c; s.pr = s.r; }
    for (let i = chain.length - 1; i > 0; i--) {
      const s = chain[i];
      const front = chain[i - 1];
      s.c = front.c; s.r = front.r; s.dx = front.dx; s.dy = front.dy; s.dive = front.dive;
    }
    moveHead(chain[0]);
  }
}

/** Where a segment is now, between its last square and the next one. */
function segmentPos(s) {
  const p = clamp(S.step, 0, 1);
  return { x: lerp(cx(s.pc), cx(s.c), p), y: lerp(cy(s.pr), cy(s.r), p) };
}

/** A hit segment turns into a toadstool, and the part behind it gets a head of its own. */
function hitSegment(chain, i) {
  const s = chain[i];
  const at = segmentPos(s);
  const points = i === 0 ? 100 : 10;
  S.score += points;
  if (i === 0) floatText('+100', at.x, at.y - 8, '#ffe27a');
  burst(at.x, at.y, '#c6e75a', 12, 150, 4);
  sound.tone(i === 0 ? 520 : 330, 0.1, 'square', 0.12, 120);
  plant(s.c, s.r);
  const rear = chain.slice(i + 1);
  chain.length = i;
  if (rear.length) S.chains.push(rear);
  S.chains = S.chains.filter((c) => c.length);
}

function crawlersLeft() {
  return S.chains.reduce((n, c) => n + c.length, 0) + S.level.crawlers.slice(S.wave + 1).reduce((a, b) => a + b, 0);
}

/* ---------------------------------------------------------
   Other creatures
   --------------------------------------------------------- */
function updateCreatures(dt) {
  const L = S.level;
  if (L.cricket && !S.cricket && (S.cricketIn -= dt) <= 0) {
    const dir = random() < 0.5 ? 1 : -1;
    S.cricket = { x: dir > 0 ? -14 : W + 14, y: cy(ZONE + 1), vx: dir * 85, vy: 130 };
    S.cricketIn = L.cricket;
    sound.tone(2000, 0.08, 'square', 0.05);
  }
  const k = S.cricket;
  if (k) {
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    if (k.y > cy(ROWS - 1)) { k.y = cy(ROWS - 1); k.vy = -Math.abs(k.vy); }
    if (k.y < cy(ZONE - 3)) { k.y = cy(ZONE - 3); k.vy = Math.abs(k.vy); }
    const c = Math.floor(k.x / CELL);
    const r = Math.floor((k.y - TOP) / CELL);
    if (shroomAt(c, r) && random() < dt * 8) S.shrooms[r][c] = null;
    if (k.x < -20 || k.x > W + 20) S.cricket = null;
  }

  if (L.snail && !S.snail && (S.snailIn -= dt) <= 0) {
    const dir = random() < 0.5 ? 1 : -1;
    S.snail = { x: dir > 0 ? -16 : W + 16, y: cy(2 + Math.floor(random() * 10)), vx: dir * 70 };
    S.snailIn = L.snail;
  }
  const n = S.snail;
  if (n) {
    n.x += n.vx * dt;
    const m = shroomAt(Math.floor(n.x / CELL), Math.floor((n.y - TOP) / CELL));
    if (m) m.poison = true;
    if (n.x < -22 || n.x > W + 22) S.snail = null;
  }

  if (L.acorn && !S.acorn && (S.acornIn -= dt) <= 0) {
    S.acorn = { x: cx(Math.floor(random() * COLS)), y: -14, hp: 3, row: 0 };
    S.acornIn = L.acorn;
    sound.tone(900, 0.5, 'sine', 0.08, 200);
  }
  const a = S.acorn;
  if (a) {
    a.y += 135 * dt;
    const r = Math.floor((a.y - TOP) / CELL);
    if (r > a.row) { a.row = r; if (random() < 0.22) plant(Math.floor(a.x / CELL), r - 1); }
    if (a.y > H + 16) S.acorn = null;
  }
}

/* ---------------------------------------------------------
   The beetle and its squirts
   --------------------------------------------------------- */
function moveBeetle(dt) {
  const b = S.bug;
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  const speed = 300 * dt;
  if (dx || dy) { S.pointer = null; dx *= speed; dy *= speed; }
  else if (S.pointer) { dx = clamp(S.pointer.x - b.x, -speed * 1.6, speed * 1.6); dy = clamp(S.pointer.y - b.y, -speed * 1.6, speed * 1.6); }
  // Move one axis at a time, so the beetle slides along a toadstool instead of sticking
  const free = (x, y) => {
    for (const ox of [-9, 9]) for (const oy of [-9, 9]) if (shroomAt(Math.floor((x + ox) / CELL), Math.floor((y + oy - TOP) / CELL))) return false;
    return true;
  };
  const stuck = !free(b.x, b.y);                  // a toadstool sprouted under us: walk out
  const nx = clamp(b.x + dx, 12, W - 12);
  if (stuck || free(nx, b.y)) b.x = nx;
  const ny = clamp(b.y + dy, cy(ZONE), cy(ROWS - 1));
  if (stuck || free(b.x, ny)) b.y = ny;
}

function shoot() {
  if (S.cool > 0 || S.shots.length >= 4) return;
  S.cool = 0.13;
  S.shots.push({ x: S.bug.x, y: S.bug.y - 12 });
  sound.tone(760, 0.06, 'triangle', 0.08, 1400);
}

/** Returns true when the squirt has hit something. */
function shotHits(p) {
  const near = (o, r) => Math.abs(o.x - p.x) < r && Math.abs(o.y - p.y) < r;
  for (const chain of S.chains) {
    for (let i = 0; i < chain.length; i++) if (near(segmentPos(chain[i]), 14)) { hitSegment(chain, i); return true; }
  }
  if (S.cricket && near(S.cricket, 17)) {
    S.score += 300; floatText('+300', S.cricket.x, S.cricket.y, '#ffe27a'); burst(S.cricket.x, S.cricket.y, '#b9824a', 16, 180, 4);
    S.cricket = null; sound.noise(0.2, 0.25, 1500); return true;
  }
  if (S.snail && near(S.snail, 16)) {
    S.score += 500; floatText('+500', S.snail.x, S.snail.y, '#ffe27a'); burst(S.snail.x, S.snail.y, '#d7a6e8', 16, 160, 4);
    S.snail = null; sound.noise(0.2, 0.25, 900); return true;
  }
  if (S.acorn && near(S.acorn, 15)) {
    if (--S.acorn.hp <= 0) { S.score += 200; floatText('+200', S.acorn.x, S.acorn.y, '#ffe27a'); burst(S.acorn.x, S.acorn.y, '#d39a4f', 14, 150, 4); S.acorn = null; }
    sound.tone(240, 0.08, 'square', 0.12); return true;
  }
  const c = Math.floor(p.x / CELL);
  const r = Math.floor((p.y - TOP) / CELL);
  const m = shroomAt(c, r);
  if (m) {
    if (--m.hp <= 0) { S.shrooms[r][c] = null; S.score += 5; burst(cx(c), cy(r), m.poison ? '#b57be0' : '#e8584f', 8, 100, 4); }
    sound.tone(180, 0.05, 'triangle', 0.12);
    return true;
  }
  return false;
}

/** Is anything touching the beetle? */
function touched() {
  const b = S.bug;
  const near = (o, r) => Math.hypot(o.x - b.x, o.y - b.y) < r;
  return S.chains.some((chain) => chain.some((s) => near(segmentPos(s), 20))) ||
    !!(S.cricket && near(S.cricket, 22)) || !!(S.acorn && near(S.acorn, 20));
}

function getCaught() {
  S.lives--;
  S.caught++;
  burst(S.bug.x, S.bug.y, '#4fc3c9', 30, 220, 4);
  sound.tone(400, 0.5, 'sawtooth', 0.2, 80);
  if (S.lives <= 0) { endLevel({ stars: 0, score: S.score, title: 'Overrun!', reason: `${crawlersLeft()} crawler pieces were left` }); return; }
  // Start the patch again: crawlers go back to the top with the same lengths
  S.chains = S.chains.map((chain, i) => makeChain(chain.length, i % 2 ? COLS - 1 : 0, i % 2 ? -1 : 1));
  S.chains.forEach((chain, i) => chain.forEach((s) => { s.r = s.pr = Math.min(i, 8); }));
  S.bug = { x: START.x, y: START.y };
  S.shrooms[ROWS - 2].fill(null);
  S.cricket = S.snail = S.acorn = null;
  S.cricketIn = S.level.cricket;
  S.shots = [];
  S.pointer = null;
  S.safe = 2;
  S.pause = 1;
}

function updateGame(dt) {
  S.time += dt;
  S.cool = Math.max(0, S.cool - dt);
  S.safe = Math.max(0, S.safe - dt);
  moveBeetle(dt);
  if (S.pause > 0) { S.pause -= dt; return; }

  S.step += dt * S.level.speed;
  if (S.step >= 1) { S.step -= 1; stepChains(); }
  updateCreatures(dt);

  if (keys.fire) shoot();
  for (const p of S.shots) {
    for (let i = 0; i < 2 && !p.gone; i++) {       // two half steps, so nothing is skipped
      p.y -= 330 * dt;
      if (shotHits(p) || p.y < 0) p.gone = true;
    }
  }
  S.shots = S.shots.filter((p) => !p.gone);

  if (!S.chains.length) {
    if (S.wave + 1 < S.level.crawlers.length) {
      S.wave++;
      S.score += 100;
      newCrawler();
      floatText('Here comes another!', W / 2, 250, '#ffe27a');
      sound.tone(200, 0.3, 'sawtooth', 0.1, 400);
    } else {
      S.score += S.lives * 200;
      endLevel({ stars: starsFor(S.caught, S.time, S.level.par), score: S.score, title: 'The patch is safe!', reason: `Cleared in ${formatTime(S.time)}` });
      return;
    }
  }
  if (S.safe <= 0 && touched()) getCaught();
}

const starsFor = (caught, time, par) => 1 + (caught === 0 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') shoot(); }
function onPointer(type, x, y, kind) {
  // A finger would hide the beetle, so on a phone it walks a little above the finger
  S.pointer = { x, y: y - (kind === 'touch' ? 56 : 0) };
  if (type === 'down') { keys.fire = true; shoot(); }
  if (type === 'up') { keys.fire = false; if (kind === 'touch') S.pointer = null; }
}

const hudValues = () => [['Pieces', crawlersLeft()], ['Time', formatTime(S.time)], ['Score', S.score], ['Lives', S.lives]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const TUFTS = Array.from({ length: 60 }, (_, i) => ({ x: (i * 173 + 40) % W, y: (i * 293 + 23) % H, k: i % 3 }));

function drawShroom(c, x, y, m) {
  c.save();
  c.translate(x, y);
  c.fillStyle = '#f1e3bd';
  roundRect(c, -5, -1, 10, 14, 4); c.fill();
  // The cap gets smaller with every hit
  const s = 0.55 + m.hp * 0.15;
  c.fillStyle = m.poison ? '#8e4cc4' : '#d6453d';
  c.beginPath(); c.ellipse(0, 1, 14 * s, 13 * s, 0, Math.PI, 0); c.closePath(); c.fill();
  c.strokeStyle = m.poison ? '#e4c4ff' : '#7d201f'; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = m.poison ? '#c9f26b' : '#fff5dc';
  for (const [dx, dy, r] of [[-6, -4, 2.4], [2, -8, 2], [7, -3, 1.7]].slice(0, m.hp)) { circle(c, dx * s, dy * s, r); c.fill(); }
  c.restore();
}

function drawSegment(c, s, head, time, i) {
  const { x, y } = segmentPos(s);
  c.save();
  c.translate(x, y);
  c.strokeStyle = '#2b1d0e'; c.lineWidth = 2.5; c.lineCap = 'round';
  const wag = reduceMotion ? 0 : Math.sin(time * 18 + i * 1.7) * 4;
  c.beginPath();
  for (const side of [-1, 1]) for (const k of [-1, 1]) { c.moveTo(k * 5, side * 9); c.lineTo(k * 7 + wag * k * side, side * 16); }
  c.stroke();
  c.fillStyle = head ? '#ffb02e' : i % 2 ? '#9ccc3c' : '#7fb032';
  circle(c, 0, 0, 13.5); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.3)'; circle(c, -4, -5, 4); c.fill();
  if (head) {
    const d = s.dx;
    c.beginPath(); c.moveTo(d * 8, -10); c.quadraticCurveTo(d * 14, -20, d * 19, -15); c.moveTo(d * 3, -12); c.quadraticCurveTo(d * 4, -21, d * 10, -21); c.stroke();
    for (const oy of [-5, 5]) { c.fillStyle = '#fff'; circle(c, d * 6, oy, 4); c.fill(); c.fillStyle = '#111'; circle(c, d * 7, oy, 2); c.fill(); }
  }
  c.restore();
}

function drawBeetle(c, x, y, time) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = '#0d2b30'; c.lineWidth = 2.5; c.lineCap = 'round';
  c.beginPath();
  for (const side of [-1, 1]) for (const k of [-7, 0, 7]) { c.moveTo(side * 8, k); c.lineTo(side * 15, k + 4); }
  c.moveTo(-3, -12); c.lineTo(-8, -18); c.moveTo(3, -12); c.lineTo(8, -18);
  c.stroke();
  c.fillStyle = '#163f46'; circle(c, 0, -9, 6); c.fill();
  c.fillStyle = '#2bb3bd'; c.beginPath(); c.ellipse(0, 2, 11, 12, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(0, -9); c.lineTo(0, 14); c.stroke();
  c.fillStyle = '#eafcff'; for (const s of [-1, 1]) { circle(c, s * 5, 0, 2.2); c.fill(); }
  c.restore();
}

function drawGame(c, time) {
  c.fillStyle = '#1c3a24'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#23472a'; c.fillRect(0, cy(ZONE) - CELL / 2, W, H);
  c.strokeStyle = 'rgba(255,240,180,.3)'; c.setLineDash([6, 8]); c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, cy(ZONE) - CELL / 2); c.lineTo(W, cy(ZONE) - CELL / 2); c.stroke(); c.setLineDash([]);
  for (const t of TUFTS) {
    c.strokeStyle = ['#2f5c35', '#3b6d3a', '#4a5c2c'][t.k]; c.lineWidth = 2;
    c.beginPath(); c.moveTo(t.x - 6, t.y - 7); c.lineTo(t.x, t.y); c.lineTo(t.x, t.y - 10); c.moveTo(t.x, t.y); c.lineTo(t.x + 6, t.y - 7); c.stroke();
  }
  S.shrooms.forEach((row, r) => row.forEach((m, col) => { if (m) drawShroom(c, cx(col), cy(r), m); }));
  S.chains.forEach((chain) => { for (let i = chain.length - 1; i >= 0; i--) drawSegment(c, chain[i], i === 0, time, i); });

  const k = S.cricket;
  if (k) {
    c.save(); c.translate(k.x, k.y); c.scale(Math.sign(k.vx), 1);
    c.strokeStyle = '#4a2f14'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-4, 4); c.lineTo(-16, -10); c.lineTo(-18, 10); c.moveTo(4, 5); c.lineTo(6, 13); c.moveTo(12, -6); c.lineTo(20, -18); c.stroke();
    c.fillStyle = '#b9824a'; c.beginPath(); c.ellipse(0, 0, 14, 8, 0, 0, Math.PI * 2); c.fill();
    circle(c, 12, -3, 6); c.fill(); c.fillStyle = '#111'; circle(c, 14, -4, 1.8); c.fill();
    c.restore();
  }
  const n = S.snail;
  if (n) {
    c.save(); c.translate(n.x, n.y); c.scale(Math.sign(n.vx), 1);
    c.fillStyle = '#d9d28a'; roundRect(c, -15, 4, 32, 8, 4); c.fill(); circle(c, 14, 1, 5); c.fill();
    c.strokeStyle = '#d9d28a'; c.lineWidth = 2; c.beginPath(); c.moveTo(14, -2); c.lineTo(18, -11); c.stroke();
    c.fillStyle = '#a65fb5'; circle(c, -3, -1, 11); c.fill();
    c.strokeStyle = '#f0d2f7'; c.beginPath(); c.arc(-3, -1, 6, 0, 4.8); c.stroke();
    c.restore();
  }
  const a = S.acorn;
  if (a) {
    c.fillStyle = '#d39a4f'; c.beginPath(); c.ellipse(a.x, a.y + 3, 9, 12, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6b4a2b'; roundRect(c, a.x - 11, a.y - 12, 22, 9, 4); c.fill(); c.fillRect(a.x - 2, a.y - 17, 4, 6);
    if (a.hp < 3) { c.strokeStyle = '#5a3210'; c.lineWidth = 2; c.beginPath(); c.moveTo(a.x - 6, a.y); c.lineTo(a.x + 1, a.y + 4); c.lineTo(a.x - 1, a.y + (a.hp < 2 ? 14 : 9)); c.stroke(); }
  }

  c.fillStyle = '#d8f6ff';
  for (const p of S.shots) { c.beginPath(); c.ellipse(p.x, p.y, 3, 7, 0, 0, Math.PI * 2); c.fill(); }
  // Blinking for a moment after a fresh start
  if (S.safe <= 0 || reduceMotion || Math.floor(time * 10) % 2 === 0) drawBeetle(c, S.bug.x, S.bug.y, time);
  if (S.safe > 0 && game.state === 'playing') { c.strokeStyle = 'rgba(216,246,255,.6)'; c.lineWidth = 2; circle(c, S.bug.x, S.bug.y, 20); c.stroke(); }
  if (game.state === 'playing' && S.time < 4) {
    c.fillStyle = '#f4f1dc'; c.font = '17px ' + INFO.font; c.textAlign = 'center'; c.fillText('Hold Space, the mouse or a finger to squirt', W / 2, cy(ZONE - 2));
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
