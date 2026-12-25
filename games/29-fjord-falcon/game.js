/* =========================================================
   29 · FJORD FALCON: game.js
   A seaplane, a paper map and two layers of trouble:
   guns only hit things in the air, bombs only hit the ground.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the fjord and its raiders
             → flying and fighting → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'fjord-falcon', font: '"Gill Sans", "Gill Sans MT", "Trebuchet MS", Cantarell, sans-serif' };

/* ---------------------------------------------------------
   Levels
   length: how far to fly (px) · air: kinds of raider plane and how often they come
     scout – weaves · dart – dives at you · zep – a slow airship that fires fans
   every: seconds between air groups · bases: number of ground targets
   guns: share of the bases that shoot back · fort: gun towers of the fortress at the end (0 = none)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Light', text: 'Guns hit planes. Bombs hit whatever is inside the ring ahead of you.', length: 3600, air: { scout: 1 }, every: 3.4, bases: 10, guns: 0, fort: 0, ink: 0 },
  { name: 'Herring Sound', text: 'Raider boats and huts. Some of the towers shoot back.', length: 4000, air: { scout: 1 }, every: 3, bases: 14, guns: 0.3, fort: 0, ink: 0 },
  { name: 'Dart Alley', text: 'Red darts dive straight at you. Step aside!', length: 4300, air: { scout: 0.6, dart: 0.4 }, every: 2.8, bases: 14, guns: 0.35, fort: 0, ink: 1 },
  { name: 'The Old Lighthouse', text: 'A fortress guards the fjord. Bomb all of its towers.', length: 3900, air: { scout: 0.7, dart: 0.3 }, every: 2.8, bases: 14, guns: 0.4, fort: 3, ink: 1 },
  { name: 'Airship Morning', text: 'Slow airships fire fans of shot. Keep them busy from the side.', length: 4600, air: { scout: 0.55, dart: 0.2, zep: 0.25 }, every: 2.7, bases: 16, guns: 0.4, fort: 0, ink: 2 },
  { name: 'Narrow Waters', text: 'Many towers on both shores.', length: 4800, air: { scout: 0.8, dart: 0.2 }, every: 2.9, bases: 24, guns: 0.6, fort: 0, ink: 2 },
  { name: 'Northern Lights', text: 'Night flight, and another fortress at the end.', length: 4700, air: { scout: 0.5, dart: 0.3, zep: 0.2 }, every: 2.5, bases: 18, guns: 0.5, fort: 4, ink: 3 },
  { name: 'Hornet Weather', text: 'Darts, darts and more darts.', length: 5000, air: { dart: 0.75, scout: 0.25 }, every: 2, bases: 16, guns: 0.4, fort: 0, ink: 3 },
  { name: 'The Grey Fleet', text: 'Airships in the sky and guns on the shore.', length: 5200, air: { zep: 0.4, scout: 0.4, dart: 0.2 }, every: 2.5, bases: 22, guns: 0.55, fort: 0, ink: 4 },
  { name: 'Raiders’ Rock', text: 'The raiders’ own harbour. Take the last lighthouse back!', length: 5400, air: { scout: 0.4, dart: 0.35, zep: 0.25 }, every: 2.3, bases: 22, guns: 0.55, fort: 6, ink: 4 },
];
const EXTRA = null;
const starRules = (level) => [level.fort ? 'Destroy the fortress' : 'Reach the end of the fjord', 'Bomb at least 60% of the bases', 'Lose no more than 2 hearts'];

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
   The fjord. Ground things have a place `d` along the route;
   on the screen they are at y = PLANE_LINE - (d - S.dist).
   --------------------------------------------------------- */
const SCROLL = 105;             // px per second
const PLANE_LINE = 600;
const RING = 190;               // the bomb ring is this far ahead of the plane
const FALL = 0.45;              // seconds until a bomb lands
const SPEED = 290;
const HEARTS = 6;
const AIR = {
  scout: { hp: 1, r: 17, points: 20 },
  dart: { hp: 1, r: 15, points: 30 },
  zep: { hp: 12, r: 36, points: 120 },
};
let S = null;

/** Both shores as smooth curves: a few sine waves added together. */
const shoreLeft = (d) => 92 + 38 * Math.sin(d / 330) + 20 * Math.sin(d / 143 + 2);
const shoreRight = (d) => W - 92 + 38 * Math.sin(d / 390 + 1) + 20 * Math.sin(d / 171 + 4);

function setupLevel(level) {
  S = {
    level, dist: 0, x: W / 2, y: PLANE_LINE, tilt: 0, hearts: HEARTS, safe: 1.5, cool: 0, bombCool: 0, time: 0,
    planes: [], shots: [], flak: [], bombs: [], bases: [], gifts: [], power: 1, score: 0, hit: 0, total: 0,
    next: 1.6, atFort: false, drag: null, auto: false,
  };
  for (let i = 0; i < level.bases; i++) {
    const d = lerp(750, level.length - 250, (i + rand(0.15, 0.85)) / level.bases);
    addBase(d, random() < level.guns, i % 5 === 4);
  }
  S.total = S.bases.length;
}

function addBase(d, gun, depot) {
  let x, type;
  if (depot || gun) {                                       // on land
    type = depot ? 'depot' : 'tower';
    x = random() < 0.5 ? shoreLeft(d) - 34 : shoreRight(d) + 34;
  } else {
    type = 'boat';
    x = rand(shoreLeft(d) + 55, shoreRight(d) - 55);
  }
  S.bases.push({ type, x: clamp(x, 26, W - 26), d, hp: 1, cool: rand(0.5, 1.6), drift: type === 'boat' ? rand(-14, 14) : 0 });
}

const mapY = (d) => PLANE_LINE - (d - S.dist);

function addPlanes(type) {
  const x = rand(80, W - 80);
  if (type === 'zep') S.planes.push({ type, x, y: -50, home: x, t: 0, hp: AIR.zep.hp, cool: 1.4 });
  if (type === 'dart') {
    for (let i = 0; i < 2; i++) S.planes.push({ type, x: rand(50, W - 50), y: -30 - i * 90, t: 0, hp: 1, vx: 0, cool: 0 });
  }
  if (type === 'scout') {
    for (let i = 0; i < 4; i++) S.planes.push({ type, x, y: -30 - i * 46, home: x, t: -i * 0.35, hp: 1, cool: rand(1, 3) });
  }
}

function pickWeighted(weights) {
  let r = random();
  for (const name in weights) if ((r -= weights[name]) < 0) return name;
  return Object.keys(weights)[0];
}

/** The fortress: gun towers in a ring on an island. The map stops scrolling here. */
function buildFort(n) {
  S.atFort = true;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + 0.5;
    S.bases.push({ type: 'fort', x: W / 2 + Math.cos(a) * 125, d: S.dist + 425 + Math.sin(a) * 82, hp: 2, cool: 1 + i * 0.45, drift: 0 });
  }
  S.total += n;
}

/* ---------------------------------------------------------
   Flying and fighting
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  S.safe -= dt;
  S.cool -= dt;
  S.bombCool -= dt;
  if (!S.atFort) S.dist += SCROLL * dt;
  fly(dt);
  if (keys.fire || S.auto) fire();
  updateBombs(dt);
  updateBases(dt);
  updatePlanes(dt);
  updateShots(dt);

  if (!S.atFort && S.dist > S.level.length) {
    if (S.level.fort) buildFort(S.level.fort);
    else reachHarbour();
  } else if (S.atFort && !S.bases.some((b) => b.type === 'fort')) reachHarbour();
}

function fly(dt) {
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (S.drag) {                                              // fly towards the finger
    dx = clamp((S.drag.x - S.x) / 12, -1, 1);
    dy = clamp((S.drag.y - S.y) / 12, -1, 1);
  }
  const len = Math.max(1, Math.hypot(dx, dy));
  S.x = clamp(S.x + dx / len * SPEED * dt, 24, W - 24);
  S.y = clamp(S.y + dy / len * SPEED * dt, 260, H - 36);
  S.tilt += (dx - S.tilt) * Math.min(1, 9 * dt);
}

function fire() {
  if (S.cool > 0) return;
  S.cool = 0.15;
  for (let i = 0; i < S.power; i++) S.shots.push({ x: S.x + (i - (S.power - 1) / 2) * 15, y: S.y - 24 });
  sound.tone(720, 0.05, 'square', 0.05, 380);
}

function dropBomb() {
  if (S.bombCool > 0) return;
  S.bombCool = 0.45;
  // The target is a point on the map, so it keeps moving with the ground
  S.bombs.push({ x: S.x, d: S.dist + PLANE_LINE - S.y + RING + (S.atFort ? 0 : SCROLL * FALL), from: S.y, t: 0 });
  sound.tone(900, FALL, 'sine', 0.12, 220);
}

function updateBombs(dt) {
  for (const b of S.bombs) {
    b.t += dt;
    if (b.t < FALL) continue;
    const y = mapY(b.d);
    burst(b.x, y, '#f3b63f', 16, 150, 4);
    sound.noise(0.3, 0.3, 500);
    for (const base of S.bases) {
      if (Math.hypot(base.x - b.x, base.d - b.d) > 46) continue;
      if (--base.hp > 0) continue;
      base.dead = true;
      S.hit++;
      const points = base.type === 'fort' ? 150 : 50;
      S.score += points;
      floatText('+' + points, base.x, y - 14, '#a23a24');
      burst(base.x, y, '#a23a24', 14, 190, 4);
      if (base.type === 'depot') S.gifts.push({ x: base.x, y, kind: S.power < 3 && S.gifts.length % 2 === 0 && S.power <= S.hearts / 2 ? 'gun' : 'heart' });
    }
  }
  S.bombs = S.bombs.filter((b) => b.t < FALL);
  S.bases = S.bases.filter((b) => !b.dead && mapY(b.d) < H + 40);
}

function updateBases(dt) {
  for (const b of S.bases) {
    const y = mapY(b.d);
    if (y < -10) continue;
    b.x += b.drift * dt;
    if ((b.type === 'tower' || b.type === 'fort') && y < S.y - 90 && (b.cool -= dt) <= 0) {
      b.cool = b.type === 'fort' ? 2.6 : 2.4;
      aim(b.x, y, 165);
    }
  }
  for (const g of S.gifts) {
    g.y += 70 * dt;
    g.x += clamp(W / 2 - g.x, -40, 40) * dt;
    if (Math.hypot(g.x - S.x, g.y - S.y) < 40) {
      g.y = H + 99;
      S.score += 30;
      if (g.kind === 'gun') S.power = Math.min(3, S.power + 1);
      else S.hearts = Math.min(HEARTS, S.hearts + 1);
      floatText(g.kind === 'gun' ? 'More guns!' : 'Repaired!', S.x, S.y - 34, '#2f6f7e');
      sound.tone(660, 0.12, 'triangle', 0.2, 990);
    }
  }
  S.gifts = S.gifts.filter((g) => g.y < H + 30);
}

/** A slow round shot, aimed at where the plane is now. */
function aim(x, y, speed, turn = 0) {
  const a = Math.atan2(S.y - y, S.x - x) + turn;
  S.flak.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed });
}

function updatePlanes(dt) {
  S.next -= dt;
  const nearEnd = !S.atFort && S.dist > S.level.length - 500;
  if (S.next <= 0 && !nearEnd) {
    S.next = S.level.every * (S.atFort ? 2.2 : 1);
    addPlanes(pickWeighted(S.level.air));
  }
  for (const p of S.planes) {
    p.t += dt;
    if (p.type === 'scout') {
      p.y += 135 * dt;
      p.x = clamp(p.home + Math.sin(p.t * 2) * 75, 20, W - 20);
      if (p.y > 0 && p.y < 330 && (p.cool -= dt) <= 0) { p.cool = 9; aim(p.x, p.y, 175); }
    } else if (p.type === 'dart') {
      p.vx += clamp(S.x - p.x, -90, 90) * 2.2 * dt * (p.y < S.y - 120 ? 1 : 0);   // it stops turning when it is close
      p.x += p.vx * dt;
      p.y += 270 * dt;
    } else {
      p.y += (p.y < 130 ? 60 : p.t > 13 ? -80 : 0) * dt;
      p.x = p.home + Math.sin(p.t * 0.7) * 60;
      if (p.y > 60 && (p.cool -= dt) <= 0) { p.cool = 2.6; for (const turn of [-0.4, 0, 0.4]) aim(p.x, p.y + 20, 160, turn); }
    }
    if (Math.hypot(p.x - S.x, p.y - S.y) < AIR[p.type].r + 13) { hurt(); if (p.type !== 'zep') p.hp = 0; }
  }
  S.planes = S.planes.filter((p) => p.hp > 0 && p.y < H + 40 && p.y > -260);
}

function updateShots(dt) {
  for (const s of S.shots) {
    s.y -= 620 * dt;
    for (const p of S.planes) {
      if (p.hp <= 0 || Math.hypot(p.x - s.x, p.y - s.y) > AIR[p.type].r + 5) continue;
      s.y = -99;
      if (--p.hp > 0) { burst(p.x, p.y + 10, '#fff', 3, 80); break; }
      S.score += AIR[p.type].points;
      burst(p.x, p.y, p.type === 'dart' ? '#c2452d' : '#6b5a45', p.type === 'zep' ? 34 : 13, 170, 4);
      sound.noise(p.type === 'zep' ? 0.5 : 0.18, 0.25, 900);
      break;
    }
  }
  S.shots = S.shots.filter((s) => s.y > -10);
  for (const f of S.flak) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (Math.hypot(f.x - S.x, f.y - S.y) < 17) { f.y = H + 99; hurt(); }
  }
  S.flak = S.flak.filter((f) => f.y < H + 12 && f.y > -12 && f.x > -12 && f.x < W + 12);
}

function hurt() {
  if (S.safe > 0 || game.state !== 'playing') return;
  S.hearts--;
  S.safe = 1.6;
  S.power = Math.max(1, S.power - 1);
  burst(S.x, S.y, '#e8a02c', 18, 180, 4);
  sound.noise(0.35, 0.4, 600);
  if (S.hearts <= 0) endLevel({ stars: 0, score: S.score, title: 'Splashdown!', reason: 'You land on the water and paddle home.' });
}

const starsFor = (hits, total, hearts) => 1 + (hits >= total * 0.6 ? 1 : 0) + (hearts >= HEARTS - 2 ? 1 : 0);

function reachHarbour() {
  S.score += S.hearts * 50;
  endLevel({ stars: starsFor(S.hit, S.total, S.hearts), score: S.score, title: S.level.fort ? 'The light burns again!' : 'Safe harbour!', reason: `${S.hit} of ${S.total} bases bombed` });
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key !== 'b' && key !== 'Shift') return false;
  dropBomb();
  return true;
}
function onPress(action) { if (action === 'bomb') dropBomb(); }
function onPointer(type, x, y, kind) {
  if (type === 'up') { S.drag = null; S.auto = false; return; }
  if (type === 'down') S.auto = true;
  if (S.auto) S.drag = { x, y: y - (kind === 'touch' ? 60 : 0) };     // keep the plane visible above the finger
}

const hudValues = () => [
  ['Route', Math.floor(clamp(S.dist / S.level.length, 0, 1) * 100) + '%'], ['Bases', S.hit + '/' + S.total],
  ['Score', S.score], ['Hearts', S.hearts],
];

/* ---------------------------------------------------------
   Drawing: an atlas page that slides under the plane
   --------------------------------------------------------- */
const INKS = [
  { sea: '#9fcfcf', line: '#7db4b8', land: ['#e4d6a4', '#cbc88a', '#a9b574'] },
  { sea: '#8fc1d1', line: '#6fa5ba', land: ['#eadcb4', '#d8c08a', '#c09d63'] },
  { sea: '#a8c9bd', line: '#85ada0', land: ['#eddcc0', '#dcb79a', '#c48f74'] },
  { sea: '#40597a', line: '#577395', land: ['#7b8a8c', '#66787c', '#50666b'] },
  { sea: '#8ea3ad', line: '#72888f', land: ['#d8d3c6', '#b8b5ab', '#94958f'] },
];

function drawLand(c, side, inset, color) {
  c.fillStyle = color;
  c.beginPath();
  const edge = side < 0 ? 0 : W;
  c.moveTo(edge, -20);
  for (let y = -20; y <= H + 20; y += 20) {
    const d = S.dist + PLANE_LINE - y;
    c.lineTo(side < 0 ? shoreLeft(d) - inset - Math.sin(d / 47) * inset * 0.12 : shoreRight(d) + inset + Math.sin(d / 53) * inset * 0.12, y);
  }
  c.lineTo(edge, H + 20);
  c.fill();
}

function drawBase(c, b, time) {
  const y = mapY(b.d);
  if (y < -40) return;
  c.save();
  c.translate(b.x, y);
  c.strokeStyle = '#3d2f1d';
  c.lineWidth = 2;
  if (b.type === 'boat') {
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(0, 18, 9, 12, 0, 0, 6.3); c.fill();
    c.fillStyle = '#8a4b32'; c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(15, -4, 9, 20); c.lineTo(-9, 20); c.quadraticCurveTo(-15, -4, 0, -24); c.fill(); c.stroke();
    c.fillStyle = '#f0e2bd'; c.fillRect(-5, -4, 10, 12); c.strokeRect(-5, -4, 10, 12);
  } else if (b.type === 'depot') {
    c.fillStyle = '#c4553b'; c.fillRect(-18, -15, 36, 30); c.strokeRect(-18, -15, 36, 30);
    c.beginPath(); c.moveTo(-18, 0); c.lineTo(18, 0); c.stroke();
    c.fillStyle = '#fbf3df'; c.fillRect(-4, -11, 8, 22); c.fillRect(-11, -4, 22, 8);
  } else {
    const big = b.type === 'fort';
    c.fillStyle = big ? '#5d5a57' : '#d8cdb8'; circle(c, 0, 0, big ? 25 : 18); c.fill(); c.stroke();
    c.fillStyle = b.hp > 1 || !big ? '#a23a24' : '#e09a33'; circle(c, 0, 0, big ? 15 : 10); c.fill(); c.stroke();
    c.rotate(Math.atan2(S.y - y, S.x - b.x));
    c.fillStyle = '#3d2f1d'; c.fillRect(4, -3.5, big ? 27 : 20, 7);
  }
  c.restore();
  if (Math.hypot(b.x - S.x, y - (S.y - RING)) < 46 && !reduceMotion) {      // a hint: this one is inside the ring
    c.strokeStyle = '#a23a24'; c.lineWidth = 2; circle(c, b.x, y, 30 + Math.sin(time * 12) * 3); c.stroke();
  }
}

function drawAircraft(c, x, y, p, time) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = '#3d2f1d';
  c.lineWidth = 2;
  if (p.type === 'zep') {
    c.fillStyle = '#b7a684'; c.beginPath(); c.ellipse(0, 0, 27, 46, 0, 0, 6.3); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, 0, 11, 46, 0, 0, 6.3); c.stroke();
    c.fillStyle = '#a23a24'; c.fillRect(-29, -44, 58, 9); c.strokeRect(-29, -44, 58, 9);
    c.fillStyle = '#5a4630'; c.fillRect(-7, 6, 14, 20);
    c.fillStyle = '#3d2f1d'; c.fillRect(-24, 54, 48, 4); c.fillStyle = '#d9534f'; c.fillRect(-24, 54, 48 * p.hp / AIR.zep.hp, 4);
  } else if (p.type === 'dart') {
    c.fillStyle = '#c2452d'; c.beginPath(); c.moveTo(0, 20); c.lineTo(17, -14); c.lineTo(0, -6); c.lineTo(-17, -14); c.closePath(); c.fill(); c.stroke();
  } else {
    c.fillStyle = '#6f7f58'; c.fillRect(-19, -4, 38, 11); c.strokeRect(-19, -4, 38, 11);
    c.fillStyle = '#8b9a6e'; c.beginPath(); c.ellipse(0, 0, 6, 17, 0, 0, 6.3); c.fill(); c.stroke();
    c.fillRect(-9, -18, 18, 5); c.strokeRect(-9, -18, 18, 5);
    c.beginPath(); const s = Math.sin(time * 40) * 9; c.moveTo(-s, 19); c.lineTo(s, 19); c.stroke();
  }
  c.restore();
}

function drawFalcon(c, time) {
  c.fillStyle = 'rgba(40,40,40,.18)';                       // the shadow shows how high the plane is
  c.beginPath(); c.ellipse(S.x + 26, S.y + 34, 28, 14, 0, 0, 6.3); c.fill();
  c.save();
  c.translate(S.x, S.y);
  c.scale(1 - Math.abs(S.tilt) * 0.22, 1);
  c.rotate(S.tilt * 0.1);
  c.strokeStyle = '#3d2f1d';
  c.lineWidth = 2;
  c.fillStyle = '#fbf3df'; c.fillRect(-17, -9, 7, 28); c.strokeRect(-17, -9, 7, 28); c.fillRect(10, -9, 7, 28); c.strokeRect(10, -9, 7, 28);
  c.fillStyle = '#e3a22c'; roundRect(c, -31, -10, 62, 15, 6); c.fill(); c.stroke();
  c.fillStyle = '#a23a24'; c.fillRect(-26, -9, 6, 13); c.fillRect(20, -9, 6, 13);
  c.fillStyle = '#f0b744'; c.beginPath(); c.ellipse(0, 0, 8, 24, 0, 0, 6.3); c.fill(); c.stroke();
  roundRect(c, -13, 17, 26, 8, 3); c.fill(); c.stroke();
  c.fillStyle = '#4b7f8c'; c.beginPath(); c.ellipse(0, -4, 4, 7, 0, 0, 6.3); c.fill();
  const s = reduceMotion ? 12 : Math.sin(time * 45) * 13;
  c.beginPath(); c.moveTo(-s, -26); c.lineTo(s, -26); c.stroke();
  c.restore();
}

function drawGame(c, time) {
  const ink = INKS[S.level.ink];
  c.fillStyle = ink.sea;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = ink.line;
  c.lineWidth = 2;
  for (let i = 0; i < 16; i++) {                            // little printed waves
    const y = (i * 53 + S.dist) % (H + 40) - 20;
    const x = 130 + (i * 97) % 220;
    c.beginPath(); c.arc(x, y, 9, 3.5, 5.9); c.arc(x + 17, y, 9, 3.5, 5.9); c.stroke();
  }
  ink.land.forEach((color, i) => { drawLand(c, -1, i * 26, color); drawLand(c, 1, i * 26, color); });
  c.strokeStyle = 'rgba(80,60,30,.12)';
  c.lineWidth = 1;
  c.beginPath();
  for (let y = S.dist % 120; y < H; y += 120) { c.moveTo(0, y); c.lineTo(W, y); }
  for (let x = 60; x < W; x += 120) { c.moveTo(x, 0); c.lineTo(x, H); }
  c.stroke();

  if (S.atFort) {
    c.fillStyle = ink.land[1]; c.beginPath(); c.ellipse(W / 2, PLANE_LINE - 425, 185, 135, 0, 0, 6.3); c.fill();
    c.fillStyle = ink.land[0]; c.beginPath(); c.ellipse(W / 2, PLANE_LINE - 425, 165, 115, 0, 0, 6.3); c.fill();
    c.fillStyle = '#fbf3df'; circle(c, W / 2, PLANE_LINE - 425, 26); c.fill();
    c.fillStyle = '#a23a24'; circle(c, W / 2, PLANE_LINE - 425, 17); c.fill();
    c.fillStyle = '#ffe08a'; circle(c, W / 2, PLANE_LINE - 425, 8); c.fill();
  }
  S.bases.forEach((b) => drawBase(c, b, time));
  c.strokeStyle = 'rgba(162,58,36,.75)';                    // the bomb ring
  c.lineWidth = 2;
  c.setLineDash([7, 5]);
  circle(c, S.x, S.y - RING, 24); c.stroke();
  c.setLineDash([]);
  c.fillStyle = '#a23a24'; circle(c, S.x, S.y - RING, 2.5); c.fill();
  for (const b of S.bombs) {
    const t = b.t / FALL;
    c.fillStyle = '#3d2f1d'; circle(c, b.x, lerp(b.from - 20, mapY(b.d), t), 7 - t * 3); c.fill();
  }
  for (const g of S.gifts) {
    c.fillStyle = '#fbf3df'; c.strokeStyle = '#3d2f1d'; c.lineWidth = 2;
    circle(c, g.x, g.y, 17); c.fill(); c.stroke();
    c.fillStyle = '#a23a24'; c.font = 'bold 19px ' + INFO.font; c.textAlign = 'center'; c.fillText(g.kind === 'gun' ? '⇈' : '♥', g.x, g.y + 7);
  }
  S.planes.forEach((p) => drawAircraft(c, p.x, p.y, p, time));
  c.fillStyle = '#3d2f1d';
  for (const s of S.shots) c.fillRect(s.x - 2, s.y - 8, 4, 13);
  for (const f of S.flak) { c.fillStyle = '#fbf3df'; circle(c, f.x, f.y, 8); c.fill(); c.fillStyle = '#b32d1c'; circle(c, f.x, f.y, 5.5); c.fill(); }
  if (S.safe <= 0 || Math.floor(S.safe * 10) % 2 === 0) drawFalcon(c, time);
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
