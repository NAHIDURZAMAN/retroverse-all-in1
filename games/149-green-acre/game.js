/* =========================================================
   149 · GREEN ACRE: game.js
   A small farm: plant seeds, water them, harvest the crop and
   sell it at the market for in-game coins.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building the farm
             → growing and trading → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'green-acre', font: '"Gill Sans", "Gill Sans MT", Cabin, "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Crops: seed price, seconds to grow, sale price, how fast they drink
   Levels: size = [columns, rows] · seeds: what the shop offers
     coins: in the purse at the start · goal: coins to reach · time: seconds until the season ends
     can: waterings per filled can · crows: seconds between crows (0 = none)
     weeds: seconds between weeds · swing: how much market prices move · rain: seconds between showers
     par: seconds for a star
   --------------------------------------------------------- */
const CROPS = {
  radish: { name: 'Radish', cost: 2, grow: 8, sell: 5, thirst: 1, leaf: '#4f9d4a', fruit: '#e5446d' },
  carrot: { name: 'Carrot', cost: 4, grow: 13, sell: 11, thirst: 1, leaf: '#3f8f3f', fruit: '#f08a24' },
  corn: { name: 'Corn', cost: 7, grow: 20, sell: 21, thirst: 0.9, leaf: '#6aa836', fruit: '#f5cc30' },
  berry: { name: 'Berry', cost: 10, grow: 17, sell: 28, thirst: 1.5, leaf: '#2f7d4f', fruit: '#d62839' },
  pumpkin: { name: 'Pumpkin', cost: 15, grow: 30, sell: 52, thirst: 1.2, leaf: '#4c7a2a', fruit: '#e8650e' },
};
const LEVELS = [
  { name: 'First Furrow', text: 'Tap soil to plant, tap again to water. Harvest ripe crops, then tap the market stall to sell.', size: [3, 2], seeds: ['radish'], coins: 14, goal: 50, time: 150, can: 8, crows: 0, weeds: 0, swing: 0, rain: 0, par: 70 },
  { name: 'Carrot Patch', text: 'Carrots take longer but pay better. Dry plants stop growing.', size: [3, 3], seeds: ['radish', 'carrot'], coins: 16, goal: 100, time: 170, can: 8, crows: 0, weeds: 0, swing: 0, rain: 0, par: 85 },
  { name: 'Weeding Day', text: 'Weeds take over empty soil. Tap to pull them.', size: [4, 3], seeds: ['radish', 'carrot'], coins: 20, goal: 150, time: 180, can: 8, crows: 0, weeds: 7, swing: 0, rain: 0, par: 90 },
  { name: 'Crow Alert', text: 'Crows peck at your crops. Tap a crow to shoo it away!', size: [4, 3], seeds: ['carrot', 'corn'], coins: 30, goal: 230, time: 200, can: 8, crows: 9, weeds: 0, swing: 0, rain: 0, par: 110 },
  { name: 'Market Days', text: 'Prices now go up and down. Sell when the arrows point up.', size: [4, 3], seeds: ['radish', 'carrot', 'corn'], coins: 30, goal: 300, time: 220, can: 8, crows: 12, weeds: 0, swing: 0.4, rain: 0, par: 130 },
  { name: 'Spring Showers', text: 'Rain waters everything for free. Berries are very thirsty.', size: [4, 4], seeds: ['carrot', 'corn', 'berry'], coins: 40, goal: 420, time: 220, can: 8, crows: 12, weeds: 10, swing: 0.3, rain: 25, par: 120 },
  { name: 'Dry Summer', text: 'A hot sun and a small can. Visit the well often.', size: [4, 4], seeds: ['carrot', 'corn', 'berry'], coins: 40, goal: 450, time: 240, can: 6, crows: 13, weeds: 12, swing: 0.3, rain: 0, par: 140 },
  { name: 'Pumpkin Fair', text: 'Big pumpkins, big money, long wait.', size: [4, 4], seeds: ['radish', 'corn', 'pumpkin'], coins: 45, goal: 600, time: 260, can: 9, crows: 10, weeds: 10, swing: 0.4, rain: 40, par: 160 },
  { name: 'Busy Harvest', text: 'A wide field and hungry crows.', size: [5, 4], seeds: ['carrot', 'corn', 'berry', 'pumpkin'], coins: 60, goal: 850, time: 270, can: 10, crows: 8, weeds: 9, swing: 0.4, rain: 45, par: 170 },
  { name: 'Green Acre Estate', text: 'Every crop, every trick. Run the finest farm in the valley.', size: [5, 4], seeds: ['radish', 'carrot', 'corn', 'berry', 'pumpkin'], coins: 70, goal: 1200, time: 320, can: 10, crows: 8, weeds: 9, swing: 0.5, rain: 45, par: 210 },
];
const EXTRA = null;
const starRules = (level) => [`Earn ${level.goal} coins before the season ends`, 'Lose no more than one crop', `Finish in ${formatTime(level.par)} or faster`];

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
   Building the farm
   --------------------------------------------------------- */
const FIELD = { x: 20, y: 96, w: 440, h: 400 };
const SEED_BAR = { y: 510, h: 74 };
const WELL = { x: 20, y: 598, w: 150, h: 88 };
const STALL = { x: 186, y: 598, w: 274, h: 88 };
const BARN_SIZE = 24;
const DRY = 1 / 11;          // moisture lost each second
const WILT = 14;             // a dry plant dies after this many seconds
const ROT = 24;              // a ripe crop spoils after this many seconds
let S = null;

function setupLevel(level) {
  const [cols, rows] = level.size;
  const size = Math.min(FIELD.w / cols, FIELD.h / rows);
  S = {
    level, cols, rows, size, left: (W - size * cols) / 2, top: FIELD.y + (FIELD.h - size * rows) / 2,
    plots: [], coins: level.coins, time: 0, seed: level.seeds[0], can: level.can, barn: [], lost: 0, earned: 0,
    crowIn: level.crows, weedIn: level.weeds, rainIn: level.rain, rain: 0, price: {}, trend: {}, cursor: { col: 0, row: 0 }, showCursor: false, last: null,
  };
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      S.plots.push({ col, row, x: S.left + col * size, y: S.top + row * size, crop: null, age: 0, moist: 0, dry: 0, ripe: 0, weed: false, dead: false, crow: 0 });
    }
  }
  updatePrices();
}

const plotAt = (col, row) => S.plots[row * S.cols + col];
const isRipe = (p) => !!p.crop && !p.dead && p.age >= CROPS[p.crop].grow;

/** Market prices swing gently, each crop in its own rhythm. */
function updatePrices() {
  Object.keys(CROPS).forEach((id, i) => {
    const wave = (t) => 1 + S.level.swing * Math.sin(t * 0.22 + i * 2.1);
    S.price[id] = Math.max(1, Math.round(CROPS[id].sell * wave(S.time)));
    S.trend[id] = !S.level.swing ? 0 : Math.sign(wave(S.time + 1) - wave(S.time));
  });
}

const barnValue = () => S.barn.reduce((sum, id) => sum + S.price[id], 0);

/* ---------------------------------------------------------
   Growing and trading
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  updatePrices();
  const L = S.level;
  if (L.rain) {
    S.rain = Math.max(0, S.rain - dt);
    if ((S.rainIn -= dt) <= 0) { S.rainIn = L.rain; S.rain = 3; sound.noise(1.2, 0.12, 1800); }
  }
  for (const p of S.plots) growPlot(p, dt);
  if (L.weeds && (S.weedIn -= dt) <= 0) {
    S.weedIn = L.weeds;
    const free = S.plots.filter((p) => !p.crop && !p.weed);
    if (free.length) pick(free).weed = true;
  }
  if (L.crows && (S.crowIn -= dt) <= 0) {
    S.crowIn = L.crows * rand(0.7, 1.3);
    const food = S.plots.filter((p) => p.crop && !p.dead && !p.crow);
    if (food.length) { pick(food).crow = 7; sound.tone(330, 0.12, 'sawtooth', 0.08, 220); sound.tone(300, 0.14, 'sawtooth', 0.08, 200, 0.16); }
  }
  if (game.state === 'playing') checkEnd();
}

function growPlot(p, dt) {
  if (!p.crop || p.dead) return;
  const crop = CROPS[p.crop];
  if (S.rain > 0) p.moist = 1;
  if (isRipe(p)) {
    if ((p.ripe += dt) > ROT) loseCrop(p, 'Spoiled');
  } else if (p.moist > 0) {
    p.age += dt;
    p.dry = 0;
    p.moist = Math.max(0, p.moist - DRY * crop.thirst * dt);
    if (isRipe(p)) sound.tone(880, 0.1, 'sine', 0.1, 1200);
  } else if ((p.dry += dt) > WILT) {
    loseCrop(p, 'Wilted');
  }
  if (p.crow > 0 && !p.dead && (p.crow -= dt) <= 0) loseCrop(p, 'Eaten');
}

function loseCrop(p, why) {
  p.dead = true;
  p.crow = 0;
  S.lost++;
  floatText(why + '!', p.x + S.size / 2, p.y + S.size / 2, '#ffb4a2');
  sound.tone(240, 0.3, 'triangle', 0.15, 110);
}

function clearPlot(p) {
  Object.assign(p, { crop: null, age: 0, moist: 0, dry: 0, ripe: 0, weed: false, dead: false, crow: 0 });
}

/** One tap on a plot does whatever that plot needs. Returns what was done. */
function tend(p) {
  const x = p.x + S.size / 2;
  const y = p.y + S.size / 2;
  if (p.crow > 0) { p.crow = 0; floatText('Shoo!', x, y, '#fff'); sound.noise(0.15, 0.25, 3000); return 'shoo'; }
  if (p.dead) { clearPlot(p); tick(200); return 'clear'; }
  if (p.weed) { clearPlot(p); burst(x, y, '#5a9a3a', 8, 90, 5); tick(260); return 'weed'; }
  if (!p.crop) {
    const crop = CROPS[S.seed];
    if (S.coins < crop.cost) { floatText('Not enough coins', x, y, '#ffb4a2'); return null; }
    S.coins -= crop.cost;
    p.crop = S.seed;
    burst(x, y, '#c99a6b', 6, 60, 4);
    tick(330);
    return 'plant';
  }
  if (isRipe(p)) {
    if (S.barn.length >= BARN_SIZE) { floatText('Barn full: sell first', x, y, '#ffd166'); return null; }
    S.barn.push(p.crop);
    floatText('+1 ' + CROPS[p.crop].name, x, y, '#fff3b0');
    burst(x, y, CROPS[p.crop].fruit, 10, 110, 5);
    sound.tone(620, 0.12, 'triangle', 0.2, 930);
    clearPlot(p);
    return 'harvest';
  }
  if (p.moist > 0.6) return null;                      // still wet enough
  if (S.can <= 0) { floatText('Can is empty: go to the well', clamp(x, 120, W - 120), y, '#9fd8ff'); return null; }
  S.can--;
  p.moist = 1;
  burst(x, y, '#7cc6fe', 9, 70, 4);
  sound.noise(0.18, 0.15, 2200);
  return 'water';
}

function fillCan() {
  S.can = S.level.can;
  floatText('Can filled', WELL.x + WELL.w / 2, WELL.y, '#fff');
  sound.tone(300, 0.25, 'sine', 0.2, 600);
}

function sell() {
  if (!S.barn.length) { floatText('Nothing to sell', STALL.x + STALL.w / 2, STALL.y, '#fff'); return 0; }
  const money = barnValue();
  S.coins += money;
  S.earned += money;
  S.barn = [];
  floatText('+' + money + ' coins', STALL.x + STALL.w / 2, STALL.y, '#ffe066');
  burst(STALL.x + STALL.w / 2, STALL.y + 20, '#ffd166', 18, 160, 5);
  [784, 988, 1319].forEach((f, i) => sound.tone(f, 0.14, 'triangle', 0.18, 0, i * 0.07));
  checkEnd();
  return money;
}

function chooseSeed(id) {
  if (S.level.seeds.includes(id)) { S.seed = id; tick(440); }
}

const tick = (f) => sound.tone(f, 0.06, 'triangle', 0.12);

const starsFor = (lost, time, par) => 1 + (lost <= 1 ? 1 : 0) + (time <= par ? 1 : 0);

function checkEnd() {
  const L = S.level;
  if (S.coins >= L.goal) {
    endLevel({ stars: starsFor(S.lost, S.time, L.par), score: S.coins + Math.max(0, Math.round(L.time - S.time)) * 2 - S.lost * 5, title: 'Fine harvest!', reason: `${S.coins} coins after ${formatTime(S.time)}` });
  } else if (S.time >= L.time) {
    endLevel({ stars: 0, score: S.coins, title: 'Season over', reason: `You had ${S.coins} of ${L.goal} coins.` });
  } else if (!S.barn.length && !S.plots.some((p) => p.crop && !p.dead) && L.seeds.every((id) => CROPS[id].cost > S.coins)) {
    endLevel({ stars: 0, score: S.coins, title: 'Empty purse', reason: 'No crops and no coins for seeds.' });
  }
}

/* ---------- Controls ----------
   The keyboard cursor walks over the field and, one step below it, the well (left) and the stall (right). */
function onKey(key) {
  const n = Number(key);
  if (!Number.isInteger(n) || n < 1 || n > S.level.seeds.length) return false;
  chooseSeed(S.level.seeds[n - 1]);
  return true;
}

function onPress(action) {
  const c = S.cursor;
  S.showCursor = true;
  if (action === 'left') c.col = c.row === S.rows ? 0 : Math.max(0, c.col - 1);
  if (action === 'right') c.col = c.row === S.rows ? 1 : Math.min(S.cols - 1, c.col + 1);
  if (action === 'up' && c.row > 0) { if (c.row === S.rows) c.col = c.col ? S.cols - 1 : 0; c.row--; }
  if (action === 'down' && c.row < S.rows) { c.row++; if (c.row === S.rows) c.col = c.col < S.cols / 2 ? 0 : 1; }
  if (action === 'fire') {
    if (c.row < S.rows) tend(plotAt(c.col, c.row));
    else if (c.col) sell();
    else fillCan();
  }
}

const inside = (box, x, y) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
const seedBoxes = () => {
  const n = S.level.seeds.length;
  const w = Math.min(112, (440 - (n - 1) * 8) / n);
  return S.level.seeds.map((id, i) => ({ id, x: (W - n * w - (n - 1) * 8) / 2 + i * (w + 8), y: SEED_BAR.y, w, h: SEED_BAR.h }));
};

/** Tap a plot, or drag across several to plant or water a whole row. */
function onPointer(type, x, y) {
  if (type === 'up') { S.last = null; return; }
  const p = S.plots.find((q) => inside({ x: q.x, y: q.y, w: S.size, h: S.size }, x, y));
  if (type === 'down') {
    S.showCursor = false;
    const seed = seedBoxes().find((b) => inside(b, x, y));
    if (seed) chooseSeed(seed.id);
    else if (inside(WELL, x, y)) fillCan();
    else if (inside(STALL, x, y)) sell();
    else if (p) { S.last = p; tend(p); }
  } else if (S.last && p && p !== S.last) {
    S.last = p;
    tend(p);
  }
}

const hudValues = () => [['Coins', S.coins], ['Goal', S.level.goal], ['Season', formatTime(Math.max(0, Math.ceil(S.level.time - S.time)))], ['Barn', `${S.barn.length}/${BARN_SIZE}`]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function text(c, value, x, y, size, color, bold = true) {
  c.fillStyle = color;
  c.font = (bold ? 'bold ' : '') + size + 'px ' + INFO.font;
  c.textAlign = 'center';
  c.fillText(value, x, y);
}

/** The vegetable itself, about 2r wide, around (x, y). */
function drawFruit(c, id, x, y, r) {
  const crop = CROPS[id];
  c.fillStyle = crop.fruit;
  if (id === 'carrot') {
    c.beginPath(); c.moveTo(x - r * 0.6, y - r * 0.6); c.lineTo(x + r * 0.6, y - r * 0.6); c.lineTo(x, y + r * 1.2); c.fill();
  } else if (id === 'corn') {
    roundRect(c, x - r * 0.55, y - r, r * 1.1, r * 2, r * 0.55); c.fill();
    c.fillStyle = '#c99a0a';
    for (let i = -1; i <= 1; i++) for (let j = -2; j <= 2; j++) { circle(c, x + i * r * 0.3, y + j * r * 0.33, r * 0.09); c.fill(); }
  } else if (id === 'berry') {
    c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.5, y - r * 0.2, x - r * 0.6, y - r, x, y - r * 0.5); c.bezierCurveTo(x + r * 0.6, y - r, x + r * 1.5, y - r * 0.2, x, y + r); c.fill();
    c.fillStyle = '#ffe3a3';
    for (const [dx, dy] of [[-0.4, -0.1], [0.4, -0.1], [0, 0.3]]) { circle(c, x + dx * r, y + dy * r, r * 0.09); c.fill(); }
  } else if (id === 'pumpkin') {
    for (const dx of [-0.55, 0.55, 0]) { c.beginPath(); c.ellipse(x + dx * r, y, r * 0.65, r * 0.85, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#a94407'; c.lineWidth = 1.5; c.stroke(); }
  } else {
    circle(c, x, y, r * 0.8); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + r * 0.7); c.lineTo(x, y + r * 1.15); c.stroke();
  }
  c.fillStyle = crop.leaf;
  for (const d of [-1, 1]) { c.beginPath(); c.ellipse(x + d * r * 0.3, y - r * 0.95, r * 0.45, r * 0.18, d * -0.7, 0, Math.PI * 2); c.fill(); }
}

function drawPlot(c, p, time) {
  const s = S.size;
  const cx = p.x + s / 2;
  const cy = p.y + s / 2;
  c.fillStyle = p.moist > 0 ? '#6b4527' : '#a9764a';
  roundRect(c, p.x + 3, p.y + 3, s - 6, s - 6, 10); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 3;
  c.beginPath();
  for (let i = 1; i <= 3; i++) { c.moveTo(p.x + 10, p.y + (s * i) / 4); c.lineTo(p.x + s - 10, p.y + (s * i) / 4); }
  c.stroke();
  if (p.weed) {
    c.strokeStyle = '#3c6e22'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath();
    for (let i = -3; i <= 3; i++) { c.moveTo(cx + i * s * 0.05, cy + s * 0.22); c.quadraticCurveTo(cx + i * s * 0.08, cy, cx + i * s * 0.12, cy - s * (0.2 - Math.abs(i) * 0.03)); }
    c.stroke();
  }
  if (p.crop) {
    const crop = CROPS[p.crop];
    const k = clamp(p.age / crop.grow, 0, 1);
    if (p.dead) {
      c.strokeStyle = '#d9c18a'; c.lineWidth = 3;
      c.beginPath(); for (const d of [-1, 0, 1]) { c.moveTo(cx, cy + s * 0.2); c.quadraticCurveTo(cx + d * s * 0.15, cy, cx + d * s * 0.28, cy + s * 0.12); } c.stroke();
    } else if (k < 1) {
      const h = s * (0.08 + k * 0.28);
      c.strokeStyle = crop.leaf; c.lineWidth = 3;
      c.beginPath(); c.moveTo(cx, cy + s * 0.22); c.lineTo(cx, cy + s * 0.22 - h); c.stroke();
      c.fillStyle = p.moist > 0 ? crop.leaf : '#b3a13e';
      for (const d of [-1, 1]) { c.beginPath(); c.ellipse(cx + d * h * 0.4, cy + s * 0.22 - h, h * 0.45, h * 0.22, d * -0.5, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(p.x + 12, p.y + s - 14, s - 24, 5);
      c.fillStyle = '#c7f464'; c.fillRect(p.x + 12, p.y + s - 14, (s - 24) * k, 5);
    } else {
      c.strokeStyle = p.ripe > ROT - 7 ? '#ffb4a2' : '#ffe066'; c.lineWidth = 3;
      roundRect(c, p.x + 4, p.y + 4, s - 8, s - 8, 10); c.stroke();
      const bob = reduceMotion ? 0 : Math.sin(time * 4 + p.col + p.row) * 2;
      drawFruit(c, p.crop, cx, cy + bob + 2, s * 0.22);
    }
    // A blue drop means "water me"
    if (!p.dead && k < 1 && p.moist <= 0) {
      const x = p.x + s - 17;
      const y = p.y + 20;
      c.fillStyle = p.dry > WILT - 6 ? '#ff5c5c' : '#7cc6fe';
      c.beginPath(); c.moveTo(x, y - 12); c.quadraticCurveTo(x + 10, y + 2, x, y + 5); c.quadraticCurveTo(x - 10, y + 2, x, y - 12); c.fill();
    }
  }
  if (p.crow > 0) {
    const x = cx - s * 0.08;
    const y = cy - s * 0.1 + (reduceMotion ? 0 : Math.abs(Math.sin(time * 7)) * -3);
    c.fillStyle = '#17151f';
    c.beginPath(); c.ellipse(x, y, s * 0.24, s * 0.16, -0.2, 0, Math.PI * 2); c.fill();
    circle(c, x + s * 0.2, y - s * 0.12, s * 0.11); c.fill();
    c.beginPath(); c.moveTo(x - s * 0.18, y); c.lineTo(x - s * 0.4, y - s * 0.12); c.lineTo(x - s * 0.3, y + s * 0.07); c.fill();
    c.fillStyle = '#ffb703';
    c.beginPath(); c.moveTo(x + s * 0.29, y - s * 0.15); c.lineTo(x + s * 0.44, y - s * 0.08); c.lineTo(x + s * 0.29, y - s * 0.06); c.fill();
    c.fillStyle = '#fff'; circle(c, x + s * 0.23, y - s * 0.14, s * 0.028); c.fill();
  }
}

function drawGame(c, time) {
  const L = S.level;
  c.fillStyle = '#7fb257'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#bfe3f2'; c.fillRect(0, 0, W, 84);
  c.fillStyle = '#ffd166'; circle(c, 432, 34, 20); c.fill();
  c.fillStyle = '#fff';
  for (const [x, y] of [[84, 26], [250, 18]]) {
    const at = x + (reduceMotion ? 0 : Math.sin(time * 0.15 + x) * 18);
    for (const [dx, r] of [[0, 13], [16, 17], [34, 12]]) { circle(c, at + dx, y, r); c.fill(); }
  }
  // Season bar and goal bar
  for (const [y, label, part, color] of [[46, `Coins ${S.coins} / ${L.goal}`, S.coins / L.goal, '#e9a80c'], [66, 'Season left', 1 - S.time / L.time, '#4f9d4a']]) {
    c.fillStyle = '#fbf1d3'; roundRect(c, 20, y, 380, 16, 8); c.fill();
    if (part > 0.02) { c.fillStyle = color; roundRect(c, 20, y, 380 * clamp(part, 0, 1), 16, 8); c.fill(); }
    text(c, label, 210, y + 12.5, 13, '#2f2413');
  }
  c.fillStyle = '#6a4a2b'; roundRect(c, S.left - 6, S.top - 6, S.size * S.cols + 12, S.size * S.rows + 12, 14); c.fill();
  S.plots.forEach((p) => drawPlot(c, p, time));

  seedBoxes().forEach((b, i) => {
    const crop = CROPS[b.id];
    c.fillStyle = b.id === S.seed ? '#fff3c4' : '#e7d3a0';
    roundRect(c, b.x, b.y, b.w, b.h, 10); c.fill();
    c.strokeStyle = b.id === S.seed ? '#c8551b' : '#8a6a3c'; c.lineWidth = b.id === S.seed ? 4 : 2; c.stroke();
    drawFruit(c, b.id, b.x + b.w / 2, b.y + 26, 12);
    text(c, crop.name, b.x + b.w / 2, b.y + 54, 14, '#3b2a14');
    text(c, `${i + 1} · ${crop.cost}c`, b.x + b.w / 2, b.y + 69, 12, S.coins < crop.cost ? '#b02a1a' : '#3b2a14', false);
  });

  c.fillStyle = '#8d99a6'; roundRect(c, WELL.x, WELL.y, WELL.w, WELL.h, 12); c.fill();
  c.fillStyle = '#2b6c94'; c.beginPath(); c.ellipse(WELL.x + 38, WELL.y + 44, 26, 18, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#e9ecef'; c.lineWidth = 4; c.stroke();
  text(c, 'Well', WELL.x + 104, WELL.y + 34, 18, '#1d2430');
  text(c, `Can ${S.can}/${L.can}`, WELL.x + 104, WELL.y + 60, 15, S.can ? '#1d2430' : '#8c1c13');

  c.fillStyle = '#fbf1d3'; roundRect(c, STALL.x, STALL.y, STALL.w, STALL.h, 12); c.fill();
  c.save(); c.clip();
  for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#fff' : '#d1495b'; c.fillRect(STALL.x + i * 28, STALL.y, 28, 18); }
  c.restore();
  text(c, S.barn.length ? `Sell ${S.barn.length} for ${barnValue()}c` : 'Market stall', STALL.x + STALL.w / 2, STALL.y + 42, 18, '#3b2a14');
  const n = L.seeds.length;
  L.seeds.forEach((id, i) => {
    const x = STALL.x + (STALL.w * (i + 0.5)) / n;
    drawFruit(c, id, x - 13, STALL.y + 68, 7);
    const trend = S.trend[id];
    text(c, S.price[id] + (trend > 0 ? '▲' : trend < 0 ? '▼' : ''), x + 12, STALL.y + 74, 13, trend > 0 ? '#1f6b2a' : trend < 0 ? '#b02a1a' : '#3b2a14');
  });

  if (S.rain > 0) {
    c.strokeStyle = 'rgba(210,235,255,.7)'; c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < (reduceMotion ? 20 : 70); i++) {
      const x = (i * 97) % W;
      const y = 80 + ((i * 53 + (reduceMotion ? 0 : time * 420)) % 420);
      c.moveTo(x, y); c.lineTo(x - 4, y + 13);
    }
    c.stroke();
  }

  if (S.showCursor) {
    const { col, row } = S.cursor;
    const box = row < S.rows ? { x: S.left + col * S.size, y: S.top + row * S.size, w: S.size, h: S.size } : col ? STALL : WELL;
    c.strokeStyle = '#fff'; c.lineWidth = 4;
    roundRect(c, box.x + 1, box.y + 1, box.w - 2, box.h - 2, 12); c.stroke();
    c.strokeStyle = '#c8551b'; c.lineWidth = 2; c.stroke();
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
