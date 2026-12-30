/* =========================================================
   127 · ROCK DRIFTER: game.js
   Turn, thrust and shoot your way through a field of tumbling rocks.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → filling the field
             → flying, shooting and breaking → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'rock-drifter', font: 'Verdana, "DejaVu Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. rocks: one letter per big rock at the start
   s – sandstone · i – iron (2 hits) · e – ember (explodes) · c – crystal (drops shards)
   speed: of the rocks (px/s) · drones: hunters that arrive later · well: a whirlpool that pulls · par: seconds
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Drift', text: 'Turn, give a short push and shoot. Big rocks break into smaller ones.', rocks: 'ss', speed: 34, drones: 0, par: 40 },
  { name: 'Loose Gravel', text: 'The edges join up: what leaves one side comes back on the other.', rocks: 'sss', speed: 40, drones: 0, par: 55 },
  { name: 'Crystal Seam', text: 'Teal crystal rocks drop shards. Fly over them for bonus points.', rocks: 'cscs', speed: 42, drones: 0, par: 70 },
  { name: 'Ember Field', text: 'Ember rocks explode and break everything close by.', rocks: 'eses', speed: 46, drones: 0, par: 65 },
  { name: 'Iron Belt', text: 'Grey iron rocks need two hits.', rocks: 'isis', speed: 48, drones: 0, par: 80 },
  { name: 'Hunters', text: 'Red drones follow you. Shoot them before they reach you.', rocks: 'sssc', speed: 50, drones: 2, par: 80 },
  { name: 'Whirlpool', text: 'The whirlpool pulls your tug. Do not fall into the middle.', rocks: 'scses', speed: 46, drones: 0, par: 80 },
  { name: 'Rush Hour', text: 'Smaller room, faster rocks. Blink away when it gets tight.', rocks: 'ssesss', speed: 62, drones: 0, par: 85 },
  { name: 'Foundry', text: 'Iron, embers and three hunters at once.', rocks: 'iesie', speed: 56, drones: 3, par: 100 },
  { name: 'The Maelstrom', text: 'Everything at once, around the whirlpool.', rocks: 'iescei', speed: 58, drones: 3, par: 120 },
].map((l, i) => ({ ...l, well: i === 6 || i === 9 }));
const EXTRA = null;
const starRules = (level) => ['Clear the whole field', 'Never take a hit', `Finish in ${formatTime(level.par)} or faster`];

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
   Filling the field
   --------------------------------------------------------- */
const TURN = 3.8;                       // radians per second
const THRUST = 240;                     // px/s²
const TOP_SPEED = 290;
const SHOT_SPEED = 470;
const SHOT_LIFE = 0.8;
const SHIP_R = 11;
const RADIUS = [0, 14, 25, 42];         // by rock size 1, 2, 3
const WELL = { x: W / 2, y: H / 2, core: 20 };
const COLORS = { s: '#d99a5b', i: '#9fb0bd', e: '#ff6b4a', c: '#4fd6c2' };
let S = null;

/** The shortest way from a to b on a field whose edges are joined. */
function shortest(d, size) {
  if (d > size / 2) return d - size;
  if (d < -size / 2) return d + size;
  return d;
}
const gap = (a, b) => Math.hypot(shortest(b.x - a.x, W), shortest(b.y - a.y, H));
const wrap = (o) => { o.x = (o.x % W + W) % W; o.y = (o.y % H + H) % H; };

function makeRock(type, size, x, y, speed) {
  const angle = rand(0, Math.PI * 2);
  const v = speed * rand(0.75, 1.25);
  return {
    type, size, x, y, r: RADIUS[size], vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
    hp: type === 'i' ? 2 : 1, spin: rand(-1, 1), turn: rand(0, 6), flash: 0, gone: false,
    shape: Array.from({ length: 11 }, () => rand(0.82, 1.14)),
  };
}

function setupLevel(level) {
  const ship = { x: W / 2, y: level.well ? H - 110 : H / 2, vx: 0, vy: 0, a: -Math.PI / 2 };
  S = {
    level, ship, rocks: [], shots: [], shards: [], drones: [], waiting: level.drones, nextDrone: 8,
    lives: 3, hits: 0, safe: 2.5, cool: 0, blink: 0, time: 0, score: 0, thrust: false, aim: null, over: false,
  };
  // Rocks start near the border, far from the tug
  for (const type of level.rocks) {
    let x;
    let y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (gap(ship, { x, y }) < 190 || (x > 90 && x < W - 90 && y > 110 && y < H - 110));
    S.rocks.push(makeRock(type, 3, x, y, level.speed));
  }
}

/* ---------------------------------------------------------
   Flying, shooting and breaking
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  for (const k of ['safe', 'cool', 'blink']) S[k] = Math.max(0, S[k] - dt);
  moveShip(dt);
  if (keys.fire || keys.shoot) shoot();

  for (const r of S.rocks) {
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.turn += r.spin * dt;
    if (r.flash > 0) r.flash -= dt * 5;
    wrap(r);
  }
  for (const s of S.shots) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    wrap(s);
    const rock = S.rocks.find((r) => !r.gone && gap(s, r) < r.r + 3);
    if (rock) { s.life = 0; hitRock(rock); continue; }
    const drone = S.drones.find((d) => d.hp > 0 && gap(s, d) < 15);
    if (drone) { s.life = 0; hitDrone(drone); }
  }
  S.shots = S.shots.filter((s) => s.life > 0);
  moveDrones(dt);
  for (const p of S.shards) {
    p.life -= dt;
    if (gap(p, S.ship) < 24) {
      p.life = 0;
      S.score += 100;
      floatText('+100', p.x, p.y, '#4fd6c2');
      sound.tone(880, 0.12, 'sine', 0.2, 1320);
    }
  }
  S.shards = S.shards.filter((p) => p.life > 0);
  S.rocks = S.rocks.filter((r) => !r.gone);
  S.drones = S.drones.filter((d) => d.hp > 0);

  if (S.safe <= 0) {
    const bump = S.rocks.find((r) => gap(r, S.ship) < r.r * 0.9 + SHIP_R - 2) || S.drones.find((d) => gap(d, S.ship) < 12 + SHIP_R);
    if (bump || (S.level.well && gap(WELL, S.ship) < WELL.core)) takeHit(bump);
  }
  if (game.state === 'playing' && !S.rocks.length && !S.drones.length && !S.waiting) {
    S.score += S.lives * 300 + Math.max(0, Math.round((S.level.par - S.time) * 10));
    endLevel({ stars: starsFor(S.hits, S.time, S.level.par), score: S.score, title: 'Lane clear!', reason: `Swept clean in ${formatTime(S.time)}` });
  }
}

function moveShip(dt) {
  const ship = S.ship;
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (dir) { ship.a += dir * TURN * dt; S.aim = null; }
  else if (S.aim) {
    const want = Math.atan2(S.aim.y - ship.y, S.aim.x - ship.x);
    const off = Math.atan2(Math.sin(want - ship.a), Math.cos(want - ship.a));
    ship.a += clamp(off, -TURN * 1.4 * dt, TURN * 1.4 * dt);
  }
  S.thrust = keys.up;
  if (S.thrust) {
    ship.vx += Math.cos(ship.a) * THRUST * dt;
    ship.vy += Math.sin(ship.a) * THRUST * dt;
    burst(ship.x - Math.cos(ship.a) * 14, ship.y - Math.sin(ship.a) * 14, '#ffc857', 1, 40, 3);
  }
  if (S.level.well) {
    const dx = WELL.x - ship.x;
    const dy = WELL.y - ship.y;
    const d = Math.max(60, Math.hypot(dx, dy));
    const pull = 420000 / (d * d);
    ship.vx += dx / d * Math.min(pull, 90) * dt;
    ship.vy += dy / d * Math.min(pull, 90) * dt;
  }
  const slow = Math.exp(-0.55 * dt);            // a gentle drag, so the tug comes to rest
  ship.vx *= slow;
  ship.vy *= slow;
  const v = Math.hypot(ship.vx, ship.vy);
  if (v > TOP_SPEED) { ship.vx *= TOP_SPEED / v; ship.vy *= TOP_SPEED / v; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  wrap(ship);
}

function shoot() {
  if (S.cool > 0 || S.shots.length >= 6) return;
  S.cool = 0.19;
  const { x, y, a } = S.ship;
  S.shots.push({ x: x + Math.cos(a) * 14, y: y + Math.sin(a) * 14, vx: Math.cos(a) * SHOT_SPEED, vy: Math.sin(a) * SHOT_SPEED, life: SHOT_LIFE });
  sound.tone(760, 0.09, 'square', 0.07, 240);
}

/** Jumps to the emptiest of a few random places. */
function blinkAway() {
  if (S.blink > 0) return;
  let best = null;
  let room = -1;
  for (let i = 0; i < 14; i++) {
    const p = { x: rand(30, W - 30), y: rand(30, H - 30) };
    const d = Math.min(400, ...S.rocks.map((r) => gap(p, r) - r.r), ...S.drones.map((r) => gap(p, r)), S.level.well ? gap(p, WELL) - 90 : 400);
    if (d > room) { room = d; best = p; }
  }
  burst(S.ship.x, S.ship.y, '#b9a7ff', 14, 120, 3);
  Object.assign(S.ship, { x: best.x, y: best.y, vx: 0, vy: 0 });
  burst(best.x, best.y, '#b9a7ff', 14, 120, 3);
  S.blink = 5;
  S.safe = Math.max(S.safe, 0.7);
  sound.tone(240, 0.25, 'sine', 0.2, 1200);
}

function hitRock(r) {
  r.flash = 1;
  if (--r.hp > 0) { sound.tone(170, 0.08, 'square', 0.12); return; }
  breakRock(r);
}

function breakRock(r) {
  if (r.gone) return;
  r.gone = true;
  S.score += [0, 60, 40, 20][r.size];
  burst(r.x, r.y, COLORS[r.type], 6 + r.size * 5, 90 + r.size * 30, 4);
  sound.noise(0.12 + r.size * 0.07, 0.3, 1800 - r.size * 400);
  if (r.size > 1) for (let i = 0; i < 2; i++) S.rocks.push(makeRock(r.type, r.size - 1, r.x, r.y, S.level.speed * (r.size === 3 ? 1.25 : 1.55)));
  if (r.type === 'c') S.shards.push({ x: r.x, y: r.y, life: 7 });
  if (r.type === 'e') {
    const reach = 45 + r.size * 22;
    burst(r.x, r.y, '#ffc857', 24, 260, 5);
    // Only rocks that were already there are caught by the blast, not the new pieces
    for (const n of S.rocks.filter((k) => !k.gone && gap(r, k) - k.r < reach && !(k.x === r.x && k.y === r.y))) breakRock(n);
    for (const d of S.drones) if (gap(r, d) < reach) d.hp = 0;
  }
}

function hitDrone(d) {
  d.flash = 1;
  if (--d.hp > 0) { sound.tone(300, 0.08, 'square', 0.12); return; }
  S.score += 150;
  burst(d.x, d.y, '#ff4d6d', 20, 180, 4);
  sound.noise(0.3, 0.35, 900);
}

function moveDrones(dt) {
  if (S.waiting && (S.time >= S.nextDrone || !S.rocks.length)) {
    S.waiting--;
    S.nextDrone = S.time + 12;
    // Enters from the side that is farthest from the tug
    const x = S.ship.x > W / 2 ? 4 : W - 4;
    const y = S.ship.y > H / 2 ? 60 : H - 60;
    S.drones.push({ x, y, vx: 0, vy: 0, hp: 2, flash: 0 });
    sound.tone(200, 0.4, 'sawtooth', 0.1, 400);
  }
  for (const d of S.drones) {
    const dx = shortest(S.ship.x - d.x, W);
    const dy = shortest(S.ship.y - d.y, H);
    const far = Math.hypot(dx, dy) || 1;
    d.vx += (dx / far * 62 - d.vx) * dt * 1.2;
    d.vy += (dy / far * 62 - d.vy) * dt * 1.2;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.flash > 0) d.flash -= dt * 5;
    wrap(d);
  }
}

function takeHit(bump) {
  S.lives--;
  S.hits++;
  S.safe = 2.5;
  burst(S.ship.x, S.ship.y, '#ff8a70', 30, 200, 4);
  sound.noise(0.6, 0.5, 600);
  if (bump && bump.size) breakRock(bump);
  else if (bump) bump.hp = 0;
  S.rocks = S.rocks.filter((r) => !r.gone);
  S.drones = S.drones.filter((d) => d.hp > 0);
  if (S.lives <= 0) {
    S.over = true;
    endLevel({ stars: 0, score: S.score, title: 'Tug wrecked', reason: `${S.rocks.length} rocks were still drifting` });
    return;
  }
  Object.assign(S.ship, { vx: 0, vy: 0 });
  if (S.level.well && gap(WELL, S.ship) < 100) Object.assign(S.ship, { x: W / 2, y: H - 110 });
  floatText('Hull hit!', clamp(S.ship.x, 60, W - 60), clamp(S.ship.y - 24, 30, H - 30), '#ff8a70');
}

const starsFor = (hits, time, par) => 1 + (hits === 0 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  if (action === 'down') blinkAway();
  if (action === 'fire') shoot();                 // a quick tap still shoots
}
/* Mouse: the tug faces the pointer, left button shoots, right button thrusts. Finger: aim and shoot. */
function onPointer(type, x, y, kind, button) {
  if (type === 'down') {
    S.aim = { x, y };
    if (kind === 'mouse' && button === 2) keys.up = true;
    else keys.shoot = true;
  } else if (type === 'move') {
    if (kind === 'mouse' || S.aim) S.aim = { x, y };
  } else {
    keys.shoot = false;
    if (kind === 'mouse') { if (button === 2) keys.up = false; }
    else S.aim = null;
  }
}

function hudValues() {
  return [['Rocks', S.rocks.length + S.drones.length + S.waiting], ['Time', formatTime(S.time)], ['Score', S.score], ['Hull', '♥'.repeat(Math.max(0, S.lives)) || '–']];
}

/* ---------------------------------------------------------
   Drawing: a painted deep-sea sky, chunky rocks and a round tug
   --------------------------------------------------------- */
const STARS = Array.from({ length: 80 }, (_, i) => [(i * 151.3) % W, (i * i * 37.9 + i * 29) % H, 0.5 + (i % 5) * 0.3]);

/** Draws something again on the other side while it is crossing an edge. */
function around(o, r, paint) {
  const xs = [0];
  const ys = [0];
  if (o.x < r) xs.push(W);
  if (o.x > W - r) xs.push(-W);
  if (o.y < r) ys.push(H);
  if (o.y > H - r) ys.push(-H);
  for (const dx of xs) for (const dy of ys) paint(o.x + dx, o.y + dy);
}

function drawGame(c, time) {
  c.fillStyle = '#082a33';
  c.fillRect(0, 0, W, H);
  for (const [x, y, r, color] of [[90, 150, 220, '#155e63'], [420, 420, 250, '#3b2a5e'], [120, 640, 200, '#1c4f70']]) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(8,42,51,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  c.fillStyle = '#e8fff6';
  STARS.forEach(([x, y, r], i) => {
    c.globalAlpha = reduceMotion ? 0.55 : 0.4 + 0.3 * Math.sin(time * 1.3 + i * 2);
    circle(c, x, y, r);
    c.fill();
  });
  c.globalAlpha = 1;

  if (S.level.well) {
    c.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      c.strokeStyle = `rgba(185,167,255,${0.55 - i * 0.1})`;
      const spin = (reduceMotion ? 0 : time * (2.2 - i * 0.3)) + i;
      c.beginPath(); c.arc(WELL.x, WELL.y, 26 + i * 17, spin, spin + 4.2); c.stroke();
    }
    c.fillStyle = '#05080f'; circle(c, WELL.x, WELL.y, WELL.core); c.fill();
  }
  for (const p of S.shards) {
    c.globalAlpha = p.life < 2 ? 0.45 : 1;
    c.fillStyle = '#aefff0';
    c.beginPath(); c.moveTo(p.x, p.y - 9); c.lineTo(p.x + 6, p.y); c.lineTo(p.x, p.y + 9); c.lineTo(p.x - 6, p.y); c.fill();
    c.globalAlpha = 1;
  }
  for (const r of S.rocks) around(r, r.r * 1.2, (x, y) => drawRock(c, r, x, y));
  for (const d of S.drones) around(d, 16, (x, y) => drawDrone(c, d, x, y, time));
  c.fillStyle = '#fff2b0';
  for (const s of S.shots) { circle(c, s.x, s.y, 3); c.fill(); }
  if (!S.over) around(S.ship, 20, (x, y) => drawShip(c, x, y, time));
  if (S.blink <= 0 && game.state === 'playing') {
    c.fillStyle = 'rgba(232,255,246,.7)'; c.font = '12px ' + INFO.font; c.textAlign = 'left'; c.fillText('◇ blink ready', 10, H - 10);
  }
}

function drawRock(c, r, x, y) {
  c.save();
  c.translate(x, y);
  c.rotate(r.turn);
  const path = () => {
    c.beginPath();
    r.shape.forEach((k, i) => {
      const a = i / r.shape.length * Math.PI * 2;
      c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r.r * k, Math.sin(a) * r.r * k);
    });
    c.closePath();
  };
  path();
  c.fillStyle = r.flash > 0 ? '#ffffff' : COLORS[r.type];
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = 'rgba(30,10,40,.32)';
  circle(c, r.r * 0.45, r.r * 0.45, r.r); c.fill();
  c.restore();
  path();
  c.strokeStyle = '#1a1026'; c.lineWidth = 2.5; c.stroke();
  if (r.type === 's') { c.fillStyle = 'rgba(80,40,20,.45)'; circle(c, -r.r * 0.3, -r.r * 0.15, r.r * 0.24); c.fill(); circle(c, r.r * 0.2, r.r * 0.35, r.r * 0.14); c.fill(); }
  if (r.type === 'i') { c.fillStyle = '#e8f1f7'; for (const [dx, dy] of [[-0.45, -0.3], [0.4, -0.4], [0.1, 0.45]]) { circle(c, dx * r.r, dy * r.r, r.r * 0.1); c.fill(); } if (r.hp < 2) { c.beginPath(); c.moveTo(-r.r * 0.6, 0); c.lineTo(-2, -4); c.lineTo(4, 6); c.lineTo(r.r * 0.6, 0); c.stroke(); } }
  if (r.type === 'e') { c.strokeStyle = '#ffe08a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-r.r * 0.6, -r.r * 0.2); c.lineTo(-r.r * 0.1, 0); c.lineTo(0, r.r * 0.6); c.moveTo(-r.r * 0.1, 0); c.lineTo(r.r * 0.55, -r.r * 0.35); c.stroke(); }
  if (r.type === 'c') { c.fillStyle = '#d8fff6'; c.beginPath(); c.moveTo(0, -r.r * 0.6); c.lineTo(r.r * 0.25, 0); c.lineTo(0, r.r * 0.3); c.lineTo(-r.r * 0.25, 0); c.fill(); }
  c.restore();
}

function drawDrone(c, d, x, y, time) {
  c.save();
  c.translate(x, y);
  c.rotate(reduceMotion ? 0 : time * 3);
  c.fillStyle = d.flash > 0 ? '#fff' : '#ff4d6d';
  c.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const k = i % 2 ? 7 : 15;
    c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k);
  }
  c.closePath(); c.fill();
  c.fillStyle = '#2b0b1a'; circle(c, 0, 0, 5); c.fill();
  c.restore();
}

function drawShip(c, x, y, time) {
  c.save();
  c.translate(x, y);
  if (S.safe > 0) {
    c.strokeStyle = 'rgba(185,167,255,.85)'; c.lineWidth = 2;
    c.setLineDash([6, 5]); c.lineDashOffset = reduceMotion ? 0 : -time * 30;
    circle(c, 0, 0, 20); c.stroke();
    c.setLineDash([]);
  }
  c.rotate(S.ship.a);
  if (S.thrust) {
    c.fillStyle = '#ffc857';
    c.beginPath(); c.moveTo(-10, -5); c.lineTo(-22 - (reduceMotion ? 0 : Math.sin(time * 40) * 4), 0); c.lineTo(-10, 5); c.fill();
  }
  c.fillStyle = '#b9a7ff'; roundRect(c, -12, -12, 12, 6, 3); c.fill(); roundRect(c, -12, 6, 12, 6, 3); c.fill();
  c.fillStyle = '#ff8a70';
  c.beginPath(); c.moveTo(16, 0); c.quadraticCurveTo(6, -12, -10, -8); c.lineTo(-10, 8); c.quadraticCurveTo(6, 12, 16, 0); c.fill();
  c.fillStyle = '#e8fff6'; circle(c, 3, 0, 4.5); c.fill();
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
const keys = { left: false, right: false, up: false, down: false, fire: false, shoot: false };
const KEY_MAP = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
  ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ' ': 'fire', Enter: 'fire',
};

function releaseControls() {
  for (const k in keys) keys[k] = false;
  if (S) S.aim = null;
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
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.init();
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not a real pointer */ }
  sendPointer('down', e);
});
canvas.addEventListener('pointermove', (e) => sendPointer('move', e));
canvas.addEventListener('pointerup', (e) => sendPointer('up', e));
canvas.addEventListener('pointercancel', (e) => sendPointer('up', e));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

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
