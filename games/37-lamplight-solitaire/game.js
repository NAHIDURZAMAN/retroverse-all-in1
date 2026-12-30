/* =========================================================
   37 · LAMPLIGHT SOLITAIRE: game.js
   Klondike solitaire at the lighthouse keeper's desk.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → rules (pure functions)
             → turns and controls → layout and drawing → shared shell
   ========================================================= */
'use strict';

let W = 960;                 // the table changes shape for tall (phone) screens
let H = 700;
const INFO = { id: 'lamplight-solitaire', font: 'Georgia, "Times New Roman", serif' };
const WIDE = { w: 960, h: 700 };

/* ---------------------------------------------------------
   Levels
   ranks: cards per suit · cols: tableau columns · draw: cards per draw
   passes: times through the draw pile (0 = no limit)
   deal: shuffle number · sol: one way to win (used for hints, stars and tests)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Light', text: 'A small deck: ace to 6. Build down in alternating colours, and send each suit home from the ace up. Only a 6 may fill an empty column.', ranks: 6, cols: 4, draw: 1, passes: 0, deal: 1000,
    sol: 'd d d d w>f3 d w>f0 d w>t2 t0:0>t2 t3:3>t0 t2:2>t3 t1:1>t2 t1:0>f1 t2:1>t0 t2:0>f1 d w>t1 t3:2>t1 d w>f0 d w>f2 t1:4>f2 t1:3>f1 t0:2>f1 d w>f1 d w>t1 d w>f0 d w>f2 w>f2 t3:1>f2 t3:0>t0 w>t2 w>f3 t1:3>f3 t0:2>f3 t1:2>f0 t0:1>f0 t0:0>f1 t1:1>f3 t1:0>f0 t2:0>f3 d w>f2' },
  { name: 'Low Tide', text: 'Ace to 8 across five columns. Uncover the face-down cards as early as you can.', ranks: 8, cols: 5, draw: 1, passes: 0, deal: 2000,
    sol: 't3:3>f2 d d d w>f2 d d w>t3 t2:2>t3 t0:0>t2 t3:2>t0 d w>t0 t1:1>t0 t4:4>t1 t4:3>f0 t4:2>t1 t4:1>f3 t3:1>f3 t2:1>t3 t2:0>t3 t4:0>t1 d w>f2 t0:4>f2 t1:3>f2 d d d w>t1 d w>f0 d d d w>f3 d w>f1 d w>f3 t3:3>f3 t3:2>f2 d w>t0 d d w>t2 d w>t2 t1:2>t2 t1:1>f2 d w>f0 t0:4>f0 t2:3>f0 t2:2>f3 t0:2>t3 t0:1>f3 t2:1>t1 t2:0>f3 t3:1>t0 t3:0>f2 d d d w>f1 w>f1 w>f1 t0:3>f1 t0:2>f0 t1:1>f0 d w>f1 t0:1>f1 t0:0>f0 t1:0>f1' },
  { name: 'Harbour Bell', text: 'Ace to 10 across six columns. An empty column is precious: it holds a 10.', ranks: 10, cols: 6, draw: 1, passes: 0, deal: 3002,
    sol: 'd d d d d w>t2 t4:4>t2 t4:3>f2 t5:5>t4 t5:4>f1 t5:3>f1 t3:3>t5 t4:2>t1 t0:0>t3 t3:2>t0 w>t3 t1:1>t3 t1:0>f3 t5:3>f3 d w>t3 t5:2>t3 d d d d w>t0 d d w>f0 d w>t0 t2:2>t0 t2:1>t5 t2:0>f0 t4:1>f0 t0:6>f0 w>t0 d w>f1 t3:7>t5 t3:6>f1 t5:2>t3 t5:1>f0 d w>f3 d w>f0 t3:4>t4 t3:3>f0 t4:0>t3 d d w>f2 t3:7>f2 t0:6>f2 t0:5>f1 t3:6>f3 t3:5>f2 t0:4>f2 d w>f1 d d w>t1 t3:1>t1 d d w>t5 d w>f1 d w>f3 t1:4>f3 t0:3>f3 w>f3 t0:2>f0 t1:3>f2 t1:2>f1 t0:1>f1 t1:1>f0 t5:1>f3 t0:0>f0 t1:0>f1 t3:0>f3 d d w>f2 w>f2 t5:0>f2' },
  { name: 'Keeper’s Desk', text: 'The full classic deck: ace to king, seven columns, one card per draw.', ranks: 13, cols: 7, draw: 1, passes: 0, deal: 4001,
    sol: 't3:3>t1 t3:2>f3 t2:2>f3 t3:1>f2 d w>t4 d w>t4 t6:6>t4 t6:5>t0 d d d d w>t6 d d w>f0 t2:1>f0 d d d w>f2 d d w>t2 w>t2 d w>t6 t2:0>t6 t4:4>t2 t5:5>t4 t4:3>t3 d w>f1 t1:2>f1 t1:1>f0 d w>t0 t3:0>t0 t5:4>t3 t5:3>f3 w>t5 t1:0>t5 t4:2>t1 w>t3 t6:4>t3 t6:3>f3 w>t4 d w>t3 w>t3 w>t6 w>t5 d d w>t4 t6:2>t4 t6:1>f2 t3:9>f2 t5:5>f2 t6:0>t0 t4:1>t6 t5:2>t4 t5:1>t6 t4:0>t2 t5:0>t6 d w>f3 t0:5>t2 t0:4>f3 t6:6>f3 d w>t1 w>t1 t0:0>t1 d d w>f1 t2:9>f1 t3:8>f1 t3:7>f2 t1:6>f2 t6:5>f2 w>t3 t2:6>t1 t2:5>f3 t2:4>f2 t6:4>f3 t1:4>t2 t1:3>f3 t3:4>t6 t3:3>f2 t1:2>f2 t3:2>f3 t2:2>t1 t2:1>f3 t6:2>t3 t6:1>f2 t1:1>t2 t1:0>f2 t3:1>t6 t3:0>f3 d w>f0 t2:8>f0 t2:7>f1 t6:7>f0 t2:6>f0 t6:6>f1 t2:5>f1 t6:5>f0 t2:4>f0 t6:4>f1 t2:3>f1 t6:3>f0 t2:2>f0 t6:2>f1 t2:1>f1 t6:1>f0 t2:0>f0 t6:0>f1' },
  { name: 'Three Tides', text: 'The full deck, but only three trips through the draw pile.', ranks: 13, cols: 7, draw: 1, passes: 3, deal: 5000,
    sol: 't1:1>f2 t0:0>t5 t3:3>t0 d w>t1 d w>t0 d d w>f1 d d d d w>t6 t5:5>t6 d d d d w>t2 t1:0>t2 t3:2>t1 d d w>f0 t2:5>f0 d w>t4 d d w>f1 t2:4>f1 d w>t3 t4:4>t3 d d w>t4 d w>t0 t5:4>t0 t6:6>t5 t6:5>t0 w>t0 w>t6 d w>f3 t3:4>f3 d w>f3 d w>t4 d d d w>f0 t2:3>f0 d w>f1 d w>t0 d w>f1 d d d w>f1 t4:5>f1 f0>t2 d f1>t4 t2:3>f0 f1>t0 t3:1>t0 t0:9>t3 t0:8>f0 t3:0>t0 t5:3>t3 d d d w>t5 w>t5 t4:3>t5 t4:2>t6 t4:1>f2 t0:10>f2 t0:9>f3 t2:2>f3 t5:2>t4 t6:4>t5 t6:3>f0 t6:2>f3 t6:1>f2 t0:8>f2 w>f3 t0:7>f1 t4:6>f1 t6:0>f2 t2:1>f1 t0:6>f2 t0:5>f3 t2:0>f0 t3:4>f3 t4:5>f2 t0:4>f2 t4:4>f1 t0:3>f3 t3:3>f2 t3:2>f3 t5:1>t1 t5:0>f0 t1:4>f0 t1:3>f1 t1:2>f2 t4:3>f0 t0:2>f0 t1:1>f3 t3:1>f0 t4:2>f1 t0:1>f1 t0:0>f0 t3:0>f1 t4:1>f2 t1:0>f2 t4:0>f3' },
  { name: 'Fog Bank', text: 'A smaller deck, but now you draw three cards at a time. Only the top one can be played.', ranks: 10, cols: 6, draw: 3, passes: 0, deal: 6000,
    sol: 't2:2>t5 t1:1>t3 t1:0>f3 t4:4>t1 t2:1>t1 d d w>t4 w>t2 w>t1 t2:0>t1 d w>t5 d d d w>t0 d w>f2 t3:4>f2 d d d w>f3 t3:3>f3 d w>t2 t0:0>t2 w>t2 w>t1 d d d d w>t2 w>f1 t5:5>t2 t5:4>t0 t4:3>t5 t5:3>t1 t3:2>t0 d w>f0 t1:8>f0 t2:7>f0 t3:1>f0 t2:6>f3 t2:5>f0 w>t2 w>f2 w>t3 t5:2>t3 d w>t4 t3:0>t4 t4:2>t3 t4:1>f1 t1:7>f1 w>f1 t1:6>f2 w>f0 t1:5>f1 t2:5>f2 t1:4>f2 t3:4>f1 t4:0>f3 t1:3>f1 t2:4>f3 t5:1>f3 t2:3>f0 t1:2>f0 t2:2>f1 t3:3>f2 t1:1>f1 t3:2>f3 t0:1>f3 t3:1>f0 t5:0>f2 t1:0>f0 t2:1>f2 t0:0>f2 t2:0>f3 t3:0>f1' },
  { name: 'Night Watch', text: 'Full deck, three cards per draw. Plan which card you will leave on top.', ranks: 13, cols: 7, draw: 3, passes: 0, deal: 7003,
    sol: 't4:4>t6 t0:0>t5 d w>t2 w>t5 d d d w>t3 w>f2 w>f3 t4:3>f3 t4:2>t0 t3:3>t4 d d d d d d d d d w>f1 t6:7>f1 w>t2 t6:6>t2 d w>t4 t3:2>t4 t3:1>f2 t2:5>f2 t3:0>t1 w>t4 t5:5>t4 t5:4>t6 w>t3 t4:1>t3 t5:3>t4 t4:0>t6 w>t6 d d d d w>t2 w>f2 t5:2>f2 t5:1>f0 t6:9>f2 d d d d d d w>f3 w>f0 t2:5>f0 t3:9>f0 d d w>t1 d d d w>t4 d d d d w>t4 d d d d w>t1 t2:2>t1 t2:1>f1 t1:7>f1 t1:6>f0 d d d w>t4 t6:5>t4 t6:4>t0 t6:3>t0 t6:2>f3 t3:8>f3 t1:5>f3 t3:7>f0 t1:4>f0 t3:6>f3 t1:3>f3 t1:1>t0 t1:0>f1 t2:0>t0 w>t6 w>t5 t6:1>t5 t6:0>f2 t3:5>f2 t3:4>f3 t0:4>t5 t0:3>f3 d w>f1 t4:6>f1 t4:5>f0 w>f0 t5:5>f1 t4:4>f1 t4:3>f0 t5:4>f2 t3:3>f2 t0:2>f2 t4:2>f3 t5:3>f1 t0:1>f3 t3:2>f1 t3:1>f2 t5:2>f0 t3:0>f3 t4:1>f0 t0:0>f0 t5:1>f1 t4:0>f1 t5:0>f2' },
  { name: 'Single Flame', text: 'One card per draw, but only one trip through the pile. Every card counts.', ranks: 13, cols: 7, draw: 1, passes: 1, deal: 8002,
    sol: 't6:6>f3 t6:5>t3 t4:4>t3 t6:4>t5 t3:3>t4 t4:3>t1 t6:3>t0 t6:2>f0 t6:1>f1 t3:2>t5 t3:1>f0 t1:5>f0 t3:0>f0 t2:2>t3 t1:1>t5 t0:0>t4 d w>t4 d w>t0 d d d d w>t5 d d d d d d w>f1 d w>t0 d w>f3 d w>f2 t1:0>f2 t5:12>f2 d w>f2 d w>t0 t5:5>t0 t5:4>t1 t2:1>t1 t5:3>t2 t5:2>f2 t5:1>f1 w>f1 w>f1 t2:0>t1 d d w>f2 t0:7>t6 t0:6>f2 t6:0>t0 d w>f1 t5:0>f1 d w>t1 t4:2>t1 t4:1>f2 d w>t2 w>t2 t4:0>t2 d w>t3 d w>f3 t0:9>f3 t0:8>f0 t1:8>f3 t0:7>f3 t1:7>f0 t0:6>f0 t1:6>f3 t0:5>f3 t0:4>f2 t1:5>f0 w>f0 t1:4>f3 w>f0 w>f0 w>f3 t1:3>f2 t1:2>f3 t0:2>t3 t0:1>f3 t2:2>t1 t2:1>f0 t0:0>f0 t2:0>f3 f2>t1 w>t1 w>f1 t1:4>f1 t1:3>f2 t3:3>f1 t1:2>f1 t3:2>f2 t1:1>f2 t3:1>f1 t1:0>f1 t3:0>f2' },
  { name: 'Storm Warning', text: 'Three cards per draw and only three trips through the pile.', ranks: 13, cols: 7, draw: 3, passes: 3, deal: 9000,
    sol: 't1:1>f2 d d d w>f2 d w>f3 w>t1 t3:3>t1 t3:2>t4 t1:0>t4 d d d d d d w>t1 w>t6 w>f0 d w>f2 t4:8>f2 t6:7>f2 t2:2>t4 d f2>t6 w>t6 w>f0 t0:0>t6 w>t6 w>t0 d d d d d d w>t1 d w>t5 t6:6>t5 t5:9>t6 t5:8>f2 t3:1>f2 t6:5>t3 t6:4>t1 d w>t4 w>t6 t4:4>t6 t4:3>f1 t3:4>f1 t3:3>f0 t6:10>f1 t3:2>f1 t6:9>f0 t3:1>f0 t6:8>f1 t3:0>f1 t6:7>f0 t6:6>f1 t6:3>t4 t6:2>t2 d f1>t4 t6:1>t3 t6:0>f3 w>t1 w>t1 f0>t2 t5:5>t1 f0>t1 t4:6>f1 t5:4>t1 t5:3>t0 t5:2>f1 t5:1>t0 t5:0>t2 w>t0 w>t0 w>f3 t1:9>f3 t1:8>f0 t2:4>f3 t1:7>f3 t1:6>f2 t2:3>f0 t2:2>f3 t2:1>f2 t1:5>f3 t0:4>f3 t1:4>f2 t0:3>f2 d w>t2 t1:3>t2 t1:2>f2 w>f2 w>t5 t2:0>t3 f2>t5 t4:2>t5 t4:1>f3 t4:0>f0 t5:5>f0 w>f0 t5:4>f1 t3:3>f1 t0:2>f1 t5:3>f0 t3:2>f0 t0:1>f0 t3:1>f1 t5:2>f3 t1:1>f3 t0:0>f3 t3:0>f0 t5:1>f2 t1:0>f2 t5:0>f1' },
  { name: 'The Long Night', text: 'Three cards per draw, two trips. The keeper’s hardest deal.', ranks: 13, cols: 7, draw: 3, passes: 2, deal: 10005,
    sol: 't5:5>t4 t2:2>t4 t1:1>t0 t2:1>t1 d w>t4 w>f2 t0:0>t4 w>t0 t3:3>t0 d w>t0 t5:4>t0 w>t3 w>t2 d w>f1 t6:6>f1 w>t4 w>f2 d w>f3 d d d d w>t2 w>f2 w>f3 t5:3>f2 t4:4>t2 t4:3>t1 t5:2>t2 t5:1>f0 w>f0 t2:10>f0 t5:0>f1 t6:5>f1 t6:4>t4 t6:3>f3 t2:9>f3 t2:8>f2 t4:2>t5 t6:2>t2 t4:1>t3 t1:0>t4 t4:0>t5 w>t5 w>f1 w>t3 w>f0 w>f2 t2:8>f0 w>f0 t2:7>f1 t2:6>f2 t3:5>f0 d d w>f3 t6:1>f3 w>f2 w>f1 t3:4>f1 t5:6>f3 t2:5>f3 t3:3>f2 t5:5>f0 t2:4>f0 t0:3>f0 t5:4>f3 t2:3>f3 t5:3>f2 t2:2>f2 t5:2>f3 t2:1>f3 t5:1>f2 t2:0>f2 t5:0>f3 d w>t6 t3:2>t6 t3:1>f1 t6:2>f1 t0:2>f1 t6:1>f0 t0:1>f0 t3:0>f0 t6:0>f1 t0:0>f1' },
];
const EXTRA = null;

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
   Rules (pure functions). A card is { id, r, s }: rank 1 = ace,
   suit 0 ♠, 1 ♥, 2 ♣, 3 ♦ (odd suits are red). The state is
     cols   tableau columns, last card = top
     down   how many cards of each column are face down
     stock, waste, found (one pile per suit), used (redeals so far)
   A move is a short string: "d" draws, "w>t3" moves the waste card,
   "t2:4>t5" moves column 2 from card 4 on, "t1:3>f0" sends a card home.
   --------------------------------------------------------- */
const isRed = (card) => card.s % 2 === 1;

function shuffled(list, seed) {
  const next = makeRandom(seed);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function dealState(level) {
  const deck = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= level.ranks; r++) deck.push({ id: deck.length, r, s });
  shuffled(deck, level.deal);
  const cols = [];
  const down = [];
  for (let i = 0; i < level.cols; i++) {
    cols.push(deck.splice(0, i + 1));
    down.push(i);
  }
  return { level, cols, down, stock: deck, waste: [], found: [[], [], [], []], used: 0 };
}

function cloneState(s) {
  return { level: s.level, cols: s.cols.map((c) => c.slice()), down: s.down.slice(), stock: s.stock.slice(), waste: s.waste.slice(), found: s.found.map((f) => f.slice()), used: s.used };
}

/** The cards that would be picked up from a place like "t2:4", "w" or "f1" (null = not allowed). */
function liftCards(state, from) {
  if (from === 'w') return state.waste.length ? state.waste.slice(-1) : null;
  if (from[0] === 'f') {
    const pile = state.found[Number(from.slice(1))];
    return pile && pile.length ? pile.slice(-1) : null;
  }
  if (from[0] !== 't') return null;
  const [i, k] = from.slice(1).split(':').map(Number);
  const col = state.cols[i];
  if (!col || !(k >= state.down[i] && k < col.length)) return null;
  for (let n = k + 1; n < col.length; n++) {
    if (col[n].r !== col[n - 1].r - 1 || isRed(col[n]) === isRed(col[n - 1])) return null;
  }
  return col.slice(k);
}

function canPlace(state, cards, to) {
  const head = cards[0];
  if (to[0] === 'f') {
    const s = Number(to.slice(1));
    return cards.length === 1 && head.s === s && head.r === state.found[s].length + 1;
  }
  if (to[0] !== 't') return false;
  const col = state.cols[Number(to.slice(1))];
  if (!col) return false;
  if (!col.length) return head.r === state.level.ranks;     // only the top rank opens a new column
  const top = col[col.length - 1];
  return top.r === head.r + 1 && isRed(top) !== isRed(head);
}

const canDraw = (s) => s.stock.length > 0 || (s.waste.length > 0 && (!s.level.passes || s.used + 1 < s.level.passes));

/** Plays one move on a copy of the state. Returns null when the move is not allowed. */
function applyMove(state, move) {
  if (move === 'd') {
    if (!canDraw(state)) return null;
    const next = cloneState(state);
    if (next.stock.length) {
      for (let i = 0; i < state.level.draw && next.stock.length; i++) next.waste.push(next.stock.pop());
    } else {
      next.stock = next.waste.reverse();
      next.waste = [];
      next.used++;
    }
    return next;
  }
  const [from, to] = move.split('>');
  if (!to || from.split(':')[0] === to) return null;
  const cards = liftCards(state, from);
  if (!cards || !canPlace(state, cards, to)) return null;
  const next = cloneState(state);
  if (from === 'w') next.waste.pop();
  else if (from[0] === 'f') next.found[Number(from.slice(1))].pop();
  else {
    const i = Number(from.slice(1).split(':')[0]);
    next.cols[i].length -= cards.length;
    if (next.down[i] && next.down[i] >= next.cols[i].length) next.down[i] = Math.max(0, next.cols[i].length - 1);
  }
  const target = to[0] === 'f' ? next.found : next.cols;
  target[Number(to.slice(1))].push(...cards);
  return next;
}

const homeCount = (s) => s.found.reduce((n, f) => n + f.length, 0);
const isWon = (s) => homeCount(s) === 4 * s.level.ranks;
/** Nothing is hidden any more, so every card can simply go home. */
const canFinish = (s) => !s.stock.length && !s.waste.length && s.down.every((d) => d === 0) && !isWon(s);

/** Every allowed move, the most useful first. */
function listMoves(state) {
  const scored = [];
  const add = (move, value) => scored.push([value, move]);
  const emptyAt = state.cols.findIndex((c) => !c.length);
  const targets = state.cols.map((c, i) => i).filter((i) => state.cols[i].length || i === emptyAt);
  state.cols.forEach((col, i) => {
    for (let k = state.down[i]; k < col.length; k++) {
      const cards = liftCards(state, `t${i}:${k}`);
      if (!cards) continue;
      if (cards.length === 1 && canPlace(state, cards, 'f' + cards[0].s)) add(`t${i}:${k}>f${cards[0].s}`, state.down[i] && k === state.down[i] ? 95 : 80);
      for (const j of targets) {
        if (j === i || !canPlace(state, cards, 't' + j)) continue;
        if (k === 0 && !state.cols[j].length) continue;     // moving a whole column to an empty one does nothing
        const under = col[k - 1];
        let value = 10;
        if (k === state.down[i] && k > 0) value = 70 + state.down[i];
        else if (k === 0) value = 55;
        else if (under && under.r === state.found[under.s].length + 1) value = 45;
        add(`t${i}:${k}>t${j}`, value);
      }
    }
  });
  const w = state.waste[state.waste.length - 1];
  if (w) {
    if (canPlace(state, [w], 'f' + w.s)) add('w>f' + w.s, 85);
    for (const j of targets) if (canPlace(state, [w], 't' + j)) add('w>t' + j, 50);
  }
  state.found.forEach((pile, s) => {
    if (!pile.length) return;
    for (const j of targets) if (canPlace(state, pile.slice(-1), 't' + j)) add(`f${s}>t${j}`, 2);
  });
  if (canDraw(state)) add('d', 20);
  return scored.sort((a, b) => b[0] - a[0]).map((m) => m[1]);
}

/** A short text that is equal for equal positions. */
function stateKey(s) {
  const ids = (list) => list.map((c) => String.fromCharCode(48 + c.id)).join('');
  return s.cols.map((c, i) => s.down[i] + ids(c)).join('|') + '/' + ids(s.stock) + '/' + ids(s.waste) + '/' + s.used;
}

/* ---------- This game's own look and words ---------- */
const THEME = {
  suits: ['#1d2a44', '#c0392b', '#1d2a44', '#c0392b'],
  face: '#fbf1da', edge: '#b7975f', slot: 'rgba(255,205,120,.4)', spark: '#ffd27a',
  select: '#ffb43a', hint: '#7ee0c2', cursor: '#ffffff',
  panel: 'rgba(8,16,34,.72)', panelInk: '#ffe9bd', button: '#e2a84b', buttonInk: '#2a1c08',
};
const WIN_TITLE = 'The lamp burns bright!';
const slotsFor = () => 7;
const topPiles = () => ['s', 'w', 'f0', 'f1', 'f2', 'f3'];
const hintText = (move) => (move === 'd' ? 'Hint: turn the draw pile' : 'Hint: follow the green frames');
const stockRefusal = () => (S.state.waste.length ? 'No more trips through the draw pile' : 'The draw pile is empty');

/** F key: sends the chosen card (or the card under the cursor) home. */
function sendHome() {
  if (S.auto) return;
  const from = S.sel || fromOf(S.cursor.pile, S.cursor.k);
  const cards = liftCards(S.state, from);
  if (!cards || from[0] === 'f' || !sendTo(from, 'f' + cards[0].s)) sound.tone(160, 0.12, 'square', 0.08);
}

function soundFor(before, after, move) {
  if (move === 'd') sound.noise(0.09, 0.22, 2400);
  else if (move.includes('>f')) sound.tone(440 + homeCount(after) * 9, 0.16, 'triangle', 0.18, 880 + homeCount(after) * 9);
  else sound.noise(0.06, 0.2, 1400);
  if (move.includes('>f')) {
    const p = layout().piles.find((q) => q.id === move.split('>')[1]);
    burst(p.x + layout().cw / 2, p.y + layout().ch / 2, THEME.spark, 8, 90);
  }
}

const hudValues = () => [['Moves', S.moves], ['Time', formatTime(S.time)], ['Home', `${homeCount(S.state)}/${4 * S.level.ranks}`]];

/** The draw pile, the drawn cards and the four home piles. */
function topRow(st, cw, ch, gap) {
  const left = (W - (7 * cw + 6 * gap)) / 2;
  const x = (slot) => left + slot * (cw + gap);
  const y = 14;
  const stock = { id: 's', x: x(0), y, items: st.stock.slice(-3).map((card, n) => ({ card, k: n, x: x(0) + n * 2, y: y + n, up: false })) };
  const shown = st.waste.slice(-(st.level.draw === 3 ? 3 : 2));
  const fan = st.level.draw === 3 ? cw * 0.36 : 0;
  const waste = { id: 'w', x: x(1), y, items: shown.map((card, n) => ({ card, k: n, x: x(1) + n * fan, y, up: true })) };
  const homes = st.found.map((pile, s) => ({
    id: 'f' + s, x: x(3 + s), y, items: pile.slice(-2).map((card, n) => ({ card, k: n, x: x(3 + s), y, up: true })),
  }));
  return [stock, waste, ...homes];
}

function drawPileMark(c, p, L) {
  drawSlot(c, p.x, p.y, L.cw, L.ch);
  const cx = p.x + L.cw / 2;
  const cy = p.y + L.ch / 2;
  c.textAlign = 'center';
  if (p.id[0] === 'f') {
    c.globalAlpha = 0.45;
    drawSuit(c, Number(p.id[1]), cx, cy, L.cw * 0.5);
    c.globalAlpha = 1;
  } else if (p.id === 's') {
    c.fillStyle = 'rgba(255,220,150,.75)';
    c.font = `bold ${Math.round(L.cw * 0.5)}px ${INFO.font}`;
    c.fillText(canDraw(S.state) ? '↻' : '✕', cx, cy + L.cw * 0.17);
  } else if (p.id[0] === 't') {
    c.fillStyle = 'rgba(255,220,150,.55)';
    c.font = `bold ${Math.round(L.cw * 0.4)}px ${INFO.font}`;
    c.fillText(RANK_NAMES[S.level.ranks], cx, p.y + L.cw * 0.6);
  }
}

/** How many times you may still go through the draw pile. */
function drawExtra(c, L) {
  const stock = L.piles[0];
  c.fillStyle = '#ffe9bd';
  c.textAlign = 'center';
  c.font = '14px ' + INFO.font;
  const passes = S.level.passes ? ` · ${S.level.passes - S.state.used} trip${S.level.passes - S.state.used === 1 ? '' : 's'}` : '';
  c.fillText(`${S.state.stock.length}${passes}`, stock.x + L.cw / 2, stock.y + L.ch + 15, L.cw + 8);
}

function drawTable(c, time) {
  const sea = c.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#0d1a36'); sea.addColorStop(0.6, '#14345a'); sea.addColorStop(1, '#0a1c30');
  c.fillStyle = sea;
  c.fillRect(0, 0, W, H);
  // Warm lamplight that breathes a little
  const glow = c.createRadialGradient(W / 2, H * 0.45, 20, W / 2, H * 0.45, Math.max(W, H) * 0.6);
  const breathe = reduceMotion ? 0 : Math.sin(time * 1.3) * 0.02;
  glow.addColorStop(0, `rgba(255,190,90,${0.22 + breathe})`); glow.addColorStop(1, 'rgba(255,190,90,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);
  // Quiet waves along the desk
  c.strokeStyle = 'rgba(150,200,235,.12)';
  c.lineWidth = 2;
  for (let row = 0; row < 5; row++) {
    const y = H - 90 - row * 46;
    c.beginPath();
    for (let x = 0; x <= W; x += 20) c.lineTo(x, y + Math.sin(x / 55 + row * 2 + (reduceMotion ? 0 : time * 0.6)) * 6);
    c.stroke();
  }
}

/** Card back: a little lighthouse with its two beams. */
function drawBack(c, x, y, w, h) {
  c.fillStyle = '#1f6470';
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = '#f2d18c';
  c.stroke();
  const cx = x + w / 2;
  const top = y + h * 0.3;
  c.fillStyle = 'rgba(255,214,130,.45)';
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(cx, top);
    c.lineTo(cx + side * w * 0.42, top - h * 0.14);
    c.lineTo(cx + side * w * 0.42, top + h * 0.1);
    c.closePath(); c.fill();
  }
  c.fillStyle = '#fbf1da';
  c.beginPath();
  c.moveTo(cx - w * 0.09, top); c.lineTo(cx + w * 0.09, top);
  c.lineTo(cx + w * 0.17, y + h * 0.82); c.lineTo(cx - w * 0.17, y + h * 0.82);
  c.closePath(); c.fill();
  c.fillStyle = '#c0392b';
  c.fillRect(cx - w * 0.12, y + h * 0.48, w * 0.24, h * 0.09);
  c.fillRect(cx - w * 0.11, top - h * 0.1, w * 0.22, h * 0.04);
  c.fillStyle = '#ffd27a';
  c.fillRect(cx - w * 0.07, top - h * 0.06, w * 0.14, h * 0.07);
}

/* ---------------------------------------------------------
   The game being played. S.state is the position (never changed
   in place), so undo only needs a list of old positions.
   --------------------------------------------------------- */
let S = null;
const AUTO_TIME = 0.09;

function setupLevel(level) {
  S = {
    level, state: dealState(level), history: [], moves: 0, hints: 0, time: 0,
    sel: null, hint: null, drag: null, cursor: { pile: 't0', k: -1 }, keyboard: false,
    auto: false, autoTime: 0, message: '', messageTime: 0,
    route: new Map(), shownAt: new Map(), lastDraw: 0, snap: true,
  };
  // Remember the positions along one known solution: hints are best from there
  let s = S.state;
  for (const move of level.sol.split(' ')) {
    S.route.set(stateKey(s), move);
    s = applyMove(s, move);
    if (!s) break;
  }
  S.cursor.k = S.state.cols[0].length - 1;
}

function say(text) { S.message = text; S.messageTime = 4; }

/** Makes a move if it is allowed. Everything the player does ends up here. */
function play(move) {
  const next = applyMove(S.state, move);
  if (!next) return false;
  const before = S.state;
  S.history.push(before);
  S.state = next;
  S.moves++;
  S.sel = null;
  S.hint = null;
  S.drag = null;
  S.message = '';
  soundFor(before, next, move);
  if (isWon(next)) finishGame();
  else if (canFinish(next) && !S.auto) { S.auto = true; say('All cards are showing: sending them home…'); }
  else if (!listMoves(next).length) say('No moves left. Undo (U) or restart (R).');
  keepCursor();
  return true;
}

function undo() {
  if (game.state !== 'playing' || S.auto || !S.history.length) return false;
  S.state = S.history.pop();
  S.moves++;                        // taking a move back is a move too
  S.sel = null;
  S.hint = null;
  S.drag = null;
  S.message = '';
  sound.tone(330, 0.09, 'triangle', 0.12, 220);
  keepCursor();
  return true;
}

function finishGame() {
  const par = parFor(S.level);
  const stars = starsFor(S.moves, S.hints, par);
  const cards = S.state.level.ranks * (S.state.level.sets || 4);
  const score = Math.max(100, 3000 + cards * 20 - S.moves * 5 - Math.floor(S.time) - S.hints * 100);
  S.auto = false;
  burst(W / 2, H * 0.4, THEME.spark, 60, 320, 6);
  endLevel({ stars, score, title: WIN_TITLE, reason: `${S.moves} moves in ${formatTime(S.time)}` });
}

function showHint() {
  if (game.state !== 'playing' || S.auto) return;
  const move = S.route.get(stateKey(S.state)) || listMoves(S.state)[0];
  if (!move) { say('No moves left. Undo (U) or restart (R).'); return; }
  S.hints++;
  S.sel = null;
  S.hint = move === 'd' ? { from: 's', to: 's' } : { from: move.split('>')[0], to: move.split('>')[1] };
  say(hintText(move));
}

function updateGame(dt) {
  S.time += dt;
  if (S.messageTime > 0 && (S.messageTime -= dt) <= 0) S.message = '';
  if (S.auto && (S.autoTime -= dt) <= 0) {
    S.autoTime = AUTO_TIME;
    const move = listMoves(S.state).find((m) => m.includes('>f'));
    if (move) play(move); else S.auto = false;
  }
}

/* ---------- Picking cards and places ---------- */
const pileOf = (from) => from.split(':')[0];
const fromOf = (pile, k) => (pile[0] === 't' ? `${pile}:${k}` : pile);

/** Tries to move the cards at `from` onto a pile. */
const sendTo = (from, pile) => play(`${from}>${pile}`);

/** Sends the cards at `from` to the best place for them. */
function autoMove(from) {
  const options = listMoves(S.state).filter((m) => m.startsWith(from + '>'));
  if (!options.length) return false;
  return play(options[0]);
}

function drawStock() {
  if (S.auto) return;
  if (!play('d')) {
    S.sel = null;
    say(stockRefusal());
    sound.tone(160, 0.15, 'square', 0.08);
  }
}

/** A tap or Space on a card: move the chosen cards there, or choose this card. */
function choose(pile, k) {
  if (pile === 's') { drawStock(); return; }
  const from = fromOf(pile, k);
  if (S.sel === from) { if (!autoMove(from)) S.sel = null; return; }
  if (S.sel && pileOf(S.sel) !== pile && sendTo(S.sel, pile)) return;
  if (liftCards(S.state, from)) {
    S.sel = from;
    sound.tone(600, 0.04, 'triangle', 0.1);
  } else {
    if (S.sel) sound.tone(160, 0.12, 'square', 0.08);
    S.sel = null;
  }
}

/* ---------- Keyboard ---------- */
function onKey(key) {
  S.keyboard = true;
  if (key === 'h') { showHint(); return true; }
  if (key === 'u' || key === 'z') { undo(); return true; }
  if (key === 'd') { drawStock(); return true; }
  if (key === 'f') { sendHome(); return true; }
  return false;
}

/** Keeps the keyboard cursor on a card that exists. */
function keepCursor() {
  const c = S.cursor;
  if (c.pile[0] !== 't') return;
  const i = Number(c.pile.slice(1));
  const last = S.state.cols[i].length - 1;
  c.k = clamp(c.k, Math.min(S.state.down[i], Math.max(0, last)), Math.max(0, last));
}

function setCursor(pile) {
  S.cursor.pile = pile;
  S.cursor.k = pile[0] === 't' ? Math.max(0, S.state.cols[Number(pile.slice(1))].length - 1) : 0;
}

function onPress(action) {
  if (S.auto) return;
  S.keyboard = true;
  const c = S.cursor;
  if (action === 'fire') { choose(c.pile, c.k); return; }
  const top = topPiles();
  const columns = S.state.cols.map((col, i) => 't' + i);
  const inTop = c.pile[0] !== 't';
  const row = inTop ? top : columns;
  if (action === 'left' || action === 'right') {
    setCursor(row[(row.indexOf(c.pile) + (action === 'right' ? 1 : -1) + row.length) % row.length]);
  } else if (inTop) {
    if (action === 'down') setCursor(columns[Math.min(columns.length - 1, Math.round(top.indexOf(c.pile) / Math.max(1, top.length - 1) * (columns.length - 1)))]);
  } else {
    const i = Number(c.pile.slice(1));
    const last = S.state.cols[i].length - 1;
    if (action === 'down') c.k = Math.min(Math.max(0, last), c.k + 1);
    else if (c.k > S.state.down[i]) c.k--;
    else setCursor(top[Math.min(top.length - 1, Math.round(i / Math.max(1, columns.length - 1) * (top.length - 1)))]);
  }
}

/* ---------- Mouse and touch: tap or drag ---------- */
function hitTest(x, y) {
  const L = layout();
  let found = null;
  for (const p of L.piles) {
    for (const item of p.items) {
      if (x >= item.x && x <= item.x + L.cw && y >= item.y && y <= item.y + L.ch) found = { pile: p.id, k: p.id[0] === 't' ? item.k : p.items[p.items.length - 1].k };
    }
    if (!found && x >= p.x && x <= p.x + L.cw && y >= p.y && y <= p.y + (p.id[0] === 't' ? L.bar.y - p.y - 4 : L.ch)) found = { pile: p.id, k: p.items.length - 1 };
  }
  return found;
}

/** The pile under a dragged card: the one it overlaps most. */
function dropTarget(x, y) {
  const L = layout();
  let best = null;
  let bestArea = 0;
  for (const p of L.piles) {
    const last = p.items[p.items.length - 1];
    const py = last ? last.y : p.y;
    const area = Math.max(0, L.cw - Math.abs(x - p.x)) * Math.max(0, L.ch * 1.5 - Math.abs(y - py));
    if (area > bestArea && pileOf(S.drag.from) !== p.id) {
      if (applyMove(S.state, `${S.drag.from}>${p.id}`)) { best = p.id; bestArea = area; }
    }
  }
  return best;
}

function onPointer(type, x, y) {
  if (S.auto) { S.drag = null; return; }
  if (type === 'down') {
    S.keyboard = false;
    S.drag = null;
    const L = layout();
    for (const b of L.bar.buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= L.bar.y && y <= L.bar.y + L.bar.h) { if (b.id === 'undo') undo(); else showHint(); return; }
    }
    const hit = hitTest(x, y);
    if (!hit) { S.sel = null; return; }
    if (hit.pile === 's') { drawStock(); return; }
    const from = fromOf(hit.pile, hit.k);
    const cards = liftCards(S.state, from);
    if (!cards) { choose(hit.pile, hit.k); return; }
    const item = L.piles.find((p) => p.id === hit.pile).items.find((it) => it.k === hit.k);
    S.drag = { from, hit, cards, sx: x, sy: y, x, y, dx: x - item.x, dy: y - item.y, moved: false };
    return;
  }
  const d = S.drag;
  if (!d) return;
  d.x = x;
  d.y = y;
  if (Math.hypot(x - d.sx, y - d.sy) > 8) d.moved = true;
  if (type !== 'up') return;
  if (!d.moved) { S.drag = null; choose(d.hit.pile, d.hit.k); return; }
  const to = dropTarget(x - d.dx, y - d.dy);
  if (to) {
    // Start the slide from where the finger let go
    d.cards.forEach((card, n) => S.shownAt.set(card.id, { x: x - d.dx, y: y - d.dy + n * layout().up }));
    sendTo(d.from, to);
  }
  S.drag = null;
  S.sel = null;
}

/* ---------------------------------------------------------
   Layout: where every pile and card sits
   --------------------------------------------------------- */
function layout() {
  const st = S.state;
  const slots = slotsFor(S.level);
  const gap = W < H ? 6 : 10;
  const cw = Math.min(96, Math.floor((W - 12 - (slots - 1) * gap) / slots));
  const ch = Math.round(cw * 1.42);
  const tall = H > W;              // a phone held upright: bigger buttons, more room between cards
  const bh = tall ? 84 : 52;
  const bw = tall ? 176 : 134;
  const bar = { y: H - bh - 10, h: bh, buttons: [] };
  bar.buttons = [{ id: 'undo', text: 'Undo (U)', x: W - 2 * bw - 22, w: bw }, { id: 'hint', text: 'Hint (H)', x: W - bw - 12, w: bw }];
  const piles = topRow(st, cw, ch, gap);
  const top = 14 + ch + 26;
  const up = Math.round(cw * (tall ? 0.62 : 0.44));
  const left = (W - (st.cols.length * cw + (st.cols.length - 1) * gap)) / 2;
  st.cols.forEach((col, i) => {
    const x = left + i * (cw + gap);
    const hidden = st.down[i];
    let downStep = Math.round(cw * (tall ? 0.24 : 0.16));
    let upStep = up;
    const room = bar.y - 8 - top - ch;
    const need = hidden * downStep + Math.max(0, col.length - 1 - hidden) * upStep;
    if (need > room) {             // a long column: squeeze the hidden cards first, then the others
      downStep = Math.max(5, Math.min(downStep, (room - (need - hidden * downStep)) / Math.max(1, hidden)));
      upStep = Math.min(upStep, (room - hidden * downStep) / Math.max(1, col.length - 1 - hidden));
    }
    let y = top;
    const items = col.map((card, k) => {
      const item = { card, k, x, y, up: k >= hidden };
      y += k < hidden ? downStep : upStep;
      return item;
    });
    piles.push({ id: 't' + i, x, y: top, items });
  });
  return { cw, ch, up, gap, piles, bar };
}

/* ---------------------------------------------------------
   Drawing the cards
   --------------------------------------------------------- */
const RANK_NAMES = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

/** Suit shapes drawn as paths, so they look the same on every device. s = height. */
function drawSuit(c, suit, x, y, s) {
  const r = s / 2;
  c.fillStyle = THEME.suits[suit];
  c.beginPath();
  if (suit === 1) {                       // heart
    c.moveTo(x, y + r);
    c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.8, y - r * 1.4, x, y - r * 0.45);
    c.bezierCurveTo(x + r * 0.8, y - r * 1.4, x + r * 1.5, y - r * 0.1, x, y + r);
  } else if (suit === 3) {                // diamond
    c.moveTo(x, y - r); c.lineTo(x + r * 0.78, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.78, y);
  } else if (suit === 0) {                // spade
    c.moveTo(x, y - r);
    c.bezierCurveTo(x + r * 1.5, y + r * 0.1, x + r * 0.8, y + r * 1.1, x + r * 0.08, y + r * 0.4);
    c.lineTo(x + r * 0.35, y + r); c.lineTo(x - r * 0.35, y + r); c.lineTo(x - r * 0.08, y + r * 0.4);
    c.bezierCurveTo(x - r * 0.8, y + r * 1.1, x - r * 1.5, y + r * 0.1, x, y - r);
  } else {                                // club: three leaves and a stem
    for (const [dx, dy] of [[0, -0.5], [-0.5, 0.18], [0.5, 0.18]]) {
      c.moveTo(x + dx * r + r * 0.46, y + dy * r);
      c.arc(x + dx * r, y + dy * r, r * 0.46, 0, Math.PI * 2);
    }
    c.moveTo(x, y); c.lineTo(x + r * 0.35, y + r); c.lineTo(x - r * 0.35, y + r);
  }
  c.closePath();
  c.fill();
}

function drawCard(c, card, x, y, cw, ch, up) {
  c.fillStyle = 'rgba(0,0,0,.28)';
  roundRect(c, x + 1, y + 3, cw, ch, cw * 0.1); c.fill();
  roundRect(c, x, y, cw, ch, cw * 0.1);
  if (!up) { drawBack(c, x, y, cw, ch); return; }
  c.fillStyle = THEME.face;
  c.fill();
  c.lineWidth = 1.2;
  c.strokeStyle = THEME.edge;
  c.stroke();
  c.fillStyle = THEME.suits[card.s];
  c.font = `bold ${Math.round(cw * 0.4)}px ${INFO.font}`;
  c.textAlign = 'left';
  c.fillText(RANK_NAMES[card.r], x + cw * 0.08, y + cw * 0.38, cw * 0.5);
  drawSuit(c, card.s, x + cw * 0.76, y + cw * 0.23, cw * 0.32);
  drawSuit(c, card.s, x + cw / 2, y + ch * 0.66, cw * 0.54);
}

function drawSlot(c, x, y, cw, ch) {
  roundRect(c, x, y, cw, ch, cw * 0.1);
  c.fillStyle = 'rgba(0,0,0,.18)';
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = THEME.slot;
  c.stroke();
}

function ring(c, x, y, w, h, color) {
  c.lineWidth = 4;
  c.strokeStyle = color;
  roundRect(c, x - 2, y - 2, w + 4, h + 4, w * 0.12);
  c.stroke();
}

/** The box around the cards from `from` downwards (or around an empty place). */
function boxOf(L, from) {
  const [id, k] = from.split(':');
  const p = L.piles.find((q) => q.id === id);
  if (!p) return null;
  const items = k === undefined ? p.items.slice(-1) : p.items.slice(Number(k));
  if (!items.length) return { x: p.x, y: p.y, w: L.cw, h: L.ch };
  const last = items[items.length - 1];
  return { x: items[0].x, y: items[0].y, w: L.cw, h: last.y + L.ch - items[0].y };
}

function drawGame(c, time) {
  const L = layout();
  const dt = clamp(time - S.lastDraw, 0, 0.1);
  S.lastDraw = time;
  const ease = reduceMotion || S.snap ? 1 : 1 - Math.exp(-dt * 18);
  drawTable(c, time);
  const held = new Set(S.drag && S.drag.moved ? S.drag.cards.map((card) => card.id) : []);
  const flying = [];
  for (const p of L.piles) {
    drawPileMark(c, p, L);
    for (const item of p.items) {
      const card = item.card;
      let at = S.shownAt.get(card.id);
      if (!at) { at = { x: item.x, y: item.y }; S.shownAt.set(card.id, at); }
      at.x = lerp(at.x, item.x, ease);
      at.y = lerp(at.y, item.y, ease);
      if (held.has(card.id)) continue;
      const moving = Math.abs(at.x - item.x) + Math.abs(at.y - item.y) > 3;
      if (moving) flying.push({ card, at, up: item.up });
      else drawCard(c, card, item.x, item.y, L.cw, L.ch, item.up);
    }
  }
  S.snap = false;
  for (const f of flying) drawCard(c, f.card, f.at.x, f.at.y, L.cw, L.ch, f.up);
  drawExtra(c, L, time);

  if (S.sel) { const b = boxOf(L, S.sel); if (b) ring(c, b.x, b.y, b.w, b.h, THEME.select); }
  if (S.hint) {
    for (const where of [S.hint.from, S.hint.to]) { const b = boxOf(L, where); if (b) ring(c, b.x, b.y, b.w, b.h, THEME.hint); }
  }
  if (S.keyboard && game.state === 'playing') {
    const p = L.piles.find((q) => q.id === S.cursor.pile);
    const item = p && (p.id[0] === 't' ? p.items[S.cursor.k] : p.items[p.items.length - 1]);
    if (p) {
      c.setLineDash([7, 5]);
      ring(c, item ? item.x : p.x, item ? item.y : p.y, L.cw, L.ch, THEME.cursor);
      c.setLineDash([]);
    }
  }
  if (held.size) {
    S.drag.cards.forEach((card, n) => drawCard(c, card, S.drag.x - S.drag.dx, S.drag.y - S.drag.dy + n * L.up, L.cw, L.ch, true));
  }

  // The bar at the bottom: message, undo and hint
  const textWidth = L.bar.buttons[0].x - 24;
  const size = H > W ? 26 : 20;
  c.fillStyle = THEME.panel;
  roundRect(c, 12, L.bar.y, textWidth, L.bar.h, L.bar.h / 2); c.fill();
  c.fillStyle = THEME.panelInk;
  c.textAlign = 'center';
  c.font = `${size - 1}px ${INFO.font}`;
  wrapText(c, S.message || S.level.name, 12 + textWidth / 2, L.bar.y + L.bar.h / 2, textWidth - 30);
  for (const b of L.bar.buttons) {
    c.globalAlpha = b.id === 'undo' && !S.history.length ? 0.45 : 1;
    c.fillStyle = THEME.button;
    roundRect(c, b.x, L.bar.y, b.w, L.bar.h, L.bar.h / 2); c.fill();
    c.fillStyle = THEME.buttonInk;
    c.font = `bold ${size}px ${INFO.font}`;
    c.fillText(b.text, b.x + b.w / 2, L.bar.y + L.bar.h / 2 + 7);
  }
  c.globalAlpha = 1;
}

/** Centres one or two lines of text around (x, y). */
function wrapText(c, text, x, y, width) {
  const words = text.split(' ');
  const lines = [''];
  for (const w of words) {
    const tried = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w;
    if (c.measureText(tried).width > width && lines[lines.length - 1]) lines.push(w);
    else lines[lines.length - 1] = tried;
  }
  lines.forEach((line, i) => c.fillText(line, x, y + 6 + (i - (lines.length - 1) / 2) * (H > W ? 27 : 21), width));
}

/* ---------- Stars ---------- */
/** par: move limits for 2 and 3 stars, set from the length of a known solution. */
function parFor(level) {
  const n = level.sol.split(' ').length;
  return [Math.ceil(n * 1.5 / 5) * 5 + 5, Math.ceil(n * 1.15 / 5) * 5];
}

function starsFor(moves, hints, par) {
  if (moves <= par[1] && hints === 0) return 3;
  return moves <= par[0] ? 2 : 1;
}

const starRules = (l) => ['Clear the table', `Finish within ${parFor(l)[0]} moves`, `Finish within ${parFor(l)[1]} moves, without a hint`];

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
   Canvas size: a wide table on wide screens, a tall one on
   phones held upright, as large as fits and sharp
   --------------------------------------------------------- */
function resize() {
  const bars = $('hud').offsetHeight + $('touch').offsetHeight + 24;
  const availW = window.innerWidth - 16;
  const availH = Math.max(200, window.innerHeight - bars);
  const tall = window.innerWidth < window.innerHeight;
  W = tall ? 720 : WIDE.w;
  H = tall ? Math.round(clamp(720 * availH / availW, 900, 1500)) : WIDE.h;
  const scale = Math.max(0.2, Math.min(availW / W, availH / H, 1.6));
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
  $('hud').style.width = Math.max(Math.floor(W * scale), Math.min(window.innerWidth - 16, 340)) + 'px';
  canvas.width = Math.floor(W * scale * density);
  canvas.height = Math.floor(H * scale * density);
  view = canvas.width / W;
  if (S) { S.snap = true; S.drag = null; }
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
