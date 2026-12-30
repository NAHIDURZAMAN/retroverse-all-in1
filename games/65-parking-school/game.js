/* =========================================================
   65 · PARKING SCHOOL: game.js
   Ten driving lessons seen from above: steer, stop and park
   without touching anything.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the car and the yard
             → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 480;
const INFO = { id: 'parking-school', font: '"Arial Rounded MT Bold", "Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Lessons. Angles are in degrees: 0 faces right, 90 faces down.
     start  [x, y, angle] of the car (its back axle)
     bay    [x, y, angle, face]  face: true = the nose must point along the angle
     walls  [left, top, width, height] · cars [x, y, angle] · cones [x, y]
     tasks  ['gate' or 'stop', left, top, width, height] to do in order
   par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Gear', text: 'Drive forward and stop inside the green bay. Every corner of the car must be in.', par: 20,
    start: [70, 240, 0], bay: [540, 240, 0],
    cones: [[180, 180], [180, 300], [300, 180], [300, 300], [420, 180], [420, 300]] },
  { name: 'Turning In', text: 'Swing wide, then turn into the space between the parked cars.', par: 34,
    start: [70, 350, 0], bay: [400, 70, -90],
    cars: [[262, 70, 90], [308, 70, -90], [354, 70, -90], [446, 70, 90], [492, 70, -90]], walls: [[0, 440, 640, 40]] },
  { name: 'Cone Slalom', text: 'Pass through the yellow gates in order, weaving between the cones.', par: 46,
    start: [50, 240, 0], bay: [570, 240, 0],
    cones: [[200, 240], [200, 262], [330, 218], [330, 240], [460, 240], [460, 262]],
    tasks: [['gate', 175, 140, 50, 70], ['gate', 305, 270, 50, 70], ['gate', 435, 140, 50, 70]] },
  { name: 'Stop Signs', text: 'Come to a complete stop on each red box before you carry on.', par: 44,
    start: [50, 400, 0], bay: [520, 80, 0],
    walls: [[0, 280, 340, 60], [440, 180, 200, 300], [0, 0, 240, 200]],
    tasks: [['stop', 220, 370, 70, 60], ['stop', 360, 210, 60, 70]] },
  { name: 'Reverse In', text: 'Back into the space so that the nose points out. Steer as you roll backwards.', par: 32,
    start: [80, 290, 0], bay: [330, 80, 90, true],
    cars: [[238, 80, 90], [284, 80, 90], [376, 80, 90], [422, 80, -90]], walls: [[0, 430, 640, 50]] },
  { name: 'Parallel Park', text: 'Drive past the space, then reverse in along the kerb.', par: 28,
    start: [70, 350, 0], bay: [330, 432, 0, false, 92, 38],
    walls: [[0, 456, 640, 24]], cars: [[190, 434, 0], [252, 434, 0], [408, 434, 0], [470, 434, 0]] },
  { name: 'Narrow Lanes', text: 'A tight S-bend between the walls. Slow and steady.', par: 38,
    start: [50, 80, 0], bay: [560, 400, 0],
    walls: [[0, 130, 300, 350], [400, 0, 240, 340]] },
  { name: 'Dead End', text: 'Turn round in the yard with a three-point turn and park facing the way you came.', par: 34,
    start: [120, 214, 0], bay: [90, 270, 180, true],
    walls: [[0, 0, 640, 184], [0, 296, 640, 184], [470, 184, 170, 112]] },
  { name: 'Busy Car Park', text: 'Find your way round the rows and reverse into the last free space.', par: 40,
    start: [50, 60, 0], bay: [300, 300, -90, true],
    cars: [[162, 170, 90], [208, 170, -90], [254, 170, 90], [300, 170, 90], [346, 170, -90], [392, 170, 90], [438, 170, -90],
      [162, 300, -90], [208, 300, 90], [254, 300, -90], [346, 300, 90], [392, 300, -90], [438, 300, -90]],
    walls: [[140, 228, 322, 14]], cones: [[100, 440], [520, 100]] },
  { name: 'The Driving Test', text: 'Gates, a stop box and a reverse bay. Show the examiner what you have learnt.', par: 70,
    start: [50, 420, 0], bay: [80, 90, 0, true],
    walls: [[0, 170, 420, 70], [200, 320, 240, 40]], cars: [[570, 300, 90], [154, 90, 0]], cones: [[520, 420], [520, 160], [300, 70]],
    tasks: [['gate', 130, 380, 60, 80], ['gate', 455, 280, 70, 60], ['stop', 360, 60, 80, 80]] },
];
const EXTRA = null;
const MAX_FAULTS = 3;
const starRules = (level) => ['Pass: park with fewer than 3 bumps', 'Park without a single bump', `No bumps, within ${level.par} seconds`];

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
   The car and the yard
   The car turns about its back axle, like a real one.
   --------------------------------------------------------- */
const CAR_L = 50;
const CAR_W = 26;
const AXLES = 32;           // distance between the axles
const MID = 15;             // from the back axle to the middle of the car
const LOCK = 0.6;           // the most the front wheels turn (radians)
const BAY_L = 72;
const BAY_W = 44;
const EDGE = 6;             // the fence round the yard
const rad = (deg) => deg * Math.PI / 180;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let S = null;

/** A rectangle that may be turned: middle, angle and half sizes. */
const box = (cx, cy, a, hw, hh) => ({ cx, cy, a, hw, hh });

function corners(b) {
  const c = Math.cos(b.a), s = Math.sin(b.a);
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => ({ x: b.cx + i * b.hw * c - j * b.hh * s, y: b.cy + i * b.hw * s + j * b.hh * c }));
}

/** Do two turned rectangles touch? They don't if any side direction separates them. */
function overlap(p, q) {
  const dx = q.cx - p.cx, dy = q.cy - p.cy;
  for (const a of [p.a, p.a + Math.PI / 2, q.a, q.a + Math.PI / 2]) {
    const x = Math.cos(a), y = Math.sin(a);
    const half = (b) => Math.abs(Math.cos(b.a - a)) * b.hw + Math.abs(Math.sin(b.a - a)) * b.hh;
    if (Math.abs(dx * x + dy * y) > half(p) + half(q)) return false;
  }
  return true;
}

/** Is a circle touching a turned rectangle? */
function touchesCircle(b, x, y, r) {
  const c = Math.cos(b.a), s = Math.sin(b.a);
  const lx = (x - b.cx) * c + (y - b.cy) * s;
  const ly = -(x - b.cx) * s + (y - b.cy) * c;
  return Math.hypot(lx - clamp(lx, -b.hw, b.hw), ly - clamp(ly, -b.hh, b.hh)) < r;
}

const carBox = (x, y, h, grow = 0) => box(x + Math.cos(h) * MID, y + Math.sin(h) * MID, h, CAR_L / 2 + grow, CAR_W / 2 + grow);

/** What the car would hit at this spot: a wall or car box, a cone, or null. */
function hitAt(x, y, h, grow = 0) {
  const me = carBox(x, y, h, grow);
  if (corners(me).some((p) => p.x < EDGE || p.x > W - EDGE || p.y < EDGE || p.y > H - EDGE)) return 'fence';
  return S.blocks.find((b) => overlap(me, b)) || S.cones.find((k) => !k.down && touchesCircle(me, k.x, k.y, 7)) || null;
}

function setupLevel(level) {
  const [x, y, a] = level.start;
  const [bx, by, ba, face, bl, bw] = level.bay;
  const walls = (level.walls || []).map(([l, t, w, h]) => ({ ...box(l + w / 2, t + h / 2, 0, w / 2, h / 2), kind: 'wall' }));
  const cars = (level.cars || []).map(([cx, cy, deg], i) => ({ ...box(cx, cy, rad(deg), CAR_L / 2, CAR_W / 2), kind: 'car', paint: i }));
  S = {
    level, x, y, h: rad(a), v: 0, wheel: 0, time: 0, limit: level.par * 3,
    blocks: walls.concat(cars), cones: (level.cones || []).map(([cx, cy]) => ({ x: cx, y: cy, down: false })),
    bay: { ...box(bx, by, rad(ba), (bl || BAY_L) / 2, (bw || BAY_W) / 2), face: !!face },
    tasks: (level.tasks || []).map(([kind, l, t, w, h]) => ({ kind, l, t, w, h })),
    next: 0, wait: 0, hold: 0, faults: 0, touching: 0, pointer: null,
  };
}

/** Is the whole car inside the bay and lined up with it? */
function parkedAt(x, y, h, slack = 0) {
  const b = S.bay;
  const c = Math.cos(b.a), s = Math.sin(b.a);
  const inside = corners(carBox(x, y, h)).every((p) =>
    Math.abs((p.x - b.cx) * c + (p.y - b.cy) * s) <= b.hw - slack && Math.abs(-(p.x - b.cx) * s + (p.y - b.cy) * c) <= b.hh - slack);
  let off = Math.abs(wrap(h - b.a));
  if (!b.face) off = Math.min(off, Math.PI - off);
  return inside && off < 0.2;
}

function fault(word) {
  S.faults++;
  floatText(word, S.x, S.y - 24, '#ffe14d');
  sound.noise(0.18, 0.45, 900);
  sound.tone(150, 0.2, 'square', 0.12, 90);
}

function moveCar(dt, gas, back, steer) {
  S.wheel += clamp(steer * LOCK - S.wheel, -2.6 * dt, 2.6 * dt);
  const slow = (power) => { S.v -= clamp(S.v, -power * dt, power * dt); };
  if (gas && !back) { if (S.v < 0) slow(260); else S.v = Math.min(110, S.v + 90 * dt); }
  else if (back && !gas) { if (S.v > 0) slow(260); else S.v = Math.max(-65, S.v - 70 * dt); }
  else slow(gas && back ? 260 : 130);
  if (!S.v) return;
  const turn = S.v * Math.tan(S.wheel) / AXLES * dt;
  const x = S.x + Math.cos(S.h + turn / 2) * S.v * dt;
  const y = S.y + Math.sin(S.h + turn / 2) * S.v * dt;
  const h = wrap(S.h + turn);
  const hit = hitAt(x, y, h);
  if (!hit) { S.x = x; S.y = y; S.h = h; return; }
  if (hit.r === undefined && S.cones.includes(hit)) {      // a cone falls over and the car drives on
    hit.down = true;
    fault('Cone!');
    S.x = x; S.y = y; S.h = h;
    return;
  }
  if (!S.touching) fault('Bump!');                          // one bump, however long you keep pushing
  S.touching = 0.7;
  S.v = -S.v * 0.25;
}

function updateGame(dt) {
  S.time += dt;
  S.touching = Math.max(0, S.touching - dt);
  moveCar(dt, keys.up || keys.fire, keys.down, (keys.right ? 1 : 0) - (keys.left ? 1 : 0));
  if (game.state !== 'playing') return;
  if (S.faults >= MAX_FAULTS) { finishLevel(false, 'Too many bumps', 'Three bumps fail the lesson.'); return; }
  if (S.time >= S.limit) { finishLevel(false, 'Out of time', 'The lesson is over.'); return; }

  const stopped = Math.abs(S.v) < 3;
  const task = S.tasks[S.next];
  if (task) {
    const mx = S.x + Math.cos(S.h) * MID, my = S.y + Math.sin(S.h) * MID;
    const inside = mx > task.l && mx < task.l + task.w && my > task.t && my < task.t + task.h;
    S.wait = inside && task.kind === 'stop' && stopped ? S.wait + dt : 0;
    if (inside && (task.kind === 'gate' || S.wait > 0.4)) {
      S.next++;
      S.wait = 0;
      sound.tone(880, 0.14, 'triangle', 0.2, 1175);
      floatText(task.kind === 'gate' ? 'Gate ✓' : 'Stop ✓', mx, my - 20, '#ffffff');
    }
    return;
  }
  S.hold = stopped && parkedAt(S.x, S.y, S.h) ? S.hold + dt : 0;
  if (S.hold > 0.8) finishLevel(true);
}

const starsFor = (faults, time, par) => (faults >= MAX_FAULTS ? 0 : faults ? 1 : time <= par ? 3 : 2);

function finishLevel(passed, title, reason) {
  const stars = passed ? starsFor(S.faults, S.time, S.level.par) : 0;
  const score = passed ? 1000 - S.faults * 250 + Math.round(Math.max(0, S.limit - S.time) * 10) : 0;
  endLevel({
    stars, score,
    title: passed ? (S.faults ? 'Passed!' : 'Perfectly parked!') : title,
    reason: passed ? `${S.faults} bump${S.faults === 1 ? '' : 's'} · ${S.time.toFixed(1)} s` : reason,
  });
}

/* ---------- Controls ---------- */
function onKey() { return false; }
function onPress() {}
/** Drag anywhere on the yard like a joystick: up drives, down reverses, sideways steers. */
function onPointer(type, x, y) {
  if (type === 'down') S.pointer = { x, y };
  if (!S.pointer) return;
  const up = type === 'up';
  const dx = up ? 0 : x - S.pointer.x, dy = up ? 0 : y - S.pointer.y;
  keys.left = dx < -24; keys.right = dx > 24; keys.up = dy < -24; keys.down = dy > 24;
  if (up) S.pointer = null;
}

const hudValues = () => [['Task', S.next < S.tasks.length ? (S.tasks[S.next].kind === 'gate' ? 'Gate' : 'Stop') : 'Park'], ['Bumps', S.faults + '/' + MAX_FAULTS], ['Time', formatTime(S.time)], ['Par', formatTime(S.level.par)]];

/* ---------------------------------------------------------
   Drawing: a driving school yard of asphalt and paint
   --------------------------------------------------------- */
const PAINTS = ['#e63946', '#457b9d', '#f4a261', '#8d99ae', '#9b5de5', '#f1faee'];

function drawBox(c, b, draw) {
  c.save();
  c.translate(b.cx, b.cy);
  c.rotate(b.a);
  draw(b.hw, b.hh);
  c.restore();
}

function drawCar(c, hw, hh, paint, wheel, learner) {
  c.fillStyle = 'rgba(0,0,0,.25)'; roundRect(c, -hw + 3, -hh + 4, hw * 2, hh * 2, 8); c.fill();
  c.fillStyle = '#15181c';
  for (const [x, turn] of [[-hw + 10, 0], [hw - 11, wheel]]) {
    for (const y of [-hh, hh]) { c.save(); c.translate(x, y); c.rotate(turn); c.fillRect(-6, -3, 12, 6); c.restore(); }
  }
  c.fillStyle = paint; roundRect(c, -hw, -hh + 1, hw * 2, hh * 2 - 2, 8); c.fill();
  c.fillStyle = '#263746'; roundRect(c, 3, -hh + 4, 10, hh * 2 - 8, 3); c.fill(); roundRect(c, -17, -hh + 4, 6, hh * 2 - 8, 2); c.fill();
  c.fillStyle = '#fff6b0'; c.fillRect(hw - 3, -hh + 3, 3, 5); c.fillRect(hw - 3, hh - 8, 3, 5);
  c.fillStyle = '#d62828'; c.fillRect(-hw, -hh + 3, 3, 5); c.fillRect(-hw, hh - 8, 3, 5);
  if (learner) {
    c.fillStyle = '#ffd60a'; c.fillRect(-9, -7, 11, 14);
    c.fillStyle = '#1d1d1d'; c.fillRect(-6, -4, 2, 8); c.fillRect(-6, 2, 6, 2);
  }
}

function drawGame(c, time) {
  c.fillStyle = '#4a5058'; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.05)';
  for (let i = 0; i < 260; i++) c.fillRect((i * 97) % W, (i * 57) % H, 2, 2);
  c.strokeStyle = '#ffd60a'; c.lineWidth = EDGE; c.strokeRect(EDGE / 2, EDGE / 2, W - EDGE, H - EDGE);

  // The bay, with an arrow when the nose has to point one way
  const pulse = reduceMotion ? 0.3 : 0.25 + Math.sin(time * 4) * 0.1;
  drawBox(c, S.bay, (hw, hh) => {
    c.fillStyle = `rgba(74,222,128,${S.next < S.tasks.length ? 0.1 : pulse})`; c.fillRect(-hw, -hh, hw * 2, hh * 2);
    c.strokeStyle = '#86efac'; c.lineWidth = 3; c.strokeRect(-hw, -hh, hw * 2, hh * 2);
    if (S.bay.face) {
      c.fillStyle = '#eafff0';
      c.beginPath(); c.moveTo(hw - 6, 0); c.lineTo(hw - 24, -13); c.lineTo(hw - 24, 13); c.fill();
      c.fillRect(-hw + 10, -4, hw * 2 - 34, 8);
    }
    else { c.fillStyle = '#fff'; c.font = 'bold 20px ' + INFO.font; c.textAlign = 'center'; c.fillText('P', 0, 7); }
  });

  S.tasks.forEach((t, i) => {
    if (i < S.next) return;
    const now = i === S.next;
    const color = t.kind === 'gate' ? '255,214,10' : '248,113,113';
    c.fillStyle = `rgba(${color},${now ? pulse : 0.08})`; c.fillRect(t.l, t.t, t.w, t.h);
    c.strokeStyle = `rgb(${color})`; c.lineWidth = 2; c.setLineDash([7, 5]); c.strokeRect(t.l, t.t, t.w, t.h); c.setLineDash([]);
    c.fillStyle = '#fff'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center';
    c.fillText(`${i + 1} ${t.kind === 'gate' ? 'GATE' : 'STOP'}`, t.l + t.w / 2, t.t + t.h / 2 + 5);
  });

  for (const b of S.blocks) {
    drawBox(c, b, (hw, hh) => {
      if (b.kind === 'car') drawCar(c, hw, hh, PAINTS[b.paint % PAINTS.length], 0, false);
      else {
        c.fillStyle = '#6b8f5a'; c.fillRect(-hw, -hh, hw * 2, hh * 2);
        c.strokeStyle = '#d8d4c8'; c.lineWidth = 4; c.strokeRect(-hw + 2, -hh + 2, Math.max(0, hw * 2 - 4), Math.max(0, hh * 2 - 4));
        c.fillStyle = '#4f7243';
        for (let i = 0; i < hw * hh / 260; i++) { circle(c, -hw + 12 + (i * 53) % Math.max(1, hw * 2 - 24), -hh + 10 + (i * 31) % Math.max(1, hh * 2 - 20), 4); c.fill(); }
      }
    });
  }
  for (const k of S.cones) {
    if (k.down) {
      c.fillStyle = '#fb8500'; c.beginPath(); c.moveTo(k.x + 14, k.y + 8); c.lineTo(k.x - 8, k.y - 3); c.lineTo(k.x - 4, k.y + 10); c.fill();
      continue;
    }
    c.fillStyle = '#e85d04'; circle(c, k.x, k.y, 8); c.fill();
    c.fillStyle = '#fff'; circle(c, k.x, k.y, 5); c.fill();
    c.fillStyle = '#fb8500'; circle(c, k.x, k.y, 2.8); c.fill();
  }

  drawBox(c, carBox(S.x, S.y, S.h), (hw, hh) => drawCar(c, hw, hh, '#19a7a0', S.wheel, true));
  if (S.hold > 0) {
    c.strokeStyle = '#86efac'; c.lineWidth = 6;
    c.beginPath(); c.arc(S.bay.cx, S.bay.cy, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(S.hold / 0.8, 0, 1)); c.stroke();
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
