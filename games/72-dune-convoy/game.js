/* =========================================================
   72 · DUNE CONVOY: game.js
   Run, jump and shoot your way across the desert, and climb
   into the Sandskipper, a six-wheeled salvage buggy.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building a level
             → hero, buggy, robots and shots → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 440;
const GROUND = 370;              // height of the sand
const INFO = { id: 'dune-convoy', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels
     len: length of the road · pits: [x, width] · decks: [x, y, width] ledges to jump on
     foes: letters and positions. b walker · h hopper · t turret · d kite drone · s shield bot
     crates: supply crates [x, gift] (w fan shot · r rapid fire · h heart)
     buggy: where a Sandskipper waits · boss: hit points of the Grinder · par: seconds
   --------------------------------------------------------- */
const foesAt = (text) => text.split(' ').map((s) => ({ type: s[0], x: Number(s.slice(1)) }));
const LEVELS = [
  { name: 'Salt Flats', text: 'Hold fire and walk on. Scrap robots have taken the road to the beacon.', len: 3300, par: 30, pits: [], decks: [], foes: foesAt('b900 b1120 b1350 b1800 b1860 b1920 b2400 b2620 b2850'), crates: [[680, 'h'], [1500, 'w'], [2620, 'h']] },
  { name: 'Broken Bridge', text: 'Jump over the sinkholes.', len: 4050, par: 36, pits: [[1200, 80], [2250, 90], [3150, 100]], decks: [], foes: foesAt('b750 b1200 b1650 b1880 b2290 h2700 b2920 b3220 b3520'), crates: [[900, 'w'], [2020, 'h'], [3450, 'r']] },
  { name: 'Skipper Yard', text: 'A Sandskipper is parked here. Stand next to it and press ↓ (or ⇩) to climb in.', len: 4800, par: 38, pits: [[1950, 90], [3450, 100]], decks: [], buggy: [520], foes: foesAt('b1050 b1090 b1140 b1350 b1460 b1580 s2400 s2510 b2620 b2850 b2960 t3080 h3900 h3970 b4050 b4200'), crates: [[820, 'h'], [2250, 'r'], [3750, 'w']] },
  { name: 'Kite Country', text: 'Kite drones drop sparks from above. Your blaster tilts to follow them.', len: 4800, par: 46, pits: [[1500, 90], [3000, 100]], decks: [[900, 290, 130], [2400, 285, 150], [3750, 290, 130]], foes: foesAt('d1050 d1120 b1200 d1950 d2020 b2100 d2250 d2430 t2620 d3300 d3450 h3600 d4050 d4120 b4200'), crates: [[990, 'w'], [2490, 'h'], [3840, 'r']] },
  { name: 'The Grinder', text: 'A huge crawler blocks the pass. Keep moving, jump its shots and do not stop firing.', len: 3600, par: 45, pits: [[1350, 90]], decks: [[2700, 290, 120]], buggy: [450], boss: 120, foes: foesAt('b900 b970 b1050 h1800 h1910 b2020 d2250'), crates: [[750, 'w'], [1650, 'h'], [2780, 'h']] },
  { name: 'Turret Row', text: 'Turrets cannot move. Hop their shots or roll over them with armour.', len: 5100, par: 42, pits: [[1050, 90], [2850, 110]], decks: [[1720, 290, 120], [3900, 285, 140]], buggy: [1950], foes: foesAt('b900 b1160 t1420 t1800 b2020 b2250 t2550 b2920 s3300 t3600 b3670 h3750 t4280 b4390 b4500 d4650'), crates: [[680, 'w'], [1770, 'h'], [3980, 'h']] },
  { name: 'Hopper Gulch', text: 'Hoppers leap at you. Shoot them while they crouch.', len: 5400, par: 50, pits: [[900, 90], [1800, 100], [3000, 110], [4200, 100]], decks: [], foes: foesAt('h1280 h1390 h1500 b2250 b2360 h2480 h2700 h3070 d3450 h3680 h3790 b3900 h4650 h4720 h4800'), crates: [[600, 'w'], [2100, 'h'], [3820, 'h']] },
  { name: 'Iron Caravan', text: 'Shield bots are tough. The buggy cannon makes short work of them.', len: 5700, par: 44, pits: [[2250, 100], [4050, 120]], decks: [[1350, 290, 120]], buggy: [450, 3000], foes: foesAt('s1050 s1160 s1280 b1500 b1650 t1800 d1950 d2320 s2700 b2850 b3110 s3380 s3600 s3710 t3820 d4500 d4650 s4800 h5020 h5130 b5250'), crates: [[750, 'h'], [2550, 'r'], [4350, 'h']] },
  { name: 'Night Crossing', text: 'Everything at once, under the two moons.', len: 6000, par: 52, night: true, pits: [[1050, 100], [2100, 110], [3300, 100], [4500, 120]], decks: [[1500, 290, 130], [3750, 285, 140]], buggy: [2480], foes: foesAt('b750 b820 d900 h1350 h1530 t1720 s1880 s2140 d2400 b2780 b2890 s3000 t3600 b3750 h3900 d4050 d4120 b4200 s4950 s5060 t5180 d5320 d5430 h5550'), crates: [[520, 'w'], [2320, 'h'], [3520, 'h']] },
  { name: 'Grinder Prime', text: 'The mother of all crawlers guards the last beacon. Bring everything.', len: 5400, par: 80, night: true, pits: [[1200, 100], [2400, 110]], decks: [[3150, 290, 130], [4650, 290, 130]], buggy: [3520], boss: 220, foes: foesAt('b750 b860 s980 h1500 h1570 d1650 t1950 b2360 b2780 s3000 s3150 d3300 h3900'), crates: [[520, 'w'], [2180, 'h'], [3750, 'h']] },
];
const starRules = (level) => ['Reach the beacon' + (level.boss ? ' past the Grinder' : ''), 'Never lose a life', `Finish in ${formatTime(level.par)} or faster`];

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
   Building a level
   --------------------------------------------------------- */
const FOES = {
  b: { hp: 2, w: 26, h: 34, speed: 45, points: 100 },
  h: { hp: 3, w: 30, h: 28, speed: 0, points: 150 },
  t: { hp: 5, w: 30, h: 30, speed: 0, points: 200 },
  d: { hp: 2, w: 34, h: 18, speed: 70, points: 150 },
  s: { hp: 8, w: 30, h: 42, speed: 30, points: 250 },
  C: { hp: 60, w: 120, h: 96, speed: 35, points: 2000 },
};
const GRAVITY = 1400;
const HERO_SPEED = 190;
const JUMP = 540;
let S = null;

function makeFoe(type, x) {
  const f = FOES[type];
  return { type, x, y: type === 'd' ? 200 : GROUND, vx: 0, vy: 0, w: f.w, h: f.h, hp: f.hp, max: f.hp, cool: 1 + random() * 1.2, flash: 0, t: random() * 6, awake: false };
}

function setupLevel(level) {
  S = {
    level, cam: 0, time: 0, score: 0, lives: 3, lost: 0, kills: 0, safe: 60,
    hero: { x: 60, y: GROUND, vx: 0, vy: 0, w: 22, h: 40, face: 1, hp: 5, safeFor: 1, cool: 0, ground: true, gun: 'n', gunFor: 0, aim: 0, step: 0 },
    ride: null,                      // the buggy the hero sits in
    buggies: (level.buggy || []).map((x) => ({ x, y: GROUND, vy: 0, w: 82, h: 42, hp: 8, ground: true, face: 1 })),
    foes: level.foes.map((f) => makeFoe(f.type, f.x)),
    crates: level.crates.map(([x, gift]) => ({ x, gift, y: GROUND, hp: 2 })),
    gifts: [], shots: [], sparks: [], boss: null, aimAt: null,
  };
  if (level.boss) {
    S.boss = makeFoe('C', level.len - 130);
    S.boss.hp = S.boss.max = level.boss;
    S.foes.push(S.boss);
  }
}

const overPit = (x) => S.level.pits.some(([p, w]) => x > p && x < p + w);
/** The thing that moves when you press left and right. */
const body = () => S.ride || S.hero;

/* ---------------------------------------------------------
   Hero, buggy, robots and shots
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  moveHero(dt);
  if (game.state !== 'playing') return;
  for (const f of S.foes) moveFoe(f, dt);
  moveShots(dt);
  if (game.state !== 'playing') return;
  touchThings(dt);
  if (game.state !== 'playing') return;
  S.foes = S.foes.filter((f) => f.hp > 0 && f.x > S.cam - 200);

  const b = body();
  // The camera follows, and never goes back further than a little
  const goal = clamp(b.x - W * 0.35, Math.max(0, S.cam - 160), S.level.len - W);
  S.cam += (goal - S.cam) * Math.min(1, 8 * dt);
  if (b.x >= S.level.len - 50 && !(S.boss && S.boss.hp > 0)) win();
}

/** Gravity and landing, for the hero and the buggy. */
function fall(o, dt) {
  const before = o.y;
  o.vy += GRAVITY * dt;
  o.y += o.vy * dt;
  o.ground = false;
  if (o.vy >= 0) {
    for (const [x, y, w] of S.level.decks) {
      if (before <= y + 0.5 && o.y >= y && o.x > x - 8 && o.x < x + w + 8) { o.y = y; o.vy = 0; o.ground = true; }
    }
    if (!o.ground && o.y >= GROUND && before <= GROUND + 6 && !overPit(o.x)) { o.y = GROUND; o.vy = 0; o.ground = true; }
  }
}

function moveHero(dt) {
  const h = S.hero;
  const o = body();
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (dir) { o.face = dir; h.face = dir; h.step += dt * 12; }
  o.x = clamp(o.x + dir * (S.ride ? 230 : HERO_SPEED) * dt, S.cam + o.w / 2, S.level.len - o.w / 2);
  fall(o, dt);
  if (S.ride) { h.x = o.x; h.y = o.y - 24; h.ground = o.ground; }
  h.safeFor = Math.max(0, h.safeFor - dt);
  h.cool -= dt;
  if (h.gunFor > 0 && (h.gunFor -= dt) <= 0) h.gun = 'n';
  // A checkpoint is the last solid ground that is not right at the edge of a hole
  if (o.ground && o.y === GROUND && !overPit(o.x - 40) && !overPit(o.x + 40)) S.safe = o.x;
  if (o.y > H + 60) {
    if (S.ride) { wreck(); h.x = o.x; h.y = o.y; }
    loseLife();
    return;
  }
  aim();
  if (keys.fire && h.cool <= 0) shoot();
}

/** The blaster tilts towards the nearest robot in front of you (or towards the mouse). */
function aim() {
  const h = S.hero;
  const from = muzzle();
  if (S.aimAt) {
    const dx = S.aimAt.x + S.cam - from.x;
    if (Math.abs(dx) > 4) h.face = body().face = Math.sign(dx);
    h.aim = clamp(Math.atan2(S.aimAt.y - from.y, Math.abs(dx)), -1.45, 0.6);
    return;
  }
  let best = null;
  let near = 420;
  for (const f of [...S.foes, ...S.crates]) {
    if (f.hp <= 0) continue;
    const dx = (f.x - from.x) * h.face;
    const dy = f.y - (f.h || 24) / 2 - from.y;
    const d = Math.hypot(dx, dy);
    if (dx > -12 && d < near && Math.atan2(-dy, Math.max(1, dx)) < 1.3 && f.x > S.cam - 10 && f.x < S.cam + W + 10) { best = { dx: Math.max(1, dx), dy }; near = d; }
  }
  h.aim = best ? clamp(Math.atan2(best.dy, best.dx), -1.3, 0.55) : 0;
}

function muzzle() {
  const o = body();
  return S.ride ? { x: o.x + o.face * 26, y: o.y - 40 } : { x: o.x + o.face * 14, y: o.y - 25 };
}

function shoot() {
  const h = S.hero;
  const from = muzzle();
  const big = !!S.ride;
  h.cool = h.gun === 'r' ? 0.11 : big ? 0.24 : 0.2;
  const spread = h.gun === 'w' ? [-0.2, 0, 0.2] : [0];
  for (const turn of spread) {
    const a = h.aim + turn;
    S.shots.push({ x: from.x, y: from.y, vx: Math.cos(a) * 560 * h.face, vy: Math.sin(a) * 560, dmg: big ? 3 : 1, mine: true, r: big ? 6 : 3.5, life: 0.95 });
  }
  sound.tone(big ? 220 : 620, 0.07, 'square', big ? 0.09 : 0.05, big ? 90 : 260);
}

function jump() {
  const o = body();
  if (!o.ground) return;
  o.vy = -(S.ride ? 500 : JUMP);
  o.ground = false;
  sound.tone(240, 0.12, 'triangle', 0.14, 480);
}

/** Climb into a buggy that is close, or hop out of the one you are in. */
function boardOrLeave() {
  const h = S.hero;
  if (S.ride) {
    const car = S.ride;
    if (!car.ground || overPit(car.x)) return;
    S.ride = null;
    h.y = car.y - 30; h.vy = -340; h.ground = false; h.safeFor = Math.max(h.safeFor, 0.6);
    sound.tone(400, 0.12, 'triangle', 0.15, 200);
    return;
  }
  const car = S.buggies.find((c) => Math.abs(c.x - h.x) < 60 && Math.abs(c.y - h.y) < 30);
  if (!car) return;
  S.ride = car;
  h.x = car.x; car.face = h.face;
  floatText('Sandskipper!', car.x, car.y - 62, '#ffe3a3');
  sound.tone(110, 0.35, 'sawtooth', 0.2, 260);
}

function wreck() {
  const car = S.ride;
  S.ride = null;
  S.buggies.splice(S.buggies.indexOf(car), 1);
  burst(car.x, car.y - 24, '#ff9f45', 36, 260, 6);
  sound.noise(0.5, 0.4, 600);
  S.hero.y = car.y - 30; S.hero.vy = -380; S.hero.safeFor = 1.6;
}

function hurt() {
  const h = S.hero;
  if (h.safeFor > 0 || game.state !== 'playing') return;
  h.safeFor = 1.2;
  sound.tone(180, 0.2, 'sawtooth', 0.2, 80);
  if (S.ride) {
    if (--S.ride.hp <= 0) wreck();
    return;
  }
  burst(h.x, h.y - 24, '#ffd166', 12);
  if (--h.hp <= 0) loseLife();
}

function loseLife() {
  const h = S.hero;
  S.lives--;
  S.lost++;
  sound.tone(300, 0.45, 'triangle', 0.25, 90);
  if (S.lives <= 0) { endLevel({ stars: 0, score: S.score, title: 'The convoy waits', reason: `${Math.round(S.level.len - h.x)} steps short of the beacon` }); return; }
  h.x = S.safe; h.y = GROUND; h.vx = h.vy = 0; h.hp = 5; h.safeFor = 2; h.ground = true; h.gun = 'n'; h.gunFor = 0;
  S.cam = clamp(h.x - W * 0.35, 0, S.level.len - W);
  S.shots = S.shots.filter((s) => s.mine);
}

function win() {
  const stars = starsFor(S.lost, S.time, S.level.par);
  S.score += S.lives * 300 + S.hero.hp * 50 + Math.max(0, Math.round(S.level.par - S.time)) * 10;
  endLevel({ stars, score: S.score, title: 'Beacon lit!', reason: `${S.kills} robots scrapped in ${formatTime(S.time)}` });
}
const starsFor = (lost, time, par) => 1 + (lost === 0 ? 1 : 0) + (time <= par ? 1 : 0);

function foeShot(f, x, y, speed, angle) {
  S.shots.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, mine: false, r: 5, dmg: 1, life: 4 });
  sound.tone(300, 0.08, 'sine', 0.08, 160);
}

function moveFoe(f, dt) {
  if (!f.awake) {
    if (f.x > S.cam + W - 10) return;
    f.awake = true;
  }
  const h = S.hero;
  const side = h.x < f.x ? -1 : 1;
  const dist = Math.abs(h.x - f.x);
  f.t += dt;
  f.cool -= dt;
  f.flash = Math.max(0, f.flash - dt * 6);
  const walk = (v) => {
    const nx = f.x + v * dt;
    if (!overPit(nx + Math.sign(v) * f.w / 2)) f.x = nx;
  };
  if (f.type === 'b' || f.type === 's') {
    if (dist > 70) walk(side * FOES[f.type].speed);
    if (f.cool <= 0 && dist < 420) {
      foeShot(f, f.x + side * 16, f.y - 24, 170, side < 0 ? Math.PI : 0);
      f.cool = f.type === 's' ? 2.2 : 2.6;
    }
  } else if (f.type === 't') {
    if (f.cool <= 0 && dist < 440) {
      foeShot(f, f.x + side * 18, f.y - 24, 180, Math.atan2(h.y - 22 - (f.y - 24), h.x - f.x));
      f.cool = 2.4;
    }
  } else if (f.type === 'h') {
    if (f.y >= GROUND && f.vy >= 0) {
      if (f.cool <= 0 && dist < 300) {
        const land = f.x + side * Math.min(dist, 150);
        if (!overPit(land) && !overPit(land - 20) && !overPit(land + 20)) { f.vy = -430; f.vx = (land - f.x) / (2 * 430 / GRAVITY); }
        f.cool = 1.8;
      }
    }
    if (f.vy !== 0) {
      f.vy += GRAVITY * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y >= GROUND) { f.y = GROUND; f.vy = 0; }
    }
  } else if (f.type === 'd') {
    f.x += clamp(h.x + Math.sin(f.t * 0.9) * 150 - f.x, -70 * dt, 70 * dt);
    f.y = 190 + Math.sin(f.t * 2) * 26;
    if (f.cool <= 0 && dist < 130) { foeShot(f, f.x, f.y + 8, 150, Math.PI / 2 - clamp((f.x - h.x) / 300, -0.4, 0.4)); f.cool = 2.3; }
  } else if (f.type === 'C') {
    // The Grinder rolls slowly to and fro and fires fans of sparks
    const home = S.level.len - 160;
    f.x = home + Math.sin(f.t * 0.6) * 60;
    if (f.cool <= 0) {
      f.volley = (f.volley || 0) + 1;
      if (f.volley % 3 === 0) {
        for (const a of [-2.35, -2.05, -1.75]) foeShot(f, f.x - 30, f.y - 90, 250, a);
        for (const s of S.shots.slice(-3)) s.drop = 260;
      } else foeShot(f, f.x - 66, f.y - (f.volley % 3 === 1 ? 22 : 30), 210, Math.PI);
      f.cool = f.hp < f.max / 2 ? 1.15 : 1.6;
    }
  }
}

function hitFoe(f, dmg) {
  if (f.hp <= 0) return;
  f.hp -= dmg;
  f.flash = 1;
  if (f.hp > 0) { sound.tone(160, 0.05, 'square', 0.07); return; }
  S.kills++;
  S.score += FOES[f.type].points;
  burst(f.x, f.y - f.h / 2, '#c9d1d9', f.type === 'C' ? 70 : 14, f.type === 'C' ? 320 : 170, 5);
  burst(f.x, f.y - f.h / 2, '#ff9f45', f.type === 'C' ? 50 : 8, 200, 4);
  floatText('+' + FOES[f.type].points, f.x, f.y - f.h - 6, '#fff0c2');
  sound.noise(f.type === 'C' ? 1 : 0.2, 0.3, 900);
}

function hitCrate(c, dmg) {
  c.hp -= dmg;
  if (c.hp > 0) return;
  burst(c.x, c.y - 12, '#b5793f', 12);
  sound.noise(0.15, 0.25, 1400);
  S.gifts.push({ x: c.x, y: c.y - 14, kind: c.gift });
}

const inBox = (x, y, o, r) => Math.abs(x - o.x) < o.w / 2 + r && y > o.y - o.h - r && y < o.y + r;

function moveShots(dt) {
  for (const s of S.shots) {
    if (s.drop) s.vy += s.drop * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (s.y > GROUND && !overPit(s.x)) s.life = 0;
    if (s.life <= 0) continue;
    if (s.mine) {
      const f = S.foes.find((k) => k.hp > 0 && k.awake && inBox(s.x, s.y, k, s.r));
      if (f) { hitFoe(f, s.dmg); s.life = 0; continue; }
      const c = S.crates.find((k) => k.hp > 0 && Math.abs(s.x - k.x) < 14 + s.r && s.y > k.y - 28 && s.y <= k.y);
      if (c) { hitCrate(c, s.dmg); s.life = 0; }
    } else if (inBox(s.x, s.y, body(), s.r - 2)) {
      s.life = 0;
      hurt();
      if (game.state !== 'playing') return;
    }
  }
  S.shots = S.shots.filter((s) => s.life > 0 && s.x > S.cam - 40 && s.x < S.cam + W + 40 && s.y > -40);
}

function touchThings() {
  const b = body();
  for (const f of S.foes) {
    if (f.hp <= 0 || Math.abs(f.x - b.x) > (f.w + b.w) / 2 - 4 || f.y - f.h > b.y - 4 || b.y - b.h > f.y - 4) continue;
    // The buggy runs small robots over
    if (S.ride && f.type !== 'C' && f.type !== 't') hitFoe(f, 8);
    else hurt();
    if (game.state !== 'playing') return;
  }
  for (const c of S.crates) if (c.hp > 0 && S.ride && Math.abs(c.x - b.x) < 45 && b.y > c.y - 20) hitCrate(c, 2);
  const o = body();
  for (const g of S.gifts) {
    if (g.y < GROUND - 14) g.y = Math.min(GROUND - 14, g.y + 1);
    if (Math.abs(g.x - o.x) < o.w / 2 + 14 && Math.abs(g.y - (o.y - o.h / 2)) < o.h / 2 + 18) takeGift(g);
  }
  S.gifts = S.gifts.filter((g) => !g.taken);
}

function takeGift(g) {
  const h = S.hero;
  g.taken = true;
  S.score += 50;
  if (g.kind === 'h') { h.hp = Math.min(5, h.hp + 2); if (S.ride) S.ride.hp = Math.min(8, S.ride.hp + 3); }
  else { h.gun = g.kind; h.gunFor = 14; }
  floatText({ h: 'Patched up', w: 'Fan shot', r: 'Rapid fire' }[g.kind], g.x, g.y - 20, '#fff0c2');
  sound.tone(520, 0.22, 'sine', 0.2, 1040);
}

/* ---------- Controls ---------- */
const keys = { left: false, right: false, jump: false, fire: false, ride: false };
const KEY_MAP = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
  ArrowUp: 'jump', w: 'jump', k: 'jump', ArrowDown: 'ride', s: 'ride', e: 'ride', ' ': 'fire', j: 'fire', Enter: 'fire',
};
const onKey = () => false;
function onPress(action) {
  if (game.state !== 'playing') return;
  if (action === 'jump') jump();
  if (action === 'ride') boardOrLeave();
  if (action === 'fire') S.aimAt = null;
}
/** Mouse or finger on the picture: hold to shoot at that spot. */
function onPointer(type, x, y) {
  if (type === 'down') { keys.fire = true; S.aimAt = { x, y }; }
  else if (type === 'move' && S.aimAt) S.aimAt = { x, y };
  else if (type === 'up') { keys.fire = false; S.aimAt = null; }
}

const hudValues = () => [
  [S.ride ? 'Armour' : 'Health', S.ride ? S.ride.hp : '♥'.repeat(Math.max(0, S.hero.hp)) || '·'],
  ['Lives', S.lives], ['Time', formatTime(S.time)], ['Score', S.score],
];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function box(c, color, x, y, w, h, r = 3) {
  c.fillStyle = color;
  roundRect(c, x, y, w, h, r);
  c.fill();
}
function dot(c, color, x, y, r) {
  c.fillStyle = color;
  circle(c, x, y, r);
  c.fill();
}

function ridge(c, color, base, amp, step, speed) {
  const shift = S.cam * speed;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, H);
  for (let i = Math.floor(shift / step) - 1; i * step - shift < W + step; i++) {
    const x = i * step - shift;
    const y = base - amp * (0.5 + 0.5 * Math.sin(i * 2.3));
    c.quadraticCurveTo(x - step / 2, y - amp * 0.4, x, y);
  }
  c.lineTo(W + step, H);
  c.fill();
}

function drawSky(c, time) {
  const night = S.level.night;
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, night ? '#141a3c' : '#2f8f93');
  g.addColorStop(1, night ? '#59407a' : '#ffd9a0');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  if (night) {
    c.fillStyle = '#fff';
    for (let i = 0; i < 40; i++) c.fillRect((i * 97) % W, (i * 53) % 180, 2, 2);
    dot(c, '#f4f0ff', 520, 70, 26); dot(c, '#ffb4a2', 455, 110, 11);
  } else dot(c, '#fff3c4', 500, 90, 34);
  ridge(c, night ? '#3b2f66' : '#e9a46a', 290, 60, 170, 0.15);
  ridge(c, night ? '#4a3560' : '#d0794c', 345, 55, 130, 0.35);
  // Old radio masts
  c.strokeStyle = night ? '#2a2248' : '#8c4a3c';
  c.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const x = ((i * 310 - S.cam * 0.5) % 1860 + 1860) % 1860 - 100;
    c.beginPath(); c.moveTo(x - 14, 350); c.lineTo(x, 230 + (i % 3) * 20); c.lineTo(x + 14, 350); c.moveTo(x - 8, 310); c.lineTo(x + 8, 310); c.stroke();
    dot(c, reduceMotion || Math.sin(time * 3 + i) > 0 ? '#ff6b5e' : '#7a3b3b', x, 230 + (i % 3) * 20, 3);
  }
}

function drawHero(c, x, y, face, aimAngle) {
  const h = S.hero;
  const moving = (keys.left || keys.right) && h.ground && !S.ride;
  const swing = moving ? Math.sin(h.step) * 7 : 0;
  c.save();
  c.translate(x, y);
  c.scale(face, 1);
  if (!S.ride) {
    c.strokeStyle = '#2b3a55'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-3, -15); c.lineTo(-3 + swing, -3); c.moveTo(4, -15); c.lineTo(4 - swing, -3); c.stroke();
  }
  box(c, '#1f8a8a', -9, -31, 18, 18, 6);
  c.fillStyle = '#ff7a2f';                              // the scarf
  const wave = reduceMotion ? 0 : Math.sin(S.time * 9) * 3;
  c.beginPath(); c.moveTo(-4, -30); c.lineTo(-22, -28 + wave); c.lineTo(-18, -22 + wave); c.lineTo(-4, -25); c.fill();
  dot(c, '#f2c29b', 1, -36, 8);
  box(c, '#e8d5a3', -10, -46, 20, 8, 4);
  box(c, '#26324a', 1, -39, 10, 4, 2);                  // goggles
  c.translate(3, -25);
  c.rotate(aimAngle);
  box(c, '#39404f', 0, -3, 18, 6, 2);
  box(c, '#ffd166', 16, -2, 4, 4, 1);
  c.restore();
}

function drawBuggy(c, car) {
  const driven = car === S.ride;
  c.save();
  c.translate(car.x, car.y);
  if (driven) drawHero(c, -4 * car.face, -10, car.face, S.hero.aim);
  c.scale(car.face, 1);
  box(c, '#c8553d', -40, -28, 80, 17, 6);
  box(c, '#e07a4f', 12, -36, 24, 10, 4);
  c.strokeStyle = '#3b2a2a'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-28, -28); c.lineTo(-22, -52); c.lineTo(10, -52); c.lineTo(14, -34); c.stroke();
  box(c, '#f3d9a4', -40, -20, 80, 3, 1);
  if (driven) { c.save(); c.translate(14, -40); c.rotate(S.hero.aim); box(c, '#3b4252', 0, -5, 26, 10, 3); box(c, '#ffd166', 22, -3, 5, 6, 1); c.restore(); }
  for (const x of [-27, 1, 29]) {
    dot(c, '#2a2a33', x, -8, 10);
    dot(c, '#b8c0cc', x, -8, 4);
  }
  c.restore();
  if (!driven && Math.abs(car.x - S.hero.x) < 110) {
    c.fillStyle = '#2b1d2e'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center';
    c.fillText('↓ climb in', car.x, car.y - 62);
  }
}

function drawFoe(c, f, time) {
  c.save();
  c.translate(f.x, f.y);
  const face = S.hero.x < f.x ? -1 : 1;
  const metal = f.flash > 0.4 ? '#fff' : null;
  const eye = f.cool < 0.35 ? '#fff27a' : '#ff4d5a';   // eyes light up just before a shot
  if (f.type === 'b') {
    const step = Math.sin(f.t * 8) * 4;
    box(c, '#4d4a5c', -10 + step, -9, 7, 9); box(c, '#4d4a5c', 3 - step, -9, 7, 9);
    box(c, metal || '#8d8aa0', -13, -30, 26, 22, 6);
    box(c, '#2a2735', -9, -27, 18, 8); dot(c, eye, face * 3, -23, 3);
    box(c, '#c98a3b', face * 8 - 6, -18, 12, 5);
    box(c, '#8d8aa0', -1, -37, 2, 8); dot(c, '#ff9f45', 0, -37, 3);
  } else if (f.type === 's') {
    box(c, '#3f4a5a', -11, -10, 8, 10); box(c, '#3f4a5a', 3, -10, 8, 10);
    box(c, metal || '#6f8198', -15, -42, 30, 34, 7);
    box(c, '#232a36', -10, -38, 20, 7); dot(c, eye, face * 4, -34.5, 3);
    box(c, metal || '#c7a24a', face * 13 - 5, -34, 10, 30, 3);
  } else if (f.type === 't') {
    box(c, '#5a4638', -15, -12, 30, 12);
    dot(c, metal || '#9a7b5f', 0, -18, 12);
    c.translate(0, -24);
    c.rotate(Math.atan2(S.hero.y - 22 - (f.y - 24), S.hero.x - f.x));
    box(c, '#3b3440', 4, -4, 20, 8); dot(c, eye, 2, 0, 3);
  } else if (f.type === 'h') {
    const squash = f.vy === 0 && f.cool < 0.5 ? 5 : 0;
    c.strokeStyle = '#4b5b3a'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(-8, -12 + squash); c.lineTo(-18, -8 + squash); c.lineTo(-12, 0); c.moveTo(8, -12 + squash); c.lineTo(18, -8 + squash); c.lineTo(12, 0); c.stroke();
    box(c, metal || '#8fb85a', -14, -28 + squash, 28, 19, 9);
    dot(c, '#232a1c', -6, -22 + squash, 4); dot(c, '#232a1c', 6, -22 + squash, 4);
    dot(c, eye, -6, -22 + squash, 2); dot(c, eye, 6, -22 + squash, 2);
  } else if (f.type === 'd') {
    c.fillStyle = metal || '#d65f7a';
    c.beginPath(); c.moveTo(0, -20); c.lineTo(19, -9); c.lineTo(0, 0); c.lineTo(-19, -9); c.fill();
    dot(c, '#2a2030', 0, -9, 6); dot(c, eye, 0, -9, 3);
    const spin = reduceMotion ? 12 : 12 * Math.abs(Math.sin(time * 30));
    box(c, '#f5f0e6', -spin, -26, spin * 2, 3, 1);
  } else {
    box(c, '#2d2a38', -62, -24, 124, 24, 12);
    for (let x = -48; x <= 48; x += 24) dot(c, '#77738a', x, -12, 8);
    box(c, metal || '#7b4f6b', -55, -80, 110, 58, 14);
    box(c, '#5c3a52', -28, -98, 62, 24, 9);
    box(c, '#232030', -48, -68, 40, 18, 6);
    dot(c, eye, -36, -59, 6); dot(c, eye, -18, -59, 6);
    box(c, '#c98a3b', -68, -36, 26, 14, 4);
    c.fillStyle = '#e8d5a3';
    for (let x = -50; x < 48; x += 14) { c.beginPath(); c.moveTo(x, -40); c.lineTo(x + 7, -28); c.lineTo(x + 14, -40); c.fill(); }
  }
  c.restore();
}

function drawGame(c, time) {
  drawSky(c, time);
  c.save();
  c.translate(-Math.round(S.cam), 0);
  const night = S.level.night;
  // Sand, with the sinkholes cut out of it
  let from = 0;
  for (const [x, w] of [...S.level.pits, [S.level.len + W, 0]]) {
    c.fillStyle = night ? '#8a5a62' : '#e8ad63'; c.fillRect(from, GROUND, x - from, H - GROUND);
    c.fillStyle = night ? '#b98a86' : '#ffd58a'; c.fillRect(from, GROUND, x - from, 7);
    from = x + w;
  }
  c.fillStyle = 'rgba(80,40,40,.35)';
  for (let x = Math.floor(S.cam / 47) * 47; x < S.cam + W; x += 47) if (!overPit(x)) c.fillRect(x, GROUND + 18 + (x % 5) * 8, 10, 3);
  for (const [x, y, w] of S.level.decks) {
    box(c, '#8a5a3b', x, y, w, 10);
    c.fillStyle = '#5f3d2b'; c.fillRect(x + 8, y + 10, 6, GROUND - y - 10); c.fillRect(x + w - 14, y + 10, 6, GROUND - y - 10);
  }
  // The beacon at the end of the road
  const bx = S.level.len - 34;
  box(c, '#4a3b52', bx, GROUND - 90, 8, 90);
  dot(c, '#ffe27a', bx + 4, GROUND - 96, 9 + (reduceMotion ? 0 : Math.sin(time * 4) * 2));
  for (const k of S.crates) {
    if (k.hp <= 0) continue;
    box(c, '#b5793f', k.x - 14, k.y - 28, 28, 28);
    c.strokeStyle = '#6e4524'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(k.x - 11, k.y - 25); c.lineTo(k.x + 11, k.y - 3); c.moveTo(k.x + 11, k.y - 25); c.lineTo(k.x - 11, k.y - 3); c.stroke();
  }
  for (const g of S.gifts) {
    dot(c, { h: '#ff6b81', w: '#4cc9f0', r: '#ffd166' }[g.kind], g.x, g.y, 12);
    c.fillStyle = '#231a2e'; c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center';
    c.fillText({ h: '♥', w: '≡', r: '»' }[g.kind], g.x, g.y + 5);
  }
  S.buggies.forEach((car) => drawBuggy(c, car));
  for (const f of S.foes) if (f.x > S.cam - 90 && f.x < S.cam + W + 90) drawFoe(c, f, time);
  const h = S.hero;
  if (!S.ride && (h.safeFor <= 0 || reduceMotion || Math.floor(S.time * 12) % 2 === 0)) drawHero(c, h.x, h.y, h.face, h.aim);
  for (const s of S.shots) {
    dot(c, s.mine ? '#fff7d1' : '#3a1030', s.x, s.y, s.r);
    dot(c, s.mine ? '#ffb020' : '#ff4d8d', s.x, s.y, s.r * 0.6);
  }
  c.restore();
  if (S.boss && S.boss.awake && S.boss.hp > 0) {
    box(c, 'rgba(20,10,25,.6)', 170, 14, 300, 16, 8);
    box(c, '#ff5d73', 173, 17, 294 * S.boss.hp / S.boss.max, 10, 5);
    c.fillStyle = '#fff'; c.font = 'bold 13px ' + INFO.font; c.textAlign = 'center'; c.fillText('THE GRINDER', W / 2, 46);
  }
}

/* ---------------------------------------------------------
   Saving: unlocked level, stars and best score per level
   --------------------------------------------------------- */
const STORAGE_KEY = 'retroverse:' + INFO.id;
let progress = { unlocked: 1, levels: {} };

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, unlocked: progress.unlocked, levels: progress.levels,
      soundOn: sound.on,
    }));
  } catch (e) { /* private mode: play without saving */ }
}

/** Reads the save and checks every value, so a damaged save can't break the game. */
function loadProgress() {
  progress = { unlocked: 1, levels: {} };
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || data.version !== 1) return;
  const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
  progress.unlocked = Math.max(1, whole(data.unlocked, LEVELS.length));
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
const game = { state: 'menu', level: 0, silent: false, result: null, endTimer: 0 };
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
  const level = LEVELS[index];
  $('intro-number').textContent = `Level ${index + 1} of ${LEVELS.length}`;
  $('intro-title').textContent = level.name;
  $('intro-text').textContent = level.text;
  $('intro-stars').innerHTML = starRules(level).map((rule) => `<li>★ ${rule}</li>`).join('');
  showScreen('intro');
}

function startLevel(index) {
  game.level = index;
  particles.length = 0;
  floaters.length = 0;
  game.result = null;
  setupLevel(LEVELS[index]);
  $('hud-level').textContent = `${index + 1} · ${LEVELS[index].name}`;
  showScreen('playing');
  updateHud();
}

const restart = () => startLevel(game.level);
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
  if (won) {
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
  $('result-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= r.stars ? 'on' : ''}">★</span>`).join('');
  $('result-stars').setAttribute('aria-label', r.stars + ' of 3 stars');
  $('result-score').textContent = 'Score: ' + r.score;
  $('result-record').classList.toggle('hidden', !r.record);
  $('next-btn').classList.toggle('hidden', !r.won || game.level + 1 >= LEVELS.length);
  showScreen('result');
}

function goBack() {
  if (game.state === 'playing') pauseGame();
  else if (game.state === 'levels') showMenu();
  else if (game.state === 'paused' || game.state === 'result') showLevels();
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
   keys and KEY_MAP are defined above; keys.x is true while held
   --------------------------------------------------------- */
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.button);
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
  ctx.translate(-Math.round(S.cam), 0);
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
