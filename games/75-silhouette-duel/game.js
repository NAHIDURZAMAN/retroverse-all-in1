/* =========================================================
   75 · SILHOUETTE DUEL: game.js
   A duel of timing: read the wind-up, parry high or low at
   the last moment, and strike when the rival loses balance.
   Plain JavaScript and canvas, no libraries.

   Sections: rivals → helpers and sound → the duel → drawing
             → shared shell → input
   ========================================================= */
'use strict';

const W = 640;
const H = 420;
const INFO = { id: 'silhouette-duel', font: 'Georgia, "Noto Serif", "Times New Roman", serif' };

/* ---------------------------------------------------------
   Rivals. Each attacks in little phrases, one letter per blow:
     h high · l low · x heavy (step back!) · q/w quick high/low
     H/L held high/low (waits longer) · f feint: looks high, comes low · g looks low, comes high
   wind: seconds of wind-up · gap: rest between phrases · good/perfect: parry windows (s)
   poise: balance to break · marks: strikes needed · need: perfect parries for the third star
   --------------------------------------------------------- */
const rival = (name, weapon, text, sky, wind, gap, good, perfect, poise, marks, need, phrases) =>
  ({ name, weapon, text, sky, wind, gap, good, perfect, poise, marks, need, phrases });

const LEVELS = [
  rival('The Reed Walker', 'staff', 'Parry high (↑) or low (↓) just as the ring closes. When the rival reels, strike!', 0, 1.15, 1, 0.34, 0.15, 3, 2, 2, ['h', 'l']),
  rival('The Heron', 'spear', 'Pairs of blows. Each one needs its own parry.', 1, 1.05, 0.95, 0.32, 0.14, 4, 2, 3, ['h', 'l', 'hl', 'lh']),
  rival('The Ox', 'hammer', 'A red ring cannot be parried. Step back (←).', 2, 1.05, 0.9, 0.3, 0.14, 4, 3, 3, ['h', 'x', 'l', 'hx']),
  rival('The Twins of One', 'batons', 'Fast double taps follow each other closely.', 3, 0.92, 0.85, 0.28, 0.13, 5, 3, 4, ['qw', 'hh', 'l', 'wq', 'x']),
  rival('The Patient Moon', 'sabre', 'Some blows are held back. Watch the ring, not the clock.', 4, 0.95, 0.85, 0.27, 0.12, 5, 3, 4, ['H', 'L', 'hl', 'x', 'lH']),
  rival('The Paper Fox', 'fan', 'Feints: the ring can change its mind. Wait for the arrow to settle.', 5, 0.95, 0.85, 0.27, 0.12, 5, 3, 4, ['f', 'g', 'h', 'l', 'fh', 'x']),
  rival('The Tide', 'glaive', 'Long phrases of three. Keep your rhythm.', 1, 0.86, 0.8, 0.25, 0.11, 6, 3, 5, ['hlh', 'lhl', 'x', 'hhl', 'f']),
  rival('The Crow', 'batons', 'Quick, held and false blows, mixed together.', 2, 0.82, 0.75, 0.24, 0.11, 6, 4, 6, ['qwq', 'H', 'gl', 'x', 'wL', 'f']),
  rival('The Iron Gate', 'hammer', 'Heavy blows hide among light ones.', 4, 0.8, 0.72, 0.23, 0.1, 7, 4, 6, ['hxl', 'x', 'Lq', 'hlx', 'g', 'wwh']),
  rival('The Shadow Master', 'sabre', 'Everything at once. Breathe, watch, answer.', 5, 0.74, 0.66, 0.22, 0.1, 7, 5, 8, ['qwh', 'fx', 'gHl', 'Lhw', 'x', 'hlhl', 'ffq']),
];
const EXTRA = null;
const starRules = (level) => ['Win the duel', 'Lose no more than one of your three hearts', `Make at least ${level.need} perfect parries`];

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
   The duel
   S.phase: ready → rest → wind → (rest …) → opening → rest … → over
   --------------------------------------------------------- */
const GRACE = 0.05;               // a parry this little too late still counts
const DUEL = { ready: 1.4, over: 1.8, opening: 1.5 };

let S = null;

function setupLevel(level) {
  S = {
    level, phase: 'ready', t: DUEL.ready, hearts: 3, marks: level.marks, poise: level.poise, queue: [], blow: null, last: -1,
    perfects: 0, streak: 0, score: 0, time: 0, anim: null, animT: 0, lock: 0, guard: null, foe: null, foeT: 0, shake: 0,
    banner: 'Watch the wind-up', bannerT: DUEL.ready,
  };
}

function say(text, seconds = 0.8) {
  S.banner = text;
  S.bannerT = seconds;
}

/** What one letter of a phrase means. */
function makeBlow(letter, level) {
  const kind = 'hqHg'.includes(letter) ? 'high' : 'lwLf'.includes(letter) ? 'low' : 'heavy';
  const speed = 'qw'.includes(letter) ? 0.72 : 'HL'.includes(letter) ? 1.55 : 'fg'.includes(letter) ? 1.2 : letter === 'x' ? 1.15 : 1;
  const wind = level.wind * speed;
  const fake = letter === 'f' ? 'high' : letter === 'g' ? 'low' : null;
  return { kind, fake, held: 'HL'.includes(letter), wind, at: 0, result: null };
}

function nextBlow() {
  if (!S.queue.length) {
    let i = Math.floor(random() * S.level.phrases.length);
    if (i === S.last) i = (i + 1) % S.level.phrases.length;   // never the same phrase twice running
    S.last = i;
    S.queue = [...S.level.phrases[i]];
  }
  S.blow = makeBlow(S.queue.shift(), S.level);
  S.phase = 'wind';
  S.t = 0;
  sound.tone(S.blow.kind === 'heavy' ? 120 : S.blow.kind === 'high' ? 420 : 260, 0.12, 'triangle', 0.14);
}

/** What the ring shows right now: a feint tells the truth only for the second half. */
const shownKind = (blow, t) => (blow.fake && t < blow.wind * 0.55 ? blow.fake : blow.kind);

/** The player presses 'high', 'low', 'dodge' or 'strike'. */
function act(action) {
  if (game.state !== 'playing' || S.lock > 0 || S.phase === 'ready' || S.phase === 'over') return;
  S.anim = action;
  S.animT = 0;
  if (action === 'strike') { strikeNow(); return; }
  sound.noise(0.07, 0.08, 3000);
  const b = S.blow;
  const level = S.level;
  if (S.phase !== 'wind' || !b || b.result) { S.lock = 0.25; return; }
  const left = b.wind - S.t;
  const fits = action === 'dodge' || action === b.kind;
  if (left <= level.good && fits) {
    b.result = left <= level.perfect ? 'perfect' : 'good';
    b.how = action;
  } else {
    // Too early, or the wrong way: the guard is committed for a moment
    S.lock = 0.34;
    if (!fits && left <= level.good) b.wrong = true;
    else if (fits) say('Too soon', 0.45);
  }
}

function strikeNow() {
  if (S.phase === 'opening') {
    S.marks--;
    S.phase = 'rest';
    S.t = 1.2;
    S.lock = 0.5;
    S.foe = 'struck';
    S.foeT = 0;
    S.poise = S.level.poise;
    S.queue = [];
    S.score += 500;
    say(S.marks > 0 ? 'A clean strike!' : 'The duel is yours', 1);
    burst(420, 250, '#fff3c4', 24, 260, 4);
    S.shake = reduceMotion ? 0 : 8;
    sound.noise(0.25, 0.35, 1800);
    sound.tone(880, 0.3, 'triangle', 0.2, 1320);
    if (S.marks <= 0) endDuel(true);
    return;
  }
  // Striking at a rival who is ready leaves you open
  S.lock = 0.6;
  say('Not yet: break the balance first', 0.9);
  sound.tone(200, 0.15, 'sawtooth', 0.1, 120);
  if (S.phase === 'rest') S.t = Math.min(S.t, 0.15);
}

/** The blow arrives. */
function resolve() {
  const b = S.blow;
  S.foe = 'follow';
  S.foeT = 0;
  if (b.result) {
    const perfect = b.result === 'perfect';
    const dodged = b.how === 'dodge';
    // Stepping back is safe, but only unbalances a rival who swung the heavy blow
    const loss = dodged && b.kind !== 'heavy' ? -1 : perfect ? 2 : 1;
    S.poise = clamp(S.poise - loss, 0, S.level.poise);
    if (perfect) { S.perfects++; S.streak++; S.score += 100 * Math.min(5, S.streak); } else { S.streak = 0; S.score += 40; }
    say(dodged ? (perfect ? 'Perfect step!' : 'Stepped away') : perfect ? 'Perfect parry!' : 'Parried', 0.6);
    if (!dodged) {
      const y = b.kind === 'high' ? 215 : 300;
      burst(320, y, perfect ? '#fff3c4' : '#ffb26b', perfect ? 18 : 7, perfect ? 240 : 150, 4);
      sound.tone(perfect ? 1500 : 900, perfect ? 0.22 : 0.09, 'triangle', 0.22, perfect ? 1100 : 500);
      sound.noise(0.08, 0.2, 4000);
      S.shake = reduceMotion || !perfect ? 0 : 4;
    }
    if (S.poise <= 0) {
      S.phase = 'opening';
      S.t = DUEL.opening;
      S.lock = 0;
      S.queue = [];
      S.foe = 'reel';
      say('Opening! Strike!', DUEL.opening);
      sound.tone(330, 0.4, 'sine', 0.2, 660);
      return;
    }
  } else {
    S.hearts--;
    S.streak = 0;
    S.queue = [];
    S.anim = 'hurt';
    S.animT = 0;
    S.lock = 0.6;
    say(b.kind === 'heavy' ? 'Heavy blows: step back' : b.wrong ? 'Wrong height' : 'Hit!', 0.9);
    burst(205, b.kind === 'low' ? 310 : 230, '#ff6b4a', 14, 170, 4);
    S.shake = reduceMotion ? 0 : 10;
    sound.noise(0.25, 0.4, 600);
    sound.tone(150, 0.3, 'sine', 0.3, 60);
    if (S.hearts <= 0) { endDuel(false); return; }
  }
  S.phase = 'rest';
  S.t = S.queue.length ? 0.16 : S.level.gap * (0.8 + random() * 0.5);
}

function endDuel(won) {
  S.phase = 'over';
  S.t = DUEL.over;
  S.won = won;
  if (won) S.score += S.hearts * 300;
  else say('You yield', DUEL.over);
}

function updateGame(dt) {
  S.time += dt;
  S.animT += dt;
  S.foeT += dt;
  S.lock = Math.max(0, S.lock - dt);
  S.bannerT -= dt;
  S.shake = Math.max(0, S.shake - dt * 30);
  if (S.anim && S.animT > (S.anim === 'hurt' || S.anim === 'strike' ? 0.5 : 0.3)) S.anim = null;

  if (S.phase === 'wind') {
    S.t += dt;
    if (S.t >= S.blow.wind + (S.blow.result ? 0 : GRACE)) resolve();
    return;
  }
  S.t -= dt;
  if (S.t > 0) return;
  if (S.phase === 'ready' || S.phase === 'rest') nextBlow();
  else if (S.phase === 'opening') {
    S.poise = Math.ceil(S.level.poise / 2);
    S.phase = 'rest';
    S.t = 0.6;
    S.foe = null;
    say('The chance passed', 0.8);
  } else if (S.phase === 'over') {
    const L = S.level;
    endLevel({
      stars: S.won ? starsFor(S.hearts, S.perfects, L.need) : 0, score: S.score,
      title: S.won ? 'The rival bows' : 'Rise and try again',
      reason: `${S.perfects} perfect ${S.perfects === 1 ? 'parry' : 'parries'}, ${Math.max(0, S.hearts)} of 3 hearts left`,
    });
  }
}

const starsFor = (hearts, perfects, need) => 1 + (hearts >= 2 ? 1 : 0) + (perfects >= need ? 1 : 0);

const hudValues = () => [['Hearts', '♥'.repeat(Math.max(0, S.hearts)) || '–'], ['Perfect', S.perfects], ['Score', S.score], ['Rival', '◆'.repeat(Math.max(0, S.marks)) || '–']];

/* ---------------------------------------------------------
   Drawing: black paper-cut figures against a painted sky.
   Poses give the hips, chest, head, hands, feet and the
   angle of the weapon.
   --------------------------------------------------------- */
const INK = '#0d0a12';
const SKIES = [
  ['#ffd9a0', '#f08a5d', '#fff1cf'], ['#bfe3e0', '#5f9ea0', '#f4fff9'], ['#f6b0a0', '#a23b62', '#ffe2b8'],
  ['#c9d6ff', '#6a74b8', '#ffffff'], ['#4a3f78', '#171433', '#e9e4ff'], ['#e8c2ff', '#57306b', '#fff0d0'],
];
const WEAPONS = {
  staff: { len: 112, back: 46, width: 6 }, spear: { len: 122, back: 38, width: 5, tip: 'point' }, hammer: { len: 82, back: 14, width: 7, tip: 'head' },
  batons: { len: 46, back: 6, width: 7, twin: true }, sabre: { len: 84, back: 12, width: 5, tip: 'curve' }, fan: { len: 34, back: 4, width: 4, tip: 'fan' },
  glaive: { len: 100, back: 40, width: 6, tip: 'blade' },
};

function joint(ax, ay, bx, by, len, bend) {
  const dist = Math.hypot(bx - ax, by - ay) || 0.01;
  const d = Math.min(dist, len * 2 - 0.1);
  const h = Math.sqrt(Math.max(0, len * len - d * d / 4));
  const ux = (bx - ax) / dist;
  const uy = (by - ay) / dist;
  return [ax + ux * d / 2 - uy * h * bend, ay + uy * d / 2 + ux * h * bend, ax + ux * d, ay + uy * d];
}

function limb(c, a, b, len, bend, width) {
  const [mx, my, ex, ey] = joint(a[0], a[1], b[0], b[1], len, bend);
  c.lineWidth = width;
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(mx, my); c.lineTo(ex, ey); c.stroke();
  return [ex, ey];
}

// a = angle of the weapon in radians (0 points at the opponent, negative is up)
const BASE = { hip: [0, -68], chest: [2, -108], head: [5, -135], hf: [32, -92], hb: [14, -90], ff: [30, 0], fb: [-28, 0], a: -0.7 };
const POSE = {
  windHigh: { chest: [-8, -108], head: [-7, -135], hf: [-6, -154], hb: [-18, -146], a: -2.5 },
  windLow: { hip: [-6, -54], chest: [-10, -92], head: [-8, -119], hf: [-30, -62], hb: [-38, -68], a: 2.7 },
  windHeavy: { hip: [-14, -58], chest: [-30, -92], head: [-30, -119], hf: [-46, -112], hb: [-52, -102], ff: [22, 0], fb: [-44, 0], a: -3.0 },
  hitHigh: { hip: [12, -66], chest: [30, -100], head: [38, -125], hf: [72, -122], hb: [46, -108], ff: [58, 0], a: 0.05 },
  hitLow: { hip: [10, -52], chest: [28, -84], head: [38, -108], hf: [70, -44], hb: [46, -58], ff: [58, 0], a: 0.35 },
  hitHeavy: { hip: [18, -52], chest: [42, -78], head: [54, -100], hf: [80, -48], hb: [58, -62], ff: [66, 0], a: 0.5 },
  high: { hf: [38, -140], hb: [14, -130], a: -0.25 },
  low: { hip: [0, -52], chest: [2, -90], head: [6, -117], hf: [40, -46], hb: [20, -54], a: 0.55 },
  dodge: { hip: [-40, -60], chest: [-56, -98], head: [-58, -124], hf: [-26, -96], hb: [-70, -82], ff: [-6, 0], fb: [-70, 0], a: -1 },
  strike: { hip: [40, -54], chest: [68, -88], head: [78, -113], hf: [118, -98], hb: [52, -76], ff: [94, 0], fb: [-16, 0], a: -0.05 },
  hurt: { chest: [-24, -102], head: [-34, -126], hf: [-4, -70], hb: [-46, -76], a: 1.2 },
  reel: { hip: [-8, -60], chest: [-30, -92], head: [-42, -114], hf: [-18, -54], hb: [-52, -110], fb: [-50, 0], a: 1.9 },
  kneel: { hip: [-6, -34], chest: [0, -72], head: [10, -96], hf: [30, -30], hb: [-8, -36], ff: [30, 0], fb: [-40, -2], a: 1.45 },
};

const poseOf = (name) => ({ ...BASE, ...(POSE[name] || {}) });
function mixPose(a, b, k) {
  const out = { a: lerp(a.a, b.a, k) };
  for (const key in a) if (key !== 'a') out[key] = [lerp(a[key][0], b[key][0], k), lerp(a[key][1], b[key][1], k)];
  return out;
}
const ease = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
const HEIGHT = { high: 'High', low: 'Low', heavy: 'Heavy' };

/** The rival's pose follows the duel. */
function rivalPose() {
  const base = poseOf();
  if (S.phase === 'wind') {
    const b = S.blow;
    const kind = HEIGHT[shownKind(b, S.t)];
    const out = poseOf('hit' + HEIGHT[b.kind]);
    const swing = 0.11;
    let p = mixPose(base, poseOf('wind' + kind), ease(S.t / (b.wind * 0.45)));
    if (S.t > b.wind - swing) p = mixPose(p, out, ease((S.t - b.wind + swing) / swing));
    return p;
  }
  if (S.phase === 'over' && S.won) return poseOf('kneel');
  if (S.phase === 'opening') return poseOf('reel');
  if (S.foe === 'struck' && S.foeT < 0.6) return poseOf('hurt');
  if (S.foe === 'follow' && S.blow && S.foeT < 0.35) return mixPose(poseOf('hit' + HEIGHT[S.blow.kind]), base, ease((S.foeT - 0.1) / 0.25));
  return base;
}

function heroPose() {
  if (S.phase === 'over' && !S.won) return poseOf('kneel');
  if (!S.anim) return poseOf();
  const len = S.anim === 'hurt' || S.anim === 'strike' ? 0.5 : 0.3;
  const k = S.animT < len * 0.6 ? ease(S.animT / 0.05) : ease((len - S.animT) / (len * 0.4));
  return mixPose(poseOf(), poseOf(S.anim), k);
}

function drawWeapon(c, w, hx, hy, a) {
  c.save();
  c.translate(hx, hy);
  c.rotate(a);
  c.lineWidth = w.width;
  c.beginPath(); c.moveTo(-w.back, 0);
  if (w.tip === 'curve') c.quadraticCurveTo(w.len * 0.6, 2, w.len, -14);
  else c.lineTo(w.len, 0);
  c.stroke();
  if (w.tip === 'point') { c.beginPath(); c.moveTo(w.len + 22, 0); c.lineTo(w.len - 4, -8); c.lineTo(w.len - 4, 8); c.fill(); }
  if (w.tip === 'head') c.fillRect(w.len - 14, -20, 30, 40);
  if (w.tip === 'blade') { c.beginPath(); c.moveTo(w.len - 16, 0); c.quadraticCurveTo(w.len + 8, -26, w.len + 30, -12); c.quadraticCurveTo(w.len + 14, 6, w.len - 16, 4); c.fill(); }
  if (w.tip === 'fan') { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, w.len + 18, -0.8, 0.8); c.fill(); }
  c.restore();
}

function drawFigure(c, x, dir, p, weapon, hero) {
  const w = WEAPONS[weapon];
  c.save();
  c.translate(x, 366);
  c.scale(dir, 1);
  c.strokeStyle = c.fillStyle = INK;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const [hx, hy] = p.hip;
  const [cx, cy] = p.chest;
  const back = limb(c, [cx - 4, cy + 4], p.hb, 26, 1, 9);
  if (w.twin) drawWeapon(c, w, back[0], back[1], p.a - 0.6);
  limb(c, [hx - 4, hy], p.fb, 36, -1, 13);
  limb(c, [hx + 4, hy], p.ff, 36, -1, 13);
  // Robe: a tapered shape from the shoulders to the hips
  c.beginPath(); c.moveTo(cx - 13, cy); c.quadraticCurveTo(cx, cy - 12, cx + 12, cy); c.lineTo(hx + 17, hy + 8); c.lineTo(hx - 20, hy + 14); c.closePath(); c.fill();
  c.lineWidth = 8; c.beginPath(); c.moveTo(cx, cy); c.lineTo(p.head[0], p.head[1] + 8); c.stroke();
  const [ex, ey] = p.head;
  circle(c, ex, ey, 13); c.fill();
  if (hero) {
    // A trailing scarf tells the two shapes apart
    c.strokeStyle = '#ff6b4a'; c.lineWidth = 6;
    const wave = reduceMotion ? 0 : Math.sin(S.time * 4) * 7;
    c.beginPath(); c.moveTo(cx + 4, cy - 8); c.quadraticCurveTo(cx - 26, cy - 22 + wave, cx - 52, cy - 8 - wave); c.stroke();
    c.strokeStyle = INK;
  } else {
    // A wide straw hat
    c.beginPath(); c.moveTo(ex - 27, ey - 5); c.lineTo(ex, ey - 27); c.lineTo(ex + 27, ey - 5); c.closePath(); c.fill();
  }
  const front = limb(c, [cx + 4, cy + 2], p.hf, 26, 1, 9);
  drawWeapon(c, w, front[0], front[1], p.a);
  c.restore();
}

function drawSky(c, level) {
  const [top, bottom, moon] = SKIES[level.sky];
  const g = c.createLinearGradient(0, 0, 0, 370);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  c.fillStyle = g; c.fillRect(-12, -12, W + 24, H + 24);
  c.fillStyle = moon; c.globalAlpha = 0.9; circle(c, 320, 205, 112); c.fill(); c.globalAlpha = 1;
  // Far hills and bamboo, lighter than the fighters
  c.fillStyle = 'rgba(30,14,40,.28)';
  c.beginPath(); c.moveTo(-12, 366); c.quadraticCurveTo(100, 250, 250, 345); c.quadraticCurveTo(420, 270, 660, 340); c.lineTo(660, 366); c.fill();
  c.strokeStyle = 'rgba(30,14,40,.4)';
  for (const [x, h, lean] of [[24, 320, 10], [52, 250, -6], [596, 290, -12], [622, 345, 4]]) {
    const sway = reduceMotion ? 0 : Math.sin(S.time * 0.8 + x) * 5;
    c.lineWidth = 7; c.beginPath(); c.moveTo(x, 366); c.quadraticCurveTo(x, 366 - h / 2, x + lean + sway, 366 - h); c.stroke();
    c.lineWidth = 3;
    for (let y = 366 - h; y < 250; y += 48) { c.beginPath(); c.moveTo(x + lean * 0.5, y + 24); c.lineTo(x + lean * 0.5 + (x < 320 ? 30 : -30), y + 8 + sway); c.stroke(); }
  }
  c.fillStyle = INK; c.fillRect(-12, 364, W + 24, H - 350);
}

/** The ring that closes on the moment to answer. Its shape tells the kind, not only its colour. */
function drawCue(c) {
  if (S.phase !== 'wind') return;
  const b = S.blow;
  const kind = shownKind(b, S.t);
  const x = 300;
  const y = kind === 'high' ? 215 : kind === 'low' ? 318 : 266;
  const left = Math.max(0, b.wind - S.t);
  const color = kind === 'heavy' ? '#e5202e' : kind === 'high' ? '#fff3c4' : '#9ff0ff';
  const ring = (r, width, col) => { c.strokeStyle = col; c.lineWidth = width; circle(c, x, y, r); c.stroke(); };
  ring(24, 8, INK);
  ring(24, 3, color);
  // The closing ring
  const r = 24 + Math.min(1.2, left) * 70;
  ring(r, 6, 'rgba(13,10,18,.7)');
  ring(r, 3, color);
  if (left <= S.level.good) ring(31, 3, '#fff');
  c.fillStyle = INK; circle(c, x, y, 20); c.fill();
  c.strokeStyle = color; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath();
  if (kind === 'high') { c.moveTo(x - 10, y + 4); c.lineTo(x, y - 8); c.lineTo(x + 10, y + 4); }
  else if (kind === 'low') { c.moveTo(x - 10, y - 4); c.lineTo(x, y + 8); c.lineTo(x + 10, y - 4); }
  else { c.moveTo(x - 8, y - 8); c.lineTo(x + 8, y + 8); c.moveTo(x + 8, y - 8); c.lineTo(x - 8, y + 8); }
  c.stroke();
}

function label(c, text, x, y, size, align = 'center') {
  c.font = 'bold ' + size + 'px ' + INFO.font;
  c.textAlign = align;
  c.lineWidth = 5; c.strokeStyle = INK; c.lineJoin = 'round';
  c.strokeText(text, x, y);
  c.fillStyle = '#fff6e4'; c.fillText(text, x, y);
}

function drawGame(c, time) {
  c.save();
  if (S.shake > 0 && game.state === 'playing') c.translate(Math.sin(time * 90) * S.shake, 0);
  drawSky(c, S.level);
  drawFigure(c, 205, 1, heroPose(), 'sabre', true);
  drawFigure(c, 435, -1, rivalPose(), S.level.weapon, false);
  c.restore();
  drawCue(c);

  // Hearts, rival marks and the rival's balance
  label(c, '♥'.repeat(Math.max(0, S.hearts)) + '♡'.repeat(3 - Math.max(0, S.hearts)), 18, 34, 26, 'left');
  label(c, S.level.name, W - 18, 28, 18, 'right');
  label(c, '◆'.repeat(Math.max(0, S.marks)) + '◇'.repeat(S.level.marks - Math.max(0, S.marks)), W - 18, 52, 18, 'right');
  c.fillStyle = INK; c.fillRect(W - 222, 62, 206, 12);
  c.fillStyle = S.phase === 'opening' ? '#fff' : '#ffb26b';
  c.fillRect(W - 219, 65, 200 * S.poise / S.level.poise, 6);
  label(c, 'balance', W - 228, 74, 13, 'right');
  if (game.state === 'playing' || game.state === 'ending') {
    if (S.bannerT > 0) label(c, S.banner, W / 2, 118, 26);
    if (S.phase === 'opening') label(c, 'STRIKE →', W / 2, 266, 30);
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
   Input: keyboard, on-screen buttons and the picture itself
   --------------------------------------------------------- */
const KEY_MAP = {
  ArrowUp: 'high', w: 'high', ArrowDown: 'low', s: 'low', ArrowLeft: 'dodge', a: 'dodge',
  ArrowRight: 'strike', d: 'strike', ' ': 'strike', Enter: 'strike',
};

function releaseControls() {
  document.querySelectorAll('.touch-btn.held').forEach((b) => b.classList.remove('held'));
}

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  sound.init();
  if (key === 'Escape') { goBack(); return; }
  if (key === 'm') { if (!e.repeat) toggleSound(); return; }
  if (game.state === 'playing') {
    if (KEY_MAP[key]) { e.preventDefault(); if (!e.repeat) act(KEY_MAP[key]); return; }
    if (key === 'p') pauseGame();
    if (key === 'r' && !e.repeat) restart();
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

document.querySelectorAll('.touch-btn').forEach((b) => {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.init();
    if (game.state !== 'playing') return;
    b.classList.add('held');
    act(b.dataset.control);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => b.addEventListener(type, () => b.classList.remove('held')));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
});

/** Which action a tap on the picture means: left side steps back, right side strikes, middle parries. */
const zoneAt = (x, y) => (x < W * 0.25 ? 'dodge' : x > W * 0.72 ? 'strike' : y < 265 ? 'high' : 'low');

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.init();
  const box = canvas.getBoundingClientRect();
  act(zoneAt((e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H));
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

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
