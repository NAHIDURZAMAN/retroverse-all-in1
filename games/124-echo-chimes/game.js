/* =========================================================
   124 · ECHO CHIMES: game.js
   Listen to the hanging chimes, then ring them back.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the chimes
             → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'echo-chimes', font: '"Trebuchet MS", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. chimes: how many hang from the beam.
   start: notes in the first tune; each round adds one.
   rounds: tunes to echo. beat: seconds between notes.
   reverse: ring them back last-first.
   drift: the chimes trade places before you answer.
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Porch Breeze', chimes: 4, start: 2, rounds: 3, beat: 0.75, text: 'Listen and watch, then ring the same chimes in the same order. Each round adds one note.' },
  { name: 'Fifth Voice', chimes: 5, start: 2, rounds: 4, beat: 0.7, text: 'A fifth chime joins the beam. Each one has its own note, mark and number.' },
  { name: 'Rising Wind', chimes: 5, start: 3, rounds: 4, beat: 0.55, text: 'The wind picks up and the tunes come quicker.' },
  { name: 'Mirror Pond', chimes: 4, start: 2, rounds: 4, beat: 0.65, reverse: true, text: 'The pond gives echoes backwards: ring the LAST note first.' },
  { name: 'Six Bells', chimes: 6, start: 3, rounds: 4, beat: 0.55, text: 'Six chimes now. Humming the tune helps.' },
  { name: 'Drifting Cords', chimes: 5, start: 3, rounds: 4, beat: 0.55, drift: true, text: 'After each tune the chimes trade places. Follow the colour and mark, not the spot.' },
  { name: 'Seven Lanterns', chimes: 7, start: 3, rounds: 5, beat: 0.52, text: 'Seven chimes and longer tunes. Break them into small groups.' },
  { name: 'Deep Water', chimes: 6, start: 3, rounds: 4, beat: 0.55, reverse: true, text: 'Backwards again, with six voices.' },
  { name: 'Gusty Night', chimes: 6, start: 3, rounds: 5, beat: 0.46, drift: true, text: 'Quick tunes, and the cords tangle after every one.' },
  { name: 'Moon Festival', chimes: 8, start: 4, rounds: 5, beat: 0.44, text: 'All eight chimes. The longest tune is eight notes.' },
];
const EXTRA = {
  name: 'Endless Evening', score: true,
  level: { name: 'Endless Evening', chimes: 6, start: 2, rounds: Infinity, beat: 0.55 },
};
const starRules = () => ['Echo every tune', 'Make no more than 1 mistake', 'No mistakes and never ask to hear again'];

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
   The chimes
   --------------------------------------------------------- */
// One entry per chime: pitch (a pentatonic scale), colour and mark
const VOICES = [
  { freq: 262, color: '#e8705f', mark: 'circle' },
  { freq: 294, color: '#eda24a', mark: 'triangle' },
  { freq: 330, color: '#e9d25c', mark: 'square' },
  { freq: 392, color: '#8fcf6a', mark: 'diamond' },
  { freq: 440, color: '#55c7b4', mark: 'star' },
  { freq: 523, color: '#63a8ee', mark: 'cross' },
  { freq: 587, color: '#a58bea', mark: 'ring' },
  { freq: 659, color: '#ea83bd', mark: 'bars' },
];
const HEARTS = 3;
const HEAR_BUTTON = { x: 140, y: 636, w: 200, h: 52 };

let S = null;

const slotWidth = () => (W - 24) / S.n;
const slotX = (slot) => 12 + slotWidth() * (slot + 0.5);

function setupLevel(level) {
  const n = level.chimes;
  S = {
    level, n, order: [...Array(n).keys()], seq: [], round: 0, pos: 0, phase: 'ready', t: 0, next: 0,
    hearts: HEARTS, mistakes: 0, replays: 0, notes: 0, cursor: 0, keyboard: false, message: 'Get ready…',
    chimes: [], time: 0,
  };
  S.chimes = S.order.map((id) => ({ x: slotX(id), swing: 0, age: 9, glow: 0 }));
  while (S.seq.length < level.start) addNote();
}

/** Adds one note to the tune; never the same chime three times running. */
function addNote() {
  const s = S.seq;
  let id = Math.floor(random() * S.n);
  if (s.length > 1 && s[s.length - 1] === id && s[s.length - 2] === id) id = (id + 1) % S.n;
  s.push(id);
}

/** The chime that is right for the next tap. */
const expected = () => S.seq[S.level.reverse ? S.seq.length - 1 - S.pos : S.pos];

/** Makes chime `id` swing, glow and sound. */
function ring(id) {
  const c = S.chimes[id];
  c.swing = 1;
  c.age = 0;
  c.glow = 1;
  const f = VOICES[id].freq;
  sound.tone(f, 0.9, 'sine', 0.3);
  sound.tone(f * 2.76, 0.35, 'sine', 0.07);
  sound.tone(f * 2, 0.5, 'triangle', 0.05);
}

/** Starts playing the tune (the chimes return to their own places first). */
function listen() {
  S.order = [...Array(S.n).keys()];
  S.phase = 'listen';
  S.t = -0.4;
  S.next = 0;
  S.pos = 0;
  S.message = 'Listen…';
}

function answerTime() {
  S.phase = 'echo';
  S.message = S.level.reverse ? 'Your turn: backwards!' : 'Your turn';
  if (!S.level.drift) return;
  const old = S.order.join();
  do {
    for (let i = S.n - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [S.order[i], S.order[j]] = [S.order[j], S.order[i]];
    }
  } while (S.order.join() === old);
  S.message = 'They drifted! Your turn';
}

function score() { return S.notes * 10 + S.round * 50 + S.hearts * 100; }

/** A tap on chime `id` while answering. */
function strike(id) {
  if (S.phase !== 'echo') return;
  const right = id === expected();
  ring(id);
  const x = slotX(S.order.indexOf(id));
  if (!right) {
    S.mistakes++;
    S.hearts--;
    sound.noise(0.25, 0.2, 500);
    floatText('not that one', x, 150, '#ffc2b0');
    if (S.hearts <= 0) {
      endLevel({
        stars: 0, score: game.extra ? S.notes * 10 + S.round * 50 : 0,
        title: game.extra ? 'The evening ends' : 'The tune slipped away',
        reason: `You echoed ${S.round} tune${S.round === 1 ? '' : 's'}`,
      });
      return;
    }
    S.phase = 'oops';
    S.t = 0;
    S.message = 'Not quite. Listen again…';
    return;
  }
  S.pos++;
  S.notes++;
  burst(x, 330, VOICES[id].color, 6, 90);
  if (S.pos < S.seq.length) return;
  S.round++;
  if (S.round >= S.level.rounds) {
    const stars = S.mistakes === 0 && S.replays === 0 ? 3 : S.mistakes <= 1 ? 2 : 1;
    endLevel({ stars, score: score(), title: 'Beautifully echoed!', reason: `${S.mistakes} mistake${S.mistakes === 1 ? '' : 's'}, heard again ${S.replays} time${S.replays === 1 ? '' : 's'}` });
    return;
  }
  addNote();
  S.phase = 'praise';
  S.t = 0;
  S.message = 'Lovely! One more note…';
}

/** Plays the tune once more and starts the answer over. */
function hearAgain() {
  if (S.phase !== 'echo') return;
  S.replays++;
  listen();
}

function updateGame(dt) {
  S.time += dt;
  S.t += dt;
  if (S.phase === 'ready' && S.t >= 0.6) listen();
  else if (S.phase === 'listen') {
    const beat = S.level.beat;
    if (S.next < S.seq.length && S.t >= S.next * beat) ring(S.seq[S.next++]);
    else if (S.next >= S.seq.length && S.t >= S.seq.length * beat) answerTime();
  } else if (S.phase === 'praise' && S.t >= 1.2) listen();
  else if (S.phase === 'oops' && S.t >= 1.4) listen();
  S.chimes.forEach((c, id) => {
    c.age += dt;
    c.glow = Math.max(0, c.glow - dt * 2);
    c.swing = Math.max(0, c.swing - dt * 0.8);
    const to = slotX(S.order.indexOf(id));
    c.x = reduceMotion ? to : c.x + (to - c.x) * Math.min(1, dt * 9);
  });
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (/^[1-8]$/.test(key)) {
    const slot = Number(key) - 1;
    if (slot < S.n) { S.cursor = slot; strike(S.order[slot]); }
  } else if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'a' || key === 'd') {
    S.cursor = (S.cursor + (key === 'ArrowLeft' || key === 'a' ? S.n - 1 : 1)) % S.n;
    S.keyboard = true;
  } else if (key === 'Enter' || key === ' ') strike(S.order[S.cursor]);
  else if (key === 'h') hearAgain();
  else return false;
  return true;
}

function onPress() { /* every key is handled by onKey */ }

function onPointer(type, x, y) {
  if (type !== 'down') return;
  S.keyboard = false;
  const b = HEAR_BUTTON;
  if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { hearAgain(); return; }
  if (y < 110 || y > 560) return;
  const slot = Math.floor((x - 12) / slotWidth());
  if (slot >= 0 && slot < S.n) strike(S.order[slot]);
}

const hudValues = () => [
  ['Tune', S.level.rounds === Infinity ? S.round + 1 : `${Math.min(S.round + 1, S.level.rounds)}/${S.level.rounds}`],
  ['Notes', `${S.pos}/${S.seq.length}`],
  ['Hearts', '♥'.repeat(S.hearts) + '♡'.repeat(HEARTS - S.hearts)],
];

/* ---------------------------------------------------------
   Drawing: a garden at dusk
   --------------------------------------------------------- */
function label(c, text, x, y, size, color, max, weight = 'bold') {
  c.font = `${weight} ${size}px ${INFO.font}`;
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y, max);
}

function drawMark(c, mark, x, y, r) {
  c.beginPath();
  c.lineWidth = r * 0.45;
  c.strokeStyle = c.fillStyle;
  const poly = (points) => points.forEach(([px, py], i) => c[i ? 'lineTo' : 'moveTo'](x + px * r, y + py * r));
  if (mark === 'circle' || mark === 'ring') c.arc(x, y, mark === 'ring' ? r * 0.8 : r, 0, Math.PI * 2);
  else if (mark === 'triangle') poly([[0, -1.15], [1.1, 0.85], [-1.1, 0.85]]);
  else if (mark === 'square') c.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  else if (mark === 'diamond') poly([[0, -1.25], [1, 0], [0, 1.25], [-1, 0]]);
  else if (mark === 'star') poly(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2; const k = i % 2 ? 0.55 : 1.25; return [Math.cos(a) * k, Math.sin(a) * k]; }));
  else if (mark === 'cross') { c.rect(x - r, y - r * 0.32, r * 2, r * 0.64); c.rect(x - r * 0.32, y - r, r * 0.64, r * 2); }
  else { c.rect(x - r, y - r * 0.8, r * 2, r * 0.55); c.rect(x - r, y + r * 0.25, r * 2, r * 0.55); }
  if (mark === 'ring') c.stroke(); else c.fill();
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#171c46');
  sky.addColorStop(0.6, '#4a3566');
  sky.addColorStop(1, '#b0646a');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#fbeec2';
  circle(c, 400, 52, 26); c.fill();
  c.fillStyle = '#1b2049';
  circle(c, 389, 45, 22); c.fill();
  c.fillStyle = 'rgba(255,244,210,.7)';
  for (let i = 0; i < 40; i++) c.fillRect((i * 137) % W, (i * 71) % 300, 2, 2);
  // Hills
  c.fillStyle = '#2c2347';
  c.beginPath(); c.moveTo(0, H); c.lineTo(0, 590); c.quadraticCurveTo(130, 520, 270, 600); c.quadraticCurveTo(380, 540, W, 580); c.lineTo(W, H); c.fill();

  // The beam
  c.fillStyle = '#6b4330';
  roundRect(c, 4, 100, W - 8, 18, 9); c.fill();
  c.fillStyle = '#8a5a3f';
  c.fillRect(12, 102, W - 24, 4);

  const width = Math.min(58, slotWidth() - 8);
  S.chimes.forEach((chime, id) => {
    const v = VOICES[id];
    const sway = reduceMotion ? 0 : Math.sin(chime.age * 9) * 0.07 * chime.swing + Math.sin(time * 1.1 + id) * 0.008;
    const length = 316 - id * 22;
    c.save();
    c.translate(chime.x, 116);
    c.rotate(sway);
    c.strokeStyle = '#d9c6a0';
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 70); c.stroke();
    // A soft halo while the chime sounds
    if (chime.glow > 0) {
      c.globalAlpha = 0.45 * chime.glow;
      c.fillStyle = v.color;
      roundRect(c, -width / 2 - 8, 62, width + 16, length + 16, 18); c.fill();
      c.globalAlpha = 1;
    }
    c.fillStyle = v.color;
    roundRect(c, -width / 2, 70, width, length, 12); c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)';
    c.fillRect(-width / 2 + 6, 78, 6, length - 16);
    c.fillStyle = 'rgba(0,0,0,.22)';
    c.fillRect(width / 2 - 12, 78, 6, length - 16);
    c.strokeStyle = chime.glow > 0.05 ? '#fffbe8' : 'rgba(40,20,40,.6)';
    c.lineWidth = chime.glow > 0.05 ? 4 : 2;
    roundRect(c, -width / 2, 70, width, length, 12); c.stroke();
    c.fillStyle = '#2a1c33';
    drawMark(c, v.mark, 0, 70 + length / 2, Math.min(13, width * 0.26));
    c.restore();
  });

  // Number of each place, and the keyboard cursor
  for (let slot = 0; slot < S.n; slot++) {
    const x = slotX(slot);
    c.fillStyle = 'rgba(20,14,40,.75)';
    circle(c, x, 530, 17); c.fill();
    label(c, slot + 1, x, 531, 19, '#fdf1d0');
    if (S.keyboard && slot === S.cursor) {
      c.strokeStyle = '#fdf1d0';
      c.lineWidth = 3;
      circle(c, x, 530, 22); c.stroke();
    }
  }

  label(c, S.message, W / 2, 52, 25, '#fdf1d0', 300);
  if (S.level.reverse) label(c, '◀ last note first', W / 2, 80, 16, '#ffd59a');
  // One bead for every note of the tune
  const gap = Math.min(24, 420 / S.seq.length);
  for (let i = 0; i < S.seq.length; i++) {
    c.fillStyle = i < S.pos || (S.phase === 'listen' && i < S.next) ? '#ffd59a' : 'rgba(255,240,215,.25)';
    circle(c, W / 2 + (i - (S.seq.length - 1) / 2) * gap, 590, Math.min(7, gap * 0.4)); c.fill();
  }
  const b = HEAR_BUTTON;
  c.globalAlpha = S.phase === 'echo' ? 1 : 0.4;
  c.fillStyle = '#fdf1d0';
  roundRect(c, b.x, b.y, b.w, b.h, 26); c.fill();
  label(c, '♪ Hear again (H)', W / 2, b.y + b.h / 2 + 1, 19, '#3a2450', b.w - 20);
  c.globalAlpha = 1;
  c.textBaseline = 'alphabetic';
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
    if (key === 'p') { pauseGame(); return; }
    // Enter or Space on a focused button of the top bar presses that button
    if ((key === 'Enter' || key === ' ') && e.target.closest && e.target.closest('button')) return;
    if (!e.repeat && onKey(key)) e.preventDefault();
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
