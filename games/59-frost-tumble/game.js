/* =========================================================
   59 · FROST TUMBLE: game.js
   Puff frost at the soot imps until they are snowballs,
   then kick them and watch them tumble through the rest.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building a stage
             → Mirri, imps and snowballs → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 544;
const INFO = { id: 'frost-tumble', font: 'Verdana, "DejaVu Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Stages. Nine rows from the top: what stands on a ledge, then
   the ledge itself, four times, and last what stands on the floor.
     = ledge (jump up through it, drop down from it)
     P Mirri   s sootling (walks)   h hopper (jumps)   w wisp (floats through ledges)
     K Old Smokestack (only snowballs can hurt it)
   par: seconds for the third star · speed: how fast the imps are
   --------------------------------------------------------- */
const NONE = '...............';
const LEVELS = [
  { name: 'First Frost', text: 'Hold Space to puff frost. Walk up to a snowball and press it again to kick.', par: 50, speed: 1, map: [NONE, NONE, NONE, '....=======....', '......s........', '.=====...=====.', NONE, '...=========...', '.P.........s...'] },
  { name: 'Two by Two', text: 'A rolling snowball bowls over every imp it meets.', par: 60, speed: 1, map: [NONE, NONE, '...s.......s...', '..=====.=====..', NONE, '....=======....', '.....s...s.....', '.====.....====.', '.P.............'] },
  { name: 'Snow Stairs', text: 'Jump up through the ledges. Press down to drop off them.', par: 70, speed: 1.05, map: ['..s............', '.=====.........', '......s........', '....=====......', '.........s.....', '.......=====...', '............s..', '..........=====', '.P....s........'] },
  { name: 'Hot Hoppers', text: 'Hoppers leap from ledge to ledge. Catch them as they land.', par: 75, speed: 1.05, map: [NONE, NONE, '.....h...h.....', '...=========...', '.s...........s.', '.====.....====.', NONE, '....=======....', '.P.....h.......'] },
  { name: 'Wisp Window', text: 'Wisps float straight through ledges, but two puffs freeze them.', par: 75, speed: 1.1, map: ['.w...........w.', NONE, '......s.s......', '....=======....', NONE, '.=====...=====.', '..s.........s..', '...=========...', '.P.............'] },
  { name: 'The Long Shelves', text: 'Long ledges make long rolls. Line them up!', par: 80, speed: 1.15, map: ['...s...s...s...', '.=============.', NONE, '.=====...=====.', '.s...h...h...s.', '.=============.', NONE, '.=====...=====.', '.P.............'] },
  { name: 'Chimney Corner', text: 'Six hoppers and wisps in a tight corner.', par: 90, speed: 1.2, map: ['.h...........h.', '.====.....====.', '......w.w......', '....=======....', '.s...........s.', '.====.===.====.', NONE, '..=====.=====..', '.P....h.h......'] },
  { name: 'Midnight Thaw', text: 'The imps are quick tonight.', par: 90, speed: 1.3, map: ['..w..s...s..w..', '...=========...', NONE, '.=====...=====.', '..h...s.s...h..', '....=======....', NONE, '.====.....====.', '.P....s........'] },
  { name: 'Ember Parade', text: 'The whole soot family has come out.', par: 110, speed: 1.3, map: ['.s....w.w....s.', '.=====...=====.', '......h.h......', '...=========...', '.s...s...s...s.', '.=============.', NONE, '..=====.=====..', '.P....h...h....'] },
  { name: 'Old Smokestack', text: 'Frost cannot touch the big one. Roll five snowballs into it!', par: 120, speed: 1.15, map: [NONE, NONE, '..s.........s..', '.=====...=====.', NONE, '....=======....', '..s.........s..', '.====.....====.', '.P.........K...'] },
];
const EXTRA = null;
const starRules = (level) => ['Clear the stage', 'Never get caught', `Finish in ${formatTime(level.par)} or faster`];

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
   Building a stage
   --------------------------------------------------------- */
const TILE = 32;
const SHELVES = [4, 7, 10, 13];  // the tile rows that have ledges; row 16 is the floor
const FLOOR = 16 * TILE;
const GRAVITY = 1700;
const JUMP = 630;
const RUN = 160;
const NEED = { s: 3, h: 3, w: 2 };           // puffs needed to freeze
const POINTS = { s: 200, h: 300, w: 300, K: 3000 };
let S = null;

function setupLevel(level) {
  S = {
    level, time: 0, lives: 3, lost: 0, score: 0, chain: 0, ledges: [], foes: [], puffs: [], gems: [],
    cool: 0, safe: 0, drop: 0, done: 0, summon: 4, mouse: null, spawn: null, hero: null,
  };
  SHELVES.forEach((row, i) => {
    const line = level.map[i * 2 + 1];
    for (const m of line.matchAll(/=+/g)) S.ledges.push({ y: row * TILE, x0: m.index * TILE, x1: (m.index + m[0].length) * TILE });
  });
  S.ledges.push({ y: FLOOR, x0: 0, x1: W });
  [0, 2, 4, 6, 8].forEach((line, i) => {
    const y = i < 4 ? SHELVES[i] * TILE : FLOOR;
    [...level.map[line]].forEach((ch, c) => {
      const x = c * TILE + TILE / 2;
      if (ch === 'P') S.spawn = { x, y };
      else if (ch !== '.') addFoe(ch, x, y);
    });
  });
  S.hero = { x: S.spawn.x, y: S.spawn.y, vx: 0, vy: 0, face: 1, ground: true };
}

function addFoe(type, x, y) {
  const dir = x < W / 2 ? 1 : -1;
  const f = { type, x, y, vx: dir, vy: 0, ground: true, state: 'walk', frost: 0, stun: 0, thaw: 0, think: 1 + random() * 2, bounces: 0, hp: 5, spin: 0 };
  S.foes.push(f);
  return f;
}

/* ---------------------------------------------------------
   Mirri, imps and snowballs (positions are the middle of the feet)
   --------------------------------------------------------- */
/** Moves a body down by gravity and lands it on a ledge. */
function fall(b, dt, skipLedges) {
  const before = b.y;
  b.vy = Math.min(600, b.vy + GRAVITY * dt);
  b.y += b.vy * dt;
  b.ground = false;
  if (b.vy < 0) return;
  for (const l of S.ledges) {
    if (skipLedges && l.y < FLOOR) continue;
    if (b.x > l.x0 - 6 && b.x < l.x1 + 6 && before <= l.y + 0.5 && b.y >= l.y) { b.y = l.y; b.vy = 0; b.ground = true; }
  }
}

function updateGame(dt) {
  S.time += dt;
  S.cool = Math.max(0, S.cool - dt);
  S.safe = Math.max(0, S.safe - dt);
  S.drop = Math.max(0, S.drop - dt);
  moveHero(dt);
  updatePuffs(dt);
  for (const f of S.foes) updateFoe(f, dt);
  S.foes = S.foes.filter((f) => f.state !== 'gone');
  updateGems(dt);
  summonImps(dt);
  touchFoes();
  if (game.state === 'playing' && !S.foes.length) {
    S.done += dt;
    if (S.done > 1.2) win();
  }
}

function moveHero(dt) {
  const p = S.hero;
  let dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let up = keys.up, down = keys.down, fire = keys.fire;
  const m = S.mouse;
  if (m) {                                       // mouse or finger on the picture
    const dx = m.x - p.x, dy = m.y - (p.y - 16);
    if (Math.abs(dy) < 45 && Math.abs(dx) < 130) { fire = true; if (Math.abs(dx) > 4) p.face = Math.sign(dx); }
    else {
      if (Math.abs(dx) > 18) dir = Math.sign(dx);
      if (dy < -60) up = true;
      if (dy > 60) down = true;
    }
  }
  if (dir) p.face = dir;
  p.vx = dir * RUN;
  p.x = clamp(p.x + p.vx * dt, 12, W - 12);
  if (up && p.ground) { p.vy = -JUMP; sound.tone(380, 0.14, 'square', 0.06, 700); }   // holding jump hops again
  if (down && p.ground && p.y < FLOOR) S.drop = 0.18;
  fall(p, dt, S.drop > 0);
  if (fire) useFrost();
  if (dir) pushBalls(dir, dt);
}

const ballInFront = () => S.foes.find((f) => f.state === 'ball' && Math.abs(f.y - S.hero.y) < 24 && (f.x - S.hero.x) * S.hero.face > -8 && Math.abs(f.x - S.hero.x) < 38);

/** The frost button: kicks a snowball that is right in front, otherwise puffs frost. */
function useFrost() {
  const p = S.hero;
  if (S.cool > 0) return;
  const ball = ballInFront();
  if (ball) {
    S.cool = 0.35;
    startRolling(ball, p.face);
    S.chain = 0;
    sound.noise(0.2, 0.3, 900);
    return;
  }
  S.cool = 0.2;
  S.puffs.push({ x: p.x + p.face * 14, y: p.y - 16, vx: p.face * 360, life: 0.34 });
  sound.noise(0.09, 0.1, 3200);
}

function startRolling(f, dir) {
  f.state = 'roll';
  f.vx = dir * 340;
  f.bounces = 0;
  f.life = 6;
}

function pushBalls(dir, dt) {
  const p = S.hero;
  for (const f of S.foes) {
    if (f.state === 'ball' && Math.abs(f.y - p.y) < 20 && (f.x - p.x) * dir > 0 && Math.abs(f.x - p.x) < 24) f.x = clamp(f.x + dir * 70 * dt, 15, W - 15);
  }
}

function updatePuffs(dt) {
  for (const q of S.puffs) {
    q.x += q.vx * dt;
    q.life -= dt;
    for (const f of S.foes) {
      if (f.type === 'K') { if (Math.abs(q.x - f.x) < 34 && q.y > f.y - 70 && q.y < f.y) q.life = 0; continue; }
      if (q.life <= 0 || f.state === 'roll' || Math.abs(q.x - f.x) > 18 || q.y < f.y - 36 || q.y > f.y + 6) continue;
      q.life = 0;
      f.thaw = 0;
      if (f.state === 'walk') {
        f.frost++;
        f.stun = 0.7;
        if (f.frost >= NEED[f.type]) { f.state = 'ball'; f.vy = 0; sound.tone(900, 0.25, 'sine', 0.2, 300); }
      }
      burst(q.x, q.y, '#ffffff', 5, 70, 4);
    }
  }
  S.puffs = S.puffs.filter((q) => q.life > 0 && q.x > 0 && q.x < W);
}

function updateFoe(f, dt) {
  if (f.state === 'gone') return;
  f.stun = Math.max(0, f.stun - dt);
  if (f.state === 'ball') {
    fall(f, dt);
    f.thaw += dt;
    if (f.thaw > 8) { f.state = 'walk'; f.frost = 0; f.vx = random() < 0.5 ? -1 : 1; }   // melted free again
    return;
  }
  if (f.state === 'roll') { roll(f, dt); return; }
  // half frozen imps warm up again after a while
  if (f.frost > 0) { f.thaw += dt; if (f.thaw > 3) { f.thaw = 0; f.frost--; } }
  if (f.stun > 0) { if (f.type !== 'w') fall(f, dt); return; }
  const angry = S.time > S.level.par * 1.4 ? 1.4 : 1;       // dawdle too long and they get cross
  const speed = S.level.speed * angry * (1 - 0.2 * f.frost);
  if (f.type === 'w') {
    const p = S.hero, dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy) || 1;
    f.x = clamp(f.x + (dx / d) * 34 * speed * dt, 14, W - 14);
    f.y = clamp(f.y + (dy / d) * 34 * speed * dt + Math.sin(S.time * 3 + f.think) * 20 * dt, 40, FLOOR);
    return;
  }
  const big = f.type === 'K';
  if (f.ground) {
    f.think -= dt * speed;
    if (f.think <= 0) {
      f.think = (f.type === 'h' ? 1.4 : 2.4) + random() * 1.6;
      if (big) f.vy = -380;
      else if (f.type === 'h' || random() < 0.45) f.vy = -JUMP;
      else f.vx = -f.vx;
    }
  }
  const half = big ? 34 : 13;
  f.x += f.vx * (big ? 34 : f.type === 'h' ? 62 : 52) * speed * dt;
  if (f.x < half) { f.x = half; f.vx = 1; }
  if (f.x > W - half) { f.x = W - half; f.vx = -1; }
  fall(f, dt);
}

function roll(f, dt) {
  f.x += f.vx * dt;
  f.spin += f.vx * dt / 15;
  f.life -= dt;
  if (f.x < 15 || f.x > W - 15) {
    f.x = clamp(f.x, 15, W - 15);
    f.vx = -f.vx;
    f.bounces++;
    sound.tone(140, 0.08, 'triangle', 0.2);
  }
  fall(f, dt);
  for (const o of S.foes) {
    if (o === f || o.state === 'gone' || o.state === 'roll') continue;
    const big = o.type === 'K';
    if (Math.abs(o.x - f.x) > (big ? 46 : 26) || Math.abs(o.y - f.y) > (big ? 52 : 26)) continue;
    if (big) {
      o.hp--;
      o.stun = 0.8;
      shatter(f);
      if (o.hp <= 0) defeat(o);
      return;
    }
    if (o.state === 'ball') startRolling(o, Math.sign(f.vx));
    else defeat(o);
  }
  if (f.bounces >= 3 || (f.bounces >= 1 && f.y >= FLOOR) || f.life <= 0) shatter(f);
}

/** A rolling snowball breaks up, and the imp inside is gone for good. */
function shatter(f) {
  burst(f.x, f.y - 15, '#e8f7ff', 18, 180, 6);
  sound.noise(0.25, 0.25, 1500);
  defeat(f);
}

function defeat(f) {
  if (f.state === 'gone') return;
  const rolled = f.state === 'roll';
  f.state = 'gone';
  const points = POINTS[f.type] * (rolled ? 1 : 2 ** Math.min(3, S.chain++));
  S.score += points;
  floatText('+' + points, clamp(f.x, 30, W - 30), f.y - 30, '#ffe066');
  burst(f.x, f.y - 14, '#ff9f43', 10, 140, 4);
  sound.tone(500 + S.chain * 120, 0.15, 'square', 0.1, 900);
  S.gems.push({ x: clamp(f.x, 16, W - 16), y: f.y - 4, vy: -300, ground: false, life: 9 });
}

function updateGems(dt) {
  const p = S.hero;
  for (const g of S.gems) {
    fall(g, dt);
    g.life -= dt;
    if (Math.abs(g.x - p.x) < 22 && g.y > p.y - 34 && g.y < p.y + 14) {
      g.life = 0;
      S.score += 100;
      sound.tone(1200, 0.08, 'sine', 0.15, 1800);
    }
  }
  S.gems = S.gems.filter((g) => g.life > 0);
}

/** Old Smokestack puffs out little imps, so there is always snow to make. */
function summonImps(dt) {
  const boss = S.foes.find((f) => f.type === 'K');
  if (!boss) return;
  S.summon -= dt;
  if (S.summon <= 0 && S.foes.length < 4) {
    S.summon = 5;
    addFoe('s', boss.x, boss.y - 50).vy = -250;
    burst(boss.x, boss.y - 70, '#666b7a', 12, 90, 6);
  }
}

function touchFoes() {
  const p = S.hero;
  if (S.safe > 0 || game.state !== 'playing') return;
  for (const f of S.foes) {
    if (f.state !== 'walk' || f.stun > 0) continue;
    const big = f.type === 'K';
    if (Math.abs(f.x - p.x) < (big ? 40 : 20) && p.y > f.y - (big ? 64 : 24) && p.y - 28 < f.y) { hurt(); return; }
  }
}

function hurt() {
  S.lives--;
  S.lost++;
  S.safe = 2.5;
  sound.tone(320, 0.4, 'sawtooth', 0.14, 70);
  burst(S.hero.x, S.hero.y - 16, '#ffffff', 16, 150, 5);
  if (S.lives <= 0) {
    endLevel({ stars: 0, score: S.score, title: 'Too warm!', reason: 'The imps caught Mirri three times' });
    return;
  }
  Object.assign(S.hero, { x: S.spawn.x, y: S.spawn.y, vx: 0, vy: 0, ground: true });
}

const starsFor = (lost, time, par) => 1 + (lost === 0 ? 1 : 0) + (time <= par ? 1 : 0);

function win() {
  S.score += S.lives * 500;
  const time = S.time - S.done;
  endLevel({ stars: starsFor(S.lost, time, S.level.par), score: S.score, title: 'Winter is saved!', reason: `Stage cleared in ${formatTime(time)}` });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire' && game.state === 'playing') useFrost(); }
function onPointer(type, x, y) {
  if (type === 'up') S.mouse = null;
  else if (type === 'down' || S.mouse) S.mouse = { x, y };
}

const hudValues = () => [['Imps', S.foes.length], ['Time', formatTime(S.time)], ['Score', S.score], ['Lives', '♥'.repeat(Math.max(0, S.lives))]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function eyes(c, x, y, r = 3.5) {
  for (const s of [-1, 1]) {
    c.fillStyle = '#fff'; circle(c, x + s * r * 1.2, y, r); c.fill();
    c.fillStyle = '#111'; circle(c, x + s * r * 1.2 + 0.8, y, r * 0.5); c.fill();
  }
}

function drawFoe(c, f, time) {
  const t = reduceMotion ? 0 : time;
  c.save();
  c.translate(f.x, f.y);
  if (f.state === 'ball' || f.state === 'roll') {
    const shake = f.state === 'ball' && f.thaw > 6 && !reduceMotion ? Math.sin(time * 50) * 2 : 0;
    c.translate(shake, -15);
    c.fillStyle = '#f7fcff'; circle(c, 0, 0, 16); c.fill();
    c.strokeStyle = '#9fd0ee'; c.lineWidth = 2; c.stroke();
    c.rotate(f.spin);
    c.beginPath(); c.arc(0, 0, 10, 0.3, 1.9); c.stroke();
    c.beginPath(); c.arc(0, 0, 9, 3.4, 4.6); c.stroke();
    if (f.state === 'ball') { c.rotate(-f.spin); eyes(c, 0, -2, 2.6); }
    c.restore();
    return;
  }
  if (f.type === 'K') {
    c.fillStyle = '#3b3f4d'; roundRect(c, -34, -62, 68, 62, 20); c.fill();
    c.fillStyle = '#2b2e39'; c.fillRect(-12, -80, 24, 22); c.fillRect(-17, -84, 34, 8);
    c.fillStyle = '#ff7b2f'; roundRect(c, -18, -24, 36, 16, 6); c.fill();
    c.fillStyle = '#ffd166'; for (let i = -12; i <= 12; i += 8) c.fillRect(i - 1, -24, 3, 16);
    eyes(c, 0, -42, 7);
    for (let i = 0; i < f.hp; i++) { c.fillStyle = '#ff5964'; circle(c, -24 + i * 12, -96, 4); c.fill(); }
  } else if (f.type === 'w') {
    c.fillStyle = 'rgba(178,160,220,.92)';
    c.beginPath(); c.arc(0, -18, 13, Math.PI, 0);
    for (let i = 0; i <= 4; i++) c.lineTo(13 - i * 6.5, -4 + (i % 2) * 7 + Math.sin(t * 8 + i) * 2);
    c.fill();
    eyes(c, f.vx * 3, -20);
  } else {
    const hop = f.type === 'h';
    const flick = Math.sin(t * 12 + f.x) * 2;
    c.fillStyle = '#ff8c2b';
    c.beginPath(); c.moveTo(-8, -22); c.quadraticCurveTo(-2, -28, flick, -36); c.quadraticCurveTo(5, -26, 9, -22); c.fill();
    c.strokeStyle = hop ? '#7a2e12' : '#161821'; c.lineWidth = 4;
    c.beginPath(); for (const s of [-6, 6]) { c.moveTo(s, -8); c.lineTo(s + (hop ? s * 0.6 : Math.sin(t * 10 + s) * 3), 0); } c.stroke();
    c.fillStyle = hop ? '#c4471d' : '#343849'; circle(c, 0, -15, 13); c.fill();
    c.strokeStyle = '#ffb35c'; c.lineWidth = 1.5; c.stroke();
    eyes(c, f.vx * 3, -17);
  }
  // snow that already sticks to a half frozen imp
  if (f.frost) {
    c.fillStyle = 'rgba(245,252,255,.95)';
    for (let i = 0; i < f.frost * 3; i++) { circle(c, -11 + (i * 9) % 23, -4 - (i * 7) % 24 * (i < 6 ? 0.6 : 1), 5); c.fill(); }
  }
  c.restore();
}

/** Mirri: a snow hare with a red scarf. */
function drawHero(c, p, time) {
  if (S.safe > 0 && !reduceMotion && Math.floor(time * 10) % 2 === 0) return;
  c.save();
  c.translate(p.x, p.y);
  c.scale(p.face, 1);
  const step = p.ground && p.vx && !reduceMotion ? Math.sin(time * 16) * 3 : 0;
  c.fillStyle = '#dceaf5';
  c.beginPath(); c.ellipse(-6 + step, -3, 7, 4, 0, 0, Math.PI * 2); c.ellipse(6 - step, -3, 7, 4, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.strokeStyle = '#7fa8c9'; c.lineWidth = 1.5;
  for (const [x, a] of [[-7, -0.45], [1, -0.1]]) { c.beginPath(); c.ellipse(x, -34, 4, 11, a, 0, Math.PI * 2); c.fill(); c.stroke(); }
  c.beginPath(); c.arc(0, -16, 12.5, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#e63950'; roundRect(c, -12, -12, 24, 6, 3); c.fill(); roundRect(c, -15, -10, 6, 11, 3); c.fill();
  c.fillStyle = '#14324a'; circle(c, 3, -20, 2.2); c.fill(); circle(c, 10, -20, 2); c.fill();
  c.fillStyle = '#ff8fab'; circle(c, 11, -15, 2); c.fill();
  c.restore();
}

function drawGame(c, time) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d2140'); g.addColorStop(1, '#2d5d86');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#f4f1d0'; circle(c, 400, 60, 24); c.fill();
  c.fillStyle = 'rgba(255,255,255,.6)';
  for (let i = 0; i < 46; i++) {
    const y = (i * 97 + (reduceMotion ? 0 : time * (12 + i % 5 * 4))) % H;
    circle(c, (i * 131) % W + Math.sin(y / 40 + i) * 8, y, 1 + i % 3 * 0.6); c.fill();
  }
  // a village of dark roofs far behind
  c.fillStyle = '#163556';
  for (let i = 0; i < 6; i++) {
    const x = i * 88 - 10, h = 60 + (i * 37) % 50;
    c.fillRect(x, FLOOR - h, 62, h);
    c.beginPath(); c.moveTo(x - 8, FLOOR - h); c.lineTo(x + 31, FLOOR - h - 34); c.lineTo(x + 70, FLOOR - h); c.fill();
    c.fillStyle = '#ffd98a'; c.fillRect(x + 22, FLOOR - h + 16, 10, 12); c.fillStyle = '#163556';
  }
  for (const l of S.ledges) {
    const h = l.y === FLOOR ? H - FLOOR : 12;
    c.fillStyle = '#4b7fa8'; roundRect(c, l.x0, l.y, l.x1 - l.x0, h, 5); c.fill();
    c.fillStyle = '#fff'; c.fillRect(l.x0, l.y, l.x1 - l.x0, 4);
    for (let x = l.x0 + 6; x < l.x1 - 2; x += 14) { circle(c, x, l.y + 3, 4); c.fill(); }
  }
  for (const gem of S.gems) {
    if (gem.life < 2 && !reduceMotion && Math.floor(time * 8) % 2) continue;
    c.fillStyle = '#5ff0d0';
    c.beginPath(); c.moveTo(gem.x, gem.y - 18); c.lineTo(gem.x + 9, gem.y - 9); c.lineTo(gem.x, gem.y); c.lineTo(gem.x - 9, gem.y - 9); c.fill();
    c.fillStyle = '#fff'; c.fillRect(gem.x - 3, gem.y - 13, 3, 3);
  }
  for (const f of S.foes) drawFoe(c, f, time);
  drawHero(c, S.hero, time);
  for (const q of S.puffs) {
    c.fillStyle = 'rgba(235,248,255,.92)';
    const r = 5 + (0.34 - q.life) * 14;
    circle(c, q.x, q.y, r); c.fill(); circle(c, q.x - Math.sign(q.vx) * 9, q.y + 2, r * 0.6); c.fill();
  }
  for (const p of particles) {
    c.globalAlpha = clamp(p.life / p.max, 0, 1);
    c.fillStyle = p.color;
    c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  c.font = 'bold 15px ' + INFO.font;
  c.textAlign = 'center';
  for (const f of floaters) {
    c.globalAlpha = clamp(f.life * 2, 0, 1);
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
