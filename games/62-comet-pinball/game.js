/* =========================================================
   62 · COMET PINBALL: game.js
   Ten pinball tables in deep space: flip the comet, light every
   beacon. Plain JavaScript and canvas, no libraries.

   Sections: tables → helpers and sound → building the table
             → ball, flippers and plunger → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'comet-pinball', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Tables.
   bumpers [x, y, radius] · targets [x, y, hits needed] (solid, drop when lit)
   stars [x, y] (roll over them) · movers [x, y, reach, speed] (flying comets)
   walls [x1, y1, x2, y2] · hole [x, y] (black hole) · outlanes: side drains
   g: gravity · par: score for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Launch Pad', text: 'Hold Space to pull the plunger. Roll over the three beacons to light them.', g: 760, par: 4200,
    bumpers: [[150, 250, 24], [294, 250, 24]], stars: [[120, 150], [222, 130], [324, 150]] },
  { name: 'Bumper Nebula', text: 'Bumpers kick hard. Let them throw the comet at the beacons.', g: 780, par: 5000,
    bumpers: [[222, 190, 26], [150, 280, 24], [294, 280, 24]], stars: [[130, 160], [314, 160], [222, 290], [222, 110]] },
  { name: 'Drop Zone', text: 'Solid targets drop when you hit them. Knock down the whole row.', g: 800, par: 6300,
    bumpers: [[92, 200, 20], [352, 200, 20]], targets: [[142, 260, 1], [195, 240, 1], [249, 240, 1], [302, 260, 1]], stars: [[222, 130]] },
  { name: 'Twin Rails', text: 'Two rails split the sky. Aim through the middle.', g: 820, par: 6000,
    bumpers: [[222, 160, 24]], walls: [[70, 300, 150, 345], [374, 300, 294, 345]], targets: [[180, 270, 1], [264, 270, 1]], stars: [[80, 230], [364, 230], [222, 90]] },
  { name: 'Black Hole', text: 'The black hole swallows the comet, pays a bonus and spits it out again.', g: 830, par: 6800,
    bumpers: [[130, 280, 22], [314, 280, 22]], hole: [222, 200], targets: [[100, 190, 1], [344, 190, 1]], stars: [[150, 120], [294, 120], [222, 340]] },
  { name: 'Open Lanes', text: 'The side lanes are open now. A comet that slips in there is gone.', g: 830, par: 5800, outlanes: true,
    bumpers: [[170, 220, 24], [274, 220, 24]], targets: [[90, 300, 1], [354, 300, 1], [222, 320, 1]], stars: [[140, 130], [304, 130]] },
  { name: 'Comet Chase', text: 'Two comets fly to and fro. Catch both of them.', g: 840, par: 6900,
    bumpers: [[100, 210, 22], [344, 210, 22]], movers: [[222, 180, 90, 1.1], [222, 300, 120, 0.8]], stars: [[140, 120], [222, 105], [304, 120]] },
  { name: 'Low Moon', text: 'Weak gravity, long floating shots. These targets need two hits.', g: 560, par: 6500,
    bumpers: [[222, 250, 30]], targets: [[120, 210, 2], [324, 210, 2], [222, 150, 2]], stars: [[80, 320], [364, 320]] },
  { name: 'Meteor Belt', text: 'A crowded sky with open side lanes. Keep your flippers ready.', g: 860, par: 6600, outlanes: true,
    bumpers: [[132, 180, 19], [222, 230, 19], [312, 180, 19], [132, 300, 19], [312, 300, 19]], targets: [[222, 130, 2], [222, 330, 1]], stars: [[72, 240], [372, 240], [222, 88]] },
  { name: 'Grand Comet', text: 'Everything at once: rails, black hole, flying comet and open lanes.', g: 870, par: 9000, outlanes: true,
    bumpers: [[104, 180, 21], [340, 180, 21]], hole: [222, 215], movers: [[222, 130, 80, 1]], targets: [[130, 280, 2], [314, 280, 2]], stars: [[150, 90], [294, 90], [222, 340]], walls: [[55, 340, 105, 372], [389, 340, 339, 372]] },
];
const EXTRA = null;
const starRules = (level) => ['Light every beacon and target', 'Lose no more than one comet', `Score ${level.par} or more`];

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
   Building the table
   --------------------------------------------------------- */
const R = 9;                 // radius of the comet (the ball)
const WALL = 4;              // half thickness of a rail
const FLIP = { len: 74, rest: 0.5, up: -0.52, speed: 17, rad: 7, y: 622, lx: 122, rx: 322 };
const LANE_X = 424;          // the wall of the plunger lane
const LANE_Y = 662;          // where the comet waits
const SUB = 4;               // collision checks per time step
const MAX_SPEED = 1500;
const SAVE_TIME = 10;        // seconds after a launch in which a drained comet comes back
let S = null;

/** The fixed rails of a table. kick: a slingshot that throws the comet away. */
function buildWalls(level) {
  const walls = [];
  const add = (x1, y1, x2, y2, extra) => walls.push({ x1, y1, x2, y2, ...extra });
  // The round top, in short straight pieces
  for (let i = 0; i < 24; i++) {
    const a = Math.PI + i * Math.PI / 24;
    const b = a + Math.PI / 24;
    add(240 + 220 * Math.cos(a), 240 + 220 * Math.sin(a), 240 + 220 * Math.cos(b), 240 + 220 * Math.sin(b));
  }
  add(20, 240, 20, H + 40);
  add(460, 240, 460, LANE_Y + 14);
  add(LANE_X, 205, LANE_X, H + 40);
  add(LANE_X, LANE_Y + R + WALL, 460, LANE_Y + R + WALL);
  add(LANE_X, 205, 461, 172, { oneWay: true });          // lets the comet out of the lane, never back in
  for (const s of [1, -1]) {
    const m = (x) => (s > 0 ? x : 444 - x);              // the right side mirrors the left one
    if (level.outlanes) {
      add(m(52), 470, m(52), 566);
      add(m(52), 566, m(FLIP.lx), FLIP.y);
      add(m(94), 488, m(104), 560, { kick: true });
      add(m(94), 488, m(86), 548);
      add(m(86), 548, m(104), 560);
    } else {
      add(m(20), 540, m(FLIP.lx), FLIP.y);
      add(m(66), 470, m(104), 566, { kick: true });
      add(m(66), 470, m(66), 530);
      add(m(66), 530, m(104), 566);
    }
  }
  for (const w of level.walls || []) add(...w);
  return walls;
}

function setupLevel(level) {
  S = {
    level, walls: buildWalls(level), ball: null, lives: 3, lost: 0, score: 0, time: 0, combo: 0,
    bumpers: (level.bumpers || []).map(([x, y, r]) => ({ x, y, r, flash: 0 })),
    goals: [
      ...(level.stars || []).map(([x, y]) => ({ kind: 'star', x, y, r: 13, hp: 1, flash: 0 })),
      ...(level.targets || []).map(([x, y, hp]) => ({ kind: 'target', x, y, r: 13, hp, flash: 0 })),
      ...(level.movers || []).map(([x, y, reach, speed]) => ({ kind: 'mover', x, y, home: x, reach, speed, r: 14, hp: 1, flash: 0 })),
    ],
    flippers: [-1, 1].map((side) => ({ side, x: side < 0 ? FLIP.lx : FLIP.rx, y: FLIP.y, a: FLIP.rest, w: 0 })),
    fingers: {}, charge: 0, charging: false, save: 0, hole: level.hole ? { x: level.hole[0], y: level.hole[1], wait: 0 } : null,
    tilted: false, shakes: [], still: 0,
  };
  newBall();
}

function newBall() {
  S.ball = { x: (LANE_X + 460) / 2, y: LANE_Y, vx: 0, vy: 0, held: 0, trail: [] };
  S.charge = 0;
  S.charging = false;
  S.tilted = false;
  S.shakes = [];
  S.combo = 0;
}

const left = () => S.goals.filter((g) => g.hp > 0).length;
const inLane = () => S.ball.x > LANE_X && S.ball.y > LANE_Y - 6 && Math.abs(S.ball.vy) < 40;

/* ---------------------------------------------------------
   Ball, flippers and plunger
   --------------------------------------------------------- */
/** power 0…1: how far the plunger was pulled. */
function launch(power) {
  if (!inLane()) return false;
  S.ball.vy = -(940 + 480 * clamp(power, 0, 1));
  S.charge = 0;
  S.charging = false;
  if (S.save <= 0) S.save = SAVE_TIME;
  sound.noise(0.18, 0.25, 1800);
  sound.tone(180, 0.2, 'sawtooth', 0.12, 520);
  return true;
}

const pulling = () => keys.fire || keys.down || Object.values(S.fingers).includes('plunger');
const flipping = (side) => !S.tilted && ((side < 0 ? keys.left : keys.right) || Object.values(S.fingers).includes(side < 0 ? 'left' : 'right'));

function moveFlippers(dt) {
  for (const f of S.flippers) {
    const goal = flipping(f.side) ? FLIP.up : FLIP.rest;
    const step = clamp(goal - f.a, -FLIP.speed * dt, FLIP.speed * dt);
    f.a += step;
    f.w = step / dt;
  }
}

const flipperTip = (f) => ({ x: f.x - f.side * FLIP.len * Math.cos(f.a), y: f.y + FLIP.len * Math.sin(f.a) });

/**
 * Pushes the comet out of a rail or flipper and bounces it.
 * The nearest point of the line decides. moving(x, y) gives the speed of that point.
 * Returns how hard the hit was (0 = no hit).
 */
function hitLine(b, x1, y1, x2, y2, rad, bounce, moving) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = clamp(((b.x - x1) * dx + (b.y - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  const px = x1 + dx * t;
  const py = y1 + dy * t;
  let nx = b.x - px;
  let ny = b.y - py;
  const d = Math.hypot(nx, ny);
  if (d >= R + rad || d === 0) return 0;
  nx /= d; ny /= d;
  b.x = px + nx * (R + rad);
  b.y = py + ny * (R + rad);
  const v = moving ? moving(px, py) : { x: 0, y: 0 };
  const into = (b.vx - v.x) * nx + (b.vy - v.y) * ny;
  if (into >= 0) return 0;
  const e = into < -90 ? bounce : 0;          // a slow comet rolls instead of bouncing
  b.vx -= (1 + e) * into * nx;
  b.vy -= (1 + e) * into * ny;
  return -into;
}

/** Bounce off a round thing. Returns true on a touch. */
function hitCircle(b, x, y, r, bounce, kick = 0) {
  let nx = b.x - x;
  let ny = b.y - y;
  const d = Math.hypot(nx, ny);
  if (d >= R + r) return false;
  if (d === 0) { nx = 0; ny = -1; } else { nx /= d; ny /= d; }
  b.x = x + nx * (R + r);
  b.y = y + ny * (R + r);
  const into = b.vx * nx + b.vy * ny;
  if (into < 0) { b.vx -= (1 + bounce) * into * nx; b.vy -= (1 + bounce) * into * ny; }
  if (kick) {
    const out = b.vx * nx + b.vy * ny;
    if (out < kick) { b.vx += (kick - out) * nx; b.vy += (kick - out) * ny; }
  }
  return true;
}

function points(n, x, y, color) {
  S.score += n;
  if (n >= 100) floatText('+' + n, x, y - 14, color);
}

function hitGoal(g) {
  g.hp--;
  g.flash = 1;
  if (g.hp > 0) { points(200, g.x, g.y, '#ffd8a8'); sound.tone(330, 0.08, 'square', 0.1); return; }
  S.combo++;
  points((g.kind === 'star' ? 300 : g.kind === 'mover' ? 800 : 500) + 100 * (S.combo - 1), g.x, g.y, '#7ef9ff');
  burst(g.x, g.y, g.kind === 'star' ? '#7ef9ff' : '#ff9f45', 18, 190, 4);
  sound.tone(523 * 2 ** (Math.min(S.combo, 10) / 12), 0.18, 'triangle', 0.22, 1400);
  if (!left()) {
    S.score += 1000 * S.lives;
    endLevel({ stars: starsFor(S.lost, S.score, S.level.par), score: S.score, title: 'Sky lit!', reason: `Every beacon is shining after ${formatTime(S.time)}` });
  }
}

const starsFor = (lost, score, par) => 1 + (lost <= 1 ? 1 : 0) + (score >= par ? 1 : 0);

function moveBall(dt) {
  const b = S.ball;
  const h = dt / SUB;
  for (let step = 0; step < SUB && game.state === 'playing'; step++) {
    b.vy += S.level.g * h;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > MAX_SPEED) { b.vx *= MAX_SPEED / speed; b.vy *= MAX_SPEED / speed; }
    b.x += b.vx * h;
    b.y += b.vy * h;

    for (const w of S.walls) {
      if (w.oneWay) {
        // Solid only for a comet that is above the gate and coming down onto it
        const nx = w.y2 - w.y1;
        const ny = w.x1 - w.x2;
        if ((b.x - w.x1) * nx + (b.y - w.y1) * ny < 0 || b.vx * nx + b.vy * ny > 0) continue;
      }
      const hard = hitLine(b, w.x1, w.y1, w.x2, w.y2, WALL, w.kick ? 0.5 : 0.42);
      if (hard > 200 && !w.kick) sound.tone(160, 0.04, 'triangle', Math.min(0.12, hard / 6000));
      if (w.kick && hard > 120) {
        const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
        let nx = (w.y2 - w.y1) / len;
        let ny = -(w.x2 - w.x1) / len;
        if ((b.x - w.x1) * nx + (b.y - w.y1) * ny < 0) { nx = -nx; ny = -ny; }
        b.vx += nx * 300; b.vy += ny * 300;
        w.flash = 1;
        points(20, b.x, b.y, '#fff');
        sound.tone(240, 0.08, 'square', 0.1, 480);
      }
    }

    for (const f of S.flippers) {
      const tip = flipperTip(f);
      const turn = -f.side * f.w;                 // the right flipper turns the other way round
      hitLine(b, f.x, f.y, tip.x, tip.y, FLIP.rad, 0.25, (px, py) => ({ x: -turn * (py - f.y), y: turn * (px - f.x) }));
    }

    for (const m of S.bumpers) {
      if (!hitCircle(b, m.x, m.y, m.r, 0.6, 470)) continue;
      m.flash = 1;
      points(100, m.x, m.y - m.r, '#ffd166');
      burst(b.x, b.y, '#ffd166', 6, 140, 3);
      sound.tone(620, 0.09, 'square', 0.13, 310);
    }

    for (const g of S.goals) {
      if (g.hp <= 0) continue;
      if (g.kind === 'star') { if (Math.hypot(b.x - g.x, b.y - g.y) < R + g.r) hitGoal(g); }
      else if (hitCircle(b, g.x, g.y, g.r, 0.7, 260) && g.flash < 0.3) hitGoal(g);
    }

    const hole = S.hole;
    if (hole && hole.wait <= 0 && Math.hypot(b.x - hole.x, b.y - hole.y) < 16) {
      b.held = 0.9;
      b.x = hole.x; b.y = hole.y; b.vx = b.vy = 0;
      points(1000, hole.x, hole.y, '#c8a2ff');
      sound.tone(700, 0.6, 'sine', 0.2, 80);
      return;
    }
  }
}

function updateGame(dt) {
  S.time += dt;
  S.save = Math.max(0, S.save - dt);
  for (const m of S.bumpers) m.flash = Math.max(0, m.flash - dt * 5);
  for (const g of S.goals) {
    g.flash = Math.max(0, g.flash - dt * 2.5);
    if (g.kind === 'mover') g.x = g.home + Math.sin(S.time * g.speed) * g.reach;
  }
  for (const w of S.walls) if (w.flash > 0) w.flash -= dt * 5;
  moveFlippers(dt);

  const b = S.ball;
  if (S.hole && b.held <= 0) S.hole.wait = Math.max(0, S.hole.wait - dt);
  if (b.held > 0) {
    b.held -= dt;
    if (b.held <= 0) {
      const a = Math.PI / 2 + rand(-1.1, 1.1);          // out, somewhere downwards
      b.vx = Math.cos(a) * 420; b.vy = Math.sin(a) * 420;
      S.hole.wait = 1.5;
      sound.tone(200, 0.2, 'square', 0.14, 600);
    }
    return;
  }

  if (inLane()) {
    if (pulling()) { S.charging = true; S.charge = Math.min(1, S.charge + dt * 1.1); }
    else if (S.charging) launch(S.charge);
  }
  moveBall(dt);
  if (game.state !== 'playing') return;
  b.trail.push([b.x, b.y]);
  if (b.trail.length > 14) b.trail.shift();

  // A comet that lies still somewhere (not held on a flipper) gets a little push
  const slow = Math.hypot(b.vx, b.vy) < 25 && !inLane() && !flipping(-1) && !flipping(1);
  S.still = slow ? S.still + dt : 0;
  if (S.still > 1.5) { S.still = 0; b.vx += rand(-160, 160); b.vy -= 220; }

  if (b.y > H + 30) drain();
}

function drain() {
  if (S.save > 0 && !S.tilted) {
    floatText('Comet saved!', 222, 520, '#7ef9ff');
    S.save = 0;
    newBall();
    sound.tone(440, 0.25, 'sine', 0.2, 880);
    return;
  }
  S.lives--;
  S.lost++;
  S.save = 0;
  sound.tone(300, 0.45, 'triangle', 0.25, 80);
  if (S.lives <= 0) endLevel({ stars: 0, score: S.score, title: 'Out of comets', reason: `${left()} lights were still dark` });
  else newBall();
}

/** A shake of the table. Three in a few seconds and it "tilts": no flippers until the comet is lost. */
function nudge() {
  if (S.tilted || inLane() || S.ball.held > 0) return;
  S.shakes = S.shakes.filter((t) => S.time - t < 4);
  S.shakes.push(S.time);
  if (S.shakes.length >= 3) { S.tilted = true; S.save = 0; floatText('TILT!', 222, 420, '#ff5d73'); sound.tone(90, 0.6, 'sawtooth', 0.2); return; }
  S.ball.vx += rand(-120, 120);
  S.ball.vy -= 130;
  sound.noise(0.12, 0.2, 400);
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  if (action === 'up') nudge();
  else if (action === 'left' || action === 'right') sound.tone(120, 0.05, 'square', 0.08);
}
function onPointer(type, x, y, kind, id = 1) {
  if (type === 'down') {
    S.fingers[id] = inLane() ? 'plunger' : x < 222 ? 'left' : 'right';
    if (S.fingers[id] !== 'plunger') sound.tone(120, 0.05, 'square', 0.08);
  } else if (type === 'up') delete S.fingers[id];
}

const hudValues = () => [['Lights', left()], ['Score', S.score], ['Goal', S.level.par], ['Comets', S.lives]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const SKY = Array.from({ length: 90 }, (_, i) => [(i * 137.5) % 440 + 20, (i * 311.7) % 660 + 20, (i % 3) * 0.6 + 0.6]);

function drawGoal(c, g, time) {
  const lit = g.hp <= 0;
  if (g.kind === 'star') {
    c.save();
    c.translate(g.x, g.y);
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? 6 : 14;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = lit ? '#7ef9ff' : '#1d2a63';
    c.strokeStyle = '#7ef9ff'; c.lineWidth = 2;
    c.fill(); c.stroke();
    c.restore();
  } else if (lit) {
    c.strokeStyle = 'rgba(255,159,69,.45)'; c.lineWidth = 2; circle(c, g.x, g.y, g.r); c.stroke();
  } else {
    if (g.kind === 'mover') {
      const dir = Math.cos(time * g.speed) >= 0 ? -1 : 1;
      c.fillStyle = 'rgba(255,159,69,.3)';
      c.beginPath(); c.moveTo(g.x, g.y - g.r); c.lineTo(g.x + dir * 42, g.y); c.lineTo(g.x, g.y + g.r); c.fill();
    }
    c.fillStyle = g.flash > 0 ? '#fff' : g.hp > 1 ? '#ff5d73' : '#ff9f45';
    circle(c, g.x, g.y, g.r); c.fill();
    c.strokeStyle = '#fff3d1'; c.lineWidth = 2.5; circle(c, g.x, g.y, g.r - 5); c.stroke();
    if (g.hp > 1) { c.fillStyle = '#fff'; c.font = 'bold 12px ' + INFO.font; c.textAlign = 'center'; c.fillText('2', g.x, g.y + 4); }
  }
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0b1240'); sky.addColorStop(0.6, '#171041'); sky.addColorStop(1, '#080a1f');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#cfe6ff';
  SKY.forEach(([x, y, r], i) => {
    c.globalAlpha = reduceMotion ? 0.6 : 0.45 + 0.35 * Math.sin(time * 2 + i);
    c.fillRect(x, y, r * 1.5, r * 1.5);
  });
  c.globalAlpha = 0.12;
  c.fillStyle = '#c8a2ff'; circle(c, 222, 300, 150); c.fill();
  c.fillStyle = '#0b1240'; c.globalAlpha = 1; circle(c, 250, 280, 134); c.globalAlpha = 0.5; c.fill();
  c.globalAlpha = 1;

  const level = S.level;
  c.lineCap = 'round';
  c.fillStyle = '#4a1f55';
  S.walls.forEach((w, i) => {
    if (!w.kick) return;
    const back = S.walls[i + 1];                          // the slingshot is a filled triangle
    c.beginPath(); c.moveTo(w.x1, w.y1); c.lineTo(back.x2, back.y2); c.lineTo(w.x2, w.y2); c.fill();
  });
  for (const w of S.walls) {
    c.strokeStyle = w.kick ? (w.flash > 0 ? '#fff' : '#ff5d73') : w.oneWay ? 'rgba(126,249,255,.45)' : '#6f7bf7';
    c.lineWidth = w.oneWay ? 3 : WALL * 2;
    c.beginPath(); c.moveTo(w.x1, w.y1); c.lineTo(w.x2, w.y2); c.stroke();
  }
  if (level.outlanes) {
    c.fillStyle = '#ff5d73'; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'center';
    c.fillText('✕', 36, 610); c.fillText('✕', 408, 610);
  }

  if (S.hole) {
    const { x, y } = S.hole;
    c.fillStyle = '#000'; circle(c, x, y, 18); c.fill();
    c.strokeStyle = '#c8a2ff'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = (reduceMotion ? 0 : time * 3) + i * 2.1;
      c.beginPath(); c.arc(x, y, 14 + i * 4, a, a + 2); c.stroke();
    }
  }
  for (const m of S.bumpers) {
    c.fillStyle = m.flash > 0 ? '#fff6d5' : '#3a2a7a';
    circle(c, m.x, m.y, m.r + m.flash * 3); c.fill();
    c.strokeStyle = '#ffd166'; c.lineWidth = 3.5; c.stroke();
    c.fillStyle = '#ffd166'; circle(c, m.x, m.y, m.r * 0.38); c.fill();
    c.strokeStyle = 'rgba(255,209,102,.4)'; c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(m.x, m.y, m.r * 0.85, m.r * 0.34, -0.5, 0, Math.PI * 2); c.stroke();
  }
  for (const g of S.goals) drawGoal(c, g, time);

  for (const f of S.flippers) {
    const tip = flipperTip(f);
    c.strokeStyle = S.tilted ? '#666' : '#7ef9ff';
    c.lineWidth = FLIP.rad * 2;
    c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(tip.x, tip.y); c.stroke();
    c.fillStyle = '#12184a'; circle(c, f.x, f.y, 3.5); c.fill();
  }

  // Plunger spring
  const top = LANE_Y + R + WALL + 3 + S.charge * 14;
  c.strokeStyle = '#9aa4ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(430, top);
  for (let i = 1; i <= 6; i++) c.lineTo(i % 2 ? 454 : 430, top + i * (H - 2 - top) / 6);
  c.stroke();
  if (S.charge > 0) { c.fillStyle = '#ff9f45'; c.fillRect(466, 650 - S.charge * 160, 8, S.charge * 160); }

  const b = S.ball;
  b.trail.forEach(([x, y], i) => {
    c.globalAlpha = (i / b.trail.length) * 0.4;
    c.fillStyle = '#ff9f45'; circle(c, x, y, R * (i / b.trail.length)); c.fill();
  });
  c.globalAlpha = 1;
  const glow = c.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, R);
  glow.addColorStop(0, '#fff'); glow.addColorStop(1, '#ffb25c');
  c.fillStyle = glow; circle(c, b.x, b.y, b.held > 0 ? R * clamp(b.held, 0.2, 1) : R); c.fill();

  c.textAlign = 'center';
  c.font = '15px ' + INFO.font;
  if (game.state === 'playing' && inLane()) { c.fillStyle = '#f0f4ff'; c.fillText('Hold Space or a finger, then let go', 222, 450); }
  if (S.save > 0 && !inLane()) { c.fillStyle = 'rgba(126,249,255,.8)'; c.fillText('● comet saver', 222, 680); }
  if (S.tilted) { c.fillStyle = '#ff5d73'; c.font = 'bold 30px ' + INFO.font; c.fillText('TILT', 222, 440); }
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
  ArrowLeft: 'left', a: 'left', z: 'left', ArrowRight: 'right', d: 'right', '/': 'right',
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.pointerId);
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
