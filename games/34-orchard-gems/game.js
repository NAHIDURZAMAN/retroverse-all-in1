/* =========================================================
   34 · ORCHARD GEMS: game.js
   Swap gems in an orchard: line up three, grow special gems
   and finish each level's tasks before the moves run out.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → garden and matching
             → moves and controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 600;
const INFO = { id: 'orchard-gems', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. map: 8 rows of 8 squares.
     . – soil · # – no square · m – moss · M – deep moss (2 matches) · k – basket
   moves: swaps allowed · kinds: how many gem colours grow here
   goal: score (points) · collect ([colour, amount] pairs) · moss · baskets
   two / three: the score needed for 2 and 3 stars
   --------------------------------------------------------- */
const PLAIN = ['........', '........', '........', '........', '........', '........', '........', '........'];
const LEVELS = [
  { name: 'First Harvest', text: 'Swap two neighbouring gems to line up three of a kind. Reach 3,000 points.', moves: 16, kinds: 5, goal: { score: 3000 }, two: 4500, three: 5500, map: PLAIN },
  { name: 'Cherry Basket', text: 'Pick red and yellow gems. Four in a row grows a sickle gem that sweeps a whole line.', moves: 20, kinds: 5, goal: { collect: [[0, 30], [2, 30]] }, two: 8000, three: 11500, map: PLAIN },
  { name: 'Mossy Bed', text: 'Match gems on top of the moss to scrub it away.', moves: 20, kinds: 5, goal: { moss: true }, two: 8500, three: 11500, map: ['........', '........', '..mmmm..', '..mmmm..', '..mmmm..', '..mmmm..', '........', '........'] },
  { name: 'Wicker Wall', text: 'Break the baskets by matching right next to them. An L or T shape grows a bursting blossom.', moves: 22, kinds: 5, goal: { baskets: true }, two: 7000, three: 10000, map: ['........', '........', '........', '........', 'kk....kk', '........', '..kkkk..', '........'] },
  { name: 'Round Pond', text: 'The corners are water. Five in a row grows a sun seed: swap it to pick a whole colour.', moves: 26, kinds: 5, goal: { score: 5000, collect: [[4, 24]] }, two: 6000, three: 8500, map: ['##....##', '#......#', '........', '...##...', '...##...', '........', '#......#', '##....##'] },
  { name: 'Six Seasons', text: 'A sixth colour ripens: purple. Matches are harder to find now.', moves: 27, kinds: 6, goal: { collect: [[5, 30], [3, 30]] }, two: 7000, three: 8500, map: PLAIN },
  { name: 'Deep Roots', text: 'Thick moss needs two matches.', moves: 26, kinds: 5, goal: { moss: true }, two: 14000, three: 18000, map: ['........', '.MM..MM.', '.Mm..mM.', '...mm...', '...mm...', '.Mm..mM.', '.MM..MM.', '........'] },
  { name: 'Market Day', text: 'Baskets and moss together. Plan from the bottom up.', moves: 28, kinds: 5, goal: { moss: true, baskets: true }, two: 14000, three: 19000, map: ['#......#', '........', '..k..k..', '........', '.kk..kk.', 'mmmmmmmm', 'mmmmmmmm', '#......#'] },
  { name: 'Twin Trees', text: 'Two narrow groves. Special gems swapped together make a big harvest.', moves: 30, kinds: 5, goal: { moss: true, collect: [[1, 35]] }, two: 9500, three: 12500, map: ['...##...', '...##...', 'm..##..m', 'mm.##.mm', 'mm....mm', '.mm..mm.', '..mmmm..', '........'] },
  { name: 'Golden Orchard', text: 'The great harvest: six colours, baskets and deep moss.', moves: 34, kinds: 6, goal: { score: 6000, moss: true, baskets: true }, two: 8500, three: 10000, map: ['##....##', '#..kk..#', '........', 'k......k', '..mmmm..', '.mMMMMm.', '#.mmmm.#', '##....##'] },
];
const EXTRA = null;
const num = (n) => n.toLocaleString('en-US');
const starRules = (level) => ['Finish every task before your moves run out', `Score ${num(level.two)} or more`, `Score ${num(level.three)} or more`];

/* ---------------------------------------------------------
   Helpers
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
const rand = (a, b) => a + random() * (b - a);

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
   Building the garden
   --------------------------------------------------------- */
const N = 8;
const CELL = 56;
const LEFT = 16;
const TOP = 124;
const MOVE_BONUS = 150;          // points for every move you did not need
// The six gems: colour, light colour, name and outline (each has its own shape, not only its own colour)
const ring = (n, r, turn = 0) => Array.from({ length: n }, (_, i) => [Math.cos(turn + i * Math.PI * 2 / n) * r, Math.sin(turn + i * Math.PI * 2 / n) * r]);
const GEMS = [
  { name: 'red', color: '#e5383b', light: '#ff8a80', shape: ring(14, 21) },
  { name: 'orange', color: '#f3722c', light: '#ffb26b', shape: ring(6, 23) },
  { name: 'yellow', color: '#f2c14e', light: '#ffe8a3', shape: [[0, -23], [23, 17], [-23, 17]] },
  { name: 'green', color: '#2a9d5c', light: '#80e0a7', shape: [[-12, -20], [12, -20], [20, -12], [20, 12], [12, 20], [-12, 20], [-20, 12], [-20, -12]] },
  { name: 'blue', color: '#2f7fd6', light: '#8cc8ff', shape: [[0, -24], [19, 0], [0, 24], [-19, 0]] },
  { name: 'purple', color: '#8e4fc4', light: '#d3a6f5', shape: ring(10, 23, -Math.PI / 2).map(([x, y], i) => (i % 2 ? [x * 0.55, y * 0.55] : [x, y])) },
];
const TIME = { swap: 0.14, clear: 0.2, fall: 0.12 };   // seconds of each animation step
let S = null;

const inside = (r, c) => r >= 0 && r < N && c >= 0 && c < N;
/** The gem on a square, or null for water, baskets and empty squares. */
const gemAt = (r, c) => (inside(r, c) && S.cells[r][c].gem) || null;
const colorAt = (r, c) => { const g = gemAt(r, c); return g && g.type >= 0 ? g.type : -1; };

function setupLevel(level) {
  S = {
    level, cells: [], score: 0, moves: level.moves, time: 0, phase: 'idle', timer: 0, chain: 0, got: [0, 0, 0, 0, 0, 0],
    cursor: { r: 3, c: 3 }, selected: null, hint: null, idle: 0, swapped: null, drag: null, showCursor: false,
  };
  for (let r = 0; r < N; r++) {
    S.cells.push([]);
    for (let c = 0; c < N; c++) {
      const t = level.map[r][c];
      S.cells[r].push({ hole: t === '#', basket: t === 'k', moss: t === 'M' ? 2 : t === 'm' ? 1 : 0, gem: null });
    }
  }
  fillBoard();
}

const newGem = (type, special = null) => ({ type, special, dx: 0, dy: 0, pop: 0 });
const randomType = () => Math.floor(random() * S.level.kinds);
const playable = (cell) => !cell.hole && !cell.basket;

/** A fresh board with no ready-made matches and at least one possible move. */
function fillBoard() {
  do {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (!playable(S.cells[r][c])) continue;
        let type;
        do { type = randomType(); } while (
          (colorAt(r, c - 1) === type && colorAt(r, c - 2) === type) || (colorAt(r - 1, c) === type && colorAt(r - 2, c) === type));
        S.cells[r][c].gem = newGem(type);
      }
    }
  } while (!findMoves().length);
}

/* ---------------------------------------------------------
   Matching
   --------------------------------------------------------- */
/** Every straight run of three or more gems of one colour. */
function findRuns() {
  const runs = [];
  for (const across of [true, false]) {
    for (let a = 0; a < N; a++) {
      let run = [];
      for (let b = 0; b <= N; b++) {
        const r = across ? a : b;
        const c = across ? b : a;
        const type = b < N ? colorAt(r, c) : -1;
        if (run.length && type === run[0].type) { run.push({ r, c, type }); continue; }
        if (run.length >= 3) runs.push({ across, cells: run });
        run = type >= 0 ? [{ r, c, type }] : [];
      }
    }
  }
  return runs;
}

/** Runs that cross each other are one match. A match of 4, 5 or an L/T shape grows a special gem. */
function findMatches() {
  const groups = [];
  for (const run of findRuns()) {
    const group = { keys: new Set(run.cells.map((p) => p.r * N + p.c)), runs: [run] };
    for (let i = groups.length - 1; i >= 0; i--) {
      if (![...groups[i].keys].some((k) => group.keys.has(k))) continue;
      groups[i].keys.forEach((k) => group.keys.add(k));
      group.runs.push(...groups[i].runs);
      groups.splice(i, 1);
    }
    groups.push(group);
  }
  for (const g of groups) {
    const long = Math.max(...g.runs.map((r) => r.cells.length));
    const bent = g.runs.some((r) => r.across) && g.runs.some((r) => !r.across);
    g.special = long >= 5 ? 'star' : bent ? 'burst' : long === 4 ? (g.runs[0].across ? 'row' : 'col') : null;
  }
  return groups;
}

const NEIGHBOURS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

/** The squares a special gem reaches when it goes off. */
function reach(r, c, gem, color) {
  const out = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if ((gem.special === 'row' && y === r) || (gem.special === 'col' && x === c) ||
          (gem.special === 'burst' && Math.abs(y - r) <= 1 && Math.abs(x - c) <= 1) ||
          (gem.special === 'star' && colorAt(y, x) === color)) out.push([y, x]);
    }
  }
  return out;
}

const commonColor = () => {
  const count = [0, 0, 0, 0, 0, 0];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (colorAt(r, c) >= 0) count[colorAt(r, c)]++;
  return count.indexOf(Math.max(...count));
};

/**
 * Harvests a list of squares. Special gems in the list set off more squares,
 * baskets next to a matched gem break, and moss under a harvested gem wears away.
 * keep: squares where a new special gem grows instead of staying empty.
 */
function harvest(list, keep = [], starColor = -1) {
  const queue = list.map(([r, c]) => [r, c, false]);
  const done = new Set();
  const points = 30 * Math.max(1, S.chain);
  let count = 0;
  for (const [r, c] of list) {
    for (const [dy, dx] of NEIGHBOURS) if (inside(r + dy, c + dx) && S.cells[r + dy][c + dx].basket) queue.push([r + dy, c + dx, true]);
  }
  for (let i = 0; i < queue.length; i++) {
    const [r, c, basketOnly] = queue[i];
    const cell = S.cells[r][c];
    if (done.has(r * N + c) || (basketOnly && !cell.basket)) continue;
    if (cell.basket) {
      done.add(r * N + c);
      cell.basket = false;
      S.score += 100;
      burst(gx(c), gy(r), '#c99a5b', 14, 180, 6);
      sound.noise(0.18, 0.25, 900);
      continue;
    }
    const gem = cell.gem;
    if (!gem) continue;
    done.add(r * N + c);
    cell.gem = null;
    count++;
    S.score += points;
    if (cell.moss) { cell.moss--; S.score += 50; }
    if (gem.type >= 0) S.got[gem.type]++;
    burst(gx(c), gy(r), gem.type >= 0 ? GEMS[gem.type].light : '#fff3b0', 7, 150, 5);
    if (gem.special) {
      for (const [y, x] of reach(r, c, gem, starColor >= 0 ? starColor : commonColor())) queue.push([y, x, false]);
      sound.tone(200, 0.3, 'sawtooth', 0.1, 900);
    }
  }
  for (const k of keep) {
    const cell = S.cells[k.r][k.c];
    cell.gem = newGem(k.special === 'star' ? -1 : k.type, k.special);
    cell.gem.pop = 1;
  }
  if (count) {
    floatText('+' + count * points, gx(list[0][1]), gy(list[0][0]), '#fff6d5');
    sound.tone(392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, Math.max(0, S.chain - 1))] / 12), 0.16, 'sine', 0.22);
  }
}

/** Harvests every match on the board. Returns false if there is none. */
function harvestMatches() {
  const groups = findMatches();
  if (!groups.length) return false;
  S.chain++;
  const list = [];
  const keep = [];
  for (const g of groups) {
    const cells = [...g.keys].map((k) => [Math.floor(k / N), k % N]);
    list.push(...cells);
    if (!g.special) continue;
    // The new gem grows where you swapped, or else in the middle of the match
    const at = cells.find(([r, c]) => S.swapped && S.swapped.some((p) => p.r === r && p.c === c)) || cells[Math.floor(cells.length / 2)];
    keep.push({ r: at[0], c: at[1], special: g.special, type: colorAt(at[0], at[1]) });
  }
  harvest(list, keep);
  if (S.chain > 1) floatText('Chain ×' + S.chain + '!', W / 2, TOP - 8, '#ffd166');
  return true;
}

/** Gems fall down their column (past water and baskets) and new ones grow at the top. */
function collapse() {
  for (let c = 0; c < N; c++) {
    const slots = [];
    for (let r = N - 1; r >= 0; r--) if (playable(S.cells[r][c])) slots.push(r);
    let from = 0;
    let grown = 0;
    for (const to of slots) {
      while (from < slots.length && !S.cells[slots[from]][c].gem) from++;
      let gem;
      if (from < slots.length) {
        const r = slots[from++];
        gem = S.cells[r][c].gem;
        S.cells[r][c].gem = null;
        gem.dy = r - to;
      } else {
        gem = newGem(randomType());
        gem.dy = -(++grown) - to;
      }
      S.cells[to][c].gem = gem;
    }
  }
}

/* ---------------------------------------------------------
   Moves
   --------------------------------------------------------- */
function exchange(a, b) {
  const one = S.cells[a.r][a.c];
  const two = S.cells[b.r][b.c];
  [one.gem, two.gem] = [two.gem, one.gem];
}

/** Two special gems (or a sun seed and anything) may always be swapped. */
const isCombo = (a, b) => !!a && !!b && (a.special === 'star' || b.special === 'star' || !!(a.special && b.special));

function canSwap(a, b) {
  const one = gemAt(a.r, a.c);
  const two = gemAt(b.r, b.c);
  if (!one || !two || Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return false;
  if (isCombo(one, two)) return true;
  exchange(a, b);
  const found = findRuns().length > 0;
  exchange(a, b);
  return found;
}

function findMoves() {
  const moves = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      for (const b of [{ r, c: c + 1 }, { r: r + 1, c }]) if (inside(b.r, b.c) && canSwap({ r, c }, b)) moves.push([{ r, c }, b]);
    }
  }
  return moves;
}

/** The player's swap. A swap that lines up nothing slides back and costs no move. */
function trySwap(a, b) {
  if (S.phase !== 'idle' || !gemAt(a.r, a.c) || !gemAt(b.r, b.c) || Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return false;
  const good = canSwap(a, b);
  S.selected = S.hint = null;
  S.idle = 0;
  exchange(a, b);
  for (const [from, to] of [[a, b], [b, a]]) {
    const g = gemAt(to.r, to.c);
    g.dx = from.c - to.c;
    g.dy = from.r - to.r;
  }
  S.swapped = [a, b];
  S.phase = good ? 'swap' : 'bad';
  S.timer = TIME.swap;
  S.chain = 0;
  if (good) { S.moves--; sound.tone(330, 0.08, 'triangle', 0.15, 440); } else sound.tone(160, 0.15, 'square', 0.08, 110);
  return good;
}

/** What happens after the two swapped gems have arrived. */
function afterSwap() {
  const [a, b] = S.swapped;
  const one = gemAt(a.r, a.c);
  const two = gemAt(b.r, b.c);
  if (isCombo(one, two)) {
    S.chain = 1;
    const list = [[a.r, a.c], [b.r, b.c]];
    let color = -1;
    const star = one.special === 'star' ? one : two.special === 'star' ? two : null;
    if (star) {
      const other = star === one ? two : one;
      if (other.special === 'star') for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) list.push([r, c]);
      else {
        color = other.type;
        // A sun seed gives its partner's power to every gem of that colour
        if (other.special) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (colorAt(r, c) === color) S.cells[r][c].gem.special = other.special;
      }
    }
    harvest(list, [], color);
    return true;
  }
  return harvestMatches();
}

function updateGame(dt) {
  S.time += dt;
  let moving = false;
  for (const row of S.cells) {
    for (const { gem } of row) {
      if (!gem) continue;
      if (gem.pop > 0) gem.pop = Math.max(0, gem.pop - dt * 4);
      const speed = dt / (S.phase === 'fall' ? TIME.fall * 0.7 : TIME.swap);
      for (const k of ['dx', 'dy']) {
        if (!gem[k]) continue;
        gem[k] = Math.abs(gem[k]) <= speed ? 0 : gem[k] - Math.sign(gem[k]) * speed;
        moving = true;
      }
    }
  }
  if (S.phase === 'idle') {
    S.idle += dt;
    if (S.idle > 6 && !S.hint) S.hint = bestMove();
    return;
  }
  S.timer -= dt;
  if (S.timer > 0 || moving) return;
  if (S.phase === 'bad') {
    const [a, b] = S.swapped;
    exchange(a, b);
    for (const [from, to] of [[a, b], [b, a]]) { const g = gemAt(to.r, to.c); g.dx = from.c - to.c; g.dy = from.r - to.r; }
    S.phase = 'back';
  } else if (S.phase === 'back') {
    S.phase = 'idle';
  } else if (S.phase === 'swap') {
    afterSwap();
    S.phase = 'clear';
    S.timer = TIME.clear;
  } else if (S.phase === 'clear') {
    collapse();
    S.swapped = null;
    S.phase = 'fall';
    S.timer = TIME.fall;
  } else if (harvestMatches()) {        // the fall made new matches: a chain
    S.phase = 'clear';
    S.timer = TIME.clear;
  } else {
    settle();
  }
}

/** The board is quiet: check the tasks, the moves and whether anything can still be done. */
function settle() {
  S.phase = 'idle';
  S.idle = 0;
  if (tasks().every((t) => t.left <= 0)) {
    const bonus = S.moves * MOVE_BONUS;
    S.score += bonus;
    endLevel({ stars: starsFor(S.score, S.level), score: S.score, title: 'Harvest home!', reason: bonus ? `${S.moves} spare moves: +${bonus}` : 'Done with the very last move' });
  } else if (S.moves <= 0) {
    endLevel({ stars: 0, score: S.score, title: 'The sun has set', reason: 'No moves left: ' + tasks().filter((t) => t.left > 0).map((t) => t.label.toLowerCase() + ' ' + t.left).join(', ') });
  } else if (!findMoves().length) {
    shuffle();
  }
}

/** No move is possible: mix the gems (this costs nothing). */
function shuffle() {
  const gems = [];
  for (const row of S.cells) for (const cell of row) if (cell.gem) gems.push(cell.gem);
  for (let tries = 0; tries < 100; tries++) {
    for (let i = gems.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [gems[i], gems[j]] = [gems[j], gems[i]]; }
    let at = 0;
    for (const row of S.cells) for (const cell of row) if (cell.gem) cell.gem = gems[at++];
    if (!findRuns().length && findMoves().length) break;
    if (tries === 99) fillBoard();
  }
  floatText('Fresh mix!', W / 2, H / 2, '#ffd166');
}

const starsFor = (score, level) => 1 + (score >= level.two ? 1 : 0) + (score >= level.three ? 1 : 0);

/** The level's tasks with how much is still to do. */
function tasks() {
  const goal = S.level.goal;
  const list = [];
  const cells = S.cells.flat();
  if (goal.score) list.push({ label: 'Points', left: Math.max(0, goal.score - S.score) });
  for (const [type, amount] of goal.collect || []) list.push({ label: GEMS[type].name + ' gems', type, left: Math.max(0, amount - S.got[type]) });
  if (goal.moss) list.push({ label: 'Moss', icon: 'moss', left: cells.reduce((n, c) => n + c.moss, 0) });
  if (goal.baskets) list.push({ label: 'Baskets', icon: 'basket', left: cells.filter((c) => c.basket).length });
  return list;
}

/** A sensible move, used for the hint: the one that harvests the most of what is still needed. */
function bestMove() {
  const need = tasks().filter((t) => t.left > 0);
  let best = null;
  let bestValue = -1;
  for (const [a, b] of findMoves()) {
    let value = 0;
    if (isCombo(gemAt(a.r, a.c), gemAt(b.r, b.c))) value = 40;
    exchange(a, b);
    for (const g of findMatches()) {
      value += g.special ? 12 : 0;
      for (const k of g.keys) {
        const r = Math.floor(k / N);
        const c = k % N;
        const cell = S.cells[r][c];
        value += 1 + r * 0.1 + (cell.gem.special ? 8 : 0);
        if (cell.moss && need.some((t) => t.icon === 'moss')) value += 6;
        if (need.some((t) => t.type === cell.gem.type)) value += 3;
        if (need.some((t) => t.icon === 'basket')) for (const [dy, dx] of NEIGHBOURS) if (inside(r + dy, c + dx) && S.cells[r + dy][c + dx].basket) value += 7;
      }
    }
    exchange(a, b);
    if (value > bestValue) { bestValue = value; best = [a, b]; }
  }
  return best;
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key !== 'h') return false;
  if (S.phase === 'idle') S.hint = bestMove();
  return true;
}

/** Arrows move the frame. After Space, an arrow swaps the framed gem that way. */
function onPress(action) {
  const step = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] }[action];
  S.showCursor = true;
  const { r, c } = S.cursor;
  if (action === 'fire') {
    S.selected = S.selected ? null : gemAt(r, c) ? { r, c } : null;
    sound.click();
    return;
  }
  const next = { r: clamp(r + step[0], 0, N - 1), c: clamp(c + step[1], 0, N - 1) };
  if (S.selected) {
    const from = S.selected;
    const to = { r: from.r + step[0], c: from.c + step[1] };
    if (trySwap(from, to)) S.cursor = to;
    S.selected = null;
  } else {
    S.cursor = next;
  }
}

/** Click two neighbours, or drag / swipe a gem towards a neighbour. */
function onPointer(type, x, y) {
  const c = Math.floor((x - LEFT) / CELL);
  const r = Math.floor((y - TOP) / CELL);
  if (type === 'down') {
    S.showCursor = false;
    S.drag = null;
    if (!gemAt(r, c) || S.phase !== 'idle') return;
    if (S.selected && Math.abs(S.selected.r - r) + Math.abs(S.selected.c - c) === 1) { trySwap(S.selected, { r, c }); S.selected = null; return; }
    S.drag = { r, c, x, y, again: !!S.selected && S.selected.r === r && S.selected.c === c };
    S.selected = { r, c };
    S.cursor = { r, c };
    sound.click();
  } else if (type === 'move' && S.drag) {
    const dx = x - S.drag.x;
    const dy = y - S.drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    const to = Math.abs(dx) > Math.abs(dy) ? { r: S.drag.r, c: S.drag.c + Math.sign(dx) } : { r: S.drag.r + Math.sign(dy), c: S.drag.c };
    trySwap(S.drag, to);
    S.selected = S.drag = null;
  } else if (type === 'up') {
    if (S.drag && S.drag.again) S.selected = null;
    S.drag = null;
  }
}

const hudValues = () => [['Moves', S.moves], ['Score', S.score], ['2 ★', S.level.two], ['3 ★', S.level.three]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const gx = (c) => LEFT + c * CELL + CELL / 2;
const gy = (r) => TOP + r * CELL + CELL / 2;

function outline(c, points, scale) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x * scale, y * scale) : c.moveTo(x * scale, y * scale)));
  c.closePath();
}

function drawGem(c, gem, x, y, size, time) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  if (gem.type < 0) {                                        // the sun seed
    if (!reduceMotion) c.rotate(time * 0.8);
    c.fillStyle = '#ffd166';
    for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(-5, -12); c.lineTo(0, -25); c.lineTo(5, -12); c.fill(); }
    GEMS.forEach((g, i) => { c.fillStyle = g.color; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 15, i * Math.PI / 3, (i + 1) * Math.PI / 3); c.fill(); });
    c.fillStyle = '#fff'; circle(c, 0, 0, 5); c.fill();
    c.restore();
    return;
  }
  const g = GEMS[gem.type];
  outline(c, g.shape, 1);
  c.fillStyle = g.color; c.fill();
  c.strokeStyle = 'rgba(30,10,20,.55)'; c.lineWidth = 2; c.stroke();
  outline(c, g.shape, 0.58);
  c.fillStyle = g.light; c.fill();
  c.fillStyle = 'rgba(255,255,255,.75)'; circle(c, -6, -7, 3.5); c.fill();
  if (gem.special) {
    c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.lineCap = 'round';
    c.beginPath();
    if (gem.special === 'burst') {
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); c.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); }
    } else {
      if (gem.special === 'col') c.rotate(Math.PI / 2);
      for (const s of [-1, 1]) { c.moveTo(s * 6, -7); c.lineTo(s * 17, 0); c.lineTo(s * 6, 7); }
      c.moveTo(-14, 0); c.lineTo(14, 0);
    }
    c.stroke();
  }
  c.restore();
}

function drawBasket(c, x, y) {
  c.fillStyle = '#a86f3d'; roundRect(c, x - 23, y - 18, 46, 40, 8); c.fill();
  c.strokeStyle = '#6e421f'; c.lineWidth = 3;
  c.beginPath();
  for (let i = -1; i <= 1; i++) { c.moveTo(x - 21, y + i * 10 + 3); c.quadraticCurveTo(x, y + i * 10 + 8, x + 21, y + i * 10 + 3); c.moveTo(x + i * 13, y - 16); c.lineTo(x + i * 13, y + 20); }
  c.stroke();
  c.fillStyle = '#d29a62'; roundRect(c, x - 25, y - 22, 50, 9, 4); c.fill();
}

function drawMoss(c, x, y, layers) {
  c.fillStyle = layers > 1 ? '#2f5d22' : '#5f8f3a';
  roundRect(c, x - 26, y - 26, 52, 52, 12); c.fill();
  c.fillStyle = layers > 1 ? '#8fbf52' : '#a9cf6a';
  for (const [dx, dy] of [[-19, -17], [18, -20], [-21, 16], [17, 19], [0, -23], [22, 2]]) { circle(c, x + dx, y + dy, layers > 1 ? 5 : 3); c.fill(); }
}

function drawTasks(c, time) {
  const list = tasks();
  const width = Math.min(150, (W - 24) / list.length);
  list.forEach((t, i) => {
    const x = W / 2 + (i - (list.length - 1) / 2) * width;
    c.fillStyle = 'rgba(255,244,214,.95)'; roundRect(c, x - width / 2 + 5, 24, width - 10, 74, 14); c.fill();
    if (t.type !== undefined) drawGem(c, newGem(t.type), x, 50, 0.85, time);
    else if (t.icon === 'basket') drawBasket(c, x, 50);
    else if (t.icon === 'moss') { c.save(); c.translate(x, 50); c.scale(0.8, 0.8); drawMoss(c, 0, 0, 1); c.restore(); }
    else { c.fillStyle = '#7a4a1d'; c.font = 'bold 20px ' + INFO.font; c.textAlign = 'center'; c.fillText('Points', x, 57); }
    c.fillStyle = t.left ? '#4a2a12' : '#2a7d3f';
    c.font = 'bold 19px ' + INFO.font; c.textAlign = 'center';
    c.fillText(t.left ? String(t.left) : '✓', x, 91);
  });
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#f6a15b'); sky.addColorStop(0.2, '#c9664a'); sky.addColorStop(0.45, '#4f6b3a'); sky.addColorStop(1, '#263d26');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // Fruit trees along the top and bottom
  for (let i = 0; i < 9; i++) {
    for (const [y, r] of [[118, 24 + (i % 3) * 5], [H + 2, 30 + (i % 2) * 8]]) {
      const x = i * 62 + (y > 200 ? 30 : 0);
      c.fillStyle = '#3c5a2c'; circle(c, x, y, r); c.fill();
      c.fillStyle = '#e8743b'; circle(c, x - 9, y - r * 0.5, 3); c.fill(); circle(c, x + 11, y - r * 0.2, 3); c.fill();
    }
  }
  drawTasks(c, time);
  for (let r = 0; r < N; r++) {
    for (let col = 0; col < N; col++) {
      const cell = S.cells[r][col];
      if (cell.hole) continue;
      c.fillStyle = (r + col) % 2 ? '#7a5236' : '#8a5f40';
      c.fillRect(gx(col) - CELL / 2, gy(r) - CELL / 2, CELL, CELL);
      if (cell.moss) drawMoss(c, gx(col), gy(r), cell.moss);
    }
  }
  if (S.hint) {
    c.fillStyle = `rgba(255,250,200,${reduceMotion ? 0.45 : 0.3 + 0.25 * Math.sin(time * 6)})`;
    for (const p of S.hint) { roundRect(c, gx(p.c) - 26, gy(p.r) - 26, 52, 52, 12); c.fill(); }
  }
  c.save();
  c.beginPath(); c.rect(LEFT, TOP, N * CELL, N * CELL); c.clip();
  for (let r = 0; r < N; r++) {
    for (let col = 0; col < N; col++) {
      const cell = S.cells[r][col];
      if (cell.basket) drawBasket(c, gx(col), gy(r));
      const gem = cell.gem;
      if (!gem) continue;
      const picked = S.selected && S.selected.r === r && S.selected.c === col;
      drawGem(c, gem, gx(col) + gem.dx * CELL, gy(r) + gem.dy * CELL, 1 + gem.pop * 0.3 + (picked ? 0.14 : 0), time);
    }
  }
  c.restore();
  c.lineWidth = 3;
  if (S.selected) { c.strokeStyle = '#fff'; roundRect(c, gx(S.selected.c) - 27, gy(S.selected.r) - 27, 54, 54, 12); c.stroke(); }
  if (S.showCursor) { c.strokeStyle = '#ffd166'; c.setLineDash([9, 6]); roundRect(c, gx(S.cursor.c) - 26, gy(S.cursor.r) - 26, 52, 52, 12); c.stroke(); c.setLineDash([]); }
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
