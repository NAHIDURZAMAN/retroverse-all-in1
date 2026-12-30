/* =========================================================
   93 · CASTLE KEEPERS: game.js
   Lay out walls, towers and traps around your keep, then hold
   out while the night raiders try to break in.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the grounds
             → building → paths → the raid → controls
             → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'castle-keepers', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels. The grounds are 10 × 11 squares.
     K – your keep · # – rock (nobody builds or walks there) · ~ – marsh (slows raiders)
     E – a gate in the dark where raiders come from · . – open ground
   can: pieces you may build · coins: to start with · pay: coins after each raid survived
   raids: who comes, night by night: [kind, how many]
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'The Old Gate', text: 'Put arrow towers beside the road the raiders take, then ring the bell.', can: ['wall', 'tower'], coins: 110, pay: 60,
    raids: [[['bandit', 6]], [['bandit', 10]]],
    map: ['....E.....', '..........', '..........', '..........', '..........', '..........', '..........', '..........', '..........', '....K.....', '..........'] },
  { name: 'Stone Walls', text: 'Raiders walk round walls if they can. Make their walk long, past your towers.', can: ['wall', 'tower'], coins: 150, pay: 60,
    raids: [[['bandit', 8]], [['bandit', 14]]],
    map: ['.E........', '..........', '..........', '###...####', '..........', '..........', '..........', '..........', '..........', '.......K..', '..........'] },
  { name: 'Pitch and Spikes', text: 'Spike pits are cheap and hurt everyone who walks over them.', can: ['wall', 'tower', 'spikes'], coins: 150, pay: 70,
    raids: [[['bandit', 10]], [['runner', 10]], [['bandit', 10], ['runner', 8]]],
    map: ['....E.....', '...#.#....', '...#.#....', '...#.#....', '..........', '..........', '..........', '###....###', '..........', '....K.....', '..........'] },
  { name: 'The Ram', text: 'Brutes smash through walls. Meet them with plenty of arrows.', can: ['wall', 'tower', 'spikes'], coins: 180, pay: 80,
    raids: [[['bandit', 12]], [['brute', 3], ['bandit', 6]], [['brute', 5], ['runner', 8]]],
    map: ['..E.......', '..........', '..........', '..........', '#####..###', '..........', '..........', '..........', '..........', '.....K....', '..........'] },
  { name: 'Two Roads', text: 'They come from two sides. Guard both, or make both roads meet.', can: ['wall', 'tower', 'spikes', 'mill'], coins: 240, pay: 95,
    raids: [[['bandit', 12]], [['runner', 14]], [['brute', 4], ['bandit', 12]]],
    map: ['.E......E.', '..........', '..........', '...####...', '..........', '..........', '..........', '..........', '....##....', '....K.....', '..........'] },
  { name: 'Slingstones', text: 'The mangonel throws stones that hit a whole crowd, but not right next to itself.', can: ['wall', 'tower', 'spikes', 'mill', 'sling'], coins: 230, pay: 90,
    raids: [[['bandit', 20]], [['runner', 18], ['bandit', 10]], [['shield', 8], ['bandit', 14]]],
    map: ['....E.....', '..........', '..##..##..', '..........', '..........', '~~~....~~~', '..........', '..........', '..........', '....K.....', '..........'] },
  { name: 'Shield Line', text: 'Shields turn most arrows aside. Stones and spikes do not care.', can: ['wall', 'tower', 'spikes', 'mill', 'sling'], coins: 290, pay: 115,
    raids: [[['shield', 10]], [['shield', 10], ['runner', 12]], [['shield', 14], ['brute', 4]]],
    map: ['E........E', '..........', '..........', '..#....#..', '..........', '..........', '....##....', '..........', '..........', '....K.....', '..........'] },
  { name: 'Ladders', text: 'Climbers go straight over walls. Guard the ground inside them too.', can: ['wall', 'tower', 'spikes', 'mill', 'sling'], coins: 270, pay: 100,
    raids: [[['climber', 10]], [['climber', 10], ['bandit', 14]], [['climber', 14], ['shield', 8], ['brute', 3]]],
    map: ['....E.....', '..........', '..........', 'E.........', '..........', '.....~~...', '..........', '.........#', '..........', '....K.....', '..........'] },
  { name: 'Three Fires', text: 'Three roads at once. Spend early on a mill and it pays you back.', can: ['wall', 'tower', 'spikes', 'mill', 'sling'], coins: 300, pay: 120,
    raids: [[['bandit', 18]], [['runner', 18], ['shield', 9]], [['brute', 6], ['climber', 12]], [['bandit', 24], ['brute', 6]]],
    map: ['....E.....', '..........', '..##..##..', '..........', 'E........E', '..........', '..........', '..##..##..', '..........', '....K.....', '..........'] },
  { name: 'The Long Night', text: 'Everything that creeps in the dark, from every side. Keep the keep!', can: ['wall', 'tower', 'spikes', 'mill', 'sling'], coins: 390, pay: 170,
    raids: [[['bandit', 20]], [['runner', 20], ['climber', 9]], [['shield', 18], ['brute', 6]], [['climber', 18], ['runner', 15]], [['brute', 10], ['shield', 14], ['bandit', 20]]],
    map: ['.E..E...E.', '..........', '..........', 'E...##...E', '..........', '.~~....~~.', '..........', '..........', 'E........E', '....K.....', '..........'] },
];
const EXTRA = null;
const starRules = (level) => ['Survive every raid', 'The keep stays at 75% strength or more', `Lose no more than 3 buildings`];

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
   The grounds
   --------------------------------------------------------- */
const COLS = 10;
const ROWS = 11;
const CS = 48;                    // size of one square
const MAP_H = ROWS * CS;          // 528; the panel is below
const PIECES = {
  wall: { name: 'Wall', cost: 10, hp: 220, text: 'blocks the way' },
  tower: { name: 'Arrow tower', cost: 50, hp: 150, range: 2.6, dmg: 9, rest: 0.6, text: 'shoots one raider' },
  sling: { name: 'Mangonel', cost: 90, hp: 150, range: 4, near: 1.4, dmg: 22, rest: 2.2, splash: 0.9, text: 'stones hit a crowd' },
  spikes: { name: 'Spike pit', cost: 20, hp: 1, dps: 14, text: 'hurts who walks on it' },
  mill: { name: 'Mill', cost: 60, hp: 120, income: 30, text: '+30 coins each night' },
  keep: { name: 'Keep', cost: 0, hp: 500, range: 1.9, dmg: 6, rest: 0.8 },
};
// speed: squares per second · hit: damage to buildings each second · arrows: share of arrow damage that gets through
const RAIDERS = {
  bandit: { name: 'Bandit', hp: 45, speed: 1, hit: 8, coin: 2, color: '#d8854a' },
  runner: { name: 'Runner', hp: 26, speed: 1.9, hit: 5, coin: 2, color: '#e7c85a' },
  brute: { name: 'Brute', hp: 220, speed: 0.65, hit: 34, coin: 8, color: '#a4556e' },
  shield: { name: 'Shield', hp: 75, speed: 0.8, hit: 9, coin: 4, arrows: 0.35, color: '#7f93a8' },
  climber: { name: 'Climber', hp: 42, speed: 0.9, hit: 8, coin: 3, climbs: true, color: '#7fbf7a' },
};
let S = null;

const idx = (c, r) => r * COLS + c;
const inside = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
const at = (c, r) => S.grid[idx(c, r)];

function setupLevel(level) {
  S = {
    level, ground: [], grid: Array(COLS * ROWS).fill(null), gates: [], keep: null, coins: level.coins, night: 0,
    phase: 'build', foes: [], queue: [], shots: [], spawnT: 0, pick: 'tower', cur: { c: 4, r: 6 }, showCur: false,
    paths: [], lost: 0, kills: 0, time: 0, fast: false, note: '', noteTime: 0, keepLow: 1,
  };
  level.map.forEach((line, r) => [...line].forEach((ch, c) => {
    S.ground.push(ch === '#' || ch === '~' ? ch : '.');
    if (ch === 'E') S.gates.push({ c, r });
    if (ch === 'K') S.keep = S.grid[idx(c, r)] = piece('keep', c, r);
  }));
  findPaths();
}

function piece(kind, c, r) {
  return { kind, c, r, hp: PIECES[kind].hp, max: PIECES[kind].hp, cool: 0, flash: 0, fresh: true };
}

function say(text) {
  S.note = text;
  S.noteTime = 2.5;
}

/* ---------------------------------------------------------
   Building (between raids)
   --------------------------------------------------------- */
const isGate = (c, r) => S.gates.some((g) => g.c === c && g.r === r);

/** Puts a piece on a square. Returns true if it worked. */
function place(kind, c, r) {
  const tell = (text) => { say(text); return false; };
  if (S.phase !== 'build') return tell('Not while they are at the walls');
  if (!S.level.can.includes(kind)) return tell('Not yet known in this castle');
  if (!inside(c, r) || S.ground[idx(c, r)] === '#' || isGate(c, r) || at(c, r)) return tell('That square is taken');
  if (S.coins < PIECES[kind].cost) return tell('Not enough coins');
  S.coins -= PIECES[kind].cost;
  S.grid[idx(c, r)] = piece(kind, c, r);
  findPaths();
  sound.tone(180, 0.1, 'square', 0.1, 90);
  return true;
}

/** Takes a piece away: all the coins back if it was never in a raid, else half. */
function remove(c, r) {
  const p = inside(c, r) && at(c, r);
  if (S.phase !== 'build' || !p || p.kind === 'keep') return false;
  S.coins += Math.floor(PIECES[p.kind].cost * (p.fresh ? 1 : 0.5 * p.hp / p.max));
  S.grid[idx(c, r)] = null;
  findPaths();
  sound.tone(300, 0.1, 'triangle', 0.1, 500);
  return true;
}

/* ---------------------------------------------------------
   Paths: from every square, the cheapest way to the keep.
   A building can be walked "through" by breaking it, which
   costs the time that takes. Climbers only count rocks and towers.
   --------------------------------------------------------- */
const STEPS = [[0, 1], [1, 0], [-1, 0], [0, -1]];

function enterCost(i, type) {
  const def = RAIDERS[type];
  const ground = S.ground[i];
  if (ground === '#') return Infinity;
  let cost = (ground === '~' ? 2 : 1) / def.speed;
  const p = S.grid[i];
  if (p && p.kind !== 'spikes' && p.kind !== 'keep') {
    if (p.kind === 'wall' && def.climbs) cost += 1.5;
    else cost += p.hp / def.hit;
  }
  return cost;
}

/** Dijkstra's method from the keep outwards. */
function field(type) {
  const best = Array(COLS * ROWS).fill(Infinity);
  const done = Array(COLS * ROWS).fill(false);
  best[idx(S.keep.c, S.keep.r)] = 0;
  for (;;) {
    let i = -1;
    for (let k = 0; k < best.length; k++) if (!done[k] && best[k] < Infinity && (i < 0 || best[k] < best[i])) i = k;
    if (i < 0) return best;
    done[i] = true;
    const c = i % COLS, r = Math.floor(i / COLS);
    const through = best[i] + enterCost(i, type);
    for (const [dc, dr] of STEPS) {
      if (inside(c + dc, r + dr) && through < best[idx(c + dc, r + dr)] && S.ground[idx(c + dc, r + dr)] !== '#') best[idx(c + dc, r + dr)] = through;
    }
  }
}

/** The next square on the way to the keep. */
function nextStep(c, r, type) {
  const f = S.fields[type];
  let best = null, value = Infinity;
  for (const [dc, dr] of STEPS) {
    if (!inside(c + dc, r + dr)) continue;
    const i = idx(c + dc, r + dr);
    const v = f[i] + enterCost(i, type);
    if (v < value) { value = v; best = { c: c + dc, r: r + dr }; }
  }
  return best;
}

/** Works out the ways in, to show the player where the raiders will walk. */
function findPaths() {
  S.fields = {};
  for (const type in RAIDERS) S.fields[type] = field(type);
  if (!S.gates.length) return;
  S.paths = S.gates.map((gate) => {
    const path = [{ c: gate.c, r: gate.r }];
    let here = gate;
    for (let n = 0; n < COLS * ROWS && !(here.c === S.keep.c && here.r === S.keep.r); n++) {
      here = nextStep(here.c, here.r, 'bandit');
      if (!here) break;
      path.push(here);
    }
    return path;
  });
}

/* ---------------------------------------------------------
   The raid
   --------------------------------------------------------- */
const centre = (c, r) => ({ x: (c + 0.5) * CS, y: (r + 0.5) * CS });

/** Rings the bell: the next night's raiders set out. */
function ringBell() {
  if (S.phase !== 'build' || game.state !== 'playing') return false;
  const list = [];
  for (const [type, n] of S.level.raids[S.night]) for (let i = 0; i < n; i++) list.push({ type, order: (i + 0.5) / n });
  list.sort((a, b) => a.order - b.order);
  S.queue = list.map((q, i) => ({ type: q.type, gate: S.gates[(i + S.night) % S.gates.length] }));
  S.phase = 'raid';
  S.spawnT = 0.3;
  findPaths();
  say('Night ' + (S.night + 1) + ': they are coming!');
  sound.tone(294, 0.5, 'triangle', 0.2);
  sound.tone(294, 0.5, 'triangle', 0.2, 0, 0.35);
  return true;
}

function addFoe(type, gate) {
  const p = centre(gate.c, gate.r);
  S.foes.push({ type, x: p.x + rand(-6, 6), y: p.y + rand(-6, 6), c: gate.c, r: gate.r, to: null, hp: RAIDERS[type].hp, hitting: null, flash: 0, ox: rand(-9, 9), oy: rand(-9, 9) });
}

function destroy(p) {
  S.grid[idx(p.c, p.r)] = null;
  const at0 = centre(p.c, p.r);
  burst(at0.x, at0.y, '#b9b2a6', 18, 120, 5);
  sound.noise(0.4, 0.3, 500);
  if (p.kind !== 'keep') { S.lost++; findPaths(); }
}

function hurt(f, dmg, arrow) {
  if (arrow) dmg *= RAIDERS[f.type].arrows || 1;
  f.hp -= dmg;
  f.flash = 0.12;
  if (f.hp <= 0 && !f.dead) {
    f.dead = true;
    S.kills++;
    S.coins += RAIDERS[f.type].coin;
    burst(f.x, f.y, RAIDERS[f.type].color, 8, 80, 4);
    floatText('+' + RAIDERS[f.type].coin, f.x, f.y - 10, '#ffd166');
  }
}

function stepFoe(f, dt) {
  const def = RAIDERS[f.type];
  f.flash = Math.max(0, f.flash - dt);
  const here = idx(f.c, f.r);
  if (S.grid[here] && S.grid[here].kind === 'spikes') hurt(f, PIECES.spikes.dps * dt, false);
  if (!f.to) f.to = nextStep(f.c, f.r, f.type);
  if (!f.to) return;
  const p = at(f.to.c, f.to.r);
  const solid = p && p.kind !== 'spikes' && !(def.climbs && p.kind === 'wall');
  const goal = centre(f.to.c, f.to.r);
  goal.x += f.ox; goal.y += f.oy;
  // A building in the way: stand in front of it and break it
  if (solid && Math.max(Math.abs(centre(f.to.c, f.to.r).x - f.x), Math.abs(centre(f.to.c, f.to.r).y - f.y)) < CS * 0.75) {
    f.hitting = p;
    p.hp -= def.hit * dt;
    p.flash = 0.1;
    if (p.kind === 'keep') S.keepLow = Math.min(S.keepLow, Math.max(0, p.hp / p.max));
    if (p.hp <= 0) { destroy(p); f.to = null; }
    else if (at(f.to.c, f.to.r) !== p) f.to = null;
    return;
  }
  f.hitting = null;
  const climbing = def.climbs && S.grid[here] && S.grid[here].kind === 'wall';
  const slow = (S.ground[here] === '~' ? 0.5 : 1) * (climbing ? 0.4 : 1);
  const d = Math.hypot(goal.x - f.x, goal.y - f.y);
  const move = def.speed * CS * slow * dt;
  if (d <= move) {
    f.x = goal.x; f.y = goal.y; f.c = f.to.c; f.r = f.to.r; f.to = null;
  } else {
    f.x += (goal.x - f.x) / d * move;
    f.y += (goal.y - f.y) / d * move;
    // Count the raider as being on the square it is mostly on
    if (d < CS / 2) { f.c = f.to.c; f.r = f.to.r; }
  }
}

function stepTower(p, dt) {
  const def = PIECES[p.kind];
  p.flash = Math.max(0, p.flash - dt);
  if (!def.range) return;
  p.cool -= dt;
  if (p.cool > 0) return;
  const from = centre(p.c, p.r);
  // Aim at the raider who is nearest to the keep
  let target = null, best = Infinity;
  for (const f of S.foes) {
    if (f.dead) continue;
    const d = Math.hypot(f.x - from.x, f.y - from.y) / CS;
    if (d > def.range || (def.near && d < def.near)) continue;
    const way = S.fields[f.type][idx(f.c, f.r)];
    if (way < best) { best = way; target = f; }
  }
  if (!target) return;
  p.cool = def.rest;
  S.shots.push({ x: from.x, y: from.y - 14, tx: target.x, ty: target.y, target, t: 0, dur: def.splash ? 0.6 : 0.16, splash: def.splash || 0, dmg: def.dmg });
  if (def.splash) sound.tone(120, 0.15, 'sawtooth', 0.07, 60);
  else sound.tone(900, 0.04, 'triangle', 0.04, 500);
}

function stepShots(dt) {
  for (const s of S.shots) {
    s.t += dt / s.dur;
    if (s.t < 1) continue;
    if (s.splash) {
      for (const f of S.foes) if (!f.dead && Math.hypot(f.x - s.tx, f.y - s.ty) < s.splash * CS) hurt(f, s.dmg, false);
      burst(s.tx, s.ty, '#8d877c', 10, 90, 4);
      sound.noise(0.18, 0.18, 700);
    } else if (!s.target.dead) hurt(s.target, s.dmg, true);
  }
  S.shots = S.shots.filter((s) => s.t < 1);
}

function updateGame(dt) {
  S.noteTime -= dt;
  if (S.phase !== 'raid') return;
  const times = S.fast ? 3 : 1;
  for (let n = 0; n < times && S.phase === 'raid' && game.state === 'playing'; n++) stepRaid(dt);
}

function stepRaid(dt) {
  S.time += dt;
  S.spawnT -= dt;
  if (S.queue.length && S.spawnT <= 0) {
    const q = S.queue.shift();
    addFoe(q.type, q.gate);
    S.spawnT = Math.max(0.28, 0.75 - S.night * 0.07) * (S.gates.length > 1 ? 0.8 : 1);
  }
  for (const f of S.foes) if (!f.dead) stepFoe(f, dt);
  for (const p of S.grid) if (p) stepTower(p, dt);
  stepShots(dt);
  S.foes = S.foes.filter((f) => !f.dead);
  if (S.keep.hp <= 0) {
    endLevel({ stars: 0, score: S.kills * 20, title: 'The keep has fallen', reason: `The raiders broke in on night ${S.night + 1}.` });
  } else if (!S.queue.length && !S.foes.length) dawn();
}

/** A raid is beaten: pay, mend a little, and build again (or win). */
function dawn() {
  S.night++;
  S.shots = [];
  if (S.night >= S.level.raids.length) {
    const stars = 1 + (S.keep.hp >= S.keep.max * 0.75 ? 1 : 0) + (S.lost <= 3 ? 1 : 0);
    const score = 1000 + S.kills * 20 + S.coins * 5 + S.keep.hp * 2 - S.lost * 50;
    endLevel({ stars, score, title: 'The castle stands!', reason: `${S.kills} raiders turned back.` });
    return;
  }
  let income = S.level.pay;
  for (const p of S.grid) {
    if (!p) continue;
    p.fresh = false;
    if (p.kind === 'mill') income += PIECES.mill.income;
    if (p.kind !== 'keep') p.hp = p.max;   // the masons mend everything but the keep
  }
  S.coins += income;
  S.phase = 'build';
  findPaths();
  say(`Dawn! +${income} coins`);
  [523, 659, 784].forEach((f, i) => sound.tone(f, 0.18, 'triangle', 0.18, 0, i * 0.1));
}

/* ---------- Controls ---------- */
const TOOLS = ['wall', 'tower', 'spikes', 'mill', 'sling', 'remove'];
const BUTTONS = [
  ...TOOLS.map((id, i) => ({ id, key: id === 'remove' ? 'X' : String(i + 1), x: 4 + (i % 3) * 119, y: MAP_H + 6 + Math.floor(i / 3) * 84, w: 115, h: 80 })),
  { id: 'bell', key: 'N', x: 361, y: MAP_H + 6, w: 115, h: 164 },
];

function pickTool(id) {
  if (id !== 'remove' && !S.level.can.includes(id)) { say('Not yet known in this castle'); return; }
  S.pick = id;
  sound.click();
  say(id === 'remove' ? 'Tap a piece to take it down' : `${PIECES[id].name}: ${PIECES[id].text}`);
}

function bellOrSpeed() {
  if (S.phase === 'build') ringBell();
  else { S.fast = !S.fast; sound.click(); }
}

function useTool(c, r) {
  if (S.phase !== 'build') return;
  if (S.pick === 'remove') remove(c, r);
  else place(S.pick, c, r);
}

function onKey(key) {
  const move = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] }[key];
  if (move) {
    S.showCur = true;
    S.cur = { c: clamp(S.cur.c + move[0], 0, COLS - 1), r: clamp(S.cur.r + move[1], 0, ROWS - 1) };
    return true;
  }
  if (key === 'n' || key === 'f') { bellOrSpeed(); return true; }
  const b = BUTTONS.find((o) => o.key.toLowerCase() === key);
  if (b) { pickTool(b.id); return true; }
  return false;
}

function onPress(action) {
  if (action === 'fire') { S.showCur = true; useTool(S.cur.c, S.cur.r); }
}

function onPointer(type, x, y, kind) {
  if (y >= MAP_H) {
    if (type !== 'down') return;
    const b = BUTTONS.find((o) => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h);
    if (b) { if (b.id === 'bell') bellOrSpeed(); else pickTool(b.id); }
    return;
  }
  const c = Math.floor(x / CS), r = Math.floor(y / CS);
  if (!inside(c, r)) return;
  if (type === 'move') { if (kind === 'mouse') { S.cur = { c, r }; S.showCur = true; } return; }
  if (type === 'down') { S.cur = { c, r }; S.showCur = kind === 'mouse'; useTool(c, r); }
}

const hudValues = () => [['Coins', Math.floor(S.coins)], ['Night', `${Math.min(S.night + 1, S.level.raids.length)}/${S.level.raids.length}`], ['Keep', Math.max(0, Math.ceil(S.keep.hp / S.keep.max * 100)) + '%'], ['Lost', S.lost]];

/* ---------------------------------------------------------
   Drawing: moonlit grounds, warm torchlight
   --------------------------------------------------------- */
function drawPiece(c, p, x, y, time) {
  if (p.kind === 'wall') {
    c.fillStyle = '#8f93a8'; roundRect(c, x - 22, y - 20, 44, 42, 4); c.fill();
    c.fillStyle = '#a9adc2'; for (const dx of [-21, -6, 9]) c.fillRect(x + dx, y - 23, 12, 9);
    c.strokeStyle = '#5b5f74'; c.lineWidth = 1.5; c.beginPath();
    for (const dy of [-6, 8]) { c.moveTo(x - 22, y + dy); c.lineTo(x + 22, y + dy); }
    c.moveTo(x - 8, y - 6); c.lineTo(x - 8, y + 8); c.moveTo(x + 8, y + 8); c.lineTo(x + 8, y + 22); c.moveTo(x + 8, y - 14); c.lineTo(x + 8, y - 6); c.stroke();
  } else if (p.kind === 'tower') {
    c.fillStyle = '#7b7f95'; c.beginPath(); c.moveTo(x - 17, y + 21); c.lineTo(x - 12, y - 8); c.lineTo(x + 12, y - 8); c.lineTo(x + 17, y + 21); c.fill();
    c.fillStyle = '#c2543f'; c.beginPath(); c.moveTo(x - 17, y - 8); c.lineTo(x, y - 24); c.lineTo(x + 17, y - 8); c.fill();
    c.fillStyle = '#ffcf6b'; c.fillRect(x - 3, y, 6, 10);
  } else if (p.kind === 'sling') {
    c.fillStyle = '#6a4a32'; c.fillRect(x - 19, y + 6, 38, 9);
    c.fillStyle = '#3c2a1d'; circle(c, x - 12, y + 17, 6); c.fill(); circle(c, x + 12, y + 17, 6); c.fill();
    c.strokeStyle = '#a9784e'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 2, y + 8); c.lineTo(x + 13, y - 17); c.moveTo(x - 9, y + 8); c.lineTo(x, y - 6); c.lineTo(x + 9, y + 8); c.stroke();
    c.fillStyle = '#b9b2a6'; circle(c, x + 14, y - 18, 6); c.fill();
  } else if (p.kind === 'spikes') {
    c.fillStyle = '#171a2b'; roundRect(c, x - 21, y - 21, 42, 42, 8); c.fill();
    c.fillStyle = '#c9ccd8';
    for (const [dx, dy] of [[-10, -6], [10, -6], [0, 6], [-10, 16], [10, 16]]) { c.beginPath(); c.moveTo(x + dx - 4, y + dy); c.lineTo(x + dx, y + dy - 12); c.lineTo(x + dx + 4, y + dy); c.fill(); }
  } else if (p.kind === 'mill') {
    c.fillStyle = '#b9925e'; c.beginPath(); c.moveTo(x - 14, y + 21); c.lineTo(x - 9, y - 6); c.lineTo(x + 9, y - 6); c.lineTo(x + 14, y + 21); c.fill();
    c.save(); c.translate(x, y - 6); c.rotate(reduceMotion ? 0.4 : time * 1.2);
    c.fillStyle = '#eadfc4'; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillRect(2, -3, 18, 7); }
    c.restore();
  } else {
    c.fillStyle = '#9da1b8'; c.fillRect(x - 18, y - 8, 36, 30);
    for (const dx of [-23, 13]) { c.fillStyle = '#b3b7cc'; c.fillRect(x + dx, y - 18, 10, 40); c.fillStyle = '#4c6fd1'; c.beginPath(); c.moveTo(x + dx - 2, y - 18); c.lineTo(x + dx + 5, y - 29); c.lineTo(x + dx + 12, y - 18); c.fill(); }
    c.fillStyle = '#3c2a1d'; roundRect(c, x - 6, y + 6, 12, 16, 5); c.fill();
    const wave = reduceMotion ? 0 : Math.sin(time * 4) * 2;
    c.fillStyle = '#d9d9e8'; c.fillRect(x - 1, y - 26, 2, 18);
    c.fillStyle = '#ffcf6b'; c.beginPath(); c.moveTo(x + 1, y - 26); c.lineTo(x + 15, y - 22 + wave); c.lineTo(x + 1, y - 17); c.fill();
  }
}

function drawFoe(c, f, time) {
  const def = RAIDERS[f.type];
  const big = f.type === 'brute' ? 1.45 : 1;
  const bob = reduceMotion ? 0 : Math.abs(Math.sin(time * 8 + f.ox)) * 2;
  c.save();
  c.translate(f.x, f.y - bob);
  c.scale(big, big);
  c.fillStyle = f.flash > 0 ? '#fff' : def.color;
  roundRect(c, -7, -4, 14, 14, 6); c.fill();
  circle(c, 0, -8, 6); c.fill();
  c.fillStyle = '#10131f'; c.fillRect(-4, -10, 3, 3); c.fillRect(2, -10, 3, 3);
  c.strokeStyle = '#e8e4d8'; c.lineWidth = 2;
  if (f.type === 'shield') { c.fillStyle = '#c9ccd8'; roundRect(c, -10, -3, 10, 14, 4); c.fill(); }
  else if (f.type === 'climber') { c.beginPath(); c.moveTo(8, -14); c.lineTo(8, 10); c.moveTo(13, -14); c.lineTo(13, 10); for (let y = -10; y < 10; y += 5) { c.moveTo(8, y); c.lineTo(13, y); } c.stroke(); }
  else if (f.type === 'brute') { c.fillStyle = '#6a4a32'; c.fillRect(-12, 2, 24, 6); }
  else if (f.type === 'runner') { c.fillStyle = '#c2543f'; c.fillRect(-12, -10, 7, 3); }
  else { c.beginPath(); c.moveTo(7, 6); c.lineTo(12, -8); c.stroke(); }
  c.restore();
  if (f.hp < def.hp) bar(c, f.x, f.y - 20 * big, 18, f.hp / def.hp, '#ff7a6b');
}

function bar(c, x, y, w, part, color) {
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x - w / 2, y, w, 4);
  c.fillStyle = color; c.fillRect(x - w / 2, y, w * clamp(part, 0, 1), 4);
}

function drawButton(c, b, time) {
  if (b.id === 'bell') {
    const build = S.phase === 'build';
    c.fillStyle = build ? '#e0903a' : S.fast ? '#ffcf6b' : '#3b4266';
    roundRect(c, b.x, b.y, b.w, b.h, 10); c.fill();
    c.fillStyle = build || S.fast ? '#1d1408' : '#eef0fa';
    c.textAlign = 'center'; c.font = 'bold 17px ' + INFO.font;
    c.fillText(build ? 'Ring the' : S.fast ? 'Fast: on' : 'Fast: off', b.x + b.w / 2, b.y + 105);
    c.fillText(build ? 'bell' : '×3', b.x + b.w / 2, b.y + 128);
    c.font = '13px ' + INFO.font; c.fillText('key ' + (build ? 'N' : 'F'), b.x + b.w / 2, b.y + 152);
    const x = b.x + b.w / 2, y = b.y + 45;
    c.beginPath(); c.moveTo(x - 24, y + 22); c.quadraticCurveTo(x - 17, y + 12, x - 16, y - 6); c.quadraticCurveTo(x, y - 34, x + 16, y - 6); c.quadraticCurveTo(x + 17, y + 12, x + 24, y + 22); c.fill();
    circle(c, x, y + 28, 6); c.fill();
    return;
  }
  const def = PIECES[b.id];
  const locked = def && !S.level.can.includes(b.id);
  c.globalAlpha = locked || S.phase !== 'build' ? 0.35 : 1;
  c.fillStyle = S.pick === b.id ? '#ffcf6b' : '#2c3252';
  roundRect(c, b.x, b.y, b.w, b.h, 10); c.fill();
  const ink = S.pick === b.id ? '#1d1408' : '#eef0fa';
  c.fillStyle = ink; c.textAlign = 'left'; c.font = 'bold 14px ' + INFO.font;
  c.fillText(def ? def.name : 'Remove', b.x + 8, b.y + 19);
  c.font = '13px ' + INFO.font;
  c.fillText(locked ? 'later' : def ? '● ' + def.cost : 'coins back', b.x + 8, b.y + 70);
  c.textAlign = 'right'; c.fillText(b.key, b.x + b.w - 8, b.y + 70); c.textAlign = 'left';
  if (def) {
    c.save(); c.translate(b.x + b.w / 2, b.y + 40); c.scale(0.7, 0.7); drawPiece(c, { kind: b.id }, 0, 0, time); c.restore();
  } else {
    c.strokeStyle = ink; c.lineWidth = 5; c.beginPath(); c.moveTo(b.x + 45, b.y + 28); c.lineTo(b.x + 70, b.y + 53); c.moveTo(b.x + 70, b.y + 28); c.lineTo(b.x + 45, b.y + 53); c.stroke();
  }
  c.globalAlpha = 1;
}

function drawGame(c, time) {
  for (let r = 0; r < ROWS; r++) {
    for (let col = 0; col < COLS; col++) {
      const x = col * CS, y = r * CS, g = S.ground[idx(col, r)];
      c.fillStyle = (col + r) % 2 ? '#24463f' : '#27493f';
      c.fillRect(x, y, CS, CS);
      if (g === '#') {
        c.fillStyle = '#565a70'; c.beginPath(); c.moveTo(x + 4, y + 42); c.lineTo(x + 10, y + 16); c.lineTo(x + 24, y + 6); c.lineTo(x + 40, y + 18); c.lineTo(x + 45, y + 42); c.fill();
        c.fillStyle = '#6f7490'; c.beginPath(); c.moveTo(x + 10, y + 16); c.lineTo(x + 24, y + 6); c.lineTo(x + 22, y + 30); c.fill();
      } else if (g === '~') {
        c.fillStyle = '#28506b'; roundRect(c, x + 2, y + 6, CS - 4, CS - 12, 16); c.fill();
        c.strokeStyle = '#6ea8c8'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 10, y + 22); c.quadraticCurveTo(x + 17, y + 17, x + 24, y + 22); c.moveTo(x + 22, y + 32); c.quadraticCurveTo(x + 29, y + 27, x + 36, y + 32); c.stroke();
      }
    }
  }
  for (const gate of S.gates) {
    const { x, y } = centre(gate.c, gate.r);
    c.fillStyle = 'rgba(255,110,70,.28)'; circle(c, x, y, 22 + (reduceMotion ? 0 : Math.sin(time * 3 + x) * 2)); c.fill();
    c.fillStyle = '#ff9a5a'; c.beginPath(); c.moveTo(x - 7, y + 8); c.quadraticCurveTo(x - 9, y - 4, x, y - 13); c.quadraticCurveTo(x + 9, y - 4, x + 7, y + 8); c.fill();
    c.fillStyle = '#ffe08a'; circle(c, x, y + 4, 4); c.fill();
  }
  // Between raids, dotted lines show the way the bandits will take
  if (S.phase === 'build') {
    c.strokeStyle = 'rgba(255,170,110,.8)'; c.lineWidth = 3; c.setLineDash([3, 9]);
    c.lineDashOffset = reduceMotion ? 0 : -time * 18;
    for (const path of S.paths) {
      c.beginPath();
      path.forEach((s, i) => { const p = centre(s.c, s.r); if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); });
      c.stroke();
    }
    c.setLineDash([]); c.lineDashOffset = 0;
  }
  for (const p of S.grid) {
    if (!p) continue;
    const { x, y } = centre(p.c, p.r);
    drawPiece(c, p, x, y, time);
    if (p.flash > 0) { c.fillStyle = 'rgba(255,120,90,.35)'; c.fillRect(x - 22, y - 22, 44, 44); }
    if (p.kind !== 'spikes' && (p.hp < p.max || p.kind === 'keep')) bar(c, x, y + 19, 36, p.hp / p.max, '#7ddc8a');
  }
  [...S.foes].sort((a, b) => a.y - b.y).forEach((f) => drawFoe(c, f, time));
  for (const s of S.shots) {
    const x = lerp(s.x, s.tx, s.t), y = lerp(s.y, s.ty, s.t) - (s.splash ? Math.sin(s.t * Math.PI) * 60 : 0);
    if (s.splash) { c.fillStyle = '#d5cfc2'; circle(c, x, y, 7); c.fill(); }
    else { const a = Math.atan2(s.ty - s.y, s.tx - s.x); c.strokeStyle = '#ffe9a8'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(a) * 11, y - Math.sin(a) * 11); c.stroke(); }
  }
  if (S.showCur && S.phase === 'build') {
    const x = S.cur.c * CS, y = S.cur.r * CS;
    const def = S.pick !== 'remove' && PIECES[S.pick];
    if (def && def.range) {
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.5;
      circle(c, x + CS / 2, y + CS / 2, def.range * CS); c.stroke();
      if (def.near) { circle(c, x + CS / 2, y + CS / 2, def.near * CS); c.stroke(); }
    }
    c.strokeStyle = S.pick === 'remove' ? '#ff7a6b' : '#ffcf6b'; c.lineWidth = 3; c.strokeRect(x + 2, y + 2, CS - 4, CS - 4);
  }
  if (S.noteTime > 0 && S.note) {
    c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center';
    const w = c.measureText(S.note).width + 24;
    c.fillStyle = 'rgba(10,12,24,.88)'; roundRect(c, W / 2 - w / 2, MAP_H - 30, w, 24, 12); c.fill();
    c.fillStyle = '#ffe9a8'; c.fillText(S.note, W / 2, MAP_H - 13);
  }
  c.fillStyle = '#161a2e'; c.fillRect(0, MAP_H, W, H - MAP_H);
  BUTTONS.forEach((b) => drawButton(c, b, time));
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
