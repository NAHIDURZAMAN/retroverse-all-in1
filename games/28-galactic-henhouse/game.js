/* =========================================================
   28 · GALACTIC HENHOUSE: game.js
   Space hens, falling eggs and golden corn.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → formations → hens and eggs
             → the rooster → rocket and weapons → drawing → shared shell
   ========================================================= */
'use strict';

const W = 660;
const H = 700;
const INFO = { id: 'galactic-henhouse', font: '"Arial Rounded MT Bold", Nunito, "Trebuchet MS", sans-serif' };

/* ---------------------------------------------------------
   Levels. Each wave: [formation, number of hens, hits per hen]
     rows – a block that sways · circle – a turning ring · eight – a figure of eight
     snake – a long line that winds down · rain – popcorn meteors · boss – the rooster
   eggs: eggs per second · corn: golden cobs that must be caught for the third star, as a share
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Barnyard Orbit', text: 'Shoot the hens, dodge the eggs, and catch the corn they drop.', waves: [['rows', 14, 1], ['rows', 21, 1]], eggs: 0.8 },
  { name: 'Ring of Feathers', text: 'They have learned to fly in circles.', waves: [['circle', 12, 1], ['rows', 21, 1], ['circle', 16, 1]], eggs: 0.9 },
  { name: 'Popcorn Belt', text: 'Hot popcorn meteors! Shoot them or slip between them.', waves: [['rows', 14, 1], ['rain', 26, 2], ['circle', 14, 2]], eggs: 0.9 },
  { name: 'Conga Line', text: 'A long line of hens comes winding down.', waves: [['snake', 18, 1], ['eight', 14, 1], ['snake', 24, 1]], eggs: 1 },
  { name: 'Commander Cluck', text: 'The rooster in charge would like a word with you.', waves: [['rows', 21, 1], ['boss', 110, 1]], eggs: 1 },
  { name: 'Helmet Hens', text: 'Someone gave them helmets. They take more hits now.', waves: [['rows', 21, 2], ['circle', 14, 3], ['eight', 16, 2]], eggs: 1.1 },
  { name: 'Double Eight', text: 'Figures of eight, over and over again.', waves: [['eight', 16, 2], ['rain', 34, 2], ['eight', 20, 2]], eggs: 1.2 },
  { name: 'Egg Storm', text: 'It is raining eggs. Bring an umbrella, or fast fingers.', waves: [['rows', 28, 2], ['snake', 24, 2], ['circle', 18, 2]], eggs: 1.7 },
  { name: 'Coop Fortress', text: 'Four full waves guard the way to the golden nest.', waves: [['circle', 18, 3], ['rows', 28, 2], ['rain', 40, 2], ['eight', 20, 3]], eggs: 1.5 },
  { name: 'The Golden Nest', text: 'Commander Cluck is back. He is bigger, and he is very cross.', waves: [['snake', 24, 2], ['circle', 18, 3], ['boss', 200, 2]], eggs: 1.5 },
];
const EXTRA = null;
const starRules = () => ['Clear every wave', 'Never lose a life', 'Catch at least 60% of the corn'];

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
   Formations: a formula gives every hen its place at any moment.
   i = which hen, n = how many, t = seconds since the wave began
   --------------------------------------------------------- */
const TAU = Math.PI * 2;
const FORMATIONS = {
  rows(i, n, t) {
    const row = Math.floor(i / 7);
    return { x: W / 2 + (i % 7 - 3) * 74 + Math.sin(t * 0.8) * 60, y: 85 + row * 62 + Math.sin(t * 1.6 + i) * 6 };
  },
  circle(i, n, t) {
    // Two rings that turn in opposite directions
    const inner = i % 3 === 2;
    const count = inner ? Math.floor(n / 3) : n - Math.floor(n / 3);
    const place = inner ? (i - 2) / 3 : i - Math.floor(i / 3);
    const a = place / count * TAU + t * (inner ? -0.8 : 0.55);
    const r = inner ? 72 : 158;
    return { x: W / 2 + Math.cos(a) * r * 1.35, y: 205 + Math.sin(a) * r * 0.85 };
  },
  eight(i, n, t) {
    const a = i / n * TAU + t * 0.6;
    return { x: W / 2 + Math.sin(a) * 260, y: 190 + Math.sin(a * 2) * 115 };
  },
  snake(i, n, t) {
    // The line winds down to the middle of the screen, then climbs back up
    const a = t * 0.75 - i * 0.24;
    const down = 0.5 - 0.5 * Math.cos(Math.max(0, a) * 0.42);
    return { x: W / 2 + Math.sin(a * 1.35) * 265, y: 70 + down * 270 };
  },
};

/* ---------------------------------------------------------
   Waves
   --------------------------------------------------------- */
const SPEED = 340;
let S = null;

function setupLevel(level) {
  S = {
    level, wave: 0, waveTime: 0, hens: [], popcorn: [], eggs: [], corn: [], gifts: [], shots: [], boss: null, toDrop: 0,
    x: W / 2, y: 610, tilt: 0, lives: 3, safe: 1.5, cool: 0, weapon: 'single', power: 1, giftIn: 9,
    egg: 1.5, time: 0, pause: 0, score: 0, dropped: 0, caught: 0, aim: null, dragging: false, grab: null,
  };
  startWave();
}

function startWave() {
  const [kind, count, hp] = S.level.waves[S.wave];
  S.kind = kind;
  S.count = count;
  S.waveTime = 0;
  if (kind === 'boss') {
    S.boss = { x: W / 2, y: -120, hp: count, max: count, time: 0, cool: 2.5, attack: 0, level: hp, flash: 0 };
    sound.tone(330, 0.6, 'sawtooth', 0.15, 660);
  } else if (kind === 'rain') {
    S.toDrop = count;
  } else {
    for (let i = 0; i < count; i++) {
      S.hens.push({ i, hp, max: hp, flash: 0, x: 0, y: -100, from: { x: i % 2 ? -60 : W + 60, y: 120 + (i * 53) % 260 }, flap: random() * 6 });
    }
  }
}

function moveHens(dt) {
  for (const h of S.hens) {
    h.flash -= dt;
    // Fly in from the side to the place in the formation, one after the other
    const t = clamp((S.waveTime - h.i * 0.07) / 1.3, 0, 1);
    const ease = t * t * (3 - 2 * t);
    const home = FORMATIONS[S.kind](h.i, S.count, S.waveTime);
    h.x = lerp(h.from.x, home.x, ease);
    h.y = lerp(h.from.y, home.y, ease);
    h.ready = t === 1;
  }
}

function layEgg(x, y, vx = 0, vy = 0) {
  S.eggs.push({ x, y, vx, vy: vy || rand(165, 225), spin: rand(0, 6) });
}

/* ---------------------------------------------------------
   The rooster
   --------------------------------------------------------- */
function moveBoss(b, dt) {
  b.time += dt;
  b.flash -= dt;
  if (!b.arrived) {                      // first he comes down from the top…
    b.y += 120 * dt;
    if (b.y < 150) return;
    b.arrived = true;
    b.time = 0;
  }
  b.x = W / 2 + Math.sin(b.time * (0.7 + b.level * 0.12)) * 190;      // …then he sways from side to side
  b.y = 150 + Math.sin(b.time * 1.7) * 18;
  b.cool -= dt;
  if (b.cool > 0) return;
  const cross = b.hp < b.max * 0.45;
  const kind = b.attack++ % 3;
  if (kind === 0) for (let i = -2 - b.level; i <= 2 + b.level; i++) layEgg(b.x, b.y + 60, i * 62, 195);        // a fan
  if (kind === 1) {                                                                                         // aimed
    for (let i = 0; i < 3; i++) {
      const a = Math.atan2(S.y - b.y - 50, S.x - b.x) + (i - 1) * 0.2;
      layEgg(b.x, b.y + 50, Math.cos(a) * 265, Math.sin(a) * 265);
    }
  }
  if (kind === 2) { const gap = rand(80, W - 80); for (let x = 24; x < W; x += 52) if (Math.abs(x - gap) > 78) layEgg(x, 20, 0, 180); }     // a curtain with a gap
  b.cool = (cross ? 1.3 : 1.7) - b.level * 0.05;
  sound.tone(520, 0.15, 'sawtooth', 0.08, 300);
}

/* ---------------------------------------------------------
   Rocket and weapons
   --------------------------------------------------------- */
const WEAPONS = { single: 'Corn cannon', fork: 'Pitchfork', beam: 'Milk beam' };

function fire() {
  if (S.cool > 0) return;
  const p = S.power;
  const add = (dx, vx, damage = 1, r = 5) => S.shots.push({ x: S.x + dx, y: S.y - 24, vx, damage, r, kind: S.weapon });
  if (S.weapon === 'single') {
    S.cool = 0.2 - p * 0.012;
    for (let i = 0; i < Math.min(p, 3); i++) add((i - (Math.min(p, 3) - 1) / 2) * 13, 0);
  } else if (S.weapon === 'fork') {
    S.cool = 0.3 - p * 0.012;
    const n = 2 + p;
    for (let i = 0; i < n; i++) add(0, (i - (n - 1) / 2) * 82);
  } else {
    S.cool = 0.36 - p * 0.015;
    add(0, 0, 2 + p, 9 + p * 2);
  }
  sound.tone(S.weapon === 'beam' ? 300 : 560, 0.08, 'triangle', 0.1, 220);
}

function openGift(gift) {
  // The same weapon again makes it stronger; a new one keeps your power
  if (gift.weapon === S.weapon || gift.weapon === 'power') S.power = Math.min(5, S.power + 1);
  else S.weapon = gift.weapon;
  floatText(gift.weapon === 'power' ? 'More power!' : WEAPONS[S.weapon] + (S.power > 1 ? ' ' + S.power : '!'), clamp(S.x, 90, W - 90), S.y - 40, '#ffc21f');
  S.score += 50;
  sound.tone(523, 0.3, 'triangle', 0.22, 1046);
}

function dropCorn(x, y, count = 1) {
  for (let i = 0; i < count; i++) {
    S.corn.push({ x: x + (i - (count - 1) / 2) * 24, y, vy: -120, spin: rand(0, 6) });
    S.dropped++;
  }
}

function hitHen(h, damage) {
  h.hp -= damage;
  h.flash = 0.08;
  if (h.hp > 0) return;
  h.dead = true;
  S.score += 20 * h.max;
  burst(h.x, h.y, '#ffffff', 14, 150, 5);
  sound.tone(700, 0.12, 'sawtooth', 0.1, 1100);
  sound.noise(0.1, 0.15, 2500);
  if (random() < 0.5) dropCorn(h.x, h.y);
}

function loseLife() {
  if (S.safe > 0 || game.state !== 'playing') return;
  S.lives--;
  S.power = Math.max(1, S.power - 1);
  S.safe = 2.4;
  burst(S.x, S.y, '#ffc21f', 26, 230, 5);
  sound.noise(0.45, 0.5, 700);
  if (S.lives <= 0) endLevel({ stars: 0, score: S.score, title: 'Scrambled!', reason: `Wave ${S.wave + 1} of ${S.level.waves.length}` });
}

function moveRocket(dt) {
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (dx || dy) S.aim = null;
  let step = SPEED * dt;
  if (S.aim) {
    dx = S.aim.x - S.x;
    dy = S.aim.y - S.y;
    step = Math.min(step * 1.3, Math.hypot(dx, dy));
  }
  const length = Math.hypot(dx, dy);
  if (length > 0.01) { S.x += dx / length * step; S.y += dy / length * step; }
  S.x = clamp(S.x, 24, W - 24);
  S.y = clamp(S.y, 400, H - 36);
  S.tilt = lerp(S.tilt, length > 0.01 ? dx / length : 0, Math.min(1, dt * 9));
}

const starsFor = (lives, caught, dropped) => 1 + (lives === 3 ? 1 : 0) + (caught >= dropped * 0.6 ? 1 : 0);
const touching = (a, r) => Math.hypot(a.x - S.x, a.y - S.y) < r;

function updateShots(dt) {
  for (const s of S.shots) {
    s.x += s.vx * dt;
    s.y -= 640 * dt;
    const h = S.hens.find((o) => !o.dead && Math.hypot(o.x - s.x, o.y - s.y) < 23 + s.r);
    if (h) { hitHen(h, s.damage); s.dead = true; continue; }
    const m = S.popcorn.find((o) => !o.dead && Math.hypot(o.x - s.x, o.y - s.y) < o.r + s.r);
    if (m) {
      s.dead = true;
      m.hp -= s.damage;
      if (m.hp <= 0) { m.dead = true; S.score += 15; burst(m.x, m.y, '#fff3c4', 12, 130, 6); sound.noise(0.1, 0.2, 3000); if (random() < 0.3) dropCorn(m.x, m.y); }
      continue;
    }
    const b = S.boss;
    if (b && b.y > 60 && Math.hypot(b.x - s.x, (b.y - s.y) * 0.9) < 74) { s.dead = true; b.hp -= s.damage; b.flash = 0.06; S.score += 3 * s.damage; }
  }
  S.shots = S.shots.filter((s) => !s.dead && s.y > -20 && s.x > -20 && s.x < W + 20);
  S.hens = S.hens.filter((h) => !h.dead);
}

function updateGame(dt) {
  S.time += dt;
  S.waveTime += dt;
  S.safe -= dt;
  S.cool -= dt;
  moveRocket(dt);
  if (keys.fire || S.dragging) fire();
  moveHens(dt);
  if (S.boss) moveBoss(S.boss, dt);

  // Eggs: a random hen that has reached its place lays one
  S.egg -= dt;
  if (S.egg <= 0) {
    const ready = S.hens.filter((h) => h.ready);
    if (ready.length) { const h = pick(ready); layEgg(h.x, h.y + 20); }
    S.egg = rand(0.6, 1.4) / S.level.eggs;
  }
  // Popcorn meteors
  if (S.toDrop > 0 && S.waveTime > 0.8) {
    S.toDrop--;
    S.waveTime = 0.8 - rand(0.25, 0.5);
    const r = rand(15, 27);
    S.popcorn.push({ x: rand(30, W - 30), y: -30, vx: rand(-45, 45), vy: rand(150, 235), r, hp: r > 21 ? 3 : 2, spin: rand(0, 6) });
  }
  // A gift floats down from time to time
  S.giftIn -= dt;
  if (S.giftIn <= 0) { S.gifts.push({ x: rand(60, W - 60), y: -20, weapon: pick(['single', 'fork', 'beam', 'power']) }); S.giftIn = rand(11, 15); }

  updateShots(dt);
  for (const e of S.eggs) {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (touching(e, 21) && S.safe <= 0) { e.dead = true; loseLife(); }
    else if (e.y > H - 14) { e.dead = true; burst(e.x, H - 14, '#ffd84a', 5, 60, 5); }
  }
  for (const m of S.popcorn) {
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (touching(m, m.r + 13) && S.safe <= 0) { m.dead = true; loseLife(); }
  }
  for (const k of S.corn) {
    k.vy = Math.min(k.vy + 260 * dt, 150);
    k.y += k.vy * dt;
    k.x = clamp(k.x, 14, W - 14);
    if (touching(k, 40)) { k.dead = true; S.caught++; S.score += 25; sound.tone(880, 0.08, 'triangle', 0.18, 1175); }
  }
  for (const g of S.gifts) {
    g.y += 95 * dt;
    if (touching(g, 40)) { g.dead = true; openGift(g); }
  }
  if (S.hens.some((h) => touching(h, 38)) || (S.boss && touching(S.boss, 88))) loseLife();
  S.eggs = S.eggs.filter((e) => !e.dead && e.x > -20 && e.x < W + 20);
  S.popcorn = S.popcorn.filter((m) => !m.dead && m.y < H + 40);
  S.corn = S.corn.filter((k) => !k.dead && k.y < H + 20);
  S.gifts = S.gifts.filter((g) => !g.dead && g.y < H + 30);
  if (game.state !== 'playing') return;

  if (S.boss && S.boss.hp <= 0) {
    for (let i = 0; i < 6; i++) burst(S.boss.x + (i - 2.5) * 26, S.boss.y + (i % 2) * 30, i % 2 ? '#ffffff' : '#f0482e', 22, 240, 6);
    dropCorn(S.boss.x, S.boss.y, 7);
    S.score += 500;
    S.eggs = [];
    S.boss = null;
    sound.noise(0.8, 0.6, 600);
  }
  if (S.hens.length || S.popcorn.length || S.boss || S.toDrop > 0) return;

  // The wave is over once the last corn has fallen
  S.pause += dt;
  if (S.pause < 0.9 || (S.corn.length && S.pause < 5)) return;
  S.pause = 0;
  if (S.wave + 1 < S.level.waves.length) { S.wave++; startWave(); return; }
  S.score += S.lives * 100;
  endLevel({ stars: starsFor(S.lives, S.caught, S.dropped), score: S.score, title: 'Cluck you very much!', reason: `${S.caught} of ${S.dropped} cobs of corn` });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') fire(); }
function onPointer(type, x, y, kind) {
  if (type === 'down') { S.dragging = true; S.grab = { x: S.x - x, y: S.y - y }; }
  if (type === 'up') { S.dragging = false; if (kind !== 'mouse') S.aim = null; return; }
  if (kind === 'mouse') S.aim = { x, y: Math.max(400, y) };
  else if (S.dragging) S.aim = { x: x + S.grab.x, y: y + S.grab.y };
}

const hudValues = () => [['Score', S.score], ['Wave', `${S.wave + 1}/${S.level.waves.length}`], ['Corn', `${S.caught}/${S.dropped}`], ['Lives', '●'.repeat(Math.max(0, S.lives))]];

/* ---------------------------------------------------------
   Drawing: thick dark outlines, like a cartoon
   --------------------------------------------------------- */
const INK = '#26235a';

function blob(c, color, x, y, rx, ry = rx, angle = 0) {
  c.fillStyle = color;
  c.beginPath(); c.ellipse(x, y, rx, ry, angle, 0, TAU); c.fill(); c.stroke();
}
function shape(c, color, points) {
  c.fillStyle = color;
  c.beginPath(); points.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); c.stroke();
}

/** One hen. The boss is the same bird, only much bigger and with a cape and a crown. */
function drawHen(c, h, size, time, boss) {
  const flap = reduceMotion ? 0 : Math.sin(time * 11 + (h.flap || 0)) * 0.5;
  c.save();
  c.translate(h.x, h.y);
  c.scale(size, size);
  c.strokeStyle = INK; c.lineWidth = boss ? 1.4 : 2.5; c.lineJoin = 'round';
  const body = h.flash > 0 ? '#ffd0c4' : boss ? '#ffe3b0' : '#ffffff';
  if (boss) shape(c, '#7a3fd0', [[-14, -4], [-34, 30], [34, 30], [14, -4]]);
  shape(c, '#ff9d2e', [[-8, 16], [-11, 25], [-4, 25]]); shape(c, '#ff9d2e', [[8, 16], [11, 25], [4, 25]]);
  blob(c, body, -19, 3, 11, 6, -0.4 - flap); blob(c, body, 19, 3, 11, 6, 0.4 + flap);
  blob(c, body, 0, 5, 17, 15);
  for (const dx of [-5, 0, 5]) blob(c, '#f0482e', dx, -22 + Math.abs(dx) * 0.4, 4, 5);
  blob(c, body, 0, -11, 11, 10);
  if (h.max > 1 && !boss) { c.fillStyle = '#8fb4d8'; c.beginPath(); c.arc(0, -13, 12, Math.PI, 0); c.closePath(); c.fill(); c.stroke(); }
  if (boss) shape(c, '#ffc21f', [[-9, -20], [-11, -33], [-4, -26], [0, -36], [4, -26], [11, -33], [9, -20]]);
  blob(c, '#fff', -4.5, -12, 3.6); blob(c, '#fff', 4.5, -12, 3.6);
  c.fillStyle = INK; circle(c, -4, -11, 1.7); c.fill(); circle(c, 4, -11, 1.7); c.fill();
  shape(c, '#ff9d2e', [[-4, -7], [4, -7], [0, -1]]);
  blob(c, '#f0482e', 0, 1, 2.5, 3.5);
  if (boss) { c.beginPath(); c.moveTo(-9, -18); c.lineTo(-2, -15); c.moveTo(9, -18); c.lineTo(2, -15); c.stroke(); }
  c.restore();
}

function drawRocket(c, time) {
  c.save();
  c.translate(S.x, S.y);
  c.rotate(S.tilt * 0.2);
  c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round';
  const flame = reduceMotion ? 14 : 12 + Math.sin(time * 45) * 5;
  shape(c, '#ffc21f', [[-7, 18], [0, 20 + flame], [7, 18]]);
  shape(c, '#f0482e', [[-10, 4], [-22, 20], [-9, 18]]); shape(c, '#f0482e', [[10, 4], [22, 20], [9, 18]]);
  c.fillStyle = '#4fb3f5'; c.beginPath(); c.moveTo(0, -28); c.quadraticCurveTo(16, -8, 11, 19); c.lineTo(-11, 19); c.quadraticCurveTo(-16, -8, 0, -28); c.fill(); c.stroke();
  blob(c, '#fff7dd', 0, -4, 6.5);
  c.restore();
}

function drawGame(c, time) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a2468'); g.addColorStop(1, '#5b63d6');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff';
  for (let i = 0; i < 50; i++) {
    const y = ((i * i * 47 + i * 83) % H + (reduceMotion ? 0 : S.time * (12 + (i % 4) * 14))) % H;
    c.globalAlpha = 0.3 + (i % 4) * 0.2;
    circle(c, (i * i * 71 + i * 37) % W, y, 1 + (i % 4) * 0.5); c.fill();
  }
  c.globalAlpha = 1;
  c.strokeStyle = INK; c.lineWidth = 3;
  blob(c, '#7fd36b', 90, 610, 52); c.fillStyle = '#5bb04c'; circle(c, 72, 596, 13); c.fill(); circle(c, 108, 626, 18); c.fill();
  blob(c, '#ff9fb2', 575, 330, 26); c.beginPath(); c.ellipse(575, 330, 44, 9, -0.3, 0.2, 2.95); c.stroke();

  for (const k of S.corn) {
    c.save(); c.translate(k.x, k.y); c.rotate(Math.sin(k.spin + S.time * 3) * 0.5);
    c.strokeStyle = INK; c.lineWidth = 2;
    blob(c, '#ffc21f', 0, -2, 7, 13); shape(c, '#58b947', [[-9, 0], [0, 15], [9, 0], [0, 6]]);
    c.fillStyle = '#e09a00'; for (const [x, y] of [[-3, -8], [3, -8], [0, -4], [-3, 0], [3, 0]]) { circle(c, x, y, 1.4); c.fill(); }
    c.restore();
  }
  for (const f of S.gifts) {
    c.strokeStyle = INK; c.lineWidth = 3;
    c.fillStyle = { single: '#ffc21f', fork: '#7fd36b', beam: '#ffffff', power: '#f0482e' }[f.weapon];
    roundRect(c, f.x - 16, f.y - 14, 32, 28, 5); c.fill(); c.stroke();
    c.fillStyle = INK; c.fillRect(f.x - 2.5, f.y - 14, 5, 28);
    blob(c, '#ff9fb2', f.x - 7, f.y - 18, 7, 4, 0.4); blob(c, '#ff9fb2', f.x + 7, f.y - 18, 7, 4, -0.4);
  }
  for (const m of S.popcorn) {
    c.save(); c.translate(m.x, m.y); c.rotate(m.spin + (reduceMotion ? 0 : S.time * 2));
    c.strokeStyle = '#b8762a'; c.lineWidth = 3;
    for (let k = 0; k < 5; k++) blob(c, '#fff3c4', Math.cos(k * 1.257) * m.r * 0.5, Math.sin(k * 1.257) * m.r * 0.5, m.r * 0.55);
    c.fillStyle = '#fff3c4'; circle(c, 0, 0, m.r * 0.6); c.fill(); c.fillStyle = '#e09a00'; circle(c, 0, 0, m.r * 0.2); c.fill();
    c.restore();
  }
  for (const h of S.hens) drawHen(c, h, 1, time, false);
  if (S.boss) {
    drawHen(c, S.boss, 3.4, time, true);
    c.fillStyle = INK; roundRect(c, W / 2 - 150, 12, 300, 16, 8); c.fill();
    c.fillStyle = '#f0482e'; roundRect(c, W / 2 - 147, 15, Math.max(6, 294 * clamp(S.boss.hp / S.boss.max, 0, 1)), 10, 5); c.fill();
  }
  for (const s of S.shots) {
    c.strokeStyle = INK; c.lineWidth = 2;
    if (s.kind === 'beam') blob(c, '#ffffff', s.x, s.y, s.r * 0.7, 18);
    else blob(c, s.kind === 'fork' ? '#a8f08f' : '#ffc21f', s.x, s.y, 4.5, 9, s.vx / 640);
  }
  for (const e of S.eggs) {
    c.save(); c.translate(e.x, e.y); c.rotate(reduceMotion ? 0 : Math.sin(S.time * 4 + e.spin) * 0.3);
    c.strokeStyle = INK; c.lineWidth = 2.5; blob(c, '#fff7ea', 0, 0, 8.5, 11);
    c.fillStyle = '#f3cfa8'; circle(c, 2.5, 3, 2); c.fill();
    c.restore();
  }
  if (S.safe <= 0 || Math.floor(S.safe * 10) % 2 === 0) drawRocket(c, time);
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
