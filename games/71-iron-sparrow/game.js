/* =========================================================
   71 · IRON SPARROW: game.js
   Run, jump and blast a scrapyard full of runaway robots.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building the level
             → hero → robots and boss → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 480;
const INFO = { id: 'iron-sparrow', font: '"Segoe UI", "Noto Sans", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Levels, written as a list of pieces (320 px each):  "ground:things"
     ground: _ flat · g pit · G wide pit with a bridge · p ledge · c stacked crates
     robots: w walker · r roller · h hopper · d drone · t turret
     pickups: S spread shot · R rapid fire · P power beam · + heart
   A level ends at its exit gate, or with its boss.
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Scrap Gate', text: 'Run right and blast the walking robots.', theme: 0, map: ['_', '_:w', '_:w', 'p:w', '_:ww', '_:S', '_:ww', '_:w'] },
  { name: 'Broken Bridge', text: 'Mind the pits. Jump!', theme: 0, map: ['_', '_:w', 'g', '_:ww', 'g:w', 'p:+', 'g', '_:www', 'G', '_:w'] },
  { name: 'Roller Yard', text: 'Rollers are fast and low. Jump them or duck and shoot.', theme: 0, map: ['_', '_:r', '_:w', 'p:rR', 'g', '_:rr', 'c:w', '_:wr', 'g:r', '_:+', '_:rr'] },
  { name: 'Drone Docks', text: 'Drones drop bolts from above. Aim up!', theme: 1, map: ['_', '_:d', 'p:wd', 'g', '_:dS', 'G:d', '_:ww', 'c:d', '_:rd', 'g', '_:dd+'] },
  { name: 'Crane Claw', text: 'The yard crane has woken up. Stop it!', theme: 1, boss: 'crane', map: ['_', '_:w', '_:dR', 'p:ww', 'g', '_:hr', '_:S+', '_'] },
  { name: 'Spring Works', text: 'Hoppers bounce over your shots. Time them.', theme: 2, map: ['_', '_:h', 'g', 'p:hw', '_:hS', 'c:h', 'G', '_:hh', 'g:r', 'p:hd+', '_:ww', '_:hh'] },
  { name: 'Turret Alley', text: 'Turrets take aim. Keep moving.', theme: 2, map: ['_', '_:t', 'p:w', 'g:t', '_:Pr', 'c:t', 'G', '_:tw', 'g', 'p:td+', '_:ww', 'c:t', '_:hw'] },
  { name: 'Furnace Road', text: 'Hot, loud and full of robots.', theme: 3, map: ['_', '_:wh', 'g', 'p:dr', 'G:t', '_:S+', 'g:h', 'c:tw', '_:rrr', 'g', 'G:d', '_:R', 'p:thd', '_:ww+'] },
  { name: 'Night Shift', text: 'The longest walk before the boss.', theme: 3, map: ['_', '_:rr', 'g:d', 'c:th', 'G', 'p:ddS', 'g', '_:hhw', 'c:t+', 'g:d', '_:rwr', 'G:t', '_:P', 'p:thd', 'g', '_:www+'] },
  { name: 'Furnace King', text: 'The machine that started it all.', theme: 3, boss: 'king', map: ['_', '_:wr', 'g', 'p:td', '_:hS', 'G', 'c:hw+', '_:R', '_:++', '_'] },
];
const EXTRA = null;
const starRules = (level) => [level.boss ? 'Beat the boss' : 'Reach the exit gate', 'Finish with at least half your hearts', 'Wreck 3 of every 4 robots'];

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
   Building the level
   --------------------------------------------------------- */
const PIECE = 320;
const GROUND = 400;
const GRAVITY = 1500;
const RUN = 200;
const JUMP_V = 560;
const MAX_HP = 8;
const WEAPONS = { N: 'Blaster', S: 'Spread', R: 'Rapid', P: 'Beam' };
const KINDS = {
  w: { w: 30, h: 40, hp: 3, score: 100 },
  r: { w: 30, h: 24, hp: 2, score: 120 },
  h: { w: 30, h: 34, hp: 3, score: 150 },
  d: { w: 36, h: 22, hp: 2, score: 150 },
  t: { w: 36, h: 36, hp: 5, score: 200 },
};
const BOSSES = {
  crane: { name: 'Crane Claw', hp: 70, w: 110, h: 140 },
  king: { name: 'Furnace King', hp: 130, w: 130, h: 160 },
};
let S = null;

function setupLevel(level) {
  S = {
    level, ground: [], ledges: [], foes: [], shots: [], bolts: [], items: [], boss: null,
    cam: 0, time: 0, score: 0, wrecked: 0, total: 0, mouse: null, locked: false, safeX: 40,
    hero: { x: 40, y: GROUND, vx: 0, vy: 0, face: 1, onGround: true, duck: false, hp: MAX_HP, safe: 0, cool: 0, gun: 'N', aim: [1, 0] },
  };
  const addGround = (x0, x1) => {
    const last = S.ground[S.ground.length - 1];
    if (last && last[1] === x0) last[1] = x1; else S.ground.push([x0, x1]);
  };
  const addLedge = (x, y, w) => S.ledges.push({ x, y, w });
  level.map.forEach((piece, i) => {
    const x = i * PIECE;
    const [shape, things = ''] = piece.split(':');
    if (shape === 'g') { addGround(x, x + 120); addGround(x + 210, x + PIECE); }
    else if (shape === 'G') { addGround(x, x + 60); addGround(x + 260, x + PIECE); addLedge(x + 120, 372, 80); }
    else addGround(x, x + PIECE);
    if (shape === 'p') addLedge(x + 80, 322, 160);
    if (shape === 'c') { addLedge(x + 90, 350, 70); addLedge(x + 190, 300, 70); }
    let n = 0;
    for (const t of things) {
      const at = x + 232 + (n % 3) * 30 + Math.floor(n / 3) * 12;
      n++;
      if (KINDS[t]) addFoe(t, at, t === 'd' ? 190 + (n % 2) * 30 : GROUND);
      else S.items.push({ kind: t, x: x + 60 + n * 24, y: GROUND - 16 });
    }
  });
  S.length = level.map.length * PIECE;
  if (level.boss) {
    const b = BOSSES[level.boss];
    S.arena = S.length;
    S.length += W;
    addGround(S.arena, S.length);
    addLedge(S.arena + 70, 320, 110);
    S.boss = { ...b, kind: level.boss, x: S.arena + W - b.w - 16, y: GROUND, max: b.hp, t: 2, step: 0, flash: 0, awake: false, dead: false };
    S.total++;
  }
}

function addFoe(kind, x, y) {
  const k = KINDS[kind];
  S.foes.push({ kind, x, y, vx: 0, vy: 0, w: k.w, h: k.h, hp: k.hp, t: 1 + (x % 7) / 7, awake: false, flash: 0 });
  S.total++;
}

/* ---------------------------------------------------------
   The hero. Every actor's x is its middle and y its feet.
   --------------------------------------------------------- */
const onSolid = (x) => S.ground.some(([a, b]) => x > a && x < b);
const boxesTouch = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && a.y > b.y - b.h && a.y - a.h < b.y;
const heroBox = () => ({ x: S.hero.x, y: S.hero.y, w: 20, h: S.hero.duck ? 24 : 44 });

/** Gravity, and landing on the ground or on a ledge. */
function fall(a, dt, half) {
  const before = a.y;
  a.vy += GRAVITY * dt;
  a.y += a.vy * dt;
  a.onGround = false;
  if (a.vy < 0) return;
  for (const l of S.ledges) {
    if (before <= l.y + 1 && a.y >= l.y && a.x > l.x - half && a.x < l.x + l.w + half) { a.y = l.y; a.vy = 0; a.onGround = true; return; }
  }
  if (before <= GROUND + 1 && a.y >= GROUND && (onSolid(a.x - half * 0.6) || onSolid(a.x + half * 0.6))) { a.y = GROUND; a.vy = 0; a.onGround = true; }
}

function hurt(amount = 1) {
  const p = S.hero;
  if (p.safe > 0 || game.state !== 'playing') return;
  p.hp -= amount;
  p.safe = 1.3;
  sound.noise(0.25, 0.35, 600);
  burst(p.x - S.cam, p.y - 24, '#ffd166', 12, 170, 5);
  if (p.hp <= 0) endLevel({ stars: 0, score: S.score, title: 'Shot down!', reason: `${S.wrecked} of ${S.total} robots wrecked` });
}

function moveHero(dt) {
  const p = S.hero;
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  p.duck = keys.down && p.onGround;
  if (dir) p.face = dir;
  p.vx = p.duck ? 0 : dir * RUN;
  p.x = clamp(p.x + p.vx * dt, S.cam + 12, (S.locked ? S.cam + W : S.length) - 12);
  if (S.boss && !S.boss.dead) p.x = Math.min(p.x, S.boss.x - 10);
  fall(p, dt, 10);
  if (p.onGround && p.y === GROUND && onSolid(p.x - 24) && onSolid(p.x + 24)) S.safeX = p.x;
  if (p.y > H + 60) {                                         // down a pit
    p.safe = 0;
    hurt(1);
    if (game.state !== 'playing') return;
    p.x = S.safeX; p.y = GROUND; p.vy = 0;
    if (!S.locked) S.cam = Math.min(S.cam, Math.max(0, S.safeX - 100));     // bring the camera back too
  }
  p.safe = Math.max(0, p.safe - dt);

  // Where the gun points: at the pointer, or with the arrow keys in eight directions
  if (S.mouse) {
    const dx = S.mouse.x + S.cam - p.x;
    const dy = S.mouse.y - (p.y - (p.duck ? 14 : 28));
    const d = Math.hypot(dx, dy) || 1;
    p.aim = [dx / d, dy / d];
    p.face = dx < 0 ? -1 : 1;
  } else {
    const vertical = keys.up ? -1 : keys.down && !p.onGround ? 1 : 0;
    if (!vertical) p.aim = [p.face, 0];
    else if (dir) p.aim = [dir * Math.SQRT1_2, vertical * Math.SQRT1_2];
    else p.aim = [0, vertical];
  }
  p.cool = Math.max(0, p.cool - dt);
  if ((keys.fire || S.mouse) && p.cool <= 0) shoot();

  for (const it of S.items) {
    if (it.taken || !boxesTouch(heroBox(), { x: it.x, y: it.y + 12, w: 24, h: 30 })) continue;
    it.taken = true;
    if (it.kind === '+') p.hp = Math.min(MAX_HP, p.hp + 2); else p.gun = it.kind;
    floatText(it.kind === '+' ? '+ hearts' : WEAPONS[it.kind] + '!', it.x - S.cam, it.y - 30, '#fff');
    sound.tone(520, 0.2, 'sine', 0.2, 1040);
  }
}

function shoot() {
  const p = S.hero;
  p.cool = p.gun === 'R' ? 0.09 : p.gun === 'P' ? 0.26 : 0.19;
  const [ax, ay] = p.aim;
  const angle = Math.atan2(ay, ax);
  const y = p.y - (p.duck ? 14 : 28);
  for (const turn of p.gun === 'S' ? [-0.2, 0, 0.2] : [0]) {
    S.shots.push({ x: p.x + ax * 16, y: y + ay * 16, vx: Math.cos(angle + turn) * 620, vy: Math.sin(angle + turn) * 620, power: p.gun === 'P' ? 3 : 1, pierce: p.gun === 'P', hit: [], life: 0.85 });
  }
  sound.tone(p.gun === 'P' ? 300 : 760, 0.07, 'square', 0.05, 200);
}

/* ---------------------------------------------------------
   Robots and bosses
   --------------------------------------------------------- */
const boltSpeed = () => 165 + LEVELS.indexOf(S.level) * 8;

function bolt(x, y, angle, speed = boltSpeed()) {
  S.bolts.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
}
const aimAt = (x, y) => Math.atan2(S.hero.y - 24 - y, S.hero.x - x);

function moveFoe(f, dt) {
  const p = S.hero;
  if (!f.awake) { if (f.x - S.cam < W + 20) f.awake = true; else return; }
  const toward = p.x < f.x ? -1 : 1;
  f.t -= dt;
  f.flash = Math.max(0, f.flash - dt);
  if (f.kind === 'd') {
    f.x += clamp(p.x - f.x, -70 * dt, 70 * dt);
    f.y += Math.sin(S.time * 3 + f.x * 0.02) * 30 * dt;
    if (f.t <= 0 && Math.abs(p.x - f.x) < 150) { f.t = 2.2; bolt(f.x, f.y, Math.PI / 2, 120); }
    return;
  }
  if (f.kind === 't') {
    if (f.t <= 0 && Math.abs(p.x - f.x) < W * 0.8) { f.t = 2.4; bolt(f.x + toward * 20, f.y - 28, aimAt(f.x, f.y - 28)); sound.tone(220, 0.12, 'sawtooth', 0.08); }
  } else if (f.kind === 'h') {
    if (f.onGround) { f.vx = 0; if (f.t <= 0) { f.t = 1.3; f.vy = -470; f.vx = toward * 95; } }
  } else if (f.kind === 'r') {
    if (!f.vx) f.vx = toward * 150;
  } else {
    f.vx = toward * 52;
    if (f.onGround && f.y === GROUND && !onSolid(f.x + toward * 22)) f.vx = 0;   // walkers stop at the edge of a pit
  }
  f.x += f.vx * dt;
  fall(f, dt, f.w / 2 - 4);
}

function moveBoss(dt) {
  const b = S.boss;
  if (!b || b.dead) return;
  if (!b.awake) return;
  b.flash = Math.max(0, b.flash - dt);
  b.t -= dt * (b.hp < b.max / 2 ? 1.35 : 1);
  if (b.kind === 'crane') b.y = GROUND - (0.5 - 0.5 * Math.cos(S.time * 1.4)) * 24;
  if (b.t > 0) return;
  b.t = 2.1;
  const move = b.step++ % 3;
  const gx = b.x - b.w / 2;
  if (move === 0) {                                             // aimed volley
    for (const turn of [-0.22, 0, 0.22]) bolt(gx, b.y - b.h * 0.7, aimAt(gx, b.y - b.h * 0.7) + turn);
    sound.tone(180, 0.25, 'sawtooth', 0.15);
  } else if (move === 1) {                                      // two shockwaves along the floor: jump them
    bolt(gx, GROUND - 9, Math.PI, 190);
    sound.noise(0.4, 0.4, 300);
  } else if (S.foes.filter((f) => f.hp > 0).length < 2) {       // call a helper
    addFoe(b.kind === 'king' ? 'r' : 'd', b.x - 60, b.kind === 'king' ? GROUND : 190);
  } else {
    for (let i = 0; i < 3; i++) bolt(gx - 40 - i * 110, 40, Math.PI / 2, 140);
  }
}

function hitThings(dt) {
  const b = S.boss;
  for (const s of S.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    for (const f of S.foes) {
      if (s.life <= 0 || !f.awake || f.hp <= 0 || s.hit.includes(f)) continue;
      if (Math.abs(s.x - f.x) > f.w / 2 + 4 || s.y < f.y - f.h - 4 || s.y > f.y + 4) continue;
      f.hp -= s.power; f.flash = 0.1; s.hit.push(f);
      if (!s.pierce) s.life = 0;
      if (f.hp <= 0) wreck(f, KINDS[f.kind].score);
    }
    if (s.life > 0 && b && b.awake && !b.dead && !s.hit.includes(b) && Math.abs(s.x - b.x) < b.w / 2 && s.y > b.y - b.h && s.y < b.y) {
      b.hp -= s.power; b.flash = 0.1; s.life = 0;
      sound.tone(150, 0.04, 'square', 0.06);
      if (b.hp <= 0) { b.dead = true; wreck(b, 2000); }
    }
  }
  S.shots = S.shots.filter((s) => s.life > 0 && s.x > S.cam - 10 && s.x < S.cam + W + 10 && s.y > -10);

  const me = heroBox();
  for (const m of S.bolts) {
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (boxesTouch(me, { x: m.x, y: m.y + 6, w: 12, h: 12 })) { m.gone = true; hurt(1); }
  }
  S.bolts = S.bolts.filter((m) => !m.gone && m.y < GROUND + 30 && m.y > -40 && m.x > S.cam - 20 && m.x < S.cam + W + 40);
  for (const f of S.foes) if (f.awake && f.hp > 0 && boxesTouch(me, f)) hurt(1);
  if (b && b.awake && !b.dead && boxesTouch(me, b)) hurt(1);
}

function wreck(f, score) {
  S.wrecked++;
  S.score += score;
  burst(f.x - S.cam, f.y - f.h / 2, '#ff9f45', 16, 210, 6);
  burst(f.x - S.cam, f.y - f.h / 2, '#cbd5e1', 8, 150, 4);
  sound.noise(0.28, 0.35, 900);
}

const starsFor = (hp, wrecked, total) => 1 + (hp >= MAX_HP / 2 ? 1 : 0) + (wrecked >= Math.ceil(total * 0.75) ? 1 : 0);

function win() {
  S.score += S.hero.hp * 100;
  endLevel({ stars: starsFor(S.hero.hp, S.wrecked, S.total), score: S.score, title: S.level.boss ? 'Boss down!' : 'Gate reached!', reason: `${S.wrecked} of ${S.total} robots wrecked` });
}

function updateGame(dt) {
  S.time += dt;
  moveHero(dt);
  if (game.state !== 'playing') return;
  if (!S.locked) S.cam = Math.max(S.cam, clamp(S.hero.x - 230, 0, S.length - W));
  if (S.boss && !S.locked && S.cam >= S.arena - 1) { S.locked = true; S.boss.awake = true; floatText(S.boss.name + '!', W / 2, 140, '#ff6b6b'); }
  for (const f of S.foes) if (f.hp > 0) moveFoe(f, dt);
  S.foes = S.foes.filter((f) => f.hp > 0 && f.y < H + 80 && f.x > S.cam - 60);
  moveBoss(dt);
  hitThings(dt);
  if (game.state !== 'playing') return;
  if (S.boss ? S.boss.dead : S.hero.x > S.length - 50) win();
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  if (action === 'jump' && S.hero.onGround) {
    S.hero.vy = -JUMP_V;
    S.hero.onGround = false;
    sound.tone(280, 0.16, 'triangle', 0.14, 560);
  }
}
// Holding the mouse or a finger on the picture fires towards that spot
function onPointer(type, x, y) {
  if (type === 'down') S.mouse = { x, y };
  else if (type === 'up') S.mouse = null;
  else if (S.mouse) S.mouse = { x, y };
}

const hudValues = () => [
  ['Robots', S.wrecked + '/' + S.total], ['Gun', WEAPONS[S.hero.gun]], ['Score', S.score], ['Hearts', '♥ ' + Math.max(0, S.hero.hp)],
];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const THEMES = [
  { top: '#8ed1e8', low: '#fdf0c4', far: '#9bb7b4', near: '#6f8f8c', dirt: '#7a5c48', edge: '#d9a441' },
  { top: '#f6a15c', low: '#fbe0a6', far: '#b5718a', near: '#7c4f70', dirt: '#5b4358', edge: '#e76f51' },
  { top: '#2e4a62', low: '#88b7a8', far: '#3e6470', near: '#2b4652', dirt: '#394a4f', edge: '#8bd17c' },
  { top: '#1d1026', low: '#a63a2b', far: '#4a2038', near: '#2d1228', dirt: '#3b2630', edge: '#ff7b00' },
];

function drawBackdrop(c, th) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, th.top); g.addColorStop(0.85, th.low);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [color, speed, base, high] of [[th.far, 0.2, 360, 150], [th.near, 0.45, GROUND, 100]]) {
    c.fillStyle = color;
    const shift = S.cam * speed;
    for (let i = Math.floor(shift / 90) - 1; i < (shift + W) / 90 + 1; i++) {
      const x = i * 90 - shift;
      const h = 40 + (((i * 61) % high) + high) % high;
      c.fillRect(x, base - h, 70, h + H);
      if (i % 3 === 0) { c.fillRect(x + 20, base - h - 34, 12, 34); circle(c, x + 26, base - h - 44, 9); c.fill(); }
      if (i % 4 === 0) { c.save(); c.translate(x + 52, base - h); c.rotate(reduceMotion ? 0 : S.time * 0.4); for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 4); c.fillRect(-22, -5, 44, 10); } c.restore(); }
    }
  }
}

function eye(c, x, y, r, color = '#ff4d6d') {
  c.fillStyle = '#fff'; circle(c, x, y, r); c.fill();
  c.fillStyle = color; circle(c, x, y, r * 0.55); c.fill();
}

function drawFoe(c, f) {
  const toward = S.hero.x < f.x ? -1 : 1;
  c.save();
  c.translate(f.x - S.cam, f.y);
  const body = (color) => (f.flash > 0 ? '#ffffff' : color);
  if (f.kind === 'w') {
    const step = Math.sin(S.time * 8 + f.x) * 4;
    c.fillStyle = '#334155'; c.fillRect(-11, -10, 8, 10 + Math.min(0, step)); c.fillRect(3, -10, 8, 10 + Math.min(0, -step));
    c.fillStyle = body('#4d96a9'); roundRect(c, -15, -32, 30, 23, 5); c.fill();
    c.fillStyle = body('#8ecad6'); roundRect(c, -11, -44, 22, 14, 4); c.fill();
    eye(c, toward * 4, -37, 5);
    c.strokeStyle = '#334155'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -44); c.lineTo(0, -51); c.stroke();
  } else if (f.kind === 'r') {
    c.translate(0, -12);
    c.save(); c.rotate(f.x / 12);
    c.fillStyle = body('#d9534f'); circle(c, 0, 0, 13); c.fill();
    c.fillStyle = '#5b2333'; for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(11, -5); c.lineTo(19, 0); c.lineTo(11, 5); c.fill(); }
    c.restore();
    eye(c, toward * 3, -2, 5, '#1f2937');
  } else if (f.kind === 'h') {
    const squash = f.onGround ? 10 : 18;
    c.strokeStyle = '#475569'; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i <= 4; i++) c.lineTo(i % 2 ? 9 : -9, -(squash * i) / 4);
    c.stroke();
    c.fillStyle = body('#84b347'); roundRect(c, -15, -squash - 20, 30, 20, 9); c.fill();
    eye(c, -6, -squash - 11, 5); eye(c, 6, -squash - 11, 5);
  } else if (f.kind === 'd') {
    c.fillStyle = 'rgba(255,255,255,.7)'; const spin = Math.abs(Math.sin(S.time * 30)) * 14 + 4; c.fillRect(-16 - spin / 2, -28, spin, 3); c.fillRect(16 - spin / 2, -28, spin, 3);
    c.fillStyle = '#334155'; c.fillRect(-17, -26, 2, 10); c.fillRect(15, -26, 2, 10);
    c.fillStyle = body('#9d6bbf'); c.beginPath(); c.ellipse(0, -11, 18, 11, 0, 0, Math.PI * 2); c.fill();
    eye(c, toward * 3, -9, 6);
  } else {
    c.fillStyle = body('#6b7280'); roundRect(c, -18, -18, 36, 18, 4); c.fill();
    c.fillStyle = body('#c9a227'); c.beginPath(); c.arc(0, -18, 16, Math.PI, 0); c.fill();
    c.save(); c.translate(0, -26); c.rotate(aimAt(f.x, f.y - 28)); c.fillStyle = '#374151'; c.fillRect(6, -4, 18, 8); c.restore();
    eye(c, 0, -24, 5);
  }
  c.restore();
}

function drawBoss(c) {
  const b = S.boss;
  c.save();
  c.translate(b.x - S.cam, b.y);
  const body = (color) => (b.flash > 0 && Math.floor(S.time * 16) % 4 === 0 ? '#ffffff' : color);     // a blink, not a white-out
  if (b.kind === 'crane') {
    c.fillStyle = '#475569'; c.fillRect(-6, -430, 12, 300);
    c.fillStyle = body('#e9a820'); roundRect(c, -55, -140, 110, 100, 18); c.fill();
    c.strokeStyle = body('#b45309'); c.lineWidth = 14; c.lineCap = 'round';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 34, -46); c.lineTo(s * 48, -18); c.lineTo(s * 22, -4); c.stroke(); }
    eye(c, -18, -100, 17); eye(c, 22, -100, 12);
    c.fillStyle = '#1f2937'; c.fillRect(-32, -68, 62, 8);
  } else {
    c.fillStyle = '#1f2937'; c.fillRect(-52, -22, 34, 22); c.fillRect(18, -22, 34, 22);
    c.fillStyle = body('#7f1d3a'); roundRect(c, -65, -125, 130, 108, 16); c.fill();
    c.fillStyle = '#ff7b00'; roundRect(c, -38, -80, 76, 46, 8); c.fill();
    c.fillStyle = '#ffd166'; for (let i = 0; i < 4; i++) { const h = 14 + Math.sin(S.time * 8 + i * 2) * 7; c.fillRect(-30 + i * 17, -36 - h, 10, h); }
    c.fillStyle = body('#9f2b4c'); roundRect(c, -36, -156, 72, 36, 8); c.fill();
    c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(-34, -154); for (let i = 0; i < 3; i++) { c.lineTo(-22 + i * 22, -176); c.lineTo(-11 + i * 22, -156); } c.fill();
    eye(c, -15, -138, 9); eye(c, 15, -138, 9);
  }
  c.restore();
  if (b.awake) {
    c.fillStyle = 'rgba(0,0,0,.45)'; roundRect(c, 140, 18, 360, 14, 7); c.fill();
    c.fillStyle = '#ff4d6d'; roundRect(c, 140, 18, Math.max(14, 360 * clamp(b.hp / b.max, 0, 1)), 14, 7); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center'; c.fillText(b.name, W / 2, 50);
  }
}

/** The pilot: yellow jacket, red scarf, goggles and a blaster. */
function drawHero(c) {
  const p = S.hero;
  if (p.safe > 0 && Math.floor(p.safe * 14) % 2 === 0) return;
  c.save();
  c.translate(p.x - S.cam, p.y);
  const low = p.duck;
  const swing = p.vx && p.onGround ? Math.sin(S.time * 14) * 8 : p.onGround ? 0 : 6;
  const hip = low ? -8 : -18;
  c.lineCap = 'round';
  c.strokeStyle = '#2b3a55'; c.lineWidth = 8;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 4, hip); c.lineTo(s * 4 + s * swing, -3); c.stroke(); }
  c.fillStyle = '#f4b400'; roundRect(c, -11, hip - 18, 22, 20, 7); c.fill();
  c.fillStyle = '#e63946'; c.beginPath(); c.moveTo(-p.face * 6, hip - 16); c.lineTo(-p.face * 26, hip - 20 + Math.sin(S.time * 10) * 4); c.lineTo(-p.face * 8, hip - 9); c.fill();
  c.fillStyle = '#c68660'; circle(c, 0, hip - 26, 10); c.fill();
  c.fillStyle = '#5b4636'; c.beginPath(); c.arc(0, hip - 28, 11, Math.PI, 0); c.fill();
  c.fillStyle = '#9be7ff'; circle(c, p.face * 5, hip - 27, 4.5); c.fill();
  c.translate(0, low ? -14 : -28);
  c.rotate(Math.atan2(p.aim[1], p.aim[0]));
  c.fillStyle = '#374151'; roundRect(c, 4, -5, 20, 9, 3); c.fill();
  c.fillStyle = '#4cc9f0'; c.fillRect(20, -4, 5, 7);
  c.restore();
}

function drawGame(c, time) {
  const th = THEMES[S.level.theme];
  drawBackdrop(c, th);
  c.fillStyle = '#1a1420'; c.fillRect(0, GROUND, W, H - GROUND);       // pits are dark
  for (const [a, b] of S.ground) {
    if (b < S.cam || a > S.cam + W) continue;
    c.fillStyle = th.dirt; c.fillRect(a - S.cam, GROUND, b - a, H - GROUND);
    c.fillStyle = th.edge; c.fillRect(a - S.cam, GROUND, b - a, 7);
    c.fillStyle = 'rgba(0,0,0,.22)';
    for (let x = a + 20; x < b - 10; x += 48) { circle(c, x - S.cam, GROUND + 26 + (x % 3) * 8, 6); c.fill(); }
  }
  for (const l of S.ledges) {
    c.fillStyle = '#5b6273'; roundRect(c, l.x - S.cam, l.y, l.w, 14, 4); c.fill();
    c.fillStyle = th.edge; c.fillRect(l.x - S.cam + 3, l.y, l.w - 6, 4);
  }
  if (!S.level.boss) {
    const x = S.length - 50 - S.cam;
    c.fillStyle = '#374151'; c.fillRect(x - 6, GROUND - 100, 10, 100); c.fillRect(x + 40, GROUND - 100, 10, 100);
    c.fillStyle = '#06d6a0'; c.fillRect(x - 6, GROUND - 116, 56, 22);
    c.fillStyle = '#06281f'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center'; c.fillText('EXIT', x + 22, GROUND - 100);
  }
  for (const it of S.items) {
    if (it.taken) continue;
    const x = it.x - S.cam;
    const y = it.y + (reduceMotion ? 0 : Math.sin(time * 4 + it.x) * 3);
    c.fillStyle = it.kind === '+' ? '#ff5d8f' : '#2563eb'; circle(c, x, y, 13); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#fff'; c.font = 'bold 16px ' + INFO.font; c.textAlign = 'center'; c.fillText(it.kind === '+' ? '♥' : it.kind, x, y + 6);
  }
  if (S.boss && !S.boss.dead) drawBoss(c);
  for (const f of S.foes) if (f.x > S.cam - 40 && f.x < S.cam + W + 40) drawFoe(c, f);
  drawHero(c);
  for (const s of S.shots) { c.fillStyle = s.pierce ? '#7df9ff' : '#fff3a0'; circle(c, s.x - S.cam, s.y, s.pierce ? 6 : 4); c.fill(); }
  for (const m of S.bolts) {
    c.fillStyle = '#ff2e63'; circle(c, m.x - S.cam, m.y, 7); c.fill();
    c.fillStyle = '#fff'; circle(c, m.x - S.cam, m.y, 3); c.fill();
  }
  if (S.time < 4 && game.state === 'playing') {
    c.fillStyle = '#fff'; c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center';
    c.fillText('Space jump · J fire (or hold the mouse / a finger on a robot)', W / 2, H - 20);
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
const keys = { left: false, right: false, up: false, down: false, fire: false, jump: false };
const KEY_MAP = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down',
  ' ': 'jump', k: 'jump', z: 'jump', j: 'fire', x: 'fire', Enter: 'fire',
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
