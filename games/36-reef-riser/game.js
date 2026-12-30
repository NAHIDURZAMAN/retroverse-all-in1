/* =========================================================
   36 · REEF RISER: game.js
   Start as a tiny fish, eat the smaller ones, grow, and stay
   away from the bigger ones. Plain JavaScript and canvas.

   Sections: levels → helpers and sound → the reef and its
             creatures → swimming and eating → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'reef-riser', font: '"Trebuchet MS", Ubuntu, "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels
     goal: food points to win · fish: how many swim at once
     mix: how often each size (0 tiny … 5 giant) appears · speed: of the other fish
     par: seconds for the time star
     jelly: stinging jellyfish · puffer: fish that blow themselves up
     hunters: pikes that chase you · current: sideways push · murk: dark water
     hooks: fishing hooks · skittish: small fish swim away
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Tide Pool', text: 'Eat fish smaller than you. Keep away from the bigger ones!', goal: 50, par: 50, fish: 11, speed: 55, mix: [6, 3, 1], sky: ['#7fe3e0', '#1b7fa6'] },
  { name: 'Seagrass Meadow', text: 'Grow twice. A dash (Space) gets you out of trouble.', goal: 80, par: 70, fish: 12, speed: 62, mix: [5, 4, 2, 1], sky: ['#9be8b5', '#146d7a'] },
  { name: 'Jelly Drift', text: 'Jellyfish sting: you cannot move for a moment.', goal: 95, par: 80, fish: 12, speed: 66, mix: [5, 4, 3, 1], jelly: 3, sky: ['#b9b3f4', '#31407f'] },
  { name: 'Shy Shoals', text: 'These little ones swim away. Dash after them!', goal: 105, par: 100, fish: 13, speed: 68, mix: [6, 4, 2, 1], skittish: true, sky: ['#ffd9a0', '#1f6f8b'] },
  { name: 'The Long Current', text: 'The water pushes you, and it turns around.', goal: 120, par: 100, fish: 13, speed: 70, mix: [5, 4, 3, 2], current: 55, sky: ['#8fd3ff', '#1d4e89'] },
  { name: 'Pike Alley', text: 'A striped pike hunts you until you are bigger than it.', goal: 135, par: 110, fish: 13, speed: 72, mix: [5, 4, 3, 2, 1], hunters: 1, sky: ['#a7d8a0', '#1d5c4f'] },
  { name: 'Puffer Garden', text: 'A puffer is food when small and a wall of spikes when puffed.', goal: 145, par: 120, fish: 13, speed: 74, mix: [5, 4, 3, 2, 1], puffer: 3, sky: ['#ffb8b0', '#4b4a8c'] },
  { name: 'Anglers’ Bay', text: 'Fishing hooks drop from above. Do not bite!', goal: 160, par: 130, fish: 14, speed: 78, mix: [5, 4, 3, 2, 1], hooks: 3, jelly: 2, sky: ['#ffe6a8', '#245b78'] },
  { name: 'Midnight Trench', text: 'Dark water. You only see what is near you.', goal: 170, par: 150, fish: 14, speed: 76, mix: [5, 4, 3, 2, 1, 1], murk: true, jelly: 2, hunters: 1, sky: ['#1c3566', '#050b1f'] },
  { name: 'Crown of the Reef', text: 'Everything at once. Become the biggest fish of all.', goal: 200, par: 180, fish: 15, speed: 80, mix: [5, 4, 3, 2, 2, 1], jelly: 2, puffer: 1, hooks: 1, hunters: 1, current: 30, sky: ['#ffc78a', '#253a7a'] },
];
const EXTRA = null;
const starRules = (level) => ['Grow until the meter is full', 'Never get caught', `Finish in ${formatTime(level.par)} or faster`];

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
   The reef and its creatures
   --------------------------------------------------------- */
const SIZES = [9, 15, 22, 31, 42, 54];          // radius of each size of fish
const MY_SIZES = [13, 19, 27, 36, 48];          // your radius at each growth step
const POINTS = [2, 3, 5, 7, 10, 0];             // food value of each size
const STEPS = [0, 0.14, 0.34, 0.6, 0.85];       // part of the goal at which you grow
const FISH_COLORS = ['#ffd23f', '#ff8c42', '#4ecdc4', '#b07cff', '#ef5d8f', '#5c677d'];
const TOP_WATER = 30;
const FLOOR = H - 30;
let S = null;

/** Which growth step a number of points gives: never more than one size above the biggest food in the level. */
function tierFor(score, level) {
  let t = 0;
  STEPS.forEach((part, i) => { if (score >= part * level.goal) t = i; });
  return Math.min(t, level.mix.length - 1);
}

/** You can eat every fish up to your growth step; everything bigger can eat you. */
const edible = (f) => f.size <= S.tier;

function setupLevel(level) {
  S = {
    level, me: { x: W / 2, y: H / 2, vx: 0, vy: 0, face: 1, safe: 2, stun: 0 }, tier: 0, food: 0, score: 0,
    lives: 3, caught: 0, time: 0, stamina: 1, chain: 0, chainTime: 0, chomp: 0, pointer: null, mouseDash: false,
    fish: [], jellies: [], puffers: [], hooks: [], pearl: null, pearlWait: 6, hunterWait: 6, flow: 0,
  };
  for (let i = 0; i < level.fish; i++) spawnFish(true);
  for (let i = 0; i < (level.jelly || 0); i++) S.jellies.push({ x: (i + 0.5) * W / level.jelly, y: rand(100, FLOOR - 80), t: rand(0, 6), r: 17 });
  for (let i = 0; i < (level.puffer || 0); i++) S.puffers.push({ x: rand(30, W - 30), y: 90 + i * 190, vx: (i % 2 ? -1 : 1) * 30, t: rand(0, 6), r: 12, puffed: false, gone: 0 });
  for (let i = 0; i < (level.hooks || 0); i++) S.hooks.push({ x: 0, y: -40, depth: 0, t: 0, wait: 2 + i * 2.5 });
}

function pickSize() {
  const mix = S.level.mix;
  let r = random() * mix.reduce((a, b) => a + b, 0);
  for (let i = 0; i < mix.length; i++) if ((r -= mix[i]) < 0) return i;
  return 0;
}

/** A new fish swims in from a side (or is already there when the level starts). */
function spawnFish(anywhere) {
  let size = pickSize();
  // There is always something to eat
  if (S.fish.filter((f) => f.size <= S.tier).length < 4) size = Math.floor(random() * (S.tier + 1));
  // ...and never a crowd of giants
  else if (size > S.tier && S.fish.filter((f) => f.size > S.tier && !f.hunter).length >= 3) size = Math.floor(random() * (S.tier + 1));
  size = Math.min(size, S.level.mix.length - 1);
  const r = SIZES[size];
  const dir = random() < 0.5 ? 1 : -1;
  const f = {
    size, r, dir, x: dir > 0 ? -r * 1.5 : W + r * 1.5, y: rand(TOP_WATER + r, FLOOR - r),
    speed: S.level.speed * rand(0.7, 1.25) * (1 - size * 0.04), t: rand(0, 9), hunter: false,
  };
  if (anywhere) {
    f.x = rand(20, W - 20);
    // Nothing dangerous next to you at the start
    if (size > 0 && Math.hypot(f.x - S.me.x, f.y - S.me.y) < 170) f.x = dir > 0 ? -r * 1.5 : W + r * 1.5;
  } else if (Math.abs(f.x - S.me.x) < 120 && Math.abs(f.y - S.me.y) < r + 70) {
    f.y = S.me.y < H / 2 ? rand(H / 2 + 90, FLOOR - r) : rand(TOP_WATER + r, H / 2 - 90);
  }
  S.fish.push(f);
  return f;
}

/* ---------------------------------------------------------
   Swimming and eating
   --------------------------------------------------------- */
const myRadius = () => MY_SIZES[S.tier];
const near = (a, b, d) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < d * d;

function updateGame(dt) {
  S.time += dt;
  S.chomp = Math.max(0, S.chomp - dt * 5);
  S.chainTime -= dt;
  if (S.chainTime <= 0) S.chain = 0;
  S.flow = S.level.current ? Math.sin(S.time * 0.45) * S.level.current : 0;
  moveMe(dt);
  moveFish(dt);
  moveHazards(dt);
  if (game.state !== 'playing') return;
  movePearl(dt);
}

const dashing = () => (keys.fire || S.mouseDash) && S.stamina > 0.02 && S.me.stun <= 0;

function moveMe(dt) {
  const m = S.me;
  m.safe = Math.max(0, m.safe - dt);
  m.stun = Math.max(0, m.stun - dt);
  const fast = dashing();
  S.stamina = clamp(S.stamina + (fast ? -0.75 : 0.28) * dt, 0, 1);
  const top = (185 - S.tier * 7) * (fast ? 1.9 : 1);
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (dx || dy) {
    S.pointer = null;
    const n = Math.hypot(dx, dy);
    dx /= n; dy /= n;
  } else if (S.pointer) {
    dx = (S.pointer.x - m.x) / 36;
    dy = (S.pointer.y - m.y) / 36;
    const n = Math.hypot(dx, dy);
    if (n > 1) { dx /= n; dy /= n; }
  }
  if (m.stun > 0) dx = dy = 0;
  const grip = Math.min(1, 9 * dt);
  m.vx += (dx * top - m.vx) * grip;
  m.vy += (dy * top - m.vy) * grip;
  const r = myRadius();
  m.x = clamp(m.x + (m.vx + S.flow) * dt, r, W - r);
  m.y = clamp(m.y + m.vy * dt, TOP_WATER + r * 0.6, FLOOR - r * 0.6);
  if (Math.abs(m.vx) > 12) m.face = Math.sign(m.vx);
  if (fast && !game.silent && Math.random() < dt * 14) burst(m.x - m.face * r, m.y, '#d8fbff', 1, 40, 4);
}

function moveFish(dt) {
  const m = S.me;
  const r = myRadius();
  if (S.level.hunters) {
    S.hunterWait -= dt;
    const size = Math.min(S.level.mix.length - 1, 3);
    if (S.hunterWait <= 0 && S.tier < size && !S.fish.some((f) => f.hunter)) {
      const f = spawnFish(false);
      Object.assign(f, { size, r: SIZES[size], hunter: true, life: 9, speed: S.level.speed * 1.15, x: f.dir > 0 ? -50 : W + 50 });
      sound.tone(150, 0.5, 'sawtooth', 0.1, 90);
      floatText('A pike!', W / 2, 90, '#ffe08a');
    }
  }
  for (const f of S.fish) {
    f.t += dt;
    if (f.hunter && f.life > 0 && S.tier < f.size) {
      // The pike turns towards you, then gives up after a while
      f.life -= dt;
      f.dir = m.x > f.x ? 1 : -1;
      f.x += f.dir * f.speed * dt;
      f.y += clamp(m.y - f.y, -1, 1) * f.speed * 0.55 * dt;
      if (f.life <= 0) S.hunterWait = 8;
      continue;
    }
    let v = f.speed;
    if (S.level.skittish && f.size <= S.tier && near(f, m, 95)) {
      f.dir = f.x > m.x ? 1 : -1;
      f.y = clamp(f.y + Math.sign(f.y - m.y || 1) * 45 * dt, TOP_WATER + f.r, FLOOR - f.r);
      v *= 1.6;
    }
    f.x += (f.dir * v + S.flow * 0.5) * dt;
    f.y = clamp(f.y + Math.sin(f.t * 2) * 9 * dt, TOP_WATER + f.r * 0.6, FLOOR - f.r * 0.6);
  }
  // Mouth against body
  for (let i = S.fish.length - 1; i >= 0; i--) {
    const f = S.fish[i];
    if (!near(f, m, (r + f.r) * 0.8)) continue;
    if (edible(f)) {
      S.fish.splice(i, 1);
      if (f.hunter) S.hunterWait = 10;
      eat(f.size, f.x, f.y);
      if (game.state !== 'playing') return;
    } else if (m.safe <= 0) {
      loseLife('A bigger fish got you');
      return;
    }
  }
  S.fish = S.fish.filter((f) => f.x > -90 && f.x < W + 90);
  while (S.fish.length < S.level.fish) spawnFish(false);
}

function eat(size, x, y) {
  S.chain = S.chainTime > 0 ? S.chain + 1 : 1;
  S.chainTime = 2.5;
  S.food += POINTS[size];
  S.score += POINTS[size] * 10 * Math.min(5, S.chain);
  S.chomp = 1;
  burst(x, y, FISH_COLORS[size], 10, 90, 5);
  sound.tone(300 + Math.min(8, S.chain) * 60, 0.09, 'square', 0.1, 700 + Math.min(8, S.chain) * 60);
  if (S.chain > 2) floatText('×' + Math.min(5, S.chain), x, y - 14, '#fff6c2');
  checkGrowth();
}

function checkGrowth() {
  if (S.food >= S.level.goal) {
    S.score += S.lives * 200;
    endLevel({ stars: starsFor(S.caught, S.time, S.level.par), score: S.score, title: 'King of this reef!', reason: `Grown up after ${formatTime(S.time)}` });
    return;
  }
  const t = tierFor(S.food, S.level);
  if (t > S.tier) {
    S.tier = t;
    floatText('You grew!', S.me.x, S.me.y - 40, '#ffffff');
    burst(S.me.x, S.me.y, '#ffffff', 22, 170, 4);
    [392, 523, 659].forEach((f, i) => sound.tone(f, 0.15, 'triangle', 0.18, 0, i * 0.07));
  }
}

function loseLife(why) {
  S.lives--;
  S.caught++;
  S.chain = 0;
  sound.noise(0.35, 0.3, 500);
  sound.tone(330, 0.4, 'triangle', 0.2, 80);
  burst(S.me.x, S.me.y, '#ff7a5c', 24, 160, 5);
  if (S.lives <= 0) { endLevel({ stars: 0, score: S.score, title: 'Gulp!', reason: why }); return; }
  floatText(why, W / 2, H / 2 - 60, '#ffffff');
  Object.assign(S.me, { x: W / 2, y: H / 2, vx: 0, vy: 0, safe: 2.5, stun: 0 });
  S.pointer = null;
}

function moveHazards(dt) {
  const m = S.me;
  const r = myRadius();
  for (const j of S.jellies) {
    j.t += dt;
    j.y -= (Math.sin(j.t * 2.2) > 0.3 ? 40 : -14) * dt;
    j.x += Math.sin(j.t * 0.6) * 14 * dt;
    if (j.y < -30) { j.y = H + 20; j.x = rand(30, W - 30); }
    if (j.y > H + 30) j.y = H + 30;
    if (m.safe <= 0 && near(j, m, r * 0.7 + j.r * 0.8)) {
      m.stun = 1.3;
      m.safe = 2.6;
      S.chain = 0;
      floatText('Zap!', m.x, m.y - 30, '#e9d5ff');
      sound.tone(900, 0.25, 'sawtooth', 0.12, 120);
    }
  }
  for (const p of S.puffers) {
    p.t += dt;
    if (p.gone > 0) {
      p.gone -= dt;
      if (p.gone <= 0) { p.x = p.vx > 0 ? -30 : W + 30; p.t = 0; }
      continue;
    }
    p.puffed = p.t % 7 > 4;
    p.r += ((p.puffed ? 30 : 12) - p.r) * Math.min(1, 8 * dt);
    p.x += p.vx * dt;
    if (p.x < -34) p.x = W + 34;
    if (p.x > W + 34) p.x = -34;
    if (!near(p, m, (r + p.r) * 0.82)) continue;
    if (!p.puffed && p.r < 18 && S.tier >= 1) {
      p.gone = 8;
      eat(2, p.x, p.y);
      if (game.state !== 'playing') return;
    } else if (m.safe <= 0 && p.puffed) {
      loseLife('Ouch, puffer spikes');
      return;
    }
  }
  for (const h of S.hooks) {
    if (h.wait > 0) {
      h.wait -= dt;
      if (h.wait <= 0) Object.assign(h, { x: rand(40, W - 40), depth: rand(180, FLOOR - 80), t: 0 });
      continue;
    }
    // Down for 2.5 s, waits 2 s, goes up again
    h.t += dt;
    h.y = h.depth * clamp(Math.min(h.t / 2.5, (7 - h.t) / 2.5), 0, 1) - 10;
    if (h.t >= 7) { h.wait = rand(1.5, 4); h.y = -40; continue; }
    if (m.safe <= 0 && near(h, m, r * 0.8 + 8)) {
      h.wait = 4;
      h.y = -40;
      loseLife('Hooked!');
      return;
    }
  }
}

/** Now and then a shell opens with a pearl: points, a little food and a full dash. */
function movePearl(dt) {
  if (!S.pearl) {
    S.pearlWait -= dt;
    if (S.pearlWait <= 0) S.pearl = { x: rand(40, W - 40), y: FLOOR - 16, t: 7 };
    return;
  }
  S.pearl.t -= dt;
  if (near(S.pearl, S.me, myRadius() + 16)) {
    S.score += 250;
    S.food += 3;
    S.stamina = 1;
    floatText('Pearl!', S.pearl.x, S.pearl.y - 24, '#ffffff');
    sound.tone(880, 0.25, 'sine', 0.2, 1760);
    S.pearl = null;
    S.pearlWait = 12;
    checkGrowth();
  } else if (S.pearl.t <= 0) {
    S.pearl = null;
    S.pearlWait = 9;
  }
}

const starsFor = (caught, time, par) => 1 + (caught === 0 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress() {}
function onPointer(type, x, y, kind) {
  // A finger hides what is under it, so the fish swims a little above it
  S.pointer = { x, y: kind === 'touch' ? y - 50 : y };
  if (kind === 'mouse' && type === 'down') S.mouseDash = true;
  if (type === 'up') S.mouseDash = false;
}

const hudValues = () => [['Grown', Math.min(100, Math.floor(S.food / S.level.goal * 100)) + '%'], ['Time', formatTime(S.time)], ['Score', S.score], ['Lives', S.lives]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawFish(c, x, y, r, dir, color, o = {}) {
  c.save();
  c.translate(x, y);
  c.scale(dir, 1);
  const wag = reduceMotion ? 0 : Math.sin((o.t || 0) * 9) * r * 0.16;
  c.fillStyle = color;
  c.beginPath();                                   // tail
  c.moveTo(-r * 0.8, 0); c.lineTo(-r * 1.55, -r * 0.65 + wag); c.quadraticCurveTo(-r * 1.2, wag, -r * 1.55, r * 0.65 + wag); c.fill();
  c.beginPath(); c.moveTo(-r * 0.4, -r * 0.55); c.quadraticCurveTo(0, -r * 1.15, r * 0.4, -r * 0.55); c.fill();
  c.beginPath(); c.ellipse(0, 0, r * 1.08, r * 0.72, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,.35)';
  c.beginPath(); c.ellipse(0, r * 0.28, r * 0.8, r * 0.32, 0, 0, Math.PI * 2); c.fill();
  if (o.stripes) {
    c.fillStyle = 'rgba(20,30,20,.55)';
    for (const s of [-0.5, -0.1, 0.3]) c.fillRect(s * r, -r * 0.6, r * 0.14, r * 1.2);
  }
  const mouth = o.open || 0;
  c.strokeStyle = 'rgba(20,20,40,.7)';
  c.lineWidth = Math.max(1, r * 0.07);
  c.beginPath(); c.moveTo(r * 1.05, r * 0.1); c.lineTo(r * 0.62, r * (0.16 + mouth * 0.2)); if (mouth) c.lineTo(r * 1.0, r * (0.18 + mouth * 0.4)); c.stroke();
  if (o.teeth) {
    c.fillStyle = '#fff';
    for (const k of [0.68, 0.84]) { c.beginPath(); c.moveTo(k * r, r * 0.15); c.lineTo((k + 0.07) * r, r * 0.33); c.lineTo((k + 0.14) * r, r * 0.13); c.fill(); }
  }
  c.fillStyle = '#fff'; circle(c, r * 0.55, -r * 0.18, r * 0.2); c.fill();
  c.fillStyle = '#10152e'; circle(c, r * 0.6, -r * 0.18, r * 0.11); c.fill();
  if (o.teeth) { c.strokeStyle = '#10152e'; c.lineWidth = Math.max(1.5, r * 0.09); c.beginPath(); c.moveTo(r * 0.3, -r * 0.5); c.lineTo(r * 0.78, -r * 0.34); c.stroke(); }
  c.restore();
}

function drawScenery(c, level, time) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, level.sky[0]); g.addColorStop(1, level.sky[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const sway = reduceMotion ? 0 : time;
  c.fillStyle = 'rgba(255,255,255,.07)';
  for (let i = 0; i < 5; i++) {                     // rays of sun
    const x = 40 + i * 110 + Math.sin(sway * 0.4 + i) * 20;
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 34, 0); c.lineTo(x - 50, H); c.lineTo(x - 140, H); c.fill();
  }
  c.strokeStyle = 'rgba(14,92,70,.55)';
  c.lineCap = 'round';
  for (let i = 0; i < 11; i++) {                    // sea grass
    const x = 14 + i * 47;
    const h = 60 + ((i * 53) % 90);
    c.lineWidth = 7;
    c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + Math.sin(sway + i) * 16, H - h / 2, x + Math.sin(sway * 1.3 + i) * 10, H - h); c.stroke();
  }
  c.fillStyle = '#e9c58b';
  c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) c.lineTo(x, H - 26 - Math.sin(x * 0.045) * 7);
  c.lineTo(W, H); c.fill();
  [['#ff6f91', 46], ['#ff9671', 205], ['#c493ff', 420]].forEach(([color, x]) => {   // coral
    c.strokeStyle = color; c.lineWidth = 9;
    c.beginPath(); c.moveTo(x, H - 18); c.lineTo(x, H - 62); c.moveTo(x, H - 34); c.lineTo(x - 18, H - 52); c.lineTo(x - 18, H - 68); c.moveTo(x, H - 42); c.lineTo(x + 19, H - 58); c.lineTo(x + 19, H - 76); c.stroke();
  });
  c.lineCap = 'butt';
}

function drawGame(c, time) {
  const m = S.me;
  drawScenery(c, S.level, time);
  if (S.pearl) {
    const { x, y } = S.pearl;
    c.fillStyle = '#d98cb3';
    c.beginPath(); c.arc(x, y, 18, Math.PI, 0); c.fill();
    c.beginPath(); c.ellipse(x, y + 7, 18, 7, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; circle(c, x, y - 1, 7); c.fill();
  }
  for (const f of S.fish) {
    const danger = !edible(f);
    drawFish(c, f.x, f.y, f.r, f.dir, f.hunter ? '#8a9a3a' : FISH_COLORS[f.size], { t: f.t, teeth: danger, stripes: f.hunter });
  }
  for (const j of S.jellies) {
    c.fillStyle = 'rgba(232,170,255,.8)';
    c.beginPath(); c.arc(j.x, j.y, j.r, Math.PI, 0); c.fill();
    c.strokeStyle = 'rgba(232,170,255,.9)'; c.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(j.x + i * 6, j.y); c.quadraticCurveTo(j.x + i * 6 + Math.sin(j.t * 4 + i) * 6, j.y + 11, j.x + i * 7, j.y + 22); c.stroke(); }
    c.fillStyle = '#4a1d6b'; circle(c, j.x - 5, j.y - 6, 2); c.fill(); circle(c, j.x + 5, j.y - 6, 2); c.fill();
  }
  for (const p of S.puffers) {
    if (p.gone > 0) continue;
    if (p.puffed) {
      c.strokeStyle = '#7a4a10'; c.lineWidth = 3;
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r); c.lineTo(p.x + Math.cos(a) * (p.r + 8), p.y + Math.sin(a) * (p.r + 8)); c.stroke(); }
    }
    const d = Math.sign(p.vx);
    c.fillStyle = '#f2b441'; circle(c, p.x, p.y, p.r); c.fill();
    c.beginPath(); c.moveTo(p.x - d * p.r * 0.8, p.y); c.lineTo(p.x - d * (p.r + 9), p.y - 8); c.lineTo(p.x - d * (p.r + 9), p.y + 8); c.fill();
    c.fillStyle = '#fff'; circle(c, p.x + d * p.r * 0.45, p.y - p.r * 0.25, 4); c.fill();
    c.fillStyle = '#10152e'; circle(c, p.x + d * p.r * 0.5, p.y - p.r * 0.25, 2); c.fill();
  }
  for (const h of S.hooks) {
    if (h.wait > 0) continue;
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(h.x, 0); c.lineTo(h.x, h.y - 10); c.stroke();
    c.strokeStyle = '#3b4252'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(h.x, h.y - 10); c.lineTo(h.x, h.y + 3); c.arc(h.x - 6, h.y + 3, 6, 0, Math.PI); c.lineTo(h.x - 12, h.y - 1); c.stroke();
    c.fillStyle = '#ff6b6b'; circle(c, h.x - 12, h.y - 2, 3.5); c.fill();
  }
  // You: a coral-red fish with a little crest, blinking while protected
  const blink = m.safe > 0 && m.stun <= 0 && !reduceMotion && Math.floor(time * 8) % 2 === 0;
  c.globalAlpha = blink ? 0.55 : 1;
  const r = myRadius();
  drawFish(c, m.x, m.y, r, m.face, '#ff4d4d', { t: S.time * (dashing() ? 2 : 1), open: S.chomp });
  c.strokeStyle = '#fff'; c.lineWidth = 2;
  c.beginPath(); c.ellipse(m.x, m.y, r * 1.2, r * 0.88, 0, 0, Math.PI * 2); c.stroke();
  c.globalAlpha = 1;
  if (m.stun > 0) { c.fillStyle = '#fff'; c.font = 'bold 18px ' + INFO.font; c.textAlign = 'center'; c.fillText('✶ ✶ ✶', m.x, m.y - r - 6); }

  if (S.level.murk) {
    const d = c.createRadialGradient(m.x, m.y, 100, m.x, m.y, 270);
    d.addColorStop(0, 'rgba(2,4,14,0)'); d.addColorStop(1, 'rgba(2,4,14,.93)');
    c.fillStyle = d; c.fillRect(0, 0, W, H);
  }
  // Growth meter with a mark for every growth step, and the dash gauge
  c.fillStyle = 'rgba(8,30,50,.55)';
  roundRect(c, 12, 8, W - 24, 14, 7); c.fill();
  c.fillStyle = '#ffdf5d';
  roundRect(c, 12, 8, Math.max(14, (W - 24) * clamp(S.food / S.level.goal, 0, 1)), 14, 7); c.fill();
  c.fillStyle = '#fff';
  for (let i = 1; i < Math.min(STEPS.length, S.level.mix.length); i++) c.fillRect(12 + (W - 24) * STEPS[i], 6, 2, 18);
  c.fillStyle = 'rgba(8,30,50,.55)'; c.fillRect(12, 27, 100, 6);
  c.fillStyle = '#9ff3ff'; c.fillRect(12, 27, 100 * S.stamina, 6);
  if (S.level.current) {
    c.fillStyle = '#fff'; c.font = 'bold 16px ' + INFO.font; c.textAlign = 'right';
    c.fillText(Math.abs(S.flow) < 8 ? 'current turning' : S.flow > 0 ? 'current ≫' : '≪ current', W - 12, 40);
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
