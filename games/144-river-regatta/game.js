/* =========================================================
   144 · RIVER REGATTA: game.js
   Race down the river: ride the fast water, dodge the rocks
   and whirlpools, and beat three rival boats to the flag.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 races → 2 helpers and sound → 3 building a river
             → 4 the boats → 5 controls → 6 drawing
             → 7 shared shell (saving, screens, input, loop)
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'river-regatta', font: '"Segoe UI", "Noto Sans", Verdana, sans-serif' };

/* ---------------------------------------------------------
   1. Races. Every river is built from its seed, so it is
   always the same water.
     metres: length · row: rowing speed px/s · half: half the river width
     bend: how far it swings · rival: how well the others use the current (0..1)
     rocks, logs, pools (whirlpools), creeks (side streams): how many
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Lazy Meadow', text: 'Steer along the pale ribbon of fast water. It carries you much faster than the still water.', seed: 5, metres: 420, row: 120, half: 170, bend: 30, rival: 0.42 },
  { name: 'Willow Bends', text: 'The river starts to wind. Follow the fast ribbon through every bend.', seed: 14, metres: 480, row: 128, half: 160, bend: 55, rival: 0.46, rocks: 12 },
  { name: 'Stony Shallows', text: 'Rocks dent your hull. Three dents and the boat goes under.', seed: 29, metres: 520, row: 134, half: 155, bend: 55, rival: 0.5, rocks: 39 },
  { name: 'Creek Mouths', text: 'Side streams pour in and shove you sideways. Steer against the arrows.', seed: 31, metres: 560, row: 140, half: 150, bend: 60, rival: 0.54, rocks: 24, creeks: 7 },
  { name: 'Lumber Run', text: 'Loose logs drift across the river. Look ahead and go round them.', seed: 43, metres: 600, row: 146, half: 150, bend: 60, rival: 0.57, rocks: 21, logs: 14 },
  { name: 'Whirlpool Reach', text: 'Whirlpools drag you in and spin your speed away. Give them room.', seed: 59, metres: 620, row: 150, half: 155, bend: 55, rival: 0.6, rocks: 21, pools: 11 },
  { name: 'The Narrows', text: 'The banks close in. Scraping them slows you badly.', seed: 61, metres: 660, row: 156, half: 105, bend: 85, rival: 0.63, rocks: 24, logs: 4 },
  { name: 'Three Waters', text: 'Creeks, logs and whirlpools all at once. Save your strong strokes for the straights.', seed: 73, metres: 720, row: 162, half: 145, bend: 70, rival: 0.66, rocks: 27, logs: 9, pools: 7, creeks: 6 },
  { name: 'Spring Flood', text: 'The snow has melted and the river roars. Everything comes at you faster.', seed: 89, metres: 820, row: 190, half: 140, bend: 70, rival: 0.68, rocks: 45, logs: 12, pools: 6, creeks: 4 },
  { name: 'Grand Regatta', text: 'The final race, against the best crews on the river. Waste nothing!', seed: 103, metres: 950, row: 182, half: 125, bend: 80, rival: 0.72, rocks: 42, logs: 11, pools: 10, creeks: 7 },
];
const EXTRA = null;
const starRules = () => ['Finish in the first three', 'Win the race', 'Finish without a single dent'];

/* ---------------------------------------------------------
   2. Helpers and sound
   --------------------------------------------------------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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
   3. Building a river
   --------------------------------------------------------- */
const BOAT_Y = 520;           // where your boat is on the screen
const PX = 13;                // pixels in one metre
const FLOW = 40;              // every part of the river moves at least this fast
const BOOST = 90;             // extra speed in the middle of the fast ribbon
const RIBBON = 55;            // half the width of the fast ribbon
const RIVALS = [{ name: 'Otter', color: '#7048e8', off: -26 }, { name: 'Heron', color: '#1c7ed6', off: 24 }, { name: 'Pike', color: '#2b8a3e', off: 2 }];
const RIVAL_PACE = [0.93, 0.97, 1];
let S = null;

/** The middle of the river at distance d, and the middle of the fast ribbon. */
const centerAt = (d) => 240 + S.bend * Math.sin(d / 520 + S.p1) * clamp(d / 600, 0, 1);
const laneAt = (d) => centerAt(d) + (S.half - 62) * Math.sin(d / 330 + S.p2) * clamp(d / 700, 0, 1);

/** Speed of the water at a place: fastest along the ribbon. */
const flowAt = (x, d) => FLOW + BOOST * Math.max(0, 1 - ((x - laneAt(d)) / RIBBON) ** 2);

function setupLevel(level) {
  const dice = makeRandom(level.seed);
  const between = (a, b) => a + dice() * (b - a);
  S = {
    level, length: level.metres * PX, half: level.half, bend: Math.min(level.bend, 225 - level.half),
    p1: between(0, 6), p2: between(0, 6), things: [], creeks: [],
    x: 240, dist: 0, vx: 0, speed: 0, time: 0, hull: 3, safe: 0, stamina: 1, pointer: null, countdown: 1.5,
    rivals: RIVALS.map((r, i) => ({ ...r, x: 240 + [-90, 90, 45][i], dist: 0, done: 0, pace: RIVAL_PACE[i] })),
  };
  if (S.bend < 0) S.bend = 0;
  S.x = 195;
  const inRiver = (x, d) => Math.abs(x - centerAt(d)) < S.half - 18;
  const scatter = (type, count, room, more) => {
    for (let n = 0, tries = 0; n < count && tries < count * 60; tries++) {
      const d = between(700, S.length - 260);
      const x = centerAt(d) + between(-1, 1) * (S.half - 20);
      // keep the fast ribbon open, so there is always a clean way through
      if (!inRiver(x, d) || [-60, -30, 0, 30, 60].some((o) => Math.abs(x - laneAt(d + o)) < room)) continue;
      if (S.things.some((t) => Math.hypot(t.x - x, t.d - d) < 75)) continue;
      S.things.push({ type, d, x, ...(more ? more() : {}) });
      n++;
    }
  };
  scatter('pool', level.pools || 0, 82);
  scatter('rock', level.rocks || 0, 40, () => ({ r: between(12, 17) }));
  // logs drift from side to side and may cross the ribbon
  for (let i = 0; i < (level.logs || 0); i++) {
    const d = 900 + (S.length - 1400) * (i + between(0.2, 0.8)) / level.logs;
    S.things.push({ type: 'log', d, x: centerAt(d) + between(-0.6, 0.6) * S.half, v: between(18, 34) * (dice() < 0.5 ? -1 : 1) });
  }
  for (let i = 0; i < (level.creeks || 0); i++) {
    const d = 800 + (S.length - 1500) * (i + between(0.2, 0.8)) / level.creeks;
    S.creeks.push({ d, len: 220, push: (dice() < 0.5 ? -1 : 1) * between(70, 105) });
  }
  S.things.sort((a, b) => a.d - b.d);
}

/* ---------------------------------------------------------
   4. The boats
   --------------------------------------------------------- */
const creekAt = (d) => S.creeks.find((c) => d >= c.d && d <= c.d + c.len);

/** Your place in the race right now, 1 to 4. */
const placeNow = () => 1 + S.rivals.filter((r) => r.done || r.dist > S.dist).length;

function updateGame(dt) {
  if (S.countdown > 0) {
    const before = Math.ceil(S.countdown * 2);
    S.countdown -= dt;
    if (Math.ceil(S.countdown * 2) !== before) sound.tone(S.countdown > 0 ? 440 : 880, 0.15, 'triangle', 0.2);
    return;
  }
  S.time += dt;
  S.safe = Math.max(0, S.safe - dt);

  // steering: arrows, buttons, or towards a held finger or the mouse
  let turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (turn) S.pointer = null;
  else if (S.pointer !== null) turn = clamp((S.pointer - S.x) / 30, -1, 1);
  S.vx += (turn * 210 - S.vx) * Math.min(1, 7 * dt);

  const hard = (keys.up || keys.fire) && S.stamina > 0;
  S.stamina = clamp(S.stamina + (hard ? -0.4 : 0.13) * dt, 0, 1);
  let row = S.level.row * (hard ? 1.4 : 1) * (keys.down ? 0.45 : 1);
  let water = flowAt(S.x, S.dist);
  let pushX = 0;
  const creek = creekAt(S.dist);
  if (creek) pushX += creek.push;

  for (const t of S.things) {
    if (t.d > S.dist + 900) break;
    if (t.type === 'log') {
      t.x += t.v * dt;
      if (Math.abs(t.x - centerAt(t.d)) > S.half - 50) { t.v = -t.v; t.x = clamp(t.x, centerAt(t.d) - S.half + 50, centerAt(t.d) + S.half - 50); }
    }
    const dx = t.x - S.x;
    const dd = t.d - S.dist;
    if (t.type === 'pool') {
      const far = Math.hypot(dx, dd);
      if (far < 62) { pushX += Math.sign(dx) * 90 * (1 - far / 62); row *= 0.55; water *= 0.55; }
    } else if (S.safe <= 0 && ((t.type === 'rock' && Math.hypot(dx, dd) < t.r + 12) || (t.type === 'log' && Math.abs(dx) < 46 && Math.abs(dd) < 20))) {
      dent(t);
      if (game.state !== 'playing') return;
    }
  }

  // scraping a bank: pushed back into the water, and much slower
  const mid = centerAt(S.dist);
  S.x += (S.vx + pushX) * dt;
  const limit = S.half - 14;
  S.bank = Math.abs(S.x - mid) > limit;
  if (S.bank) {
    S.x = clamp(S.x, mid - limit, mid + limit);
    row *= 0.4; water *= 0.4;
    if (Math.random() < dt * 20) burst(S.x, BOAT_Y, '#d8f3b0', 2, 60, 3);
  }
  S.speed += (row + water - S.speed) * Math.min(1, 3 * dt);
  S.dist += S.speed * dt;

  for (const r of S.rivals) {
    if (r.done) continue;
    // each rival rows along the ribbon; the better the crew, the more of the current it catches
    const aim = laneAt(r.dist + 80) + r.off;
    r.x += clamp(aim - r.x, -110 * dt, 110 * dt);
    r.dist += (S.level.row * r.pace + FLOW + BOOST * S.level.rival) * dt;
    if (r.dist >= S.length) r.done = S.time;
    if (Math.abs(r.x - S.x) < 24 && Math.abs(r.dist - S.dist) < 40) S.x = clamp(S.x + Math.sign(S.x - r.x || 1) * 90 * dt, mid - limit, mid + limit);
  }

  if (S.dist >= S.length) reachFlag();
}

function dent() {
  S.hull--;
  S.safe = 1.8;
  S.speed *= 0.3;
  sound.noise(0.35, 0.4, 600);
  sound.tone(180, 0.25, 'triangle', 0.2, 70);
  burst(S.x, BOAT_Y - 10, '#c08a50', 16, 150, 5);
  floatText('Crunch!', clamp(S.x, 60, W - 60), BOAT_Y - 45, '#fff');
  if (S.hull <= 0) endLevel({ stars: 0, score: 0, title: 'Sunk!', reason: `Three dents, ${Math.round((S.length - S.dist) / PX)} m from the flag` });
}

const starsFor = (place, hull) => (place > 3 ? 0 : 1 + (place === 1 ? 1 : 0) + (hull === 3 ? 1 : 0));

function reachFlag() {
  const place = 1 + S.rivals.filter((r) => r.done).length;
  const stars = starsFor(place, S.hull);
  const word = ['1st', '2nd', '3rd', '4th'][place - 1];
  endLevel({
    stars,
    score: stars ? (5 - place) * 500 + S.hull * 200 + Math.max(0, Math.round((S.length / (S.level.row + FLOW) - S.time) * 60)) : 0,
    title: place === 1 ? 'You win!' : stars ? `${word} place` : 'Last place',
    reason: stars ? `${word} of 4 in ${S.time.toFixed(1)} seconds` : 'Stay on the fast water and use strong strokes',
  });
}

/* ---------------------------------------------------------
   5. Controls
   --------------------------------------------------------- */
const onKey = () => false;
function onPress() {}
function onRelease() { if (S) S.pointer = null; }

/** A held finger steers towards it. A mouse steers while its button is held. */
function onPointer(type, x, y, kind) {
  if (type === 'down') { S.pointer = x; S.held = true; } else if (type === 'up') { S.pointer = null; S.held = false; } else if (S.held || kind === 'mouse') S.pointer = x;
}

const hudValues = () => [['Place', placeNow() + '/4'], ['To go', Math.max(0, Math.round((S.length - S.dist) / PX)) + ' m'],
  ['Stamina', '▮'.repeat(Math.ceil(S.stamina * 5)) + '▯'.repeat(5 - Math.ceil(S.stamina * 5))], ['Hull', '♥'.repeat(S.hull) || '–']];

/* ---------------------------------------------------------
   6. Drawing
   --------------------------------------------------------- */
function drawBoat(c, x, y, color, lean, stroke) {
  c.save();
  c.translate(x, y);
  c.rotate(lean);
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-9, 20); c.lineTo(-17, 46); c.moveTo(9, 20); c.lineTo(17, 46); c.stroke();
  const a = reduceMotion ? 0 : Math.sin(stroke) * 0.5;
  c.strokeStyle = '#8a5a2b'; c.lineWidth = 3;
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(s * 5, 2); c.lineTo(s * 26, 2 + a * 18); c.stroke();
    c.fillStyle = '#fff3bf'; c.beginPath(); c.ellipse(s * 28, 2 + a * 19, 6, 3, 0, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = color;
  c.beginPath(); c.moveTo(0, -28); c.quadraticCurveTo(15, -8, 10, 22); c.lineTo(-10, 22); c.quadraticCurveTo(-15, -8, 0, -28); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = '#ffd8b0'; circle(c, 0, 3, 6); c.fill();
  c.fillStyle = '#3b2a1a'; circle(c, 0, 5, 4); c.fill();
  c.restore();
}

function drawGame(c, time) {
  const t0 = reduceMotion ? 0 : time;
  const screenY = (d) => BOAT_Y - (d - S.dist);
  const distAt = (y) => S.dist + BOAT_Y - y;
  c.fillStyle = '#6a994e'; c.fillRect(0, 0, W, H);
  const bank = (extra, color) => {
    c.fillStyle = color; c.beginPath();
    for (let y = -20; y <= H + 20; y += 20) c.lineTo(centerAt(distAt(y)) - S.half - extra, y);
    for (let y = H + 20; y >= -20; y -= 20) c.lineTo(centerAt(distAt(y)) + S.half + extra, y);
    c.fill();
  };
  bank(10, '#e9c98a');
  bank(0, '#1f8a9c');
  // the fast ribbon
  for (const [width, color] of [[RIBBON * 1.7, 'rgba(150,230,225,.25)'], [RIBBON, 'rgba(190,245,235,.3)']]) {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.beginPath();
    for (let y = -40; y <= H + 40; y += 20) c.lineTo(laneAt(distAt(y)), y);
    c.stroke();
  }
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2;
  for (let i = Math.floor((S.dist - 200) / 55); i * 55 < S.dist + BOAT_Y + 60; i++) {
    const n = Math.abs(i * 7919 % 97);
    const d = i * 55 + (t0 * 90) % 55;
    const x = laneAt(d) + (n % 50) - 25;
    c.beginPath(); c.moveTo(x, screenY(d)); c.lineTo(x, screenY(d) + 16); c.stroke();
    const sx = centerAt(d) + (n % 2 ? 1 : -1) * (S.half - 14 - n % 30);
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(sx - 7, screenY(d) + 20, 14, 2);
  }
  // side streams
  for (const k of S.creeks) {
    const top = screenY(k.d + k.len);
    if (top > H || screenY(k.d) < 0) continue;
    const dir = Math.sign(k.push);
    c.fillStyle = 'rgba(190,240,255,.2)';
    c.fillRect(centerAt(k.d + k.len / 2) - S.half, top, S.half * 2, k.len);
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 4;
    for (let y = top + 30; y < top + k.len; y += 60) {
      for (let j = 0; j < 4; j++) {
        const x = centerAt(distAt(y)) - S.half + ((j * S.half / 2 + 40 + dir * t0 * 60) % (S.half * 2) + S.half * 2) % (S.half * 2);
        c.beginPath(); c.moveTo(x - dir * 8, y - 8); c.lineTo(x, y); c.lineTo(x - dir * 8, y + 8); c.stroke();
      }
    }
  }
  for (const [d, word] of [[0, 'START'], [S.length, 'FINISH']]) {
    const y = screenY(d) - (d ? 0 : 36);
    if (y < -40 || y > H + 40) continue;
    const mid = centerAt(d);
    for (let x = mid - S.half, i = 0; x < mid + S.half; x += 20, i++) { c.fillStyle = i % 2 ? '#222' : '#fff'; c.fillRect(x, y, Math.min(20, mid + S.half - x), 9); }
    c.fillStyle = '#c92a2a'; roundRect(c, mid - 50, y - 30, 100, 26, 6); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 16px ' + INFO.font; c.textAlign = 'center'; c.fillText(word, mid, y - 11);
  }
  for (const t of S.things) {
    const y = screenY(t.d);
    if (y < -80 || y > H + 80) continue;
    if (t.type === 'pool') {
      c.fillStyle = 'rgba(8,50,80,.45)'; circle(c, t.x, y, 44); c.fill();
      c.strokeStyle = 'rgba(220,250,255,.8)'; c.lineWidth = 2;
      for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(t.x, y, 10 + k * 10, t0 * 3 + k * 1.7, t0 * 3 + k * 1.7 + 4); c.stroke(); }
    } else if (t.type === 'rock') {
      c.fillStyle = 'rgba(255,255,255,.5)'; circle(c, t.x, y + 3, t.r + 4); c.fill();
      c.fillStyle = '#5c5f66'; circle(c, t.x, y, t.r); c.fill();
      c.fillStyle = '#8d9199'; circle(c, t.x - t.r * 0.25, y - t.r * 0.3, t.r * 0.55); c.fill();
    } else {
      c.fillStyle = '#7f4f24'; roundRect(c, t.x - 44, y - 10, 88, 20, 10); c.fill();
      c.strokeStyle = '#432818'; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.moveTo(t.x - 30, y - 3); c.lineTo(t.x + 12, y - 3); c.moveTo(t.x - 10, y + 4); c.lineTo(t.x + 26, y + 4); c.stroke();
      c.fillStyle = '#ddb892'; circle(c, t.x + 37, y, 7); c.fill();
    }
  }
  // trees on the banks
  for (let i = Math.floor((S.dist - 220) / 62); i * 62 < S.dist + BOAT_Y + 60; i++) {
    for (const side of [-1, 1]) {
      const n = Math.abs((i * 2 + side) * 6151 % 89);
      const d = i * 62 + n % 30;
      const x = centerAt(d) + side * (S.half + 32 + n % 34);
      c.fillStyle = 'rgba(20,50,20,.3)'; circle(c, x + 5, screenY(d) + 6, 14 + n % 7); c.fill();
      c.fillStyle = ['#386641', '#4f772d', '#2d6a4f'][n % 3]; circle(c, x, screenY(d), 14 + n % 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.15)'; circle(c, x - 4, screenY(d) - 4, 6); c.fill();
    }
  }
  const stroke = S.countdown > 0 ? 0 : time * 6;
  for (const r of S.rivals) {
    const y = screenY(r.dist);
    if (y > -40 && y < H + 40) drawBoat(c, r.x, y, r.color, 0, stroke + r.off);
    else {   // an arrow shows rivals that are out of sight
      const top = y < 0;
      c.fillStyle = r.color; roundRect(c, r.x - 34, top ? 6 : H - 28, 68, 22, 8); c.fill();
      c.fillStyle = '#fff'; c.font = 'bold 12px ' + INFO.font; c.textAlign = 'center'; c.fillText((top ? '▲ ' : '▼ ') + r.name, r.x, top ? 21 : H - 13);
    }
  }
  if (S.safe <= 0 || reduceMotion || Math.floor(time * 10) % 2) drawBoat(c, S.x, BOAT_Y, '#e8590c', S.vx / 700, stroke * (keys.up || keys.fire ? 1.6 : 1));
  if (S.countdown > 0 && game.state !== 'menu') {
    c.fillStyle = '#fff'; c.font = 'bold 44px ' + INFO.font; c.textAlign = 'center';
    c.fillText(S.countdown > 0.5 ? 'Ready…' : 'Row!', W / 2, 300);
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
  onRelease();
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
