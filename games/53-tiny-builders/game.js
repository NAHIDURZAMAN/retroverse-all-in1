/* =========================================================
   53 · TINY BUILDERS: game.js
   Drive four friendly machines and build a village one
   block at a time. Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → rules (pure functions)
             → solver (for hints) → playing → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 720;
const INFO = { id: 'tiny-builders', font: '"Trebuchet MS", Verdana, sans-serif' };
const N = 8;          // the yard is N × N squares

/* ---------------------------------------------------------
   Levels. Map letters:
   .  ground    #  tree        ~  water      r  rubble
   1 2 3  building sites       S W B R  piles of stone, wood, bricks, roofs
   T truck    D digger    Z dozer    C crane
   plan: the steps in order, 'site:job' where job is dig or a pile letter
   par: moves for three stars
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Delivery', build: 'a little wall', text: 'Drive the truck to the stones, load one, then take it to the glowing square.', plan: ['1:S', '1:S'], par: 15,
    map: ['########', '#......#', '#.S....#', '#......#', '#....1.#', '#.T....#', '#......#', '########'] },
  { name: 'Dog House', build: 'a dog house', text: 'Follow the plan in order: wood first, then the roof.', plan: ['1:W', '1:W', '1:R'], par: 31,
    map: ['########', '#W...#R#', '#....#.#', '#..#...#', '#..#.1.#', '#..#...#', '#T.....#', '########'] },
  { name: 'Dig First', build: 'a garden shed', text: 'Meet Daisy the digger. Tap her or press Tab, dig the ground, then let the truck deliver.', plan: ['1:dig', '1:S', '1:W', '1:R'], par: 27,
    map: ['########', '#S....W#', '#......#', '#..##..#', '#D...1.#', '#......#', '#T....R#', '########'] },
  { name: 'Rubble Road', build: 'a bus stop', text: 'Rocco the dozer pushes rubble away just by driving into it.', plan: ['1:S', '1:B', '1:R'], par: 29,
    map: ['########', '#S.r...#', '#..r.1.#', '#..r...#', '#..rr.r#', '#T.r..B#', '#Z.r.R.#', '########'] },
  { name: 'Across the Stream', build: 'a lighthouse', text: 'Trucks cannot cross water, but Coco the crane can reach two squares, right over it.', plan: ['1:dig', '1:S', '1:B', '1:R'], par: 19,
    map: ['########', '#S..~..#', '#...~..#', '#...~D.#', '#..C~1.#', '#B..~..#', '#R..~..#', '########'] },
  { name: 'Twin Cottages', build: 'two cottages', text: 'Two sites! The glowing square shows which one comes next.', plan: ['1:dig', '2:dig', '1:B', '2:B', '1:R', '2:R'], par: 57,
    map: ['########', '#B....R#', '#..##..#', '#.1..2.#', '#..##..#', '#D....T#', '#......#', '########'] },
  { name: 'Stony Yard', build: 'a windmill', text: 'Clear a way through first, then build. Every machine has a job.', plan: ['1:dig', '1:S', '1:B', '1:W', '1:R'], par: 55,
    map: ['########', '#S.r.W.#', '#..r.r.#', '#.rr.1r#', '#D.r...#', '#T.r..r#', '#Z...BR#', '########'] },
  { name: 'Island Tower', build: 'an island tower', text: 'The site sits on an island. Only the crane can reach it.', plan: ['1:S', '1:S', '1:B', '1:R'], par: 24,
    map: ['########', '#S.....#', '#..~~~.#', '#..~1~.#', '#..~.~.#', '#B.....#', '#C....R#', '########'] },
  { name: 'Bridge Town', build: 'a clock hall', text: 'Two banks and one gap. Choose which machine works on which side.', plan: ['1:dig', '2:dig', '1:S', '2:W', '1:R', '2:R'], par: 37,
    map: ['########', '#S..~.W#', '#.1.~..#', '#...~2.#', '#D.Zr..#', '#...~..#', '#C.R~.T#', '########'] },
  { name: 'Grand Castle', build: 'a castle', text: 'Three towers for the castle. Plan your drives and use all your friends.', plan: ['1:dig', '2:S', '3:S', '1:S', '2:B', '3:B', '1:R'], par: 76,
    map: ['########', '#S..r.B#', '#...r..#', '#.2.1.3#', '#..rrr.#', '#D....Z#', '#T..R..#', '########'] },
];
const EXTRA = null;
const starRules = (l) => ['Finish the building', `Use no more than ${Math.ceil(l.par * 1.5)} moves`, `Use no more than ${l.par} moves, without a hint`];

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
   Rules. A state is small and never changed in place:
   { at: [square of each machine], load: [material or ''], rubble: [squares], step }
   --------------------------------------------------------- */
const KINDS = {
  T: { name: 'Toby', job: 'truck', color: '#f2b705', reach: 1, carries: true },
  D: { name: 'Daisy', job: 'digger', color: '#ee7b30', reach: 1 },
  Z: { name: 'Rocco', job: 'dozer', color: '#c0504d', reach: 1 },
  C: { name: 'Coco', job: 'crane', color: '#3d8fd1', reach: 2, carries: true },
};
const MATERIALS = { S: ['stone', '#9aa5b1'], W: ['wood', '#b7793e'], B: ['bricks', '#c4503c'], R: ['roof', '#7a4fb5'] };
const DIRS = { up: -N, down: N, left: -1, right: 1 };

function parseLevel(level) {
  const cells = level.map.join('').split('');
  const yard = { kinds: [], sites: {}, piles: {}, ground: cells, plan: level.plan.map((p) => ({ site: p[0], job: p.slice(2) })) };
  const state = { at: [], load: [], rubble: [], step: 0 };
  cells.forEach((ch, i) => {
    if (KINDS[ch]) { yard.kinds.push(ch); state.at.push(i); state.load.push(''); cells[i] = '.'; }
    else if (ch === 'r') { state.rubble.push(i); cells[i] = '.'; }
    else if (ch >= '1' && ch <= '3') yard.sites[ch] = i;
    else if (MATERIALS[ch]) yard.piles[i] = ch;
  });
  return { yard, state };
}

/** Can this machine drive onto a square? Only the dozer may enter rubble. */
function canDrive(yard, state, m, to) {
  if (yard.ground[to] !== '.') return false;
  if (state.at.includes(to)) return false;
  return yard.kinds[m] === 'Z' || !state.rubble.includes(to);
}

/** One square in a direction, or null if the way is blocked. The border is all trees. */
function drive(yard, state, m, dir) {
  const to = state.at[m] + DIRS[dir];
  if (!canDrive(yard, state, m, to)) return null;
  const at = state.at.slice();
  at[m] = to;
  const rubble = state.rubble.includes(to) ? state.rubble.filter((r) => r !== to) : state.rubble;
  return { at, load: state.load, rubble, step: state.step };
}

/** Is a square within a machine's reach (straight up, down, left or right)? */
function inReach(yard, from, to, reach) {
  const fx = from % N, fy = Math.floor(from / N), tx = to % N, ty = Math.floor(to / N);
  const d = Math.abs(fx - tx) + Math.abs(fy - ty);
  return (fx === tx || fy === ty) && d >= 1 && d <= reach;
}

/**
 * The action button. Works on the current step's site first, then on a pile
 * (target may name one square). Returns { state, kind, square } or null.
 */
function work(yard, state, m, target = -1) {
  const info = KINDS[yard.kinds[m]];
  const step = yard.plan[state.step];
  if (!step) return null;
  const site = yard.sites[step.site];
  const near = (sq) => inReach(yard, state.at[m], sq, info.reach) && (target < 0 || target === sq);
  if (near(site)) {
    if (step.job === 'dig' && yard.kinds[m] === 'D') return { state: { ...state, step: state.step + 1 }, kind: 'dig', square: site };
    if (info.carries && state.load[m] === step.job) {
      const load = state.load.slice();
      load[m] = '';
      return { state: { ...state, load, step: state.step + 1 }, kind: 'build', square: site };
    }
  }
  if (!info.carries) return null;
  // Load from a pile (the one the plan needs if two are near), or put a load back
  const piles = Object.keys(yard.piles).map(Number).filter(near);
  if (!piles.length) return null;
  const square = piles.find((p) => yard.piles[p] === step.job) ?? piles[0];
  const load = state.load.slice();
  load[m] = load[m] === yard.piles[square] ? '' : yard.piles[square];
  return { state: { ...state, load }, kind: load[m] ? 'load' : 'unload', square };
}

/* ---------------------------------------------------------
   Solver: a breadth-first search for a short way to finish the
   next step of the plan. Moves look like { m: machine, dir }
   or { m: machine, dir: 'work' }. It first tries one machine on
   its own, then teams of two, then everybody: far less to check.
   --------------------------------------------------------- */
function searchTeam(yard, start, team, limit) {
  const key = (s) => s.at.join() + '|' + s.load.join() + '|' + s.rubble.join();
  const seen = new Set([key(start)]);
  const queue = [{ state: start, parent: null, move: null }];
  for (let head = 0; head < queue.length && seen.size < limit; head++) {
    const node = queue[head];
    for (const m of team) {
      for (const dir of ['up', 'down', 'left', 'right', 'work']) {
        let next;
        if (dir === 'work') { const w = work(yard, node.state, m); next = w && w.state; }
        else next = drive(yard, node.state, m, dir);
        if (!next) continue;
        const child = { state: next, parent: node, move: { m, dir } };
        if (next.step > start.step) {
          const moves = [];
          for (let n = child; n.move; n = n.parent) moves.unshift(n.move);
          return moves;
        }
        const k = key(next);
        if (!seen.has(k)) { seen.add(k); queue.push(child); }
      }
    }
  }
  return null;
}

function solveStep(yard, state, limit = 200000) {
  const all = yard.kinds.map((_, i) => i);
  const pairs = all.flatMap((a) => all.filter((b) => b > a).map((b) => [a, b]));
  for (const teams of [all.map((m) => [m]), pairs, [all]]) {
    let best = null;
    for (const team of teams) {
      const moves = searchTeam(yard, state, team, limit);
      if (moves && (!best || moves.length < best.length)) best = moves;
    }
    if (best) return best;
  }
  return null;
}

/** Shortest drive for one machine to any square that passes the test: a list of directions, or null. */
function route(yard, state, m, done) {
  const queue = [{ state, path: [] }];
  const seen = new Set([state.at[m]]);
  for (let head = 0; head < queue.length; head++) {
    const { state: s, path } = queue[head];
    if (done(s.at[m])) return path;
    for (const dir in DIRS) {
      const next = drive(yard, s, m, dir);
      if (next && !seen.has(next.at[m])) { seen.add(next.at[m]); queue.push({ state: next, path: [...path, dir] }); }
    }
  }
  return null;
}

/* ---------------------------------------------------------
   Playing. S holds everything about the job being done.
   --------------------------------------------------------- */
let S = null;
const HOP = 0.13;       // seconds between squares while driving to a tapped spot

function setupLevel(level) {
  const { yard, state } = parseLevel(level);
  S = {
    level, yard, state, sel: 0, moves: 0, hints: 0, history: [], queue: [], timer: 0, target: -1,
    hint: null, wait: 0, message: `Build ${level.build}!`, shown: state.at.map((sq) => [sq % N, Math.floor(sq / N)]),
  };
}

function apply(next) {
  S.history.push({ state: S.state, sel: S.sel });
  S.state = next;
  S.moves++;
  S.hint = null;
}

function move(dir) {
  if (S.wait > 0) return false;
  const next = drive(S.yard, S.state, S.sel, dir);
  if (!next) { sound.tone(160, 0.08, 'square', 0.08); return false; }
  const cleared = next.rubble.length < S.state.rubble.length;
  apply(next);
  if (cleared) {
    const [x, y] = center(next.at[S.sel]);
    burst(x, y, '#8d7b68', 14);
    sound.noise(0.25, 0.35, 600);
  } else sound.tone(220, 0.05, 'triangle', 0.12, 260);
  return true;
}

function act(target = -1) {
  if (S.wait > 0) return false;
  const done = work(S.yard, S.state, S.sel, target);
  if (!done) {
    S.message = whyNot();
    sound.tone(160, 0.1, 'square', 0.08);
    return false;
  }
  apply(done.state);
  const [x, y] = center(done.square);
  if (done.kind === 'build' || done.kind === 'dig') {
    burst(x, y, done.kind === 'dig' ? '#a0774a' : '#ffe066', 22, 170, 5);
    floatText(done.kind === 'dig' ? 'Dug!' : 'Clunk!', x, y - 30, '#3b2f2f');
    sound.tone(523, 0.12, 'triangle', 0.2);
    sound.tone(784, 0.18, 'triangle', 0.2, 0, 0.1);
    S.message = S.state.step < S.yard.plan.length ? 'Great! On to the next step' : `You built ${S.level.build}!`;
    if (S.state.step === S.yard.plan.length) { S.wait = 1; S.queue = []; }
  } else {
    sound.tone(done.kind === 'load' ? 440 : 330, 0.12, 'triangle', 0.18);
    S.message = done.kind === 'load' ? `Loaded ${MATERIALS[S.state.load[S.sel]][0]}` : 'Put it back';
  }
  return true;
}

function whyNot() {
  const info = KINDS[S.yard.kinds[S.sel]];
  const step = S.yard.plan[S.state.step];
  if (step.job === 'dig') return info.job === 'digger' ? 'Drive next to the glowing square' : 'Daisy the digger digs here';
  if (!info.carries) return `${info.name} cannot carry. Try Toby or Coco`;
  return `Get next to the ${MATERIALS[step.job][0]} pile or the glowing square`;
}

function select(m) {
  if (S.wait > 0 || m === S.sel) return;
  S.sel = m;
  S.queue = [];
  const info = KINDS[S.yard.kinds[m]];
  S.message = `${info.name} the ${info.job} is ready`;
  sound.tone(600 + m * 90, 0.09, 'triangle', 0.15);
}

function undo() {
  const last = S.history.pop();
  if (!last || S.wait > 0) return;
  S.state = last.state;
  S.sel = last.sel;
  S.moves--;
  S.queue = [];
  S.hint = null;
  S.message = 'Undone';
  sound.tone(300, 0.08, 'sine', 0.15, 220);
}

function showHint() {
  if (S.wait > 0) return;
  S.queue = [];
  const moves = solveStep(S.yard, S.state);
  if (!moves) { S.message = 'Too tricky to guess. Try Undo or Restart'; return; }
  S.hints++;
  S.hint = moves[0];
  const info = KINDS[S.yard.kinds[S.hint.m]];
  S.message = S.hint.dir === 'work' ? `Hint: ${info.name}, do your job (Space)` : `Hint: drive ${info.name} ${S.hint.dir}`;
}

/** A tap on a square: pick a machine, work on a pile or site, or drive there. */
function tapSquare(sq) {
  const who = S.state.at.indexOf(sq);
  if (who >= 0) { if (who === S.sel) act(); else select(who); return; }
  const reach = KINDS[S.yard.kinds[S.sel]].reach;
  const isThing = S.yard.piles[sq] || Object.values(S.yard.sites).includes(sq);
  if (isThing) {
    const path = route(S.yard, S.state, S.sel, (at) => inReach(S.yard, at, sq, reach));
    if (!path) { S.message = 'That machine cannot get there'; return; }
    S.queue = path;
    S.target = sq;
  } else {
    const path = route(S.yard, S.state, S.sel, (at) => at === sq);
    if (!path) { S.message = 'That machine cannot get there'; return; }
    S.queue = path;
    S.target = -1;
  }
  S.timer = 0;
  if (!S.queue.length && S.target >= 0) { act(S.target); S.target = -1; }
}

function updateGame(dt) {
  if (S.queue.length || S.target >= 0) {
    S.timer -= dt;
    if (S.timer <= 0) {
      S.timer = HOP;
      if (S.queue.length) { if (!move(S.queue.shift())) { S.queue = []; S.target = -1; } }
      else { act(S.target); S.target = -1; }
    }
  }
  const ease = reduceMotion ? 1 : Math.min(1, dt * 16);
  S.state.at.forEach((sq, i) => {
    S.shown[i][0] += (sq % N - S.shown[i][0]) * ease;
    S.shown[i][1] += (Math.floor(sq / N) - S.shown[i][1]) * ease;
  });
  if (S.wait > 0 && (S.wait -= dt) <= 0) finishGame();
}

function starsFor(moves, level, hints) {
  if (moves <= level.par && hints === 0) return 3;
  return moves <= Math.ceil(level.par * 1.5) ? 2 : 1;
}

function finishGame() {
  S.wait = 0;
  endLevel({
    stars: starsFor(S.moves, S.level, S.hints), score: Math.max(100, 1000 + (S.level.par - S.moves) * 20 - S.hints * 30),
    title: 'Well built!', reason: `You built ${S.level.build} in ${S.moves} moves.`,
  });
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  if (key === 'u' || key === 'z' || key === 'Backspace') { undo(); return true; }
  if (key === 'Tab' || key === 'q') { select((S.sel + 1) % S.yard.kinds.length); return true; }
  const n = Number(key);
  if (key.length === 1 && n >= 1 && n <= S.yard.kinds.length) { select(n - 1); return true; }
  return false;
}

function onPress(action) {
  S.queue = [];
  S.target = -1;
  if (action === 'fire') act();
  else move(action);
}

const CELL = 70;
const BOARD = { x: (W - CELL * N) / 2, y: 72 };
const center = (sq) => [BOARD.x + (sq % N + 0.5) * CELL, BOARD.y + (Math.floor(sq / N) + 0.5) * CELL];
const BUTTONS = [
  { text: '⇄ Switch', x: 20, run: () => select((S.sel + 1) % S.yard.kinds.length) },
  { text: '↶ Undo', x: 175, run: undo },
  { text: '💡 Hint', x: 330, run: showHint },
  { text: '✋ Work', x: 485, run: () => act() },
].map((b) => ({ ...b, y: 662, w: 135, h: 52 }));

function onPointer(type, x, y) {
  if (type !== 'down' || S.wait > 0) return;
  const button = BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (button) { S.queue = []; S.target = -1; button.run(); return; }
  const col = Math.floor((x - BOARD.x) / CELL);
  const row = Math.floor((y - BOARD.y) / CELL);
  if (col >= 0 && col < N && row >= 0 && row < N) tapSquare(row * N + col);
}

const hudValues = () => [['Moves', S.moves], ['Best', '≤' + S.level.par], ['Step', `${Math.min(S.state.step + 1, S.yard.plan.length)}/${S.yard.plan.length}`]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawMaterial(c, kind, x, y, s) {
  c.fillStyle = MATERIALS[kind][1];
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1.5;
  const box = (bx, by, bw, bh) => { roundRect(c, x + bx * s, y + by * s, bw * s, bh * s, 4 * s); c.fill(); c.stroke(); };
  if (kind === 'S') { [[-13, 9, 14], [13, 9, 13], [0, -10, 15]].forEach(([dx, dy, r]) => { circle(c, x + dx * s, y + dy * s, r * s); c.fill(); c.stroke(); }); }
  else if (kind === 'W') { [-17, -5, 7].forEach((dy) => box(-24, dy, 48, 11)); }
  else if (kind === 'B') { box(-24, 3, 23, 14); box(1, 3, 23, 14); box(-12, -13, 23, 14); }
  else { c.beginPath(); c.moveTo(x - 27 * s, y + 14 * s); c.lineTo(x, y - 19 * s); c.lineTo(x + 27 * s, y + 14 * s); c.closePath(); c.fill(); c.stroke(); }
}

/** A building grows by one floor for every finished step on its square. */
function drawSite(c, id, sq) {
  const [x, y] = center(sq);
  const done = S.yard.plan.slice(0, S.state.step).filter((p) => p.site === id);
  c.setLineDash([7, 5]); c.strokeStyle = '#fff'; c.lineWidth = 3;
  roundRect(c, x - 31, y - 31, 62, 62, 8); c.stroke();
  c.setLineDash([]);
  let top = y + 28;
  const floors = done.filter((p) => p.job !== 'dig' && p.job !== 'R').length;
  const h = Math.min(20, 40 / Math.max(1, floors));
  for (const p of done) {
    if (p.job === 'dig') { c.fillStyle = '#7a5530'; roundRect(c, x - 28, y + 8, 56, 22, 8); c.fill(); continue; }
    c.fillStyle = MATERIALS[p.job][1];
    if (p.job === 'R') {
      c.beginPath(); c.moveTo(x - 33, top); c.lineTo(x, top - 24); c.lineTo(x + 33, top); c.closePath(); c.fill();
      c.fillStyle = '#e63946'; c.fillRect(x - 1, top - 36, 2.5, 13); c.fillRect(x + 1, top - 36, 12, 8);
      continue;
    }
    roundRect(c, x - 24, top - h, 48, h - 1, 3); c.fill();
    c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(x - 14, top - h + 4, 8, h - 9); c.fillRect(x + 6, top - h + 4, 8, h - 9);
    top -= h;
  }
  c.fillStyle = '#3b2f2f'; c.font = 'bold 13px ' + INFO.font; c.textAlign = 'left'; c.fillText(id, x - 27, y - 16);
}

/** A machine seen from above, with a face. */
function drawMachine(c, i, time) {
  const kind = S.yard.kinds[i];
  const info = KINDS[kind];
  const x = BOARD.x + (S.shown[i][0] + 0.5) * CELL;
  const y = BOARD.y + (S.shown[i][1] + 0.5) * CELL;
  if (i === S.sel) {
    c.strokeStyle = '#fff'; c.lineWidth = 5;
    circle(c, x, y, 34 + (reduceMotion ? 0 : Math.sin(time * 5) * 1.5)); c.stroke();
  }
  c.fillStyle = '#33302e';
  roundRect(c, x - 30, y + 8, 60, 20, 10); c.fill();
  c.fillStyle = info.color;
  roundRect(c, x - 25, y - 14, 50, 32, 10); c.fill();
  if (kind === 'D') { c.strokeStyle = info.color; c.lineWidth = 7; c.beginPath(); c.moveTo(x + 12, y - 12); c.lineTo(x + 26, y - 28); c.lineTo(x + 30, y - 10); c.stroke(); }
  if (kind === 'C') { c.strokeStyle = '#1d5f93'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 14, y - 12); c.lineTo(x - 14, y - 30); c.lineTo(x + 24, y - 30); c.lineTo(x + 24, y - 20); c.stroke(); }
  if (kind === 'Z') { c.fillStyle = '#d9d9d9'; roundRect(c, x - 31, y + 4, 62, 10, 4); c.fill(); }
  c.fillStyle = '#fff'; circle(c, x - 9, y - 3, 7); c.fill(); circle(c, x + 9, y - 3, 7); c.fill();
  c.fillStyle = '#222'; circle(c, x - 8, y - 2, 3.5); c.fill(); circle(c, x + 10, y - 2, 3.5); c.fill();
  c.fillStyle = '#222'; c.font = 'bold 12px ' + INFO.font; c.textAlign = 'center';
  c.fillStyle = '#fff'; c.fillText(info.name, x, y + 23);
  if (S.state.load[i]) drawMaterial(c, S.state.load[i], x, y - 24, 0.6);
}

function drawGame(c, time) {
  const { yard, state } = S;
  c.fillStyle = '#8fd3f4'; c.fillRect(0, 0, W, H);

  // The plan along the top
  c.fillStyle = '#fdf6e3'; roundRect(c, 20, 8, W - 40, 60, 14); c.fill();
  const size = Math.min(80, (W - 60) / yard.plan.length);
  yard.plan.forEach((p, i) => {
    const x = W / 2 - yard.plan.length * size / 2 + i * size + size / 2;
    if (i === state.step) { c.fillStyle = '#ffe066'; roundRect(c, x - size / 2 + 3, 12, size - 6, 52, 10); c.fill(); }
    c.globalAlpha = i < state.step ? 0.35 : 1;
    if (p.job === 'dig') { c.fillStyle = '#7a5530'; c.beginPath(); c.arc(x, 45, 18, Math.PI, 0); c.fill(); }
    else drawMaterial(c, p.job, x, 36, 0.62);
    c.fillStyle = '#3b2f2f'; c.textAlign = 'center'; c.font = 'bold 12px ' + INFO.font;
    c.fillText(i < state.step ? '✓' : (p.job === 'dig' ? 'dig ' : '') + '→' + p.site, x, 61);
    c.globalAlpha = 1;
  });

  // The yard
  for (let sq = 0; sq < N * N; sq++) {
    const [x, y] = center(sq);
    const ch = yard.ground[sq];
    c.fillStyle = ch === '~' ? '#3f8fd0' : ch === '#' ? '#5c9e45' : (sq + Math.floor(sq / N)) % 2 ? '#dcb980' : '#e6c690';
    c.fillRect(x - CELL / 2, y - CELL / 2, CELL, CELL);
    if (ch === '~') {
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3;
      const w = reduceMotion ? 0 : Math.sin(time * 2 + sq) * 4;
      c.beginPath(); c.arc(x + w - 10, y, 10, 0.2, 2.9); c.arc(x + w + 10, y, 10, 0.2, 2.9); c.stroke();
    } else if (ch === '#') {
      c.fillStyle = '#2f7d3a'; circle(c, x, y - 4, 24); c.fill();
      c.fillStyle = '#48a14d'; circle(c, x - 7, y - 11, 13); c.fill();
    }
  }
  for (const sq of state.rubble) {
    const [x, y] = center(sq);
    c.fillStyle = '#7d7065';
    [[-14, 10, 16], [13, 12, 14], [2, -8, 18], [-18, -16, 8]].forEach(([dx, dy, r]) => { circle(c, x + dx, y + dy, r); c.fill(); });
  }
  for (const sq in yard.piles) {
    const [x, y] = center(Number(sq));
    c.fillStyle = '#fdf6e3'; roundRect(c, x - 32, y - 32, 64, 64, 12); c.fill();
    drawMaterial(c, yard.piles[sq], x, y - 6, 1);
    c.fillStyle = '#3b2f2f'; c.font = 'bold 12px ' + INFO.font; c.textAlign = 'center'; c.fillText(MATERIALS[yard.piles[sq]][0], x, y + 28);
  }
  const step = yard.plan[state.step];
  if (step) {
    const [x, y] = center(yard.sites[step.site]);
    c.fillStyle = `rgba(255,240,80,${reduceMotion ? 0.7 : 0.55 + Math.sin(time * 4) * 0.25})`;
    roundRect(c, x - 36, y - 36, 72, 72, 10); c.fill();
  }
  for (const id in yard.sites) drawSite(c, id, yard.sites[id]);
  state.at.forEach((_, i) => drawMachine(c, i, time));
  if (S.hint) {
    const [x, y] = center(state.at[S.hint.m]);
    c.fillStyle = '#d6336c'; c.font = 'bold 40px ' + INFO.font; c.textAlign = 'center';
    c.fillText({ up: '⬆', down: '⬇', left: '⬅', right: '➡', work: '✋' }[S.hint.dir], x, y - 30);
  }

  c.fillStyle = '#3b2f2f'; c.font = 'bold 19px ' + INFO.font; c.textAlign = 'center';
  c.fillText(S.message, W / 2, 653, W - 40);
  for (const b of BUTTONS) {
    c.fillStyle = '#fdf6e3'; roundRect(c, b.x, b.y, b.w, b.h, 16); c.fill();
    c.fillStyle = '#3b2f2f'; c.font = 'bold 19px ' + INFO.font; c.fillText(b.text, b.x + b.w / 2, b.y + 33);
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
