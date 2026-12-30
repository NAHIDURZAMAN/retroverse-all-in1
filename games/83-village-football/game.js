/* =========================================================
   83 · VILLAGE FOOTBALL: game.js
   Top-down five-a-side on a village pitch: a ten-match cup
   against made-up teams, or two players on one screen.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 matches · 2 helpers and sound · 3 effects · 4 the pitch
             5 players, ball and rules · 6 drawing · 7 saving
             8 screens · 9 input · 10 canvas size, loop and start-up
   ========================================================= */
'use strict';

const W = 480;
const H = 640;
const INFO = { id: 'village-football', font: '"Trebuchet MS", "Segoe UI", Verdana, sans-serif' };

/* ---------------------------------------------------------
   1. Matches. All teams are made up.
   skill: 0 (gentle) to 1 (sharp): speed, thinking time, aim, tackling and keeper
   time: seconds of play   shirt: the rivals' colour
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Mango Grove', skill: 0.05, time: 60, shirt: '#f2a126', text: 'A friendly start. Move towards goal and press Space to shoot.' },
  { name: 'Paddy Field', skill: 0.14, time: 60, shirt: '#7cb518', text: 'Press Shift (or ⇪) to pass to a team-mate.' },
  { name: 'Banyan Boys', skill: 0.23, time: 60, shirt: '#8d5a3b', text: 'Without the ball, the shoot button lunges into a tackle.' },
  { name: 'Ferry Ghat', skill: 0.32, time: 75, shirt: '#1d8fbf', text: 'Hold the shoot button for a harder shot.' },
  { name: 'Clay Kiln', skill: 0.42, time: 75, shirt: '#c8553d', text: 'Hold left or right while shooting to pick your corner.' },
  { name: 'Jute Mill Stars', skill: 0.52, time: 75, shirt: '#b5942b', text: 'Their keeper is quick. Pull them one way, shoot the other.' },
  { name: 'Lantern Hill', skill: 0.62, time: 75, shirt: '#7b4fa6', text: 'They close you down fast. Pass early.' },
  { name: 'Kingfisher Club', skill: 0.72, time: 90, shirt: '#127c71', text: 'Sharp passing and sharper shooting.' },
  { name: 'Monsoon Strikers', skill: 0.84, time: 90, shirt: '#3d4a9a', text: 'Hardly a moment on the ball.' },
  { name: 'Old Champions', skill: 0.95, time: 90, shirt: '#2b2b33', text: 'The cup final. The holders have never lost on this pitch.' },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', skill: 0.5, time: 90, shirt: '#1d8fbf', two: true } };
const starRules = () => ['Win the match', 'Win by two goals or more', 'Keep your goal empty'];

/* ---------------------------------------------------------
   2. Helpers and sound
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
   3. Effects: particles and floating words (only decoration: they never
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
   4. The pitch
   --------------------------------------------------------- */
const LEFT = 28;
const RIGHT = W - 28;
const TOP = 40;
const BOTTOM = H - 40;
const GOAL = 150;                 // width of each goal mouth
const GOAL_L = (W - GOAL) / 2;
const GOAL_R = (W + GOAL) / 2;
const R = 11;                     // size of a player
const BALL = 6;
const MY_SPEED = 122;
const GOLDEN = 30;                // extra seconds when the scores are level
let S = null;

/* Team 0 starts at the bottom and attacks upwards; team 1 the other way.
   home: where each player likes to be, for team 0 (keeper first). */
const HOMES = [[240, 582], [140, 470], [340, 470], [150, 350], [330, 350]];
const attack = (team) => (team === 0 ? -1 : 1);
const goalY = (team) => (team === 0 ? TOP : BOTTOM);     // the goal a team shoots at

function stats(skill) {
  return { speed: 92 + 36 * skill, think: 0.5 - 0.38 * skill, error: 36 - 30 * skill, steal: 0.8 + 2.2 * skill, keeper: 60 + 75 * skill, range: 170 + 60 * skill, reach: 3 + 5 * skill };
}

function setupLevel(level) {
  const mates = stats(0.6);
  mates.speed = 108;
  S = {
    level, two: !!level.two, time: level.time, golden: false, score: [0, 0], shots: [0, 0], players: [], stats: [mates, stats(level.skill)],
    ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, owner: null, last: null }, ctl: [null, null], prev: [false, false], charge: [0, 0], route: null, receiver: null, freeze: 0, message: '',
  };
  if (level.two) S.stats[1] = mates;
  for (let team = 0; team < 2; team++) {
    HOMES.forEach(([hx, hy], i) => S.players.push({
      team, keeper: i === 0, n: i, hx, hy: team === 0 ? hy : H - hy, x: hx, y: hy, fx: 0, fy: attack(team), hold: 0, stun: 0, lunge: 0, think: 0, tx: hx, ty: hy,
    }));
  }
  kickOff(0);
}

const human = (team) => team === 0 || S.two;

/** Everyone back to their places; `team` starts with the ball. */
function kickOff(team) {
  for (const p of S.players) {
    p.x = p.hx;
    p.y = p.team === 0 ? Math.max(p.hy, H / 2 + 16) : Math.min(p.hy, H / 2 - 16);
    p.fx = 0; p.fy = attack(p.team); p.stun = p.lunge = p.hold = p.think = 0; p.tx = p.x; p.ty = p.y;
  }
  const starter = S.players.find((p) => p.team === team && p.n === 3);
  starter.x = W / 2;
  starter.y = H / 2 - attack(team) * 12;
  S.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, owner: null, last: null };
  take(starter);
  S.ctl = [S.players[3], S.players[8]];
  S.ctl[team] = starter;
  S.route = null;
  S.charge = [0, 0];
}

function take(p) {
  const b = S.ball;
  b.owner = p;
  b.last = p;
  S.receiver = null;
  b.vx = b.vy = 0;
  p.hold = 0;
  p.think = S.stats[p.team].think;
  if (!p.keeper) S.ctl[p.team] = p;
}

/* ---------------------------------------------------------
   5. Players, ball and rules
   --------------------------------------------------------- */
function updateGame(dt) {
  if (S.freeze > 0) {
    S.freeze -= dt;
    if (S.freeze <= 0) kickOff(S.restart);
    return;
  }
  S.time -= dt;
  chooseControlled();
  const chasers = [chaser(0), chaser(1)];
  S.cover = [chaser(0, chasers[0]), chaser(1, chasers[1])];
  for (const p of S.players) {
    p.stun = Math.max(0, p.stun - dt);
    p.hold += dt;
    if (p.keeper) moveKeeper(p, dt);
    else if (human(p.team) && S.ctl[p.team] === p) moveHuman(p, dt);
    else moveAI(p, dt, chasers[p.team]);
    p.x = clamp(p.x, LEFT + R, RIGHT - R);
    p.y = clamp(p.y, TOP + R, BOTTOM - R);
  }
  apart();
  buttons(0, dt);
  if (S.two) buttons(1, dt);
  moveBall(dt);
  if (S.freeze <= 0 && S.time <= 0) fullTime();
}

/** The outfield player of a team who should go for the ball. */
function chaser(team, except) {
  const b = S.ball;
  let best = null, bestD = Infinity;
  for (const p of S.players) {
    if (p.team !== team || p.keeper || p === except || (human(team) && S.ctl[team] === p && S.two)) continue;
    const d = Math.hypot(b.x + b.vx * 0.3 - p.x, b.y + b.vy * 0.3 - p.y) + (p.stun > 0 ? 200 : 0);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

/** You always steer the player with the ball, or else the one nearest to it. */
function chooseControlled() {
  const b = S.ball;
  for (let team = 0; team < 2; team++) {
    if (!human(team)) continue;
    if (b.owner && b.owner.team === team && !b.owner.keeper) { S.ctl[team] = b.owner; continue; }
    const r = S.receiver;                              // a pass is on its way: stay with its target
    if (r && r.team === team && !b.owner && S.time > r.until) continue;
    const mine = S.players.filter((p) => p.team === team && !p.keeper);
    const dist = (p) => Math.hypot(b.x + b.vx * 0.3 - p.x, b.y + b.vy * 0.3 - p.y);
    const near = mine.reduce((a, p) => (dist(p) < dist(a) ? p : a));
    if (dist(S.ctl[team]) > dist(near) + 60) { S.ctl[team] = near; if (team === 0) S.route = null; }
  }
}

function step(p, dx, dy, speed, dt) {
  const d = Math.hypot(dx, dy);
  if (d < 0.01) return;
  p.fx = dx / d;
  p.fy = dy / d;
  const carry = S.ball.owner === p ? 0.9 : 1;
  p.x += p.fx * Math.min(d, speed * carry * dt);
  p.y += p.fy * Math.min(d, speed * carry * dt);
}

const held = (team, name) => keys[team === 0 ? name : name + '2'];

function moveHuman(p, dt) {
  if (p.lunge > 0) { p.lunge -= dt; p.x += p.fx * 260 * dt; p.y += p.fy * 260 * dt; return; }
  if (p.stun > 0) return;
  let dx = (held(p.team, 'right') ? 1 : 0) - (held(p.team, 'left') ? 1 : 0);
  let dy = (held(p.team, 'down') ? 1 : 0) - (held(p.team, 'up') ? 1 : 0);
  if (dx || dy) { if (p.team === 0) S.route = null; step(p, dx * 1000, dy * 1000, MY_SPEED, dt); return; }
  if (p.team === 0 && S.route) {
    dx = S.route.x - p.x; dy = S.route.y - p.y;
    if (Math.hypot(dx, dy) < 4) S.route = null; else step(p, dx, dy, MY_SPEED, dt);
    return;
  }
  if (S.receiver === p && !S.ball.owner && S.time > p.until) {   // no orders: go to meet the pass
    step(p, S.ball.x - p.x, S.ball.y - p.y, MY_SPEED * 0.8, dt);
  }
}

/** Where a player goes when the computer is steering. */
function moveAI(p, dt, hunter) {
  if (p.lunge > 0) { p.lunge -= dt; p.x += p.fx * 230 * dt; p.y += p.fy * 230 * dt; return; }
  if (p.stun > 0) return;
  const b = S.ball, st = S.stats[p.team], dir = attack(p.team);
  if (b.owner === p) { dribble(p, dt, st); return; }
  const ours = b.owner && b.owner.team === p.team;
  p.think -= dt;
  if (p.think <= 0) {
    p.think = st.think;
    if (p === hunter && !ours) {
      p.tx = b.x + b.vx * 0.25;
      p.ty = b.y + b.vy * 0.25;
    } else if (ours) {                                    // spread out and run forward
      const forward = p.n > 2;
      p.tx = p.hx + Math.sin(S.time * 0.9 + p.n * 2) * 45;
      p.ty = clamp(b.y + dir * (forward ? 120 : -70), TOP + 70, BOTTOM - 70);
    } else if (p === S.cover[p.team]) {                   // a second player guards the way to goal
      p.tx = lerp(b.x, W / 2, 0.45);
      p.ty = lerp(b.y, goalY(1 - p.team), 0.45);
    } else {                                              // drop back between ball and home
      p.tx = lerp(p.hx, b.x, 0.3);
      p.ty = lerp(p.hy, b.y - dir * 50, 0.45);
    }
  }
  if (Math.hypot(p.tx - p.x, p.ty - p.y) > 3) step(p, p.tx - p.x, p.ty - p.y, st.speed, dt);
}

/** How far the nearest rival is from the line between two points. */
function room(from, to, team) {
  let best = Infinity;
  const dx = to.x - from.x, dy = to.y - from.y, len = dx * dx + dy * dy || 1;
  for (const o of S.players) {
    if (o.team === team) continue;
    const t = clamp(((o.x - from.x) * dx + (o.y - from.y) * dy) / len, 0, 1);
    best = Math.min(best, Math.hypot(from.x + dx * t - o.x, from.y + dy * t - o.y));
  }
  return best;
}

function dribble(p, dt, st) {
  const gy = goalY(p.team), dir = attack(p.team);
  const keeper = S.players.find((o) => o.team !== p.team && o.keeper);
  const foe = S.players.filter((o) => o.team !== p.team && !o.keeper).reduce((a, o) => (Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? o : a));
  const near = Math.hypot(foe.x - p.x, foe.y - p.y);
  p.think -= dt;
  if (p.think <= 0) {
    p.think = st.think * 0.6 + 0.05;
    const dist = Math.hypot(W / 2 - p.x, gy - p.y);
    if (dist < st.range && (dist < 110 || random() < 0.6)) {
      const corner = keeper.x > W / 2 ? GOAL_L + 22 : GOAL_R - 22;
      kick(p, corner + rand(-st.error, st.error), gy, 390);
      return;
    }
    if (near < 55 && p.hold > st.think) {
      const mate = bestMate(p, 0, dir);
      if (mate) { pass(p, mate, st.error * 0.5); return; }
    }
  }
  let tx = W / 2 + (p.hx - W / 2) * 0.5, ty = gy;
  if (near < 70 && (foe.y - p.y) * dir > -10) tx = p.x + (p.x > foe.x ? 90 : -90);
  step(p, tx - p.x, (ty - p.y) * 0.8, st.speed, dt);
}

/** The team-mate who is best placed: open, ahead, and in the direction asked. */
function bestMate(p, fx, fy) {
  let best = null, bestScore = -Infinity;
  for (const m of S.players) {
    if (m.team !== p.team || m === p || m.keeper) continue;
    const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy);
    if (d < 40) continue;
    const score = (dx * fx + dy * fy) / d * 90 + Math.min(room(p, m, p.team), 70) - d * 0.15;
    if (score > bestScore) { best = m; bestScore = score; }
  }
  return best;
}

/** Sends the ball towards a point. */
function kick(p, x, y, speed) {
  const b = S.ball;
  if (b.owner !== p) return;
  const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy) || 1;
  b.owner = null;
  b.last = p;
  b.vx = dx / d * speed;
  b.vy = dy / d * speed;
  p.stun = 0.18;                       // a short follow-through, so the ball gets away
  p.kicked = 0.35;
  if (Math.abs(y - goalY(p.team)) < 1) S.shots[p.team]++;
  sound.noise(0.07, 0.25, 500);
  sound.tone(150, 0.08, 'sine', 0.2, 70);
}

function pass(p, mate, error = 0) {
  const d = Math.hypot(mate.x - p.x, mate.y - p.y);
  const lead = human(p.team) ? 0 : 24;
  kick(p, mate.x + mate.fx * lead + rand(-error, error), mate.y + mate.fy * lead + rand(-error, error), clamp(120 + d * 1.25, 180, 400));
  if (human(p.team)) {
    S.ctl[p.team] = mate;
    mate.until = S.time - 1.2;           // the clock counts down
    S.receiver = mate;
    if (p.team === 0) S.route = null;
  }
}

/** Your shot: at goal when you are going forward, otherwise straight ahead. */
function shoot(p, power) {
  const gy = goalY(p.team), dir = attack(p.team), team = p.team;
  const forward = (p.y - H / 2) * dir > -60 && !held(team, dir < 0 ? 'down' : 'up');
  const speed = 300 + 170 * power;
  if (!forward) { kick(p, p.x + p.fx * 300, p.y + p.fy * 300, speed); return; }
  const keeper = S.players.find((o) => o.team !== team && o.keeper);
  const side = (held(team, 'right') ? 1 : 0) - (held(team, 'left') ? 1 : 0);
  const x = side ? W / 2 + side * (GOAL / 2 - 20) : keeper.x > W / 2 ? GOAL_L + 22 : GOAL_R - 22;
  const wild = 8 + Math.abs(p.y - gy) * 0.09;          // long shots wander
  kick(p, x + rand(-wild, wild), gy, speed);
}

/** The pass button and the shoot button. Holding shoot builds up power. */
function buttons(team, dt) {
  const p = S.ctl[team], down = held(team, 'fire');
  const mine = S.ball.owner === p;
  if (down && mine) {
    S.charge[team] = Math.min(0.5, S.charge[team] + dt);
  } else if (!down && S.prev[team] && S.charge[team] > 0 && mine) {
    shoot(p, S.charge[team] / 0.5);
  }
  if (!down || !mine) S.charge[team] = 0;
  S.prev[team] = down;
}

/** Without the ball: slide towards it. */
function lunge(p) {
  if (p.stun > 0 || p.lunge > 0) return;
  const b = S.ball, d = Math.hypot(b.x - p.x, b.y - p.y) || 1;
  if (d < 90) { p.fx = (b.x - p.x) / d; p.fy = (b.y - p.y) / d; }
  p.lunge = 0.16;
  p.stun = 0.45;
  sound.noise(0.12, 0.12, 1500);
}

function moveKeeper(p, dt) {
  const b = S.ball, st = S.stats[p.team];
  const line = p.team === 0 ? BOTTOM - 16 : TOP + 16;
  if (b.owner === p) {                                   // hold a moment, then give it out
    if (p.hold > 0.6) {
      const mate = bestMate(p, 0, attack(p.team));
      if (mate) pass(p, mate); else kick(p, W / 2, H / 2, 360);
    }
    return;
  }
  let want = W / 2 + (b.x - W / 2) * 0.6;
  const coming = b.vy * (p.team === 0 ? 1 : -1);
  if (!b.owner && coming > 60) want = b.x + b.vx * Math.abs((line - b.y) / (b.vy || 1));
  want = clamp(want, GOAL_L + 8, GOAL_R - 8);
  p.x += clamp(want - p.x, -st.keeper * dt, st.keeper * dt);
  p.y += clamp(line - p.y, -90 * dt, 90 * dt);
  p.fx = 0;
  p.fy = attack(p.team);
}

/** Players don't stand inside each other. */
function apart() {
  const list = S.players;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
      if (d >= R * 2) continue;
      const push = (R * 2 - d) / 2;
      a.x -= dx / d * push; a.y -= dy / d * push;
      b.x += dx / d * push; b.y += dy / d * push;
    }
  }
}

function moveBall(dt) {
  const b = S.ball;
  for (const p of S.players) p.kicked = Math.max(0, (p.kicked || 0) - dt);
  if (b.owner) {
    const o = b.owner;
    b.x = clamp(o.x + o.fx * 13, LEFT + BALL, RIGHT - BALL);
    b.y = clamp(o.y + o.fy * 13, TOP + BALL, BOTTOM - BALL);
    if (!o.keeper) tackles(o, dt);
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const slow = Math.pow(0.45, dt);
  b.vx *= slow;
  b.vy *= slow;
  if (b.x < LEFT + BALL) { b.x = LEFT + BALL; b.vx = Math.abs(b.vx) * 0.75; }
  if (b.x > RIGHT - BALL) { b.x = RIGHT - BALL; b.vx = -Math.abs(b.vx) * 0.75; }
  const mouth = b.x > GOAL_L + BALL && b.x < GOAL_R - BALL;
  if (collect()) return;
  if (b.y < TOP + BALL) { if (mouth) { if (b.y < TOP - BALL) goal(0); } else { b.y = TOP + BALL; b.vy = Math.abs(b.vy) * 0.75; } }
  if (b.y > BOTTOM - BALL) { if (mouth) { if (b.y > BOTTOM + BALL) goal(1); } else { b.y = BOTTOM - BALL; b.vy = -Math.abs(b.vy) * 0.75; } }
}

/** A loose ball is picked up, or bounces off whoever it hits too fast. */
function collect() {
  const b = S.ball, speed = Math.hypot(b.vx, b.vy);
  let best = null, bestD = Infinity;
  for (const p of S.players) {
    if (p.kicked > 0) continue;
    const reach = p.keeper ? R + BALL + S.stats[p.team].reach : R + BALL + (p.lunge > 0 ? 7 : 1);
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < reach && d < bestD && (p.stun <= 0 || p.lunge > 0 || p.keeper)) { best = p; bestD = d; }
  }
  if (!best) return false;
  if (best.keeper && speed > 330 && random() < 0.45) {       // a parry
    b.vx = (b.x - best.x) * 14 + rand(-80, 80);
    b.vy = -b.vy * 0.45;
    best.kicked = 0.3;
    floatText('Saved!', best.x, best.y + attack(best.team) * 30, '#fff');
    sound.tone(240, 0.1, 'triangle', 0.2, 160);
    return false;
  }
  if (!best.keeper && speed > 370 && best.lunge <= 0) {      // too hot to control
    b.vx *= -0.3; b.vy *= -0.3;
    best.kicked = 0.3;
    return false;
  }
  if (best.keeper && speed > 150) floatText('Saved!', best.x, best.y + attack(best.team) * 30, '#fff');
  take(best);
  return true;
}

/** A rival close to the ball may win it. */
function tackles(owner, dt) {
  const b = S.ball;
  for (const p of S.players) {
    if (p.team === owner.team || p.keeper) continue;
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    const computer = !human(p.team) || S.ctl[p.team] !== p;
    if (computer && p.stun <= 0 && d < 34 && d > 18 && owner.hold > 0.5 && random() < S.stats[p.team].steal * dt * 0.6) lunge(p);
    if (d > R + BALL + 2) continue;
    const sliding = p.lunge > 0;
    if (!sliding && (p.stun > 0 || owner.hold < 0.45 || random() >= S.stats[p.team].steal * dt)) continue;
    owner.stun = 0.5;
    owner.kicked = 0.4;
    take(p);
    p.lunge = 0;
    p.stun = 0;
    burst(b.x, b.y, '#d9c08a', 8, 70, 3);
    sound.tone(300, 0.07, 'square', 0.1, 180);
    return;
  }
}

function goal(team) {
  S.score[team]++;
  S.freeze = 1.4;
  S.restart = 1 - team;
  S.message = 'Goal!';
  S.ball.vx = S.ball.vy = 0;
  burst(S.ball.x, clamp(S.ball.y, TOP, BOTTOM), team === 0 ? '#ffd166' : '#ff8f7a', 40, 190, 5);
  if (team === 0 || S.two) [523, 784, 1047].forEach((f, i) => sound.tone(f, 0.22, 'triangle', 0.22, 0, i * 0.1));
  else sound.tone(196, 0.4, 'sawtooth', 0.14, 130);
  if (S.golden) { S.time = 0; fullTime(); }
}

/** 3 stars: a win, by two or more, with nothing conceded. */
const starsFor = (us, them) => (us > them ? 1 + (us - them >= 2 ? 1 : 0) + (them === 0 ? 1 : 0) : 0);

function fullTime() {
  const [us, them] = S.score;
  if (us === them && !S.golden) {
    S.golden = true;
    S.time = GOLDEN;
    S.freeze = 1.6;
    S.restart = 0;
    S.message = 'Golden goal!';
    sound.tone(880, 0.5, 'square', 0.1);
    return;
  }
  sound.tone(1200, 0.5, 'square', 0.1);
  const line = `${us} – ${them}`;
  if (S.two) {
    endLevel({ stars: us === them ? 0 : 1, score: 0, title: us === them ? 'A draw!' : us > them ? 'Red wins!' : 'Blue wins!', reason: line });
    return;
  }
  const stars = starsFor(us, them);
  endLevel({ stars, score: stars ? (us - them) * 500 + us * 100 + 500 : us * 100, title: stars ? 'You win!' : us === them ? 'A draw' : 'Beaten', reason: `Shapla Rovers ${line} ${S.level.name}${us === them ? '. Win to go on.' : ''}` });
}

/* ---------- Controls ---------- */
const onKey = () => false;
function onPress(action) {
  const team = action.endsWith('2') ? 1 : 0;
  if (!human(team)) return;
  const p = S.ctl[team], mine = S.ball.owner === p;
  if (action.startsWith('fire') && !mine) lunge(p);
  if (action.startsWith('pass')) {
    if (mine) {
      const fx = (held(team, 'right') ? 1 : 0) - (held(team, 'left') ? 1 : 0), fy = (held(team, 'down') ? 1 : 0) - (held(team, 'up') ? 1 : 0);
      const mate = bestMate(p, fx || fy ? fx : p.fx, fx || fy ? fy : p.fy);
      if (mate) pass(p, mate);
    } else {                                               // switch to the next nearest player
      const others = S.players.filter((o) => o.team === team && !o.keeper && o !== p);
      S.ctl[team] = others.reduce((a, o) => (Math.hypot(o.x - S.ball.x, o.y - S.ball.y) < Math.hypot(a.x - S.ball.x, a.y - S.ball.y) ? o : a));
    }
  }
}
/** Tap or click (one player): kick to that spot when you have the ball, else run there. */
function onPointer(type, x, y) {
  if (type !== 'down' || S.two || S.freeze > 0) return;
  const p = S.ctl[0];
  if (S.ball.owner === p) {
    if (y < TOP + 40 && x > GOAL_L - 30 && x < GOAL_R + 30) kick(p, clamp(x, GOAL_L + 12, GOAL_R - 12), TOP, 440);
    else kick(p, x, y, clamp(140 + Math.hypot(x - p.x, y - p.y) * 1.2, 200, 420));
    S.route = null;
  } else if (Math.hypot(x - S.ball.x, y - S.ball.y) < 30 && Math.hypot(S.ball.x - p.x, S.ball.y - p.y) < 60) {
    lunge(p);
  } else {
    S.route = { x, y };
  }
}

const hudValues = () => [[S.two ? 'Red' : 'You', S.score[0]], [S.two ? 'Blue' : 'Them', S.score[1]], [S.golden ? 'Golden' : 'Time', formatTime(Math.ceil(Math.max(0, S.time)))], ['Shots', S.shots[0]]];

/* ---------------------------------------------------------
   6. Drawing: a sunny village pitch with a bamboo fence
   --------------------------------------------------------- */
function drawPitch(c) {
  c.fillStyle = '#b9824d';
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? '#4f9e45' : '#58aa4c';
    c.fillRect(LEFT, TOP + i * (BOTTOM - TOP) / 8, RIGHT - LEFT, (BOTTOM - TOP) / 8);
  }
  c.strokeStyle = 'rgba(255,255,240,.85)';
  c.lineWidth = 2;
  c.strokeRect(LEFT, TOP, RIGHT - LEFT, BOTTOM - TOP);
  c.beginPath(); c.moveTo(LEFT, H / 2); c.lineTo(RIGHT, H / 2); c.stroke();
  circle(c, W / 2, H / 2, 54); c.stroke();
  for (const [y, d] of [[TOP, 1], [BOTTOM, -1]]) c.strokeRect(GOAL_L - 30, d > 0 ? y : y - 74, GOAL + 60, 74);
  for (const y of [TOP - 24, BOTTOM]) {                    // goals: bamboo posts and a net
    c.fillStyle = '#35602f'; c.fillRect(GOAL_L, y, GOAL, 24);
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1;
    for (let x = GOAL_L; x <= GOAL_R; x += 10) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 24); c.stroke(); }
    for (let k = 0; k <= 24; k += 8) { c.beginPath(); c.moveTo(GOAL_L, y + k); c.lineTo(GOAL_R, y + k); c.stroke(); }
    c.fillStyle = '#e9d18b'; c.fillRect(GOAL_L - 6, y, 6, 24); c.fillRect(GOAL_R, y, 6, 24);
  }
  for (let y = TOP + 10; y < BOTTOM; y += 40) {            // fence posts and watching villagers
    for (const x of [8, W - 16]) { c.fillStyle = '#d7b56d'; c.fillRect(x, y, 8, 26); c.fillStyle = '#8a6a34'; c.fillRect(x, y + 12, 8, 3); }
    c.fillStyle = ['#c8553d', '#1d8fbf', '#f2c14e', '#7b4fa6'][Math.floor(y / 40) % 4];
    circle(c, y % 80 < 40 ? 12 : W - 12, y + 32, 6); c.fill();
  }
  for (const [x, y] of [[34, 4], [386, 4], [34, H - 34], [386, H - 34]]) {   // tin-roof huts
    c.fillStyle = '#e8d7b0'; c.fillRect(x + 6, y + 12, 48, 18);
    c.fillStyle = '#9fb4bd'; c.beginPath(); c.moveTo(x, y + 14); c.lineTo(x + 30, y); c.lineTo(x + 60, y + 14); c.fill();
    c.fillStyle = '#7a4a2a'; c.fillRect(x + 24, y + 18, 12, 12);
  }
}

function drawPlayer(c, p, time) {
  const shirt = p.team === 0 ? '#d83a3a' : S.level.shirt;
  c.fillStyle = 'rgba(0,0,0,.25)'; circle(c, p.x + 2, p.y + 4, R); c.fill();
  c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(p.fy, p.fx));
  const run = reduceMotion ? 0 : Math.sin(time * 14 + p.n) * 3;
  c.fillStyle = '#3a2a22'; c.fillRect(-3 + run, -10, 8, 4); c.fillRect(-3 - run, 6, 8, 4);
  c.fillStyle = p.keeper ? '#f4e04d' : shirt; circle(c, 0, 0, R - 1); c.fill();
  c.strokeStyle = p.keeper ? shirt : '#fff'; c.lineWidth = 2; circle(c, 0, 0, R - 2); c.stroke();
  c.fillStyle = '#c98e66'; circle(c, 1, 0, 5); c.fill();
  c.fillStyle = '#1f1612'; c.beginPath(); c.arc(1, 0, 5, Math.PI / 2, Math.PI * 1.5); c.fill();
  c.restore();
}

function drawMarker(c, p, label, color) {
  c.strokeStyle = color; c.lineWidth = 2.5; circle(c, p.x, p.y, R + 4); c.stroke();
  c.fillStyle = color; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'center'; c.fillText(label, p.x, p.y - R - 7);
}

function drawGame(c, time) {
  drawPitch(c);
  for (const p of S.players) drawPlayer(c, p, S.freeze > 0 ? 0 : time);
  drawMarker(c, S.ctl[0], S.two ? '1' : 'YOU', '#fff6b0');
  if (S.two) drawMarker(c, S.ctl[1], '2', '#bfe6ff');
  const b = S.ball;
  c.fillStyle = 'rgba(0,0,0,.25)'; circle(c, b.x + 2, b.y + 3, BALL); c.fill();
  c.fillStyle = '#fff'; circle(c, b.x, b.y, BALL); c.fill();
  c.fillStyle = '#222'; circle(c, b.x, b.y, 2.2); c.fill();
  for (let team = 0; team < 2; team++) {
    if (S.charge[team] <= 0) continue;
    const p = S.ctl[team];
    c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(p.x - 17, p.y + R + 6, 34, 7);
    c.fillStyle = '#ffd166'; c.fillRect(p.x - 16, p.y + R + 7, 32 * S.charge[team] / 0.5, 5);
  }
  c.fillStyle = 'rgba(40,24,10,.75)'; roundRect(c, W / 2 - 100, H - 15, 200, 14, 6); c.fill();
  roundRect(c, W / 2 - 100, 1, 200, 14, 6); c.fill();
  c.fillStyle = '#fff'; c.font = 'bold 11px ' + INFO.font; c.textAlign = 'center';
  c.fillText(S.two ? 'Blue (player 2)' : S.level.name, W / 2, 12);
  c.fillText(S.two ? 'Red (player 1)' : 'Shapla Rovers', W / 2, H - 4);
  if (S.freeze > 0) {
    c.fillStyle = 'rgba(30,18,8,.7)'; roundRect(c, W / 2 - 130, H / 2 - 36, 260, 72, 14); c.fill();
    c.fillStyle = '#ffd166'; c.font = 'bold 34px ' + INFO.font; c.fillText(S.message, W / 2, H / 2 + 4);
    c.fillStyle = '#fff'; c.font = 'bold 16px ' + INFO.font; c.fillText(S.score[0] + ' – ' + S.score[1], W / 2, H / 2 + 27);
  }
}

/* ---------------------------------------------------------
   7. Saving: unlocked level, stars and best score per level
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
   8. Screens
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
  document.body.classList.toggle('two', game.extra);
  resize();                     // two players need a second row of buttons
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
   9. Input: keyboard, on-screen buttons and the canvas itself
   keys.left, keys.fire … are true while held down
   --------------------------------------------------------- */
const keys = {
  left: false, right: false, up: false, down: false, fire: false, pass: false,
  left2: false, right2: false, up2: false, down2: false, fire2: false, pass2: false,
};
// One player: either side of the keyboard. Two players: WASD against the arrow keys.
const KEY_MAP = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
  ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ' ': 'fire', Enter: 'fire',
  Shift: 'pass', x: 'pass', e: 'pass', '/': 'pass',
};
const TWO_MAP = {
  a: 'left', d: 'right', w: 'up', s: 'down', ' ': 'fire', x: 'pass', e: 'pass', q: 'pass',
  ArrowLeft: 'left2', ArrowRight: 'right2', ArrowUp: 'up2', ArrowDown: 'down2', Enter: 'fire2', Shift: 'pass2', '/': 'pass2', '.': 'pass2',
};
const actionFor = (key) => (game.extra ? TWO_MAP : KEY_MAP)[key];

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
    const action = actionFor(key);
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
  const action = actionFor(e.key.length === 1 ? e.key.toLowerCase() : e.key);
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
   10. Canvas size: as large as fits, sharp on high-density screens
   --------------------------------------------------------- */
function resize() {
  const bars = $('hud').offsetHeight + $('touch').offsetHeight + $('touch2').offsetHeight + 24;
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
