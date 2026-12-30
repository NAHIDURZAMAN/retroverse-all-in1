/* =========================================================
   35 · BIG TOP DASH: game.js
   Run through a circus tent: jump, somersault and duck
   your way to the end of each act.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building the course
             → running and jumping → drawing → shared shell
   ========================================================= */
'use strict';

const W = 600;
const H = 500;
const INFO = { id: 'big-top-dash', font: '"Gill Sans", "Gill Sans MT", "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Acts. Each letter of a course is one "beat": about 1.1 seconds of running.
     . – free floor · c – crate · d – drum tower · B – rolling ball · s – hanging sandbag (duck!)
     h – paper hoop · g – gap in the floor · G – wide gap (somersault!) · t – trampoline
   speed: running speed in pixels per second
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Opening Parade', text: 'Jump over the crates. Hold the button to jump higher.', speed: 225, course: '..c..c...c.c..cc...c.' },
  { name: 'Under the Ropes', text: 'You cannot jump a hanging sandbag: duck under it.', speed: 235, course: '..c..s..c.s...s.c..s.c.' },
  { name: 'Ring of Paper', text: 'Jump through the middle of each paper hoop for a bonus.', speed: 245, course: '..h..c.h..s.h.c..h.s.h..' },
  { name: 'Loose Boards', text: 'Gaps in the floor. The net catches you, but it costs a heart.', speed: 255, course: '..g..c..g.s.g..h.g.c.g..' },
  { name: 'Juggler’s Spill', text: 'The balls roll towards you. Jump a little earlier.', speed: 265, course: '..B..c.B..s.B.g..B.h.B.B..' },
  { name: 'Drum Towers', text: 'Tall towers need a full jump. Press again in the air to somersault.', speed: 275, course: '..d..c.d..s.d.g..d.h.d.B.d..' },
  { name: 'Springtime', text: 'Trampolines throw you high up to the tickets.', speed: 285, course: '..t.s.t.c.t..g.t.d.t.B.s.t..' },
  { name: 'The Long Leap', text: 'Wide gaps: jump, then somersault at the top.', speed: 295, course: '..G..c.G..s.G.h.g.G.d.s.G.B..' },
  { name: 'Matinee Mayhem', text: 'Everything at once, and faster.', speed: 310, course: '..c.s.h.B.g.d.s.t.G.B.s.h.d.g.c.s..' },
  { name: 'Grand Finale', text: 'The longest act of the season. Take a bow at the end!', speed: 330, course: '..h.s.G.d.B.s.t.g.h.s.B.G.d.s.c.h.g.B.s.t.G..' },
];
const EXTRA = null;
const starRules = () => ['Reach the end of the act', 'Collect 70% of the tickets', 'No bumps or falls'];

/* ---------------------------------------------------------
   Helpers
   --------------------------------------------------------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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
   Building the course
   --------------------------------------------------------- */
const FLOOR = 420;               // screen y of the floor
const PX = 130;                  // where Marigold runs on the screen
const BEAT = 1.1;                // seconds per course letter
const GRAVITY = 2300;
const JUMP = 760;                // take-off speed
const FLIP = 620;                // take-off speed of the somersault
const BOUNCE = 1060;             // take-off speed from a trampoline
const ROLL = 90;                 // how fast balls roll towards you
const HALF = 12;                 // half the width of the runner
let S = null;

/** Height above the floor, t seconds after a full jump. */
const arc = (t) => JUMP * t - GRAVITY * t * t / 2;

function setupLevel(level) {
  S = {
    level, x: 0, h: 0, vy: 0, ground: true, flips: 0, spin: 0, duck: false, duckTime: 0, full: false, touch: null,
    lives: 3, bumps: 0, safe: 0, time: 0, got: 0, total: 0, hoops: 0, score: 0, shake: 0,
    things: [], tickets: [], end: 0,
  };
  const beat = level.speed * BEAT;
  [...level.course].forEach((type, i) => {
    const x = PX + (i + 1) * beat;                 // the middle of this beat
    const add = (more) => S.things.push({ type, x, w: 0, done: false, ...more });
    const ticket = (dx, h) => S.tickets.push({ x: x + dx, h, taken: false });
    const jumpLine = () => [-0.19, 0, 0.19].forEach((t) => ticket(t * level.speed, arc(JUMP / GRAVITY + t) + 36));
    if (type === 'c') { add({ w: 40, high: 42 }); jumpLine(); }
    else if (type === 'd') { add({ w: 34, high: 94 }); jumpLine(); }
    else if (type === 'B') {
      // It starts further away, so that it meets the runner in the middle of its beat
      const shift = ROLL * (620 - PX) / (level.speed + ROLL);
      add({ w: 40, high: 42, x: x + shift, rolling: false });
      jumpLine();
    } else if (type === 's') { add({ w: 34, low: 48 }); [-30, 0, 30].forEach((dx) => ticket(dx, 18)); }
    else if (type === 'h') { add({ w: 14 }); jumpLine(); }
    else if (type === 'g') { add({ w: 110 }); jumpLine(); }
    else if (type === 'G') { add({ w: 230 }); [-60, 0, 60].forEach((dx) => ticket(dx, 165 - Math.abs(dx) / 3)); }
    else if (type === 't') { add({ w: 60 }); [[70, 200], [110, 235], [150, 215]].forEach(([dx, h]) => ticket(dx, h)); }
    else if (i > 0) [-40, 0, 40].forEach((dx) => ticket(dx, 30));
  });
  S.total = S.tickets.length;
  S.end = PX + (level.course.length + 1) * beat;
}

/* ---------------------------------------------------------
   Running and jumping
   --------------------------------------------------------- */
const tall = () => (S.duck ? 38 : S.spin > 0 ? 56 : 74);

function jump(full) {
  if (S.ground) {
    S.vy = JUMP;
    S.ground = false;
    S.duck = false;
    S.duckTime = 0;
    S.full = full;
    sound.tone(280, 0.14, 'triangle', 0.18, 620);
  } else if (S.flips < 1) {
    S.flips++;
    S.vy = FLIP;
    S.spin = 0.45;
    S.full = full;
    sound.tone(420, 0.18, 'triangle', 0.18, 900);
    burst(PX, FLOOR - S.h - 20, '#ffe08a', 8, 90, 4);
  }
}

function updateGame(dt) {
  S.time += dt;
  S.x += S.level.speed * dt;
  const me = S.x + PX;                            // the runner's place in the course
  for (const k of ['safe', 'duckTime', 'spin', 'shake']) S[k] = Math.max(0, S[k] - dt);
  // A finger that has not swiped down after a moment meant: jump
  if (S.touch && (S.touch.wait -= dt) <= 0) { S.touch = null; jump(true); }

  if (S.ground) {
    S.duck = keys.down || S.duckTime > 0;
  } else {
    S.duck = false;
    // Letting go early makes a lower jump; holding "down" drops fast
    const held = S.full || keys.up || keys.fire;
    S.vy -= GRAVITY * (keys.down || S.duckTime > 0 ? 3 : !held && S.vy > 0 ? 2.4 : 1) * dt;
    S.h += S.vy * dt;
  }

  const gap = S.things.find((o) => (o.type === 'g' || o.type === 'G') && me > o.x - o.w / 2 + 4 && me < o.x + o.w / 2 - 4);
  if (gap && S.ground) { S.ground = false; S.vy = 0; S.full = false; }
  if (!S.ground && S.h <= 0) {
    if (gap) { if (S.h < -70) fall(gap); }
    else if (S.vy <= 0) { S.h = 0; S.vy = 0; S.ground = true; S.flips = 0; S.spin = 0; }
  }

  for (const o of S.things) {
    if (o.type === 'B') {
      if (!o.rolling && o.x - S.x < 620) o.rolling = true;
      if (o.rolling) o.x -= ROLL * dt;
    }
    touch(o, me);
    if (game.state !== 'playing') return;
  }

  const top = S.h + tall();
  for (const t of S.tickets) {
    if (t.taken || Math.abs(t.x - me) > HALF + 14 || t.h < S.h - 14 || t.h > top + 14) continue;
    t.taken = true;
    S.got++;
    S.score += 10;
    burst(PX, FLOOR - t.h, '#ffd54a', 6, 80, 3);
    sound.tone(900 + (S.got % 5) * 90, 0.07, 'sine', 0.14);
  }

  if (me >= S.end) {
    const share = S.got / S.total;
    S.score += S.lives * 200;
    endLevel({ stars: starsFor(share, S.bumps), score: S.score, title: 'Take a bow!', reason: `${S.got} of ${S.total} tickets (${Math.round(share * 100)}%)` });
  }
}

/** Does the runner run into this thing? */
function touch(o, me) {
  const near = Math.abs(o.x - me) < o.w / 2 + HALF;
  const top = S.h + tall();
  if (o.type === 't') {
    if (near && S.h <= 4 && S.vy <= 0) {
      S.ground = false; S.h = 4; S.vy = BOUNCE; S.flips = 0; S.full = true; S.spin = 0;
      sound.tone(160, 0.3, 'sine', 0.3, 720);
      o.bent = S.time;
    }
    return;
  }
  if (o.type === 'g' || o.type === 'G') return;
  if (o.type === 'h') {
    if (near && (S.h < 44 || top > 208)) bump(o);
    else if (!o.done && me > o.x) {
      o.done = true;
      if (S.safe > 0) return;
      S.hoops++; S.score += 50;
      floatText('Through! +50', PX + 20, FLOOR - 230, '#ffe08a');
      sound.tone(660, 0.18, 'triangle', 0.2, 1320);
    }
    return;
  }
  if (!near) return;
  if (o.type === 's' ? top > o.low : S.h < o.high - 4) bump(o);
}

function bump(o) {
  if (S.safe > 0 || o.done) return;
  o.done = true;
  o.knocked = true;
  S.safe = 1.3;
  hurt(o.type === 'h' ? 'The hoop caught you' : 'Bonk!');
}

/** Into the net: climb out behind the gap. */
function fall(gap) {
  S.x = gap.x + gap.w / 2 + 14 - PX;
  S.h = 0; S.vy = 0; S.ground = true; S.flips = 0; S.spin = 0;
  S.safe = 1.3;
  hurt('Into the net!');
}

function hurt(say) {
  S.lives--;
  S.bumps++;
  S.shake = reduceMotion ? 0 : 0.3;
  floatText(say, PX + 30, FLOOR - 110, '#fff');
  sound.noise(0.25, 0.35, 600);
  sound.tone(220, 0.3, 'square', 0.1, 80);
  if (S.lives <= 0) endLevel({ stars: 0, score: S.score, title: 'Show’s over', reason: `You got ${Math.round(Math.min(1, (S.x + PX) / S.end) * 100)}% of the way` });
}

const starsFor = (share, bumps) => 1 + (share >= 0.7 ? 1 : 0) + (bumps === 0 ? 1 : 0);

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) { if (action === 'up' || action === 'fire') jump(false); }
/** Tap (or click) to jump; swipe or drag down to duck. */
function onPointer(type, x, y) {
  if (type === 'down') S.touch = { y, wait: 0.07 };
  else if (type === 'move' && S.touch && y - S.touch.y > 24) { S.touch = null; S.duckTime = 0.75; }
  else if (type === 'up' && S.touch) { S.touch = null; jump(true); }
}

const hudValues = () => [['Tickets', S.got + '/' + S.total], ['Way', Math.round(Math.min(1, (S.x + PX) / S.end) * 100) + '%'], ['Score', S.score], ['Hearts', '♥'.repeat(Math.max(0, S.lives)) || '–']];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const wrap = (v, size) => ((v % size) + size) % size;

function drawTent(c, time) {
  c.fillStyle = '#5b1a4a';
  c.fillRect(0, 0, W, H);
  const far = S.x * 0.15;
  c.fillStyle = '#79245c';
  for (let x = -wrap(far, 100); x < W + 100; x += 100) { c.beginPath(); c.moveTo(W / 2 + (x - W / 2) * 0.25, 0); c.lineTo(x, FLOOR); c.lineTo(x + 50, FLOOR); c.fill(); }
  // Two spotlights sweep slowly
  c.fillStyle = 'rgba(255,240,190,.09)';
  for (const [at, turn] of [[90, 0], [510, 2]]) {
    const aim = at + (reduceMotion ? 0 : Math.sin(time * 0.7 + turn) * 130);
    c.beginPath(); c.moveTo(at, 0); c.lineTo(aim - 75, FLOOR); c.lineTo(aim + 75, FLOOR); c.fill();
  }
  // Bunting
  const flags = ['#ffd54a', '#4dd0c0', '#ff7a8a', '#fff1dc'];
  const move = S.x * 0.35;
  for (let i = Math.floor(move / 36); i < (move + W) / 36 + 1; i++) {
    const x = i * 36 - move;
    const y = 34 + Math.abs(Math.sin(i * Math.PI / 8)) * 26;
    c.fillStyle = flags[wrap(i, 4)];
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26, y); c.lineTo(x + 13, y + 26); c.fill();
  }
  // The audience
  const crowd = S.x * 0.5;
  for (let row = 0; row < 3; row++) {
    for (let i = Math.floor(crowd / 34); i < (crowd + W) / 34 + 1; i++) {
      const x = i * 34 - crowd + (row % 2) * 17;
      const y = FLOOR - 72 + row * 26 + (reduceMotion ? 0 : Math.sin(time * 5 + i * 2 + row) * 1.5);
      c.fillStyle = ['#2c0a27', '#3a0f33', '#47163f'][row];
      circle(c, x, y, 11); c.fill();
      c.fillRect(x - 14, y + 8, 28, 20);
    }
  }
}

function drawFloor(c) {
  c.fillStyle = '#d9a35f'; c.fillRect(0, FLOOR, W, H - FLOOR);
  c.fillStyle = '#c2185b'; c.fillRect(0, FLOOR, W, 10);
  c.fillStyle = '#fff1dc';
  for (let x = -wrap(S.x, 60); x < W; x += 60) c.fillRect(x, FLOOR, 30, 10);
  c.fillStyle = '#b9823f';
  for (let x = -wrap(S.x, 47); x < W; x += 47) { c.fillRect(x, FLOOR + 28, 6, 3); c.fillRect(x + 21, FLOOR + 55, 5, 3); }
  for (const o of S.things) {
    if (o.type !== 'g' && o.type !== 'G') continue;
    const x = o.x - S.x - o.w / 2;
    if (x > W || x + o.w < 0) continue;
    c.fillStyle = '#1c0618'; c.fillRect(x, FLOOR, o.w, H - FLOOR);
    c.strokeStyle = '#8d7b9a'; c.lineWidth = 1.5;
    c.beginPath();
    for (let i = 0; i <= o.w; i += 18) { c.moveTo(x + i, FLOOR + 48); c.lineTo(x + Math.min(o.w, i + 14), H); c.moveTo(x + i, H); c.lineTo(x + Math.min(o.w, i + 14), FLOOR + 48); }
    c.moveTo(x, FLOOR + 48); c.lineTo(x + o.w, FLOOR + 48);
    c.stroke();
  }
}

function drawThing(c, o, time) {
  const x = o.x - S.x;
  if (x < -150 || x > W + 150) return;
  if (o.type === 'c') {
    c.save(); c.translate(x, FLOOR);
    if (o.knocked) c.rotate(0.5);
    c.fillStyle = '#00897b'; c.fillRect(-20, -42, 40, 42);
    c.strokeStyle = '#ffd54a'; c.lineWidth = 4; c.strokeRect(-18, -40, 36, 38);
    c.beginPath(); c.moveTo(-17, -39); c.lineTo(17, -3); c.stroke();
    c.restore();
  } else if (o.type === 'd') {
    for (let i = 0; i < 3; i++) {
      const y = FLOOR - 31 * (i + 1) - 1;
      const dx = o.knocked ? i * 9 : 0;
      c.fillStyle = i % 2 ? '#ffd54a' : '#e53950'; roundRect(c, x - 17 + dx, y, 34, 31, 5); c.fill();
      c.fillStyle = '#fff1dc'; c.fillRect(x - 17 + dx, y + 5, 34, 4); c.fillRect(x - 17 + dx, y + 22, 34, 4);
    }
  } else if (o.type === 'B') {
    c.save(); c.translate(x, FLOOR - 21); c.rotate(-o.x / 20);
    ['#4dd0c0', '#fff1dc', '#ff7a8a', '#ffd54a'].forEach((color, i) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 21, i * Math.PI / 2, (i + 1) * Math.PI / 2); c.fill(); });
    c.restore();
  } else if (o.type === 's') {
    const swing = reduceMotion ? 0 : Math.sin(time * 3 + o.x) * 3;
    c.strokeStyle = '#e8c48a'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x + swing, FLOOR - 110); c.stroke();
    c.fillStyle = '#8d6e47'; roundRect(c, x - 17 + swing, FLOOR - 112, 34, 64, 15); c.fill();
    c.strokeStyle = '#ffd54a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 14 + swing, FLOOR - 62); c.lineTo(x + 14 + swing, FLOOR - 62); c.stroke();
    c.fillStyle = '#fff1dc'; c.font = 'bold 20px ' + INFO.font; c.textAlign = 'center'; c.fillText('▼', x + swing, FLOOR - 74);
  } else if (o.type === 'h') {
    c.fillStyle = '#7b5ca8'; c.fillRect(x - 5, FLOOR - 44, 10, 44);
    c.strokeStyle = '#ffd54a'; c.lineWidth = 9;
    c.beginPath(); c.ellipse(x, FLOOR - 126, 24, 86, 0, 0, Math.PI * 2); c.stroke();
    if (!o.done) { c.fillStyle = 'rgba(255,241,220,.3)'; c.fill(); }
  } else if (o.type === 't') {
    const dip = o.bent !== undefined && S.time - o.bent < 0.15 ? 8 : 0;
    c.strokeStyle = '#cfd8e6'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x - 27, FLOOR); c.lineTo(x - 20, FLOOR - 14); c.moveTo(x + 27, FLOOR); c.lineTo(x + 20, FLOOR - 14); c.stroke();
    c.strokeStyle = '#4dd0c0'; c.lineWidth = 7;
    c.beginPath(); c.moveTo(x - 30, FLOOR - 15); c.quadraticCurveTo(x, FLOOR - 15 + dip * 2, x + 30, FLOOR - 15); c.stroke();
  }
}

/** Marigold, the acrobat: drawn around her feet at (0, 0). */
function drawRunner(c, time) {
  if (S.safe > 0 && Math.floor(S.safe * 10) % 2) return;
  c.save();
  c.translate(PX, FLOOR - S.h);
  const line = (color, width, points) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  };
  const head = (x, y) => {
    c.fillStyle = '#c98d63'; circle(c, x, y, 11); c.fill();
    c.fillStyle = '#2b1420'; circle(c, x - 5, y - 7, 9); c.fill(); circle(c, x - 12, y - 11, 5); c.fill();
    circle(c, x + 5, y - 1, 1.8); c.fill();
  };
  const ribbon = (x, y) => line('#ff4f6d', 5, [[x, y], [x - 16, y - 2 + Math.sin(time * 14) * 4], [x - 30, y + 2 + Math.sin(time * 14 + 2) * 6]]);
  if (S.duck) {                                                   // a slide
    ribbon(-6, -28);
    line('#00bfa5', 9, [[-10, -14], [8, -9], [24, -5]]);
    line('#fff1dc', 15, [[-14, -18], [2, -14]]);
    line('#c98d63', 6, [[-8, -18], [10, -24]]);
    head(-14, -26);
  } else if (S.spin > 0) {                                        // a somersault
    c.translate(0, -34);
    c.rotate((0.45 - S.spin) / 0.45 * Math.PI * 2);
    c.fillStyle = '#fff1dc'; circle(c, 0, 0, 17); c.fill();
    line('#00bfa5', 8, [[-12, 8], [6, 18], [14, 4]]);
    line('#ff4f6d', 4, [[-10, -10], [10, 10]]);
    head(5, -14);
  } else {
    const step = S.ground ? Math.sin(S.x / 17) : 0.8;
    ribbon(-4, -50);
    line('#00bfa5', 8, [[0, -28], [-step * 13, -15], [-step * 19 - (S.ground ? 0 : 6), -2]]);
    line('#00bfa5', 8, [[0, -28], [step * 13 + 3, -16], [step * 17, -2]]);
    line('#fff1dc', 15, [[0, -30], [2, -48]]);
    line('#ff4f6d', 3, [[-6, -34], [8, -34]]); line('#ff4f6d', 3, [[-5, -43], [9, -43]]);
    line('#c98d63', 6, S.ground ? [[1, -46], [-step * 10, -38], [-step * 16, -30]] : [[1, -46], [13, -56], [16, -70]]);
    head(3, -62);
  }
  c.restore();
}

function drawGame(c, time) {
  c.save();
  if (S.shake > 0) c.translate(Math.sin(time * 70) * S.shake * 14, 0);
  drawTent(c, time);
  drawFloor(c);
  // The curtain at the end of the act
  const goal = S.end - S.x;
  if (goal < W + 80) {
    c.fillStyle = '#c2185b'; c.fillRect(goal, 90, 90, FLOOR - 90);
    c.fillStyle = '#ffd54a'; c.fillRect(goal - 6, 80, 102, 18);
    c.font = 'bold 22px ' + INFO.font; c.textAlign = 'center'; c.fillText('FINISH', goal + 45, 130);
  }
  S.things.forEach((o) => drawThing(c, o, time));
  for (const t of S.tickets) {
    const x = t.x - S.x;
    if (t.taken || x < -20 || x > W + 20) continue;
    const y = FLOOR - t.h;
    c.fillStyle = '#ffd54a'; roundRect(c, x - 9, y - 6, 18, 12, 3); c.fill();
    c.fillStyle = '#c2185b'; circle(c, x, y, 2.5); c.fill();
  }
  drawRunner(c, time);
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
