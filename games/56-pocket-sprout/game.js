/* =========================================================
   56 · POCKET SPROUT: game.js
   Raise a little leaf creature: feed it, bathe it, play with
   it and tuck it in until it has grown.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the sprout and its needs
             → mini-activities → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'pocket-sprout', font: '"Comic Neue", "Trebuchet MS", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels. Each one is a growth goal.
     goal: growth points to reach · par: seconds for the third star
     decay: points per second that each need loses [food, clean, fun, sleep]
     bug: seconds between hungry bugs (0 = none) · rain: seconds between showers (0 = none)
     rot: share of the berries that are rotten
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'A Seed Wakes', text: 'Pick a care button. A need only grows the sprout when it really was low.', goal: 220, par: 40, decay: [1.6, 1.0, 1.2, 0.8], bug: 0, rain: 0, rot: 0 },
  { name: 'First Leaf', text: 'Catch berries, scrub off mud, bounce the ball and switch off the lamp.', goal: 280, par: 55, decay: [1.8, 1.2, 1.4, 0.9], bug: 0, rain: 0, rot: 0 },
  { name: 'Sour Berries', text: 'Brown berries are rotten. Let them fall past the basket.', goal: 320, par: 60, decay: [2.0, 1.3, 1.5, 1.0], bug: 0, rain: 0, rot: 0.22 },
  { name: 'Uninvited Guest', text: 'A bug nibbles the food. Tap it, or press B, to shoo it away.', goal: 360, par: 70, decay: [1.9, 1.4, 1.6, 1.0], bug: 14, rain: 0, rot: 0.2 },
  { name: 'Muddy Spring', text: 'Spring showers splash the pot: it gets dirty three times as fast while it rains.', goal: 400, par: 75, decay: [2.0, 1.4, 1.6, 1.1], bug: 0, rain: 18, rot: 0.2 },
  { name: 'Restless', text: 'A lively sprout gets bored quickly. Play, then rest.', goal: 440, par: 75, decay: [2.0, 1.4, 2.7, 1.3], bug: 0, rain: 0, rot: 0.2 },
  { name: 'Growth Spurt', text: 'Growing is hungry work.', goal: 500, par: 90, decay: [3.0, 1.5, 1.8, 1.3], bug: 16, rain: 0, rot: 0.25 },
  { name: 'Long Summer', text: 'Hot days tire a sprout out. Plan the naps.', goal: 540, par: 90, decay: [2.5, 1.7, 2.0, 2.0], bug: 15, rain: 0, rot: 0.25 },
  { name: 'Storm Season', text: 'Rain, bugs and sour berries, all together.', goal: 580, par: 95, decay: [2.6, 1.8, 2.1, 1.6], bug: 14, rain: 17, rot: 0.3 },
  { name: 'Full Bloom', text: 'The last stretch. Keep every need up and watch it flower.', goal: 680, par: 105, decay: [2.9, 2.0, 2.4, 1.7], bug: 12, rain: 19, rot: 0.3 },
];
const EXTRA = null;
const starRules = (level) => [`Grow the sprout to ${level.goal} points`, 'Never let a need drop below 20', `Finish in ${formatTime(level.par)} or faster`];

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
   The sprout and its needs
   --------------------------------------------------------- */
const NEEDS = [
  { id: 'food', label: 'Food', verb: 'Feed', icon: '🍓', color: '#e0526a' },
  { id: 'clean', label: 'Clean', verb: 'Wash', icon: '🫧', color: '#3b9bd1' },
  { id: 'fun', label: 'Fun', verb: 'Play', icon: '⚽', color: '#e39a1f' },
  { id: 'sleep', label: 'Rest', verb: 'Sleep', icon: '🌙', color: '#7a68c4' },
];
const PET = { x: 240, y: 448 };
const BUTTON_Y = 590;
const BASKET_Y = 520;
const RING_Y = 410;
let S = null;

function setupLevel(level) {
  random = makeRandom(LEVELS.indexOf(level) * 977 + 11);
  S = {
    level, time: 0, grown: 0, needs: [62, 68, 58, 75], wilt: 0, lowest: 58,
    act: null, choice: 0, bug: null, bugIn: level.bug, pointer: null, happy: 0, lowSound: 0,
  };
}

/** Raises a need and turns what was really gained into growth. */
function care(i, amount, x, y) {
  const gain = Math.min(amount, 100 - S.needs[i]);
  if (gain <= 0) return 0;
  S.needs[i] += gain;
  S.grown += gain;
  if (x !== undefined && gain >= 1) floatText('+' + Math.round(gain), x, y, '#2f6b2c');
  return gain;
}

const raining = () => S.level.rain > 0 && S.time % S.level.rain > S.level.rain - 6;

function updateGame(dt) {
  S.time += dt;
  S.happy = Math.max(0, S.happy - dt);
  const asleep = S.act && S.act.id === 'sleep';
  S.level.decay.forEach((rate, i) => {
    if (asleep && i === 3) return;
    let r = rate * (asleep ? 0.5 : 1);
    if (i === 1 && raining()) r *= 3;
    S.needs[i] = Math.max(0, S.needs[i] - r * dt);
  });

  if (S.level.bug) {
    if (S.bug) {
      S.needs[0] = Math.max(0, S.needs[0] - 2.5 * dt);
    } else if ((S.bugIn -= dt) <= 0) {
      S.bug = { x: random() < 0.5 ? 130 : 350, y: 470 };
      sound.tone(180, 0.18, 'sawtooth', 0.08, 140);
    }
  }
  if (S.act) ACTIVITIES[S.act.id](S.act, dt);

  const low = Math.min(...S.needs);
  S.lowest = Math.min(S.lowest, low);
  // An empty need makes the sprout wilt; looking after it lets it recover
  S.wilt = clamp(S.wilt + (low <= 0 ? dt / 9 : -dt / 30), 0, 1);
  if (low < 20 && (S.lowSound -= dt) <= 0) { S.lowSound = 3; sound.tone(330, 0.16, 'sine', 0.14, 250); }

  if (S.grown >= S.level.goal) {
    const health = Math.round((1 - S.wilt) * 100);
    endLevel({
      stars: starsFor(S.lowest, S.time, S.level.par), score: S.level.goal * 10 + health * 5 + Math.max(0, Math.round(S.level.par - S.time)) * 10,
      title: 'Look how it grew!', reason: `Reached the goal after ${formatTime(S.time)}`,
    });
  } else if (S.wilt >= 1) {
    endLevel({ stars: 0, score: Math.round(S.grown), title: 'The sprout wilted', reason: `It had grown ${Math.round(S.grown)} of ${S.level.goal} points` });
  }
}

const starsFor = (lowest, time, par) => 1 + (lowest >= 20 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------------------------------------------------------
   Mini-activities
   --------------------------------------------------------- */
function startActivity(i) {
  if (game.state !== 'playing') return;
  const id = NEEDS[i].id;
  S.choice = i;
  S.pointer = null;
  if (S.act && S.act.id === id) { S.act = null; sound.click(); return; }     // same button again: stop
  sound.tone(440 + i * 90, 0.09, 'triangle', 0.15);
  if (id === 'food') S.act = { id, left: 6, x: PET.x, drops: [], next: 0 };
  if (id === 'clean') {
    const spots = [[-62, -30], [-20, -76], [45, -58], [68, 0], [-50, 40], [22, 30]].map(([x, y]) => ({ x: PET.x + x, y: PET.y + y, dirt: 1 }));
    S.act = { id, left: 9, x: 80, y: 280, spots };
  }
  if (id === 'fun') S.act = { id, t: 0, throws: 5, done: false, note: '' };
  if (id === 'sleep') S.act = { id };
}

const axis = (keyNeg, keyPos) => (keys[keyPos] ? 1 : 0) - (keys[keyNeg] ? 1 : 0);

const ACTIVITIES = {
  // Berries fall, the basket catches them
  food(a, dt) {
    const dir = axis('left', 'right');
    if (dir) { a.x += dir * 420 * dt; S.pointer = null; }
    else if (S.pointer) a.x += clamp(S.pointer.x - a.x, -600 * dt, 600 * dt);
    a.x = clamp(a.x, 50, W - 50);
    a.left -= dt;
    if ((a.next -= dt) <= 0 && a.left > 1.8) {
      a.next = 0.5;
      a.drops.push({ x: 60 + random() * (W - 120), y: 150, rot: random() < S.level.rot });
    }
    for (const d of a.drops) {
      d.y += 230 * dt;
      if (!d.gone && d.y > BASKET_Y - 16 && d.y < BASKET_Y + 14 && Math.abs(d.x - a.x) < 42) {
        d.gone = true;
        if (d.rot) { S.needs[0] = Math.max(0, S.needs[0] - 10); floatText('Yuck!', d.x, d.y - 20, '#7a4b1c'); sound.tone(200, 0.2, 'square', 0.1, 120); }
        else { care(0, 10, d.x, d.y - 20); S.happy = 0.5; sound.tone(660, 0.09, 'sine', 0.2, 880); }
      }
    }
    a.drops = a.drops.filter((d) => !d.gone && d.y < 570);
    if (a.left <= 0) S.act = null;
  },

  // Drag the sponge over the mud
  clean(a, dt) {
    const dx = axis('left', 'right');
    const dy = axis('up', 'down');
    if (dx || dy) { a.x += dx * 300 * dt; a.y += dy * 300 * dt; S.pointer = null; }
    else if (S.pointer) { a.x += clamp(S.pointer.x - a.x, -900 * dt, 900 * dt); a.y += clamp(S.pointer.y - a.y, -900 * dt, 900 * dt); }
    a.x = clamp(a.x, 30, W - 30);
    a.y = clamp(a.y, 150, 540);
    a.left -= dt;
    for (const s of a.spots) {
      if (s.dirt <= 0 || Math.hypot(s.x - a.x, s.y - a.y) > 34) continue;
      s.dirt -= dt / 0.3;
      if (random() < dt * 20) burst(a.x, a.y, '#aee1ff', 2, 60, 5);
      if (s.dirt <= 0) { care(1, 12, s.x, s.y); S.happy = 0.5; sound.tone(900, 0.1, 'sine', 0.18, 1400); }
    }
    if (a.left <= 0 || a.spots.every((s) => s.dirt <= 0)) S.act = null;
  },

  // A ball bounces: press when it is inside the ring
  fun(a, dt) {
    a.t += dt;
    if (a.t < 1.3) return;
    if (!a.done) a.note = 'Missed';
    a.t = 0;
    a.done = false;
    if (--a.throws <= 0) S.act = null;
  },

  sleep(a, dt) {
    care(3, 13 * dt);
    if (S.needs[3] >= 99.9) { S.act = null; sound.tone(520, 0.3, 'triangle', 0.15, 780); }
  },
};

/** Height of the play ball: it falls through the ring in the middle of each throw. */
const ballY = (t) => 200 + (RING_Y - 200) * (1 - ((t - 0.75) / 0.75) ** 2);
const inRing = (t) => Math.abs(t - 0.75) < 0.2;

function hitBall() {
  const a = S.act;
  if (!a || a.id !== 'fun' || a.done) return;
  a.done = true;
  if (inRing(a.t)) {
    a.note = 'Great!';
    care(2, 14, PET.x, RING_Y - 50);
    S.needs[3] = Math.max(0, S.needs[3] - 2);
    S.happy = 0.6;
    burst(PET.x, RING_Y, '#e39a1f', 12, 150, 5);
    sound.tone(523 * 2 ** ((5 - a.throws) / 6), 0.14, 'sine', 0.22);
  } else {
    a.note = 'Too soon';
    sound.tone(180, 0.12, 'square', 0.1);
  }
}

function shooBug() {
  if (!S.bug) return false;
  burst(S.bug.x, S.bug.y, '#5b7a2a', 10, 160, 4);
  S.bug = null;
  S.bugIn = S.level.bug;
  sound.tone(500, 0.12, 'square', 0.1, 900);
  return true;
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key >= '1' && key <= '4' && key.length === 1) { startActivity(Number(key) - 1); return true; }
  if (key === 'b') { shooBug(); return true; }
  return false;
}

function onPress(action) {
  const id = S.act && S.act.id;
  if (id === 'fun' && (action === 'fire' || action === 'up')) { hitBall(); return; }
  if (id === 'food' || id === 'clean') return;                  // arrows move the basket or the sponge
  if (action === 'left' || action === 'right') { S.choice = (S.choice + (action === 'left' ? 3 : 1)) % 4; sound.tone(300, 0.04, 'triangle', 0.1); }
  if (action === 'fire' && !shooBug()) startActivity(S.choice);
}

function onPointer(type, x, y, kind) {
  if (y >= BUTTON_Y) { S.pointer = null; if (type === 'down') startActivity(clamp(Math.floor(x / (W / 4)), 0, 3)); return; }
  S.pointer = { x, y: y - (kind === 'touch' ? 24 : 0) };          // a finger must not hide the sponge
  if (type !== 'down') return;
  if (S.bug && Math.hypot(x - S.bug.x, y - S.bug.y) < 40) shooBug();
  else if (S.act && S.act.id === 'fun') hitBall();
}

const hudValues = () => [['Grown', `${Math.floor(Math.min(S.grown, S.level.goal))}/${S.level.goal}`], ['Time', formatTime(S.time)], ['Par', formatTime(S.level.par)], ['Health', Math.round((1 - S.wilt) * 100) + '%']];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const TAU = Math.PI * 2;
function ellipse(c, x, y, rx, ry, turn = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); }
function label(c, text, x, y, size, color = '#4a3420', align = 'center') {
  c.fillStyle = color; c.font = `bold ${size}px ${INFO.font}`; c.textAlign = align; c.fillText(text, x, y);
}

/** The creature: it gets bigger, grows leaves and at last a flower. */
function drawSprout(c, time) {
  const g = clamp(S.grown / S.level.goal, 0, 1);
  const asleep = S.act && S.act.id === 'sleep';
  const low = Math.min(...S.needs);
  const bob = reduceMotion ? 0 : Math.sin(time * (S.happy > 0 ? 12 : asleep ? 1.5 : 3)) * (S.happy > 0 ? 6 : 2.5);
  const r = 46 + g * 26;
  const y = PET.y + 30 - r + bob;

  // stem, leaves and flower on top of the head
  c.strokeStyle = '#3f7d3a'; c.lineWidth = 6; c.lineCap = 'round';
  const tip = y - r - 14 - g * 40;
  c.beginPath(); c.moveTo(PET.x, y - r + 6); c.quadraticCurveTo(PET.x - 8, (y - r + tip) / 2, PET.x, tip); c.stroke();
  const leaves = 1 + Math.floor(g * 2.99);
  for (let i = 0; i < leaves; i++) {
    const ly = tip + i * 16;
    const droop = low < 20 ? 0.6 : 0;
    c.fillStyle = i % 2 ? '#6fae4a' : '#58a046';
    ellipse(c, PET.x - 18, ly, 20, 8, 0.4 - droop); c.fill();
    ellipse(c, PET.x + 18, ly + 6, 20, 8, -0.4 + droop); c.fill();
  }
  if (g > 0.75) {
    c.fillStyle = '#f48fb1';
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ellipse(c, PET.x + Math.cos(a) * 12, tip - 8 + Math.sin(a) * 12, 10, 8, a); c.fill(); }
    c.fillStyle = '#ffd54f'; circle(c, PET.x, tip - 8, 8); c.fill();
  }

  // round body
  c.fillStyle = S.wilt > 0.3 ? '#c8c27a' : '#a8d672';
  ellipse(c, PET.x, y, r, r * 0.92); c.fill();
  c.strokeStyle = '#4b7a30'; c.lineWidth = 3; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.35)'; ellipse(c, PET.x - r * 0.4, y - r * 0.45, r * 0.22, r * 0.14, -0.6); c.fill();

  // face
  c.strokeStyle = c.fillStyle = '#2e2416'; c.lineWidth = 3;
  const blink = !reduceMotion && time % 4 < 0.14;
  for (const s of [-1, 1]) {
    const ex = PET.x + s * r * 0.34;
    if (asleep || blink) { c.beginPath(); c.moveTo(ex - 7, y - 6); c.quadraticCurveTo(ex, y, ex + 7, y - 6); c.stroke(); }
    else { circle(c, ex, y - 8, 6); c.fill(); c.fillStyle = '#fff'; circle(c, ex + 2, y - 10, 2); c.fill(); c.fillStyle = '#2e2416'; }
  }
  c.beginPath();
  if (asleep) { circle(c, PET.x, y + 14, 4); c.stroke(); }
  else if (low < 25) { c.arc(PET.x, y + 26, 12, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
  else { c.arc(PET.x, y + 8, S.happy > 0 ? 16 : 11, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
  c.fillStyle = 'rgba(240,120,130,.45)';
  for (const s of [-1, 1]) { ellipse(c, PET.x + s * r * 0.58, y + 10, 9, 5); c.fill(); }

  // mud on the body when it is dirty
  if (!(S.act && S.act.id === 'clean') && S.needs[1] < 55) {
    c.fillStyle = 'rgba(120,85,45,.65)';
    for (const [dx, dy] of [[-0.6, 0.35], [0.5, -0.5], [0.62, 0.4], [-0.3, -0.65]].slice(0, Math.ceil((55 - S.needs[1]) / 14))) { ellipse(c, PET.x + dx * r, y + dy * r, 9, 6, dx); c.fill(); }
  }

  // the pot it sits in
  c.fillStyle = '#c9703f';
  c.beginPath(); c.moveTo(PET.x - 78, PET.y + 26); c.lineTo(PET.x + 78, PET.y + 26); c.lineTo(PET.x + 56, PET.y + 102); c.lineTo(PET.x - 56, PET.y + 102); c.closePath(); c.fill();
  c.fillStyle = '#e08a54'; roundRect(c, PET.x - 88, PET.y + 14, 176, 22, 8); c.fill();
  if (asleep) for (let i = 0; i < 3; i++) label(c, 'z', PET.x + 70 + i * 22, y - 50 - i * 26 + (reduceMotion ? 0 : Math.sin(time * 2 + i) * 5), 18 + i * 6, '#fff');
}

function drawRoom(c, time) {
  c.fillStyle = '#f7e9c6'; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(190,150,90,.18)';
  for (let x = 12; x < W; x += 48) c.fillRect(x, 0, 18, 560);
  // the window behind the pot
  const wet = raining();
  c.fillStyle = wet ? '#9fb0bd' : '#bfe3f2'; roundRect(c, 60, 150, 360, 250, 18); c.fill();
  c.fillStyle = wet ? '#d9e0e6' : '#ffd766'; circle(c, 135, 205, 28); c.fill();
  c.fillStyle = '#9ccc78'; c.beginPath(); c.moveTo(60, 400); c.quadraticCurveTo(170, 300, 290, 400); c.quadraticCurveTo(360, 340, 420, 380); c.lineTo(420, 400); c.fill();
  if (wet) {
    c.strokeStyle = '#4f7fa8'; c.lineWidth = 2;
    for (let i = 0; i < 40; i++) { const x = 70 + (i * 53) % 340; const y = 155 + ((i * 97 + (reduceMotion ? 0 : time * 300)) % 230); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y + 11); c.stroke(); }
  }
  c.strokeStyle = '#a5774a'; c.lineWidth = 10; roundRect(c, 60, 150, 360, 250, 18); c.stroke();
  c.lineWidth = 6; c.beginPath(); c.moveTo(240, 150); c.lineTo(240, 400); c.stroke();
  c.fillStyle = '#b98a58'; c.fillRect(0, 548, W, 26);
  c.fillStyle = '#96693d'; c.fillRect(0, 574, W, H - 574);
}

function drawBars(c, time) {
  NEEDS.forEach((n, i) => {
    const x = 14 + (i % 2) * 232;
    const y = 12 + Math.floor(i / 2) * 42;
    const v = S.needs[i];
    c.fillStyle = '#fffaf0'; roundRect(c, x, y, 220, 34, 17); c.fill();
    label(c, n.icon, x + 20, y + 23, 17);
    c.fillStyle = '#eadbb6'; roundRect(c, x + 38, y + 10, 140, 14, 7); c.fill();
    c.fillStyle = n.color;
    c.globalAlpha = v < 20 && !reduceMotion ? 0.55 + 0.45 * Math.sin(time * 9) : 1;
    if (v > 0) { roundRect(c, x + 38, y + 10, Math.max(14, 1.4 * v), 14, 7); c.fill(); }
    c.globalAlpha = 1;
    label(c, String(Math.ceil(v)), x + 210, y + 23, 15, v < 20 ? '#b3202a' : '#4a3420', 'right');
  });
  c.fillStyle = '#fffaf0'; roundRect(c, 14, 100, 452, 30, 15); c.fill();
  c.fillStyle = '#58a046';
  const g = clamp(S.grown / S.level.goal, 0, 1);
  if (g > 0) { roundRect(c, 18, 104, Math.max(22, 444 * g), 22, 11); c.fill(); }
  label(c, `Growth ${Math.floor(Math.min(S.grown, S.level.goal))} / ${S.level.goal}`, W / 2, 121, 15, '#2e2416');
}

function drawActivity(c, time) {
  const a = S.act;
  if (!a) return;
  if (a.id === 'food') {
    for (const d of a.drops) {
      c.fillStyle = d.rot ? '#7a5a2c' : '#e0344f'; circle(c, d.x, d.y, 12); c.fill();
      c.fillStyle = d.rot ? '#4a3a1c' : '#3f7d3a'; ellipse(c, d.x + 3, d.y - 13, 8, 4, -0.5); c.fill();
      if (d.rot) { c.strokeStyle = '#f7e9c6'; c.lineWidth = 2; c.beginPath(); c.moveTo(d.x - 5, d.y - 4); c.lineTo(d.x + 5, d.y + 6); c.moveTo(d.x + 5, d.y - 4); c.lineTo(d.x - 5, d.y + 6); c.stroke(); }
    }
    c.fillStyle = '#8a5a2b'; c.beginPath(); c.moveTo(a.x - 42, BASKET_Y - 8); c.lineTo(a.x + 42, BASKET_Y - 8); c.lineTo(a.x + 30, BASKET_Y + 24); c.lineTo(a.x - 30, BASKET_Y + 24); c.fill();
    c.strokeStyle = '#d8a562'; c.lineWidth = 3; c.beginPath(); c.moveTo(a.x - 36, BASKET_Y + 3); c.lineTo(a.x + 36, BASKET_Y + 3); c.moveTo(a.x - 32, BASKET_Y + 13); c.lineTo(a.x + 32, BASKET_Y + 13); c.stroke();
  }
  if (a.id === 'clean') {
    for (const s of a.spots) {
      if (s.dirt <= 0) continue;
      c.globalAlpha = 0.35 + 0.65 * s.dirt; c.fillStyle = '#73502a';
      ellipse(c, s.x, s.y, 17, 13, s.x); c.fill(); circle(c, s.x + 12, s.y + 9, 6); c.fill();
      c.globalAlpha = 1;
    }
    c.fillStyle = '#ffd54f'; roundRect(c, a.x - 26, a.y - 17, 52, 34, 10); c.fill();
    c.fillStyle = '#c99a1c'; for (const [dx, dy] of [[-14, -4], [2, 6], [13, -6]]) { circle(c, a.x + dx, a.y + dy, 3.5); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.85)'; for (const [dx, dy, r] of [[-20, -20, 9], [0, -25, 7], [18, -19, 10]]) { circle(c, a.x + dx, a.y + dy, r); c.fill(); }
  }
  if (a.id === 'fun') {
    c.strokeStyle = inRing(a.t) ? '#2f8f3a' : '#a5774a'; c.lineWidth = 5;
    circle(c, PET.x, RING_Y, 32); c.stroke();
    const y = ballY(a.t);
    c.fillStyle = '#e39a1f'; circle(c, PET.x, y, 22); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(PET.x, y, 14, time * 4, time * 4 + 2); c.stroke();
    label(c, a.note, 370, RING_Y + 6, 20);
    label(c, `Throws left: ${a.throws}`, W / 2, 180, 16);
  }
  if (a.id === 'sleep') { c.fillStyle = 'rgba(20,16,60,.42)'; c.fillRect(0, 140, W, BUTTON_Y - 156); label(c, '🌙 Sleeping… press Sleep again to wake', W / 2, 180, 16, '#fff'); }
}

const HINTS = { food: 'Catch the red berries', clean: 'Scrub the mud away', fun: 'Space or tap when the ball is in the ring', sleep: 'Rest comes back while it sleeps' };

function drawGame(c, time) {
  drawRoom(c, time);
  drawSprout(c, time);
  if (S.bug) {
    const { x, y } = S.bug;
    const wig = reduceMotion ? 0 : Math.sin(time * 14) * 3;
    c.fillStyle = '#5b7a2a'; for (let i = 0; i < 3; i++) { circle(c, x - 14 + i * 14, y + (i === 1 ? wig : -wig) * 0.6, 11); c.fill(); }
    c.fillStyle = '#fff'; circle(c, x + 18, y - 4, 4); c.fill(); c.fillStyle = '#000'; circle(c, x + 19, y - 4, 2); c.fill();
    label(c, 'Shoo! (tap or B)', x, y - 24, 14, '#8a1c1c');
  }
  drawActivity(c, time);
  drawBars(c, time);
  if (S.act) label(c, HINTS[S.act.id], W / 2, 564, 16, '#2e2416');
  NEEDS.forEach((n, i) => {
    const x = i * (W / 4) + 6;
    const active = S.act && S.act.id === n.id;
    c.fillStyle = active ? n.color : '#fffaf0'; roundRect(c, x, BUTTON_Y, W / 4 - 12, 98, 20); c.fill();
    c.strokeStyle = S.choice === i ? '#2f6b2c' : '#b9925a'; c.lineWidth = S.choice === i ? 5 : 2; c.stroke();
    label(c, n.icon, x + 54, BUTTON_Y + 48, 34);
    label(c, `${i + 1} ${active ? 'Stop' : n.verb}`, x + 54, BUTTON_Y + 80, 17, active ? '#fff' : '#4a3420');
  });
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
