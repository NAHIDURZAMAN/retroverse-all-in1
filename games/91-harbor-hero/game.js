/* =========================================================
   91 · Harbor Hero: game.js
   Drive an amphibious rescue rover around one open harbor town
   and do every job on the list. Nobody gets hurt.
   Plain JavaScript and canvas, no libraries.

   Sections: town and levels → helpers and sound → building the day
             → rover, jobs and carts → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'harbor-hero', font: '"Verdana", "Noto Sans", "Segoe UI", sans-serif' };
const TILE = 64;

/* ---------------------------------------------------------
   The harbor town, the same every day:
     # house (solid)   . street   , grass   = wooden pier   ~ water
   --------------------------------------------------------- */
const TOWN = [
  '################',
  '#,,....,,....,,#',
  '#,##.##..##.##,#',
  '#.##.##..##.##.#',
  '#..............#',
  '#.##.,,,,,,.##.#',
  '#.##.,~~~~,.##.#',
  '#....,~~~~,....#',
  '#,##.,,,,,,.##.#',
  '#..............#',
  '~~~=~~~~~~~=~~~~',
  '~~~=~~~~~~~=~~~~',
  '#..............#',
  '#.##.##,,##.##.#',
  '#.##.##,,##.##.#',
  '#..............#',
  '#,,,==,,,,==,,,#',
  '~~~~==~~~~==~~~~',
  '~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~~~',
];
const COLS = TOWN[0].length;
const ROWS = TOWN.length;

/* Fixed places (tile coordinates) */
const PLACES = {
  start: [7, 9],
  clinic: [1, 4],       // swimmers go here
  pharmacy: [14, 9],    // medicine comes from here
  pond: [7, 5],         // ducklings go here
  dock: [4, 16],        // drifting boats are towed here
};

/* ---------------------------------------------------------
   Levels. Job lists are tile coordinates:
     meds: houses that need medicine · swim: people in the water
     fires: things that smoke · ducks: lost ducklings
     lamps: broken street lamps · boats: drifting boats
   carts: street traffic · limit: seconds in the day · par:
   seconds for a star · bumps: cart bumps that still earn a star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Shift', text: 'Fetch medicine at the pharmacy and drive it to the house with the flag. Follow the arrows.', meds: [[4, 7]], carts: 0, limit: 120, par: 15, bumps: 2 },
  { name: 'Splash!', text: 'Your rover floats. Pick up swimmers and take them to the clinic.', swim: [[8, 7], [1, 10], [8, 18]], carts: 0, limit: 150, par: 40, bumps: 2 },
  { name: 'Hot Chestnuts', text: 'Stop near smoke and the hose sprays by itself. Drive into water to refill the tank.', fires: [[2, 3], [13, 3], [6, 13], [10, 2]], carts: 2, limit: 160, par: 35, bumps: 3 },
  { name: 'Duckling Day', text: 'Lost ducklings follow you. Lead them all to the pond.', ducks: [[1, 1], [14, 1], [1, 15], [14, 15], [8, 13], [5, 19]], carts: 3, limit: 160, par: 50, bumps: 3 },
  { name: 'Lights Out', text: 'Hold still beside a broken lamp to repair it. Two medicine runs too.', lamps: [[4, 1], [11, 9], [7, 15]], meds: [[1, 12], [14, 2]], carts: 4, limit: 180, par: 40, bumps: 3 },
  { name: 'Adrift', text: 'Tow the drifting boats to the south pier, one at a time.', boats: [[1, 18], [14, 18]], swim: [[5, 10], [13, 11]], carts: 3, limit: 190, par: 45, bumps: 3, current: 14 },
  { name: 'Market Saturday', text: 'Carts everywhere and a list of jobs. Plan your round.', fires: [[9, 13], [2, 8]], ducks: [[14, 4], [1, 9], [10, 15]], meds: [[4, 13], [11, 1]], carts: 9, limit: 200, par: 55, bumps: 4 },
  { name: 'Night Tide', text: 'Dark water and a strong current. Arrows still show the way.', swim: [[14, 10], [1, 19], [13, 19], [8, 10]], lamps: [[1, 7], [14, 12], [8, 4]], carts: 4, limit: 220, par: 75, bumps: 4, current: 24, night: true },
  { name: 'Smoke on the Quay', text: 'These fires grow back if you leave them half done.', fires: [[2, 14], [13, 14], [13, 8], [2, 2], [10, 13]], boats: [[9, 18]], carts: 5, limit: 230, par: 60, bumps: 4, regrow: true },
  { name: 'Harbor Hero Day', text: 'The festival is tonight. Every kind of job, all over town.', meds: [[8, 2], [4, 14]], swim: [[0, 10], [14, 19]], fires: [[13, 2], [5, 13]], ducks: [[1, 12], [14, 9], [6, 1]], lamps: [[11, 15]], boats: [[2, 19]], carts: 8, limit: 280, par: 95, bumps: 5, regrow: true, current: 18, night: true },
];
const EXTRA = null;
const starRules = (level) => ['Finish every job before the day ends', `Bump street carts at most ${level.bumps} times`, `Finish in ${formatTime(level.par)} or faster`];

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
   Building the day
   --------------------------------------------------------- */
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const RADIUS = 14;
const SPEED = 190;
const SEATS = 2;
const HOSE = 100;            // reach of the water hose
let S = null;                // everything about the day being played
const touchAim = { on: false, x: 0, y: 0 };

const tileAt = (x, y) => (y >= 0 && y < ROWS && x >= 0 && x < COLS ? TOWN[y][x] : '#');
const passable = (x, y) => tileAt(x, y) !== '#';
const tileOf = (v) => Math.floor(v / TILE);
const centre = (t) => (t + 0.5) * TILE;
const spot = ([x, y]) => ({ x: centre(x), y: centre(y) });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const inWater = (p) => tileAt(tileOf(p.x), tileOf(p.y)) === '~';

function makeJobs(level) {
  const jobs = [];
  const add = (type, list, more) => (list || []).forEach((t) => jobs.push({ type, state: 'wait', progress: 0, ...spot(t), ...more }));
  add('fire', level.fires, { hp: 2 });
  add('swim', level.swim);
  add('duck', level.ducks);
  add('lamp', level.lamps);
  add('boat', level.boats);
  // medicine starts at the pharmacy; "to" is the house that needs it
  for (const t of level.meds || []) jobs.push({ type: 'med', state: 'wait', progress: 0, ...spot(PLACES.pharmacy), to: spot(t) });
  return jobs;
}

function setupLevel(level) {
  S = {
    level, jobs: makeJobs(level), carts: [], time: 0, bumps: 0, tank: 1, boost: 1,
    bumpCool: 0, spraying: null, message: '', messageTime: 0,
    rover: { ...spot(PLACES.start), angle: 0, speed: 0 },
  };
  const streets = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (TOWN[y][x] === '.' && Math.abs(x - PLACES.start[0]) + Math.abs(y - PLACES.start[1]) > 4) streets.push([x, y]);
  for (let i = 0; i < level.carts; i++) {
    const [x, y] = pick(streets);
    S.carts.push({ x: centre(x), y: centre(y), tx: x, ty: y, nx: x, ny: y, px: x, py: y, speed: rand(40, 65), wait: 0, angle: 0, color: pick(['#e76f51', '#8ab17d', '#e9c46a', '#b5838d']) });
  }
}

/* ---------------------------------------------------------
   Rover, jobs and carts
   --------------------------------------------------------- */
const count = (type, state) => S.jobs.filter((j) => j.type === type && j.state === state).length;
const aboard = () => count('swim', 'carried') + count('med', 'carried');
const towing = () => count('boat', 'carried') > 0;
const jobsDone = () => S.jobs.filter((j) => j.state === 'done').length;

/** Where the player wants to go: arrows/WASD, or towards a held finger or mouse button. */
function wantedDirection() {
  let x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (!x && !y && touchAim.on) {
    const cam = camera();
    const dx = touchAim.x + cam.x - S.rover.x;
    const dy = touchAim.y + cam.y - S.rover.y;
    const len = Math.hypot(dx, dy);
    if (len > 16) { x = dx / len; y = dy / len; }
  }
  return { x, y, on: x !== 0 || y !== 0 };
}

const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function moveRover(dt) {
  const r = S.rover;
  const want = wantedDirection();
  const boosting = keys.fire && S.boost > 0 && want.on;
  S.boost = clamp(S.boost + (boosting ? -0.5 : 0.15) * dt, 0, 1);
  const here = tileAt(tileOf(r.x), tileOf(r.y));
  const ground = here === '~' ? 0.75 : here === ',' ? 0.8 : 1;
  let target = 0;
  if (want.on) {
    const diff = angleDiff(Math.atan2(want.y, want.x), r.angle);
    r.angle += clamp(diff, -12 * dt, 12 * dt);
    target = SPEED * ground * (boosting ? 1.5 : 1) * (towing() ? 0.75 : 1) * clamp(Math.cos(diff), 0.3, 1);
  }
  r.speed += clamp(target - r.speed, -800 * dt, 600 * dt);
  r.x += Math.cos(r.angle) * r.speed * dt;
  r.y += Math.sin(r.angle) * r.speed * dt;
  if (here === '~' && S.level.current) r.x += S.level.current * dt;
  if (want.on) laneAssist(r, want, dt);
  collideTown(r);
}

/** Heading into an opening: gently pull the rover to its middle. */
function laneAssist(r, want, dt) {
  const tx = tileOf(r.x), ty = tileOf(r.y);
  const step = 80 * dt;
  if (Math.abs(want.x) > 0.8 && passable(tx + Math.sign(want.x), ty)) r.y += clamp(centre(ty) - r.y, -step, step);
  if (Math.abs(want.y) > 0.8 && passable(tx, ty + Math.sign(want.y))) r.x += clamp(centre(tx) - r.x, -step, step);
}

/** Pushes the rover out of houses and keeps it on the map. */
function collideTown(r) {
  r.x = clamp(r.x, RADIUS, COLS * TILE - RADIUS);
  r.y = clamp(r.y, RADIUS, ROWS * TILE - RADIUS);
  const tx = tileOf(r.x), ty = tileOf(r.y);
  for (let y = ty - 1; y <= ty + 1; y++) {
    for (let x = tx - 1; x <= tx + 1; x++) {
      if (passable(x, y)) continue;
      const px = clamp(r.x, x * TILE, (x + 1) * TILE);
      const py = clamp(r.y, y * TILE, (y + 1) * TILE);
      const dx = r.x - px, dy = r.y - py;
      const d = Math.hypot(dx, dy);
      if (d < RADIUS && d > 0) { r.x = px + dx / d * RADIUS; r.y = py + dy / d * RADIUS; }
    }
  }
}

function moveCart(c, dt) {
  c.wait = Math.max(0, c.wait - dt);
  if (c.wait > 0) return;
  const gx = centre(c.nx), gy = centre(c.ny);
  const d = Math.hypot(gx - c.x, gy - c.y);
  const step = c.speed * dt;
  if (d > step) {
    c.angle = Math.atan2(gy - c.y, gx - c.x);
    c.x += (gx - c.x) / d * step;
    c.y += (gy - c.y) / d * step;
    return;
  }
  c.x = gx; c.y = gy;
  c.tx = c.nx; c.ty = c.ny;
  let options = DIRS.map(([dx, dy]) => [c.tx + dx, c.ty + dy]).filter(([x, y]) => tileAt(x, y) === '.' || tileAt(x, y) === '=');
  const forward = options.filter(([x, y]) => x !== c.px || y !== c.py);
  if (forward.length) options = forward;
  c.px = c.tx; c.py = c.ty;
  if (options.length) [c.nx, c.ny] = pick(options);
}

function say(text) {
  S.message = text;
  S.messageTime = 2.2;
}

function finishJob(job, text) {
  job.state = 'done';
  floatText(text, W / 2, 190, '#fff3a0');
  burst(S.rover.x, S.rover.y, '#fff3a0', 16, 150, 4);
  sound.tone(660, 0.1, 'triangle', 0.18);
  sound.tone(990, 0.16, 'triangle', 0.16, 0, 0.09);
}

function pickUp(job, text) {
  job.state = 'carried';
  say(text);
  sound.tone(440, 0.09, 'sine', 0.2, 660);
}

/** Followers (ducklings and a towed boat) trail behind whatever is in front of them. */
function follow(job, leader, gap, dt) {
  const d = dist(job, leader);
  if (d <= gap) return;
  const step = Math.min(d - gap, 340 * dt);
  job.x += (leader.x - job.x) / d * step;
  job.y += (leader.y - job.y) / d * step;
}

function updateJobs(dt) {
  const r = S.rover;
  let leader = r;
  S.spraying = null;
  for (const job of S.jobs) {
    if (job.state === 'done') continue;
    const near = dist(r, job);
    if (job.type === 'fire') {
      if (near < HOSE && S.tank > 0 && !S.spraying) {
        S.spraying = job;
        job.hp -= dt;
        S.tank = Math.max(0, S.tank - 0.16 * dt);
        if (job.hp <= 0) finishJob(job, 'Fire out!');
      } else if (S.level.regrow) job.hp = Math.min(2, job.hp + 0.25 * dt);
    } else if (job.type === 'lamp') {
      if (near < 44 && r.speed < 40) job.progress += dt / 2;
      else if (near >= 44) job.progress = Math.max(0, job.progress - dt / 4);
      if (job.progress >= 1) finishJob(job, 'Lamp fixed!');
    } else if (job.type === 'swim') {
      if (job.state === 'wait' && near < 34 && aboard() < SEATS) pickUp(job, 'Swimmer aboard: to the clinic');
      else if (job.state === 'carried' && dist(r, spot(PLACES.clinic)) < 44) finishJob(job, 'Safe and dry!');
    } else if (job.type === 'med') {
      if (job.state === 'wait' && near < 44 && aboard() < SEATS) pickUp(job, 'Medicine loaded: find the flag');
      else if (job.state === 'carried' && dist(r, job.to) < 40) finishJob(job, 'Delivered!');
    } else if (job.type === 'duck') {
      if (job.state === 'wait' && near < 34) pickUp(job, 'A duckling follows you');
      if (job.state === 'carried') {
        follow(job, leader, 22, dt);
        leader = job;
        if (dist(job, spot(PLACES.pond)) < 56) finishJob(job, 'Home!');
      }
    } else if (job.type === 'boat') {
      if (job.state === 'wait' && near < 40 && !towing()) pickUp(job, 'Boat on the hook: to the south pier');
      if (job.state === 'carried') {
        follow(job, r, 40, dt);
        if (dist(job, spot(PLACES.dock)) < 90 && dist(r, spot(PLACES.dock)) < 70) finishJob(job, 'Boat moored!');
      }
    }
  }
}

function updateGame(dt) {
  S.time += dt;
  S.bumpCool = Math.max(0, S.bumpCool - dt);
  S.messageTime = Math.max(0, S.messageTime - dt);
  moveRover(dt);
  if (inWater(S.rover)) S.tank = Math.min(1, S.tank + 0.7 * dt);
  for (const c of S.carts) {
    moveCart(c, dt);
    const r = S.rover;
    if (c.wait <= 0 && dist(r, c) < RADIUS * 2 - 2) {
      c.wait = 2;
      // A cart that rolls up to a standing rover just stops and waits
      const crash = r.speed > 40;
      r.speed *= 0.3;
      if (crash && S.bumpCool <= 0) {
        S.bumps++;
        S.bumpCool = 1.2;
        say('Oops, mind the carts');
        burst(c.x, c.y, c.color, 10);
        sound.noise(0.2, 0.3, 800);
      }
    }
  }
  updateJobs(dt);
  if (S.spraying && Math.floor(S.time * 120) % 12 === 0) sound.noise(0.09, 0.08, 2500);
  if (jobsDone() === S.jobs.length) finishLevel(true);
  else if (S.time >= S.level.limit) finishLevel(false);
}

const starsFor = (bumps, time, level) => 1 + (bumps <= level.bumps ? 1 : 0) + (time <= level.par ? 1 : 0);

function finishLevel(won) {
  const stars = won ? starsFor(S.bumps, S.time, S.level) : 0;
  const score = jobsDone() * 500 + (won ? Math.max(0, S.level.limit - S.time) * 20 - S.bumps * 100 : 0);
  endLevel({
    stars, score,
    title: won ? 'The town thanks you!' : 'The day is over',
    reason: won ? `All ${S.jobs.length} job${S.jobs.length === 1 ? '' : 's'} done in ${formatTime(S.time)}.` : `${jobsDone()} of ${S.jobs.length} jobs done. Try another route.`,
  });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress() {}
function onRelease() { touchAim.on = false; }
function onPointer(type, x, y, kind) {
  if (type === 'down') touchAim.on = true;
  if (type === 'up') touchAim.on = false;
  touchAim.x = x;
  touchAim.y = y;
}
const hudValues = () => [['Time', formatTime(Math.max(0, S.level.limit - S.time))], ['Jobs', jobsDone() + '/' + S.jobs.length], ['Bumps', S.bumps], ['Seats', aboard() + '/' + SEATS]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function camera() {
  return { x: clamp(S.rover.x - W / 2, 0, COLS * TILE - W), y: clamp(S.rover.y - H / 2, 0, ROWS * TILE - H) };
}

const ROOFS = ['#d1495b', '#c96f3b', '#3f7f93', '#8c5e8f', '#b0892f'];

function drawTile(c, x, y, time) {
  const px = x * TILE, py = y * TILE, t = tileAt(x, y);
  const fill = (color) => { c.fillStyle = color; c.fillRect(px, py, TILE + 1, TILE + 1); };
  if (t === '~') {
    fill('#2596be');
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2;
    const sway = reduceMotion ? 0 : Math.sin(time * 1.6 + x + y) * 5;
    c.beginPath(); c.arc(px + 18 + sway, py + 22, 9, 0.2, Math.PI - 0.2); c.stroke();
    c.beginPath(); c.arc(px + 44 - sway, py + 48, 9, 0.2, Math.PI - 0.2); c.stroke();
  } else if (t === '=') {
    fill('#a9764a');
    c.fillStyle = '#7d5232';
    for (let i = 0; i < TILE; i += 16) c.fillRect(px, py + i, TILE, 2);
  } else if (t === ',') {
    fill('#8cc56f');
    c.fillStyle = '#6fae55';
    for (let i = 0; i < 4; i++) c.fillRect(px + (x * 17 + i * 29) % 54 + 4, py + (y * 23 + i * 19) % 54 + 4, 5, 3);
  } else if (t === '.') {
    fill('#d9cdb4');
    c.fillStyle = '#c8b99b';
    for (let i = 0; i < 4; i++) c.fillRect(px + (i % 2) * 32 + 4, py + Math.floor(i / 2) * 32 + 4, 24, 24);
  } else {
    fill('#8cc56f');
    c.fillStyle = 'rgba(0,0,0,.2)'; roundRect(c, px + 7, py + 9, TILE - 9, TILE - 9, 8); c.fill();
    c.fillStyle = ROOFS[(x * 3 + y * 5) % ROOFS.length];
    roundRect(c, px + 4, py + 4, TILE - 10, TILE - 10, 8); c.fill();
    c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(px + 8, py + TILE / 2 - 3, TILE - 18, 4);
  }
}

function drawSign(c, place, color, label) {
  const p = spot(place);
  c.fillStyle = color + '66'; circle(c, p.x, p.y, 30); c.fill();
  c.strokeStyle = color; c.lineWidth = 3; circle(c, p.x, p.y, 30); c.stroke();
  c.fillStyle = '#10303c'; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'center';
  c.fillText(label, p.x, p.y + 4);
}

/** The little picture for each kind of job (also used on the edge arrows). */
function drawIcon(c, type, x, y, time) {
  const bob = reduceMotion ? 0 : Math.sin(time * 4 + x) * 2;
  c.save();
  c.translate(x, y);
  if (type === 'fire') {
    for (const [color, s] of [['#e63946', 1], ['#ff9f1c', 0.68], ['#ffe66d', 0.36]]) {
      c.fillStyle = color;
      c.beginPath(); c.moveTo(0, -19 * s - bob); c.quadraticCurveTo(18 * s, 0, 10 * s, 10 * s); c.quadraticCurveTo(0, 16 * s, -10 * s, 10 * s); c.quadraticCurveTo(-18 * s, 0, 0, -19 * s - bob); c.fill();
    }
  } else if (type === 'swim') {
    c.fillStyle = '#ff7b00'; circle(c, 0, bob, 13); c.fill();
    c.fillStyle = '#fff'; c.fillRect(-13, bob - 3, 26, 5);
    c.fillStyle = '#f2c29b'; circle(c, 0, bob - 3, 8); c.fill();
    c.fillStyle = '#4a2c1a'; c.beginPath(); c.arc(0, bob - 5, 8, Math.PI, 0); c.fill();
  } else if (type === 'duck') {
    c.fillStyle = '#ffd60a'; circle(c, 0, 2, 9); c.fill(); circle(c, 4, -6 + bob / 2, 6); c.fill();
    c.fillStyle = '#f77f00'; c.fillRect(8, -7 + bob / 2, 6, 3);
    c.fillStyle = '#222'; c.fillRect(5, -9 + bob / 2, 2, 2);
  } else if (type === 'med') {
    c.fillStyle = '#fff'; roundRect(c, -12, -11, 24, 22, 4); c.fill();
    c.fillStyle = '#2a9d5c'; c.fillRect(-3, -8, 6, 16); c.fillRect(-8, -3, 16, 6);
  } else if (type === 'flag') {
    c.fillStyle = '#333'; c.fillRect(-9, -18, 3, 32);
    c.fillStyle = '#2a9d5c'; c.beginPath(); c.moveTo(-6, -18); c.lineTo(14, -11 + bob); c.lineTo(-6, -4); c.fill();
  } else if (type === 'lamp') {
    c.fillStyle = '#44515c'; c.fillRect(-2, -12, 4, 27);
    c.fillStyle = '#8d99a6'; circle(c, 0, -14, 9); c.fill();
    c.fillStyle = '#e63946'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center'; c.fillText('!', 0, -9);
  } else if (type === 'boat') {
    c.fillStyle = '#7b2d26'; c.beginPath(); c.moveTo(-20, 0 + bob); c.lineTo(20, 0 + bob); c.lineTo(12, 12 + bob); c.lineTo(-12, 12 + bob); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -18 + bob); c.lineTo(13, -3 + bob); c.lineTo(0, -3 + bob); c.fill();
    c.fillStyle = '#333'; c.fillRect(-2, -18 + bob, 2, 18);
  }
  c.restore();
}

function drawRover(c) {
  const r = S.rover;
  c.save();
  c.translate(r.x, r.y);
  c.rotate(r.angle);
  if (inWater(r)) {
    c.fillStyle = 'rgba(255,255,255,.5)'; roundRect(c, -24, -18, 46, 36, 17); c.fill();
  } else {
    c.fillStyle = '#222';
    for (const [x, y] of [[-15, -16], [6, -16], [-15, 10], [6, 10]]) c.fillRect(x, y, 11, 6);
  }
  c.fillStyle = '#ffcf33'; roundRect(c, -19, -12, 39, 24, 9); c.fill();
  c.fillStyle = '#0b4f6c'; roundRect(c, 2, -9, 11, 18, 3); c.fill();
  c.fillStyle = '#e63946'; c.fillRect(-13, -12, 6, 24);
  c.fillStyle = '#fff'; circle(c, -10, 0, 5); c.fill();
  c.restore();
}

/** Every place that needs a visit right now: [picture, position]. */
function targets() {
  const list = [];
  for (const j of S.jobs) {
    if (j.state === 'wait') list.push([j.type, j]);
    else if (j.state === 'carried') {
      if (j.type === 'swim') list.push(['swim', spot(PLACES.clinic)]);
      else if (j.type === 'med') list.push(['flag', j.to]);
      else if (j.type === 'duck') list.push(['duck', spot(PLACES.pond)]);
      else list.push(['boat', spot(PLACES.dock)]);
    }
  }
  return list;
}

function drawGame(c, time) {
  const cam = camera();
  c.save();
  c.translate(-cam.x, -cam.y);
  for (let y = tileOf(cam.y); y <= tileOf(cam.y + H) && y < ROWS; y++) {
    for (let x = tileOf(cam.x); x <= tileOf(cam.x + W) && x < COLS; x++) drawTile(c, x, y, time);
  }
  drawSign(c, PLACES.clinic, '#e63946', 'CLINIC');
  drawSign(c, PLACES.pharmacy, '#2a9d5c', 'PHARMACY');
  drawSign(c, PLACES.pond, '#0077b6', 'POND');
  drawSign(c, PLACES.dock, '#6a4c93', 'PIER');
  for (const j of S.jobs) {
    if (j.state === 'done') continue;
    if (j.type === 'med') { drawIcon(c, 'flag', j.to.x, j.to.y, time); if (j.state === 'wait') drawIcon(c, 'med', j.x, j.y - 8, time); continue; }
    if (j.type === 'swim' && j.state === 'carried') continue;
    drawIcon(c, j.type, j.x, j.y, time);
    const left = j.type === 'fire' ? j.hp / 2 : j.type === 'lamp' ? j.progress : 0;
    if (left > 0) {
      c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(j.x - 20, j.y - 34, 40, 7);
      c.fillStyle = j.type === 'fire' ? '#ff6b35' : '#80ed99'; c.fillRect(j.x - 19, j.y - 33, 38 * clamp(left, 0, 1), 5);
    }
  }
  for (const k of S.carts) {
    c.save(); c.translate(k.x, k.y); c.rotate(k.angle);
    c.fillStyle = '#333'; c.fillRect(-10, -14, 8, 28);
    c.fillStyle = k.color; roundRect(c, -14, -10, 28, 20, 4); c.fill();
    c.fillStyle = '#fff6'; c.fillRect(-9, -6, 14, 12);
    c.restore();
  }
  if (S.spraying) {
    c.strokeStyle = '#bde8ff'; c.lineWidth = 5; c.setLineDash([8, 6]); c.lineDashOffset = -time * 60;
    c.beginPath(); c.moveTo(S.rover.x, S.rover.y); c.quadraticCurveTo((S.rover.x + S.spraying.x) / 2, (S.rover.y + S.spraying.y) / 2 - 30, S.spraying.x, S.spraying.y); c.stroke();
    c.setLineDash([]);
  }
  drawRover(c);
  c.restore();

  if (S.level.night) {
    const x = S.rover.x - cam.x, y = S.rover.y - cam.y;
    const g = c.createRadialGradient(x, y, 80, x, y, 340);
    g.addColorStop(0, 'rgba(8,18,48,.1)');
    g.addColorStop(1, 'rgba(8,18,48,.82)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  drawArrows(c, cam, time);
  drawMeters(c);
  drawMiniMap(c);
  if (S.messageTime > 0) {
    c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center';
    c.fillStyle = 'rgba(11,48,66,.85)'; roundRect(c, W / 2 - 180, 12, 360, 34, 17); c.fill();
    c.fillStyle = '#fff'; c.fillText(S.message, W / 2, 34);
  }
}

function drawArrows(c, cam, time) {
  const seen = new Set();
  for (const [type, p] of targets()) {
    const x = p.x - cam.x, y = p.y - cam.y;
    if (x > 0 && x < W && y > 0 && y < H) continue;
    const ex = clamp(x, 26, W - 26), ey = clamp(y, 72, H - 72);
    const key = Math.round(ex / 40) + ':' + Math.round(ey / 40);
    if (seen.has(key)) continue;
    seen.add(key);
    c.fillStyle = 'rgba(255,255,255,.85)'; circle(c, ex, ey, 18); c.fill();
    c.save(); c.translate(ex, ey); c.rotate(Math.atan2(y - ey, x - ex));
    c.fillStyle = '#0b4f6c'; c.beginPath(); c.moveTo(27, 0); c.lineTo(18, -8); c.lineTo(18, 8); c.fill();
    c.restore();
    c.save(); c.translate(ex, ey); c.scale(0.7, 0.7); drawIcon(c, type, 0, 0, reduceMotion ? 0 : time); c.restore();
  }
}

function drawMeters(c) {
  [['WATER', S.tank, '#6fd3ff'], ['BOOST', S.boost, '#ffcf33']].forEach(([label, v, color], i) => {
    const y = H - 52 + i * 26;
    c.fillStyle = 'rgba(11,48,66,.8)'; roundRect(c, 10, y, 150, 20, 10); c.fill();
    if (v > 0.02) { c.fillStyle = color; roundRect(c, 66, y + 4, 90 * v, 12, 6); c.fill(); }
    c.fillStyle = '#fff'; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'left'; c.fillText(label, 17, y + 14);
  });
}

function drawMiniMap(c) {
  const s = 6, ox = W - COLS * s - 10, oy = H - ROWS * s - 10;
  const colors = { '#': '#8a5a4a', '.': '#e8dcc0', ',': '#8cc56f', '=': '#a9764a', '~': '#2596be' };
  c.globalAlpha = 0.92;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { c.fillStyle = colors[TOWN[y][x]]; c.fillRect(ox + x * s, oy + y * s, s, s); }
  c.globalAlpha = 1;
  const dot = (p, color, r) => { c.fillStyle = color; c.strokeStyle = '#000'; c.lineWidth = 1; circle(c, ox + p.x / TILE * s, oy + p.y / TILE * s, r); c.fill(); c.stroke(); };
  for (const [, p] of targets()) dot(p, '#ff3b6b', 2.8);
  dot(S.rover, '#ffcf33', 4);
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
