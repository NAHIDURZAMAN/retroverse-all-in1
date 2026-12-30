/* =========================================================
   73 · CANAL BRAWLERS: game.js
   A cartoon beat 'em up. Animals have taken over the canal
   town: chain punches and kicks and send them home.
   Nobody gets hurt: beaten foes see stars and splash off.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building a street
             → fighter, foes and hits → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 440;
const INFO = { id: 'canal-brawlers', font: 'Verdana, "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels
     waves: one group of foes per stop along the street
       g goose (quick) · r raccoon · c crab (slow, hard shell) · f frog (hops)
       P Big Pinch (mid boss) · T Baron Bulrush (toad boss)
     barrels: stops that also have a barrel with a dumpling in it
     combo: hits in a row needed for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Bakery Steps', text: 'Punch three times in a row: the third one sends them flying.', waves: ['g', 'gg', 'gg'], barrels: [1], combo: 3 },
  { name: 'Fish Market', text: 'Raccoons are tougher. Kicks reach further than punches.', waves: ['gg', 'r', 'rg', 'rr'], barrels: [2], combo: 5 },
  { name: 'Lantern Bridge', text: 'Jump and kick to knock a foe right off its feet.', waves: ['rg', 'ggg', 'rrg', 'rgg'], barrels: [1], combo: 6 },
  { name: 'Frog Fountain', text: 'Frogs leap in. Step up or down the street to dodge.', waves: ['ff', 'fg', 'ffr', 'fffg'], barrels: [2], combo: 5 },
  { name: 'Big Pinch', text: 'A giant crab guards the lock gate. The spin attack gets through its claws.', waves: ['rg', 'cg', 'ff', 'P'], barrels: [0, 2], combo: 6 },
  { name: 'Boat Yard', text: 'Crabs have hard shells. Use kicks and jump attacks.', waves: ['cg', 'rr', 'ccg', 'rfg', 'cc'], barrels: [1, 3], combo: 7 },
  { name: 'Night Ferry', text: 'Fill the meter with hits, then spin when they crowd you.', night: true, waves: ['ggg', 'rfr', 'cgg', 'ffrr', 'rrgg'], barrels: [1, 3], combo: 8 },
  { name: 'Clock Square', text: 'Do not let them get on both sides of you.', night: true, waves: ['rrg', 'cfg', 'ggff', 'ccr', 'rfgg'], barrels: [2, 3], combo: 7 },
  { name: 'Reed Gate', text: 'The whole gang stands between you and the Baron.', night: true, waves: ['crg', 'ffrg', 'ccgg', 'rrrf', 'Pg'], barrels: [1, 3, 4], combo: 9 },
  { name: 'Baron Bulrush', text: 'The toad who started it all. Watch for his big belly flop.', night: true, waves: ['rfg', 'ccf', 'rrg', 'T'], barrels: [1, 2, 3], combo: 8 },
];
const starRules = (level) => ['Clear the street' + (level.waves.includes('T') ? ' and the Baron' : ''), 'Keep at least half your energy and never get knocked out', `Land ${level.combo} hits in a row`];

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
   Building a street
   --------------------------------------------------------- */
const TOP_Y = 285;               // the pavement runs from here …
const LOW_Y = 415;               // … down to the edge of the canal
const STOP = 430;                // distance between two fights
const FOES = {
  g: { hp: 24, speed: 95, dmg: 6, reach: 40, windup: 0.42, points: 100, size: 0.9 },
  r: { hp: 38, speed: 70, dmg: 8, reach: 42, windup: 0.5, points: 150, size: 1 },
  c: { hp: 58, speed: 45, dmg: 11, reach: 46, windup: 0.65, points: 200, size: 1.05 },
  f: { hp: 30, speed: 60, dmg: 8, reach: 40, windup: 0.5, points: 150, size: 0.9 },
  P: { hp: 170, speed: 55, dmg: 13, reach: 68, windup: 0.75, points: 1000, size: 1.8, boss: 'Big Pinch' },
  T: { hp: 300, speed: 50, dmg: 15, reach: 72, windup: 0.8, points: 2000, size: 2, boss: 'Baron Bulrush' },
};
// The moves: reach, damage, how long it takes, when it lands, and whether it knocks down
const MOVES = {
  punch: { reach: 46, dmg: 8, time: 0.24, hit: 0.08 },
  finish: { reach: 50, dmg: 15, time: 0.36, hit: 0.12, down: true },
  kick: { reach: 60, dmg: 13, time: 0.42, hit: 0.18 },
  air: { reach: 58, dmg: 16, time: 0.45, hit: 0.05, down: true },
  spin: { reach: 86, dmg: 22, time: 0.55, hit: 0.15, down: true, round: true },
};
const SPIN_COST = 40;
let S = null;

function setupLevel(level) {
  S = {
    level, cam: 0, time: 0, score: 0, lives: 3, lost: 0, stop: -1, goal: null,
    hero: { x: 90, y: 350, z: 0, vz: 0, face: 1, hp: 100, meter: 40, move: null, t: 0, landed: false, chain: 0, chainFor: 0, hurt: 0, safe: 0, step: 0 },
    foes: [], barrels: [], food: [], combo: 0, comboFor: 0, best: 0, walkTo: null,
  };
  nextStop();
}

/** Brings on the next group. The camera scrolls up to it, then stays until it is cleared. */
function nextStop() {
  S.stop++;
  S.goal = S.stop * STOP;
  const group = [...S.level.waves[S.stop]];
  group.forEach((type, i) => {
    // They come from the right, and after the first fight some sneak up from behind
    const behind = S.stop > 0 && i % 3 === 2;
    const x = behind ? S.goal - 40 - i * 12 : S.goal + W + 20 + i * 55;
    S.foes.push(makeFoe(type, x, TOP_Y + 15 + random() * (LOW_Y - TOP_Y - 30)));
  });
  if (S.level.barrels.includes(S.stop)) S.barrels.push({ x: S.goal + 260 + random() * 240, y: TOP_Y + 4, hp: 1 });
}

function makeFoe(type, x, y) {
  const f = FOES[type];
  return { type, x, y, z: 0, vz: 0, hp: f.hp, max: f.hp, face: -1, state: 'walk', t: 0, cool: 0.6 + random(), flash: 0, push: 0, side: random() < 0.5 ? -1 : 1 };
}

/* ---------------------------------------------------------
   Fighter, foes and hits
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  S.cam = Math.min(S.goal, S.cam + 260 * dt);
  moveHero(dt);
  for (const f of S.foes) {
    moveFoe(f, dt);
    if (game.state !== 'playing') return;
  }
  S.foes = S.foes.filter((f) => !(f.state === 'gone' && f.t > 0.9));
  if (S.comboFor > 0 && (S.comboFor -= dt) <= 0) S.combo = 0;
  const h = S.hero;
  for (const d of S.food) {
    if (Math.abs(d.x - h.x) < 24 && Math.abs(d.y - h.y) < 20 && h.z < 10) {
      d.eaten = true;
      h.hp = Math.min(100, h.hp + 30);
      floatText('Yum! +30', d.x, d.y - 60, '#ffe9a8');
      sound.tone(520, 0.2, 'sine', 0.2, 1040);
    }
  }
  S.food = S.food.filter((d) => !d.eaten);
  if (!S.foes.some((f) => f.state !== 'gone')) {
    if (S.stop + 1 < S.level.waves.length) {
      nextStop();
      floatText('Onwards →', S.cam + W - 120, 200, '#ffcf5c');
    } else if (!S.foes.length) win();
  }
}

function moveHero(dt) {
  const h = S.hero;
  h.safe = Math.max(0, h.safe - dt);
  h.hurt = Math.max(0, h.hurt - dt);
  if (h.chainFor > 0 && (h.chainFor -= dt) <= 0) h.chain = 0;
  if (h.z > 0 || h.vz > 0) {
    h.vz -= 1300 * dt;
    h.z = Math.max(0, h.z + h.vz * dt);
    if (h.z === 0) { h.vz = 0; if (h.move === 'air') h.move = null; }
  }
  if (h.move) {
    h.t += dt;
    const m = MOVES[h.move];
    if (!h.landed && h.t >= m.hit) strike(m);
    if (h.t >= m.time && h.move !== 'air') h.move = null;
  }
  if (h.hurt > 0 || (h.move && h.z === 0)) return;
  let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  let dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (dx || dy) S.walkTo = null;
  else if (S.walkTo) {
    const ex = S.walkTo.x - h.x;
    const ey = S.walkTo.y - h.y;
    dx = Math.abs(ex) > 5 ? Math.sign(ex) : 0;
    dy = Math.abs(ey) > 5 ? Math.sign(ey) : 0;
    if (!dx && !dy) S.walkTo = null;
  }
  if (dx && !h.move) h.face = dx;
  if (dx || dy) h.step += dt * 11;
  h.x = clamp(h.x + dx * 170 * dt, S.cam + 18, S.cam + W - 18);
  h.y = clamp(h.y + dy * 110 * dt, TOP_Y, LOW_Y);
}

function start(move) {
  const h = S.hero;
  h.move = move; h.t = 0; h.landed = false; S.walkTo = null;
  sound.noise(0.07, 0.12, move === 'punch' ? 2400 : 1300);
}

function punch() {
  const h = S.hero;
  if (h.hurt > 0 || h.move) return;
  if (h.z > 0) { start('air'); return; }
  if (h.chain >= 2) { h.chain = 0; start('finish'); } else start('punch');
}

function kick() {
  const h = S.hero;
  if (h.hurt > 0 || h.move) return;
  start(h.z > 0 ? 'air' : 'kick');
}

function jump() {
  const h = S.hero;
  if (h.hurt > 0 || h.move || h.z > 0) return;
  h.vz = 420;
  h.z = 0.1;
  sound.tone(240, 0.12, 'triangle', 0.14, 480);
}

function spin() {
  const h = S.hero;
  if (h.hurt > 0 || h.z > 0 || h.meter < SPIN_COST || h.move === 'spin') return;
  h.meter -= SPIN_COST;
  h.safe = Math.max(h.safe, MOVES.spin.time);
  start('spin');
  sound.tone(300, 0.45, 'sawtooth', 0.12, 900);
}

/** The moment a move lands: everyone in reach, on about the same line of the street, is hit. */
function strike(m) {
  const h = S.hero;
  h.landed = true;
  let count = 0;
  const near = (o, extra) => {
    const dx = (o.x - h.x) * h.face;
    if (Math.abs(o.y - h.y) > (m.round ? 44 : 24) + extra) return false;
    return m.round ? Math.abs(dx) < m.reach + extra : dx > -10 - extra && dx < m.reach + extra;
  };
  for (const f of S.foes) {
    const size = FOES[f.type].size;
    if (f.state === 'gone' || f.state === 'down' || !near(f, (size - 1) * 30)) continue;
    let dmg = m.dmg;
    // A crab's shell takes half of a plain punch
    if ((f.type === 'c' || f.type === 'P') && h.move === 'punch') dmg = dmg / 2;
    hitFoe(f, dmg, m.down, Math.sign(f.x - h.x) || h.face);
    count++;
  }
  for (const b of S.barrels) {
    if (b.hp <= 0 || !near(b, 4)) continue;
    b.hp = 0;
    S.food.push({ x: b.x, y: b.y + 14 });
    burst(b.x, b.y - 20, '#b5793f', 16);
    sound.noise(0.2, 0.3, 900);
  }
  S.barrels = S.barrels.filter((b) => b.hp > 0);
  if (!count) return;
  h.meter = Math.min(100, h.meter + (m.round ? 0 : 7 * count));
  if (h.move === 'punch') { h.chain++; h.chainFor = 0.7; }
  S.combo += count;
  S.comboFor = 1.6;
  S.best = Math.max(S.best, S.combo);
  S.score += 10 * count * Math.min(10, S.combo);
  if (S.combo > 2) floatText(S.combo + ' hits!', h.x, h.y - 100, '#ffcf5c');
}

function hitFoe(f, dmg, down, dir) {
  const type = FOES[f.type];
  f.hp -= dmg;
  f.flash = 1;
  burst(f.x, f.y - 30 * type.size - f.z, '#fff3b0', 7, 130, 4);
  sound.tone(190, 0.07, 'square', 0.1, 90);
  if (f.hp <= 0) {
    f.state = 'gone'; f.t = 0; f.vz = 260; f.push = dir * 150;
    S.score += type.points;
    floatText('+' + type.points, f.x, f.y - 70 * type.size, '#e9fbf6');
    sound.tone(500, 0.25, 'sine', 0.15, 120);
  } else if (down && !type.boss) {
    f.state = 'down'; f.t = 0; f.vz = 230; f.push = dir * 170;
  } else if (type.boss && !down) {
    f.push = dir * 30;                        // bosses shrug off small hits and keep going
  } else {
    f.state = 'dazed'; f.t = 0; f.push = dir * 30;
  }
}

function hurtHero(dmg, from) {
  const h = S.hero;
  if (h.safe > 0 || h.z > 30) return;
  h.hp = Math.max(0, h.hp - dmg);
  h.hurt = 0.3;
  h.safe = 0.7;
  h.move = null;
  h.chain = 0;
  S.combo = 0;
  h.x = clamp(h.x + Math.sign(h.x - from) * 14, S.cam + 18, S.cam + W - 18);
  burst(h.x, h.y - 44, '#ef5d87', 9);
  sound.tone(180, 0.2, 'sawtooth', 0.18, 80);
  if (h.hp > 0) return;
  S.lives--;
  S.lost++;
  if (S.lives <= 0) {
    endLevel({ stars: 0, score: S.score, title: 'Soaked!', reason: `${S.level.waves.length - S.stop} stops were still to clear` });
    return;
  }
  h.hp = 100; h.safe = 2.5; h.meter = 100;
  floatText('Back on your feet!', h.x, h.y - 110, '#7fd8c4');
}

function moveFoe(f, dt) {
  const type = FOES[f.type];
  const h = S.hero;
  f.t += dt;
  f.cool -= dt;
  f.flash = Math.max(0, f.flash - dt * 6);
  if (f.push) {
    f.x += f.push * dt;
    f.push *= Math.pow(0.02, dt);
    if (Math.abs(f.push) < 4) f.push = 0;
  }
  if (f.z > 0 || f.vz > 0) {
    f.vz -= 1100 * dt;
    f.z = Math.max(0, f.z + f.vz * dt);
    if (f.z === 0) f.vz = 0;
  }
  if (f.state === 'gone') return;
  // Once on screen, a foe stays on screen
  if (f.x > S.cam + 16 && f.x < S.cam + W - 16) f.inside = true;
  if (f.inside) f.x = clamp(f.x, S.cam + 18, S.cam + W - 18);
  if (f.state === 'dazed') { if (f.t > (type.boss ? 0.2 : 0.42)) f.state = 'walk'; return; }
  if (f.state === 'down') { if (f.t > 1.1) { f.state = 'walk'; f.cool = Math.max(f.cool, 0.4); } return; }
  const dx = h.x - f.x;
  const dy = h.y - f.y;
  if (f.state === 'walk' || f.state === 'wait') f.face = Math.sign(dx) || f.face;
  if (f.state === 'windup') {
    if (f.t < type.windup) return;
    f.state = 'swing'; f.t = 0;
    if (f.leap) { f.vz = 320; f.push = f.face * clamp(Math.abs(dx) * 3.9, 60, 520); }
    else if (Math.abs(dx) < type.reach + 8 && dx * f.face > -10 && Math.abs(dy) < 22 * type.size) hurtHero(type.dmg, f.x);
    return;
  }
  if (f.state === 'swing') {
    if (f.leap) {
      if (f.z > 0) return;
      f.leap = false;
      if (Math.abs(h.x - f.x) < type.reach + 10 * type.size && Math.abs(h.y - f.y) < 24 * type.size) hurtHero(type.dmg, f.x);
      sound.noise(0.25, type.boss ? 0.4 : 0.15, 400);
      f.t = 0; f.push = 0;
    }
    if (f.t > (type.boss ? 0.7 : 0.3)) { f.state = 'walk'; f.cool = (type.boss ? 0.9 : 1.1) + random() * 0.8; }
    return;
  }
  // Only two foes press the attack at once; the others circle and wait
  const busy = S.foes.filter((o) => o !== f && (o.state === 'windup' || o.state === 'swing')).length;
  const leaper = (f.type === 'f' || f.type === 'T') && f.inside;
  if (leaper && f.cool <= 0 && busy < 2 && Math.abs(dx) > 80 && Math.abs(dx) < 220 && Math.abs(dy) < 30) {
    f.state = 'windup'; f.t = 0; f.leap = true;
    return;
  }
  const ready = f.cool <= 0 && busy < 2;
  // A foe that is not ready holds back, but does not run away from a fight it is already in
  const gap = ready ? type.reach - 8 : clamp(Math.abs(dx), type.reach - 4, type.reach + 50);
  const side = f.x < h.x ? -1 : 1;
  const tx = h.x + side * gap;
  const ty = clamp(h.y + (ready ? 0 : f.side * 30), TOP_Y, LOW_Y);
  if (Math.abs(tx - f.x) > 4) f.x += Math.sign(tx - f.x) * type.speed * dt;
  if (Math.abs(ty - f.y) > 4) f.y += Math.sign(ty - f.y) * type.speed * 0.65 * dt;
  if (ready && f.inside && Math.abs(dx) <= type.reach && Math.abs(dy) < 16 * type.size) { f.state = 'windup'; f.t = 0; f.leap = false; }
}

function win() {
  const h = S.hero;
  const stars = starsFor(h.hp, S.lost, S.best, S.level.combo);
  S.score += Math.round(h.hp) * 10 + S.lives * 200 + S.best * 25;
  endLevel({ stars, score: S.score, title: 'The street is yours!', reason: `Best chain: ${S.best} hits, in ${formatTime(S.time)}` });
}
const starsFor = (hp, lost, best, need) => 1 + (hp >= 50 && lost === 0 ? 1 : 0) + (best >= need ? 1 : 0);

/* ---------- Controls ---------- */
const keys = { left: false, right: false, up: false, down: false, punch: false, kick: false, jump: false, spin: false };
const KEY_MAP = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down',
  j: 'punch', ' ': 'punch', Enter: 'punch', z: 'punch', k: 'kick', x: 'kick', l: 'jump', c: 'jump', i: 'spin', v: 'spin',
};
const onKey = () => false;
function onPress(action) {
  if (game.state !== 'playing') return;
  const moves = { punch, kick, jump, spin };
  if (moves[action]) moves[action]();
}
/** Mouse or finger on the street: tap a foe next to you to punch it, anywhere else to walk there. */
function onPointer(type, x, y, kind, button) {
  if (type !== 'down') return;
  const h = S.hero;
  const wx = x + S.cam;
  const foe = S.foes.find((f) => f.state !== 'gone' && Math.abs(f.x - wx) < 30 * FOES[f.type].size && y > f.y - 80 * FOES[f.type].size && y < f.y + 12);
  if (foe && Math.abs(foe.x - h.x) < 72 && Math.abs(foe.y - h.y) < 26) {
    h.face = Math.sign(foe.x - h.x) || h.face;
    if (button === 2) kick(); else punch();
  } else if (button === 2) kick();
  else if (foe) S.walkTo = { x: foe.x - Math.sign(foe.x - h.x) * 36, y: foe.y };
  else S.walkTo = { x: wx, y: clamp(y, TOP_Y, LOW_Y) };
}
document.getElementById('game').addEventListener('contextmenu', (e) => e.preventDefault());

const hudValues = () => [
  ['Energy', Math.ceil(S.hero.hp)], ['Lives', S.lives],
  ['Spin', S.hero.meter >= SPIN_COST ? 'Ready!' : Math.floor(S.hero.meter / SPIN_COST * 100) + '%'], ['Score', S.score],
];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function box(c, color, x, y, w, h, r = 3) {
  c.fillStyle = color;
  roundRect(c, x, y, w, h, r);
  c.fill();
}
function dot(c, color, x, y, r) {
  c.fillStyle = color;
  circle(c, x, y, r);
  c.fill();
}
function limb(c, color, width, x1, y1, x2, y2) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}

function drawTown(c, time) {
  const night = S.level.night;
  const g = c.createLinearGradient(0, 0, 0, 260);
  g.addColorStop(0, night ? '#0c1838' : '#5fb7c9');
  g.addColorStop(1, night ? '#3d3468' : '#ffc9a3');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  dot(c, night ? '#f1eeff' : '#fff2b8', 540, 60, 24);
  // Tall narrow houses along the water
  const colors = night ? ['#4a3a5e', '#2f5061', '#5c3b4b', '#3b4a63'] : ['#e8705f', '#f2b35d', '#5aa89a', '#c96f8e'];
  const shift = S.cam * 0.55;
  for (let i = Math.floor(shift / 92) - 1; i * 92 - shift < W; i++) {
    const x = i * 92 - shift;
    const n = ((i % 4) + 4) % 4;
    const tall = 120 + ((i * 37) % 60 + 60) % 60;
    const top = 262 - tall;
    c.fillStyle = colors[n];
    c.fillRect(x, top, 88, tall);
    c.beginPath(); c.moveTo(x - 2, top); c.lineTo(x + 44, top - 30 - n * 4); c.lineTo(x + 90, top); c.fill();
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 2; col++) box(c, night && (i + row + col) % 3 === 0 ? '#ffd970' : '#17323f', x + 16 + col * 36, top + 14 + row * 36, 20, 24, 8);
    }
  }
  // Pavement and canal
  c.fillStyle = night ? '#475468' : '#b9a792';
  c.fillRect(0, 262, W, 166);
  c.strokeStyle = 'rgba(0,0,0,.13)'; c.lineWidth = 2;
  for (let x = -(S.cam % 80); x < W + 80; x += 80) { c.beginPath(); c.moveTo(x + 30, 262); c.lineTo(x - 20, 428); c.stroke(); }
  for (const y of [300, 345, 395]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  c.fillStyle = night ? '#10283c' : '#2b7a86';
  c.fillRect(0, 428, W, 12);
  c.strokeStyle = 'rgba(255,255,255,.45)';
  for (let i = 0; i < 9; i++) {
    const x = ((i * 90 - S.cam + (reduceMotion ? 0 : time * 14)) % 810 + 810) % 810 - 60;
    c.beginPath(); c.moveTo(x, 434); c.lineTo(x + 26, 434); c.stroke();
  }
  for (let x = 200 - (S.cam % 340); x < W + 40; x += 340) {
    limb(c, '#1c2b33', 5, x, 275, x, 190);
    dot(c, night ? 'rgba(255,217,112,.25)' : 'rgba(255,255,255,0)', x, 186, 30);
    dot(c, '#ffd970', x, 186, 8);
  }
}

/** The ferry keeper: cap, striped shirt and big gloves. */
function drawHero(c, time) {
  const h = S.hero;
  dot(c, 'rgba(0,0,0,.2)', h.x, h.y, 13);
  if (h.safe > 0 && h.move !== 'spin' && !reduceMotion && Math.floor(S.time * 12) % 2) return;
  const m = h.move;
  const out = m ? Math.sin(Math.PI * clamp(h.t / (MOVES[m].hit * 2), 0, 1)) : 0;
  const walk = !m && h.z === 0 && (keys.left || keys.right || keys.up || keys.down || S.walkTo) ? Math.sin(h.step) * 8 : 0;
  c.save();
  c.translate(h.x, h.y - h.z);
  c.scale(m === 'spin' ? Math.cos(h.t * 28) : h.face, 1);
  if (m === 'kick' || m === 'air') { limb(c, '#22415c', 9, -3, -24, -8, -3); limb(c, '#22415c', 9, 3, -26, 14 + 30 * (m === 'air' ? 1 : out), -22); dot(c, '#7a4a2b', 16 + 30 * (m === 'air' ? 1 : out), -22, 6); }
  else { limb(c, '#22415c', 9, -4, -24, -6 + walk, -4); limb(c, '#22415c', 9, 4, -24, 6 - walk, -4); }
  box(c, '#f4efe2', -12, -52, 24, 30, 9);
  c.fillStyle = '#2f8fb0';
  for (let y = -46; y < -26; y += 8) c.fillRect(-12, y, 24, 4);
  dot(c, '#d99a72', 2, -61, 11);
  box(c, '#ef5d87', -10, -76, 22, 10, 6); box(c, '#ef5d87', 6, -69, 12, 4, 2);
  dot(c, '#231a20', 7, -61, 2);
  const reach = m === 'punch' || m === 'finish' ? out * (m === 'finish' ? 30 : 24) : m === 'spin' ? 24 : 0;
  limb(c, '#d99a72', 6, -6, -44, m === 'spin' ? -30 : -12, -34 - walk / 2);
  dot(c, '#ffcf5c', m === 'spin' ? -32 : -13, -33 - walk / 2, 7);
  limb(c, '#d99a72', 6, 6, -44, 14 + reach, -40 + walk / 3);
  dot(c, '#ffcf5c', 16 + reach, -40 + walk / 3, m === 'finish' ? 10 : 7);
  c.restore();
  if (m === 'spin') {
    c.strokeStyle = 'rgba(127,216,196,.8)'; c.lineWidth = 4;
    c.beginPath(); c.ellipse(h.x, h.y - 34, 66, 20, 0, time * 12, time * 12 + 4.5); c.stroke();
  }
}

function drawFoe(c, f) {
  const type = FOES[f.type];
  dot(c, 'rgba(0,0,0,.2)', f.x, f.y, 13 * type.size);
  c.save();
  c.translate(f.x, f.y - f.z);
  if (f.state === 'gone') c.globalAlpha = clamp(1 - f.t, 0, 1);
  c.scale(f.face * type.size, type.size);
  if (f.state === 'down' || f.state === 'gone') { c.translate(0, -14); c.rotate(-Math.PI / 2.3); c.translate(0, 14); }
  const walk = f.state === 'walk' ? Math.sin(f.t * 10) * 5 : 0;
  const hit = f.state === 'swing' ? 16 : f.state === 'windup' ? -8 : 0;
  const white = f.flash > 0.5 ? '#fff' : null;
  if (f.type === 'g') {
    limb(c, '#f08c2e', 4, -4, -16, -4 + walk, -2); limb(c, '#f08c2e', 4, 5, -16, 5 - walk, -2);
    dot(c, white || '#f2f4f7', -3, -24, 14);
    limb(c, white || '#f2f4f7', 8, 5, -28, 10 + hit / 2, -52);
    dot(c, white || '#f2f4f7', 11 + hit / 2, -54, 9);
    c.fillStyle = '#f08c2e'; c.beginPath(); c.moveTo(17 + hit / 2, -58); c.lineTo(32 + hit, -52); c.lineTo(17 + hit / 2, -49); c.fill();
    dot(c, '#1d1d24', 13 + hit / 2, -56, 2);
  } else if (f.type === 'r') {
    limb(c, '#4e4a57', 7, -5, -18, -6 + walk, -3); limb(c, '#4e4a57', 7, 5, -18, 6 - walk, -3);
    limb(c, '#8b8696', 9, -10, -24, -24, -40); dot(c, '#3d3944', -25, -42, 6);
    box(c, white || '#8b8696', -12, -44, 24, 30, 11);
    dot(c, white || '#8b8696', 2, -54, 13);
    dot(c, '#8b8696', -7, -66, 5); dot(c, '#8b8696', 11, -66, 5);
    box(c, '#2b2833', -6, -59, 20, 8, 4); dot(c, '#fff', 2, -55, 2.5); dot(c, '#fff', 10, -55, 2.5);
    dot(c, '#2b2833', 13, -48, 3);
    limb(c, '#8b8696', 6, 6, -36, 18 + hit, -34); dot(c, '#4e4a57', 19 + hit, -34, 5);
  } else if (f.type === 'c' || f.type === 'P') {
    for (const x of [-12, -4, 6, 14]) limb(c, '#b5402f', 4, x, -18, x * 1.5 + (x % 8 ? walk : -walk), -2);
    c.fillStyle = white || (f.type === 'P' ? '#d1495b' : '#e8663d');
    c.beginPath(); c.ellipse(0, -28, 24, 17, 0, 0, Math.PI * 2); c.fill();
    for (const x of [-7, 7]) { limb(c, '#b5402f', 3, x, -42, x, -52); dot(c, '#fff', x, -54, 5); dot(c, '#1d1d24', x + 2, -54, 2.5); }
    for (const [x, y] of [[-27, -36], [26 + hit, -32]]) {
      dot(c, white || '#e8663d', x, y, 10);
      c.fillStyle = '#113544'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 11, y - 8); c.lineTo(x + 11, y - 1); c.fill();
    }
  } else {
    const baron = f.type === 'T';
    const skin = white || (baron ? '#7f9b3a' : '#5cc46a');
    const tuck = f.z > 0 ? -6 : 0;
    limb(c, skin, 8, -8, -16, -20, -8 + tuck); limb(c, skin, 8, -20, -8 + tuck, -8, -2 + tuck);
    limb(c, skin, 8, 8, -16, 20, -8 + tuck); limb(c, skin, 8, 20, -8 + tuck, 12, -2 + tuck);
    c.fillStyle = skin; c.beginPath(); c.ellipse(0, -28, 19, 18, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e6edb0'; c.beginPath(); c.ellipse(3, -24, 11, 12, 0, 0, Math.PI * 2); c.fill();
    for (const x of [-7, 9]) { dot(c, skin, x, -46, 8); dot(c, '#fff', x + 1, -47, 5); dot(c, '#1d1d24', x + 3, -47, 2.5); }
    limb(c, '#2f4a25', 2, -3, -35, 15 + hit / 2, -36);
    if (baron) { box(c, '#1d1d24', -11, -70, 24, 16, 2); box(c, '#1d1d24', -16, -56, 34, 4, 2); box(c, '#ef5d87', -11, -61, 24, 4, 1); }
    limb(c, skin, 6, 12, -30, 24 + hit, -24);
  }
  c.restore();
  const head = f.y - f.z - 76 * type.size;
  if (f.state === 'windup') {                     // the warning before an attack
    dot(c, '#ffcf5c', f.x, head, 10);
    c.fillStyle = '#3a1020'; c.font = 'bold 15px ' + INFO.font; c.textAlign = 'center'; c.fillText('!', f.x, head + 5);
  } else if (f.state === 'dazed' || f.state === 'down' || f.state === 'gone') {
    c.fillStyle = '#ffe27a'; c.font = '14px ' + INFO.font; c.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = (reduceMotion ? 0 : f.t * 7) + i * 2.1;
      c.fillText('★', f.x + Math.cos(a) * 16, head + 26 + Math.sin(a) * 5);
    }
  }
}

function drawGame(c, time) {
  drawTown(c, time);
  c.save();
  c.translate(-Math.round(S.cam), 0);
  // Draw from the back of the street to the front, so nearer things cover farther ones
  const things = [
    { y: S.hero.y, draw: () => drawHero(c, time) },
    ...S.foes.map((f) => ({ y: f.y, draw: () => drawFoe(c, f) })),
    ...S.barrels.map((b) => ({ y: b.y, draw: () => { box(c, '#9b6238', b.x - 15, b.y - 36, 30, 36, 9); c.fillStyle = '#4c3222'; c.fillRect(b.x - 15, b.y - 28, 30, 4); c.fillRect(b.x - 15, b.y - 12, 30, 4); } })),
    ...S.food.map((d) => ({ y: d.y, draw: () => { dot(c, '#fff6df', d.x, d.y - 10, 11); dot(c, '#fff6df', d.x, d.y - 20, 5); c.strokeStyle = '#c99a5b'; c.lineWidth = 2; circle(c, d.x, d.y - 10, 11); c.stroke(); } })),
  ];
  things.sort((a, b) => a.y - b.y).forEach((t) => t.draw());
  c.restore();
  const boss = S.foes.find((f) => FOES[f.type].boss && f.state !== 'gone');
  if (boss) {
    box(c, 'rgba(4,18,26,.65)', 170, 14, 300, 16, 8);
    box(c, '#ef5d87', 173, 17, Math.max(1, 294 * boss.hp / boss.max), 10, 5);
    c.fillStyle = '#fff'; c.font = 'bold 13px ' + INFO.font; c.textAlign = 'center'; c.fillText(FOES[boss.type].boss, W / 2, 46);
  }
  if (S.combo > 1) {
    c.fillStyle = '#ffcf5c'; c.font = 'italic bold 26px ' + INFO.font; c.textAlign = 'left';
    c.fillText(S.combo + ' chain', 18, 76);
  }
}

/* ---------------------------------------------------------
   Saving: unlocked level, stars and best score per level
   --------------------------------------------------------- */
const STORAGE_KEY = 'retroverse:' + INFO.id;
let progress = { unlocked: 1, levels: {} };

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, unlocked: progress.unlocked, levels: progress.levels,
      soundOn: sound.on,
    }));
  } catch (e) { /* private mode: play without saving */ }
}

/** Reads the save and checks every value, so a damaged save can't break the game. */
function loadProgress() {
  progress = { unlocked: 1, levels: {} };
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || data.version !== 1) return;
  const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
  progress.unlocked = Math.max(1, whole(data.unlocked, LEVELS.length));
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
const game = { state: 'menu', level: 0, silent: false, result: null, endTimer: 0 };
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
  const level = LEVELS[index];
  $('intro-number').textContent = `Level ${index + 1} of ${LEVELS.length}`;
  $('intro-title').textContent = level.name;
  $('intro-text').textContent = level.text;
  $('intro-stars').innerHTML = starRules(level).map((rule) => `<li>★ ${rule}</li>`).join('');
  showScreen('intro');
}

function startLevel(index) {
  game.level = index;
  particles.length = 0;
  floaters.length = 0;
  game.result = null;
  setupLevel(LEVELS[index]);
  $('hud-level').textContent = `${index + 1} · ${LEVELS[index].name}`;
  showScreen('playing');
  updateHud();
}

const restart = () => startLevel(game.level);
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
  if (won) {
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
  $('result-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= r.stars ? 'on' : ''}">★</span>`).join('');
  $('result-stars').setAttribute('aria-label', r.stars + ' of 3 stars');
  $('result-score').textContent = 'Score: ' + r.score;
  $('result-record').classList.toggle('hidden', !r.record);
  $('next-btn').classList.toggle('hidden', !r.won || game.level + 1 >= LEVELS.length);
  showScreen('result');
}

function goBack() {
  if (game.state === 'playing') pauseGame();
  else if (game.state === 'levels') showMenu();
  else if (game.state === 'paused' || game.state === 'result') showLevels();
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
   keys and KEY_MAP are defined above; keys.x is true while held
   --------------------------------------------------------- */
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.button);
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
  ctx.translate(-Math.round(S.cam), 0);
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
