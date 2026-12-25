/* =========================================================
   24 · CLOUD HOPPER: game.js
   Bounce upwards from cloud to cloud, all the way to the moon.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building the sky
             → bouncing and the camera → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'cloud-hopper', font: '"Comic Sans MS", "Comic Neue", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels
   height: how far up the moon is (px) · gap: distance between clouds, low and high in the level
   width: size of the clouds · mix: kinds of cloud
     cloud – always there · drift – moves sideways · puff – vanishes after one bounce · spring – a big jump
   storms: about how many storm clouds per 1000 px
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Goodnight Meadow', text: 'Steer left and right. Luma bounces by herself, and the sides of the sky are joined.', height: 3000, gap: [70, 90], width: 92, mix: { cloud: 1 }, storms: 0 },
  { name: 'Drifting Off', text: 'Some clouds drift from side to side.', height: 3600, gap: [75, 100], width: 88, mix: { cloud: 0.6, drift: 0.4 }, storms: 0 },
  { name: 'Puff!', text: 'Pink puffs hold only one bounce. Don’t land there twice.', height: 4000, gap: [75, 105], width: 86, mix: { cloud: 0.55, puff: 0.45 }, storms: 0 },
  { name: 'Mattress Springs', text: 'Golden springs shoot Luma high into the sky.', height: 5000, gap: [80, 110], width: 84, mix: { cloud: 0.6, drift: 0.22, spring: 0.18 }, storms: 0 },
  { name: 'Grumbling Skies', text: 'Dark storm clouds sting. Go around them.', height: 4600, gap: [80, 108], width: 84, mix: { cloud: 0.7, puff: 0.2, spring: 0.1 }, storms: 1.4 },
  { name: 'Little Pillows', text: 'Smaller clouds, further apart.', height: 5000, gap: [90, 120], width: 66, mix: { cloud: 0.7, drift: 0.2, spring: 0.1 }, storms: 0.6 },
  { name: 'The Night Train', text: 'Every single cloud is moving.', height: 5400, gap: [85, 115], width: 78, mix: { drift: 1 }, storms: 0.8 },
  { name: 'Bubble Bath', text: 'Nothing but puffs! There is no way back down.', height: 5600, gap: [85, 115], width: 76, mix: { puff: 0.85, spring: 0.15 }, storms: 1 },
  { name: 'Thunder Lullaby', text: 'Storm clouds everywhere, and wide gaps.', height: 6200, gap: [92, 120], width: 74, mix: { cloud: 0.4, drift: 0.3, puff: 0.2, spring: 0.1 }, storms: 1.5 },
  { name: 'Over the Moon', text: 'The longest climb of all. Sweet dreams, Luma!', height: 7600, gap: [92, 124], width: 68, mix: { cloud: 0.25, drift: 0.35, puff: 0.3, spring: 0.1 }, storms: 1.2 },
];
const EXTRA = { name: 'Endless sky', level: { name: 'Endless sky', height: Infinity, gap: [75, 130], width: 84, mix: { cloud: 0.45, drift: 0.25, puff: 0.2, spring: 0.1 }, storms: 1 } };
const starRules = () => ['Reach the moon', 'Never need a rescue balloon', 'Collect at least 70% of the stars'];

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
   Building the sky. Heights are measured upwards from the grass:
   up = 0 is the ground, bigger is higher.
   --------------------------------------------------------- */
const GRAVITY = 1150;
const JUMP = 610;              // reaches JUMP² ÷ (2 × GRAVITY) ≈ 162 px
const SPRING = 1000;
const FEET = 20;               // from the middle of Luma to her hooves
const MAX_SPEED = 330;
let S = null;

function pickWeighted(weights) {
  let r = random() * Object.values(weights).reduce((a, b) => a + b, 0);
  for (const name in weights) {
    r -= weights[name];
    if (r < 0) return name;
  }
  return Object.keys(weights)[0];
}

function addCloud() {
  const { level } = S;
  const part = clamp(S.top / (game.extra ? 12000 : level.height), 0, 1);     // the higher, the harder
  const widest = lerp(level.gap[0], level.gap[1], part);
  S.top += rand(widest * 0.8, widest);
  const w = level.width * (game.extra ? 1 - part * 0.25 : 1);
  // Sideways, the next cloud is never further away than Luma can steer in one jump
  const last = S.clouds[S.clouds.length - 1];
  const from = last ? last.x : W / 2;
  const x = clamp((from + rand(-180, 180) + W) % W, w / 2 + 6, W - w / 2 - 6);
  const type = S.top < 200 ? 'cloud' : pickWeighted(level.mix);
  const cloud = { x, up: S.top, w, type, dir: random() < 0.5 ? -1 : 1, speed: rand(45, 95), gone: 0, squash: 0 };
  S.clouds.push(cloud);
  if (random() < 0.22) {
    S.stars.push({ x, up: S.top + rand(38, 75), taken: false, cloud });
    S.starCount++;
  }
  // A storm goes next to a cloud, never above it, so there is always a free way up
  if (S.top > 700 && random() < level.storms * widest * 0.9 / 1000) {
    const side = x > W / 2 ? x - w / 2 - 95 : x + w / 2 + 95;
    if (type !== 'drift') S.storms.push({ x: clamp(side, 40, W - 40), up: S.top + 20 });
  }
}

function setupLevel(level) {
  S = {
    level, x: W / 2, up: FEET, vx: 0, vy: JUMP, face: 1, camera: 0, top: 0, best: 0,
    clouds: [], stars: [], storms: [], starCount: 0, taken: 0, balloons: 3, safe: 0, balloon: 0, time: 0, touch: 0, bonus: 0,
  };
  while (S.top < Math.min(H + 300, level.height - 150)) addCloud();
}

/* ---------------------------------------------------------
   Bouncing
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  S.safe -= dt;
  S.balloon -= dt;

  const want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) || S.touch;
  if (want) { S.vx = clamp(S.vx + want * 1500 * dt, -MAX_SPEED, MAX_SPEED); S.face = want; }
  else S.vx -= S.vx * Math.min(1, 5 * dt);
  S.x = (S.x + S.vx * dt + W) % W;                    // the sides of the sky are joined

  const feetBefore = S.up - FEET;
  S.vy -= GRAVITY * dt;
  S.up += S.vy * dt;
  const feet = S.up - FEET;

  for (const c of S.clouds) {
    if (c.type === 'drift') {
      c.x += c.dir * c.speed * dt;
      if (c.x < c.w / 2 || c.x > W - c.w / 2) { c.dir = c.x < W / 2 ? 1 : -1; }
    }
    if (c.squash > 0) c.squash -= dt;
    if (c.gone > 0) c.gone += dt;
    // Only land when falling, and only if the hooves crossed the top of the cloud in this step
    if (S.vy < 0 && !c.gone && feetBefore >= c.up && feet <= c.up && Math.abs(S.x - c.x) < c.w / 2 + 9) bounce(c);
  }
  if (S.up < FEET && S.vy < 0 && S.camera < 40) { S.up = FEET; S.vy = JUMP; }       // the meadow, only at the start

  for (const s of S.stars) {
    if (s.cloud) s.x = s.cloud.x;                     // stars drift along with their cloud
    if (!s.taken && Math.hypot(s.x - S.x, s.up - S.up) < 34) {
      s.taken = true;
      S.taken++;
      S.bonus += 50;
      burst(s.x, toScreen(s.up), '#ffe28a', 10);
      sound.tone(1047, 0.12, 'sine', 0.2, 1568);
    }
  }
  if (S.safe <= 0 && S.storms.some((s) => Math.hypot(s.x - S.x, s.up - S.up) < 38)) {
    sound.noise(0.35, 0.4, 700);
    rescue('Zapped by a storm cloud');
  }
  if (game.state !== 'playing') return;

  S.best = Math.max(S.best, S.up);
  S.camera = Math.max(S.camera, S.up - H * 0.5);      // the camera only ever goes up
  while (S.top < S.camera + H + 200 && S.top < S.level.height - 150) addCloud();
  S.clouds = S.clouds.filter((c) => c.up > S.camera - 40 && c.gone < 0.4);
  S.stars = S.stars.filter((s) => s.up > S.camera - 40 && !s.taken);
  S.storms = S.storms.filter((s) => s.up > S.camera - 60);

  if (S.up > S.level.height) reachMoon();
  else if (S.up < S.camera - 30) rescue('Luma fell asleep on the way down');
}

function bounce(c) {
  S.up = c.up + FEET;
  c.squash = 0.2;
  if (c.type === 'spring') {
    S.vy = SPRING;
    sound.tone(300, 0.35, 'triangle', 0.25, 1200);
  } else {
    S.vy = JUMP;
    sound.tone(330, 0.12, 'sine', 0.22, 520);
  }
  if (c.type === 'puff') { c.gone = 0.001; burst(c.x, toScreen(c.up), '#ffc7dd', 10, 90, 5); }
}

/** A balloon lifts Luma back up. There are only three. */
function rescue(why) {
  S.balloons--;
  if (S.balloons <= 0) {
    endLevel({ stars: 0, score: scoreNow(), title: 'Time for a nap', reason: why });
    return;
  }
  S.safe = 2;
  S.balloon = 1.4;
  S.vy = SPRING * 0.95;
  S.up = Math.max(S.up, S.camera + 20);
  sound.tone(400, 0.5, 'sine', 0.25, 800);
}

const scoreNow = () => Math.floor(S.best / 10) + S.bonus;
const starsFor = (balloons, taken, total) => 1 + (balloons === 3 ? 1 : 0) + (taken >= total * 0.7 ? 1 : 0);

function reachMoon() {
  S.bonus += S.balloons * 100;
  endLevel({ stars: starsFor(S.balloons, S.taken, S.starCount), score: scoreNow(), title: 'Goodnight, Luma!', reason: `${S.taken} of ${S.starCount} stars collected` });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress() { /* steering uses the held keys */ }
function onPointer(type, x) {
  S.touch = type === 'up' ? 0 : type === 'down' || S.touch ? (x < W / 2 ? -1 : 1) : 0;
}

const hudValues = () => [
  ['Height', game.extra ? Math.floor(S.best / 10) + ' m' : Math.floor(clamp(S.best / S.level.height, 0, 1) * 100) + '%'],
  ['Stars', S.taken], ['Score', scoreNow()], ['Balloons', '●'.repeat(Math.max(0, S.balloons))],
];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const toScreen = (up) => H - 40 - (up - S.camera);

function mixColor(a, b, t) {
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}

function drawCloud(c, k) {
  const y = toScreen(k.up);
  if (y < -40 || y > H + 50) return;
  const flat = k.squash > 0 ? 5 : 0;
  c.globalAlpha = k.gone ? clamp(1 - k.gone / 0.4, 0, 1) : 1;
  const color = { cloud: '#ffffff', drift: '#d5ecff', puff: '#ffcfe1', spring: '#fff0b5' }[k.type];
  c.fillStyle = 'rgba(80,60,130,.18)';
  c.beginPath(); c.ellipse(k.x, y + 19, k.w / 2 - 4, 8, 0, 0, 6.3); c.fill();
  c.fillStyle = color;
  roundRect(c, k.x - k.w / 2, y + flat, k.w, 18, 9); c.fill();
  circle(c, k.x - k.w * 0.22, y + 8 + flat, k.w * 0.17); c.fill();
  circle(c, k.x + k.w * 0.05, y + 10 + flat, k.w * 0.2); c.fill();
  circle(c, k.x + k.w * 0.28, y + 9 + flat, k.w * 0.14); c.fill();
  if (k.type === 'spring') {
    c.strokeStyle = '#e0a02a'; c.lineWidth = 4;
    c.beginPath();
    for (let i = 0; i < 4; i++) { c.moveTo(k.x - 12, y + flat - i * 4 + 2); c.lineTo(k.x + 12, y + flat - i * 4 - 1); }
    c.stroke();
  } else if (k.type === 'drift') {
    c.fillStyle = '#7fb2dc';
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(k.x + d * 15, y + 5); c.lineTo(k.x + d * 23, y + 10); c.lineTo(k.x + d * 15, y + 15); c.fill(); }
  }
  c.globalAlpha = 1;
}

function drawLuma(c, x, y, time) {
  const stretch = clamp(S.vy / 2500, -0.12, 0.2);
  c.save();
  c.translate(x, y);
  if (S.balloon > 0) {
    c.strokeStyle = '#fff'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -14); c.lineTo(0, -52); c.stroke();
    c.fillStyle = '#ff8fab'; c.beginPath(); c.ellipse(0, -72, 19, 23, 0, 0, 6.3); c.fill();
  }
  c.scale(S.face * (1 - stretch), 1 + stretch);
  c.fillStyle = '#5a4b66';
  const tuck = S.vy > 0 ? 0 : 4;
  c.fillRect(-12, 8, 5, 12 - tuck); c.fillRect(7, 8, 5, 12 - tuck);
  c.fillStyle = '#fffdf6';
  for (const [dx, dy, r] of [[-12, 0, 10], [-5, -9, 10], [6, -8, 10], [11, 2, 9], [0, 5, 13]]) { circle(c, dx, dy, r); c.fill(); }
  c.fillStyle = '#5a4b66';
  c.beginPath(); c.ellipse(16, -8, 9, 8, 0.2, 0, 6.3); c.fill();
  c.beginPath(); c.ellipse(9, -13, 7, 3, -0.6 + (reduceMotion ? 0 : Math.sin(time * 8) * 0.15), 0, 6.3); c.fill();
  c.fillStyle = '#fff'; circle(c, 18, -10, 2.6); c.fill();
  c.fillStyle = '#ffb3c6'; circle(c, 22, -5, 2); c.fill();
  c.restore();
}

function drawGame(c, time) {
  // The sky goes from evening pink to deep night while you climb
  const t = clamp(S.camera / Math.min(S.level.height, 9000), 0, 1);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mixColor([134, 120, 200], [24, 22, 66], t));
  g.addColorStop(1, mixColor([255, 205, 214], [92, 78, 160], t));
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.fillStyle = `rgba(255,255,240,${0.15 + t * 0.7})`;
  for (let i = 0; i < 45; i++) {
    const y = ((i * i * 31 + i * 97) % 900 + S.camera * 0.15) % (H + 20);
    c.fillRect((i * i * 53 + i * 29) % W, y, i % 6 ? 2 : 3, i % 6 ? 2 : 3);
  }
  if (S.camera < 300) {
    c.fillStyle = '#7fae7d';
    c.beginPath(); c.ellipse(W / 2, toScreen(0) + 90, 420, 95, 0, 0, 6.3); c.fill();
    c.fillStyle = '#fff'; for (let i = 0; i < 9; i++) c.fillRect(30 + i * 52, toScreen(0) + 14 - Math.abs(4 - i) * -2, 5, 16);
  }
  const moonY = toScreen(S.level.height + 60);
  if (moonY > -160) {
    c.fillStyle = 'rgba(255,240,190,.25)'; circle(c, W / 2, moonY, 130); c.fill();
    c.fillStyle = '#fff0be'; circle(c, W / 2, moonY, 95); c.fill();
    c.fillStyle = '#f2d891'; circle(c, W / 2 - 30, moonY - 20, 17); c.fill(); circle(c, W / 2 + 35, moonY + 22, 23); c.fill(); circle(c, W / 2 + 22, moonY - 42, 10); c.fill();
  }

  S.clouds.forEach((k) => drawCloud(c, k));
  for (const s of S.stars) {
    const y = toScreen(s.up);
    if (s.taken) continue;
    c.fillStyle = '#ffdf7a';
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2 + (reduceMotion ? 0 : Math.sin(time * 2) * 0.2);
      const r = i % 2 ? 6 : 13;
      c.lineTo(s.x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.fill();
  }
  for (const s of S.storms) {
    const y = toScreen(s.up);
    c.fillStyle = '#4b4668';
    for (const [dx, dy, r] of [[-16, 4, 13], [0, -4, 17], [16, 4, 13], [0, 7, 14]]) { circle(c, s.x + dx, y + dy, r); c.fill(); }
    c.fillStyle = '#ffd94a';
    c.beginPath(); c.moveTo(s.x + 2, y + 14); c.lineTo(s.x - 8, y + 30); c.lineTo(s.x - 1, y + 29); c.lineTo(s.x - 5, y + 42); c.lineTo(s.x + 9, y + 24); c.lineTo(s.x + 2, y + 25); c.fill();
    c.fillStyle = '#fff'; c.fillRect(s.x - 9, y - 4, 5, 4); c.fillRect(s.x + 4, y - 4, 5, 4);
  }
  if (S.safe <= 0 || S.balloon > 0 || Math.floor(S.safe * 10) % 2 === 0) {
    const y = toScreen(S.up);
    drawLuma(c, S.x, y, time);
    if (S.x < 30) drawLuma(c, S.x + W, y, time);           // half on each side at the edge
    if (S.x > W - 30) drawLuma(c, S.x - W, y, time);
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
