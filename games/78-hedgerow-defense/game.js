/* =========================================================
   78 · HEDGEROW DEFENSE: game.js
   Grow a line of garden helpers and keep the pests out of the
   vegetable beds. Five lanes, pests march down from the hedge.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the garden
             → rules → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'hedgerow-defense', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels
     cards: helpers that can be planted · lanes: lanes pests use
     waves: one text per wave. s slug · n snail · b beetle ·
            c cricket (leaps) · m moth (flies) · K Snail King
     gap: seconds between waves · dew: what you start with
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Three Little Beds', text: 'Dew Wells make dew. Hedgehogs flick quills up their lane.', cards: ['well', 'hog'], lanes: [1, 2, 3], dew: 200, gap: 22, waves: ['s', 's', 'ss', 'sss', 'sssss'] },
  { name: 'The Bramble Wall', text: 'Snails are tough. A bramble holds them while the quills fly.', cards: ['well', 'hog', 'bramble'], lanes: [0, 1, 2, 3, 4], dew: 200, gap: 22, waves: ['s', 'ss', 'sn', 'ssss', 'nns', 'sssnnn'] },
  { name: 'Frog Pond', text: 'A frog snaps up whatever comes close.', cards: ['well', 'hog', 'bramble', 'frog'], lanes: [0, 1, 2, 3, 4], dew: 200, gap: 21, waves: ['s', 'ss', 'sns', 'nnss', 'ssssn', 'nnnsss'] },
  { name: 'Cricket Night', text: 'Crickets leap over the first helper they meet.', cards: ['well', 'hog', 'bramble', 'frog'], lanes: [0, 1, 2, 3, 4], dew: 200, gap: 21, waves: ['s', 'sc', 'ccs', 'nncc', 'sscsc', 'cccnnss'] },
  { name: 'Chilli Patch', text: 'A chilli pot goes off with a bang. Use it when they crowd.', cards: ['well', 'hog', 'bramble', 'frog', 'chilli'], lanes: [0, 1, 2, 3, 4], dew: 200, gap: 20, waves: ['s', 'ns', 'ssss', 'bsc', 'nnnss', 'bbccss', 'nnnnssss'] },
  { name: 'Moth Lantern', text: 'Moths fly over everything. Only quills, frogs and bees reach them.', cards: ['well', 'hog', 'bramble', 'frog', 'chilli'], lanes: [0, 1, 2, 3, 4], dew: 200, gap: 20, waves: ['s', 'sm', 'mmn', 'bmss', 'mmmcc', 'bbnmm', 'mmmsssnn'] },
  { name: 'Lavender Walk', text: 'Lavender scent makes pests sleepy and slow.', cards: ['well', 'hog', 'bramble', 'frog', 'chilli', 'lavender'], lanes: [0, 1, 2, 3, 4], dew: 200, gap: 20, waves: ['s', 'cs', 'nnm', 'bbss', 'cccmm', 'bbbnn', 'ssssccmm', 'bbnnnss'] },
  { name: 'The Bee Yard', text: 'Bees from a hive guard three lanes at once.', cards: ['well', 'hog', 'bramble', 'frog', 'chilli', 'lavender', 'hive'], lanes: [0, 1, 2, 3, 4], dew: 225, gap: 17, waves: ['s', 'sn', 'mmcc', 'bbnn', 'sssscccc', 'bbbbmmmm', 'nnnnbbbb', 'sssmmmmccccbbbb'] },
  { name: 'Long Summer Dusk', text: 'They keep coming. Spend your dew wisely.', cards: ['well', 'hog', 'bramble', 'frog', 'chilli', 'lavender', 'hive'], lanes: [0, 1, 2, 3, 4], dew: 200, gap: 15, waves: ['s', 'cc', 'nnm', 'bbs', 'mmmcc', 'bbnnss', 'ccccmmmm', 'bbbbbnnn', 'sssnnnmmmmcccc', 'bbbbbbbbmmmmccnn'] },
  { name: 'The Snail King', text: 'His Slowness has arrived, with all his friends.', cards: ['well', 'hog', 'bramble', 'frog', 'chilli', 'lavender', 'hive'], lanes: [0, 1, 2, 3, 4], dew: 200, gap: 15, waves: ['s', 'sn', 'ccm', 'bbnn', 'mmmss', 'bbbccc', 'nnnnmmmm', 'bbbbbsss', 'ccccmmmmbbbb', 'KbbbbnnnnmmmmKcc'] },
];
const EXTRA = null;
const starRules = () => ['Keep every pest out of the kitchen garden', 'Never need a goose', 'Lose two helpers or fewer'];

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
   The garden
   --------------------------------------------------------- */
const COLS = 5;
const ROWS = 8;
const CW = 90;
const CH = 66;
const LEFT = 15;
const TOP = 40;
const FENCE = TOP + ROWS * CH;          // a pest that gets this far is in the kitchen garden
const TRAY = 598;

/* The helpers: cost in dew, health, seconds before the card is ready again */
const PLANTS = {
  well: { name: 'Dew Well', cost: 50, hp: 6, wait: 5 },
  hog: { name: 'Hedgehog', cost: 100, hp: 8, wait: 5, every: 1.4 },
  bramble: { name: 'Bramble', cost: 50, hp: 36, wait: 12 },
  frog: { name: 'Frog', cost: 150, hp: 8, wait: 8, every: 2.6 },
  chilli: { name: 'Chilli', cost: 125, hp: 99, wait: 18 },
  lavender: { name: 'Lavender', cost: 100, hp: 8, wait: 8, every: 2 },
  hive: { name: 'Bee Hive', cost: 225, hp: 8, wait: 10, every: 1.8 },
};
/* The pests: health, pixels per second */
const PESTS = {
  s: { name: 'Slug', hp: 6, speed: 12 },
  n: { name: 'Snail', hp: 12, speed: 10 },
  b: { name: 'Beetle', hp: 22, speed: 10 },
  c: { name: 'Cricket', hp: 7, speed: 19 },
  m: { name: 'Moth', hp: 6, speed: 17 },
  K: { name: 'Snail King', hp: 90, speed: 7 },
};

let S = null;
const colX = (c) => LEFT + c * CW + CW / 2;
const rowY = (r) => TOP + r * CH + CH / 2;
const rowOf = (y) => Math.floor((y - TOP) / CH);
const plantAt = (c, r) => S.plants.find((p) => p.col === c && p.row === r);

/** The spawn list is written out when the level starts, the same every time. */
function setupLevel(level) {
  const roll = makeRandom(7 + LEVELS.indexOf(level));
  let last = -1;
  const waves = level.waves.map((text) => {
    const order = [...level.lanes].sort(() => roll() - 0.5);
    return [...text].map((type, i) => {
      let lane = order[i % order.length];
      if (i === 0 && lane === last && order.length > 1) lane = order[1];
      last = lane;
      return { type, lane, delay: i * (text.length > 6 ? 1.1 : 1.8) };
    });
  });
  S = {
    level, waves, wave: 0, next: 14, queue: [], plants: [], pests: [], shots: [], drops: [], fx: [],
    geese: level.lanes.map(() => null) && [0, 1, 2, 3, 4].map((lane) => ({ lane, y: FENCE + 8, state: 'ready' })),
    dew: level.dew, time: 0, rain: 5, kills: 0, lostPlants: 0, usedGeese: 0,
    cards: level.cards.map((kind) => ({ kind, wait: 0 })), pick: null, cursor: { c: 2, r: 6 }, keyboard: false, msg: '', msgTime: 0,
  };
}

function say(text) {
  S.msg = text;
  S.msgTime = 1.8;
}

/** Plants the chosen helper in a bed. Returns true when it worked. */
function plant(kind, c, r) {
  const card = S.cards.find((k) => k.kind === kind);
  const P = PLANTS[kind];
  if (!card || c < 0 || c >= COLS || r < 0 || r >= ROWS || plantAt(c, r)) return false;
  if (card.wait > 0) { say(P.name + ' is not ready yet'); return false; }
  if (S.dew < P.cost) { say('Not enough dew'); tick(120); return false; }
  S.dew -= P.cost;
  card.wait = P.wait;
  S.plants.push({ kind, col: c, row: r, hp: P.hp, cool: kind === 'well' ? 5 : kind === 'chilli' ? 0.8 : 0.4, anim: 0 });
  burst(colX(c), rowY(r) + 14, '#a47148', 8, 90, 4);
  sound.tone(330, 0.1, 'triangle', 0.2, 520);
  return true;
}

function dig(c, r) {
  const p = plantAt(c, r);
  if (!p) return false;
  S.plants.splice(S.plants.indexOf(p), 1);
  sound.noise(0.12, 0.2, 600);
  return true;
}

function collect(drop) {
  S.drops.splice(S.drops.indexOf(drop), 1);
  S.dew += 25;
  floatText('+25', drop.x, drop.y - 10, '#dff6ff');
  sound.tone(880, 0.09, 'sine', 0.15, 1320);
}

/* ---------------------------------------------------------
   Rules
   --------------------------------------------------------- */
function spawnWave() {
  for (const s of S.waves[S.wave]) S.queue.push({ ...s });
  S.wave++;
  S.next = S.level.gap;
  say(S.wave === S.waves.length ? 'The last wave!' : `Wave ${S.wave} of ${S.waves.length}`);
  sound.tone(196, 0.3, 'sawtooth', 0.1, 147);
}

function addPest(type, lane) {
  S.pests.push({ type, lane, y: TOP - 6, hp: PESTS[type].hp, slow: 0, leapt: false, leap: 0, eating: false, flash: 0 });
}

function hurt(pest, amount) {
  if (pest.hp <= 0) return;
  pest.hp -= amount;
  pest.flash = 0.12;
  if (pest.hp <= 0) {
    S.kills++;
    burst(colX(pest.lane), pest.y, pest.type === 'm' ? '#e8d9ff' : '#c7e36b', 12, 130, 4);
    sound.tone(240, 0.1, 'square', 0.07, 90);
  }
}

/** The nearest pest above (or beside) a helper in the given lane, on the visible field. */
function targetIn(lane, y, reach = 1e9) {
  let best = null;
  for (const q of S.pests) {
    if (q.lane !== lane || q.hp <= 0 || q.y < TOP || q.y > y + 30 || y - q.y > reach) continue;
    if (!best || q.y > best.y) best = q;
  }
  return best;
}

function updatePlant(p, dt) {
  const x = colX(p.col);
  const y = rowY(p.row);
  p.cool -= dt;
  if (p.anim > 0) p.anim -= dt;
  if (p.cool > 0) return;
  if (p.kind === 'well') {
    p.cool = 9;
    p.anim = 0.4;
    S.drops.push({ x: x + 20, y: y - 14, to: y - 14, age: 0 });
  } else if (p.kind === 'hog') {
    if (!targetIn(p.col, y)) return;
    p.cool = PLANTS.hog.every;
    p.anim = 0.2;
    S.shots.push({ kind: 'quill', lane: p.col, x, y: y - 12, from: p.col, t: 0 });
    tick(640);
  } else if (p.kind === 'frog') {
    const q = targetIn(p.col, y, CH * 1.7);
    if (!q) return;
    p.cool = PLANTS.frog.every;
    p.anim = 0.25;
    S.fx.push({ kind: 'tongue', x, y: y - 6, tx: x, ty: q.y, life: 0.18 });
    hurt(q, 7);
    sound.tone(180, 0.12, 'sine', 0.25, 420);
  } else if (p.kind === 'lavender') {
    if (!targetIn(p.col, y)) return;
    p.cool = PLANTS.lavender.every;
    p.anim = 0.3;
    S.shots.push({ kind: 'scent', lane: p.col, x, y: y - 12, from: p.col, t: 0 });
  } else if (p.kind === 'hive') {
    const lanes = [p.col - 1, p.col, p.col + 1].filter((l) => l >= 0 && l < COLS && targetIn(l, y));
    if (!lanes.length) return;
    p.cool = PLANTS.hive.every;
    p.anim = 0.2;
    for (const lane of lanes) S.shots.push({ kind: 'bee', lane, x, y: y - 8, from: p.col, t: 0 });
    sound.tone(210, 0.14, 'sawtooth', 0.05, 250);
  } else if (p.kind === 'chilli') {
    p.hp = 0;
    // The blast reaches the three beds around it, in three lanes
    for (const q of S.pests) if (Math.abs(q.lane - p.col) <= 1 && Math.abs(q.y - y) <= CH * 1.6) hurt(q, 40);
    S.fx.push({ kind: 'boom', x, y, life: 0.45 });
    burst(x, y, '#ff6b35', 40, 260, 6);
    sound.noise(0.5, 0.45, 500);
  }
}

function updatePest(q, dt) {
  const P = PESTS[q.type];
  if (q.flash > 0) q.flash -= dt;
  if (q.slow > 0) q.slow -= dt;
  const pace = q.slow > 0 ? 0.5 : 1;
  q.eating = false;
  if (q.leap > 0) { q.leap -= dt; q.y += (CH * 1.25 / 0.6) * dt; return; }
  if (q.type !== 'm') {
    // A helper in front of the pest stops it
    const p = S.plants.find((o) => o.col === q.lane && o.hp > 0 && o.kind !== 'chilli' && q.y > rowY(o.row) - 40 && q.y < rowY(o.row) + 14);
    if (p) {
      if (q.type === 'c' && !q.leapt && p.kind !== 'bramble') { q.leapt = true; q.leap = 0.6; sound.tone(500, 0.2, 'sine', 0.12, 900); return; }
      q.eating = true;
      p.hp -= (q.type === 'K' ? 3 : 1) * pace * dt;
      if (p.hp <= 0) {
        S.lostPlants++;
        burst(colX(p.col), rowY(p.row), '#7a9e4b', 14, 110, 5);
        sound.noise(0.2, 0.2, 400);
      }
      return;
    }
  }
  q.y += P.speed * pace * dt;
}

function updateGame(dt) {
  S.time += dt;
  if (S.msgTime > 0) S.msgTime -= dt;
  for (const c of S.cards) c.wait = Math.max(0, c.wait - dt);

  // Waves: on a timer, or a little sooner when the garden is empty
  if (S.wave < S.waves.length) {
    S.next -= dt;
    if (S.wave > 0 && !S.pests.length && !S.queue.length) S.next = Math.min(S.next, 5);
    if (S.next <= 0) spawnWave();
  }
  for (let i = S.queue.length - 1; i >= 0; i--) {
    const s = S.queue[i];
    if ((s.delay -= dt) <= 0) { addPest(s.type, s.lane); S.queue.splice(i, 1); }
  }

  // Dew: now and then a drop falls from the leaves by itself
  if ((S.rain -= dt) <= 0) {
    S.rain = 8;
    const c = Math.floor(random() * COLS);
    S.drops.push({ x: colX(c) + rand(-20, 20), y: TOP, to: rowY(2 + Math.floor(random() * 5)), age: 0 });
  }
  for (const d of [...S.drops]) {
    d.y = Math.min(d.to, d.y + 160 * dt);
    if ((d.age += dt) > 5) collect(d);          // nobody has to chase them
  }

  for (const p of S.plants) updatePlant(p, dt);
  S.plants = S.plants.filter((p) => p.hp > 0);

  for (const s of S.shots) {
    s.t += dt;
    s.y -= (s.kind === 'scent' ? 190 : 330) * dt;
    s.x += clamp(colX(s.lane) - s.x, -360 * dt, 360 * dt);
    const q = S.pests.find((o) => o.lane === s.lane && o.hp > 0 && o.y > TOP - 4 && Math.abs(o.y - s.y) < 18 && Math.abs(colX(o.lane) - s.x) < 34);
    if (q) {
      if (s.kind === 'scent') { q.slow = 3; hurt(q, 0.5); }
      else hurt(q, 1);
      s.y = -99;
    }
  }
  S.shots = S.shots.filter((s) => s.y > TOP - 10);

  for (const q of S.pests) if (q.hp > 0) updatePest(q, dt);
  S.plants = S.plants.filter((p) => p.hp > 0);

  for (const g of S.geese) {
    if (g.state === 'ready') {
      if (S.pests.some((q) => q.lane === g.lane && q.hp > 0 && q.y >= FENCE - 4)) {
        g.state = 'run';
        S.usedGeese++;
        say('HONK!');
        sound.tone(330, 0.3, 'sawtooth', 0.2, 240);
        sound.tone(330, 0.3, 'sawtooth', 0.2, 240, 0.34);
      }
    } else if (g.state === 'run') {
      g.y -= 380 * dt;
      for (const q of S.pests) if (q.lane === g.lane && q.y > g.y - 20) hurt(q, 999);
      if (g.y < TOP - 30) g.state = 'gone';
    }
  }
  S.pests = S.pests.filter((q) => q.hp > 0);
  for (const f of S.fx) f.life -= dt;
  S.fx = S.fx.filter((f) => f.life > 0);

  // A pest past the fence in a lane without a goose: the vegetables are lost
  const thief = S.pests.find((q) => q.y >= FENCE + 16 && S.geese[q.lane].state !== 'run');
  if (thief) {
    endLevel({ stars: 0, score: S.kills * 10, title: 'The lettuce is gone', reason: `A ${PESTS[thief.type].name.toLowerCase()} slipped through on wave ${S.wave}` });
  } else if (S.wave === S.waves.length && !S.pests.length && !S.queue.length) {
    const geese = S.geese.filter((g) => g.state === 'ready').length;
    endLevel({ stars: starsFor(S.usedGeese, S.lostPlants), score: S.kills * 10 + S.dew + geese * 100, title: 'The garden is safe!', reason: `${S.kills} pests sent home` });
  }
}

const starsFor = (geese, lost) => 1 + (geese === 0 ? 1 : 0) + (lost <= 2 ? 1 : 0);
const tick = (f) => sound.tone(f, 0.04, 'triangle', 0.07);

/* ---------------------------------------------------------
   Controls
   --------------------------------------------------------- */
const cardRect = (i) => {
  const n = S.cards.length + 1;                 // the last card is the spade
  const w = Math.min(68, Math.floor(472 / n));
  return { x: (W - n * w) / 2 + i * w + 2, y: TRAY, w: w - 4, h: 94 };
};

function choose(i) {
  if (i > S.cards.length) return;
  const kind = i === S.cards.length ? 'spade' : S.cards[i].kind;
  S.pick = S.pick === kind ? null : kind;
  tick(500);
}

/** Uses the chosen card on a bed. The card stays chosen only if planting failed. */
function useOn(c, r) {
  if (!S.pick) return say('Pick a helper first');
  if (S.pick === 'spade') { if (dig(c, r)) S.pick = null; return; }
  if (plantAt(c, r)) return say('Something grows there already');
  if (plant(S.pick, c, r)) S.pick = null;
}

function onKey(key) {
  const n = '12345678'.indexOf(key);
  if (n >= 0) { S.keyboard = true; choose(n); return true; }
  if (key === 'x') { S.keyboard = true; choose(S.cards.length); return true; }
  return false;
}

function onPress(action) {
  S.keyboard = true;
  const c = S.cursor;
  if (action === 'left') c.c = Math.max(0, c.c - 1);
  if (action === 'right') c.c = Math.min(COLS - 1, c.c + 1);
  if (action === 'up') c.r = Math.max(0, c.r - 1);
  if (action === 'down') c.r = Math.min(ROWS - 1, c.r + 1);
  if (action === 'fire') {
    const drops = S.drops.filter((d) => Math.abs(d.x - colX(c.c)) < CW / 2 && Math.abs(d.y - rowY(c.r)) < CH / 2);
    drops.forEach(collect);
    if (S.pick || !drops.length) useOn(c.c, c.r);
  }
}

function onPointer(type, x, y) {
  if (type !== 'down') return;
  S.keyboard = false;
  const drop = S.drops.find((d) => Math.hypot(d.x - x, d.y - y) < 26);
  if (drop) { collect(drop); return; }
  if (y >= TRAY - 4) {
    for (let i = 0; i <= S.cards.length; i++) {
      const r = cardRect(i);
      if (x >= r.x - 2 && x <= r.x + r.w + 2) choose(i);
    }
    return;
  }
  const c = Math.floor((x - LEFT) / CW);
  const r = rowOf(y);
  if (c >= 0 && c < COLS && r >= 0 && r < ROWS) { S.cursor = { c, r }; useOn(c, r); }
}

const hudValues = () => [['Dew', S.dew], ['Wave', `${S.wave}/${S.waves.length}`], ['Pests', S.kills], ['Geese', S.geese.filter((g) => g.state === 'ready').length]];

/* ---------------------------------------------------------
   Drawing: everything is painted with shapes
   --------------------------------------------------------- */
function blob(c, color, x, y, rx, ry, turn = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, Math.PI * 2);
  c.fill();
}
function eye(c, x, y, r = 3.4) {
  blob(c, '#fff', x, y, r, r);
  blob(c, '#20150c', x, y + 0.6, r * 0.55, r * 0.55);
}
function line(c, color, width, ...pts) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
}

function drawPlant(c, kind, x, y, t = 0, anim = 0) {
  const bob = reduceMotion ? 0 : Math.sin(t * 3 + x) * 1.2;
  blob(c, 'rgba(0,0,0,.2)', x, y + 23, 28, 7);
  if (kind === 'well') {
    c.fillStyle = '#9aa0a6'; roundRect(c, x - 22, y - 2, 44, 24, 8); c.fill();
    blob(c, '#c4c9ce', x, y - 2, 24, 8);
    blob(c, '#4cc9f0', x, y - 2, 18, 5);
    line(c, '#7a4a21', 4, x - 19, y - 2, x - 19, y - 22);
    line(c, '#7a4a21', 4, x + 19, y - 2, x + 19, y - 22);
    c.fillStyle = '#c8553d'; c.beginPath(); c.moveTo(x - 28, y - 19); c.lineTo(x, y - 32 - anim * 8); c.lineTo(x + 28, y - 19); c.fill();
    line(c, '#dff6ff', 2, x - 6, y - 4, x + 6, y - 4);
  } else if (kind === 'hog') {
    for (let i = -7; i <= 7; i++) line(c, '#5b3b25', 3, x + i * 2.5, y + 6, x + i * 4.6, y - 20 + Math.abs(i) * 3 + bob - anim * 14);
    blob(c, '#8a5a38', x, y + 6, 26, 18);
    blob(c, '#e8c8a0', x, y + 11, 17, 13);
    eye(c, x - 7, y + 5); eye(c, x + 7, y + 5);
    blob(c, '#20150c', x, y + 12, 4, 3);
  } else if (kind === 'bramble') {
    const bits = [[-22, 8, 16], [20, 8, 17], [-8, -10, 18], [12, -8, 16], [0, 8, 20]];
    for (const [dx, dy, r] of bits) blob(c, '#2f5d34', x + dx, y + dy, r, r * 0.9);
    for (const [dx, dy, r] of bits) blob(c, '#3f7a3f', x + dx - 3, y + dy - 4, r * 0.6, r * 0.5);
    for (const [dx, dy] of [[-18, -2], [6, -14], [17, 12], [-4, 10]]) blob(c, '#7b2d5b', x + dx, y + dy, 4.5, 4.5);
  } else if (kind === 'frog') {
    blob(c, '#3aa655', x, y + 8 + bob, 26, 17);
    blob(c, '#b7e4a0', x, y + 13 + bob, 16, 10);
    blob(c, '#3aa655', x - 13, y - 9 + bob, 10, 10); blob(c, '#3aa655', x + 13, y - 9 + bob, 10, 10);
    eye(c, x - 13, y - 10 + bob, 6); eye(c, x + 13, y - 10 + bob, 6);
    line(c, '#1d5b30', 2.5, x - 11, y + 3 + bob, x, y + 7 + bob - anim * 10, x + 11, y + 3 + bob);
    blob(c, '#2d8a44', x - 25, y + 19, 9, 5); blob(c, '#2d8a44', x + 25, y + 19, 9, 5);
  } else if (kind === 'chilli') {
    c.fillStyle = '#b5562f'; roundRect(c, x - 16, y + 6, 32, 18, 4); c.fill();
    c.fillStyle = '#d3703f'; c.fillRect(x - 20, y + 3, 40, 7);
    const shake = reduceMotion ? 0 : Math.sin(t * 40) * 2;
    for (const [dx, turn] of [[-11, 0.5], [11, -0.5], [0, 0]]) { blob(c, '#e63028', x + dx + shake, y - 9, 6, 17, turn); line(c, '#3f7a3f', 3, x + dx + shake - turn * 10, y - 23, x + dx + shake - turn * 14, y - 29); }
  } else if (kind === 'lavender') {
    for (let i = -2; i <= 2; i++) {
      const tx = x + i * 10 + bob;
      const ty = y - 20 + Math.abs(i) * 5 - anim * 8;
      line(c, '#5f8d4e', 3, x + i * 3, y + 22, tx, ty + 8);
      for (let k = 0; k < 4; k++) blob(c, k % 2 ? '#b497e7' : '#8e6cd1', tx + (k % 2 ? 2 : -2), ty + k * 6, 5, 4);
    }
  } else if (kind === 'hive') {
    line(c, '#7a4a21', 4, x - 18, y + 22, x - 18, y + 12); line(c, '#7a4a21', 4, x + 18, y + 22, x + 18, y + 12);
    for (const [dy, w] of [[8, 25], [-3, 23], [-13, 18], [-21, 10]]) blob(c, '#e9a72f', x, y + dy, w, 8);
    for (const [dy, w] of [[2, 23], [-8, 19], [-17, 13]]) line(c, '#b97a18', 2, x - w, y + dy, x + w, y + dy);
    blob(c, '#3a2410', x, y + 8, 6, 7);
    const a = reduceMotion ? 0 : t * 4;
    blob(c, '#ffd23f', x + Math.cos(a) * 30, y - 8 + Math.sin(a * 1.7) * 10, 4, 3);
  }
}

function drawPest(c, q, t) {
  const x = colX(q.lane);
  const big = q.type === 'K' ? 1.45 : 1;
  const wob = reduceMotion ? 0 : Math.sin(t * (q.eating ? 14 : 5) + q.lane);
  const hop = q.leap > 0 ? Math.sin((q.leap / 0.6) * Math.PI) * 34 : 0;
  c.save();
  c.translate(x, q.y);
  blob(c, 'rgba(0,0,0,.18)', 0, 18 * big, 20 * big, 6 * big);
  c.translate(0, -hop);
  c.scale(big, big);
  if (q.type === 's') {
    blob(c, '#c58b3f', 0, -4, 13 - wob, 20 + wob);
    blob(c, '#d9a35a', 0, 10, 14, 11);
    line(c, '#d9a35a', 4, -6, 14, -11, 24 + wob * 2); line(c, '#d9a35a', 4, 6, 14, 11, 24 - wob * 2);
    eye(c, -11, 24 + wob * 2); eye(c, 11, 24 - wob * 2);
  } else if (q.type === 'n' || q.type === 'K') {
    blob(c, '#c9b08a', 0, 10, 13, 14);
    line(c, '#c9b08a', 4, -6, 16, -11, 26); line(c, '#c9b08a', 4, 6, 16, 11, 26);
    eye(c, -11, 26); eye(c, 11, 26);
    const shell = q.type === 'K' ? '#7b4fa0' : '#a35a3a';
    blob(c, shell, 0, -7, 20, 19 + wob * 0.6);
    c.strokeStyle = '#f1d3a1'; c.lineWidth = 2.5;
    c.beginPath();
    for (let a = 0; a < 12; a += 0.4) { const r = 1.5 + a * 1.4; c.lineTo(Math.cos(a) * r, -7 + Math.sin(a) * r); }
    c.stroke();
    if (q.type === 'K') { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(-12, -24); c.lineTo(-12, -37); c.lineTo(-5, -29); c.lineTo(0, -39); c.lineTo(5, -29); c.lineTo(12, -37); c.lineTo(12, -24); c.fill(); }
  } else if (q.type === 'b') {
    for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) line(c, '#14202e', 3, s * 14, i * 9, s * 26, i * 11 + wob * 3 * s);
    blob(c, '#24506e', 0, -3, 19, 21);
    line(c, '#0e2233', 2, 0, -23, 0, 14);
    blob(c, '#4f93b8', -8, -10, 5, 8, 0.4);
    blob(c, '#14202e', 0, 18, 12, 9);
    eye(c, -5, 19); eye(c, 5, 19);
  } else if (q.type === 'c') {
    for (const s of [-1, 1]) { line(c, '#4c7a1f', 4, s * 8, 0, s * 23, -14 - wob * 2, s * 25, 14); line(c, '#4c7a1f', 2, s * 4, 14, s * 14, 30); }
    blob(c, '#7cb342', 0, 0, 10, 20);
    blob(c, '#9ccc65', 0, 14, 11, 9);
    eye(c, -6, 14); eye(c, 6, 14);
  } else if (q.type === 'm') {
    const flap = reduceMotion ? 1 : 0.6 + Math.abs(Math.sin(t * 16 + q.lane)) * 0.5;
    for (const s of [-1, 1]) { blob(c, '#d8c7f0', s * 16 * flap, -8, 17 * flap, 12, s * 0.5); blob(c, '#b9a3dc', s * 12 * flap, 7, 11 * flap, 8, -s * 0.4); blob(c, '#6d5796', s * 18 * flap, -9, 4 * flap, 4); }
    blob(c, '#6d5796', 0, 0, 6, 16);
    eye(c, -4, 13); eye(c, 4, 13);
    line(c, '#6d5796', 2, -3, 16, -10, 26); line(c, '#6d5796', 2, 3, 16, 10, 26);
  }
  if (q.flash > 0) blob(c, 'rgba(255,255,255,.55)', 0, 0, 19, 21);
  c.restore();
  if (q.slow > 0) { blob(c, '#b497e7', x - 18, q.y - 22 - hop, 3, 3); blob(c, '#b497e7', x + 18, q.y - 17 - hop, 2.5, 2.5); }
  const max = PESTS[q.type].hp;
  if (q.hp < max) {
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(x - 18, q.y - 30 * big - hop, 36, 4);
    c.fillStyle = '#ffd23f'; c.fillRect(x - 18, q.y - 30 * big - hop, 36 * q.hp / max, 4);
  }
}

function drawGoose(c, g, t) {
  const x = colX(g.lane);
  const y = g.y + (g.state === 'run' && !reduceMotion ? Math.sin(t * 30) * 3 : 0);
  blob(c, '#f4f1e8', x - 4, y + 8, 17, 11);
  line(c, '#f4f1e8', 7, x + 6, y + 6, x + 13, y - 9);
  blob(c, '#f4f1e8', x + 14, y - 11, 7, 6);
  line(c, '#f08a24', 4, x + 19, y - 11, x + 26, y - 9);
  blob(c, '#20150c', x + 15, y - 13, 1.6, 1.6);
  blob(c, '#d9d4c3', x - 8, y + 7, 10, 6, -0.3);
}

function drawDrop(c, d, t) {
  const pulse = reduceMotion ? 0 : Math.sin(t * 5 + d.x) * 1.5;
  blob(c, 'rgba(200,240,255,.35)', d.x, d.y, 18 + pulse, 18 + pulse);
  c.fillStyle = '#7fd8f7';
  c.beginPath(); c.moveTo(d.x, d.y - 14); c.quadraticCurveTo(d.x + 12, d.y + 2, d.x + 7, d.y + 8); c.arc(d.x, d.y + 4, 8, 0.5, Math.PI - 0.5); c.quadraticCurveTo(d.x - 12, d.y + 2, d.x, d.y - 14); c.fill();
  blob(c, '#fff', d.x - 3, d.y + 2, 2.4, 3.5);
}

function drawGame(c, time) {
  c.fillStyle = '#2c4a2a';
  c.fillRect(0, 0, W, H);
  // Beds of soil and grass in a checked pattern
  for (let r = 0; r < ROWS; r++) {
    for (let col = 0; col < COLS; col++) {
      const used = S.level.lanes.includes(col);
      c.fillStyle = used ? ((r + col) % 2 ? '#79a94a' : '#6e9e43') : ((r + col) % 2 ? '#587a41' : '#52723c');
      c.fillRect(LEFT + col * CW, TOP + r * CH, CW, CH);
      if ((r * 7 + col * 3) % 4 === 0) { const gx = LEFT + col * CW + 18 + (r * 13) % 50; const gy = TOP + r * CH + 50; line(c, 'rgba(30,70,20,.45)', 2, gx - 5, gy - 8, gx, gy, gx + 5, gy - 9); }
    }
  }
  // The hedge the pests come from
  for (let i = 0; i < 17; i++) blob(c, i % 2 ? '#1f4427' : '#27532f', i * 30, 22 - (i % 3) * 3, 24, 24);
  c.fillStyle = '#6d4c35'; c.fillRect(0, FENCE, W, 28);
  for (let i = 0; i < 24; i++) { c.fillStyle = '#e8ddc4'; roundRect(c, 4 + i * 20, FENCE + 12, 8, 18, 4); c.fill(); }
  c.fillStyle = '#e8ddc4'; c.fillRect(0, FENCE + 19, W, 4);

  if (S.pick && game.state === 'playing') {
    c.fillStyle = 'rgba(255,255,255,.16)';
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) if (S.pick === 'spade' ? plantAt(col, r) : !plantAt(col, r)) { roundRect(c, LEFT + col * CW + 6, TOP + r * CH + 6, CW - 12, CH - 12, 12); c.fill(); }
  }
  for (const g of S.geese) if (g.state !== 'gone') drawGoose(c, g, time);
  for (const p of S.plants) {
    drawPlant(c, p.kind, colX(p.col), rowY(p.row), time, Math.max(0, p.anim));
    const max = PLANTS[p.kind].hp;
    if (p.hp < max && max < 99) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(colX(p.col) - 20, rowY(p.row) + 27, 40, 4); c.fillStyle = '#8ee06b'; c.fillRect(colX(p.col) - 20, rowY(p.row) + 27, 40 * p.hp / max, 4); }
  }
  [...S.pests].sort((a, b) => a.y - b.y).forEach((q) => drawPest(c, q, time));
  for (const s of S.shots) {
    if (s.kind === 'quill') { line(c, '#3a2410', 4, s.x, s.y + 8, s.x, s.y - 6); line(c, '#fff3d1', 2, s.x, s.y - 4, s.x, s.y - 8); }
    else if (s.kind === 'bee') { blob(c, 'rgba(255,255,255,.7)', s.x - 4, s.y - 4, 4, 3); blob(c, 'rgba(255,255,255,.7)', s.x + 4, s.y - 4, 4, 3); blob(c, '#ffd23f', s.x, s.y, 5, 7); line(c, '#3a2410', 2, s.x - 4, s.y, s.x + 4, s.y); }
    else { blob(c, 'rgba(180,151,231,.75)', s.x, s.y, 9, 7); blob(c, 'rgba(230,215,255,.8)', s.x + 6, s.y + 5, 5, 4); }
  }
  for (const f of S.fx) {
    if (f.kind === 'tongue') { line(c, '#e4577a', 6, f.x, f.y, f.tx, f.ty); blob(c, '#e4577a', f.tx, f.ty, 7, 7); }
    else { c.globalAlpha = clamp(f.life * 2, 0, 1); blob(c, '#ffb347', f.x, f.y, 140 * (1 - f.life), 110 * (1 - f.life)); blob(c, '#fff3b0', f.x, f.y, 70 * (1 - f.life), 55 * (1 - f.life)); c.globalAlpha = 1; }
  }
  for (const d of S.drops) drawDrop(c, d, time);

  if (S.keyboard && game.state === 'playing') {
    c.strokeStyle = '#fff'; c.lineWidth = 3;
    roundRect(c, LEFT + S.cursor.c * CW + 3, TOP + S.cursor.r * CH + 3, CW - 6, CH - 6, 12); c.stroke();
  }
  // The seed tray
  c.fillStyle = '#4a3323'; c.fillRect(0, FENCE + 28, W, H - FENCE - 28);
  for (let i = 0; i <= S.cards.length; i++) {
    const r = cardRect(i);
    const card = S.cards[i];
    const P = card && PLANTS[card.kind];
    const chosen = S.pick === (card ? card.kind : 'spade');
    c.fillStyle = chosen ? '#ffe08a' : '#f3e7c9';
    roundRect(c, r.x, r.y - (chosen ? 5 : 0), r.w, r.h, 8); c.fill();
    const y = r.y - (chosen ? 5 : 0);
    c.save();
    c.translate(r.x + r.w / 2, y + 40);
    c.scale(0.8, 0.8);
    if (card) drawPlant(c, card.kind, 0, 0, 0);
    else { line(c, '#8a5a38', 6, 10, -22, -5, 5); blob(c, '#8d99a6', -10, 14, 11, 15, 0.55); }
    c.restore();
    c.fillStyle = '#3a2410'; c.textAlign = 'center';
    c.font = 'bold 10px ' + INFO.font; c.fillText(card ? P.name : 'Spade', r.x + r.w / 2, y + 74, r.w - 4);
    c.font = 'bold 13px ' + INFO.font; c.fillText(card ? `${P.cost} 💧` : 'dig', r.x + r.w / 2, y + 89);
    c.fillText(String(i === S.cards.length ? 'X' : i + 1), r.x + 8, y + 14);
    if (card && (card.wait > 0 || S.dew < P.cost)) {
      c.fillStyle = 'rgba(30,20,10,.45)';
      roundRect(c, r.x, y, r.w, r.h, 8); c.fill();
      if (card.wait > 0) { c.fillStyle = 'rgba(30,20,10,.45)'; c.fillRect(r.x, y, r.w, r.h * card.wait / P.wait); }
    }
  }
  c.textAlign = 'center';
  if (S.msgTime > 0) {
    c.globalAlpha = clamp(S.msgTime * 2, 0, 1);
    c.font = 'bold 22px ' + INFO.font; c.lineWidth = 5; c.strokeStyle = 'rgba(20,40,15,.8)';
    c.strokeText(S.msg, W / 2, 30); c.fillStyle = '#fff6d6'; c.fillText(S.msg, W / 2, 30);
    c.globalAlpha = 1;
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
setupLevel(LEVELS[1]);     // a first scene to show behind the menu
for (const [k, c, r] of [['well', 0, 7], ['hog', 1, 6], ['well', 2, 7], ['hog', 3, 6], ['bramble', 1, 4]]) S.plants.push({ kind: k, col: c, row: r, hp: PLANTS[k].hp, cool: 9, anim: 0 });
for (const [t, l] of [['s', 1], ['n', 3], ['m', 4]]) addPest(t, l);
S.pests.forEach((q, i) => { q.y = 90 + i * 50; });
resize();
showMenu();
requestAnimationFrame(frame);
