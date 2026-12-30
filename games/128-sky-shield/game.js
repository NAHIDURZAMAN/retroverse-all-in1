/* =========================================================
   128 · SKY SHIELD: game.js
   Burst flares in the path of falling stones to keep the valley towns lit.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the valley
             → flares, bursts and stones → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'sky-shield', font: '"Trebuchet MS", "Lucida Grande", "DejaVu Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels
     rocks: how many fall · gap: seconds between them · speed: px/s
     mix: which kinds, picked at random: s stone · i iron (2 bursts) · e ember (splits) · c comet (fast) · w wisp (sways)
     ammo: flares in each of the three lamps · spare: flares to have left for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Frost', text: 'Tap the sky just ahead of a falling stone. The burst does the rest.', rocks: 10, gap: 2.4, speed: 42, mix: 's', ammo: 8, spare: 9 },
  { name: 'Shower Night', text: 'More stones, closer together. One burst can catch two.', rocks: 16, gap: 1.8, speed: 48, mix: 's', ammo: 9, spare: 8 },
  { name: 'Iron Rain', text: 'Grey iron stones survive one burst. Give them a second.', rocks: 16, gap: 1.9, speed: 46, mix: 'sssi', ammo: 10, spare: 7 },
  { name: 'Embers', text: 'Orange embers split in three half way down. Catch them high.', rocks: 16, gap: 2.2, speed: 48, mix: 'sse', ammo: 11, spare: 8 },
  { name: 'Blue Visitors', text: 'Comets are twice as quick. Aim well ahead.', rocks: 20, gap: 1.8, speed: 50, mix: 'sssc', ammo: 11, spare: 7 },
  { name: 'Drifting Wisps', text: 'Wisps sway from side to side on their way down.', rocks: 20, gap: 1.8, speed: 50, mix: 'ssw', ammo: 11, spare: 7 },
  { name: 'Iron and Fire', text: 'Iron and embers together. Save flares for them.', rocks: 22, gap: 1.8, speed: 52, mix: 'ssie', ammo: 14, spare: 6 },
  { name: 'Short Supply', text: 'The lamps are low on flares. Make every burst count.', rocks: 20, gap: 1.9, speed: 52, mix: 'sssw', ammo: 9, spare: 4 },
  { name: 'The Storm', text: 'Everything at once, and quickly.', rocks: 28, gap: 1.45, speed: 56, mix: 'sssiecw', ammo: 17, spare: 7 },
  { name: 'Longest Night', text: 'Hold the valley until dawn.', rocks: 36, gap: 1.35, speed: 58, mix: 'ssssiecw', ammo: 22, spare: 8 },
];
const EXTRA = null;
const starRules = (level) => ['Clear the sky with at least 3 of the 6 towns still lit', 'Lose no town', `Have ${level.spare} or more flares left`];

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
   The valley
   --------------------------------------------------------- */
const GROUND = 644;
const NEEDED = 3;                // towns that must stay lit
const BURST = 46;                // largest radius of a flare burst
const FLARE_SPEED = 640;
const TOWNS = [92, 140, 188, 292, 340, 388].map((x) => ({ x }));
const LAMPS = [34, 240, 446].map((x) => ({ x }));
const KINDS = {
  s: { r: 9, hp: 1, speed: 1, color: '#d9c7a3', score: 50 },
  i: { r: 11, hp: 2, speed: 0.85, color: '#9fb0c2', score: 120 },
  e: { r: 11, hp: 1, speed: 0.95, color: '#ff8a3c', score: 80 },
  c: { r: 8, hp: 1, speed: 1.9, color: '#7fe0ff', score: 130 },
  w: { r: 9, hp: 1, speed: 0.9, color: '#c9a7ff', score: 100 },
  f: { r: 6, hp: 1, speed: 1.1, color: '#ffb15c', score: 30 },   // a fragment of an ember
};
let S = null;

function setupLevel(level) {
  S = {
    level, time: 0, score: 0, spawned: 0, next: 1.2, rocks: [], flares: [], bursts: [], burstId: 0, cool: 0,
    towns: TOWNS.map((t) => ({ x: t.x, alive: true })),
    lamps: LAMPS.map((l) => ({ x: l.x, ammo: level.ammo, alive: true })),
    aim: { x: W / 2, y: 320 }, shake: 0,
  };
}

const flaresLeft = () => S.lamps.reduce((n, l) => n + (l.alive ? l.ammo : 0), 0);
const townsLeft = () => S.towns.filter((t) => t.alive).length;

/** Where a stone is at age t. Straight lines, except that wisps sway. */
function rockAt(rock, t) {
  return { x: rock.x0 + rock.vx * t + (rock.kind === 'w' ? Math.sin(t * 1.8 + rock.phase) * 26 : 0), y: rock.y0 + rock.vy * t };
}

function addRock(kind, x0, y0, target, speed) {
  const tx = target.x + rand(-8, 8);
  const time = (GROUND - y0) / (speed * KINDS[kind].speed);
  const rock = { kind, x0, y0, vx: (tx - x0) / time, vy: (GROUND - y0) / time, age: 0, hp: KINDS[kind].hp, hitBy: [], target, phase: rand(0, 6.28), x: x0, y: y0, dead: false };
  if (kind === 'w') { rock.phase = 0; rock.vx = (tx - x0 - Math.sin(time * 1.8) * 26) / time; }
  if (kind === 'e') rock.splitY = rand(270, 340);
  Object.assign(rock, rockAt(rock, 0));
  S.rocks.push(rock);
  return rock;
}

/** Stones aim at whatever still stands: towns mostly, now and then a lamp. */
function pickTarget() {
  const towns = S.towns.filter((t) => t.alive);
  const lamps = S.lamps.filter((l) => l.alive);
  if (lamps.length && random() < 0.15) return pick(lamps);
  // spread the falling stones: prefer a town that nothing is heading for yet
  const free = towns.filter((t) => !S.rocks.some((r) => !r.dead && r.target === t));
  return pick(free.length ? free : towns.length ? towns : TOWNS);
}

/* ---------------------------------------------------------
   Flares, bursts and stones
   --------------------------------------------------------- */
/** Sends a flare to (x, y) from the nearest lamp that still has one. */
function fire(x, y) {
  if (S.cool > 0) return false;
  x = clamp(x, 8, W - 8);
  y = clamp(y, 30, GROUND - 50);
  const lamp = S.lamps.filter((l) => l.alive && l.ammo > 0).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
  if (!lamp) { sound.tone(130, 0.12, 'square', 0.1); return false; }
  lamp.ammo--;
  S.cool = 0.12;
  S.flares.push({ x0: lamp.x, y0: GROUND - 26, x1: x, y1: y, t: 0, dur: Math.hypot(x - lamp.x, y - (GROUND - 26)) / FLARE_SPEED });
  sound.tone(280, 0.18, 'sawtooth', 0.07, 900);
  return true;
}

function addBurst(x, y, max) {
  S.bursts.push({ id: ++S.burstId, x, y, max, age: 0, r: 0 });
}

/** A burst grows for 0.3 s, holds for 0.35 s and shrinks for 0.3 s. */
const burstRadius = (b) => b.max * clamp(Math.min(b.age / 0.3, (0.95 - b.age) / 0.3), 0, 1);

function hitRock(rock, burstId) {
  rock.hitBy.push(burstId);
  if (--rock.hp > 0) {
    sound.tone(180, 0.1, 'square', 0.12);
    burst(rock.x, rock.y, '#dfe8f2', 8, 120, 3);
    return;
  }
  rock.dead = true;
  const k = KINDS[rock.kind];
  S.score += k.score;
  floatText('+' + k.score, rock.x, rock.y - 10, k.color);
  burst(rock.x, rock.y, k.color, 14, 170, 4);
  sound.noise(0.22, 0.25, 1200);
  addBurst(rock.x, rock.y, 24);        // every broken stone makes a small burst: chains!
}

function strike(rock) {
  rock.dead = true;
  addBurst(rock.x, GROUND, 18);
  burst(rock.x, GROUND - 4, '#ff7a45', 26, 210, 4);
  sound.noise(0.5, 0.45, 400);
  S.shake = 0.35;
  for (const t of S.towns) if (t.alive && Math.abs(t.x - rock.x) < 24) { t.alive = false; floatText('Town lost!', clamp(t.x, 50, W - 50), GROUND - 34, '#ff8a7a'); }
  for (const l of S.lamps) if (l.alive && Math.abs(l.x - rock.x) < 24) { l.alive = false; floatText('Lamp lost!', clamp(l.x, 50, W - 50), GROUND - 34, '#ff8a7a'); }
}

function updateGame(dt) {
  const L = S.level;
  S.time += dt;
  S.cool = Math.max(0, S.cool - dt);
  S.shake = Math.max(0, S.shake - dt);
  const dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  S.aim.x = clamp(S.aim.x + dx * 340 * dt, 8, W - 8);
  S.aim.y = clamp(S.aim.y + dy * 340 * dt, 30, GROUND - 50);

  S.next -= dt;
  if (S.next <= 0 && S.spawned < L.rocks) {
    S.spawned++;
    S.next = L.gap * rand(0.7, 1.3);
    addRock(pick([...L.mix]), rand(30, W - 30), -12, pickTarget(), L.speed);
  }

  for (const f of S.flares) {
    f.t += dt;
    if (f.t >= f.dur) { addBurst(f.x1, f.y1, BURST); sound.noise(0.25, 0.2, 2200); burst(f.x1, f.y1, '#ffe3a1', 10, 130, 3); }
  }
  S.flares = S.flares.filter((f) => f.t < f.dur);
  for (const b of S.bursts) { b.age += dt; b.r = burstRadius(b); }

  for (const rock of [...S.rocks]) {
    rock.age += dt;
    Object.assign(rock, rockAt(rock, rock.age));
    for (const b of S.bursts) {
      if (rock.dead) break;
      if (b.r > 0 && !rock.hitBy.includes(b.id) && Math.hypot(b.x - rock.x, b.y - rock.y) < b.r + KINDS[rock.kind].r) hitRock(rock, b.id);
    }
    if (rock.dead) continue;
    if (rock.splitY && rock.y >= rock.splitY) {
      rock.dead = true;
      burst(rock.x, rock.y, '#ff8a3c', 12, 140, 3);
      sound.tone(700, 0.15, 'triangle', 0.12, 250);
      for (let i = 0; i < 3; i++) addRock('f', rock.x, rock.y, i === 1 ? rock.target : pickTarget(), L.speed);
    } else if (rock.y >= GROUND - 8) strike(rock);
  }
  S.rocks = S.rocks.filter((r) => !r.dead);
  S.bursts = S.bursts.filter((b) => b.age < 0.95);

  if (townsLeft() < NEEDED) {
    endLevel({ stars: 0, score: S.score, title: 'The valley went dark', reason: `${L.rocks - S.spawned + S.rocks.length} stones were still to come` });
  } else if (S.spawned >= L.rocks && !S.rocks.length && !S.bursts.length) {
    S.score += townsLeft() * 100 + flaresLeft() * 20;
    endLevel({ stars: starsFor(townsLeft(), flaresLeft(), L.spare), score: S.score, title: 'The sky is clear', reason: `${townsLeft()} of 6 towns lit, ${flaresLeft()} flares left` });
  }
}

const starsFor = (towns, flares, spare) => (towns >= NEEDED ? 1 + (towns === TOWNS.length ? 1 : 0) + (flares >= spare ? 1 : 0) : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'fire') fire(S.aim.x, S.aim.y); }
function onPointer(type, x, y) {
  S.aim.x = clamp(x, 8, W - 8);
  S.aim.y = clamp(y, 30, GROUND - 50);
  if (type === 'down') fire(x, y);
}

const hudValues = () => [['Stones', S.level.rocks - S.spawned + S.rocks.length], ['Towns', townsLeft()], ['Flares', flaresLeft()], ['Score', S.score]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const STARS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 197 + 31) % W, y: (i * 331 + 17) % 520, s: i % 9 === 0 ? 2 : 1 }));

function ridge(c, color, base, peaks) {
  c.fillStyle = color;
  c.beginPath(); c.moveTo(0, H); c.lineTo(0, base);
  peaks.forEach(([x, y]) => c.lineTo(x, y));
  c.lineTo(W, base); c.lineTo(W, H); c.fill();
}

function drawTown(c, t, i, time) {
  c.save();
  c.translate(t.x, GROUND);
  if (t.alive) {
    [[-22, 14, 14], [-7, 22, 13], [8, 16, 15]].forEach(([x, h, w], n) => {
      c.fillStyle = '#e9d8b4'; c.fillRect(x, -h, w, h);
      c.fillStyle = ['#c65d45', '#3f8a7d', '#a8486c'][(i + n) % 3];
      c.beginPath(); c.moveTo(x - 2, -h); c.lineTo(x + w / 2, -h - 8); c.lineTo(x + w + 2, -h); c.fill();
      c.fillStyle = !reduceMotion && Math.sin(time * 2 + i * 3 + n * 5) > 0.95 ? '#fff6c9' : '#ffb938';
      c.fillRect(x + w / 2 - 2, -h + 4, 4, 5);
    });
  } else {
    c.fillStyle = '#4b4a52';
    c.beginPath(); c.moveTo(-24, 0); c.lineTo(-16, -9); c.lineTo(-9, -4); c.lineTo(0, -12); c.lineTo(8, -3); c.lineTo(17, -8); c.lineTo(24, 0); c.fill();
    c.fillStyle = 'rgba(180,180,190,.25)';
    for (let n = 0; n < 3; n++) { const p = (time * 0.4 + n / 3) % 1; circle(c, Math.sin(p * 5 + i) * 5, -14 - (reduceMotion ? n * 10 : p * 36), 3 + (reduceMotion ? n : p * 5)); c.fill(); }
  }
  c.restore();
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#071726'); sky.addColorStop(0.65, '#12394d'); sky.addColorStop(1, '#2b6766');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.save();
  if (S.shake > 0 && !reduceMotion) c.translate(Math.sin(time * 90) * S.shake * 10, 0);
  // Chart lines of a sky survey
  c.strokeStyle = 'rgba(127,200,188,.12)'; c.lineWidth = 1;
  for (let r = 140; r < 760; r += 110) { circle(c, W / 2, GROUND + 60, r); c.stroke(); }
  c.fillStyle = '#cfe8ff';
  for (const s of STARS) c.fillRect(s.x, s.y, s.s, s.s);
  c.fillStyle = '#f5ecd2'; circle(c, 404, 74, 24); c.fill();
  c.fillStyle = '#0a1f30'; circle(c, 394, 68, 21); c.fill();
  ridge(c, '#17475a', 560, [[60, 500], [130, 566], [225, 478], [300, 556], [385, 505], [440, 548]]);
  ridge(c, '#0f3340', 606, [[50, 575], [120, 612], [190, 566], [280, 616], [350, 570], [430, 610]]);
  c.fillStyle = '#0a2129'; c.fillRect(-10, GROUND, W + 20, H - GROUND);
  c.fillStyle = '#4f9a86'; c.fillRect(-10, GROUND, W + 20, 2);

  S.towns.forEach((t, i) => drawTown(c, t, i, time));
  c.textAlign = 'center';
  for (const l of S.lamps) {
    c.fillStyle = l.alive ? '#7fc8bc' : '#4b4a52';
    c.beginPath(); c.moveTo(l.x - 18, GROUND); c.lineTo(l.x - 8, GROUND - 20); c.lineTo(l.x + 8, GROUND - 20); c.lineTo(l.x + 18, GROUND); c.fill();
    if (l.alive) { c.fillStyle = l.ammo ? '#ffcf70' : '#24505a'; circle(c, l.x, GROUND - 24, 7); c.fill(); }
    c.fillStyle = '#e6f4f1'; c.font = 'bold 15px ' + INFO.font;
    c.fillText(l.alive ? l.ammo : '×', l.x, GROUND + 22);
  }

  for (const rock of S.rocks) {
    const k = KINDS[rock.kind];
    const back = rockAt(rock, Math.max(0, rock.age - (rock.kind === 'c' ? 0.55 : 0.9)));
    const g = c.createLinearGradient(back.x, back.y, rock.x, rock.y);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, k.color);
    c.strokeStyle = g; c.lineWidth = k.r * 0.9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(back.x, back.y); c.lineTo(rock.x, rock.y); c.stroke();
    c.save();
    c.translate(rock.x, rock.y);
    c.rotate(reduceMotion ? 0 : rock.age * 2);
    c.fillStyle = k.color;
    c.beginPath();
    for (let n = 0; n < 7; n++) { const a = n * 6.283 / 7; const r = k.r * (n % 2 ? 0.82 : 1.1); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.3)'; circle(c, 2, 1, k.r * 0.3); c.fill();
    if (rock.kind === 'i' && rock.hp > 1) { c.strokeStyle = '#fff'; c.lineWidth = 2; circle(c, 0, 0, k.r + 3); c.stroke(); }
    if (rock.kind === 'e') { c.fillStyle = '#fff0b8'; for (const a of [0, 2.1, 4.2]) { circle(c, Math.cos(a) * 4, Math.sin(a) * 4, 2); c.fill(); } }
    c.restore();
  }

  for (const f of S.flares) {
    const p = f.t / f.dur;
    const x = lerp(f.x0, f.x1, p); const y = lerp(f.y0, f.y1, p);
    c.strokeStyle = 'rgba(255,207,112,.75)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(f.x0, f.y0); c.lineTo(x, y); c.stroke();
    c.fillStyle = '#fff'; circle(c, x, y, 3); c.fill();
    c.strokeStyle = '#ffcf70'; circle(c, f.x1, f.y1, 4); c.stroke();
  }
  for (const b of S.bursts) {
    if (b.r <= 0) continue;
    c.fillStyle = 'rgba(255,190,90,.28)'; circle(c, b.x, b.y, b.r); c.fill();
    c.strokeStyle = '#ffe3a1'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = 'rgba(255,227,161,.6)'; c.lineWidth = 1.5; circle(c, b.x, b.y, b.r * 0.55); c.stroke();
  }

  if (game.state === 'playing') {
    const { x, y } = S.aim;
    c.strokeStyle = '#e6f4f1'; c.lineWidth = 1.5;
    circle(c, x, y, 11); c.stroke();
    c.beginPath();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + a * 7, y + b * 7); c.lineTo(x + a * 17, y + b * 17); }
    c.stroke();
    if (S.time < 4) { c.fillStyle = '#e6f4f1'; c.font = '16px ' + INFO.font; c.fillText('Tap ahead of a stone, or aim and press Space', W / 2, 400); }
  }
  c.restore();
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
