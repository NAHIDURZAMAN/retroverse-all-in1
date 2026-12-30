/* =========================================================
   84 · SPOT KICK HERO: game.js
   A penalty shootout: you take the kicks and you keep goal.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 matches · 2 helpers and sound · 3 effects · 4 the shootout
             6 drawing · 7 saving · 8 screens · 9 input
             10 canvas size, loop and start-up
   ========================================================= */
'use strict';

const W = 480;
const H = 640;
const INFO = { id: 'spot-kick-hero', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   1. Matches: one shootout each, against a harder side.
     kicks – kicks per side · concede – goals allowed for the third star
   Their keeper:  read (chance of reading your shot) · react (s) · speed (px/s) · reach (px) · sway (px)
   Your shots:    meter (power bar swings per second) · wind (px of drift)
   Their shots:   flight (s) · corner (chance of a corner) · bluff (chance the tell lies)
                  swerve (chance of a bending ball) · wild (chance of missing)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Puddle Lane', text: 'Aim, then stop the power bar. In goal, move your gloves to the ball once it is kicked.', kicks: 3, concede: 1, read: 0.15, react: 0.3, speed: 330, reach: 40, sway: 0, meter: 0.6, wind: 0, flight: 1.15, corner: 0.2, bluff: 0, swerve: 0, wild: 0.2, shirt: '#e4572e' },
  { name: 'Mill Road', text: 'Watch the arrow over the kicker: it shows where they are looking.', kicks: 5, concede: 2, read: 0.2, react: 0.28, speed: 350, reach: 40, sway: 0, meter: 0.65, wind: 0, flight: 1.08, corner: 0.3, bluff: 0, swerve: 0, wild: 0.16, shirt: '#8e44ad' },
  { name: 'Ferry Quay', text: 'Their keeper bounces on the line. Shoot away from where they are.', kicks: 5, concede: 2, read: 0.25, react: 0.26, speed: 370, reach: 41, sway: 55, meter: 0.7, wind: 0, flight: 1.02, corner: 0.35, bluff: 0.08, swerve: 0, wild: 0.14, shirt: '#16a085' },
  { name: 'Windy Common', text: 'The flag shows the wind. It drags your shot sideways, so aim against it.', kicks: 5, concede: 2, read: 0.3, react: 0.25, speed: 380, reach: 42, sway: 20, meter: 0.72, wind: 38, flight: 0.98, corner: 0.4, bluff: 0.1, swerve: 0, wild: 0.12, shirt: '#2980b9' },
  { name: 'Brickworks', text: 'Some kickers now pretend: the arrow can lie.', kicks: 5, concede: 2, read: 0.34, react: 0.24, speed: 395, reach: 42, sway: 30, meter: 0.78, wind: 0, flight: 0.94, corner: 0.45, bluff: 0.25, swerve: 0, wild: 0.1, shirt: '#c0392b' },
  { name: 'Banana Bend', text: 'Their shots swerve in the air. Do not chase the first half of the flight.', kicks: 5, concede: 2, read: 0.38, react: 0.23, speed: 405, reach: 43, sway: 30, meter: 0.82, wind: 0, flight: 0.93, corner: 0.45, bluff: 0.15, swerve: 0.7, wild: 0.1, shirt: '#d4a017' },
  { name: 'Gale Harbour', text: 'A strong wind and a busy keeper.', kicks: 5, concede: 2, read: 0.4, react: 0.22, speed: 415, reach: 43, sway: 60, meter: 0.86, wind: 58, flight: 0.9, corner: 0.5, bluff: 0.2, swerve: 0.3, wild: 0.08, shirt: '#34495e' },
  { name: 'Night Shift', text: 'Quick kickers under the floodlights.', kicks: 5, concede: 2, read: 0.44, react: 0.21, speed: 425, reach: 44, sway: 40, meter: 0.92, wind: 0, flight: 0.84, corner: 0.55, bluff: 0.3, swerve: 0.35, wild: 0.08, shirt: '#e67e22' },
  { name: 'The Old Guard', text: 'Their keeper reads the game. Only firm shots into the corners get past.', kicks: 5, concede: 2, read: 0.55, react: 0.2, speed: 440, reach: 45, sway: 40, meter: 0.95, wind: 30, flight: 0.82, corner: 0.6, bluff: 0.3, swerve: 0.4, wild: 0.06, shirt: '#27636b' },
  { name: 'Cup Final', text: 'Everything at once, with the whole town watching. Be the hero.', kicks: 5, concede: 2, read: 0.6, react: 0.19, speed: 450, reach: 45, sway: 55, meter: 1, wind: 45, flight: 0.8, corner: 0.65, bluff: 0.35, swerve: 0.5, wild: 0.06, shirt: '#7d1f4e' },
];
const EXTRA = null;
const starRules = (level) => ['Win the shootout', 'Miss no more than one of your kicks', `Let in ${level.concede} goal${level.concede > 1 ? 's' : ''} or fewer`];

/* ---------------------------------------------------------
   2. Helpers and sound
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
   3. Effects: particles and floating words (only decoration: they never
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
   4. The shootout
   phases: aim → power → shot → after → runup → save → after → aim …
   --------------------------------------------------------- */
const GOAL = { x: 60, y: 130, w: 360, h: 170 };          // their goal, seen from the spot
const OWN = { x: 30, y: 250, w: 420, h: 260 };           // your goal, seen from behind your gloves
const SPOT = { x: 240, y: 530 };
const FAR = { x: 240, y: 205 };                          // the spot, seen from your goal line
const HOME = { x: 240, y: 405 };                         // where your gloves wait
const KEEPER_Y = 232;
const GLOVE_SPEED = 620;
const GLOVE_REACH = 46;
const RUNUP = 1.3;
let S = null;

function setupLevel(level) {
  S = {
    level, phase: 'aim', t: 0, time: 0, mine: [], theirs: [], saves: 0, score: 0,
    aim: { x: 330, y: 190 }, power: 0, meterT: 0, wind: 0, keeper: { x: HOME.x, y: KEEPER_Y }, dive: null,
    gloves: { ...HOME }, pointer: null, ball: null, shot: null, message: '', good: false, shake: 0,
  };
  newTurn('aim');
}

const goalsOf = (list) => list.filter(Boolean).length;

function newTurn(phase) {
  S.phase = phase;
  S.t = 0;
  S.message = '';
  S.ball = null;
  S.dive = null;
  S.shot = null;
  S.pointer = null;
  S.keeper = { x: HOME.x, y: KEEPER_Y };
  S.gloves = { ...HOME };
  if (phase === 'aim') S.wind = S.level.wind * (random() < 0.5 ? -1 : 1);
  if (phase === 'runup') S.shot = planShot();
}

/** Where the other side will put this kick, and how much the kicker gives away. */
function planShot() {
  const lv = S.level;
  const wild = random() < lv.wild;
  let x;
  let y;
  if (random() < lv.corner) {
    x = random() < 0.5 ? rand(OWN.x + 24, OWN.x + 80) : rand(OWN.x + OWN.w - 80, OWN.x + OWN.w - 24);
    y = random() < 0.55 ? rand(OWN.y + 22, OWN.y + 80) : rand(OWN.y + OWN.h - 80, OWN.y + OWN.h - 24);
  } else {
    x = rand(OWN.x + 60, OWN.x + OWN.w - 60);
    y = rand(OWN.y + 40, OWN.y + OWN.h - 40);
  }
  if (wild) {
    if (random() < 0.5) x = x < 240 ? OWN.x - 18 : OWN.x + OWN.w + 18;
    else y = OWN.y - 34;
  }
  let side = x < 200 ? -1 : x > 280 ? 1 : 0;
  if (random() < lv.bluff) side = side ? -side : (random() < 0.5 ? -1 : 1);
  const bend = random() < lv.swerve ? (random() < 0.5 ? -1 : 1) * rand(55, 95) : 0;
  return { x, y, wild, side, bend, time: lv.flight * rand(0.94, 1.06) };
}

/** Space, Enter, a click or a tap while you are the kicker. */
function strike() {
  if (S.phase === 'aim') {
    S.phase = 'power';
    S.meterT = 0;
    S.power = 0;
    sound.click();
  } else if (S.phase === 'power') shoot();
}

function shoot() {
  const lv = S.level;
  const p = S.power;
  const time = lerp(0.9, 0.44, p);
  // Hitting it too hard makes the ball wild: it sprays about and climbs
  const spray = 4 + Math.max(0, p - 0.72) * 190;
  const tx = S.aim.x + rand(-spray, spray) + S.wind;
  const ty = S.aim.y + rand(-spray, spray) * 0.6 - Math.max(0, p - 0.9) * 620;
  S.ball = { x: SPOT.x, y: SPOT.y, tx, ty, t: 0, time };
  // Their keeper either reads the kick or guesses one of five places
  const guess = pick([[90, 165], [390, 165], [95, 265], [385, 265], [240, 225]]);
  const at = random() < lv.read ? [clamp(tx, GOAL.x, GOAL.x + GOAL.w), clamp(ty, GOAL.y, GOAL.y + GOAL.h)] : guess;
  S.dive = { fx: S.keeper.x, x: at[0], y: at[1] };
  S.phase = 'shot';
  sound.noise(0.12, 0.4, 500);
}

/** How far their keeper gets before the ball arrives. */
function keeperAt(t) {
  const d = S.dive;
  const dist = Math.hypot(d.x - d.fx, d.y - KEEPER_Y) || 1;
  const k = clamp(Math.max(0, t - S.level.react) * S.level.speed / dist, 0, 1);
  return { x: lerp(d.fx, d.x, k), y: lerp(KEEPER_Y, d.y, k) };
}

/** 'wide', 'post', 'in' – judged only by where the ball ends up in a goal frame. */
function judge(x, y, f) {
  const out = x < f.x - 7 || x > f.x + f.w + 7 || y < f.y - 7;
  if (out) return 'wide';
  if (x < f.x + 7 || x > f.x + f.w - 7 || y < f.y + 7) return 'post';
  return 'in';
}

function finishShot() {
  const b = S.ball;
  let res = judge(b.tx, b.ty, GOAL);
  if (res === 'in' && Math.hypot(S.keeper.x - b.tx, S.keeper.y - Math.min(b.ty, 280)) < S.level.reach) res = 'saved';
  const scored = res === 'in';
  S.mine.push(scored);
  if (scored) S.score += 100;
  S.good = scored;
  S.message = { in: 'GOAL!', saved: 'Saved!', post: 'Off the post!', wide: 'Wide!' }[res];
  ending(scored, b.tx, b.ty, res);
}

function finishSave() {
  const b = S.ball;
  let res = judge(b.tx, b.ty, OWN);
  if (Math.hypot(S.gloves.x - b.tx, S.gloves.y - b.ty) < GLOVE_REACH) res = 'saved';
  const scored = res === 'in';
  S.theirs.push(scored);
  if (res === 'saved') { S.saves++; S.score += 150; }
  S.good = !scored;
  S.message = { in: 'They score', saved: 'WHAT A SAVE!', post: 'Off the post!', wide: 'They miss!' }[res];
  ending(scored, b.tx, b.ty, res);
}

function ending(scored, x, y, res) {
  S.phase = 'after';
  S.t = 0;
  if (res === 'post') sound.tone(180, 0.25, 'square', 0.2, 120);
  if (res === 'saved') sound.noise(0.2, 0.5, 900);
  if (S.good) {
    [660, 880].forEach((f, i) => sound.tone(f, 0.16, 'triangle', 0.2, 0, i * 0.09));
    burst(x, y, '#ffe066', 24, 220, 5);
  } else {
    sound.tone(220, 0.3, 'triangle', 0.18, 140);
    if (scored) burst(x, y, '#ffffff', 10, 120, 3);
  }
  if (res !== 'wide' && !reduceMotion) S.shake = 0.25;
}

/** 'win', 'lose' or null while the shootout is still open. */
function decided(mine, theirs, kicks) {
  const a = mine.length;
  const b = theirs.length;
  const g = goalsOf(mine);
  const h = goalsOf(theirs);
  if (a <= kicks && b <= kicks) {
    if (g > h + (kicks - b)) return 'win';
    if (h > g + (kicks - a)) return 'lose';
  }
  if (a >= kicks && a === b && g !== h) return g > h ? 'win' : 'lose';   // sudden death
  return null;
}

function starsFor(mine, theirs, level) {
  const missed = mine.length - goalsOf(mine);
  return 1 + (missed <= 1 ? 1 : 0) + (goalsOf(theirs) <= level.concede ? 1 : 0);
}

function nextKick() {
  const res = decided(S.mine, S.theirs, S.level.kicks);
  if (res) {
    const g = goalsOf(S.mine);
    const h = goalsOf(S.theirs);
    if (res === 'win') endLevel({ stars: starsFor(S.mine, S.theirs, S.level), score: S.score + (g - h) * 100, title: 'You are the hero!', reason: `You win the shootout ${g}–${h}` });
    else endLevel({ stars: 0, score: S.score, title: 'Beaten', reason: `They win the shootout ${h}–${g}` });
    return;
  }
  newTurn(S.mine.length > S.theirs.length ? 'runup' : 'aim');
}

function updateGame(dt) {
  S.time += dt;
  S.t += dt;
  S.shake = Math.max(0, S.shake - dt);
  const dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (S.phase === 'aim' || S.phase === 'power') S.keeper.x = HOME.x + Math.sin(S.time * 2.1) * S.level.sway;

  if (S.phase === 'aim') {
    S.aim.x = clamp(S.aim.x + dx * 260 * dt, GOAL.x - 30, GOAL.x + GOAL.w + 30);
    S.aim.y = clamp(S.aim.y + dy * 200 * dt, GOAL.y - 25, GOAL.y + GOAL.h - 10);
  } else if (S.phase === 'power') {
    S.meterT += dt * S.level.meter;
    const k = S.meterT % 2;
    S.power = k < 1 ? k : 2 - k;
  } else if (S.phase === 'shot') {
    const b = S.ball;
    b.t += dt;
    const k = Math.min(1, b.t / b.time);
    b.x = lerp(SPOT.x, b.tx, k);
    b.y = lerp(SPOT.y, b.ty, k) - Math.sin(Math.PI * k) * 30;
    S.keeper = keeperAt(b.t);
    if (k >= 1) finishShot();
  } else if (S.phase === 'runup') {
    if (S.t >= RUNUP) {
      const s = S.shot;
      S.ball = { x: FAR.x, y: FAR.y, tx: s.x, ty: s.y, t: 0, time: s.time, bend: s.bend };
      S.phase = 'save';
      sound.noise(0.12, 0.4, 500);
    }
  } else if (S.phase === 'save') {
    // Your gloves may only move once the ball has been kicked
    if (dx || dy) {
      S.pointer = null;
      const n = Math.hypot(dx, dy);
      S.gloves.x += (dx / n) * GLOVE_SPEED * dt;
      S.gloves.y += (dy / n) * GLOVE_SPEED * dt;
    } else if (S.pointer) {
      const ox = S.pointer.x - S.gloves.x;
      const oy = S.pointer.y - S.gloves.y;
      const n = Math.hypot(ox, oy);
      const step = Math.min(n, GLOVE_SPEED * dt);
      if (n > 0) { S.gloves.x += (ox / n) * step; S.gloves.y += (oy / n) * step; }
    }
    S.gloves.x = clamp(S.gloves.x, OWN.x, OWN.x + OWN.w);
    S.gloves.y = clamp(S.gloves.y, OWN.y, OWN.y + OWN.h);
    const b = S.ball;
    b.t += dt;
    const k = Math.min(1, b.t / b.time);
    b.x = lerp(FAR.x, b.tx, k) + Math.sin(Math.PI * k) * b.bend;
    b.y = lerp(FAR.y, b.ty, k) - Math.sin(Math.PI * k) * 24;
    if (k >= 1) finishSave();
  } else if (S.phase === 'after' && S.t >= 1.25) nextKick();
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') strike(); }
function onPointer(type, x, y) {
  if (S.phase === 'aim' && type !== 'up') {
    S.aim.x = clamp(x, GOAL.x - 30, GOAL.x + GOAL.w + 30);
    S.aim.y = clamp(y, GOAL.y - 25, GOAL.y + GOAL.h - 10);
  }
  if (type === 'down' && (S.phase === 'aim' || S.phase === 'power')) strike();
  if (S.phase === 'save' || S.phase === 'runup') S.pointer = { x, y };
}

const hudValues = () => [['You', goalsOf(S.mine)], ['Them', goalsOf(S.theirs)],
  ['Kick', Math.max(S.mine.length, S.theirs.length, 1) > S.level.kicks || (S.mine.length >= S.level.kicks && S.theirs.length >= S.level.kicks) ? 'SD' : Math.min(S.level.kicks, S.theirs.length + 1) + '/' + S.level.kicks], ['Saves', S.saves]];

/* ---------------------------------------------------------
   6. Drawing: chalk, mown stripes and a painted crowd
   --------------------------------------------------------- */
function ballShape(c, x, y, r, spin) {
  c.fillStyle = 'rgba(0,0,0,.25)';
  circle(c, x + r * 0.25, y + r * 0.35, r); c.fill();
  c.fillStyle = '#fffdf4';
  circle(c, x, y, r); c.fill();
  c.fillStyle = '#1d2430';
  circle(c, x, y, r * 0.3); c.fill();
  for (let i = 0; i < 5; i++) {
    const a = spin + i * Math.PI * 0.4;
    circle(c, x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.18); c.fill();
  }
}

function net(c, f, depth) {
  c.strokeStyle = 'rgba(255,255,255,.3)';
  c.lineWidth = 1;
  c.beginPath();
  for (let x = f.x; x <= f.x + f.w; x += 20) { c.moveTo(x, f.y); c.lineTo(lerp(x, W / 2, depth), f.y + f.h - 24); }
  for (let y = f.y + 18; y < f.y + f.h; y += 18) { c.moveTo(f.x, y); c.lineTo(f.x + f.w, y); }
  c.stroke();
}

function frameShape(c, f) {
  c.strokeStyle = '#ffffff';
  c.lineWidth = 8;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(f.x, f.y + f.h); c.lineTo(f.x, f.y); c.lineTo(f.x + f.w, f.y); c.lineTo(f.x + f.w, f.y + f.h);
  c.stroke();
}

/** A round little player: shirt, shorts, head. Arms point at (hx, hy) when given. */
function person(c, x, y, s, shirt, hx, hy, lean = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(lean);
  c.strokeStyle = '#2b2d42'; c.lineWidth = 7 * s; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-8 * s, 14 * s); c.lineTo(-13 * s, 40 * s); c.moveTo(8 * s, 14 * s); c.lineTo(13 * s, 40 * s); c.stroke();
  c.fillStyle = shirt; roundRect(c, -15 * s, -22 * s, 30 * s, 40 * s, 10 * s); c.fill();
  c.strokeStyle = shirt; c.lineWidth = 8 * s;
  const ax = hx === undefined ? 24 * s : hx;
  const ay = hy === undefined ? 8 * s : hy;
  c.beginPath(); c.moveTo(-12 * s, -14 * s); c.lineTo(hx === undefined ? -ax : ax - 9 * s, ay); c.moveTo(12 * s, -14 * s); c.lineTo(hx === undefined ? ax : ax + 9 * s, ay); c.stroke();
  c.fillStyle = '#e8b48a'; circle(c, 0, -34 * s, 12 * s); c.fill();
  c.fillStyle = '#4a2c1a'; c.beginPath(); c.arc(0, -37 * s, 12 * s, Math.PI, 0); c.fill();
  c.restore();
}

function gloveShape(c, x, y, r) {
  for (const s of [-1, 1]) {
    c.fillStyle = '#ffd400';
    roundRect(c, x + s * r * 0.55 - r * 0.42, y - r * 0.55, r * 0.84, r * 1.15, r * 0.35); c.fill();
    c.strokeStyle = '#1d2430'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#1d2430'; c.fillRect(x + s * r * 0.55 - r * 0.42, y + r * 0.42, r * 0.84, r * 0.18);
  }
}

function crowd(c, y, rows, time) {
  c.fillStyle = '#23314f';
  c.fillRect(-10, y, W + 20, rows * 14 + 8);
  const hues = ['#ffd400', '#ef476f', '#06d6a0', '#f1f5f9', '#4cc9f0'];
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < 32; i++) {
      const hop = !reduceMotion && S.phase === 'after' && S.good ? Math.abs(Math.sin(time * 9 + i + r)) * 5 : 0;
      c.fillStyle = hues[(i * 7 + r * 3) % 5];
      circle(c, i * 16 + (r % 2) * 8, y + 10 + r * 14 - hop, 5); c.fill();
    }
  }
}

function pitch(c, top) {
  for (let i = 0, y = top; y < H; i++) {
    const h = 24 + i * 9;
    c.fillStyle = i % 2 ? '#2f8f4a' : '#35a155';
    c.fillRect(-10, y, W + 20, h + 10);
    y += h;
  }
}

function tallies(c) {
  const rows = [['YOU', S.mine], ['THEM', S.theirs]];
  c.textAlign = 'left';
  c.font = 'bold 13px ' + INFO.font;
  rows.forEach(([name, list], r) => {
    const y = 20 + r * 22;
    c.fillStyle = '#fff';
    c.fillText(name, 12, y + 5);
    const from = Math.max(0, list.length - S.level.kicks);
    for (let i = 0; i < S.level.kicks; i++) {
      const v = list[from + i];
      c.fillStyle = v === undefined ? 'rgba(255,255,255,.25)' : v ? '#56e39f' : '#ff5d73';
      circle(c, 66 + i * 19, y, 7); c.fill();
      if (v !== undefined) { c.fillStyle = '#10202c'; c.textAlign = 'center'; c.fillText(v ? '✓' : '✕', 66 + i * 19, y + 4.5); c.textAlign = 'left'; }
    }
  });
}

function banner(c, text, y, color, size = 22) {
  c.font = `bold ${size}px ` + INFO.font;
  c.textAlign = 'center';
  c.lineWidth = 5;
  c.lineJoin = 'round';
  c.strokeStyle = '#10202c';
  c.strokeText(text, W / 2, y);
  c.fillStyle = color;
  c.fillText(text, W / 2, y);
}

/** True when the screen shows your goal (you are the keeper). */
const keeping = () => S.phase === 'runup' || S.phase === 'save' || (S.phase === 'after' && S.theirs.length === S.mine.length && S.theirs.length > 0);

function drawShooting(c, time) {
  crowd(c, 58, 4, time);
  pitch(c, 120);
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(0, GOAL.y + GOAL.h); c.lineTo(W, GOAL.y + GOAL.h); c.stroke();
  c.strokeRect(30, GOAL.y + GOAL.h, W - 60, 110);
  circle(c, SPOT.x, SPOT.y + 10, 4); c.fillStyle = '#fff'; c.fill();
  c.fillStyle = 'rgba(10,30,45,.35)'; c.fillRect(GOAL.x, GOAL.y, GOAL.w, GOAL.h);
  net(c, GOAL, 0.12);
  frameShape(c, GOAL);
  const k = S.keeper;
  const lean = S.dive ? clamp((S.dive.x - S.dive.fx) / 180, -1, 1) * clamp((S.ball.t - S.level.react) * 4, 0, 1) : 0;
  person(c, k.x, clamp(k.y + 12, 150, 262), 1.1, S.level.shirt, undefined, undefined, lean);
  gloveShape(c, k.x + lean * 30 - 26, clamp(k.y, 140, 280), 9);
  gloveShape(c, k.x + lean * 30 + 26, clamp(k.y, 140, 280), 9);

  if (S.level.wind && (S.phase === 'aim' || S.phase === 'power')) banner(c, (S.wind < 0 ? '◀◀ ' : '') + 'WIND' + (S.wind > 0 ? ' ▶▶' : ''), 340, '#bfe9ff', 18);
  if (S.ball) {
    const p = Math.min(1, S.ball.t / S.ball.time);
    ballShape(c, S.ball.x, S.ball.y, lerp(22, 12, p), time * (S.phase === 'shot' ? 12 : 0));
  } else ballShape(c, SPOT.x, SPOT.y, 22, 0.4);

  if (S.phase === 'aim' || S.phase === 'power') {
    person(c, SPOT.x - 62, SPOT.y + 18, 1.5, '#1565d8');
    c.strokeStyle = '#ffd400'; c.lineWidth = 3;
    circle(c, S.aim.x, S.aim.y, 15); c.stroke();
    c.beginPath(); c.moveTo(S.aim.x - 23, S.aim.y); c.lineTo(S.aim.x - 8, S.aim.y); c.moveTo(S.aim.x + 8, S.aim.y); c.lineTo(S.aim.x + 23, S.aim.y);
    c.moveTo(S.aim.x, S.aim.y - 23); c.lineTo(S.aim.x, S.aim.y - 8); c.moveTo(S.aim.x, S.aim.y + 8); c.lineTo(S.aim.x, S.aim.y + 23); c.stroke();
    // Power bar: green is firm and true, red sprays and flies high
    const x = 436;
    const y = 390;
    c.fillStyle = '#10202c'; roundRect(c, x - 4, y - 4, 30, 208, 9); c.fill();
    c.fillStyle = '#9fb3c8'; c.fillRect(x, y, 22, 200);
    c.fillStyle = '#56e39f'; c.fillRect(x, y + 200 * 0.28, 22, 200 * 0.22);
    c.fillStyle = '#ff5d73'; c.fillRect(x, y, 22, 200 * 0.1);
    if (S.phase === 'power') { c.fillStyle = '#ffd400'; c.fillRect(x - 6, y + 200 * (1 - S.power) - 3, 34, 7); }
    banner(c, S.phase === 'aim' ? 'Aim, then press Space or tap' : 'Press or tap again to kick!', 615, '#fff', 17);
  }
}

function drawKeeping(c, time) {
  crowd(c, 58, 6, time);
  pitch(c, 150);
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, 170); c.lineTo(W, 170); c.moveTo(150, 170); c.lineTo(20, H); c.moveTo(330, 170); c.lineTo(460, H); c.stroke();
  const run = S.phase === 'runup' ? clamp(S.t / RUNUP, 0, 1) : 1;
  person(c, lerp(150, 222, run), lerp(160, 182, run), 0.75, S.level.shirt);
  if (S.phase === 'runup') {
    const side = S.shot.side;
    c.fillStyle = '#ffd400'; circle(c, 240, 108, 22); c.fill();
    c.fillStyle = '#10202c'; c.font = 'bold 30px ' + INFO.font; c.textAlign = 'center';
    c.fillText(side < 0 ? '←' : side > 0 ? '→' : '↑', 240, 119);
    banner(c, 'You are in goal. Get ready…', 560, '#fff', 19);
  }
  frameShape(c, OWN);
  c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1;
  c.beginPath();
  for (let x = OWN.x + 30; x < OWN.x + OWN.w; x += 30) { c.moveTo(x, OWN.y); c.lineTo(x, OWN.y + OWN.h); }
  for (let y = OWN.y + 30; y < OWN.y + OWN.h; y += 30) { c.moveTo(OWN.x, y); c.lineTo(OWN.x + OWN.w, y); }
  c.stroke();
  const g = S.gloves;
  c.strokeStyle = 'rgba(255,212,0,.55)'; c.lineWidth = 2; circle(c, g.x, g.y, GLOVE_REACH); c.stroke();
  if (S.ball) {
    const p = Math.min(1, S.ball.t / S.ball.time);
    ballShape(c, S.ball.x, S.ball.y, lerp(8, 24, p), time * (S.phase === 'save' ? 12 : 0));
  } else ballShape(c, FAR.x, FAR.y + 6, 8, 0);
  gloveShape(c, g.x, g.y, 27);
}

function drawGame(c, time) {
  c.fillStyle = '#16223a';
  c.fillRect(0, 0, W, H);
  c.save();
  if (S.shake > 0) c.translate(Math.sin(time * 70) * S.shake * 14, 0);
  if (keeping()) drawKeeping(c, time);
  else drawShooting(c, time);
  c.restore();
  tallies(c);
  if (S.phase === 'after') banner(c, S.message, 360, S.good ? '#ffd400' : '#ff9db0', 38);
}

/* ---------------------------------------------------------
   7. Saving: unlocked level, stars and best score per level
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
   8. Screens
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
   9. Input: keyboard, on-screen buttons and the canvas itself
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
   10. Canvas size: as large as fits, sharp on high-density screens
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
