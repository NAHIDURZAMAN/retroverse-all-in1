/* =========================================================
   90 · Siren Chase: game.js
   Drive the patrol car through the town and make every runaway
   pull over. Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building the town
             → patrol car, runaways and traffic → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'siren-chase', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };
const TILE = 72;
const COLS = 13;
const ROWS = 17;

/* ---------------------------------------------------------
   Levels. cols and rows are the tiles where streets run; cuts
   removes one block of street: [x1, y1, x2, y2] (the two
   crossings stay, the road between them becomes buildings).
     runners: cars to stop · flee: their speed · hold: seconds of
     close following that fill the pull-over meter · traffic:
     other cars · blocks: roadblocks you carry · limit: seconds
     until they get away · par: seconds for a star · bumps: how
     many traffic bumps still earn a star · wits: how cleverly
     the runaway chooses (0–1)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Call', text: 'Stay close to the red car to fill the pull-over meter. A bump from you fills it faster.', cols: [1, 6, 11], rows: [1, 8, 15], cuts: [], runners: 1, flee: 118, hold: 4, traffic: 0, blocks: 0, limit: 120, par: 30, bumps: 2, wits: 0.3 },
  { name: 'Market Streets', text: 'Other drivers are out. Bumping them costs you a star.', cols: [1, 4, 8, 11], rows: [1, 6, 11, 15], cuts: [], runners: 1, flee: 128, hold: 4, traffic: 4, blocks: 0, limit: 120, par: 35, bumps: 3, wits: 0.4 },
  { name: 'Roadblock', text: 'Press X (or 🚧) to set a barrier behind a crossing. The runaway cannot drive through it.', cols: [1, 6, 11], rows: [1, 5, 10, 15], cuts: [], runners: 1, flee: 142, hold: 4.5, traffic: 4, blocks: 3, limit: 120, par: 40, bumps: 3, wits: 0.5 },
  { name: 'The Long Park', text: 'A big park cuts the town in two. Choose your side well.', cols: [1, 4, 8, 11], rows: [1, 5, 11, 15], cuts: [[4, 5, 4, 11], [8, 5, 8, 11]], runners: 1, flee: 150, hold: 4.5, traffic: 5, blocks: 2, limit: 130, par: 40, bumps: 3, wits: 0.6 },
  { name: 'Double Trouble', text: 'Two runaways, one after the other.', cols: [1, 4, 8, 11], rows: [1, 5, 9, 15], cuts: [[4, 9, 4, 15]], runners: 2, flee: 148, hold: 4, traffic: 5, blocks: 3, limit: 170, par: 60, bumps: 4, wits: 0.6 },
  { name: 'Old Quarter', text: 'Narrow turns everywhere. Watch the minimap.', cols: [1, 3, 6, 9, 11], rows: [1, 4, 8, 12, 15], cuts: [[3, 4, 6, 4], [6, 8, 9, 8], [3, 12, 6, 12], [9, 4, 9, 8]], runners: 1, flee: 162, hold: 4.5, traffic: 6, blocks: 2, limit: 140, par: 50, bumps: 4, wits: 0.75 },
  { name: 'Rush Hour', text: 'The streets are full. Weave, do not crash.', cols: [1, 4, 8, 11], rows: [1, 4, 8, 12, 15], cuts: [[1, 8, 4, 8]], runners: 2, flee: 158, hold: 4, traffic: 11, blocks: 3, limit: 190, par: 75, bumps: 6, wits: 0.7 },
  { name: 'Night Shift', text: 'It is dark. Your lights show only the street around you.', cols: [1, 4, 8, 11], rows: [1, 6, 10, 15], cuts: [[4, 6, 8, 6]], runners: 2, flee: 165, hold: 4.5, traffic: 6, blocks: 3, limit: 190, par: 70, bumps: 6, wits: 0.8, night: true },
  { name: 'Getaway Artists', text: 'Three runaways, and they know the town.', cols: [1, 3, 6, 9, 11], rows: [1, 5, 8, 11, 15], cuts: [[3, 1, 3, 5], [9, 11, 9, 15], [6, 5, 6, 8]], runners: 3, flee: 170, hold: 4, traffic: 7, blocks: 4, limit: 260, par: 105, bumps: 7, wits: 0.85 },
  { name: 'City Finale', text: 'Night, traffic and three very fast cars. Use everything.', cols: [1, 4, 8, 11], rows: [1, 4, 8, 12, 15], cuts: [[4, 4, 8, 4], [8, 8, 11, 8], [4, 12, 4, 15]], runners: 3, flee: 178, hold: 4, traffic: 9, blocks: 5, limit: 270, par: 120, bumps: 10, wits: 0.95, night: true },
];
const EXTRA = null;
const starRules = (level) => [`Stop ${level.runners === 1 ? 'the runaway' : 'all ' + level.runners + ' runaways'}`, `Bump other cars at most ${level.bumps} times`, `Finish in ${formatTime(level.par)} or faster`];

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
   Building the town
   --------------------------------------------------------- */
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const RADIUS = 15;               // of every car
const COP_SPEED = 215;
const TURBO_SPEED = 320;
let S = null;                    // everything about the level being played
const touchAim = { on: false, x: 0, y: 0 };

function buildTown(level) {
  const road = [];
  for (let y = 0; y < ROWS; y++) road.push(new Array(COLS).fill(false));
  const x0 = level.cols[0], x1 = level.cols[level.cols.length - 1];
  const y0 = level.rows[0], y1 = level.rows[level.rows.length - 1];
  for (const x of level.cols) for (let y = y0; y <= y1; y++) road[y][x] = true;
  for (const y of level.rows) for (let x = x0; x <= x1; x++) road[y][x] = true;
  for (const [ax, ay, bx, by] of level.cuts) {
    for (let x = ax + 1; x < bx; x++) road[ay][x] = false;
    for (let y = ay + 1; y < by; y++) road[y][ax] = false;
  }
  return road;
}

const isRoad = (x, y) => y >= 0 && y < ROWS && x >= 0 && x < COLS && S.road[y][x];
const isBlocked = (x, y) => S.barriers.some((b) => b.x === x && b.y === y);
const tileOf = (v) => Math.floor(v / TILE);
const centre = (t) => (t + 0.5) * TILE;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Steps along the streets from one tile to every other (breadth-first search). */
function distances(tx, ty) {
  const d = [];
  for (let y = 0; y < ROWS; y++) d.push(new Array(COLS).fill(-1));
  if (!isRoad(tx, ty)) return d;
  d[ty][tx] = 0;
  const queue = [[tx, ty]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    for (const [dx, dy] of DIRS) {
      if (isRoad(x + dx, y + dy) && d[y + dy][x + dx] < 0) {
        d[y + dy][x + dx] = d[y][x] + 1;
        queue.push([x + dx, y + dy]);
      }
    }
  }
  return d;
}

/** A car that drives by itself from tile centre to tile centre. */
function railCar(tx, ty, speed, color) {
  return { x: centre(tx), y: centre(ty), tx, ty, nx: tx, ny: ty, px: tx, py: ty, angle: 0, speed, color, ox: 0, oy: 0, wait: 0 };
}

/** A street tile far away (in street steps) from the patrol car. */
function farTile(min) {
  const d = distances(tileOf(S.cop.x), tileOf(S.cop.y));
  const all = [];
  let best = 0;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) best = Math.max(best, d[y][x]);
  const need = Math.min(min, best);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (d[y][x] >= need) all.push([x, y]);
  return pick(all);
}

function newRunner() {
  const [x, y] = farTile(10);
  S.runner = railCar(x, y, S.level.flee, ['#e5484d', '#f97316', '#d946ef'][S.caught % 3]);
  S.meter = 0;
}

function setupLevel(level) {
  S = {
    level, road: null, barriers: [], traffic: [], runner: null, caught: 0, meter: 0,
    cop: { x: 0, y: 0, angle: 0, speed: 0 }, time: 0, bumps: 0, turbo: 1, blocks: level.blocks,
    bumpCool: 0, ramCool: 0, boost: 0, stun: 0, flash: 0, sirenBeat: 0, message: '', messageTime: 0,
  };
  S.road = buildTown(level);
  S.cop.x = centre(level.cols[0]);
  S.cop.y = centre(level.rows[level.rows.length - 1]);
  S.cop.angle = -Math.PI / 2;
  newRunner();
  for (let i = 0; i < level.traffic; i++) {
    const [x, y] = farTile(5);
    S.traffic.push(railCar(x, y, rand(55, 90), pick(['#8ecae6', '#ffd166', '#90be6d', '#cdb4db', '#f1faee'])));
  }
}

/* ---------------------------------------------------------
   Patrol car, runaways and traffic
   --------------------------------------------------------- */

/** Where the player wants to go: arrows/WASD, or towards a held finger or mouse button. */
function wantedDirection() {
  let x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (!x && !y && touchAim.on) {
    const cam = camera();
    const dx = touchAim.x + cam.x - S.cop.x;
    const dy = touchAim.y + cam.y - S.cop.y;
    const len = Math.hypot(dx, dy);
    if (len > 18) { x = dx / len; y = dy / len; }
  }
  return { x, y, on: x !== 0 || y !== 0 };
}

const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function moveCop(dt) {
  const cop = S.cop;
  const want = wantedDirection();
  const turbo = keys.fire && S.turbo > 0 && want.on;
  S.turbo = clamp(S.turbo + (turbo ? -0.45 : 0.12) * dt, 0, 1);
  let target = 0;
  if (want.on) {
    const a = Math.atan2(want.y, want.x);
    const diff = angleDiff(a, cop.angle);
    cop.angle += clamp(diff, -11 * dt, 11 * dt);
    target = (turbo ? TURBO_SPEED : COP_SPEED) * clamp(Math.cos(diff), 0.3, 1);
  }
  cop.speed += clamp(target - cop.speed, -700 * dt, 600 * dt);
  cop.x += Math.cos(cop.angle) * cop.speed * dt;
  cop.y += Math.sin(cop.angle) * cop.speed * dt;
  if (want.on) laneAssist(cop, want, dt);
  collideTown(cop);
}

/** Steering into a side street: gently pull the car to the middle of the opening. */
function laneAssist(car, want, dt) {
  const tx = tileOf(car.x), ty = tileOf(car.y);
  const step = 90 * dt;
  if (Math.abs(want.x) > 0.8 && isRoad(tx + Math.sign(want.x), ty)) car.y += clamp(centre(ty) - car.y, -step, step);
  if (Math.abs(want.y) > 0.8 && isRoad(tx, ty + Math.sign(want.y))) car.x += clamp(centre(tx) - car.x, -step, step);
}

/** Pushes a car out of any building it has entered. */
function collideTown(car) {
  const tx = tileOf(car.x), ty = tileOf(car.y);
  for (let y = ty - 1; y <= ty + 1; y++) {
    for (let x = tx - 1; x <= tx + 1; x++) {
      if (isRoad(x, y)) continue;
      const px = clamp(car.x, x * TILE, (x + 1) * TILE);
      const py = clamp(car.y, y * TILE, (y + 1) * TILE);
      const dx = car.x - px, dy = car.y - py;
      const d = Math.hypot(dx, dy);
      if (d < RADIUS && d > 0) {
        car.x = px + dx / d * RADIUS;
        car.y = py + dy / d * RADIUS;
      }
    }
  }
}

/** At a crossing: pick the next tile. The runaway prefers streets far from the patrol car. */
function chooseNext(car, fleeing, copDist) {
  let options = DIRS.map(([dx, dy]) => [car.tx + dx, car.ty + dy]).filter(([x, y]) => isRoad(x, y) && !isBlocked(x, y));
  const forward = options.filter(([x, y]) => x !== car.px || y !== car.py);
  let choice = null;
  if (fleeing) {
    const near = copDist[car.ty][car.tx];
    // turns back only when the patrol car is just ahead or the way is shut
    const ahead = forward.length === 1 && near >= 0 && near <= 4 && copDist[forward[0][1]][forward[0][0]] < near;
    if (forward.length && !ahead) options = forward;
    let best = -1e9;
    for (const [x, y] of options) {
      let score = copDist[y][x] * S.level.wits * 3 + rand(0, 2.2);
      const exits = DIRS.filter(([dx, dy]) => isRoad(x + dx, y + dy)).length;
      if (exits > 2) score += 0.3;
      if (score > best) { best = score; choice = [x, y]; }
    }
  } else {
    if (forward.length) options = forward;
    if (options.length) choice = pick(options);
  }
  car.px = car.tx;
  car.py = car.ty;
  if (choice) { car.nx = choice[0]; car.ny = choice[1]; }
}

function moveRail(car, speed, dt, fleeing, copDist) {
  let left = speed * dt;
  for (let guard = 0; guard < 4 && left > 0; guard++) {
    // A barrier was dropped in front: go back
    if (isBlocked(car.nx, car.ny) && (car.nx !== car.tx || car.ny !== car.ty)) {
      const bx = car.tx, by = car.ty;
      car.tx = car.nx; car.ty = car.ny; car.nx = bx; car.ny = by;
      if (isBlocked(car.nx, car.ny)) { car.tx = car.nx; car.ty = car.ny; car.nx = bx; car.ny = by; return; }
    }
    const gx = centre(car.nx), gy = centre(car.ny);
    const d = Math.hypot(gx - car.x, gy - car.y);
    if (d > 0.01) car.angle = Math.atan2(gy - car.y, gx - car.x);
    if (d > left) {
      car.x += (gx - car.x) / d * left;
      car.y += (gy - car.y) / d * left;
      return;
    }
    car.x = gx; car.y = gy; left -= d;
    car.tx = car.nx; car.ty = car.ny;
    chooseNext(car, fleeing, copDist);
    if (car.nx === car.tx && car.ny === car.ty) return;
  }
}

/** Town drivers keep to the right-hand side, so there is room to pass them. */
function keepRight(car, dt) {
  const k = Math.min(1, dt * 6);
  car.ox += (-Math.sin(car.angle) * 19 - car.ox) * k;
  car.oy += (Math.cos(car.angle) * 19 - car.oy) * k;
}
const body = (car) => ({ x: car.x + car.ox, y: car.y + car.oy, angle: car.angle });

function say(text) {
  S.message = text;
  S.messageTime = 2;
}

function dropBarrier() {
  if (game.state !== 'playing' || !S.blocks) return false;
  const x = tileOf(S.cop.x), y = tileOf(S.cop.y);
  const r = S.runner;
  if (!isRoad(x, y) || isBlocked(x, y) || (Math.abs(centre(x) - r.x) < TILE * 0.8 && Math.abs(centre(y) - r.y) < TILE * 0.8)) { sound.tone(150, 0.12, 'square', 0.1); return false; }
  S.blocks--;
  S.barriers.push({ x, y, life: 14 });
  say('Roadblock set');
  sound.noise(0.15, 0.3, 700);
  return true;
}

function bumpInto(car) {
  const cop = S.cop;
  const d = dist(cop, car) || 1;
  cop.x += (cop.x - car.x) / d * 6;
  cop.y += (cop.y - car.y) / d * 6;
  collideTown(cop);
}

function updateGame(dt) {
  S.time += dt;
  for (const k of ['bumpCool', 'ramCool', 'boost', 'stun', 'flash', 'messageTime']) S[k] = Math.max(0, S[k] - dt);
  for (let i = S.barriers.length - 1; i >= 0; i--) if ((S.barriers[i].life -= dt) <= 0) S.barriers.splice(i, 1);
  moveCop(dt);

  const copDist = distances(tileOf(S.cop.x), tileOf(S.cop.y));
  const r = S.runner;
  moveRail(r, r.speed * (S.boost > 0 ? 1.18 : 1) * (S.stun > 0 ? 0.45 : 1), dt, true, copDist);
  for (const c of S.traffic) {
    c.wait = Math.max(0, c.wait - dt);
    moveRail(c, c.wait > 0 ? 0 : c.speed, dt, false, copDist);
    keepRight(c, dt);
    // A car that was just bumped waits, and cannot be bumped again until it drives on
    const at = body(c);
    if (c.wait <= 0 && dist(S.cop, at) < RADIUS * 2 - 3) {
      bumpInto(at);
      c.wait = 1.8;
      if (S.bumpCool <= 0) {
        S.bumps++;
        S.bumpCool = 1.2;
        S.cop.speed *= 0.35;
        say('Careful! Traffic bump');
        burst(at.x, at.y, c.color, 10);
        sound.noise(0.2, 0.35, 900);
      }
    }
  }

  const gap = dist(S.cop, r);
  if (gap < RADIUS * 2 + 2) {
    bumpInto(r);
    if (S.ramCool <= 0) {
      S.ramCool = 1.3;
      S.stun = 0.5;
      S.boost = 0;
      S.meter += 0.22;
      S.cop.speed *= 0.5;
      burst((r.x + S.cop.x) / 2, (r.y + S.cop.y) / 2, '#ffe066', 12);
      sound.noise(0.18, 0.4, 1400);
    }
  }
  if (gap < 100) S.meter += dt / S.level.hold * (gap < 60 ? 1.3 : 1);
  else if (gap > 190 && S.meter < 1) S.meter = Math.max(0, S.meter - dt * 0.05);

  if ((S.sirenBeat -= dt) <= 0) {
    S.sirenBeat = 0.45;
    S.flash = 0.22;
    if (gap < 300) sound.tone(S.time % 0.9 < 0.45 ? 660 : 880, 0.3, 'sine', 0.05);
  }

  if (S.meter >= 1) {
    S.caught++;
    burst(r.x, r.y, '#7cf29a', 30, 180, 5);
    floatText('Pulled over!', W / 2, 200, '#7cf29a');
    if (S.caught >= S.level.runners) {
      S.meter = 1;
      finishLevel(true);
      return;
    }
    sound.win();
    say(`Another runaway! ${S.level.runners - S.caught} to go`);
    newRunner();
  } else if (S.time >= S.level.limit) {
    finishLevel(false);
  }
}

const starsFor = (bumps, time, level) => 1 + (bumps <= level.bumps ? 1 : 0) + (time <= level.par ? 1 : 0);

function finishLevel(won) {
  const stars = won ? starsFor(S.bumps, S.time, S.level) : 0;
  const score = S.caught * 1000 + (won ? Math.max(0, S.level.limit - S.time) * 20 + S.blocks * 100 - S.bumps * 100 : 0);
  endLevel({
    stars, score,
    title: won ? 'Case closed!' : 'They got away',
    reason: won ? `Stopped in ${formatTime(S.time)} with ${S.bumps} traffic bump${S.bumps === 1 ? '' : 's'}.` : 'The runaway slipped out of town. Try a new plan.',
  });
}

/* ---------- Controls ---------- */
const onKey = (key) => {
  if (key === 'x' || key === 'e') { dropBarrier(); return true; }
  return false;
};
function onPress(action) { if (action === 'block') dropBarrier(); }
function onRelease() { touchAim.on = false; }
function onPointer(type, x, y, kind) {
  if (type === 'down') touchAim.on = true;
  if (type === 'up') touchAim.on = false;
  touchAim.x = x;
  touchAim.y = y;
}
const hudValues = () => [['Time', formatTime(Math.max(0, S.level.limit - S.time))], ['Stopped', S.caught + '/' + S.level.runners], ['Bumps', S.bumps], ['Blocks', S.blocks]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function camera() {
  return { x: clamp(S.cop.x - W / 2, 0, COLS * TILE - W), y: clamp(S.cop.y - H / 2, 0, ROWS * TILE - H) };
}

const ROOFS = ['#3d4a6b', '#4a3f6b', '#2f5a66', '#5a4256'];

function drawTile(c, x, y) {
  const px = x * TILE, py = y * TILE;
  if (isRoad(x, y)) {
    c.fillStyle = '#2b303b';
    c.fillRect(px, py, TILE + 1, TILE + 1);
    c.fillStyle = '#7d879c';
    if (!isRoad(x - 1, y)) c.fillRect(px, py, 4, TILE);
    if (!isRoad(x + 1, y)) c.fillRect(px + TILE - 4, py, 4, TILE);
    if (!isRoad(x, y - 1)) c.fillRect(px, py, TILE, 4);
    if (!isRoad(x, y + 1)) c.fillRect(px, py + TILE - 4, TILE, 4);
    const across = isRoad(x - 1, y) && isRoad(x + 1, y);
    const down = isRoad(x, y - 1) && isRoad(x, y + 1);
    c.fillStyle = '#c9b458';
    if (across && !down) for (let i = 8; i < TILE; i += 30) c.fillRect(px + i, py + TILE / 2 - 2, 16, 4);
    if (down && !across) for (let i = 8; i < TILE; i += 30) c.fillRect(px + TILE / 2 - 2, py + i, 4, 16);
    return;
  }
  const h = (x * 7 + y * 13) % 11;
  if (h < 2) {                                   // a little garden
    c.fillStyle = '#2f6b45'; c.fillRect(px, py, TILE + 1, TILE + 1);
    c.fillStyle = '#47935c';
    circle(c, px + 22, py + 24, 14); c.fill();
    circle(c, px + 50, py + 46, 17); c.fill();
    return;
  }
  c.fillStyle = '#1b2033'; c.fillRect(px, py, TILE + 1, TILE + 1);
  c.fillStyle = ROOFS[h % 4];
  roundRect(c, px + 5, py + 5, TILE - 10, TILE - 10, 6); c.fill();
  c.fillStyle = S.level.night && h % 3 === 0 ? '#ffd97a' : 'rgba(255,255,255,.18)';
  c.fillRect(px + 16, py + 16, 14, 10);
  c.fillRect(px + 42, py + 44, 14, 10);
}

function drawCar(c, car, color, kind) {
  c.save();
  c.translate(car.x, car.y);
  c.rotate(car.angle);
  c.fillStyle = 'rgba(0,0,0,.35)'; roundRect(c, -18, -9, 39, 23, 7); c.fill();
  c.fillStyle = '#0d0f16';
  for (const [wx, wy] of [[-13, -13], [8, -13], [-13, 9], [8, 9]]) c.fillRect(wx, wy, 9, 4);
  c.fillStyle = color; roundRect(c, -19, -11, 38, 22, 7); c.fill();
  c.fillStyle = '#12233f'; roundRect(c, -8, -8, 18, 16, 4); c.fill();
  c.fillStyle = color; c.fillRect(-4, -7, 9, 14);
  c.fillStyle = '#fff3b0'; c.fillRect(16, -9, 3, 5); c.fillRect(16, 4, 3, 5);
  if (kind === 'cop') {
    c.fillStyle = '#10131c'; c.fillRect(-19, -11, 8, 22); c.fillRect(11, -11, 4, 22);
    const red = reduceMotion || S.time % 0.9 < 0.45;
    c.fillStyle = red ? '#ff4d4d' : '#7a2330'; c.fillRect(-3, -8, 6, 8);
    c.fillStyle = red && !reduceMotion ? '#23417a' : '#4d9bff'; c.fillRect(-3, 0, 6, 8);
  }
  c.restore();
}

function drawGame(c, time) {
  const cam = camera();
  c.fillStyle = '#10131c';
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(-cam.x, -cam.y);
  for (let y = tileOf(cam.y); y <= tileOf(cam.y + H) && y < ROWS; y++) {
    for (let x = tileOf(cam.x); x <= tileOf(cam.x + W) && x < COLS; x++) drawTile(c, x, y);
  }
  for (const b of S.barriers) {
    c.save();
    c.translate(centre(b.x), centre(b.y));
    c.globalAlpha = b.life < 3 ? 0.55 : 1;
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#fff' : '#ff7a1a';
      c.fillRect(-30 + i * 10, -6, 10, 12);
    }
    c.fillStyle = '#c4c9d6'; c.fillRect(-26, 6, 5, 9); c.fillRect(21, 6, 5, 9);
    c.restore();
  }
  for (const t of S.traffic) drawCar(c, body(t), t.color);
  const r = S.runner;
  drawCar(c, r, r.color);
  c.strokeStyle = '#fff'; c.lineWidth = 2;
  circle(c, r.x, r.y, 26); c.stroke();
  c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(r.x - 28, r.y - 40, 56, 8);
  c.fillStyle = '#7cf29a'; c.fillRect(r.x - 27, r.y - 39, 54 * clamp(S.meter, 0, 1), 6);
  drawCar(c, S.cop, '#f4f6fb', 'cop');
  c.restore();

  if (S.level.night) {
    const g = c.createRadialGradient(S.cop.x - cam.x, S.cop.y - cam.y, 70, S.cop.x - cam.x, S.cop.y - cam.y, 330);
    g.addColorStop(0, 'rgba(5,6,18,0)');
    g.addColorStop(1, 'rgba(5,6,18,.88)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  if (S.flash > 0 && !reduceMotion) {
    c.fillStyle = S.time % 0.9 < 0.45 ? 'rgba(255,60,60,.14)' : 'rgba(70,140,255,.14)';
    c.fillRect(0, 0, W, 10); c.fillRect(0, H - 10, W, 10);
  }
  drawArrow(c, cam, time);
  drawMiniMap(c);

  c.fillStyle = 'rgba(0,0,0,.55)'; roundRect(c, 12, H - 30, 130, 18, 9); c.fill();
  c.fillStyle = '#4dd6ff'; roundRect(c, 14, H - 28, Math.max(8, 126 * S.turbo), 14, 7); c.fill();
  c.fillStyle = '#fff'; c.font = 'bold 12px ' + INFO.font; c.textAlign = 'left'; c.fillText('TURBO', 16, H - 36);
  if (S.messageTime > 0) {
    c.font = 'bold 20px ' + INFO.font; c.textAlign = 'center';
    c.fillStyle = 'rgba(0,0,0,.65)'; roundRect(c, W / 2 - 170, 14, 340, 34, 10); c.fill();
    c.fillStyle = '#fff'; c.fillText(S.message, W / 2, 37);
  }
}

/** An arrow at the edge of the screen when the runaway is out of sight. */
function drawArrow(c, cam, time) {
  const x = S.runner.x - cam.x, y = S.runner.y - cam.y;
  if (x > 0 && x < W && y > 0 && y < H) return;
  c.save();
  c.translate(clamp(x, 28, W - 28), clamp(y, 70, H - 70));
  c.rotate(Math.atan2(y - H / 2, x - W / 2));
  const s = reduceMotion ? 1 : 1 + Math.sin(time * 8) * 0.12;
  c.scale(s, s);
  c.fillStyle = S.runner.color; c.strokeStyle = '#fff'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(18, 0); c.lineTo(-10, -13); c.lineTo(-10, 13); c.closePath(); c.fill(); c.stroke();
  c.restore();
}

function drawMiniMap(c) {
  const s = 7, ox = W - COLS * s - 10, oy = H - ROWS * s - 10;
  c.fillStyle = 'rgba(8,10,20,.75)';
  c.fillRect(ox - 3, oy - 3, COLS * s + 6, ROWS * s + 6);
  c.fillStyle = '#8a93ab';
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (S.road[y][x]) c.fillRect(ox + x * s, oy + y * s, s, s);
  const dot = (car, color, r) => { c.fillStyle = color; circle(c, ox + car.x / TILE * s, oy + car.y / TILE * s, r); c.fill(); };
  dot(S.runner, '#ff5252', 4.5);
  dot(S.cop, '#4dd6ff', 4);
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
