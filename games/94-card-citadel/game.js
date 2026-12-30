/* =========================================================
   94 · CARD CITADEL: game.js
   A real-time card battle on two lanes between paper citadels.
   Plain JavaScript and canvas, no libraries.

   Sections: levels and cards → helpers and sound → battle rules
             → computer player → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 600;
const H = 820;
const INFO = { id: 'card-citadel', font: '"Trebuchet MS", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Cards. n: how many appear · speed and range in game units
   siege: walks past soldiers and only hits buildings
   --------------------------------------------------------- */
const CARDS = {
  acorn:   { name: 'Acorn Guard',  cost: 3, n: 1, hp: 420, dmg: 45, rate: 1.0, speed: 40, range: 8,   r: 15, text: 'sturdy' },
  moth:    { name: 'Moth Archers', cost: 3, n: 2, hp: 115, dmg: 27, rate: 1.1, speed: 44, range: 105, r: 11, text: 'shoots far' },
  burr:    { name: 'Burr Pack',    cost: 2, n: 3, hp: 75,  dmg: 19, rate: 0.8, speed: 68, range: 5,   r: 9,  text: 'three, fast' },
  ox:      { name: 'Boulder Ox',   cost: 5, n: 1, hp: 950, dmg: 100, rate: 1.6, speed: 28, range: 8,  r: 20, siege: true, text: 'wrecks towers' },
  hare:    { name: 'Dash Hare',    cost: 3, n: 1, hp: 210, dmg: 62, rate: 0.9, speed: 85, range: 6,   r: 12, text: 'very fast' },
  imp:     { name: 'Cinder Imp',   cost: 4, n: 1, hp: 240, dmg: 48, rate: 1.4, speed: 40, range: 78,  r: 13, splash: 45, text: 'burns groups' },
  hail:    { name: 'Hailfall',     cost: 4, spell: 'hurt', power: 180, radius: 68, text: 'spell: damage' },
  bramble: { name: 'Bramble Post', cost: 4, n: 1, hp: 520, dmg: 30, rate: 0.8, speed: 0, range: 115, r: 17, decay: 18, text: 'stays put' },
  rain:    { name: 'Warm Rain',    cost: 3, spell: 'heal', power: 230, radius: 80, text: 'spell: heal' },
};
const UNLOCK = ['acorn', 'moth', 'burr', 'ox', 'hare', 'imp', 'hail', 'bramble', 'rain'];

/* ---------------------------------------------------------
   Levels
   cards: how many card kinds are in the decks · rate: rival spark speed
   think: seconds between rival decisions · slip: chance of a careless move
   power: strength of rival soldiers
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Paper Meadow', text: 'Pick a card, then a lane. Soldiers march on their own. Topple the rival keep!', cards: 5, rate: 0.55, think: 2.6, slip: 0.5, power: 0.8 },
  { name: 'Two Bridges', text: 'Two lanes, two gate towers. Attack where the rival is not looking.', cards: 5, rate: 0.65, think: 2.3, slip: 0.4, power: 0.85 },
  { name: 'Ember Lantern', text: 'The Cinder Imp joins both decks. Its fire burns a whole group.', cards: 6, rate: 0.75, think: 2.0, slip: 0.3, power: 0.9 },
  { name: 'Hail Season', text: 'A new spell: drop Hailfall on a crowd, anywhere on the field.', cards: 7, rate: 0.82, think: 1.8, slip: 0.25, power: 0.92 },
  { name: 'The Marigold March', text: 'The rival plays faster. Do not let your spark sit full.', cards: 7, rate: 0.92, think: 1.6, slip: 0.2, power: 0.95 },
  { name: 'Thorn Walls', text: 'Bramble Posts stay where you plant them and pull attackers in.', cards: 8, rate: 0.9, think: 1.4, slip: 0.15, power: 0.98 },
  { name: 'Moonlit Siege', text: 'The rival saves up for big pushes behind a Boulder Ox.', cards: 8, rate: 0.95, think: 1.2, slip: 0.1, power: 1.0 },
  { name: 'Warm Rain', text: 'Heal your army in the thick of a fight and it keeps marching.', cards: 9, rate: 1.0, think: 1.1, slip: 0.08, power: 1.0 },
  { name: 'The Plum Regent', text: 'Stronger soldiers and quick answers. Defend first, then strike back.', cards: 9, rate: 1.0, think: 0.9, slip: 0.05, power: 1.06 },
  { name: 'Crown of the Citadel', text: 'The Regent gives everything. Spend every spark wisely.', cards: 9, rate: 1.02, think: 0.75, slip: 0, power: 1.05 },
];
const EXTRA = null;
const BATTLE_TIME = 150;
const starRules = () => ['Win the battle', 'Win without losing a gate tower', 'Also topple the rival keep itself'];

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
   Battle rules. Side 0 is you (bottom), side 1 the rival (top).
   S holds everything about the battle being fought.
   --------------------------------------------------------- */
const LANE_X = [160, 440];
const RIVER = 318;
const FIELD_H = 630;
const SPARK_TIME = 1.5;       // seconds for one spark
const MAX_SPARK = 10;
let S = null;

function newBuildings(side) {
  const y = (v) => (side === 1 ? v : FIELD_H - v + 6);
  const tower = (lane) => ({ side, lane, x: LANE_X[lane], y: y(142), r: 27, hp: 900, max: 900, dmg: 28, rate: 1, range: 128, cool: 0, building: true });
  return [tower(0), tower(1), { side, lane: -1, keep: true, x: W / 2, y: y(60), r: 38, hp: 1500, max: 1500, dmg: 34, rate: 1, range: 130, cool: 0, building: true }];
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** A side's deck: four cards in hand, the rest waiting in a queue. */
function newDeck(count) {
  const all = shuffle(UNLOCK.slice(0, count));
  return { hand: all.slice(0, 4), queue: all.slice(4), spark: 5, think: 1.5 };
}

function setupLevel(level) {
  S = {
    level, time: BATTLE_TIME, buildings: [...newBuildings(0), ...newBuildings(1)], units: [], shots: [], spells: [],
    sides: [newDeck(level.cards), newDeck(level.cards)], brain: { think: level.think, slip: level.slip },
    sel: 0, lane: 0, drag: false, aim: null, message: 'Choose a card, then a lane', messageTime: 5,
  };
}

const say = (text) => { S.message = text; S.messageTime = 2.5; };
const keepOf = (side) => S.buildings[side * 3 + 2];
const towerOf = (side, lane) => S.buildings[side * 3 + lane];
const towersLost = (side) => [0, 1].filter((lane) => towerOf(side, lane).hp <= 0).length;
const sparkRate = (side) => (side === 0 ? 1 : S.level.rate) * (S.time <= 45 ? 2 : 1) / SPARK_TIME;
const spawnDepth = (side, y) => (side === 0 ? clamp(y, RIVER + 32, 540) : clamp(y, 96, RIVER - 32));

/** Plays the card in hand slot `slot`. y is where on the field. Returns false if not allowed. */
function playCard(side, slot, lane, y) {
  const deck = S.sides[side];
  const id = deck.hand[slot];
  const card = CARDS[id];
  if (!card || deck.spark < card.cost) return false;
  deck.spark -= card.cost;
  const x = LANE_X[lane];
  if (card.spell) {
    const at = clamp(y, 30, FIELD_H - 30);
    S.spells.push({ x, y: at, radius: card.radius, heal: card.spell === 'heal', t: 0.5 });
    for (const t of [...S.units, ...S.buildings]) {
      if (t.hp <= 0 || Math.hypot(t.x - x, t.y - at) > card.radius + t.r) continue;
      if (card.spell === 'heal') { if (t.side === side && !t.building) t.hp = Math.min(t.max, t.hp + card.power); }
      else if (t.side !== side) hurt(t, card.power * (t.building ? 0.35 : 1));
    }
    sound.noise(0.3, 0.3, card.spell === 'heal' ? 3000 : 900);
  } else {
    const power = side === 1 ? S.level.power : 1;
    const base = spawnDepth(side, y);
    for (let i = 0; i < card.n; i++) {
      const off = card.n === 1 ? 0 : (i - (card.n - 1) / 2) * (card.r * 2 + 4);
      S.units.push({
        id, side, lane, x: x + off, y: base + (i % 2) * 8, off, r: card.r, hp: card.hp * power, max: card.hp * power,
        dmg: card.dmg * power, rate: card.rate, speed: card.speed, range: card.range, splash: card.splash || 0,
        siege: !!card.siege, decay: card.decay || 0, cool: 0.4, step: 0,
      });
    }
    burst(x, base, side === 0 ? '#ffc857' : '#c792ea', 10, 90);
    sound.tone(side === 0 ? 330 : 220, 0.14, 'triangle', 0.18, side === 0 ? 560 : 160);
  }
  deck.queue.push(id);
  deck.hand[slot] = deck.queue.shift();
  return true;
}

function hurt(target, amount) {
  if (target.hp <= 0) return;
  target.hp -= amount;
  if (target.hp > 0) return;
  target.hp = 0;
  burst(target.x, target.y, target.side === 0 ? '#ffc857' : '#c792ea', target.building ? 40 : 8, target.building ? 190 : 100, target.building ? 6 : 3);
  if (target.building) {
    sound.noise(0.5, 0.4, 500);
    if (!target.keep) say(target.side === 0 ? 'Your gate tower fell!' : 'Rival gate tower down!');
  }
}

/** What a soldier is walking to: a nearby enemy soldier, else the gate tower, else the keep. */
function targetOf(u) {
  if (!u.siege) {
    let near = null;
    let best = Math.max(95, u.range + 15);
    for (const e of S.units) {
      if (e.side === u.side || e.hp <= 0 || e.lane !== u.lane) continue;
      const d = Math.hypot(e.x - u.x, e.y - u.y) - e.r;
      if (d < best) { best = d; near = e; }
    }
    if (near) return near;
  } else {
    // A siege beast is still drawn to a Bramble Post in its lane
    const post = S.units.find((e) => e.side !== u.side && e.hp > 0 && e.lane === u.lane && e.decay && Math.abs(e.y - u.y) < 110);
    if (post) return post;
  }
  const tower = towerOf(1 - u.side, u.lane);
  return tower.hp > 0 ? tower : keepOf(1 - u.side);
}

function fire(from, to) {
  S.shots.push({ x: from.x, y: from.y - 8, tx: to.x, ty: to.y, t: 0.15, color: from.side === 0 ? '#ffe29a' : '#e4b8ff' });
}

function updateUnit(u, dt) {
  u.cool -= dt;
  if (u.decay) hurt(u, u.decay * dt);
  if (u.hp <= 0) return;
  const t = targetOf(u);
  const dx = t.x - u.x;
  const dy = t.y - u.y;
  const d = Math.hypot(dx, dy);
  if (d <= u.range + u.r + t.r) {
    if (u.cool > 0) return;
    u.cool = u.rate;
    u.step += 1;
    if (u.range > 30) fire(u, t);
    if (u.splash) {
      for (const e of S.units) if (e.side !== u.side && e !== t && Math.hypot(e.x - t.x, e.y - t.y) < u.splash) hurt(e, u.dmg);
      burst(t.x, t.y, '#ff8a4c', 7, 80);
    }
    hurt(t, u.dmg);
    sound.tone(u.range > 30 ? 700 : 180, 0.04, 'square', 0.04);
  } else if (u.speed) {
    // March up the lane, then turn in towards the keep
    let mx = dx;
    let my = dy;
    if (t.keep && Math.abs(u.y - t.y) > 105) { mx = LANE_X[u.lane] + u.off - u.x; my = Math.sign(dy) * 100; }
    const len = Math.hypot(mx, my) || 1;
    u.x += (mx / len) * u.speed * dt;
    u.y += (my / len) * u.speed * dt;
    u.step += dt * u.speed / 14;
  }
}

function updateBuilding(b, dt) {
  if (b.hp <= 0) return;
  b.cool -= dt;
  if (b.cool > 0) return;
  let near = null;
  let best = b.range;
  for (const u of S.units) {
    if (u.side === b.side || u.hp <= 0) continue;
    const d = Math.hypot(u.x - b.x, u.y - b.y);
    if (d < best) { best = d; near = u; }
  }
  if (near) { b.cool = b.rate; fire(b, near); hurt(near, b.dmg); }
}

/** Keeps soldiers of the same side from standing on top of each other. */
function separate() {
  const list = S.units;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.side !== b.side || a.lane !== b.lane) continue;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const need = (a.r + b.r) * 0.8;
      if (d >= need) continue;
      const push = (need - d) / 2 * 0.2;
      const ux = d ? (b.x - a.x) / d : 1;
      const uy = d ? (b.y - a.y) / d : 0;
      if (a.speed) { a.x -= ux * push; a.y -= uy * push; }
      if (b.speed) { b.x += ux * push; b.y += uy * push; }
    }
  }
}

/** Who has won: 0 you, 1 the rival, -1 nobody (yet, or a perfect tie). */
function judge() {
  if (keepOf(1).hp <= 0) return 0;
  if (keepOf(0).hp <= 0) return 1;
  if (S.time > 0) return -1;
  if (towersLost(0) !== towersLost(1)) return towersLost(0) < towersLost(1) ? 0 : 1;
  const left = (side) => S.buildings.filter((b) => b.side === side).reduce((sum, b) => sum + b.hp, 0);
  return left(0) === left(1) ? -1 : left(0) > left(1) ? 0 : 1;
}

function starsFor(winner, lost, keepDown) {
  if (winner !== 0) return 0;
  if (lost > 0) return 1;
  return keepDown ? 3 : 2;
}

function updateGame(dt) {
  S.time = Math.max(0, S.time - dt);
  S.messageTime -= dt;
  for (let side = 0; side < 2; side++) S.sides[side].spark = Math.min(MAX_SPARK, S.sides[side].spark + sparkRate(side) * dt);
  S.sides[1].think -= dt;
  if (S.sides[1].think <= 0) { S.sides[1].think = S.brain.think; think(1, S.brain.slip); }
  for (const u of S.units) if (u.hp > 0) updateUnit(u, dt);
  for (const b of S.buildings) updateBuilding(b, dt);
  separate();
  S.units = S.units.filter((u) => u.hp > 0);
  for (const s of S.shots) s.t -= dt;
  for (const s of S.spells) s.t -= dt;
  S.shots = S.shots.filter((s) => s.t > 0);
  S.spells = S.spells.filter((s) => s.t > 0);
  const winner = judge();
  if (winner >= 0 || S.time <= 0) endBattle(winner);
}

function endBattle(winner) {
  const lost = towersLost(0);
  const keepDown = keepOf(1).hp <= 0;
  const stars = starsFor(winner, lost, keepDown);
  const score = (2 - lost) * 200 + towersLost(1) * 300 + (stars ? 1000 + Math.round(keepOf(0).hp / 3) + Math.round(S.time) * 5 : 0);
  endLevel({
    stars, score, title: winner === 0 ? 'Victory!' : winner === 1 ? 'Your citadel lost' : 'A draw!',
    reason: keepDown ? 'The rival keep has fallen.' : keepOf(0).hp <= 0 ? 'Your keep has fallen.' : `Time! Towers toppled: you ${towersLost(1)}, rival ${lost}.`,
  });
}

/* ---------------------------------------------------------
   Computer player. It only sees what a player sees and pays
   the same spark costs. Also used by the test robot.
   --------------------------------------------------------- */
function think(side, slip) {
  const deck = S.sides[side];
  const can = [0, 1, 2, 3].filter((i) => CARDS[deck.hand[i]].cost <= deck.spark);
  if (!can.length) return false;
  const back = side === 0 ? 540 : 96;
  const front = side === 0 ? RIVER + 40 : RIVER - 40;
  if (random() < slip) {
    const slot = pick(can);
    const card = CARDS[deck.hand[slot]];
    return playCard(side, slot, random() < 0.5 ? 0 : 1, card.spell ? rand(100, 530) : rand(Math.min(back, front), Math.max(back, front)));
  }
  const foes = S.units.filter((u) => u.side !== side);
  const mine = S.units.filter((u) => u.side === side);
  const slotOf = (...ids) => {
    for (const id of ids) { const i = can.find((k) => deck.hand[k] === id); if (i !== undefined) return i; }
    return -1;
  };
  // 1. Hail on a crowd, rain on a wounded army
  for (const slot of can) {
    const card = CARDS[deck.hand[slot]];
    if (!card.spell) continue;
    const list = card.spell === 'hurt' ? foes : mine;
    for (const u of list) {
      const group = list.filter((e) => e.lane === u.lane && Math.abs(e.y - u.y) < card.radius);
      const worth = group.reduce((s, e) => s + (card.spell === 'hurt' ? Math.min(e.hp, card.power) : Math.min(e.max - e.hp, card.power)), 0);
      if (worth >= 260) return playCard(side, slot, u.lane, u.y);
    }
  }
  // 2. Defend the lane under the biggest threat
  const danger = [0, 1].map((lane) => {
    const near = foes.filter((u) => u.lane === lane && (side === 0 ? u.y > RIVER - 20 : u.y < RIVER + 20));
    const help = mine.filter((u) => u.lane === lane && (side === 0 ? u.y > RIVER : u.y < RIVER));
    const weight = (list) => list.reduce((s, u) => s + u.hp * 0.4 + u.dmg * 3, 0);
    return { lane, near, score: weight(near) - weight(help) };
  }).sort((a, b) => b.score - a.score)[0];
  if (danger.near.length && danger.score > 60) {
    const lead = danger.near.reduce((a, b) => ((side === 0 ? a.y > b.y : a.y < b.y) ? a : b));
    let slot = danger.near.length >= 3 ? slotOf('imp', 'acorn', 'moth') : -1;
    if (slot < 0 && lead.siege) slot = slotOf('burr', 'bramble', 'hare', 'acorn', 'moth', 'imp');
    if (slot < 0) slot = slotOf('acorn', 'moth', 'imp', 'bramble', 'burr', 'hare');
    if (slot >= 0) return playCard(side, slot, danger.lane, lead.y + (side === 0 ? 30 : -30));
    return false;
  }
  // 3. Back up a friendly beast, or start a new push on the weaker tower
  const ox = mine.find((u) => u.siege);
  if (ox && deck.spark >= 5) {
    const slot = slotOf('moth', 'imp', 'acorn', 'burr', 'hare');
    if (slot >= 0) return playCard(side, slot, ox.lane, ox.y + (side === 0 ? 45 : -45));
  }
  if (deck.spark < 8) return false;
  const hp = [0, 1].map((lane) => towerOf(1 - side, lane).hp);
  const lane = hp[0] === hp[1] ? (random() < 0.5 ? 0 : 1) : hp[0] < hp[1] ? 0 : 1;
  let slot = slotOf('ox');
  if (slot >= 0) return playCard(side, slot, lane, back);
  slot = slotOf('hare', 'acorn', 'moth', 'burr', 'imp', 'bramble');
  if (slot >= 0) return playCard(side, slot, lane, deck.hand[slot] === 'bramble' ? front : back);
  return false;
}

/* ---------------------------------------------------------
   Controls
   --------------------------------------------------------- */
const CARD_W = 118;
const cardRect = (i) => ({ x: 16 + i * (CARD_W + 8), y: 640, w: CARD_W, h: 142 });
const DEFAULT_Y = 450;

/** Where the keyboard sends a spell: on the rival closest to your side (or your leader, for rain). */
function autoAim(card, lane) {
  const side = card.spell === 'heal' ? 0 : 1;
  const list = S.units.filter((u) => u.side === side && u.lane === lane);
  if (!list.length) return towerOf(side, lane).y;
  return list.reduce((a, b) => ((side === 1 ? a.y > b.y : a.y < b.y) ? a : b)).y;
}

function deploy(lane, y) {
  const card = CARDS[S.sides[0].hand[S.sel]];
  S.lane = lane;
  if (S.sides[0].spark < card.cost) {
    say(`${card.name} needs ${card.cost} spark`);
    sound.tone(120, 0.12, 'square', 0.1);
    return false;
  }
  return playCard(0, S.sel, lane, y === undefined ? (card.spell ? autoAim(card, lane) : DEFAULT_Y) : y);
}

function select(i) {
  S.sel = i;
  const card = CARDS[S.sides[0].hand[i]];
  say(`${card.name}: ${card.text}`);
  sound.click();
}

function onKey(key) {
  S.aim = null;     // the preview follows the keyboard again
  if (key >= '1' && key <= '4') { select(Number(key) - 1); return true; }
  if (key === 'q') { deploy(0); return true; }
  if (key === 'e') { deploy(1); return true; }
  return false;
}

function onPress(action) {
  S.aim = null;
  if (action === 'left') S.lane = 0;
  else if (action === 'right') S.lane = 1;
  else if (action === 'up') select((S.sel + 1) % 4);
  else if (action === 'down') select((S.sel + 3) % 4);
  else if (action === 'fire') deploy(S.lane);
}

function onPointer(type, x, y) {
  const slot = [0, 1, 2, 3].find((i) => { const r = cardRect(i); return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; });
  const onField = y >= 0 && y < FIELD_H && x >= 0 && x <= W;
  S.aim = onField ? { x, y } : null;
  if (onField) S.lane = x < W / 2 ? 0 : 1;
  if (type === 'down') {
    if (slot !== undefined) { select(slot); S.drag = true; }
    else if (onField) deploy(S.lane, y);
  } else if (type === 'up') {
    if (S.drag && onField) deploy(S.lane, y);
    S.drag = false;
  }
}

const hudValues = () => [
  ['Time', formatTime(Math.ceil(S.time))],
  ['Your keep', Math.ceil(keepOf(0).hp)],
  ['Rival keep', Math.ceil(keepOf(1).hp)],
];

/* ---------------------------------------------------------
   Drawing: everything looks like layers of cut paper
   --------------------------------------------------------- */
const SIDE_COLOR = ['#f2a922', '#8d55b8'];
const SIDE_DARK = ['#a86a08', '#532a75'];

function paper(c, color, draw) {
  c.fillStyle = 'rgba(10,30,28,.35)';
  c.save(); c.translate(3, 4); draw(); c.fill(); c.restore();
  c.fillStyle = color;
  draw(); c.fill();
}

function polygon(c, points) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

/** One soldier, centred on x, y. r is its size; step makes it bob. */
function drawFigure(c, id, side, x, y, r, step) {
  const bob = reduceMotion ? 0 : Math.abs(Math.sin(step * 2)) * 2.5;
  const col = SIDE_COLOR[side];
  const dark = SIDE_DARK[side];
  c.save();
  c.translate(x, y - bob);
  const k = r / 14;
  c.scale(k, k);
  if (id === 'acorn') {
    paper(c, col, () => circle(c, 0, 3, 13));
    paper(c, dark, () => polygon(c, [[-15, -2], [-9, -13], [0, -16], [9, -13], [15, -2]]));
    c.fillStyle = dark; c.fillRect(-1.5, -20, 3, 6);
  } else if (id === 'moth') {
    paper(c, '#f6ead1', () => polygon(c, [[0, 0], [-18, -12], [-13, 8]]));
    paper(c, '#f6ead1', () => polygon(c, [[0, 0], [18, -12], [13, 8]]));
    paper(c, col, () => roundRect(c, -6, -11, 12, 24, 6));
  } else if (id === 'burr') {
    paper(c, col, () => polygon(c, Array.from({ length: 16 }, (v, i) => {
      const a = i * Math.PI / 8;
      const d = i % 2 ? 10 : 17;
      return [Math.cos(a) * d, Math.sin(a) * d];
    })));
  } else if (id === 'ox') {
    paper(c, '#f6ead1', () => polygon(c, [[-8, -6], [-19, -16], [-13, -1]]));
    paper(c, '#f6ead1', () => polygon(c, [[8, -6], [19, -16], [13, -1]]));
    paper(c, col, () => roundRect(c, -14, -11, 28, 27, 9));
    paper(c, dark, () => roundRect(c, -8, 5, 16, 10, 5));
  } else if (id === 'hare') {
    paper(c, col, () => roundRect(c, -9, -24, 6, 20, 3));
    paper(c, col, () => roundRect(c, 3, -24, 6, 20, 3));
    paper(c, col, () => circle(c, 0, 2, 11));
  } else if (id === 'imp') {
    paper(c, '#ff6b35', () => polygon(c, [[-13, 0], [-11, -18], [-3, -9], [1, -21], [6, -9], [13, -16], [13, 0]]));
    paper(c, col, () => circle(c, 0, 3, 12));
  } else if (id === 'bramble') {
    paper(c, '#4f7a3a', () => polygon(c, [[-16, 14], [-9, -2], [-15, -6], [-5, -8], [0, -20], [5, -8], [15, -6], [9, -2], [16, 14]]));
    paper(c, col, () => circle(c, 0, 3, 6));
  }
  c.fillStyle = '#1d1430';
  if (id !== 'bramble') { c.fillRect(-6, 0, 3, 4); c.fillRect(3, 0, 3, 4); }
  c.restore();
}

function drawBuilding(c, b) {
  const { x, y, r, side } = b;
  if (b.hp <= 0) {
    paper(c, '#5c6b66', () => polygon(c, [[x - r, y + 16], [x - r * 0.5, y - 2], [x - 4, y + 9], [x + r * 0.4, y - 7], [x + r, y + 16]]));
    return;
  }
  paper(c, '#f0e0bd', () => roundRect(c, x - r, y - r * 0.55, r * 2, r * 1.3, 4));
  for (const dx of [-r, -r * 0.3, r * 0.4]) paper(c, '#f0e0bd', () => roundRect(c, x + dx, y - r * 0.85, r * 0.6, r * 0.45, 2));
  paper(c, SIDE_COLOR[side], () => polygon(c, [[x - r * 0.65, y - r * 0.6], [x, y - r * (b.keep ? 1.5 : 1.25)], [x + r * 0.65, y - r * 0.6]]));
  c.fillStyle = SIDE_DARK[side];
  roundRect(c, x - r * 0.25, y + r * 0.1, r * 0.5, r * 0.65, r * 0.25); c.fill();
  bar(c, x, side === 1 && b.keep ? y + r + 6 : y + r * 0.9, r * 2, b.hp / b.max, side);
}

function bar(c, x, y, w, part, side) {
  c.fillStyle = 'rgba(16,26,30,.7)';
  c.fillRect(x - w / 2, y, w, 6);
  c.fillStyle = side === 0 ? '#ffd166' : '#d39cff';
  c.fillRect(x - w / 2 + 1, y + 1, Math.max(0, (w - 2) * part), 4);
}

function drawCard(c, i) {
  const r = cardRect(i);
  const card = CARDS[S.sides[0].hand[i]];
  const id = S.sides[0].hand[i];
  const ready = S.sides[0].spark >= card.cost;
  const chosen = i === S.sel;
  const y = r.y - (chosen ? 8 : 0);
  paper(c, ready ? '#fbf0d5' : '#a9a596', () => roundRect(c, r.x, y, r.w, r.h, 10));
  if (chosen) { c.lineWidth = 5; c.strokeStyle = '#ff6b35'; roundRect(c, r.x, y, r.w, r.h, 10); c.stroke(); }
  if (card.spell) {
    const heal = card.spell === 'heal';
    for (let k = 0; k < 7; k++) {
      c.fillStyle = heal ? '#3fae7a' : '#4f8fc0';
      circle(c, r.x + 28 + (k % 4) * 21 + (k > 3 ? 10 : 0), y + 48 + (k > 3 ? 24 : 0), heal ? 6 : 8); c.fill();
    }
  } else {
    drawFigure(c, id, 0, r.x + r.w / 2, y + 66, 22, 0);
  }
  c.textAlign = 'center';
  c.fillStyle = '#2b2140';
  c.font = 'bold 15px ' + INFO.font;
  c.fillText(card.name, r.x + r.w / 2, y + 112, r.w - 8);
  c.font = '13px ' + INFO.font;
  c.fillText(card.text, r.x + r.w / 2, y + 132, r.w - 8);
  c.fillStyle = '#1f6f78';
  circle(c, r.x + 17, y + 17, 15); c.fill();
  c.fillStyle = '#fff';
  c.font = 'bold 19px ' + INFO.font;
  c.fillText(card.cost, r.x + 17, y + 24);
  c.fillStyle = 'rgba(43,33,64,.55)';
  c.font = 'bold 13px ' + INFO.font;
  c.fillText(i + 1, r.x + r.w - 13, y + 19);
}

function drawGame(c, time) {
  // Meadow, hills and the river with its two bridges
  c.fillStyle = '#2f7d6d';
  c.fillRect(0, 0, W, FIELD_H);
  c.fillStyle = '#37917a';
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.ellipse((i % 2) * W, 40 + i * 112, 210, 52, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = 'rgba(246,234,209,.35)';
  for (const x of LANE_X) { roundRect(c, x - 34, 110, 68, 420, 30); c.fill(); }
  c.fillStyle = '#4fa3c7';
  c.fillRect(0, RIVER - 18, W, 36);
  c.strokeStyle = 'rgba(255,255,255,.45)';
  c.lineWidth = 2;
  const flow = reduceMotion ? 0 : (time * 12) % 60;
  for (let x = -60; x < W; x += 60) {
    c.beginPath(); c.moveTo(x + flow, RIVER - 4); c.quadraticCurveTo(x + flow + 15, RIVER - 10, x + flow + 30, RIVER - 4); c.stroke();
  }
  for (const x of LANE_X) paper(c, '#c99a62', () => roundRect(c, x - 38, RIVER - 24, 76, 48, 6));

  // Where the chosen card would go
  const card = CARDS[S.sides[0].hand[S.sel]];
  if (game.state === 'playing') {
    const x = LANE_X[S.lane];
    const y = S.aim ? S.aim.y : card.spell ? autoAim(card, S.lane) : DEFAULT_Y;
    c.setLineDash([8, 7]);
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(255,240,200,.85)';
    circle(c, x, card.spell ? clamp(y, 30, FIELD_H - 30) : spawnDepth(0, y), card.spell ? card.radius : 30);
    c.stroke();
    c.setLineDash([]);
  }

  for (const b of S.buildings) drawBuilding(c, b);
  for (const u of [...S.units].sort((a, b) => a.y - b.y)) {
    drawFigure(c, u.id, u.side, u.x, u.y, u.r, u.step);
    if (u.hp < u.max) bar(c, u.x, u.y - u.r - 13, u.r * 2.2, u.hp / u.max, u.side);
  }
  for (const s of S.shots) {
    const k = 1 - s.t / 0.15;
    c.fillStyle = s.color;
    circle(c, lerp(s.x, s.tx, k), lerp(s.y, s.ty, k), 4); c.fill();
  }
  for (const s of S.spells) {
    c.globalAlpha = clamp(s.t * 1.6, 0, 0.75);
    c.fillStyle = s.heal ? '#a8f0c0' : '#e8f6ff';
    circle(c, s.x, s.y, s.radius); c.fill();
    c.globalAlpha = 1;
  }
  if (S.messageTime > 0) {
    c.fillStyle = 'rgba(25,20,45,.72)';
    roundRect(c, W / 2 - 170, RIVER - 17, 340, 34, 17); c.fill();
    c.fillStyle = '#fff3d6';
    c.font = 'bold 18px ' + INFO.font;
    c.textAlign = 'center';
    c.fillText(S.message, W / 2, RIVER + 6, 320);
  }
  if (S.time <= 45 && S.time > 0) {
    c.fillStyle = '#ffe29a';
    c.font = 'bold 16px ' + INFO.font;
    c.textAlign = 'right';
    c.fillText('Double spark!', W - 12, RIVER - 26);
  }

  // Hand and spark bar
  c.fillStyle = '#241d3b';
  c.fillRect(0, FIELD_H, W, H - FIELD_H);
  for (let i = 0; i < 4; i++) drawCard(c, i);
  const spark = S.sides[0].spark;
  for (let i = 0; i < MAX_SPARK; i++) {
    c.fillStyle = '#453a6b';
    roundRect(c, 16 + i * 44, 791, 40, 18, 5); c.fill();
    c.fillStyle = '#4de0d0';
    const part = clamp(spark - i, 0, 1);
    if (part > 0) { c.globalAlpha = part < 1 ? 0.5 : 1; c.fillRect(16 + i * 44 + 1, 792, 38 * part, 16); c.globalAlpha = 1; }
  }
  // The card that comes next
  c.textAlign = 'center';
  c.fillStyle = '#d9cffb';
  c.font = '14px ' + INFO.font;
  c.fillText('next', 552, 690);
  const next = S.sides[0].queue[0];
  if (CARDS[next].spell) { c.fillStyle = '#4f8fc0'; circle(c, 552, 725, 14); c.fill(); }
  else drawFigure(c, next, 0, 552, 728, 17, 0);
  c.fillStyle = '#fff3d6';
  c.font = 'bold 20px ' + INFO.font;
  c.fillText(Math.floor(spark), 552, 807);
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
