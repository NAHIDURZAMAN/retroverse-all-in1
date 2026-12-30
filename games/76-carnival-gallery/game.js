/* =========================================================
   76 · CARNIVAL GALLERY: game.js
   Pop the tin targets at a fairground booth with a cork popgun.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the booth
             → targets and the popgun → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'carnival-gallery', font: 'Rockwell, "Roboto Slab", "Noto Serif", Georgia, serif' };

/* ---------------------------------------------------------
   Levels
     time: seconds in the round · goal: score needed · acc: accuracy for a star (%)
     gap: seconds between new targets · up: seconds a target stays up
     mix: how often each kind appears · slide: targets that stay up move sideways (px)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Opening Night', text: 'Tap the round targets as they pop up. The red middle is worth more.', time: 35, goal: 500, acc: 60, gap: 0.95, up: 2.6, slide: 0, mix: { disc: 1 } },
  { name: 'Duck Parade', text: 'Tin ducks join in. Six corks, then reload.', time: 40, goal: 650, acc: 60, gap: 0.9, up: 2.4, slide: 0, mix: { disc: 3, duck: 2 } },
  { name: 'Spare the Owls', text: 'Owls are friends. Hitting one costs 30 points.', time: 40, goal: 500, acc: 65, gap: 0.85, up: 2.3, slide: 0, mix: { disc: 3, duck: 2, owl: 2 } },
  { name: 'Gold Fever', text: 'Golden stars are worth 50, but they do not wait.', time: 40, goal: 600, acc: 65, gap: 0.85, up: 2.2, slide: 0, mix: { disc: 3, duck: 2, owl: 2, gold: 1 } },
  { name: 'Tin Armour', text: 'Helmet targets need two corks.', time: 45, goal: 900, acc: 65, gap: 0.82, up: 2.3, slide: 0, mix: { disc: 3, duck: 2, owl: 1, helm: 2, gold: 1 } },
  { name: 'Rolling Rails', text: 'The targets slide along the shelves. Lead them a little.', time: 45, goal: 700, acc: 65, gap: 0.82, up: 2.3, slide: 32, mix: { disc: 3, duck: 3, owl: 2, gold: 1 } },
  { name: 'Bonus Clocks', text: 'Shoot a clock for five more seconds. Three clocks a round at most.', time: 40, goal: 700, acc: 70, gap: 0.75, up: 2.0, slide: 0, mix: { disc: 3, duck: 2, owl: 2, helm: 1, gold: 1, clock: 1 } },
  { name: 'Owl Convention', text: 'So many owls tonight. Look before you pop.', time: 50, goal: 700, acc: 70, gap: 0.68, up: 1.9, slide: 0, mix: { disc: 3, duck: 2, owl: 5, gold: 1 } },
  { name: 'Lightning Hands', text: 'Fast targets, short waits. Reload in the gaps.', time: 45, goal: 800, acc: 70, gap: 0.62, up: 1.6, slide: 24, mix: { disc: 3, duck: 3, owl: 2, gold: 2, clock: 1 } },
  { name: 'Grand Finale', text: 'Everything at once. Win the big teddy!', time: 60, goal: 1300, acc: 70, gap: 0.58, up: 1.65, slide: 36, mix: { disc: 3, duck: 3, owl: 3, helm: 2, gold: 2, clock: 1 } },
];
const EXTRA = null;
const starRules = (level) => [`Score ${level.goal} or more`, `Hit with at least ${level.acc}% of your corks`, 'Never hit an owl'];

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
   The booth: three shelves with four trapdoors each
   --------------------------------------------------------- */
const SHELVES = [250, 420, 590];                 // y of each shelf edge
const SLOTS = [68, 183, 297, 412];               // x of each trapdoor
const CORKS = 6;
const CLOCKS = 3;                                // bonus clocks in one round
const RELOAD = 0.8;
const RADIUS = 38;                               // how close a cork must land
const KINDS = {
  disc: { points: 10, hp: 1, stay: 1 },
  duck: { points: 20, hp: 1, stay: 1 },
  helm: { points: 35, hp: 2, stay: 1.25 },
  gold: { points: 50, hp: 1, stay: 0.7 },
  clock: { points: 10, hp: 1, stay: 0.8 },
  owl: { points: -30, hp: 1, stay: 1 },
};
let S = null;

function setupLevel(level) {
  S = {
    level, targets: [], score: 0, shots: 0, hits: 0, owls: 0, streak: 0, left: level.time, time: 0,
    next: 0.5, clocks: 0, corks: CORKS, reload: 0, cool: 0, aim: { x: W / 2, y: 340 }, marks: [], kick: 0,
  };
}

/* ---------------------------------------------------------
   Targets and the popgun
   --------------------------------------------------------- */
function pickKind() {
  const mix = S.level.mix;
  let r = random() * Object.values(mix).reduce((a, b) => a + b, 0);
  for (const kind in mix) if ((r -= mix[kind]) < 0) return kind;
  return 'disc';
}

/** Raises a target from a free trapdoor. */
function spawnTarget(kind = pickKind()) {
  if (kind === 'clock' && ++S.clocks > CLOCKS) kind = 'disc';   // or a round might never end
  const free = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) if (!S.targets.some((t) => t.row === row && t.col === col)) free.push({ row, col });
  }
  if (!free.length) return null;
  const { row, col } = pick(free);
  const t = { kind, row, col, x: SLOTS[col], y: SHELVES[row] - 46, hp: KINDS[kind].hp, age: 0, life: S.level.up * KINDS[kind].stay, rise: 0, down: false, flash: 0 };
  S.targets.push(t);
  return t;
}

function updateGame(dt) {
  S.time += dt;
  S.left -= dt;
  S.cool = Math.max(0, S.cool - dt);
  S.kick = Math.max(0, S.kick - dt * 5);
  if (S.reload > 0 && (S.reload -= dt) <= 0) { S.reload = 0; S.corks = CORKS; sound.tone(700, 0.07, 'square', 0.1); }

  const move = 430 * dt;
  S.aim.x = clamp(S.aim.x + ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * move, 10, W - 10);
  S.aim.y = clamp(S.aim.y + ((keys.down ? 1 : 0) - (keys.up ? 1 : 0)) * move, 90, H - 90);

  if ((S.next -= dt) <= 0) {
    S.next = S.level.gap * rand(0.8, 1.2);
    spawnTarget();
  }
  for (const t of S.targets) {
    t.age += dt;
    t.flash = Math.max(0, t.flash - dt * 5);
    if (t.age > t.life) t.down = true;
    t.rise = clamp(t.rise + (t.down ? -dt : dt) / 0.18, 0, 1);
    // Sliding targets alternate direction from shelf to shelf
    t.x = SLOTS[t.col] + Math.sin(S.time * 1.8 + t.row * Math.PI) * S.level.slide;
  }
  S.targets = S.targets.filter((t) => !(t.down && t.rise <= 0));
  for (const m of S.marks) m.life -= dt;
  S.marks = S.marks.filter((m) => m.life > 0);

  if (S.left <= 0) finishRound();
}

function finishRound() {
  S.left = 0;
  const acc = accuracy();
  const stars = starsFor(S.score, S.level, acc, S.owls);
  endLevel({
    stars, score: S.score,
    title: stars ? 'A prize for you!' : 'So close!',
    reason: stars ? `${acc}% of your corks hit` : `You needed ${S.level.goal} points`,
  });
}

const accuracy = () => (S.shots ? Math.round((S.hits / S.shots) * 100) : 0);
const starsFor = (score, level, acc, owls) => (score < level.goal ? 0 : 1 + (acc >= level.acc ? 1 : 0) + (owls === 0 ? 1 : 0));

function reload() {
  if (game.state !== 'playing' || S.reload > 0 || S.corks === CORKS) return;
  S.reload = RELOAD;
  sound.noise(0.18, 0.2, 900);
}

/** Fires one cork at a point of the booth. */
function shoot(x, y) {
  if (S.reload > 0 || S.cool > 0) return false;
  if (S.corks <= 0) { reload(); return false; }
  S.corks--;
  S.shots++;
  S.cool = 0.16;
  S.kick = 1;
  sound.noise(0.09, 0.35, 1800);
  // The front shelf is in front, so it is checked first
  const hit = [...S.targets].sort((a, b) => b.row - a.row)
    .find((t) => !t.down && t.rise > 0.55 && Math.hypot(x - t.x, y - t.y) <= RADIUS);
  if (!hit) {
    S.streak = 0;
    S.marks.push({ x, y, life: 1.2 });
  } else hitTarget(hit, Math.hypot(x - hit.x, y - hit.y));
  if (S.corks === 0) reload();
  return true;
}

function hitTarget(t, off) {
  S.hits++;
  t.flash = 1;
  const kind = KINDS[t.kind];
  if (t.kind === 'owl') {
    S.owls++;
    S.hits--;                                    // an owl does not count as a good hit
    S.streak = 0;
    S.score = Math.max(0, S.score + kind.points);
    t.down = true;
    floatText('Hoo! −30', t.x, t.y - 30, '#ffb4a2');
    sound.tone(330, 0.35, 'sawtooth', 0.15, 200);
    return;
  }
  if (--t.hp > 0) { sound.tone(900, 0.08, 'square', 0.12); floatText('Clang!', t.x, t.y - 30, '#dfe7ef'); return; }
  const bull = t.kind === 'disc' && off < 13;
  S.streak++;
  const points = kind.points + (bull ? 10 : 0) + Math.min(10, (S.streak - 1) * 2);
  S.score += points;
  t.down = true;
  if (t.kind === 'clock') { S.left += 5; floatText('+5 seconds', t.x, t.y - 52, '#9ff0c0'); }
  floatText((bull ? 'Bullseye +' : '+') + points, t.x, t.y - 30, '#fff3b0');
  burst(t.x, t.y, t.kind === 'gold' ? '#ffd23f' : '#ffffff', 12, 170, 5);
  sound.tone(t.kind === 'gold' ? 1040 : 620 + Math.min(8, S.streak) * 40, 0.14, 'triangle', 0.22, t.kind === 'gold' ? 1560 : 0);
}

/* ---------- Controls ---------- */
const onKey = (key) => { if (key !== 'r') return false; reload(); return true; };
function onPress(action) {
  if (action === 'fire') shoot(S.aim.x, S.aim.y);
  if (action === 'reload') reload();
}
function onPointer(type, x, y, kind, e) {
  S.aim.x = x;
  S.aim.y = y;
  if (type !== 'down') return;
  if (e && e.button === 2) reload();
  else shoot(x, y);
}

const hudValues = () => [['Score', `${S.score}/${S.level.goal}`], ['Time', formatTime(Math.ceil(S.left))], ['Aim', S.shots ? accuracy() + '%' : '–'], ['Corks', S.reload > 0 ? '…' : S.corks]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function star(c, r, points, inner) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const d = i % 2 ? r * inner : r;
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath();
}

function dot(c, x, y, r, color) { c.fillStyle = color; circle(c, x, y, r); c.fill(); }

function drawTarget(c, t) {
  c.save();
  c.translate(t.x, t.y);
  c.fillStyle = '#5a3a22';
  c.fillRect(-4, 20, 8, 30);                                     // the stick it stands on
  if (t.kind === 'disc') {
    [['#f7f1e3', 34], ['#1d5c8f', 26], ['#f7f1e3', 18], ['#d7263d', 12]].forEach(([col, r]) => dot(c, 0, 0, r, col));
  } else if (t.kind === 'duck') {
    c.scale(t.row % 2 ? -1 : 1, 1);
    c.fillStyle = '#f4b400';
    c.beginPath(); c.ellipse(-4, 10, 32, 21, 0, 0, Math.PI * 2); c.fill();
    dot(c, 14, -13, 18, '#f4b400');
    c.fillStyle = '#e8590c'; c.beginPath(); c.moveTo(27, -16); c.lineTo(42, -10); c.lineTo(27, -5); c.fill();
    dot(c, 18, -17, 3.5, '#222');
    c.strokeStyle = '#b97f00'; c.lineWidth = 3; c.beginPath(); c.arc(-8, 6, 15, 0.2, 2.6); c.stroke();
  } else if (t.kind === 'gold') {
    c.fillStyle = '#ffd23f'; star(c, 37, 5, 0.5); c.fill();
    c.strokeStyle = '#fff8d6'; c.lineWidth = 3; c.stroke();
    dot(c, -8, -2, 3, '#6b4a00'); dot(c, 8, -2, 3, '#6b4a00');
    c.strokeStyle = '#6b4a00'; c.lineWidth = 2; c.beginPath(); c.arc(0, 4, 7, 0.3, 2.8); c.stroke();
  } else if (t.kind === 'helm') {
    dot(c, 0, 4, 31, '#7bb662'); dot(c, -10, 6, 4, '#23351c'); dot(c, 10, 6, 4, '#23351c');
    c.fillStyle = '#23351c'; c.fillRect(-10, 19, 20, 4);
    if (t.hp > 1) {
      c.fillStyle = '#aab6c3'; c.beginPath(); c.arc(0, -4, 33, Math.PI, 0); c.fill();
      c.fillRect(-36, -7, 72, 8); dot(c, 0, -26, 4, '#eef2f6');
    }
  } else if (t.kind === 'clock') {
    dot(c, -20, -26, 9, '#2a9d8f'); dot(c, 20, -26, 9, '#2a9d8f');
    dot(c, 0, 0, 32, '#2a9d8f'); dot(c, 0, 0, 25, '#f7f1e3');
    c.strokeStyle = '#222'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -17); c.lineTo(0, 0); c.lineTo(12, 7); c.stroke();
  } else {                                                        // the owl: a friend, with a green halo
    c.strokeStyle = '#80ed99'; c.lineWidth = 3; circle(c, 0, 2, 37); c.stroke();
    c.fillStyle = '#8d5a3b';
    c.beginPath(); c.moveTo(-26, -34); c.lineTo(-6, -22); c.lineTo(6, -22); c.lineTo(26, -34); c.lineTo(28, 0); c.lineTo(-28, 0); c.fill();
    c.beginPath(); c.ellipse(0, 4, 28, 32, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e9c8a0'; c.beginPath(); c.ellipse(0, 17, 17, 16, 0, 0, Math.PI * 2); c.fill();
    for (const s of [-12, 12]) { dot(c, s, -7, 12, '#fff'); dot(c, s, -7, 5, '#222'); }
    c.fillStyle = '#f4a300'; c.beginPath(); c.moveTo(-5, 1); c.lineTo(5, 1); c.lineTo(0, 11); c.fill();
  }
  if (t.flash > 0) { c.globalAlpha = t.flash * 0.6; dot(c, 0, 0, 36, '#fff'); }
  c.restore();
  c.globalAlpha = 1;
}

function drawGame(c, time) {
  // Back wall: striped tent cloth
  c.fillStyle = '#7b1e2b'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#93303a';
  for (let x = 0; x < W; x += 60) c.fillRect(x, 0, 30, H);
  // Scalloped awning and a string of lamps
  c.fillStyle = '#f7ead0'; c.fillRect(0, 0, W, 58);
  for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f7ead0' : '#d7263d'; c.fillRect(i * 60, 0, 60, 58); circle(c, i * 60 + 30, 58, 30); c.fill(); }
  for (let i = 0; i < 12; i++) {
    const on = reduceMotion || Math.floor(time * 2 + i) % 3 > 0;
    dot(c, 20 + i * 40, 98 + Math.sin((i / 11) * Math.PI) * 14, 6, on ? '#ffe28a' : '#a9812f');
  }
  c.fillStyle = '#ffe28a'; c.font = 'bold 26px ' + INFO.font; c.textAlign = 'center';
  c.fillText(`Goal ${S.level.goal}`, W / 2, 148);

  SHELVES.forEach((y, row) => {
    c.save();
    c.beginPath(); c.rect(0, y - 130, W, 130); c.clip();          // targets rise from behind the shelf
    for (const t of S.targets) if (t.row === row) { c.save(); c.translate(0, (1 - t.rise) * 100); drawTarget(c, t); c.restore(); }
    c.restore();
    c.fillStyle = '#b9773f'; c.fillRect(0, y, W, 16);
    c.fillStyle = '#7a4a24'; c.fillRect(0, y + 16, W, 24);
    c.fillStyle = '#f7ead0';
    for (let x = 20; x < W; x += 40) { circle(c, x, y + 28, 4); c.fill(); }
  });

  for (const m of S.marks) { c.globalAlpha = clamp(m.life, 0, 1); dot(c, m.x, m.y, 7, '#2b1208'); dot(c, m.x, m.y, 4, '#c89566'); }
  c.globalAlpha = 1;

  // Counter with the corks left
  c.fillStyle = '#4a2a16'; c.fillRect(0, 634, W, H - 634);
  for (let i = 0; i < CORKS; i++) {
    c.fillStyle = i < S.corks && !S.reload ? '#e0b074' : 'rgba(255,255,255,.14)';
    roundRect(c, 134 + i * 37, 648, 25, 36, 8); c.fill();
  }
  if (S.reload > 0) { c.fillStyle = '#ffe28a'; c.fillRect(134, 690, 210 * (1 - S.reload / RELOAD), 5); }

  // Crosshair
  if (game.state === 'playing') {
    const { x, y } = S.aim;
    const r = 15 + (reduceMotion ? 0 : S.kick * 8);
    c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.6)';
    for (let pass = 0; pass < 2; pass++) {
      circle(c, x, y, r); c.stroke();
      c.beginPath(); c.moveTo(x - r - 8, y); c.lineTo(x - 5, y); c.moveTo(x + 5, y); c.lineTo(x + r + 8, y);
      c.moveTo(x, y - r - 8); c.lineTo(x, y - 5); c.moveTo(x, y + 5); c.lineTo(x, y + r + 8); c.stroke();
      c.lineWidth = 2; c.strokeStyle = '#fff';
    }
  }
}

document.addEventListener('contextmenu', (e) => { if (e.target.id === 'game') e.preventDefault(); });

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
