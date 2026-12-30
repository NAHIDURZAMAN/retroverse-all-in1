/* =========================================================
   79 · SANDGLASS PALACE: game.js
   Climb, leap and hang through a sleeping palace before the
   sand runs out. Ledges, loose stones, spikes, blades and
   pressure plates. Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the palace
             → moves → traps and time → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 600;
const INFO = { id: 'sandglass-palace', font: 'Georgia, "Noto Serif", "Times New Roman", serif' };

/* ---------------------------------------------------------
   Levels, one letter per square
     # stone · . air · S you · E the way out · * golden scarab · + water jar (health)
     ~ loose stone (falls) · ^ spikes · Y spikes that rise and sink · X blade
     1 2 pressure plates · A B the gates they open
   time: seconds of sand · gate: seconds a gate stays open (0 = for good)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'The Outer Wall', text: 'Walk, climb, and jump up to catch a ledge. Press up to pull yourself over.', time: 45, gate: 0, map: [
    '##################',
    '#................#',
    '#..............E.#',
    '#..........#######',
    '#.......*..#######',
    '#.....############',
    '#.S..#############',
    '##################'] },
  { name: 'Broken Walkway', text: 'Run first, then jump: a running leap goes further. Mind the pits.', time: 45, gate: 0, map: [
    '########################',
    '#......................#',
    '#............*.........#',
    '#.S..................E.#',
    '#####..###..####...#####',
    '#####..###..####...#####',
    '#####^^###^^####^^^#####',
    '########################'] },
  { name: 'Loose Stones', text: 'Cracked stones give way. Do not stop on them.', time: 45, gate: 0, map: [
    '############################',
    '#...........*..............#',
    '#.S.........##..........E..#',
    '#####~~~~~####~~~~~~########',
    '#####.....####......########',
    '#####^^^^^####^^^^^^########',
    '############################'] },
  { name: 'The Stair Tower', text: 'Ledge after ledge, up to the roof. Press down at an edge to climb down.', time: 60, gate: 0, map: [
    '##############',
    '#............#',
    '#.E..........#',
    '######.......#',
    '#..........*.#',
    '#.....########',
    '#............#',
    '######.......#',
    '#............#',
    '#.....########',
    '#.S..........#',
    '##############'] },
  { name: 'Spike Garden', text: 'Some spikes sleep in the floor and wake again. Watch their rhythm.', time: 60, gate: 0, map: [
    '############################',
    '#..........................#',
    '#...................*......#',
    '#...................##.....#',
    '#.S.....^..Y..^^..Y.##.+Y.E#',
    '############################'] },
  { name: 'Gate of Brass', text: 'A pressure plate opens the brass gate. Find it, high above.', time: 75, gate: 0, map: [
    '########################',
    '#.............#........#',
    '#1............#........#',
    '#####.........#..*.....#',
    '#......###....#..##....#',
    '#.S...........A......E.#',
    '########################'] },
  { name: 'Falling Blades', text: 'The blades snap shut in turn. Wait, then go.', time: 60, gate: 0, map: [
    '##############################',
    '#...........*................#',
    '#..........##................#',
    '#.S....X....X...X....X..X..E.#',
    '########..######..############',
    '########^^######^^############',
    '##############################'] },
  { name: 'The Sand Gate', text: 'This gate only stays open a few breaths. Press the plate, then run!', time: 60, gate: 7, map: [
    '##############################',
    '#.................#..........#',
    '#.................#..........#',
    '#.S..1.......^....A....*...E.#',
    '######..##..########..########',
    '######^^##^^########^^########',
    '##############################'] },
  { name: 'The Deep Vault', text: 'Down into the dark. Climb down where you can: long falls hurt.', time: 75, gate: 0, map: [
    '##################',
    '#.S..............#',
    '######~~.........#',
    '#................#',
    '#.......##########',
    '#+..............*#',
    '##########~~..####',
    '#..........X.....#',
    '#................#',
    '#..E....##########',
    '##################',
    '##################'] },
  { name: 'The Sandglass Tower', text: 'Everything the palace has. The last grain is falling.', time: 90, gate: 10, map: [
    '##############################',
    '#.......#....................#',
    '#.E.....B..........X.....+..2#',
    '#############~~~####..########',
    '#............................#',
    '#..........*.........######..#',
    '#.........##....##.......#.#.#',
    '#.S....^.......X...Y..1.A....#',
    '##########..####...###########',
    '##########^^####^^^###########',
    '##############################'] },
];
const EXTRA = null;
const starRules = () => ['Escape before the sand runs out', 'Carry off the golden scarab', 'Never fall to a trap or a drop'];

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
   The palace
   --------------------------------------------------------- */
const TW = 48;                    // one square on the screen
const TH = 64;
const PERIOD = 2.4;               // blades and waking spikes repeat every 2.4 seconds
const STEP_TIME = 0.26;
const RUN_TIME = 0.17;
let S = null;

const key = (c, r) => c + ',' + r;

/** What stands in a square right now. */
function tile(c, r) {
  if (c < 0 || c >= S.cols || r < 0) return '#';
  if (r >= S.rows) return '.';
  return S.level.map[r][c];
}
function solid(c, r) {
  const t = tile(c, r);
  if (t === '#') return true;
  if (t === '~') return !(S.loose[key(c, r)] > 0.5);
  if (t === 'A' || t === 'B') return !(S.gates[t] > 0);
  return false;
}
const supported = (c, r) => solid(c, r + 1);

/* Where a square is on the screen (for sparks and floating words) */
const viewX = (c) => c * TW + TW / 2 - (S.cam ? S.cam.x : 0);
const viewY = (r) => r * TH + TH / 2 - (S.cam ? S.cam.y : 0);

function setupLevel(level) {
  S = {
    level, rows: level.map.length, cols: level.map[0].length, sand: level.time, clock: 0, hp: 3, falls: 0,
    scarab: false, start: null, a: null, loose: {}, gates: { A: 0, B: 0 }, taken: {}, buf: null, shake: 0, cam: null,
  };
  level.map.forEach((row, r) => [...row].forEach((t, c) => { if (t === 'S') S.start = { c, r }; }));
  enter();
}

/** Puts you at the door of the level: at the start and after every mistake. */
function enter() {
  const { c, r } = S.start;
  S.a = { mode: 'stand', c, r, x: c, y: r, dir: 1, run: 0, move: null, t: 0, from: r, stride: 0 };
  S.hp = 3;
  S.loose = {};
  S.gates = { A: 0, B: 0 };
  S.taken = {};
  S.buf = null;
}

/* ---------------------------------------------------------
   Moves: you always go from one square to another, with the
   weight of a real jump in between
   --------------------------------------------------------- */
function startMove(kind, c, r, dur, end, arc = 0) {
  const a = S.a;
  a.move = { kind, x0: a.x, y0: a.y, c, r, dur, end, arc };
  a.mode = 'move';
  a.t = 0;
  return true;
}

function startFall() {
  const a = S.a;
  a.mode = 'fall';
  a.t = 0;
  a.from = a.r;
  a.run = 0;
  a.x = a.c;
  a.y = a.r;
}

/** How far you would drop from a square (99 = onto spikes or out of the world). */
function dropFrom(c, r) {
  let n = 0;
  while (r + n < S.rows) {
    if (tile(c, r + n) === '^') return 99;
    if (supported(c, r + n)) return n;
    n++;
  }
  return 99;
}

/** Tries a move. name: left right jump jumpL jumpR up down. Returns true when something happens. */
function act(name) {
  const a = S.a;
  if (a.mode === 'hang') {
    if (name === 'up') {
      if (solid(a.c + a.dir, a.r - 1)) return false;
      sound.tone(150, 0.18, 'triangle', 0.14, 260);
      return startMove('climb', a.c + a.dir, a.r - 1, 0.55, 'stand');
    }
    if (name === 'down') { startFall(); return true; }
    return false;
  }
  if (a.mode !== 'stand') return false;
  const { c, r } = a;
  const running = a.run > 0;
  if (name === 'jumpL' || name === 'jumpR') { a.dir = name === 'jumpL' ? -1 : 1; name = 'jump'; }

  if (name === 'left' || name === 'right') {
    const d = name === 'left' ? -1 : 1;
    const keep = running && d === a.dir;
    a.dir = d;
    if (solid(c + d, r)) { a.run = 0; return false; }
    // From a standstill nobody walks off a high edge or onto spikes: you stop and teeter
    if (!keep && (tile(c + d, r) === '^' || (!supported(c + d, r) && dropFrom(c + d, r) >= 2))) {
      a.run = 0;
      return startMove('teeter', c, r, 0.22, 'stand');
    }
    a.stride++;
    sound.noise(0.05, 0.08, 500);
    return startMove(keep ? 'run' : 'step', c + d, r, keep ? RUN_TIME : STEP_TIME, 'stand');
  }

  if (name === 'jump') {
    const d = a.dir;
    const reach = running ? 3 : 2;
    let n = 0;
    while (n < reach && !solid(c + (n + 1) * d, r)) n++;
    sound.tone(220, 0.14, 'triangle', 0.14, 420);
    if (!n) return startMove('hop', c, r, 0.3, 'stand', 0.35);
    const x = c + n * d;
    const dur = running ? 0.42 : 0.5;
    if (n === reach && !supported(x, r)) {
      // Just short: catch the ledge ahead with your hands
      if (solid(x + d, r) && !solid(x + d, r - 1)) return startMove('leap', x, r, dur, 'hang', 0.55);
      if (solid(x + d, r + 1) && !solid(x + d, r) && !solid(x, r + 1)) return startMove('leap', x, r + 1, dur, 'hang', 0.7);
    }
    return startMove('leap', x, r, dur, 'stand', 0.55);
  }

  if (name === 'up') {
    for (const d of [a.dir, -a.dir]) {
      if (solid(c, r - 1)) break;
      if (solid(c + d, r) && !solid(c + d, r - 1)) {
        a.dir = d;
        sound.tone(150, 0.18, 'triangle', 0.14, 260);
        return startMove('climb', c + d, r - 1, 0.5, 'stand');
      }
    }
    for (const d of [a.dir, -a.dir]) {
      if (solid(c, r - 1) || solid(c, r - 2)) break;
      if (solid(c + d, r - 1) && !solid(c + d, r - 2)) {
        a.dir = d;
        sound.tone(190, 0.2, 'triangle', 0.14, 330);
        return startMove('reach', c, r - 1, 0.42, 'hang');
      }
    }
    return startMove('hop', c, r, 0.3, 'stand', 0.35);
  }

  if (name === 'down') {
    for (const d of [a.dir, -a.dir]) {
      if (!solid(c + d, r) && !solid(c + d, r + 1) && solid(c, r + 1) && r + 1 < S.rows) {
        a.dir = -d;                       // turn to face the edge you hold on to
        return startMove('lower', c + d, r + 1, 0.45, 'hang');
      }
    }
  }
  return false;
}

function finishMove() {
  const a = S.a;
  const m = a.move;
  a.c = m.c; a.r = m.r; a.x = m.c; a.y = m.r;
  a.move = null;
  a.mode = m.end;
  a.run = m.kind === 'step' || m.kind === 'run' || (m.kind === 'leap' && m.end === 'stand') ? 0.12 : 0;
  if (m.end === 'hang') { sound.noise(0.08, 0.18, 900); return; }
  if (!supported(a.c, a.r)) startFall();
}

function land() {
  const a = S.a;
  const height = a.r - a.from;
  a.mode = 'stand';
  a.y = a.r;
  a.move = null;
  sound.noise(0.12, 0.25, 350);
  if (height >= 3) return die('The fall was too far');
  if (height === 2) {
    S.hp--;
    S.shake = 0.25;
    floatText('Ouch!', viewX(a.c), viewY(a.r) - 20, '#ff9a7a');
    if (S.hp <= 0) return die('Too many hard landings');
  }
}

/* ---------------------------------------------------------
   Traps and time
   --------------------------------------------------------- */
const phase = (c) => (S.clock + c * 0.5) % PERIOD;
const bladeShut = (c) => phase(c) < 0.8;
const spikesUp = (c) => phase(c) < 1.0;

function die(reason) {
  const a = S.a;
  if (a.mode === 'dead') return;
  a.mode = 'dead';
  a.t = 0;
  a.move = null;
  S.falls++;
  S.hp = 0;
  S.shake = 0.35;
  S.why = reason;
  burst(viewX(a.x), viewY(a.y), '#e8505b', 16, 150, 5);
  sound.tone(200, 0.5, 'sawtooth', 0.16, 60);
}

function updateGame(dt) {
  const a = S.a;
  S.clock += dt;
  S.sand = Math.max(0, S.sand - dt);
  if (S.shake > 0) S.shake -= dt;
  if (S.sand <= 0) {
    endLevel({ stars: 0, score: 0, title: 'The sand ran out', reason: 'The palace doors are sealed until tomorrow' });
    return;
  }
  for (const g of ['A', 'B']) if (S.gates[g] > 0) {
    S.gates[g] -= dt;
    if (S.gates[g] <= 0) sound.noise(0.3, 0.25, 250);
  }
  // A loose stone falls half a second after being stepped on, and is back after nine
  for (const k in S.loose) {
    S.loose[k] += dt;
    if (S.loose[k] > 0.5 && S.loose[k] - dt <= 0.5) {
      const [c, r] = k.split(',').map(Number);
      burst(viewX(c), viewY(r) - TH / 2, '#b9a58a', 14, 120, 6);
      sound.noise(0.25, 0.3, 300);
    }
    if (S.loose[k] > 9) delete S.loose[k];
  }

  if (a.mode === 'dead') {
    if ((a.t += dt) > 1.2) enter();
    return;
  }
  if (S.buf && (S.buf.t -= dt) <= 0) S.buf = null;

  if (a.mode === 'move') {
    a.t += dt;
    const m = a.move;
    const k = Math.min(1, a.t / m.dur);
    let kx = k;
    let ky = k;
    if (m.kind === 'climb') { ky = Math.min(1, k * 1.5); kx = Math.max(0, k * 2 - 1); }   // first up, then over
    if (m.kind === 'lower') { kx = Math.min(1, k * 1.8); ky = Math.max(0, k * 2 - 1); }
    a.x = lerp(m.x0, m.c, kx);
    a.y = lerp(m.y0, m.r, ky) - Math.sin(k * Math.PI) * m.arc;
    if (k >= 1) finishMove();
  } else if (a.mode === 'fall') {
    a.t += dt;
    a.y += Math.min(9, 3 + a.t * 16) * dt;
    if (a.y >= a.r + 1) {
      a.r++;
      if (a.r >= S.rows) die('Down into the dark');
      else if (supported(a.c, a.r)) land();
    }
  } else if (a.mode === 'hang') {
    if (!solid(a.c + a.dir, a.r)) startFall();
    else if (S.buf) { if (act(S.buf.act)) S.buf = null; }
    else if (keys.up) act('up');
  } else if (a.mode === 'stand') {
    if (!supported(a.c, a.r)) startFall();
    else steer();
  }
  if (a.mode !== 'move' && a.run > 0) a.run -= dt;
  if (a.mode !== 'dead') touch();
}

/** Turns held and freshly pressed keys into the next move. */
function steer() {
  if (S.buf) {
    const name = S.buf.act;
    S.buf = null;
    act(name);
    return;
  }
  if (keys.left !== keys.right) act(keys.left ? 'left' : 'right');
  else if (keys.up) act('up');
}

/** What the square you are in does to you. */
function touch() {
  const a = S.a;
  const c = Math.round(a.x);
  const r = Math.round(a.y);
  const flying = a.mode === 'move' && a.move.arc > 0.4;
  const t = tile(c, r);
  if (t === 'X' && Math.abs(a.x - c) < 0.3 && bladeShut(c)) return die('Cut by a blade');
  if (!flying && a.mode !== 'hang' && Math.abs(a.x - c) < 0.35 && Math.abs(a.y - r) < 0.25) {
    if (t === '^' || (t === 'Y' && spikesUp(c))) return die('Spikes!');
  }
  const k = key(c, r);
  if (t === '*' && !S.scarab) {
    S.scarab = true;
    floatText('The golden scarab!', viewX(c), viewY(r) - 30, '#ffd76a');
    [784, 988, 1319].forEach((f, i) => sound.tone(f, 0.18, 'sine', 0.18, 0, i * 0.08));
  }
  if (t === '+' && !S.taken[k] && S.hp < 3) {
    S.taken[k] = true;
    S.hp++;
    floatText('Cool water', viewX(c), viewY(r) - 30, '#8fe3ff');
    sound.tone(440, 0.3, 'sine', 0.18, 880);
  }
  if (a.mode !== 'stand') return;
  if (tile(a.c, a.r + 1) === '~' && !(key(a.c, a.r + 1) in S.loose)) {
    S.loose[key(a.c, a.r + 1)] = 0;
    sound.noise(0.15, 0.2, 800);
  }
  if (t === '1' || t === '2') {
    const g = t === '1' ? 'A' : 'B';
    if (!(S.gates[g] > 0)) { sound.tone(120, 0.6, 'sawtooth', 0.1, 240); floatText('A gate opens', viewX(c), viewY(r) - 30, '#ffd76a'); }
    S.gates[g] = S.level.gate || 1e6;
  }
  if (t === 'E') {
    const stars = starsFor(S.scarab, S.falls);
    endLevel({ stars, score: S.sand * 10 + S.hp * 100 + (S.scarab ? 500 : 0), title: 'Out before the last grain!', reason: `${formatTime(S.sand)} of sand to spare` });
  }
}

const starsFor = (scarab, falls) => 1 + (scarab ? 1 : 0) + (falls === 0 ? 1 : 0);

/* ---------------------------------------------------------
   Controls. A press is remembered for a moment, so you can
   ask for the jump just before the step ends.
   --------------------------------------------------------- */
const onKey = () => false;
function onPress(action) {
  const name = action === 'fire' ? 'jump' : action;
  S.buf = { act: name, t: 0.25 };
}
const onPointer = () => {};

const hudValues = () => [['Sand', formatTime(Math.ceil(S.sand))], ['Health', '♥'.repeat(S.hp) + '♡'.repeat(3 - S.hp)], ['Scarab', S.scarab ? '1/1' : '0/1'], ['Falls', S.falls]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */

function camera() {
  const want = (pos, view, size) => (size <= view ? (size - view) / 2 : clamp(pos - view / 2, 0, size - view));
  const gx = want((S.a.x + 0.5 + S.a.dir) * TW, W, S.cols * TW);
  const gy = want((S.a.y + 0.5) * TH, H, S.rows * TH);
  if (!S.cam || reduceMotion) S.cam = { x: gx, y: gy };
  else { S.cam.x += (gx - S.cam.x) * 0.08; S.cam.y += (gy - S.cam.y) * 0.08; }
}

function limb(c, color, width, ...pts) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
}
function dot(c, color, x, y, r) {
  c.fillStyle = color;
  circle(c, x, y, r);
  c.fill();
}

/** The lamp keeper: teal tunic, saffron sash, a white head cloth. (0,0) = the feet. */
function drawHero(c, a) {
  const x = a.x * TW + TW / 2;
  const y = (a.y + 1) * TH;
  const k = a.move ? Math.min(1, a.t / a.move.dur) : 0;
  const kind = a.move ? a.move.kind : a.mode;
  c.save();
  c.translate(x, y);
  if (a.mode === 'dead') { c.translate(0, -8); c.rotate(-a.dir * Math.min(1, a.t * 3) * Math.PI / 2); }
  c.scale(a.dir, 1);
  const skin = '#d99a6c';
  const trouser = '#e9dcc0';
  let hip = -22;
  let lean = 0;
  let feet = [-6, 0, 7, 0];
  let hands = [-9, -24, 10, -24];
  if (kind === 'step' || kind === 'run') {
    const s = Math.sin((k + a.stride) * Math.PI) * (kind === 'run' ? 14 : 9);
    feet = [-s, -Math.max(0, s) * 0.4, s, -Math.max(0, -s) * 0.4];
    hands = [s * 0.9, -27, -s * 0.9, -27];
    lean = kind === 'run' ? 6 : 2;
  } else if (kind === 'leap') {
    feet = [-15, -8, 16, -12];
    hands = [-10, -44, 18, -40];
    lean = 7;
  } else if (kind === 'hang' || kind === 'lower') {
    hands = [13, -TH - 2, 18, -TH - 2];
    feet = [2, 2, 8, -4];
    hip = -20;
    lean = 4;
  } else if (kind === 'reach' || kind === 'climb') {
    hands = [10, -58, 17, -56];
    feet = [-4, -6 * Math.sin(k * 9), 8, -14 * Math.sin(k * Math.PI)];
    lean = 4;
  } else if (kind === 'fall') {
    hands = [-14, -52, 14, -52];
    feet = [-9, -4, 9, -10];
  } else if (kind === 'teeter') {
    lean = -7;
    hands = [-18, -36 + Math.sin(k * 20) * 6, 14, -34 - Math.sin(k * 20) * 6];
  }
  const neck = hip - 17;
  limb(c, '#1b6d72', 5, lean, neck + 4, hands[0] * 0.6, (neck + hands[1]) / 2 + 4, hands[0], hands[1]);
  limb(c, trouser, 7, -2, hip, (feet[0] - 2) / 2 + 3, (hip + feet[1]) / 2, feet[0], feet[1] - 2);
  limb(c, trouser, 7, 2, hip, (feet[2] + 2) / 2 + 3, (hip + feet[3]) / 2, feet[2], feet[3] - 2);
  for (const i of [0, 2]) limb(c, '#8a4b2a', 4, feet[i] - 1, feet[i + 1] - 1, feet[i] + 5, feet[i + 1] - 1);
  limb(c, '#23939a', 13, 0, hip, lean, neck + 5);
  limb(c, '#f2a93b', 5, -6, hip - 2, 7, hip - 3);
  limb(c, '#f2a93b', 3, -6, hip - 2, -13, hip + 4 + (kind === 'run' || kind === 'fall' ? -10 : 0));
  dot(c, skin, lean + 1, neck - 6, 6.5);
  dot(c, '#f8f4e8', lean, neck - 10, 6.5);
  limb(c, '#f8f4e8', 3, lean - 5, neck - 9, lean - 11, neck - 2);
  dot(c, '#2a1710', lean + 4, neck - 6, 1.2);
  limb(c, '#23939a', 5, lean, neck + 4, hands[2] * 0.6, (neck + hands[3]) / 2 + 5, hands[2], hands[3]);
  dot(c, skin, hands[2], hands[3], 3);
  c.restore();
}

function drawStone(c, x, y, cracked, open) {
  c.fillStyle = cracked ? '#7a6253' : '#4d4470';
  c.fillRect(x, y, TW, TH);
  c.strokeStyle = 'rgba(16,10,34,.65)';
  c.lineWidth = 2;
  c.beginPath();
  for (let i = 1; i < 4; i++) { c.moveTo(x, y + i * 16); c.lineTo(x + TW, y + i * 16); }
  for (let i = 0; i < 4; i++) { const bx = x + (i % 2 ? 12 : 34); c.moveTo(bx, y + i * 16); c.lineTo(bx, y + i * 16 + 16); }
  c.stroke();
  if (open) {                                    // a ledge: a tiled lip you can stand on and grab
    c.fillStyle = cracked ? '#c9a57e' : '#39c2bd';
    c.fillRect(x, y, TW, 7);
    c.fillStyle = 'rgba(0,0,0,.35)';
    c.fillRect(x, y + 7, TW, 3);
    c.fillStyle = 'rgba(255,255,255,.4)';
    for (let i = 4; i < TW; i += 16) c.fillRect(x + i, y + 2, 8, 2);
  }
  if (cracked) limb(c, '#2a1c14', 2, x + 8, y + 3, x + 22, y + 20, x + 17, y + 34, x + 30, y + 52);
}

function drawBack(c, time) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#120f33');
  g.addColorStop(1, '#2d1b45');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const ox = -((S.cam.x * 0.4) % 160 + 160) % 160;
  const oy = -((S.cam.y * 0.4) % 210 + 210) % 210;
  for (let x = ox; x < W; x += 160) {
    for (let y = oy; y < H; y += 210) {
      c.fillStyle = '#201a52';                   // a window with a pointed arch and the night outside
      c.beginPath(); c.moveTo(x + 50, y + 150); c.lineTo(x + 50, y + 70); c.quadraticCurveTo(x + 52, y + 42, x + 80, y + 28); c.quadraticCurveTo(x + 108, y + 42, x + 110, y + 70); c.lineTo(x + 110, y + 150); c.fill();
      c.strokeStyle = '#43356e'; c.lineWidth = 6; c.stroke();
      dot(c, '#fff3c8', x + 66, y + 66, 1.4); dot(c, '#fff3c8', x + 94, y + 92, 1); dot(c, '#fff3c8', x + 82, y + 52, 1.2);
      c.fillStyle = '#43356e'; c.fillRect(x + 8, y + 20, 12, 180);
      c.fillRect(x + 4, y + 14, 20, 8);
    }
  }
  const flame = reduceMotion ? 0 : Math.sin(time * 11) * 2;
  for (let x = ox + 14; x < W; x += 160) {
    for (let y = oy + 90; y < H; y += 210) {
      dot(c, 'rgba(255,170,60,.12)', x, y, 34 + flame);
      limb(c, '#8a6a3d', 4, x, y + 6, x, y + 22);
      dot(c, '#ff9f3a', x, y + 2, 6); dot(c, '#ffe08a', x, y - flame, 3.5);
    }
  }
}

function drawGame(c, time) {
  camera();
  drawBack(c, time);
  c.save();
  const jolt = S.shake > 0 && !reduceMotion ? Math.sin(S.shake * 90) * 4 : 0;
  c.translate(-S.cam.x + jolt, -S.cam.y);
  const first = Math.floor(S.cam.x / TW) - 1;
  const top = Math.floor(S.cam.y / TH) - 1;
  for (let r = top; r <= top + Math.ceil(H / TH) + 2; r++) {
    for (let col = first; col <= first + Math.ceil(W / TW) + 2; col++) {
      const x = col * TW;
      const y = r * TH;
      if (r >= S.rows) { c.fillStyle = '#0b0718'; c.fillRect(x, y, TW, TH); continue; }
      const t = tile(col, r);
      if (t === '#') drawStone(c, x, y, false, r > 0 && tile(col, r - 1) !== '#');
      else if (t === '~') {
        const gone = S.loose[key(col, r)];
        if (!(gone > 0.5)) drawStone(c, x + (gone !== undefined && !reduceMotion ? Math.sin(gone * 70) * 2 : 0), y, true, true);
      } else if (t === '^' || t === 'Y') {
        const up = t === '^' || spikesUp(col);
        const soon = !up && phase(col) > PERIOD - 0.4;
        const h = up ? 30 : soon ? 9 : 4;
        c.fillStyle = '#d9dde8';
        for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x + 3 + i * 9, y + TH); c.lineTo(x + 7 + i * 9, y + TH - h); c.lineTo(x + 11 + i * 9, y + TH); c.fill(); }
      } else if (t === 'X') {
        const p = phase(col);
        const gap = p < 0.8 ? 0 : p > PERIOD - 0.45 ? 12 : 21;          // wide open, closing, shut
        c.fillStyle = 'rgba(170,178,197,.25)'; c.fillRect(x + 11, y, 3, TH); c.fillRect(x + 34, y, 3, TH);
        c.fillStyle = gap ? '#aab2c5' : '#eef1f8';
        for (const s of [-1, 1]) {
          const edge = y + TH / 2 + s * (gap + 1);
          const end = s < 0 ? y : y + TH;
          c.beginPath(); c.moveTo(x + 14, end); c.lineTo(x + 34, end); c.lineTo(x + 34, edge - s * 2); c.lineTo(x + 29, edge + s * 6); c.lineTo(x + 24, edge - s * 2); c.lineTo(x + 19, edge + s * 6); c.lineTo(x + 14, edge - s * 2); c.fill();
        }
      } else if (t === '1' || t === '2') {
        const down = S.gates[t === '1' ? 'A' : 'B'] > 0;
        c.fillStyle = '#d9a441';
        c.fillRect(x + 7, y + TH - (down ? 3 : 7), TW - 14, down ? 3 : 7);
      } else if (t === 'A' || t === 'B') {
        const open = S.gates[t] > 0;
        const lift = open ? Math.min(1, S.gates[t] * 1.5) * (TH - 8) : 0;
        c.save(); c.beginPath(); c.rect(x, y, TW, TH); c.clip();
        for (let i = 0; i < 4; i++) limb(c, '#d9a441', 4, x + 8 + i * 11, y - lift, x + 8 + i * 11, y + TH - 3 - lift);
        limb(c, '#8a6a3d', 4, x + 4, y + 20 - lift, x + TW - 4, y + 20 - lift);
        limb(c, '#8a6a3d', 4, x + 4, y + 46 - lift, x + TW - 4, y + 46 - lift);
        c.restore();
      } else if (t === '*' && !S.scarab) {
        const by = y + TH - 24 + (reduceMotion ? 0 : Math.sin(time * 3) * 3);
        dot(c, 'rgba(255,215,100,.25)', x + 24, by, 18);
        for (const s of [-1, 1]) limb(c, '#b98a1c', 3, x + 24 + s * 6, by - 5, x + 24 + s * 13, by - 9, x + 24 + s * 12, by + 7);
        dot(c, '#ffd23f', x + 24, by, 8); dot(c, '#ffd23f', x + 24, by - 9, 4.5);
        limb(c, '#8a6210', 1.5, x + 24, by - 6, x + 24, by + 7);
      } else if (t === '+' && !S.taken[key(col, r)]) {
        dot(c, '#c46a3c', x + 24, y + TH - 11, 11);
        c.fillStyle = '#c46a3c'; c.fillRect(x + 19, y + TH - 30, 10, 12); c.fillRect(x + 16, y + TH - 32, 16, 4);
        dot(c, '#8fe3ff', x + 24, y + TH - 11, 4);
      } else if (t === 'E') {
        dot(c, 'rgba(255,226,150,.16)', x + 24, y + 34, 40);
        c.fillStyle = '#ffe3a0';
        c.beginPath(); c.moveTo(x + 6, y + TH); c.lineTo(x + 6, y + 26); c.quadraticCurveTo(x + 8, y + 10, x + 24, y + 2); c.quadraticCurveTo(x + 40, y + 10, x + 42, y + 26); c.lineTo(x + 42, y + TH); c.fill();
        c.strokeStyle = '#d9a441'; c.lineWidth = 4; c.stroke();
      }
    }
  }
  drawHero(c, S.a);
  c.restore();

  // The sandglass: what is left above, what has run through below
  const f = S.sand / S.level.time;
  c.save();
  c.translate(30, 40);
  c.fillStyle = 'rgba(12,8,28,.65)'; roundRect(c, -20, -30, 40, 60, 10); c.fill();
  c.fillStyle = '#f2c261';
  c.beginPath(); c.moveTo(0, -1); c.lineTo(-11 * f, -1 - 20 * f); c.lineTo(11 * f, -1 - 20 * f); c.fill();
  c.beginPath(); c.moveTo(-12, 22); c.lineTo(12, 22); c.lineTo(0, 22 - 20 * (1 - f)); c.fill();
  if (f > 0 && game.state === 'playing') c.fillRect(-0.8, 0, 1.6, 20);
  limb(c, '#d9a441', 3, -13, -23, 13, -23, 1, 0, 13, 23, -13, 23, -1, 0, -13, -23);
  c.restore();
  if (S.a.mode === 'dead') {
    c.fillStyle = '#ffd9cf'; c.textAlign = 'center'; c.font = 'bold 24px ' + INFO.font;
    c.fillText(S.why, W / 2, 110);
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
setupLevel(LEVELS[3]);     // a first scene to show behind the menu
resize();
showMenu();
requestAnimationFrame(frame);
