/* =========================================================
   136 · BULLSEYE MEADOW: game.js
   Archery with wind: draw, allow for the breeze, let go.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → archery rules
             → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 700;
const INFO = { id: 'bullseye-meadow', font: '"Trebuchet MS", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Levels
   dist: metres to the target · radius: size of the face on screen
   wind: [weakest, strongest] m/s · gust: how much it changes while you aim
   slide / swing: the target moves · speed: how fast
   goals: points for 1, 2 and 3 stars
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Arrows', text: 'A big target, close by and no wind. Arrows fall a little, so aim above the middle. The dotted circle shows where you will hit.', dist: 20, radius: 118, arrows: 5, wind: [0, 0], guide: true, goals: [25, 35, 42] },
  { name: 'A Gentle Breeze', text: 'The wind pushes your arrow. Aim into it. The dotted circle still helps.', dist: 30, radius: 108, arrows: 5, wind: [0.8, 1.8], guide: true, goals: [26, 36, 43] },
  { name: 'Trust Your Eye', text: 'No more dotted circle. Watch where each arrow lands and correct.', dist: 30, radius: 108, arrows: 6, wind: [0.5, 1.5], goals: [28, 38, 46] },
  { name: 'Long Meadow', text: 'Fifty metres: the arrow drops much more and the wind has longer to push.', dist: 50, radius: 92, arrows: 6, wind: [0.5, 2], goals: [26, 36, 45] },
  { name: 'The Cart Target', text: 'The target rolls from side to side. Shoot where it is going to be.', dist: 30, radius: 90, arrows: 6, wind: [0, 1], slide: 120, speed: 0.9, goals: [24, 34, 43] },
  { name: 'Gusty Ridge', text: 'The wind rises and falls while you aim. Let go when the board shows the number you planned for.', dist: 50, radius: 90, arrows: 6, wind: [2, 3], gust: 1.2, goals: [24, 34, 43] },
  { name: 'Orchard Swing', text: 'The target swings from a branch, up and down and across.', dist: 40, radius: 84, arrows: 6, wind: [0.5, 1.5], slide: 80, swing: 28, speed: 1.2, goals: [22, 32, 41] },
  { name: 'Stormy Afternoon', text: 'A strong wind. You may have to aim right off the target.', dist: 50, radius: 86, arrows: 6, wind: [3.5, 5], goals: [23, 33, 42] },
  { name: 'The Far Oak', text: 'Seventy metres and a small face. Draw fully and hold steady.', dist: 70, radius: 70, arrows: 8, wind: [1, 2.5], sway: 3, goals: [28, 42, 54] },
  { name: 'Meadow Champion', text: 'Everything at once: a long shot, gusts and a moving target.', dist: 60, radius: 76, arrows: 8, wind: [2, 3], gust: 0.8, slide: 90, speed: 0.8, goals: [28, 40, 52] },
];
const EXTRA = { name: 'Free range', level: { name: 'Free range', free: true, arrows: 12, dist: 30, radius: 95, wind: [0, 3], goals: [0, 0, 0] } };
const starRules = (l) => [`Score ${l.goals[0]} with ${l.arrows} arrows`, `Score ${l.goals[1]} or more`, `Score ${l.goals[2]} or more`];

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
   Archery rules. The "sight" is where the bow points. The arrow
   lands lower (gravity) and to one side (wind), so you aim off.
   --------------------------------------------------------- */
const CX = 320;          // middle of the range
const CY = 330;          // height of the target's centre
const DRAW_TIME = 0.9;   // seconds to reach a full draw
const TIRED_AFTER = 3;   // seconds of holding before your arm starts to shake
const MIN_POWER = 0.3;   // let go earlier than this and the arrow is not shot

/** How far an arrow falls (down) at this distance and draw strength. */
const dropFor = (dist, power) => dist * 1.5 / (power * power);
/** How far the wind carries it sideways. */
const driftFor = (dist, wind, power) => wind * dist * 0.4 / power;

/** Ring value of a hit, dx and dy measured from the target's centre. */
function ringFor(dx, dy, radius) {
  const d = Math.hypot(dx, dy);
  if (d >= radius) return { points: 0, x: false };
  return { points: 10 - Math.floor(d / radius * 10), x: d < radius / 20 };
}

/** Where the target is at a moment in time (some targets move). */
function targetAt(level, t) {
  return {
    x: CX + (level.slide ? level.slide * Math.sin(t * level.speed) : 0),
    y: CY + (level.swing ? level.swing * Math.sin(t * level.speed * 1.7) : 0),
  };
}

/** The wind (m/s, + blows to the right) at a moment in time. */
const windAt = (t) => S.baseWind + (S.level.gust ? S.level.gust * Math.sin(t * 1.4) : 0);

/** The slow shaking of your arm, in game units. */
function swayAt(level, held, t) {
  const amp = (level.sway || 3) * (held < DRAW_TIME ? 1.6 - 0.6 * held / DRAW_TIME : 1) + Math.max(0, held - TIRED_AFTER) * 9;
  return {
    x: amp * (Math.sin(t * 2.3) + 0.5 * Math.sin(t * 3.9 + 1)) / 1.5,
    y: amp * (Math.cos(t * 1.7) + 0.5 * Math.sin(t * 3.1)) / 1.5,
  };
}

let S = null;

function setupLevel(level) {
  S = {
    level, clock: 0, aim: { x: CX, y: CY }, draw: null, held: 0, power: 0, pointerId: null, last: null,
    flight: null, rest: 0, stuck: [], left: level.arrows, total: 0, xs: 0, baseWind: 0, message: '', moved: 0,
  };
  newWind();
  S.message = 'Hold to draw, let go to shoot';
}

/** A new wind for the next arrow. On the free range the distance changes too. */
function newWind() {
  const L = S.level;
  if (L.free && S.left % 3 === 0) {
    const dist = 20 + Math.floor(random() * 5) * 10;
    S.level = Object.assign({}, L, { dist, radius: Math.round(125 - dist), wind: [0, 2 + dist / 15] });
    S.stuck = [];
  }
  const [lo, hi] = S.level.wind;
  const strength = Math.round(rand(lo, hi) * 10) / 10;
  S.baseWind = random() < 0.5 ? -strength : strength;
}

function startDraw(how) {
  if (S.draw || S.flight || S.rest > 0 || S.left <= 0) return false;
  S.draw = how;
  S.held = 0;
  S.power = 0;
  sound.tone(110, 0.35, 'sawtooth', 0.05, 190);
  return true;
}

function cancelDraw() {
  S.draw = null;
  S.held = 0;
  S.power = 0;
}

/** Where an arrow let go right now would land (without the last tiny scatter). */
function predict(power) {
  const L = S.level;
  const sway = swayAt(L, S.held, S.clock);
  return {
    x: S.aim.x + sway.x + driftFor(L.dist, windAt(S.clock), power),
    y: S.aim.y + sway.y + dropFor(L.dist, power),
  };
}

function loose() {
  if (!S.draw) return false;
  if (S.power < MIN_POWER) { cancelDraw(); S.message = 'Draw further before you let go'; return false; }
  const to = predict(S.power);
  to.x += (random() - 0.5) * 4;
  to.y += (random() - 0.5) * 4;
  S.flight = { t: 0, time: (0.22 + S.level.dist * 0.006) / S.power, to, from: { x: CX + 40, y: H - 90 }, wind: windAt(S.clock) };
  cancelDraw();
  S.left--;
  sound.noise(0.12, 0.35, 2600);
  sound.tone(240, 0.12, 'triangle', 0.2, 90);
  return true;
}

function land() {
  const { to } = S.flight;
  const c = targetAt(S.level, S.clock);
  const dx = to.x - c.x;
  const dy = to.y - c.y;
  const hit = ringFor(dx, dy, S.level.radius);
  S.flight = null;
  S.total += hit.points;
  if (hit.x) S.xs++;
  S.stuck.push({ dx, dy, onTarget: hit.points > 0, x: to.x, y: to.y });
  S.last = { points: hit.points, x: hit.x };
  S.rest = 1;
  if (hit.points > 0) {
    sound.noise(0.1, 0.4, 700);
    if (hit.points >= 9) { sound.tone(784, 0.2, 'triangle', 0.18, 0, 0.08); sound.tone(1175, 0.25, 'triangle', 0.16, 0, 0.18); }
    burst(to.x, to.y, hit.points >= 9 ? '#ffe35c' : '#f3e2b3', hit.points >= 9 ? 22 : 8);
    floatText(hit.x ? 'Bullseye! 10' : '+' + hit.points, to.x, to.y - 24, '#fff');
    S.message = hit.x ? 'Right through the middle!' : hit.points >= 8 ? 'A fine shot: ' + hit.points : 'You scored ' + hit.points;
  } else {
    sound.tone(160, 0.2, 'sine', 0.2, 70);
    floatText('Miss', clamp(to.x, 40, W - 40), clamp(to.y - 20, 40, H - 40), '#fff');
    S.message = dx < -S.level.radius ? 'Missed to the left' : dx > S.level.radius ? 'Missed to the right' : dy > 0 ? 'Fell short: aim higher' : 'Flew over the top';
  }
}

const starsFor = (total, level) => level.goals.filter((g) => total >= g).length;

function finishRange() {
  const L = S.level;
  const stars = L.free ? 1 : starsFor(S.total, L);
  endLevel({
    stars, score: S.total,
    title: L.free ? 'Quiver empty' : stars ? (stars === 3 ? 'Superb shooting!' : 'Level clear!') : 'Not quite',
    reason: `${S.total} points from ${L.arrows} arrows, ${S.xs} dead centre` + (stars ? '' : `. You need ${L.goals[0]}.`),
  });
}

function updateGame(dt) {
  S.clock += dt;
  const vx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const vy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (vx || vy) {
    S.moved += dt;
    const speed = Math.min(220, 40 + S.moved * 240);    // starts slowly for fine aiming
    moveAim(S.aim.x + vx * speed * dt, S.aim.y + vy * speed * dt);
  } else S.moved = 0;
  if (S.draw) {
    if (S.draw === 'key' && !keys.fire) { loose(); return; }
    S.held += dt;
    S.power = Math.min(1, S.held / DRAW_TIME);
  }
  if (S.flight) {
    S.flight.t += dt;
    if (S.flight.t >= S.flight.time) land();
  } else if (S.rest > 0) {
    S.rest -= dt;
    if (S.rest <= 0) {
      if (S.left <= 0) finishRange();
      else newWind();
    }
  }
}

function moveAim(x, y) {
  S.aim.x = clamp(x, 40, W - 40);
  S.aim.y = clamp(y, 60, H - 150);
}

/* ---------- Controls ---------- */
function onKey() { return false; }

function onPress(action) {
  if (action === 'fire') startDraw('key');
  else moveAim(S.aim.x + (action === 'right' ? 3 : action === 'left' ? -3 : 0), S.aim.y + (action === 'down' ? 3 : action === 'up' ? -3 : 0));
}

/** A mouse points straight at a spot; a finger drags the sight, so it never hides it. */
let dragFrom = null;
function onPointer(type, x, y, pointerType, id) {
  if (type === 'down') {
    S.pointerId = id;
    dragFrom = { x, y };
    if (pointerType !== 'touch') moveAim(x, y);
    startDraw('pointer');
  } else if (type === 'move') {
    if (pointerType !== 'touch') moveAim(x, y);
    else if (dragFrom && id === S.pointerId) {
      moveAim(S.aim.x + x - dragFrom.x, S.aim.y + y - dragFrom.y);
      dragFrom = { x, y };
    }
  } else if (id === S.pointerId) {
    dragFrom = null;
    if (S.draw === 'pointer') { if (type === 'up') loose(); else cancelDraw(); }
  }
}

/** Called when the controls are let go by the game itself (pause, tab switch). */
function onRelease() {
  dragFrom = null;
  if (S) cancelDraw();
}

const hudValues = () => [['Score', S.total], ['Arrows', S.left], S.level.free ? ['Best', progress.extraBest] : ['Goal', S.level.goals[0]]];

/* ---------------------------------------------------------
   Drawing: a painted meadow, a straw target and a yew bow
   --------------------------------------------------------- */
const RING_COLORS = ['#f4f0e4', '#f4f0e4', '#3b3a44', '#3b3a44', '#3d86c6', '#3d86c6', '#d8483c', '#d8483c', '#f3c52f', '#f3c52f'];

/* The flowers are scattered once, the same way every time. */
const scatter = makeRandom(136);
const FLOWERS = Array.from({ length: 80 }, (_, i) => {
  const x = scatter() * W;
  const y = 380 + scatter() * (H - 390);
  return { x, y, r: 1.5 + (y - 380) / 110, color: ['#fff6b0', '#ffd0e0', '#ffffff'][i % 3] };
});

function drawMeadow(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, 340);
  sky.addColorStop(0, '#6fb7e8'); sky.addColorStop(1, '#d9f0f4');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  const drift = reduceMotion ? 0 : time * S.baseWind * 6;
  c.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 4; i++) {
    const x = (((i * 230 + drift) % 820) + 820) % 820 - 90;
    const y = 120 + (i % 2) * 55;
    circle(c, x, y, 24); c.fill(); circle(c, x + 28, y + 6, 18); c.fill(); circle(c, x - 28, y + 8, 16); c.fill();
  }
  c.fillStyle = '#8fc57a';
  c.beginPath(); c.moveTo(0, 330); c.quadraticCurveTo(160, 240, 340, 320); c.quadraticCurveTo(500, 250, 640, 310); c.lineTo(640, 420); c.lineTo(0, 420); c.fill();
  const grass = c.createLinearGradient(0, 340, 0, H);
  grass.addColorStop(0, '#77ad52'); grass.addColorStop(1, '#3f7a34');
  c.fillStyle = grass;
  c.fillRect(0, 360, W, H - 360);
  c.strokeStyle = 'rgba(255,255,255,.18)';
  c.lineWidth = 3;
  for (const side of [-1, 1]) {
    c.beginPath(); c.moveTo(CX + side * 60, 362); c.lineTo(CX + side * 260, H); c.stroke();
  }
  for (const f of FLOWERS) {
    c.fillStyle = f.color;
    circle(c, f.x, f.y, f.r); c.fill();
  }
}

function drawTarget(c) {
  const L = S.level;
  const p = targetAt(L, S.clock);
  const r = L.radius;
  c.strokeStyle = '#7a4b25';
  c.lineWidth = 8;
  c.lineCap = 'round';
  c.beginPath();
  if (L.swing) {   // hanging from a beam
    c.moveTo(p.x, p.y - r); c.lineTo(CX, 40);
  } else {
    c.moveTo(p.x, p.y); c.lineTo(p.x - r * 0.8, p.y + r + 46);
    c.moveTo(p.x, p.y); c.lineTo(p.x + r * 0.8, p.y + r + 46);
  }
  c.stroke();
  c.fillStyle = '#d9b36a';
  circle(c, p.x, p.y, r + 9); c.fill();
  for (let i = 0; i < 10; i++) {
    c.fillStyle = RING_COLORS[i];
    circle(c, p.x, p.y, r * (10 - i) / 10); c.fill();
    c.strokeStyle = i === 2 || i === 3 ? 'rgba(255,255,255,.45)' : 'rgba(0,0,0,.3)';
    c.lineWidth = 1;
    c.stroke();
  }
  for (const a of S.stuck) {
    drawStuck(c, a.onTarget ? p.x + a.dx : a.x, a.onTarget ? p.y + a.dy : a.y);
  }
}

function drawStuck(c, x, y) {
  c.strokeStyle = '#5b3a1e';
  c.lineWidth = 3;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + 9, y + 15); c.stroke();
  c.fillStyle = '#fff';
  c.beginPath(); c.moveTo(x + 7, y + 12); c.lineTo(x + 17, y + 15); c.lineTo(x + 11, y + 20); c.closePath(); c.fill();
  c.fillStyle = '#c8302a';
  c.beginPath(); c.moveTo(x + 7, y + 12); c.lineTo(x + 7, y + 23); c.lineTo(x + 11, y + 20); c.closePath(); c.fill();
  c.fillStyle = '#1d1a16';
  circle(c, x, y, 3); c.fill();
}

/** The wind board: an arrow, a number and a flag that all agree. */
function drawWind(c, time) {
  const w = windAt(S.clock);
  c.fillStyle = 'rgba(52,32,14,.82)';
  roundRect(c, 180, 12, 280, 58, 14); c.fill();
  c.fillStyle = '#ffeec4';
  c.textAlign = 'center';
  c.font = 'bold 13px ' + INFO.font;
  c.fillText('WIND  ·  ' + S.level.dist + ' m away', CX, 30);
  c.font = 'bold 24px ' + INFO.font;
  const size = Math.abs(w);
  const arrows = size < 0.15 ? 'calm' : (w < 0 ? '◀'.repeat(Math.min(4, Math.ceil(size / 1.5))) : '▶'.repeat(Math.min(4, Math.ceil(size / 1.5))));
  c.fillText(size < 0.15 ? 'calm' : w < 0 ? arrows + '  ' + size.toFixed(1) : size.toFixed(1) + '  ' + arrows, CX, 58);
  // Flag
  c.strokeStyle = '#6b4626';
  c.lineWidth = 6;
  c.beginPath(); c.moveTo(560, 370); c.lineTo(560, 215); c.stroke();
  const dir = w < 0 ? -1 : 1;
  const stretch = 14 + Math.min(1, size / 5) * 56;
  const hang = (1 - Math.min(1, size / 5)) * 44;
  const flap = reduceMotion ? 0 : Math.sin(time * (4 + size * 2)) * 4;
  c.fillStyle = '#e8572e';
  c.beginPath();
  c.moveTo(560, 216); c.lineTo(560 + dir * stretch, 230 + hang + flap); c.lineTo(560, 244);
  c.closePath(); c.fill();
}

function drawBow(c) {
  const pull = S.power * 46;
  const x = CX + 40 + (S.aim.x - CX) * 0.25;
  const y = H - 84;
  c.lineCap = 'round';
  c.strokeStyle = '#8b5128';
  c.lineWidth = 11;
  c.beginPath(); c.moveTo(x - 110, y + 36); c.quadraticCurveTo(x, y - 58, x + 110, y + 36); c.stroke();
  c.strokeStyle = '#f5ecd2';
  c.lineWidth = 2;
  c.beginPath(); c.moveTo(x - 110, y + 36); c.lineTo(x, y + 36 + pull); c.lineTo(x + 110, y + 36); c.stroke();
  if (!S.flight && S.rest <= 0) {
    c.strokeStyle = '#d9a864';
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(x, y + 36 + pull); c.lineTo(x, y - 46 + pull); c.stroke();
    c.fillStyle = '#44464e';
    c.beginPath(); c.moveTo(x - 7, y - 42 + pull); c.lineTo(x, y - 62 + pull); c.lineTo(x + 7, y - 42 + pull); c.closePath(); c.fill();
    c.fillStyle = '#c8302a';
    c.fillRect(x - 8, y + 16 + pull, 6, 18);
    c.fillRect(x + 2, y + 16 + pull, 6, 18);
  }
}

function drawSight(c) {
  const sway = S.draw ? swayAt(S.level, S.held, S.clock) : { x: 0, y: 0 };
  const x = S.aim.x + sway.x;
  const y = S.aim.y + sway.y;
  c.lineWidth = 4;
  for (const [color, width] of [['rgba(255,255,255,.9)', 4], ['#1d2b18', 2]]) {
    c.strokeStyle = color;
    c.lineWidth = width;
    circle(c, x, y, 13); c.stroke();
    c.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + dx * 8, y + dy * 8); c.lineTo(x + dx * 22, y + dy * 22); }
    c.stroke();
  }
  if (S.draw) {       // the ring round the sight fills as you draw, and turns red when your arm tires
    c.strokeStyle = S.held > TIRED_AFTER ? '#d8332a' : S.power >= 1 ? '#ffd21f' : '#ffffff';
    c.lineWidth = 5;
    c.beginPath(); c.arc(x, y, 27, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * S.power); c.stroke();
  }
  if (S.level.guide && !S.flight && S.rest <= 0) {     // beginners see where the arrow will land
    const p = predict(S.draw ? Math.max(S.power, MIN_POWER) : 1);
    c.strokeStyle = 'rgba(255,255,255,.95)';
    c.setLineDash([4, 5]);
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(x, y); c.lineTo(p.x, p.y); c.stroke();
    c.setLineDash([]);
    circle(c, p.x, p.y, 7); c.stroke();
  }
}

function drawGame(c, time) {
  drawMeadow(c, time);
  drawTarget(c);
  drawWind(c, time);
  drawBow(c);
  if (S.flight) {
    const f = S.flight;
    const k = clamp(f.t / f.time, 0, 1);
    const at = (u) => ({
      x: lerp(f.from.x, f.to.x, u) - driftFor(S.level.dist, f.wind, 1) * 0.5 * u * (1 - u),
      y: lerp(f.from.y, f.to.y, u) - 70 * u * (1 - u),
    });
    const head = at(k);
    const tail = at(Math.max(0, k - 0.12));
    c.strokeStyle = '#5b3a1e';
    c.lineWidth = 6 - 3.5 * k;
    c.beginPath(); c.moveTo(tail.x, tail.y); c.lineTo(head.x, head.y); c.stroke();
    c.fillStyle = '#c8302a';
    circle(c, tail.x, tail.y, 6 - 3.5 * k); c.fill();
  }
  drawSight(c);
  c.fillStyle = 'rgba(52,32,14,.82)';
  roundRect(c, 90, H - 36, 460, 30, 15); c.fill();
  c.fillStyle = '#ffeec4';
  c.textAlign = 'center';
  c.font = 'bold 16px ' + INFO.font;
  c.fillText(S.message, CX, H - 15, 440);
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
  onRelease();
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
canvas.addEventListener('pointercancel', (e) => sendPointer('cancel', e));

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
