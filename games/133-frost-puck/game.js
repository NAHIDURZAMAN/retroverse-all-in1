/* =========================================================
   133 · FROST PUCK: game.js
   Air hockey on a frozen pond table, against the computer or a friend.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the table → computer player
             → puck physics and goals → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 760;
const INFO = { id: 'frost-puck', font: '"Segoe UI", "Noto Sans", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Levels
   goals: goals to win · mine / theirs: width of your goal and of the rival's goal
   speed: of the rival's mallet · err: how badly it aims (pixels) · hit: how hard it swings (0…1)
   drag: how fast the puck slows · bumpers: [x, y, radius, sideways swing]
   against / par: star limits (goals let in, seconds)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Frost', text: 'Move your mallet and knock the puck into the far goal.', rival: 'Pip the Puffin', goals: 3, mine: 150, theirs: 220, speed: 210, err: 70, hit: 0.3, drag: 0.25, bumpers: [], against: 1, par: 60 },
  { name: 'Snow Day', text: 'Bank shots off the side boards are hard to stop.', rival: 'Pip the Puffin', goals: 4, mine: 160, theirs: 200, speed: 270, err: 60, hit: 0.4, drag: 0.3, bumpers: [], against: 1, par: 75 },
  { name: 'Slush', text: 'Soft ice slows the puck. Hit it with a firm swing.', rival: 'Moss the Hare', goals: 4, mine: 170, theirs: 190, speed: 340, err: 48, hit: 0.5, drag: 0.6, bumpers: [], against: 2, par: 90 },
  { name: 'The Snowman', text: 'A snowman sits in the middle. Shoot around it.', rival: 'Moss the Hare', goals: 4, mine: 170, theirs: 190, speed: 390, err: 42, hit: 0.55, drag: 0.32, bumpers: [[240, 380, 30, 0]], against: 2, par: 100 },
  { name: 'Black Ice', text: 'Very slick ice: the puck hardly slows down.', rival: 'Juniper the Fox', goals: 5, mine: 170, theirs: 180, speed: 450, err: 36, hit: 0.65, drag: 0.18, bumpers: [], against: 2, par: 150 },
  { name: 'Twin Drifts', text: 'Two snow mounds guard the middle lines.', rival: 'Juniper the Fox', goals: 5, mine: 180, theirs: 180, speed: 500, err: 32, hit: 0.7, drag: 0.35, bumpers: [[105, 380, 26, 0], [375, 380, 26, 0]], against: 2, par: 130 },
  { name: 'Sliding Stone', text: 'A curling stone glides across the middle. Time your shot.', rival: 'Bram the Badger', goals: 5, mine: 180, theirs: 170, speed: 560, err: 28, hit: 0.75, drag: 0.32, bumpers: [[240, 380, 28, 160]], against: 3, par: 150 },
  { name: 'Wide Gate', text: 'Your goal is wider than the rival’s. Defend it well.', rival: 'Bram the Badger', goals: 5, mine: 210, theirs: 160, speed: 620, err: 24, hit: 0.8, drag: 0.32, bumpers: [], against: 3, par: 240 },
  { name: 'Blizzard', text: 'A fast rival, slick ice and two sliding stones.', rival: 'Sable the Lynx', goals: 5, mine: 180, theirs: 170, speed: 700, err: 20, hit: 0.9, drag: 0.25, bumpers: [[140, 320, 22, 90], [340, 440, 22, -90]], against: 3, par: 210 },
  { name: 'Frost Crown', text: 'The champion of the pond. Six goals takes the crown.', rival: 'Old Winter', goals: 6, mine: 180, theirs: 170, speed: 800, err: 16, hit: 1, guard: 0.4, drag: 0.3, bumpers: [], against: 3, par: 270 },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', text: '', rival: 'Red', two: true, goals: 7, mine: 180, theirs: 180, speed: 0, err: 0, hit: 0, drag: 0.32, bumpers: [], against: 0, par: 0 } };
const starRules = (l) => [`Score ${l.goals} goals before ${l.rival} does`, `Let in no more than ${l.against}`, `Win within ${formatTime(l.par)}`];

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
   The table. Side 0 is the bottom (you), side 1 the top.
   --------------------------------------------------------- */
const EDGE = 16;                    // thickness of the boards
const PR = 17;                      // puck radius
const MR = 33;                      // mallet radius
const TOP_SPEED = 1300;             // fastest puck
const CLOCK = 8;                    // seconds one side may hold the puck
let S = null;

const goalWidth = (side) => (side === 0 ? S.level.mine : S.level.theirs);
const newMallet = (side) => ({ side, x: W / 2, y: side === 0 ? H - 100 : 100, vx: 0, vy: 0, tx: null, ty: null });

function setupLevel(level) {
  S = {
    level, score: [0, 0], time: 0, mallets: [newMallet(0), newMallet(1)], puck: null, wait: 0, clock: CLOCK, held: new Set(),
    fingers: new Map(), mind: {}, robot: null, message: '', flash: 0,
    bumpers: level.bumpers.map(([x, y, r, swing]) => ({ x, y, r, swing, home: x, vx: 0 })),
  };
  serve(0);
  S.message = level.two ? 'First to ' + level.goals : 'You against ' + level.rival;
}

/** Puts the puck in the half of the side that may play it. */
function serve(side) {
  S.puck = { x: W / 2, y: side === 0 ? H / 2 + 130 : H / 2 - 130, vx: 0, vy: 0 };
  S.wait = 0.9;
  S.clock = CLOCK;
  S.owner = side;
}

/* ---------------------------------------------------------
   Computer player. It thinks as if its own goal were at the top;
   flip() turns the table round for the bottom side.
   mind: { speed, err, hit, lag, guard } — lag: seconds before it sees where a shot is going
   --------------------------------------------------------- */
function think(side, mind, memo, dt) {
  const flip = (y) => (side === 1 ? y : H - y);
  const me = S.mallets[side], p = S.puck;
  const mx = me.x, my = flip(me.y), px = p.x, py = flip(p.y);
  const pvy = side === 1 ? p.vy : -p.vy;
  memo.t = (memo.t || 0) - dt;
  if (memo.t <= 0) {
    memo.t = 0.6;
    memo.off = rand(-mind.err, mind.err);
    memo.aim = rand(-goalWidth(1 - side) / 2, goalWidth(1 - side) / 2);
    if (random() < 0.45) memo.aim += pick([-1, 1]) * (W - 2 * EDGE - 2 * PR);     // a bank shot: aim at the goal's mirror image
  }
  // Like a person, it needs a moment to see where a shot is going
  memo.look = (memo.look || 0) - dt;
  if (memo.look <= 0 || !memo.seen) { memo.look = mind.lag === undefined ? 0.16 + mind.err * 0.004 : mind.lag; memo.seen = { x: p.x, y: py, vx: p.vx, vy: pvy }; }
  let tx, ty;
  if (py < H / 2 + 6 && pvy > -420) {
    if (my < py - 8) {
      // Line up behind the puck, then swing through it towards the far goal
      const ax = W / 2 + memo.aim + memo.off - px, ay = H - py, len = Math.hypot(ax, ay);
      const back = MR + PR + 12;
      const bx = px - ax / len * back, by = py - ay / len * back;
      if (Math.hypot(mx - bx, my - by) < 26) memo.swing = 0.22;
      memo.swing = (memo.swing || 0) - dt;
      if (memo.swing > 0) { tx = px + ax / len * 70; ty = py + ay / len * 70; }
      else { tx = bx; ty = Math.max(MR + EDGE, by); }
      // Against the end board there is no room behind the puck: come from the side
      if (py < MR + EDGE + PR + 8) { tx = px; ty = py; }
    } else {
      // The puck is behind the mallet: go round it, so it is not knocked into the own goal
      tx = px + (px > W / 2 ? -1 : 1) * 80;
      ty = py - 70;
    }
  } else {
    // Defend: wait in front of the goal, where the puck will arrive
    const old = memo.seen;
    let x = old.x;
    if (old.vy < -60) {
      const span = W - 2 * (EDGE + PR);
      x = old.x + old.vx * ((old.y - 110) / -old.vy) - EDGE - PR;
      x = ((x % (2 * span)) + 2 * span) % (2 * span);
      x = (x > span ? 2 * span - x : x) + EDGE + PR;
    }
    tx = W / 2 + (x - W / 2) * 0.75 + memo.off;
    ty = 95;
  }
  // Swinging is as hard as the level says; guarding is calmer than full speed
  const effort = memo.swing > 0 ? 0.5 + 0.5 * mind.hit : mind.guard || 0.5;
  return { x: tx, y: flip(ty), speed: mind.speed * effort };
}

/* ---------------------------------------------------------
   Puck physics and goals
   --------------------------------------------------------- */
function moveMallet(m, goal, speed, dt) {
  const ox = m.x, oy = m.y;
  if (goal) {
    const dx = goal.x - m.x, dy = goal.y - m.y, d = Math.hypot(dx, dy), step = speed * dt;
    if (d <= step) { m.x = goal.x; m.y = goal.y; }
    else { m.x += dx / d * step; m.y += dy / d * step; }
  }
  m.x = clamp(m.x, EDGE + MR, W - EDGE - MR);
  m.y = m.side === 0 ? clamp(m.y, H / 2 + MR, H - EDGE - MR) : clamp(m.y, EDGE + MR, H / 2 - MR);
  m.vx = (m.x - ox) / dt;
  m.vy = (m.y - oy) / dt;
}

function steerMallet(m, dt) {
  const two = !!S.level.two;
  if (!two && m.side === 1) {
    const g = think(1, S.level, S.mind, dt);
    moveMallet(m, g, g.speed, dt);
    return;
  }
  if (m.side === 0 && S.robot) {                              // used by the test robot
    const g = think(0, S.robot, S.robot.memo, dt);
    moveMallet(m, g, g.speed, dt);
    return;
  }
  // Keys: WASD moves the bottom mallet, arrows the top one (both move yours when you play alone)
  const h = S.held;
  const sets = two ? (m.side === 0 ? [['a', 'd', 'w', 's']] : [['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']]) : [['a', 'd', 'w', 's'], ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']];
  let dx = 0, dy = 0;
  for (const [l, r, u, d] of sets) { dx += (h.has(r) ? 1 : 0) - (h.has(l) ? 1 : 0); dy += (h.has(d) ? 1 : 0) - (h.has(u) ? 1 : 0); }
  if (dx || dy) {
    m.tx = null;
    const len = Math.hypot(dx, dy);
    moveMallet(m, { x: m.x + dx / len * 100, y: m.y + dy / len * 100 }, 620, dt);
  } else {
    moveMallet(m, m.tx === null ? null : { x: m.tx, y: m.ty }, 2000, dt);
  }
}

/** Bounces the puck off a round thing that moves at (vx, vy). Returns how hard they met. */
function bounce(p, o, r, vx, vy) {
  const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy), min = PR + r;
  if (d >= min) return 0;
  const nx = d ? dx / d : 0, ny = d ? dy / d : 1;
  p.x = o.x + nx * min;
  p.y = o.y + ny * min;
  const closing = (p.vx - vx) * nx + (p.vy - vy) * ny;
  if (closing >= 0) return 0;
  p.vx -= 1.88 * closing * nx;
  p.vy -= 1.88 * closing * ny;
  return -closing;
}

function updateGame(dt) {
  S.time += dt;
  if (S.flash > 0) S.flash -= dt * 2;
  for (const b of S.bumpers) {
    if (!b.swing) continue;
    const x = b.home + Math.sin(S.time * 0.9) * b.swing;
    b.vx = (x - b.x) / dt;
    b.x = x;
  }
  for (const m of S.mallets) steerMallet(m, dt);
  const p = S.puck;
  if (S.wait > 0) {
    S.wait -= dt;
    if (S.wait <= 0) { S.message = ''; sound.tone(900, 0.08, 'sine', 0.15); }
    return;
  }
  const slow = Math.exp(-S.level.drag * dt);
  p.vx *= slow;
  p.vy *= slow;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  for (const m of S.mallets) {
    const hard = bounce(p, m, MR, m.vx, m.vy);
    if (hard > 40) clack(hard, p.x, p.y);
  }
  for (const b of S.bumpers) { const hard = bounce(p, b, b.r, b.vx, 0); if (hard > 40) clack(hard, p.x, p.y); }
  for (const side of [0, 1]) {
    for (const s of [-1, 1]) bounce(p, { x: W / 2 + s * goalWidth(side) / 2, y: side === 0 ? H - EDGE / 2 : EDGE / 2 }, EDGE / 2, 0, 0);
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > TOP_SPEED) { p.vx *= TOP_SPEED / speed; p.vy *= TOP_SPEED / speed; }
  boards(p);
  // A puck squeezed between a mallet and a board pushes the mallet back
  for (const m of S.mallets) {
    const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy);
    if (d < MR + PR - 0.5 && d > 0) { m.x = p.x + dx / d * (MR + PR); m.y = p.y + dy / d * (MR + PR); }
  }
  for (const side of [0, 1]) if (side === 0 ? p.y > H + PR : p.y < -PR) { goal(1 - side); return; }

  // The shot clock: nobody may keep the puck for ever
  const half = p.y > H / 2 ? 0 : 1;
  if (half !== S.owner) { S.owner = half; S.clock = CLOCK; }
  S.clock -= dt;
  if (S.clock <= 0) {
    serve(1 - half);
    S.message = 'Too slow! Other side’s puck';
    sound.tone(220, 0.25, 'square', 0.1);
  }
}

/** Keeps the puck on the table, except where the goals are. */
function boards(p) {
  const lo = EDGE + PR;
  if (p.x < lo) { p.x = lo; p.vx = Math.abs(p.vx) * 0.92; clack(Math.abs(p.vx), p.x, p.y); }
  if (p.x > W - lo) { p.x = W - lo; p.vx = -Math.abs(p.vx) * 0.92; clack(Math.abs(p.vx), p.x, p.y); }
  for (const side of [0, 1]) {
    const past = side === 0 ? p.y > H - lo : p.y < lo;
    if (!past || Math.abs(p.x - W / 2) < goalWidth(side) / 2 - 2) continue;
    p.y = side === 0 ? H - lo : lo;
    p.vy = (side === 0 ? -1 : 1) * Math.abs(p.vy) * 0.92;
    clack(Math.abs(p.vy), p.x, p.y);
  }
}

function clack(hard, x, y) {
  if (hard < 60) return;
  sound.tone(300 + Math.min(500, hard / 2), 0.04, 'square', Math.min(0.14, hard / 6000));
  if (hard > 500) burst(x, y, '#ffffff', 6, 120, 4);
}

function goal(side) {
  S.score[side]++;
  S.flash = 1;
  const good = S.level.two || side === 0;
  burst(W / 2, side === 0 ? EDGE : H - EDGE, side === 0 ? '#1668c7' : '#d94848', 40, 260, 6);
  if (good) [660, 880, 1100].forEach((f, i) => sound.tone(f, 0.15, 'triangle', 0.2, 0, i * 0.09));
  else sound.tone(260, 0.5, 'sawtooth', 0.12, 110);
  serve(1 - side);
  S.message = 'Goal!';
  const [a, b] = S.score;
  if (S.score[side] < S.level.goals) return;
  if (S.level.two) {
    endLevel({ stars: 1, score: 0, title: `${side === 0 ? 'Blue' : 'Red'} wins!`, reason: `${a} : ${b}` });
  } else if (side === 0) {
    const stars = starsFor(S.level, b, S.time);
    endLevel({ stars, score: a * 300 - b * 100 + Math.max(0, Math.round((240 - S.time) * 5)), title: 'You win!', reason: `${a} : ${b} against ${S.level.rival} in ${formatTime(S.time)}` });
  } else {
    endLevel({ stars: 0, score: a * 100, title: 'Iced out', reason: `${S.level.rival} won ${b} : ${a}` });
  }
}

const starsFor = (level, against, time) => 1 + (against <= level.against ? 1 : 0) + (time <= level.par ? 1 : 0);

/* ---------------------------------------------------------
   Controls: drag your mallet with a finger or the mouse, or use the keys.
   --------------------------------------------------------- */
const HOLD_KEYS = ['a', 'd', 'w', 's', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
function onKey(key) {
  if (!HOLD_KEYS.includes(key)) return false;
  S.held.add(key);
  return true;
}
document.addEventListener('keyup', (e) => { if (S) S.held.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); });
function onPress() { }

/** Each finger moves the mallet of the half it first touched. */
function onPointer(type, x, y, kind, id = 0) {
  if (type === 'down') S.fingers.set(id, S.level.two && y < H / 2 ? 1 : 0);
  let side = S.fingers.get(id);
  if (side === undefined) {
    if (kind !== 'mouse' || S.level.two) return;              // a mouse may steer without a button
    side = 0;
  }
  const m = S.mallets[side];
  m.tx = x;
  // A finger would hide the mallet, so on touch screens it rides a little ahead of the finger
  m.ty = y + (kind === 'touch' ? (side === 0 ? -36 : 36) : 0);
  if (type === 'up') S.fingers.delete(id);
}

function onRelease() {
  if (!S) return;
  S.held.clear();
  S.fingers.clear();
  for (const m of S.mallets) m.tx = null;
}

const hudValues = () => [
  [S.level.two ? 'Blue' : 'You', S.score[0]],
  [S.level.two ? 'Red' : 'Rival', S.score[1]],
  ['First to', S.level.goals],
  ['Time', formatTime(S.time)],
];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const FLAKES = Array.from({ length: 46 }, (_, i) => ({ x: (i * 137.5) % W, y: (i * 211.7) % H, r: 1 + (i % 3) }));

function drawMallet(c, m, color, dark) {
  c.fillStyle = 'rgba(20,50,90,.22)'; circle(c, m.x + 4, m.y + 6, MR); c.fill();
  c.fillStyle = dark; circle(c, m.x, m.y, MR); c.fill();
  c.fillStyle = color; circle(c, m.x, m.y, MR - 6); c.fill();
  c.fillStyle = dark; circle(c, m.x, m.y, 14); c.fill();
  c.fillStyle = 'rgba(255,255,255,.55)'; circle(c, m.x - 5, m.y - 5, 6); c.fill();
}

function drawGame(c, time) {
  const ice = c.createLinearGradient(0, 0, W, H);
  ice.addColorStop(0, '#f4fbff'); ice.addColorStop(0.5, '#d9f0fb'); ice.addColorStop(1, '#eaf7ff');
  c.fillStyle = ice;
  c.fillRect(0, 0, W, H);
  // Skate scratches and falling snow
  c.strokeStyle = 'rgba(120,170,200,.25)'; c.lineWidth = 1;
  for (let i = 0; i < 14; i++) { c.beginPath(); c.arc((i * 173) % W, (i * 263) % H, 40 + (i % 4) * 22, i, i + 1.3); c.stroke(); }
  c.strokeStyle = '#e36a6a'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(EDGE, H / 2); c.lineTo(W - EDGE, H / 2); c.stroke();
  c.strokeStyle = '#5b9bd5'; c.lineWidth = 4;
  circle(c, W / 2, H / 2, 78); c.stroke();
  for (const side of [0, 1]) {
    c.beginPath(); c.arc(W / 2, side === 0 ? H - EDGE : EDGE, goalWidth(side) / 2 + 22, side === 0 ? Math.PI : 0, side === 0 ? Math.PI * 2 : Math.PI); c.stroke();
  }
  // Boards with a gap for each goal
  c.fillStyle = '#1d4e7a';
  c.fillRect(0, 0, EDGE, H); c.fillRect(W - EDGE, 0, EDGE, H);
  for (const side of [0, 1]) {
    const y = side === 0 ? H - EDGE : 0, gw = goalWidth(side);
    c.fillStyle = '#1d4e7a';
    c.fillRect(0, y, W / 2 - gw / 2, EDGE); c.fillRect(W / 2 + gw / 2, y, W / 2 - gw / 2, EDGE);
    c.fillStyle = side === 0 ? '#1668c7' : '#d94848';
    c.fillRect(W / 2 - gw / 2, side === 0 ? H - 6 : 0, gw, 6);
    for (const s of [-1, 1]) { circle(c, W / 2 + s * gw / 2, y + EDGE / 2, EDGE / 2); c.fill(); }
  }
  c.fillStyle = 'rgba(29,78,122,.28)'; c.font = 'bold 90px ' + INFO.font; c.textAlign = 'center';
  c.fillText(S.score[1], W / 2, H / 2 - 105);
  c.fillText(S.score[0], W / 2, H / 2 + 170);

  for (const b of S.bumpers) {
    c.fillStyle = 'rgba(20,50,90,.2)'; circle(c, b.x + 4, b.y + 6, b.r); c.fill();
    c.fillStyle = b.swing ? '#8fa3b5' : '#ffffff'; circle(c, b.x, b.y, b.r); c.fill();
    c.strokeStyle = b.swing ? '#4a6077' : '#9cc7e0'; c.lineWidth = 3; circle(c, b.x, b.y, b.r - 2); c.stroke();
    if (b.swing) { c.fillStyle = '#d94848'; roundRect(c, b.x - 13, b.y - 4, 26, 8, 4); c.fill(); }
    else { c.fillStyle = '#20364d'; for (const s of [-1, 1]) { circle(c, b.x + s * 8, b.y - 6, 3); c.fill(); } c.fillStyle = '#f08a2c'; circle(c, b.x, b.y + 4, 5); c.fill(); }
  }

  const p = S.puck;
  if (Math.hypot(p.vx, p.vy) > 500 && !reduceMotion && S.wait <= 0) {
    c.fillStyle = 'rgba(32,54,77,.12)';
    for (let i = 1; i <= 3; i++) { circle(c, p.x - p.vx * 0.012 * i, p.y - p.vy * 0.012 * i, PR - i * 3); c.fill(); }
  }
  c.fillStyle = 'rgba(20,50,90,.2)'; circle(c, p.x + 3, p.y + 5, PR); c.fill();
  c.fillStyle = '#20364d'; circle(c, p.x, p.y, PR); c.fill();
  c.strokeStyle = '#9fe0ff'; c.lineWidth = 2;
  for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; c.beginPath(); c.moveTo(p.x - Math.cos(a) * 9, p.y - Math.sin(a) * 9); c.lineTo(p.x + Math.cos(a) * 9, p.y + Math.sin(a) * 9); c.stroke(); }

  drawMallet(c, S.mallets[0], '#3d93e8', '#10519c');
  drawMallet(c, S.mallets[1], '#f07070', '#a82e2e');

  // Shot clock, for the last three seconds
  if (S.clock < 3 && S.wait <= 0) {
    c.strokeStyle = '#e36a6a'; c.lineWidth = 5;
    c.beginPath(); c.arc(p.x, p.y, PR + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, S.clock / 3)); c.stroke();
  }
  if (!reduceMotion) {
    c.fillStyle = 'rgba(255,255,255,.85)';
    for (const f of FLAKES) { circle(c, (f.x + Math.sin(time + f.y) * 8 + W) % W, (f.y + time * (10 + f.r * 8)) % H, f.r); c.fill(); }
  }
  if (S.flash > 0) { c.fillStyle = `rgba(255,255,255,${clamp(S.flash, 0, 1) * (reduceMotion ? 0.15 : 0.4)})`; c.fillRect(0, 0, W, H); }
  if (S.message) {
    c.fillStyle = 'rgba(16,40,66,.85)'; roundRect(c, W / 2 - 190, H / 2 - 28, 380, 56, 28); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 22px ' + INFO.font; c.fillText(S.message, W / 2, H / 2 + 8);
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
  onRelease();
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
