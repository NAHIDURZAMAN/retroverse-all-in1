/* =========================================================
   101 · CARROM CLUB: game.js
   Flick the striker and pocket your coins.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 levels → 2 helpers and sound → 3 disc physics → 4 rules
             → 5 computer → 6 turns → 7 drawing → 8–13 shared shell
   ========================================================= */
'use strict';

const W = 600;
const H = 720;
const INFO = { id: 'carrom-club', font: 'Verdana, sans-serif' };

/* ---------------------------------------------------------
   1. Levels
   solo: pocket every coin within a number of shots
   match: you (white) against the computer (black), with the red queen
   coins: coins per side · err: how shaky the computer's aim is (radians)
   spare: shots left for 2 and 3 stars · lead: rival coins left for 2 and 3 stars
   guide: length of your aiming line
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Flick', text: 'Three coins sit close to the pockets. Set the striker, aim and flick them in.', type: 'solo', layout: [[105, 105], [495, 105], [300, 190]], shots: 10, spare: [3, 6], guide: 600 },
  { name: 'Cut Shots', text: 'Hit a coin a little to one side to send it off at an angle.', type: 'solo', layout: [[95, 260], [505, 260], [210, 150], [390, 150]], shots: 12, spare: [3, 6], guide: 600 },
  { name: 'The Middle Cluster', text: 'Six coins huddle in the centre. Break them up, then pick them off.', type: 'solo', layout: [[300, 272], [324, 314], [276, 314], [300, 328], [276, 286], [324, 286]], shots: 18, spare: [4, 8], guide: 500 },
  { name: 'Old Hari', text: 'Your first match: three coins each and the queen. Sink the queen, then cover her with one of yours.', type: 'match', coins: 3, err: 0.09, lead: [1, 2], guide: 450 },
  { name: 'Cover the Queen', text: 'Four coins each. A queen without a cover goes back to the middle.', type: 'match', coins: 4, err: 0.065, lead: [2, 3], guide: 350 },
  { name: 'Along the Rails', text: 'Eight coins hug the cushions. Clear them all before your shots run out.', type: 'solo', layout: [[47, 200], [47, 330], [200, 47], [400, 47], [553, 200], [553, 330], [230, 300], [370, 300]], shots: 22, spare: [5, 9], guide: 250 },
  { name: 'Club Night', text: 'Five coins each, and Meena rarely misses an easy one.', type: 'match', coins: 5, err: 0.045, lead: [2, 3], guide: 250 },
  { name: 'Seven Up', text: 'Seven coins each. Use your coins to screen the pockets.', type: 'match', coins: 7, err: 0.03, lead: [2, 4], guide: 180 },
  { name: 'Full Board', text: 'The classic game: nine coins each and the queen.', type: 'match', coins: 9, err: 0.02, lead: [2, 4], guide: 130 },
  { name: 'Club Champion', text: 'The champion plays a full board with a very steady finger.', type: 'match', coins: 9, err: 0.01, lead: [2, 4], guide: 90 },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', type: 'match', two: true, coins: 9, err: 0, lead: [1, 1], guide: 250 } };
const starRules = (l) => (l.type === 'solo'
  ? [`Pocket every coin within ${l.shots} shots`, `Finish with ${l.spare[0]} shots to spare`, `Finish with ${l.spare[1]} shots to spare, without a hint`]
  : ['Win the match', `Win with ${l.lead[0]} rival coins or more still on the board`, `Win with ${l.lead[1]} or more left, without a hint`]);

/* ---------------------------------------------------------
   2. Helpers, sound and effects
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
   3. Disc physics. A disc is { x, y, vx, vy, r, m, kind, alive }.
   Board squares are 600 units; the wood you play on runs from 30 to 570.
   --------------------------------------------------------- */
const MIN = 30;
const MAX = 570;
const COIN_R = 13;
const STRIKER_R = 18;
const POCKET_R = 25;
const POCKETS = [[MIN + 23, MIN + 23], [MAX - 23, MIN + 23], [MAX - 23, MAX - 23], [MIN + 23, MAX - 23]];
const FRICTION = 360;         // speed lost each second
const QUEEN = 2;
const STRIKER = 3;
const SUBSTEPS = 4;

const disc = (kind, x, y) => ({ kind, x, y, vx: 0, vy: 0, r: kind === STRIKER ? STRIKER_R : COIN_R, m: kind === STRIKER ? 2.4 : 1, alive: true });

/** Moves every disc on by dt. Pocketed discs are added to `sunk`; returns the hardest hit. */
function stepDiscs(discs, dt, sunk) {
  const h = dt / SUBSTEPS;
  let hit = 0;
  for (let s = 0; s < SUBSTEPS; s++) {
    for (const d of discs) {
      if (!d.alive || (d.vx === 0 && d.vy === 0)) continue;
      d.x += d.vx * h;
      d.y += d.vy * h;
      const speed = Math.hypot(d.vx, d.vy);
      const slow = Math.max(0, speed - (FRICTION + speed * 0.35) * h);
      const k = slow < 4 ? 0 : slow / speed;
      d.vx *= k;
      d.vy *= k;
      if (POCKETS.some(([px, py]) => Math.hypot(d.x - px, d.y - py) < POCKET_R - d.r * 0.15)) {
        d.alive = false;
        d.vx = 0;
        d.vy = 0;
        sunk.push(d);
        continue;
      }
      if (d.x < MIN + d.r) { d.x = MIN + d.r; d.vx = Math.abs(d.vx) * 0.75; }
      if (d.x > MAX - d.r) { d.x = MAX - d.r; d.vx = -Math.abs(d.vx) * 0.75; }
      if (d.y < MIN + d.r) { d.y = MIN + d.r; d.vy = Math.abs(d.vy) * 0.75; }
      if (d.y > MAX - d.r) { d.y = MAX - d.r; d.vy = -Math.abs(d.vy) * 0.75; }
    }
    for (let i = 0; i < discs.length; i++) {
      const a = discs[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < discs.length; j++) {
        const b = discs[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const push = (min - d) / (a.m + b.m);
        a.x -= nx * push * b.m; a.y -= ny * push * b.m;
        b.x += nx * push * a.m; b.y += ny * push * a.m;
        const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (closing <= 0) continue;
        const impulse = (1.93 * closing) / (1 / a.m + 1 / b.m);
        a.vx -= (impulse / a.m) * nx; a.vy -= (impulse / a.m) * ny;
        b.vx += (impulse / b.m) * nx; b.vy += (impulse / b.m) * ny;
        hit = Math.max(hit, closing);
      }
    }
  }
  return hit;
}

const moving = (discs) => discs.some((d) => d.alive && (d.vx !== 0 || d.vy !== 0));

/* ---------------------------------------------------------
   4. Rules. Player 0 plays white from the bottom, player 1 black from the top.
   --------------------------------------------------------- */
const baseY = (player) => (player === 0 ? 488 : 112);
const BASE_MIN = 160;
const BASE_MAX = 440;
const speedOf = (power) => 220 + clamp(power, 0, 1) * 1330;

/** Is the striker free to stand at this place on the line? */
const freeAt = (discs, x, y) => discs.every((d) => !d.alive || d.kind === STRIKER || Math.hypot(d.x - x, d.y - y) >= d.r + STRIKER_R + 0.5);

/** The nearest free place on the baseline to the one asked for. */
function nearestFree(discs, x, player) {
  const want = clamp(x, BASE_MIN, BASE_MAX);
  for (let off = 0; off <= BASE_MAX - BASE_MIN; off += 2) {
    for (const at of [want - off, want + off]) {
      if (at >= BASE_MIN && at <= BASE_MAX && freeAt(discs, at, baseY(player))) return at;
    }
  }
  return want;
}

/** The nearest free spot to the centre of the board, for a coin that comes back. */
function centreSpot(discs) {
  for (let ring = 0; ring < 12; ring++) {
    for (let k = 0; k < Math.max(1, ring * 6); k++) {
      const a = (k / Math.max(1, ring * 6)) * Math.PI * 2;
      const x = 300 + Math.cos(a) * ring * 14;
      const y = 300 + Math.sin(a) * ring * 14;
      if (discs.every((d) => !d.alive || Math.hypot(d.x - x, d.y - y) >= d.r + COIN_R)) return [x, y];
    }
  }
  return [300, 300];
}

function returnCoin(discs, kind) {
  const coin = discs.find((d) => d.kind === kind && !d.alive);
  if (!coin) return false;
  [coin.x, coin.y] = centreSpot(discs);
  coin.alive = true;
  return true;
}

const left = (discs, kind) => discs.filter((d) => d.alive && d.kind === kind).length;

/**
 * Applies the match rules after a shot. `sunk` is what was pocketed.
 * queen = { pending: player or null, owner: player or null }
 * Returns { turn, winner (or null), message } and may put coins back.
 */
function resolveShot(discs, turn, queen, sunk) {
  const other = 1 - turn;
  const own = sunk.filter((d) => d.kind === turn).length;
  const gotQueen = sunk.some((d) => d.kind === QUEEN);
  const foul = sunk.some((d) => d.kind === STRIKER);
  let next = other;
  let message = '';
  if (foul) {
    for (let i = 0; i < own + 1; i++) returnCoin(discs, turn);
    if (gotQueen || queen.pending === turn) { queen.pending = null; returnCoin(discs, QUEEN); }
    message = 'Foul! The striker was pocketed: a coin comes back';
  } else if (gotQueen || queen.pending === turn) {
    if (own > 0) {
      queen.owner = turn;
      queen.pending = null;
      next = turn;
      message = 'Queen covered!';
    } else if (gotQueen) {
      queen.pending = turn;
      next = turn;
      message = 'Queen down: now cover her';
    } else {
      queen.pending = null;
      returnCoin(discs, QUEEN);
      message = 'No cover: the queen goes back';
    }
  } else if (own > 0) {
    next = turn;
    message = 'Good shot: go again';
  }
  // A side with no coins left wins, but only once the queen has been covered
  let winner = null;
  for (const side of [turn, other]) {
    if (left(discs, side) > 0 || winner !== null) continue;
    if (queen.owner !== null) winner = side;
    else if (queen.pending === null) {
      returnCoin(discs, side);
      next = other;
      message = 'The queen must be covered first: a coin comes back';
    }
  }
  return { turn: next, winner, message };
}

/** Coins of a match in the middle: the queen, a ring of six and a ring of twelve. */
function matchCoins(n) {
  const list = [disc(QUEEN, 300, 300)];
  for (let i = 0; i < n * 2; i++) {
    const inner = i < 6;
    const a = inner ? (i / 6) * Math.PI * 2 : ((i - 6) / 12) * Math.PI * 2 + 0.26;
    const d = (inner ? 2 : 4) * COIN_R + (inner ? 0.5 : 1);
    list.push(disc(i % 2, 300 + Math.cos(a) * d, 300 + Math.sin(a) * d));
  }
  return list;
}

/* ---------------------------------------------------------
   5. Computer player. It lines up "ghost" positions for each coin and pocket,
   tries the most promising shots on a copy of the board and keeps the best.
   --------------------------------------------------------- */
/** Plays a shot on a copy of the board until everything stops. */
function simulate(discs, shot, player) {
  const copy = discs.filter((d) => d.kind !== STRIKER && d.alive).map((d) => ({ ...d }));
  const striker = disc(STRIKER, shot.x, baseY(player));
  striker.vx = Math.cos(shot.angle) * speedOf(shot.power);
  striker.vy = Math.sin(shot.angle) * speedOf(shot.power);
  copy.push(striker);
  const sunk = [];
  for (let i = 0; i < 1200 && moving(copy); i++) stepDiscs(copy, 1 / 120, sunk);
  return { discs: copy, sunk };
}

function candidates(discs, player, kinds) {
  const list = [];
  const y = baseY(player);
  for (const coin of discs) {
    if (!coin.alive || !kinds.includes(coin.kind)) continue;
    for (const [px, py] of POCKETS) {
      const toPocket = Math.hypot(px - coin.x, py - coin.y) || 1;
      const ux = (px - coin.x) / toPocket;
      const uy = (py - coin.y) / toPocket;
      const gx = coin.x - ux * (COIN_R + STRIKER_R);
      const gy = coin.y - uy * (COIN_R + STRIKER_R);
      for (let x = BASE_MIN; x <= BASE_MAX; x += 40) {
        if (!freeAt(discs, x, y)) continue;
        const dist = Math.hypot(gx - x, gy - y) || 1;
        const cut = ((gx - x) * ux + (gy - y) * uy) / dist;
        if (cut < 0.3) continue;
        const power = clamp(0.12 + (dist + toPocket / cut) / 1900, 0.15, 0.9);
        list.push({ x, angle: Math.atan2(gy - y, gx - x), power, rank: cut * 900 - dist - toPocket * 1.5 });
      }
    }
  }
  return list.sort((a, b) => b.rank - a.rank);
}

function judge(result, player, kinds, needQueenCover) {
  let score = 0;
  // Sinking your last coin while the queen is still uncovered only brings it back
  const early = !needQueenCover && !kinds.includes(QUEEN) && result.discs.some((d) => d.alive && d.kind === QUEEN) &&
    !result.discs.some((d) => d.alive && d.kind === player) && !result.sunk.some((d) => d.kind === QUEEN);
  if (early) score -= 300;
  let own = 0;
  for (const d of result.sunk) {
    if (d.kind === STRIKER) score -= 250;
    else if (d.kind === QUEEN) score += 60;
    else if (kinds.includes(d.kind)) { score += 100; own++; }
    else score -= 70;
  }
  if (needQueenCover && own) score += 80;
  // Leftover coins: nearer a pocket is better
  for (const d of result.discs) {
    if (!d.alive || d.kind === STRIKER) continue;
    const near = Math.min(...POCKETS.map(([px, py]) => Math.hypot(d.x - px, d.y - py)));
    if (kinds.includes(d.kind)) score -= near * 0.03;
  }
  return score;
}

/** The best shot the computer can find. No randomness: the shake is added by the caller. */
function planShot(discs, player, opts) {
  const solo = !!opts.solo;
  const kinds = solo ? [0] : [player];
  const queen = discs.find((d) => d.kind === QUEEN && d.alive);
  const targets = kinds.slice();
  if (queen && !solo && opts.queenPending !== player) {
    if (left(discs, player) === 1) targets.length = 0;       // the queen must go first
    targets.push(QUEEN);
  }
  const y = baseY(player);
  const tries = [];
  for (const c of candidates(discs, player, targets).slice(0, 14)) {
    for (const k of [1, 1.3]) tries.push({ x: c.x, angle: c.angle, power: clamp(c.power * k, 0, 1) });
  }
  // Plain hard hits at each coin, for when no pocket is open
  for (const coin of discs.filter((d) => d.alive && targets.includes(d.kind)).slice(0, 6)) {
    for (const x of [BASE_MIN + 20, 300, BASE_MAX - 20]) {
      const at = nearestFree(discs, x, player);
      tries.push({ x: at, angle: Math.atan2(coin.y - y, coin.x - at), power: 0.8 });
    }
  }
  let best = { x: nearestFree(discs, 300, player), angle: Math.atan2(300 - y, 0), power: 0.6 };
  let top = -Infinity;
  const test = (shot) => {
    const value = judge(simulate(discs, shot, player), player, kinds, opts.queenPending === player);
    if (value > top) { top = value; best = shot; }
  };
  tries.forEach(test);
  // Nothing goes in directly: look for a way off the cushions
  if (top < 40) {
    for (const x of [BASE_MIN + 40, BASE_MAX - 40]) {
      const at = nearestFree(discs, x, player);
      for (let k = 0; k < 24; k++) test({ x: at, angle: (k / 24) * Math.PI * 2 - Math.PI + 0.05, power: 0.75 });
    }
  }
  return { ...best, value: top };
}

/* ---------------------------------------------------------
   6. Turns. S holds everything about the game being played.
   phase: place → aim → rolling → place … (think and show for the computer)
   --------------------------------------------------------- */
let S = null;

function setupLevel(level) {
  const discs = level.type === 'solo' ? level.layout.map(([x, y]) => disc(0, x, y)) : matchCoins(level.coins);
  const striker = disc(STRIKER, 300, baseY(0));
  discs.push(striker);
  S = {
    level, discs, striker, turn: 0, phase: 'place', angle: -Math.PI / 2, power: 0.55, timer: 0, sunk: [], shots: 0,
    queen: { pending: null, owner: null }, hints: 0, drag: null, plan: null, fouls: 0, quiet: 0,
    message: level.type === 'solo' ? 'Place the striker' : 'White (you) to play',
  };
  if (level.two) S.message = 'Player 1 (white) to play';
  placeStriker(300);
}

const solo = () => S.level.type === 'solo';
const isHuman = () => S.turn === 0 || !!S.level.two;
const canAct = () => isHuman() && (S.phase === 'place' || S.phase === 'aim');

function placeStriker(x) {
  S.striker.alive = true;
  S.striker.x = nearestFree(S.discs, x, S.turn);
  S.striker.y = baseY(S.turn);
}

function toAim() {
  if (S.phase !== 'place') return;
  S.phase = 'aim';
  S.message = 'Aim with ← →, power with ↑ ↓, Space to flick';
  sound.click();
}

function shoot() {
  if (S.phase !== 'place' && S.phase !== 'aim' && S.phase !== 'show') return false;
  S.striker.vx = Math.cos(S.angle) * speedOf(S.power);
  S.striker.vy = Math.sin(S.angle) * speedOf(S.power);
  S.phase = 'rolling';
  S.sunk = [];
  S.shots++;
  S.timer = 0;
  S.drag = null;
  S.plan = null;
  S.message = '';
  sound.noise(0.07, 0.35, 2600);
  return true;
}

function updateGame(dt) {
  if (S.phase === 'rolling') {
    const before = S.sunk.length;
    const hit = stepDiscs(S.discs, dt, S.sunk);
    S.quiet -= dt;
    if (hit > 90 && S.quiet <= 0) {
      S.quiet = 0.05;
      sound.tone(700 + Math.random() * 300, 0.04, 'triangle', Math.min(0.2, hit / 4000));
    }
    for (const d of S.sunk.slice(before)) {
      burst(d.x, d.y, COIN_COLORS[d.kind][0], 14);
      sound.tone(d.kind === STRIKER ? 160 : 520, 0.2, 'sine', 0.3, d.kind === STRIKER ? 80 : 900);
    }
    S.timer += dt;
    if (!moving(S.discs) || S.timer > 12) endShot();
  } else if (!isHuman() && S.phase === 'place') {
    S.timer += dt;
    if (S.timer < 0.6) return;
    planComputer();
  } else if (S.phase === 'show') {
    S.timer += dt;
    if (S.timer > 0.9) shoot();
  } else {
    // Held keys slide the striker or turn the aim
    const side = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const push = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    if (S.phase === 'place' && side) placeStrikerSlide(side * 180 * dt);
    if (S.phase === 'aim') { turnAim(side * 0.55 * dt); S.power = clamp(S.power + push * 0.5 * dt, 0.05, 1); }
  }
}

/** Slides the striker, hopping over any coin in the way. */
function placeStrikerSlide(dx) {
  let x = S.striker.x + dx;
  while (x >= BASE_MIN && x <= BASE_MAX && !freeAt(S.discs, x, S.striker.y)) x += Math.sign(dx) * 2;
  if (x >= BASE_MIN && x <= BASE_MAX) S.striker.x = x;
}

function turnAim(da) {
  S.angle += da;
  if (S.angle > Math.PI) S.angle -= Math.PI * 2;
  if (S.angle < -Math.PI) S.angle += Math.PI * 2;
}

/** Box-Muller: most shots are close to the plan, a few are wide. */
const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(Math.PI * 2 * random());

function planComputer() {
  const best = planShot(S.discs, S.turn, { queenPending: S.queen.pending });
  placeStriker(best.x);
  S.angle = best.angle + gauss() * S.level.err;
  S.power = clamp(best.power * (1 + gauss() * S.level.err), 0.1, 1);
  S.phase = 'show';
  S.timer = 0;
  S.message = 'Black is aiming…';
}

function endShot() {
  for (const d of S.discs) { d.vx = 0; d.vy = 0; }
  const foul = S.sunk.some((d) => d.kind === STRIKER);
  if (foul && S.turn === 0) S.fouls++;
  S.striker.alive = false;
  if (solo()) {
    if (foul) { returnCoin(S.discs, 0); S.message = 'Foul! A coin comes back'; }
    else S.message = S.sunk.length ? 'Pocketed!' : 'Place the striker';
    if (left(S.discs, 0) === 0) { finishSolo(true); return; }
    if (S.shots >= S.level.shots) { finishSolo(false); return; }
  } else {
    const result = resolveShot(S.discs, S.turn, S.queen, S.sunk);
    S.turn = result.turn;
    const who = S.level.two ? `Player ${S.turn + 1} (${S.turn ? 'black' : 'white'})` : S.turn ? 'Black' : 'You';
    S.message = result.message || `${who} to play`;
    if (result.winner !== null) { finishMatch(result.winner); return; }
  }
  S.phase = 'place';
  S.timer = 0;
  S.angle = S.turn === 0 ? -Math.PI / 2 : Math.PI / 2;
  S.power = 0.55;
  placeStriker(300);
}

function starsForSolo(spare, level, hints) {
  if (spare >= level.spare[1] && !hints) return 3;
  return spare >= level.spare[0] ? 2 : 1;
}

function starsForMatch(rivalLeft, level, hints) {
  if (rivalLeft >= level.lead[1] && !hints) return 3;
  return rivalLeft >= level.lead[0] ? 2 : 1;
}

function finishSolo(won) {
  S.phase = 'done';
  const spare = S.level.shots - S.shots;
  const stars = won ? starsForSolo(spare, S.level, S.hints) : 0;
  const sunk = S.level.layout.length - left(S.discs, 0);
  endLevel({ stars, score: sunk * 100 + (won ? spare * 50 : 0), title: won ? 'Board cleared!' : 'Out of shots', reason: `${sunk} of ${S.level.layout.length} coins in ${S.shots} shots` });
}

function finishMatch(winner) {
  S.phase = 'done';
  const rival = left(S.discs, 1 - winner);
  const reason = `${rival} ${winner === 0 ? 'black' : 'white'} coin${rival === 1 ? '' : 's'} left on the board`;
  if (S.level.two) { endLevel({ stars: 1, score: 0, title: `Player ${winner + 1} wins!`, reason }); return; }
  const stars = winner === 0 ? starsForMatch(rival, S.level, S.hints) : 0;
  const pocketed = S.level.coins - left(S.discs, 0);
  endLevel({ stars, score: pocketed * 100 + (stars ? 500 + rival * 100 - S.fouls * 50 : 0), title: stars ? 'You win!' : 'Black wins!', reason });
}

function showHint() {
  if (!canAct()) return;
  const best = planShot(S.discs, S.turn, { solo: solo(), queenPending: S.queen.pending });
  placeStriker(best.x);
  S.angle = best.angle;
  S.power = best.power;
  S.phase = 'aim';
  S.hints++;
  S.message = 'Hint: press Space, or tap Flick';
}

/* ---------- Controls ---------- */
const HINT_BOX = { x: 476, y: 618, w: 108, h: 44 };
const SHOOT_BOX = { x: 476, y: 670, w: 108, h: 44 };
const inside = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  return false;
}

/** A short tap of a key gives a small, exact step; holding it keeps going. */
function onPress(action) {
  if (!canAct()) return;
  if (action === 'fire') { if (S.phase === 'place') toAim(); else shoot(); return; }
  if (action === 'back') { if (S.phase === 'aim') { S.phase = 'place'; S.message = 'Place the striker'; } return; }
  const dir = action === 'right' || action === 'up' ? 1 : -1;
  if (action === 'left' || action === 'right') {
    if (S.phase === 'place') placeStrikerSlide(dir * 4);
    else turnAim(dir * 0.008);
  } else if (S.phase === 'aim') S.power = clamp(S.power + dir * 0.02, 0.05, 1);
}

/** Aim at a point: the direction is towards it and the distance sets the power. */
function aimAt(x, y) {
  const dx = x - S.striker.x;
  const dy = y - S.striker.y;
  const d = Math.hypot(dx, dy);
  if (d < 34) return false;
  S.angle = Math.atan2(dy, dx);
  S.power = clamp((d - 34) / 340, 0.05, 1);
  S.phase = 'aim';
  return true;
}

function onPointer(type, x, y) {
  if (!canAct()) { S.drag = null; return; }
  if (type === 'down') {
    if (inside(x, y, HINT_BOX)) { showHint(); return; }
    if (inside(x, y, SHOOT_BOX)) { shoot(); return; }
    if (y > 600) return;
    if (Math.abs(y - baseY(S.turn)) < 24 && x > BASE_MIN - 30 && x < BASE_MAX + 30) {
      S.drag = 'move';
      S.phase = 'place';
      placeStriker(x);
    } else {
      S.drag = aimAt(x, y) ? 'aim' : null;
    }
  } else if (type === 'move') {
    if (S.drag === 'move') placeStriker(x);
    else if (S.drag === 'aim') aimAt(x, y);
  } else if (type === 'cancel') {
    S.drag = null;
  } else {
    // Releasing near the striker cancels the flick
    if (S.drag === 'aim' && aimAt(x, y)) shoot();
    else if (S.drag === 'aim') S.phase = 'place';
    S.drag = null;
  }
}

function hudValues() {
  if (solo()) return [['Coins left', left(S.discs, 0)], ['Shots left', S.level.shots - S.shots], ['Power', Math.round(S.power * 100) + '%']];
  return [
    [S.level.two ? 'P1 white' : 'Your coins', left(S.discs, 0)],
    [S.level.two ? 'P2 black' : 'Rival', left(S.discs, 1)],
    ['Queen', S.queen.owner !== null ? 'covered' : S.queen.pending !== null ? 'cover!' : 'on board'],
  ];
}

/* ---------------------------------------------------------
   7. Drawing
   --------------------------------------------------------- */
const COIN_COLORS = [['#fbf3df', '#a08a62'], ['#3a302c', '#0e0a09'], ['#d8263f', '#7b0d1f'], ['#2f86b8', '#12455f']];

function drawDisc(c, d) {
  const [face, edge] = COIN_COLORS[d.kind];
  c.fillStyle = 'rgba(40,20,0,.3)';
  circle(c, d.x + 2, d.y + 3, d.r); c.fill();
  c.fillStyle = edge;
  circle(c, d.x, d.y, d.r); c.fill();
  c.fillStyle = face;
  circle(c, d.x, d.y, d.r - 2.5); c.fill();
  c.strokeStyle = d.kind === 1 ? '#8b7a70' : d.kind === 0 ? '#b59c6e' : 'rgba(255,255,255,.75)';
  c.lineWidth = 1.5;
  circle(c, d.x, d.y, d.r * 0.5); c.stroke();
  if (d.kind === QUEEN) { c.fillStyle = '#ffe08a'; circle(c, d.x, d.y, 3.5); c.fill(); }
}

function drawBoard(c) {
  const wood = c.createLinearGradient(0, 0, 600, 600);
  wood.addColorStop(0, '#6e1f2a'); wood.addColorStop(1, '#43111a');
  c.fillStyle = wood;
  c.fillRect(0, 0, 600, 600);
  const birch = c.createLinearGradient(0, MIN, 0, MAX);
  birch.addColorStop(0, '#f1d9a6'); birch.addColorStop(1, '#e4c286');
  c.fillStyle = birch;
  c.fillRect(MIN, MIN, MAX - MIN, MAX - MIN);
  c.strokeStyle = 'rgba(150,100,40,.18)';
  c.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    c.beginPath();
    c.moveTo(MIN, 55 + i * 44);
    c.bezierCurveTo(200, 40 + i * 45, 400, 75 + i * 43, MAX, 52 + i * 44);
    c.stroke();
  }
  // Baselines with their red end circles, one for each side
  c.strokeStyle = '#3b2416';
  c.lineWidth = 2;
  for (let side = 0; side < 4; side++) {
    c.save();
    c.translate(300, 300);
    c.rotate((side * Math.PI) / 2);
    for (const y of [174, 202]) { c.beginPath(); c.moveTo(-140, y); c.lineTo(140, y); c.stroke(); }
    for (const x of [-140, 140]) {
      c.fillStyle = '#b83347';
      circle(c, x, 188, 14); c.fill(); c.stroke();
    }
    c.beginPath(); c.moveTo(-210, 210); c.lineTo(-105, 105); c.stroke();
    c.restore();
  }
  circle(c, 300, 300, 66); c.stroke();
  circle(c, 300, 300, 60); c.stroke();
  c.fillStyle = 'rgba(184,51,71,.35)';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    c.beginPath();
    c.moveTo(300 + Math.cos(a) * 58, 300 + Math.sin(a) * 58);
    c.lineTo(300 + Math.cos(a + 0.25) * 18, 300 + Math.sin(a + 0.25) * 18);
    c.lineTo(300 + Math.cos(a - 0.25) * 18, 300 + Math.sin(a - 0.25) * 18);
    c.closePath(); c.fill();
  }
  for (const [px, py] of POCKETS) {
    c.fillStyle = '#c59a45'; circle(c, px, py, POCKET_R + 4); c.fill();
    c.fillStyle = '#160d08'; circle(c, px, py, POCKET_R); c.fill();
  }
}

/** Distance along the aim line until the striker would touch a coin or a cushion. */
function aimLength(discs, x, y, angle) {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  let best = 2000;
  if (ux > 0) best = Math.min(best, (MAX - STRIKER_R - x) / ux);
  if (ux < 0) best = Math.min(best, (MIN + STRIKER_R - x) / ux);
  if (uy > 0) best = Math.min(best, (MAX - STRIKER_R - y) / uy);
  if (uy < 0) best = Math.min(best, (MIN + STRIKER_R - y) / uy);
  for (const d of discs) {
    if (!d.alive || d.kind === STRIKER) continue;
    const along = (d.x - x) * ux + (d.y - y) * uy;
    const off = Math.abs((d.x - x) * uy - (d.y - y) * ux);
    const reach = d.r + STRIKER_R;
    if (along > 0 && off < reach) best = Math.min(best, along - Math.sqrt(reach * reach - off * off));
  }
  return Math.max(0, best);
}

function drawAim(c) {
  const { x, y } = S.striker;
  const full = aimLength(S.discs, x, y, S.angle);
  const length = Math.min(full, isHuman() ? S.level.guide : 120);
  const ex = x + Math.cos(S.angle) * length;
  const ey = y + Math.sin(S.angle) * length;
  c.strokeStyle = 'rgba(20,70,55,.85)';
  c.lineWidth = 3;
  c.setLineDash([9, 7]);
  c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
  c.setLineDash([]);
  if (length === full) { c.lineWidth = 2; circle(c, ex, ey, STRIKER_R); c.stroke(); }
  c.strokeStyle = `hsl(${(1 - S.power) * 120}, 75%, 40%)`;
  c.lineWidth = 5;
  c.beginPath(); c.arc(x, y, STRIKER_R + 6, -Math.PI / 2, -Math.PI / 2 + S.power * Math.PI * 2); c.stroke();
}

function drawGame(c, time) {
  drawBoard(c);
  for (const d of S.discs) if (d.alive && d !== S.striker) drawDisc(c, d);
  if (S.phase === 'aim' || S.phase === 'show') drawAim(c);
  if (S.striker.alive) {
    drawDisc(c, S.striker);
    if (S.phase === 'place' && isHuman()) {
      const bob = reduceMotion ? 0 : Math.sin(time * 4) * 2;
      c.strokeStyle = '#1d6b56'; c.lineWidth = 3;
      circle(c, S.striker.x, S.striker.y, STRIKER_R + 5 + bob); c.stroke();
    }
  }

  c.fillStyle = '#0f3029';
  c.fillRect(0, 600, W, 120);
  c.textAlign = 'center';
  c.fillStyle = '#f4ecd8';
  c.font = 'bold 18px ' + INFO.font;
  c.fillText(S.message, 236, 641, 450);
  c.font = '13px ' + INFO.font;
  c.fillText('Power', 236, 670);
  c.fillStyle = 'rgba(244,236,216,.2)';
  roundRect(c, 76, 682, 320, 14, 7); c.fill();
  c.fillStyle = `hsl(${(1 - S.power) * 120}, 70%, 55%)`;
  roundRect(c, 76, 682, Math.max(14, 320 * S.power), 14, 7); c.fill();
  for (const [box, label, color] of [[HINT_BOX, 'Hint (H)', '#dfc596'], [SHOOT_BOX, 'Flick', '#e06a4a']]) {
    c.globalAlpha = canAct() ? 1 : 0.4;
    c.fillStyle = color;
    roundRect(c, box.x, box.y, box.w, box.h, 10); c.fill();
    c.fillStyle = '#20120c';
    c.font = 'bold 17px ' + INFO.font;
    c.fillText(label, box.x + box.w / 2, box.y + 28);
  }
  c.globalAlpha = 1;
}

/* ---------------------------------------------------------
   8. Saving: unlocked level, stars and best score per level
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
   9. Screens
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
   10. Input: keyboard, on-screen buttons and the canvas itself
   keys.left, keys.fire … are true while held down
   --------------------------------------------------------- */
const keys = { left: false, right: false, up: false, down: false, fire: false, back: false };
const KEY_MAP = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
  ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ' ': 'fire', Enter: 'fire', Backspace: 'back',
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
   11. Canvas size: as large as fits, sharp on high-density screens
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
   12. Main loop: the rules always move in equal steps of 1/120 s,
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
   13. Start-up
   --------------------------------------------------------- */
loadProgress();
updateSoundButtons();
setupLevel(LEVELS[0]);     // a first scene to show behind the menu
resize();
showMenu();
requestAnimationFrame(frame);
