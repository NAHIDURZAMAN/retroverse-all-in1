/* =========================================================
   55 · DUCKLING PARADE: game.js
   Lead a growing crowd of ducklings down the lane to the pond.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building the lane
             → walking and bumping → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'duckling-parade', font: '"Comic Sans MS", "Chalkboard SE", "Comic Neue", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels. The lane is written as a list of things, met in order:
     d  lost ducklings waiting      h  hedge with a gap
     n  hedge with a NARROW gap     r  rocks on one side
     w  storm drain on one side     b  hay bale rolling across
   speed: of the walk (px/s) · start: ducklings at the start
   group: ducklings at each "d" · gap: width of an ordinary gap · seed: fixes the lane
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Out of the Nest', text: 'Steer left and right. The ducklings follow exactly where you walked.', speed: 100, start: 3, group: 2, gap: 170, seed: 11, plan: 'd h d h d h d' },
  { name: 'Pebble Path', text: 'Rocks! Give them room: the whole crowd must get past, not just you.', speed: 105, start: 3, group: 2, gap: 160, seed: 23, plan: 'd r d r h d r d' },
  { name: 'Squeeze Through', text: 'Narrow gaps: hold Huddle to walk in single file. Huddling tires them, so let go again.', speed: 105, start: 5, group: 3, gap: 150, seed: 31, plan: 'd h d n d r n d' },
  { name: 'Rainy Gutters', text: 'Storm drains swallow ducklings. (They float home safely, but miss the pond.)', speed: 112, start: 4, group: 3, gap: 140, seed: 47, plan: 'd w d w h d w d w' },
  { name: 'Haymaking', text: 'Bales roll across the lane. Hold Wait BEFORE you reach one, never with ducklings in its way.', speed: 112, start: 6, group: 3, gap: 140, seed: 53, plan: 'd b d h b d r b d' },
  { name: 'Market Street', text: 'Gaps, rocks and drains, one after another.', speed: 120, start: 6, group: 3, gap: 130, seed: 61, plan: 'd h r d w n d h w d r d' },
  { name: 'The Long Field', text: 'A big family needs a lot of room.', speed: 122, start: 9, group: 3, gap: 130, seed: 75, plan: 'd r d b h d n d b r d h d' },
  { name: 'Three Fences', text: 'Narrow, narrow, narrow. Save their breath for the squeeze.', speed: 125, start: 8, group: 3, gap: 120, seed: 82, plan: 'd n d r n d w h d n d' },
  { name: 'Harvest Day', text: 'Bales everywhere. Patience pays.', speed: 128, start: 8, group: 3, gap: 120, seed: 94, plan: 'd b w d b n d r b d h b d' },
  { name: 'To the Pond', text: 'The longest walk of all. Bring them home!', speed: 135, start: 9, group: 3, gap: 115, seed: 107, plan: 'd h r d b n d w h b d r n d w b d h d' },
];
const EXTRA = null;

/** How many ducklings each star needs, from the number there are to find. */
function goals(level) {
  const total = level.start + level.group * level.plan.split(' ').filter((p) => p === 'd').length;
  return { total, need: Math.ceil(total * 0.45), two: Math.ceil(total * 0.65), three: Math.ceil(total * 0.85) };
}
const starRules = (level) => {
  const g = goals(level);
  return [`Bring at least ${g.need} ducklings to the pond`, `Bring ${g.two} ducklings`, `Bring ${g.three} of the ${g.total}`];
};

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
   Building the lane. Distances grow forwards: d = 0 is the start.
   --------------------------------------------------------- */
const LEFT_EDGE = 40;
const RIGHT_EDGE = W - 40;
const LEADER_Y = 400;            // where the mother duck stays on the screen
const HEDGE = 20;                // how deep a hedge is

function buildLane(level) {
  const dice = makeRandom(level.seed);
  const between = (a, b) => a + dice() * (b - a);
  const things = [];
  const lost = [];
  let d = 380;
  let x = W / 2;                 // a safe place to walk; each thing moves it a little
  for (const code of level.plan.split(' ')) {
    const side = dice() < 0.5 ? -1 : 1;
    if (code === 'd') {
      x = clamp(x + side * between(40, 110), 100, W - 100);
      for (let i = 0; i < level.group; i++) lost.push({ x: x + (i % 2 ? 14 : -14) * (i ? 1 : 0), d: d + i * 24, taken: false });
      d += level.group * 24 + 180;
      continue;
    }
    if (code === 'h' || code === 'n') {
      const gap = code === 'n' ? 58 : level.gap;
      x = clamp(x + side * between(50, 130), LEFT_EDGE + 90, RIGHT_EDGE - 90);
      things.push({ kind: 'hedge', d, x, gap, safe: x, narrow: code === 'n' });
    } else if (code === 'r' || code === 'w') {
      // The obstacle fills one side of the lane; the other side is free
      const safe = W / 2 - side * between(70, 130);
      const edge = safe + side * 62;                                // nearest point of the obstacle
      const far = side > 0 ? RIGHT_EDGE : LEFT_EDGE;
      const lo = Math.min(edge, far), hi = Math.max(edge, far);
      if (code === 'w') things.push({ kind: 'drain', d, lo, hi, safe });
      else for (let px = lo + 20; px <= hi - 12; px += 44) things.push({ kind: 'rock', d: d + between(-16, 16), x: px, r: 20, safe });
      x = safe;
    } else {
      things.push({ kind: 'bale', d, r: 24, phase: between(0, 6.28), pace: between(0.9, 1.2), safe: x });
    }
    d += code === 'n' ? 420 : 280;
  }
  return { things, lost, length: d + 200 };
}

/** Bales roll from side to side: where one is at a given moment. */
const baleX = (bale, time) => W / 2 + Math.sin(time * bale.pace + bale.phase) * 170;

/* ---------------------------------------------------------
   Walking and bumping
   --------------------------------------------------------- */
const TRAIL = 4;                 // the path is remembered every 4 pixels
const STEER = 260;               // sideways speed
const BREATH = 6;                // seconds of huddling
const MAMA_R = 13;
const CHICK_R = 7;
let S = null;

function setupLevel(level) {
  const lane = buildLane(level);
  S = {
    level, ...lane, goal: goals(level), dist: 0, x: W / 2, time: 0, hearts: 3, safeFor: 0, breath: BREATH, tired: false,
    huddle: false, waiting: false, pointer: null, path: [W / 2], chicks: [], lostCount: 0,
  };
  for (let i = 0; i < level.start; i++) S.chicks.push(newChick(i));
}

/** lag: how far behind the mother it walks · off: how far to the side */
const place = (i, huddle) => (huddle ? { lag: 20 + i * 9.5, off: 0 } : { lag: 26 + Math.floor(i / 3) * 24, off: (i % 3 === 0 ? 0 : i % 3 === 1 ? -17 : 17) });
const newChick = (i) => ({ ...place(i, false) });

/** Where the mother was when she was at distance d. */
function pathX(d) {
  if (d <= 0) return W / 2;
  const k = d / TRAIL, i = Math.floor(k);
  if (i >= S.path.length - 1) return S.x;
  return lerp(S.path[i], S.path[i + 1], k - i);
}

const chickPos = (chick) => ({ x: clamp(pathX(S.dist - chick.lag) + chick.off, LEFT_EDGE, RIGHT_EDGE), d: S.dist - chick.lag });

/** Does a round bird at (x, d) with radius r touch this thing? */
function touches(t, x, d, r, time) {
  if (t.kind === 'hedge') return Math.abs(d - t.d) < HEDGE / 2 + r * 0.5 && Math.abs(x - t.x) > t.gap / 2 - r;
  if (t.kind === 'drain') return Math.abs(d - t.d) < 18 && x > t.lo - r * 0.3 && x < t.hi + r * 0.3;
  const tx = t.kind === 'bale' ? baleX(t, time) : t.x;
  return (x - tx) ** 2 + (d - t.d) ** 2 < (t.r + r - 3) ** 2;
}

function updateGame(dt) {
  S.time += dt;
  S.safeFor = Math.max(0, S.safeFor - dt);

  // Huddling needs breath; after running out they must rest a little
  const wants = keys.fire || keys.up;
  if (S.tired && S.breath >= 2) S.tired = false;
  S.huddle = wants && !S.tired;
  S.breath = clamp(S.breath + (S.huddle ? -dt : dt * 1.2), 0, BREATH);
  if (S.breath <= 0) S.tired = true;
  S.waiting = !!keys.down;

  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (dir) { S.x += dir * STEER * dt; S.pointer = null; }
  if (S.pointer !== null) S.x += clamp(S.pointer - S.x, -STEER * dt, STEER * dt);
  S.x = clamp(S.x, LEFT_EDGE + MAMA_R, RIGHT_EDGE - MAMA_R);

  S.dist += S.level.speed * (S.waiting ? 0 : 1) * dt;
  while (S.path.length * TRAIL <= S.dist) S.path.push(S.x);
  // While standing still, stepping sideways moves the newest footprint too
  if (S.waiting && S.path.length > 1) S.path[S.path.length - 1] = S.x;

  S.chicks.forEach((chick, i) => {
    const goal = place(i, S.huddle);
    chick.lag += (goal.lag - chick.lag) * Math.min(1, 8 * dt);
    chick.off += (goal.off - chick.off) * Math.min(1, 8 * dt);
  });

  // Lost ducklings join when the mother or any duckling comes close
  const flock = [{ x: S.x, d: S.dist }, ...S.chicks.map(chickPos)];
  for (const l of S.lost) {
    if (l.taken || l.d > S.dist + 30) continue;
    if (flock.some((f) => (f.x - l.x) ** 2 + (f.d - l.d) ** 2 < 26 * 26)) {
      l.taken = true;
      S.chicks.push({ lag: S.dist - l.d > 0 ? S.dist - l.d : 0, off: 0 });
      floatText('peep!', l.x, LEADER_Y - (l.d - S.dist) - 10, '#7a4a00');
      sound.tone(1200 + S.chicks.length * 25, 0.12, 'sine', 0.2, 1900);
    }
  }

  const near = S.things.filter((t) => t.d < S.dist + 40 && t.d > S.dist - 420);
  for (let i = S.chicks.length - 1; i >= 0; i--) {
    const p = chickPos(S.chicks[i]);
    if (near.some((t) => touches(t, p.x, p.d, CHICK_R, S.time))) {
      S.chicks.splice(i, 1);
      S.lostCount++;
      burst(p.x, LEADER_Y - (p.d - S.dist), '#ffe45c', 8, 90, 4);
      sound.tone(700, 0.18, 'triangle', 0.16, 250);
    }
  }
  if (S.safeFor <= 0 && near.some((t) => touches(t, S.x, S.dist, MAMA_R, S.time))) {
    S.hearts--;
    S.safeFor = 1.6;
    burst(S.x, LEADER_Y, '#ffffff', 16, 150, 5);
    sound.noise(0.2, 0.3, 900);
    if (S.hearts <= 0) {
      endLevel({ stars: 0, score: S.chicks.length * 10, title: 'Mama needs a rest', reason: 'Too many bumps on the way' });
      return;
    }
  }

  if (S.dist >= S.length) arrive();
}

const starsFor = (n, g) => (n >= g.three ? 3 : n >= g.two ? 2 : n >= g.need ? 1 : 0);

function arrive() {
  const n = S.chicks.length;
  const stars = starsFor(n, S.goal);
  endLevel({
    stars, score: n * 100 + S.hearts * 50,
    title: stars ? 'Splash!' : 'Some are still missing',
    reason: `${n} of ${S.goal.total} ducklings reached the pond` + (stars ? '' : `, ${S.goal.need} were needed`),
  });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress() { /* steering, waiting and huddling are all "held" keys */ }
let dragId = null;
function onRelease() { dragId = null; if (S) S.pointer = null; }
function onPointer(type, x, y, kind, id) {
  if (type === 'down') dragId = id;
  // The mouse steers just by moving; a finger steers while it is down
  if (type === 'up') { if (id === dragId) dragId = null; return; }
  if (kind === 'mouse' || id === dragId) S.pointer = x;
}

const hudValues = () => [['Ducklings', S.chicks.length], ['Need', S.goal.need], ['Pond', Math.min(100, Math.floor(100 * S.dist / S.length)) + '%'], ['Mama', '♥'.repeat(Math.max(0, S.hearts))]];

/* ---------------------------------------------------------
   Drawing: a crayon-bright country lane seen from above
   --------------------------------------------------------- */
const rowY = (d) => LEADER_Y - (d - S.dist);

function drawDuck(c, x, y, size, body, time, seed) {
  const waddle = reduceMotion ? 0 : Math.sin(time * 10 + seed) * (S.waiting ? 0.04 : 0.18);
  c.save();
  c.translate(x, y);
  c.rotate(waddle);
  c.fillStyle = '#f08a24';
  c.fillRect(-size * 0.7, size * 0.5, size * 0.45, size * 0.5);
  c.fillRect(size * 0.25, size * 0.5, size * 0.45, size * 0.5);
  c.fillStyle = body;
  c.strokeStyle = '#5a4312';
  c.lineWidth = 1.5;
  c.beginPath(); c.ellipse(0, size * 0.15, size * 0.85, size, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  circle(c, 0, -size * 0.75, size * 0.62); c.fill(); c.stroke();
  c.fillStyle = '#f08a24';
  c.beginPath(); c.moveTo(-size * 0.3, -size * 1.2); c.lineTo(size * 0.3, -size * 1.2); c.lineTo(0, -size * 1.65); c.fill();
  c.fillStyle = '#222';
  circle(c, -size * 0.26, -size * 0.9, size * 0.1); c.fill();
  circle(c, size * 0.26, -size * 0.9, size * 0.1); c.fill();
  c.restore();
}

function drawThing(c, t, time) {
  const y = rowY(t.d);
  if (y < -60 || y > H + 60) return;
  if (t.kind === 'hedge') {
    for (const [a, b] of [[0, t.x - t.gap / 2], [t.x + t.gap / 2, W]]) {
      c.fillStyle = '#2f6b33';
      roundRect(c, a, y - HEDGE / 2, b - a, HEDGE, 8); c.fill();
      c.fillStyle = '#4b9446';
      for (let x = a + 10; x < b - 6; x += 18) { circle(c, x, y - 5, 8); c.fill(); }
    }
    if (t.narrow) {
      c.fillStyle = '#5a3600'; c.font = 'bold 13px ' + INFO.font; c.textAlign = 'center';
      c.fillText('single file!', t.x, y + 28);
    }
  } else if (t.kind === 'drain') {
    c.fillStyle = '#3c4654';
    roundRect(c, t.lo, y - 17, t.hi - t.lo, 34, 5); c.fill();
    c.fillStyle = '#10151d';
    for (let x = t.lo + 8; x < t.hi - 8; x += 14) c.fillRect(x, y - 12, 7, 24);
  } else if (t.kind === 'rock') {
    c.fillStyle = 'rgba(0,0,0,.2)'; circle(c, t.x + 4, y + 5, t.r); c.fill();
    c.fillStyle = '#8c8a86'; circle(c, t.x, y, t.r); c.fill();
    c.fillStyle = '#b9b6b0'; circle(c, t.x - 6, y - 6, t.r * 0.4); c.fill();
  } else {
    const x = baleX(t, time);
    c.fillStyle = '#d99a2b'; circle(c, x, y, t.r); c.fill();
    c.strokeStyle = '#8a5a0c'; c.lineWidth = 2.5;
    const turn = reduceMotion ? 0 : x / t.r;
    for (const r of [t.r, t.r * 0.62, t.r * 0.3]) { c.beginPath(); c.arc(x, y, r, turn, turn + 5.2); c.stroke(); }
    // An arrow shows which way it is rolling
    const way = Math.sign(Math.cos(time * t.pace + t.phase)) || 1;
    c.fillStyle = '#5a3600';
    c.beginPath(); c.moveTo(x + way * (t.r + 16), y); c.lineTo(x + way * (t.r + 5), y - 8); c.lineTo(x + way * (t.r + 5), y + 8); c.fill();
  }
}

function drawGame(c, time) {
  // Grass, with the sandy lane down the middle
  c.fillStyle = '#86c65a';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#efd9a0';
  c.fillRect(LEFT_EDGE - 8, 0, RIGHT_EDGE - LEFT_EDGE + 16, H);
  const roll = S.dist % 90;
  for (let i = -1; i < 10; i++) {
    const y = i * 90 + roll;
    const n = i - Math.floor(S.dist / 90);
    c.fillStyle = '#dfc385';
    c.fillRect(100 + Math.abs(n * 67) % 270, y + 30, 10, 5);
    c.fillRect(100 + Math.abs(n * 131) % 270, y + 70, 7, 4);
    for (const [x, k] of [[15, 3], [W - 17, 5]]) {
      c.fillStyle = ['#fff', '#ff7aa8', '#ffd93d', '#8ecbff'][Math.abs(n * k) % 4];
      circle(c, x, y + Math.abs(n * k * 11) % 50, 5); c.fill();
      c.fillStyle = '#f59e0b';
      circle(c, x, y + Math.abs(n * k * 11) % 50, 2); c.fill();
    }
  }
  // The pond at the end of the lane
  const shore = rowY(S.length) - 30;
  if (shore > -20) {
    c.fillStyle = '#4bb3e6'; c.fillRect(0, 0, W, shore);
    c.strokeStyle = '#d6f3ff'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, shore); c.lineTo(W, shore); c.stroke();
    c.fillStyle = '#3d9b50';
    for (const x of [70, 190, 350, 430]) { circle(c, x, shore - 45 - (x % 90), 16); c.fill(); }
    c.fillStyle = '#fff'; c.font = 'bold 26px ' + INFO.font; c.textAlign = 'center'; c.fillText('The Pond', W / 2, shore - 16);
  }
  S.things.forEach((t) => drawThing(c, t, S.time));
  for (const l of S.lost) {
    const y = rowY(l.d);
    if (l.taken || y < -20 || y > H + 20) continue;
    c.strokeStyle = '#fff'; c.lineWidth = 2; circle(c, l.x, y, 13 + (reduceMotion ? 0 : Math.sin(time * 5) * 2)); c.stroke();
    drawDuck(c, l.x, y, 7, '#ffe45c', time, l.x);
  }
  for (let i = S.chicks.length - 1; i >= 0; i--) {
    const p = chickPos(S.chicks[i]);
    drawDuck(c, p.x, rowY(p.d), 7, '#ffe45c', time, i);
  }
  if (!(S.safeFor > 0 && !reduceMotion && Math.floor(S.time * 8) % 2)) drawDuck(c, S.x, LEADER_Y, 13, '#fffdf5', time, 0);

  // Breath for huddling
  c.fillStyle = 'rgba(70,45,10,.75)'; roundRect(c, 14, H - 26, 150, 16, 8); c.fill();
  c.fillStyle = S.tired ? '#ff7a59' : '#8ee0ff';
  if (S.breath > 0.1) { roundRect(c, 16, H - 24, 146 * S.breath / BREATH, 12, 6); c.fill(); }
  c.fillStyle = '#fff'; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'center'; c.fillText('HUDDLE BREATH', 89, H - 14);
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
