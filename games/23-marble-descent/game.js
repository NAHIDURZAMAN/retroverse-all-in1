/* =========================================================
   23 · MARBLE DESCENT: game.js
   Roll and fall between rising ledges.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → making ledges
             → rolling and landing → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'marble-descent', font: 'Verdana, "DejaVu Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels
   floors: how many rows down to the bottom · rise: speed of the ledges (px per second)
   mix: how often each kind of ledge appears
     stone – safe · crumble – breaks after you land · spike – hurts
     left / right – a moving belt · spring – throws you up
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Frosty Steps', text: 'Roll off a ledge, land on the next. Stay below the icicles at the top!', floors: 20, rise: 62, mix: { stone: 1 } },
  { name: 'Thin Ice', text: 'Cracked ledges break soon after you land on them.', floors: 25, rise: 68, mix: { stone: 0.6, crumble: 0.4 } },
  { name: 'Thorn Shelf', text: 'Ledges covered in ice thorns hurt. There is always a safe one in the same row.', floors: 28, rise: 70, mix: { stone: 0.7, spike: 0.3 } },
  { name: 'Moving Belts', text: 'The arrows show which way a belt will carry you.', floors: 30, rise: 76, mix: { stone: 0.45, left: 0.275, right: 0.275 } },
  { name: 'Spring Cave', text: 'Orange springs throw you back up, towards the icicles.', floors: 32, rise: 76, mix: { stone: 0.6, spring: 0.25, crumble: 0.15 } },
  { name: 'Quick Thaw', text: 'The ledges rise faster now.', floors: 36, rise: 98, mix: { stone: 0.8, crumble: 0.2 } },
  { name: 'Belt and Thorn', text: 'Belts that like to carry you onto thorns.', floors: 38, rise: 88, mix: { stone: 0.35, left: 0.2, right: 0.2, spike: 0.25 } },
  { name: 'Shattered Hall', text: 'Hardly any solid ground at all.', floors: 40, rise: 94, mix: { stone: 0.1, crumble: 0.65, spike: 0.15, spring: 0.1 } },
  { name: 'The Machine', text: 'Belts, springs and thorns, all in motion.', floors: 45, rise: 102, mix: { stone: 0.25, left: 0.2, right: 0.2, spring: 0.12, spike: 0.23 } },
  { name: 'Heart of the Glacier', text: 'Sixty floors of everything, straight down.', floors: 60, rise: 114, mix: { stone: 0.25, crumble: 0.25, left: 0.12, right: 0.12, spring: 0.08, spike: 0.18 } },
];
const EXTRA = { name: 'Bottomless shaft', level: { name: 'Bottomless shaft', floors: Infinity, rise: 64, mix: { stone: 0.35, crumble: 0.2, left: 0.12, right: 0.12, spring: 0.05, spike: 0.16 } } };
const starRules = () => ['Reach the bottom of the shaft', 'Never lose a life', 'Collect at least 60% of the gems'];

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
   Making ledges
   --------------------------------------------------------- */
const R = 13;                  // marble radius
const WALL = 16;               // thickness of the shaft walls
const ROW = 92;                // height between rows
const ICICLES = 44;            // the dangerous part at the top
const GRAVITY = 950;
const MAX_FALL = 430;
const ROLL = 900;              // sideways acceleration
const MAX_ROLL = 250;
let S = null;

/** Picks a key of { name: weight }, using the weights as chances. */
function pickWeighted(weights) {
  let r = random() * Object.values(weights).reduce((a, b) => a + b, 0);
  for (const name in weights) {
    r -= weights[name];
    if (r < 0) return name;
  }
  return Object.keys(weights)[0];
}

/** Adds one row. The safe ledge is never too far from the last safe one, and never exactly below it. */
function addRow() {
  const row = S.rows + 1;
  const y = S.nextY;
  S.nextY += ROW;
  S.rows = row;
  if (row === S.level.floors) {
    S.ledges.push({ x: WALL, y, w: W - WALL * 2, type: 'goal', row, time: -1 });
    return;
  }
  let type = row < 3 ? 'stone' : pickWeighted(S.level.mix);
  const w = rand(92, 138);
  const from = S.safeX;
  let x = from;
  for (let tries = 0; tries < 50 && Math.abs(x - from) < 55; tries++) {
    x = clamp(from + rand(-170, 170), WALL + w / 2, W - WALL - w / 2);
  }
  if (type === 'spike') {
    // Thorns are always an extra ledge; the row keeps a safe one beside it
    const side = x > W / 2 ? WALL + 50 : W - WALL - 50;
    if (Math.abs(side - x) > w / 2 + 50 + R * 3) S.ledges.push({ x: side - 50, y, w: 100, type: 'spike', row, time: -1 });
    type = 'stone';
  }
  S.ledges.push({ x: x - w / 2, y, w, type, row, time: -1 });
  if (random() < 0.45) {
    S.gems.push({ x: clamp(x + rand(-w / 2, w / 2), WALL + 20, W - WALL - 20), y: y - 24, taken: false });
    S.gemCount++;
  }
  S.safeX = x;
}

function setupLevel(level) {
  S = {
    level, ledges: [], gems: [], rows: 0, nextY: 330, safeX: W / 2, gemCount: 0, taken: 0,
    x: W / 2, y: 330 - R, vx: 0, vy: 0, on: null, spin: 0,
    floor: 0, lives: 3, safe: 0, time: 0, score: 0, touch: 0,
  };
  S.ledges.push({ x: W / 2 - 60, y: 330, w: 120, type: 'stone', row: 0, time: -1 });
  S.nextY += ROW;
  while (S.nextY < H + ROW) addRow();
}

/* ---------------------------------------------------------
   Rolling, falling and landing
   --------------------------------------------------------- */
const riseSpeed = () => S.level.rise + (game.extra ? Math.min(75, S.floor * 0.6) : Math.min(14, S.floor * 0.3));

function updateGame(dt) {
  S.time += dt;
  S.safe -= dt;
  const rise = S.floor === S.level.floors ? 0 : riseSpeed();

  // Everything except the marble moves up
  for (const l of S.ledges) l.y -= rise * dt;
  for (const g of S.gems) g.y -= rise * dt;
  S.nextY -= rise * dt;
  while (S.rows < S.level.floors && S.nextY < H + ROW) addRow();
  S.ledges = S.ledges.filter((l) => l.y > -30 && !(l.time >= 0 && l.time > 0.55));
  S.gems = S.gems.filter((g) => g.y > -30 && !g.taken);

  // Roll
  const want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) || S.touch;
  if (want) S.vx = clamp(S.vx + want * ROLL * dt, -MAX_ROLL, MAX_ROLL);
  else S.vx -= S.vx * Math.min(1, 6 * dt);
  let belt = 0;
  if (S.on) belt = S.on.type === 'left' ? -95 : S.on.type === 'right' ? 95 : 0;
  S.x += (S.vx + belt) * dt;
  S.spin += (S.vx + belt) * dt / R;
  if (S.x < WALL + R || S.x > W - WALL - R) { S.x = clamp(S.x, WALL + R, W - WALL - R); S.vx *= -0.3; }

  // Stay on the ledge, or fall
  if (S.on && (!S.ledges.includes(S.on) || S.x < S.on.x - 3 || S.x > S.on.x + S.on.w + 3)) S.on = null;
  if (S.on) {
    S.y = S.on.y - R;
    S.vy = 0;
  } else {
    const before = S.y + R;
    S.vy = Math.min(S.vy + GRAVITY * dt, MAX_FALL);
    S.y += S.vy * dt;
    if (S.vy > 0) {
      for (const l of S.ledges) {
        // The ledge moved up while the marble moved down: did they cross in this step?
        const crossed = before <= l.y + rise * dt + 1 && S.y + R >= l.y;
        if (crossed && S.x > l.x - 3 && S.x < l.x + l.w + 3) { land(l); break; }
      }
    }
  }
  if (game.state !== 'playing') return;
  for (const l of S.ledges) if (l.time >= 0) l.time += dt;

  for (const g of S.gems) {
    if (Math.hypot(g.x - S.x, g.y - S.y) < R + 13) {
      g.taken = true;
      S.taken++;
      S.score += 25;
      burst(g.x, g.y, '#8ff0ff', 8);
      sound.tone(990, 0.1, 'sine', 0.22, 1480);
    }
  }
  if (S.safe <= 0 && S.y - R < ICICLES) hurt('The icicles got you');
  else if (S.y - R > H) hurt('You fell into the dark', true);
}

function land(l) {
  const hard = S.vy;
  S.y = l.y - R;
  S.vy = 0;
  S.on = l;
  if (l.row > S.floor) {
    S.score += (l.row - S.floor) * 10;
    S.floor = l.row;
  }
  if (l.type === 'goal') { reachBottom(); return; }
  if (l.type === 'spike' && S.safe <= 0) { hurt('Ouch, thorns!'); return; }
  if (l.type === 'spring') {
    S.on = null;
    S.vy = -430;
    l.pressed = S.time;
    sound.tone(240, 0.2, 'triangle', 0.25, 720);
    return;
  }
  if (l.type === 'crumble' && l.time < 0) { l.time = 0; sound.noise(0.25, 0.18, 2500); }
  if (hard > 120) sound.tone(170, 0.06, 'sine', 0.25, 110);
}

function hurt(why, fell = false) {
  S.lives--;
  burst(S.x, clamp(S.y, 20, H - 20), '#ff7a2f', 18, 200);
  sound.noise(0.3, 0.35, 1400);
  if (S.lives <= 0) {
    endLevel({ stars: 0, score: S.score, title: why, reason: `Floor ${S.floor}${game.extra ? '' : ' of ' + S.level.floors}` });
    return;
  }
  S.safe = 2;
  if (fell || S.y - R < ICICLES) {
    // Come back on the ledge closest to the middle of the screen that is safe
    const good = S.ledges.filter((l) => l.y > 230 && l.y < H - 60 && l.time < 0 && !['spike', 'spring'].includes(l.type));
    good.sort((a, b) => Math.abs(a.y - 380) - Math.abs(b.y - 380));
    const l = good[0];
    S.x = l ? l.x + l.w / 2 : W / 2;
    S.y = l ? l.y - R - 30 : 300;
    S.vx = 0;
    S.vy = 0;
    S.on = null;
  }
}

function starsFor(lives, taken, total) {
  return 1 + (lives === 3 ? 1 : 0) + (taken >= total * 0.6 ? 1 : 0);
}

function reachBottom() {
  S.score += S.lives * 100;
  endLevel({ stars: starsFor(S.lives, S.taken, S.gemCount), score: S.score, title: 'Solid ground!', reason: `${S.taken} of ${S.gemCount} gems` });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress() { /* rolling uses the held keys */ }
function onPointer(type, x) {
  S.touch = type === 'up' ? 0 : type === 'down' || S.touch ? (x < W / 2 ? -1 : 1) : 0;
}

const hudValues = () => [['Floor', game.extra ? S.floor : `${S.floor}/${S.level.floors}`], ['Gems', S.taken], ['Score', S.score], ['Lives', '●'.repeat(Math.max(0, S.lives))]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const LEDGE_COLORS = { stone: ['#cfeefa', '#6fb0c9'], crumble: ['#b5cbd6', '#7590a0'], spike: ['#7d9db0', '#4b6a7d'], left: ['#f4d06f', '#a97f22'], right: ['#f4d06f', '#a97f22'], spring: ['#ff9d5c', '#c4531a'], goal: ['#fff0b8', '#d69a2d'] };

function drawLedge(c, l, time) {
  const shake = l.time >= 0 && !reduceMotion ? Math.sin(time * 70) * 2 : 0;
  const x = l.x + shake;
  const press = l.pressed && S.time - l.pressed < 0.15 ? 5 : 0;
  const [top, side] = LEDGE_COLORS[l.type];
  c.fillStyle = side;
  roundRect(c, x, l.y + press, l.w, 18, 5); c.fill();
  c.fillStyle = top;
  roundRect(c, x, l.y + press, l.w, 9, 4); c.fill();
  if (l.type === 'crumble') {
    c.strokeStyle = '#3f5866'; c.lineWidth = 2; c.beginPath();
    for (let i = 14; i < l.w - 8; i += 24) { c.moveTo(x + i, l.y); c.lineTo(x + i + 6, l.y + 8); c.lineTo(x + i, l.y + 17); }
    c.stroke();
  } else if (l.type === 'spike') {
    c.fillStyle = '#f2fbff'; c.beginPath();
    for (let i = 0; i + 12 <= l.w; i += 12) { c.moveTo(x + i, l.y + 1); c.lineTo(x + i + 6, l.y - 13); c.lineTo(x + i + 12, l.y + 1); }
    c.fill();
  } else if (l.type === 'left' || l.type === 'right') {
    const d = l.type === 'left' ? -1 : 1;
    const move = reduceMotion ? 0 : ((time * 95 * d) % 24 + 24) % 24;
    c.save();
    c.beginPath(); c.rect(x, l.y, l.w, 18); c.clip();
    c.strokeStyle = '#6b4c0c'; c.lineWidth = 3; c.beginPath();
    for (let i = -24; i < l.w + 24; i += 24) { c.moveTo(x + i + move - 4 * d, l.y + 3); c.lineTo(x + i + move + 4 * d, l.y + 9); c.lineTo(x + i + move - 4 * d, l.y + 15); }
    c.stroke();
    c.restore();
  } else if (l.type === 'spring') {
    c.strokeStyle = '#7c2c06'; c.lineWidth = 3; c.beginPath();
    for (let i = 12; i < l.w - 10; i += 16) { c.moveTo(x + i, l.y + 16); c.lineTo(x + i + 8, l.y + 4 + press); }
    c.stroke();
  } else if (l.type === 'goal') {
    c.fillStyle = '#d69a2d';
    c.fillRect(x, l.y + 9, l.w, H);
    c.fillStyle = '#7a4d00'; c.font = 'bold 20px ' + INFO.font; c.textAlign = 'center';
    c.fillText('SOLID GROUND', W / 2, l.y + 50);
  }
}

function drawGame(c, time) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2d6d88'); g.addColorStop(0.5, '#184558'); g.addColorStop(1, '#081a24');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // Blocks of ice behind, moving slower than the ledges
  c.fillStyle = 'rgba(190,235,255,.05)';
  const back = (S.time * S.level.rise * 0.4) % 160;
  for (let i = 0; i < 18; i++) {
    const y = Math.floor(i / 3) * 160 - back;
    roundRect(c, 30 + (i % 3) * 145 + (Math.floor(i / 3) % 2) * 30, y, 120, 140, 22); c.fill();
  }
  for (const l of S.ledges) drawLedge(c, l, time);
  for (const gem of S.gems) {
    const y = gem.y + (reduceMotion ? 0 : Math.sin(time * 4 + gem.x) * 2);
    c.fillStyle = '#5fe3f7';
    c.beginPath(); c.moveTo(gem.x, y - 11); c.lineTo(gem.x + 9, y); c.lineTo(gem.x, y + 11); c.lineTo(gem.x - 9, y); c.fill();
    c.fillStyle = '#d9fbff';
    c.beginPath(); c.moveTo(gem.x, y - 11); c.lineTo(gem.x + 3, y); c.lineTo(gem.x - 9, y); c.fill();
  }

  // The glass marble, with a swirl that shows it rolling
  if (S.safe <= 0 || Math.floor(S.safe * 10) % 2 === 0) {
    const m = c.createRadialGradient(S.x - 4, S.y - 5, 1, S.x, S.y, R);
    m.addColorStop(0, '#fff3d6'); m.addColorStop(0.35, '#ffa24a'); m.addColorStop(1, '#c2410c');
    c.fillStyle = m;
    circle(c, S.x, S.y, R); c.fill();
    c.save(); c.translate(S.x, S.y); c.rotate(S.spin);
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3;
    c.beginPath(); c.arc(0, -4, 6, 0.4, 2.7); c.stroke();
    c.restore();
  }

  // Shaft walls and icicles
  c.fillStyle = '#0c222e';
  c.fillRect(0, 0, WALL, H); c.fillRect(W - WALL, 0, WALL, H);
  c.fillStyle = '#7fc4dd';
  c.fillRect(WALL - 3, 0, 3, H); c.fillRect(W - WALL, 0, 3, H);
  c.fillStyle = '#e9faff';
  c.beginPath(); c.moveTo(0, 0);
  for (let x = 0; x < W; x += 24) { c.lineTo(x, 12); c.lineTo(x + 12, ICICLES - 4 - (x / 24 % 2) * 8); }
  c.lineTo(W, 12); c.lineTo(W, 0); c.fill();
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
