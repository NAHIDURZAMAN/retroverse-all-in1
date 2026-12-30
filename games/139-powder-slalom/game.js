/* =========================================================
   139 · POWDER SLALOM: game.js
   Ski down the mountain: thread the gates, jump the logs and
   miss the pines. Plain JavaScript and canvas, no libraries.

   Sections: 1 runs → 2 helpers and sound → 3 building a run
             → 4 the skier → 5 controls → 6 drawing
             → 7 shared shell (saving, screens, input, loop)
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'powder-slalom', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Runs. Every run is built from its seed, so it is always
   the same mountain.
     metres: length · speed: px/s · every: px between gates · gap: gate width
     pines, rocks, logs, ramps, ice, riders: how many · par: seconds
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Tracks', text: 'Steer through every pair of flags. Turning across the slope slows you down.', seed: 11, metres: 500, speed: 240, every: 700, gap: 120, pines: 16, par: 23 },
  { name: 'Pine Alley', text: 'The pines crowd in. Look ahead and pick your line early.', seed: 23, metres: 600, speed: 255, every: 620, gap: 112, pines: 55, par: 26 },
  { name: 'Grey Shoulders', text: 'Rocks poke out of the snow. Go round them, or jump with Space.', seed: 37, metres: 650, speed: 270, every: 600, gap: 108, pines: 30, rocks: 30, par: 27 },
  { name: 'Timber!', text: 'Fallen logs lie across the best line. Jump just before you reach them.', seed: 41, metres: 700, speed: 285, every: 580, gap: 104, pines: 40, rocks: 8, logs: 7, par: 28 },
  { name: 'Big Air', text: 'Snow ramps throw you high, and a clean landing is worth bonus points.', seed: 53, metres: 750, speed: 300, every: 580, gap: 100, pines: 40, rocks: 12, logs: 4, ramps: 6, par: 29 },
  { name: 'Blue Ice', text: 'On ice the skis keep sliding. Turn before you get there.', seed: 67, metres: 750, speed: 300, every: 600, gap: 108, pines: 45, rocks: 12, ice: 8, logs: 3, par: 28 },
  { name: 'Busy Saturday', text: 'Snowboarders cut across the piste. Jump over them if they get in the way.', seed: 71, metres: 800, speed: 315, every: 580, gap: 98, pines: 40, rocks: 14, logs: 4, riders: 9, par: 29 },
  { name: 'Needle Gates', text: 'The flags stand very close together. Neat turns win this one.', seed: 83, metres: 850, speed: 320, every: 500, gap: 72, pines: 60, rocks: 14, ramps: 3, par: 30 },
  { name: 'Black Run', text: 'Steep and fast. There is not much time to think.', seed: 97, metres: 950, speed: 365, every: 560, gap: 88, pines: 75, rocks: 24, logs: 7, riders: 4, par: 30 },
  { name: 'King of Powder', text: 'Ice, logs, riders and a thousand metres of forest. Show the mountain!', seed: 101, metres: 1100, speed: 385, every: 540, gap: 82, pines: 90, rocks: 28, logs: 8, ramps: 4, ice: 6, riders: 8, par: 33 },
];
const EXTRA = null;
const starRules = (level) => ['Reach the finish line', 'Pass through every gate', `Finish in ${formatTime(level.par)} or faster`];

/* ---------------------------------------------------------
   2. Helpers and sound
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
   3. Building a run
   --------------------------------------------------------- */
const SKIER_Y = 200;          // where the skier is on the screen
const PX = 10;                // pixels in one metre
const EDGE = 18;              // the soft bank at the sides of the piste
const PENALTY = 2;            // seconds for a missed gate
let S = null;

/** The clean line down the mountain: a smooth curve through the middle of every gate. */
function lineAt(points, d) {
  let i = 1;
  while (i < points.length - 1 && points[i][0] < d) i++;
  const [d0, x0] = points[i - 1];
  const [d1, x1] = points[i];
  const t = clamp((d - d0) / (d1 - d0), 0, 1);
  return x0 + (x1 - x0) * t * t * (3 - 2 * t);
}

function buildRun(level) {
  const dice = makeRandom(level.seed);
  const between = (a, b) => a + dice() * (b - a);
  const length = level.metres * PX;
  const gates = [];
  const swing = Math.min(150, level.every * 0.28);
  let side = dice() < 0.5 ? -1 : 1;
  for (let d = 700; d < length - 300; d += level.every) {
    gates.push({ d, x: 240 + side * between(35, swing), w: level.gap, state: 0 });
    side = -side;
  }
  const line = [[0, 240], [250, 240], ...gates.map((g) => [g.d, g.x]), [length, 240], [length + 600, 240]];
  const things = [];
  const add = (type, d, x, more) => things.push({ type, d, x, ...more });

  // things that sit ON the line, half way between two gates (shuffled, so they are spread out)
  const spots = gates.slice(1).map((g, i) => (g.d + gates[i].d) / 2);
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(dice() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  for (const type of ['log', 'ramp', 'ice']) {
    for (let i = 0; i < (level[type + (type === 'ice' ? '' : 's')] || 0) && spots.length; i++) {
      const d = spots.pop();
      add(type, d, lineAt(line, d));
    }
  }
  // riders cross the slope; they start moving when you come near
  for (let i = 0; i < (level.riders || 0); i++) {
    let d = 900 + (length - 1500) * (i + between(0.2, 0.8)) / level.riders;
    while (things.some((t) => t.type !== 'ice' && Math.abs(t.d - d) < 220)) d += 60;   // never right beside a log or a ramp
    add('rider', d, between(40, 440), { v: between(70, 130) * (dice() < 0.5 ? -1 : 1), hue: Math.floor(between(0, 360)) });
  }
  // pines and rocks keep a lane free around the line, so there is always a way through
  const scatter = (type, count, room) => {
    for (let n = 0, tries = 0; n < count && tries < count * 40; tries++) {
      const d = between(420, length - 150);
      const x = between(24, 456);
      if ([-70, -35, 0, 35, 70].some((o) => Math.abs(x - lineAt(line, d + o)) < room)) continue;
      if (gates.some((g) => Math.abs(g.d - d) < 70 && Math.abs(g.x - x) < g.w / 2 + 26)) continue;
      if (things.some((t) => Math.hypot(t.x - x, t.d - d) < 34)) continue;
      add(type, d, x, { s: between(0.85, 1.2) });
      n++;
    }
  };
  scatter('pine', level.pines || 0, 46);
  scatter('rock', level.rocks || 0, 34);
  // rows of snowflakes show the way
  for (const g of gates) {
    for (let k = 0; k < 4; k++) { const d = g.d + 120 + k * 40; if (d < length - 100) add('flake', d, lineAt(line, d)); }
  }
  things.sort((a, b) => a.d - b.d);
  return { length, gates, line, things };
}

function setupLevel(level) {
  S = {
    level, ...buildRun(level), x: 240, dist: 0, heading: 0, speed: 0, vx: 0, time: 0, penalty: 0, hearts: 3,
    air: 0, flight: 0.55, ramp: false, landed: 0, down: 0, safe: 0, flakes: 0, bonus: 0, pointer: null, trail: [], onIce: false,
  };
}

/* ---------------------------------------------------------
   4. The skier
   --------------------------------------------------------- */
const approach = (v, goal, step) => v + clamp(goal - v, -step, step);

function jump(fromRamp = false) {
  if (S.down > 0 || (!fromRamp && (S.air > 0 || S.landed > 0))) return false;
  S.ramp = fromRamp;
  S.flight = fromRamp ? 1.05 : 0.55;
  S.air = S.flight;
  sound.tone(fromRamp ? 300 : 380, 0.3, 'sine', 0.18, fromRamp ? 900 : 700);
  return true;
}

function steer(dt) {
  const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const grip = S.onIce && S.air <= 0 ? 0.45 : 1;
  if (turn) {
    S.pointer = null;
    S.heading += turn * 3.4 * grip * dt;
  } else if (S.pointer !== null) {
    S.heading = approach(S.heading, clamp((S.pointer - S.x) * 0.018, -1.15, 1.15), 4 * grip * dt);
  } else {
    S.heading = approach(S.heading, 0, 2 * grip * dt);
  }
  S.heading = clamp(S.heading, -1.2, 1.2);
}

function updateGame(dt) {
  S.time += dt;
  S.safe = Math.max(0, S.safe - dt);
  S.landed = Math.max(0, S.landed - dt);
  if (S.down > 0) { S.down -= dt; return; }        // lying in the snow, the clock keeps going
  steer(dt);
  S.onIce = S.things.some((t) => t.type === 'ice' && Math.hypot((t.x - S.x) / 62, (t.d - S.dist) / 80) < 1);

  // Pointing down the hill is fast, across the hill is slow. Tuck to go faster, snowplough to brake.
  const goal = S.level.speed * (0.45 + 0.55 * Math.cos(S.heading)) * (keys.down ? 1.25 : 1) * (keys.up ? 0.55 : 1);
  S.speed = approach(S.speed, goal, (goal > S.speed ? 220 : 340) * dt);
  const sideways = Math.sin(S.heading) * S.speed * 1.15;
  S.vx += (sideways - S.vx) * Math.min(1, (S.onIce && S.air <= 0 ? 1.6 : 14) * dt);
  S.x = clamp(S.x + S.vx * dt, EDGE, W - EDGE);
  const before = S.dist;
  S.dist += Math.cos(S.heading) * S.speed * dt;

  if (S.air > 0) {
    S.air -= dt;
    if (S.air <= 0) {
      S.landed = 0.15;
      burst(S.x, SKIER_Y + 8, '#ffffff', 10, 90, 4);
      sound.noise(0.12, 0.2, 1400);
      if (S.ramp) { S.bonus += 150; floatText('Big air! +150', clamp(S.x, 70, W - 70), SKIER_Y - 30, '#d9480f'); }
      S.ramp = false;
    }
  }

  for (const g of S.gates) {
    if (g.state || g.d > S.dist) continue;
    const through = Math.abs(S.x - g.x) <= g.w / 2;
    g.state = through ? 1 : 2;
    if (through) sound.tone(720, 0.12, 'triangle', 0.18, 1080);
    else {
      S.penalty += PENALTY;
      sound.tone(200, 0.25, 'sawtooth', 0.14, 130);
      floatText(`Missed gate +${PENALTY} s`, clamp(S.x, 80, W - 80), SKIER_Y - 26, '#c92a2a');
    }
  }

  for (const t of S.things) {
    if (t.d > S.dist + 650) break;
    if (t.type === 'rider') {
      t.x += t.v * dt;
      if (t.x < 34 || t.x > W - 34) { t.v = -t.v; t.x = clamp(t.x, 34, W - 34); }
    }
    if (t.d < S.dist - 30 || t.gone) continue;
    const dx = Math.abs(S.x - t.x);
    const dd = Math.abs(S.dist - t.d);
    if (t.type === 'flake') {
      if (dx < 18 && dd < 16) { t.gone = true; S.flakes++; sound.tone(1200 + (S.flakes % 4) * 150, 0.08, 'sine', 0.12); }
    } else if (t.type === 'ramp') {
      if (dx < 30 && before < t.d && S.dist >= t.d && S.air <= 0) jump(true);
    } else if (S.safe <= 0) {
      const low = S.air <= 0;                       // rocks, logs and riders can be jumped, pines cannot
      if ((t.type === 'pine' && Math.hypot(dx, dd) < 18 * t.s) || (low && t.type === 'rock' && Math.hypot(dx, dd) < 17) ||
          (low && t.type === 'log' && dx < 52 && dd < 9) || (low && t.type === 'rider' && dx < 20 && dd < 16)) crash();
      if (game.state !== 'playing' || S.down > 0) return;
    }
  }

  const last = S.trail[S.trail.length - 1];
  if (S.air <= 0 && (!last || S.dist - last.d > 8)) S.trail.push({ d: S.dist, x: S.x, gap: !last || S.dist - last.d > 30 });
  if (S.trail.length > 40) S.trail.shift();

  if (S.dist >= S.length) reachFinish();
}

function crash() {
  S.hearts--;
  S.down = 0.8;
  S.safe = 2.3;
  S.speed = S.vx = S.heading = S.air = 0;
  S.ramp = false;
  sound.noise(0.45, 0.4, 700);
  sound.tone(220, 0.3, 'triangle', 0.2, 70);
  burst(S.x, SKIER_Y, '#ffffff', 26, 180, 5);
  if (S.hearts <= 0) {
    endLevel({ stars: 0, score: 0, title: 'Wipe-out!', reason: `Three falls, ${Math.round((S.length - S.dist) / PX)} m from the finish` });
  }
}

const totalTime = () => S.time + S.penalty;
const starsFor = (missed, time, par) => 1 + (missed === 0 ? 1 : 0) + (time <= par ? 1 : 0);

function reachFinish() {
  const time = totalTime();
  const passed = S.gates.filter((g) => g.state === 1).length;
  const missed = S.gates.length - passed;
  endLevel({
    stars: starsFor(missed, time, S.level.par),
    score: 500 + passed * 100 + S.flakes * 20 + S.bonus + S.hearts * 100 + Math.max(0, Math.round((S.level.par * 1.3 - time) * 80)),
    title: missed ? 'Finished!' : 'Clean run!',
    reason: `${time.toFixed(1)} seconds${missed ? `, ${missed} ${missed === 1 ? 'gate' : 'gates'} missed` : ', every gate passed'}`,
  });
}

/* ---------------------------------------------------------
   5. Controls
   --------------------------------------------------------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') jump(); }

/** A finger held on the snow steers towards it. With a mouse you just move it, and click to jump. */
function onPointer(type, x, y, kind) {
  if (type === 'up') { if (kind !== 'mouse') S.pointer = null; return; }
  S.pointer = x;
  if (type === 'down' && kind === 'mouse') jump();
}

const hudValues = () => [['Time', totalTime().toFixed(1)], ['Gates', S.gates.filter((g) => g.state === 1).length + '/' + S.gates.length], ['km/h', Math.round(S.speed / PX * 3.6)], ['Falls left', '♥'.repeat(S.hearts) || '–']];

/* ---------------------------------------------------------
   6. Drawing
   --------------------------------------------------------- */
function drawPine(c, x, y, s) {
  c.fillStyle = 'rgba(60,100,150,.22)'; c.beginPath(); c.ellipse(x + 8, y + 7, 17 * s, 7 * s, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#6b4426'; c.fillRect(x - 3, y - 2, 6, 10);
  for (let i = 0; i < 3; i++) {
    const w = (18 - i * 4.5) * s;
    const base = y - i * 11 * s + 2;
    c.fillStyle = ['#14553f', '#1a6a4c', '#21805b'][i];
    c.beginPath(); c.moveTo(x - w, base); c.lineTo(x, base - 20 * s); c.lineTo(x + w, base); c.fill();
    c.fillStyle = '#f4fbff';
    c.beginPath(); c.moveTo(x - w * 0.36, base - 13 * s); c.lineTo(x, base - 20 * s); c.lineTo(x + w * 0.36, base - 13 * s); c.fill();
  }
}

function drawFlag(c, x, y, color, side, time) {
  c.strokeStyle = '#33415c'; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 34); c.stroke();
  const flap = reduceMotion ? 0 : Math.sin(time * 6 + x) * 2;
  c.fillStyle = color;
  c.beginPath(); c.moveTo(x, y - 34); c.lineTo(x + side * 20, y - 28 + flap); c.lineTo(x, y - 20); c.fill();
}

/** A person on skis (or a board). lift: height above the snow during a jump. */
function drawSkier(c, x, y, heading, lift, jacket) {
  c.fillStyle = 'rgba(50,90,140,.28)'; c.beginPath(); c.ellipse(x + lift * 0.3, y + 8, 13 - lift * 0.12, 7 - lift * 0.06, 0, 0, Math.PI * 2); c.fill();
  c.save();
  c.translate(x, y - lift);
  const grow = 1 + lift / 130;
  c.scale(grow, grow);
  c.save();
  c.rotate(-heading);
  c.strokeStyle = '#1c2b4a'; c.lineWidth = 4; c.lineCap = 'round';
  for (const s of [-6, 6]) { c.beginPath(); c.moveTo(s, -15); c.lineTo(s, 17); c.quadraticCurveTo(s, 22, s * 0.7, 23); c.stroke(); }
  c.restore();
  c.strokeStyle = '#44516e'; c.lineWidth = 2;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 9, -7); c.lineTo(s * 17, 8 - lift * 0.2); c.stroke(); }
  c.fillStyle = jacket; roundRect(c, -9, -14, 18, 21, 8); c.fill();
  c.fillStyle = '#ffd8b0'; circle(c, 0, -18, 7); c.fill();
  c.fillStyle = '#1c2b4a'; c.beginPath(); c.arc(0, -20, 7.5, Math.PI, 0); c.fill();
  c.fillStyle = '#ffd43b'; circle(c, 0, -28, 3); c.fill();
  c.fillStyle = '#4dabf7'; c.fillRect(-5, -19, 10, 3);
  c.restore();
}

function drawThing(c, t, y, time) {
  if (t.type === 'pine') drawPine(c, t.x, y, t.s);
  else if (t.type === 'rock') {
    c.fillStyle = '#6c7a8c'; c.beginPath(); c.moveTo(t.x - 13, y + 7); c.lineTo(t.x - 8, y - 6); c.lineTo(t.x + 2, y - 10); c.lineTo(t.x + 13, y + 6); c.fill();
    c.fillStyle = '#f4fbff'; c.beginPath(); c.moveTo(t.x - 8, y - 6); c.lineTo(t.x + 2, y - 10); c.lineTo(t.x + 6, y - 4); c.lineTo(t.x - 2, y - 3); c.fill();
  } else if (t.type === 'log') {
    c.fillStyle = '#8a552c'; roundRect(c, t.x - 48, y - 8, 96, 16, 8); c.fill();
    c.strokeStyle = '#55331a'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#dcae72'; circle(c, t.x + 40, y, 6); c.fill();
    c.fillStyle = '#f4fbff'; roundRect(c, t.x - 40, y - 10, 62, 6, 3); c.fill();
  } else if (t.type === 'ramp') {
    const g = c.createLinearGradient(0, y - 24, 0, y + 8);
    g.addColorStop(0, '#cfe6fb'); g.addColorStop(1, '#ffffff');
    c.fillStyle = g; c.beginPath(); c.moveTo(t.x - 22, y - 22); c.lineTo(t.x + 22, y - 22); c.lineTo(t.x + 32, y + 6); c.lineTo(t.x - 32, y + 6); c.fill();
    c.strokeStyle = '#1971c2'; c.lineWidth = 4; c.beginPath(); c.moveTo(t.x - 32, y + 6); c.lineTo(t.x + 32, y + 6); c.stroke();
    c.lineWidth = 2; c.beginPath(); for (const o of [-14, -4]) { c.moveTo(t.x - 9, y + o - 5); c.lineTo(t.x, y + o + 2); c.lineTo(t.x + 9, y + o - 5); } c.stroke();
  } else if (t.type === 'flake') {
    c.strokeStyle = '#3fa9f5'; c.lineWidth = 2;
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + (reduceMotion ? 0 : time); c.beginPath(); c.moveTo(t.x - Math.cos(a) * 7, y - Math.sin(a) * 7); c.lineTo(t.x + Math.cos(a) * 7, y + Math.sin(a) * 7); c.stroke(); }
  } else if (t.type === 'rider') {
    drawSkier(c, t.x, y, t.v > 0 ? 1.4 : -1.4, 0, `hsl(${t.hue},65%,45%)`);
  }
}

function drawGame(c, time) {
  const top = S.dist - SKIER_Y;            // the run distance at the top of the screen
  c.fillStyle = '#eef7fd'; c.fillRect(0, 0, W, H);
  // soft drifts and sparkles that scroll with the hill
  for (let i = 0; i < 40; i++) {
    const y = (((i * 179 - top) % 900) + 900) % 900 - 100;
    const x = (i * 263 + 17) % W;
    c.fillStyle = 'rgba(150,195,235,.16)'; c.beginPath(); c.ellipse(x, y, 40 + i % 4 * 12, 9, -0.12, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.fillRect((x + 90) % W, y + 30, 2, 2);
  }
  for (const t of S.things) {
    if (t.type !== 'ice' || Math.abs(t.d - S.dist) > 800) continue;
    c.fillStyle = 'rgba(116,192,252,.55)'; c.beginPath(); c.ellipse(t.x, t.d - top, 62, 80, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2;
    for (const o of [-24, 14]) { c.beginPath(); c.moveTo(t.x - 24, t.d - top + o); c.lineTo(t.x + 18, t.d - top + o - 22); c.stroke(); }
  }
  // the tracks behind the skis
  c.strokeStyle = 'rgba(100,150,200,.45)'; c.lineWidth = 2;
  for (const o of [-6, 6]) {
    c.beginPath();
    S.trail.forEach((p) => (p.gap ? c.moveTo(p.x + o, p.d - top) : c.lineTo(p.x + o, p.d - top)));
    c.stroke();
  }
  // start and finish
  for (const [d, word] of [[40, 'START'], [S.length, 'FINISH']]) {
    const y = d - top;
    if (y < -60 || y > H + 60) continue;
    for (let i = 0; i < 32; i++) { c.fillStyle = (i + (i >= 16 ? 1 : 0)) % 2 ? '#1c2b4a' : '#fff'; c.fillRect((i % 16) * 30, y + (i >= 16 ? 9 : 0), 30, 9); }
    c.fillStyle = '#e8590c'; roundRect(c, W / 2 - 58, y - 34, 116, 28, 8); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 18px ' + INFO.font; c.textAlign = 'center'; c.fillText(word, W / 2, y - 14);
  }
  for (const g of S.gates) {
    const y = g.d - top;
    if (y < -40 || y > H + 60) continue;
    const color = g.state === 1 ? '#2b8a3e' : g.state === 2 ? '#868e96' : S.gates.indexOf(g) % 2 ? '#1971c2' : '#e8590c';
    c.strokeStyle = color; c.lineWidth = 2; c.setLineDash([6, 8]);
    c.beginPath(); c.moveTo(g.x - g.w / 2, y); c.lineTo(g.x + g.w / 2, y); c.stroke(); c.setLineDash([]);
    drawFlag(c, g.x - g.w / 2, y, color, -1, time);
    drawFlag(c, g.x + g.w / 2, y, color, 1, time);
  }
  // the things on the hill, and the skier in between, so trees can stand in front
  const lift = S.air > 0 ? Math.sin(Math.PI * (1 - S.air / S.flight)) * (S.ramp ? 52 : 28) : 0;
  let drawn = false;
  const skier = () => {
    drawn = true;
    if (S.down > 0) {
      c.save(); c.translate(S.x, SKIER_Y); c.rotate(1.7);
      drawSkier(c, 0, 0, 0.9, 0, '#e8590c'); c.restore();
    } else if (S.safe <= 0 || reduceMotion || Math.floor(time * 10) % 2) drawSkier(c, S.x, SKIER_Y, S.heading, lift, '#e8590c');
    else { c.globalAlpha = 0.45; drawSkier(c, S.x, SKIER_Y, S.heading, lift, '#e8590c'); c.globalAlpha = 1; }
  };
  for (const t of S.things) {
    const y = t.d - top;
    if (y < -60) continue;
    if (!drawn && t.d > S.dist && lift === 0) skier();
    if (y > H + 60) break;
    if (t.type !== 'ice' && !t.gone) drawThing(c, t, y, time);
  }
  if (!drawn) skier();
  // forest along both banks
  for (let i = Math.floor((top - 40) / 46); i * 46 < top + H + 60; i++) {
    const n = Math.abs(i * 7919 % 97);
    drawPine(c, -2 + n % 9, i * 46 - top, 0.9 + (n % 5) / 12);
    drawPine(c, W + 2 - n % 11, i * 46 + 22 - top, 0.9 + (n % 7) / 16);
  }
  // how far down the mountain you are
  c.fillStyle = 'rgba(28,43,74,.3)'; roundRect(c, W - 38, H - 214, 8, 200, 4); c.fill();
  c.fillStyle = '#e8590c'; circle(c, W - 34, H - 214 + clamp(S.dist / S.length, 0, 1) * 200, 7); c.fill();
  c.fillStyle = '#1c2b4a'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center';
  c.fillText(Math.max(0, Math.round((S.length - S.dist) / PX)) + ' m', W - 44, H - 222);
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
