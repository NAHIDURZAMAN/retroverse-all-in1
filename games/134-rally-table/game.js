/* =========================================================
   134 · RALLY TABLE: game.js
   Table tennis seen from your own end of the table, with spin.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the table in 3D and the rally
             → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'rally-table', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels: eleven-point table tennis in shorter matches.
   to: points to win · spinGoal: spin shots for the third star
   speed: opponent's paddle speed · react: seconds before it moves
   spins: what it serves and returns · spin: how strong · smart: aims away from you
   err: its own mistakes · weak: trouble it has with your spin · pace: seconds per flight
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Warm-up Wren', text: 'Slide your bat under the ball. Where it strikes the bat decides where it goes.', to: 5, spinGoal: 2, speed: 55, react: 0.45, spins: ['flat'], spin: 0, smart: 0, err: 0.18, weak: 0.5, pace: 1.15, color: '#ffd166' },
  { name: 'Postman Otto', text: 'Aim for the corners: strike with the edge of your bat.', to: 5, spinGoal: 3, speed: 70, react: 0.4, spins: ['flat'], spin: 0, smart: 0.3, err: 0.14, weak: 0.5, pace: 1.08, color: '#8ecae6' },
  { name: 'Topspin Tansy', text: 'Orange balls carry topspin and fly long. Brush down (S) to hold them on the table.', to: 5, spinGoal: 4, speed: 80, react: 0.36, spins: ['flat', 'top'], spin: 0.8, smart: 0.3, err: 0.13, weak: 0.45, pace: 1.05, color: '#ff9f45' },
  { name: 'Chopper Bruno', text: 'Blue balls carry backspin and drop into the net. Brush up (W) to lift them.', to: 7, spinGoal: 5, speed: 90, react: 0.33, spins: ['flat', 'back', 'back'], spin: 0.9, smart: 0.35, err: 0.12, weak: 0.4, pace: 1.05, color: '#4cc9f0' },
  { name: 'Curly Mo', text: 'Sidespin kicks sideways off the table and off your bat. Aim against the kick.', to: 7, spinGoal: 5, speed: 100, react: 0.3, spins: ['flat', 'left', 'right'], spin: 0.8, smart: 0.4, err: 0.11, weak: 0.4, pace: 1.0, color: '#b388ff' },
  { name: 'Quickstep Ana', text: 'A faster pace. Be there early.', to: 7, spinGoal: 6, speed: 118, react: 0.26, spins: ['flat', 'top'], spin: 0.7, smart: 0.55, err: 0.09, weak: 0.38, pace: 0.88, color: '#ef476f' },
  { name: 'The Twins', text: 'Every kind of spin now. Watch the colour and the arrow.', to: 7, spinGoal: 7, speed: 122, react: 0.25, spins: ['flat', 'top', 'back', 'left', 'right'], spin: 0.85, smart: 0.55, err: 0.09, weak: 0.36, pace: 0.95, color: '#06d6a0' },
  { name: 'Iron Greta', text: 'Greta seldom misses a plain ball. Spin is your best friend.', to: 9, spinGoal: 9, speed: 140, react: 0.22, spins: ['flat', 'back', 'left', 'right'], spin: 0.9, smart: 0.6, err: 0.04, weak: 0.42, pace: 0.9, color: '#adb5bd' },
  { name: 'Lightning Lio', text: 'Short flights, sharp angles.', to: 9, spinGoal: 10, speed: 150, react: 0.19, spins: ['flat', 'top', 'top', 'left', 'right'], spin: 0.9, smart: 0.7, err: 0.06, weak: 0.34, pace: 0.8, color: '#fee440' },
  { name: 'The Champion', text: 'Eleven points for the hall trophy.', to: 11, spinGoal: 12, speed: 160, react: 0.17, spins: ['flat', 'top', 'back', 'left', 'right'], spin: 1, smart: 0.75, err: 0.05, weak: 0.34, pace: 0.82, color: '#f15bb5' },
];
const EXTRA = null;
const concedeMax = (level) => Math.floor((level.to - 1) / 2);
const starRules = (level) => [`Win the match to ${level.to}`, `Give away ${concedeMax(level)} points or fewer`, `Land ${level.spinGoal} spin shots`];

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
   The table in three dimensions
   x: across (0 = middle) · y: height above the table · z: from your end (0) to the far end (274)
   --------------------------------------------------------- */
const HALF = 76;
const LEN = 274;
const NET_Z = 137;
const NET_H = 15;
const GRAVITY = 420;
const REACH = 23;               // how far from the middle of a bat still counts
const CAM = { d: 150, y: 120, f: 414, horizon: 215 };

/** Where a point of the hall appears on the canvas; s is the size of one unit there. */
function project(x, y, z) {
  const s = CAM.f / (z + CAM.d);
  return { x: W / 2 + x * s, y: CAM.horizon + (CAM.y - y) * s, s };
}

let S = null;

function setupLevel(level) {
  S = {
    level, pad: { x: 0, vx: 0 }, ai: { x: 0 }, ball: null, phase: 'serve', wait: 0.6, me: 0, them: 0,
    spins: 0, rally: 0, bestRally: 0, time: 0, pointer: null, swipe: 0, lastY: null, moved: 0, call: '', swing: 0, trail: [],
  };
  nextServe();
}

const myServe = () => Math.floor((S.me + S.them) / 2) % 2 === 0;

function nextServe() {
  S.phase = 'serve';
  S.rally = 0;
  S.trail = [];
  S.wait = myServe() ? 0.15 : 1.1;
  S.ball = { x: myServe() ? S.pad.x : S.ai.x, y: 22, z: myServe() ? -4 : LEN + 4, vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, top: 0, side: 0, from: myServe() ? 'me' : 'them', bounced: false };
}

/**
 * Sends the ball from where it is so that it lands on (tx, tz) after T seconds.
 * top: +1 topspin, -1 backspin. side: +1 curves and kicks to the right.
 */
function strike(from, tx, tz, top, side, T, netted) {
  const b = S.ball;
  Object.assign(b, { from, bounced: false, top, side, ax: side * 70, ay: -(GRAVITY + top * 170) });
  for (let tries = 0; tries < 30; tries++) {
    b.vx = (tx - b.x - 0.5 * b.ax * T * T) / T;
    b.vz = (tz - b.z) / T;
    b.vy = (-b.y - 0.5 * b.ay * T * T) / T;
    const tn = (NET_Z - b.z) / b.vz;                       // height when passing the net
    if (netted || b.y + b.vy * tn + 0.5 * b.ay * tn * tn > NET_H + 5) break;
    T += 0.05;
  }
  if (netted) {
    const tn = (NET_Z - b.z) / b.vz;
    b.vy = (6 - b.y - 0.5 * b.ay * tn * tn) / tn;
  }
  S.phase = 'fly';
  S.rally++;
  S.bestRally = Math.max(S.bestRally, S.rally);
  S.swing = 0.2;
  sound.tone(from === 'me' ? 720 : 560, 0.05, 'square', 0.12, 300);
}

/** Moves a ball by dt. Returns 'bounce', 'net', 'out', 'arrive' (at the other bat) or null. */
function advance(b, dt) {
  const z0 = b.z;
  b.x += b.vx * dt + 0.5 * b.ax * dt * dt;
  b.y += b.vy * dt + 0.5 * b.ay * dt * dt;
  b.z += b.vz * dt;
  b.vx += b.ax * dt;
  b.vy += b.ay * dt;
  const dir = b.from === 'me' ? 1 : -1;
  if ((z0 - NET_Z) * (b.z - NET_Z) <= 0 && z0 !== b.z && b.y < NET_H) return 'net';
  if (!b.bounced && b.y <= 0 && b.vy < 0) {
    const inCourt = Math.abs(b.x) <= HALF && (dir > 0 ? b.z > NET_Z && b.z <= LEN : b.z >= 0 && b.z < NET_Z);
    if (!inCourt) return 'out';
    b.bounced = true;
    b.y = 0;
    b.vz *= 1 + b.top * 0.18;
    const plane = dir > 0 ? LEN + 4 : -4;
    const tp = Math.max(0.05, (plane - b.z) / b.vz);
    b.vx = clamp(b.vx * 0.85 + b.side * 40, (-100 - b.x) / tp, (100 - b.x) / tp);
    b.ax = 0;
    b.ay = -GRAVITY;
    b.vy = Math.max(-b.vy * 0.7, 0.5 * GRAVITY * tp + 10 / tp);   // always high enough to be reached
    return 'bounce';
  }
  if (dir > 0 ? b.z >= LEN + 4 : b.z <= -4) return 'arrive';
  return null;
}

/** Where the ball will cross the other end (null if it never gets there). */
function predict(ball) {
  const b = { ...ball };
  for (let i = 0; i < 600; i++) {
    const e = advance(b, 1 / 120);
    if (e === 'arrive') return { x: b.x, t: i / 120 };
    if (e === 'net' || e === 'out') return null;
  }
  return null;
}

/** The spin your bat would give right now: from held keys, or from how it is moving. */
function brush() {
  const y = keys.up ? 1 : keys.down ? -1 : clamp(S.swipe / 260, -1, 1);
  const x = clamp(S.pad.vx / 230, -1, 1);
  return { top: Math.abs(y) < 0.3 ? 0 : y, side: Math.abs(x) < 0.3 ? 0 : x };
}

function playerHit(off) {
  const b = S.ball;
  const me = brush();
  const inTop = b.top;
  const inSide = b.side;
  // The spin that comes in pushes your return: topspin long, backspin into the net, sidespin sideways
  const soak = me.top * inTop > 0 ? 0.3 : 1;
  const tx = clamp(off * 58 + me.side * 6 + inSide * 34, -100, 100) + rand(-4, 4);
  const tz = 210 + 22 * me.top + 62 * inTop * soak + rand(-5, 5);
  const T = S.level.pace * (0.92 - 0.12 * me.top);
  b.y = Math.max(6, b.y);
  strike('me', tx, Math.max(tz, 155), me.top * 0.9, me.side * 0.9, T, tz < 157);
}

function serve() {
  if (game.state !== 'playing' || S.phase !== 'serve' || !myServe() || S.wait > 0) return;
  const me = brush();
  S.ball.x = S.pad.x;
  strike('me', clamp(-S.pad.x * 0.6 + me.side * 30, -62, 62) + rand(-5, 5), 215 + rand(-10, 10), me.top * 0.9, me.side * 0.9, S.level.pace * 0.95, false);
}

function opponentHit(isServe) {
  const b = S.ball;
  const L = S.level;
  const kind = pick(L.spins);
  const top = kind === 'top' ? L.spin : kind === 'back' ? -L.spin : 0;
  const side = kind === 'right' ? L.spin : kind === 'left' ? -L.spin : 0;
  let tx = random() < L.smart ? (S.pad.x > 0 ? -1 : 1) * rand(28, 56) : rand(-34, 34);
  let tz = rand(40, 95);
  let netted = false;
  // Mistakes: its own, and the ones your spin forces
  const trouble = isServe ? 0 : L.err + L.weak * Math.min(1, Math.abs(b.top) + Math.abs(b.side));
  if (random() < trouble) {
    const how = random();
    if (how < 0.5) netted = true;
    else if (how < 0.75) tx = (tx < 0 ? -1 : 1) * rand(88, 100);
    else tz = rand(-30, -12);
  }
  b.y = Math.max(6, b.y);
  strike('them', tx, tz, top, side, L.pace * (1 - 0.1 * top), netted);
  if (top || side) sound.tone(top > 0 ? 900 : top < 0 ? 240 : 480, 0.12, 'sine', 0.08, side ? 700 : 0);
}

function point(mine, why) {
  if (mine) S.me++; else S.them++;
  S.call = (mine ? 'Your point' : 'Their point') + ' · ' + why;
  S.phase = 'point';
  S.wait = 1;
  sound.tone(mine ? 660 : 220, 0.18, 'triangle', 0.2, mine ? 990 : 160);
  const L = S.level;
  if (S.me >= L.to) {
    const stars = 1 + (S.them <= concedeMax(L) ? 1 : 0) + (S.spins >= L.spinGoal ? 1 : 0);
    endLevel({ stars, score: S.me * 100 - S.them * 40 + S.spins * 25 + S.bestRally * 10, title: 'Match won!', reason: `${S.me}–${S.them} · ${S.spins} spin shots · longest rally ${S.bestRally}` });
  } else if (S.them >= L.to) {
    endLevel({ stars: 0, score: S.me * 100, title: 'Match lost', reason: `${S.me}–${S.them}` });
  }
}

function updateGame(dt) {
  S.time += dt;
  S.swing = Math.max(0, S.swing - dt);
  movePaddle(dt);
  if (S.phase === 'point') {
    if ((S.wait -= dt) <= 0) nextServe();
    return;
  }
  const b = S.ball;
  if (S.phase === 'serve') {
    S.wait = Math.max(0, S.wait - dt);
    if (myServe()) b.x = S.pad.x;
    else {
      b.x = S.ai.x;
      if (S.wait <= 0) opponentHit(true);
    }
    return;
  }
  // The opponent starts to run a moment after you strike
  S.ai.wait = b.from === 'me' ? (S.ai.wait || 0) + dt : 0;
  let goal = 0;
  if (b.from === 'me') {
    const where = S.ai.wait > S.level.react ? predict(b) : null;
    goal = where ? where.x : S.ai.x;
  }
  S.ai.x += clamp(goal - S.ai.x, -S.level.speed * dt, S.level.speed * dt);

  const e = advance(b, dt);
  const mine = b.from === 'me';
  if (e === 'bounce') {
    sound.tone(1250, 0.03, 'triangle', 0.14);
    const p = project(b.x, 0, b.z);
    burst(p.x, p.y, '#fff6e0', 5, 60, 2);
    if (mine && Math.abs(b.top) + Math.abs(b.side) >= 0.5) { S.spins++; floatText('Spin ' + S.spins, p.x, p.y - 14, '#ffd166'); }
  } else if (e === 'net') {
    sound.noise(0.12, 0.25, 500);
    point(!mine, 'net');
  } else if (e === 'out') {
    point(!mine, 'out');
  } else if (e === 'arrive') {
    const bat = mine ? S.ai.x : S.pad.x;
    const off = (b.x - bat) / REACH;
    if (Math.abs(off) > 1) point(mine, 'past the bat');
    else if (mine) opponentHit(false);
    else playerHit(off);
  }
  if (!reduceMotion && S.phase === 'fly') { S.trail.push({ x: b.x, y: b.y, z: b.z }); if (S.trail.length > 14) S.trail.shift(); }
}

function movePaddle(dt) {
  const before = S.pad.x;
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (dir) { S.pad.x += dir * 210 * dt; S.pointer = null; }
  if (S.pointer !== null) S.pad.x += clamp(S.pointer - S.pad.x, -520 * dt, 520 * dt);
  S.pad.x = clamp(S.pad.x, -105, 105);
  S.pad.vx += ((S.pad.x - before) / dt - S.pad.vx) * Math.min(1, 14 * dt);
  S.swipe += (S.moved / dt - S.swipe) * Math.min(1, 12 * dt);   // upward finger or mouse speed
  S.moved = 0;
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') serve(); }
function onPointer(type, x, y, kind) {
  S.pointer = clamp((x - W / 2) * (CAM.d - 4) / CAM.f, -105, 105);
  if (S.lastY !== null && type === 'move') S.moved += clamp(S.lastY - y, -60, 60);
  S.lastY = type === 'up' && kind === 'touch' ? null : y;
  if (type === 'up') serve();
}

const hudValues = () => [['You', S.me], ['Foe', S.them], ['Spins', S.spins + '/' + S.level.spinGoal], ['Rally', S.rally]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function quad(c, pts, fill) {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

const spinColor = (b) => (b.top > 0.2 ? '#ff8c2b' : b.top < -0.2 ? '#4cc9f0' : Math.abs(b.side) > 0.2 ? '#c08bff' : '#ffffff');
const spinName = (b) => [b.top > 0.2 ? 'TOPSPIN ↑' : b.top < -0.2 ? 'BACKSPIN ↓' : '', b.side > 0.2 ? 'SIDE →' : b.side < -0.2 ? '← SIDE' : ''].filter(Boolean).join(' · ');

function drawBat(c, x, y, z, color, tilt) {
  const p = project(x, y, z);
  c.save();
  c.translate(p.x, p.y);
  c.rotate(tilt);
  c.fillStyle = '#c99a5b';
  roundRect(c, -4 * p.s, 11 * p.s, 8 * p.s, 16 * p.s, 2 * p.s); c.fill();
  c.fillStyle = color;
  c.beginPath(); c.ellipse(0, 0, 16 * p.s, 15 * p.s, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#2b1a12'; c.lineWidth = Math.max(1.5, p.s); c.stroke();
  c.restore();
}

function drawGame(c, time) {
  // Hall: a brick wall with pennants above a wooden floor
  c.fillStyle = '#3b2330'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#472b39';
  for (let row = 0; row < 12; row++) for (let i = -1; i < 9; i++) c.fillRect(i * 62 + (row % 2) * 31 + 2, row * 22 + 2, 58, 18);
  for (let i = 0; i < 9; i++) {
    c.fillStyle = ['#e76f51', '#f4a261', '#e9c46a', '#2a9d8f'][i % 4];
    c.beginPath(); c.moveTo(i * 56 + 8, 44); c.lineTo(i * 56 + 48, 44); c.lineTo(i * 56 + 28, 76); c.fill();
  }
  c.strokeStyle = '#e9d8a6'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 43); c.lineTo(W, 43); c.stroke();
  const floor = c.createLinearGradient(0, 262, 0, H);
  floor.addColorStop(0, '#8a4f2d'); floor.addColorStop(1, '#b9743f');
  c.fillStyle = floor; c.fillRect(0, 262, W, H - 262);
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1.5;
  for (let i = -8; i <= 8; i++) { c.beginPath(); c.moveTo(W / 2 + i * 26, 262); c.lineTo(W / 2 + i * 130, H); c.stroke(); }

  // Opponent
  const o = project(S.ai.x * 0.8, 6, LEN + 30);
  c.fillStyle = S.level.color;
  roundRect(c, o.x - 26, o.y - 44, 52, 62, 20); c.fill();
  c.fillStyle = '#f2c9a0'; circle(c, o.x, o.y - 60, 18); c.fill();
  c.fillStyle = '#2b1a12'; circle(c, o.x - 6, o.y - 62, 2.5); c.fill(); circle(c, o.x + 6, o.y - 62, 2.5); c.fill();
  c.fillRect(o.x - 18, o.y - 76, 36, 5);

  // Table: legs, top, lines
  for (const [lx, lz] of [[-66, 24], [66, 24], [-66, 250], [66, 250]]) {
    const a = project(lx, -4, lz), d = project(lx, -70, lz);
    c.strokeStyle = '#2b1a12'; c.lineWidth = 7 * a.s / 3; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(d.x, d.y); c.stroke();
  }
  const corner = (x, z) => project(x, 0, z);
  quad(c, [corner(-HALF, 0), corner(HALF, 0), project(HALF, -7, 0), project(-HALF, -7, 0)], '#0b3f46');
  quad(c, [corner(-HALF, 0), corner(HALF, 0), corner(HALF, LEN), corner(-HALF, LEN)], '#12727a');
  for (const [a, b] of [[-HALF, -HALF + 3], [HALF - 3, HALF], [-1, 1]]) quad(c, [corner(a, 0), corner(b, 0), corner(b, LEN), corner(a, LEN)], '#eef4e8');
  quad(c, [corner(-HALF, 0), corner(HALF, 0), corner(HALF, 4), corner(-HALF, 4)], '#eef4e8');
  quad(c, [corner(-HALF, LEN - 4), corner(HALF, LEN - 4), corner(HALF, LEN), corner(-HALF, LEN)], '#eef4e8');

  const b = S.ball;
  const drawBall = () => {
    const shadow = project(b.x, 0, b.z);
    if (Math.abs(b.x) <= HALF && b.z >= 0 && b.z <= LEN) {
      c.fillStyle = 'rgba(0,0,0,.35)';
      c.beginPath(); c.ellipse(shadow.x, shadow.y, 4.5 * shadow.s, 2 * shadow.s, 0, 0, Math.PI * 2); c.fill();
    }
    S.trail.forEach((t, i) => {
      const q = project(t.x, t.y, t.z);
      c.globalAlpha = i / S.trail.length * 0.4;
      c.fillStyle = spinColor(b); circle(c, q.x, q.y, 3 * q.s); c.fill();
    });
    c.globalAlpha = 1;
    const p = project(b.x, b.y, b.z);
    const r = Math.max(4, 4.5 * p.s);
    c.fillStyle = spinColor(b); circle(c, p.x, p.y, r); c.fill();
    c.strokeStyle = '#2b1a12'; c.lineWidth = 1.5; c.stroke();
    if (b.top || b.side) {                                   // a seam that turns shows the spin
      const a = reduceMotion ? 0.7 : time * 12 * (b.top < 0 || b.side < 0 ? -1 : 1);
      c.beginPath(); c.moveTo(p.x - Math.cos(a) * r, p.y - Math.sin(a) * r); c.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); c.stroke();
    }
  };
  if (b.z > NET_Z) drawBall();
  drawBat(c, S.ai.x, b.from === 'me' ? Math.max(14, b.y) : 16, LEN + 8, '#264653', 0.3);

  // Net
  const n0 = project(-HALF - 8, 0, NET_Z), n1 = project(HALF + 8, 0, NET_Z), t0 = project(-HALF - 8, NET_H, NET_Z), t1 = project(HALF + 8, NET_H, NET_Z);
  quad(c, [n0, n1, t1, t0], 'rgba(240,244,232,.22)');
  c.strokeStyle = 'rgba(240,244,232,.4)'; c.lineWidth = 1;
  for (let i = 1; i < 30; i++) { const x = n0.x + (n1.x - n0.x) * i / 30; c.beginPath(); c.moveTo(x, n0.y); c.lineTo(x, t0.y); c.stroke(); }
  c.fillStyle = '#f4f1de'; c.fillRect(t0.x, t0.y - 2, t1.x - t0.x, 4);
  c.fillRect(t0.x - 2, t0.y - 2, 5, n0.y - t0.y + 4); c.fillRect(t1.x - 3, t1.y - 2, 5, n1.y - t1.y + 4);

  if (b.z <= NET_Z) drawBall();
  c.globalAlpha = 0.85;
  drawBat(c, S.pad.x, b.from === 'them' && S.phase === 'fly' ? clamp(b.y, 2, 40) : 12, -8, '#d1495b', -0.3 - S.swing * 2 + S.pad.vx / 900);
  c.globalAlpha = 1;

  // Scoreboard and calls
  c.textAlign = 'center';
  c.fillStyle = '#2b1a12'; roundRect(c, W / 2 - 90, 86, 180, 54, 8); c.fill();
  c.strokeStyle = '#e9c46a'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#f4f1de'; c.font = 'bold 30px ' + INFO.font; c.fillText(S.me + '  :  ' + S.them, W / 2, 124);
  c.font = 'bold 17px ' + INFO.font;
  c.fillText(S.level.name, W / 2, 165);
  if (S.phase === 'point') { c.fillStyle = '#e9c46a'; c.font = 'bold 22px ' + INFO.font; c.fillText(S.call, W / 2, 195); }
  else if (b.from === 'them' && spinName(b)) { c.fillStyle = spinColor(b); c.font = 'bold 20px ' + INFO.font; c.fillText(spinName(b), W / 2, 195); }
  if (S.phase === 'serve' && myServe() && game.state === 'playing') {
    c.fillStyle = '#fff'; c.font = '17px ' + INFO.font; c.fillText('Your serve: tap, click or Space', W / 2, H - 70);
  }
  const me = brush();
  if (game.state === 'playing' && (me.top || me.side)) { c.fillStyle = '#fff'; c.font = 'bold 15px ' + INFO.font; c.fillText('Your brush: ' + spinName(me), W / 2, H - 30); }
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
