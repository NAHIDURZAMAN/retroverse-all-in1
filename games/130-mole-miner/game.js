/* =========================================================
   130 · MOLE MINER: game.js
   Dig tunnels, collect every crystal, and use boulders and
   loose earth against the beetles that follow you.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 levels → 2 helpers and sound → 3 the mine
             → 4 mole, beetles and boulders → 5 drawing
             → 6 shared shell (saving, screens, input, loop)
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'mole-miner', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Levels: 11 columns × 14 rows
     # soil · - tunnel · X granite · o crystal (in soil)
     O boulder · M your start · b beetle · w grub (digs too)
   speed: beetles (tiles/s) · wits: how often they head for you · par: seconds
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Shaft', text: 'Arrows dig. Collect every crystal. Beetles only walk in tunnels.', speed: 2.0, wits: 0.35, par: 28, map: [
    '###########', '##o#####o##', '###########', '####M------', '###########', '##o#####o##', '###########', '###########', '#---b######', '###########', '###########', '##o#####o##', '###########', '###########'] },
  { name: 'Loose Rocks', text: 'Dig under a boulder and it falls. Drop one on a beetle!', speed: 2.2, wits: 0.45, par: 32, map: [
    '###########', '#o##O#O##o#', '###########', '#####M#####', '###########', '##O#####O##', '###########', '##-##o##-##', '##b#####-##', '##-#####b##', '###########', '#o###O###o#', '#####o#####', '###########'] },
  { name: 'Back Fill', text: 'Space throws soil back into a tunnel and buries a beetle. Digging refills your paws.', speed: 2.4, wits: 0.6, par: 35, map: [
    '###########', '#o###o###o#', '###########', '##---M---##', '##-#####-##', '##-##o##-##', '##-#####-##', '##b-----b##', '###########', '###########', '#o##O#O##o#', '###########', '##o##o##o##', '###########'] },
  { name: 'Granite Ribs', text: 'Granite cannot be dug. Find your way between the ribs.', speed: 2.5, wits: 0.55, par: 45, map: [
    '###########', '#o##O#O##o#', '###########', 'XXX##M##XXX', '###########', '#o#XXXXX#o#', '###########', '##-------##', '##b##o##b##', '##-------##', 'XXX#####XXX', '#####o#####', '#o##O#O##o#', '###########'] },
  { name: 'The Grub', text: 'The pink grub eats its own tunnels. Nowhere stays safe for long.', speed: 2.6, wits: 0.6, par: 40, map: [
    '###########', '#o##O####o#', '###########', '#####M#####', '##O#####O##', '###########', '#o##XoX##o#', '###########', '#---b######', '###########', '######w---#', '#o#O###O#o#', '###########', '#####o#####'] },
  { name: 'Crystal Vault', text: 'A rich room with a granite lid. Mind the guards.', speed: 2.8, wits: 0.6, par: 40, map: [
    '###########', '##O##M##O##', '###########', '#XXXX#XXXX#', '#X#o###o#X#', '#X##o#o##X#', '#---b#b---#', '#X##o#o##X#', '#X#o###o#X#', '#XXXX#XXXX#', '###########', '##O#####O##', '#o#######o#', '######b---#'] },
  { name: 'Rockfall Row', text: 'Boulders everywhere. Look up before you dig.', speed: 2.9, wits: 0.6, par: 40, map: [
    '###########', '#OOO###OOO#', '#ooo###ooo#', '#####M#####', '##O#O#O#O##', '###########', '#---b#b---#', '###########', '#O#O#O#O#O#', '#o#o###o#o#', '###########', '#---b######', '##o#####o##', '###########'] },
  { name: 'Twin Grubs', text: 'Two grubs chew from both sides.', speed: 3.0, wits: 0.6, par: 45, map: [
    '###########', '#o##O#O##o#', '###########', '##---M---##', '###########', '#O#######O#', '#o##XXX##o#', '###########', '#-w-###-w-#', '###########', '##O##o##O##', '#o#######o#', '######b----', '##o#####o##'] },
  { name: 'Deep Hive', text: 'Many tunnels, many legs. Keep a paw of soil ready.', speed: 3.1, wits: 0.6, par: 45, map: [
    '###########', '#o##O#O##o#', '#####M#####', '###########', '#---------#', '#-##o#o##-#', '#b##-#-##b#', '#-##o#o##-#', '#----b----#', '###########', '#O##O#O##O#', '#o##o#o##o#', '###########', '#####o#####'] },
  { name: 'The Old Motherlode', text: 'Every crystal the old miners left behind. Good luck, mole.', speed: 3.3, wits: 0.65, par: 55, map: [
    'o####M####o', '#O#O###O#O#', '#o#o###o#o#', '##XX###XX##', '#---b#b---#', '###########', '#O#oXoXo#O#', '###########', '#-w-----w-#', '###########', '#XX#O#O#XX#', '#o##o#o##o#', '#---b######', 'o####o####o'] },
];
const EXTRA = null;
const starRules = (level) => ['Collect every crystal', 'Never lose a life', `Finish in ${formatTime(level.par)} or faster`];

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
   3. The mine
   --------------------------------------------------------- */
const COLS = 11;
const ROWS = 14;
const TILE = 42;                     // tile size
const LEFT = (W - COLS * TILE) / 2;
const TOP = 90;
const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const MOLE_WALK = 4.6;            // tiles per second in a tunnel
const MOLE_DIG = 3.4;             // and while digging
const FALL = 8;                   // boulders, tiles per second
let S = null;

const inside = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
const cellAt = (c, r) => (inside(c, r) ? S.grid[r][c] : 'X');
const boulderAt = (c, r) => S.boulders.find((b) => b.c === c && Math.round(b.y) === r);
const walker = (c, r, speed) => ({ c, r, tc: c, tr: r, t: 0, moving: false, speed, x: c, y: r });

function setupLevel(level) {
  S = {
    level, grid: [], boulders: [], foes: [], ore: 0, loads: 1, dug: 0, lives: 3, lost: 0, score: 0, time: 0,
    safe: 1.5, face: 'down', want: null, queued: null, touchDir: null, start: null, mole: null,
  };
  level.map.forEach((line, r) => {
    S.grid.push([...line].map((ch, c) => {
      if (ch === 'M') { S.start = [c, r]; return '-'; }
      if (ch === 'b' || ch === 'w') { S.foes.push({ ...walker(c, r, level.speed * (ch === 'w' ? 0.6 : 1)), type: ch, home: [c, r], away: 0, dead: false, last: null }); return '-'; }
      if (ch === 'O') { S.boulders.push({ c, r, y: r, state: 'rest', wait: 0 }); return '-'; }
      if (ch === 'o') S.ore++;
      return ch;
    }));
  });
  S.mole = walker(...S.start, MOLE_WALK);
}

/* ---------------------------------------------------------
   4. Mole, beetles and boulders
   --------------------------------------------------------- */
/** Moves a walker towards its next tile. Returns true when it has just arrived. */
function step(w, dt) {
  if (!w.moving) return false;
  w.t += w.speed * dt;
  const done = w.t >= 1;
  if (done) { w.c = w.tc; w.r = w.tr; w.t = 0; w.moving = false; }
  w.x = lerp(w.c, w.tc, w.t);
  w.y = lerp(w.r, w.tr, w.t);
  return done;
}

function goTo(w, c, r) { w.tc = c; w.tr = r; w.t = 0; w.moving = true; }

function wantedDir() {
  if (S.want && keys[S.want]) return S.want;
  const held = Object.keys(DIRS).find((d) => keys[d]);
  return held || S.touchDir || S.queued;
}

function moveMole(dt) {
  const m = S.mole;
  if (m.moving) {
    // Turning straight back is allowed in the middle of a step
    const d = wantedDir();
    if (d && m.tc - m.c === -DIRS[d][0] && m.tr - m.r === -DIRS[d][1] && !boulderAt(m.c, m.r)) {
      [m.c, m.tc, m.r, m.tr] = [m.tc, m.c, m.tr, m.r];
      m.t = 1 - m.t;
      S.face = d;
    }
    step(m, dt);
    if (m.moving) return;
  }
  const d = wantedDir();
  if (!d) return;
  S.queued = null;
  S.face = d;
  const [dc, dr] = DIRS[d];
  const c = m.c + dc;
  const r = m.r + dr;
  if (!inside(c, r) || cellAt(c, r) === 'X') return;
  const rock = boulderAt(c, r);
  if (rock) {
    // A resting boulder can be shoved sideways into an empty tunnel
    if (dr || rock.state !== 'rest' || cellAt(c + dc, r) !== '-' || boulderAt(c + dc, r) || S.foes.some((f) => !f.dead && Math.round(f.x) === c + dc && Math.round(f.y) === r)) return;
    rock.c = c + dc;
    sound.noise(0.15, 0.3, 300);
  }
  m.speed = cellAt(c, r) === '-' ? MOLE_WALK : MOLE_DIG;
  goTo(m, c, r);
  dig(c, r);
}

function dig(c, r) {
  const was = S.grid[r][c];
  if (was === '-') return;
  S.grid[r][c] = '-';
  burst(LEFT + c * TILE + TILE / 2, TOP + r * TILE + TILE / 2, '#c98b52', 6, 90, 4);
  if (++S.dug % 4 === 0 && S.loads < 3) { S.loads++; floatText('+1 soil', LEFT + c * TILE + TILE / 2, TOP + r * TILE, '#ffe2b0'); }
  if (was === 'o') {
    S.ore--;
    S.score += 100;
    floatText('+100', LEFT + c * TILE + TILE / 2, TOP + r * TILE + 8, '#7ff5e0');
    burst(LEFT + c * TILE + TILE / 2, TOP + r * TILE + TILE / 2, '#7ff5e0', 12, 150, 4);
    sound.tone(880, 0.14, 'sine', 0.2, 1320);
    if (S.ore === 0) {
      S.score += S.lives * 200 + Math.max(0, Math.round(S.level.par - S.time)) * 10;
      endLevel({ stars: starsFor(S.lost, S.time, S.level.par), score: S.score, title: 'Pockets full!', reason: `Every crystal in ${formatTime(S.time)}` });
    }
  } else sound.noise(0.06, 0.12, 500);
}

/** The tunnel tile next to the mole that a kick of soil would go into (or null). */
function fillTarget() {
  const m = S.mole;
  const c = m.moving && m.t > 0.5 ? m.tc : m.c;
  const r = m.moving && m.t > 0.5 ? m.tr : m.r;
  const back = { left: 'right', right: 'left', up: 'down', down: 'up' }[S.face];
  const open = [back, S.face, ...Object.keys(DIRS)]
    .map((d) => [c + DIRS[d][0], r + DIRS[d][1]])
    .filter(([x, y]) => cellAt(x, y) === '-' && !boulderAt(x, y) && !(x === m.c && y === m.r) && !(m.moving && x === m.tc && y === m.tr));
  return open.find(([x, y]) => S.foes.some((f) => !f.dead && foeOn(f, x, y))) || open[0] || null;
}

const foeOn = (f, c, r) => Math.abs(f.x - c) < 0.75 && Math.abs(f.y - r) < 0.75;

function fill() {
  const at = S.loads > 0 && fillTarget();
  if (!at) { sound.tone(160, 0.08, 'square', 0.08); return; }
  const [c, r] = at;
  S.loads--;
  S.grid[r][c] = '#';
  sound.noise(0.25, 0.35, 450);
  burst(LEFT + c * TILE + TILE / 2, TOP + r * TILE + TILE / 2, '#c98b52', 16, 120, 5);
  for (const f of S.foes) {
    if (f.dead) continue;
    if (foeOn(f, c, r)) { squash(f, 200, 8); continue; }
    if (f.moving && f.tc === c && f.tr === r) { [f.tc, f.tr] = [f.c, f.r]; f.c = c; f.r = r; f.t = 1 - f.t; }   // turns back
  }
}

/** A beetle is out of the way: for good under a boulder, for a while under soil. */
function squash(f, points, away) {
  f.dead = true;
  f.away = away;
  S.score += points;
  floatText('+' + points, LEFT + f.x * TILE + TILE / 2, TOP + f.y * TILE, '#ffd166');
  burst(LEFT + f.x * TILE + TILE / 2, TOP + f.y * TILE + TILE / 2, f.type === 'w' ? '#ff9ecb' : '#b79cff', 14, 150, 4);
  sound.tone(220, 0.2, 'sawtooth', 0.12, 60);
}

/** Which way a beetle goes next: usually the shortest way to the mole. */
function chooseStep(f) {
  const digger = f.type === 'w';
  const free = (c, r) => inside(c, r) && cellAt(c, r) !== 'X' && !boulderAt(c, r) && (cellAt(c, r) === '-' || (digger && cellAt(c, r) === '#'));
  const options = Object.values(DIRS).map(([dc, dr]) => [f.c + dc, f.r + dr]).filter(([c, r]) => free(c, r));
  if (!options.length) return null;
  if (random() < S.level.wits) {
    const goal = S.mole.moving ? [S.mole.tc, S.mole.tr] : [S.mole.c, S.mole.r];
    const seen = new Set([f.c + ',' + f.r]);
    let edge = options.map((o) => ({ at: o, first: o }));
    edge.forEach((e) => seen.add(e.at + ''));
    while (edge.length) {
      const next = [];
      for (const e of edge) {
        if (e.at[0] === goal[0] && e.at[1] === goal[1]) return e.first;
        for (const [dc, dr] of Object.values(DIRS)) {
          const c = e.at[0] + dc;
          const r = e.at[1] + dr;
          if (!seen.has(c + ',' + r) && free(c, r)) { seen.add(c + ',' + r); next.push({ at: [c, r], first: e.first }); }
        }
      }
      edge = next;
    }
  }
  const ahead = options.filter(([c, r]) => !(f.last && c === f.last[0] && r === f.last[1]));
  return pick(ahead.length ? ahead : options);
}

function moveFoe(f, dt) {
  if (f.dead) {
    if (f.away > 0 && (f.away -= dt) <= 0) {
      const [c, r] = f.home;
      if (boulderAt(c, r) || Math.abs(c - S.mole.x) + Math.abs(r - S.mole.y) < 4) { f.away = 1; return; }
      S.grid[r][c] = S.grid[r][c] === 'o' ? 'o' : '-';
      Object.assign(f, walker(c, r, f.speed), { dead: false, last: null });
    }
    return;
  }
  if (S.safe > 0) return;
  if (!f.moving) {
    const to = chooseStep(f);
    if (!to) return;
    f.last = [f.c, f.r];
    goTo(f, ...to);
    if (S.grid[to[1]][to[0]] === '#') S.grid[to[1]][to[0]] = '-';
  }
  step(f, dt);
}

function moveBoulder(b, dt) {
  const r = Math.round(b.y);
  const open = (row) => cellAt(b.c, row) === '-' && !S.boulders.some((o) => o !== b && o.c === b.c && Math.round(o.y) === row);
  if (b.state === 'rest') {
    if (open(r + 1)) { b.state = 'wobble'; b.wait = 0.75; sound.tone(90, 0.3, 'triangle', 0.2); }
    return;
  }
  if (b.state === 'wobble') {
    if ((b.wait -= dt) > 0) return;
    if (!open(r + 1)) { b.state = 'rest'; return; }
    b.state = 'fall';
  }
  const next = Math.floor(b.y) + 1;
  b.y += FALL * dt;
  for (const f of S.foes) if (!f.dead && Math.abs(f.x - b.c) < 0.7 && f.y > b.y - 0.3 && f.y < b.y + 0.85) squash(f, 500, 0);
  if (S.safe <= 0 && Math.abs(S.mole.x - b.c) < 0.6 && S.mole.y > b.y + 0.2 && S.mole.y < b.y + 0.8) loseLife('A boulder landed on you');
  if (b.y >= next - 1e-6) {
    b.y = next;
    // It stops here if it cannot go on, or if the mole has only just got out from below
    if (!open(next + 1)) { b.state = 'rest'; b.r = next; sound.noise(0.2, 0.4, 200); crumbleIfSealing(b); }
  }
}

/** Fair play: a boulder that would wall off a crystal for ever breaks to pieces instead. */
function crumbleIfSealing(rock) {
  const seen = new Set([S.mole.c + ',' + S.mole.r]);
  const todo = [[S.mole.c, S.mole.r]];
  while (todo.length) {
    const [c, r] = todo.pop();
    for (const [dc, dr] of Object.values(DIRS)) {
      const x = c + dc;
      const y = r + dr;
      if (!seen.has(x + ',' + y) && cellAt(x, y) !== 'X' && !boulderAt(x, y)) { seen.add(x + ',' + y); todo.push([x, y]); }
    }
  }
  if (S.grid.every((row, r) => row.every((v, c) => v !== 'o' || seen.has(c + ',' + r)))) return;
  S.boulders.splice(S.boulders.indexOf(rock), 1);
  burst(LEFT + rock.c * TILE + TILE / 2, TOP + rock.y * TILE + TILE / 2, '#a8a29e', 20, 160, 5);
}

function loseLife(why) {
  if (game.state !== 'playing' || S.safe > 0) return;
  S.lives--;
  S.lost++;
  sound.tone(330, 0.5, 'triangle', 0.25, 70);
  burst(LEFT + S.mole.x * TILE + TILE / 2, TOP + S.mole.y * TILE + TILE / 2, '#ffd9a0', 20, 170, 4);
  if (S.lives <= 0) { endLevel({ stars: 0, score: S.score, title: 'Out of lamps', reason: `${why}. Crystals left: ${S.ore}` }); return; }
  floatText(why, W / 2, TOP - 14, '#ffd9a0');
  S.safe = 2;
  let [c, r] = S.start;
  if (boulderAt(c, r)) S.boulders.splice(S.boulders.indexOf(boulderAt(c, r)), 1);
  S.grid[r][c] = '-';
  S.mole = walker(c, r, MOLE_WALK);
  S.queued = S.touchDir = null;
  for (const f of S.foes) {
    if (f.dead) continue;
    [c, r] = f.home;
    if (!boulderAt(c, r)) { S.grid[r][c] = S.grid[r][c] === 'o' ? 'o' : '-'; Object.assign(f, walker(c, r, f.speed), { last: null }); }
  }
}

function updateGame(dt) {
  S.time += dt;
  S.safe = Math.max(0, S.safe - dt);
  moveMole(dt);
  if (game.state !== 'playing') return;
  for (const b of [...S.boulders]) moveBoulder(b, dt);
  for (const f of S.foes) {
    moveFoe(f, dt);
    if (!f.dead && S.safe <= 0 && Math.hypot(f.x - S.mole.x, f.y - S.mole.y) < 0.6) loseLife('A beetle caught you');
  }
}

const starsFor = (lost, time, par) => 1 + (lost === 0 ? 1 : 0) + (time <= par ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  if (action === 'fire') { fill(); return; }
  S.want = S.queued = action;
}
function onPointer(type, x, y) {
  if (type === 'up') { S.touchDir = null; return; }
  if (type === 'move' && !S.touchDir) return;
  const dx = (x - LEFT) / TILE - S.mole.x - 0.5;
  const dy = (y - TOP) / TILE - S.mole.y - 0.5;
  if (Math.abs(dx) < 0.4 && Math.abs(dy) < 0.4) { if (type === 'down') fill(); return; }
  S.touchDir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  if (type === 'down') S.queued = S.touchDir;
}

const hudValues = () => [['Crystals', S.ore], ['Time', formatTime(S.time)], ['Soil', S.loads], ['Lives', S.lives]];

/* ---------------------------------------------------------
   5. Drawing
   --------------------------------------------------------- */
const STRATA = ['#9c5b34', '#8a4c2e', '#784029', '#663526', '#552c24'];

function drawCell(c, col, row) {
  const x = LEFT + col * TILE;
  const y = TOP + row * TILE;
  const v = S.grid[row][col];
  if (v === '-') { c.fillStyle = '#231412'; c.fillRect(x, y, TILE, TILE); return; }
  c.fillStyle = v === 'X' ? '#575261' : STRATA[Math.min(4, Math.floor(row / 3))];
  c.fillRect(x, y, TILE, TILE);
  if (v === 'X') {
    c.fillStyle = '#7b7589'; roundRect(c, x + 4, y + 4, TILE - 8, TILE - 8, 8); c.fill();
    c.fillStyle = '#948ea3'; c.fillRect(x + 10, y + 10, 12, 4); c.fillRect(x + 24, y + 26, 8, 4);
    return;
  }
  c.fillStyle = 'rgba(255,220,170,.16)';
  for (let i = 0; i < 5; i++) c.fillRect(x + ((col * 17 + row * 11 + i * 23) % 36) + 2, y + ((col * 7 + row * 29 + i * 13) % 36) + 2, 3, 3);
  if (v === 'o') {
    c.fillStyle = '#2fd6c3';
    c.beginPath(); c.moveTo(x + 21, y + 8); c.lineTo(x + 33, y + 20); c.lineTo(x + 26, y + 34); c.lineTo(x + 15, y + 34); c.lineTo(x + 9, y + 20); c.closePath(); c.fill();
    c.fillStyle = '#c9fff6'; c.beginPath(); c.moveTo(x + 21, y + 8); c.lineTo(x + 24, y + 21); c.lineTo(x + 9, y + 20); c.closePath(); c.fill();
  }
}

function drawMole(c, time) {
  const m = S.mole;
  c.save();
  if (S.safe > 0 && !reduceMotion && Math.floor(time * 8) % 2) c.globalAlpha = 0.4;
  c.save();
  c.translate(LEFT + m.x * TILE + TILE / 2, TOP + m.y * TILE + TILE / 2);
  if (S.face === 'left') c.scale(-1, 1);
  c.rotate(S.face === 'up' ? -Math.PI / 2 : S.face === 'down' ? Math.PI / 2 : 0);
  c.fillStyle = '#6f6a86'; circle(c, -2, 0, 17); c.fill();
  c.fillStyle = '#ffb3a7'; circle(c, 15, 0, 6); c.fill();                    // nose
  for (const s of [-1, 1]) { circle(c, 4, s * 15, 4.5); c.fill(); }            // paws
  c.fillStyle = '#1b1020'; circle(c, 8, -6, 2.5); c.fill(); circle(c, 8, 6, 2.5); c.fill();
  c.fillStyle = '#ffd166'; c.beginPath(); c.arc(-3, 0, 11, Math.PI / 2, Math.PI * 1.5); c.fill();
  c.fillStyle = '#fff6cc'; circle(c, -3, 0, 4); c.fill();
  c.restore();
  c.restore();
}

function drawFoe(c, f, time) {
  if (f.dead) return;
  const x = LEFT + f.x * TILE + TILE / 2;
  const y = TOP + f.y * TILE + TILE / 2;
  const wig = reduceMotion ? 0 : Math.sin(time * 12 + f.home[0]) * 3;
  if (f.type === 'w') {
    c.fillStyle = '#ff8fc4';
    for (let i = 2; i >= 0; i--) { circle(c, x - 9 + i * 9, y + (i % 2 ? wig : -wig) / 2, 10); c.fill(); }
    c.fillStyle = '#35102a'; circle(c, x + 7, y - 4, 2.5); c.fill(); circle(c, x + 13, y - 4, 2.5); c.fill();
    return;
  }
  c.strokeStyle = '#d9c8ff'; c.lineWidth = 2.5; c.beginPath();
  for (const s of [-1, 1]) for (const k of [-8, 0, 8]) { c.moveTo(x + s * 9, y + k); c.lineTo(x + s * 18, y + k + wig * s); }
  c.stroke();
  c.fillStyle = '#8f5cf2'; c.beginPath(); c.ellipse(x, y, 13, 15, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#4b2a91'; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y + 14); c.stroke();
  c.fillStyle = '#fff'; circle(c, x - 5, y - 8, 4); c.fill(); circle(c, x + 5, y - 8, 4); c.fill();
  c.fillStyle = '#240b3d'; circle(c, x - 5, y - 8, 2); c.fill(); circle(c, x + 5, y - 8, 2); c.fill();
}

function drawBoulder(c, b, time) {
  const shake = b.state === 'wobble' && !reduceMotion ? Math.sin(time * 45) * 2.5 : 0;
  const x = LEFT + b.c * TILE + TILE / 2 + shake;
  const y = TOP + b.y * TILE + TILE / 2;
  c.fillStyle = '#b9b0a6';
  c.beginPath(); c.moveTo(x - 18, y + 8); c.lineTo(x - 14, y - 12); c.lineTo(x + 2, y - 19); c.lineTo(x + 17, y - 8); c.lineTo(x + 18, y + 12); c.lineTo(x + 2, y + 19); c.lineTo(x - 13, y + 17); c.closePath(); c.fill();
  c.strokeStyle = b.state === 'wobble' ? '#ffd166' : '#6b625a'; c.lineWidth = 2.5; c.stroke();
  c.beginPath(); c.moveTo(x - 6, y - 8); c.lineTo(x + 1, y); c.lineTo(x - 3, y + 9); c.stroke();
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, TOP);
  sky.addColorStop(0, '#2a2350'); sky.addColorStop(1, '#f08a5d');
  c.fillStyle = sky; c.fillRect(0, 0, W, TOP);
  c.fillStyle = '#1b0f10'; c.fillRect(0, TOP, W, H - TOP);
  c.fillStyle = '#fff2c4'; circle(c, 406, 36, 16); c.fill();
  c.fillStyle = '#3f6b3a'; c.fillRect(0, TOP - 10, W, 10);
  c.fillStyle = '#fff6df'; c.font = 'bold 26px ' + INFO.font; c.textAlign = 'left'; c.fillText('MOLE MINER', 20, 44);
  for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) drawCell(c, col, r);
  // The kick of soil would go here
  const at = S.loads > 0 && game.state === 'playing' && fillTarget();
  if (at) { c.strokeStyle = 'rgba(255,226,176,.6)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.strokeRect(LEFT + at[0] * TILE + 3, TOP + at[1] * TILE + 3, TILE - 6, TILE - 6); c.setLineDash([]); }
  S.boulders.forEach((b) => drawBoulder(c, b, time));
  S.foes.forEach((f) => drawFoe(c, f, time));
  drawMole(c, time);
}

/* ---------------------------------------------------------
   6. Shared shell. Saving: unlocked level, stars and best score per level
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
