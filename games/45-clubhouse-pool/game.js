/* =========================================================
   45 · CLUBHOUSE POOL: game.js
   Table billiards: trick practice, matches against the club
   regulars and a 2-player mode.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → ball physics → rules
             → the computer player → controls → drawing → shared shell
   ========================================================= */
'use strict';

// The table is 800 × 400 with a wooden rail around it. Tall screens see it turned upright.
const TW = 800;
const TH = 400;
const RAIL = 40;
let W = TW + 2 * RAIL;
let H = TH + 2 * RAIL;
let upright = false;
const INFO = { id: 'clubhouse-pool', font: 'Georgia, "Times New Roman", serif' };

/* ---------------------------------------------------------
   Levels
   Practice (balls): [number, x, y] · limit: shots allowed · par: shots for the second star
   Matches (rival): rack 7 or 15 · err: how shaky the rival's hand is (radians)
   guide: length of the object ball's aim line
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Pot', text: 'Aim, choose your power and shoot. Sink all three balls.', limit: 8, par: 5, guide: 1.6, balls: [[1, 700, 100], [2, 400, 70], [3, 700, 300]] },
  { name: 'Side Pockets', text: 'The middle pockets are narrow. Try a gentle touch.', limit: 9, par: 6, guide: 1.4, balls: [[1, 400, 130], [2, 400, 270], [3, 560, 90], [4, 560, 310]] },
  { name: 'Follow and Draw', text: 'Change the spin: Follow rolls on after the hit, Draw pulls back.', limit: 10, par: 7, guide: 1.2, balls: [[1, 600, 200], [2, 680, 200], [3, 760, 200], [4, 120, 90], [5, 120, 310]] },
  { name: 'Tidy Up', text: 'Seven balls, spread all over. Plan where the white will stop.', limit: 14, par: 10, guide: 1, balls: [[1, 90, 60], [2, 300, 340], [3, 420, 180], [4, 520, 40], [5, 650, 230], [6, 750, 370], [7, 740, 50]] },
  { name: 'Uncle Bo', text: 'A match! Pot your group, then the black 8. Uncle Bo misses a lot.', rival: 'Uncle Bo', rack: 7, err: 0.09, guide: 1.2 },
  { name: 'Auntie Mina', text: 'She takes her time, and she is a little steadier.', rival: 'Auntie Mina', rack: 7, err: 0.055, guide: 1 },
  { name: 'Full Rack', text: 'All fifteen balls. Solids or stripes: your first pot after the break decides.', rival: 'Robin', rack: 15, err: 0.04, guide: 1 },
  { name: 'The Barber', text: 'Sharp with scissors and sharper with a cue.', rival: 'The Barber', rack: 15, err: 0.025, guide: 0.8 },
  { name: 'Night Shift', text: 'The night guard has had a lot of quiet hours to practise.', rival: 'Night Guard', rack: 15, err: 0.014, guide: 0.6 },
  { name: 'Club Champion', text: 'The best cue in the house. Give nothing away.', rival: 'Madame Vale', rack: 15, err: 0.006, guide: 0.5 },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', two: true, rack: 15, err: 0, guide: 1 } };
const starRules = (l) => (l.rival
  ? ['Win the match', 'Win with at most one foul', `Win while ${l.rival} still has ${l.rack > 7 ? 2 : 1} or more balls`]
  : [`Pot every ball in ${l.limit} shots`, `Use ${l.par} shots or fewer`, 'Never pot the white ball']);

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
   Ball physics. A pure function of the balls, so the computer
   player can try a shot "in its head" before playing it.
   --------------------------------------------------------- */
const R = 10;
const MAX_SPEED = 1400;
const SUBSTEPS = 4;
const POCKETS = [[0, 0], [TW / 2, -4], [TW, 0], [0, TH], [TW / 2, TH + 4], [TW, TH]];
const MOUTH = 18;                    // half width of a middle pocket
const moving = (balls) => balls.some((b) => !b.out && (b.vx || b.vy));

/** Moves every ball by dt. ev collects what happened: first ball hit, balls potted, knocks. */
function stepBalls(balls, dt, ev) {
  const h = dt / SUBSTEPS;
  for (let n = 0; n < SUBSTEPS; n++) {
    for (const b of balls) {
      if (b.out || (!b.vx && !b.vy)) continue;
      b.x += b.vx * h;
      b.y += b.vy * h;
      // Rolling friction: a steady part plus a part that grows with speed
      const v = Math.hypot(b.vx, b.vy);
      const next = v - (55 + 0.55 * v) * h;
      const k = next > 3 ? next / v : 0;
      b.vx *= k;
      b.vy *= k;
      cushion(b, ev);
    }
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.out) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.out) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (dx >= 2 * R || dx <= -2 * R || dy >= 2 * R || dy <= -2 * R) continue;
        const d = Math.hypot(dx, dy);
        if (d >= 2 * R || d === 0) continue;
        collide(a, b, dx / d, dy / d, 2 * R - d, ev);
      }
    }
  }
}

/** Two balls of equal weight swap their speed along the line between their centres. */
function collide(a, b, nx, ny, overlap, ev) {
  a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
  b.x += nx * overlap / 2; b.y += ny * overlap / 2;
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (rel <= 0) return;
  const before = { x: a.vx, y: a.vy };
  const j = rel * (1 + 0.95) / 2;
  a.vx -= j * nx; a.vy -= j * ny;
  b.vx += j * nx; b.vy += j * ny;
  ev.knocks.push(rel);
  if (a.n === 0 && ev.first === null) {          // the white ball is always balls[0]
    ev.first = b.n;
    a.vx += before.x * 0.4 * a.spin;             // follow rolls on, draw comes back
    a.vy += before.y * 0.4 * a.spin;
  }
}

function cushion(b, ev) {
  // Middle pockets: a gap in the long cushions
  if (Math.abs(b.x - TW / 2) < MOUTH && (b.y < R || b.y > TH - R)) {
    if (b.y < 5 || b.y > TH - 5) pot(b, ev);
    return;
  }
  // Corner pockets
  const cx = b.x < TW / 2 ? 0 : TW;
  const cy = b.y < TH / 2 ? 0 : TH;
  const d = Math.hypot(b.x - cx, b.y - cy);
  if (d < 22) { pot(b, ev); return; }
  const edge = d < 30 ? 0 : R;                   // no cushion right at the mouth
  if (b.x < edge) { b.x = edge; b.vx = Math.abs(b.vx) * 0.8; b.vy *= 0.95; ev.rails++; }
  if (b.x > TW - edge) { b.x = TW - edge; b.vx = -Math.abs(b.vx) * 0.8; b.vy *= 0.95; ev.rails++; }
  if (b.y < edge) { b.y = edge; b.vy = Math.abs(b.vy) * 0.8; b.vx *= 0.95; ev.rails++; }
  if (b.y > TH - edge) { b.y = TH - edge; b.vy = -Math.abs(b.vy) * 0.8; b.vx *= 0.95; ev.rails++; }
}

function pot(b, ev) {
  b.out = true;
  b.vx = b.vy = 0;
  ev.potted.push(b.n);
}

const newEvents = () => ({ first: null, potted: [], knocks: [], rails: 0 });
const ball = (n, x, y) => ({ n, x, y, vx: 0, vy: 0, out: false, spin: 0 });

function strike(cue, angle, power, spin) {
  cue.vx = Math.cos(angle) * power * MAX_SPEED;
  cue.vy = Math.sin(angle) * power * MAX_SPEED;
  cue.spin = spin;
}

/* ---------------------------------------------------------
   Rules: practice tables, and 8-ball for the matches
   --------------------------------------------------------- */
let S = null;
const groupOf = (n) => (n === 0 ? 'cue' : n === 8 ? 'eight' : n < 8 ? 'solid' : 'stripe');

/** The racks: a triangle with the black 8 in the middle. */
function rack(size) {
  const rows = size > 7 ? [[1], [9, 2], [10, 8, 3], [11, 4, 12, 5], [6, 13, 7, 14, 15]] : [[1, 9], [10, 8, 2], [3, 11]];
  const out = [];
  rows.forEach((row, i) => row.forEach((n, j) => out.push(ball(n, 580 + i * 17.5, TH / 2 + (j - (row.length - 1) / 2) * 20.2))));
  return out;
}

function setupLevel(level) {
  const match = !!(level.rival || level.two);
  const balls = [ball(0, 200, TH / 2), ...(match ? rack(level.rack) : level.balls.map(([n, x, y]) => ball(n, x, y)))];
  S = {
    level, match, balls, phase: 'aim', turn: 0, groups: [null, null], shots: 0, fouls: [0, 0], scratches: 0, potted: 0,
    angle: 0, power: 0.55, spin: 0, ev: newEvents(), drag: null, think: 1, plan: null, hold: 0, sunk: [],
    msg: match ? 'Your break!' : 'Pot them all', msgTime: 2.5,
  };
  if (level.two) S.msg = 'Player 1 breaks';
  S.angle = match ? 0 : Math.atan2(balls[1].y - balls[0].y, balls[1].x - balls[0].x);
}

const isBot = () => S.turn === 1 && !!S.level.rival;
const nameOf = (side) => (S.level.two ? 'Player ' + (side + 1) : side === 0 ? 'You' : S.level.rival);
const left = (group, balls = S.balls) => balls.filter((b) => !b.out && groupOf(b.n) === group).length;
function say(text) { S.msg = text; S.msgTime = 2.2; }

/** May this ball be hit first by the player whose turn it is? */
function legalTarget(n) {
  if (!S.match) return n !== 0;
  const g = S.groups[S.turn];
  if (!g) return n !== 0 && n !== 8;
  return left(g) ? groupOf(n) === g : n === 8;
}

/** Is there room for the white ball here? */
const freeSpot = (x, y) => x >= R && x <= TW - R && y >= R && y <= TH - R
  && POCKETS.every(([px, py]) => Math.hypot(x - px, y - py) > 30)
  && S.balls.every((b) => b.n === 0 || b.out || Math.hypot(b.x - x, b.y - y) > 2 * R + 0.5);

function placeCue(x, y) {
  const cue = S.balls[0];
  if (!freeSpot(x, y)) return false;
  Object.assign(cue, { x, y, vx: 0, vy: 0, out: false });
  return true;
}

function confirmPlace() {
  if (S.phase !== 'place' || S.balls[0].out) return;
  S.phase = 'aim';
  sound.click();
}

/** The white ball goes back on the table for the next player to move. */
function ballInHand() {
  const cue = S.balls[0];
  if (cue.out) {
    for (let i = 0; i < 400 && cue.out; i++) placeCue(200 + (i % 20) * 13, TH / 2 + (Math.floor(i / 20) % 2 ? 1 : -1) * Math.ceil(Math.floor(i / 20) / 2) * 21);
  }
  S.phase = 'place';
}

function shoot() {
  if (S.phase === 'place') confirmPlace();
  else if (S.phase === 'aim') {
    S.phase = 'rolling';
    S.shots++;
    S.ev = newEvents();
    S.sunk = [];
    strike(S.balls[0], S.angle, S.power, S.spin);
    S.drag = null;
    sound.noise(0.05, 0.1 + S.power * 0.4, 2500);
  }
}

/** All balls have stopped: decide what the shot was worth. */
function endShot() {
  const ev = S.ev;
  const scratch = ev.potted.includes(0);
  const objects = ev.potted.filter((n) => n !== 0);
  if (scratch) S.scratches++;
  S.phase = 'aim';
  S.think = 0.9;
  S.plan = null;
  if (!S.match) endPractice(objects, scratch);
  else endMatchShot(objects, scratch, ev.first);
}

function endPractice(objects, scratch) {
  const level = S.level;
  S.potted += objects.length;
  if (S.balls.every((b) => b.n === 0 || b.out)) {
    const score = S.potted * 100 + (level.limit - S.shots) * 150 - S.scratches * 50;
    const stars = 1 + (S.shots <= level.par ? 1 : 0) + (S.scratches === 0 ? 1 : 0);
    finishGame(stars, score, 'Table cleared!', `${S.shots} shots used`);
  } else if (S.shots >= level.limit) {
    finishGame(0, S.potted * 100, 'Out of shots', 'Try another plan');
  } else if (scratch) {
    say('White potted: place it again');
    ballInHand();
  }
}

function endMatchShot(objects, scratch, first) {
  const side = S.turn;
  const mine = S.groups[side];
  const breakShot = S.shots === 1;
  // Was the first ball hit one this player was allowed to hit?
  const onBlack = mine && left(mine) + objects.filter((n) => groupOf(n) === mine).length === 0;
  const legal = first !== null && (mine ? (onBlack ? first === 8 : groupOf(first) === mine) : first !== 8);
  const foul = scratch || !legal;
  if (foul) S.fouls[side]++;

  if (objects.includes(8)) {
    if (breakShot) { respot(8); objects = objects.filter((n) => n !== 8); }
    else {
      const won = onBlack && !foul;
      return finishMatch(won ? side : 1 - side, won ? 'The black is in!' : 'The black went in too soon');
    }
  }
  if (!mine && !foul && !breakShot && objects.length) {
    S.groups[side] = groupOf(objects[0]);
    S.groups[1 - side] = S.groups[side] === 'solid' ? 'stripe' : 'solid';
    say(`${nameOf(side)}: ${S.groups[side]}s`);
  }
  const again = !foul && objects.some((n) => !S.groups[side] || groupOf(n) === S.groups[side]);
  if (!again) {
    S.turn = 1 - side;
    if (foul) { say(`Foul! ${nameOf(S.turn)}: ball in hand`); sound.tone(180, 0.3, 'sawtooth', 0.12, 90); ballInHand(); }
    else say(S.level.two ? nameOf(S.turn) + ' to play' : S.turn ? `${S.level.rival} to play` : 'Your turn');
  }
}

function respot(n) {
  const b = S.balls.find((k) => k.n === n);
  let x = 600;
  while (S.balls.some((k) => !k.out && k !== b && Math.hypot(k.x - x, k.y - TH / 2) < 2 * R)) x += x >= 600 && x < TW - 2 * R ? 2 : -150;
  Object.assign(b, { x, y: TH / 2, out: false });
}

function finishMatch(winner, reason) {
  S.phase = 'over';
  if (S.level.two) { finishGame(1, 0, `Player ${winner + 1} wins!`, reason); return; }
  const rivalGroup = S.groups[1];
  const rivalLeft = rivalGroup ? left(rivalGroup) : (S.level.rack - 1) / 2;
  const mineLeft = S.groups[0] ? left(S.groups[0]) : (S.level.rack - 1) / 2;
  if (winner !== 0) { finishGame(0, ((S.level.rack - 1) / 2 - mineLeft) * 100, `${S.level.rival} wins`, reason); return; }
  const stars = 1 + (S.fouls[0] <= 1 ? 1 : 0) + (rivalLeft >= (S.level.rack > 7 ? 2 : 1) ? 1 : 0);
  finishGame(stars, 500 + ((S.level.rack - 1) / 2) * 100 + rivalLeft * 100 - S.fouls[0] * 50, 'You win!', reason);
}

function finishGame(stars, score, title, reason) {
  S.phase = 'over';
  endLevel({ stars, score, title, reason });
}

function updateGame(dt) {
  S.msgTime = Math.max(0, S.msgTime - dt);
  if (S.phase === 'rolling') {
    stepBalls(S.balls, dt, S.ev);
    knockSounds();
    if (!moving(S.balls)) endShot();
    return;
  }
  if (S.phase === 'over') return;
  if (isBot()) { botTurn(dt); return; }
  const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const push = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  if (S.phase === 'place') {
    // Arrow keys move the white ball as they look on screen
    const sx = turn;
    const sy = -push;
    if (sx || sy) placeCue(S.balls[0].x + (upright ? -sy : sx) * 140 * dt, S.balls[0].y + (upright ? sx : sy) * 140 * dt);
    return;
  }
  S.hold = turn ? S.hold + dt : 0;
  if (turn) S.angle += turn * Math.min(1.8, 0.08 + S.hold * S.hold * 0.9) * dt;     // slow at first: fine aim
  S.power = clamp(S.power + push * 0.55 * dt, 0.05, 1);
}

let heard = 0;
function knockSounds() {
  const ev = S.ev;
  while (ev.knocks.length) {
    const v = ev.knocks.pop();
    if (S.balls[0].n === 0 && heard++ % 2 === 0) sound.tone(900 + Math.min(600, v), 0.04, 'triangle', clamp(v / 2500, 0.03, 0.25));
  }
  while (S.sunk.length < ev.potted.length) {
    const n = ev.potted[S.sunk.length];
    S.sunk.push(n);
    sound.tone(170, 0.18, 'sine', 0.3, 70);
    const b = S.balls.find((k) => k.n === n);
    burst(...toScreen(b.x, b.y), BALL_COLORS[n], 10, 90, 4);
  }
}

/* ---------------------------------------------------------
   The computer player: finds "ghost ball" shots, plays each
   one in its head, and keeps the best. Then its hand shakes.
   --------------------------------------------------------- */
/** Is the way from a to b free for a ball? */
function clearPath(ax, ay, bx, by, skip) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy || 1;
  return S.balls.every((b) => {
    if (b.out || skip.includes(b.n)) return true;
    const t = clamp(((b.x - ax) * dx + (b.y - ay) * dy) / len, 0, 1);
    return Math.hypot(b.x - ax - dx * t, b.y - ay - dy * t) >= 2 * R - 0.5;
  });
}

/** Every "hit this ball into that pocket" idea, easiest first. */
function ideas() {
  const cue = S.balls[0];
  const list = [];
  for (const b of S.balls) {
    if (b.out || b.n === 0 || !legalTarget(b.n)) continue;
    for (const [px, py] of POCKETS) {
      const tx = clamp(px, 6, TW - 6);
      const ty = clamp(py, 3, TH - 3);
      const d2 = Math.hypot(tx - b.x, ty - b.y);
      const gx = b.x - ((tx - b.x) / d2) * 2 * R;
      const gy = b.y - ((ty - b.y) / d2) * 2 * R;
      const d1 = Math.hypot(gx - cue.x, gy - cue.y);
      const cut = ((gx - cue.x) * (tx - b.x) + (gy - cue.y) * (ty - b.y)) / (d1 * d2 || 1);
      if (cut < 0.2 || !clearPath(cue.x, cue.y, gx, gy, [0, b.n]) || !clearPath(b.x, b.y, tx, ty, [0, b.n])) continue;
      list.push({ angle: Math.atan2(gy - cue.y, gx - cue.x), target: b.n, rate: cut * 2 - (d1 + d2) / 700 });
    }
  }
  return list.sort((a, b) => b.rate - a.rate);
}

/** Plays a shot on copies of the balls and says how good the result is. */
function tryShot(angle, power, spin) {
  const balls = S.balls.map((b) => ({ ...b }));
  const ev = newEvents();
  strike(balls[0], angle, power, spin);
  for (let i = 0; i < 1500 && moving(balls); i++) stepBalls(balls, STEP, ev);
  const g = S.match ? S.groups[S.turn] : null;
  const onBlack = g && !left(g);
  let value = 0;
  if (ev.first === null || !legalTarget(ev.first)) value -= 60;
  if (ev.potted.includes(0)) value -= 80;
  for (const n of ev.potted) {
    if (n === 0) continue;
    if (!S.match) value += 50;
    else if (n === 8) value += onBlack && value >= 0 ? 500 : -500;
    else value += !g || groupOf(n) === g ? 50 : -15;
  }
  if (onBlack && ev.potted.includes(8) && ev.potted.includes(0)) value -= 900;
  return { angle, power, spin, value };
}

function planShot() {
  const cue = S.balls[0];
  if (S.match && S.shots === 0) return { angle: Math.atan2(TH / 2 - cue.y, 580 - cue.x), power: 0.95, spin: 0, value: 0 };
  let best = null;
  const keep = (shot) => { if (!best || shot.value > best.value) best = shot; };
  for (const idea of ideas().slice(0, 7)) {
    for (const power of [0.35, 0.55, 0.8]) {
      const shot = tryShot(idea.angle, power, 0);
      keep({ ...shot, value: shot.value + idea.rate });
    }
    if (best && best.value > 45) return best;
  }
  if (best && best.value > 0) return best;
  // No clean pot: look all around, for banks, combinations or at least a legal hit
  for (let i = 0; i < 72; i++) {
    for (const power of [0.45, 0.8]) keep(tryShot((i / 72) * Math.PI * 2 + 0.01, power, i % 3 === 0 ? -1 : 0));
    if (best.value > 45) break;
  }
  return best;
}

/** Ball in hand: put the white straight behind an easy shot. */
function botPlace() {
  const cue = S.balls[0];
  let best = { rate: -Infinity, x: cue.x, y: cue.y };
  for (let x = 40; x < TW; x += 90) {
    for (let y = 40; y < TH; y += 64) {
      if (!placeCue(x, y)) continue;
      const top = ideas()[0];
      const rate = top ? top.rate : -10;
      if (rate > best.rate) best = { rate, x, y };
    }
  }
  placeCue(best.x, best.y);
  S.phase = 'aim';
}

function botTurn(dt) {
  S.think -= dt;
  if (S.think > 0) return;
  if (S.phase === 'place') { botPlace(); S.think = 0.4; return; }
  if (!S.plan) {
    S.plan = planShot();
    const shake = Math.sqrt(-2 * Math.log(1 - random() * 0.999)) * Math.cos(random() * Math.PI * 2);   // bell curve
    S.angle = S.plan.angle + (S.shots === 0 ? 0 : shake * S.level.err);
    S.power = S.plan.power;
    S.spin = S.plan.spin;
    S.think = 0.8;                 // a moment to show where it aims
    return;
  }
  shoot();
  S.spin = 0;
}

/* ---------- Controls ---------- */
const toScreen = (x, y) => (upright ? [RAIL + y, RAIL + TW - x] : [RAIL + x, RAIL + y]);
const toTable = (sx, sy) => (upright ? [TW - (sy - RAIL), sx - RAIL] : [sx - RAIL, sy - RAIL]);
const SPINS = { '-1': 'Draw', 0: 'Stop', 1: 'Follow' };
const human = () => !isBot() && S.phase !== 'rolling' && S.phase !== 'over';

function cycleSpin() {
  if (!human()) return;
  S.spin = S.spin === 0 ? 1 : S.spin === 1 ? -1 : 0;
  say('Spin: ' + SPINS[S.spin]);
  sound.click();
}

function onKey(key) {
  if (key === 'q' || key === 'Shift') { cycleSpin(); return true; }
  return false;
}
function onPress(action) {
  if (action === 'fire' && human()) shoot();
  if (action === 'spin') cycleSpin();
}

/** The spin badge sits on the rail, in the corner of the screen. */
const spinButton = () => (upright ? [W / 2, H - RAIL / 2 + 1] : [W * 0.73, H - RAIL / 2 + 1]);

function onPointer(type, sx, sy, kind, button) {
  if (!human()) return;
  const [bx, by] = spinButton();
  if (type === 'down' && Math.abs(sx - bx) < 60 && Math.abs(sy - by) < 22) { cycleSpin(); return; }
  const [x, y] = toTable(sx, sy);
  const cue = S.balls[0];
  if (S.phase === 'place') {
    if (type === 'down') S.drag = { place: true };
    if (kind !== 'touch' || S.drag) placeCue(clamp(x, R, TW - R), clamp(y, R, TH - R));
    if (type === 'up' && S.drag && S.drag.place) { S.drag = null; confirmPlace(); }
    return;
  }
  const aimAt = () => { S.angle = Math.atan2(y - cue.y, x - cue.x); };
  if (type === 'down') {
    if (button === 2) { cycleSpin(); return; }
    const onCue = Math.hypot(x - cue.x, y - cue.y) < 36;
    S.drag = { x, y, sling: onCue, pull: false };
    if (!onCue) aimAt();
  } else if (type === 'move') {
    if (!S.drag) { if (kind === 'mouse') aimAt(); return; }
    if (S.drag.sling) {
      // Pull back from the white ball like a catapult
      const d = Math.hypot(x - cue.x, y - cue.y);
      S.drag.pull = d > 30;
      if (S.drag.pull) { S.angle = Math.atan2(cue.y - y, cue.x - x); S.power = clamp((d - 25) / 180, 0.05, 1); }
    } else if (kind === 'mouse') {
      // A mouse keeps the aim and pulls the cue back
      const back = (S.drag.x - x) * Math.cos(S.angle) + (S.drag.y - y) * Math.sin(S.angle);
      if (back > 10) S.drag.pull = true;
      if (S.drag.pull) S.power = clamp(back / 200, 0.05, 1);
    } else aimAt();
  } else if (type === 'up') {
    const go = S.drag && S.drag.pull;
    S.drag = null;
    if (go) shoot();
  }
}

function hudValues() {
  const power = Math.round(S.power * 100) + '%';
  if (!S.match) return [['Balls', S.balls.filter((b) => !b.out && b.n).length], ['Shots', `${S.shots}/${S.level.limit}`], ['Spin', SPINS[S.spin]], ['Power', power]];
  const mine = (side) => (S.groups[side] ? left(S.groups[side]) : (S.level.rack - 1) / 2);
  return [['Turn', S.level.two ? 'P' + (S.turn + 1) : S.turn ? 'Rival' : 'You'], [S.level.two ? 'P1 · P2' : 'You · Rival', mine(0) + ' · ' + mine(1)], ['Spin', SPINS[S.spin]], ['Power', power]];
}

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const BALL_COLORS = ['#fbf6e8', '#f2b705', '#1d5fd1', '#d93a2b', '#6b3fa0', '#ee7420', '#1c8a4b', '#8c2332', '#1b1b1f'];
for (let n = 9; n <= 15; n++) BALL_COLORS[n] = BALL_COLORS[n - 8];

function drawBall(c, b) {
  const [x, y] = toScreen(b.x, b.y);
  c.fillStyle = 'rgba(0,0,0,.3)'; circle(c, x + 2.5, y + 3.5, R); c.fill();
  c.fillStyle = b.n > 8 ? '#fbf6e8' : BALL_COLORS[b.n]; circle(c, x, y, R); c.fill();
  if (b.n > 8) {                  // stripes: a coloured band across a white ball
    c.save(); circle(c, x, y, R); c.clip();
    c.fillStyle = BALL_COLORS[b.n]; c.fillRect(x - R, y - 6, 2 * R, 12);
    c.restore();
  }
  if (b.n) {
    c.fillStyle = '#fff'; circle(c, x, y, 5.4); c.fill();
    c.fillStyle = '#15120f'; c.font = 'bold 8px ' + INFO.font; c.textAlign = 'center'; c.fillText(b.n, x, y + 3);
  }
  c.fillStyle = 'rgba(255,255,255,.55)'; circle(c, x - 3.5, y - 4, 2.4); c.fill();
}

/** Where does the white ball first touch something? */
function castAim() {
  const cue = S.balls[0];
  const dx = Math.cos(S.angle);
  const dy = Math.sin(S.angle);
  let t = 2000;
  let hit = null;
  for (const b of S.balls) {
    if (b.out || b.n === 0) continue;
    const along = (b.x - cue.x) * dx + (b.y - cue.y) * dy;
    const off2 = (b.x - cue.x) ** 2 + (b.y - cue.y) ** 2 - along * along;
    if (along <= 0 || off2 >= 4 * R * R) continue;
    const at = along - Math.sqrt(4 * R * R - off2);
    if (at < t) { t = at; hit = b; }
  }
  const wall = Math.min(dx > 0 ? (TW - R - cue.x) / dx : dx < 0 ? (R - cue.x) / dx : 2000, dy > 0 ? (TH - R - cue.y) / dy : dy < 0 ? (R - cue.y) / dy : 2000);
  if (wall < t) { t = wall; hit = null; }
  return { x: cue.x + dx * t, y: cue.y + dy * t, hit, dx, dy };
}

function line(c, x1, y1, x2, y2, color, width) {
  const a = toScreen(x1, y1);
  const b = toScreen(x2, y2);
  c.strokeStyle = color; c.lineWidth = width;
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
}

function drawAim(c) {
  const cue = S.balls[0];
  const a = castAim();
  c.setLineDash([6, 6]);
  line(c, cue.x + a.dx * 16, cue.y + a.dy * 16, a.x, a.y, 'rgba(255,255,255,.8)', 1.5);
  c.setLineDash([]);
  c.strokeStyle = a.hit && !legalTarget(a.hit.n) ? '#ff6b5e' : '#fff';
  c.lineWidth = 1.5;
  circle(c, ...toScreen(a.x, a.y), R); c.stroke();
  if (a.hit) {
    const nx = (a.hit.x - a.x) / (2 * R);
    const ny = (a.hit.y - a.y) / (2 * R);
    const full = a.dx * nx + a.dy * ny;
    const len = 30 + 55 * S.level.guide * full;
    line(c, a.hit.x, a.hit.y, a.hit.x + nx * len, a.hit.y + ny * len, '#ffe9a8', 2.5);
    // The white ball leaves roughly at a right angle, changed by the spin
    const ox = a.dx - nx * full + a.dx * 0.4 * S.spin;
    const oy = a.dy - ny * full + a.dy * 0.4 * S.spin;
    line(c, a.x, a.y, a.x + ox * 45, a.y + oy * 45, 'rgba(255,255,255,.55)', 2);
  }
  // The cue stick, pulled back with the power
  const back = 16 + S.power * 55;
  const at = (d) => [cue.x - a.dx * d, cue.y - a.dy * d];
  line(c, ...at(back), ...at(back + 230), '#c99a5b', 5);
  line(c, ...at(back + 150), ...at(back + 230), '#4a2413', 7);
  line(c, ...at(back), ...at(back + 7), '#5fb4d9', 5);
}

function drawGame(c, time) {
  c.fillStyle = '#4a2a17';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,220,170,.09)'; c.lineWidth = 2;
  for (let i = 6; i < H; i += 11) { c.beginPath(); c.moveTo(0, i); c.lineTo(W, i + 4); c.stroke(); }   // wood grain
  const fw = W - 2 * RAIL;
  const fh = H - 2 * RAIL;
  c.fillStyle = '#0d5a52'; c.fillRect(RAIL - 12, RAIL - 12, fw + 24, fh + 24);   // cushions
  const felt = c.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, TW * 0.62);
  felt.addColorStop(0, '#1b8f7e'); felt.addColorStop(1, '#126b60');
  c.fillStyle = felt; c.fillRect(RAIL, RAIL, fw, fh);
  line(c, 200, 0, 200, TH, 'rgba(255,255,255,.16)', 1.5);
  for (const [px, py] of POCKETS) {
    const [x, y] = toScreen(px === TW / 2 ? px : px ? px + 3 : -3, py === 0 ? -3 : py === TH ? TH + 3 : py < 0 ? -9 : TH + 9);
    c.fillStyle = '#d4a64a'; circle(c, x, y, 21); c.fill();
    c.fillStyle = '#0a0806'; circle(c, x, y, 18); c.fill();
  }
  c.fillStyle = '#f0d9a6';                                      // diamonds on the rail
  for (let i = 1; i < 8; i++) if (i !== 4) for (const y of [-26, TH + 26]) { circle(c, ...toScreen(i * 100, y), 2.5); c.fill(); }
  for (let i = 1; i < 4; i++) for (const x of [-26, TW + 26]) { circle(c, ...toScreen(x, i * 100), 2.5); c.fill(); }

  for (const b of S.balls) if (!b.out) drawBall(c, b);
  const mine = human();
  if (S.phase === 'aim' && (mine || (isBot() && S.plan))) drawAim(c);
  if (S.phase === 'place' && mine) {
    c.strokeStyle = '#ffe9a8'; c.lineWidth = 2; c.setLineDash([4, 4]);
    circle(c, ...toScreen(S.balls[0].x, S.balls[0].y), R + 6 + (reduceMotion ? 0 : Math.sin(time * 5) * 2)); c.stroke();
    c.setLineDash([]);
  }

  // Power bar and spin badge on the bottom rail
  const pw = upright ? 130 : 220;
  const px = upright ? 30 : W * 0.27 - pw / 2;
  c.fillStyle = 'rgba(0,0,0,.4)'; roundRect(c, px, H - 27, pw, 11, 5); c.fill();
  c.fillStyle = S.power > 0.75 ? '#ff6b5e' : '#ffd166'; roundRect(c, px, H - 27, Math.max(10, pw * S.power), 11, 5); c.fill();
  const [bx, by] = spinButton();
  c.fillStyle = '#f0d9a6'; roundRect(c, bx - 52, by - 13, 104, 26, 13); c.fill();
  c.fillStyle = '#3a1d0c'; c.font = 'bold 14px ' + INFO.font; c.textAlign = 'center'; c.fillText('Spin: ' + SPINS[S.spin], bx, by + 5);

  const note = S.phase === 'place' && mine && !S.msgTime ? 'Move the white, then tap or press Space' : S.msgTime ? S.msg : '';
  if (note) {
    c.font = 'bold 18px ' + INFO.font; c.textAlign = 'center';
    const w = c.measureText(note).width + 30;
    c.fillStyle = 'rgba(20,10,5,.75)'; roundRect(c, W / 2 - w / 2, 6, w, 28, 14); c.fill();
    c.fillStyle = '#ffe9a8'; c.fillText(note, W / 2, 26);
  }
}

/** Upright table on tall windows, wide table otherwise. */
function orient() {
  upright = window.innerHeight > window.innerWidth;
  W = (upright ? TH : TW) + 2 * RAIL;
  H = (upright ? TW : TH) + 2 * RAIL;
}

document.addEventListener('wheel', (e) => {
  if (game.state === 'playing' && human()) S.power = clamp(S.power - Math.sign(e.deltaY) * 0.05, 0.05, 1);
}, { passive: true });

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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.button);
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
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
  orient();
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
