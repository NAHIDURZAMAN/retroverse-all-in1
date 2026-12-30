/* =========================================================
   145 · CAVE COPTER: game.js
   Hold to climb, let go to sink: fly a little helicopter
   through the crystal caves to the landing pad. Plain
   JavaScript and canvas, no libraries.

   Sections: 1 caves → 2 helpers and sound → 3 carving a cave
             → 4 the copter → 5 controls → 6 drawing
             → 7 shared shell (saving, screens, input, loop)
   ========================================================= */
'use strict';

const W = 480;
const H = 560;
const INFO = { id: 'cave-copter', font: 'Verdana, "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Caves. Every cave is carved from its seed, so it is
   always the same rock.
     metres: length · speed: px/s · gap: height of the tunnel · swing: how much it climbs and dives
     spikes, gates (moving rock jaws), bats, winds: how many · dark: only your lamp lights the cave
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Cave Mouth', text: 'Hold Space, the mouse or your finger to climb. Let go to sink. Gather the crystals on the way.', seed: 3, metres: 300, speed: 120, gap: 300, swing: 60, hue: 24 },
  { name: 'Echo Hall', text: 'The tunnel starts to rise and fall. Short taps keep you level.', seed: 12, metres: 360, speed: 130, gap: 265, swing: 95, hue: 200 },
  { name: 'Dripstone', text: 'Stone teeth hang from the roof and stand on the floor.', seed: 21, metres: 400, speed: 135, gap: 260, swing: 90, spikes: 12, hue: 40 },
  { name: 'Breathing Rock', text: 'Stone jaws slide up and down. Fly through the middle of the opening.', seed: 34, metres: 440, speed: 140, gap: 255, swing: 85, spikes: 6, gates: 6, hue: 280 },
  { name: 'Bat Roost', text: 'Bats bob up and down in the dark. Do not bump into them.', seed: 47, metres: 480, speed: 150, gap: 250, swing: 95, spikes: 8, bats: 10, hue: 320 },
  { name: 'Draughty Shafts', text: 'Warm and cold draughts push you up or down. Watch the arrows.', seed: 55, metres: 520, speed: 155, gap: 240, swing: 90, spikes: 10, winds: 6, hue: 170 },
  { name: 'Lamp Light', text: 'No daylight reaches here. Your lamp shows only what is close.', seed: 62, metres: 500, speed: 140, gap: 250, swing: 80, spikes: 10, bats: 4, dark: true, hue: 225 },
  { name: 'The Squeeze', text: 'A long narrow crawl. Small, gentle movements win.', seed: 78, metres: 560, speed: 160, gap: 175, swing: 75, spikes: 8, hue: 10 },
  { name: 'Grinding Deep', text: 'Jaws, bats and draughts, one after another.', seed: 85, metres: 640, speed: 175, gap: 225, swing: 100, spikes: 12, gates: 8, bats: 8, winds: 4, hue: 260 },
  { name: 'Heart of the Mountain', text: 'The deepest cave of all. Fly your very best.', seed: 99, metres: 750, speed: 190, gap: 205, swing: 105, spikes: 18, gates: 9, bats: 10, winds: 5, hue: 0 },
];
const EXTRA = null;
const CRYSTAL_GOAL = 0.8;      // the share of crystals needed for a star
const starRules = () => ['Reach the landing pad', `Gather at least ${CRYSTAL_GOAL * 100}% of the crystals`, 'Arrive without a single bump'];

/* ---------------------------------------------------------
   2. Helpers and sound
   --------------------------------------------------------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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
   3. Carving a cave
   --------------------------------------------------------- */
const COPTER_X = 130;          // where the copter is on the screen
const PX = 10;                 // pixels in one metre
const GRAVITY = 430;
const LIFT = 520;              // upward pull while holding (net of gravity)
const TOP_SPEED = 210;         // fastest climb or dive
const HALF_W = 17;             // size of the copter for bumping
const HALF_H = 11;
let S = null;

/** The safe line through the middle of the cave. */
function pathAt(d) {
  const ease = clamp((d - 250) / 500, 0, 1) * clamp((S.length - 250 - d) / 400, 0, 1);
  return 280 + S.level.swing * ease * (0.7 * Math.sin(d / 230 + S.p1) + 0.3 * Math.sin(d / 101 + S.p2));
}

/** Where the roof and the floor are (rough rock, never closer to the line than half the gap). */
function wallsAt(d) {
  const open = S.level.gap / 2 + 90 * (1 - clamp((d - 200) / 500, 0, 1));
  const rough = (o) => 9 * (1 + Math.sin(d / 37 + o)) + 6 * (1 + Math.sin(d / 17 + o * 3));
  const y = pathAt(d);
  return [Math.max(8, y - open - rough(S.p1)), Math.min(H - 8, y + open + rough(S.p2))];
}

function setupLevel(level) {
  const dice = makeRandom(level.seed);
  const between = (a, b) => a + dice() * (b - a);
  S = {
    level, length: level.metres * PX, p1: between(0, 6), p2: between(0, 6),
    spikes: [], gates: [], bats: [], winds: [], crystals: [],
    y: 280, vy: 0, dist: 0, time: 0, hull: 3, safe: 0, got: 0, started: false, touch: false,
  };
  const spread = (count, fn) => {
    for (let i = 0; i < (count || 0); i++) fn(700 + (S.length - 1200) * (i + between(0.25, 0.75)) / count, i);
  };
  spread(level.gates, (d) => S.gates.push({ d, phase: between(0, 6), rate: between(1.3, 2), open: 140, amp: 34 }));
  const nearGate = (d, room) => S.gates.some((g) => Math.abs(g.d - d) < room);
  const clearOfGates = (d) => { while (nearGate(d, 110)) d += 30; return d; };
  spread(level.spikes, (d, i) => {
    d = clearOfGates(d);
    const top = i % 2 === 0;
    const [a, b] = wallsAt(d);
    // the tip stops 42 px short of the safe line
    const tip = pathAt(d) + (top ? -1 : 1) * between(42, 58);
    if (top ? tip > a + 15 : tip < b - 15) S.spikes.push({ d, top, tip, w: between(16, 24) });
  });
  spread(level.bats, (d) => {
    d = clearOfGates(d + 90);
    const side = dice() < 0.5 ? -1 : 1;
    if (S.spikes.some((s) => Math.abs(s.d - d) < 90)) d += 100;
    S.bats.push({ d, off: side * between(68, 80), phase: between(0, 6) });
  });
  spread(level.winds, (d, i) => S.winds.push({ d: d - 100, len: 260, push: (i % 2 ? 1 : -1) * 170 }));
  for (let d = 500, k = 0; d < S.length - 300; d += 130, k++) {
    if (nearGate(d, 50)) continue;
    S.crystals.push({ d, y: pathAt(d) + 14 * Math.sin(k * 1.3), gone: false });
  }
}

/* ---------------------------------------------------------
   4. The copter
   --------------------------------------------------------- */
const holding = () => keys.up || keys.fire || S.touch;
const batY = (b) => pathAt(b.d) + b.off + Math.sin(S.time * 3 + b.phase) * 20;
const gateY = (g) => pathAt(g.d) + Math.sin(S.time * g.rate + g.phase) * g.amp;

/** Is the copter (at height y) touching rock or a bat? */
function touching() {
  for (const o of [-HALF_W + 4, 0, HALF_W - 4]) {
    const [a, b] = wallsAt(S.dist + o);
    if (S.y - HALF_H < a || S.y + HALF_H > b) return true;
  }
  for (const s of S.spikes) {
    const near = Math.abs(s.d - S.dist) - HALF_W * 0.6;
    if (near >= s.w) continue;
    const reach = 1 - Math.max(0, near) / s.w;          // the spike is pointed
    const base = wallsAt(s.d)[s.top ? 0 : 1];
    const edge = base + (s.tip - base) * reach;
    if (s.top ? S.y - HALF_H < edge : S.y + HALF_H > edge) return true;
  }
  for (const g of S.gates) {
    if (Math.abs(g.d - S.dist) < HALF_W + 16 && Math.abs(S.y - gateY(g)) > g.open / 2 - HALF_H) return true;
  }
  return S.bats.some((b) => Math.abs(b.d - S.dist) < HALF_W + 9 && Math.abs(batY(b) - S.y) < HALF_H + 8);
}

const windAt = (d) => S.winds.find((w) => d >= w.d && d <= w.d + w.len);

function updateGame(dt) {
  if (!S.started) {                       // hover until the first press
    if (!holding()) return;
    S.started = true;
  }
  S.time += dt;
  S.safe = Math.max(0, S.safe - dt);
  const wind = windAt(S.dist);
  S.vy += ((holding() ? -LIFT : GRAVITY) + (wind ? wind.push : 0)) * dt;
  S.vy = clamp(S.vy, -TOP_SPEED, TOP_SPEED);
  S.y += S.vy * dt;
  S.dist += S.level.speed * dt;
  if (holding() && Math.floor(S.time * 11) !== Math.floor((S.time - dt) * 11)) sound.noise(0.05, 0.08, 500);

  for (const c of S.crystals) {
    if (!c.gone && Math.abs(c.d - S.dist) < HALF_W + 7 && Math.abs(c.y - S.y) < HALF_H + 13) {
      c.gone = true; S.got++;
      sound.tone(900 + (S.got % 5) * 120, 0.1, 'sine', 0.14);
      burst(COPTER_X, c.y, '#8ff7ff', 6, 80, 3);
    }
  }
  if (S.safe <= 0 && touching()) bump();
  else {       // while blinking the copter can't be hurt, but stays inside the tunnel
    const [a, b] = wallsAt(S.dist);
    S.y = clamp(S.y, a + HALF_H, b - HALF_H);
  }
  if (game.state === 'playing' && S.dist >= S.length) land();
}

function bump() {
  S.hull--;
  S.safe = 2;
  sound.noise(0.4, 0.4, 800);
  sound.tone(200, 0.25, 'sawtooth', 0.14, 80);
  burst(COPTER_X, S.y, '#ffa94d', 20, 160, 4);
  floatText('Bump!', COPTER_X, S.y - 30, '#fff');
  S.y = pathAt(S.dist);                   // bounced back to the middle
  S.vy = 0;
  if (S.hull <= 0) endLevel({ stars: 0, score: 0, title: 'Grounded!', reason: `Three bumps, ${Math.round((S.length - S.dist) / PX)} m from the pad` });
}

const starsFor = (got, all, hull) => 1 + (got >= Math.ceil(all * CRYSTAL_GOAL) ? 1 : 0) + (hull === 3 ? 1 : 0);

function land() {
  const all = S.crystals.length;
  endLevel({
    stars: starsFor(S.got, all, S.hull),
    score: 500 + S.got * 50 + S.hull * 250,
    title: 'Safe landing!',
    reason: `${S.got} of ${all} crystals${S.hull === 3 ? ', not a scratch' : ''}`,
  });
}

/* ---------------------------------------------------------
   5. Controls
   --------------------------------------------------------- */
const onKey = () => false;
function onPress() {}
function onRelease() { if (S) S.touch = false; }

/** Holding the mouse button or a finger on the cave climbs. */
function onPointer(type) {
  if (type === 'down') S.touch = true;
  else if (type === 'up') S.touch = false;
}

const hudValues = () => [['Crystals', S.got + '/' + S.crystals.length], ['To go', Math.max(0, Math.round((S.length - S.dist) / PX)) + ' m'],
  ['Hull', '♥'.repeat(S.hull) || '–']];

/* ---------------------------------------------------------
   6. Drawing
   --------------------------------------------------------- */
function drawCopter(c, x, y, tilt, spin) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.strokeStyle = '#d9e2ec'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-10, 12); c.lineTo(12, 12); c.moveTo(-6, 7); c.lineTo(-7, 12); c.moveTo(7, 7); c.lineTo(8, 12); c.stroke();
  c.fillStyle = '#e8a100'; c.fillRect(-24, -3, 14, 5);
  c.fillStyle = '#ffc83d'; c.beginPath(); c.ellipse(2, 0, 15, 10, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#bde9ff'; c.beginPath(); c.ellipse(8, -2, 7, 6, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#d9480f'; c.fillRect(-8, 2, 12, 3);
  c.strokeStyle = '#fff'; c.lineWidth = 2.5;
  const blade = 4 + 18 * Math.abs(Math.cos(spin));
  c.beginPath(); c.moveTo(-blade, -13); c.lineTo(blade, -13); c.moveTo(0, -13); c.lineTo(0, -9);
  c.moveTo(-24, -1 - 7 * Math.cos(spin)); c.lineTo(-24, -1 + 7 * Math.cos(spin)); c.stroke();
  c.restore();
}

function drawGame(c, time) {
  const left = S.dist - COPTER_X;                 // cave distance at the left edge
  const t0 = reduceMotion ? 0 : time;
  const hue = S.level.hue;
  const sx = (d) => d - left;
  c.fillStyle = `hsl(${hue},35%,13%)`; c.fillRect(0, 0, W, H);
  // far rocks move slowly
  c.fillStyle = `hsl(${hue},35%,18%)`;
  for (let i = Math.floor(left * 0.4 / 90) - 1; i * 90 < left * 0.4 + W + 90; i++) {
    const n = Math.abs(i * 7919 % 97);
    const x = i * 90 - left * 0.4;
    c.beginPath(); c.moveTo(x - 30, 0); c.lineTo(x, 80 + n * 1.6); c.lineTo(x + 30, 0); c.fill();
    c.beginPath(); c.moveTo(x + 15, H); c.lineTo(x + 45, H - 60 - (n * 37 % 130)); c.lineTo(x + 75, H); c.fill();
  }
  for (const w of S.winds) {
    if (sx(w.d) > W || sx(w.d + w.len) < 0) continue;
    const up = w.push < 0;
    c.fillStyle = up ? 'rgba(255,170,80,.14)' : 'rgba(110,190,255,.16)'; c.fillRect(sx(w.d), 0, w.len, H);
    c.strokeStyle = up ? 'rgba(255,200,130,.6)' : 'rgba(170,220,255,.6)'; c.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const x = sx(w.d) + 25 + (i % 4) * 70;
      const y = (((i * 137 + (up ? -1 : 1) * t0 * 90) % H) + H) % H;
      const s = up ? -1 : 1;
      c.beginPath(); c.moveTo(x - 8, y - s * 8); c.lineTo(x, y); c.lineTo(x + 8, y - s * 8); c.stroke();
    }
  }
  for (const s of S.spikes) {
    if (sx(s.d) < -40 || sx(s.d) > W + 40) continue;
    const base = wallsAt(s.d)[s.top ? 0 : 1] + (s.top ? -30 : 30);
    c.fillStyle = `hsl(${hue},30%,48%)`;
    const slope = (s.tip - base) / Math.abs(s.tip - wallsAt(s.d)[s.top ? 0 : 1]);
    const wide = s.w * Math.abs(slope);
    c.beginPath(); c.moveTo(sx(s.d) - wide, base); c.lineTo(sx(s.d), s.tip); c.lineTo(sx(s.d) + wide, base); c.fill();
    c.strokeStyle = `hsl(${hue},50%,72%)`; c.lineWidth = 2; c.stroke();
  }
  for (const g of S.gates) {
    if (sx(g.d) < -40 || sx(g.d) > W + 40) continue;
    const y = gateY(g);
    c.fillStyle = `hsl(${hue},18%,52%)`;
    for (const [from, to] of [[0, y - g.open / 2], [y + g.open / 2, H]]) {
      c.fillRect(sx(g.d) - 16, from, 32, to - from);
      c.fillStyle = 'rgba(0,0,0,.25)';
      for (let k = from + 12; k < to - 4; k += 24) c.fillRect(sx(g.d) - 16, k, 32, 4);
      c.fillStyle = `hsl(${hue},18%,52%)`;
    }
    c.fillStyle = '#ffd43b'; c.fillRect(sx(g.d) - 18, y - g.open / 2 - 6, 36, 6); c.fillRect(sx(g.d) - 18, y + g.open / 2, 36, 6);
  }
  // the roof and the floor
  for (const [i, edge] of [[0, 0], [1, H]]) {
    c.fillStyle = `hsl(${hue},32%,30%)`; c.beginPath(); c.moveTo(-10, edge);
    for (let x = -10; x <= W + 10; x += 10) c.lineTo(x, wallsAt(left + x)[i]);
    c.lineTo(W + 10, edge); c.fill();
    c.strokeStyle = `hsl(${hue},55%,62%)`; c.lineWidth = 3; c.beginPath();
    for (let x = -10; x <= W + 10; x += 10) c.lineTo(x, wallsAt(left + x)[i]);
    c.stroke();
  }
  for (const k of S.crystals) {
    const x = sx(k.d);
    if (k.gone || x < -20 || x > W + 20) continue;
    const y = k.y + Math.sin(t0 * 3 + k.d) * 2;
    c.fillStyle = '#5ce1e6'; c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x + 7, y); c.lineTo(x, y + 10); c.lineTo(x - 7, y); c.fill();
    c.fillStyle = '#e3fdff'; c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x + 2, y); c.lineTo(x - 4, y); c.fill();
  }
  for (const b of S.bats) {
    const x = sx(b.d);
    if (x < -30 || x > W + 30) continue;
    const y = batY(b);
    const flap = reduceMotion ? 4 : Math.sin(time * 14 + b.phase) * 8;
    c.fillStyle = '#c9a7ff'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 17, y - flap); c.lineTo(x - 9, y + 5); c.lineTo(x, y + 3); c.lineTo(x + 9, y + 5); c.lineTo(x + 17, y - flap); c.fill();
    circle(c, x, y, 7); c.fill();
    c.fillStyle = '#ffec99'; c.fillRect(x - 4, y - 2, 2, 2); c.fillRect(x + 2, y - 2, 2, 2);
  }
  // the landing pad at the end
  const pad = sx(S.length);
  if (pad < W + 80) {
    const floor = wallsAt(S.length)[1];
    c.fillStyle = '#dee2e6'; c.fillRect(pad - 40, floor - 10, 80, 10);
    c.fillStyle = '#c92a2a'; c.font = 'bold 10px ' + INFO.font; c.textAlign = 'center'; c.fillText('H', pad, floor - 1);
    c.fillStyle = 'rgba(140,255,170,.2)'; c.fillRect(pad - 3, wallsAt(S.length)[0], 6, floor - wallsAt(S.length)[0]);
  }
  if (S.safe <= 0 || reduceMotion || Math.floor(time * 10) % 2) drawCopter(c, COPTER_X, S.y, S.vy / 900, reduceMotion ? 0 : time * 25);
  if (S.level.dark) {
    const g = c.createRadialGradient(COPTER_X + 40, S.y, 70, COPTER_X + 40, S.y, 290);
    g.addColorStop(0, 'rgba(2,3,10,0)'); g.addColorStop(1, 'rgba(2,3,10,.97)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  if (!S.started && game.state === 'playing') {
    c.fillStyle = '#fff'; c.font = 'bold 22px ' + INFO.font; c.textAlign = 'center';
    c.fillText('Hold to take off', W / 2, 170);
  }
}

/* ---------------------------------------------------------
   7. Shared shell. Saving: unlocked level, stars and best score per level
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
  onRelease();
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
