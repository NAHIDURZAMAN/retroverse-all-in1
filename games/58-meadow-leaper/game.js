/* =========================================================
   58 · MEADOW LEAPER: game.js
   Run and jump across the meadows and bring Tansy home.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building a meadow
             → running, jumping and critters → drawing → shared shell
   ========================================================= */
'use strict';

const W = 544;
const H = 384;
const INFO = { id: 'meadow-leaper', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Pieces of meadow. Each piece is drawn from the BOTTOM up:
   rows that are not written are empty sky (12 rows in all).
     # earth    = plank (jump up through it)   ~ rotten log (falls after you stand on it)
     ^ thorns   S spring bud    M leaf that glides sideways    V leaf that rides up and down
     o seed     A golden acorn  C scarecrow (checkpoint)       H home    P start
     g grub     b burr (too prickly to stomp)   m moth         h cricket
   --------------------------------------------------------- */
const PIECES = {
  start: [
    '............',
    '..P....ooo..',
    '############',
    '############'],
  home: [
    '..ooo.........',
    '..........H...',
    '##############',
    '##############'],
  flat: [
    '...ooooo....',
    '............',
    '############',
    '############'],
  step: [
    '......ooo.....',
    '.....#####....',
    '..o.......o...',
    '##############',
    '##############'],
  pond: [
    '......oo......',
    '.....o..o.....',
    '..............',
    '#####...######',
    '#####...######'],
  widepond: [
    '.......oo.......',
    '................',
    '......====......',
    '................',
    '................',
    '####........####',
    '####........####'],
  grubs: [
    '...ooooooo....',
    '..............',
    '.......g......',
    '##############',
    '##############'],
  hill: [
    '..........ooo.....',
    '.........#####....',
    '......########....',
    '...o.#########.o..',
    '...###########....',
    '##################',
    '##################'],
  planks: [
    '.......ooo......',
    '......=====.....',
    '................',
    '................',
    '..====....====..',
    '................',
    '................',
    '################',
    '################'],
  acornHigh: [
    '.......A......',
    '..............',
    '.....=====....',
    '..............',
    '..............',
    '...===........',
    '..............',
    '..............',
    '##############',
    '##############'],
  acornPond: [
    '.......A........',
    '................',
    '................',
    '......====......',
    '................',
    '................',
    '#####......#####',
    '#####......#####'],
  acornSpring: [
    '........A.....',
    '.......ooo....',
    '......=====...',
    '..............',
    '..............',
    '..............',
    '..............',
    '....S.........',
    '##############',
    '##############'],
  thorns: [
    '.....oo....oo.....',
    '..................',
    '.....^^....^^.....',
    '##################',
    '##################'],
  burrs: [
    '....ooo.........',
    '................',
    '.........b......',
    '################',
    '################'],
  moths: [
    '.......m......',
    '....o.....o...',
    '..............',
    '..............',
    '##############',
    '##############'],
  mothPond: [
    '.......m.......',
    '...............',
    '......===......',
    '...............',
    '...............',
    '####.......####',
    '####.......####'],
  cricket: [
    '...ooo..ooo.....',
    '................',
    '......h.....h...',
    '################',
    '################'],
  glide: [
    '........oo........',
    '..................',
    '.......M..........',
    '..................',
    '####..........####',
    '####..........####'],
  lift: [
    '...........ooo....',
    '..........########',
    '..........########',
    '......V...########',
    '..........########',
    '..........########',
    '######....########',
    '######....########'],
  down: [
    '..ooo...........',
    '#####...........',
    '########..o.....',
    '###########...o.',
    '################',
    '################'],
  logs: [
    '.......ooo.......',
    '.................',
    '.....~~~~~~~.....',
    '.................',
    '.................',
    '####.........####',
    '####.........####'],
  thornbridge: [
    '......oooo......',
    '................',
    '....========....',
    '................',
    '....^^^^^^^^....',
    '################',
    '################'],
  checkpoint: [
    '..........',
    '....C.....',
    '##########',
    '##########'],
};

/* Every level is a row of pieces. sky picks the colours, par is only used for the time bonus. */
const LEVELS = [
  { name: 'Clover Field', text: 'Run with the arrows and jump. Hold jump longer to go higher.', sky: 0, par: 40, parts: 'flat step acornHigh pond checkpoint step acornPond flat acornSpring' },
  { name: 'Grub Garden', text: 'Land on a grub from above to tuck it in for a nap.', sky: 0, par: 50, parts: 'grubs step acornHigh pond checkpoint grubs hill acornPond grubs acornSpring' },
  { name: 'Lily Ponds', text: 'Ponds are wet and cold. Jump across!', sky: 0, par: 55, parts: 'pond acornPond widepond checkpoint pond acornHigh planks mothPond acornSpring widepond' },
  { name: 'Prickle Lane', text: 'Thorns and burrs sting, even from above. Leap right over them.', sky: 1, par: 55, parts: 'thorns burrs acornHigh checkpoint thornbridge grubs acornPond thorns burrs acornSpring' },
  { name: 'Moth Meadows', text: 'Bounce off a moth to reach a little further.', sky: 1, par: 60, parts: 'moths mothPond acornSpring checkpoint hill moths acornHigh mothPond moths acornPond' },
  { name: 'Gliding Leaves', text: 'Big leaves carry you over the water. Ride along.', sky: 1, par: 70, parts: 'glide step acornPond lift checkpoint down glide acornHigh lift down acornSpring' },
  { name: 'Cricket Hollow', text: 'Crickets hop high. Slip underneath or land on top.', sky: 2, par: 65, parts: 'cricket hill acornSpring thorns checkpoint cricket down acornPond cricket planks acornHigh' },
  { name: 'Rotten Logs', text: 'Old logs give way under your feet. Keep moving.', sky: 2, par: 70, parts: 'logs grubs acornPond logs checkpoint burrs logs acornHigh widepond logs acornSpring' },
  { name: 'Windy Ridge', text: 'A bit of everything, high up on the ridge.', sky: 2, par: 85, parts: 'hill glide burrs acornSpring checkpoint lift moths down logs acornPond thornbridge cricket acornHigh' },
  { name: 'The Long Way Home', text: 'The last and longest walk. The lantern is lit for you.', sky: 3, par: 115, parts: 'grubs widepond acornPond thorns glide moths checkpoint lift burrs acornSpring logs cricket checkpoint mothPond thornbridge acornHigh hill glide' },
];
const EXTRA = null;
const starRules = () => ['Reach home', 'Find all 3 golden acorns', 'Never lose a heart'];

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

/** Particles are drawn by drawGame(). */
function drawEffects() {}

/* ---------------------------------------------------------
   Building a meadow
   --------------------------------------------------------- */
const TILE = 32;                    // size of a tile
const ROWS = 12;
const PW = 20;                   // Tansy's width and height
const PH = 28;
const GRAVITY = 1700;
const RUN = 200;
const JUMP = 610;
const SPRING = 900;

/** Puts the pieces of a level side by side and returns 12 strings. */
function buildMap(level) {
  const names = ['start', ...level.parts.split(' '), 'home'];
  const rows = new Array(ROWS).fill('');
  for (const name of names) {
    const piece = PIECES[name];
    const wide = piece[0].length;
    for (let r = 0; r < ROWS; r++) rows[r] += piece[r - (ROWS - piece.length)] || '.'.repeat(wide);
  }
  return rows;
}

let S = null;

function setupLevel(level) {
  const map = buildMap(level);
  S = {
    level, map, width: map[0].length * TILE, time: 0, hearts: 3, lost: 0, score: 0, seeds: 0, acorns: 0,
    items: [], foes: [], movers: [], springs: [], checks: [], logs: {}, spawn: null, home: null, hero: null,
    buffer: 0, coyote: 0, safe: 0, wasJump: false, mouse: null,
  };
  map.forEach((line, r) => [...line].forEach((ch, c) => {
    const x = c * TILE + TILE / 2, y = r * TILE + TILE / 2;
    if (ch === 'o' || ch === 'A') S.items.push({ kind: ch === 'A' ? 'acorn' : 'seed', x, y });
    if (ch === 'P') S.spawn = { x, y: (r + 1) * TILE };
    if (ch === 'H') S.home = { x, y: (r + 1) * TILE };
    if (ch === 'C') S.checks.push({ x, y: (r + 1) * TILE });
    if (ch === 'S') S.springs.push({ x, y: (r + 1) * TILE, squash: 0 });
    if (ch === 'M' || ch === 'V') S.movers.push({ kind: ch, ox: c * TILE, oy: r * TILE, x: c * TILE, y: r * TILE, w: 3 * TILE, dx: 0, dy: 0 });
    if ('gbmh'.includes(ch)) S.foes.push({ type: ch, x, y: (r + 1) * TILE, ox: x, oy: (r + 1) * TILE, vx: ch === 'g' ? -45 : ch === 'b' ? -32 : 0, vy: 0, wait: 1, gone: false, down: 0 });
  }));
  S.totalSeeds = S.items.filter((i) => i.kind === 'seed').length;
  moveLeaves(0);
  S.hero = { x: S.spawn.x, y: S.spawn.y, vx: 0, vy: 0, face: 1, ground: true, on: -1 };
}

const tileAt = (c, r) => (r < 0 || r >= ROWS || c < 0 || c >= S.map[0].length ? (c < 0 || c >= S.map[0].length ? '#' : '.') : S.map[r][c]);
const solidAt = (x, y) => tileAt(Math.floor(x / TILE), Math.floor(y / TILE)) === '#';

/* ---------------------------------------------------------
   Running, jumping and critters
   Positions are the middle of the feet.
   --------------------------------------------------------- */
function moveLeaves() {
  for (const m of S.movers) {
    const swing = Math.sin(S.time * 1.1);
    const x = m.kind === 'M' ? m.ox + swing * 3.5 * TILE : m.ox;
    const y = m.kind === 'V' ? m.oy + swing * 2.6 * TILE : m.oy;
    m.dx = x - m.x; m.dy = y - m.y; m.x = x; m.y = y;
  }
}

/** The jump button: up, fire (Space) or a mouse held above Tansy. */
const jumpHeld = () => keys.up || keys.fire || !!(S.mouse && S.mouse.y < S.hero.y - PH - 20);

function updateGame(dt) {
  S.time += dt;
  S.safe = Math.max(0, S.safe - dt);
  moveLeaves();
  const p = S.hero;
  if (p.on >= 0) { p.x += S.movers[p.on].dx; p.y += S.movers[p.on].dy; }   // riding a leaf

  let dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (!dir && S.mouse && Math.abs(S.mouse.x - p.x) > 14) dir = Math.sign(S.mouse.x - p.x);
  const want = dir * RUN;
  p.vx += clamp(want - p.vx, -1500 * dt, 1500 * dt);
  if (dir) p.face = dir;

  // A jump pressed just before landing, or just after leaving a ledge, still counts
  const held = jumpHeld();
  if (held && !S.wasJump) S.buffer = 0.12;
  S.wasJump = held;
  S.buffer = Math.max(0, S.buffer - dt);
  S.coyote = p.ground ? 0.09 : Math.max(0, S.coyote - dt);
  if (S.buffer > 0 && S.coyote > 0) {
    p.vy = -JUMP; p.ground = false; p.on = -1; S.buffer = 0; S.coyote = 0; p.boost = false;
    sound.tone(330, 0.14, 'square', 0.07, 620);
  }
  if (!held && !p.boost && p.vy < -230) p.vy = -230;          // letting go early makes a small hop
  p.vy = Math.min(620, p.vy + GRAVITY * dt);

  moveSideways(p, dt);
  moveDown(p, dt);
  updateCrumbling(dt);
  updateFoes(dt);
  if (game.state !== 'playing') return;
  touchThings();
  if (p.y > ROWS * TILE + 40) hurt(true);
}

function moveSideways(p, dt) {
  p.x += p.vx * dt;
  const edge = p.x + Math.sign(p.vx) * PW / 2;
  if (p.vx && [p.y - 2, p.y - PH / 2, p.y - PH + 2].some((y) => solidAt(edge, y))) {
    p.x = p.vx > 0 ? Math.floor(edge / TILE) * TILE - PW / 2 - 0.01 : (Math.floor(edge / TILE) + 1) * TILE + PW / 2 + 0.01;
    p.vx = 0;
  }
  p.x = clamp(p.x, PW / 2, S.width - PW / 2);
}

function moveDown(p, dt) {
  const before = p.y;
  p.y += p.vy * dt;
  p.ground = false;
  p.on = -1;
  if (p.vy < 0) {                                              // bumping the head on earth
    const top = p.y - PH;
    if (solidAt(p.x - PW / 2 + 2, top) || solidAt(p.x + PW / 2 - 2, top)) { p.y = (Math.floor(top / TILE) + 1) * TILE + PH; p.vy = 0; }
    return;
  }
  const r = Math.floor(p.y / TILE);
  for (const x of [p.x - PW / 2 + 1, p.x + PW / 2 - 1]) {
    const c = Math.floor(x / TILE), ch = tileAt(c, r);
    const fromAbove = before <= r * TILE + 0.5;
    const key = c + ',' + r;
    if (ch === '#' || (fromAbove && ch === '=') || (fromAbove && ch === '~' && !(S.logs[key] && S.logs[key].fallen))) {
      p.y = r * TILE; p.vy = 0; p.ground = true; p.boost = false;
      if (ch === '~' && !S.logs[key]) S.logs = { ...S.logs, [key]: { t: 0.5, fallen: false } };
    }
  }
  if (!p.ground) {
    for (const [n, m] of S.movers.entries()) {
      if (p.x + PW / 2 > m.x && p.x - PW / 2 < m.x + m.w && before <= m.y - m.dy + 2 && p.y >= m.y) {
        p.y = m.y; p.vy = 0; p.ground = true; p.on = n; p.boost = false;
      }
    }
  }
}

/** Rotten logs: fall a moment after being stepped on, and grow back later. */
function updateCrumbling(dt) {
  const logs = {};
  for (const key in S.logs) {
    const l = { ...S.logs[key] };
    l.t -= dt;
    if (l.t <= 0) {
      if (l.fallen) continue;                                  // grown back
      l.fallen = true; l.t = 3;
      const [c, r] = key.split(',');
      burst(c * TILE + TILE / 2, r * TILE + 8, '#8a5a33', 6, 90, 5);
      sound.noise(0.15, 0.15, 500);
    }
    logs[key] = l;
  }
  S.logs = logs;
}

function updateFoes(dt) {
  const p = S.hero;
  for (const f of S.foes) {
    if (f.gone) { f.down += dt; continue; }
    if (f.type === 'g' || f.type === 'b') {
      const ahead = f.x + Math.sign(f.vx) * 14;
      const floor = tileAt(Math.floor(ahead / TILE), Math.floor((f.y + 4) / TILE));
      if (solidAt(ahead, f.y - 8) || !'#=~'.includes(floor) || tileAt(Math.floor(ahead / TILE), Math.floor((f.y - 8) / TILE)) === '^') f.vx = -f.vx;
      else f.x += f.vx * dt;
    } else if (f.type === 'm') {
      f.y = f.oy + Math.sin(S.time * 2 + f.ox) * 34;
      f.x = f.ox + Math.sin(S.time * 0.9 + f.ox) * 40;
    } else {
      f.wait -= dt;
      f.y += f.vy * dt;
      if (f.y < f.oy) f.vy += 900 * dt;
      else { f.y = f.oy; f.vy = 0; if (f.wait <= 0) { f.vy = -430; f.y -= 1; f.wait = 2; } }
    }
    const h = f.type === 'b' ? 20 : 18;
    if (Math.abs(f.x - p.x) < 12 + PW / 2 && p.y > f.y - h && p.y - PH < f.y) {
      if (f.type !== 'b' && p.vy > 0 && p.y < f.y - h + 14) {
        f.gone = true;
        S.score += 50;
        p.vy = jumpHeld() ? -600 : -380; p.boost = false;
        floatText('+50', f.x, f.y - 24, '#fff');
        burst(f.x, f.y - 10, '#d9b3ff', 8, 100, 4);
        sound.tone(200, 0.12, 'triangle', 0.2, 500);
      } else hurt(false, f.x);
      if (game.state !== 'playing') return;
    }
  }
}

function touchThings() {
  const p = S.hero;
  const near = (x, y, rx, ry) => Math.abs(p.x - x) < rx && y > p.y - PH - ry && y < p.y + ry;
  const got = S.items.filter((i) => near(i.x, i.y, PW / 2 + 9, 8));
  if (got.length) {
    S.items = S.items.filter((i) => !got.includes(i));
    for (const i of got) {
      if (i.kind === 'acorn') {
        S.acorns++; S.score += 200;
        floatText('Golden acorn!', i.x, i.y - 12, '#ffe066');
        [660, 880, 1320].forEach((f, n) => sound.tone(f, 0.14, 'triangle', 0.18, 0, n * 0.07));
      } else {
        S.seeds++; S.score += 10;
        sound.tone(900 + (S.seeds % 5) * 90, 0.07, 'sine', 0.14);
      }
      burst(i.x, i.y, i.kind === 'acorn' ? '#ffd23f' : '#fff7c2', 6, 80, 3);
    }
  }
  for (const s of S.springs) {
    if (p.vy >= 0 && Math.abs(p.x - s.x) < 20 && p.y > s.y - 16 && p.y <= s.y + 1) {
      p.vy = -SPRING; p.ground = false; p.boost = true; s.squash = S.time;
      sound.tone(220, 0.25, 'square', 0.1, 880);
    }
  }
  // thorns only sting the lower half of their tile
  const r = Math.floor((p.y - 6) / TILE);
  if ([p.x - PW / 2 + 4, p.x + PW / 2 - 4].some((x) => tileAt(Math.floor(x / TILE), r) === '^' && p.y > r * TILE + 18)) hurt(false, p.x + p.face * 10);
  if (game.state !== 'playing') return;
  for (const c of S.checks) {
    if (S.spawn.x < c.x && Math.abs(p.x - c.x) < 24) {
      S.spawn = { x: c.x, y: c.y };
      floatText('Checkpoint!', c.x, c.y - 50, '#ffffff');
      sound.tone(523, 0.2, 'triangle', 0.2, 784);
    }
  }
  if (near(S.home.x, S.home.y - 20, 18, 20)) win();
}

function hurt(fell, fromX) {
  if (!fell && S.safe > 0) return;
  S.hearts--;
  S.lost++;
  sound.tone(320, 0.35, 'sawtooth', 0.14, 80);
  if (S.hearts <= 0) {
    endLevel({ stars: 0, score: S.score, title: 'Tansy needs a rest', reason: 'All three hearts are gone' });
    return;
  }
  const p = S.hero;
  S.safe = 1.6;
  if (fell) {
    Object.assign(p, { x: S.spawn.x, y: S.spawn.y, vx: 0, vy: 0, ground: true, on: -1 });
  } else {
    p.vy = -330; p.vx = (p.x < fromX ? -1 : 1) * RUN; p.ground = false; p.on = -1; p.boost = true;
  }
}

const starsFor = (acorns, lost) => 1 + (acorns >= 3 ? 1 : 0) + (lost === 0 ? 1 : 0);

function win() {
  S.score += S.hearts * 100 + Math.max(0, Math.round(S.level.par - S.time)) * 10;
  endLevel({ stars: starsFor(S.acorns, S.lost), score: S.score, title: 'Home again!', reason: `${S.acorns} of 3 acorns · ${S.seeds} of ${S.totalSeeds} seeds · ${formatTime(S.time)}` });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'up' || action === 'fire') S.buffer = 0.12; }
/** Mouse or finger on the picture: hold ahead of Tansy to run there, hold above to jump. */
function onPointer(type, x, y) {
  if (type === 'up') S.mouse = null;
  else if (type === 'down' || S.mouse) S.mouse = { x: x + camera(), y };
}

const hudValues = () => [['Acorns', S.acorns + '/3'], ['Seeds', S.seeds], ['Score', S.score], ['Hearts', '♥'.repeat(Math.max(0, S.hearts))]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const SKIES = [
  { top: '#8fd3ff', low: '#e8f9ff', far: '#b5e08c', near: '#8ccb66', sun: '#fff3a0' },
  { top: '#ffb26b', low: '#ffe9c4', far: '#d9b56b', near: '#a9a84f', sun: '#fff0d0' },
  { top: '#7a7fd1', low: '#f2c4de', far: '#8d8fb8', near: '#5f7f78', sun: '#ffe3ef' },
  { top: '#18224a', low: '#4a4f8a', far: '#2f4a5c', near: '#24443f', sun: '#f4f1d0' },
];

const camera = () => clamp(S.hero.x - W * 0.4, 0, S.width - W);

function drawScenery(c, cam, sky, time) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, sky.top); g.addColorStop(1, sky.low);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = sky.sun; circle(c, W - 80, 66, 28); c.fill();
  c.fillStyle = 'rgba(255,255,255,.55)';
  for (let i = 0; i < 5; i++) {
    const x = ((i * 173 - cam * 0.12 - (reduceMotion ? 0 : time * 6)) % 700 + 700) % 700 - 70;
    const y = 40 + (i * 47) % 100;
    circle(c, x, y, 16); c.fill(); circle(c, x + 18, y - 8, 20); c.fill(); circle(c, x + 38, y, 15); c.fill();
  }
  for (const [color, speed, base, size] of [[sky.far, 0.25, 320, 130], [sky.near, 0.5, 365, 90]]) {
    c.fillStyle = color;
    const off = (cam * speed) % (size * 1.6);
    for (let x = -off - size; x < W + size * 2; x += size * 1.6) { circle(c, x, base, size); c.fill(); }
    c.fillRect(0, base, W, H - base);
  }
}

function drawTile(c, ch, x, y, above, time) {
  if (ch === '#') {
    c.fillStyle = '#a86b3c'; c.fillRect(x, y, TILE + 0.5, TILE + 0.5);
    c.fillStyle = '#8a5530'; circle(c, x + 8, y + 20, 3); c.fill(); circle(c, x + 23, y + 11, 2); c.fill();
    if (above !== '#') {
      c.fillStyle = '#4caf50'; c.fillRect(x, y, TILE + 0.5, 8);
      for (let i = 0; i < 4; i++) { circle(c, x + 4 + i * 8, y + 8, 4); c.fill(); }
      c.fillStyle = '#8ee06a'; c.fillRect(x, y, TILE + 0.5, 3);
    }
  } else if (ch === '=') {
    c.fillStyle = '#c89055'; roundRect(c, x, y, TILE, 11, 4); c.fill();
    c.fillStyle = '#7d4f2a'; c.fillRect(x + 4, y + 4, TILE - 8, 2);
  } else if (ch === '^') {
    c.fillStyle = '#5b2a4a';
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x + i * 8, y + TILE); c.lineTo(x + i * 8 + 4, y + 16); c.lineTo(x + i * 8 + 8, y + TILE); c.fill(); }
    c.fillStyle = '#ff6f91';
    for (let i = 0; i < 4; i++) { circle(c, x + i * 8 + 4, y + 18, 1.8); c.fill(); }
  } else if (ch === 'H' && time !== null) {
    c.fillStyle = '#d9824b'; circle(c, x + 16, y, 34); c.fill(); c.fillRect(x - 18, y, 68, TILE);
    c.fillStyle = '#5a3418'; circle(c, x + 16, y + 12, 15); c.fill(); c.fillRect(x + 1, y + 12, 30, 20);
    c.fillStyle = '#ffe066'; circle(c, x + 42, y - 4, 7 + (reduceMotion ? 0 : Math.sin(time * 4))); c.fill();
  }
}

function drawCritter(c, f, time) {
  if (f.gone && f.down > 0.4) return;
  c.save();
  c.translate(f.x, f.y);
  if (f.gone) c.scale(1.3, 0.35);
  const eyes = (x, y) => {
    c.fillStyle = '#fff'; circle(c, x - 4, y, 3.5); c.fill(); circle(c, x + 4, y, 3.5); c.fill();
    c.fillStyle = '#222'; circle(c, x - 4, y, 1.7); c.fill(); circle(c, x + 4, y, 1.7); c.fill();
  };
  if (f.type === 'g') {
    c.fillStyle = '#9b5de5';
    for (let i = -1; i <= 1; i++) { circle(c, i * 9, -8 - (reduceMotion ? 0 : Math.abs(Math.sin(time * 8 + i)) * 3), 8); c.fill(); }
    eyes(Math.sign(f.vx) * 8, -12);
  } else if (f.type === 'b') {
    c.fillStyle = '#7a4a21';
    c.beginPath();
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + f.x * 0.06, rr = i % 2 ? 9 : 15; c.lineTo(Math.cos(a) * rr, -12 + Math.sin(a) * rr); }
    c.fill();
    eyes(0, -13);
  } else if (f.type === 'm') {
    const flap = reduceMotion ? 8 : 6 + Math.sin(time * 18) * 5;
    c.fillStyle = '#ffd6e7';
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 13, -14, 10, flap, s * 0.5, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#e26d9b'; c.beginPath(); c.ellipse(0, -9, 8, 10, 0, 0, Math.PI * 2); c.fill();
    eyes(0, -12);
  } else {
    c.strokeStyle = '#1d6f8c'; c.lineWidth = 4; c.beginPath();
    for (const s of [-1, 1]) { c.moveTo(s * 6, -8); c.lineTo(s * 16, -15); c.lineTo(s * 14, 0); }
    c.stroke();
    c.fillStyle = '#37b6d9'; circle(c, 0, -10, 10); c.fill();
    eyes(0, -14);
  }
  c.restore();
}

/** Tansy: a little seed sprite with a leaf on the head and orange boots. */
function drawHero(c, p, time) {
  if (S.safe > 0 && Math.floor(time * 10) % 2 === 0 && !reduceMotion) return;
  c.save();
  c.translate(p.x, p.y);
  c.scale(p.face, 1);
  const step = p.ground && Math.abs(p.vx) > 20 && !reduceMotion ? Math.sin(time * 18) * 4 : 0;
  c.fillStyle = '#e8702a';
  roundRect(c, -10 + step, -7, 9, 7, 3); c.fill();
  roundRect(c, 1 - step, -7, 9, 7, 3); c.fill();
  c.fillStyle = '#19a7a0'; c.beginPath(); c.ellipse(0, -16, 12, 12, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#d9fff6'; c.beginPath(); c.ellipse(3, -12, 7, 6, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#123'; circle(c, 2, -19, 2.3); c.fill(); circle(c, 9, -19, 2.3); c.fill();
  c.strokeStyle = '#2c7a2c'; c.lineWidth = 2; c.beginPath(); c.moveTo(-2, -27); c.quadraticCurveTo(-3, -34, 2, -35); c.stroke();
  c.fillStyle = '#7ed957'; c.beginPath(); c.ellipse(-6, -35 + (p.ground ? 0 : 3), 10, 5, p.ground ? -0.35 : 0.35, 0, Math.PI * 2); c.fill();
  c.restore();
}

function drawGame(c, time) {
  const cam = camera();
  const sky = SKIES[S.level.sky];
  drawScenery(c, cam, sky, time);
  // water at the bottom: only seen where there is no ground
  c.fillStyle = '#2f86c9'; c.fillRect(0, H - 22, W, 22);
  c.fillStyle = 'rgba(255,255,255,.5)';
  for (let x = -((cam + (reduceMotion ? 0 : time * 20)) % 40); x < W; x += 40) c.fillRect(x, H - 20, 18, 3);
  c.save();
  c.translate(-Math.round(cam), 0);
  const first = Math.floor(cam / TILE) - 2, last = first + Math.ceil(W / TILE) + 4;
  for (let col = Math.max(0, first); col <= Math.min(S.map[0].length - 1, last); col++) {
    for (let r = 0; r < ROWS; r++) {
      const ch = S.map[r][col];
      if (ch === '~') {
        const l = S.logs[col + ',' + r];
        if (!l || !l.fallen) {
          const shake = l && !reduceMotion ? Math.sin(time * 50) * 2 : 0;
          c.fillStyle = '#7b5236'; roundRect(c, col * TILE + shake, r * TILE, TILE - 1, 13, 6); c.fill();
          c.fillStyle = '#d6a878'; circle(c, col * TILE + shake + 7, r * TILE + 6.5, 4); c.fill();
        }
      } else if (ch !== 'H') drawTile(c, ch, col * TILE, r * TILE, r ? S.map[r - 1][col] : '.', time);
    }
  }
  drawTile(c, 'H', S.home.x - TILE / 2, S.home.y - TILE, '.', time);
  for (const k of S.checks) {
    const lit = S.spawn.x >= k.x;
    c.fillStyle = '#7b5236'; c.fillRect(k.x - 2, k.y - 44, 4, 44); c.fillRect(k.x - 14, k.y - 34, 28, 4);
    c.fillStyle = '#f2d06b'; circle(c, k.x, k.y - 46, 8); c.fill();
    c.fillStyle = lit ? '#ef476f' : '#8d99ae';
    c.beginPath(); c.moveTo(k.x - 10, k.y - 52); c.lineTo(k.x, k.y - 66); c.lineTo(k.x + 10, k.y - 52); c.fill();
  }
  for (const s of S.springs) {
    const up = S.time - s.squash < 0.25 && s.squash ? 22 : 13;
    c.fillStyle = '#2c7a2c'; c.fillRect(s.x - 3, s.y - up, 6, up);
    c.fillStyle = '#ff5fa2'; c.beginPath(); c.ellipse(s.x, s.y - up, 17, 7, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffd1e4'; c.beginPath(); c.ellipse(s.x, s.y - up - 3, 9, 3, 0, 0, Math.PI * 2); c.fill();
  }
  for (const m of S.movers) {
    c.fillStyle = '#3f9d4a'; roundRect(c, m.x, m.y, m.w, 13, 7); c.fill();
    c.fillStyle = '#b9f28c'; c.fillRect(m.x + 8, m.y + 5, m.w - 16, 2);
  }
  for (const i of S.items) {
    const bob = reduceMotion ? 0 : Math.sin(time * 4 + i.x) * 2;
    if (i.kind === 'seed') {
      c.fillStyle = '#fff'; circle(c, i.x, i.y + bob, 6); c.fill();
      c.fillStyle = '#e0a800'; circle(c, i.x, i.y + bob, 2.5); c.fill();
    } else {
      c.fillStyle = 'rgba(255,230,100,.45)'; circle(c, i.x, i.y + bob, 16); c.fill();
      c.fillStyle = '#ffc21a'; c.beginPath(); c.ellipse(i.x, i.y + bob + 3, 8, 10, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#9c6200'; roundRect(c, i.x - 10, i.y + bob - 10, 20, 8, 4); c.fill(); c.fillRect(i.x - 1, i.y + bob - 14, 3, 5);
    }
  }
  for (const f of S.foes) drawCritter(c, f, time);
  drawHero(c, S.hero, time);
  // particles and words live in the meadow, so they are drawn here, with the camera
  drawWorldEffects(c);
  c.restore();
}

function drawWorldEffects(c) {
  for (const p of particles) {
    c.globalAlpha = clamp(p.life / p.max, 0, 1);
    c.fillStyle = p.color;
    c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  c.font = 'bold 16px ' + INFO.font;
  c.textAlign = 'center';
  for (const f of floaters) {
    c.globalAlpha = clamp(f.life * 2, 0, 1);
    c.lineWidth = 3; c.strokeStyle = '#234'; c.strokeText(f.text, f.x, f.y);
    c.fillStyle = f.color; c.fillText(f.text, f.x, f.y);
  }
  c.globalAlpha = 1;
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
