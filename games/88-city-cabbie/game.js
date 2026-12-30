/* =========================================================
   88 · CITY CABBIE: game.js
   Drive an open toy city, pick up passengers at the kerb and
   take them where they want to go. Plain JavaScript and canvas.

   Sections: 1 shifts · 2 helpers and sound · 3 effects · 4 the city
             5 driving and rules · 6 drawing · 7 saving · 8 screens
             9 input · 10 canvas size, loop and start-up
   ========================================================= */
'use strict';

const W = 480;
const H = 600;
const INFO = { id: 'city-cabbie', font: '"Verdana", "DejaVu Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Shifts (levels)
     nx, ny   city blocks across and down
     fares    passengers to carry · limit: seconds before the shift ends
     par      seconds for the speed star · bumps: most bumps for the care star
     cars     other traffic
     river    block row that is water · bridges: road columns that cross it
     works    closed road pieces [h or v, column, row]
     puddles  slippery spots · rain, night · fuel: tank size (pixels of driving)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Shift', text: 'Drive to the waving passenger, stop beside them, then follow the arrow. Easy does it.', nx: 3, ny: 3, seed: 11, fares: 2, limit: 150, par: 40, bumps: 4, cars: 0 },
  { name: 'Morning Rush', text: 'Other drivers are out. They brake for you, but a knock still counts.', nx: 3, ny: 3, seed: 23, fares: 3, limit: 180, par: 55, bumps: 4, cars: 4 },
  { name: 'Park Side', text: 'A bigger town. The small map shows where you are heading.', nx: 4, ny: 3, seed: 37, fares: 3, limit: 190, par: 65, bumps: 4, cars: 6 },
  { name: 'Road Works', text: 'Orange barriers close some streets. Find another way round.', nx: 4, ny: 4, seed: 41, fares: 3, limit: 200, par: 60, bumps: 3, cars: 6, works: [['h', 1, 2], ['v', 2, 1], ['h', 2, 1]] },
  { name: 'River Run', text: 'Only the bridges cross the river. Plan ahead.', nx: 4, ny: 4, seed: 53, fares: 4, limit: 240, par: 115, bumps: 3, cars: 7, river: 2, bridges: [1, 4] },
  { name: 'Rainy Day', text: 'Puddles make the wheels slide. Slow down before you turn.', nx: 4, ny: 4, seed: 67, fares: 4, limit: 220, par: 105, bumps: 3, cars: 8, puddles: 14, rain: true },
  { name: 'Low Tank', text: 'Watch the fuel. Stop on the green pump pad to fill up.', nx: 5, ny: 4, seed: 71, fares: 5, limit: 300, par: 125, bumps: 3, cars: 8, fuel: 5200 },
  { name: 'Night Owl', text: 'Headlights only. The arrow and the small map are your friends.', nx: 5, ny: 4, seed: 83, fares: 5, limit: 270, par: 115, bumps: 3, cars: 9, night: true },
  { name: 'Festival Day', text: 'Closed streets, busy roads and two bridges.', nx: 5, ny: 5, seed: 97, fares: 5, limit: 320, par: 140, bumps: 3, cars: 12, river: 2, bridges: [1, 3, 5], works: [['h', 2, 1], ['v', 3, 3], ['h', 1, 4]], puddles: 6, fuel: 8000 },
  { name: 'Golden Meter', text: 'The longest night of the year: rain, traffic, fuel and six fares.', nx: 5, ny: 5, seed: 109, fares: 6, limit: 380, par: 200, bumps: 3, cars: 12, river: 1, bridges: [0, 2, 4], works: [['v', 1, 2], ['h', 3, 3]], puddles: 12, rain: true, night: true, fuel: 6500 },
];
const EXTRA = null;
const starRules = (level) => [`Carry all ${level.fares} passengers`, `Bump ${level.bumps} times or fewer`, `Finish in ${formatTime(level.par)} or faster`];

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
   3. Effects: particles and floating words (only decoration: they never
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
   4. The city: a grid of roads. Every block is a building, a park
   or water. Solid things are plain rectangles.
   --------------------------------------------------------- */
const ROAD = 96;                  // road width
const BLOCK = 192;                // block size
const PERIOD = ROAD + BLOCK;      // from one road to the next
const PAVE = 18;                  // pavement around a building
const R = 13;                     // the cab, for bumping, is a circle
const PEOPLE = ['Mo', 'Pia', 'Old Fen', 'Juno', 'Tavi', 'Bea', 'Ollie', 'Suki', 'Rafa', 'Nell'];
const PLACES = ['the Bakery', 'the Library', 'the Clinic', 'the Music Hall', 'the Market', 'the School', 'the Station', 'the Pool', 'the Museum', 'the Garden Shop', 'the Cinema', 'the Post Office'];
const ROOFS = ['#e9785f', '#f2b35d', '#6fa8a0', '#8a86c4', '#d98aa6', '#7fb069', '#c99a6b', '#5f8fc4'];
let S = null;

const centre = (i) => i * PERIOD + ROAD / 2;          // middle of road number i
const rect = (x, y, w, h) => ({ x, y, w, h });

/** Is there a road along this piece? Used by traffic, people and road works. */
function openPiece(level, axis, i, j) {
  if ((level.works || []).some(([a, x, y]) => a === axis && x === i && y === j)) return false;
  if (level.river !== undefined && axis === 'v' && j === level.river) return level.bridges.includes(i);
  return true;
}

/** Stopping places beside the kerb, one or two on each open road piece. */
function kerbSpots(level) {
  const spots = [];
  for (let j = 0; j <= level.ny; j++) {
    for (let i = 0; i < level.nx; i++) {
      for (const side of [-1, 1]) {
        const row = side < 0 ? j - 1 : j;
        if (row < 0 || row >= level.ny || row === level.river || !openPiece(level, 'h', i, j)) continue;
        const x = i * PERIOD + ROAD + BLOCK / 2;
        spots.push({ x, y: centre(j) + side * 26, px: x, py: centre(j) + side * 58 });
      }
    }
  }
  for (let i = 0; i <= level.nx; i++) {
    for (let j = 0; j < level.ny; j++) {
      for (const side of [-1, 1]) {
        const col = side < 0 ? i - 1 : i;
        if (col < 0 || col >= level.nx || j === level.river || !openPiece(level, 'v', i, j)) continue;
        const y = j * PERIOD + ROAD + BLOCK / 2;
        spots.push({ x: centre(i) + side * 26, y, px: centre(i) + side * 58, py: y });
      }
    }
  }
  return spots;
}

function setupLevel(level) {
  const rng = makeRandom(level.seed);
  const width = level.nx * PERIOD + ROAD;
  const height = level.ny * PERIOD + ROAD;
  const solid = [];
  const blocks = [];
  for (let j = 0; j < level.ny; j++) {
    for (let i = 0; i < level.nx; i++) {
      const x = i * PERIOD + ROAD, y = j * PERIOD + ROAD;
      const roll = rng();
      const type = j === level.river ? 'water' : roll < 0.2 ? 'park' : 'house';
      blocks.push({ x, y, type, color: ROOFS[Math.floor(rng() * ROOFS.length)], split: rng() < 0.5 });
      if (type === 'water') solid.push(rect(x, y, BLOCK, BLOCK));
      else if (type === 'park') solid.push(rect(x + 62, y + 62, 68, 68));
      else solid.push(rect(x + PAVE, y + PAVE, BLOCK - 2 * PAVE, BLOCK - 2 * PAVE));
    }
  }
  if (level.river !== undefined) {
    for (let i = 0; i <= level.nx; i++) if (!level.bridges.includes(i)) solid.push(rect(i * PERIOD, level.river * PERIOD + ROAD, ROAD, BLOCK));
  }
  const works = (level.works || []).map(([a, i, j]) => (a === 'h'
    ? rect(i * PERIOD + ROAD + BLOCK / 2 - 12, j * PERIOD, 24, ROAD)
    : rect(i * PERIOD, j * PERIOD + ROAD + BLOCK / 2 - 12, ROAD, 24)));
  solid.push(...works);

  // Choose who waits where, so that every trip is a proper drive
  const spots = kerbSpots(level);
  const far = (from, min, avoid) => {
    let best = null;
    for (let n = 0; n < 60; n++) {
      const s = spots[Math.floor(rng() * spots.length)];
      if (avoid && Math.hypot(s.x - avoid.x, s.y - avoid.y) < 120) continue;
      const d = Math.hypot(s.x - from.x, s.y - from.y);
      if (d >= min && d <= min * 2.4) return s;
      best = s;
    }
    return best;
  };
  const start = { x: PERIOD + ROAD / 2, y: centre(level.ny) - 22 };
  const pump = level.fuel ? far({ x: width / 2, y: height / 2 }, 0, start) : null;
  const fares = [];
  let at = start;
  const people = PEOPLE.slice(), places = PLACES.slice();
  for (let n = 0; n < level.fares; n++) {
    const from = far(at, 260, pump);
    const to = far(from, 420, pump);
    fares.push({
      from, to,
      who: people.splice(Math.floor(rng() * people.length), 1)[0],
      place: places.splice(Math.floor(rng() * places.length), 1)[0],
    });
    at = to;
  }
  const puddles = [];
  for (let n = 0; n < (level.puddles || 0); n++) {
    const s = spots[Math.floor(rng() * spots.length)];
    puddles.push({ x: s.x + (s.px === s.x ? (rng() - 0.5) * 120 : (s.px > s.x ? -20 : 20)), y: s.y + (s.py === s.y ? (rng() - 0.5) * 120 : (s.py > s.y ? -20 : 20)), r: 18 });
  }
  S = {
    level, width, height, solid, works, blocks, fares, pump, puddles, rng,
    car: { x: start.x, y: start.y, a: 0, v: 0, slip: 0, hurt: 0 },
    fare: 0, riding: false, wait: 0, time: 0, bumps: 0, score: 0, fuel: level.fuel || 0,
    traffic: [], mouse: null, cam: { x: 0, y: 0 }, said: '', sayTime: 0,
  };
  for (let n = 0, tries = 0; n < level.cars && tries < 400; tries++) {
    const car = newTraffic();
    if (!car || Math.hypot(car.x - start.x, car.y - start.y) < 260) continue;
    if (S.traffic.some((t) => Math.hypot(t.x - car.x, t.y - car.y) < 90)) continue;
    car.color = ['#4c6ef5', '#e8590c', '#ffffff', '#2f9e44', '#9c36b5', '#495057'][n % 6];
    S.traffic.push(car);
    n++;
  }
  S.cam = cameraGoal();
}

/* ---------- Other traffic: from crossing to crossing, keeping to the right ---------- */
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

function canDrive(level, i, j, d) {
  const [dx, dy] = DIRS[d];
  const ni = i + dx, nj = j + dy;
  if (ni < 0 || ni > level.nx || nj < 0 || nj > level.ny) return false;
  return openPiece(level, dx ? 'h' : 'v', Math.min(i, ni), Math.min(j, nj));
}

const lanePoint = (i, j, d) => ({ x: centre(i) - DIRS[d][1] * 24, y: centre(j) + DIRS[d][0] * 24 });

function newTraffic() {
  const level = S.level;
  const i = Math.floor(S.rng() * (level.nx + 1)), j = Math.floor(S.rng() * (level.ny + 1));
  const d = Math.floor(S.rng() * 4);
  if (!canDrive(level, i, j, d)) return null;
  const from = lanePoint(i, j, d);
  const ni = i + DIRS[d][0], nj = j + DIRS[d][1];
  const to = lanePoint(ni, nj, d);
  const t = 0.2 + S.rng() * 0.6;
  return { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), i: ni, j: nj, d, to, a: Math.atan2(DIRS[d][1], DIRS[d][0]), wait: 0, ghost: 0 };
}

function turnTraffic(t) {
  const options = [0, 1, 3].map((turn) => (t.d + turn) % 4).filter((d) => canDrive(S.level, t.i, t.j, d));
  t.d = options.length ? options[Math.floor(S.rng() * options.length)] : (t.d + 2) % 4;
  if (!canDrive(S.level, t.i, t.j, t.d)) t.d = [0, 1, 2, 3].find((d) => canDrive(S.level, t.i, t.j, d));
  t.i += DIRS[t.d][0];
  t.j += DIRS[t.d][1];
  t.to = lanePoint(t.i, t.j, t.d);
}

/** Is a point just in front of something heading at angle a? */
function inFront(from, a, p, reach) {
  const dx = p.x - from.x, dy = p.y - from.y;
  const ahead = dx * Math.cos(a) + dy * Math.sin(a);
  return ahead > 0 && ahead < reach && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < 22;
}

function moveTraffic(dt) {
  for (const t of S.traffic) {
    const dx = t.to.x - t.x, dy = t.to.y - t.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 3) { turnTraffic(t); continue; }
    t.a = Math.atan2(dy, dx);
    t.ghost -= dt;
    const blocked = inFront(t, t.a, S.car, 52) || (t.ghost <= 0 && S.traffic.some((o) => o !== t && inFront(t, t.a, o, 46)));
    if (blocked) {
      t.wait += dt;
      if (t.wait > 2.5) { t.ghost = 1.2; t.wait = 0; }    // nobody stays stuck for ever
      continue;
    }
    t.wait = 0;
    const step = Math.min(dist, 75 * dt);
    t.x += dx / dist * step;
    t.y += dy / dist * step;
  }
}

/* ---------------------------------------------------------
   5. Driving and rules
   --------------------------------------------------------- */
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** What the driver asks for: keys, touch buttons, or steering towards a held finger. */
function controls() {
  let steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let gas = keys.up || keys.fire ? 1 : 0;
  let brake = keys.down ? 1 : 0;
  const car = S.car;
  if (S.mouse && !steer && !gas && !brake) {
    const x = S.mouse.sx + S.cam.x, y = S.mouse.sy + S.cam.y;
    const dist = Math.hypot(x - car.x, y - car.y);
    if (dist < 34) brake = car.v > 5 ? 1 : 0;
    else {
      const diff = angleDiff(Math.atan2(y - car.y, x - car.x), car.a);
      if (Math.abs(diff) > 2.5 && dist < 130) { brake = 1; steer = diff > 0 ? -1 : 1; }
      else {
        steer = clamp(diff * 3, -1, 1);
        const want = clamp(dist * 1.3, 40, 230) * (Math.abs(diff) > 0.8 ? 0.45 : 1);
        if (car.v < want) gas = 1; else if (car.v > want + 25) brake = 1;
      }
    }
  }
  return { steer, gas, brake };
}

function hitsSolid(x, y, r = R) {
  if (x < r || y < r || x > S.width - r || y > S.height - r) return true;
  return S.solid.some((b) => Math.hypot(x - clamp(x, b.x, b.x + b.w), y - clamp(y, b.y, b.y + b.h)) < r);
}

function bump(speed) {
  const car = S.car;
  if (Math.abs(speed) < 45 || car.hurt > 0) return;
  car.hurt = 1;
  S.bumps++;
  sound.noise(0.18, 0.35, 900);
  sound.tone(110, 0.2, 'square', 0.12, 60);
  burst(car.x + Math.cos(car.a) * 16, car.y + Math.sin(car.a) * 16, '#ffe066', 12, 130, 3);
  floatText('Bump!', car.x, car.y - 24, '#ff6b6b');
}

function moveCab(dt) {
  const car = S.car;
  const { steer, gas, brake } = controls();
  const dry = !!S.level.fuel && S.fuel <= 0;             // an empty tank can only coast
  if (gas && !dry) car.v = car.v < 0 ? Math.min(0, car.v + 420 * dt) : Math.min(230, car.v + 210 * dt);
  if (brake) car.v = car.v > 0 ? Math.max(0, car.v - 430 * dt) : Math.max(dry ? 0 : -95, car.v - 150 * dt);
  if ((!gas || dry) && !brake) car.v -= car.v * Math.min(1, 0.9 * dt) + Math.sign(car.v) * Math.min(Math.abs(car.v), 14 * dt);
  car.slip -= dt;
  car.hurt -= dt;
  const grip = car.slip > 0 ? 0.25 : S.level.rain ? 0.85 : 1;
  car.a += steer * 3 * grip * clamp(Math.abs(car.v) / 70, 0, 1) * Math.sign(car.v) * dt;
  if (car.slip > 0) car.a += Math.sin(S.time * 17) * 0.8 * dt;

  const nx = car.x + Math.cos(car.a) * car.v * dt;
  const ny = car.y + Math.sin(car.a) * car.v * dt;
  const other = S.traffic.find((t) => Math.hypot(t.x - nx, t.y - ny) < 25 && Math.hypot(t.x - nx, t.y - ny) < Math.hypot(t.x - car.x, t.y - car.y));
  if (other) { bump(car.v); car.v *= -0.3; }
  else if (!hitsSolid(nx, ny)) { car.x = nx; car.y = ny; }
  else {
    // slide along a wall when only one direction is blocked
    const slideX = !hitsSolid(nx, car.y), slideY = !hitsSolid(car.x, ny);
    bump(car.v * (slideX ? Math.abs(Math.sin(car.a)) : slideY ? Math.abs(Math.cos(car.a)) : 1));
    if (slideX) { car.x = nx; car.v *= 1 - 1.5 * dt; }
    else if (slideY) { car.y = ny; car.v *= 1 - 1.5 * dt; }
    else car.v *= -0.3;
  }
  if (S.level.fuel) S.fuel = Math.max(0, S.fuel - Math.abs(car.v) * dt);
  if (car.slip <= -0.5 && Math.abs(car.v) > 90 && S.puddles.some((p) => Math.hypot(p.x - car.x, p.y - car.y) < p.r + 6)) {
    car.slip = 0.6;
    sound.noise(0.35, 0.18, 3000);
    burst(car.x, car.y, '#9fd8ff', 14, 110, 4);
  }
}

/** The place the arrow points at: passenger, destination or (when low) the pump. */
function target() {
  const fare = S.fares[S.fare];
  if (!fare) return null;
  if (S.level.fuel && S.fuel < S.level.fuel * 0.25) return S.pump;
  return S.riding ? fare.to : fare.from;
}

const near = (spot, reach) => Math.hypot(S.car.x - spot.x, S.car.y - spot.y) < reach;

function say(text) { S.said = text; S.sayTime = 3; }

function updateGame(dt) {
  S.time += dt;
  S.sayTime -= dt;
  moveCab(dt);
  moveTraffic(dt);
  const car = S.car;
  const level = S.level;
  const slow = Math.abs(car.v) < 55;

  if (S.pump && slow && near(S.pump, 40) && S.fuel < level.fuel - 1) {
    S.fuel = Math.min(level.fuel, S.fuel + level.fuel * 0.6 * dt);
    if (Math.floor(S.time * 8) !== Math.floor((S.time - dt) * 8)) sound.tone(300 + 500 * S.fuel / level.fuel, 0.06, 'sine', 0.1);
  }

  const fare = S.fares[S.fare];
  const spot = S.riding ? fare.to : fare.from;
  if (slow && near(spot, 40)) {
    S.wait += dt;
    if (S.wait >= 0.4) {
      S.wait = 0;
      if (!S.riding) {
        S.riding = true;
        S.fareStart = S.time;
        S.fareBumps = S.bumps;
        say(`${fare.who}: “To ${fare.place}, please!”`);
        sound.tone(587, 0.12, 'triangle', 0.18);
        sound.tone(880, 0.16, 'triangle', 0.18, 0, 0.1);
      } else {
        const tip = Math.max(0, Math.round(60 - (S.time - S.fareStart) * 2)) - (S.bumps - S.fareBumps) * 10;
        const pay = 100 + Math.max(0, tip);
        S.score += pay;
        S.riding = false;
        S.fare++;
        say(`${fare.who}: “${S.bumps === S.fareBumps ? 'Lovely smooth ride!' : 'Thanks for the lift.'}”`);
        floatText('+' + pay, car.x, car.y - 30, '#ffd43b');
        sound.tone(1047, 0.1, 'square', 0.1);
        sound.tone(1568, 0.22, 'square', 0.1, 0, 0.09);
        burst(car.x, car.y, '#ffd43b', 16, 150, 4);
        if (S.fare >= level.fares) return endShift();
      }
    }
  } else S.wait = 0;

  if (level.fuel && S.fuel <= 0 && Math.abs(car.v) < 2 && !(S.pump && near(S.pump, 40))) return loseShift('The tank ran dry');
  if (S.time >= level.limit) return loseShift('The shift is over');
  const goal = cameraGoal();
  S.cam.x += (goal.x - S.cam.x) * Math.min(1, 6 * dt);
  S.cam.y += (goal.y - S.cam.y) * Math.min(1, 6 * dt);
}

const starsFor = (bumps, time, level) => 1 + (bumps <= level.bumps ? 1 : 0) + (time <= level.par ? 1 : 0);

function endShift() {
  S.score += Math.max(0, Math.round((S.level.limit - S.time) * 2));
  endLevel({ stars: starsFor(S.bumps, S.time, S.level), score: S.score, title: 'Shift complete!', reason: `${formatTime(S.time)}, ${S.bumps} bump${S.bumps === 1 ? '' : 's'}` });
}

function loseShift(reason) {
  endLevel({ stars: 0, score: S.score, title: 'Back to the depot', reason: `${reason}: ${S.fare} of ${S.level.fares} passengers carried` });
}

const cameraGoal = () => ({
  x: clamp(S.car.x + Math.cos(S.car.a) * S.car.v * 0.35 - W / 2, -20, Math.max(-20, S.width - W + 20)),
  y: clamp(S.car.y + Math.sin(S.car.a) * S.car.v * 0.35 - H / 2, -20, Math.max(-20, S.height - H + 20)),
});

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress() {}
function onPointer(type, x, y) {
  if (type === 'up') S.mouse = null;
  else if (type === 'down' || S.mouse) S.mouse = { sx: x, sy: y };
}

const hudValues = () => [
  ['Fares', S.fare + '/' + S.level.fares],
  ['Time left', formatTime(Math.max(0, S.level.limit - S.time))],
  ['Takings', '$' + S.score],
  S.level.fuel ? ['Fuel', Math.round(S.fuel / S.level.fuel * 100) + '%'] : ['Bumps', S.bumps + '/' + S.level.bumps],
];

/* ---------------------------------------------------------
   6. Drawing: a toy town seen from above
   --------------------------------------------------------- */
function drawCar(c, x, y, a, color, cab, lit) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.fillStyle = 'rgba(0,0,0,.25)'; roundRect(c, -15, -8, 34, 21, 6); c.fill();
  c.fillStyle = '#1b1b1f'; for (const [wx, wy] of [[-11, -12], [7, -12], [-11, 8], [7, 8]]) c.fillRect(wx, wy, 7, 4);
  c.fillStyle = color; roundRect(c, -17, -10, 34, 20, 7); c.fill();
  c.fillStyle = '#bde0fe'; c.fillRect(3, -7, 6, 14); c.fillRect(-11, -7, 4, 14);
  c.fillStyle = lit ? '#fff3bf' : '#ffe8a1'; c.fillRect(15, -8, 3, 4); c.fillRect(15, 4, 3, 4);
  if (cab) {
    c.fillStyle = '#212529'; for (let i = 0; i < 6; i++) { c.fillRect(-12 + i * 4, i % 2 ? -10 : -8, 4, 2); c.fillRect(-12 + i * 4, i % 2 ? 6 : 8, 4, 2); }
    c.fillStyle = '#fff'; c.fillRect(-4, -5, 5, 10);
  }
  c.restore();
}

function drawPerson(c, x, y, color, wave) {
  c.fillStyle = 'rgba(0,0,0,.2)'; circle(c, x + 3, y + 4, 8); c.fill();
  c.fillStyle = color; circle(c, x, y, 8); c.fill();
  c.fillStyle = '#ffd8a8'; circle(c, x, y - 1, 5); c.fill();
  c.strokeStyle = color; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x + 6, y); c.lineTo(x + 12, y - 6 - wave); c.stroke();
}

function drawCity(c, time) {
  const level = S.level;
  c.fillStyle = '#5b6170';
  c.fillRect(0, 0, S.width, S.height);
  // lane lines and crossings
  c.strokeStyle = '#f1f3f5'; c.lineWidth = 2; c.setLineDash([14, 14]);
  c.beginPath();
  for (let i = 0; i <= level.nx; i++) for (let j = 0; j < level.ny; j++) { c.moveTo(centre(i), j * PERIOD + ROAD + 8); c.lineTo(centre(i), (j + 1) * PERIOD - 8); }
  for (let j = 0; j <= level.ny; j++) for (let i = 0; i < level.nx; i++) { c.moveTo(i * PERIOD + ROAD + 8, centre(j)); c.lineTo((i + 1) * PERIOD - 8, centre(j)); }
  c.stroke();
  c.setLineDash([]);
  for (const b of S.blocks) {
    if (b.x > S.cam.x + W || b.x + BLOCK < S.cam.x || b.y > S.cam.y + H || b.y + BLOCK < S.cam.y) continue;
    if (b.type === 'water') {
      c.fillStyle = '#3d8bd4'; c.fillRect(b.x - ROAD, b.y, BLOCK + ROAD, BLOCK);
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2;
      const drift = reduceMotion ? 0 : (time * 12) % 40;
      for (let y = 24; y < BLOCK; y += 40) for (let x = 0; x < BLOCK - 20; x += 64) { c.beginPath(); c.arc(b.x + x + drift, b.y + y, 9, 0.2, 2.9); c.stroke(); }
      continue;
    }
    c.fillStyle = '#c9ccd3'; roundRect(c, b.x, b.y, BLOCK, BLOCK, 12); c.fill();
    if (b.type === 'park') {
      c.fillStyle = '#8ccf7e'; roundRect(c, b.x + 8, b.y + 8, BLOCK - 16, BLOCK - 16, 16); c.fill();
      c.fillStyle = '#74c0fc'; roundRect(c, b.x + 66, b.y + 66, 60, 60, 24); c.fill();
      for (const [tx, ty] of [[34, 34], [156, 40], [40, 154], [152, 150], [96, 30]]) { c.fillStyle = '#2b8a3e'; circle(c, b.x + tx, b.y + ty, 15); c.fill(); c.fillStyle = '#40c057'; circle(c, b.x + tx - 4, b.y + ty - 4, 8); c.fill(); }
      continue;
    }
    const inner = BLOCK - 2 * PAVE;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(b.x + PAVE + 6, b.y + PAVE + 6, inner, inner);
    c.fillStyle = b.color; c.fillRect(b.x + PAVE, b.y + PAVE, inner, inner);
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(b.x + PAVE + 10, b.y + PAVE + 10, inner - 20, inner - 20);
    c.fillStyle = 'rgba(0,0,0,.18)';
    if (b.split) c.fillRect(b.x + BLOCK / 2 - 3, b.y + PAVE, 6, inner); else c.fillRect(b.x + PAVE, b.y + BLOCK / 2 - 3, inner, 6);
    c.fillStyle = '#f8f9fa'; c.fillRect(b.x + PAVE + 24, b.y + PAVE + 28, 22, 16); c.fillRect(b.x + PAVE + 104, b.y + PAVE + 100, 26, 20);
  }
  // bridge rails
  if (level.river !== undefined) {
    c.fillStyle = '#e8c39e';
    for (const i of level.bridges) { const y = level.river * PERIOD + ROAD; c.fillRect(i * PERIOD - 4, y, 7, BLOCK); c.fillRect(i * PERIOD + ROAD - 3, y, 7, BLOCK); }
  }
  for (const w of S.works) {
    c.fillStyle = '#212529'; c.fillRect(w.x, w.y, w.w, w.h);
    c.fillStyle = '#ff922b';
    const across = w.w > w.h;
    for (let n = 0; n < (across ? w.w : w.h); n += 24) { if (across) c.fillRect(w.x + n, w.y + 3, 12, w.h - 6); else c.fillRect(w.x + 3, w.y + n, w.w - 6, 12); }
  }
  for (const p of S.puddles) {
    c.fillStyle = 'rgba(116,192,252,.7)'; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * 0.7, 0.4, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.6)'; circle(c, p.x - 6, p.y - 4, 3); c.fill();
  }
  if (S.pump) {
    const p = S.pump;
    c.fillStyle = 'rgba(64,192,87,.55)'; circle(c, p.x, p.y, 34); c.fill();
    c.fillStyle = '#2b8a3e'; roundRect(c, p.px - 11, p.py - 14, 22, 28, 4); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'center'; c.fillText('FUEL', p.px, p.py + 4);
  }
}

function drawArrow(c, x, y, a, color) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.fillStyle = color; c.strokeStyle = '#212529'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(14, 0); c.lineTo(-6, -11); c.lineTo(-1, 0); c.lineTo(-6, 11); c.closePath(); c.fill(); c.stroke();
  c.restore();
}

function drawMap(c) {
  const size = 104, s = size / Math.max(S.width, S.height);
  const x = W - S.width * s - 10, y = 10;
  c.fillStyle = 'rgba(33,37,41,.8)'; roundRect(c, x - 5, y - 5, S.width * s + 10, S.height * s + 10, 8); c.fill();
  c.fillStyle = '#adb5bd'; c.fillRect(x, y, S.width * s, S.height * s);
  for (const b of S.blocks) { c.fillStyle = b.type === 'water' ? '#3d8bd4' : b.type === 'park' ? '#69a85c' : '#495057'; c.fillRect(x + b.x * s, y + b.y * s, BLOCK * s, BLOCK * s); }
  c.fillStyle = '#ff922b'; for (const w of S.works) c.fillRect(x + w.x * s, y + w.y * s, Math.max(3, w.w * s), Math.max(3, w.h * s));
  if (S.pump) { c.fillStyle = '#51cf66'; circle(c, x + S.pump.x * s, y + S.pump.y * s, 3); c.fill(); }
  const t = target();
  if (t) { c.fillStyle = '#ff6b9d'; circle(c, x + t.x * s, y + t.y * s, 4.5); c.fill(); }
  c.fillStyle = '#ffd43b'; circle(c, x + S.car.x * s, y + S.car.y * s, 3.5); c.fill();
}

function drawGame(c, time) {
  const level = S.level;
  c.fillStyle = '#2f9e44';
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(-Math.round(S.cam.x), -Math.round(S.cam.y));
  drawCity(c, time);
  const wave = reduceMotion ? 3 : Math.sin(time * 8) * 4;
  const fare = S.fares[S.fare];
  if (fare) {
    const spot = S.riding ? fare.to : fare.from;
    const color = S.riding ? '#ff6b9d' : '#ffd43b';
    const pulse = reduceMotion ? 0 : Math.sin(time * 5) * 3;
    c.fillStyle = S.riding ? 'rgba(255,107,157,.35)' : 'rgba(255,212,59,.35)'; circle(c, spot.x, spot.y, 34 + pulse); c.fill();
    c.strokeStyle = color; c.lineWidth = 3; circle(c, spot.x, spot.y, 34 + pulse); c.stroke();
    if (S.wait > 0) { c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.arc(spot.x, spot.y, 27, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * S.wait / 0.4); c.stroke(); }
    if (!S.riding) drawPerson(c, spot.px, spot.py, '#d6336c', wave);
    else { c.fillStyle = '#d6336c'; c.fillRect(spot.px - 2, spot.py - 22, 3, 24); c.beginPath(); c.moveTo(spot.px, spot.py - 22); c.lineTo(spot.px + 18, spot.py - 16); c.lineTo(spot.px, spot.py - 9); c.fill(); }
  }
  for (const t of S.traffic) drawCar(c, t.x, t.y, t.a, t.color, false, level.night);
  drawCar(c, S.car.x, S.car.y, S.car.a, '#ffc61a', true, level.night);
  drawEffects(c);
  c.restore();

  if (level.night) {
    const x = S.car.x - S.cam.x + Math.cos(S.car.a) * 60, y = S.car.y - S.cam.y + Math.sin(S.car.a) * 60;
    const dark = c.createRadialGradient(x, y, 60, x, y, 250);
    dark.addColorStop(0, 'rgba(8,10,40,0)'); dark.addColorStop(1, 'rgba(8,10,40,.82)');
    c.fillStyle = dark; c.fillRect(0, 0, W, H);
  }
  if (level.rain) {
    c.strokeStyle = 'rgba(200,225,255,.35)'; c.lineWidth = 1; c.beginPath();
    const fall = reduceMotion ? 0 : time * 420;
    for (let i = 0; i < 70; i++) { const x = (i * 83) % W, y = (i * 137 + fall) % H; c.moveTo(x, y); c.lineTo(x - 5, y + 16); }
    c.stroke();
  }

  const t = target();
  if (t) {
    const sx = S.car.x - S.cam.x, sy = S.car.y - S.cam.y;
    const a = Math.atan2(t.y - S.car.y, t.x - S.car.x);
    if (Math.hypot(t.x - S.car.x, t.y - S.car.y) > 90) drawArrow(c, sx + Math.cos(a) * 46, sy + Math.sin(a) * 46, a, t === S.pump ? '#51cf66' : S.riding ? '#ff6b9d' : '#ffd43b');
  }
  drawMap(c);
  if (fare) {
    let text = S.riding ? `Take ${fare.who} to ${fare.place}` : `${fare.who} is waiting`;
    if (t === S.pump && S.pump) text = 'Low fuel! Go to the pump';
    if (S.sayTime > 0) text = S.said;
    c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center';
    const wide = Math.min(W - 16, c.measureText(text).width + 28);
    c.fillStyle = 'rgba(33,37,41,.85)'; roundRect(c, W / 2 - wide / 2, H - 42, wide, 30, 15); c.fill();
    c.fillStyle = '#fff'; c.fillText(text, W / 2, H - 22, W - 40);
  }
}

/* ---------------------------------------------------------
   7. Saving: unlocked level, stars and best score per level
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
   8. Screens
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
   9. Input: keyboard, on-screen buttons and the canvas itself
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
   10. Canvas size: as large as fits, sharp on high-density screens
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
