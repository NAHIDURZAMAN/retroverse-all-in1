/* =========================================================
   141 · WILLOW POND FISHING: game.js
   Cast, wait, strike, and play the fish without snapping the line.
   Plain JavaScript and canvas, no libraries.

   Sections: levels and fish → helpers and sound → the day at the pond
             → casting, biting and fighting → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'willow-pond-fishing', font: 'Georgia, "Noto Serif", serif' };

/* ---------------------------------------------------------
   Fish. depth: where it swims (0 = surface, 1 = mud) · likes: which baits it takes
   pull: strength of a run · reel: how fast it can be brought in (px/s) · window: seconds to strike
   --------------------------------------------------------- */
const BAITS = [{ name: 'Worm', color: '#d9826b' }, { name: 'Dough', color: '#f0dc9a' }, { name: 'Spinner', color: '#cfe4ee' }];
const FISH = {
  darter: { name: 'Silver Darter', depth: 0.16, likes: [0, 1], size: 16, color: '#b9d4dc', points: 50, pull: 14, reel: 105, window: 1.2 },
  perch: { name: 'Sunny Perch', depth: 0.4, likes: [0, 2], size: 24, color: '#e8a33d', points: 100, pull: 26, reel: 90, window: 1.0 },
  carp: { name: 'Mossback Carp', depth: 0.68, likes: [1], size: 34, color: '#8b9a4a', points: 200, pull: 38, reel: 72, window: 0.95 },
  pike: { name: 'Reed Pike', depth: 0.5, likes: [2], size: 42, color: '#4f8a5b', points: 350, pull: 55, reel: 70, window: 0.75 },
  cat: { name: 'Lamp Catfish', depth: 0.9, likes: [0], size: 40, color: '#6b5b7a', points: 300, pull: 48, reel: 62, window: 0.85 },
  elder: { name: 'Old Whiskers', depth: 0.82, likes: [1], size: 62, color: '#c9783a', points: 1000, pull: 66, reel: 55, window: 0.7 },
};

/* ---------------------------------------------------------
   Levels. want: the fish to land · fish: who is in the pond · baits: how many baits you carry
   time: until dusk (s) · par: seconds for the third star · pads: lily pads [left, right] · boots: old boots
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Cast', text: 'Hold to build up the cast, let go to throw. When the float says !, strike.', want: { darter: 3 }, fish: { darter: 6 }, baits: 1, time: 150, par: 75, pads: [], boots: 0 },
  { name: 'Deeper Water', text: 'The bait sinks while you wait. Perch swim lower than darters.', want: { perch: 3 }, fish: { darter: 3, perch: 5 }, baits: 1, time: 180, par: 100, pads: [], boots: 0 },
  { name: 'Lily Pads', text: 'A cast onto the pads comes straight back. Throw past them or short of them.', want: { darter: 2, perch: 3 }, fish: { darter: 4, perch: 5 }, baits: 1, time: 200, par: 120, pads: [[235, 300]], boots: 0 },
  { name: 'Dough Day', text: 'Change bait with ↑ and ↓. Carp only care for dough.', want: { carp: 2 }, fish: { darter: 3, perch: 3, carp: 4 }, baits: 2, time: 200, par: 110, pads: [], boots: 0 },
  { name: 'Lost Boots', text: 'Somebody keeps losing boots. Reel them out of the way.', want: { carp: 2, perch: 2 }, fish: { darter: 3, perch: 4, carp: 4 }, baits: 2, time: 230, par: 140, pads: [[300, 350]], boots: 3 },
  { name: 'The Pike', text: 'Pike want the spinner. Ease off when it runs, or the line will snap.', want: { pike: 2 }, fish: { darter: 3, perch: 3, pike: 3 }, baits: 3, time: 220, par: 130, pads: [], boots: 1 },
  { name: 'Evening Lamps', text: 'Catfish hug the mud. Let the worm sink all the way.', want: { cat: 2, perch: 2 }, fish: { perch: 4, cat: 3, carp: 2 }, baits: 3, time: 250, par: 160, pads: [[210, 265]], boots: 2 },
  { name: 'Full Basket', text: 'A mixed order from the village cook.', want: { darter: 2, perch: 2, carp: 2, pike: 1 }, fish: { darter: 4, perch: 4, carp: 3, pike: 2 }, baits: 3, time: 300, par: 200, pads: [[360, 400]], boots: 2 },
  { name: 'Night Hunters', text: 'The big ones are awake. Guard your line.', want: { pike: 2, cat: 2 }, fish: { perch: 3, pike: 3, cat: 3 }, baits: 3, time: 300, par: 200, pads: [[190, 235], [330, 370]], boots: 2 },
  { name: 'Old Whiskers', text: 'The oldest fish in the pond takes dough, deep down. Patience.', want: { elder: 1, carp: 1 }, fish: { darter: 2, carp: 3, pike: 1, elder: 1 }, baits: 3, time: 300, par: 180, pads: [[240, 280]], boots: 2 },
];
const EXTRA = null;
const orderText = (want) => Object.entries(want).map(([k, n]) => `${n} × ${FISH[k].name}`).join(', ');
const starRules = (level) => [`Land ${orderText(level.want)}`, 'Never snap the line', `Fill the order within ${formatTime(level.par)}`];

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
   The day at the pond
   mode: ready → charging → flying → water → (bite) → fight → ready
   --------------------------------------------------------- */
const WATER = 210;
const MUD = 650;
const DOCK = 108;                  // the bait is home again left of this
const TIP = { x: 128, y: 128 };    // tip of the rod
let S = null;

const depthY = (d) => WATER + 22 + d * (MUD - WATER - 40);
const castX = (power) => 145 + power * 315;

function setupLevel(level) {
  S = {
    level, time: 0, score: 0, lines: 3, snapped: 0, got: {}, mode: 'ready', power: 0, charge: 0,
    bait: 0, lure: { x: TIP.x, y: TIP.y }, flight: 0, target: 0, fish: [], hooked: null,
    tension: 0, out: 0, slack: 0, surge: 0, calm: 0, message: '', messageTime: 0,
  };
  for (const [kind, count] of Object.entries(level.fish)) for (let i = 0; i < count; i++) S.fish.push(newFish(kind));
  for (let i = 0; i < level.boots; i++) S.fish.push({ kind: 'boot', x: rand(180, 440), y: MUD - 12, dir: 1, state: 'boot', t: 0 });
}

function newFish(kind) {
  return { kind, x: rand(150, 455), y: depthY(FISH[kind].depth) + rand(-14, 14), dir: random() < 0.5 ? -1 : 1, speed: rand(20, 42), state: 'swim', t: rand(0, 2) };
}

function say(text) { S.message = text; S.messageTime = 2.2; }

function updateGame(dt) {
  S.time += dt;
  S.messageTime -= dt;
  if (S.mode === 'charging') {
    S.charge += dt;
    const c = (S.charge * 0.8) % 2;                   // the power runs up and down again
    S.power = c < 1 ? c : 2 - c;
    if (!keys.fire) releaseCast();
  } else if (S.mode === 'flying') updateFlight(dt);
  else if (S.mode === 'water') updateLure(dt);
  else if (S.mode === 'fight') updateFight(dt);
  if (game.state !== 'playing') return;
  for (const f of S.fish) updateFish(f, dt);
  if (S.time >= S.level.time) endLevel({ stars: 0, score: S.score, title: 'Dusk has fallen', reason: `Still missing: ${missing()}` });
}

const missing = () => Object.entries(S.level.want).filter(([k, n]) => (S.got[k] || 0) < n).map(([k, n]) => `${n - (S.got[k] || 0)} × ${FISH[k].name}`).join(', ');

/* ---------------------------------------------------------
   Casting, biting and fighting
   --------------------------------------------------------- */
function startCast() {
  if (S.mode !== 'ready') return;
  S.mode = 'charging';
  S.charge = 0;
  S.power = 0;
}

function releaseCast() {
  if (S.mode !== 'charging') return;
  S.mode = 'flying';
  S.flight = 0;
  S.target = castX(S.power);
  sound.tone(700, 0.3, 'sine', 0.12, 250);
}

function updateFlight(dt) {
  S.flight += dt / 0.55;
  const t = Math.min(1, S.flight);
  S.lure.x = lerp(TIP.x, S.target, t);
  S.lure.y = lerp(TIP.y, WATER + 6, t) - Math.sin(t * Math.PI) * 90;
  if (t < 1) return;
  if (S.level.pads.some(([a, b]) => S.target > a - 4 && S.target < b + 4)) {
    say('Caught on a lily pad!');
    sound.noise(0.15, 0.2, 500);
    bringHome();
    return;
  }
  S.mode = 'water';
  burst(S.lure.x, WATER, '#dff6ff', 12, 110, 3);
  sound.noise(0.2, 0.25, 1600);
}

function bringHome() {
  releaseFish();
  S.mode = 'ready';
  S.lure = { x: TIP.x, y: TIP.y };
}

/** A fish that was interested swims off again. */
function releaseFish() {
  for (const f of S.fish) if (f.state === 'come' || f.state === 'nibble' || f.state === 'bite') { f.state = 'swim'; f.t = 3; }
}

function updateLure(dt) {
  const biting = S.fish.some((f) => f.state === 'bite');
  if (keys.fire && !biting) {                          // reel in: toward the dock and up
    S.lure.x -= 85 * dt;
    S.lure.y = Math.max(WATER + 6, S.lure.y - 70 * dt);
    if (S.lure.x <= DOCK + 30) bringHome();
  } else {
    S.lure.y = Math.min(MUD - 10, S.lure.y + 52 * dt);
  }
}

const busy = () => S.fish.some((f) => f.state === 'come' || f.state === 'nibble' || f.state === 'bite');

function updateFish(f, dt) {
  if (f.state === 'boot') {
    if (S.mode === 'water' && !busy() && Math.hypot(S.lure.x - f.x, S.lure.y - f.y) < 18) hook(f);
    return;
  }
  if (f.state === 'hooked') return;
  const def = FISH[f.kind];
  f.t -= dt;
  const lureThere = S.mode === 'water';
  if (f.state !== 'swim' && !lureThere) { f.state = 'swim'; f.t = 2; }
  if (f.state === 'swim') {
    f.x += f.dir * f.speed * dt;
    if (f.x < 140) f.dir = 1;
    if (f.x > 462) f.dir = -1;
    f.y += clamp(depthY(def.depth) - f.y, -20 * dt, 20 * dt);
    // It comes over if the bait is one it likes, near enough, and nobody else got there first
    if (lureThere && f.t <= 0 && !busy() && def.likes.includes(S.bait) && Math.abs(S.lure.x - f.x) < 120 && Math.abs(S.lure.y - f.y) < 60) f.state = 'come';
  } else if (f.state === 'come') {
    const dx = S.lure.x - f.x, dy = S.lure.y - f.y, d = Math.hypot(dx, dy);
    f.dir = dx < 0 ? -1 : 1;
    if (d > 140) { f.state = 'swim'; f.t = 2; return; }
    if (d < def.size * 0.6 + 4) { f.state = 'nibble'; f.t = rand(0.6, 1.8); return; }
    const step = Math.min(d, 75 * dt);
    f.x += dx / d * step;
    f.y += dy / d * step;
  } else {
    f.x = S.lure.x - f.dir * def.size * 0.55;          // mouth on the bait
    f.y = S.lure.y;
    if (f.state === 'nibble') {
      if (f.t <= 0) { f.state = 'bite'; f.t = def.window; sound.tone(880, 0.1, 'square', 0.15); sound.tone(1175, 0.15, 'square', 0.15, 0, 0.1); }
    } else if (f.t <= 0) { f.state = 'swim'; f.t = 4; say('Too slow, it spat out the bait'); }
  }
}

/** A fresh press while the bait is in the water: a strike, or a scare. */
function strike() {
  const f = S.fish.find((k) => k.state === 'bite');
  if (f) { hook(f); return; }
  const nibbler = S.fish.find((k) => k.state === 'nibble');
  if (nibbler) { nibbler.state = 'swim'; nibbler.t = 4; say('Too early, you scared it'); }
}

function hook(f) {
  releaseFish();
  f.state = 'hooked';
  S.hooked = f;
  S.mode = 'fight';
  S.out = Math.hypot(S.lure.x - DOCK, S.lure.y - WATER);
  S.from = { x: S.lure.x, y: S.lure.y, out: S.out };
  S.tension = 30;
  S.slack = 0;
  S.surge = 0;
  S.calm = f.kind === 'boot' ? 1e9 : 1.2;
  S.tired = 0;
  say(f.kind === 'boot' ? 'Something heavy…' : `${FISH[f.kind].name} on the line!`);
  sound.tone(330, 0.2, 'triangle', 0.2, 660);
}

function updateFight(dt) {
  const f = S.hooked;
  const def = f.kind === 'boot' ? { pull: 0, reel: 120, size: 22 } : FISH[f.kind];
  // Runs and rests take turns; a tired fish runs more weakly
  if (S.surge > 0) { S.surge -= dt; if (S.surge <= 0) S.calm = rand(1.3, 2.6); }
  else if ((S.calm -= dt) <= 0) { S.surge = rand(0.8, 1.6); sound.noise(0.3, 0.2, 800); }
  S.tired += dt;
  const strength = def.pull * Math.max(0.55, 1 - S.tired / 40);
  const running = S.surge > 0;

  if (keys.fire) {
    S.out -= def.reel * (running ? 0.25 : 1) * dt;
    S.tension += (running ? 20 + strength : 9 + strength * 0.2) * dt;
  } else {
    S.tension -= 40 * dt;
    S.out = Math.min(470, S.out + (running ? strength : strength * 0.15) * dt);
  }
  S.tension = clamp(S.tension, 0, 100);
  S.slack = S.tension <= 0 ? S.slack + dt : 0;

  const t = clamp(S.out / S.from.out, 0, 1.2);
  S.lure.x = clamp(DOCK + (S.from.x - DOCK) * t + (running && !reduceMotion ? Math.sin(S.time * 14) * 7 : 0), DOCK, 465);
  S.lure.y = clamp(WATER + 10 + (S.from.y - WATER - 10) * t + (running ? 10 : 0), WATER + 8, MUD - 8);
  f.x = S.lure.x + def.size * 0.5;
  f.y = Math.max(S.lure.y, WATER + def.size * 0.4);    // a big fish stays under the surface
  f.dir = running ? 1 : -1;

  if (S.tension >= 100) snap();
  else if (S.slack > 2.5) { say('The line went slack and it shook free'); f.state = f.kind === 'boot' ? 'boot' : 'swim'; f.t = 4; S.hooked = null; bringHome(); }
  else if (S.out <= 12) land();
}

function snap() {
  S.lines--;
  S.snapped++;
  const f = S.hooked;
  f.state = f.kind === 'boot' ? 'boot' : 'swim';
  f.t = 5;
  S.hooked = null;
  say('Snap! The line broke');
  sound.tone(900, 0.25, 'sawtooth', 0.2, 90);
  bringHome();
  if (S.lines <= 0) endLevel({ stars: 0, score: S.score, title: 'No line left', reason: `Still missing: ${missing()}` });
}

function land() {
  const f = S.hooked;
  S.hooked = null;
  S.fish.splice(S.fish.indexOf(f), 1);
  bringHome();
  if (f.kind === 'boot') { say('An old boot. Back to the shore with it'); sound.noise(0.2, 0.2, 300); return; }
  const def = FISH[f.kind];
  S.got[f.kind] = (S.got[f.kind] || 0) + 1;
  S.score += def.points;
  say(`You landed a ${def.name}!`);
  floatText('+' + def.points, 110, 110, '#fff3b0');
  burst(110, WATER, '#dff6ff', 16, 150, 4);
  [523, 659, 880].forEach((n, i) => sound.tone(n, 0.15, 'sine', 0.2, 0, i * 0.08));
  // A new one swims in, so the pond never runs short
  if (f.kind !== 'elder') { const fresh = newFish(f.kind); fresh.x = 465; fresh.dir = -1; S.fish.push(fresh); }
  if (!missing()) {
    const score = S.score + Math.round((S.level.time - S.time) * 5) + S.lines * 100;
    endLevel({ stars: starsFor(S.snapped, S.time, S.level.par), score, title: 'A fine catch!', reason: `Order filled in ${formatTime(S.time)}` });
  }
}

const starsFor = (snapped, time, par) => 1 + (snapped === 0 ? 1 : 0) + (time <= par ? 1 : 0);

function chooseBait(n) {
  if (S.mode !== 'ready' || S.level.baits < 2) return;
  S.bait = (n + S.level.baits) % S.level.baits;
  sound.click();
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  if (action === 'up') chooseBait(S.bait - 1);
  if (action === 'down') chooseBait(S.bait + 1);
  if (action !== 'fire') return;
  if (S.mode === 'ready') startCast();
  else if (S.mode === 'water') strike();
}
const baitBox = (i) => ({ x: 176 + i * 100, y: 40, w: 92, h: 34 });
function onPointer(type, x, y) {
  if (type === 'down') {
    for (let i = 0; i < S.level.baits; i++) {
      const b = baitBox(i);
      if (S.mode === 'ready' && x >= b.x && x <= b.x + b.w && y >= b.y - 4 && y <= b.y + b.h + 4) { chooseBait(i); return; }
    }
    keys.fire = true;
    onPress('fire');
  } else if (type === 'up') keys.fire = false;
}

const hudValues = () => [['Score', S.score], ['Dusk in', formatTime(Math.max(0, S.level.time - S.time))], ['Lines', S.lines], ['Landed', Object.entries(S.level.want).reduce((s, [k, n]) => s + Math.min(n, S.got[k] || 0), 0) + '/' + Object.values(S.level.want).reduce((s, n) => s + n, 0)]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawFish(c, kind, x, y, dir, size, time) {
  const def = FISH[kind];
  c.save();
  c.translate(x, y);
  c.scale(dir, 1);
  const wag = reduceMotion ? 0 : Math.sin(time * 7 + x * 0.05) * size * 0.12;
  c.fillStyle = def.color;
  c.beginPath(); c.ellipse(0, 0, size * 0.6, size * (kind === 'pike' ? 0.18 : 0.3), 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.moveTo(-size * 0.5, 0); c.lineTo(-size * 0.9, -size * 0.28 + wag); c.lineTo(-size * 0.9, size * 0.28 + wag); c.fill();
  c.fillStyle = 'rgba(0,0,0,.25)';
  if (kind === 'perch' || kind === 'pike') for (let i = -1; i <= 1; i++) c.fillRect(i * size * 0.18 - 2, -size * 0.18, 3, size * 0.34);
  c.fillStyle = '#fff'; circle(c, size * 0.34, -size * 0.07, Math.max(2.5, size * 0.09)); c.fill();
  c.fillStyle = '#111'; circle(c, size * 0.36, -size * 0.07, Math.max(1.2, size * 0.045)); c.fill();
  if (kind === 'cat' || kind === 'elder') {
    c.strokeStyle = kind === 'elder' ? '#fff1cf' : '#d8c8e8'; c.lineWidth = 1.5;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(size * 0.52, size * 0.05); c.quadraticCurveTo(size * 0.8, s * size * 0.15, size * 0.72, s * size * 0.32 + wag); c.stroke(); }
  }
  c.restore();
}

function drawBoot(c, x, y) {
  c.fillStyle = '#4a3426';
  c.beginPath(); c.moveTo(x - 9, y - 16); c.lineTo(x + 3, y - 16); c.lineTo(x + 3, y - 2); c.lineTo(x + 15, y + 2); c.lineTo(x + 14, y + 9); c.lineTo(x - 9, y + 9); c.fill();
}

function panel(c, x, y, w, h) {
  c.fillStyle = 'rgba(25,38,20,.78)';
  roundRect(c, x, y, w, h, 8); c.fill();
}

function drawGame(c, time) {
  const dusk = clamp(S.time / S.level.time, 0, 1);
  const t = reduceMotion ? 0 : time;
  const sky = c.createLinearGradient(0, 0, 0, WATER);
  sky.addColorStop(0, `hsl(${205 + dusk * 45}, 55%, ${72 - dusk * 42}%)`);
  sky.addColorStop(1, `hsl(${45 - dusk * 30}, 70%, ${82 - dusk * 32}%)`);
  c.fillStyle = sky; c.fillRect(0, 0, W, WATER);
  c.fillStyle = '#6d8a52';
  c.beginPath(); c.moveTo(0, WATER); for (let x = 0; x <= W; x += 40) c.quadraticCurveTo(x + 20, WATER - 50 - (x % 120) / 4, x + 40, WATER - 22); c.lineTo(W, WATER); c.fill();
  // The willow
  c.fillStyle = '#5a4330'; c.fillRect(424, 92, 18, WATER - 92);
  c.fillStyle = '#4f7a3a'; circle(c, 433, 100, 46); c.fill();
  c.strokeStyle = '#6a9a48'; c.lineWidth = 2;
  for (let i = 0; i < 13; i++) {
    const x = 386 + i * 8;
    c.beginPath(); c.moveTo(x, 110); c.quadraticCurveTo(x + Math.sin(t + i) * 8, 145, x + Math.sin(t * 1.3 + i) * 10, 170 + (i % 3) * 10); c.stroke();
  }

  const water = c.createLinearGradient(0, WATER, 0, H);
  water.addColorStop(0, '#4f9a9a'); water.addColorStop(1, '#15313a');
  c.fillStyle = water; c.fillRect(0, WATER, W, H - WATER);
  c.fillStyle = '#4a3b25'; c.fillRect(0, MUD, W, H - MUD);
  c.strokeStyle = '#2f6b45'; c.lineWidth = 4;
  for (let i = 0; i < 16; i++) {
    const x = 12 + i * 31;
    c.beginPath(); c.moveTo(x, MUD + 4); c.quadraticCurveTo(x + Math.sin(t + i) * 12, MUD - 20, x + Math.sin(t + i * 2) * 8, MUD - 34 - (i % 4) * 9); c.stroke();
  }
  for (const f of S.fish) {
    if (f.kind === 'boot') drawBoot(c, f.x, f.y);
    else drawFish(c, f.kind, f.x, f.y, f.dir, FISH[f.kind].size, t);
  }
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2;
  c.beginPath(); for (let x = 0; x <= W; x += 10) c.lineTo(x, WATER + Math.sin(x * 0.07 + t * 2) * 2); c.stroke();
  for (const [a, b] of S.level.pads) {
    for (let x = a + 12; x <= b - 8; x += 22) {
      c.fillStyle = '#3f8f46'; c.beginPath(); c.ellipse(x, WATER, 14, 6, 0, 0.3, Math.PI * 2); c.lineTo(x, WATER); c.fill();
    }
    c.fillStyle = '#f6c1d5'; circle(c, (a + b) / 2, WATER - 6, 5); c.fill();
  }

  // Dock, angler and rod
  c.fillStyle = '#8a6038'; c.fillRect(0, WATER - 26, DOCK, 14);
  c.fillStyle = '#6b472a'; for (const x of [14, 90]) c.fillRect(x, WATER - 14, 9, 60);
  c.fillStyle = '#2f4a6b'; roundRect(c, 40, WATER - 72, 26, 44, 9); c.fill();
  c.fillStyle = '#c58b62'; circle(c, 53, WATER - 82, 11); c.fill();
  c.fillStyle = '#d6b45a'; c.beginPath(); c.ellipse(53, WATER - 90, 20, 6, 0, 0, Math.PI * 2); c.fill();
  circle(c, 53, WATER - 93, 9); c.fill();
  const bend = S.mode === 'fight' ? S.tension / 100 * 26 : 0;
  const tip = { x: TIP.x + bend * 0.4, y: TIP.y + bend };
  c.strokeStyle = '#4a2e18'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(60, WATER - 50); c.quadraticCurveTo(95, TIP.y + 6, tip.x, tip.y); c.stroke();

  if (S.mode !== 'ready' && S.mode !== 'charging') {
    c.strokeStyle = S.mode === 'fight' && S.tension > 75 ? '#ff6b5a' : 'rgba(255,255,255,.85)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(tip.x, tip.y);
    if (S.mode === 'water') {
      const bite = S.fish.some((f) => f.state === 'bite');
      const nibble = S.fish.some((f) => f.state === 'nibble');
      const bob = bite ? 7 : nibble && !reduceMotion ? Math.sin(t * 18) * 2.5 : 0;
      c.lineTo(S.lure.x, WATER - 4 + bob); c.lineTo(S.lure.x, S.lure.y); c.stroke();
      c.fillStyle = '#fff'; circle(c, S.lure.x, WATER - 3 + bob, 6); c.fill();
      c.fillStyle = '#d62f20'; c.beginPath(); c.arc(S.lure.x, WATER - 3 + bob, 6, Math.PI, 0); c.fill();
      if (bite) {
        c.fillStyle = '#d62f20'; circle(c, S.lure.x, WATER - 38, 17); c.fill();
        c.fillStyle = '#fff'; c.font = 'bold 26px ' + INFO.font; c.textAlign = 'center'; c.fillText('!', S.lure.x, WATER - 29);
      }
    } else { c.lineTo(S.lure.x, S.lure.y); c.stroke(); }
    c.fillStyle = BAITS[S.bait].color; circle(c, S.lure.x, S.lure.y, 4.5); c.fill();
  }

  // Order card, bait boxes, meters and messages
  const wants = Object.entries(S.level.want);
  panel(c, 6, 6, 160, 10 + wants.length * 20);
  c.font = '14px ' + INFO.font; c.textAlign = 'left';
  wants.forEach(([k, n], i) => {
    const done = (S.got[k] || 0) >= n;
    c.fillStyle = done ? '#b8e986' : '#f4eeda';
    c.fillText(`${done ? '✓ ' : ''}${FISH[k].name} ${Math.min(n, S.got[k] || 0)}/${n}`, 14, 26 + i * 20);
  });
  c.textAlign = 'center';
  for (let i = 0; i < S.level.baits; i++) {
    const b = baitBox(i);
    panel(c, b.x, b.y, b.w, b.h);
    if (i === S.bait) { c.strokeStyle = '#ffd166'; c.lineWidth = 3; roundRect(c, b.x, b.y, b.w, b.h, 8); c.stroke(); }
    c.fillStyle = BAITS[i].color; circle(c, b.x + 13, b.y + 17, 5); c.fill();
    c.fillStyle = '#f4eeda'; c.fillText(BAITS[i].name, b.x + 54, b.y + 22);
  }
  if (S.mode === 'charging') meter(c, 'Cast power', S.power, '#ffd166');
  if (S.mode === 'fight') meter(c, S.surge > 0 ? 'It runs! Ease off' : 'Line tension · hold to reel', S.tension / 100, S.tension > 75 ? '#ff6b5a' : S.tension < 15 ? '#8fd3ff' : '#9be37a');
  if (S.mode === 'charging') {
    c.fillStyle = '#fff3b0'; const x = castX(S.power);
    c.beginPath(); c.moveTo(x - 8, WATER - 18); c.lineTo(x + 8, WATER - 18); c.lineTo(x, WATER - 5); c.fill();
  }
  if (S.messageTime > 0) {
    panel(c, 60, H - 44, W - 120, 30);
    c.fillStyle = '#fff3b0'; c.font = '16px ' + INFO.font; c.textAlign = 'center'; c.fillText(S.message, W / 2, H - 24);
  }
}

function meter(c, text, value, color) {
  panel(c, 120, 82, 240, 44);
  c.fillStyle = '#f4eeda'; c.font = '14px ' + INFO.font; c.textAlign = 'center'; c.fillText(text, W / 2, 100);
  c.fillStyle = '#10190c'; c.fillRect(134, 108, 212, 10);
  c.fillStyle = color; c.fillRect(134, 108, 212 * clamp(value, 0, 1), 10);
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
