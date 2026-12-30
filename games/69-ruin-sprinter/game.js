/* =========================================================
   69 · RUIN SPRINTER: game.js
   Run along a ruined causeway seen from behind: change lanes,
   turn corners, leap and slide, while ember crows give chase.
   Plain JavaScript and canvas, no libraries.

   The numbered sections below: levels, helpers, sound, effects,
   building the road, running, controls, drawing, saving,
   screens, input, canvas size and the main loop.
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'ruin-sprinter', font: '"Palatino Linotype", Palatino, "Book Antiqua", "Noto Serif", serif' };

/* ---------------------------------------------------------
   1. Levels. length: metres · speed: metres a second at the start and the end ·
   kinds: what can block the road (low = jump, arch = slide, pillar = change lane,
   gap = jump) · turns: how often a corner comes · seed: always the same road
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'The First Stones', text: 'Jump the fallen stones. Three stumbles and the crows have you.', length: 260, speed: [11, 12], kinds: ['low'], turns: 0, seed: 11 },
  { name: 'Under the Arches', text: 'Slide under the old arches.', length: 320, speed: [11.5, 13], kinds: ['low', 'arch'], turns: 0, seed: 22 },
  { name: 'Pillar Walk', text: 'Toppled pillars block a lane. Step around them.', length: 370, speed: [12, 13.5], kinds: ['low', 'arch', 'pillar'], turns: 0, seed: 33 },
  { name: 'First Corner', text: 'The road turns. Press left or right when the arrow appears.', length: 400, speed: [12, 14], kinds: ['low', 'pillar'], turns: 3, seed: 44 },
  { name: 'Broken Causeway', text: 'Holes in the road. Missing one is the end.', length: 430, speed: [12.5, 14.5], kinds: ['low', 'arch', 'gap'], turns: 2, seed: 55 },
  { name: 'Crooked Temple', text: 'Corners come quickly here.', length: 470, speed: [13, 15], kinds: ['low', 'arch', 'pillar'], turns: 5, seed: 66 },
  { name: 'Evening Span', text: 'Everything the ruins have.', length: 520, speed: [13.5, 16], kinds: ['low', 'arch', 'pillar', 'gap'], turns: 4, seed: 77 },
  { name: 'Wind Bridge', text: 'Faster now. Look further down the road.', length: 570, speed: [14.5, 17], kinds: ['pillar', 'gap', 'arch'], turns: 4, seed: 88 },
  { name: 'Crow Roost', text: 'They are awake. All of them.', length: 620, speed: [15, 18], kinds: ['low', 'arch', 'pillar', 'gap'], turns: 6, seed: 99 },
  { name: 'The Sun Gate', text: 'One long dash to the gate.', length: 720, speed: [15.5, 19], kinds: ['low', 'arch', 'pillar', 'gap'], turns: 7, seed: 1234 },
];
const ENDLESS = { name: 'Endless run', length: Infinity, speed: [12, 20], kinds: ['low', 'arch', 'pillar', 'gap'], turns: 1, seed: 0 };
const EXTRA = { name: 'Endless run', level: ENDLESS };
const starRules = () => ['Reach the gate', 'Gather 60% of the sun coins', 'Never stumble'];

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
   5. Building the road: a list of things, sorted by distance
   --------------------------------------------------------- */
const LANE = 1.6;                  // metres between two lanes
const JUMP_TIME = 0.68;
const SLIDE_TIME = 0.65;
const TURN_EARLY = 9;              // metres before a corner from which a turn counts
let S = null;

/** Adds things to the road until it reaches `upTo` metres. The same seed builds the same road. */
function extendRoad(upTo) {
  const lv = S.level;
  const rng = S.rng;
  const end = Math.min(upTo, lv.length - 25);
  while (S.next < end) {
    const at = S.next;
    const v = speedAt(at);
    const due = lv.turns ? (lv.length === Infinity ? 150 : lv.length / (lv.turns + 1)) : Infinity;
    if (at > S.turnAt && S.turnsLeft > 0 && at < lv.length - 45) {
      S.things.push({ kind: 'turn', at, dir: rng() < 0.5 ? -1 : 1 });
      S.turnsLeft--;
      S.turnAt = at + due;
      S.next = at + v * 1.6;       // a breather after every corner
      continue;
    }
    const kind = lv.kinds[Math.floor(rng() * lv.kinds.length)];
    const lane = Math.floor(rng() * 3) - 1;
    if (kind === 'pillar') {
      S.things.push({ kind, at, lane, size: 0.6 });
      if (rng() < 0.45) S.things.push({ kind, at, lane: lane === 1 ? 0 : lane + 1, size: 0.6 });
    } else S.things.push({ kind, at, size: kind === 'gap' ? 3 : 0.6 });
    // Coins: a row in a free lane, or an arc over whatever is in the way
    let coinLane = Math.floor(rng() * 3) - 1;
    if (kind === 'pillar') coinLane = [-1, 0, 1].find((l) => !S.things.some((t) => t.at === at && t.lane === l));
    const arc = kind === 'low' || kind === 'gap';
    for (let i = -2; i <= 2; i++) {
      S.things.push({ kind: 'coin', at: at + i * (arc ? 1.9 : 1.4) + (kind === 'gap' ? 1.5 : 0), lane: coinLane, up: arc ? 1.5 - i * i * 0.28 : 0.55 });
      S.coinsTotal++;
    }
    S.next = at + v * (1.25 + rng() * 0.55);
  }
  S.things.sort((a, b) => a.at - b.at);
}

function speedAt(distance) {
  const [a, b] = S.level.speed;
  return lerp(a, b, clamp(distance / (S.level.length === Infinity ? 2500 : S.level.length), 0, 1));
}

function setupLevel(level) {
  S = {
    level, dist: 0, lane: 0, x: 0, jump: 0, slide: 0, want: null, wantTime: 0, turn: 0, turnFlash: 0, turnDir: 0,
    coins: 0, coinsTotal: 0, hits: 0, safe: 0, crows: 1, time: 0, score: 0, things: [], next: 28,
    rng: makeRandom(level.seed || Math.floor(random() * 1e9)), turnsLeft: 0, turnAt: 0,
  };
  S.turnsLeft = level.length === Infinity ? Infinity : level.turns;
  S.turnAt = level.turns ? (level.length === Infinity ? 100 : level.length / (level.turns + 1)) : Infinity;
  extendRoad(120);
}

/* ---------------------------------------------------------
   6. Running
   --------------------------------------------------------- */
const height = () => (S.jump > 0 ? Math.sin(Math.PI * (1 - S.jump / JUMP_TIME)) * 1.7 : 0);
const nextTurn = () => S.things.find((t) => t.kind === 'turn' && !t.done);
const turnReady = () => { const t = nextTurn(); return t && t.at - S.dist < TURN_EARLY ? t : null; };

/** A press: left, right, up or down. Jumps and slides are remembered for a moment. */
function act(action) {
  if (game.state !== 'playing') return;
  if (action === 'left' || action === 'right') {
    const dir = action === 'left' ? -1 : 1;
    if (turnReady()) { S.turn = dir; sound.tone(600, 0.08, 'sine', 0.15, 900); return; }
    const lane = clamp(S.lane + dir, -1, 1);
    if (lane !== S.lane) { S.lane = lane; sound.noise(0.08, 0.15, 900); }
  } else if (action === 'up' || action === 'fire') { S.want = 'jump'; S.wantTime = 0.2; }
  else if (action === 'down') {
    S.want = 'slide'; S.wantTime = 0.2;
    if (S.jump > 0.16) S.jump = 0.16;          // drop out of a jump quickly
  }
}

function updateGame(dt) {
  S.time += dt;
  const v = speedAt(S.dist);
  const before = S.dist;
  S.dist += v * dt;
  extendRoad(S.dist + 90);
  S.x += clamp(S.lane - S.x, -7 * dt, 7 * dt);
  S.jump = Math.max(0, S.jump - dt);
  S.slide = Math.max(0, S.slide - dt);
  S.safe = Math.max(0, S.safe - dt);
  S.turnFlash = Math.max(0, S.turnFlash - dt);
  S.wantTime -= dt;
  if (S.wantTime <= 0) S.want = null;
  if (S.want === 'jump' && S.jump === 0) { S.jump = JUMP_TIME; S.slide = 0; S.want = null; sound.tone(280, 0.18, 'sine', 0.18, 520); }
  if (S.want === 'slide' && S.jump === 0) { S.slide = SLIDE_TIME; S.want = null; sound.noise(0.25, 0.2, 600); }
  // After a while without trouble the crows drop back
  S.crows = Math.max(S.hits && S.safe > 0 ? 0.5 : 0, S.crows - dt * 0.25);

  for (const t of S.things) {
    if (t.at > S.dist + 2) break;
    if (t.done) continue;
    const passed = t.kind === 'gap' ? S.dist >= t.at : S.dist >= t.at - 0.3;
    if (!passed) continue;
    if (t.kind === 'turn') {
      t.done = true;
      if (S.turn !== t.dir) { fail('Off the edge', 'The road turned and you did not.'); return; }
      S.turn = 0; S.turnDir = t.dir; S.turnFlash = 0.45; S.lane = 0; S.x = 0;
      sound.noise(0.3, 0.25, 500);
    } else if (t.kind === 'coin') {
      if (before > t.at + 0.8) { t.done = true; continue; }
      if (Math.abs(S.x - t.lane) < 0.5 && Math.abs(height() + 0.7 - t.up) < 1) {
        t.done = true; t.got = true; S.coins++;
        sound.tone(988 + (S.coins % 6) * 110, 0.07, 'square', 0.06);
      } else if (S.dist > t.at + 0.6) t.done = true;
    } else if (t.kind === 'gap') {
      // In the air over the whole hole, or gone
      if (height() < 0.15 && S.dist < t.at + t.size - 0.4) { fail('Into the clouds', 'Jump before the hole.'); return; }
      if (S.dist > t.at + t.size) t.done = true;
    } else {
      const hit = (t.kind === 'low' && height() < 0.55) || (t.kind === 'arch' && S.slide <= 0) || (t.kind === 'pillar' && Math.abs(S.x - t.lane) < 0.55);
      if (hit && S.dist < t.at + t.size) { t.done = true; stumble(); if (game.state !== 'playing') return; }
      else if (S.dist >= t.at + t.size) t.done = true;
    }
  }
  if (S.things.length > 200) S.things = S.things.filter((t) => t.at > S.dist - 10);
  S.score = Math.floor(S.dist) + S.coins * 10;

  if (S.dist >= S.level.length) {
    const share = S.coinsTotal ? S.coins / S.coinsTotal : 1;
    const stars = 1 + (share >= 0.6 ? 1 : 0) + (S.hits === 0 ? 1 : 0);
    endLevel({ stars, score: S.score + (3 - S.hits) * 100, title: stars === 3 ? 'Like the wind!' : 'Through the gate!', reason: `${S.coins} of ${S.coinsTotal} sun coins, ${S.hits} stumbles` });
  }
}

function stumble() {
  S.hits++;
  S.safe = 8;
  S.crows = 1;
  sound.tone(180, 0.3, 'sawtooth', 0.2, 70);
  burst(W / 2 + S.x * 80, 560, '#d9b08c', 16, 160, 6);
  if (S.hits >= 3) fail('Caught!', 'The crows caught up after three stumbles.');
}

function fail(title, reason) {
  S.crows = 1.4;
  endLevel({ stars: 0, score: S.score, title, reason: game.extra ? `${reason} You ran ${Math.floor(S.dist)} m.` : reason });
}

/* ---------------------------------------------------------
   7. Controls: keys, buttons and swipes
   --------------------------------------------------------- */
const onKey = () => false;
function onPress(action) { act(action); }
let swipe = null;
function onPointer(type, x, y) {
  if (type === 'down') swipe = { x, y };
  else if (type === 'up') swipe = null;
  else if (swipe) {
    const dx = x - swipe.x, dy = y - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    swipe = null;                                       // one move for every swipe
    act(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));
  }
}

const hudValues = () => [['Road', S.level.length === Infinity ? Math.floor(S.dist) + ' m' : Math.max(0, Math.ceil(S.level.length - S.dist)) + ' m'],
  ['Coins', S.coins], ['Score', S.score], ['Stumbles', S.hits + '/3']];

/* ---------------------------------------------------------
   8. Drawing: a simple perspective. A point `z` metres ahead
   gets smaller by 1/z and moves towards the horizon.
   --------------------------------------------------------- */
const HORIZON = 250;
const FOCAL = 420;
const CAM_UP = 3.4;
const CAM_BACK = 4.6;
const ROAD = 2.7;                  // half the width of the causeway in metres
const FAR = 62;

/** World point (x metres to the side, y metres up, d metres ahead of the runner) to the screen. */
function project(x, y, d) {
  const k = FOCAL / Math.max(0.6, d + CAM_BACK);
  return { x: W / 2 + (x - S.x * LANE * 0.5) * k, y: HORIZON + (CAM_UP - y) * k, k };
}

function quad(c, color, pts) {
  c.fillStyle = color;
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.closePath();
  c.fill();
}

const slab = (c, color, x1, x2, d1, d2, y = 0) => quad(c, color, [project(x1, y, d1), project(x2, y, d1), project(x2, y, d2), project(x1, y, d2)]);

function drawSky(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2a1533'); sky.addColorStop(0.36, '#e76f51'); sky.addColorStop(0.45, '#ffd39a'); sky.addColorStop(1, '#8d5a8c');
  c.fillStyle = sky; c.fillRect(-W, 0, W * 3, H);
  c.fillStyle = '#fff1c9'; circle(c, 360, HORIZON - 30, 42); c.fill();
  c.fillStyle = '#6d3b5e';
  for (let i = -3; i < 8; i++) {
    const x = i * 110 + 20, h = 40 + ((i * 37 + 111) % 50);
    c.fillRect(x, HORIZON - h, 24, h + 20); c.fillRect(x - 6, HORIZON - h, 36, 8);
  }
  c.fillStyle = 'rgba(255,225,200,.35)';
  for (let i = 0; i < 6; i++) {
    const x = ((i * 137 + (reduceMotion ? 0 : time * 9)) % 700) - 100;
    c.beginPath(); c.ellipse(x, HORIZON + 40 + (i % 3) * 120, 100, 20, 0, 0, Math.PI * 2); c.fill();
  }
}

function drawRoad(c) {
  const turn = nextTurn();
  const corner = turn ? turn.at - S.dist : Infinity;
  const limit = Math.min(FAR, corner + 6);             // the road stops at a corner
  const size = 3;
  const first = -((S.dist % size) + size);
  for (let d = first + size * Math.ceil((limit - first) / size); d >= first; d -= size) {
    const a = Math.max(-3.5, d), b = Math.min(limit, d + size);
    if (b <= a) continue;
    const odd = Math.floor((S.dist + d + 0.01) / size) % 2;
    slab(c, odd ? '#b08968' : '#a47e5e', -ROAD, ROAD, a, b);
    slab(c, '#6f4e37', -ROAD - 0.35, -ROAD, a, b, 0.25);
    slab(c, '#6f4e37', ROAD, ROAD + 0.35, a, b, 0.25);
    for (const x of [-LANE / 2, LANE / 2]) slab(c, 'rgba(70,45,30,.35)', x - 0.04, x + 0.04, a, b);
  }
  if (corner < FAR) {
    // The side road, and a broken wall where the old road ends
    const side = turn.dir;
    slab(c, '#bc9472', side * ROAD, side * 30, corner, corner + 6);
    slab(c, '#6f4e37', side * ROAD, side * 30, corner + 6, corner + 6.4, 0.25);
    const l = project(-ROAD - 0.35, 1.8, corner + 6), r = project(ROAD + 0.35, 0, corner + 6);
    const half = side < 0 ? (l.x + r.x) / 2 - 10 * l.k / FOCAL : l.x;
    c.fillStyle = '#5c4033'; c.fillRect(half, l.y, (r.x - l.x) * (side < 0 ? 0.6 : 1), r.y - l.y);
    const mark = project(0, 2.6, corner + 5.8);
    c.fillStyle = '#ffe066'; c.font = `bold ${Math.round(mark.k * 1.6)}px ${INFO.font}`; c.textAlign = 'center';
    c.fillText(side < 0 ? '⇦' : '⇨', mark.x, mark.y);
  }
}

function drawThing(c, t, time) {
  const d = t.at - S.dist;
  if (t.kind === 'gap') {
    const a = Math.max(-3.5, d), b = Math.max(-3.5, d + t.size);
    if (b <= a) return;
    slab(c, '#5b2a4e', -ROAD - 0.4, ROAD + 0.4, a, b);
    slab(c, 'rgba(255,215,190,.35)', -ROAD, ROAD, lerp(a, b, 0.25), lerp(a, b, 0.6));
    slab(c, '#ffd166', -ROAD, ROAD, a - 0.25, a);
    return;
  }
  if (d < -2.5) return;
  if (t.kind === 'coin') {
    if (t.got) return;
    const p = project(t.lane * LANE, t.up, d);
    const squash = reduceMotion ? 1 : Math.abs(Math.cos(time * 4 + t.at));
    c.fillStyle = '#ffc43d'; c.beginPath(); c.ellipse(p.x, p.y, 0.3 * p.k * (0.3 + 0.7 * squash), 0.3 * p.k, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#a86a00'; c.lineWidth = Math.max(1, p.k * 0.05); c.stroke();
  } else if (t.kind === 'low') {
    const a = project(-ROAD, 0.75, d), b = project(ROAD, 0, d);
    c.fillStyle = '#4f6d4a'; roundRect(c, a.x, a.y, b.x - a.x, b.y - a.y, 0.3 * a.k); c.fill();
    c.fillStyle = '#86a873'; c.fillRect(a.x + 3, a.y, b.x - a.x - 6, 0.16 * a.k);
  } else if (t.kind === 'arch') {
    const a = project(-ROAD - 0.3, 3.2, d), b = project(ROAD + 0.3, 1.25, d), foot = project(0, 0, d);
    c.fillStyle = '#8a5a44'; c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    c.fillRect(a.x, a.y, 0.45 * a.k, foot.y - a.y); c.fillRect(b.x - 0.45 * a.k, a.y, 0.45 * a.k, foot.y - a.y);
    c.fillStyle = '#ffd166';
    for (let i = 1; i < 6; i++) c.fillRect(lerp(a.x, b.x, i / 6) - 0.12 * a.k, b.y - 0.3 * a.k, 0.24 * a.k, 0.3 * a.k);
  } else if (t.kind === 'pillar') {
    const a = project(t.lane * LANE - 0.6, 2.4, d), b = project(t.lane * LANE + 0.6, 0, d);
    c.fillStyle = '#9c8a9f'; c.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    c.fillStyle = '#c3b3c6'; c.fillRect(a.x, a.y, (b.x - a.x) * 0.3, b.y - a.y);
    c.fillStyle = '#6c5b70'; c.fillRect(a.x - 0.1 * a.k, a.y, b.x - a.x + 0.2 * a.k, 0.25 * a.k);
  }
}

function drawRunner(c, time) {
  const p = project(S.x * LANE, 0, 0);
  const up = height() * p.k;
  const k = p.k / 100;
  c.fillStyle = 'rgba(30,10,20,.3)'; c.beginPath(); c.ellipse(p.x, p.y, 40 * k, 11 * k, 0, 0, Math.PI * 2); c.fill();
  c.save();
  c.translate(p.x, p.y - up);
  c.scale(k, k);
  if (S.safe > 6.8 && Math.floor(time * 12) % 2) c.globalAlpha = 0.45;
  const run = reduceMotion ? 0.5 : Math.sin(S.dist * 2.2);
  c.lineCap = 'round';
  const line = (color, w, x1, y1, x2, y2) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  if (S.slide > 0) {
    line('#22333b', 18, -18, -14, -34, -4); line('#22333b', 18, 14, -14, 34, -6);
    c.fillStyle = '#d1495b'; roundRect(c, -30, -48, 60, 34, 14); c.fill();
    c.fillStyle = '#f2c094'; circle(c, 0, -55, 17); c.fill();
    c.fillStyle = '#3a2418'; circle(c, 0, -58, 17); c.fill();
  } else {
    const tuck = S.jump > 0 ? 22 : 0;
    line('#22333b', 19, -13, -55, -17, -8 - Math.max(0, run) * 24 - tuck);
    line('#22333b', 19, 13, -55, 17, -8 - Math.max(0, -run) * 24 - tuck);
    line('#f2c094', 12, -26, -100, -42, -68 + run * 16 - tuck);
    line('#f2c094', 12, 26, -100, 42, -68 - run * 16 - tuck);
    c.fillStyle = '#d1495b'; roundRect(c, -28, -115, 56, 66, 18); c.fill();
    c.fillStyle = '#8d5524'; roundRect(c, -18, -103, 36, 38, 9); c.fill();          // satchel
    c.fillStyle = '#3a2418'; circle(c, 0, -134, 22); c.fill();
    line('#0fa3b1', 13, -14, -116, 16, -116);
    line('#0fa3b1', 9, 10, -114, 40 + run * 6, -88 + run * 10);                     // scarf
  }
  c.restore();
}

function drawCrows(c, time) {
  const near = S.crows;
  if (near <= 0.02) return;
  for (let i = 0; i < 9; i++) {
    const flap = reduceMotion ? 0.3 : Math.sin(time * 11 + i * 2);
    const x = W / 2 + (i - 4) * 52 + Math.sin(time * 2 + i) * 14 + S.x * 25;
    const y = H + 60 - near * (115 + (i % 3) * 30);
    c.fillStyle = '#1b0f1f';
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 22, y - 24 * flap, x - 36, y - 6 * flap); c.quadraticCurveTo(x - 16, y + 2, x, y + 14);
    c.quadraticCurveTo(x + 16, y + 2, x + 36, y - 6 * flap); c.quadraticCurveTo(x + 22, y - 24 * flap, x, y); c.fill();
    c.fillStyle = '#ff7b00'; c.fillRect(x - 6, y + 2, 3, 3); c.fillRect(x + 3, y + 2, 3, 3);
  }
}

function drawGame(c, time) {
  drawSky(c, time);
  c.save();
  // Just after a corner the view swings round
  if (S.turnFlash > 0 && !reduceMotion) c.translate(S.turnDir * (S.turnFlash / 0.45) ** 2 * W * 0.7, 0);
  drawRoad(c);
  const turn = nextTurn();
  const corner = turn ? turn.at - S.dist : Infinity;
  const seen = S.things.filter((t) => t.at - S.dist < Math.min(FAR, corner + 0.1) && t.at - S.dist > -6 && t.kind !== 'turn');
  for (const t of seen) if (t.kind === 'gap') drawThing(c, t, time);
  for (let i = seen.length - 1; i >= 0; i--) if (seen[i].kind !== 'gap' && seen[i].at >= S.dist) drawThing(c, seen[i], time);
  const gate = S.level.length - S.dist;
  if (gate < FAR && corner > gate) {
    const a = project(-ROAD - 0.6, 4.4, gate), b = project(ROAD + 0.6, 0, gate);
    c.strokeStyle = '#ffd166'; c.lineWidth = Math.max(2, 0.5 * a.k); c.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    c.fillStyle = '#ffd166'; circle(c, (a.x + b.x) / 2, a.y, 0.8 * a.k); c.fill();
  }
  drawRunner(c, time);
  for (let i = seen.length - 1; i >= 0; i--) if (seen[i].kind !== 'gap' && seen[i].at < S.dist) drawThing(c, seen[i], time);
  c.restore();
  drawCrows(c, time);
  const ready = turnReady();
  if (ready && game.state === 'playing') {
    c.fillStyle = S.turn === ready.dir ? '#06d6a0' : '#ffe066';
    c.font = 'bold 42px ' + INFO.font; c.textAlign = 'center';
    c.fillText(ready.dir < 0 ? '⇦ TURN LEFT' : 'TURN RIGHT ⇨', W / 2, 140);
  }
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
