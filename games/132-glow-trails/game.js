/* =========================================================
   132 · GLOW TRAILS: game.js
   Ride a light cycle, leave a glowing wall behind, and be the
   last rider moving. Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the arena → rival riders
             → riding and rounds → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 600;
const H = 600;
const INFO = { id: 'glow-trails', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels
   n: cells per side · speed: cells per second · rivals: how many · brain: how they think (0, 1 or 2)
   slip: chance of a careless move · wins: rounds to win · lives: rounds you may lose before it's over
   sparks: sparks to collect for a star · walls: blocks as [x, y, width, height] in parts of the arena
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Light', text: 'Steer with the arrows or swipe. Never touch a wall or a trail.', n: 30, speed: 7, rivals: 1, brain: 0, slip: 0.14, wins: 2, lives: 3, sparks: 1, walls: [] },
  { name: 'Spark Hunter', text: 'Ride over the white sparks. They also refill your boost.', n: 32, speed: 8, rivals: 1, brain: 0, slip: 0.07, wins: 2, lives: 3, sparks: 3, walls: [] },
  { name: 'Four Pillars', text: 'Blocks stand in the arena. Use them to shut your rival in.', n: 36, speed: 9, rivals: 1, brain: 1, slip: 0.12, wins: 2, lives: 3, sparks: 3, walls: [[0.25, 0.25, 0.08, 0.08], [0.67, 0.25, 0.08, 0.08], [0.25, 0.67, 0.08, 0.08], [0.67, 0.67, 0.08, 0.08]] },
  { name: 'Two Against One', text: 'Two rivals now. A crashed trail fades and opens new room.', n: 40, speed: 9, rivals: 2, brain: 1, slip: 0.1, wins: 2, lives: 3, sparks: 3, walls: [] },
  { name: 'The Divide', text: 'A long wall cuts the middle. Press Space to boost through a gap first.', n: 40, speed: 10, rivals: 1, brain: 1, slip: 0.04, wins: 3, lives: 3, sparks: 4, walls: [[0.2, 0.48, 0.6, 0.04]] },
  { name: 'Cross Roads', text: 'Four quarters, four doors. Count your room before you turn.', n: 44, speed: 10, rivals: 2, brain: 1, slip: 0.05, wins: 2, lives: 3, sparks: 4, walls: [[0.48, 0.26, 0.04, 0.16], [0.48, 0.58, 0.04, 0.14], [0.16, 0.48, 0.24, 0.04], [0.6, 0.48, 0.24, 0.04]] },
  { name: 'Quick Current', text: 'Faster cycles and a sharper rival. It claims space before you do.', n: 40, speed: 12, rivals: 1, brain: 2, slip: 0.06, wins: 3, lives: 3, sparks: 4, walls: [] },
  { name: 'Triple Threat', text: 'Three rivals. Let them trip over each other.', n: 48, speed: 11, rivals: 3, brain: 1, slip: 0.08, wins: 2, lives: 4, sparks: 4, walls: [] },
  { name: 'Narrow Lanes', text: 'Long bars make narrow lanes. Never ride into a dead end.', n: 48, speed: 12, rivals: 2, brain: 2, slip: 0.11, wins: 2, lives: 3, sparks: 3, walls: [[0.2, 0.3, 0.22, 0.03], [0.58, 0.3, 0.22, 0.03], [0.2, 0.67, 0.22, 0.03], [0.58, 0.67, 0.22, 0.03], [0.33, 0.42, 0.03, 0.16], [0.64, 0.42, 0.03, 0.16]] },
  { name: 'Grand Circuit', text: 'Three skilled riders in a big arena. Shine the longest.', n: 50, speed: 13, rivals: 3, brain: 2, slip: 0.12, wins: 2, lives: 4, sparks: 3, walls: [[0.3, 0.3, 0.06, 0.06], [0.64, 0.3, 0.06, 0.06], [0.3, 0.64, 0.06, 0.06], [0.64, 0.64, 0.06, 0.06]] },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', text: '', n: 40, speed: 10, rivals: 1, brain: 0, slip: 0, wins: 3, lives: 3, sparks: 0, two: true, walls: [[0.47, 0.47, 0.06, 0.06]] } };
const starRules = (l) => [`Win ${l.wins} rounds`, `Collect ${l.sparks} spark${l.sparks > 1 ? 's' : ''} in the match`, 'Do not lose a single round'];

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
   The arena: a square grid. 0 = free, -1 = block, 1…4 = a rider's trail
   --------------------------------------------------------- */
const DX = [0, 1, 0, -1];            // up, right, down, left
const DY = [-1, 0, 1, 0];
const COLORS = ['#3ff5d4', '#ff5fa2', '#ffc14d', '#a9f25c'];
const NAMES = ['Cyan', 'Pink', 'Amber', 'Lime'];
let S = null;

const cellAt = (x, y) => (x < 0 || y < 0 || x >= S.n || y >= S.n ? -1 : S.grid[y * S.n + x]);

/** Where the riders start: [x, y, direction] as parts of the arena. */
function startSpots(count) {
  const you = [0.5, 0.85, 0];
  if (count === 2) return [you, [0.5, 0.15, 2]];
  if (count === 3) return [you, [0.2, 0.15, 2], [0.8, 0.15, 2]];
  return [you, [0.5, 0.15, 2], [0.12, 0.5, 1], [0.88, 0.5, 3]];
}

function setupLevel(level) {
  S = { level, n: level.n, won: 0, lost: 0, round: 0, sparks: 0, time: 0, swipes: new Map() };
  newRound();
}

function newRound() {
  const n = S.n, level = S.level;
  S.round++;
  S.grid = new Int8Array(n * n);
  for (const [fx, fy, fw, fh] of level.walls) {
    for (let y = Math.round(fy * n); y < Math.round((fy + fh) * n); y++) {
      for (let x = Math.round(fx * n); x < Math.round((fx + fw) * n); x++) S.grid[y * n + x] = -1;
    }
  }
  S.cycles = startSpots(level.rivals + 1).map(([fx, fy, dir], i) => {
    const x = Math.floor(fx * n), y = Math.floor(fy * n);
    S.grid[y * n + x] = i + 1;
    return { i, x, y, dir, alive: true, queue: [], path: [[x, y]], boost: 0, charge: 1, fade: 1, human: i === 0 || (!!level.two && i === 1) };
  });
  S.phase = 'ready';
  S.wait = 1.4;
  S.acc = 0;
  S.half = 0;
  S.spark = null;
  S.sparkWait = 0.5;
  S.message = level.two ? `Round ${S.round}` : `Round ${S.round}: get ready`;
}

/* ---------------------------------------------------------
   Rival riders
   --------------------------------------------------------- */
/** How many free cells can be reached from one cell (a "flood fill"). */
function room(x, y, limit) {
  const n = S.n, seen = new Uint8Array(n * n), todo = [y * n + x];
  seen[todo[0]] = 1;
  for (let at = 0; at < todo.length && todo.length < limit; at++) {
    const cx = todo[at] % n, cy = (todo[at] / n) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d], ny = cy + DY[d], k = ny * n + nx;
      if (cellAt(nx, ny) === 0 && !seen[k]) { seen[k] = 1; todo.push(k); }
    }
  }
  return todo.length;
}

/** Cells I would reach before any other rider, minus the cells they reach first. */
function territory(x, y, me) {
  const n = S.n, owner = new Int8Array(n * n), dist = new Int16Array(n * n), todo = [];
  const add = (cx, cy, who, d) => { const k = cy * n + cx; owner[k] = who; dist[k] = d; todo.push(k); };
  for (const c of S.cycles) if (c.alive && c !== me) add(c.x, c.y, 2, 0);
  add(x, y, 1, 0);
  let score = 0;
  for (let at = 0; at < todo.length; at++) {
    const k = todo[at], cx = k % n, cy = (k / n) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d], ny = cy + DY[d];
      if (cellAt(nx, ny) !== 0 || owner[ny * n + nx]) continue;
      score += owner[k] === 1 ? 1 : -1;
      add(nx, ny, owner[k], dist[k] + 1);
    }
  }
  return score;
}

/** Picks the next direction for a rider. brain: { brain: 0|1|2, slip, greed } */
function think(c, mind) {
  const options = [c.dir, (c.dir + 1) % 4, (c.dir + 3) % 4].filter((d) => cellAt(c.x + DX[d], c.y + DY[d]) === 0);
  if (!options.length) return c.dir;
  if (random() < mind.slip) return pick(options);
  let best = options[0], top = -Infinity;
  for (const d of options) {
    const x = c.x + DX[d], y = c.y + DY[d];
    let score = random() * 2 + (d === c.dir ? 3 : 0);
    if (mind.brain === 0) {
      score += Math.min(30, room(x, y, 30)) + random() * 3;
    } else {
      score += room(x, y, S.n * S.n) * 10;
      let walls = 0;
      for (let e = 0; e < 4; e++) if (cellAt(x + DX[e], y + DY[e]) !== 0) walls++;
      score += walls * 4;                                     // hugging walls wastes no room
      if (mind.brain === 2) score += territory(x, y, c) * 6;
      // Stay away from a cell another rider could enter at the same moment
      for (const o of S.cycles) if (o.alive && o !== c && Math.abs(o.x - x) + Math.abs(o.y - y) === 1) score -= 300;
    }
    if (mind.greed && S.spark) score -= (Math.abs(S.spark.x - x) + Math.abs(S.spark.y - y)) * mind.greed;
    if (score > top) { top = score; best = d; }
  }
  return best;
}

/* ---------------------------------------------------------
   Riding and rounds
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  for (const c of S.cycles) {
    c.boost = Math.max(0, c.boost - dt);
    c.charge = Math.min(1, c.charge + dt / 12);
    if (!c.alive) c.fade = Math.max(0, c.fade - dt * 1.6);
  }
  if (S.phase !== 'run') {
    S.wait -= dt;
    if (S.wait > 0) return;
    if (S.phase === 'ready') { S.phase = 'run'; S.message = ''; sound.tone(660, 0.18, 'square', 0.1, 990); }
    else newRound();
    return;
  }
  if (!S.spark && (S.sparkWait -= dt) <= 0) placeSpark();
  // Two half steps per cell: a boosting rider moves on both, the others on every second one
  S.acc += dt;
  const half = 0.5 / S.level.speed;
  while (S.acc >= half && S.phase === 'run' && game.state === 'playing') {
    S.acc -= half;
    S.half ^= 1;
    moveRiders(S.cycles.filter((c) => c.alive && (S.half === 0 || c.boost > 0)));
  }
}

function placeSpark() {
  for (let tries = 0; tries < 80; tries++) {
    const x = 1 + Math.floor(random() * (S.n - 2)), y = 1 + Math.floor(random() * (S.n - 2));
    if (cellAt(x, y) !== 0 || S.cycles.some((c) => c.alive && Math.abs(c.x - x) + Math.abs(c.y - y) < 6)) continue;
    S.spark = { x, y };
    return;
  }
}

function moveRiders(movers) {
  if (!movers.length) return;
  const goals = movers.map((c) => {
    if (c.queue.length) c.dir = c.queue.shift();
    else if (!c.human) c.dir = think(c, S.level);
    else if (c.brain) c.dir = think(c, c.brain);              // used by the test robot
    return { c, x: c.x + DX[c.dir], y: c.y + DY[c.dir] };
  });
  const crashed = goals.filter((g) => cellAt(g.x, g.y) !== 0 || goals.some((o) => o !== g && o.x === g.x && o.y === g.y));
  for (const g of goals) {
    if (crashed.includes(g)) continue;
    const c = g.c;
    c.x = g.x; c.y = g.y;
    S.grid[g.y * S.n + g.x] = c.i + 1;
    c.path.push([g.x, g.y]);
    if (S.spark && S.spark.x === g.x && S.spark.y === g.y) takeSpark(c);
  }
  for (const g of crashed) crash(g.c);
  if (crashed.length) checkRound();
}

function takeSpark(c) {
  const size = W / S.n;
  if (c.human) {
    if (c.i === 0) S.sparks++;
    c.charge = 1;
    floatText('+ spark', (c.x + 0.5) * size, c.y * size, '#ffffff');
    sound.tone(880, 0.12, 'sine', 0.2, 1760);
  }
  burst((c.x + 0.5) * size, (c.y + 0.5) * size, '#ffffff', 14, 150, 4);
  S.spark = null;
  S.sparkWait = 2;
}

function crash(c) {
  c.alive = false;
  for (let k = 0; k < S.grid.length; k++) if (S.grid[k] === c.i + 1) S.grid[k] = 0;   // the trail fades away
  const size = W / S.n;
  burst((c.x + 0.5) * size, (c.y + 0.5) * size, COLORS[c.i], 30, 220, 5);
  sound.noise(0.35, 0.3, 900);
}

function checkRound() {
  const alive = S.cycles.filter((c) => c.alive);
  const two = !!S.level.two;
  if (alive.length > 1 && (two || S.cycles[0].alive)) return;
  let text;
  if (two) {
    if (!alive.length) text = 'Draw!';
    else { if (alive[0].i === 0) S.won++; else S.lost++; text = `${NAMES[alive[0].i]} takes the round`; }
  } else if (S.cycles[0].alive) { S.won++; text = 'Round won!'; }
  else if (alive.length) { S.lost++; text = 'You crashed'; }
  else text = 'Draw: ride it again';
  S.phase = 'over';
  S.wait = 1.5;
  S.message = text;
  if (two) {
    if (S.won >= S.level.wins || S.lost >= S.level.wins) {
      const w = S.won > S.lost ? 0 : 1;
      endLevel({ stars: 1, score: 0, title: `${NAMES[w]} wins!`, reason: `${S.won} : ${S.lost} rounds` });
    }
  } else if (S.won >= S.level.wins) {
    const stars = starsFor(S.sparks, S.level.sparks, S.lost);
    const score = S.won * 500 + S.sparks * 100 - S.lost * 100 + Math.max(0, 600 - Math.round(S.time) * 3);
    endLevel({ stars, score, title: 'You shine!', reason: `${S.won} rounds won, ${S.lost} lost, ${S.sparks} sparks` });
  } else if (S.lost >= S.level.lives) {
    endLevel({ stars: 0, score: S.won * 500 + S.sparks * 100, title: 'Lights out', reason: `${S.won} of ${S.level.wins} rounds won` });
  }
}

const starsFor = (sparks, need, lost) => 1 + (sparks >= need ? 1 : 0) + (lost === 0 ? 1 : 0);

/* ---------------------------------------------------------
   Controls. One player: arrows or WASD, Space boosts.
   Two players: Cyan uses WASD + Space, Pink uses arrows + Enter.
   --------------------------------------------------------- */
const WASD = { w: 0, d: 1, s: 2, a: 3 };
const ARROWS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };

/** Remembers up to two turns, so a quick U-turn in two presses works. Turning straight back is ignored. */
function steer(i, dir) {
  const c = S.cycles[i];
  if (!c || !c.alive) return;
  const last = c.queue.length ? c.queue[c.queue.length - 1] : c.dir;
  if (dir === last || dir === (last + 2) % 4 || c.queue.length >= 2) return;
  c.queue.push(dir);
  sound.tone(240 + i * 80, 0.03, 'square', 0.04);
}

function boost(i) {
  const c = S.cycles[i];
  if (!c || !c.alive || S.phase !== 'run' || c.charge < 0.33 || c.boost > 0) return;
  c.charge -= 0.33;
  c.boost = 0.6;
  sound.tone(200, 0.4, 'sawtooth', 0.08, 700);
}

function onKey(key) {
  const second = S.level.two ? 1 : 0;
  if (key in WASD) steer(0, WASD[key]);
  else if (key in ARROWS) steer(second, ARROWS[key]);
  else if (key === ' ') boost(0);
  else if (key === 'Enter') boost(second);
  else if (key === 'Shift') boost(0);
  else return false;
  return true;
}

/** The on-screen buttons. */
function onPress(action) {
  if (action === 'fire') boost(0);
  else steer(0, { up: 0, right: 1, down: 2, left: 3 }[action]);
}

/** Swipes on the arena. With two players the bottom half steers Cyan, the top half Pink. */
function onPointer(type, x, y, kind, id = 0) {
  if (type === 'down') S.swipes.set(id, { x, y, i: S.level.two && y < H / 2 ? 1 : 0, moved: false, t: S.time });
  const s = S.swipes.get(id);
  if (!s) return;
  const dx = x - s.x, dy = y - s.y;
  if (type !== 'down' && Math.max(Math.abs(dx), Math.abs(dy)) > 28) {
    steer(s.i, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
    s.x = x; s.y = y; s.moved = true;
  }
  if (type === 'up') {
    if (!s.moved && S.time - s.t < 0.25) boost(s.i);          // a tap boosts
    S.swipes.delete(id);
  }
}

function onRelease() { if (S) S.swipes.clear(); }

const hudValues = () => (S.level.two
  ? [['Cyan', S.won], ['Pink', S.lost], ['First to', S.level.wins], ['Time', formatTime(S.time)]]
  : [['Rounds', `${S.won}/${S.level.wins}`], ['Lost', `${S.lost}/${S.level.lives}`], ['Sparks', `${S.sparks}/${S.level.sparks}`], ['Boost', Math.floor(S.cycles[0].charge * 100) + '%']]);

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawGame(c, time) {
  const n = S.n, size = W / n;
  c.fillStyle = '#080a1c';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(110,130,255,.14)';
  c.lineWidth = 1;
  c.beginPath();
  for (let k = 0; k <= n; k += 2) { c.moveTo(k * size, 0); c.lineTo(k * size, H); c.moveTo(0, k * size); c.lineTo(W, k * size); }
  c.stroke();
  for (let k = 0; k < n * n; k++) {
    if (S.grid[k] !== -1) continue;
    const x = (k % n) * size, y = ((k / n) | 0) * size;
    c.fillStyle = '#4b4f9e'; c.fillRect(x, y, size, size);
    c.fillStyle = '#7c83e8'; c.fillRect(x + 2, y + 2, size - 4, size - 4);
  }
  c.strokeStyle = '#7c83e8'; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, H - 4);

  if (S.spark) {
    const x = (S.spark.x + 0.5) * size, y = (S.spark.y + 0.5) * size;
    const r = size * (0.75 + (reduceMotion ? 0 : Math.sin(time * 5) * 0.15));
    c.fillStyle = 'rgba(255,255,255,.2)'; circle(c, x, y, r * 1.5); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
  }

  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const rider of S.cycles) {
    if (rider.fade <= 0) continue;
    c.strokeStyle = COLORS[rider.i];
    c.beginPath();
    rider.path.forEach(([px, py], k) => c[k ? 'lineTo' : 'moveTo']((px + 0.5) * size, (py + 0.5) * size));
    c.globalAlpha = 0.22 * rider.fade; c.lineWidth = size * 1.5; c.stroke();
    c.globalAlpha = 0.95 * rider.fade; c.lineWidth = size * 0.62; c.stroke();
    c.strokeStyle = '#fff'; c.globalAlpha = 0.5 * rider.fade; c.lineWidth = size * 0.16; c.stroke();
    if (rider.alive) {
      c.save();
      c.translate((rider.x + 0.5) * size, (rider.y + 0.5) * size);
      c.rotate(rider.dir * Math.PI / 2);
      c.globalAlpha = rider.boost > 0 ? 0.55 : 0.28;
      c.fillStyle = COLORS[rider.i]; circle(c, 0, 0, size * (rider.boost > 0 ? 1.6 : 1.1)); c.fill();
      c.globalAlpha = 1;
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(0, -size * 0.8); c.lineTo(size * 0.55, size * 0.5); c.lineTo(0, size * 0.2); c.lineTo(-size * 0.55, size * 0.5); c.closePath(); c.fill();
      c.restore();
      if (S.phase === 'ready' && rider.human) {
        c.fillStyle = COLORS[rider.i]; c.font = 'bold 18px ' + INFO.font; c.textAlign = 'center';
        c.fillText(S.level.two ? NAMES[rider.i] : 'You', (rider.x + 0.5) * size, (rider.y + (rider.y > n / 2 ? -1.4 : 2.6)) * size);
      }
    }
  }
  c.globalAlpha = 1;
  if (S.message) {
    c.fillStyle = 'rgba(8,10,28,.78)'; roundRect(c, W / 2 - 180, H / 2 - 30, 360, 56, 14); c.fill();
    c.fillStyle = '#eef0ff'; c.font = 'bold 24px ' + INFO.font; c.textAlign = 'center'; c.fillText(S.message, W / 2, H / 2 + 6);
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
  onRelease();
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.pointerId);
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
