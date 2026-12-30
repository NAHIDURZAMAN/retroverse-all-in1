/* =========================================================
   140 · WAVE RIDER: game.js
   Carve a breaking wave, fly off its lip and ride the barrel.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the wave and the rider
             → tricks and trouble → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 640;
const INFO = { id: 'wave-rider', font: '"Trebuchet MS", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. goal: points to reach · time: how long the wave lasts (s)
   par: seconds for the third star · speed: of the breaking curl (px/s)
   every: seconds between hazards (0 = none) · hazards: which kinds · tube: the wave throws barrels
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Dawn Patrol', text: 'Carve down for speed, then up over the lip to fly. Land it!', goal: 1500, time: 75, par: 40, speed: 170, every: 0, hazards: [], tube: false },
  { name: 'Spin Cycle', text: 'In the air, hold ← or → to spin. Finish the half turn before you land.', goal: 2500, time: 80, par: 45, speed: 175, every: 0, hazards: [], tube: false },
  { name: 'Buoy Lane', text: 'Red buoys bob low on the face. Stay above them.', goal: 3000, time: 80, par: 48, speed: 180, every: 5, hazards: ['buoy'], tube: false },
  { name: 'Green Room', text: 'When the lip throws, stall close to the foam and hide in the barrel.', goal: 3500, time: 85, par: 52, speed: 180, every: 0, hazards: [], tube: true },
  { name: 'Driftwood Bay', text: 'Logs ride high on the wave. Duck under them.', goal: 3800, time: 85, par: 55, speed: 190, every: 4.5, hazards: ['log'], tube: false },
  { name: 'Jelly Season', text: 'Jellyfish drift in the middle of the face.', goal: 4500, time: 90, par: 60, speed: 195, every: 4.5, hazards: ['jelly'], tube: true },
  { name: 'Rocky Point', text: 'Buoys below, logs above. Pick your line.', goal: 5000, time: 90, par: 62, speed: 205, every: 4, hazards: ['buoy', 'log'], tube: false },
  { name: 'Storm Swell', text: 'A fast wave. Keep pumping or the foam will have you.', goal: 5500, time: 90, par: 65, speed: 225, every: 4.5, hazards: ['buoy', 'jelly'], tube: true },
  { name: 'Night Glass', text: 'Glowing water and everything that floats in it.', goal: 6000, time: 100, par: 72, speed: 220, every: 3.8, hazards: ['buoy', 'log', 'jelly'], tube: true },
  { name: 'The Big Blue', text: 'The swell of the year. Show it everything you have.', goal: 7500, time: 110, par: 85, speed: 235, every: 3.6, hazards: ['buoy', 'log', 'jelly'], tube: true },
];
const EXTRA = null;
const starRules = (level) => [`Score ${level.goal} points`, 'Never wipe out', `Reach the score within ${formatTime(level.par)}`];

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
   The wave and the rider
   h: height on the face (0 = bottom, FACE = the lip) · x: how far ahead of the foam
   angle: where the board points (+ is up the face) · v: speed
   --------------------------------------------------------- */
const FACE = 250;
const TROUGH = 545;
const G = 300;           // gravity along the face
const AIR_G = 430;       // and in the air
const HAZARDS = { buoy: { h: 0.16, r: 17 }, log: { h: 0.86, r: 17 }, jelly: { h: 0.5, r: 16 } };
let S = null;

function setupLevel(level) {
  S = {
    level, time: 0, score: 0, lives: 3, wipes: 0, x: 200, h: FACE * 0.4, v: level.speed, angle: 0,
    air: false, vy: 0, spin: 0, grab: 0, grabbing: 0, down: 0, snapReady: false, tube: 0, tubeTime: 0,
    last: '', combo: 0, comboTime: 0, safe: 1.5, spawn: 4, things: [], pointer: null, message: '',
  };
}

/** Is the wave throwing a barrel right now? Five seconds out of every thirteen. */
const tubeOpen = () => S.level.tube && S.time % 13 > 6;

function steering() {
  let turn = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  if (!turn && S.pointer !== null) {
    const dy = TROUGH - S.h - 20 - S.pointer;          // above the surfer = carve up
    turn = clamp(dy / 60, -1, 1);
    if (Math.abs(dy) < 14) turn = 0;
  }
  return turn;
}

function updateGame(dt) {
  S.time += dt;
  S.safe = Math.max(0, S.safe - dt);
  S.comboTime -= dt;
  if (S.comboTime <= 0) S.combo = 0;
  if (S.down > 0) {                                     // swimming back to the board
    S.down -= dt;
    if (S.down <= 0) respawn();
  } else if (S.air) updateAir(dt);
  else updateFace(dt);
  if (game.state !== 'playing') return;
  updateHazards(dt);
  if (game.state === 'playing' && S.time >= S.level.time) {
    endLevel({ stars: 0, score: S.score, title: 'The wave closed out', reason: `${S.level.goal - S.score} points short` });
  }
}

function updateFace(dt) {
  const turn = steering();
  const before = S.angle;
  if (turn) S.angle += turn * 3.2 * dt;
  else S.angle -= S.angle * Math.min(1, 0.9 * dt);      // the board settles into a flat line
  S.angle = clamp(S.angle, -1.2, 1.2);

  // The wave pushes hardest close to the foam
  let target = S.level.speed + (S.x < 160 ? 60 : 0);
  let pull = 0.8;
  if (keys.right || keys.fire) { target += 120; pull = 1.6; }
  if (keys.left) { target = S.level.speed * 0.6; pull = 2.2; }
  else if (S.v < target) pull = Math.max(pull, 1.6);      // the wave soon gives speed back
  if (S.x > 380) target = Math.min(target, S.level.speed - 40);   // too far out, the water is flat
  S.v += ((target - S.v) * pull - G * Math.sin(S.angle)) * dt;
  S.v = clamp(S.v, 90, 460);

  S.h += S.v * Math.sin(S.angle) * dt;
  S.x += (S.v * Math.cos(S.angle) - S.level.speed) * dt;
  S.x = Math.min(S.x, 430);

  if (S.h <= 0) { S.h = 0; if (S.angle < 0) S.angle = 0; }
  if (S.h > FACE * 0.78 && S.angle > 0.35) S.snapReady = true;
  if (S.snapReady && before > 0 && S.angle <= 0 && turn < 0 && S.h > FACE * 0.7) {
    S.snapReady = false;
    trick('Snap', 120);
    burst(riderX(), TROUGH - S.h, '#ffffff', 16, 170, 4);
  }
  if (S.h >= FACE) {
    S.h = FACE;
    if (S.v * Math.sin(S.angle) > 90) takeOff();
    else if (S.angle > 0) S.angle = 0;
  }
  if (S.h < FACE * 0.6) S.snapReady = false;

  const inside = tubeOpen() && S.x < 130 && S.h > FACE * 0.2 && S.h < FACE * 0.8;
  if (inside) { S.tube += dt; S.tubeTime += dt; }
  else if (S.tube > 0) leaveTube();
  if (S.x < 12) wipeOut('The foam got you');
}

function takeOff() {
  S.air = true;
  S.vy = S.v * Math.sin(S.angle) + 70;               // the lip throws you up
  S.spin = 0;
  S.grab = 0;
  S.grabbing = 0;
  S.snapReady = false;
  if (S.tube > 0) leaveTube();
  sound.noise(0.18, 0.2, 2400);
}

function updateAir(dt) {
  S.vy -= AIR_G * dt;
  S.h += S.vy * dt;
  S.x = Math.min(430, S.x + (S.v * Math.cos(S.angle) - S.level.speed) * dt);
  S.spin += ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * 8.5 * dt;
  if (keys.fire) { S.grab += dt; S.grabbing = 0.12; }
  else S.grabbing = Math.max(0, S.grabbing - dt);       // letting go takes a moment
  if (S.h <= FACE && S.vy < 0) land();
}

/** How far the board is from pointing along the wave (either end first is fine). */
const spinError = (spin) => Math.abs(spin - Math.round(spin / Math.PI) * Math.PI);

function land() {
  S.h = FACE;
  S.air = false;
  if (spinError(S.spin) > 0.85) { wipeOut('Landed sideways'); return; }
  if (S.grabbing > 0) { wipeOut('Let go of the board earlier'); return; }
  const halves = Math.round(Math.abs(S.spin) / Math.PI);
  let name = halves ? `${halves * 180} spin` : 'Air';
  let points = 180 + halves * 200;
  if (S.grab > 0.15) { name = 'Grab ' + name; points += Math.round(Math.min(1, S.grab) * 250); }
  S.angle = -clamp(S.angle, 0.3, 1);
  S.v = clamp(S.v, 150, 380);
  S.x = Math.max(S.x, 40);
  trick(name, points);
  burst(riderX(), TROUGH - FACE, '#ffffff', 14, 150, 4);
  sound.noise(0.25, 0.25, 900);
}

/* ---------------------------------------------------------
   Tricks and trouble
   --------------------------------------------------------- */
/** A new kind of trick is worth full points, the same one again only 60 %. A chain multiplies. */
function trick(name, points) {
  if (name === S.last) points = Math.round(points * 0.6);
  S.last = name;
  S.combo = Math.min(4, S.combo + 1);
  S.comboTime = 6;
  const total = Math.round(points * (1 + (S.combo - 1) * 0.25));
  floatText(`${name} +${total}`, clamp(riderX(), 80, W - 80), TROUGH - S.h - 60, '#fff7c2');
  sound.tone(440 + S.combo * 90, 0.18, 'triangle', 0.2, 880 + S.combo * 90);
  addScore(total);
}

function addScore(points) {
  S.score += points;
  if (S.score >= S.level.goal && game.state === 'playing') {
    const score = S.score + Math.round((S.level.time - S.time) * 10) + S.lives * 100;
    endLevel({ stars: starsFor(S.wipes, S.time, S.level.par), score, title: 'Stoked!', reason: `${S.level.goal} points in ${formatTime(S.time)}` });
  }
}

function leaveTube() {
  const seconds = S.tube;
  S.tube = 0;
  if (seconds > 0.4) trick('Barrel', Math.round(Math.min(5, seconds) * 180));
}

function wipeOut(why) {
  S.lives--;
  S.wipes++;
  S.combo = 0;
  S.tube = 0;
  S.air = false;
  S.down = 1.4;
  burst(riderX(), TROUGH - S.h, '#ffffff', 40, 260, 5);
  floatText(why, W / 2, 200, '#ffffff');
  sound.noise(0.8, 0.4, 600);
  if (S.lives <= 0) endLevel({ stars: 0, score: S.score, title: 'Wiped out', reason: why });
}

function respawn() {
  S.down = 0;
  S.x = 210;
  S.h = FACE * 0.4;
  S.v = S.level.speed;
  S.angle = 0;
  S.safe = 2.5;
  S.things = S.things.filter((t) => t.x > S.x + 200);
}

function updateHazards(dt) {
  const level = S.level;
  if (level.every && (S.spawn -= dt) <= 0) {
    S.spawn = level.every * rand(0.85, 1.25);
    S.things.push({ kind: pick(level.hazards), x: S.x + 420 });
  }
  for (const t of S.things) {
    t.x -= level.speed * dt;                             // they float; the wave runs past them
    const def = HAZARDS[t.kind];
    if (S.down > 0 || S.safe > 0 || S.air) continue;
    if (Math.abs(t.x - S.x) < def.r + 8 && Math.abs(def.h * FACE - S.h) < def.r + 10) {
      t.x = -999;
      wipeOut(t.kind === 'jelly' ? 'Stung by a jellyfish' : 'Hit a ' + (t.kind === 'log' ? 'log' : 'buoy'));
      if (game.state !== 'playing') return;
    }
  }
  S.things = S.things.filter((t) => t.x > -80);
}

const starsFor = (wipes, time, par) => 1 + (wipes === 0 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress() {}
function onPointer(type, x, y) {
  if (type === 'down') S.pointer = y;
  else if (type === 'move' && S.pointer !== null) S.pointer = y;
  else if (type === 'up') S.pointer = null;
}

const hudValues = () => [['Score', S.score], ['Goal', S.level.goal], ['Time', formatTime(Math.max(0, S.level.time - S.time))], ['Boards', S.lives]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
/** Where the rider is on the screen: the camera follows only half of the way. */
const riderX = () => 215 + (S.x - 200) * 0.55;

function drawGame(c, time) {
  const night = S.level.name === 'Night Glass';
  const t = reduceMotion ? 0 : time;
  const lip = TROUGH - FACE;
  const foam = riderX() - S.x;

  const sky = c.createLinearGradient(0, 0, 0, lip);
  sky.addColorStop(0, night ? '#0b1033' : '#ff9e7a');
  sky.addColorStop(1, night ? '#27406b' : '#ffe6b0');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = night ? '#e8f0ff' : '#fff3c4'; circle(c, 380, 90, night ? 26 : 40); c.fill();
  // Far headland with two palms
  c.fillStyle = night ? '#12203f' : '#c8795f';
  c.beginPath(); c.moveTo(0, lip); c.lineTo(0, lip - 46); c.quadraticCurveTo(80, lip - 74, 190, lip); c.fill();
  c.strokeStyle = c.fillStyle; c.lineWidth = 4;
  for (const px of [46, 78]) {
    c.beginPath(); c.moveTo(px, lip - 50); c.lineTo(px + 6, lip - 90); c.stroke();
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(px + 6, lip - 90); c.quadraticCurveTo(px + 6 + s * 14, lip - 102, px + 6 + s * 24, lip - 82); c.stroke(); }
  }

  // The face of the wave, with lines that stream past to show the speed
  const face = c.createLinearGradient(0, lip, 0, H);
  face.addColorStop(0, night ? '#2fd1c5' : '#7fe0cf');
  face.addColorStop(0.35, night ? '#11707f' : '#1f9aa6');
  face.addColorStop(1, night ? '#061f33' : '#0b4f6c');
  c.fillStyle = face; c.fillRect(0, lip, W, H - lip);
  c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2;
  const flow = reduceMotion ? 0 : S.time * S.level.speed;
  for (let i = 0; i < 22; i++) {
    const x = ((i * 97 - flow) % 560 + 560) % 560 - 40;
    const y = lip + 20 + (i * 53) % (H - lip - 30);
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 20, y - 5, x + 44, y - 2); c.stroke();
  }
  c.strokeStyle = '#fff'; c.lineWidth = 5;
  c.beginPath();
  for (let x = 0; x <= W; x += 12) c.lineTo(x, lip + Math.sin(x * 0.05 + t * 5) * 3);
  c.stroke();

  for (const thing of S.things) drawHazard(c, thing.kind, foam + thing.x, TROUGH - HAZARDS[thing.kind].h * FACE + Math.sin(t * 3 + thing.x * 0.02) * 2);

  if (S.down <= 0) drawRider(c, riderX(), TROUGH - S.h);

  // The curl: a throwing lip and boiling foam behind the rider
  if (tubeOpen()) {
    c.fillStyle = 'rgba(190,255,240,.55)';
    c.beginPath(); c.moveTo(foam - 10, lip - 40);
    c.quadraticCurveTo(foam + 150, lip - 50, foam + 135, lip + 70);
    c.quadraticCurveTo(foam + 100, lip + 5, foam - 10, lip + 30); c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,.95)';
  for (let i = 0; i < 48; i++) {
    const row = i % 12;
    const y = lip - 25 + row * 32;
    const x = foam - 18 - Math.floor(i / 12) * 26 - (row % 3) * 7 + Math.sin(t * 7 + i) * 7;
    circle(c, x, y, 24 + (i % 3) * 5); c.fill();
  }
  if (foam > 30) c.fillRect(0, lip - 20, foam - 30, H);

  if (tubeOpen() && game.state === 'playing') label(c, S.tube > 0 ? 'IN THE BARREL!' : 'Barrel! Stall (←) by the foam', 120);
  if (S.combo > 1) label(c, 'Chain ×' + S.combo, 34);
  if (S.time < 6 && S.level.name === LEVELS[0].name) label(c, '↓ to build speed, then ↑ over the lip', 66);
  // How far the wave has run
  c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(20, H - 16, W - 40, 6);
  c.fillStyle = '#ffd166'; c.fillRect(20, H - 16, (W - 40) * clamp(S.score / S.level.goal, 0, 1), 6);
}

function label(c, text, y) {
  c.font = 'bold 19px ' + INFO.font; c.textAlign = 'center';
  c.lineWidth = 4; c.strokeStyle = 'rgba(5,40,58,.8)'; c.strokeText(text, W / 2, y);
  c.fillStyle = '#fff'; c.fillText(text, W / 2, y);
}

function drawHazard(c, kind, x, y) {
  if (kind === 'buoy') {
    c.fillStyle = '#e4572e'; circle(c, x, y, 16); c.fill();
    c.fillStyle = '#fff'; c.fillRect(x - 16, y - 3, 32, 6);
    c.fillStyle = '#333'; c.fillRect(x - 2, y - 28, 4, 13);
  } else if (kind === 'log') {
    c.fillStyle = '#8a5a34'; roundRect(c, x - 24, y - 11, 48, 22, 10); c.fill();
    c.fillStyle = '#d9a86c'; circle(c, x + 17, y, 8); c.fill();
    c.strokeStyle = '#5b3a1e'; c.lineWidth = 2; circle(c, x + 17, y, 4); c.stroke();
  } else {
    c.fillStyle = 'rgba(255,120,200,.92)';
    c.beginPath(); c.arc(x, y, 16, Math.PI, 0); c.fill();
    c.strokeStyle = 'rgba(255,170,225,.95)'; c.lineWidth = 3;
    for (let i = -10; i <= 10; i += 10) { c.beginPath(); c.moveTo(x + i, y); c.quadraticCurveTo(x + i - 6, y + 10, x + i, y + 18); c.stroke(); }
  }
}

function drawRider(c, x, y) {
  c.save();
  c.translate(x, y - 6);
  if (S.safe > 0 && !reduceMotion) c.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(S.time * 12));
  c.rotate(S.air ? -S.angle * 0.4 : -S.angle);
  // A spinning board is seen turning: its length shrinks and grows
  c.scale(Math.cos(S.air ? S.spin : 0) || 0.05, 1);
  c.fillStyle = '#ffd166';
  c.beginPath(); c.ellipse(0, 6, 34, 6, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#e4572e'; c.fillRect(-20, 4, 40, 3);
  const crouch = S.air && keys.fire ? 9 : 0;
  c.strokeStyle = '#3a2233'; c.lineWidth = 6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-13, 2); c.lineTo(-6, -12 + crouch / 2); c.lineTo(0, -16 + crouch); c.lineTo(8, -12 + crouch / 2); c.lineTo(14, 2); c.stroke();
  c.strokeStyle = '#6a3fa0'; c.lineWidth = 10;
  c.beginPath(); c.moveTo(0, -17 + crouch); c.lineTo(5, -31 + crouch); c.stroke();
  c.strokeStyle = '#b9734a'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(3, -28 + crouch);
  if (crouch) c.lineTo(0, 3); else c.lineTo(-17, -24);
  c.moveTo(5, -28 + crouch); c.lineTo(22, -30 + crouch); c.stroke();
  c.fillStyle = '#b9734a'; circle(c, 8, -40 + crouch, 7); c.fill();
  c.fillStyle = '#1d2b53'; c.beginPath(); c.arc(8, -42 + crouch, 7.5, Math.PI * 0.9, Math.PI * 2.05); c.fill();
  c.restore();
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
