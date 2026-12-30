/* =========================================================
   110 · PICTURE SLIDE: game.js
   Slide the tiles back into place in a small paper gallery.
   Every picture is painted in code. No image files, no libraries.

   Sections: levels → helpers and sound → pictures → puzzle rules
             → playing → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 720;
const INFO = { id: 'picture-slide', font: 'Georgia, serif' };

/* ---------------------------------------------------------
   Levels
   cols × rows: size of the board · mix: random slides used to scramble
   Sliding those back again always solves it, so every level can be won.
   two / three: most moves allowed for 2 and 3 stars
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Lighthouse', art: 0, cols: 3, rows: 3, mix: 12, two: 50, three: 26, seed: 11, text: 'Tap a tile beside the gap to slide it. Put the lighthouse back together.' },
  { name: 'Balloon Day', art: 1, cols: 3, rows: 3, mix: 24, two: 90, three: 50, seed: 22, text: 'A little more mixed up. Press Numbers if you lose your way.' },
  { name: 'Fox in the Pines', art: 2, cols: 4, rows: 3, mix: 30, two: 140, three: 80, seed: 33, text: 'A wider picture: four across. Tap further along a row to slide several tiles at once.' },
  { name: 'Quiet Reef', art: 3, cols: 4, rows: 3, mix: 46, two: 190, three: 110, seed: 44, text: 'Finish one edge first, then work towards the rest.' },
  { name: 'Teatime', art: 4, cols: 4, rows: 4, mix: 50, two: 260, three: 160, seed: 55, text: 'Sixteen squares. Solve the top row, then the next one.' },
  { name: 'Desert Evening', art: 5, cols: 4, rows: 4, mix: 80, two: 340, three: 210, seed: 66, text: 'Sunset colours blend together, so look closely at the edges.' },
  { name: 'Night Town', art: 6, cols: 5, rows: 4, mix: 90, two: 430, three: 270, seed: 77, text: 'Five across now. The lit windows are your clues.' },
  { name: 'Little Sailboat', art: 7, cols: 5, rows: 4, mix: 130, two: 520, three: 330, seed: 88, text: 'Waves look alike. Follow the clouds and the gulls.' },
  { name: 'Far Planets', art: 8, cols: 5, rows: 5, mix: 150, two: 800, three: 500, seed: 99, text: 'Twenty-four pieces of space.' },
  { name: 'Orchard Hill', art: 9, cols: 5, rows: 5, mix: 220, two: 950, three: 620, seed: 123, text: 'The masterpiece: the biggest board, thoroughly shuffled.' },
];
const EXTRA = { name: 'Surprise puzzle', score: false, level: { name: 'Surprise puzzle', cols: 4, rows: 4, mix: 80, two: 340, three: 210, free: true } };
const starRules = (l) => ['Complete the picture', `Use ${l.two} moves or fewer`, `Use ${l.three} moves or fewer, without peeking`];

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
   Pictures: each one is a function that paints a 600 × 600
   scene. Boards that are not square show the middle part.
   --------------------------------------------------------- */
const ART_SIZE = 600;

function blob(c, color, x, y, r) { c.fillStyle = color; circle(c, x, y, r); c.fill(); }
function shape(c, color, points) {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}
function box(c, color, x, y, w, h) { c.fillStyle = color; c.fillRect(x, y, w, h); }
function sky(c, top, bottom) {
  const g = c.createLinearGradient(0, 0, 0, ART_SIZE);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  box(c, g, 0, 0, ART_SIZE, ART_SIZE);
}
function cloud(c, x, y, s, color = '#fdf6ea') {
  for (const [dx, dy, r] of [[0, 0, 26], [28, -12, 32], [60, 0, 24], [30, 8, 30]]) blob(c, color, x + dx * s, y + dy * s, r * s);
}
/** Small dots everywhere, so that no two tiles look exactly the same. */
function sprinkle(c, seed, color, count, top = 0, bottom = ART_SIZE, size = 3) {
  const r = makeRandom(seed);
  for (let i = 0; i < count; i++) blob(c, color, r() * ART_SIZE, top + r() * (bottom - top), 1 + r() * size);
}
function hill(c, color, y, high, wave) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, ART_SIZE);
  for (let x = 0; x <= ART_SIZE; x += 10) c.lineTo(x, y - Math.sin(x / wave) * high);
  c.lineTo(ART_SIZE, ART_SIZE);
  c.fill();
}
function pine(c, x, y, s, color) {
  box(c, '#5b3a29', x - 6 * s, y, 12 * s, 24 * s);
  for (let k = 0; k < 3; k++) shape(c, color, [[x - (48 - k * 10) * s, y - k * 30 * s + 6], [x, y - (62 + k * 30) * s], [x + (48 - k * 10) * s, y - k * 30 * s + 6]]);
}

function birds(c, color, list) {
  c.strokeStyle = color; c.lineWidth = 4;
  for (const [x, y] of list) { c.beginPath(); c.arc(x, y, 12, Math.PI * 1.1, Math.PI * 1.9); c.arc(x + 23, y, 12, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
}

const PICTURES = [
  function lighthouse(c) {
    sky(c, '#2b4c7e', '#f6b98a');
    sprinkle(c, 1, '#fff6d8', 70, 0, 230);
    blob(c, '#ffe49a', 120, 130, 52);
    cloud(c, 390, 110, 1.3); cloud(c, 60, 250, 0.9, '#f7d9c4');
    shape(c, 'rgba(255,240,160,.55)', [[380, 190], [0, 100], [0, 230]]);
    shape(c, 'rgba(255,240,160,.35)', [[380, 190], [600, 140], [600, 250]]);
    box(c, '#1f6f8b', 0, 400, 600, 200);
    for (let y = 420; y < 600; y += 34) for (let x = (y % 68) - 20; x < 600; x += 80) box(c, '#9fd3df', x, y, 40, 5);
    shape(c, '#5e4b56', [[250, 500], [310, 420], [470, 405], [560, 520], [600, 600], [220, 600]]);
    shape(c, '#f4efe4', [[345, 425], [360, 215], [420, 215], [435, 425]]);
    for (const y of [250, 320, 390]) shape(c, '#c8413b', [[357, y - 20], [423, y - 20], [427, y + 14], [353, y + 14]]);
    box(c, '#2d2a32', 350, 208, 80, 12); box(c, '#ffd86b', 362, 172, 56, 36);
    shape(c, '#c8413b', [[352, 172], [390, 132], [428, 172]]);
    box(c, '#2d2a32', 378, 385, 24, 40);
  },
  function balloon(c) {
    sky(c, '#6fc3df', '#e8f6ef');
    cloud(c, 40, 90, 1.2); cloud(c, 430, 170, 1); cloud(c, 90, 330, 0.8); cloud(c, 470, 40, 0.7);
    const stripes = ['#e4572e', '#f3a712', '#a8c686', '#669bbc', '#8e5572'];
    for (let i = 0; i < 5; i++) {
      c.fillStyle = stripes[i];
      c.beginPath(); c.ellipse(300, 220, 160 * (1 - i * 0.2), 175, 0, 0, Math.PI * 2); c.fill();
    }
    shape(c, '#8e5572', [[245, 383], [355, 383], [330, 420], [270, 420]]);
    c.strokeStyle = '#5b3a29'; c.lineWidth = 4;
    for (const x of [272, 300, 328]) { c.beginPath(); c.moveTo(x, 418); c.lineTo(300 + (x - 300) * 0.8, 462); c.stroke(); }
    box(c, '#9c6b3f', 270, 460, 60, 44); box(c, '#6e4526', 270, 460, 60, 10);
    hill(c, '#8ab17d', 500, 30, 60); hill(c, '#4f7d52', 550, 22, 45);
    pine(c, 80, 500, 0.8, '#2f5d46'); pine(c, 520, 520, 0.9, '#2f5d46');
    sprinkle(c, 2, '#fff3a0', 45, 550, 600);
    c.strokeStyle = '#37474f'; c.lineWidth = 3;
    for (const [x, y] of [[70, 190], [510, 300], [540, 260]]) { c.beginPath(); c.arc(x, y, 12, Math.PI, 0); c.arc(x + 24, y, 12, Math.PI, 0); c.stroke(); }
  },
  function fox(c) {
    sky(c, '#f4d58d', '#bf5b45');
    blob(c, '#fff1c9', 460, 120, 62);
    sprinkle(c, 3, 'rgba(255,255,255,.7)', 60, 0, 300);
    cloud(c, 30, 135, 0.9, '#fff4dc');
    birds(c, '#5b3a29', [[185, 120], [235, 160], [215, 195]]);
    hill(c, '#8c6a5d', 330, 50, 70);
    for (let x = 20; x < 620; x += 74) pine(c, x, 370 + (x % 3) * 12, 0.95, x % 148 < 74 ? '#2e5e4e' : '#3f7a5c');
    hill(c, '#d9a15b', 450, 18, 90);
    shape(c, '#d9582b', [[370, 520], [470, 500], [560, 420], [580, 500], [490, 550]]);
    shape(c, '#fff4e0', [[548, 432], [560, 420], [580, 500], [545, 480]]);
    c.fillStyle = '#e8672f';
    c.beginPath(); c.ellipse(320, 500, 105, 62, 0, 0, Math.PI * 2); c.fill();
    shape(c, '#e8672f', [[150, 390], [180, 300], [225, 370], [275, 370], [320, 300], [350, 390], [250, 490]]);
    shape(c, '#3a2320', [[180, 318], [190, 362], [212, 362]]); shape(c, '#3a2320', [[320, 318], [310, 362], [288, 362]]);
    shape(c, '#fff4e0', [[150, 390], [250, 420], [350, 390], [250, 490]]);
    blob(c, '#2b1a17', 210, 392, 10); blob(c, '#2b1a17', 290, 392, 10); blob(c, '#2b1a17', 250, 475, 14);
    for (const x of [255, 300, 345, 390]) box(c, '#4a2a22', x, 540, 22, 40);
    sprinkle(c, 4, '#7a9e4b', 90, 560, 600, 5);
  },
  function reef(c) {
    sky(c, '#7fd3d8', '#123a5e');
    for (let x = 20; x < 600; x += 130) shape(c, 'rgba(255,255,255,.14)', [[x, 0], [x + 50, 0], [x + 160, 600], [x + 70, 600]]);
    sprinkle(c, 5, 'rgba(220,250,255,.65)', 55, 0, 480, 6);
    const fish = (x, y, s, body, fin, way) => {
      shape(c, fin, [[x - way * 50 * s, y], [x - way * 95 * s, y - 34 * s], [x - way * 95 * s, y + 34 * s]]);
      c.fillStyle = body; c.beginPath(); c.ellipse(x, y, 62 * s, 36 * s, 0, 0, Math.PI * 2); c.fill();
      shape(c, fin, [[x - 16 * s, y - 32 * s], [x + 8 * s, y - 62 * s], [x + 26 * s, y - 30 * s]]);
      blob(c, '#fff', x + way * 30 * s, y - 8 * s, 11 * s); blob(c, '#13202b', x + way * 33 * s, y - 8 * s, 5 * s);
    };
    fish(180, 150, 1.2, '#ffb830', '#f26419', 1);
    fish(440, 250, 0.95, '#ef6f8f', '#a63a79', -1);
    fish(230, 350, 0.75, '#b8e05a', '#4a9d5b', 1);
    fish(490, 90, 0.55, '#f4f1de', '#e07a5f', -1);
    fish(90, 270, 0.45, '#9b8cff', '#5e4ab8', 1);
    hill(c, '#e4c590', 525, 20, 50);
    c.lineCap = 'round';
    const weed = (x, color, tall) => {
      c.strokeStyle = color; c.lineWidth = 16;
      c.beginPath(); c.moveTo(x, 580); c.bezierCurveTo(x + 40, 580 - tall * 0.35, x - 40, 580 - tall * 0.65, x + 14, 580 - tall); c.stroke();
    };
    weed(60, '#2f9e6e', 190); weed(100, '#54b47a', 130); weed(540, '#2f9e6e', 220); weed(505, '#8ac26b', 120);
    for (const [x, y, r] of [[300, 520, 40], [345, 540, 30], [260, 545, 28], [420, 548, 24]]) { blob(c, '#e4576b', x, y, r); sprinkle(c, x, '#ffc2c8', 3, y - 15, y + 15); }
    shape(c, '#ffd166', [[170, 545], [182, 570], [210, 572], [188, 588], [196, 600], [170, 590], [142, 600], [152, 586], [130, 572], [158, 570]]);
  },
  function teapot(c) {
    box(c, '#f1dcc0', 0, 0, 600, 600);
    for (let x = 0; x < 600; x += 60) box(c, '#e8c9a4', x, 0, 26, 420);
    sprinkle(c, 6, '#c9785d', 90, 0, 400, 4);
    box(c, '#6b4a3a', 30, 40, 190, 170); box(c, '#9ed0e6', 45, 55, 160, 140); box(c, '#6b4a3a', 120, 55, 10, 140);
    blob(c, '#ffd54f', 75, 90, 24); hill(c, 'rgba(0,0,0,0)', 600, 0, 1); cloud(c, 140, 130, 0.6);
    blob(c, '#fdfaf2', 470, 110, 68); c.strokeStyle = '#3d5a80'; c.lineWidth = 8; circle(c, 470, 110, 68); c.stroke();
    c.beginPath(); c.moveTo(470, 110); c.lineTo(470, 66); c.moveTo(470, 110); c.lineTo(505, 126); c.stroke();
    box(c, '#8d5a3b', 0, 430, 600, 170);
    for (let x = 0; x < 600; x += 80) for (let y = 430; y < 600; y += 80) box(c, (x + y - 430) % 160 ? '#f7ede2' : '#c8553d', x, y + 20, 80, 80);
    c.strokeStyle = '#2a9d8f'; c.lineWidth = 30;
    circle(c, 405, 330, 68); c.stroke();
    shape(c, '#2a9d8f', [[160, 350], [65, 250], [105, 240], [200, 290]]);
    c.fillStyle = '#2a9d8f'; c.beginPath(); c.ellipse(275, 345, 135, 108, 0, 0, Math.PI * 2); c.fill();
    box(c, '#1f776c', 215, 225, 120, 24); blob(c, '#e9c46a', 275, 210, 22);
    for (const [x, y] of [[215, 325], [285, 370], [340, 310], [250, 400], [180, 370]]) { for (let a = 0; a < 6; a++) blob(c, '#fff3b0', x + Math.cos(a) * 14, y + Math.sin(a) * 14, 9); blob(c, '#e76f51', x, y, 8); }
    shape(c, '#457b9d', [[445, 420], [555, 420], [535, 500], [465, 500]]);
    c.strokeStyle = '#457b9d'; c.lineWidth = 12; circle(c, 555, 450, 22); c.stroke();
    blob(c, '#f4d35e', 75, 525, 36); blob(c, '#fff1a8', 75, 525, 26); box(c, '#f4d35e', 73, 500, 4, 50); box(c, '#f4d35e', 50, 523, 50, 4);
    for (const [x, y] of [[215, 540], [252, 566]]) { blob(c, '#c68b59', x, y, 25); blob(c, '#5b3a29', x - 8, y - 6, 4); blob(c, '#5b3a29', x + 9, y + 3, 4); blob(c, '#5b3a29', x - 3, y + 11, 3); }
    c.fillStyle = '#8d99ae'; c.beginPath(); c.ellipse(345, 505, 20, 29, -0.5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#8d99ae'; c.lineWidth = 10; c.beginPath(); c.moveTo(355, 525); c.lineTo(400, 585); c.stroke();
    for (const [x, y] of [[505, 535], [540, 552], [515, 570]]) { box(c, '#ffffff', x - 14, y - 14, 28, 28); c.strokeStyle = '#8d99ae'; c.lineWidth = 2; c.strokeRect(x - 14, y - 14, 28, 28); }
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 6;
    for (const x of [475, 505, 530]) { c.beginPath(); c.moveTo(x, 405); c.bezierCurveTo(x - 25, 370, x + 25, 340, x, 295); c.stroke(); }
  },
  function desert(c) {
    sky(c, '#4b2e83', '#ff9e5e');
    sprinkle(c, 7, '#ffffff', 90, 0, 220, 2);
    for (let r = 130; r > 60; r -= 22) blob(c, 'rgba(255,214,120,.22)', 300, 330, r);
    blob(c, '#ffdf7e', 300, 330, 72);
    cloud(c, 30, 90, 0.9, '#d98cb3');
    birds(c, '#2b1a3a', [[190, 70], [230, 110], [200, 135]]);
    blob(c, '#fdf0d5', 500, 90, 36); blob(c, '#6b3f86', 516, 80, 32);
    shape(c, '#8a3f5c', [[0, 390], [60, 270], [150, 270], [190, 390]]);
    shape(c, '#a04a5e', [[390, 390], [430, 230], [510, 230], [530, 300], [580, 300], [600, 390]]);
    hill(c, '#d1784f', 390, 14, 55); hill(c, '#b85c3e', 470, 26, 90); hill(c, '#8f432f', 550, 20, 60);
    const cactus = (x, y, s) => {
      c.strokeStyle = '#2f6b4f'; c.lineCap = 'round';
      c.lineWidth = 36 * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 170 * s); c.stroke();
      c.lineWidth = 24 * s; c.beginPath();
      c.moveTo(x, y - 60 * s); c.lineTo(x - 52 * s, y - 60 * s); c.lineTo(x - 52 * s, y - 120 * s);
      c.moveTo(x, y - 90 * s); c.lineTo(x + 48 * s, y - 90 * s); c.lineTo(x + 48 * s, y - 145 * s); c.stroke();
      blob(c, '#ff6f91', x, y - 188 * s, 11 * s);
    };
    cactus(110, 530, 1.2); cactus(480, 480, 0.8); cactus(380, 585, 0.55);
    sprinkle(c, 8, '#f0b27a', 80, 420, 600, 4);
  },
  function town(c) {
    sky(c, '#0d1b3d', '#46407a');
    sprinkle(c, 9, '#fdf6c3', 130, 0, 320, 2.5);
    blob(c, '#f8f3d4', 110, 100, 48); blob(c, '#d9d2ae', 95, 88, 10); blob(c, '#d9d2ae', 128, 116, 7);
    shape(c, '#cfd8f0', [[385, 120], [455, 110], [475, 120], [455, 128]]); shape(c, '#cfd8f0', [[420, 118], [440, 85], [446, 118]]);
    blob(c, '#ff5d5d', 385, 119, 6);
    const r = makeRandom(10);
    const colors = ['#2e3a5c', '#3b2f55', '#22455a', '#4a3550', '#2a3d45'];
    for (let x = 0, i = 0; x < 600; i++) {
      const w = 62 + r() * 40, tall = 170 + r() * 200;
      box(c, colors[i % 5], x, 540 - tall, w, tall);
      if (i % 2) shape(c, '#8a4a52', [[x, 540 - tall], [x + w / 2, 500 - tall], [x + w, 540 - tall]]);
      for (let y = 560 - tall; y < 510; y += 32) for (let dx = 12; dx < w - 18; dx += 26) box(c, r() < 0.55 ? '#ffd166' : r() < 0.5 ? '#8fd3fe' : '#151c33', x + dx, y, 13, 18);
      x += w + 4;
    }
    box(c, '#20222e', 0, 540, 600, 60);
    for (let x = 15; x < 600; x += 90) box(c, '#e9c46a', x, 568, 45, 7);
    shape(c, '#e4572e', [[230, 560], [250, 525], [320, 525], [345, 545], [370, 548], [370, 570], [230, 570]]);
    box(c, '#bfe9ff', 260, 532, 46, 16); blob(c, '#0b0b10', 260, 572, 14); blob(c, '#0b0b10', 340, 572, 14);
  },
  function sailboat(c) {
    sky(c, '#3a86c8', '#cdeefa');
    blob(c, '#ffd23f', 500, 100, 55);
    cloud(c, 40, 80, 1.4); cloud(c, 260, 200, 0.9); cloud(c, 470, 260, 0.8);
    c.strokeStyle = '#233d4d'; c.lineWidth = 4;
    for (const [x, y] of [[220, 80], [330, 110], [90, 210]]) { c.beginPath(); c.arc(x, y, 14, Math.PI * 1.1, Math.PI * 1.9); c.arc(x + 27, y, 14, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    hill(c, '#2a9d8f', 390, 4, 30); shape(c, '#6a994e', [[0, 388], [70, 340], [140, 386]]);
    box(c, '#5b3a29', 296, 120, 12, 330);
    shape(c, '#fdf6e3', [[290, 135], [290, 400], [130, 400]]);
    shape(c, '#ef476f', [[316, 170], [316, 400], [450, 400]]);
    shape(c, '#ffd166', [[308, 120], [308, 150], [370, 134]]);
    shape(c, '#9b2226', [[140, 430], [470, 430], [420, 495], [200, 495]]);
    box(c, '#fdf6e3', 160, 440, 290, 12);
    for (const x of [230, 300, 370]) blob(c, '#8ecae6', x, 473, 11);
    for (let y = 470, k = 0; y < 600; y += 42, k++) hill(c, ['rgba(38,120,150,.75)', '#1d6f8c', '#175a76', '#104660'][k], y + 30, 8, 16 + k * 5);
    sprinkle(c, 11, 'rgba(255,255,255,.55)', 80, 505, 600, 3);
  },
  function planets(c) {
    sky(c, '#0b0c24', '#2c1a47');
    sprinkle(c, 12, '#ffffff', 240, 0, 600, 2);
    for (const [x, y, rr, col] of [[140, 430, 150, 'rgba(110,60,160,.25)'], [460, 150, 140, 'rgba(40,120,170,.25)']]) blob(c, col, x, y, rr);
    blob(c, '#e76f51', 180, 180, 100); blob(c, '#f4a261', 150, 150, 55); blob(c, '#c8553d', 225, 215, 22); blob(c, '#c8553d', 130, 230, 14);
    c.strokeStyle = '#e9c46a'; c.lineWidth = 18; c.beginPath(); c.ellipse(180, 180, 165, 38, -0.3, 0, Math.PI * 2); c.stroke();
    blob(c, '#4ea8de', 470, 440, 90); blob(c, '#80ed99', 440, 420, 34); blob(c, '#80ed99', 505, 475, 26);
    blob(c, '#adb5bd', 540, 310, 28); blob(c, '#868e96', 532, 302, 8);
    blob(c, '#b5838d', 90, 530, 46); box(c, '#6d597a', 46, 522, 88, 9);
    box(c, '#8ecae6', 22, 380, 26, 16); box(c, '#8ecae6', 72, 380, 26, 16); box(c, '#dee2e6', 50, 374, 20, 28);
    for (const [x, y, s] of [[290, 545, 16], [335, 505, 9], [265, 500, 7]]) shape(c, '#fff3b0', [[x, y - s], [x + s * 0.3, y - s * 0.3], [x + s, y], [x + s * 0.3, y + s * 0.3], [x, y + s], [x - s * 0.3, y + s * 0.3], [x - s, y], [x - s * 0.3, y - s * 0.3]]);
    c.save(); c.translate(320, 330); c.rotate(0.65);
    shape(c, '#ffd166', [[-22, 70], [0, 140], [22, 70]]); shape(c, '#ef476f', [[-10, 70], [0, 112], [10, 70]]);
    shape(c, '#ef476f', [[-34, 30], [-70, 90], [-30, 72]]); shape(c, '#ef476f', [[34, 30], [70, 90], [30, 72]]);
    c.fillStyle = '#f1faee'; c.beginPath(); c.ellipse(0, 0, 40, 92, 0, 0, Math.PI * 2); c.fill();
    shape(c, '#ef476f', [[-27, -68], [0, -112], [27, -68]]);
    blob(c, '#457b9d', 0, -20, 22); blob(c, '#a8dadc', -5, -26, 10);
    c.restore();
    shape(c, '#fff3b0', [[500, 45], [380, 110], [505, 62]]); blob(c, '#fff3b0', 505, 52, 11);
  },
  function orchard(c) {
    sky(c, '#8ecae6', '#fefae0');
    blob(c, '#ffb703', 80, 90, 48);
    cloud(c, 210, 70, 1); cloud(c, 440, 120, 1.2);
    shape(c, '#e63946', [[300, 135], [330, 170], [300, 215], [270, 170]]);
    c.strokeStyle = '#6f4e37'; c.lineWidth = 3; c.beginPath(); c.moveTo(300, 215); c.bezierCurveTo(330, 245, 280, 260, 320, 290); c.stroke();
    birds(c, '#3d405b', [[140, 165], [175, 205]]);
    hill(c, '#b5c99a', 280, 45, 80); hill(c, '#87a96b', 360, 35, 60); hill(c, '#6a8d4f', 460, 25, 100);
    box(c, '#f4f1de', 420, 215, 110, 85); shape(c, '#bc4749', [[405, 220], [475, 160], [545, 220]]);
    box(c, '#6f4e37', 460, 250, 30, 50); box(c, '#8ecae6', 432, 235, 22, 22); box(c, '#8ecae6', 498, 235, 22, 22);
    const tree = (x, y, s, fruit) => {
      box(c, '#7f5539', x - 10 * s, y, 20 * s, 70 * s);
      for (const [dx, dy, rr] of [[0, -30, 55], [-42, 0, 38], [42, 0, 38]]) blob(c, '#386641', x + dx * s, y + dy * s, rr * s);
      for (const [dx, dy] of [[-35, -15], [8, -55], [30, -5], [-8, 8], [40, -35], [-48, 14]]) blob(c, fruit, x + dx * s, y + dy * s, 9 * s);
    };
    tree(110, 320, 1.05, '#e63946'); tree(285, 360, 0.8, '#ffb703'); tree(470, 420, 1.15, '#e63946'); tree(90, 490, 1, '#f77f00');
    c.strokeStyle = '#ddb892'; c.lineWidth = 46; c.beginPath(); c.moveTo(475, 302); c.bezierCurveTo(350, 400, 320, 480, 300, 620); c.stroke();
    for (let x = 10; x < 250; x += 40) box(c, '#fdf0d5', x, 560, 10, 40);
    box(c, '#fdf0d5', 0, 570, 240, 8);
    sprinkle(c, 13, '#fff', 60, 470, 600, 4); sprinkle(c, 14, '#ef476f', 30, 470, 600, 4); sprinkle(c, 15, '#ffd60a', 30, 320, 600, 4);
  },
];

const artCache = [];
function pictureCanvas(index) {
  if (!artCache[index]) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = ART_SIZE;
    const c = cv.getContext('2d');
    PICTURES[index](c);
    artCache[index] = cv;
  }
  return artCache[index];
}

/* ---------------------------------------------------------
   Puzzle rules. tiles[cell] is the home cell of the tile
   lying there; the highest number is the gap.
   --------------------------------------------------------- */
const solvedTiles = (cols, rows) => Array.from({ length: cols * rows }, (_, i) => i);
const isSolved = (tiles) => tiles.every((v, i) => v === i);

/** Cells that may swap with the gap. */
function neighbours(cell, cols, rows) {
  const x = cell % cols;
  const y = Math.floor(cell / cols);
  const list = [];
  if (x > 0) list.push(cell - 1);
  if (x < cols - 1) list.push(cell + 1);
  if (y > 0) list.push(cell - cols);
  if (y < rows - 1) list.push(cell + cols);
  return list;
}

/** Mixes a solved board with random slides, never undoing the slide just made.
    Returns the board and the path of the gap (used to prove it can be solved). */
function scramble(cols, rows, mix, rng) {
  const tiles = solvedTiles(cols, rows);
  let gap = tiles.length - 1;
  let last = -1;
  const path = [gap];
  for (let i = 0; i < mix || isSolved(tiles); i++) {
    const options = neighbours(gap, cols, rows).filter((n) => n !== last);
    const next = options[Math.floor(rng() * options.length)];
    [tiles[gap], tiles[next]] = [tiles[next], tiles[gap]];
    last = gap;
    gap = next;
    path.push(gap);
  }
  return { tiles, path };
}

/** Slides every tile between `cell` and the gap one step. Returns how many moved. */
function slideLine(tiles, cols, cell) {
  const gap = tiles.indexOf(tiles.length - 1);
  if (cell === gap || cell < 0 || cell >= tiles.length) return 0;
  const sameRow = Math.floor(cell / cols) === Math.floor(gap / cols);
  if (!sameRow && cell % cols !== gap % cols) return 0;
  const step = (sameRow ? 1 : cols) * Math.sign(cell - gap);
  let moved = 0;
  for (let at = gap; at !== cell; at += step, moved++) [tiles[at], tiles[at + step]] = [tiles[at + step], tiles[at]];
  return moved;
}

function starsFor(moves, level, peeked) {
  if (moves <= level.three && !peeked) return 3;
  return moves <= level.two ? 2 : 1;
}

/* ---------------------------------------------------------
   Playing. S holds everything about the puzzle on the table.
   --------------------------------------------------------- */
let S = null;
let showNumbers = false;
const SLIDE_TIME = 0.11;

function setupLevel(level) {
  const art = level.free ? Math.floor(random() * PICTURES.length) : level.art;
  const mix = scramble(level.cols, level.rows, level.mix, level.free ? random : makeRandom(level.seed));
  const size = 560 / Math.max(level.cols, level.rows);
  S = {
    level, art, cols: level.cols, rows: level.rows, tiles: mix.tiles, path: mix.path,
    size, x: (W - size * level.cols) / 2, y: 30 + (560 - size * level.rows) / 2,
    moves: 0, time: 0, peek: false, peeked: false, anim: {}, hover: -1, solved: false,
  };
}

function slideCell(cell) {
  if (S.solved || S.peek) return false;
  const before = S.tiles.slice();
  const moved = slideLine(S.tiles, S.cols, cell);
  if (!moved) return false;
  S.moves += moved;
  S.anim = {};
  if (!reduceMotion) {
    S.tiles.forEach((tile, at) => {
      const from = before.indexOf(tile);
      if (from !== at && tile !== S.tiles.length - 1) S.anim[tile] = { from, t: 0 };
    });
  }
  sound.noise(0.07, 0.25, 900);
  sound.tone(220 + 14 * (S.tiles[cell] % 12), 0.06, 'triangle', 0.14);
  if (isSolved(S.tiles)) solve();
  return true;
}

function solve() {
  S.solved = true;
  const stars = starsFor(S.moves, S.level, S.peeked);
  const score = Math.max(100, S.cols * S.rows * 200 - S.moves * 5 - Math.floor(S.time) * 2);
  endLevel({ stars, score, title: 'Picture complete!', reason: `${S.moves} moves in ${formatTime(S.time)}` });
}

/** Moves the tile beside the gap in the arrow's direction. */
function slideDirection(dir) {
  const gap = S.tiles.indexOf(S.tiles.length - 1);
  const x = gap % S.cols;
  const y = Math.floor(gap / S.cols);
  if (dir === 'left' && x < S.cols - 1) return slideCell(gap + 1);
  if (dir === 'right' && x > 0) return slideCell(gap - 1);
  if (dir === 'up' && y < S.rows - 1) return slideCell(gap + S.cols);
  if (dir === 'down' && y > 0) return slideCell(gap - S.cols);
  return false;
}

function togglePeek() {
  S.peek = !S.peek;
  if (S.peek) S.peeked = true;
  sound.click();
}

function toggleNumbers() {
  showNumbers = !showNumbers;
  sound.click();
}

function updateGame(dt) {
  S.time += dt;
  for (const k in S.anim) if ((S.anim[k].t += dt) >= SLIDE_TIME) delete S.anim[k];
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'h') { togglePeek(); return true; }
  if (key === 'n') { toggleNumbers(); return true; }
  return false;
}

function onPress(action) {
  if (action !== 'fire') slideDirection(action);
}

const BUTTONS = [
  { x: 40, y: 632, w: 180, h: 58, label: () => (S.peek ? 'Back (H)' : 'Peek (H)'), run: togglePeek },
  { x: 420, y: 632, w: 180, h: 58, label: () => (showNumbers ? 'Hide numbers (N)' : 'Numbers (N)'), run: toggleNumbers },
];

let dragStart = null;

function cellAt(x, y) {
  const cx = Math.floor((x - S.x) / S.size);
  const cy = Math.floor((y - S.y) / S.size);
  return cx >= 0 && cy >= 0 && cx < S.cols && cy < S.rows ? cy * S.cols + cx : -1;
}

/** A tap slides the line up to the tile; a swipe slides the tile beside the gap. */
function onPointer(type, x, y) {
  S.hover = cellAt(x, y);
  if (type === 'down') {
    const b = BUTTONS.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (b) { b.run(); return; }
    dragStart = { x, y, used: slideCell(cellAt(x, y)) };
  } else if (type === 'up' && dragStart) {
    const dx = x - dragStart.x;
    const dy = y - dragStart.y;
    if (!dragStart.used && Math.hypot(dx, dy) > 30) {
      slideDirection(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    }
    dragStart = null;
  }
}

const hudValues = () => [['Moves', S.moves], ['3 ★', '≤ ' + S.level.three], ['Time', formatTime(S.time)]];

/* ---------------------------------------------------------
   Drawing: a gallery wall with a gilded frame
   --------------------------------------------------------- */
function drawGame(c) {
  box(c, '#17423f', 0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.045)';
  for (let x = 0; x < W; x += 36) c.fillRect(x, 0, 14, H);
  const bw = S.size * S.cols;
  const bh = S.size * S.rows;
  c.fillStyle = 'rgba(0,0,0,.35)';
  roundRect(c, S.x - 18, S.y - 12, bw + 36, bh + 36, 14); c.fill();
  const gold = c.createLinearGradient(S.x, S.y, S.x + bw, S.y + bh);
  gold.addColorStop(0, '#f7dc8b'); gold.addColorStop(0.5, '#b8862b'); gold.addColorStop(1, '#f1cf72');
  c.fillStyle = gold;
  roundRect(c, S.x - 18, S.y - 18, bw + 36, bh + 36, 14); c.fill();
  box(c, '#0c2523', S.x - 4, S.y - 4, bw + 8, bh + 8);

  const art = pictureCanvas(S.art);
  // The part of the square picture that matches the shape of the board
  const k = ART_SIZE / Math.max(S.cols, S.rows);
  const ox = (ART_SIZE - k * S.cols) / 2;
  const oy = (ART_SIZE - k * S.rows) / 2;
  const whole = S.peek || S.solved;
  if (whole) {
    c.drawImage(art, ox, oy, k * S.cols, k * S.rows, S.x, S.y, bw, bh);
  } else {
    const gapTile = S.tiles.length - 1;
    S.tiles.forEach((tile, at) => {
      if (tile === gapTile) return;
      let px = at % S.cols;
      let py = Math.floor(at / S.cols);
      const a = S.anim[tile];
      if (a) {
        const p = a.t / SLIDE_TIME;
        px = lerp(a.from % S.cols, px, p);
        py = lerp(Math.floor(a.from / S.cols), py, p);
      }
      const x = S.x + px * S.size;
      const y = S.y + py * S.size;
      c.drawImage(art, ox + (tile % S.cols) * k, oy + Math.floor(tile / S.cols) * k, k, k, x, y, S.size, S.size);
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(255,255,255,.55)';
      c.strokeRect(x + 1.5, y + 1.5, S.size - 3, S.size - 3);
      c.strokeStyle = 'rgba(0,0,0,.5)';
      c.strokeRect(x, y, S.size, S.size);
      if (S.hover === at && canSlide(at)) { c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x, y, S.size, S.size); }
      if (showNumbers) {
        c.fillStyle = 'rgba(12,37,35,.8)';
        circle(c, x + 18, y + 18, 14); c.fill();
        c.fillStyle = '#fff6d8';
        c.font = 'bold 15px ' + INFO.font;
        c.textAlign = 'center';
        c.fillText(tile + 1, x + 18, y + 23);
      }
    });
  }

  // Buttons and a small copy of the finished picture
  c.textAlign = 'center';
  for (const b of BUTTONS) {
    c.fillStyle = '#f3e2b8';
    roundRect(c, b.x, b.y, b.w, b.h, 29); c.fill();
    c.fillStyle = '#17423f';
    c.font = 'bold 19px ' + INFO.font;
    c.fillText(b.label(), b.x + b.w / 2, b.y + 36, b.w - 16);
  }
  const t = 100;
  const tw = (t * S.cols) / Math.max(S.cols, S.rows);
  const th = (t * S.rows) / Math.max(S.cols, S.rows);
  box(c, gold, 320 - tw / 2 - 4, 662 - th / 2 - 4, tw + 8, th + 8);
  c.drawImage(art, ox, oy, k * S.cols, k * S.rows, 320 - tw / 2, 662 - th / 2, tw, th);
}

function canSlide(cell) {
  const gap = S.tiles.indexOf(S.tiles.length - 1);
  return cell !== gap && (cell % S.cols === gap % S.cols || Math.floor(cell / S.cols) === Math.floor(gap / S.cols));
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
