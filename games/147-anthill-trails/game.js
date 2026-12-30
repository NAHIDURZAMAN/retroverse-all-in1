/* =========================================================
   147 · ANTHILL TRAILS: game.js
   Lay scent trails to the food, hatch ants and guard the nest.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers, sound and effects → setting up the meadow
             → trails → ants, enemies and soldiers → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'anthill-trails', font: '"Avenir Next", "Gill Sans", "Trebuchet MS", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   1. Levels. The nest is at the bottom middle (240, 560).
     food: [x, y, pieces, kind] · webs: [x, y, radius] (a spider eats passing ants)
     puddles: [x, y, radius] (slow ants) · beetles: [seconds, x, y, strength]
     goal: pieces in the pantry · limit: seconds until the frost
     workers/soldiers: at the start · rain: seconds between showers that wash trails away
     par: seconds for a star · spare: ants you may lose and still get a star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Scent', text: 'Tap the crumbs to lay a trail. Add ants with +, hatch more with Egg.', goal: 25, limit: 150, par: 75, spare: 0, workers: 8, soldiers: 0, rain: 0,
    food: [[240, 300, 90, 'bread']], webs: [], puddles: [], beetles: [] },
  { name: 'Two Picnics', text: 'Near food is quick. Far food is plentiful. Share your ants wisely.', goal: 45, limit: 180, par: 100, spare: 0, workers: 10, soldiers: 0, rain: 0,
    food: [[110, 390, 30, 'berry'], [350, 140, 110, 'bread']], webs: [], puddles: [], beetles: [] },
  { name: 'Silk Corner', text: 'A spider waits on the short way. Tap the food again to bend the trail round it.', goal: 45, limit: 180, par: 105, spare: 3, workers: 10, soldiers: 0, rain: 0,
    food: [[240, 160, 120, 'cake']], webs: [[240, 370, 50]], puddles: [], beetles: [] },
  { name: 'Knock at the Door', text: 'Beetles are coming! Buy guards, then tap a beetle to send them.', goal: 45, limit: 200, par: 120, spare: 5, workers: 10, soldiers: 2, rain: 0,
    food: [[110, 250, 60, 'berry'], [380, 240, 80, 'bread']], webs: [], puddles: [], beetles: [[20, 0, 200, 1], [55, 480, 120, 1]] },
  { name: 'Puddle Path', text: 'Ants wade slowly through puddles. Look for a dry way.', goal: 55, limit: 210, par: 130, spare: 3, workers: 12, soldiers: 1, rain: 0,
    food: [[100, 180, 70, 'berry'], [390, 190, 80, 'cake']], webs: [[60, 400, 34]], puddles: [[180, 380, 55], [320, 370, 45]], beetles: [[45, 240, 0, 1]] },
  { name: 'Greedy Neighbours', text: 'Many beetles. A strong guard pays for itself.', goal: 60, limit: 230, par: 150, spare: 8, workers: 12, soldiers: 3, rain: 0,
    food: [[90, 300, 40, 'berry'], [400, 300, 40, 'berry'], [240, 110, 70, 'cake']], webs: [], puddles: [], beetles: [[15, 0, 100, 1], [35, 480, 150, 1], [60, 100, 0, 1], [85, 380, 0, 2]] },
  { name: 'The Cake Keeper', text: 'The spider guards the cake itself. Send your guards to chase it off.', goal: 60, limit: 230, par: 140, spare: 6, workers: 12, soldiers: 3, rain: 0,
    food: [[380, 370, 16, 'berry'], [200, 140, 100, 'cake']], webs: [[200, 195, 70]], puddles: [], beetles: [[60, 0, 250, 1]] },
  { name: 'April Showers', text: 'Rain washes the scent away. Lay your trails again after each shower.', goal: 60, limit: 230, par: 150, spare: 4, workers: 12, soldiers: 2, rain: 40,
    food: [[100, 280, 90, 'bread'], [390, 260, 80, 'berry']], webs: [], puddles: [[240, 250, 50]], beetles: [[50, 480, 80, 1]] },
  { name: 'The Long March', text: 'The food is far away. Hatch a big family.', goal: 75, limit: 260, par: 170, spare: 8, workers: 12, soldiers: 2, rain: 0,
    food: [[60, 90, 60, 'bread'], [420, 80, 60, 'cake']], webs: [[130, 300, 45], [350, 330, 40]], puddles: [[250, 200, 60]], beetles: [[30, 240, 0, 1], [80, 0, 420, 2], [120, 480, 400, 1]] },
  { name: 'Before the Frost', text: 'Fill the great pantry before winter. Everything comes at once.', goal: 100, limit: 300, par: 220, spare: 12, workers: 14, soldiers: 3, rain: 75,
    food: [[80, 400, 30, 'berry'], [400, 220, 70, 'bread'], [160, 90, 80, 'cake']], webs: [[330, 380, 42], [110, 220, 40]], puddles: [[240, 260, 48]], beetles: [[20, 0, 120, 1], [50, 480, 450, 1], [90, 300, 0, 2], [130, 0, 350, 1], [170, 480, 80, 2]] },
];
const EXTRA = null;
const starRules = (level) => [`Store ${level.goal} pieces of food`, level.spare ? `Lose no more than ${level.spare} ants` : 'Lose no ants', `Finish in ${formatTime(level.par)} or faster`];

/* ---------------------------------------------------------
   2. Helpers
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
   3. Sound: every effect is made in code with the Web Audio API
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
   4. Particles and floating words (only decoration: they never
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
   5. Setting up the meadow
   --------------------------------------------------------- */
const NEST = { x: 240, y: 560 };
const FIELD = 616;                   // below this are the buttons
const COST = { worker: 4, soldier: 8 };
const MAX_ANTS = 40;
const BUTTONS = [
  { id: 'less', label: '− Ant', key: '↓' },
  { id: 'more', label: '+ Ant', key: '↑' },
  { id: 'egg', label: 'Egg 4', key: 'E' },
  { id: 'guard', label: 'Guard 8', key: 'G' },
  { id: 'cut', label: 'Cut', key: 'X' },
].map((b, i) => ({ ...b, x: 6 + i * 94, y: FIELD + 8, w: 90, h: 68 }));
let S = null;

function setupLevel(level) {
  S = {
    level, time: 0, store: 0, gathered: 0, workers: level.workers, lost: 0, selected: 0, trails: [], ants: [], stroke: null,
    food: level.food.map(([x, y, amount, kind]) => ({ x, y, amount, max: amount, kind })),
    webs: level.webs.map(([x, y, r]) => ({ x, y, r, hp: 14, wait: 0 })),
    puddles: level.puddles.map(([x, y, r]) => ({ x, y, r })),
    pending: level.beetles.map(([t, x, y, strength]) => ({ t, x, y, strength })),
    beetles: [], soldiers: [], target: null, send: 0,
    rain: level.rain, shower: 0, message: '', messageTime: 0,
  };
  for (let i = 0; i < level.soldiers; i++) addSoldier();
}

function say(text) { S.message = text; S.messageTime = 3; }

function addSoldier() {
  S.soldiers.push({ x: NEST.x + rand(-30, 30), y: NEST.y - 30 + rand(-12, 12), hp: 10, phase: rand(0, 6) });
}

/* ---------------------------------------------------------
   6. Trails: a list of points from the nest to a food site
   --------------------------------------------------------- */
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** The three shapes a tapped trail can have: 0 straight, 1 bent left, 2 bent right. */
function routePoints(food, shape) {
  const dx = food.x - NEST.x;
  const dy = food.y - NEST.y;
  const len = Math.hypot(dx, dy) || 1;
  const bend = [0, -0.55, 0.55][shape] * len;
  const cx = (NEST.x + food.x) / 2 + (-dy / len) * bend;
  const cy = (NEST.y + food.y) / 2 + (dx / len) * bend;
  return Array.from({ length: 31 }, (_, i) => {
    const t = i / 30;
    const u = 1 - t;
    return {
      x: clamp(u * u * NEST.x + 2 * u * t * cx + t * t * food.x, 12, W - 12),
      y: clamp(u * u * NEST.y + 2 * u * t * cy + t * t * food.y, 12, FIELD - 12),
    };
  });
}

function makeTrail(index, points, shape) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
  return { food: index, points, lengths, length: lengths[lengths.length - 1], shape, want: 0, gap: 0 };
}

function pointAt(trail, d) {
  const { points, lengths } = trail;
  let i = 1;
  while (i < points.length - 1 && lengths[i] < d) i++;
  const span = lengths[i] - lengths[i - 1] || 1;
  const t = clamp((d - lengths[i - 1]) / span, 0, 1);
  return { x: lerp(points[i - 1].x, points[i].x, t), y: lerp(points[i - 1].y, points[i].y, t) };
}

const trailTo = (index) => S.trails.find((t) => t.food === index);
const idleAnts = () => S.workers - S.ants.length;
const wanted = () => S.trails.reduce((sum, t) => sum + t.want, 0);

/** Lays (or re-lays) the trail to a food site. A new trail calls up to 5 free ants. */
function layTrail(index, points, shape = 0) {
  const food = S.food[index];
  if (!food || food.amount <= 0) return false;
  const old = trailTo(index);
  const trail = makeTrail(index, points || routePoints(food, shape), shape);
  trail.want = old ? old.want : Math.min(5, Math.max(0, S.workers - wanted()));
  if (old) {
    // Ants on the old path keep what they carry and pick up the new scent
    for (const a of S.ants) if (a.trail === old) { a.d = a.d / old.length * trail.length; a.trail = trail; }
    S.trails[S.trails.indexOf(old)] = trail;
  } else S.trails.push(trail);
  S.selected = index;
  sound.tone(380, 0.18, 'sine', 0.18, 760);
  return true;
}

function cutTrail(index) {
  const trail = trailTo(index);
  if (!trail) return;
  S.ants = S.ants.filter((a) => a.trail !== trail);    // they find their own way home
  S.trails.splice(S.trails.indexOf(trail), 1);
  sound.tone(300, 0.15, 'sine', 0.15, 150);
}

/** A tap on food: the first lays a trail, another tap on the same food tries the next shape. */
function chooseFood(index) {
  const trail = trailTo(index);
  if (S.food[index].amount <= 0) return;
  if (!trail) layTrail(index, null, 0);
  else if (S.selected === index) layTrail(index, null, (trail.shape + 1) % 3);
  else S.selected = index;
}

/* ---------------------------------------------------------
   7. Ants, enemies and soldiers
   --------------------------------------------------------- */
const inCircle = (p, c) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2 < c.r * c.r;

function loseAnt(ant) {
  const at = S.ants.indexOf(ant);
  if (at >= 0) S.ants.splice(at, 1);
  S.workers--;
  S.lost++;
  burst(ant.x, ant.y, '#3b1f14', 6, 70);
  sound.tone(180, 0.1, 'sawtooth', 0.06, 90);
}

function moveAnts(dt) {
  for (const trail of S.trails) {
    trail.gap -= dt;
    const out = S.ants.filter((a) => a.trail === trail).length;
    if (trail.gap <= 0 && out < trail.want && idleAnts() > 0) {
      trail.gap = 0.3;
      S.ants.push({ trail, d: 0, dir: 1, carry: false, x: NEST.x, y: NEST.y });
    }
  }
  for (const ant of S.ants.slice()) {
    const speed = S.puddles.some((p) => inCircle(ant, p)) ? 26 : 74;
    ant.d += ant.dir * speed * dt;
    Object.assign(ant, pointAt(ant.trail, ant.d));
    const food = S.food[ant.trail.food];
    if (ant.dir > 0 && ant.d >= ant.trail.length) {
      ant.d = ant.trail.length;
      ant.dir = -1;
      if (food.amount > 0) { food.amount--; ant.carry = true; }
    } else if (ant.dir < 0 && ant.d <= 0) {
      if (ant.carry) { S.store++; S.gathered++; sound.tone(660, 0.05, 'triangle', 0.07); }
      ant.carry = false;
      ant.d = 0;
      ant.dir = 1;
      const out = S.ants.filter((a) => a.trail === ant.trail).length;
      if (out > ant.trail.want || food.amount <= 0) S.ants.splice(S.ants.indexOf(ant), 1);
    }
  }
  // A trail to an eaten-up site is forgotten once everyone is home
  for (const trail of S.trails.slice()) {
    if (S.food[trail.food].amount > 0) continue;
    if (trail.want) { trail.want = 0; say('That food is all gathered!'); }
    if (!S.ants.some((a) => a.trail === trail)) S.trails.splice(S.trails.indexOf(trail), 1);
  }
}

function moveWebs(dt) {
  for (const web of S.webs) {
    if (web.hp <= 0) continue;
    web.wait -= dt;
    if (web.wait > 0) continue;
    const ant = S.ants.find((a) => inCircle(a, web));
    if (ant) { loseAnt(ant); web.wait = 2.2; say('The spider caught an ant!'); }
  }
}

function moveBeetles(dt) {
  while (S.pending.length && S.pending[0].t <= S.time) {
    const p = S.pending.shift();
    const hp = p.strength > 1 ? 36 : 16;
    S.beetles.push({ x: p.x, y: p.y, hp, max: hp, big: p.strength > 1, bite: 1, steal: 0 });
    say(p.strength > 1 ? 'A big beetle is coming!' : 'A beetle is coming!');
    sound.tone(140, 0.35, 'sawtooth', 0.12, 110);
  }
  for (const b of S.beetles) {
    const near = S.soldiers.some((s) => distance(s, b) < 22);
    const d = distance(b, NEST);
    if (!near && d > 34) {
      const v = (b.big ? 17 : 23) * dt / d;
      b.x += (NEST.x - b.x) * v;
      b.y += (NEST.y - b.y) * v;
    }
    b.bite -= dt;
    if (b.bite <= 0 && !near) {
      const ant = S.ants.find((a) => distance(a, b) < 28);
      if (ant) { loseAnt(ant); b.bite = b.big ? 1.2 : 1.8; }
    }
    if (d <= 34) {
      b.steal += dt;
      if (b.steal >= (b.big ? 0.5 : 0.9)) {                  // at the door: food first, then ants
        b.steal = 0;
        if (S.store > 0) { S.store--; say('A beetle is eating the pantry!'); }
        else if (idleAnts() > 0) { S.workers--; S.lost++; }
        else if (S.ants.length) loseAnt(S.ants[0]);
      }
    }
  }
}

/** Enemies the guards can be sent after. */
const enemies = () => [...S.beetles, ...S.webs.filter((w) => w.hp > 0)];

function rally(enemy) {
  if (!S.soldiers.length) { say('You have no guards. Buy one with Guard.'); return; }
  S.target = enemy;
  sound.tone(440, 0.12, 'square', 0.1);
  sound.tone(660, 0.16, 'square', 0.1, 0, 0.12);
}

function moveSoldiers(dt) {
  if (S.target && S.target.hp <= 0) S.target = null;
  for (const s of S.soldiers) {
    // Orders first; otherwise guard the ground around the nest
    let goal = S.target;
    if (!goal) goal = S.beetles.filter((b) => distance(b, NEST) < 130).sort((a, b) => distance(a, s) - distance(b, s))[0];
    const home = !goal;
    if (home) goal = { x: NEST.x + Math.cos(s.phase + S.time * 0.5) * 42, y: NEST.y - 24 + Math.sin(s.phase + S.time * 0.5) * 18 };
    const d = distance(s, goal);
    if (d > (home ? 1 : 16)) {
      const v = Math.min(d, 80 * dt) / d;
      s.x += (goal.x - s.x) * v;
      s.y += (goal.y - s.y) * v;
    }
    if (home) s.hp = Math.min(10, s.hp + dt);
    else if (d < 22) {
      goal.hp -= 1.6 * dt;
      s.hp -= (goal.r ? 0.45 : goal.big ? 0.8 : 0.5) * dt;    // the enemy bites back
      if (random() < dt * 4) burst((s.x + goal.x) / 2, (s.y + goal.y) / 2, '#fff2a8', 3, 60);
    }
  }
  const before = S.soldiers.length;
  S.soldiers = S.soldiers.filter((s) => s.hp > 0);
  S.lost += before - S.soldiers.length;
  for (const b of S.beetles.filter((k) => k.hp <= 0)) { burst(b.x, b.y, '#2f6b4f', 18, 150, 5); floatText('Chased off!', b.x, b.y, '#fff'); sound.noise(0.2, 0.3, 600); }
  S.beetles = S.beetles.filter((b) => b.hp > 0);
  for (const w of S.webs) if (w.hp <= 0 && !w.gone) { w.gone = true; floatText('The spider fled!', w.x, w.y, '#fff'); sound.noise(0.3, 0.3, 500); }
}

/* ---------- Buying ---------- */
function buy(kind) {
  const cost = COST[kind];
  const total = S.workers + S.soldiers.length;
  if (S.store < cost) { say(`You need ${cost} food in the pantry.`); return false; }
  if (total >= MAX_ANTS) { say('The nest is full.'); return false; }
  S.store -= cost;
  if (kind === 'worker') {
    S.workers++;
    const trail = trailTo(S.selected) || S.trails[0];
    if (trail && S.food[trail.food].amount > 0) trail.want++;    // the newcomer joins the chosen trail
  } else addSoldier();
  sound.tone(500, 0.12, 'sine', 0.2, 900);
  return true;
}

function changeAnts(step) {
  const trail = trailTo(S.selected);
  if (!trail) { say('Tap some food to lay a trail first.'); return; }
  if (step > 0) {
    if (wanted() >= S.workers) {
      const other = S.trails.filter((t) => t !== trail && t.want > 0).sort((a, b) => b.want - a.want)[0];
      if (!other) { say('Every ant is on this trail already.'); return; }
      other.want--;                                            // borrow from the busiest other trail
    }
    trail.want++;
  } else trail.want = Math.max(0, trail.want - 1);
  sound.click();
}

const starsFor = (lost, time, level) => 1 + (lost <= level.spare ? 1 : 0) + (time <= level.par ? 1 : 0);

function updateGame(dt) {
  S.time += dt;
  S.messageTime -= dt;
  if (S.level.rain) {
    S.shower = Math.max(0, S.shower - dt);
    if ((S.rain -= dt) <= 0) {
      S.rain = S.level.rain;
      S.shower = 3;
      S.trails = [];
      S.ants = [];
      say('Rain! The scent is washed away.');
      sound.noise(1.2, 0.2, 1800);
    }
  }
  moveAnts(dt);
  moveWebs(dt);
  moveBeetles(dt);
  moveSoldiers(dt);

  if (S.store >= S.level.goal) {
    const score = S.level.goal * 20 + Math.max(0, S.level.limit - S.time) * 10 + (S.workers + S.soldiers.length) * 25 - S.lost * 15;
    endLevel({ stars: starsFor(S.lost, S.time, S.level), score, title: 'The pantry is full!', reason: `Done in ${formatTime(S.time)} with ${S.lost} ant${S.lost === 1 ? '' : 's'} lost` });
  } else if (S.time >= S.level.limit) {
    endLevel({ stars: 0, score: S.gathered * 10, title: 'Winter came', reason: `The pantry holds ${S.store} of ${S.level.goal}` });
  } else if (S.workers <= 0 && S.store < COST.worker) {
    endLevel({ stars: 0, score: S.gathered * 10, title: 'The nest fell silent', reason: 'No workers are left' });
  } else if (S.food.every((f) => f.amount <= 0) && !S.ants.length) {
    endLevel({ stars: 0, score: S.gathered * 10, title: 'Nothing left to gather', reason: `The pantry holds ${S.store} of ${S.level.goal}` });
  }
}

/* ---------------------------------------------------------
   8. Controls
   --------------------------------------------------------- */
function pressButton(id) {
  if (id === 'less') changeAnts(-1);
  if (id === 'more') changeAnts(1);
  if (id === 'egg') buy('worker');
  if (id === 'guard') buy('soldier');
  if (id === 'cut') cutTrail(S.selected);
}

function selectFood(step) {
  const open = S.food.map((f, i) => i).filter((i) => S.food[i].amount > 0);
  if (!open.length) return;
  const at = open.indexOf(S.selected);
  S.selected = open[(at + step + open.length) % open.length];
  sound.click();
}

function onKey(key) {
  if (key === 'ArrowLeft' || key === 'a') selectFood(-1);
  else if (key === 'ArrowRight' || key === 'd') selectFood(1);
  else if (key === 'ArrowUp' || key === 'w') changeAnts(1);
  else if (key === 'ArrowDown' || key === 's') changeAnts(-1);
  else if (key === ' ' || key === 'Enter') { if (trailTo(S.selected)) layTrail(S.selected, null, (trailTo(S.selected).shape + 1) % 3); else layTrail(S.selected); }
  else if (key === 'e') pressButton('egg');
  else if (key === 'g') pressButton('guard');
  else if (key === 'x') pressButton('cut');
  else if (key === 'f') {
    const list = enemies().sort((a, b) => distance(a, NEST) - distance(b, NEST));
    if (list.length) rally(list[(list.indexOf(S.target) + 1) % list.length]);
  } else return false;
  return true;
}
function onPress() {}

/* A finger or mouse can tap (food, enemy, button) or draw a trail from the nest to food */
function onPointer(type, x, y) {
  const p = { x, y };
  if (type === 'down') {
    const button = BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (button) { pressButton(button.id); return; }
    if (distance(p, NEST) < 48) { S.stroke = [{ x: NEST.x, y: NEST.y }]; return; }
    const beetle = S.beetles.find((b) => distance(p, b) < 32);
    if (beetle) { rally(beetle); return; }
    const food = S.food.findIndex((f) => f.amount > 0 && distance(p, f) < 36);
    const web = S.webs.find((w) => w.hp > 0 && distance(p, w) < 26);
    if (web) rally(web);                  // the spider sits in the middle of its web
    else if (food >= 0) chooseFood(food);
  } else if (S.stroke) {
    const q = { x: clamp(x, 8, W - 8), y: clamp(y, 8, FIELD - 8) };
    if (distance(q, S.stroke[S.stroke.length - 1]) > 9 && S.stroke.length < 300) S.stroke.push(q);
    if (type === 'up') {
      const index = S.food.findIndex((f) => f.amount > 0 && distance(q, f) < 40);
      if (index >= 0 && S.stroke.length > 2) layTrail(index, [...S.stroke, { x: S.food[index].x, y: S.food[index].y }]);
      S.stroke = null;
    }
  }
}

const hudValues = () => [['Pantry', `${S.store}/${S.level.goal}`], ['Frost in', formatTime(Math.max(0, S.level.limit - S.time))], ['Free ants', `${Math.max(0, S.workers - wanted())}/${S.workers}`], ['Guards', S.soldiers.length]];

/* ---------------------------------------------------------
   9. Drawing
   --------------------------------------------------------- */
function drawBug(c, x, y, angle, size, color, time) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.strokeStyle = color; c.lineWidth = Math.max(1, size * 0.22);
  c.beginPath();
  for (const s of [-1, 0, 1]) {
    const wiggle = reduceMotion ? 0 : Math.sin(time * 18 + s * 2 + x) * size * 0.25;
    c.moveTo(s * size * 0.5 + wiggle, -size); c.lineTo(s * size * 0.25, 0); c.lineTo(s * size * 0.5 - wiggle, size);
  }
  c.moveTo(size, 0); c.lineTo(size * 1.7, -size * 0.5); c.moveTo(size, 0); c.lineTo(size * 1.7, size * 0.5);
  c.stroke();
  c.fillStyle = color;
  for (const [ox, r] of [[-size * 0.8, size * 0.62], [0, size * 0.4], [size * 0.75, size * 0.48]]) { circle(c, ox, 0, r); c.fill(); }
  c.restore();
}

function drawFood(c, f, i) {
  if (f.amount <= 0) return;
  const s = 0.6 + 0.4 * f.amount / f.max;
  c.save();
  c.translate(f.x, f.y);
  c.scale(s, s);
  if (f.kind === 'berry') {
    c.fillStyle = '#d7263d';
    for (const [x, y] of [[-9, 4], [9, 4], [0, -9], [0, 8]]) { circle(c, x, y, 11); c.fill(); }
    c.fillStyle = '#2f7d32'; c.beginPath(); c.ellipse(7, -19, 9, 4, -0.5, 0, 7); c.fill();
  } else if (f.kind === 'cake') {
    c.fillStyle = '#f6d99b'; roundRect(c, -22, -8, 44, 26, 5); c.fill();
    c.fillStyle = '#ff8fb1'; roundRect(c, -23, -16, 46, 13, 6); c.fill();
    c.fillStyle = '#d7263d'; circle(c, 0, -19, 6); c.fill();
  } else {
    c.fillStyle = '#e7ad5c'; roundRect(c, -24, -16, 48, 34, 12); c.fill();
    c.fillStyle = '#fbe3b2'; roundRect(c, -18, -10, 36, 23, 8); c.fill();
  }
  c.restore();
  c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center';
  c.fillStyle = '#fff'; c.strokeStyle = '#35200f'; c.lineWidth = 3;
  c.strokeText(f.amount, f.x, f.y + 36); c.fillText(f.amount, f.x, f.y + 36);
  if (i === S.selected) {
    c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.setLineDash([7, 6]);
    circle(c, f.x, f.y, 31); c.stroke(); c.setLineDash([]);
  }
}

function drawPath(c, points) {
  c.beginPath();
  points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.stroke();
}

function drawGame(c, time) {
  c.fillStyle = '#5f8f3e'; c.fillRect(0, 0, W, H);
  // Grass tufts and daisies, always in the same places
  c.strokeStyle = '#79a94f'; c.lineWidth = 2;
  c.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = (i * 97 + 31) % W, y = (i * 61 + (i % 7) * 23) % FIELD;
    c.moveTo(x - 4, y - 6); c.lineTo(x, y); c.lineTo(x + 4, y - 7);
  }
  c.stroke();
  for (let i = 0; i < 9; i++) {
    const x = (i * 173 + 50) % W, y = (i * 131 + 70) % (FIELD - 30);
    c.fillStyle = '#fdfbe8'; for (let k = 0; k < 5; k++) { circle(c, x + Math.cos(k * 1.26) * 4, y + Math.sin(k * 1.26) * 4, 2.6); c.fill(); }
    c.fillStyle = '#f2b705'; circle(c, x, y, 2.4); c.fill();
  }
  for (const p of S.puddles) {
    c.fillStyle = '#4f93b8'; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * 0.95, 0, 0, 7); c.fill();
    c.strokeStyle = '#a9d8ee'; c.lineWidth = 2; circle(c, p.x - p.r * 0.2, p.y - p.r * 0.15, p.r * (reduceMotion ? 0.4 : 0.3 + ((time * 0.3) % 0.4))); c.stroke();
  }
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const t of S.trails) {
    c.strokeStyle = t.food === S.selected ? 'rgba(255,236,160,.75)' : 'rgba(236,214,170,.45)';
    c.lineWidth = 11; drawPath(c, t.points);
  }
  if (S.stroke && S.stroke.length > 1) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.setLineDash([8, 8]); drawPath(c, S.stroke); c.setLineDash([]); }

  for (const w of S.webs) {
    if (w.hp <= 0) continue;
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.2;
    c.beginPath();
    for (let k = 0; k < 8; k++) { c.moveTo(w.x, w.y); c.lineTo(w.x + Math.cos(k * 0.785) * w.r, w.y + Math.sin(k * 0.785) * w.r); }
    for (const f of [0.4, 0.7, 1]) for (let k = 0; k <= 8; k++) c[k ? 'lineTo' : 'moveTo'](w.x + Math.cos(k * 0.785) * w.r * f, w.y + Math.sin(k * 0.785) * w.r * f);
    c.stroke();
  }
  S.food.forEach((f, i) => drawFood(c, f, i));
  for (const w of S.webs) {
    if (w.hp <= 0) continue;
    c.strokeStyle = '#1d1424'; c.lineWidth = 2.5; c.beginPath();
    for (const s of [-1, 1]) for (const k of [-9, -3, 3, 9]) { c.moveTo(w.x, w.y); c.lineTo(w.x + s * 12, w.y + k * 0.7 - 5); c.lineTo(w.x + s * 18, w.y + k); }
    c.stroke();
    c.fillStyle = '#4b2a63'; circle(c, w.x, w.y, 10); c.fill();
    c.fillStyle = '#ffd84d'; circle(c, w.x - 4, w.y - 3, 2.2); c.fill(); circle(c, w.x + 4, w.y - 3, 2.2); c.fill();
    if (w.hp < 14) { c.fillStyle = '#ffd84d'; c.fillRect(w.x - 15, w.y - 23, 30 * w.hp / 14, 4); }
  }

  // The anthill
  for (const [r, col] of [[40, '#8a5a32'], [29, '#a06b3c'], [18, '#b87f49']]) { c.fillStyle = col; c.beginPath(); c.ellipse(NEST.x, NEST.y + 4, r * 1.25, r * 0.85, 0, 0, 7); c.fill(); }
  c.fillStyle = '#2b1709'; c.beginPath(); c.ellipse(NEST.x, NEST.y, 10, 7, 0, 0, 7); c.fill();

  for (const a of S.ants) {
    const q = pointAt(a.trail, a.d + a.dir * 4);
    drawBug(c, a.x, a.y, Math.atan2(q.y - a.y, q.x - a.x), 4.5, '#2b140c', time);
    if (a.carry) { c.fillStyle = S.food[a.trail.food].kind === 'berry' ? '#ff5468' : '#ffe2a0'; circle(c, a.x, a.y - 6, 3.5); c.fill(); }
  }
  for (const s of S.soldiers) {
    drawBug(c, s.x, s.y, S.target ? Math.atan2(S.target.y - s.y, S.target.x - s.x) : s.phase + time * 0.5 + 1.57, 6.5, '#a8231c', time);
  }
  for (const b of S.beetles) {
    drawBug(c, b.x, b.y, Math.atan2(NEST.y - b.y, NEST.x - b.x), b.big ? 17 : 12, '#173f36', time);
    c.fillStyle = 'rgba(160,255,210,.5)'; circle(c, b.x - 3, b.y - 4, b.big ? 5 : 3.5); c.fill();
    c.fillStyle = '#35200f'; c.fillRect(b.x - 18, b.y - (b.big ? 32 : 25), 36, 5);
    c.fillStyle = '#ff6b4a'; c.fillRect(b.x - 18, b.y - (b.big ? 32 : 25), 36 * b.hp / b.max, 5);
  }
  if (S.target && S.soldiers.length) { c.strokeStyle = '#ff3b2f'; c.lineWidth = 2.5; circle(c, S.target.x, S.target.y, 24); c.stroke(); }

  if (S.shower > 0) {
    c.strokeStyle = 'rgba(210,235,255,.6)'; c.lineWidth = 2; c.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = (i * 83) % W, y = (i * 47 + (reduceMotion ? 0 : time * 700)) % FIELD;
      c.moveTo(x, y); c.lineTo(x - 4, y + 12);
    }
    c.stroke();
  }

  // Messages and the trail's ant count
  const trail = trailTo(S.selected);
  c.textAlign = 'center';
  if (S.messageTime > 0) {
    c.font = 'bold 17px ' + INFO.font;
    const w = c.measureText(S.message).width + 24;
    c.fillStyle = 'rgba(40,22,10,.82)'; roundRect(c, (W - w) / 2, 8, w, 30, 15); c.fill();
    c.fillStyle = '#fff3d6'; c.fillText(S.message, W / 2, 29);
  }
  c.fillStyle = '#4a2f1a'; c.fillRect(0, FIELD, W, H - FIELD);
  c.fillStyle = '#ffe9b8'; c.font = 'bold 13px ' + INFO.font;
  c.fillText(trail ? `This trail: ${trail.want} ants` : 'Tap food to lay a trail', NEST.x, FIELD - 4);
  for (const b of BUTTONS) {
    const off = (b.id === 'egg' && S.store < COST.worker) || (b.id === 'guard' && S.store < COST.soldier) || ((b.id === 'less' || b.id === 'more' || b.id === 'cut') && !trail);
    c.fillStyle = off ? '#7d6a55' : '#f2c66d'; roundRect(c, b.x, b.y, b.w, b.h, 12); c.fill();
    c.fillStyle = off ? '#e8dcc8' : '#35200f';
    c.font = 'bold 18px ' + INFO.font; c.fillText(b.label, b.x + b.w / 2, b.y + 33);
    c.font = '12px ' + INFO.font; c.fillText('key ' + b.key, b.x + b.w / 2, b.y + 55);
  }
}

/* ---------------------------------------------------------
   10. Saving: unlocked level, stars and best score per level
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
   11. Screens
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
   12. Input: keyboard, on-screen buttons and the canvas itself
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
   13. Canvas size: as large as fits, sharp on high-density screens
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
   14. Main loop: the rules always move in equal steps of 1/120 s,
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
   15. Start-up
   --------------------------------------------------------- */
loadProgress();
updateSoundButtons();
setupLevel(LEVELS[0]);     // a first scene to show behind the menu
resize();
showMenu();
requestAnimationFrame(frame);
