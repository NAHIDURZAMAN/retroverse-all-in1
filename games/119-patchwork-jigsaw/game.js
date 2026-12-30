/* =========================================================
   119 · PATCHWORK JIGSAW: game.js
   Put shaped pieces back together to finish ten quilted
   pictures. Every picture and every piece is drawn by code.
   Plain JavaScript and canvas.

   Sections: levels → helpers and sound → pictures → piece
             shapes → playing → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 680;
const INFO = { id: 'patchwork-jigsaw', font: '"Gill Sans", "Trebuchet MS", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Levels: a picture, how it is cut, whether pieces arrive
   turned, and how strongly the finished picture shows
   through on the board (ghost).
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Red Barn', picture: 'barn', cols: 3, rows: 3, turn: false, ghost: 0.34, text: 'Drag each piece from the sewing tray to its place. It clicks in when it is right.' },
  { name: 'Balloon Morning', picture: 'balloon', cols: 4, rows: 3, turn: false, ghost: 0.28, text: 'Twelve pieces. Start with the corners: they have two straight sides.' },
  { name: 'Lighthouse Point', picture: 'lighthouse', cols: 4, rows: 4, turn: false, ghost: 0.18, text: 'The guide on the board is fainter now. Peek (H) if you lose your way.' },
  { name: 'The Sleepy Fox', picture: 'fox', cols: 5, rows: 4, turn: false, ghost: 0.14, text: 'Twenty pieces. The tray has more than one page: use the arrows.' },
  { name: 'Lily Pond', picture: 'pond', cols: 5, rows: 5, turn: false, ghost: 0.1, text: 'Twenty-five pieces of green water. Look closely at the patterns.' },
  { name: 'Night Village', picture: 'village', cols: 6, rows: 5, turn: false, ghost: 0.07, text: 'Thirty pieces and lit windows. Edges first helps a lot.' },
  { name: 'Sunflower Field', picture: 'sunflowers', cols: 6, rows: 5, turn: true, ghost: 0.08, text: 'New: pieces arrive turned. Tap the chosen piece again (or press E) to turn it.' },
  { name: 'Windy Hill', picture: 'kites', cols: 7, rows: 5, turn: true, ghost: 0, text: 'Thirty-five turned pieces and no guide on the board.' },
  { name: 'The Great Whale', picture: 'whale', cols: 7, rows: 6, turn: true, ghost: 0, text: 'Forty-two pieces of deep sea.' },
  { name: 'Voyage to the Moon', picture: 'rocket', cols: 8, rows: 6, turn: true, ghost: 0, text: 'Forty-eight pieces: the grandest quilt of all.' },
];
const EXTRA = null;
for (const l of LEVELS) {
  l.count = l.cols * l.rows;
  l.three = Math.round(l.count * 0.15) + 1;
  l.two = Math.round(l.count * 0.45) + 2;
}
const starRules = (l) => ['Finish the picture', `${l.two} slips or fewer (a peek counts as 2)`, `${l.three} slips or fewer`];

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
   Pictures: ten quilts painted by code. Every one starts with
   a patchwork of printed cloth (so that each piece looks a
   little different), then fabric shapes sewn on top.
   u is one hundredth of the picture's width.
   --------------------------------------------------------- */
function quiltPainter(c, w, h, rnd) {
  const u = w / 100;
  const choose = (list) => list[Math.floor(rnd() * list.length)];

  /** Printed, stitched squares between heights top and bottom (0…1). */
  function patches(top, bottom, colours, size = 12) {
    const s = size * u;
    c.save();
    c.beginPath(); c.rect(0, top * h, w, (bottom - top) * h); c.clip();
    for (let y = top * h; y < bottom * h; y += s) {
      for (let x = -rnd() * s * 0.6; x < w; x += s) {
        c.fillStyle = choose(colours);
        c.fillRect(x, y, s + 1, s + 1);
        print(x, y, s, Math.floor(rnd() * 5));
        c.strokeStyle = 'rgba(255,250,235,.55)';
        c.lineWidth = u * 0.3;
        c.setLineDash([u * 1.1, u * 0.9]);
        c.strokeRect(x + u * 0.8, y + u * 0.8, s - u * 1.6, s - u * 1.6);
        c.setLineDash([]);
      }
    }
    c.restore();
  }

  function print(x, y, s, kind) {
    c.fillStyle = c.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(40,20,30,.16)';
    c.lineWidth = s * 0.05;
    if (kind === 0) for (let i = 1; i < 4; i++) for (let j = 1; j < 4; j++) dot(x + i * s / 4, y + j * s / 4, s * 0.045);
    if (kind === 1) for (let i = 1; i < 6; i++) c.fillRect(x + i * s / 6, y, s * 0.05, s);
    if (kind === 2) for (let i = 1; i < 4; i++) { c.fillRect(x + i * s / 4, y, s * 0.08, s); c.fillRect(x, y + i * s / 4, s, s * 0.08); }
    if (kind === 3) for (let k = 0; k < 4; k++) {
      const px = x + s * (0.2 + rnd() * 0.6);
      const py = y + s * (0.2 + rnd() * 0.6);
      c.beginPath(); c.moveTo(px - s * 0.07, py - s * 0.07); c.lineTo(px + s * 0.07, py + s * 0.07);
      c.moveTo(px + s * 0.07, py - s * 0.07); c.lineTo(px - s * 0.07, py + s * 0.07); c.stroke();
    }
    if (kind === 4) for (let k = 1; k < 4; k++) { c.beginPath(); c.arc(x + s / 2, y + s / 2, k * s * 0.13, 0, Math.PI * 2); c.stroke(); }
  }

  function dot(x, y, r, colour) {
    if (colour) c.fillStyle = colour;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }

  /** Fills and stitches whatever path `draw` makes. */
  function sew(colour, draw, stitch = true) {
    c.beginPath(); draw(); c.closePath();
    c.fillStyle = colour; c.fill();
    c.strokeStyle = 'rgba(45,25,35,.55)'; c.lineWidth = u * 0.5; c.stroke();
    if (!stitch) return;
    c.strokeStyle = 'rgba(255,250,235,.8)';
    c.lineWidth = u * 0.3;
    c.setLineDash([u, u * 0.8]); c.stroke(); c.setLineDash([]);
  }
  const poly = (colour, points, stitch) => sew(colour, () => points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * w, y * h)), stitch);
  const oval = (colour, x, y, rx, ry, turn = 0, stitch = true) => sew(colour, () => c.ellipse(x * w, y * h, rx * u, ry * u, turn, 0, Math.PI * 2), stitch);
  const box = (colour, x, y, bw, bh) => poly(colour, [[x, y], [x + bw, y], [x + bw, y + bh], [x, y + bh]]);
  const line = (colour, width, points) => {
    c.strokeStyle = colour; c.lineWidth = width * u; c.lineCap = 'round';
    c.beginPath(); points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * w, y * h)); c.stroke();
  };
  const cloud = (x, y, s) => { for (const [dx, dy, r] of [[-1.1, 0.2, 0.8], [0, -0.3, 1.2], [1.2, 0.2, 0.9]]) dot(x * w + dx * s * u, y * h + dy * s * u, r * s * u, '#fdf6ea'); };
  const star = (x, y, r, colour) => sew(colour, () => {
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI / 5 - Math.PI / 2;
      const d = (k % 2 ? 0.45 : 1) * r * u;
      c[k ? 'lineTo' : 'moveTo'](x * w + Math.cos(a) * d, y * h + Math.sin(a) * d);
    }
  }, false);
  const tree = (x, y, s, colour) => {
    box('#7a4a32', x - 0.008 * s, y, 0.016 * s, 0.09 * s);
    oval(colour, x, y - 0.05 * s, 6 * s, 8 * s);
    oval('rgba(255,255,255,.2)', x - 0.02 * s, y - 0.08 * s, 2.4 * s, 3 * s, 0, false);
  };
  return { u, patches, sew, poly, oval, box, line, dot, cloud, star, tree, choose };
}

const PICTURES = {
  barn(q) {
    q.patches(0, 0.6, ['#8ecae6', '#a9d8ee', '#79b8dd', '#bfe3f0']);
    q.patches(0.6, 1, ['#8ab84a', '#a3c95a', '#739f3c', '#c4cf63']);
    q.oval('#ffd166', 0.84, 0.18, 8, 8);
    q.cloud(0.2, 0.2, 5); q.cloud(0.58, 0.11, 3.5);
    q.box('#c0392b', 0.22, 0.42, 0.42, 0.38);
    q.poly('#8e2a23', [[0.18, 0.43], [0.28, 0.24], [0.43, 0.16], [0.58, 0.24], [0.68, 0.43]]);
    q.box('#f3e3c3', 0.35, 0.55, 0.16, 0.25);
    q.line('#8e2a23', 1.2, [[0.35, 0.55], [0.51, 0.8]]); q.line('#8e2a23', 1.2, [[0.51, 0.55], [0.35, 0.8]]);
    q.box('#ffe9a8', 0.39, 0.3, 0.08, 0.09);
    q.box('#9aa5b1', 0.68, 0.34, 0.12, 0.46); q.oval('#6c7886', 0.74, 0.34, 6, 5);
    q.tree(0.09, 0.62, 1.3, '#3f7d4e'); q.tree(0.91, 0.66, 1.1, '#e07a3f');
    for (let x = 0.02; x < 1; x += 0.09) q.box('#fdf6ea', x, 0.84, 0.022, 0.12);
    q.line('#fdf6ea', 1.3, [[0, 0.88], [1, 0.88]]);
  },
  balloon(q) {
    q.patches(0, 0.72, ['#f7c6b0', '#f9dcb6', '#f2b5c4', '#d9c5e8', '#bcd9ee']);
    q.patches(0.72, 1, ['#6a9d77', '#80b386', '#4f8466']);
    q.poly('#9a86b8', [[0, 0.75], [0.22, 0.52], [0.45, 0.75]]);
    q.poly('#7d6da0', [[0.4, 0.76], [0.68, 0.48], [1, 0.76]]);
    const balloon = (x, y, s, a, b) => {
      q.line('#5b3a29', 0.4, [[x - 0.05 * s, y + 0.1 * s], [x - 0.02 * s, y + 0.27 * s]]);
      q.line('#5b3a29', 0.4, [[x + 0.05 * s, y + 0.1 * s], [x + 0.02 * s, y + 0.27 * s]]);
      q.oval(a, x, y, 14 * s, 16 * s);
      q.oval(b, x, y, 8 * s, 16 * s);
      q.oval('#ffd166', x, y, 3 * s, 16 * s);
      q.box('#a0673c', x - 0.035 * s, y + 0.26 * s, 0.07 * s, 0.08 * s);
    };
    balloon(0.34, 0.3, 1.15, '#d1495b', '#2e86ab');
    balloon(0.75, 0.2, 0.7, '#3c9d74', '#f18f01');
    balloon(0.62, 0.55, 0.45, '#7b4fa3', '#f4a7b9');
    q.cloud(0.1, 0.12, 4); q.cloud(0.9, 0.46, 3.5);
    for (let i = 0; i < 7; i++) q.tree(0.07 + i * 0.14, 0.83 + (i % 2) * 0.07, 0.7, i % 2 ? '#2f6b4f' : '#d98841');
  },
  lighthouse(q) {
    q.patches(0, 0.55, ['#31466b', '#425a85', '#6d6f9c', '#a97c97', '#e59a7e']);
    q.patches(0.55, 1, ['#1f6f8b', '#2a86a0', '#19596f', '#3c9ab0']);
    q.poly('rgba(255,236,160,.55)', [[0.66, 0.22], [0, 0.06], [0, 0.34]], false);
    q.poly('#4d4238', [[0.45, 1], [0.52, 0.72], [0.66, 0.62], [0.86, 0.66], [1, 0.58], [1, 1]]);
    q.poly('#fdf6ea', [[0.64, 0.66], [0.67, 0.26], [0.77, 0.26], [0.8, 0.66]]);
    q.poly('#d1495b', [[0.655, 0.46], [0.66, 0.38], [0.78, 0.38], [0.787, 0.46]]);
    q.poly('#d1495b', [[0.645, 0.6], [0.65, 0.53], [0.794, 0.53], [0.8, 0.6]]);
    q.box('#ffe27a', 0.67, 0.18, 0.1, 0.08);
    q.poly('#d1495b', [[0.65, 0.18], [0.72, 0.08], [0.79, 0.18]]);
    q.poly('#fdf6ea', [[0.26, 0.74], [0.27, 0.46], [0.4, 0.72]]);
    q.poly('#f18f01', [[0.26, 0.72], [0.25, 0.5], [0.15, 0.73]]);
    q.poly('#7a3b2e', [[0.12, 0.76], [0.43, 0.76], [0.37, 0.84], [0.17, 0.84]]);
    q.oval('#fff3c4', 0.18, 0.2, 5, 5);
    for (let i = 0; i < 14; i++) q.star(0.04 + (i * 0.137) % 0.6, 0.04 + (i * 0.073) % 0.34, 1.2, '#ffe9a8');
    for (let i = 0; i < 9; i++) q.line('#bfe6ee', 0.6, [[0.04 + (i * 0.23) % 0.5, 0.62 + (i % 5) * 0.085], [0.1 + (i * 0.23) % 0.5, 0.62 + (i % 5) * 0.085]]);
  },
  fox(q) {
    q.patches(0, 0.62, ['#2f5d50', '#3b7060', '#47806a', '#285043']);
    q.patches(0.62, 1, ['#dfe9f0', '#c9dbe8', '#eef3f5', '#b9cfe0']);
    for (const [x, y, s] of [[0.1, 0.5, 1.4], [0.27, 0.42, 1], [0.86, 0.5, 1.5], [0.7, 0.4, 0.9]]) {
      q.poly('#1d3b34', [[x - 0.09 * s, y + 0.18], [x, y - 0.16 * s], [x + 0.09 * s, y + 0.18]]);
      q.poly('#eef3f5', [[x - 0.03 * s, y - 0.05 * s], [x, y - 0.16 * s], [x + 0.03 * s, y - 0.05 * s]]);
    }
    q.oval('#fff3c4', 0.52, 0.14, 7, 7);
    q.oval('#e8772e', 0.52, 0.72, 25, 14);
    q.oval('#f19a4a', 0.68, 0.82, 17, 7, -0.25);
    q.oval('#fdf6ea', 0.8, 0.78, 6, 5, -0.4);
    q.poly('#e8772e', [[0.24, 0.62], [0.24, 0.4], [0.34, 0.54]]);
    q.poly('#e8772e', [[0.38, 0.54], [0.47, 0.41], [0.47, 0.64]]);
    q.oval('#e8772e', 0.355, 0.68, 13, 11);
    q.oval('#fdf6ea', 0.355, 0.75, 8, 5);
    q.line('#3a241c', 0.8, [[0.29, 0.66], [0.325, 0.68]]); q.line('#3a241c', 0.8, [[0.385, 0.68], [0.42, 0.66]]);
    q.oval('#3a241c', 0.355, 0.74, 2, 1.5, 0, false);
    for (let i = 0; i < 40; i++) q.dot(((i * 0.381) % 1) * q.u * 100, ((i * 0.229) % 0.6) * q.u * 100, q.u * 0.6, '#ffffff');
    q.star(0.12, 0.12, 3.5, '#ffd166'); q.star(0.83, 0.18, 2.6, '#ffd166');
  },
  pond(q) {
    q.patches(0, 1, ['#3c8c8c', '#4aa39a', '#2f7478', '#5ab3a5', '#35808a'], 11);
    const leaf = (x, y, r, a) => {
      q.oval('rgba(0,0,0,.2)', x + 0.012, y + 0.018, r, r * 0.72, 0, false);
      q.oval('#6fae55', x, y, r, r * 0.72);
      q.line('#3f7a36', 0.8, [[x, y], [x + Math.cos(a) * r * 0.009, y + Math.sin(a) * r * 0.008]]);
    };
    [[0.16, 0.18, 11, 1], [0.8, 0.14, 8, 3], [0.62, 0.42, 13, 5], [0.12, 0.6, 8, 0], [0.34, 0.84, 12, 2.4], [0.86, 0.8, 11, 4]].forEach(([x, y, r, a]) => leaf(x, y, r, a));
    const lily = (x, y, s, colour) => {
      for (let k = 0; k < 8; k++) q.oval(colour, x + Math.cos(k * Math.PI / 4) * 0.035 * s, y + Math.sin(k * Math.PI / 4) * 0.035 * s, 4 * s, 1.8 * s, k * Math.PI / 4, false);
      q.oval('#ffd166', x, y, 2.4 * s, 2.4 * s);
    };
    lily(0.62, 0.4, 1.3, '#f6b8cf'); lily(0.16, 0.17, 1, '#fdf6ea'); lily(0.34, 0.83, 1.1, '#f08fb0');
    const koi = (x, y, a, colour, spot) => {
      const dx = Math.cos(a) * 0.09;
      const dy = Math.sin(a) * 0.09;
      q.poly(colour, [[x - dx, y - dy], [x - dx * 1.7 + dy * 0.6, y - dy * 1.7 - dx * 0.6], [x - dx * 1.7 - dy * 0.6, y - dy * 1.7 + dx * 0.6]]);
      q.oval(colour, x, y, 10, 4.5, a);
      q.oval(spot, x - dx * 0.2, y - dy * 0.2, 4, 3, a, false);
      q.oval('#222', x + dx * 0.7, y + dy * 0.7, 0.9, 0.9, 0, false);
    };
    koi(0.36, 0.36, 0.5, '#f4743b', '#fdf6ea'); koi(0.68, 0.68, 3.4, '#fdf6ea', '#e0463c'); koi(0.2, 0.44, -1.2, '#f2b134', '#3a2a2a');
  },
  village(q) {
    q.patches(0, 0.68, ['#1f2550', '#2b3166', '#232a5c', '#3a3a75', '#191e42']);
    q.patches(0.68, 1, ['#3d5c4a', '#4b6e55', '#2f4a3d']);
    q.oval('#fff3c4', 0.82, 0.16, 8, 8); q.oval('#2b3166', 0.86, 0.13, 6.5, 6.5, 0, false);
    for (let i = 0; i < 24; i++) q.star(0.03 + (i * 0.2917) % 0.95, 0.03 + (i * 0.1373) % 0.34, 0.8 + (i % 3) * 0.5, '#ffe9a8');
    const house = (x, y, bw, bh, wall, roof) => {
      q.box(wall, x, y, bw, bh);
      q.poly(roof, [[x - 0.02, y], [x + bw / 2, y - 0.14], [x + bw + 0.02, y]]);
      for (let i = 0; i < 2; i++) q.box('#ffd166', x + bw * (0.14 + i * 0.48), y + bh * 0.18, bw * 0.24, bh * 0.22);
      q.box('#6b3f2a', x + bw * 0.38, y + bh * 0.6, bw * 0.24, bh * 0.4);
    };
    house(0.03, 0.56, 0.17, 0.28, '#d1495b', '#5b3a4e');
    house(0.23, 0.47, 0.16, 0.37, '#e9c46a', '#8a4b3a');
    q.box('#d9d4c7', 0.45, 0.34, 0.12, 0.5);
    q.poly('#3d6b73', [[0.43, 0.34], [0.51, 0.1], [0.59, 0.34]]);
    q.oval('#fdf6ea', 0.51, 0.44, 4, 4); q.line('#333', 0.5, [[0.51, 0.44], [0.51, 0.4]]); q.line('#333', 0.5, [[0.51, 0.44], [0.53, 0.45]]);
    house(0.62, 0.52, 0.19, 0.32, '#4f9d8f', '#7a3b2e');
    house(0.83, 0.62, 0.14, 0.22, '#f18f6a', '#394a6d');
    q.poly('#8b7f70', [[0.44, 1], [0.49, 0.84], [0.55, 0.84], [0.68, 1]]);
    q.tree(0.15, 0.9, 0.9, '#23402f'); q.tree(0.83, 0.91, 1, '#2d5139'); q.tree(0.34, 0.93, 0.6, '#3c6b48');
  },
  sunflowers(q) {
    q.patches(0, 0.42, ['#9fd3e8', '#b9e0ee', '#88c5e0', '#d5ecf2']);
    q.patches(0.42, 1, ['#6d9b3f', '#86b24b', '#5b8636', '#9cbe52', '#bfa84a']);
    q.cloud(0.18, 0.14, 5); q.cloud(0.72, 0.2, 4);
    q.poly('#b5651d', [[0.6, 0.42], [0.66, 0.3], [0.72, 0.42]]);
    q.box('#f3e3c3', 0.61, 0.42, 0.1, 0.1);
    const flower = (x, y, s, petal) => {
      q.line('#3f6b2a', 1.6 * s, [[x, y], [x + 0.015, y + 0.26 * s]]);
      q.oval('#4f8a34', x - 0.04 * s, y + 0.18 * s, 5 * s, 2 * s, 0.6);
      for (let k = 0; k < 12; k++) {
        const a = k * Math.PI / 6;
        q.oval(petal, x + Math.cos(a) * 0.065 * s, y + Math.sin(a) * 0.078 * s, 4 * s, 1.8 * s, a, false);
      }
      q.oval('#6b3f1f', x, y, 4.6 * s, 4.6 * s);
      for (let k = 0; k < 6; k++) q.oval('#a0673c', x + Math.cos(k) * 0.02 * s, y + Math.sin(k) * 0.024 * s, 0.7 * s, 0.7 * s, 0, false);
    };
    flower(0.14, 0.52, 1.3, '#ffc93c'); flower(0.4, 0.4, 0.9, '#ffb627'); flower(0.55, 0.64, 1.45, '#ffd23f');
    flower(0.86, 0.56, 1.2, '#ff9f1c'); flower(0.32, 0.76, 0.8, '#ffe066'); flower(0.75, 0.82, 0.75, '#ffc93c');
    q.oval('#f2b134', 0.4, 0.17, 3.4, 2.6); q.line('#333', 0.8, [[0.39, 0.14], [0.39, 0.2]]); q.line('#333', 0.8, [[0.41, 0.14], [0.41, 0.2]]);
    q.oval('#e8f4fa', 0.385, 0.12, 2.4, 1.6, -0.6); q.oval('#e8f4fa', 0.425, 0.12, 2.4, 1.6, 0.6);
    q.oval('#ffd166', 0.9, 0.1, 6, 6);
  },
  kites(q) {
    q.patches(0, 0.66, ['#7fc4e8', '#96d0ee', '#6bb4df', '#c6e6f4', '#a9d9ef']);
    q.patches(0.66, 1, ['#7fae47', '#97c255', '#689439', '#b4c95f']);
    q.poly('#5d9647', [[0, 1], [0, 0.82], [0.2, 0.7], [0.45, 0.76], [0.66, 0.68], [1, 0.8], [1, 1]]);
    const kite = (x, y, s, a, b) => {
      q.line('#4a3b32', 0.3, [[x, y + 0.14 * s], [0.3 + x * 0.3, 0.8]]);
      q.poly(a, [[x, y - 0.14 * s], [x + 0.08 * s, y], [x, y + 0.14 * s], [x - 0.08 * s, y]]);
      q.poly(b, [[x, y - 0.14 * s], [x + 0.08 * s, y], [x, y]]);
      q.poly(b, [[x, y], [x, y + 0.14 * s], [x - 0.08 * s, y]]);
      for (let k = 1; k <= 3; k++) q.poly(k % 2 ? b : a, [[x + 0.028 * k, y + 0.14 * s + 0.035 * k - 0.02], [x + 0.028 * k + 0.02, y + 0.14 * s + 0.035 * k + 0.012], [x + 0.028 * k - 0.02, y + 0.14 * s + 0.035 * k + 0.012]]);
    };
    kite(0.2, 0.24, 1.3, '#d1495b', '#ffd166'); kite(0.52, 0.18, 0.9, '#2e86ab', '#fdf6ea');
    kite(0.8, 0.34, 1.2, '#7b4fa3', '#3cbf8f'); kite(0.58, 0.46, 0.65, '#f18f01', '#3a506b');
    q.cloud(0.38, 0.1, 3.5); q.cloud(0.9, 0.12, 4); q.cloud(0.08, 0.5, 3);
    const child = (x, shirt) => {
      q.line('#3a2a2a', 1.1, [[x - 0.015, 0.93], [x, 0.87], [x + 0.015, 0.93]]);
      q.poly(shirt, [[x - 0.025, 0.89], [x, 0.8], [x + 0.025, 0.89]]);
      q.oval('#f0b890', x, 0.785, 2.4, 2.4);
    };
    child(0.36, '#d1495b'); child(0.46, '#2e86ab'); child(0.54, '#f2b134');
    q.tree(0.9, 0.76, 1.4, '#3f7d4e'); q.tree(0.08, 0.78, 1, '#e07a3f');
    for (let i = 0; i < 18; i++) q.star(0.05 + (i * 0.317) % 0.9, 0.9 + (i % 4) * 0.025, 1.1, i % 2 ? '#fdf6ea' : '#f6b8cf');
  },
  whale(q) {
    q.patches(0, 0.2, ['#f4c7a1', '#f7d9b0', '#e9b3ac']);
    q.patches(0.2, 0.55, ['#2a86a0', '#3798ad', '#22748f', '#45a8b5']);
    q.patches(0.55, 1, ['#1b4e73', '#163f62', '#235c80', '#12344f']);
    q.oval('#ffd166', 0.14, 0.13, 7, 7);
    q.poly('#7a3b2e', [[0.72, 0.17], [0.92, 0.17], [0.88, 0.23], [0.76, 0.23]]);
    q.poly('#fdf6ea', [[0.82, 0.16], [0.82, 0.02], [0.92, 0.15]]);
    q.line('#bfe6ee', 0.8, [[0.36, 0.3], [0.34, 0.14], [0.28, 0.1]]); q.line('#bfe6ee', 0.8, [[0.34, 0.14], [0.4, 0.08]]);
    q.poly('#4a6fa5', [[0.66, 0.52], [0.84, 0.38], [0.82, 0.28], [0.9, 0.36], [0.98, 0.3], [0.94, 0.44], [0.76, 0.66]]);
    q.oval('#5b84bd', 0.44, 0.52, 30, 18, 0.08);
    q.oval('#cfe0ef', 0.4, 0.6, 22, 8, 0.1);
    for (let i = 0; i < 6; i++) q.line('#8aa9cc', 0.5, [[0.24 + i * 0.05, 0.61], [0.27 + i * 0.05, 0.68]]);
    q.oval('#fdf6ea', 0.24, 0.48, 2.6, 2.6); q.oval('#1b2a3f', 0.237, 0.482, 1.3, 1.3, 0, false);
    q.line('#1b2a3f', 0.6, [[0.15, 0.55], [0.23, 0.58], [0.3, 0.57]]);
    q.oval('#4a6fa5', 0.48, 0.66, 9, 3.6, 0.7);
    const fish = (x, y, s, colour) => {
      q.poly(colour, [[x + 0.02 * s, y], [x + 0.06 * s, y - 0.035 * s], [x + 0.06 * s, y + 0.035 * s]]);
      q.oval(colour, x, y, 3.6 * s, 2.2 * s);
      q.oval('#222', x - 0.018 * s, y - 0.005, 0.5 * s, 0.5 * s, 0, false);
    };
    [[0.1, 0.34, 1, '#f2b134'], [0.16, 0.78, 1.5, '#f4743b'], [0.27, 0.82, 1, '#f4743b'], [0.62, 0.8, 1.2, '#3cbf8f'], [0.72, 0.86, 0.9, '#3cbf8f'], [0.9, 0.7, 1.4, '#e86a92']].forEach((f) => fish(...f));
    for (let i = 0; i < 8; i++) q.line(i % 2 ? '#3f9d6e' : '#2f7d5a', 1.8, [[0.05 + i * 0.13, 1], [0.07 + i * 0.13, 0.94], [0.04 + i * 0.13, 0.89]]);
    q.star(0.45, 0.93, 4, '#f18f01'); q.star(0.83, 0.95, 3, '#d1495b');
    for (let i = 0; i < 14; i++) q.oval('rgba(220,245,255,.45)', 0.05 + (i * 0.173) % 0.9, 0.28 + (i * 0.117) % 0.6, 0.8 + (i % 3) * 0.5, 0.8 + (i % 3) * 0.5, 0, false);
  },
  rocket(q) {
    q.patches(0, 1, ['#171434', '#221d4a', '#2d2259', '#1b2450', '#35285f'], 11);
    for (let i = 0; i < 40; i++) q.star(0.02 + (i * 0.2731) % 0.97, 0.02 + (i * 0.1887) % 0.96, 0.6 + (i % 4) * 0.45, i % 5 ? '#ffe9a8' : '#9fe0ff');
    q.oval('#e9e4d4', 0.8, 0.22, 15, 15);
    for (const [x, y, r] of [[0.76, 0.17, 3.5], [0.85, 0.25, 2.5], [0.78, 0.31, 1.8], [0.87, 0.14, 1.5]]) q.oval('#c7c0ae', x, y, r, r);
    q.oval('#e07a5f', 0.17, 0.22, 9, 9);
    q.line('#f2cc8f', 1.6, [[0.04, 0.27], [0.3, 0.17]]);
    q.oval('#3d8fb5', 0.14, 1.02, 26, 22);
    q.oval('#6fae55', 0.08, 0.92, 9, 5, 0.5); q.oval('#6fae55', 0.23, 0.96, 6, 4, -0.4);
    q.poly('#ff9f1c', [[0.34, 0.74], [0.24, 0.92], [0.4, 0.82]]);
    q.poly('#ffd166', [[0.36, 0.73], [0.31, 0.84], [0.4, 0.78]]);
    q.poly('#d1495b', [[0.33, 0.62], [0.33, 0.77], [0.4, 0.71]]);
    q.poly('#d1495b', [[0.47, 0.76], [0.54, 0.78], [0.49, 0.66]]);
    q.poly('#fdf6ea', [[0.35, 0.74], [0.38, 0.55], [0.5, 0.4], [0.61, 0.34], [0.59, 0.47], [0.52, 0.64], [0.42, 0.79]]);
    q.poly('#d1495b', [[0.52, 0.39], [0.61, 0.34], [0.59, 0.44]]);
    q.oval('#2e86ab', 0.49, 0.53, 4.6, 4.6); q.oval('#bfe6ee', 0.49, 0.53, 2.8, 2.8);
    q.oval('#3cbf8f', 0.78, 0.74, 7, 5); q.oval('#3cbf8f', 0.78, 0.83, 4.5, 6);
    q.oval('#fdf6ea', 0.755, 0.73, 1.8, 1.8); q.oval('#fdf6ea', 0.805, 0.73, 1.8, 1.8);
    q.oval('#222', 0.755, 0.732, 0.8, 0.8, 0, false); q.oval('#222', 0.805, 0.732, 0.8, 0.8, 0, false);
    q.line('#3cbf8f', 0.8, [[0.76, 0.68], [0.74, 0.62]]); q.line('#3cbf8f', 0.8, [[0.8, 0.68], [0.82, 0.62]]);
    q.oval('#ffd166', 0.74, 0.615, 1.2, 1.2); q.oval('#ffd166', 0.82, 0.615, 1.2, 1.2);
    q.oval('#9a9fb5', 0.78, 0.91, 14, 4);
  },
};

function paintPicture(name, w, h, seed) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  PICTURES[name](quiltPainter(c, w, h, makeRandom(seed)));
  return cv;
}

/* ---------------------------------------------------------
   Piece shapes. Each cut between two pieces is made once, so
   a tab on one side is exactly the hole on the other.
   An edge is a list of Bézier points in cell units.
   --------------------------------------------------------- */
const MARGIN = 0.27;       // room round a cell for the tabs

/** sign: which way the tab points (0 = straight border). */
function makeEdge(sign, shift) {
  if (!sign) return [[0, 0], [1 / 3, 0], [2 / 3, 0], [1, 0]];
  const pts = [[0, 0], [0.22, 0], [0.46, -0.02], [0.4, 0.08], [0.28, 0.26], [0.72, 0.26], [0.6, 0.08], [0.54, -0.02], [0.78, 0], [1, 0]];
  return pts.map(([u, v], i) => [i === 0 || i === pts.length - 1 ? u : u + shift, v * sign]);
}

function cutShapes(cols, rows, rnd) {
  const edge = (border) => (border ? makeEdge(0, 0) : makeEdge(rnd() < 0.5 ? 1 : -1, (rnd() - 0.5) * 0.12));
  const across = [];     // across[r][c]: the cut above cell (r, c), left to right
  const down = [];       // down[r][c]: the cut left of cell (r, c), top to bottom
  for (let r = 0; r <= rows; r++) across.push(Array.from({ length: cols }, () => edge(r === 0 || r === rows)));
  for (let r = 0; r < rows; r++) down.push(Array.from({ length: cols + 1 }, (_, c) => edge(c === 0 || c === cols)));
  return { across, down };
}

/** The four sides of one piece, clockwise, as points in cell units from its top-left corner. */
function pieceOutline(cuts, c, r) {
  const top = cuts.across[r][c].map(([u, v]) => [u, v]);
  const right = cuts.down[r][c + 1].map(([u, v]) => [1 + v, u]);
  const bottom = cuts.across[r + 1][c].map(([u, v]) => [u, 1 + v]).reverse();
  const left = cuts.down[r][c].map(([u, v]) => [v, u]).reverse();
  return [top, right, bottom, left];
}

function tracePiece(c, sides, size) {
  c.beginPath();
  c.moveTo(sides[0][0][0] * size, sides[0][0][1] * size);
  for (const side of sides) {
    for (let i = 1; i < side.length; i += 3) {
      c.bezierCurveTo(side[i][0] * size, side[i][1] * size, side[i + 1][0] * size, side[i + 1][1] * size, side[i + 2][0] * size, side[i + 2][1] * size);
    }
  }
  c.closePath();
}

/** Cuts one piece out of the picture, with a little bevel round it. */
function pieceImage(picture, sides, c, r, size, res) {
  const span = Math.ceil(size * (1 + MARGIN * 2) * res);
  const cv = document.createElement('canvas');
  cv.width = cv.height = span;
  const g = cv.getContext('2d');
  g.scale(res, res);
  g.translate(size * MARGIN, size * MARGIN);
  g.save();
  tracePiece(g, sides, size);
  g.clip();
  g.drawImage(picture, -c * size, -r * size, picture.width / res, picture.height / res);
  tracePiece(g, sides, size);
  g.lineWidth = 4;
  g.translate(1, 1);
  g.strokeStyle = 'rgba(255,255,255,.6)';
  g.stroke();
  tracePiece(g, sides, size);
  g.translate(-2, -2);
  g.strokeStyle = 'rgba(30,15,20,.45)';
  g.stroke();
  g.restore();
  tracePiece(g, sides, size);
  g.lineWidth = 0.8;
  g.strokeStyle = 'rgba(30,15,20,.7)';
  g.stroke();
  return cv;
}

/* ---------------------------------------------------------
   Playing. S holds everything about the quilt being made.
   --------------------------------------------------------- */
let S = null;
const PER_ROW = 7;
const PER_PAGE = PER_ROW * 2;
const TRAY = { x: 54, y: 448, w: 76, h: 78 };
const PREV = { x: 8, y: 488, w: 40, h: 76 };
const NEXT = { x: 592, y: 488, w: 40, h: 76 };
const PEEK = { x: 12, y: 616, w: 128, h: 52 };
const TURN = { x: 500, y: 616, w: 128, h: 52 };
const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

function setupLevel(level) {
  const n = LEVELS.indexOf(level);
  const rnd = makeRandom(1190 + n * 77);
  const size = Math.floor(Math.min(600 / level.cols, 420 / level.rows));
  const res = 2;
  const picture = paintPicture(level.picture, level.cols * size * res, level.rows * size * res, 500 + n);
  const cuts = cutShapes(level.cols, level.rows, rnd);
  const pieces = [];
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      const sides = pieceOutline(cuts, c, r);
      pieces.push({ c, r, turn: level.turn ? Math.floor(random() * 4) : 0, placed: false, flash: 0, image: pieceImage(picture, sides, c, r, size, res) });
    }
  }
  const tray = pieces.map((_, i) => i);
  for (let i = tray.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [tray[i], tray[j]] = [tray[j], tray[i]];
  }
  S = {
    level, size, picture, pieces, tray, x: (W - size * level.cols) / 2, y: 14 + (420 - size * level.rows) / 2,
    page: 0, chosen: -1, drag: null, keyboard: false, zone: 'tray', trayAt: 0, cursor: 0,
    misses: 0, peeks: 0, peek: 0, time: 0, done: false, message: 'Drag a piece onto the quilt',
  };
}

const slips = () => S.misses + S.peeks * 2;
const pageCount = () => Math.max(1, Math.ceil(S.tray.length / PER_PAGE));

function starsFor(count, level) {
  if (count <= level.three) return 3;
  return count <= level.two ? 2 : 1;
}

function slotPosition(k) {
  return { x: TRAY.x + (k % PER_ROW + 0.5) * TRAY.w, y: TRAY.y + (Math.floor(k / PER_ROW) + 0.5) * TRAY.h };
}

const homePosition = (p) => ({ x: S.x + (p.c + 0.5) * S.size, y: S.y + (p.r + 0.5) * S.size });

/** Which piece lies in the tray under this point, or -1. */
function trayHit(x, y) {
  const col = Math.floor((x - TRAY.x) / TRAY.w);
  const row = Math.floor((y - TRAY.y) / TRAY.h);
  if (col < 0 || col >= PER_ROW || row < 0 || row > 1) return -1;
  const id = S.tray[S.page * PER_PAGE + row * PER_ROW + col];
  return id === undefined ? -1 : id;
}

function turnPiece(id, steps = 1) {
  if (S.done || id < 0 || !S.level.turn) return false;
  S.pieces[id].turn = (S.pieces[id].turn + steps + 4) % 4;
  S.message = 'Turned';
  sound.tone(700, 0.05, 'triangle', 0.14);
  return true;
}

function turnPage(step) {
  S.page = (S.page + step + pageCount()) % pageCount();
  S.trayAt = S.page * PER_PAGE;
  sound.noise(0.08, 0.12, 2500);
}

function peek() {
  if (S.done || S.peek > 0) return;
  S.peek = 2.5;
  S.peeks++;
  S.message = 'A quick peek';
  sound.tone(880, 0.25, 'sine', 0.15, 1320);
}

/** Puts a piece down on the board square under (x, y). True if it belongs there. */
function place(id, x, y) {
  const p = S.pieces[id];
  if (S.done || !p || p.placed) return false;
  const c = Math.floor((x - S.x) / S.size);
  const r = Math.floor((y - S.y) / S.size);
  if (c < 0 || r < 0 || c >= S.level.cols || r >= S.level.rows) return false;
  if (c !== p.c || r !== p.r || p.turn !== 0) {
    S.misses++;
    S.message = c === p.c && r === p.r ? 'Right spot! Turn the piece' : 'That one does not fit there';
    sound.tone(180, 0.18, 'sawtooth', 0.1, 120);
    return false;
  }
  p.placed = true;
  p.flash = 0.6;
  const at = S.tray.indexOf(id);
  S.tray.splice(at, 1);
  S.page = Math.min(S.page, pageCount() - 1);
  S.trayAt = clamp(at, 0, Math.max(0, S.tray.length - 1));
  S.chosen = -1;
  S.zone = 'tray';
  S.message = 'Stitched in!';
  const home = homePosition(p);
  burst(home.x, home.y, '#fff3c4', 14);
  sound.tone(523, 0.1, 'triangle', 0.2);
  sound.tone(784, 0.14, 'triangle', 0.2, 0, 0.07);
  if (!S.tray.length) solve();
  return true;
}

function solve() {
  S.done = true;
  S.message = 'The quilt is finished!';
  const count = S.level.count;
  endLevel({
    stars: starsFor(slips(), S.level),
    score: Math.max(100, count * 200 - S.misses * 50 - S.peeks * 150 + Math.max(0, count * 20 - Math.floor(S.time)) * 5),
    title: 'Picture finished!', reason: `${count} pieces, ${slips()} slips, ${formatTime(S.time)}`,
  });
}

function updateGame(dt) {
  S.time += dt;
  S.peek = Math.max(0, S.peek - dt);
  for (const p of S.pieces) p.flash = Math.max(0, p.flash - dt);
}

/** Pausing lets go of a piece that is being dragged. */
function onPause() {
  if (S) S.drag = null;
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'e') { S.keyboard = true; turnPiece(activePiece()); return true; }
  if (key === 'q') { S.keyboard = true; turnPiece(activePiece(), -1); return true; }
  if (key === 'h') { peek(); return true; }
  if (key === 'n' || key === 'PageDown') { turnPage(1); return true; }
  if (key === 'b' || key === 'PageUp') { turnPage(-1); return true; }
  if (key === 'x' || key === 'Backspace') { S.zone = 'tray'; S.chosen = -1; S.message = 'Put back'; return true; }
  return false;
}

/** The piece that keys act on. */
function activePiece() {
  if (S.chosen >= 0) return S.chosen;
  return S.tray.length ? S.tray[S.trayAt] : -1;
}

function onPress(action) {
  if (S.done) return;
  S.keyboard = true;
  if (S.zone === 'tray') {
    if (action === 'fire') {
      S.chosen = S.tray[S.trayAt];
      S.zone = 'board';
      S.message = 'Move it with the arrows, then press Enter';
      sound.click();
      return;
    }
    const step = { left: -1, right: 1, up: -PER_ROW, down: PER_ROW }[action];
    S.trayAt = (S.trayAt + step + S.tray.length * PER_ROW) % S.tray.length;
    S.page = Math.floor(S.trayAt / PER_PAGE);
    S.chosen = -1;
    return;
  }
  const { cols, rows } = S.level;
  let x = S.cursor % cols;
  let y = Math.floor(S.cursor / cols);
  if (action === 'fire') { place(S.chosen, S.x + (x + 0.5) * S.size, S.y + (y + 0.5) * S.size); return; }
  if (action === 'left') x = (x + cols - 1) % cols;
  if (action === 'right') x = (x + 1) % cols;
  if (action === 'up') y = (y + rows - 1) % rows;
  if (action === 'down') y = (y + 1) % rows;
  S.cursor = y * cols + x;
}

function onPointer(type, x, y, kind) {
  if (S.done) return;
  if (type === 'down') {
    S.keyboard = false;
    S.zone = 'tray';
    if (inside(PREV, x, y)) { turnPage(-1); return; }
    if (inside(NEXT, x, y)) { turnPage(1); return; }
    if (inside(PEEK, x, y)) { peek(); return; }
    if (inside(TURN, x, y)) {
      if (!turnPiece(S.chosen)) S.message = S.level.turn ? 'Choose a piece first' : 'These pieces are already the right way up';
      return;
    }
    const id = trayHit(x, y);
    if (id >= 0) {
      // a finger would hide the piece, so it is held a little above it
      S.drag = { id, sx: x, sy: y, x, y, lift: kind === 'touch' ? 50 : 0, moved: false, again: S.chosen === id };
      S.chosen = id;
      S.trayAt = S.tray.indexOf(id);
      sound.click();
    } else if (S.chosen >= 0) {
      place(S.chosen, x, y);      // tap a piece, then tap its place
    }
    return;
  }
  const d = S.drag;
  if (!d) return;
  d.x = x;
  d.y = y;
  if (Math.hypot(x - d.sx, y - d.sy) > 12) d.moved = true;
  if (type === 'up') {
    S.drag = null;
    if (d.moved) place(d.id, x, y - d.lift);
    else if (d.again) turnPiece(d.id);
    else S.message = S.level.turn ? 'Tap it again to turn it, or tap the quilt' : 'Now tap where it goes';
  }
}

// The right mouse button turns a piece in the tray
document.getElementById('game').addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (game.state !== 'playing') return;
  const box = e.target.getBoundingClientRect();
  const id = trayHit((e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H);
  S.drag = null;
  turnPiece(id);
});

const hudValues = () => [['Placed', `${S.level.count - S.tray.length}/${S.level.count}`], ['Slips', slips()], ['Time', formatTime(S.time)]];

/* ---------------------------------------------------------
   Drawing: a sewing table with linen and a wooden frame
   --------------------------------------------------------- */
function drawPiece(c, p, x, y, scale, shadow) {
  const span = S.size * (1 + MARGIN * 2) * scale;
  c.save();
  c.translate(x, y);
  c.rotate(p.turn * Math.PI / 2);
  if (shadow) { c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 10; c.shadowOffsetY = 5; }
  c.drawImage(p.image, -span / 2, -span / 2, span, span);
  c.restore();
}

function drawButton(c, b, label, on) {
  c.globalAlpha = on ? 1 : 0.4;
  c.fillStyle = '#c4496a';
  roundRect(c, b.x, b.y, b.w, b.h, 14); c.fill();
  c.fillStyle = '#fff7ec';
  c.font = 'bold 20px ' + INFO.font;
  c.textAlign = 'center';
  c.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 7);
  c.globalAlpha = 1;
}

function drawGame(c, time) {
  c.fillStyle = '#d9c3a5';
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.16)';
  for (let i = 0; i < W; i += 8) c.fillRect(i, 0, 3, H);
  for (let i = 0; i < H; i += 8) c.fillRect(0, i, W, 3);

  const { size: s, level } = S;
  const w = level.cols * s;
  const h = level.rows * s;
  c.fillStyle = '#7b4b35';
  roundRect(c, S.x - 11, S.y - 11, w + 22, h + 22, 8); c.fill();
  c.fillStyle = '#f6ecdc';
  c.fillRect(S.x, S.y, w, h);
  const ghost = S.peek > 0 || S.done ? 0.95 : level.ghost;
  if (ghost) {
    c.globalAlpha = ghost;
    c.drawImage(S.picture, S.x, S.y, w, h);
    c.globalAlpha = 1;
  }
  c.strokeStyle = 'rgba(123,75,53,.22)';
  c.lineWidth = 1;
  c.setLineDash([4, 5]);
  c.beginPath();
  for (let i = 1; i < level.cols; i++) { c.moveTo(S.x + i * s, S.y); c.lineTo(S.x + i * s, S.y + h); }
  for (let i = 1; i < level.rows; i++) { c.moveTo(S.x, S.y + i * s); c.lineTo(S.x + w, S.y + i * s); }
  c.stroke();
  c.setLineDash([]);
  for (const p of S.pieces) {
    if (!p.placed) continue;
    const home = homePosition(p);
    drawPiece(c, p, home.x, home.y, 1);
    if (p.flash > 0 && !reduceMotion) {
      c.strokeStyle = `rgba(255,240,170,${p.flash / 0.6})`;
      c.lineWidth = 5;
      c.strokeRect(home.x - s / 2, home.y - s / 2, s, s);
    }
  }

  // The sewing tray
  c.fillStyle = '#9c6b4c';
  roundRect(c, TRAY.x - 6, TRAY.y - 6, TRAY.w * PER_ROW + 12, TRAY.h * 2 + 8, 12); c.fill();
  const small = Math.min(1, 72 / (s * 1.45));
  for (let k = 0; k < PER_PAGE; k++) {
    const q = slotPosition(k);
    const index = S.page * PER_PAGE + k;
    const id = S.tray[index];
    c.fillStyle = id !== undefined && id === S.chosen ? '#ffe9a8' : '#b98a68';
    roundRect(c, q.x - TRAY.w / 2 + 2, q.y - TRAY.h / 2 + 2, TRAY.w - 4, TRAY.h - 4, 8); c.fill();
    if (id === undefined) continue;
    if (!(S.drag && S.drag.moved && S.drag.id === id)) drawPiece(c, S.pieces[id], q.x, q.y, small);
    if (S.keyboard && S.zone === 'tray' && index === S.trayAt) {
      c.strokeStyle = '#3a1f2b';
      c.lineWidth = 3;
      c.strokeRect(q.x - TRAY.w / 2 + 3, q.y - TRAY.h / 2 + 3, TRAY.w - 6, TRAY.h - 6);
    }
  }
  drawButton(c, PREV, '◀', pageCount() > 1);
  drawButton(c, NEXT, '▶', pageCount() > 1);
  drawButton(c, PEEK, '👁 Peek', S.peek <= 0);
  drawButton(c, TURN, '⟳ Turn', level.turn && S.chosen >= 0);
  c.fillStyle = '#4a2a1f';
  c.textAlign = 'center';
  c.font = 'bold 18px ' + INFO.font;
  c.fillText(S.message, W / 2, 640, 340);
  c.font = '14px ' + INFO.font;
  c.fillText(`Tray page ${S.page + 1} of ${pageCount()}`, W / 2, 663);

  if (S.keyboard && S.zone === 'board' && S.chosen >= 0) {
    const x = S.x + (S.cursor % level.cols + 0.5) * s;
    const y = S.y + (Math.floor(S.cursor / level.cols) + 0.5) * s;
    c.globalAlpha = 0.9;
    drawPiece(c, S.pieces[S.chosen], x, y, 1, true);
    c.globalAlpha = 1;
    c.strokeStyle = '#3a1f2b';
    c.lineWidth = 3;
    c.setLineDash([8, 5]);
    c.strokeRect(x - s / 2, y - s / 2, s, s);
    c.setLineDash([]);
  }
  if (S.drag && S.drag.moved) {
    const bob = reduceMotion ? 0 : Math.sin(time * 6);
    drawPiece(c, S.pieces[S.drag.id], S.drag.x, S.drag.y - S.drag.lift + bob, 1, true);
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
  if (typeof onPause === 'function') onPause();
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
