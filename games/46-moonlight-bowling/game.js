/* =========================================================
   46 · MOONLIGHT BOWLING: game.js
   Ten-pin bowling on a jetty over a moonlit lake.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 levels → 2 helpers, sound, effects → 3 lane and pins
             → 4 physics and rules → 5 scoring → 6 controls
             → 7 drawing → 8 saving, screens, input, main loop
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'moonlight-bowling', font: '"Trebuchet MS", "Gill Sans", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   1. Levels
     frames: normal ten-pin scoring over that many frames · goals: score for 1, 2 and 3 stars
     racks: spare practice instead: these pins (numbers 1–10), two balls each · goals: racks cleared
     bumpers: no gutters · half: half the width of the lane · breeze: sideways push (px/s²)
     rafts: floating lanterns in the way: [height, speed, how far they swing]
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Light', text: 'Roll the moon into the pins. Bumpers keep it on the jetty.', frames: 2, bumpers: true, goals: [20, 30, 42] },
  { name: 'Still Water', text: 'Hit just beside the front pin for a strike.', frames: 3, bumpers: true, goals: [35, 55, 72] },
  { name: 'Open Water', text: 'No more bumpers: a ball in the water scores nothing.', frames: 3, goals: [32, 50, 70] },
  { name: 'Spare Change', text: 'Four small sets of pins, two balls for each. Clear them!', racks: [[2, 4, 5], [3, 6, 10], [7], [10]], goals: [2, 3, 4] },
  { name: 'Night Breeze', text: 'The wind pushes the ball to the right. Aim or hook against it.', frames: 4, breeze: 130, goals: [45, 68, 95] },
  { name: 'Lantern Raft', text: 'A floating lantern drifts across. Time your throw.', frames: 4, rafts: [[430, 1.3, 95]], goals: [42, 65, 90] },
  { name: 'Split Moon', text: 'Pins standing far apart. Send one sliding into another.', racks: [[2, 7], [3, 10], [5, 6], [4, 7, 8], [6, 9, 10]], goals: [2, 3, 4] },
  { name: 'Narrow Jetty', text: 'A thinner lane. Straight and steady.', frames: 5, half: 120, goals: [58, 85, 118] },
  { name: 'Lantern Parade', text: 'Two rafts and a breeze to the left.', frames: 5, breeze: -120, rafts: [[450, 1.1, 100], [360, -1.7, 80]], goals: [52, 80, 112] },
  { name: 'Full Moon', text: 'A whole game: ten frames. Strikes and spares pay extra.', frames: 10, goals: [110, 160, 210] },
];
const EXTRA = null;
const starRules = (level) => level.goals.map((g) => (level.racks ? `Clear ${g} of ${level.racks.length} sets of pins` : `Score ${g} or more`));

/* ---------------------------------------------------------
   2. Helpers, sound and effects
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
   3. The lane and the pins
   --------------------------------------------------------- */
const CX = W / 2;
const HEAD_Y = 250;              // the front pin
const SPACING = 72;              // between two neighbouring pins
const START_Y = 630;             // the ball waits here
const BALL_R = 22;
const PIN_R = 13;
const BALL_MASS = 7;
const PIN_MASS = 1.5;

/** Where pin number n (1–10) stands: rows of 1, 2, 3 and 4. */
function pinSpot(n) {
  let row = 0, first = 1;
  while (n > first + row) { first += row + 1; row++; }
  return { x: CX + (n - first - row / 2) * SPACING, y: HEAD_Y - row * SPACING * 0.866 };
}

/** Stands up the pins with these numbers, each a hair off its mark (no two racks are quite alike). */
function setRack(numbers) {
  S.pins = numbers.map((n) => {
    const s = pinSpot(n);
    return { n, x: s.x + rand(-1, 1), y: s.y + rand(-1, 1), vx: 0, vy: 0, down: false, angle: 0 };
  });
}

const ALL_PINS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
let S = null;

function setupLevel(level) {
  S = {
    level, time: 0, frame: 0, inFrame: 0, rolls: [], cleared: 0, knocked: 0,
    half: level.half || 140, pins: [], ball: null, mode: 'aim', wait: 0, rollTime: 0,
    stand: CX, aim: 0, hook: 0, meter: 0, charging: false, drag: null,
  };
  setRack(level.racks ? level.racks[0] : ALL_PINS);
  resetBall();
}

function resetBall() {
  S.mode = 'aim';
  S.charging = false;
  S.meter = 0;
  S.drag = null;
  S.ball = { x: S.stand, y: START_Y, vx: 0, vy: 0, spin: 0, live: false, gutter: false, turn: 0 };
}

const rafts = () => (S.level.rafts || []).map(([y, speed, swing]) => ({ x: CX + Math.sin(S.time * speed) * swing, y, r: 17 }));

/* ---------------------------------------------------------
   4. Physics and rules
   --------------------------------------------------------- */
const speedFor = (power) => 500 + 400 * clamp(power, 0, 1);

/** Lets go of the ball. aim: radians (+ is right) · hook: -3…3 · power: 0…1 */
function throwBall(power, aim = S.aim, hook = S.hook) {
  if (S.mode !== 'aim') return;
  const v = speedFor(power);
  const b = S.ball;
  b.x = S.stand;
  b.vx = Math.sin(aim) * v;
  b.vy = -Math.cos(aim) * v;
  b.spin = clamp(hook, -3, 3) * 200;
  b.live = true;
  S.mode = 'rolling';
  S.charging = false;
  S.rollTime = 0;
  sound.noise(0.9, 0.2, 260);
}

/** Two round things bump into each other. Returns how hard (0 if they don't). */
function collide(a, ra, ma, b, rb, mb, bounce) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.001;
  const overlap = ra + rb - d;
  if (overlap <= 0) return 0;
  const nx = dx / d, ny = dy / d, total = ma + mb;
  a.x -= nx * overlap * (mb / total); a.y -= ny * overlap * (mb / total);
  b.x += nx * overlap * (ma / total); b.y += ny * overlap * (ma / total);
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return 0;
  const j = (1 + bounce) * closing / (1 / ma + 1 / mb);
  a.vx -= j / ma * nx; a.vy -= j / ma * ny;
  b.vx += j / mb * nx; b.vy += j / mb * ny;
  return closing;
}

function topple(p, hard) {
  if (p.down) return;
  p.down = true;
  p.angle = Math.atan2(p.vy, p.vx);
  burst(p.x, p.y, '#ffe9b0', 5, 90);
  sound.tone(280 + p.n * 22, 0.09, 'triangle', clamp(hard / 2000, 0.05, 0.2), 140);
}

function moveBall(dt) {
  const b = S.ball, left = CX - S.half, right = CX + S.half;
  if (!b.live) return;
  if (!b.gutter) {
    if (b.y < 480) b.vx += b.spin * dt;                  // the hook bites in the second half
    b.vx += (S.level.breeze || 0) * dt;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.turn += Math.hypot(b.vx, b.vy) * dt / BALL_R;
  if (S.level.bumpers) {
    if (b.x < left + BALL_R) { b.x = left + BALL_R; b.vx = Math.abs(b.vx) * 0.8; sound.tone(160, 0.08, 'sine', 0.2); }
    if (b.x > right - BALL_R) { b.x = right - BALL_R; b.vx = -Math.abs(b.vx) * 0.8; sound.tone(160, 0.08, 'sine', 0.2); }
  } else if (!b.gutter && (b.x < left || b.x > right)) {
    b.gutter = true;
    b.x = b.x < left ? left - 16 : right + 16;
    b.vx = 0;
    floatText('Splash!', clamp(b.x, 60, W - 60), b.y, '#9fd8ff');
    burst(b.x, b.y, '#9fd8ff', 14, 160);
    sound.noise(0.4, 0.3, 1400);
  }
  if (!b.gutter) {
    for (const raft of rafts()) {
      const wall = { x: raft.x, y: raft.y, vx: 0, vy: 0 };
      if (collide(b, BALL_R, 1, wall, raft.r, 1e6, 0.7) > 0) sound.tone(130, 0.15, 'square', 0.15);
    }
  }
  if (b.y < -BALL_R || b.vy > -60) b.live = false;       // into the pit (or stopped by a raft)
}

function movePins(dt) {
  const left = CX - S.half - 26, right = CX + S.half + 26;
  for (const p of S.pins) {
    const v = Math.hypot(p.vx, p.vy);
    if (v === 0) continue;
    const slower = Math.max(0, v - (p.down ? 230 : 500) * dt) / v;
    p.vx *= slower; p.vy *= slower;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.down && v > 40) p.angle += dt * v * 0.02 * (p.vx < 0 ? -1 : 1);
    if (p.x < left) { p.x = left; p.vx = Math.abs(p.vx) * 0.6; }
    if (p.x > right) { p.x = right; p.vx = -Math.abs(p.vx) * 0.6; }
    if (p.y < 14) { p.y = 14; p.vy = Math.abs(p.vy) * 0.35; }
  }
}

function bumpPins() {
  const pins = S.pins, b = S.ball;
  for (let i = 0; i < pins.length; i++) {
    const p = pins[i];
    if (b.live && !b.gutter) {
      const hard = collide(b, BALL_R, BALL_MASS, p, p.down ? PIN_R + 3 : PIN_R, PIN_MASS, 0.75);
      if (hard > 30) topple(p, hard);
    }
    for (let j = i + 1; j < pins.length; j++) {
      const q = pins[j];
      // A falling pin is long, so it reaches further than a standing one
      const hard = collide(p, p.down ? PIN_R + 4 : PIN_R, PIN_MASS, q, q.down ? PIN_R + 4 : PIN_R, PIN_MASS, 0.8);
      if (hard > 30) { topple(p, hard); topple(q, hard); }
    }
  }
}

function updateGame(dt) {
  S.time += dt;
  if (S.mode === 'aim') {
    const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (move) S.stand = clamp(S.stand + move * 130 * dt, CX - S.half + BALL_R, CX + S.half - BALL_R);
    S.ball.x = S.stand;
    if (S.charging) {
      S.meter += dt;
    }
  } else if (S.mode === 'rolling') {
    S.rollTime += dt;
    moveBall(dt);
    movePins(dt);
    bumpPins();
    const still = !S.ball.live && S.pins.every((p) => Math.hypot(p.vx, p.vy) < 4);
    if (still || S.rollTime > 6) finishRoll();
  } else if (S.mode === 'settle' && (S.wait -= dt) <= 0) {
    nextBall();
  }
}

/** Counts the pins that just fell. */
function finishRoll() {
  S.ball.live = false;
  const fallen = S.pins.filter((p) => p.down).length;
  const standing = S.pins.length - fallen;
  const first = S.inFrame === 0 || S.rackFresh;
  S.rolls.push(fallen);
  S.knocked += fallen;
  S.inFrame++;
  S.mode = 'settle';
  S.wait = 1.1;
  let say = fallen ? fallen + (fallen === 1 ? ' pin' : ' pins') : 'Miss';
  if (!standing) {
    say = S.level.racks ? 'Cleared!' : first ? 'Strike!' : 'Spare!';
    burst(CX, HEAD_Y - 60, '#ffd97a', 40, 260, 4);
    [660, 880, 1320].forEach((f, i) => sound.tone(f, 0.18, 'triangle', 0.16, 0, i * 0.09));
  }
  floatText(say, CX, 330, '#fff3c4');
}

/** Takes away the fallen pins, or racks up again. Ends the level after the last ball. */
function nextBall() {
  const level = S.level;
  const standing = S.pins.filter((p) => !p.down);
  const clear = standing.length === 0;
  let newFrame;
  let rerack = false;
  S.rackFresh = false;
  if (level.racks) {
    if (clear) S.cleared++;
    newFrame = clear || S.inFrame >= 2;
  } else if (S.frame < level.frames - 1) {
    newFrame = clear || S.inFrame >= 2;
  } else {
    // Last frame: a strike or spare earns a third ball
    const mine = S.rolls.slice(S.rolls.length - S.inFrame);
    const bonus = mine[0] === 10 || (mine.length > 1 && mine[0] + mine[1] === 10);
    newFrame = S.inFrame >= 3 || (S.inFrame === 2 && !bonus);
    rerack = clear;
  }
  if (newFrame) {
    S.frame++;
    S.inFrame = 0;
    if (S.frame >= (level.racks ? level.racks.length : level.frames)) { finishLevel(); return; }
    setRack(level.racks ? level.racks[S.frame] : ALL_PINS);
  } else if (rerack) {
    setRack(ALL_PINS);
    S.rackFresh = true;
  } else {
    // The pins still standing go back to their marks
    setRack(standing.map((p) => p.n));
  }
  resetBall();
}

function finishLevel() {
  const level = S.level;
  const value = level.racks ? S.cleared : scoreRolls(S.rolls, level.frames);
  const stars = level.goals.filter((g) => value >= g).length;
  const what = level.racks ? `${value} of ${level.racks.length} sets cleared` : `${value} points`;
  S.mode = 'done';
  endLevel({
    stars, score: level.racks ? value * 100 + S.knocked : value,
    title: stars ? 'Level clear!' : 'Not quite!',
    reason: stars ? what : `${what}. You need ${level.goals[0]}.`,
  });
}

/* ---------------------------------------------------------
   5. Scoring, as in real ten-pin bowling: a strike adds the next two balls,
   a spare the next one. The last frame simply counts all its balls.
   --------------------------------------------------------- */
function scoreRolls(rolls, frames) {
  const at = (i) => rolls[i] || 0;
  let total = 0, i = 0;
  for (let f = 0; f < frames - 1; f++) {
    if (at(i) === 10) { total += 10 + at(i + 1) + at(i + 2); i += 1; }
    else {
      const two = at(i) + at(i + 1);
      total += two + (two === 10 ? at(i + 2) : 0);
      i += 2;
    }
  }
  return total + at(i) + at(i + 1) + at(i + 2);
}

/* ---------------------------------------------------------
   6. Controls
   Keys: ← → stand · Q E aim · Z X hook · Space starts the power meter, Space again throws.
   Pointer: drag sideways to stand, flick upwards to throw; a curved flick hooks.
   --------------------------------------------------------- */
/** The meter swings from empty to full and back. */
const meterPower = () => 1 - Math.abs((S.meter / 0.9) % 2 - 1);

function onKey(key) {
  if (S.mode !== 'aim') return false;
  const turn = { q: -1, e: 1 }[key], curl = { z: -1, x: 1 }[key];
  if (turn) S.aim = clamp(Math.round((S.aim + turn * 0.01) * 100) / 100, -0.25, 0.25);
  if (curl) S.hook = clamp(S.hook + curl, -3, 3);
  return !!(turn || curl);
}

function onPress(action) {
  if (action !== 'fire' || S.mode !== 'aim') return;
  if (S.charging) throwBall(meterPower());
  else { S.charging = true; S.meter = 0; sound.tone(440, 0.06, 'triangle', 0.1); }
}

function onPointer(type, x, y) {
  if (S.mode !== 'aim') { S.drag = null; return; }
  const now = performance.now();
  if (type === 'down') {
    S.drag = { path: [{ x, y, t: now }], moving: false, stand: S.stand };
    S.charging = false;
    return;
  }
  const d = S.drag;
  if (!d) return;
  d.path.push({ x, y, t: now });
  const start = d.path[0];
  const dx = x - start.x, up = start.y - y;
  if (type === 'move') {
    // Mostly sideways: you are choosing where to stand
    if (Math.abs(dx) > 8 && up < 30) d.moving = true;
    if (d.moving) S.stand = clamp(d.stand + dx, CX - S.half + BALL_R, CX + S.half - BALL_R);
    return;
  }
  S.drag = null;
  if (d.moving || up < 50) return;
  const flick = readFlick(d.path);
  S.aim = flick.aim;
  S.hook = flick.hook;
  throwBall(flick.power);
}

/** Direction, strength and curve of a flick. */
function readFlick(path) {
  const a = path[0], b = path[path.length - 1];
  const dx = b.x - a.x, up = Math.max(1, a.y - b.y);
  const seconds = Math.max(0.03, (b.t - a.t) / 1000);
  // How far the middle of the stroke bulges from the straight line: a bulge to the left curls right
  let bulge = 0;
  for (const p of path) {
    const t = clamp((a.y - p.y) / up, 0, 1);
    const off = p.x - (a.x + dx * t);
    if (Math.abs(off) > Math.abs(bulge)) bulge = off;
  }
  return {
    aim: clamp(Math.atan2(dx, up) * 0.5, -0.25, 0.25),
    hook: clamp(Math.round(-bulge / 14), -3, 3),
    power: clamp((Math.hypot(dx, up) / seconds - 300) / 1500, 0, 1),
  };
}

const hudValues = () => {
  const level = S.level;
  const total = level.racks ? level.racks.length : level.frames;
  return [
    [level.racks ? 'Set' : 'Frame', Math.min(S.frame + 1, total) + '/' + total],
    ['Ball', S.inFrame + (S.mode === 'aim' ? 1 : 0) || 1],
    [level.racks ? 'Cleared' : 'Score', level.racks ? S.cleared : scoreRolls(S.rolls, level.frames)],
    ['Goal', level.goals[2]],
  ];
};

/* ---------------------------------------------------------
   7. Drawing
   --------------------------------------------------------- */
const STARS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 137.5) % W, y: (i * 89.3) % H, r: 0.6 + (i % 3) * 0.5 }));

function drawPin(c, p) {
  c.save();
  c.translate(p.x, p.y);
  c.fillStyle = 'rgba(0,0,0,.35)';
  circle(c, 4, 4, PIN_R); c.fill();
  if (p.down) {
    c.rotate(p.angle);
    c.globalAlpha = 0.85;
    c.fillStyle = '#e9dcc3';
    roundRect(c, -19, -8, 38, 16, 8); c.fill();
    c.fillStyle = '#d1495b'; c.fillRect(5, -8, 5, 16);
  } else {
    // Seen from above: the round belly, the red collar and the head
    c.fillStyle = '#fff6e3'; circle(c, 0, 0, PIN_R); c.fill();
    c.strokeStyle = '#d1495b'; c.lineWidth = 3; circle(c, 0, -1, 8); c.stroke();
    c.fillStyle = '#fffdf6'; circle(c, -1, -3, 5.5); c.fill();
  }
  c.restore();
  c.globalAlpha = 1;
}

function drawBall(c, b) {
  c.fillStyle = 'rgba(0,0,0,.35)'; circle(c, b.x + 6, b.y + 6, BALL_R); c.fill();
  c.fillStyle = '#f4e7b0'; circle(c, b.x, b.y, BALL_R); c.fill();
  c.save(); c.clip();
  // Craters roll round the moon
  c.fillStyle = '#d2c17e';
  for (const [a, off, r] of [[0, -8, 5], [2.2, 7, 4], [4, -2, 6]]) {
    const roll = a + b.turn;
    if (Math.cos(roll) > -0.2) { circle(c, b.x + off, b.y - Math.sin(roll) * BALL_R * 0.8, r * Math.max(0.3, Math.cos(roll))); c.fill(); }
  }
  c.restore();
}

function drawGame(c, time) {
  const t = reduceMotion ? 0 : time;
  const left = CX - S.half, right = CX + S.half;
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#07142b'); sky.addColorStop(1, '#0e3550');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = '#cfe6ff';
  for (const s of STARS) { c.globalAlpha = 0.25 + 0.2 * Math.sin(t * 1.5 + s.x); circle(c, s.x, s.y, s.r); c.fill(); }
  c.globalAlpha = 0.18; c.strokeStyle = '#8fd3ff'; c.lineWidth = 2;
  for (let y = 40; y < H; y += 46) {
    for (const x of [14, W - 50]) { c.beginPath(); c.moveTo(x + Math.sin(t + y) * 8, y); c.lineTo(x + 36 + Math.sin(t + y) * 8, y); c.stroke(); }
  }
  c.globalAlpha = 1;
  // Gutters of dark water, or rolled reed bumpers
  c.fillStyle = S.level.bumpers ? '#8a6d3b' : '#061b2e';
  c.fillRect(left - 32, 0, 32, H); c.fillRect(right, 0, 32, H);
  // The jetty, plank by plank
  for (let x = left, i = 0; x < right; x += 28, i++) {
    c.fillStyle = i % 2 ? '#9c6b45' : '#a9764d';
    c.fillRect(x, 0, Math.min(28, right - x), H);
    c.fillStyle = 'rgba(0,0,0,.18)';
    c.fillRect(x, (i * 173) % H, Math.min(28, right - x), 2);
  }
  // Moonlight on the wood
  const glow = c.createRadialGradient(CX, 150, 10, CX, 150, 260);
  glow.addColorStop(0, 'rgba(255,240,180,.28)'); glow.addColorStop(1, 'rgba(255,240,180,0)');
  c.fillStyle = glow; c.fillRect(left, 0, right - left, 420);
  c.fillStyle = 'rgba(30,15,5,.45)';
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(CX + i * 45, 440 + Math.abs(i) * 18); c.lineTo(CX + i * 45 - 6, 466 + Math.abs(i) * 18); c.lineTo(CX + i * 45 + 6, 466 + Math.abs(i) * 18); c.fill(); }
  c.fillRect(left, START_Y + 34, right - left, 3);

  if (S.level.breeze) {
    const dir = Math.sign(S.level.breeze);
    c.strokeStyle = 'rgba(220,240,255,.7)'; c.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const x = left + ((i * 61 + (t * 60 * dir) % (S.half * 2) + S.half * 2) % (S.half * 2));
      const y = 300 + i * 42;
      c.beginPath(); c.moveTo(x - 9 * dir, y - 5); c.lineTo(x, y); c.lineTo(x - 9 * dir, y + 5); c.stroke();
    }
  }
  S.pins.filter((p) => p.down).forEach((p) => drawPin(c, p));
  S.pins.filter((p) => !p.down).forEach((p) => drawPin(c, p));
  for (const r of rafts()) {
    c.fillStyle = 'rgba(255,170,80,.25)'; circle(c, r.x, r.y, r.r + 12); c.fill();
    c.fillStyle = '#5a3a22'; roundRect(c, r.x - 20, r.y - 12, 40, 24, 6); c.fill();
    c.fillStyle = '#ff9d4d'; circle(c, r.x, r.y, 10); c.fill();
    c.fillStyle = '#fff1c1'; circle(c, r.x, r.y, 4); c.fill();
  }

  if (S.mode === 'aim') {
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; c.setLineDash([4, 10]);
    c.beginPath(); c.moveTo(S.stand, START_Y - 28);
    c.lineTo(S.stand + Math.tan(S.aim) * 230, START_Y - 258); c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#fff'; c.font = '14px ' + INFO.font; c.textAlign = 'center';
    if (game.state === 'playing') c.fillText(S.charging ? 'Space: let go!' : 'Flick up, or press Space', CX, H - 10);
    // Hook and power
    c.textAlign = 'left'; c.fillText('Hook', 14, H - 58);
    for (let i = -3; i <= 3; i++) {
      c.fillStyle = (i === 0 && S.hook === 0) || (i && Math.sign(i) === Math.sign(S.hook) && Math.abs(i) <= Math.abs(S.hook)) ? '#ffd97a' : '#29506b';
      circle(c, 34 + i * 9, H - 44, 3.5); c.fill();
    }
    if (S.charging) {
      c.fillStyle = '#071a2e'; roundRect(c, W - 34, H - 180, 18, 150, 6); c.fill();
      const h = 146 * meterPower();
      c.fillStyle = '#ffd97a'; c.fillRect(W - 32, H - 32 - h, 14, h);
    }
  }
  if (S.ball.y > -BALL_R && (S.mode === 'aim' || S.mode === 'rolling')) drawBall(c, S.ball);
}

/* ---------------------------------------------------------
   8. Saving, screens, input and the main loop
   --------------------------------------------------------- */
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
