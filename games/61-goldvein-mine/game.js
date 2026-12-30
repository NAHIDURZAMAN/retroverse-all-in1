/* =========================================================
   61 · GOLDVEIN MINE: game.js
   Drop a swinging claw, haul up gold and spend your earnings at the shop.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the rules
             → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 640;
const INFO = { id: 'goldvein-mine', font: 'Rockwell, "Roboto Slab", "Noto Serif", Georgia, serif' };

/* ---------------------------------------------------------
   Levels: hand-placed seams of treasure. [kind, x, y]
     n m N – small, middle and big gold · r R – stone and boulder
     g – gem · s – mystery sack · t – powder keg · o – mole · O – mole with a gem
   goal: money for the first star · time: seconds · swing: how fast the claw swings
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Pan', text: 'The claw swings by itself. Drop it when it points at gold.', goal: 600, time: 60, swing: 1.5, items: [
    ['n', 90, 230], ['m', 170, 300], ['n', 300, 250], ['m', 390, 330], ['N', 240, 470], ['n', 60, 400], ['n', 420, 200], ['m', 120, 520], ['r', 330, 420]] },
  { name: 'Stony Ground', text: 'Stones are heavy and nearly worthless. Aim around them.', goal: 700, time: 60, swing: 1.55, items: [
    ['r', 160, 240], ['R', 250, 300], ['r', 340, 250], ['m', 60, 320], ['m', 420, 300], ['N', 130, 500], ['n', 200, 420], ['N', 370, 520], ['n', 290, 430], ['n', 45, 200], ['r', 250, 500]] },
  { name: 'Glitter', text: 'Gems are small, light and precious.', goal: 900, time: 55, swing: 1.6, items: [
    ['g', 70, 480], ['g', 410, 500], ['g', 240, 580], ['m', 160, 260], ['m', 320, 260], ['R', 110, 400], ['R', 370, 400], ['n', 240, 210], ['n', 40, 250], ['n', 440, 250], ['r', 240, 430]] },
  { name: 'Mystery Sacks', text: 'A sack can hold a few coins or a small fortune.', goal: 850, time: 55, swing: 1.65, items: [
    ['s', 100, 300], ['s', 240, 400], ['s', 390, 290], ['m', 190, 240], ['N', 70, 520], ['R', 300, 330], ['r', 160, 370], ['g', 430, 520], ['n', 330, 480], ['n', 280, 210], ['m', 200, 540]] },
  { name: 'Powder Kegs', text: 'Grab a powder keg and everything near it is gone.', goal: 1100, time: 55, swing: 1.7, items: [
    ['t', 150, 320], ['t', 340, 350], ['N', 110, 440], ['N', 390, 470], ['g', 240, 560], ['m', 240, 280], ['n', 200, 300], ['r', 290, 300], ['m', 50, 240], ['m', 430, 240], ['g', 40, 560]] },
  { name: 'Mole Run', text: 'Moles scurry through the tunnels. Some carry gems.', goal: 1000, time: 55, swing: 1.7, items: [
    ['O', 100, 300], ['o', 300, 350], ['O', 350, 440], ['N', 240, 520], ['m', 80, 220], ['m', 400, 220], ['R', 180, 390], ['r', 310, 250], ['n', 60, 480], ['n', 430, 540], ['g', 150, 590]] },
  { name: 'The Old Seam', text: 'Big nuggets hide behind a wall of boulders.', goal: 1200, time: 60, swing: 1.75, items: [
    ['R', 90, 320], ['R', 180, 340], ['R', 300, 340], ['R', 390, 320], ['N', 60, 500], ['N', 240, 520], ['N', 420, 500], ['g', 240, 300], ['m', 140, 230], ['m', 340, 230], ['n', 240, 210], ['s', 160, 590]] },
  { name: 'Deep Shaft', text: 'The best things lie at the very bottom.', goal: 1400, time: 60, swing: 1.8, items: [
    ['g', 60, 590], ['g', 180, 600], ['g', 420, 590], ['N', 120, 510], ['N', 340, 540], ['r', 120, 260], ['r', 360, 260], ['R', 240, 370], ['m', 40, 330], ['m', 440, 330], ['t', 250, 500], ['s', 300, 230], ['n', 190, 220]] },
  { name: 'Mole Town', text: 'Busy tunnels and powder kegs side by side.', goal: 1600, time: 60, swing: 1.85, items: [
    ['O', 80, 260], ['O', 380, 330], ['O', 200, 420], ['o', 300, 270], ['t', 120, 380], ['t', 360, 450], ['N', 240, 560], ['N', 60, 540], ['m', 430, 220], ['m', 180, 220], ['g', 440, 590], ['R', 280, 480], ['s', 40, 200]] },
  { name: 'Mother Lode', text: 'The richest ground in the valley. Fill your cart!', goal: 2200, time: 70, swing: 1.95, items: [
    ['N', 70, 430], ['N', 200, 520], ['N', 360, 500], ['g', 40, 600], ['g', 280, 600], ['g', 440, 580], ['g', 240, 330], ['m', 110, 260], ['m', 370, 260], ['O', 300, 390], ['R', 150, 330], ['R', 330, 310], ['t', 240, 440], ['s', 440, 380], ['n', 240, 200], ['r', 180, 250]] },
];
const EXTRA = null;
const STAR2 = 1.25;
const STAR3 = 1.5;
const money = (v) => '$' + Math.round(v);
const starRules = (level) => [`Dig up ${money(level.goal)} in ${level.time} seconds`, `Dig up ${money(level.goal * STAR2)}`, `Dig up ${money(level.goal * STAR3)}`];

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
   The mine
   --------------------------------------------------------- */
const HX = W / 2;           // where the claw hangs from
const HY = 96;
const REST = 34;            // rope length while swinging
const SPREAD = 1.28;        // how far the claw swings to each side (radians)
const KINDS = {
  n: { r: 11, value: 60, weight: 1.4 },
  m: { r: 18, value: 150, weight: 2.4 },
  N: { r: 29, value: 400, weight: 4.6 },
  r: { r: 18, value: 15, weight: 4.2 },
  R: { r: 28, value: 30, weight: 6 },
  g: { r: 10, value: 350, weight: 1.1 },
  s: { r: 15, value: 0, weight: 2 },
  t: { r: 16, value: 0, weight: 1 },
  o: { r: 13, value: 10, weight: 1.2, speed: 45 },
  O: { r: 13, value: 380, weight: 1.4, speed: 55 },
};
const BLAST = 85;
const SHOP = {
  boom: { name: 'Dynamite', sign: '🧨', price: 120, text: 'Blow up what you are hauling (↑ or 💣). Kept until you use it.' },
  tonic: { name: 'Muscle tonic', sign: '🧃', price: 150, text: 'Reel in much faster for one level.' },
  polish: { name: 'Stone polish', sign: '✨', price: 80, text: 'Stones sell for five times as much for one level.' },
  clock: { name: 'Spare sandglass', sign: '⏳', price: 130, text: '12 more seconds for one level.' },
};
let S = null;

const emptyBag = () => ({ boom: 0, tonic: 0, polish: 0, clock: 0 });

function setupLevel(level) {
  const bag = progress.bag;
  S = {
    level, money: 0, time: level.time + (bag.clock ? 12 : 0), phase: 0, angle: 0, len: REST, mode: 'swing', load: null,
    used: { tonic: bag.tonic > 0, polish: bag.polish > 0, clock: bag.clock > 0 }, ticking: 0,
    items: level.items.map(([kind, x, y], i) => ({ kind, x, y, dir: i % 2 ? -1 : 1, ...KINDS[kind] })),
  };
  for (const it of S.items) {
    if (it.kind === 's') { it.value = 10 * Math.floor(rand(5, 41)); it.weight = rand(1.2, 3.5); }
    if (it.kind === 'r' || it.kind === 'R') it.value *= S.used.polish ? 5 : 1;
  }
}

const tip = () => ({ x: HX + Math.sin(S.angle) * S.len, y: HY + Math.cos(S.angle) * S.len });
const reelSpeed = () => (S.load ? (430 / S.load.weight) * (S.used.tonic ? 1.7 : 1) : 560);
/** Is there still anything worth fetching? */
const goldLeft = () => S.items.some((it) => it.kind !== 't');

function drop() {
  if (S.mode !== 'swing') return;
  S.mode = 'out';
  sound.tone(500, 0.18, 'sawtooth', 0.08, 180);
}

function useDynamite() {
  if (S.mode !== 'in' || !S.load || !progress.bag.boom) return;
  progress.bag.boom--;
  saveProgress();
  const p = tip();
  burst(p.x, p.y, '#ffb703', 24, 220, 5);
  sound.noise(0.45, 0.5, 700);
  S.load = null;
}

function explode(keg) {
  sound.noise(0.6, 0.6, 500);
  burst(keg.x, keg.y, '#ff6b35', 45, 300, 6);
  burst(keg.x, keg.y, '#ffd166', 25, 200, 5);
  S.items.splice(S.items.indexOf(keg), 1);
  // A keg next to a keg goes off too
  for (const it of S.items.filter((k) => Math.hypot(k.x - keg.x, k.y - keg.y) < BLAST + k.r)) {
    if (!S.items.includes(it)) continue;
    if (it.kind === 't') explode(it);
    else { burst(it.x, it.y, '#d9a066', 8, 140, 4); S.items.splice(S.items.indexOf(it), 1); }
  }
}

function updateGame(dt) {
  if (S.time > 0) {
    S.time = Math.max(0, S.time - dt);
    if (S.time < 6 && Math.ceil(S.time) !== S.ticking) { S.ticking = Math.ceil(S.time); sound.tone(880, 0.07, 'square', 0.08); }
  }
  for (const it of S.items) {
    if (!it.speed) continue;
    it.x += it.dir * it.speed * dt;
    if (it.x < 24) { it.x = 24; it.dir = 1; }
    if (it.x > W - 24) { it.x = W - 24; it.dir = -1; }
  }

  if (S.mode === 'swing') {
    S.phase += S.level.swing * dt;
    S.angle = Math.sin(S.phase) * SPREAD;
  } else if (S.mode === 'out') {
    S.len += 430 * dt;
    const p = tip();
    const hit = S.items.find((it) => Math.hypot(it.x - p.x, it.y - p.y) < it.r + 6);
    if (hit) {
      S.mode = 'in';
      if (hit.kind === 't') explode(hit);
      else { S.load = hit; S.items.splice(S.items.indexOf(hit), 1); sound.tone(hit.kind === 'r' || hit.kind === 'R' ? 110 : 660, 0.12, 'triangle', 0.25); }
    } else if (p.x < 6 || p.x > W - 6 || p.y > H - 6) S.mode = 'in';
  } else {
    S.len -= reelSpeed() * dt;
    if (S.len <= REST) { S.len = REST; S.mode = 'swing'; bank(); }
  }

  if (game.state !== 'playing') return;
  // The day ends when time runs out (a haul on the rope still counts), when nothing is left, or when you are rich enough
  if (S.mode === 'swing' && (S.time <= 0 || !goldLeft() || S.money >= S.level.goal * STAR3)) finishLevel();
}

function bank() {
  const it = S.load;
  if (!it) return;
  S.load = null;
  S.money += it.value;
  floatText('+' + money(it.value), HX + 60, HY, it.value >= 200 ? '#ffe27a' : '#f4e3c1');
  if (it.value >= 100) [784, 1047, 1319].forEach((f, i) => sound.tone(f, 0.1, 'square', 0.08, 0, i * 0.06));
  else sound.tone(330, 0.1, 'square', 0.08);
}

const starsFor = (got, goal) => (got >= goal * STAR3 ? 3 : got >= goal * STAR2 ? 2 : got >= goal ? 1 : 0);

function finishLevel() {
  const stars = starsFor(S.money, S.level.goal);
  // Bought helpers last for one level. Money above the goal goes into the wallet.
  for (const k of ['tonic', 'polish', 'clock']) if (S.used[k]) progress.bag[k] = 0;
  if (stars) progress.wallet = Math.min(9999, progress.wallet + Math.round(S.money - S.level.goal) + 50);
  endLevel({
    stars, score: S.money,
    title: stars ? 'A good day’s digging!' : 'Not enough gold',
    reason: stars ? `${money(S.money - S.level.goal + 50)} goes into your wallet` : `You needed ${money(S.level.goal)}`,
  });
  saveProgress();
}

/* ---------- The shop ---------- */
function buy(id) {
  const item = SHOP[id];
  if (progress.wallet < item.price || (id !== 'boom' && progress.bag[id]) || progress.bag[id] >= 9) return false;
  progress.wallet -= item.price;
  progress.bag[id]++;
  saveProgress();
  return true;
}

function showShop() {
  const list = $('shop-list');
  list.textContent = '';
  $('shop-wallet').textContent = 'Wallet: ' + money(progress.wallet);
  for (const id in SHOP) {
    const item = SHOP[id];
    const have = progress.bag[id];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'level-tile';
    b.dataset.item = id;
    b.disabled = progress.wallet < item.price || (id !== 'boom' && have > 0);
    b.innerHTML = `<b>${item.sign}</b><span>${item.name} · ${money(item.price)}</span><em>${item.text}</em><i>${have ? (id === 'boom' ? 'You have ' + have : 'Packed ✓') : ''}</i>`;
    b.addEventListener('click', () => { if (buy(id)) { sound.tone(880, 0.15, 'triangle', 0.2, 1320); showShop(); } });
    list.appendChild(b);
  }
  showScreen('shop');
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key !== 'b') return false;
  useDynamite();
  return true;
}
function onPress(action) {
  if (action === 'fire' || action === 'down') drop();
  if (action === 'up') useDynamite();
}
function onPointer(type) { if (type === 'down') drop(); }

const hudValues = () => [['Gold', money(S.money)], ['Goal', money(S.level.goal)], ['Time', Math.ceil(S.time)], ['🧨', progress.bag.boom]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function blob(c, x, y, r, color, shine, seed) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const k = r * (0.86 + ((seed + i * 7) % 5) * 0.055);
    c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  c.closePath(); c.fill();
  c.fillStyle = shine; circle(c, x - r * 0.3, y - r * 0.3, r * 0.28); c.fill();
}

function drawItem(c, it, x, y, time) {
  const { kind, r } = it;
  const seed = Math.round(r * 13 + (it.speed ? 0 : x));
  if (kind === 'n' || kind === 'm' || kind === 'N') {
    blob(c, x, y, r, '#f2b705', '#fff1a8', seed);
    if (!reduceMotion && Math.sin(time * 2 + seed) > 0.95) { c.fillStyle = '#fff'; c.fillRect(x - 1, y - r, 2, 9); c.fillRect(x - 5, y - r + 4, 9, 2); }
  } else if (kind === 'r' || kind === 'R') {
    blob(c, x, y, r, '#8c8178', '#b9afa4', seed);
    c.strokeStyle = '#5f564f'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - r * 0.5); c.lineTo(x + r * 0.2, y + r * 0.1); c.lineTo(x - r * 0.1, y + r * 0.6); c.stroke();
  } else if (kind === 'g') {
    c.fillStyle = '#e5469b'; c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x + 11, y); c.lineTo(x, y + 12); c.lineTo(x - 11, y); c.fill();
    c.fillStyle = '#ffc2e2'; c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x, y); c.lineTo(x - 11, y); c.fill();
  } else if (kind === 's') {
    c.fillStyle = '#b08954'; circle(c, x, y + 3, 14); c.fill();
    c.beginPath(); c.moveTo(x - 7, y - 16); c.lineTo(x, y - 8); c.lineTo(x + 7, y - 16); c.lineTo(x + 4, y - 6); c.lineTo(x - 4, y - 6); c.fill();
    c.fillStyle = '#3b2615'; c.font = 'bold 17px ' + INFO.font; c.textAlign = 'center'; c.fillText('?', x, y + 10);
  } else if (kind === 't') {
    c.fillStyle = '#a23b22'; roundRect(c, x - 13, y - 16, 26, 32, 7); c.fill();
    c.fillStyle = '#3a1a12'; c.fillRect(x - 14, y - 10, 28, 3); c.fillRect(x - 14, y + 7, 28, 3);
    c.fillStyle = '#ffe27a'; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'center'; c.fillText('TNT', x, y + 4);
  } else {
    const d = it.dir;
    c.fillStyle = '#5a4550'; c.beginPath(); c.ellipse(x, y, 15, 10, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e8a0a0'; circle(c, x + d * 15, y + 1, 3.5); c.fill();
    c.fillStyle = '#fff'; circle(c, x + d * 8, y - 3, 2.2); c.fill();
    c.fillStyle = '#222'; circle(c, x + d * 8.5, y - 3, 1.1); c.fill();
    if (kind === 'O') { c.fillStyle = '#e5469b'; c.beginPath(); c.moveTo(x - d * 3, y - 18); c.lineTo(x - d * 3 + 6, y - 12); c.lineTo(x - d * 3, y - 6); c.lineTo(x - d * 3 - 6, y - 12); c.fill(); }
  }
}

function drawGame(c, time) {
  // Evening sky, hills and the winch
  const sky = c.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, '#2d3a73'); sky.addColorStop(1, '#f29e6d');
  c.fillStyle = sky; c.fillRect(0, 0, W, 120);
  c.fillStyle = '#6a3f55'; c.beginPath(); c.moveTo(0, 120); c.lineTo(70, 62); c.lineTo(150, 110); c.lineTo(330, 120); c.lineTo(420, 54); c.lineTo(W, 100); c.lineTo(W, 120); c.fill();
  c.fillStyle = '#ffe9a8'; circle(c, 100, 34, 14); c.fill();
  const earth = c.createLinearGradient(0, 120, 0, H);
  earth.addColorStop(0, '#7a4a2e'); earth.addColorStop(1, '#2f1a14');
  c.fillStyle = earth; c.fillRect(0, 120, W, H - 120);
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 5;
  for (let y = 205; y < H; y += 120) { c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= W; x += 60) c.lineTo(x, y + ((x / 60) % 2 ? 14 : -6)); c.stroke(); }
  c.fillStyle = '#4e7d3a'; c.fillRect(0, 116, W, 8);
  c.strokeStyle = '#4a2f1d'; c.lineWidth = 7;
  c.beginPath(); c.moveTo(HX - 42, 118); c.lineTo(HX - 12, 72); c.lineTo(HX + 12, 72); c.lineTo(HX + 42, 118); c.stroke();
  // The miner beside the winch
  c.fillStyle = '#3f7fc4'; roundRect(c, HX - 92, 88, 24, 28, 7); c.fill();
  c.fillStyle = '#f2b98a'; circle(c, HX - 80, 80, 11); c.fill();
  c.fillStyle = '#d7dde5'; c.beginPath(); c.arc(HX - 80, 83, 9, 0, Math.PI); c.fill();   // beard
  c.fillStyle = '#2b1a12'; circle(c, HX - 77, 78, 1.6); c.fill();
  c.fillStyle = '#7b3f2a'; c.fillRect(HX - 96, 71, 32, 5); roundRect(c, HX - 90, 58, 20, 16, 6); c.fill();
  c.strokeStyle = '#d9a066'; c.lineWidth = 4; c.beginPath(); c.moveTo(HX - 72, 96); c.lineTo(HX - 34, 96); c.stroke();

  for (const it of S.items) drawItem(c, it, it.x, it.y, time);

  const p = tip();
  c.strokeStyle = '#e8d5b0'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(HX, HY); c.lineTo(p.x, p.y); c.stroke();
  c.fillStyle = '#c9ced6'; circle(c, HX, HY, 8); c.fill();
  c.save();
  c.translate(p.x, p.y);
  c.rotate(-S.angle);
  c.strokeStyle = '#dfe5ee'; c.lineWidth = 4;
  const open = S.load ? 6 : 12;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, -4); c.lineTo(s * open, 4); c.lineTo(s * (open - 5), 14); c.stroke(); }
  c.restore();
  if (S.load) drawItem(c, S.load, p.x + Math.sin(S.angle) * (S.load.r + 4), p.y + Math.cos(S.angle) * (S.load.r + 4), time);
}

/* ---------------------------------------------------------
   Saving: unlocked level, stars and best score per level
   --------------------------------------------------------- */
const STORAGE_KEY = 'retroverse:' + INFO.id;
let progress = { unlocked: 1, levels: {}, extraBest: 0, wallet: 0, bag: emptyBag() };

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, unlocked: progress.unlocked, levels: progress.levels,
      extraBest: progress.extraBest, soundOn: sound.on, wallet: progress.wallet, bag: progress.bag,
    }));
  } catch (e) { /* private mode: play without saving */ }
}

/** Reads the save and checks every value, so a damaged save can't break the game. */
function loadProgress() {
  progress = { unlocked: 1, levels: {}, extraBest: 0, wallet: 0, bag: emptyBag() };
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || data.version !== 1) return;
  const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
  progress.unlocked = Math.max(1, whole(data.unlocked, LEVELS.length));
  progress.extraBest = whole(data.extraBest, 1e9);
  progress.wallet = whole(data.wallet, 9999);
  for (const k in progress.bag) progress.bag[k] = whole(data.bag && data.bag[k], k === 'boom' ? 9 : 1);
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
// (the shop screen belongs to this game: showShop is above)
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
  $('intro-shop').textContent = `🛒 Shop · wallet ${money(progress.wallet)}`;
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
  else if (game.state === 'shop') showIntro(game.level);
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
bind('intro-shop', showShop);
bind('shop-back', () => showIntro(game.level));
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
