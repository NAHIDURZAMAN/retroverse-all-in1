/* =========================================================
   92 · FRONTIER BANNERS: game.js
   A small real-time strategy game: gather gold and timber,
   raise buildings, train a band and pull down the rival keep.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the valley
             → orders → units in motion → the rival captain
             → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'frontier-banners', font: '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif' };

/* ---------------------------------------------------------
   Levels. You always hold the bottom of the valley, the rival
   captain the top.
     can: what you may build and train · bank: your gold and timber · hands: your first workers
     foe.hands: rival workers · foe.rate: how much each load is worth to them
     foe.first: seconds before the first raid · foe.every: seconds between raids
     foe.wave: size of a raid · foe.max: largest rival band · foe.mix: what they train, in turn
     par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Banner', text: 'Your hands gather by themselves. Raise a Yard, train spearmen, then march on the red keep.', can: ['hand', 'spear', 'yard', 'tent'], bank: [120, 150], hands: 4, par: 240, foe: { hands: 2, rate: 0.6, first: 200, every: 70, wave: 2, max: 3, keep: 420, towers: 0, bank: [0, 0], mix: ['spear'] } },
  { name: 'Tent Town', text: 'Tents make room for more folk. A bigger band wins.', can: ['hand', 'spear', 'yard', 'tent'], bank: [120, 150], hands: 4, par: 240, foe: { hands: 3, rate: 0.7, first: 140, every: 60, wave: 3, max: 6, keep: 500, towers: 0, bank: [0, 0], mix: ['spear'] } },
  { name: 'Bowstrings', text: 'Archers shoot from far off and are deadly against spearmen.', can: ['hand', 'spear', 'archer', 'yard', 'tent'], bank: [130, 160], hands: 4, par: 270, foe: { hands: 3, rate: 0.75, first: 130, every: 55, wave: 3, max: 8, keep: 550, towers: 0, bank: [40, 0], mix: ['spear'] } },
  { name: 'The Watchtower', text: 'A tower by your keep shoots at raiders while your band is away.', can: ['hand', 'spear', 'archer', 'yard', 'tent', 'tower'], bank: [140, 180], hands: 4, par: 270, foe: { hands: 3, rate: 0.85, first: 100, every: 50, wave: 4, max: 9, keep: 600, towers: 0, bank: [60, 40], mix: ['spear', 'archer'] } },
  { name: 'Hoofbeats', text: 'Riders run down archers. Spearmen stop riders.', can: ['hand', 'spear', 'archer', 'rider', 'yard', 'tent', 'tower'], bank: [150, 180], hands: 4, par: 270, foe: { hands: 4, rate: 0.8, first: 110, every: 55, wave: 4, max: 10, keep: 620, towers: 0, bank: [60, 40], mix: ['archer', 'spear', 'archer'] } },
  { name: 'Red Arrows', text: 'Their archers gather in numbers. Answer with horse.', can: ['hand', 'spear', 'archer', 'rider', 'yard', 'tent', 'tower'], bank: [150, 180], hands: 5, par: 300, foe: { hands: 4, rate: 0.9, first: 105, every: 50, wave: 4, max: 11, keep: 650, towers: 1, bank: [80, 60], mix: ['archer', 'archer', 'spear'] } },
  { name: 'Iron Gate', text: 'The red keep has a tower at its side. Go in with enough blades.', can: ['hand', 'spear', 'archer', 'rider', 'yard', 'tent', 'tower'], bank: [150, 200], hands: 5, par: 300, foe: { hands: 4, rate: 0.95, first: 100, every: 50, wave: 5, max: 12, keep: 700, towers: 2, bank: [80, 60], mix: ['spear', 'archer', 'rider'] } },
  { name: 'Wild Charge', text: 'Red riders come early. Keep spears at home.', can: ['hand', 'spear', 'archer', 'rider', 'yard', 'tent', 'tower'], bank: [180, 220], hands: 5, par: 300, foe: { hands: 4, rate: 1, first: 85, every: 45, wave: 4, max: 12, keep: 700, towers: 1, bank: [120, 80], mix: ['rider', 'rider', 'spear'] } },
  { name: 'Long War', text: 'A rich rival who never stops. Grow faster than they do.', can: ['hand', 'spear', 'archer', 'rider', 'yard', 'tent', 'tower'], bank: [180, 220], hands: 5, par: 330, foe: { hands: 5, rate: 1, first: 95, every: 45, wave: 5, max: 14, keep: 750, towers: 2, bank: [120, 80], mix: ['spear', 'archer', 'rider', 'archer'] } },
  { name: 'The Crimson Hold', text: 'Their greatest keep. Take the valley back!', can: ['hand', 'spear', 'archer', 'rider', 'yard', 'tent', 'tower'], bank: [200, 250], hands: 5, par: 360, foe: { hands: 5, rate: 1.1, first: 90, every: 45, wave: 5, max: 16, keep: 850, towers: 2, bank: [150, 100], mix: ['spear', 'archer', 'rider', 'spear', 'archer'] } },
];
const EXTRA = null;
const starRules = (level) => ['Pull down the red keep', 'Your keep never drops below 70% strength', `Win in ${formatTime(level.par)} or faster`];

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
   The valley: units, buildings and resources
   --------------------------------------------------------- */
const MAP_H = 560;
// cost: [gold, timber] · time: seconds to train or build
const UNITS = {
  hand: { name: 'Hand', hp: 40, dmg: 3, rest: 1.2, reach: 14, speed: 48, cost: [50, 0], time: 6, r: 6 },
  spear: { name: 'Spear', hp: 80, dmg: 9, rest: 1, reach: 18, speed: 44, cost: [60, 20], time: 6, r: 7 },
  archer: { name: 'Archer', hp: 48, dmg: 8, rest: 1.2, reach: 92, speed: 44, cost: [40, 50], time: 7, r: 7 },
  rider: { name: 'Rider', hp: 105, dmg: 12, rest: 1.1, reach: 18, speed: 72, cost: [100, 40], time: 9, r: 9 },
};
const BUILDINGS = {
  keep: { name: 'Keep', hp: 700, r: 30, dmg: 7, reach: 100, rest: 1 },
  yard: { name: 'Yard', hp: 320, r: 23, cost: [0, 120], time: 9 },
  tent: { name: 'Tents', hp: 180, r: 17, cost: [0, 60], time: 6 },
  tower: { name: 'Tower', hp: 280, r: 15, cost: [50, 100], time: 10, dmg: 10, reach: 115, rest: 0.9 },
};
const BONUS = { spear: { rider: 1.8 }, rider: { archer: 1.8 }, archer: { spear: 1.8 } };
const SIDE = ['#3f78c9', '#c8433c'];     // you, the rival
const POP_MAX = 30;
let S = null;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const isUnit = (e) => e.kind in UNITS;
const soldier = (e) => isUnit(e) && e.kind !== 'hand';
const alive = (e) => !!e && e.hp > 0;
const units = (side) => S.units.filter((u) => u.side === side);
const builds = (side, kind) => S.builds.filter((b) => b.side === side && (!kind || b.kind === kind));
const keepOf = (side) => S.builds.find((b) => b.side === side && b.kind === 'keep');
const popOf = (side) => units(side).length + builds(side).reduce((n, b) => n + b.queue.length, 0);
const popCap = (side) => Math.min(POP_MAX, 8 + builds(side, 'tent').filter((b) => b.done >= 1).length * 6);

function addUnit(side, kind, x, y) {
  const u = { id: ++S.nextId, side, kind, x, y, hp: UNITS[kind].hp, cool: 0, order: null, carry: 0, load: null, work: 0, sel: false, face: 1, swing: 0 };
  S.units.push(u);
  return u;
}

function addBuild(side, kind, x, y, done = 1) {
  const def = BUILDINGS[kind];
  const b = { id: ++S.nextId, side, kind, x, y, hp: def.hp, max: def.hp, done, queue: [], t: 0, cool: 0, rally: null, flash: 0 };
  S.builds.push(b);
  return b;
}

function setupLevel(level) {
  S = {
    level, units: [], builds: [], nodes: [], shots: [], bank: [level.bank.slice(), level.foe.bank.slice()],
    time: 0, think: 0, nextWave: level.foe.first, wave: level.foe.wave, mixAt: 0, keepLow: 1, kills: 0,
    nextId: 0, placing: null, drag: null, cur: { x: W / 2, y: 420 }, showCur: false, note: '', noteTime: 0, alarm: 0,
  };
  // Resources mirror each other, so both sides get the same
  for (const [kind, x, y] of [['gold', 70, 505], ['wood', 395, 500], ['wood', 440, 455], ['gold', 55, 300]]) {
    S.nodes.push({ kind, x, y, left: 900 }, { kind, x: W - x, y: MAP_H - y, left: 900 });
  }
  addBuild(0, 'keep', 240, 505);
  const foe = addBuild(1, 'keep', 240, 55);
  foe.hp = foe.max = level.foe.keep;
  addBuild(1, 'yard', 340, 100);
  if (level.foe.towers > 0) addBuild(1, 'tower', 185, 125);
  if (level.foe.towers > 1) addBuild(1, 'tower', 300, 150);
  for (let i = 0; i < level.hands; i++) addUnit(0, 'hand', 180 + i * 28, 455);
  for (let i = 0; i < level.foe.hands; i++) addUnit(1, 'hand', 180 + i * 28, 105);
  for (const u of S.units) autoGather(u);
}

function say(text) {
  S.note = text;
  S.noteTime = 2.5;
}

/* ---------------------------------------------------------
   Orders (the player, the rival and the tests all use these)
   --------------------------------------------------------- */
function nearest(from, list, limit = 1e9) {
  let best = null, at = limit;
  for (const e of list) {
    const d = dist(from, e);
    if (d < at) { at = d; best = e; }
  }
  return best;
}

/** Sends a hand to a resource: the one that is needed most, as near home as possible. */
function autoGather(u) {
  const busy = { gold: 0, wood: 0 };
  for (const o of units(u.side)) if (o !== u && o.order && o.order.type === 'gather') busy[o.order.node.kind]++;
  const want = busy.gold <= busy.wood ? 'gold' : 'wood';
  const home = keepOf(u.side) || u;
  const full = S.nodes.filter((n) => n.left > 0);
  const node = nearest(home, full.filter((n) => n.kind === want)) || nearest(home, full);
  u.order = node ? { type: 'gather', node } : null;
}

const canPay = (side, cost) => S.bank[side][0] >= cost[0] && S.bank[side][1] >= cost[1];
const pay = (side, cost, sign = 1) => { S.bank[side][0] -= cost[0] * sign; S.bank[side][1] -= cost[1] * sign; };

/** Puts a unit in the queue of the keep (hands) or the shortest yard (soldiers). Returns true if it worked. */
function train(side, kind) {
  const home = builds(side, kind === 'hand' ? 'keep' : 'yard').filter((b) => b.done >= 1).sort((a, b) => a.queue.length - b.queue.length)[0];
  const tell = (text) => { if (side === 0) say(text); return false; };
  if (side === 0 && !S.level.can.includes(kind)) return tell('Not in this valley yet');
  if (!home) return tell('Build a Yard first');
  if (home.queue.length >= 5) return tell('The queue is full');
  if (side === 0 && popOf(0) >= popCap(0)) return tell('No room: build Tents');
  if (!canPay(side, UNITS[kind].cost)) return tell('Not enough gold or wood');
  pay(side, UNITS[kind].cost);
  home.queue.push(kind);
  return true;
}

/** Is there room for a building here? */
function canPlace(kind, x, y) {
  const r = BUILDINGS[kind].r;
  if (x < r + 4 || x > W - r - 4 || y < 250 || y > MAP_H - r - 4) return false;
  return S.builds.every((b) => dist(b, { x, y }) > r + BUILDINGS[b.kind].r + 4) && S.nodes.every((n) => n.left <= 0 || dist(n, { x, y }) > r + 20);
}

/** Places a building site and sends the nearest hand to raise it. */
function build(kind, x, y, side = 0) {
  const def = BUILDINGS[kind];
  const tell = (text) => { if (side === 0) say(text); return false; };
  if (side === 0 && !S.level.can.includes(kind)) return tell('Not in this valley yet');
  if (side === 0 && !canPlace(kind, x, y)) return tell('No room to build there');
  if (!canPay(side, def.cost)) return tell('Not enough gold or wood');
  const hands = units(side).filter((u) => u.kind === 'hand');
  const free = hands.filter((u) => !u.order || u.order.type !== 'build');
  const u = nearest({ x, y }, free.length ? free : hands);
  if (!u) return tell('You need a Hand to build');
  pay(side, def.cost);
  const b = addBuild(side, kind, x, y, 0);
  b.hp = def.hp * 0.3;
  u.order = { type: 'build', site: b };
  sound.tone(220, 0.09, 'square', 0.08);
  return true;
}

/** Orders the chosen units towards a point, an enemy or a resource. */
function command(list, x, y) {
  const p = { x, y };
  const foe = nearest(p, [...units(1), ...builds(1)].filter((e) => dist(p, e) < (isUnit(e) ? 16 : BUILDINGS[e.kind].r + 6)));
  const node = !foe && S.nodes.find((n) => n.left > 0 && dist(n, p) < 26);
  const site = !foe && builds(0).find((b) => b.done < 1 && dist(b, p) < BUILDINGS[b.kind].r + 6);
  list.forEach((u, i) => {
    if (u.kind === 'hand' && node) u.order = { type: 'gather', node };
    else if (u.kind === 'hand' && site) u.order = { type: 'build', site };
    else if (foe) u.order = { type: 'attack', target: foe };
    else {
      // Spread out in a little spiral around the point
      const a = i * 2.4, d = 9 * Math.sqrt(i);
      u.order = { type: 'move', x: clamp(x + Math.cos(a) * d, 6, W - 6), y: clamp(y + Math.sin(a) * d, 6, MAP_H - 6) };
    }
  });
}

/* ---------------------------------------------------------
   Units in motion
   --------------------------------------------------------- */
function walk(u, to, dt) {
  const d = dist(u, to);
  if (d < 0.5) return true;
  const step = Math.min(d, UNITS[u.kind].speed * dt);
  u.x += (to.x - u.x) / d * step;
  u.y += (to.y - u.y) / d * step;
  if (Math.abs(to.x - u.x) > 2) u.face = to.x > u.x ? 1 : -1;
  return d - step < 0.5;
}

const radius = (e) => (isUnit(e) ? UNITS[e.kind].r : BUILDINGS[e.kind].r);

function strike(from, target, dmg) {
  if (isUnit(from)) {
    dmg *= (BONUS[from.kind] && BONUS[from.kind][target.kind]) || 1;
    if (from.kind === 'archer' && !isUnit(target)) dmg *= 0.6;
  }
  if (!isUnit(from) || from.kind === 'archer') S.shots.push({ x: from.x, y: from.y - 6, tx: target.x, ty: target.y, t: 0, side: from.side });
  target.hp -= dmg;
  target.flash = 0.15;
  if (target.kind === 'keep' && target.side === 0) {
    S.keepLow = Math.min(S.keepLow, Math.max(0, target.hp / target.max));
    if (S.alarm <= 0) { S.alarm = 8; say('Your keep is under attack!'); sound.tone(330, 0.25, 'sawtooth', 0.12, 220); }
  }
  // A soldier who is hit and has nothing to do turns on the attacker
  if (soldier(target) && !target.order && alive(from)) target.order = { type: 'attack', target: from };
  if (target.hp <= 0) {
    if (from.side === 0) S.kills++;
    burst(target.x, target.y, SIDE[target.side], isUnit(target) ? 7 : 24, 90, 4);
    if (!isUnit(target)) sound.noise(0.45, 0.3, 500);
    else sound.noise(0.08, 0.07, 1400);
  }
}

/** Attacks the target: walk up to it, then strike. */
function fight(u, target, dt) {
  const def = UNITS[u.kind];
  const gap = dist(u, target) - radius(target);
  if (gap > def.reach) walk(u, target, dt);
  else {
    u.face = target.x > u.x ? 1 : -1;
    if (u.cool <= 0) { u.cool = def.rest; u.swing = 0.2; strike(u, target, def.dmg); }
  }
}

function stepUnit(u, dt) {
  u.cool -= dt;
  u.swing = Math.max(0, u.swing - dt);
  u.flash = Math.max(0, (u.flash || 0) - dt);
  const o = u.order;
  const def = UNITS[u.kind];
  if (o && o.type === 'attack') {
    if (!alive(o.target)) u.order = null;
    else fight(u, o.target, dt);
    return;
  }
  if (soldier(u)) {
    // Guarding or marching: go for anything hostile that comes near (units before buildings)
    const sight = Math.max(def.reach, 70);
    const near = nearest(u, S.units.filter((e) => e.side !== u.side && alive(e)), sight) ||
      nearest(u, S.builds.filter((e) => e.side !== u.side && alive(e)), sight);
    if (near) { fight(u, near, dt); return; }
    if (o && o.type === 'move' && walk(u, o, dt)) u.order = null;
    return;
  }
  if (!o) {
    const near = nearest(u, S.units.filter((e) => e.side !== u.side && alive(e)), 20);
    if (near) fight(u, near, dt);
    else if (u.side === 1) autoGather(u);
    return;
  }
  if (o.type === 'move') { if (walk(u, o, dt)) u.order = null; return; }
  if (o.type === 'build') {
    const b = o.site;
    if (!alive(b) || b.done >= 1) { autoGather(u); return; }
    if (dist(u, b) > BUILDINGS[b.kind].r + 6) { walk(u, b, dt); return; }
    u.swing = (S.time % 0.6) < 0.2 ? 0.2 : 0;
    const part = dt / BUILDINGS[b.kind].time;
    b.done = Math.min(1, b.done + part);
    b.hp = Math.min(b.max, b.hp + b.max * 0.7 * part);
    if (b.done >= 1) { if (u.side === 0) { say(BUILDINGS[b.kind].name + ' ready'); sound.tone(523, 0.12, 'triangle', 0.15, 784); } autoGather(u); }
    return;
  }
  // Gathering: fill the basket at the node, carry it to the keep
  const home = keepOf(u.side);
  if (u.carry >= 10) {
    if (!home) return;
    if (dist(u, home) > BUILDINGS.keep.r + 4) { walk(u, home, dt); return; }
    const worth = u.carry * (u.side ? S.level.foe.rate : 1);
    S.bank[u.side][u.load === 'gold' ? 0 : 1] += worth;
    u.carry = 0;
    return;
  }
  const n = o.node;
  if (n.left <= 0) { autoGather(u); return; }
  if (dist(u, n) > 18) { u.work = 0; walk(u, n, dt); return; }
  u.work += dt;
  u.swing = (u.work % 0.6) < 0.2 ? 0.2 : 0;
  if (u.work >= 2) { u.work = 0; u.load = n.kind; u.carry = 10; n.left -= 10; }
}

function stepBuild(b, dt) {
  const def = BUILDINGS[b.kind];
  b.flash = Math.max(0, b.flash - dt);
  if (b.done < 1) return;
  if (def.dmg) {
    b.cool -= dt;
    if (b.cool <= 0) {
      const t = nearest(b, S.units.filter((u) => u.side !== b.side && alive(u)), def.reach);
      if (t) { b.cool = def.rest; strike(b, t, def.dmg); }
    }
  }
  if (b.queue.length) {
    b.t += dt;
    if (b.t >= UNITS[b.queue[0]].time) {
      const kind = b.queue.shift();
      b.t = 0;
      const u = addUnit(b.side, kind, b.x + rand(-18, 18), b.y + (b.side ? 1 : -1) * (def.r + 6));
      if (kind === 'hand') autoGather(u);
      else if (b.side === 0) { u.order = { type: 'move', x: u.x, y: u.y - 16 }; sound.tone(440, 0.07, 'square', 0.07, 660); }
    }
  }
}

/** Keeps units from standing on top of each other. */
function spread() {
  const list = S.units;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const min = UNITS[a.kind].r + UNITS[b.kind].r - 2;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || a.kind === 'hand' || b.kind === 'hand') continue;
      const d = Math.sqrt(d2) || 1;
      const push = (min - d) / d * 0.1;
      a.x -= (dx || 1) * push; a.y -= dy * push;
      b.x += (dx || 1) * push; b.y += dy * push;
    }
  }
}

/* ---------------------------------------------------------
   The rival captain: once a second they look at the valley,
   spend their stores, and send raids or call their band home
   --------------------------------------------------------- */
function rivalThinks() {
  const foe = S.level.foe;
  const keep = keepOf(1);
  if (!keep) return;
  const hands = units(1).filter((u) => u.kind === 'hand').length + keep.queue.length;
  if (hands < foe.hands) train(1, 'hand');
  if (!builds(1, 'yard').length) build('yard', 340, 100, 1);
  const band = units(1).filter(soldier);
  const queued = builds(1, 'yard').reduce((n, b) => n + b.queue.length, 0);
  if (band.length + queued < foe.max && train(1, foe.mix[S.mixAt % foe.mix.length])) S.mixAt++;

  const idle = band.filter((u) => !u.order);
  const intruder = nearest(keep, units(0).filter(soldier), 190);
  if (intruder) {
    for (const u of band) if (!u.order || u.order.type === 'move') u.order = { type: 'move', x: intruder.x, y: intruder.y };
  } else if (S.time >= S.nextWave && idle.length >= Math.min(S.wave, foe.max)) {
    const goal = keepOf(0);
    for (const u of idle) u.order = { type: 'move', x: goal.x + rand(-20, 20), y: goal.y - 10 };
    S.nextWave = S.time + foe.every;
    S.wave++;
    say('A red raid is coming!');
    sound.tone(196, 0.4, 'sawtooth', 0.14, 294);
  }
  // Raiders who have stopped short march on
  for (const u of band) if (!u.order && u.y > 330) u.order = { type: 'move', x: 240, y: 495 };
}

function updateGame(dt) {
  S.time += dt;
  S.noteTime -= dt;
  S.alarm -= dt;
  const move = 240 * dt;
  if (keys.left || keys.right || keys.up || keys.down) {
    S.showCur = true;
    S.cur.x = clamp(S.cur.x + (keys.right - keys.left) * move, 4, W - 4);
    S.cur.y = clamp(S.cur.y + (keys.down - keys.up) * move, 4, MAP_H - 4);
  }
  S.think -= dt;
  if (S.think <= 0) { S.think = 1; rivalThinks(); }
  for (const u of S.units) if (alive(u)) stepUnit(u, dt);
  for (const b of S.builds) if (alive(b)) stepBuild(b, dt);
  S.units = S.units.filter(alive);
  S.builds = S.builds.filter(alive);
  spread();
  for (const s of S.shots) s.t += dt * 6;
  S.shots = S.shots.filter((s) => s.t < 1);
  checkEnd();
}

function checkEnd() {
  if (game.state !== 'playing') return;
  if (!keepOf(1)) {
    const stars = 1 + (S.keepLow >= 0.7 ? 1 : 0) + (S.time <= S.level.par ? 1 : 0);
    const score = 2000 + S.kills * 40 + Math.max(0, S.level.par * 2 - S.time) * 8 + S.keepLow * 1000;
    endLevel({ stars, score, title: 'The valley is yours!', reason: `The red keep fell after ${formatTime(S.time)}.` });
  } else if (!keepOf(0)) {
    endLevel({ stars: 0, score: S.kills * 40, title: 'Your keep has fallen', reason: 'Keep some spears at home, or raise a tower.' });
  }
}

/* ---------- Controls ---------- */
// The eight buttons under the map
const BUTTONS = [
  { id: 'hand', key: '1' }, { id: 'spear', key: '2' }, { id: 'archer', key: '3' }, { id: 'rider', key: '4' },
  { id: 'tent', key: '5' }, { id: 'yard', key: '6' }, { id: 'tower', key: '7' }, { id: 'band', key: 'Q' },
].map((b, i) => ({ ...b, x: 4 + (i % 4) * 119, y: MAP_H + 6 + Math.floor(i / 4) * 68, w: 115, h: 64 }));

function selectList(list) {
  for (const u of S.units) u.sel = false;
  for (const u of list) u.sel = true;
}
const chosen = () => S.units.filter((u) => u.side === 0 && u.sel);

function pressButton(id) {
  sound.click();
  if (id === 'band') {
    S.placing = null;
    selectList(units(0).filter(soldier));
    say(chosen().length ? 'Band chosen: tap where to march' : 'No soldiers yet');
  } else if (id in UNITS) {
    S.placing = null;
    train(0, id);
  } else if (!S.level.can.includes(id)) say('Not in this valley yet');
  else {
    S.placing = S.placing === id ? null : id;
    if (S.placing) say('Tap open ground to build ' + BUILDINGS[id].name);
  }
}

/** A tap or click on the map. */
function tapMap(x, y) {
  if (S.placing) {
    if (build(S.placing, x, y)) S.placing = null;
    return;
  }
  const p = { x, y };
  const list = chosen();
  const own = nearest(p, units(0), 15);
  // Tapping one of your own picks it (hands working on a node can still be sent to another)
  if (own) { selectList([own]); say(UNITS[own.kind].name + ' chosen'); return; }
  if (list.length) {
    command(list, x, y);
    burst(x, y, '#fff4c2', 6, 40, 3);
    sound.tone(600, 0.05, 'triangle', 0.08);
    if (list.every((u) => u.kind === 'hand')) selectList([]);
  }
}

function onKey(key) {
  if (key === 'q') { pressButton('band'); return true; }
  if (key === 'e') { selectList(units(0).filter((u) => u.kind === 'hand')); say('All hands chosen'); return true; }
  if (key === 'x') { S.placing = null; selectList([]); return true; }
  const b = BUTTONS.find((o) => o.key === key);
  if (b) { pressButton(b.id); return true; }
  return false;
}

function onPress(action) {
  if (action === 'fire') { S.showCur = true; tapMap(S.cur.x, S.cur.y); }
}

function onPointer(type, x, y) {
  if (type === 'down') {
    S.showCur = false;
    S.drag = null;
    if (y >= MAP_H) {
      const b = BUTTONS.find((o) => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h);
      if (b) pressButton(b.id);
      return;
    }
    S.drag = { x0: x, y0: y, x, y, box: false };
  }
  const d = S.drag;
  if (type === 'move') {
    if (S.placing) S.cur = { x, y: Math.min(y, MAP_H - 4) };
    if (d) { d.x = x; d.y = Math.min(y, MAP_H); d.box = d.box || Math.hypot(x - d.x0, y - d.y0) > 16; }
  }
  if (type === 'up' && d) {
    S.drag = null;
    if (d.box && !S.placing) {
      const inside = units(0).filter((u) => u.x >= Math.min(d.x0, d.x) - 6 && u.x <= Math.max(d.x0, d.x) + 6 && u.y >= Math.min(d.y0, d.y) - 6 && u.y <= Math.max(d.y0, d.y) + 6);
      // A box with soldiers in it picks only the soldiers
      selectList(inside.some(soldier) ? inside.filter(soldier) : inside);
      say(inside.length ? chosen().length + ' chosen' : 'Nobody there');
    } else tapMap(d.box ? d.x : d.x0, d.box ? d.y : d.y0);
  }
}

const hudValues = () => [['Gold', Math.floor(S.bank[0][0])], ['Wood', Math.floor(S.bank[0][1])], ['Folk', popOf(0) + '/' + popCap(0)], ['Time', formatTime(S.time)]];

/* ---------------------------------------------------------
   Drawing: a painted map with cloth banners
   --------------------------------------------------------- */
// Grass tufts and flowers, placed once
const TUFTS = (() => {
  const r = makeRandom(92);
  return Array.from({ length: 130 }, () => ({ x: r() * W, y: r() * MAP_H, f: r() }));
})();

function flag(c, x, y, side, time) {
  const wave = reduceMotion ? 0 : Math.sin(time * 4 + x) * 2;
  c.fillStyle = '#4a3524'; c.fillRect(x - 1, y - 18, 2, 18);
  c.fillStyle = SIDE[side];
  c.beginPath(); c.moveTo(x + 1, y - 18); c.lineTo(x + 15, y - 15 + wave); c.lineTo(x + 1, y - 9); c.fill();
}

function drawNode(c, n) {
  if (n.left <= 0) { c.fillStyle = '#6e7f4a'; circle(c, n.x, n.y, 6); c.fill(); return; }
  if (n.kind === 'wood') {
    for (const [dx, dy] of [[-11, -4], [10, -7], [0, 7]]) {
      c.fillStyle = '#5a3d27'; c.fillRect(n.x + dx - 2, n.y + dy, 4, 9);
      c.fillStyle = '#2f6b3c'; c.beginPath(); c.moveTo(n.x + dx, n.y + dy - 16); c.lineTo(n.x + dx + 10, n.y + dy + 3); c.lineTo(n.x + dx - 10, n.y + dy + 3); c.fill();
      c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.moveTo(n.x + dx, n.y + dy - 16); c.lineTo(n.x + dx, n.y + dy + 3); c.lineTo(n.x + dx - 10, n.y + dy + 3); c.fill();
    }
  } else {
    c.fillStyle = '#8d877c'; c.beginPath(); c.moveTo(n.x - 18, n.y + 10); c.lineTo(n.x - 8, n.y - 12); c.lineTo(n.x + 6, n.y - 6); c.lineTo(n.x + 17, n.y + 10); c.fill();
    c.fillStyle = '#ffd23f';
    for (const [dx, dy] of [[-7, -2], [3, 3], [8, -1], [-2, 7]]) { c.beginPath(); c.moveTo(n.x + dx, n.y + dy - 4); c.lineTo(n.x + dx + 4, n.y + dy); c.lineTo(n.x + dx, n.y + dy + 4); c.lineTo(n.x + dx - 4, n.y + dy); c.fill(); }
  }
}

function healthBar(c, x, y, w, part, side) {
  c.fillStyle = 'rgba(30,20,10,.55)'; c.fillRect(x - w / 2, y, w, 4);
  c.fillStyle = side ? '#ff6b5e' : '#7ddc6a'; c.fillRect(x - w / 2, y, w * clamp(part, 0, 1), 4);
}

function drawBuild(c, b, time) {
  const r = BUILDINGS[b.kind].r;
  const { x, y } = b;
  c.fillStyle = 'rgba(40,30,10,.22)'; c.beginPath(); c.ellipse(x, y + r * 0.55, r * 1.1, r * 0.5, 0, 0, Math.PI * 2); c.fill();
  c.globalAlpha = b.done < 1 ? 0.45 + b.done * 0.4 : 1;
  const roof = SIDE[b.side];
  if (b.kind === 'keep') {
    c.fillStyle = '#cdbb98'; c.fillRect(x - 24, y - 12, 48, 30);
    for (const dx of [-30, 18]) { c.fillStyle = '#bba785'; c.fillRect(x + dx, y - 24, 12, 42); c.fillStyle = roof; c.beginPath(); c.moveTo(x + dx - 2, y - 24); c.lineTo(x + dx + 6, y - 38); c.lineTo(x + dx + 14, y - 24); c.fill(); }
    c.fillStyle = '#cdbb98'; for (let i = -18; i < 18; i += 10) c.fillRect(x + i, y - 18, 6, 6);
    c.fillStyle = '#4a3524'; roundRect(c, x - 7, y, 14, 18, 6); c.fill();
    flag(c, x, y - 17, b.side, time);
  } else if (b.kind === 'yard') {
    c.fillStyle = '#a87c4f'; c.fillRect(x - 21, y - 6, 42, 22);
    c.fillStyle = roof; c.beginPath(); c.moveTo(x - 26, y - 5); c.lineTo(x - 12, y - 22); c.lineTo(x + 12, y - 22); c.lineTo(x + 26, y - 5); c.fill();
    c.strokeStyle = '#f4ead2'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 9, y + 2); c.lineTo(x + 9, y + 14); c.moveTo(x + 9, y + 2); c.lineTo(x - 9, y + 14); c.stroke();
  } else if (b.kind === 'tent') {
    for (const [dx, dy] of [[-8, 2], [8, -3]]) {
      c.fillStyle = '#efe2c0'; c.beginPath(); c.moveTo(x + dx, y + dy - 14); c.lineTo(x + dx + 11, y + dy + 9); c.lineTo(x + dx - 11, y + dy + 9); c.fill();
      c.fillStyle = roof; c.beginPath(); c.moveTo(x + dx, y + dy - 14); c.lineTo(x + dx + 4, y + dy + 9); c.lineTo(x + dx - 4, y + dy + 9); c.fill();
    }
  } else {
    c.fillStyle = '#bba785'; c.beginPath(); c.moveTo(x - 13, y + 14); c.lineTo(x - 9, y - 18); c.lineTo(x + 9, y - 18); c.lineTo(x + 13, y + 14); c.fill();
    c.fillStyle = '#8a7658'; c.fillRect(x - 12, y - 24, 24, 8);
    c.fillStyle = '#4a3524'; c.fillRect(x - 2, y - 8, 4, 10);
    flag(c, x, y - 23, b.side, time);
  }
  c.globalAlpha = 1;
  if (b.flash > 0) { c.fillStyle = 'rgba(255,255,255,.35)'; circle(c, x, y, r * 0.8); c.fill(); }
  if (b.done < 1) healthBar(c, x, y + r - 2, r * 2, b.done, 0);
  else if (b.hp < b.max || b.kind === 'keep') healthBar(c, x, y + r - 2, r * 2, b.hp / b.max, b.side);
  if (b.queue.length) {
    c.fillStyle = '#fff4c2'; c.fillRect(x - r, y + r + 3, r * 2 * clamp(b.t / UNITS[b.queue[0]].time, 0, 1), 3);
    c.font = 'bold 11px ' + INFO.font; c.textAlign = 'left'; c.fillStyle = '#2b1d0e'; c.fillText('×' + b.queue.length, x + r + 2, y + r + 8);
  }
}

/** One little figure. Hands have caps, spearmen spears, archers bows, riders horses. */
function drawFigure(c, kind, side, x, y, face, swing) {
  c.save();
  c.translate(x, y);
  c.scale(face, 1);
  c.lineWidth = 2;
  if (kind === 'rider') {
    c.fillStyle = '#7a4f2e'; c.beginPath(); c.ellipse(0, 3, 11, 6, 0, 0, Math.PI * 2); c.fill();
    c.fillRect(7, -6, 5, 8); c.fillRect(-8, 6, 3, 6); c.fillRect(5, 6, 3, 6);
    c.translate(-1, -6);
  }
  c.fillStyle = kind === 'hand' ? '#d9c49a' : SIDE[side];
  roundRect(c, -5, -3, 10, 11, 4); c.fill();
  if (kind === 'hand') { c.fillStyle = SIDE[side]; c.fillRect(-5, 1, 10, 3); }
  c.fillStyle = '#f0c9a0'; circle(c, 0, -7, 4); c.fill();
  c.fillStyle = kind === 'hand' ? SIDE[side] : '#c9ced6'; c.beginPath(); c.arc(0, -8, 4.5, Math.PI, 0); c.fill();
  c.strokeStyle = '#4a3524';
  c.rotate(swing > 0 ? 0.5 : 0);
  if (kind === 'spear' || kind === 'rider') { c.beginPath(); c.moveTo(6, 7); c.lineTo(8, -13); c.stroke(); c.fillStyle = '#eef'; c.beginPath(); c.moveTo(5, -12); c.lineTo(8.5, -19); c.lineTo(11, -12); c.fill(); }
  else if (kind === 'archer') { c.beginPath(); c.arc(4, 1, 8, -1.2, 1.2); c.stroke(); }
  else { c.beginPath(); c.moveTo(5, 5); c.lineTo(10, -4); c.stroke(); c.fillStyle = '#8d877c'; c.fillRect(7, -7, 7, 4); }
  c.restore();
}

function drawButton(c, b) {
  const def = UNITS[b.id] || BUILDINGS[b.id];
  const locked = def && !S.level.can.includes(b.id);
  const cost = def && def.cost;
  const can = !locked && (!cost || canPay(0, cost));
  c.fillStyle = S.placing === b.id ? '#e8b04a' : '#f1e3c2';
  c.globalAlpha = locked ? 0.3 : 1;
  roundRect(c, b.x, b.y, b.w, b.h, 9); c.fill();
  c.strokeStyle = '#8a6a3f'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#2b1d0e'; c.textAlign = 'left'; c.font = 'bold 15px ' + INFO.font;
  c.fillText(def ? def.name : 'All band', b.x + 8, b.y + 20);
  c.font = '11px ' + INFO.font; c.textAlign = 'right'; c.fillText(b.key, b.x + b.w - 7, b.y + 16); c.textAlign = 'left';
  if (locked) c.fillText('later', b.x + 8, b.y + 46);
  else if (cost) {
    c.font = 'bold 13px ' + INFO.font;
    c.fillStyle = can ? '#8a5a00' : '#b3261e';
    const lines = [cost[0] && `● ${cost[0]} gold`, cost[1] && `▲ ${cost[1]} wood`].filter(Boolean);
    lines.forEach((t, i) => c.fillText(t, b.x + 8, b.y + 39 + i * 17));
  } else c.fillText('choose all', b.x + 8, b.y + 46);
  c.save();
  if (b.id in UNITS) drawFigure(c, b.id, 0, b.x + b.w - 24, b.y + 44, 1, 0);
  else if (b.id in BUILDINGS) {
    c.translate(b.x + b.w - 27, b.y + 43); c.scale(0.7, 0.7);
    drawBuild(c, { kind: b.id, side: 0, x: 0, y: 0, done: 1, hp: 1, max: 1, flash: 0, queue: [], t: 0 }, 0);
  } else for (const dx of [-9, 4]) drawFigure(c, 'spear', 0, b.x + b.w - 24 + dx, b.y + 44, 1, 0);
  c.restore();
  c.globalAlpha = 1;
}

function drawGame(c, time) {
  c.fillStyle = '#9cb865'; c.fillRect(0, 0, W, MAP_H);
  // A river bend (shallow: everyone can wade it) and the road between the keeps
  c.strokeStyle = '#7fb7c4'; c.lineWidth = 26; c.beginPath(); c.moveTo(-10, 245); c.bezierCurveTo(120, 215, 330, 345, 490, 300); c.stroke();
  c.strokeStyle = '#c9b27c'; c.lineWidth = 18; c.beginPath(); c.moveTo(240, 60); c.bezierCurveTo(150, 200, 340, 370, 240, 500); c.stroke();
  for (const t of TUFTS) {
    if (t.f > 0.88) { c.fillStyle = t.f > 0.94 ? '#fff4c2' : '#f2a0a0'; circle(c, t.x, t.y, 1.8); c.fill(); }
    else { c.strokeStyle = '#86a352'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(t.x - 3, t.y - 3); c.lineTo(t.x, t.y + 1); c.lineTo(t.x + 3, t.y - 4); c.stroke(); }
  }
  S.nodes.forEach((n) => drawNode(c, n));
  S.builds.forEach((b) => drawBuild(c, b, time));
  for (const u of [...S.units].sort((a, b) => a.y - b.y)) {
    if (u.sel) { c.strokeStyle = '#fff4c2'; c.lineWidth = 2; c.beginPath(); c.ellipse(u.x, u.y + 7, 11, 5, 0, 0, Math.PI * 2); c.stroke(); }
    drawFigure(c, u.kind, u.side, u.x, u.y, u.face, u.swing);
    if (u.carry) { c.fillStyle = u.load === 'gold' ? '#ffd23f' : '#7a4f2e'; circle(c, u.x - u.face * 6, u.y - 2, 3.5); c.fill(); }
    if (u.hp < UNITS[u.kind].hp) healthBar(c, u.x, u.y - 18, 16, u.hp / UNITS[u.kind].hp, u.side);
  }
  c.lineWidth = 1.5;
  for (const s of S.shots) {
    const x = lerp(s.x, s.tx, s.t), y = lerp(s.y, s.ty, s.t) - Math.sin(s.t * Math.PI) * 12;
    const a = Math.atan2(s.ty - s.y, s.tx - s.x);
    c.strokeStyle = '#2b1d0e'; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(a) * 8, y - Math.sin(a) * 8); c.stroke();
  }
  if (S.placing) {
    const { x, y } = S.cur;
    const ok = canPlace(S.placing, x, y);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, 250, W, MAP_H - 250);
    c.fillStyle = ok ? 'rgba(125,220,106,.55)' : 'rgba(255,107,94,.55)'; circle(c, x, y, BUILDINGS[S.placing].r); c.fill();
  }
  if (S.drag && S.drag.box) {
    const d = S.drag;
    c.strokeStyle = '#fff4c2'; c.lineWidth = 1.5; c.setLineDash([6, 4]); c.strokeRect(d.x0, d.y0, d.x - d.x0, d.y - d.y0); c.setLineDash([]);
  }
  if (S.showCur) {
    const { x, y } = S.cur;
    c.strokeStyle = '#fff'; c.lineWidth = 2; circle(c, x, y, 9); c.stroke();
    c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x - 5, y); c.moveTo(x + 5, y); c.lineTo(x + 14, y); c.moveTo(x, y - 14); c.lineTo(x, y - 5); c.moveTo(x, y + 5); c.lineTo(x, y + 14); c.stroke();
  }
  if (S.noteTime > 0 && S.note) {
    c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center';
    const w = c.measureText(S.note).width + 24;
    c.fillStyle = 'rgba(43,29,14,.85)'; roundRect(c, W / 2 - w / 2, MAP_H - 30, w, 24, 12); c.fill();
    c.fillStyle = '#fff4c2'; c.fillText(S.note, W / 2, MAP_H - 13);
  }
  c.fillStyle = '#6b4c2b'; c.fillRect(0, MAP_H, W, H - MAP_H);
  BUTTONS.forEach((b) => drawButton(c, b));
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
