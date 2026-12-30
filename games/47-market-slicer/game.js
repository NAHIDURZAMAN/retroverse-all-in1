/* =========================================================
   47 · MARKET SLICER: game.js
   Chop the flying stock of a market stall; leave coals and wasps alone.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 levels → 2 helpers, sound, effects → 3 produce and waves
             → 4 rules → 5 slicing → 6 controls → 7 drawing
             → 8 saving, screens, input, main loop
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'market-slicer', font: 'Verdana, "DejaVu Sans", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   1. Levels
     count: fruit and vegetables thrown · wave: how many at once · gap: seconds between waves
     grav: how fast they fall · hazards: share of extra coals and wasp nests
     tough: share of pumpkins (two cuts) · wind: sideways push
     need: chops to clear the level · miss: drops allowed for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Opening Time', text: 'Swipe across the vegetables before they drop back down.', count: 14, wave: [1, 1], gap: 1.5, grav: 340, hazards: 0, need: 9, miss: 2 },
  { name: 'Two at Once', text: 'One stroke through several things scores a combo.', count: 20, wave: [1, 2], gap: 1.7, grav: 360, hazards: 0, need: 13, miss: 2 },
  { name: 'Hot Coals', text: 'The chestnut seller is helping. Do not touch the glowing coals!', count: 22, wave: [1, 2], gap: 1.6, grav: 370, hazards: 0.15, need: 15, miss: 3 },
  { name: 'Busy Morning', text: 'More stock, and wasp nests in the air.', count: 26, wave: [2, 3], gap: 1.8, grav: 380, hazards: 0.15, need: 18, miss: 3 },
  { name: 'Pumpkin Day', text: 'Pumpkins are tough: cut them twice.', count: 28, wave: [1, 3], gap: 1.6, grav: 390, hazards: 0.15, tough: 0.25, need: 19, miss: 3 },
  { name: 'Windy Square', text: 'The wind carries everything to one side, then the other.', count: 30, wave: [2, 3], gap: 1.7, grav: 400, hazards: 0.18, wind: 60, need: 21, miss: 3 },
  { name: 'Rush Hour', text: 'Everything falls faster.', count: 34, wave: [2, 3], gap: 1.5, grav: 500, hazards: 0.18, need: 24, miss: 4 },
  { name: 'Smoke and Stings', text: 'Plenty of trouble flies with the stock. Pick your strokes.', count: 36, wave: [2, 4], gap: 1.8, grav: 420, hazards: 0.35, need: 26, miss: 4 },
  { name: 'Harvest Fair', text: 'Pumpkins and a gusty wind.', count: 42, wave: [2, 4], gap: 1.6, grav: 450, hazards: 0.22, tough: 0.25, wind: 70, need: 30, miss: 4 },
  { name: 'Grand Market', text: 'The whole cart goes up. Keep your knife quick!', count: 52, wave: [3, 5], gap: 1.7, grav: 480, hazards: 0.25, tough: 0.2, wind: 40, need: 38, miss: 5 },
];
const EXTRA = null;
const starRules = (level) => [`Chop ${level.need} of ${level.count}`, 'Touch no coals or wasps', `Drop ${level.miss} or fewer`];

/* ---------------------------------------------------------
   2. Helpers, sound and effects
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
   3. Produce and waves
   --------------------------------------------------------- */
const KINDS = {
  tomato: { r: 28, skin: '#d93a2b', flesh: '#ff8a70' },
  lemon: { r: 27, skin: '#f4cf2e', flesh: '#fff3a3' },
  kiwi: { r: 26, skin: '#8a6a3a', flesh: '#a8d64a' },
  melon: { r: 40, skin: '#2f7d3b', flesh: '#f0506a' },
  onion: { r: 29, skin: '#b5638f', flesh: '#f6e6f2' },
  carrot: { r: 26, skin: '#ef7d22', flesh: '#ffb45e' },
  eggplant: { r: 31, skin: '#5b2a6e', flesh: '#efe3c2' },
  pumpkin: { r: 38, skin: '#e8871e', flesh: '#ffc46b', hp: 2 },
  coal: { r: 27, skin: '#33282a', flesh: '#ff6a2b', hazard: true },
  wasps: { r: 30, skin: '#c9a266', flesh: '#ffd23f', hazard: true },
};
const SOFT = ['tomato', 'lemon', 'kiwi', 'melon', 'onion', 'carrot', 'eggplant'];
const FLOOR = H + 45;

/** One thing tossed up from under the counter. */
function toss(kind, grav) {
  const x = rand(70, W - 70);
  const apex = rand(130, 340);
  const vy = -Math.sqrt(2 * grav * (FLOOR - apex));
  const vx = (rand(90, W - 90) - x) / (-vy / grav);
  return { kind, x, y: FLOOR, vx, vy, r: KINDS[kind].r, hp: KINDS[kind].hp || 1, angle: rand(0, 6), spin: rand(-2.5, 2.5), cool: 0 };
}

/** The whole level is planned at the start: waves of things with the time they fly. */
function planWaves(level) {
  const waves = [];
  let left = level.count, at = 0.8, owed = 0;
  while (left > 0) {
    const size = Math.min(left, level.wave[0] + Math.floor(random() * (level.wave[1] - level.wave[0] + 1)));
    const kinds = [];
    for (let i = 0; i < size; i++) kinds.push(random() < (level.tough || 0) ? 'pumpkin' : pick(SOFT));
    left -= size;
    owed += size * level.hazards;
    while (owed >= 1) { kinds.push(random() < 0.5 ? 'coal' : 'wasps'); owed -= 1; }
    waves.push({ at, kinds });
    at += level.gap;
  }
  return waves;
}

/* ---------------------------------------------------------
   4. Rules
   --------------------------------------------------------- */
let S = null;

function setupLevel(level) {
  S = {
    level, time: 0, waves: planWaves(level), items: [], halves: [], cuts: [],
    chopped: 0, missed: 0, stung: 0, lives: 3, score: 0,
    stroke: null, knife: { x: W / 2, y: 330, on: false, cool: 0, side: 1 },
  };
}

const windNow = () => (S.level.wind ? Math.sin(S.time * 0.7) * S.level.wind : 0);

function updateGame(dt) {
  S.time += dt;
  const grav = S.level.grav;
  while (S.waves.length && S.waves[0].at <= S.time) {
    for (const kind of S.waves.shift().kinds) S.items.push(toss(kind, grav));
    sound.tone(200, 0.1, 'sine', 0.08, 420);
  }
  const wind = windNow();
  for (let i = S.items.length - 1; i >= 0; i--) {
    const it = S.items[i];
    it.vx += wind * dt;
    it.vy += grav * dt;
    it.x += it.vx * dt;
    it.y += it.vy * dt;
    it.angle += it.spin * dt;
    it.cool -= dt;
    if (it.x < it.r) { it.x = it.r; it.vx = Math.abs(it.vx); }
    if (it.x > W - it.r) { it.x = W - it.r; it.vx = -Math.abs(it.vx); }
    if (it.vy > 0 && it.y > FLOOR) {
      S.items.splice(i, 1);
      if (!KINDS[it.kind].hazard) { S.missed++; floatText('Dropped', it.x, H - 30, '#ffe0d5'); sound.tone(150, 0.15, 'triangle', 0.12, 80); }
    }
  }
  for (let i = S.halves.length - 1; i >= 0; i--) {
    const h = S.halves[i];
    h.vy += grav * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.angle += h.spin * dt;
    if (h.y > FLOOR + 40) S.halves.splice(i, 1);
  }
  for (let i = S.cuts.length - 1; i >= 0; i--) if ((S.cuts[i].life -= dt) <= 0) S.cuts.splice(i, 1);

  // The keyboard knife
  const k = S.knife;
  k.cool -= dt;
  const mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (mx || my) {
    k.on = true;
    k.x = clamp(k.x + mx * KNIFE_SPEED * dt, 20, W - 20);
    k.y = clamp(k.y + my * KNIFE_SPEED * dt, 40, H - 40);
  }
  if (S.lives <= 0 || (!S.waves.length && !S.items.length)) finishLevel();
}

function finishLevel() {
  const level = S.level;
  const cleared = S.lives > 0 && S.chopped >= level.need;
  const stars = cleared ? 1 + (S.stung === 0) + (S.missed <= level.miss) : 0;
  endLevel({
    stars, score: S.score,
    title: cleared ? 'Sold out!' : S.lives <= 0 ? 'Ouch!' : 'Not enough chopped',
    reason: `Chopped ${S.chopped} of ${level.count}, dropped ${S.missed}, stung or burnt ${S.stung}`,
  });
}

/* ---------------------------------------------------------
   5. Slicing: a stroke is a line segment; whatever it crosses is cut
   --------------------------------------------------------- */
/** Distance from the point (px, py) to the segment a–b. */
function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

/** Cuts along a–b. `stroke` counts the things cut by one swipe, for combos. */
function slash(ax, ay, bx, by, stroke) {
  const angle = Math.atan2(by - ay, bx - ax);
  for (let i = S.items.length - 1; i >= 0; i--) {
    const it = S.items[i];
    if (it.cool > 0 || segmentDistance(it.x, it.y, ax, ay, bx, by) > it.r) continue;
    const kind = KINDS[it.kind];
    if (kind.hazard) {
      S.items.splice(i, 1);
      S.stung++; S.lives--; stroke.n = 0;
      burst(it.x, it.y, kind.flesh, 30, 240, 5);
      floatText(it.kind === 'coal' ? 'Hot!' : 'Buzz!', it.x, it.y, '#ffd23f');
      sound.noise(0.5, 0.35, 900); sound.tone(110, 0.4, 'sawtooth', 0.2, 60);
      continue;
    }
    if (--it.hp > 0) {
      it.cool = 0.3; it.vy = Math.min(it.vy, -120);
      burst(it.x, it.y, kind.flesh, 6, 90);
      sound.tone(190, 0.09, 'square', 0.12);
      continue;
    }
    S.items.splice(i, 1);
    S.chopped++; stroke.n++;
    const points = 10 * Math.min(stroke.n, 5);
    S.score += points;
    for (const side of [-1, 1]) {
      S.halves.push({ kind: it.kind, side, x: it.x, y: it.y, vx: it.vx - Math.sin(angle) * side * 70, vy: it.vy + Math.cos(angle) * side * 70 - 40, angle, spin: side * 2 });
    }
    burst(it.x, it.y, kind.flesh, 14, 180, 4);
    if (stroke.n >= 3) floatText(`Combo ×${stroke.n}`, it.x, it.y - 30, '#fff3c4');
    sound.noise(0.12, 0.25, 3200); sound.tone(500 + stroke.n * 90, 0.08, 'triangle', 0.12);
  }
}

/* ---------------------------------------------------------
   6. Controls
   Pointer: hold and swipe. Keyboard: arrows or WASD move the knife, Space slices
   a short diagonal stroke where it is (left and right slants take turns).
   --------------------------------------------------------- */
const KNIFE_SPEED = 520;
const REACH = 46;                // half the length of a keyboard stroke

function onPress(action) {
  const k = S.knife;
  if (action !== 'fire' || k.cool > 0) return;
  k.on = true;
  k.cool = 0.16;
  k.side = -k.side;
  const ax = k.x - REACH * 0.8, bx = k.x + REACH * 0.8;
  const ay = k.y - REACH * 0.6 * k.side, by = k.y + REACH * 0.6 * k.side;
  S.cuts.push({ ax, ay, bx, by, life: 0.18 });
  sound.noise(0.06, 0.08, 5000);
  slash(ax, ay, bx, by, { n: 0 });
}
const onKey = () => false;

function onPointer(type, x, y) {
  if (type === 'down') { S.stroke = { x, y, n: 0 }; S.knife.on = false; return; }
  if (type === 'up') { S.stroke = null; return; }
  const s = S.stroke;
  // A finger that only rests on the screen cuts nothing: it has to move
  if (!s || Math.hypot(x - s.x, y - s.y) < 8) return;
  S.cuts.push({ ax: s.x, ay: s.y, bx: x, by: y, life: 0.16 });
  slash(s.x, s.y, x, y, s);
  s.x = x; s.y = y;
}

const hudValues = () => [
  ['Chopped', S.chopped + '/' + S.level.need],
  ['Dropped', S.missed],
  ['Score', S.score],
  ['Lives', '♥'.repeat(Math.max(0, S.lives)) || '–'],
];

/* ---------------------------------------------------------
   7. Drawing: everything is painted in code
   --------------------------------------------------------- */
function oval(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
}

function drawWhole(c, kind, r) {
  const skin = KINDS[kind].skin;
  if (kind === 'carrot') {
    c.fillStyle = skin; c.beginPath(); c.moveTo(-r * 0.55, -r * 0.6); c.quadraticCurveTo(0, -r, r * 0.55, -r * 0.6); c.lineTo(0, r * 1.25); c.closePath(); c.fill();
    c.strokeStyle = '#b9560f'; c.lineWidth = 2;
    for (const y of [-0.3, 0.15, 0.55]) { c.beginPath(); c.moveTo(-r * 0.25, r * y); c.lineTo(r * 0.1, r * y + 2); c.stroke(); }
    for (const a of [-0.6, 0, 0.6]) oval(c, a * r * 0.7, -r * 1.05, r * 0.14, r * 0.4, '#4c9a3a');
  } else if (kind === 'eggplant') {
    oval(c, 0, r * 0.15, r * 0.72, r, skin); oval(c, -r * 0.25, -r * 0.1, r * 0.14, r * 0.45, 'rgba(255,255,255,.3)');
    oval(c, 0, -r * 0.82, r * 0.5, r * 0.22, '#4c9a3a'); c.fillStyle = '#4c9a3a'; c.fillRect(-3, -r * 1.2, 6, r * 0.4);
  } else if (kind === 'lemon') {
    oval(c, 0, 0, r * 1.05, r * 0.78, skin); oval(c, -r, 0, 6, 5, skin); oval(c, r, 0, 6, 5, skin);
    oval(c, -r * 0.3, -r * 0.3, r * 0.3, r * 0.16, 'rgba(255,255,255,.45)');
  } else if (kind === 'coal') {
    c.fillStyle = 'rgba(255,100,30,.3)'; circle(c, 0, 0, r + 9); c.fill();
    c.fillStyle = skin; c.beginPath();
    for (let i = 0; i < 9; i++) { const a = i * 0.7, d = r * (i % 2 ? 0.82 : 1.05); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    c.closePath(); c.fill();
    c.strokeStyle = '#ff6a2b'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-r * 0.6, -r * 0.2); c.lineTo(-r * 0.1, r * 0.15); c.lineTo(r * 0.15, -r * 0.3); c.lineTo(r * 0.6, r * 0.05); c.moveTo(-r * 0.1, r * 0.15); c.lineTo(0, r * 0.65); c.stroke();
  } else if (kind === 'wasps') {
    oval(c, 0, 0, r * 0.72, r * 0.88, skin);
    c.strokeStyle = '#8a6a3a'; c.lineWidth = 2;
    for (const y of [-0.4, 0, 0.4]) { c.beginPath(); c.moveTo(-r * 0.65, r * y); c.quadraticCurveTo(0, r * y + 9, r * 0.65, r * y); c.stroke(); }
    oval(c, 0, r * 0.45, 6, 7, '#2a1c10');
    for (const [x, y] of [[-r, -r * 0.4], [r * 0.95, 0], [-r * 0.6, r * 0.85]]) {
      oval(c, x - 2, y - 6, 5, 4, 'rgba(255,255,255,.85)'); oval(c, x, y, 8, 5, '#ffd23f'); c.fillStyle = '#222'; c.fillRect(x - 1, y - 5, 3, 10);
    }
  } else {
    oval(c, 0, 0, r, kind === 'melon' || kind === 'pumpkin' ? r * 0.86 : r, skin);
    c.lineWidth = 3;
    if (kind === 'melon') { c.strokeStyle = '#1f5a2a'; for (const x of [-0.5, 0, 0.5]) { c.beginPath(); c.ellipse(x * r, 0, r * 0.1, r * 0.8, 0, 0, Math.PI * 2); c.stroke(); } }
    if (kind === 'pumpkin') { c.strokeStyle = '#b35f0c'; for (const x of [0.3, 0.68]) { c.beginPath(); c.ellipse(0, 0, r * x, r * 0.84, 0, 0, Math.PI * 2); c.stroke(); } c.fillStyle = '#5b7a2a'; c.fillRect(-4, -r * 1.08, 8, r * 0.3); }
    if (kind === 'tomato') for (let i = 0; i < 5; i++) { c.save(); c.rotate(i * 1.257); oval(c, 0, -r * 0.82, 4, 10, '#3f8a2f'); c.restore(); }
    if (kind === 'onion') { oval(c, 0, -r, 5, 10, skin); c.strokeStyle = 'rgba(255,255,255,.4)'; for (const x of [0.35, 0.68]) { c.beginPath(); c.ellipse(0, 0, r * x, r * 0.95, 0, 0, Math.PI * 2); c.stroke(); } }
    if (kind === 'kiwi') { c.fillStyle = 'rgba(255,240,200,.45)'; for (let i = 0; i < 22; i++) c.fillRect(Math.cos(i * 2.4) * r * ((i % 7) / 8), Math.sin(i * 2.4) * r * ((i % 7) / 8), 2, 2); }
    oval(c, -r * 0.4, -r * 0.4, r * 0.2, r * 0.13, 'rgba(255,255,255,.4)');
  }
}

/** Half of something, seen from its cut face. */
function drawHalf(c, h) {
  const kind = KINDS[h.kind];
  c.save();
  c.translate(h.x, h.y);
  c.rotate(h.angle);
  for (const [r, color] of [[kind.r, kind.skin], [kind.r - 5, kind.flesh]]) {
    c.fillStyle = color;
    c.beginPath(); c.arc(0, 0, r, h.side > 0 ? 0 : Math.PI, h.side > 0 ? Math.PI : Math.PI * 2); c.fill();
  }
  c.fillStyle = h.kind === 'kiwi' || h.kind === 'melon' ? '#2a1a12' : 'rgba(120,70,20,.45)';
  for (const x of [-0.45, -0.15, 0.15, 0.45]) { circle(c, x * kind.r, h.side * kind.r * 0.28, 2.2); c.fill(); }
  c.restore();
}

function drawBackdrop(c, time) {
  const wall = c.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#9fd3e6'); wall.addColorStop(1, '#f7e0b5');
  c.fillStyle = wall; c.fillRect(0, 0, W, H);
  // Roofs of the square
  for (let i = 0; i < 6; i++) {
    const x = i * 86 - 16, top = 420 + (i % 3) * 34;
    c.fillStyle = ['#d9a07a', '#c98a86', '#d8b56a'][i % 3];
    c.fillRect(x, top, 78, H - top);
    c.fillStyle = '#9a5b45';
    c.beginPath(); c.moveTo(x - 6, top); c.lineTo(x + 39, top - 34); c.lineTo(x + 84, top); c.fill();
    c.fillStyle = 'rgba(70,50,40,.35)';
    c.fillRect(x + 14, top + 22, 16, 22); c.fillRect(x + 48, top + 22, 16, 22);
  }
  // Striped awning with a scalloped edge
  const sway = reduceMotion ? 0 : Math.sin(time * 1.4 + windNow() / 40) * 2;
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 2 ? '#fff4df' : '#c0392b';
    c.fillRect(i * 48, 0, 48, 34.5 + sway);
    c.beginPath(); c.arc(i * 48 + 24, 34 + sway, 24, 0, Math.PI); c.fill();
  }
}

function drawCounter(c) {
  c.fillStyle = '#8a5a2b'; c.fillRect(0, H - 26, W, 26);
  c.fillStyle = '#a9743c'; c.fillRect(0, H - 30, W, 8);
  c.fillStyle = 'rgba(0,0,0,.2)';
  for (let x = 60; x < W; x += 90) c.fillRect(x, H - 22, 3, 22);
}

function drawGame(c, time) {
  drawBackdrop(c, time);
  for (const h of S.halves) drawHalf(c, h);
  for (const it of S.items) {
    c.save();
    c.translate(it.x, it.y);
    // Hazards stay upright-ish and have a dashed ring, so colour is not the only warning
    c.rotate(KINDS[it.kind].hazard || reduceMotion ? 0 : it.angle);
    drawWhole(c, it.kind, it.r);
    if (KINDS[it.kind].hazard) {
      c.strokeStyle = '#7a0f0f'; c.lineWidth = 3; c.setLineDash([7, 7]);
      circle(c, 0, 0, it.r + 12); c.stroke(); c.setLineDash([]);
    }
    if (it.kind === 'pumpkin' && it.hp === 1) { c.strokeStyle = '#fff3c4'; c.lineWidth = 4; c.beginPath(); c.moveTo(-it.r * 0.7, -it.r * 0.4); c.lineTo(it.r * 0.7, it.r * 0.4); c.stroke(); }
    c.restore();
  }
  drawCounter(c);
  c.lineCap = 'round';
  for (const s of S.cuts) {
    const t = clamp(s.life / 0.18, 0, 1);
    c.strokeStyle = `rgba(255,255,255,${t})`; c.lineWidth = 2 + 7 * t;
    c.beginPath(); c.moveTo(s.ax, s.ay); c.lineTo(s.bx, s.by); c.stroke();
  }
  c.lineCap = 'butt';
  const k = S.knife;
  if (k.on) {
    c.strokeStyle = '#1d2b36'; c.lineWidth = 3;
    circle(c, k.x, k.y, 16); c.stroke();
    c.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(k.x + dx * 10, k.y + dy * 10); c.lineTo(k.x + dx * 26, k.y + dy * 26); }
    c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 1; circle(c, k.x, k.y, 19); c.stroke();
  }
}

/* ---------------------------------------------------------
   8. Saving, screens, input and the main loop
   --------------------------------------------------------- */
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.button);
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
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
