/* =========================================================
   85 · SCRAPYARD BIKERS: game.js
   A pseudo-3D motorbike race where riders may shove each other.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 races · 2 helpers and sound · 3 effects · 4 the track
             5 riders and rules · 6 drawing · 7 saving · 8 screens
             9 input · 10 canvas size, loop and start-up
   ========================================================= */
'use strict';

const W = 480;
const H = 640;
const INFO = { id: 'scrapyard-bikers', font: '"Arial Narrow", "Roboto Condensed", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Races.
     road: [segments, bend (− left, + right), climb] one after the other
     rivals – how many · pace – their speed (share of your top speed)
     temper – how keen they are to shove · grit – how much shoving they take
     hit – balance their shove costs you · junk – segments between obstacles
     ko – riders to knock off for the third star
   --------------------------------------------------------- */
const THEMES = {
  dusk: { sky: ['#3b1d4a', '#f28a4b'], land: ['#8a5a34', '#7d502e'], road: ['#4b4450', '#453f4a'], edge: ['#f4e3b2', '#b83b2e'], far: '#4a2540' },
  noon: { sky: ['#4aa8d8', '#d9f0f4'], land: ['#c9a35c', '#bd9752'], road: ['#6b6660', '#64605a'], edge: ['#ffffff', '#d1495b'], far: '#8c7a5b' },
  night: { sky: ['#070b1f', '#27315c'], land: ['#232b33', '#1e252d'], road: ['#3a3d4a', '#343744'], edge: ['#ffd166', '#3a86ff'], far: '#0d1230' },
  rain: { sky: ['#4a5560', '#98a4ac'], land: ['#4d5a45', '#46523f'], road: ['#3d444c', '#383f47'], edge: ['#dfe7ea', '#e07a1f'], far: '#39444d' },
  frost: { sky: ['#6c8fc7', '#e9f2ff'], land: ['#dfe9f2', '#d2dfec'], road: ['#6d7a89', '#657281'], edge: ['#ffffff', '#2a6f97'], far: '#8fa6c4' },
};
const LEVELS = [
  { name: 'Back Lot', theme: 'noon', text: 'The throttle is always open. Steer, and shove riders who are beside you. Two quick shoves knock one off.', rivals: 5, pace: 0.84, temper: 0.1, grit: 100, hit: 25, junk: 110, ko: 1, road: [[200, 0, 0], [180, 2, 0], [160, 0, 0], [180, -2, 0], [200, 0, 0]] },
  { name: 'Tin Alley', theme: 'dusk', text: 'Oil drums and tyre stacks lie on the road. Go round them.', rivals: 5, pace: 0.86, temper: 0.18, grit: 100, hit: 28, junk: 65, ko: 1, road: [[140, 0, 0], [180, -3, 0], [140, 0, 800], [180, 3, -800], [160, 0, 0], [160, -2, 0], [140, 0, 0]] },
  { name: 'Dust Bowl', theme: 'noon', text: 'Long bends push you outwards. Lean into them early.', rivals: 6, pace: 0.875, temper: 0.22, grit: 100, hit: 30, junk: 70, ko: 2, road: [[120, 0, 0], [260, 4, 0], [120, 0, 0], [260, -4, 0], [120, 0, 600], [220, 3, -600], [140, 0, 0]] },
  { name: 'Crane Hill', theme: 'dusk', text: 'Over the heaps and down again. Watch for what hides behind a crest.', rivals: 6, pace: 0.89, temper: 0.26, grit: 110, hit: 32, junk: 60, ko: 2, road: [[120, 0, 0], [130, 0, 1600], [130, 2, -1600], [130, 0, 1900], [130, -3, -1900], [150, 0, 1200], [200, 3, -1200], [150, 0, 0], [160, 0, 0]] },
  { name: 'Night Run', theme: 'night', text: 'Headlamps only. The junk comes up fast.', rivals: 6, pace: 0.9, temper: 0.3, grit: 110, hit: 34, junk: 52, ko: 2, road: [[140, 0, 0], [180, -4, 0], [120, 3, 500], [180, 0, -500], [200, 4, 0], [120, -4, 0], [200, 0, 0], [180, -2, 0], [130, 0, 0]] },
  { name: 'Wet Breakers', theme: 'rain', text: 'More oil slicks in the wet. They make your bike wander.', rivals: 6, pace: 0.91, temper: 0.34, grit: 110, hit: 34, junk: 46, ko: 2, oil: 0.6, road: [[140, 0, 0], [200, 3, 0], [160, -3, 700], [160, 0, -700], [200, -4, 0], [160, 2, 0], [200, 4, 0], [180, 0, 0]] },
  { name: 'Iron Gorge', theme: 'dusk', text: 'These riders hit back. Watch for the ! over their heads.', rivals: 7, pace: 0.92, temper: 0.55, grit: 115, hit: 38, junk: 52, ko: 3, road: [[140, 0, 0], [180, 5, 600], [120, -3, -600], [160, 0, 1000], [180, -5, -1000], [200, 0, 0], [180, 4, 0], [160, -2, 0], [200, 0, 0]] },
  { name: 'Frost Flats', theme: 'frost', text: 'A long, cold race with a tough pack.', rivals: 7, pace: 0.93, temper: 0.5, grit: 115, hit: 38, junk: 46, ko: 3, road: [[200, 0, 0], [240, -3, 0], [120, 0, 700], [240, 4, -700], [220, 0, 0], [200, -5, 0], [180, 3, 0], [240, 0, 0]] },
  { name: 'The Corkscrew', theme: 'night', text: 'Bend after bend in the dark.', rivals: 7, pace: 0.94, temper: 0.55, grit: 120, hit: 40, junk: 44, ko: 3, road: [[120, 0, 0], [130, 5, 500], [130, -5, -500], [130, 4, 800], [130, -6, -800], [130, 5, 0], [130, -4, 600], [130, 6, -600], [180, 0, 0], [160, -3, 0], [200, 0, 0]] },
  { name: 'King of the Heap', theme: 'dusk', text: 'The whole yard wants your crown. Ride hard and hit first.', rivals: 7, pace: 0.95, temper: 0.65, grit: 125, hit: 42, junk: 40, ko: 3, oil: 0.3, road: [[160, 0, 0], [220, 4, 900], [160, -5, -900], [160, 0, 1500], [160, 3, -1500], [220, -4, 0], [200, 5, 500], [180, -3, -500], [260, 0, 0], [180, 0, 0]] },
];
const EXTRA = null;
const starRules = (level) => ['Reach the line in the first three', 'Win the race', `Knock ${level.ko} rider${level.ko > 1 ? 's' : ''} off`];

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
   4. The track: a list of short road pieces. Positions along
   the road are distances; positions across it are −1 … 1
   (left edge … right edge).
   --------------------------------------------------------- */
const SEG = 200;
const ROAD = 1000;
const VMAX = 6000;

const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;

function buildTrack(level) {
  const segs = [];
  let y = 0;
  for (const [n, bend, climb] of level.road) {
    for (let i = 0; i < n; i++) {
      const soft = Math.min(1, i / 40, (n - i) / 40);        // bends start and end gently
      segs.push({ curve: bend * soft, y: y + climb * ease(i / n), y2: y + climb * ease((i + 1) / n) });
    }
    y += climb;
  }
  return segs;
}

/** Drums, tyres and oil. The same road always has the same junk. */
function buildJunk(level, segs, seed) {
  const r = makeRandom(seed);
  const list = [];
  for (let i = 90; i < segs.length - 60; i += Math.round(level.junk * (0.6 + r() * 0.8))) {
    const roll = r();
    const type = roll < (level.oil || 0.15) ? 'oil' : roll < 0.6 ? 'drum' : 'tyres';
    list.push({ z: i * SEG, x: [-0.65, -0.25, 0.25, 0.65][Math.floor(r() * 4)], type, hit: false });
  }
  return list;
}

/* ---------------------------------------------------------
   5. Riders and rules
   --------------------------------------------------------- */
const REACH_X = 0.52;      // how far across you can shove
const REACH_Z = 300;       // …and how far ahead or behind
const SHIRTS = ['#e63946', '#2a9d8f', '#f4a261', '#8338ec', '#80b918', '#ff5da2', '#219ebc'];
const NAMES = ['Rusty', 'Bolt', 'Gasket', 'Nettle', 'Crank', 'Sparky', 'Widget'];
let S = null;

const newRider = (more) => ({ z: 0, x: 0, v: 0, push: 0, balance: 100, down: 0, safe: 0, swing: 0, swingSide: 0, ...more });

function setupLevel(level) {
  const n = LEVELS.indexOf(level);
  const track = buildTrack(level);
  S = {
    level, track, length: (track.length - 30) * SEG, junk: buildJunk(level, track, 900 + n),
    me: newRider({ x: 0, v: 0 }), rivals: [], time: 0, kos: 0, falls: 0, cool: 0, steer: 0, pointer: null, press: null, count: 2.4, place: level.rivals + 1,
  };
  for (let i = 0; i < level.rivals; i++) {
    S.rivals.push(newRider({
      id: i, name: NAMES[i], color: SHIRTS[i], z: 450 + i * 420, x: i % 2 ? 0.5 : -0.5, lane: i % 2 ? 0.45 : -0.45,
      top: VMAX * level.pace * (0.95 + i * 0.012), balance: level.grit, think: 0, wind: 0, done: 0,
    }));
  }
}

const beside = (a, b) => Math.abs(a.z - b.z) < REACH_Z && Math.abs(a.x - b.x) < REACH_X;

/** Off the bike: a short, harmless tumble into the scrap. */
function tumble(r, mine) {
  r.down = 2.4;
  r.balance = 0;
  r.swing = 0;
  r.wind = 0;
  if (mine) {
    S.falls++;
    floatText('WIPE OUT!', W / 2, 430, '#ff8a80');
  } else {
    S.kos++;
    floatText(r.name + ' is off!', W / 2, 430, '#ffe066');
    burst(W / 2 + clamp(r.x - S.me.x, -1, 1) * 200, 540, '#ffe066', 18, 220, 5);
  }
  sound.noise(0.35, 0.5, 600);
  sound.tone(300, 0.3, 'sawtooth', 0.12, 80);
}

function hurt(r, amount, push, mine) {
  if (r.down > 0 || r.safe > 0) return;
  r.balance -= amount;
  r.push = push;
  if (r.balance <= 0) tumble(r, mine);
}

/** Space, ✋, a click or a tap: an elbow to whoever is beside you. */
function shove() {
  const me = S.me;
  if (S.cool > 0 || me.down > 0 || S.count > 0) return false;
  S.cool = 0.45;
  const near = S.rivals.filter((r) => r.down <= 0 && beside(me, r)).sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0];
  me.swing = 0.25;
  me.swingSide = near ? (near.x < me.x ? -1 : 1) : (me.swingSide > 0 ? -1 : 1);
  if (!near) { sound.noise(0.1, 0.15, 2500); return false; }
  near.wind = 0;                                             // a shove spoils their swing
  hurt(near, 65, me.swingSide * 1.0, false);
  sound.noise(0.15, 0.45, 1200);
  burst(W / 2 + me.swingSide * 55, 560, '#ffffff', 8, 130, 4);
  return true;
}

function recover(r, dt, full) {
  r.safe = Math.max(0, r.safe - dt);
  r.swing = Math.max(0, r.swing - dt);
  if (r.down > 0) {
    r.down -= dt;
    r.v = Math.max(0, r.v - 9000 * dt);
    if (r.down <= 0) { r.balance = full; r.safe = 1.5; r.x = clamp(r.x, -0.8, 0.8); r.push = 0; }
    return true;
  }
  r.balance = Math.min(full, r.balance + 14 * dt);
  r.x += r.push * dt;
  r.push *= Math.pow(0.02, dt);
  return false;
}

function moveMe(dt) {
  const me = S.me;
  if (recover(me, dt, 100)) { me.z += me.v * dt; return; }
  const offRoad = Math.abs(me.x) > 1.02;
  const top = offRoad ? VMAX * 0.45 : VMAX;
  if (keys.down) me.v = Math.max(VMAX * 0.3, me.v - 7000 * dt);
  else if (me.v < top) me.v = Math.min(top, me.v + 2400 * dt);
  else me.v = Math.max(top, me.v - 5000 * dt);

  let steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (steer) S.pointer = null;
  else if (S.pointer !== null) steer = clamp((S.pointer - me.x) * 7, -1, 1);
  S.steer += (steer - S.steer) * Math.min(1, 12 * dt);
  const fast = me.v / VMAX;
  const curve = S.track[clamp(Math.floor(me.z / SEG), 0, S.track.length - 1)].curve;
  me.x += S.steer * 1.9 * Math.min(1, fast * 1.6) * dt;
  me.x -= curve * fast * fast * 0.22 * dt;
  me.x = clamp(me.x, -1.5, 1.5);
  me.z += me.v * dt;
  if (offRoad && me.balance < 30 && me.push) tumble(me, true);
}

function moveRival(r, dt) {
  const me = S.me;
  const lv = S.level;
  if (recover(r, dt, lv.grit)) { r.z += r.v * dt; return; }
  const gap = r.z - me.z;
  // A little rubber band keeps the pack close enough to fight
  let top = r.top * (gap > 5000 ? 0.93 : gap < -3500 ? 1.1 : 1);
  if (r.done) top = VMAX * 0.5;
  r.v = r.v < top ? Math.min(top, r.v + 2300 * dt) : Math.max(top, r.v - 3000 * dt);
  if (Math.abs(r.x) > 1.05) r.v = Math.min(r.v, VMAX * 0.45);
  r.z += r.v * dt;

  r.think -= dt;
  if (r.think <= 0) { r.think = 1 + random() * 2; r.lane = rand(-0.7, 0.7); }
  let goal = r.lane;
  if (beside(r, me) && lv.temper > 0.4) goal = me.x + (r.x < me.x ? -0.38 : 0.38);
  const ahead = S.junk.find((j) => !j.hit && j.z > r.z && j.z - r.z < 1500 && Math.abs(j.x - goal) < 0.3);
  if (ahead) goal = ahead.x > 0 ? ahead.x - 0.45 : ahead.x + 0.45;
  if (Math.abs(r.push) < 0.3) r.x += clamp(goal - r.x, -0.7 * dt, 0.7 * dt);
  r.x = clamp(r.x, -1.5, 1.5);

  // Their shove: an ! first, so you can strike first or swerve away
  if (r.wind > 0) {
    r.wind -= dt;
    if (r.wind <= 0) {
      r.swing = 0.25;
      r.swingSide = me.x < r.x ? -1 : 1;
      if (beside(r, me) && me.down <= 0) { hurt(me, lv.hit, r.swingSide * 1.2, true); sound.noise(0.15, 0.4, 900); }
    }
  } else if (beside(r, me) && me.down <= 0 && me.safe <= 0 && Math.abs(r.push) < 0.3 && random() < lv.temper * dt * 2) r.wind = 0.6;
}

/** Riding into junk. */
function hitJunk(r, before, mine) {
  if (r.down > 0) return;
  for (const j of S.junk) {
    if (j.hit || j.z < before || j.z >= r.z || Math.abs(j.x - r.x) > (j.type === 'oil' ? 0.24 : 0.2)) continue;
    if (j.type === 'oil') {
      r.push = (random() < 0.5 ? -1 : 1) * 0.9;
      r.balance = Math.max(5, r.balance - 12);
      if (mine) sound.tone(500, 0.25, 'sine', 0.15, 180);
    } else {
      r.v *= 0.45;
      r.balance = Math.max(mine ? 0 : 10, r.balance - 35);
      if (mine) {
        j.hit = true;
        sound.noise(0.25, 0.5, 500);
        burst(W / 2, 560, '#d9822b', 16, 240, 6);
        if (r.balance <= 0) tumble(r, true);
      }
    }
  }
}

const starsFor = (place, kos, level) => (place > 3 ? 0 : 1 + (place === 1 ? 1 : 0) + (kos >= level.ko ? 1 : 0));

function placeNow() {
  return 1 + S.rivals.filter((r) => r.done || r.z > S.me.z).length;
}

function updateGame(dt) {
  if (S.count > 0) {                                         // 3 … 2 … 1
    const was = Math.ceil(S.count / 0.8);
    S.count -= dt;
    if (Math.ceil(S.count / 0.8) !== was) sound.tone(S.count > 0 ? 440 : 880, 0.15, 'square', 0.12);
    return;
  }
  S.time += dt;
  S.cool = Math.max(0, S.cool - dt);
  const me = S.me;
  const before = me.z;
  moveMe(dt);
  hitJunk(me, before, true);
  for (const r of S.rivals) {
    const was = r.z;
    moveRival(r, dt);
    hitJunk(r, was, false);
    if (!r.done && r.z >= S.length) r.done = S.time;
    // Bumping: nobody rides through anybody
    const dx = r.x - me.x;
    const dz = r.z - me.z;
    if (me.down <= 0 && r.down <= 0 && Math.abs(dx) < 0.24 && Math.abs(dz) < 220) {
      const side = dx < 0 ? -1 : 1;
      r.x += side * 0.9 * dt;
      me.x -= side * 0.9 * dt;
      if (dz > 0 && me.v > r.v) me.v = Math.max(VMAX * 0.5, me.v - 6000 * dt);
    }
  }
  S.place = placeNow();
  if (me.z >= S.length) {
    const stars = starsFor(S.place, S.kos, S.level);
    const nth = ['1st', '2nd', '3rd'][S.place - 1] || S.place + 'th';
    endLevel({
      stars, score: (S.level.rivals + 2 - S.place) * 500 + S.kos * 200 + Math.max(0, 120 - S.time) * 10,
      title: stars ? (S.place === 1 ? 'You win!' : 'On the podium!') : 'Too far back',
      reason: `${nth} of ${S.level.rivals + 1} · ${S.kos} knocked off · ${formatTime(S.time)}`,
    });
  }
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') shove(); }
function onPointer(type, x, y, kind) {
  S.pointer = clamp((x - W / 2) / (W / 2) * 1.3, -1.2, 1.2);
  if (type === 'down') {
    if (kind === 'mouse') shove();
    else S.press = { x, y, at: S.time };
  }
  if (type === 'up' && kind !== 'mouse') {
    if (S.press && S.time - S.press.at < 0.25 && Math.hypot(x - S.press.x, y - S.press.y) < 30) shove();
    S.press = null;
    S.pointer = null;
  }
}

const hudValues = () => [['Place', S.place + '/' + (S.level.rivals + 1)], ['Off', S.kos + '/' + S.level.ko],
  ['Left', Math.max(0, Math.ceil((S.length - S.me.z) / 750) * 5) + 'm'], ['km/h', Math.round(S.me.v / VMAX * 140)]];

/* ---------------------------------------------------------
   6. Drawing: the road in false 3D, the scrapyard and the riders
   --------------------------------------------------------- */
const DEPTH = 0.84;
const CAM_H = 900;
const CAM_BACK = 756;            // the camera rides this far behind you
const DRAW = 130;
const HORIZON = H * 0.45;
const view3d = [];               // one projected piece of road per step ahead

function quad(c, color, x1, y1, w1, x2, y2, w2) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x1 - w1, y1); c.lineTo(x1 + w1, y1); c.lineTo(x2 + w2, y2); c.lineTo(x2 - w2, y2);
  c.fill();
}

function project(x, y, z, camX, camY) {
  const k = DEPTH / Math.max(60, z);
  return { x: W / 2 + k * (x - camX) * W / 2, y: HORIZON - k * (y - camY) * H / 2, w: k * ROAD * W / 2, k };
}

const roadHeight = (z) => {
  const i = clamp(Math.floor(z / SEG), 0, S.track.length - 1);
  const s = S.track[i];
  return lerp(s.y, s.y2, clamp(z / SEG - i, 0, 1));
};

function drawRoad(c, theme) {
  const camZ = S.me.z - CAM_BACK;
  const base = Math.floor(camZ / SEG);
  const frac = camZ / SEG - base;
  const at = (i) => S.track[clamp(i, 0, S.track.length - 1)];
  const camY = roadHeight(S.me.z) + CAM_H;
  const camX = S.me.x * ROAD;
  let x = 0;
  let dx = -at(base).curve * frac;
  let clip = H;
  view3d.length = 0;
  for (let n = 0; n < DRAW; n++) {
    const i = base + n;
    const s = at(i);
    const z1 = i * SEG - camZ;
    const a = project(x, s.y, z1, camX, camY);
    const b = project(x + dx, s.y2, z1 + SEG, camX, camY);
    x += dx;
    dx += s.curve;
    view3d.push({ a, b, z1, clip });
    if (z1 + SEG <= 60 || b.y >= clip || b.y >= a.y) continue;
    const odd = Math.floor(i / 3) % 2;
    c.fillStyle = theme.land[odd];
    c.fillRect(0, b.y, W, Math.min(a.y, clip) - b.y + 1);
    quad(c, theme.edge[odd], a.x, a.y, a.w * 1.1, b.x, b.y, b.w * 1.1);
    quad(c, theme.road[odd], a.x, a.y, a.w, b.x, b.y, b.w);
    if (odd) for (const lane of [-1 / 3, 1 / 3]) quad(c, 'rgba(255,255,255,.55)', a.x + a.w * lane, a.y, a.w * 0.012, b.x + b.w * lane, b.y, b.w * 0.012);
    const line = Math.floor(S.length / SEG);
    if (i >= line && i < line + 3) {
      for (let k = 0; k < 10; k++) quad(c, (k + i) % 2 ? '#111' : '#fff', a.x + a.w * (k * 0.2 - 0.9), a.y, a.w * 0.1, b.x + b.w * (k * 0.2 - 0.9), b.y, b.w * 0.1);
    }
    clip = b.y;
  }
}

/** Scrap beside the road. unit = pixels for one road half-width. */
function scenery(c, kind, x, y, unit) {
  const u = unit * 0.5;
  if (kind === 0) {                                          // a heap of scrap
    const bits = ['#8d5524', '#6c757d', '#a44a3f', '#495057'];
    for (let i = 0; i < 9; i++) {
      c.fillStyle = bits[i % 4];
      c.fillRect(x - u + (i * 0.37 % 1.6) * u, y - (i % 4 + 1) * u * 0.28, u * 0.7, u * 0.3);
    }
  } else if (kind === 1) {                                   // an old car shell
    c.fillStyle = '#3d7ea6';
    roundRect(c, x - u, y - u * 0.55, u * 2, u * 0.45, u * 0.15); c.fill();
    roundRect(c, x - u * 0.55, y - u, u * 1.1, u * 0.55, u * 0.3); c.fill();
    c.fillStyle = '#1b1b1f'; circle(c, x - u * 0.6, y - u * 0.1, u * 0.2); c.fill(); circle(c, x + u * 0.6, y - u * 0.1, u * 0.2); c.fill();
  } else if (kind === 2) {                                   // a crane
    c.strokeStyle = '#e9a820'; c.lineWidth = Math.max(1, u * 0.18);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - u * 4); c.lineTo(x + u * 2, y - u * 4); c.moveTo(x, y - u * 3.2); c.lineTo(x + u, y - u * 4); c.stroke();
    c.lineWidth = Math.max(1, u * 0.05); c.beginPath(); c.moveTo(x + u * 1.8, y - u * 4); c.lineTo(x + u * 1.8, y - u * 2.6); c.stroke();
    c.fillStyle = '#5c5f66'; c.fillRect(x + u * 1.5, y - u * 2.6, u * 0.6, u * 0.5);
  } else {                                                   // a tower of tyres
    for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#2b2d33' : '#17181c'; roundRect(c, x - u * 0.45, y - (i + 1) * u * 0.34, u * 0.9, u * 0.34, u * 0.15); c.fill(); }
  }
}

function junkShape(c, type, x, y, unit) {
  const u = unit * 0.17;
  if (type === 'oil') {
    c.fillStyle = 'rgba(12,10,20,.85)';
    c.beginPath(); c.ellipse(x, y, u * 1.5, u * 0.45, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(160,120,255,.5)';
    c.beginPath(); c.ellipse(x - u * 0.3, y - u * 0.08, u * 0.6, u * 0.14, 0, 0, Math.PI * 2); c.fill();
  } else if (type === 'drum') {
    c.fillStyle = '#d9480f'; roundRect(c, x - u, y - u * 2.3, u * 2, u * 2.3, u * 0.3); c.fill();
    c.fillStyle = '#ffe8a1'; c.fillRect(x - u, y - u * 1.75, u * 2, u * 0.25); c.fillRect(x - u, y - u * 0.8, u * 2, u * 0.25);
  } else {
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#141519'; roundRect(c, x - u * 1.2, y - (i + 1) * u * 0.7, u * 2.4, u * 0.7, u * 0.35); c.fill();
      c.fillStyle = '#f1f3f5'; c.fillRect(x - u * 0.5, y - (i + 1) * u * 0.7 + u * 0.28, u, u * 0.14);
    }
  }
}

/** A rider seen from behind. w = width in pixels, (x, y) = where the back wheel meets the road. */
function bike(c, x, y, w, color, r, lean, time) {
  const u = w / 80;
  c.fillStyle = 'rgba(0,0,0,.3)';
  c.beginPath(); c.ellipse(x, y, 34 * u, 8 * u, 0, 0, Math.PI * 2); c.fill();
  c.save();
  c.translate(x, y);
  if (r.down > 0) {                                          // tumbling: a spin and a ring of stars
    c.translate(0, -26 * u);
    c.rotate(reduceMotion ? 1.5 : r.down * 9);
    c.translate(0, 26 * u);
  } else c.rotate(lean * 0.3);
  if (r.safe > 0 && !reduceMotion && Math.floor(time * 10) % 2) c.globalAlpha = 0.5;
  c.lineCap = 'round';
  c.fillStyle = '#17181c'; roundRect(c, -10 * u, -36 * u, 20 * u, 38 * u, 9 * u); c.fill();      // back wheel
  c.fillStyle = '#868e96'; roundRect(c, -20 * u, -46 * u, 40 * u, 16 * u, 5 * u); c.fill();      // patched frame
  c.strokeStyle = '#ced4da'; c.lineWidth = 5 * u;
  c.beginPath(); c.moveTo(17 * u, -26 * u); c.lineTo(28 * u, -20 * u); c.stroke();               // exhaust pipe
  c.strokeStyle = '#2b2d42'; c.lineWidth = 11 * u;
  c.beginPath(); c.moveTo(-10 * u, -52 * u); c.lineTo(-24 * u, -24 * u); c.moveTo(10 * u, -52 * u); c.lineTo(24 * u, -24 * u); c.stroke();
  c.fillStyle = color; roundRect(c, -19 * u, -94 * u, 38 * u, 46 * u, 13 * u); c.fill();         // jacket
  c.strokeStyle = color; c.lineWidth = 10 * u;
  const swing = r.swing > 0 ? r.swingSide : 0;
  c.beginPath();
  c.moveTo(-15 * u, -84 * u); c.lineTo(swing < 0 ? -56 * u : -34 * u, swing < 0 ? -80 * u : -62 * u);
  c.moveTo(15 * u, -84 * u); c.lineTo(swing > 0 ? 56 * u : 34 * u, swing > 0 ? -80 * u : -62 * u);
  c.stroke();
  c.fillStyle = '#f1f3f5'; circle(c, 0, -106 * u, 16 * u); c.fill();                             // helmet
  c.fillStyle = color; c.fillRect(-4 * u, -122 * u, 8 * u, 26 * u);
  c.restore();
  c.globalAlpha = 1;
  if (r.down > 0) {
    c.fillStyle = '#ffe066';
    c.font = `bold ${Math.max(8, 22 * u)}px ` + INFO.font;
    c.textAlign = 'center';
    for (let i = 0; i < 3; i++) { const a = time * 5 + i * 2.1; c.fillText('★', x + Math.cos(a) * 34 * u, y - 100 * u + Math.sin(a) * 9 * u); }
  }
}

function drawGame(c, time) {
  const theme = THEMES[S.level.theme];
  const sky = c.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, theme.sky[0]);
  sky.addColorStop(1, theme.sky[1]);
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = S.level.theme === 'night' ? '#f8f4d8' : '#ffd98a';
  circle(c, 370, 90, 30); c.fill();
  // Far skyline of heaps and chimneys: it slides as the road bends
  const here = Math.floor(S.me.z / SEG);
  const slide = (((here * S.track[clamp(here, 0, S.track.length - 1)].curve) * 0.4) % 160 + 160) % 160;
  c.fillStyle = theme.far;
  for (let x = -slide - 160; x < W + 160; x += 160) {
    c.beginPath();
    c.moveTo(x, HORIZON + 30); c.lineTo(x + 40, HORIZON - 30); c.lineTo(x + 70, HORIZON - 14); c.lineTo(x + 105, HORIZON - 48); c.lineTo(x + 160, HORIZON + 30);
    c.fill();
    c.fillRect(x + 125, HORIZON - 70, 12, 90);
  }
  c.fillStyle = theme.land[0];
  c.fillRect(0, HORIZON + 8, W, H - HORIZON);
  drawRoad(c, theme);

  // Everything standing on the road, far things first
  const camZ = S.me.z - CAM_BACK;
  const base = Math.floor(camZ / SEG);
  const things = [];
  const place = (z, x, make) => {
    const n = Math.floor(z / SEG) - base;
    const v = view3d[n];
    const dz = z - camZ;
    if (!v || dz < 200) return;
    const t = clamp((dz - v.z1) / SEG, 0, 1);
    const unit = lerp(v.a.w, v.b.w, t);
    things.push({ dz, make, x: lerp(v.a.x, v.b.x, t) + x * unit, y: lerp(v.a.y, v.b.y, t), unit, clip: v.clip });
  };
  for (let i = Math.max(0, base); i < base + DRAW; i++) {
    if (i % 6) continue;
    const hash = (i * 2654435761) >>> 8;
    const side = hash & 1 ? 1 : -1;
    place(i * SEG, side * (1.5 + (hash % 100) / 80), (t) => scenery(c, (hash >> 3) % 4, t.x, t.y, t.unit));
  }
  for (const j of S.junk) if (!j.hit) place(j.z, j.x, (t) => junkShape(c, j.type, t.x, t.y, t.unit));
  for (const r of S.rivals) {
    place(r.z, r.x, (t) => {
      bike(c, t.x, t.y, t.unit * 0.3, r.color, r, 0, time);
      if (r.wind > 0) { c.fillStyle = '#ffdd00'; c.font = `bold ${Math.max(14, t.unit * 0.18)}px ` + INFO.font; c.textAlign = 'center'; c.fillText('!', t.x, t.y - t.unit * 0.52); }
      else if (r.down <= 0 && t.unit > 50) { c.fillStyle = '#fff'; c.font = '13px ' + INFO.font; c.textAlign = 'center'; c.fillText(r.name, t.x, t.y - t.unit * 0.5); }
    });
  }
  place(S.me.z, S.me.x, (t) => bike(c, W / 2, t.y, t.unit * 0.31, '#1d6fe0', S.me, S.steer, time));
  things.sort((a, b) => b.dz - a.dz);
  for (const t of things) {
    if (t.clip < H) {
      if (t.y > t.clip + t.unit) continue;                   // fully behind a crest
      c.save();
      c.beginPath(); c.rect(0, 0, W, t.clip); c.clip();
      t.make(t);
      c.restore();
    } else t.make(t);
  }

  // Riders just behind you, out of view
  for (const r of S.rivals) {
    const gap = S.me.z - r.z;
    if (gap > CAM_BACK - 200 && gap < 2500) {
      const x = clamp(W / 2 + (r.x - S.me.x) * 190, 24, W - 24);
      c.fillStyle = r.color;
      c.beginPath(); c.moveTo(x, H - 24); c.lineTo(x - 13, H - 6); c.lineTo(x + 13, H - 6); c.fill();
    }
  }
  // Balance bar
  c.fillStyle = 'rgba(0,0,0,.55)'; roundRect(c, 12, 12, 164, 34, 8); c.fill();
  c.fillStyle = '#fff'; c.font = 'bold 12px ' + INFO.font; c.textAlign = 'left'; c.fillText('BALANCE', 20, 24);
  c.fillStyle = '#444'; c.fillRect(20, 29, 148, 10);
  c.fillStyle = S.me.balance > 45 ? '#80ed99' : '#ff6b6b'; c.fillRect(20, 29, 148 * clamp(S.me.balance / 100, 0, 1), 10);
  if (S.count > 0 && game.state === 'playing') {
    c.textAlign = 'center';
    c.fillStyle = '#ffe066';
    c.font = 'bold 90px ' + INFO.font;
    c.fillText(Math.min(3, Math.ceil(S.count / 0.8)), W / 2, 230);
  }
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
