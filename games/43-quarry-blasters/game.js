/* =========================================================
   43 · QUARRY BLASTERS: game.js
   Set blasting kegs in a stone quarry, open up the rubble and
   chase off the critters and the rival blaster, without
   standing in your own blast.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the quarry → kegs and blasts
             → finding a way → foes → rules and controls → drawing
             → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 480;
const INFO = { id: 'quarry-blasters', font: '"Arial Narrow", "Roboto Condensed", "Noto Sans", Arial, sans-serif' };

/* ---------------------------------------------------------
   Levels. Each quarry grows from its own seed.
     rubble: share of the free cells filled with crates · foes: how many of each kind
     pace: of the foes (you do 3.6 cells a second) · smart: chance to notice a keg in time · par: seconds
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Charge', text: 'Set a keg, then step around a corner. Two grubs live here.', seed: 5, rubble: 0.3, foes: { grub: 2 }, pace: 1.4, smart: 0.3, par: 75 },
  { name: 'Loose Rubble', text: 'Crates hide kegs, longer fuses of fire and quick boots.', seed: 12, rubble: 0.45, foes: { grub: 3 }, pace: 1.5, smart: 0.3, par: 150 },
  { name: 'Prowler', text: 'The prowler follows your tracks. Lead it past a keg.', seed: 21, rubble: 0.45, foes: { grub: 2, prowler: 1 }, pace: 1.8, smart: 0.45, par: 110 },
  { name: 'Twin Prowlers', text: 'Two of them. Do not let them corner you.', seed: 33, rubble: 0.5, foes: { grub: 1, prowler: 2 }, pace: 2, smart: 0.5, par: 120 },
  { name: 'Rival Claim', text: 'A rival blaster has kegs of their own.', seed: 44, rubble: 0.55, foes: { rival: 1, grub: 2 }, pace: 2.2, smart: 0.55, par: 130 },
  { name: 'Deep Cut', text: 'Thick rubble and hungry prowlers.', seed: 52, rubble: 0.75, foes: { prowler: 2, grub: 2 }, pace: 2.1, smart: 0.55, par: 170 },
  { name: 'Open Pit', text: 'Little cover here. Watch every fuse.', seed: 63, rubble: 0.15, foes: { rival: 1, prowler: 2 }, pace: 2.4, smart: 0.65, par: 130 },
  { name: 'Powder Feud', text: 'Two rivals. They do not like each other’s kegs either.', seed: 77, rubble: 0.55, foes: { rival: 2, grub: 1 }, pace: 2.5, smart: 0.7, par: 150 },
  { name: 'Night Shift', text: 'Everyone down here is quick on their feet.', seed: 85, rubble: 0.6, foes: { rival: 2, prowler: 2 }, pace: 2.7, smart: 0.75, par: 170 },
  { name: 'Mother Lode', text: 'The whole gang guards the richest seam.', seed: 99, rubble: 0.65, foes: { rival: 3, prowler: 2 }, pace: 2.6, smart: 0.7, par: 200 },
];
const EXTRA = null;
const starRules = (level) => ['Clear every foe out', 'Keep all three helmets', `Finish in ${formatTime(level.par)} or faster`];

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
   The quarry
   --------------------------------------------------------- */
const N = 13;                 // cells across and down
const CELL = 36;
const EDGE = (W - N * CELL) / 2;
const FUSE = 2.4;             // seconds until a keg goes off
const FLAME = 0.45;           // seconds a blast stays hot
const DIRS = { up: { x: 0, y: -1 }, left: { x: -1, y: 0 }, down: { x: 0, y: 1 }, right: { x: 1, y: 0 } };
const DIR_LIST = Object.values(DIRS);
// Where the foes start: far from you, who starts in the top left corner
const SPAWNS = [[11, 11], [11, 1], [1, 11], [7, 7], [11, 5], [5, 11]];
const ITEMS = {
  keg: { sign: '+1', color: '#e0a458', say: 'One more keg' },
  fire: { sign: '✦', color: '#ff6b35', say: 'Longer blast' },
  boot: { sign: '»', color: '#58c4dd', say: 'Quick boots' },
};
let S = null;

const key = (x, y) => y * N + x;
const at = (x, y) => (x >= 0 && y >= 0 && x < N && y < N ? S.grid[key(x, y)] : 'stone');
const kegAt = (x, y) => S.kegs.find((k) => k.x === x && k.y === y);
const canStand = (x, y) => at(x, y) === 'floor' && !kegAt(x, y);
const opposite = (a, b) => !!a && !!b && a.x === -b.x && a.y === -b.y;

function setupLevel(level) {
  S = {
    level, grid: [], hidden: new Map(), items: new Map(), kegs: [], flames: new Map(), foes: [], me: null,
    time: 0, score: 0, lives: 3, lost: 0, kegId: 0, ready: 0, safe: 0, goal: null, queued: null, tap: null,
  };
  const grow = makeRandom(level.seed);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const stone = x === 0 || y === 0 || x === N - 1 || y === N - 1 || (x % 2 === 0 && y % 2 === 0);
      S.grid.push(stone ? 'stone' : 'floor');
    }
  }
  const starts = [[1, 1]];
  for (const [kind, count] of Object.entries(level.foes)) {
    for (let i = 0; i < count; i++) {
      const [x, y] = SPAWNS[S.foes.length];
      starts.push([x, y]);
      S.foes.push({ kind, id: S.foes.length, x, y, home: { x, y }, dir: null, t: 0, range: 2, cool: 2, seen: new Map() });
    }
  }
  // Rubble, but never on or next to a starting place
  const crates = [];
  for (let y = 1; y < N - 1; y++) {
    for (let x = 1; x < N - 1; x++) {
      // (you get a little more room: enough to step around a corner from your first keg)
      if (at(x, y) !== 'floor' || starts.some(([sx, sy], i) => Math.abs(sx - x) + Math.abs(sy - y) <= (i ? 2 : 3))) continue;
      if (grow() < level.rubble) { S.grid[key(x, y)] = 'crate'; crates.push(key(x, y)); }
    }
  }
  // Some crates hide something useful
  const loot = ['keg', 'fire', 'keg', 'fire', 'boot', 'fire', 'keg', 'boot'];
  for (let i = 0; i < loot.length && crates.length; i++) S.hidden.set(crates.splice(Math.floor(grow() * crates.length), 1)[0], loot[i]);
  S.me = { x: 1, y: 1, dir: null, t: 0, face: DIRS.down, max: 1, range: 2, speed: 3.6 };
  S.ready = 1.2;
}

/** Walks an actor on. choose() is asked for a direction each time a cell is reached. */
function walk(a, distance, choose, arrive) {
  while (distance > 1e-9) {
    if (a.t === 0) {
      a.dir = choose(a);
      if (!a.dir || !canStand(a.x + a.dir.x, a.y + a.dir.y)) { a.dir = null; return; }
    }
    const step = Math.min(distance, 1 - a.t);
    a.t += step;
    distance -= step;
    if (a.t >= 1 - 1e-9) {
      a.x += a.dir.x;
      a.y += a.dir.y;
      a.t = 0;
      if (arrive) arrive(a);
    }
  }
}

function reverse(a) {
  if (a.t > 0) { a.x += a.dir.x; a.y += a.dir.y; a.t = 1 - a.t; }
  a.dir = { x: -a.dir.x, y: -a.dir.y };
}

const spot = (a) => ({ x: a.x + (a.dir ? a.dir.x * a.t : 0), y: a.y + (a.dir ? a.dir.y * a.t : 0) });
/** The cell an actor counts as standing in. */
const cellOf = (a) => (a.t > 0.5 && a.dir ? key(a.x + a.dir.x, a.y + a.dir.y) : key(a.x, a.y));

/* ---------------------------------------------------------
   Kegs and blasts
   --------------------------------------------------------- */
/** The cells a blast from (x, y) reaches: a cross, stopped by stone, and ending at the first crate. */
function blastCells(x, y, range) {
  const cells = [key(x, y)];
  for (const d of DIR_LIST) {
    for (let i = 1; i <= range; i++) {
      const what = at(x + d.x * i, y + d.y * i);
      if (what === 'stone') break;
      cells.push(key(x + d.x * i, y + d.y * i));
      if (what === 'crate') break;
    }
  }
  return cells;
}

function placeKeg(who) {
  const owner = who === S.me ? 'me' : who.id;
  const max = who === S.me ? who.max : 1;
  if (S.kegs.filter((k) => k.owner === owner).length >= max) return false;
  const c = cellOf(who);
  const x = c % N, y = Math.floor(c / N);
  if (kegAt(x, y)) return false;
  S.kegs.push({ id: ++S.kegId, x, y, fuse: FUSE, range: who.range, owner });
  sound.tone(150, 0.12, 'square', 0.12, 90);
  return true;
}

function explode(keg) {
  const i = S.kegs.indexOf(keg);
  if (i < 0) return;
  S.kegs.splice(i, 1);
  const cells = blastCells(keg.x, keg.y, keg.range);
  sound.noise(0.4, 0.45, 500);
  sound.tone(110, 0.3, 'sawtooth', 0.2, 40);
  for (const c of cells) {
    const x = c % N, y = Math.floor(c / N);
    S.flames.set(c, FLAME);
    burst(EDGE + (x + 0.5) * CELL, EDGE + (y + 0.5) * CELL, '#ffb000', 4, 90, 4);
    S.items.delete(c);                                  // a blast burns things lying in the open
    if (S.grid[c] === 'crate') {
      S.grid[c] = 'floor';
      S.score += 10;
      burst(EDGE + (x + 0.5) * CELL, EDGE + (y + 0.5) * CELL, '#b07a45', 10, 120, 5);
      if (S.hidden.has(c)) { S.items.set(c, S.hidden.get(c)); S.hidden.delete(c); }
    }
    const other = kegAt(x, y);
    if (other) explode(other);                          // one keg sets off the next
  }
}

/**
 * When will each cell burn? Returns for every cell the seconds until the
 * first blast (0 = burning now) and until it is cool again.
 */
function dangerMap(kegs = S.kegs) {
  const hit = new Array(N * N).fill(Infinity);
  const cool = new Array(N * N).fill(0);
  for (const [c, left] of S.flames) { hit[c] = 0; cool[c] = left; }
  const list = kegs.map((k) => ({ ...k, cells: blastCells(k.x, k.y, k.range) }));
  // A keg inside another blast goes off together with it
  for (let pass = 0; pass < list.length; pass++) {
    for (const a of list) for (const b of list) if (a.fuse < b.fuse && a.cells.includes(key(b.x, b.y))) b.fuse = a.fuse;
  }
  for (const k of list) {
    for (const c of k.cells) {
      hit[c] = Math.min(hit[c], k.fuse);
      cool[c] = Math.max(cool[c], k.fuse + FLAME);
    }
  }
  return { hit, cool };
}

/* ---------------------------------------------------------
   Finding a way (breadth-first search through safe cells)
   --------------------------------------------------------- */
/**
 * The shortest walk from the actor's cell to a cell where goal(cell) is true,
 * never being in a cell while it burns. Returns the list of steps, or null.
 */
function route(from, speed, danger, goal, kegs = S.kegs) {
  const step = 1 / speed;
  const start = key(from.x, from.y);
  const queue = [{ c: start, n: 0, path: [] }];
  const seen = new Set([start]);
  for (const p of queue) {
    if (goal(p.c)) return p.path;
    for (const d of DIR_LIST) {
      const x = p.c % N + d.x, y = Math.floor(p.c / N) + d.y, c = key(x, y);
      if (seen.has(c) || at(x, y) !== 'floor' || kegs.some((k) => k.x === x && k.y === y)) continue;
      const arrive = (p.n + 1) * step;
      if (danger.hit[c] < arrive + step * 1.3 && danger.cool[c] > arrive - step) continue;
      seen.add(c);
      queue.push({ c, n: p.n + 1, path: [...p.path, d] });
    }
  }
  return null;
}

const calm = (danger) => (c) => danger.hit[c] === Infinity;

/** Could this actor set a keg here and still get away? */
function canEscape(who, speed) {
  if (who.t !== 0 || kegAt(who.x, who.y)) return false;
  const kegs = [...S.kegs, { x: who.x, y: who.y, fuse: FUSE, range: who.range }];
  const danger = dangerMap(kegs);
  const way = route(who, speed, danger, calm(danger), kegs);
  return !!way && way.length / speed < FUSE - 0.5;
}

/* ---------------------------------------------------------
   Foes
     grub    – wanders about
     prowler – tracks you down
     rival   – tracks you and sets kegs, near you and next to crates
   --------------------------------------------------------- */
function foeTurn(f) {
  const speed = S.level.pace;
  // Each foe notices each keg, or doesn't
  for (const k of S.kegs) if (!f.seen.has(k.id)) f.seen.set(k.id, k.owner === f.id || random() < S.level.smart);
  const known = S.kegs.filter((k) => f.seen.get(k.id));
  const danger = dangerMap(known);
  const here = key(f.x, f.y);
  if (danger.hit[here] !== Infinity) {
    const way = route(f, speed, danger, calm(danger));
    return way && way[0] ? way[0] : null;
  }
  const meCell = cellOf(S.me);
  if (f.kind === 'rival' && f.cool <= 0) {
    const reach = blastCells(f.x, f.y, f.range);
    const crate = DIR_LIST.some((d) => at(f.x + d.x, f.y + d.y) === 'crate');
    if ((reach.includes(meCell) || (crate && random() < 0.5)) && canEscape(f, speed) && placeKeg(f)) {
      f.cool = 3;
      f.seen.set(S.kegId, true);
      return foeTurn(f);
    }
  }
  if (f.kind !== 'grub' && random() < 0.4 + S.level.smart / 2) {
    const way = route(f, speed, danger, (c) => c === meCell);
    if (way && way[0]) return way[0];
  }
  // Wander: keep going, turn now and then, and stay out of danger
  const ways = DIR_LIST.filter((d) => canStand(f.x + d.x, f.y + d.y) && danger.hit[key(f.x + d.x, f.y + d.y)] === Infinity);
  if (!ways.length) return null;
  if (f.dir && random() < 0.6) { const same = ways.find((d) => d === f.dir); if (same) return same; }
  return pick(ways);
}

/* ---------------------------------------------------------
   Rules
   --------------------------------------------------------- */
function updateGame(dt) {
  if (S.ready > 0) { S.ready -= dt; return; }
  S.time += dt;
  S.safe = Math.max(0, S.safe - dt);
  for (const [c, left] of S.flames) { if (left - dt <= 0) S.flames.delete(c); else S.flames.set(c, left - dt); }
  for (const k of S.kegs.slice()) {
    if (!S.kegs.includes(k)) continue;
    k.fuse -= dt;
    if (k.fuse <= 0) explode(k);
  }

  moveMe(dt);
  for (const f of S.foes) {
    f.cool -= dt;
    walk(f, S.level.pace * (f.kind === 'grub' ? 0.85 : 1) * dt, foeTurn);
  }

  // Blasts
  for (const f of S.foes.slice()) if (S.flames.has(cellOf(f))) knockOut(f);
  if (!S.foes.length) {
    S.score += S.lives * 200;
    endLevel({ stars: starsFor(S.lost, S.time, S.level.par), score: S.score, title: 'The quarry is yours!', reason: `All clear after ${formatTime(S.time)}` });
    return;
  }
  if (S.safe > 0) return;
  const me = spot(S.me);
  if (S.flames.has(cellOf(S.me)) || S.foes.some((f) => { const p = spot(f); return Math.hypot(p.x - me.x, p.y - me.y) < 0.6; })) hurt();
}

function moveMe(dt) {
  const me = S.me;
  const held = ['up', 'left', 'down', 'right'].filter((a) => keys[a]).map((a) => DIRS[a]);
  if (held.length || S.queued) S.goal = null;
  if (me.t > 0 && held.some((d) => opposite(d, me.dir)) && !held.includes(me.dir)) { reverse(me); me.face = me.dir; }
  walk(me, me.speed * dt, () => {
    const wish = [...held];
    if (S.queued) wish.push(S.queued);
    // Keys first. Prefer the newest turn that is open
    let d = wish.find((w) => w !== me.dir && canStand(me.x + w.x, me.y + w.y)) || wish.find((w) => canStand(me.x + w.x, me.y + w.y)) || null;
    if (wish.length && !d) me.face = wish[0];
    if (!wish.length && S.goal !== null) {
      const way = route(me, me.speed, dangerMap([]), (c) => c === S.goal);
      d = way && way[0] ? way[0] : null;
      if (!d) S.goal = null;
    }
    S.queued = null;
    if (d) me.face = d;
    return d;
  }, gather);
}

function gather() {
  const k = key(S.me.x, S.me.y);
  const item = S.items.get(k);
  if (!item) return;
  S.items.delete(k);
  if (item === 'keg') S.me.max = Math.min(5, S.me.max + 1);
  if (item === 'fire') S.me.range = Math.min(5, S.me.range + 1);
  if (item === 'boot') S.me.speed = Math.min(5, S.me.speed + 0.6);
  S.score += 50;
  floatText(ITEMS[item].say, EDGE + (S.me.x + 0.5) * CELL, EDGE + S.me.y * CELL, ITEMS[item].color);
  sound.tone(520, 0.2, 'sine', 0.2, 1040);
}

function knockOut(f) {
  S.foes.splice(S.foes.indexOf(f), 1);
  const points = { grub: 100, prowler: 200, rival: 400 }[f.kind];
  S.score += points;
  const p = spot(f);
  floatText('+' + points, EDGE + (p.x + 0.5) * CELL, EDGE + p.y * CELL, '#fff3b0');
  burst(EDGE + (p.x + 0.5) * CELL, EDGE + (p.y + 0.5) * CELL, '#ffffff', 16, 150, 4);
  sound.tone(600, 0.25, 'square', 0.12, 150);
}

function hurt() {
  S.lives--;
  S.lost++;
  sound.tone(420, 0.5, 'triangle', 0.25, 80);
  if (S.lives <= 0) { endLevel({ stars: 0, score: S.score, title: 'Out of helmets', reason: `${S.foes.length} of the gang are still down there` }); return; }
  // Back to the corner, with the quarry settled and a moment of safety
  Object.assign(S.me, { x: 1, y: 1, dir: null, t: 0 });
  S.kegs = [];
  S.flames.clear();
  S.goal = null;
  for (const f of S.foes) if (f.x + f.y < 9) Object.assign(f, { x: f.home.x, y: f.home.y, dir: null, t: 0 });
  S.safe = 2;
  S.ready = 1;
}

const starsFor = (lost, time, par) => 1 + (lost === 0 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  if (action === 'fire') { if (S.ready <= 0) placeKeg(S.me); }
  else if (DIRS[action]) S.queued = DIRS[action];
}

/** Click or tap a cell to walk there; click or tap yourself to set a keg. A swipe takes one step. */
function onPointer(type, x, y) {
  if (type === 'down') { S.tap = { x, y }; return; }
  if (type !== 'up' || !S.tap) return;
  const dx = x - S.tap.x, dy = y - S.tap.y;
  S.tap = null;
  if (Math.hypot(dx, dy) > 24) {
    S.queued = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS.right : DIRS.left) : (dy > 0 ? DIRS.down : DIRS.up);
    return;
  }
  const cx = Math.floor((x - EDGE) / CELL), cy = Math.floor((y - EDGE) / CELL);
  const p = spot(S.me);
  if (cx === Math.round(p.x) && cy === Math.round(p.y)) { S.goal = null; onPress('fire'); }
  else if (canStand(cx, cy)) S.goal = key(cx, cy);
}

const hudValues = () => [['Foes', S.foes.length], ['Time', formatTime(S.time)], ['Score', S.score], ['Helmets', S.lives]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawCell(c, x, y) {
  const px = EDGE + x * CELL, py = EDGE + y * CELL;
  const what = at(x, y);
  c.fillStyle = (x + y) % 2 ? '#c9a46c' : '#c19a62';
  c.fillRect(px, py, CELL, CELL);
  if ((x * 13 + y * 7) % 5 === 0) { c.fillStyle = '#a98453'; circle(c, px + 10, py + 24, 2); c.fill(); circle(c, px + 26, py + 9, 1.5); c.fill(); }
  if (what === 'stone') {
    c.fillStyle = '#4f5866'; c.fillRect(px, py, CELL, CELL);
    c.fillStyle = '#7d8899'; c.beginPath(); c.moveTo(px + 3, py + 8); c.lineTo(px + 12, py + 2); c.lineTo(px + 31, py + 4); c.lineTo(px + 33, py + 24); c.lineTo(px + 22, py + 31); c.lineTo(px + 4, py + 28); c.fill();
    c.fillStyle = '#97a2b3'; c.beginPath(); c.moveTo(px + 3, py + 8); c.lineTo(px + 12, py + 2); c.lineTo(px + 31, py + 4); c.lineTo(px + 18, py + 13); c.fill();
  } else if (what === 'crate') {
    c.fillStyle = '#8a5a2b'; c.fillRect(px + 2, py + 2, CELL - 4, CELL - 4);
    c.strokeStyle = '#5c3a18'; c.lineWidth = 3;
    c.strokeRect(px + 4, py + 4, CELL - 8, CELL - 8);
    c.beginPath(); c.moveTo(px + 5, py + 5); c.lineTo(px + CELL - 5, py + CELL - 5); c.stroke();
  }
}

function drawKeg(c, k, time) {
  const px = EDGE + (k.x + 0.5) * CELL, py = EDGE + (k.y + 0.5) * CELL;
  const s = reduceMotion ? 1 : 1 + Math.sin(time * (k.fuse < 1 ? 20 : 8)) * 0.06;
  c.fillStyle = k.fuse < 0.7 && Math.floor(k.fuse * 8) % 2 ? '#ff5a36' : '#b5332b';
  roundRect(c, px - 12 * s, py - 13 * s, 24 * s, 27 * s, 8); c.fill();
  c.fillStyle = '#2b2b2b'; c.fillRect(px - 12 * s, py - 6, 24 * s, 3); c.fillRect(px - 12 * s, py + 6, 24 * s, 3);
  c.fillStyle = '#ffe066'; circle(c, px + 5, py - 15, 2.5 + (k.fuse % 0.3) * 6); c.fill();
}

function drawMiner(c, x, y, shirt, hat, face, angry) {
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, y + 14, 11, 4, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = shirt; roundRect(c, x - 10, y - 1, 20, 16, 6); c.fill();
  c.fillStyle = '#f0c49a'; circle(c, x, y - 5, 9); c.fill();
  c.fillStyle = hat; c.beginPath(); c.arc(x, y - 7, 11, Math.PI, 0); c.fill(); c.fillRect(x - 13, y - 8, 26, 3);
  c.fillStyle = '#fff7c2'; circle(c, x, y - 13, 3); c.fill();
  c.fillStyle = '#222';
  for (const s of [-3.5, 3.5]) { circle(c, x + s + face.x * 2, y - 3 + face.y * 1.5, 1.6); c.fill(); }
  if (angry) { c.strokeStyle = '#222'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 6, y - 7); c.lineTo(x - 1, y - 5); c.moveTo(x + 6, y - 7); c.lineTo(x + 1, y - 5); c.stroke(); }
}

function drawFoe(c, f, time) {
  const p = spot(f);
  const x = EDGE + (p.x + 0.5) * CELL, y = EDGE + (p.y + 0.5) * CELL;
  const bob = reduceMotion ? 0 : Math.sin(time * 8 + f.id) * 1.5;
  if (f.kind === 'rival') { drawMiner(c, x, y + bob / 2, '#6c3fa0', '#2f2f3a', f.dir || DIRS.down, true); return; }
  if (f.kind === 'grub') {
    c.fillStyle = '#6fae3b';
    for (const [dx, r] of [[-8, 7], [0, 9], [8, 8]]) { circle(c, x + dx, y + 3 + (dx ? bob : -bob), r); c.fill(); }
    c.fillStyle = '#fff'; circle(c, x + 6, y - 1, 3); c.fill(); circle(c, x + 12, y - 1, 3); c.fill();
    c.fillStyle = '#111'; circle(c, x + 7, y - 1, 1.4); c.fill(); circle(c, x + 12.5, y - 1, 1.4); c.fill();
  } else {
    c.fillStyle = '#2e6f8e';
    c.beginPath(); c.moveTo(x - 14, y + 13); c.lineTo(x - 11, y - 12 + bob); c.lineTo(x - 4, y - 5); c.lineTo(x + 4, y - 5); c.lineTo(x + 11, y - 12 + bob); c.lineTo(x + 14, y + 13); c.closePath(); c.fill();
    c.fillStyle = '#ffdf3b'; circle(c, x - 5, y + 2, 3); c.fill(); circle(c, x + 5, y + 2, 3); c.fill();
    c.fillStyle = '#111'; c.fillRect(x - 6, y, 2, 4); c.fillRect(x + 4, y, 2, 4);
  }
}

function drawGame(c, time) {
  c.fillStyle = '#2e343d';
  c.fillRect(0, 0, W, H);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) drawCell(c, x, y);
  for (const [k, kind] of S.items) {
    const px = EDGE + (k % N + 0.5) * CELL, py = EDGE + (Math.floor(k / N) + 0.5) * CELL;
    c.fillStyle = '#fff6dd'; circle(c, px, py, 14); c.fill();
    c.fillStyle = ITEMS[kind].color; circle(c, px, py, 11.5); c.fill();
    c.fillStyle = '#1d1d1d'; c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center'; c.fillText(ITEMS[kind].sign, px, py + 5);
  }
  S.kegs.forEach((k) => drawKeg(c, k, time));
  S.foes.forEach((f) => drawFoe(c, f, time));
  const p = spot(S.me);
  c.globalAlpha = S.safe > 0 && Math.floor(S.safe * 8) % 2 ? 0.4 : 1;
  drawMiner(c, EDGE + (p.x + 0.5) * CELL, EDGE + (p.y + 0.5) * CELL, '#1f77c9', '#ffc514', S.me.face, false);
  c.globalAlpha = 1;
  for (const [k, left] of S.flames) {
    const px = EDGE + (k % N) * CELL, py = EDGE + Math.floor(k / N) * CELL;
    c.globalAlpha = clamp(left / FLAME + 0.2, 0, 1);
    c.fillStyle = '#ff7b00'; roundRect(c, px + 1, py + 1, CELL - 2, CELL - 2, 10); c.fill();
    c.fillStyle = '#ffe066'; roundRect(c, px + 8, py + 8, CELL - 16, CELL - 16, 8); c.fill();
  }
  c.globalAlpha = 1;
  if (S.goal !== null) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(EDGE + (S.goal % N) * CELL + 4, EDGE + Math.floor(S.goal / N) * CELL + 4, CELL - 8, CELL - 8); }
  if (S.ready > 0 && game.state === 'playing') {
    c.fillStyle = 'rgba(24,26,32,.88)'; roundRect(c, W / 2 - 150, H / 2 - 20, 300, 40, 8); c.fill();
    c.fillStyle = '#ffd23f'; c.font = 'bold 19px ' + INFO.font; c.textAlign = 'center'; c.fillText('Fire in the hole! Get ready…', W / 2, H / 2 + 7);
  }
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
