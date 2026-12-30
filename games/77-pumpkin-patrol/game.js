/* =========================================================
   77 · PUMPKIN PATROL: game.js
   Guard the patch: toss pumpkin seeds at silly sleepwalking
   zombies until they nod off. No blood, only snores and candy.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the patch
             → farmer, seeds and zombies → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'pumpkin-patrol', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels
     waves: who comes, wave by wave. s shuffler · q quick one · h hopper · b big one · K the Mayor
     bales: hay bales [x, y, radius] that block walking and seeds
     gap: seconds between two arrivals · par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Frost', text: 'Walk, toss seeds, and keep your distance.', gap: 1.3, par: 40, bales: [], waves: ['sssss', 'sssssss'] },
  { name: 'Hay Stacks', text: 'Hay bales stop zombies, and seeds too.', gap: 1.15, par: 50, bales: [[130, 240, 34], [350, 470, 34]], waves: ['sssss', 'ssssss', 'sssssss'] },
  { name: 'Quick Feet', text: 'Some of them drank coffee. Watch the small green ones.', gap: 1.1, par: 55, bales: [[240, 350, 40]], waves: ['sssqs', 'sqsqsqs', 'qqsssqqs'] },
  { name: 'Candy Rain', text: 'Napping zombies drop treats. Walk over them to use them.', gap: 0.9, par: 60, bales: [[110, 180, 28], [370, 180, 28], [110, 520, 28], [370, 520, 28]], waves: ['ssssssss', 'sqssqssqs', 'qsqsqsqsss'] },
  { name: 'Bunny Hop', text: 'Purple hoppers wait, then leap.', gap: 1.05, par: 65, bales: [[240, 200, 34], [240, 500, 34]], waves: ['sshss', 'shqshqs', 'hhsssqqh'] },
  { name: 'Big Fellows', text: 'The big ones take a lot of seeds. Keep circling.', gap: 1.1, par: 75, bales: [[100, 350, 36], [380, 350, 36]], waves: ['ssbss', 'qqsbsqq', 'bsshssb'] },
  { name: 'Narrow Rows', text: 'Two rows of hay. Lead the crowd around them.', gap: 0.95, par: 75, bales: [[150, 170, 28], [150, 290, 28], [150, 410, 28], [330, 290, 28], [330, 410, 28], [330, 530, 28]], waves: ['ssqssqss', 'hshshsqq', 'sbsqqsbs'] },
  { name: 'Coffee Break', text: 'Nobody is slow tonight.', gap: 0.8, par: 60, bales: [[240, 350, 30]], waves: ['qqqqqq', 'qhqhqhqh', 'qqqbqqqb'] },
  { name: 'Moonless Night', text: 'A long, busy night. Save your treats.', gap: 0.75, par: 90, bales: [[130, 180, 30], [350, 260, 30], [130, 440, 30], [350, 540, 30]], waves: ['sssqqsss', 'hhbshhbs', 'qqqsbsqqq', 'bsbhqhbsb'] },
  { name: 'The Sleepy Mayor', text: 'The Mayor will not nap easily. His friends come with him.', gap: 0.9, par: 110, bales: [[120, 230, 32], [360, 470, 32]], waves: ['ssqqhhss', 'bqqqqbhh', 'Kssqsshsqs'] },
];
const EXTRA = null;
const starRules = (level) => ['Get every zombie to nap', 'Lose no more than one heart', `Finish in ${formatTime(level.par)} or faster`];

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
   The patch
   --------------------------------------------------------- */
const HEARTS = 4;
const ME = 13;                                   // radius of the farmer
const KINDS = {
  s: { hp: 2, speed: 40, r: 15, color: '#8fbf7f', points: 10 },
  q: { hp: 1, speed: 82, r: 12, color: '#b6e36a', points: 15 },
  h: { hp: 3, speed: 34, r: 14, color: '#b79ce0', points: 25 },
  b: { hp: 8, speed: 30, r: 24, color: '#6fa89a', points: 50 },
  K: { hp: 50, speed: 30, r: 36, color: '#9fb36b', points: 500 },
};
const TREATS = {
  heart: { color: '#ff6b8b', sign: '♥', say: 'A heart!', weight: 2 },
  triple: { color: '#ffd166', sign: '⁂', say: 'Triple seeds', weight: 3 },
  rapid: { color: '#7bdff2', sign: '»', say: 'Fast hands', weight: 3 },
  pie: { color: '#ff9f45', sign: '✹', say: 'Pie splash!', weight: 2 },
};
let S = null;

function setupLevel(level) {
  S = {
    level, me: { x: W / 2, y: H / 2 + (level.bales.some((b) => Math.hypot(b[0] - W / 2, b[1] - H / 2) < 60) ? 100 : 0), face: -Math.PI / 2 },
    zombies: [], seeds: [], treats: [], nappers: [], hearts: HEARTS, lost: 0, safe: 0, score: 0, time: 0,
    wave: 0, queue: level.waves[0], next: 1, pause: 0, cool: 0, triple: 0, rapid: 0, sinceTreat: 0,
    total: level.waves.join('').length, napped: 0, stick: null, mouse: null, mouseDown: false,
  };
}

/* ---------------------------------------------------------
   Farmer, seeds and zombies
   --------------------------------------------------------- */
/** Adds one zombie at the edge of the patch, away from the farmer. It climbs out for a moment first. */
function spawnZombie(type) {
  let x = 0, y = 0;
  for (let tries = 0; tries < 20; tries++) {
    const side = Math.floor(random() * 4);
    x = side === 0 ? 24 : side === 1 ? W - 24 : rand(30, W - 30);
    y = side === 2 ? 40 : side === 3 ? H - 30 : rand(50, H - 40);
    if (Math.hypot(x - S.me.x, y - S.me.y) > 190) break;
  }
  const k = KINDS[type];
  const z = { type, x, y, hp: k.hp, r: k.r, wake: 0.8, flash: 0, t: rand(0, 6), side: random() < 0.5 ? -1 : 1 };
  S.zombies.push(z);
  return z;
}

/** Keeps a round thing inside the patch and out of the hay. */
function collide(p, r) {
  for (const [bx, by, br] of S.level.bales) {
    const dx = p.x - bx, dy = p.y - by;
    const d = Math.hypot(dx, dy) || 1;
    if (d < br + r) { p.x = bx + (dx / d) * (br + r); p.y = by + (dy / d) * (br + r); }
  }
  p.x = clamp(p.x, r + 6, W - r - 6);
  p.y = clamp(p.y, r + 24, H - r - 6);
}

/** True when no hay bale is between two points. */
function clearShot(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = dx * dx + dy * dy || 1;
  return S.level.bales.every(([x, y, r]) => {
    const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / len, 0, 1);
    return Math.hypot(a.x + dx * t - x, a.y + dy * t - y) > r + 3;
  });
}

/** The nearest zombie, preferring one the farmer can actually reach. */
function nearest() {
  let best = null, score = Infinity;
  for (const z of S.zombies) {
    if (z.wake > 0.4) continue;
    const s = Math.hypot(z.x - S.me.x, z.y - S.me.y) + (clearShot(S.me, z) ? 0 : 1000);
    if (s < score) { score = s; best = z; }
  }
  return best;
}

function toss() {
  const touch = S.stick !== null;
  const mouse = S.mouseDown && S.mouse;
  if (!touch && !mouse && !keys.fire) return;
  if (S.cool > 0) return;
  const target = mouse ? S.mouse : nearest();
  if (!target) return;
  S.cool = S.rapid > 0 ? 0.13 : 0.28;
  const angle = Math.atan2(target.y - S.me.y, target.x - S.me.x);
  S.me.face = angle;
  for (const turn of S.triple > 0 ? [-0.22, 0, 0.22] : [0]) {
    S.seeds.push({ x: S.me.x, y: S.me.y, vx: Math.cos(angle + turn) * 430, vy: Math.sin(angle + turn) * 430, life: 1.1 });
  }
  sound.tone(720, 0.05, 'triangle', 0.08, 360);
}

function moveFarmer(dt) {
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (!dx && !dy && S.stick) {
    dx = (S.stick.x - S.stick.fromX) / 36;
    dy = (S.stick.y - S.stick.fromY) / 36;
  }
  const d = Math.hypot(dx, dy);
  if (d < 0.15) return;
  const k = (150 * dt) / Math.max(1, d);
  S.me.x += dx * k;
  S.me.y += dy * k;
  S.me.face = Math.atan2(dy, dx);
  collide(S.me, ME);
}

function moveZombie(z, dt) {
  z.t += dt;
  z.flash = Math.max(0, z.flash - dt * 6);
  if (z.wake > 0) { z.wake -= dt; return; }
  const k = KINDS[z.type];
  let speed = k.speed;
  if (z.type === 'h') speed = z.t % 2 < 1.4 ? 14 : 150;                 // wait, then leap
  const dx = S.me.x - z.x, dy = S.me.y - z.y;
  const d = Math.hypot(dx, dy) || 1;
  let ax = dx / d, ay = dy / d;
  // Walk around hay: near a bale, turn sideways
  for (const [bx, by, br] of S.level.bales) {
    const ox = z.x - bx, oy = z.y - by;
    const od = Math.hypot(ox, oy) || 1;
    if (od < br + z.r + 10 && ox * ax + oy * ay < 0) {
      const turn = (-oy * ax + ox * ay) >= 0 ? 1 : -1;
      ax += (-oy / od) * turn * 1.6;
      ay += (ox / od) * turn * 1.6;
    }
  }
  const n = Math.hypot(ax, ay) || 1;
  const wobble = Math.sin(z.t * 3) * 0.35 * z.side;
  z.x += ((ax / n) - (ay / n) * wobble) * speed * dt;
  z.y += ((ay / n) + (ax / n) * wobble) * speed * dt;
  collide(z, z.r);
}

function hurtZombie(z, damage) {
  z.hp -= damage;
  z.flash = 1;
  if (z.hp > 0) { sound.tone(240, 0.05, 'square', 0.07); return; }
  const at = S.zombies.indexOf(z);
  if (at < 0) return;
  S.zombies.splice(at, 1);
  S.napped++;
  S.score += KINDS[z.type].points;
  S.nappers.push({ x: z.x, y: z.y, r: z.r, color: KINDS[z.type].color, life: 1.6 });
  burst(z.x, z.y, pick(['#ffd166', '#ff6b8b', '#7bdff2']), 10, 130, 5);
  sound.tone(420, 0.3, 'sine', 0.16, 140);
  S.sinceTreat++;
  if (z.type !== 'K' && (random() < 0.12 || S.sinceTreat > 8)) { S.sinceTreat = 0; S.treats.push({ x: z.x, y: z.y, kind: pickTreat(), life: 9 }); }
}

function pickTreat() {
  if (S.hearts <= 2 && random() < 0.5) return 'heart';
  let r = random() * Object.values(TREATS).reduce((a, t) => a + t.weight, 0);
  for (const kind in TREATS) if ((r -= TREATS[kind].weight) < 0) return kind;
  return 'rapid';
}

function takeTreat(kind) {
  floatText(TREATS[kind].say, clamp(S.me.x, 70, W - 70), S.me.y - 24, TREATS[kind].color);
  sound.tone(520, 0.2, 'sine', 0.2, 1040);
  S.score += 20;
  if (kind === 'heart') S.hearts = Math.min(HEARTS, S.hearts + 1);
  if (kind === 'triple') S.triple = 9;
  if (kind === 'rapid') S.rapid = 9;
  if (kind === 'pie') {
    sound.noise(0.35, 0.4, 800);
    burst(S.me.x, S.me.y, '#ff9f45', 34, 320, 7);
    for (const z of S.zombies.filter((o) => Math.hypot(o.x - S.me.x, o.y - S.me.y) < 170)) hurtZombie(z, 6);
  }
}

function bump(z) {
  S.hearts--;
  S.lost++;
  S.safe = 1.4;
  sound.tone(220, 0.3, 'sawtooth', 0.18, 90);
  floatText('Ouch!', S.me.x, S.me.y - 24, '#ff8fab');
  // Everybody nearby is pushed back, so there is room to get away
  for (const o of S.zombies) {
    const dx = o.x - S.me.x, dy = o.y - S.me.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 90) { o.x += (dx / d) * 55; o.y += (dy / d) * 55; collide(o, o.r); }
  }
  if (S.hearts <= 0) endLevel({ stars: 0, score: S.score, title: 'Tickled out!', reason: `${S.total - S.napped} zombies were still up` });
}

function updateGame(dt) {
  S.time += dt;
  for (const k of ['cool', 'triple', 'rapid', 'safe']) S[k] = Math.max(0, S[k] - dt);
  moveFarmer(dt);
  toss();

  // Arrivals, one wave after another
  if (S.queue.length) {
    if ((S.next -= dt) <= 0) {
      S.next = S.level.gap;
      spawnZombie(S.queue[0]);
      S.queue = S.queue.slice(1);
    }
  } else if (!S.zombies.length && S.wave + 1 < S.level.waves.length) {
    if (S.pause <= 0) S.pause = 1.8;
    if ((S.pause -= dt) <= 0) { S.pause = 0; S.queue = S.level.waves[++S.wave]; S.next = 0.2; sound.tone(392, 0.25, 'triangle', 0.2, 587); }
  }

  for (const z of S.zombies) moveZombie(z, dt);
  // Zombies shove each other apart a little
  for (let i = 0; i < S.zombies.length; i++) {
    for (let j = i + 1; j < S.zombies.length; j++) {
      const a = S.zombies[i], b = S.zombies[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const over = a.r + b.r - d;
      if (over > 0) { a.x -= (dx / d) * over * 0.3; a.y -= (dy / d) * over * 0.3; b.x += (dx / d) * over * 0.3; b.y += (dy / d) * over * 0.3; }
    }
  }

  for (const s of S.seeds) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (S.level.bales.some(([x, y, r]) => Math.hypot(s.x - x, s.y - y) < r)) s.life = 0;
    if (s.life <= 0) continue;
    const hit = S.zombies.find((z) => z.wake <= 0.4 && Math.hypot(s.x - z.x, s.y - z.y) < z.r + 4);
    if (hit) { s.life = 0; hurtZombie(hit, 1); }
  }
  S.seeds = S.seeds.filter((s) => s.life > 0 && s.x > 0 && s.x < W && s.y > 0 && s.y < H);

  for (const t of S.treats) {
    t.life -= dt;
    if (Math.hypot(t.x - S.me.x, t.y - S.me.y) < ME + 14) { t.life = 0; takeTreat(t.kind); }
  }
  S.treats = S.treats.filter((t) => t.life > 0);
  for (const n of S.nappers) n.life -= dt;
  S.nappers = S.nappers.filter((n) => n.life > 0);

  if (S.safe <= 0) {
    const z = S.zombies.find((o) => o.wake <= 0 && Math.hypot(o.x - S.me.x, o.y - S.me.y) < o.r + ME - 3);
    if (z) bump(z);
  }
  if (game.state === 'playing' && S.napped >= S.total) {
    S.score += S.hearts * 100;
    endLevel({ stars: starsFor(S.lost, S.time, S.level.par), score: S.score, title: 'Sweet dreams!', reason: `The patch is quiet after ${formatTime(S.time)}` });
  }
}

const starsFor = (lost, time, par) => 1 + (lost <= 1 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
const onPress = () => {};                        // held keys are read in updateGame
/** A finger is a walking stick: it moves the farmer by how far it was dragged. The mouse aims. */
function onPointer(type, x, y, kind, e) {
  const id = e ? e.pointerId : 0;
  if (kind === 'touch') {
    if (type === 'down' && !S.stick) S.stick = { id, fromX: x, fromY: y, x, y };
    else if (S.stick && S.stick.id === id) {
      if (type === 'up') S.stick = null;
      else { S.stick.x = x; S.stick.y = y; }
    }
    return;
  }
  S.mouse = { x, y };
  if (type === 'down') S.mouseDown = true;
  if (type === 'up') S.mouseDown = false;
}

const hudValues = () => [['Hearts', '♥'.repeat(Math.max(0, S.hearts)) || '–'], ['Time', formatTime(S.time)], ['Awake', S.total - S.napped], ['Wave', `${S.wave + 1}/${S.level.waves.length}`]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function dot(c, x, y, r, color) { c.fillStyle = color; circle(c, x, y, r); c.fill(); }

function drawPumpkin(c, x, y, r) {
  c.fillStyle = '#e8711a';
  for (const s of [-0.5, 0.5, 0]) { c.beginPath(); c.ellipse(x + s * r, y, r * 0.65, r * 0.85, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = s ? '#e8711a' : '#f4892f'; }
  c.fillStyle = '#4f7d35'; c.fillRect(x - 2, y - r - 3, 4, 7);
}

function drawZombie(c, z) {
  const k = KINDS[z.type];
  c.save();
  c.translate(z.x, z.y);
  if (z.wake > 0) {                                        // a mound of earth while climbing out
    c.fillStyle = '#6a4a36'; c.beginPath(); c.ellipse(0, z.r * 0.7, z.r * 1.3, z.r * 0.6, 0, 0, Math.PI * 2); c.fill();
    c.globalAlpha = clamp(1 - z.wake, 0, 1);
  }
  const hop = z.type === 'h' && z.t % 2 >= 1.4 && !reduceMotion ? -Math.sin(((z.t % 2 - 1.4) / 0.6) * Math.PI) * 12 : 0;
  c.translate(0, hop);
  if (!reduceMotion) c.rotate(Math.sin(z.t * 4) * 0.12);
  const color = z.flash > 0.5 ? '#ffffff' : k.color;
  // Arms stretched out, as sleepwalkers do
  c.fillStyle = color;
  c.fillRect(-z.r * 1.45, -z.r * 0.1, z.r * 0.8, z.r * 0.36);
  c.fillRect(z.r * 0.65, -z.r * 0.1, z.r * 0.8, z.r * 0.36);
  dot(c, 0, 0, z.r, color);
  dot(c, -z.r * 0.38, -z.r * 0.2, z.r * 0.3, '#fff'); dot(c, z.r * 0.4, -z.r * 0.2, z.r * 0.22, '#fff');   // one big eye, one small
  dot(c, -z.r * 0.36, -z.r * 0.16, z.r * 0.12, '#222'); dot(c, z.r * 0.4, -z.r * 0.18, z.r * 0.1, '#222');
  c.strokeStyle = '#2d3a2a'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-z.r * 0.4, z.r * 0.45); c.quadraticCurveTo(0, z.r * 0.25, z.r * 0.4, z.r * 0.48); c.stroke();
  c.fillStyle = '#fff'; c.fillRect(-2, z.r * 0.33, 5, 5);                                  // one tooth
  if (z.type === 'q') { c.fillStyle = '#d1495b'; c.fillRect(-z.r, -z.r * 0.75, z.r * 2, 4); }
  if (z.type === 'b') { c.fillStyle = '#c96f53'; c.fillRect(-z.r * 0.6, -z.r - 6, z.r * 1.2, 11); }   // flower pot hat
  if (z.type === 'h') for (const s of [-1, 1]) { c.fillStyle = color; c.beginPath(); c.ellipse(s * z.r * 0.45, -z.r - 7, 4, 10, s * 0.25, 0, Math.PI * 2); c.fill(); }
  if (z.type === 'K') {
    c.fillStyle = '#2d2338'; c.fillRect(-22, -z.r - 26, 44, 30); c.fillRect(-32, -z.r + 2, 64, 6);
    c.fillStyle = '#e8711a'; c.fillRect(-22, -z.r - 4, 44, 6);
  }
  c.restore();
  c.globalAlpha = 1;
  if (k.hp >= 8 && z.hp < k.hp) {
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(z.x - z.r, z.y + z.r + 5, z.r * 2, 5);
    c.fillStyle = '#ffd166'; c.fillRect(z.x - z.r, z.y + z.r + 5, (z.r * 2 * Math.max(0, z.hp)) / k.hp, 5);
  }
}

function drawGame(c, time) {
  c.fillStyle = '#35294a';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = '#43345a'; c.lineWidth = 16;               // furrows
  for (let y = 40; y < H; y += 58) { c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(W / 2, y + 22, W, y); c.stroke(); }
  dot(c, W - 54, 56, 24, '#f6e7b0'); dot(c, W - 44, 50, 21, '#35294a');
  for (let i = 0; i < 9; i++) drawPumpkin(c, (i * 173 + 40) % (W - 40) + 10, (i * 227 + 90) % (H - 80) + 30, 7);

  for (const [x, y, r] of S.level.bales) {
    dot(c, x + 4, y + 6, r, 'rgba(0,0,0,.3)');
    dot(c, x, y, r, '#c9a227');
    c.strokeStyle = '#8f6f14'; c.lineWidth = 2;
    for (let k = r - 7; k > 4; k -= 9) { circle(c, x, y, k); c.stroke(); }
  }
  c.textAlign = 'center';
  for (const n of S.nappers) {
    c.globalAlpha = clamp(n.life, 0, 1);
    c.fillStyle = n.color; c.beginPath(); c.ellipse(n.x, n.y, n.r * 1.1, n.r * 0.7, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 14px ' + INFO.font;
    c.fillText('z z Z', n.x + 8, n.y - n.r - (reduceMotion ? 0 : (1.6 - n.life) * 18));
  }
  c.globalAlpha = 1;
  for (const t of S.treats) {
    if (t.life < 2 && Math.floor(t.life * 6) % 2 && !reduceMotion) continue;
    dot(c, t.x, t.y, 13, TREATS[t.kind].color);
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#2b1f3f'; c.font = 'bold 17px ' + INFO.font; c.fillText(TREATS[t.kind].sign, t.x, t.y + 6);
  }
  for (const s of S.seeds) { dot(c, s.x, s.y, 4.5, '#fff1c1'); }
  for (const z of S.zombies) drawZombie(c, z);

  // The farmer: straw hat, orange scarf, seed pouch in the throwing hand
  const { x, y, face } = S.me;
  if (S.safe <= 0 || reduceMotion || Math.floor(time * 10) % 2) {
    dot(c, x + 3, y + 5, ME, 'rgba(0,0,0,.3)');
    dot(c, x + Math.cos(face) * 15, y + Math.sin(face) * 15, 5, '#f2c49b');
    dot(c, x, y, ME, '#3f88c5');
    dot(c, x, y, 10.5, '#e9c46a'); dot(c, x, y, 6, '#d4a843');
    c.strokeStyle = '#e8711a'; c.lineWidth = 3; circle(c, x, y, 6.5); c.stroke();
  }
  if (S.stick) {
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 3;
    circle(c, S.stick.fromX, S.stick.fromY, 36); c.stroke();
    const dx = S.stick.x - S.stick.fromX, dy = S.stick.y - S.stick.fromY;
    const k = Math.min(1, 36 / (Math.hypot(dx, dy) || 1));
    dot(c, S.stick.fromX + dx * k, S.stick.fromY + dy * k, 15, 'rgba(255,255,255,.4)');
  }
  if (game.state === 'playing' && S.time < 4) {
    c.fillStyle = '#fff1c1'; c.font = 'bold 17px ' + INFO.font; c.fillText('Hold Space or click to toss · drag to walk', W / 2, H - 60);
  }
  if (S.pause > 0) { c.fillStyle = '#ffd166'; c.font = 'bold 28px ' + INFO.font; c.fillText('Here comes another wave!', W / 2, 120); }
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
  if (S) { S.stick = null; S.mouseDown = false; }     // a finger lifted on the pause screen is not seen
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e);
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
