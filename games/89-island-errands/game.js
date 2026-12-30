/* =========================================================
   89 · ISLAND ERRANDS: game.js
   A small open island: walk, pedal and row around it and help
   the people who live there. Plain JavaScript and canvas.

   Sections: 1 days · 2 helpers and sound · 3 effects · 4 the island
             5 moving and errands · 6 drawing · 7 saving · 8 screens
             9 input · 10 canvas size, loop and start-up
   ========================================================= */
'use strict';

const W = 480;
const H = 600;
const INFO = { id: 'island-errands', font: '"Trebuchet MS", "Ubuntu", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Days (levels)
   Places are tiles [across, down]. An errand is a list of steps done in
   order; errands can be done in any order.
     at     where to stand · spots: several things to gather there
     say    what you read when the step is done
     take   an item you now carry · give: the item handed over
     lead   someone who follows you from now · home: they have arrived
   --------------------------------------------------------- */
const P = {
  square: [22, 30], bakery: [19, 27], post: [25, 27], school: [27, 32], cafe: [18, 32], farm: [13, 36], barn: [16, 37],
  orchard: [31, 16], mill: [25, 13], pond: [19, 18], wood: [12, 14], cabin: [13, 24], westBeach: [6, 29], southBeach: [22, 41],
  eastDock: [35, 29], northDock: [34, 10], lighthouse: [42, 7], islet: [41, 39],
};
const step = (at, say, extra) => Object.assign({ at, say }, extra);

const bread = (to, who) => ({ name: 'Warm bread', who, steps: [
  step(P.bakery, `Baker Ada: “Take this loaf to ${who}, while it’s warm.”`, { take: 'bread' }),
  step(to, `${who}: “Still warm! Thank you.”`, { give: 'bread' })] });
const letter = (to, who) => ({ name: 'A letter', who, steps: [
  step(P.post, `Postie Kit: “This one is for ${who}.”`, { take: 'letter' }),
  step(to, `${who}: “News from the mainland!”`, { give: 'letter' })] });
const apples = { name: 'Apple picking', who: 'Gran Ivy', steps: [
  step(P.orchard, 'Four apples in the basket.', { spots: [[29, 14], [33, 14], [34, 18], [29, 19]], take: 'apples' }),
  step(P.cafe, 'Gran Ivy: “Pie tonight!”', { give: 'apples' })] };
const cat = (at) => ({ name: 'Lost cat', who: 'Pip', steps: [
  step(at, 'Biscuit the cat decides to follow you. Walk, don’t pedal!', { lead: 'cat' }),
  step(P.school, 'Pip: “Biscuit! You’re home!”', { home: true })] });
const duck = { name: 'Stray duckling', who: 'Farmer Oz', steps: [
  step(P.cabin, 'A duckling waddles after you.', { lead: 'duck' }),
  step(P.pond, 'The duckling splashes home.', { home: true })] };
const flowers = { name: 'Beach flowers', who: 'Teacher Lu', steps: [
  step(P.westBeach, 'A bunch of sea pinks.', { spots: [[7, 25], [6, 31], [8, 35]], take: 'flowers' }),
  step(P.school, 'Teacher Lu: “The class will paint these.”', { give: 'flowers' })] };
const lamp = { name: 'Lamp oil', who: 'Keeper Sol', steps: [
  step(P.mill, 'Miller Bram hands you a can of lamp oil.', { take: 'oil' }),
  step(P.lighthouse, 'Keeper Sol: “The light will shine tonight.”', { give: 'oil' })] };
const picnic = { name: 'Picnic crossing', who: 'Uncle Rey', steps: [
  step(P.cafe, 'Uncle Rey: “Row me to the little south island, would you?”', { lead: 'rey' }),
  step(P.islet, 'Uncle Rey: “Perfect picnic spot!”', { home: true })] };
const eggs = { name: 'Egg round', who: 'Farmer Oz', steps: [
  step(P.barn, 'Fresh eggs from the barn.', { spots: [[11, 38], [16, 39], [18, 36]], take: 'eggs' }),
  step(P.bakery, 'Baker Ada: “Just what the dough needed.”', { give: 'eggs' })] };
const wood = { name: 'Firewood', who: 'Keeper Sol', steps: [
  step(P.wood, 'A bundle of dry sticks.', { spots: [[11, 16], [14, 12], [10, 17]], take: 'sticks' }),
  step(P.cabin, 'Woodcutter Finn ties them into a bundle.', { give: 'sticks', take: 'bundle' }),
  step(P.lighthouse, 'Keeper Sol: “A warm stove at last.”', { give: 'bundle' })] };

const LEVELS = [
  { name: 'Hello, Island', text: 'Walk up to people to help them. The arrow shows the way to the nearest job.', par: 30, tasks: [bread(P.post, 'Postie Kit')], shells: [[21, 33], [24, 24], [17, 29]] },
  { name: 'Morning Post', text: 'Two jobs, in any order. Hop on a bicycle with Space or the bell button.', par: 45, tasks: [letter(P.farm, 'Farmer Oz'), bread(P.school, 'Teacher Lu')], shells: [[14, 33], [28, 24], [22, 37]] },
  { name: 'Orchard Day', text: 'Gather things by walking over them.', par: 55, tasks: [apples, letter(P.mill, 'Miller Bram')], shells: [[27, 10], [35, 21], [23, 20]] },
  { name: 'Where’s Biscuit?', text: 'A lost friend can only keep up if you walk.', par: 55, tasks: [cat(P.wood), bread(P.cabin, 'Woodcutter Finn')], shells: [[8, 18], [15, 10], [9, 23]] },
  { name: 'Beach and Pond', text: 'Watch the crabs on the sand: a pinch holds you still.', par: 60, tasks: [flowers, duck], crabs: [[6, 27], [7, 33]], shells: [[5, 24], [6, 34], [22, 42]] },
  { name: 'The Lighthouse', text: 'Row to the lighthouse: go to a boat on a dock and press Space. Press it again beside land.', par: 80, tasks: [lamp, letter(P.orchard, 'Gran Ivy')], crabs: [[33, 27]], shells: [[44, 8], [32, 9], [34, 21]] },
  { name: 'Goose Trouble', text: 'The geese by the farm like to chase. Keep out of their way.', par: 70, tasks: [eggs, cat(P.southBeach), letter(P.cabin, 'Woodcutter Finn')], geese: [[14, 34], [19, 39]], crabs: [[20, 41]], shells: [[10, 35], [25, 41], [13, 29]] },
  { name: 'Picnic Island', text: 'Uncle Rey wants to cross the water. Friends ride along in the boat.', par: 95, tasks: [picnic, apples, bread(P.northDock, 'Fisher May')], crabs: [[40, 41], [34, 28]], geese: [[20, 36]], shells: [[43, 40], [40, 37], [33, 12]] },
  { name: 'Storm Warning', text: 'Rain makes the grass muddy. Stick to the paths.', par: 170, rain: true, tasks: [wood, duck, letter(P.southBeach, 'Old Fen')], crabs: [[23, 41], [6, 30]], geese: [[14, 34]], shells: [[43, 5], [13, 11], [19, 42]] },
  { name: 'Lantern Festival', text: 'The whole island needs you this evening. Plan your round.', par: 170, night: true, tasks: [lamp, picnic, cat(P.wood), eggs, flowers], crabs: [[6, 29], [33, 27], [41, 40]], geese: [[14, 34], [22, 35]], shells: [[44, 6], [41, 42], [10, 14]] },
];
const EXTRA = null;
const starRules = (level) => [`Finish ${level.tasks.length === 1 ? 'the errand' : 'all ' + level.tasks.length + ' errands'}`, 'Find all 3 hidden shells', `Finish in ${formatTime(level.par)} or faster`];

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
   4. The island: 48 × 48 tiles, made once from a few shapes
   --------------------------------------------------------- */
const TILE = 40;
const SIZE = 48;
const SEA = 0, SAND = 1, GRASS = 2, PATH = 3, TREE = 4, HOUSE = 5, ROCK = 6, DOCK = 7;
const HOUSES = [[17, 24, '#e76f51'], [26, 24, '#457b9d'], [28, 29, '#e9c46a'], [15, 30, '#c9779a'], [11, 33, '#b5543b'], [23, 10, '#8a7f9e'], [10, 22, '#6a994e']];
const DOCKS = [[34, 29, 38], [33, 10, 37]];          // planks: from, row, to
const BOATS = [[39, 29], [38, 10]];
const BIKES = [[23, 32], [14, 34], [30, 20]];
const PATHS = [[[22, 30], [19, 28]], [[22, 30], [25, 28]], [[22, 30], [27, 32]], [[22, 30], [18, 32], [13, 36], [16, 37]],
  [[22, 30], [22, 22], [25, 13]], [[22, 22], [31, 16], [34, 10]], [[22, 30], [30, 29], [34, 29]], [[22, 22], [13, 24], [6, 29]],
  [[13, 24], [12, 14]], [[22, 30], [22, 41]]];

const hash = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 100;
const inOval = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;

function makeIsland() {
  const map = [];
  for (let y = 0; y < SIZE; y++) {
    map.push([]);
    for (let x = 0; x < SIZE; x++) {
      const d = Math.min(inOval(x, y, 20, 26, 16, 17), inOval(x, y, 28, 18, 12, 11), inOval(x, y, 43, 6, 3.6, 3.6) * 1.05, inOval(x, y, 41, 40, 4.5, 4.5));
      let t = d > 1 ? SEA : d > 0.82 ? SAND : GRASS;
      if (t === GRASS) {
        const wild = inOval(x, y, 11, 12, 8, 7) < 1 || inOval(x, y, 33, 23, 4, 3) < 1;
        if (hash(x, y) < (wild ? 22 : 3)) t = TREE;
        else if (hash(y, x + 7) < 2) t = ROCK;
      }
      if (inOval(x, y, 16, 18, 2.6, 2.2) < 1) t = SEA;            // the pond
      map[y].push(t);
    }
  }
  const lay = (x, y, t) => { if (map[y] && map[y][x] !== undefined) map[y][x] = t; };
  for (const line of PATHS) {
    for (let n = 1; n < line.length; n++) {
      const [ax, ay] = line[n - 1], [bx, by] = line[n];
      const long = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2;
      for (let i = 0; i <= long; i++) {
        const x = Math.round(lerp(ax, bx, i / long)), y = Math.round(lerp(ay, by, i / long));
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) if (map[y + dy][x + dx] !== SEA) lay(x + dx, y + dy, PATH);
      }
    }
  }
  for (const [x, y] of HOUSES) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) lay(x + i, y + j, HOUSE);
  lay(44, 4, HOUSE);                                               // the lighthouse tower
  for (const [from, y, to] of DOCKS) for (let x = from; x <= to; x++) lay(x, y, DOCK);
  // room to stand wherever something happens
  const clear = ([cx, cy]) => {
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) if (map[y][x] === TREE || map[y][x] === ROCK) map[y][x] = GRASS;
  };
  Object.values(P).forEach(clear);
  BIKES.forEach(clear);
  for (const level of LEVELS) {
    level.shells.forEach(clear);
    level.tasks.forEach((task) => task.steps.forEach((s) => (s.spots || []).forEach(clear)));
  }
  return map;
}
let ISLAND = null;
let S = null;

const middle = ([x, y]) => ({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 });
const tileAt = (x, y) => {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  return tx < 0 || ty < 0 || tx >= SIZE || ty >= SIZE ? SEA : ISLAND[ty][tx];
};
/** Where can each way of travelling go? */
const goes = (mode, t) => (mode === 'boat' ? t === SEA : mode === 'bike' ? t === SAND || t === GRASS || t === PATH : t === SAND || t === GRASS || t === PATH || t === DOCK);

function setupLevel(level) {
  if (!ISLAND) ISLAND = makeIsland();
  S = {
    level, time: 0, score: 0,
    me: { ...middle(P.square), mode: 'walk', face: 1, walk: 0, stun: 0, safe: 0 },
    boats: BOATS.map(middle), bikes: BIKES.map(middle),
    tasks: level.tasks.map((t) => ({ ...t, at: 0, got: [] })),
    shells: level.shells.map((s) => ({ ...middle(s), found: false })),
    followers: [], trail: [], items: [],
    crabs: (level.crabs || []).map((c, i) => ({ home: middle(c), ...middle(c), phase: i * 2 })),
    geese: (level.geese || []).map((g) => ({ home: middle(g), ...middle(g) })),
    path: [], legs: [], mouse: null, held: 0, cam: { x: 0, y: 0 }, said: '', sayTime: 0, done: 0,
  };
  S.cam = cameraGoal();
}

/* ---------- Finding a way: breadth-first search over the tiles ---------- */
function search(mode, from, isGoal) {
  const start = Math.floor(from.y / TILE) * SIZE + Math.floor(from.x / TILE);
  const back = new Map([[start, -1]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head], x = at % SIZE, y = Math.floor(at / SIZE);
    if (isGoal(x, y)) {
      const path = [];
      for (let n = at; n !== start; n = back.get(n)) path.unshift(middle([n % SIZE, Math.floor(n / SIZE)]));
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy, n = ny * SIZE + nx;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || back.has(n) || !goes(mode, ISLAND[ny][nx])) continue;
      if (dx && dy && (!goes(mode, ISLAND[y][nx]) || !goes(mode, ISLAND[ny][x]))) continue;   // no cutting corners
      back.set(n, at);
      queue.push(n);
    }
  }
  return null;
}

const toTile = (spot) => {
  const gx = Math.floor(spot.x / TILE), gy = Math.floor(spot.y / TILE);
  return (x, y) => x === gx && y === gy;
};

/** Is there land to step on next to this water tile, joined to the goal? */
function landing(goal) {
  const land = new Set();
  const seen = [Math.floor(goal.y / TILE) * SIZE + Math.floor(goal.x / TILE)];
  land.add(seen[0]);
  for (let i = 0; i < seen.length; i++) {
    const x = seen[i] % SIZE, y = Math.floor(seen[i] / SIZE);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = (y + dy) * SIZE + x + dx;
      if (!land.has(n) && goes('walk', (ISLAND[y + dy] || [])[x + dx])) { land.add(n); seen.push(n); }
    }
  }
  return (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => land.has((y + dy) * SIZE + x + dx));
}

/**
 * Plans the whole trip to a spot as a list of legs: walk, sail or pedal,
 * getting in and out of boats on the way. Used by taps and clicks.
 */
function travel(goal) {
  S.path = []; S.legs = [];
  const me = S.me;
  const wet = tileAt(goal.x, goal.y) === SEA;
  if (me.mode === 'boat') {
    if (wet) { const p = search('boat', me, toTile(goal)); if (p) { S.path = p; return true; } return false; }
    const sail = search('boat', me, landing(goal));
    if (!sail) return false;
    S.path = sail;
    S.legs = [{ act: true }, { to: goal }];
    return true;
  }
  if (!wet) {
    const p = search(me.mode, me, toTile(goal));
    if (p) { S.path = p; return true; }
    if (me.mode === 'bike') { action(); return travel(goal); }       // leave the bike and go on foot
  } else if (me.mode === 'bike') action();
  // over the water: walk to a boat we can reach, then sail
  for (const boat of S.boats) {
    const beside = (x, y) => Math.hypot(x * TILE + 20 - boat.x, y * TILE + 20 - boat.y) <= 60;
    const p = search('walk', me, beside);
    if (p) {
      // already in a tile beside the boat: still step to its middle, to be in reach
      S.path = p.length ? p : [middle([Math.floor(me.x / TILE), Math.floor(me.y / TILE)])];
      S.legs = [{ act: true }, { to: goal }];
      return true;
    }
  }
  return false;
}

/* ---------------------------------------------------------
   5. Moving, errands and animals
   --------------------------------------------------------- */
function say(text) { S.said = text; S.sayTime = 4; }

const speedNow = () => {
  const t = tileAt(S.me.x, S.me.y);
  const mud = S.level.rain && t === GRASS ? 0.7 : 1;
  if (S.me.mode === 'boat') return 180;
  if (S.me.mode === 'bike') return (t === PATH ? 260 : t === SAND ? 120 : 200) * mud;
  return (t === PATH || t === DOCK ? 150 : t === SAND ? 115 : 135) * mud;
};

const fits = (x, y, mode) => [[-9, -9], [9, -9], [-9, 9], [9, 9]].every(([dx, dy]) => goes(mode, tileAt(x + dx, y + dy)));

/** Space, E or the bell button: get on or off a boat or bicycle. */
function action() {
  const me = S.me;
  const within = (list) => list.findIndex((v) => Math.hypot(v.x - me.x, v.y - me.y) <= 68);
  if (me.mode === 'walk') {
    let i = within(S.boats);
    if (i >= 0) {
      me.mode = 'boat'; me.ride = i; me.x = S.boats[i].x; me.y = S.boats[i].y;
      sound.noise(0.3, 0.2, 700);
      return true;
    }
    i = within(S.bikes);
    if (i >= 0) {
      me.mode = 'bike'; me.ride = i; me.x = S.bikes[i].x; me.y = S.bikes[i].y;
      sound.tone(1200, 0.12, 'sine', 0.15); sound.tone(1600, 0.2, 'sine', 0.12, 0, 0.1);
      return true;
    }
    return false;
  }
  if (me.mode === 'bike') {
    S.bikes[me.ride] = { x: me.x, y: me.y };
    me.mode = 'walk';
    sound.tone(500, 0.08, 'triangle', 0.1);
    return true;
  }
  // step out of the boat onto the nearest land
  const tx = Math.floor(me.x / TILE), ty = Math.floor(me.y / TILE);
  let best = null, far = 70;
  for (let y = ty - 2; y <= ty + 2; y++) {
    for (let x = tx - 2; x <= tx + 2; x++) {
      const spot = middle([x, y]);
      const d = Math.hypot(spot.x - me.x, spot.y - me.y);
      if (goes('walk', tileAt(spot.x, spot.y)) && d < far) { best = spot; far = d; }
    }
  }
  if (!best) { say('Too far from land. Row closer first.'); return false; }
  S.boats[me.ride] = { x: me.x, y: me.y };
  me.x = best.x; me.y = best.y; me.mode = 'walk';
  S.trail = [];
  S.followers.forEach((f) => { f.x = me.x; f.y = me.y; f.lost = false; });
  sound.noise(0.2, 0.15, 900);
  return true;
}

function steer() {
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (dx || dy) { S.path = []; S.legs = []; const n = Math.hypot(dx, dy); return [dx / n, dy / n, Infinity]; }
  if (S.mouse && S.held > 0.25) {                                  // a held finger leads the way
    dx = S.mouse.x + S.cam.x - S.me.x; dy = S.mouse.y + S.cam.y - S.me.y;
    const n = Math.hypot(dx, dy);
    S.path = []; S.legs = [];
    return n > 12 ? [dx / n, dy / n, n] : [0, 0, 0];
  }
  while (S.path.length && Math.hypot(S.path[0].x - S.me.x, S.path[0].y - S.me.y) < 4) S.path.shift();
  if (!S.path.length) {
    const leg = S.legs.shift();
    if (leg && leg.act) action();
    else if (leg) travel(leg.to);
    return [0, 0, 0];
  }
  dx = S.path[0].x - S.me.x; dy = S.path[0].y - S.me.y;
  const n = Math.hypot(dx, dy);
  return [dx / n, dy / n, n];
}

function move(dt) {
  const me = S.me;
  me.stun -= dt; me.safe -= dt;
  if (me.stun > 0) return;
  const [dx, dy, limit] = steer();
  const d = Math.min(limit, speedNow() * dt);
  const nx = me.x + dx * d, ny = me.y + dy * d;
  // across, then down, so that walls can be slid along
  const planned = S.path.length > 0;                  // a planned path runs through tile middles
  const wedged = !fits(me.x, me.y, me.mode);          // half over an edge after a planned path
  const open = (x, y) => planned || fits(x, y, me.mode) || (wedged && goes(me.mode, tileAt(x, y)));
  if (open(nx, me.y)) me.x = nx;
  if (open(me.x, ny)) me.y = ny;
  if (dx) me.face = Math.sign(dx);
  if (dx || dy) me.walk += d;
}

/** Friends walk along the path you took. They can't keep up with a bicycle. */
function moveFollowers(dt) {
  const me = S.me;
  if (!S.followers.length) { S.trail = []; return; }
  const last = S.trail[S.trail.length - 1];
  if (!last || Math.hypot(last.x - me.x, last.y - me.y) > 8) S.trail.push({ x: me.x, y: me.y });
  if (S.trail.length > 600) S.trail.shift();
  S.followers.forEach((f, i) => {
    if (me.mode === 'boat' && !f.lost && Math.hypot(f.x - me.x, f.y - me.y) < 110) { f.x = me.x - 10 - i * 8; f.y = me.y + 4; f.aboard = true; return; }
    f.aboard = false;
    const gap = Math.hypot(f.x - me.x, f.y - me.y);
    if (f.lost) {
      if (gap < 45) f.lost = false;
      return;
    }
    if (gap > 220) { f.lost = true; say('You’ve left your friend behind. Go back and fetch them.'); return; }
    if (gap < 30 + i * 26) return;
    // head for the oldest footprint that is still in reach
    let aim = null, k = 0;
    for (let n = S.trail.length - 1; n >= 0; n--) if (Math.hypot(S.trail[n].x - f.x, S.trail[n].y - f.y) < 30) { k = n; break; }
    aim = S.trail[Math.min(S.trail.length - 1, k + 3)] || me;
    const d = Math.hypot(aim.x - f.x, aim.y - f.y) || 1;
    const go = Math.min(d, 140 * dt);
    f.x += (aim.x - f.x) / d * go;
    f.y += (aim.y - f.y) / d * go;
  });
}

function pinch(x, y, reason) {
  const me = S.me;
  if (me.mode === 'boat' || me.safe > 0 || Math.hypot(me.x - x, me.y - y) > 20) return;
  me.stun = 1.2;
  me.safe = 3.5;
  S.path = []; S.legs = [];
  floatText(reason, me.x, me.y - 26, '#ff5d6c');
  sound.tone(220, 0.25, 'square', 0.12, 90);
}

function moveAnimals(dt) {
  for (const c of S.crabs) {
    c.x = c.home.x + Math.sin(S.time * 1.1 + c.phase) * 55;
    pinch(c.x, c.y, 'Pinch!');
  }
  const me = S.me;
  for (const g of S.geese) {
    const close = Math.hypot(me.x - g.home.x, me.y - g.home.y) < 130 && me.safe <= 0 && me.mode !== 'boat';
    const aim = close ? me : g.home;
    const d = Math.hypot(aim.x - g.x, aim.y - g.y);
    if (d > 2) {
      const go = Math.min(d, (close ? 85 : 50) * dt);
      const nx = g.x + (aim.x - g.x) / d * go, ny = g.y + (aim.y - g.y) / d * go;
      if (goes('walk', tileAt(nx, ny))) { g.x = nx; g.y = ny; }
    }
    pinch(g.x, g.y, 'Honk!');
  }
}

/** The places that matter right now: one (or several) for each unfinished errand. */
function targets() {
  const list = [];
  for (const task of S.tasks) {
    const s = task.steps[task.at];
    if (!s) continue;
    const lost = S.followers.find((f) => f.task === task && f.lost);
    if (lost) list.push({ x: lost.x, y: lost.y, task });
    else if (s.spots) s.spots.forEach((spot, i) => { if (!task.got[i]) list.push({ ...middle(spot), task, spot: i }); });
    else list.push({ ...middle(s.at), task });
  }
  return list;
}

function finishStep(task) {
  const s = task.steps[task.at];
  if (s.give) S.items.splice(S.items.indexOf(s.give), 1);
  if (s.take) S.items.push(s.take);
  if (s.lead) S.followers.push({ kind: s.lead, task, x: S.me.x, y: S.me.y, lost: false, aboard: false });
  if (s.home) S.followers = S.followers.filter((f) => f.task !== task);
  say(s.say);
  task.at++;
  task.got = [];
  sound.tone(660, 0.12, 'triangle', 0.18);
  sound.tone(990, 0.18, 'triangle', 0.18, 0, 0.09);
  burst(S.me.x, S.me.y - 10, '#ffe066', 14, 120, 4);
  if (task.at >= task.steps.length) {
    S.done++;
    S.score += 200;
    floatText('Errand done!', S.me.x, S.me.y - 30, '#fff3bf');
    if (S.done === S.tasks.length) endDay();
  }
}

function checkThings() {
  const me = S.me;
  for (const shell of S.shells) {
    if (shell.found || Math.hypot(shell.x - me.x, shell.y - me.y) > 26) continue;
    shell.found = true;
    S.score += 100;
    floatText('Shell!', shell.x, shell.y - 16, '#ffc9de');
    sound.tone(1320, 0.2, 'sine', 0.2, 1760);
  }
  for (const t of targets()) {
    if (game.state !== 'playing') return;
    const task = t.task;
    const s = task.steps[task.at];
    if (!s || me.mode === 'boat' || Math.hypot(t.x - me.x, t.y - me.y) > 34) continue;
    if (s.spots) {
      if (t.spot === undefined || task.got[t.spot]) continue;
      task.got[t.spot] = true;
      sound.tone(880, 0.1, 'sine', 0.15);
      burst(t.x, t.y, '#b2f2bb', 8, 80, 3);
      if (s.spots.every((spot, i) => task.got[i])) finishStep(task);
    } else {
      if (s.home && !S.followers.some((f) => f.task === task && !f.lost && Math.hypot(f.x - me.x, f.y - me.y) < 90)) continue;
      finishStep(task);
    }
  }
}

function updateGame(dt) {
  S.time += dt;
  S.sayTime -= dt;
  if (S.mouse) S.held += dt;
  move(dt);
  moveFollowers(dt);
  moveAnimals(dt);
  checkThings();
  if (game.state === 'playing' && S.time >= sunset(S.level)) {
    endLevel({ stars: 0, score: S.score, title: 'The sun has set', reason: `${S.done} of ${S.tasks.length} errands done` });
  }
  const goal = cameraGoal();
  S.cam.x += (goal.x - S.cam.x) * Math.min(1, 7 * dt);
  S.cam.y += (goal.y - S.cam.y) * Math.min(1, 7 * dt);
}

const sunset = (level) => Math.max(240, level.par * 4);   // seconds in a day
const starsFor = (shells, time, par) => 1 + (shells ? 1 : 0) + (time <= par ? 1 : 0);

function endDay() {
  const found = S.shells.filter((s) => s.found).length;
  S.score += Math.max(0, Math.round((sunset(S.level) - S.time) * 3));
  endLevel({ stars: starsFor(found === 3, S.time, S.level.par), score: S.score, title: 'Good day’s work!', reason: `${formatTime(S.time)}, ${found} of 3 shells` });
}

const cameraGoal = () => ({
  x: clamp(S.me.x - W / 2, 0, SIZE * TILE - W),
  y: clamp(S.me.y - H / 2, 0, SIZE * TILE - H),
});

/* ---------- Controls ---------- */
function onKey(key) {
  if (key !== 'e') return false;
  action();
  return true;
}
function onPress(a) { if (a === 'fire') action(); }
/** A tap plans a trip there; holding leads the way directly. */
function onPointer(type, x, y) {
  if (type === 'down') { S.mouse = { x, y }; S.held = 0; }
  else if (type === 'move') { if (S.mouse) S.mouse = { x, y }; }
  else {
    if (S.mouse && S.held <= 0.25) {
      const goal = { x: x + S.cam.x, y: y + S.cam.y };
      const bike = S.bikes.find((b) => S.me.mode === 'walk' && Math.hypot(b.x - goal.x, b.y - goal.y) < 24);
      const boat = S.boats.find((b) => S.me.mode === 'walk' && Math.hypot(b.x - goal.x, b.y - goal.y) < 30);
      if (bike && travel(bike)) S.legs.push({ act: true });
      else if (boat) { if (travel(boat) && S.legs.length) S.legs.length = 1; }
      else travel(goal);
    }
    S.mouse = null;
    S.held = 0;
  }
}

const hudValues = () => [
  ['Errands', S.done + '/' + S.tasks.length],
  ['Time', formatTime(S.time)],
  ['Shells', S.shells.filter((s) => s.found).length + '/3'],
  ['Score', S.score],
];

/* ---------------------------------------------------------
   6. Drawing: a bright picture-book island
   --------------------------------------------------------- */
const GROUND = ['#2b9fc9', '#f4dfa4', '#86c86a', '#d9b98a', '#86c86a', '#86c86a', '#86c86a', '#2b9fc9'];

function drawLand(c, time) {
  const x0 = Math.floor(S.cam.x / TILE), y0 = Math.floor(S.cam.y / TILE);
  for (let y = y0; y <= y0 + H / TILE + 1 && y < SIZE; y++) {
    for (let x = x0; x <= x0 + W / TILE + 1 && x < SIZE; x++) {
      const t = ISLAND[y][x], px = x * TILE, py = y * TILE, h = hash(x, y);
      c.fillStyle = GROUND[t];
      c.fillRect(px, py, TILE + 1, TILE + 1);
      if (t === SEA) {
        if (h < 30) { const drift = reduceMotion ? 0 : Math.sin(time * 1.5 + h) * 5; c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2; c.beginPath(); c.arc(px + 20 + drift, py + 16, 8, 0.3, 2.8); c.stroke(); }
      } else if (t === GRASS && h > 70) {
        c.fillStyle = h > 92 ? '#fff' : '#69ad52'; c.fillRect(px + h % 27 + 4, py + (h * 7) % 29 + 4, 4, 4);
      } else if (t === SAND && h > 80) {
        c.fillStyle = '#dcc078'; c.fillRect(px + h % 31, py + (h * 3) % 33, 3, 3);
      } else if (t === DOCK) {
        c.fillStyle = '#a9744f'; c.fillRect(px, py + 5, TILE + 1, TILE - 10);
        c.fillStyle = '#80543a'; for (let i = 0; i < TILE; i += 10) c.fillRect(px + i, py + 5, 2, TILE - 10);
      } else if (t === ROCK) {
        c.fillStyle = '#8d99a6'; circle(c, px + 20, py + 22, 15); c.fill(); c.fillStyle = '#b8c2cc'; circle(c, px + 15, py + 17, 6); c.fill();
      }
    }
  }
}

function drawTreesAndHouses(c) {
  const x0 = Math.max(0, Math.floor(S.cam.x / TILE) - 1), y0 = Math.max(0, Math.floor(S.cam.y / TILE) - 1);
  for (let y = y0; y <= y0 + H / TILE + 2 && y < SIZE; y++) {
    for (let x = x0; x <= x0 + W / TILE + 2 && x < SIZE; x++) {
      if (ISLAND[y][x] !== TREE) continue;
      const px = x * TILE + 20, py = y * TILE + 20;
      c.fillStyle = 'rgba(0,0,0,.18)'; circle(c, px + 5, py + 7, 19); c.fill();
      c.fillStyle = '#2f7d4a'; circle(c, px, py, 20); c.fill();
      c.fillStyle = '#4ba55e'; circle(c, px - 5, py - 5, 11); c.fill();
    }
  }
  for (const [x, y, color] of HOUSES) {
    const px = x * TILE, py = y * TILE;
    c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(px + 8, py + 10, 76, 72);
    c.fillStyle = '#fff4dc'; c.fillRect(px + 3, py + 30, 74, 47);
    c.fillStyle = color; c.beginPath(); c.moveTo(px - 3, py + 36); c.lineTo(px + 40, py); c.lineTo(px + 83, py + 36); c.closePath(); c.fill();
    c.fillStyle = '#6d4c3d'; c.fillRect(px + 33, py + 52, 15, 25);
    c.fillStyle = '#90dbf4'; c.fillRect(px + 10, py + 46, 14, 13); c.fillRect(px + 57, py + 46, 14, 13);
  }
  // the lighthouse
  c.fillStyle = '#fff'; c.fillRect(44 * TILE + 8, 4 * TILE - 40, 24, 78);
  c.fillStyle = '#e63946'; for (let i = 0; i < 3; i++) c.fillRect(44 * TILE + 8, 4 * TILE - 26 + i * 24, 24, 11);
  c.fillStyle = '#ffd60a'; circle(c, 44 * TILE + 20, 4 * TILE - 44, 10); c.fill();
}

function drawFolk(c, x, y, color, hat) {
  c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x, y + 10, 11, 5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = color; roundRect(c, x - 8, y - 6, 16, 17, 6); c.fill();
  c.fillStyle = '#ffd8b0'; circle(c, x, y - 12, 8); c.fill();
  c.fillStyle = hat; c.beginPath(); c.arc(x, y - 14, 8.5, Math.PI, 0); c.fill();
  c.fillStyle = '#22223b'; c.fillRect(x - 4, y - 12, 2, 2); c.fillRect(x + 2, y - 12, 2, 2);
}

function drawFriend(c, f, time) {
  if (f.kind === 'rey') { drawFolk(c, f.x, f.y, '#7b5ea7', '#f4a261'); return; }
  const color = f.kind === 'cat' ? '#f08c2e' : '#ffe14d';
  const hop = reduceMotion || f.lost ? 0 : Math.abs(Math.sin(time * 9)) * 3;
  c.fillStyle = color; c.beginPath(); c.ellipse(f.x, f.y + 3 - hop, 9, 7, 0, 0, Math.PI * 2); c.fill();
  circle(c, f.x + 6, f.y - 5 - hop, 6); c.fill();
  if (f.kind === 'cat') { c.beginPath(); c.moveTo(f.x + 2, f.y - 9 - hop); c.lineTo(f.x + 3, f.y - 15 - hop); c.lineTo(f.x + 7, f.y - 10 - hop); c.moveTo(f.x + 7, f.y - 10 - hop); c.lineTo(f.x + 11, f.y - 14 - hop); c.lineTo(f.x + 11, f.y - 7 - hop); c.fill(); }
  else { c.fillStyle = '#f08c2e'; c.fillRect(f.x + 11, f.y - 5 - hop, 5, 3); }
  c.fillStyle = '#22223b'; c.fillRect(f.x + 7, f.y - 7 - hop, 2, 2);
}

function drawBike(c, x, y) {
  c.strokeStyle = '#343a40'; c.lineWidth = 3;
  circle(c, x - 10, y + 6, 7); c.stroke(); circle(c, x + 10, y + 6, 7); c.stroke();
  c.strokeStyle = '#e63946'; c.beginPath(); c.moveTo(x - 10, y + 6); c.lineTo(x - 3, y - 4); c.lineTo(x + 10, y + 6); c.lineTo(x, y + 6); c.lineTo(x - 3, y - 4); c.moveTo(x + 10, y + 6); c.lineTo(x + 7, y - 8); c.lineTo(x + 12, y - 8); c.stroke();
}

function drawBoat(c, x, y) {
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(x, y + 8, 26, 11, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#c8553d'; c.beginPath(); c.moveTo(x - 24, y - 2); c.lineTo(x + 24, y - 2); c.quadraticCurveTo(x + 16, y + 16, x, y + 16); c.quadraticCurveTo(x - 16, y + 16, x - 24, y - 2); c.fill();
  c.fillStyle = '#f2cc8f'; c.fillRect(x - 20, y - 3, 40, 4);
}

function drawShell(c, x, y) {
  c.fillStyle = '#ffb3c6'; c.beginPath(); c.arc(x, y + 4, 9, Math.PI, 0); c.closePath(); c.fill();
  c.strokeStyle = '#c9486b'; c.lineWidth = 1.5; c.beginPath();
  for (const a of [-2.6, -2.1, -1.57, -1, -0.5]) { c.moveTo(x, y + 4); c.lineTo(x + Math.cos(a) * 9, y + 4 + Math.sin(a) * 9); }
  c.stroke();
}

const ITEM_COLORS = { bread: '#c98a3d', letter: '#ffffff', apples: '#e63946', flowers: '#ff70a6', oil: '#495057', eggs: '#fff3d6', sticks: '#8d5b3e', bundle: '#8d5b3e' };

function drawMap(c) {
  const s = 2.3, x = W - SIZE * s - 10, y = 10;
  c.fillStyle = 'rgba(20,40,60,.85)'; roundRect(c, x - 4, y - 4, SIZE * s + 8, SIZE * s + 8, 8); c.fill();
  for (let j = 0; j < SIZE; j += 1) {
    for (let i = 0; i < SIZE; i += 1) {
      const t = ISLAND[j][i];
      if (t === SEA) continue;
      c.fillStyle = t === SAND ? '#e8d294' : t === PATH || t === DOCK ? '#c79c6a' : t === HOUSE ? '#e76f51' : '#6fae58';
      c.fillRect(x + i * s, y + j * s, s + 0.3, s + 0.3);
    }
  }
  c.fillStyle = '#ffd60a'; for (const t of targets()) { circle(c, x + t.x / TILE * s, y + t.y / TILE * s, 3); c.fill(); }
  c.fillStyle = '#fff'; c.strokeStyle = '#d00000'; c.lineWidth = 2; circle(c, x + S.me.x / TILE * s, y + S.me.y / TILE * s, 3.5); c.fill(); c.stroke();
}

function drawGame(c, time) {
  c.save();
  c.translate(-Math.round(S.cam.x), -Math.round(S.cam.y));
  drawLand(c, time);
  drawTreesAndHouses(c);
  const me = S.me;
  const pulse = reduceMotion ? 0 : Math.sin(time * 5) * 3;
  for (const t of targets()) {
    const s = t.task.steps[t.task.at];
    c.fillStyle = 'rgba(255,214,10,.35)'; circle(c, t.x, t.y, 21 + pulse); c.fill();
    c.strokeStyle = '#ffd60a'; c.lineWidth = 3; circle(c, t.x, t.y, 21 + pulse); c.stroke();
    if (s.spots) { c.fillStyle = ITEM_COLORS[s.take]; circle(c, t.x, t.y, 8); c.fill(); c.strokeStyle = '#343a40'; c.lineWidth = 2; c.stroke(); }
    else if (!s.lead && !s.home) drawFolk(c, t.x, t.y - 4, '#3a86ff', '#ff006e');
    else if (s.lead) drawFriend(c, { kind: s.lead, x: t.x, y: t.y, lost: true }, time);
    else { c.fillStyle = '#d00000'; c.font = 'bold 22px ' + INFO.font; c.textAlign = 'center'; c.fillText('⌂', t.x, t.y + 7); }
  }
  for (const shell of S.shells) if (!shell.found) drawShell(c, shell.x, shell.y);
  S.boats.forEach((b, i) => { if (!(me.mode === 'boat' && me.ride === i)) drawBoat(c, b.x, b.y); });
  S.bikes.forEach((b, i) => { if (!(me.mode === 'bike' && me.ride === i)) drawBike(c, b.x, b.y); });
  for (const k of S.crabs) {
    c.fillStyle = '#e5383b'; c.beginPath(); c.ellipse(k.x, k.y, 11, 8, 0, 0, Math.PI * 2); c.fill();
    circle(c, k.x - 13, k.y - 7, 4); c.fill(); circle(c, k.x + 13, k.y - 7, 4); c.fill();
    c.fillStyle = '#fff'; c.fillRect(k.x - 5, k.y - 6, 3, 3); c.fillRect(k.x + 2, k.y - 6, 3, 3);
  }
  for (const g of S.geese) {
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(g.x, g.y + 2, 12, 9, 0, 0, Math.PI * 2); c.fill();
    c.fillRect(g.x + 5, g.y - 14, 5, 15); circle(c, g.x + 8, g.y - 14, 5); c.fill();
    c.fillStyle = '#f08c2e'; c.fillRect(g.x + 12, g.y - 15, 7, 4);
    c.fillStyle = '#22223b'; c.fillRect(g.x + 8, g.y - 16, 2, 2);
  }
  if (me.mode === 'boat') drawBoat(c, me.x, me.y);
  if (me.mode === 'bike') drawBike(c, me.x, me.y + 2);
  for (const f of S.followers) {
    drawFriend(c, f, time);
    if (f.lost) { c.fillStyle = '#d00000'; c.font = 'bold 20px ' + INFO.font; c.textAlign = 'center'; c.fillText('?', f.x, f.y - 24); }
  }
  const bob = !reduceMotion && me.mode === 'walk' ? Math.abs(Math.sin(me.walk * 0.12)) * 3 : 0;
  drawFolk(c, me.x, me.y - bob - (me.mode === 'walk' ? 0 : 6), '#ff7b54', '#1d6f9f');
  if (me.stun > 0) { c.fillStyle = '#ffd60a'; c.font = 'bold 16px ' + INFO.font; c.textAlign = 'center'; c.fillText('✶ ✶', me.x, me.y - 28); }
  drawEffects(c);
  c.restore();

  const sx = me.x - S.cam.x, sy = me.y - S.cam.y;
  if (S.level.night) {
    const dark = c.createRadialGradient(sx, sy, 80, sx, sy, 300);
    dark.addColorStop(0, 'rgba(20,16,70,0)'); dark.addColorStop(1, 'rgba(20,16,70,.72)');
    c.fillStyle = dark; c.fillRect(0, 0, W, H);
  }
  if (S.level.rain) {
    c.fillStyle = 'rgba(40,60,100,.18)'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(220,235,255,.45)'; c.lineWidth = 1; c.beginPath();
    const fall = reduceMotion ? 0 : time * 380;
    for (let i = 0; i < 70; i++) { const x = (i * 89) % W, y = (i * 131 + fall) % H; c.moveTo(x, y); c.lineTo(x - 4, y + 14); }
    c.stroke();
  }

  // arrow to the nearest job
  let near = null;
  for (const t of targets()) if (!near || Math.hypot(t.x - me.x, t.y - me.y) < Math.hypot(near.x - me.x, near.y - me.y)) near = t;
  if (near && Math.hypot(near.x - me.x, near.y - me.y) > 100) {
    const a = Math.atan2(near.y - me.y, near.x - me.x);
    c.save(); c.translate(sx + Math.cos(a) * 46, sy + Math.sin(a) * 46); c.rotate(a);
    c.fillStyle = '#ffd60a'; c.strokeStyle = '#22223b'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(14, 0); c.lineTo(-6, -11); c.lineTo(-1, 0); c.lineTo(-6, 11); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  drawMap(c);
  S.items.forEach((item, i) => {
    c.fillStyle = 'rgba(255,255,255,.9)'; roundRect(c, 10 + i * 66, 10, 62, 26, 13); c.fill();
    c.fillStyle = ITEM_COLORS[item]; circle(c, 23 + i * 66, 23, 7); c.fill(); c.strokeStyle = '#343a40'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#22223b'; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'left'; c.fillText(item, 33 + i * 66, 27, 36);
  });
  // what to do now, or what was just said
  let text = near ? `${near.task.name} · for ${near.task.who}` : '';
  if (me.mode === 'walk' && [...S.boats, ...S.bikes].some((v) => Math.hypot(v.x - me.x, v.y - me.y) <= 68)) text = 'Space or 🔔: hop on';
  if (S.sayTime > 0) text = S.said;
  if (text) {
    c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center';
    const lines = [''];
    for (const word of text.split(' ')) {
      const joined = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + word : word;
      if (c.measureText(joined).width > W - 60 && lines[lines.length - 1]) lines.push(word); else lines[lines.length - 1] = joined;
    }
    const top = H - 16 - lines.length * 20;
    c.fillStyle = 'rgba(255,250,235,.94)'; roundRect(c, 16, top - 6, W - 32, lines.length * 20 + 14, 12); c.fill();
    c.fillStyle = '#22223b'; lines.forEach((line, i) => c.fillText(line, W / 2, top + 16 + i * 20));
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
