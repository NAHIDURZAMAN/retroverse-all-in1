/* =========================================================
   137 · TAVERN DARTS: game.js
   Six ways to play darts, against regulars or a friend.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the board and the rules
             → computer player → turns → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 760;
const INFO = { id: 'tavern-darts', font: 'Georgia, serif' };

/* ---------------------------------------------------------
   Levels
   mode: countup · clock · x01 · cricket
   spread: how far the opponent's darts stray (bigger = weaker)
   par2 / par3: win within this many of your darts (race games)
   or score this many points (count-up) for 2 and 3 stars
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Round', text: 'Count-Up: five turns of three darts. The highest total wins.', mode: 'countup', rounds: 5, rival: 'Old Pip', spread: 80, par2: 250, par3: 400 },
  { name: 'Round the Board', text: 'Hit 1, then 2, and so on up to 10, then the bull. Any part of the number counts.', mode: 'clock', last: 10, rival: 'Nettie', spread: 48, par2: 24, par3: 17 },
  { name: 'Three-Oh-One', text: 'Start on 301 and count down to exactly zero. Go past it and the turn is bust.', mode: 'x01', start: 301, rival: 'Barnaby', spread: 42, par2: 30, par3: 18 },
  { name: 'Full House Night', text: 'Count-Up again, eight turns, and a steadier opponent.', mode: 'countup', rounds: 8, rival: 'Marigold', spread: 34, par2: 450, par3: 700 },
  { name: 'All the Numbers', text: 'Round the Clock: every number from 1 to 20, then the bull.', mode: 'clock', last: 20, rival: 'Old Pip the sharp', spread: 30, par2: 45, par3: 32 },
  { name: 'Finish on a Double', text: '301, but the dart that reaches zero must be a double (the thin outer ring) or the middle of the bull.', mode: 'x01', start: 301, doubleOut: true, rival: 'Tobias', spread: 27, par2: 30, par3: 19 },
  { name: 'Cricket Evening', text: 'Own 20 down to 15 and the bull with three marks each. Score on numbers your rival has not closed.', mode: 'cricket', rival: 'Ingrid', spread: 25, par2: 36, par3: 24 },
  { name: 'The Long Game', text: '501 counting down, any dart may finish.', mode: 'x01', start: 501, rival: 'Captain Rudge', spread: 19, par2: 36, par3: 24 },
  { name: 'Cricket Cup', text: 'Cricket against one of the best in the house.', mode: 'cricket', rival: 'Widow Fenn', spread: 16, par2: 33, par3: 22 },
  { name: 'Champion of the Tavern', text: '501, finishing on a double, against the house champion.', mode: 'x01', start: 501, doubleOut: true, rival: 'Big Aldous', spread: 13, par2: 36, par3: 24 },
];
/* A free match is built from the choices on its setup screen */
const EXTRA = { name: 'Free match', score: false, level: null };
const starRules = (l) => (l.mode === 'countup'
  ? [`Beat ${l.rival}`, `Win with ${l.par2} points or more`, `Win with ${l.par3} points or more`]
  : [`Beat ${l.rival}`, `Win using ${l.par2} darts or fewer`, `Win using ${l.par3} darts or fewer`]);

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
   The board. Sizes are in game units from the middle of the board.
   --------------------------------------------------------- */
const BX = 320;
const BY = 385;
const R = 232;                                    // outside of the double ring
const RING = { bull: 0.055, outer: 0.125, trebleIn: 0.55, trebleOut: 0.65, doubleIn: 0.9 };
const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];   // clockwise from the top
const SLICE = Math.PI / 10;

/** What a dart at (x, y) has hit. mult 0 means off the board. */
function hitAt(x, y) {
  const d = Math.hypot(x - BX, y - BY) / R;
  if (d > 1) return { n: 0, mult: 0, points: 0 };
  if (d <= RING.bull) return { n: 25, mult: 2, points: 50 };
  if (d <= RING.outer) return { n: 25, mult: 1, points: 25 };
  const angle = Math.atan2(x - BX, BY - y);        // 0 at the top, growing clockwise
  const n = ORDER[((Math.round(angle / SLICE) % 20) + 20) % 20];
  const mult = d >= RING.doubleIn ? 2 : d >= RING.trebleIn && d <= RING.trebleOut ? 3 : 1;
  return { n, mult, points: n * mult };
}

/** The point to aim at for a number. ring: 1 single, 2 double, 3 treble. */
function pointFor(n, ring = 1) {
  if (n === 25) return { x: BX, y: BY };
  const a = ORDER.indexOf(n) * SLICE;
  const d = R * (ring === 3 ? (RING.trebleIn + RING.trebleOut) / 2 : ring === 2 ? (RING.doubleIn + 1) / 2 : (RING.trebleOut + RING.doubleIn) / 2);
  return { x: BX + Math.sin(a) * d, y: BY - Math.cos(a) * d };
}

function hitName(hit) {
  if (!hit.mult) return 'Miss';
  if (hit.n === 25) return hit.mult === 2 ? 'Bullseye' : 'Outer bull';
  return (hit.mult === 3 ? 'Treble ' : hit.mult === 2 ? 'Double ' : '') + hit.n;
}

/* ---------------------------------------------------------
   Rules. A match "m" holds the scores; addDart() changes it and
   says what happened. Nothing here draws or makes a sound.
   --------------------------------------------------------- */
const CRICKET = [20, 19, 18, 17, 16, 15, 25];
const MODE_NAMES = { countup: 'Count-Up', clock: 'Round the Clock', x01: 'Countdown', cricket: 'Cricket' };

function newMatch(level) {
  const player = () => ({ score: level.mode === 'x01' ? level.start : 0, marks: CRICKET.map(() => 0), at: 1, thrown: 0, total: 0 });
  return { level, players: [player(), player()], p: 0, round: 1, darts: [], turnStart: 0, over: false, winner: -1 };
}

/** Round the Clock: 1 … last, then the bull (25). After the bull you are done (26). */
const nextTarget = (at, last) => (at === 25 ? 26 : at >= last ? 25 : at + 1);
const roundLimit = (level) => (level.mode === 'countup' ? level.rounds : level.mode === 'clock' ? 40 : level.mode === 'cricket' ? 30 : 35);

const closedAll = (pl) => pl.marks.every((k) => k >= 3);
const marksTotal = (pl) => pl.marks.reduce((a, b) => a + b, 0);

/** How well someone is doing, when the turns run out (bigger is better). */
function standing(level, pl) {
  if (level.mode === 'x01') return -pl.score;
  if (level.mode === 'clock') return pl.at === 26 ? 100 : pl.at === 25 ? level.last + 1 : pl.at;
  if (level.mode === 'cricket') return pl.score * 100 + marksTotal(pl);
  return pl.score;
}

function decide(m) {
  const a = standing(m.level, m.players[0]);
  const b = standing(m.level, m.players[1]);
  m.over = true;
  m.winner = a === b ? -1 : a > b ? 0 : 1;
}

function addDart(m, hit) {
  const L = m.level;
  const me = m.players[m.p];
  const them = m.players[1 - m.p];
  const out = { bust: false, turnOver: false, note: hitName(hit) };
  if (!m.darts.length) m.turnStart = me.score;
  m.darts.push(hit);
  me.thrown++;

  if (L.mode === 'countup') {
    me.score += hit.points;
  } else if (L.mode === 'x01') {
    const left = me.score - hit.points;
    if (left < 0 || (L.doubleOut && (left === 1 || (left === 0 && hit.mult !== 2)))) {
      me.score = m.turnStart;
      out.bust = true;
      out.note = 'Bust!';
    } else {
      me.score = left;
      if (left === 0) { m.over = true; m.winner = m.p; }
    }
  } else if (L.mode === 'clock') {
    if (hit.mult && hit.n === me.at) {
      me.at = nextTarget(me.at, L.last);
      out.note = hitName(hit) + ' ✓';
      if (me.at === 26) { m.over = true; m.winner = m.p; }
    }
  } else {
    const i = CRICKET.indexOf(hit.n);
    let marks = 0;
    let points = 0;
    for (let k = 0; i >= 0 && k < hit.mult; k++) {
      if (me.marks[i] < 3) { me.marks[i]++; marks++; }
      else if (them.marks[i] < 3) { me.score += hit.n; points += hit.n; }
    }
    if (points) out.note += ' +' + points;
    else if (marks) out.note += ' ✓';
    if (closedAll(me) && me.score >= them.score) { m.over = true; m.winner = m.p; }
  }
  if (!m.over && (out.bust || m.darts.length === 3)) out.turnOver = true;
  return out;
}

/** Passes the darts to the other player. */
function nextTurn(m) {
  m.darts = [];
  if (m.p === 1) {
    if (m.round >= roundLimit(m.level)) { decide(m); return; }
    m.round++;
  }
  m.p = 1 - m.p;
}

/* ---------------------------------------------------------
   Computer player: first choose what to aim at, then throw with
   some scatter. A weaker player scatters more.
   --------------------------------------------------------- */
function x01Target(left, doubleOut, spread) {
  if (doubleOut) {
    if (left === 50) return { n: 25, ring: 2 };
    if (left <= 40 && left % 2 === 0) return { n: left / 2, ring: 2 };
    if (left < 40) return { n: left % 32 < 20 && left > 32 ? left % 32 : 1, ring: 1 };   // leave an even number
    if (left <= 60) return { n: clamp(left - 32, 1, 20), ring: 1 };                      // leave 32
  } else {
    if (left <= 20) return { n: left, ring: 1 };
    if (left === 25 || left === 50) return { n: 25, ring: left / 25 };
    if (left <= 40 && left % 2 === 0 && spread < 22) return { n: left / 2, ring: 2 };
    if (left <= 60 && left % 3 === 0 && spread < 22) return { n: left / 3, ring: 3 };
    if (left <= 40) return { n: clamp(left - 20, 1, 20), ring: 1 };
  }
  // A big score still to go: the treble 20 for good players, the middle for shaky ones
  return spread > 30 ? { n: 25, ring: 1 } : { n: 20, ring: 3 };
}

function chooseTarget(m, spread) {
  const L = m.level;
  const me = m.players[m.p];
  const them = m.players[1 - m.p];
  if (L.mode === 'x01') return x01Target(me.score, L.doubleOut, spread);
  if (L.mode === 'clock') return { n: me.at, ring: 1 };
  if (L.mode === 'cricket') {
    const ring = (n) => (n === 25 ? 2 : spread < 30 ? 3 : 1);
    const open = CRICKET.find((n, i) => me.marks[i] < 3);
    const scoring = CRICKET.find((n, i) => me.marks[i] >= 3 && them.marks[i] < 3);
    // Score first when behind, otherwise keep closing
    const n = scoring !== undefined && (me.score < them.score || open === undefined) ? scoring : open !== undefined ? open : 25;
    return { n, ring: ring(n) };
  }
  return spread > 30 ? { n: 25, ring: 1 } : { n: 20, ring: 3 };
}

/** A bell-shaped random number, mostly between -2 and 2. */
const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

function scatter(point, spread) {
  return { x: point.x + gauss() * spread, y: point.y + gauss() * spread };
}

/* ---------------------------------------------------------
   Turns. S holds everything about the match being played.
   Your throw: the ring round the sight breathes in and out; the
   dart lands somewhere inside it, so let go when it is small.
   --------------------------------------------------------- */
const RING_MIN = 15;
const RING_MAX = 60;
const PULSE = 1.5;          // seconds for the ring to shrink and grow again
const FLIGHT = 0.28;

let S = null;

const ringSize = (held) => RING_MIN + (RING_MAX - RING_MIN) * (0.5 + 0.5 * Math.cos(held / PULSE * Math.PI * 2));
const swayAt = (t) => ({ x: 6 * (Math.sin(t * 1.9) + 0.5 * Math.sin(t * 3.3 + 2)), y: 6 * (Math.cos(t * 1.4) + 0.5 * Math.sin(t * 2.7)) });

function setupLevel(level) {
  S = {
    level, match: newMatch(level), phase: 'aim', clock: 0, aim: { x: BX, y: BY }, draw: null, held: 0,
    pointerId: null, flight: null, stuck: [], wait: 0.9, note: '', moved: 0, message: '',
  };
  announce();
}

const isAI = () => !S.level.two && S.match.p === 1;
const nameOf = (p) => (S.level.two ? 'Player ' + (p + 1) : p === 0 ? 'You' : S.level.rival);

/** What the player at the oche should do now. */
function announce() {
  const m = S.match;
  const who = nameOf(m.p);
  const pl = m.players[m.p];
  const goal = m.level.mode === 'clock' ? `: hit ${pl.at === 25 ? 'the bull' : pl.at}` :
    m.level.mode === 'x01' ? `: ${pl.score} to go` : '';
  S.message = isAI() ? who + ' is throwing…' : (S.level.two ? who : 'Your turn') + goal;
}

function startDraw(how) {
  if (S.draw || S.phase !== 'aim' || isAI()) return false;
  S.draw = how;
  S.held = 0;
  return true;
}

function cancelDraw() {
  S.draw = null;
  S.held = 0;
}

function launch(to) {
  S.flight = { t: 0, to };
  S.phase = 'flight';
  cancelDraw();
  sound.noise(0.08, 0.18, 3200);
}

/** Lets your dart go: somewhere inside the ring. */
function loose() {
  if (!S.draw) return false;
  const sway = swayAt(S.clock);
  const size = ringSize(S.held);
  let dx = gauss() * size * 0.55;
  let dy = gauss() * size * 0.55;
  const far = Math.hypot(dx, dy) / size;
  if (far > 1) { dx /= far; dy /= far; }
  launch({ x: S.aim.x + sway.x + dx, y: S.aim.y + sway.y + dy });
  return true;
}

function land() {
  const m = S.match;
  const { to } = S.flight;
  S.flight = null;
  const hit = hitAt(to.x, to.y);
  const player = m.p;
  const out = addDart(m, hit);
  S.stuck.push({ x: to.x, y: to.y, p: player });
  S.note = out.note;
  if (!hit.mult) sound.tone(150, 0.15, 'sine', 0.2, 80);
  else {
    sound.noise(0.07, 0.5, 600);
    if (hit.mult > 1) sound.tone(hit.mult === 3 ? 988 : 784, 0.2, 'triangle', 0.16, 0, 0.05);
  }
  burst(to.x, to.y, hit.mult > 1 ? '#ffd76a' : '#e8d2ac', hit.mult > 1 ? 16 : 5, 100);
  floatText(out.note, clamp(to.x, 60, W - 60), clamp(to.y - 18, 60, H - 40), out.bust ? '#ff9a8a' : '#fff3cf');
  if (out.bust) sound.lose();
  if (m.over) { S.phase = 'done'; S.wait = 0.8; return; }
  if (out.turnOver) {
    S.phase = 'show';
    S.wait = 1.3;
    const sum = m.darts.reduce((a, d) => a + d.points, 0);
    S.message = out.bust ? `${nameOf(player)}: bust, the score goes back` : `${nameOf(player)} threw ${m.darts.map(hitName).join(', ')}` + (m.level.mode === 'countup' || m.level.mode === 'x01' ? ` = ${sum}` : '');
  } else {
    S.phase = 'aim';
    S.wait = 0.7;
    announce();
  }
}

/** 1 star for winning, then fewer darts (or more points in Count-Up). */
function starsFor(level, won, darts, points) {
  if (!won) return 0;
  const good = (goal) => (level.mode === 'countup' ? points >= goal : darts <= goal);
  return good(level.par3) ? 3 : good(level.par2) ? 2 : 1;
}

function scoreLine(m) {
  const [a, b] = m.players;
  if (m.level.mode === 'x01') return `${nameOf(0)} ${a.score} left : ${b.score} left ${nameOf(1)}`;
  if (m.level.mode === 'clock') {
    const reached = (pl) => (pl.at === 26 ? 'finished' : 'on ' + (pl.at === 25 ? 'the bull' : pl.at));
    return `${nameOf(0)} ${reached(a)} · ${nameOf(1)} ${reached(b)}`;
  }
  return `${nameOf(0)} ${a.score} : ${b.score} ${nameOf(1)}`;
}

function finishMatch() {
  const m = S.match;
  const me = m.players[0];
  const won = m.winner === 0;
  const reason = scoreLine(m);
  if (S.level.two) {
    endLevel({ stars: 1, score: 0, title: m.winner < 0 ? 'A draw!' : nameOf(m.winner) + ' wins!', reason });
    return;
  }
  const stars = game.extra ? (won ? 1 : 0) : starsFor(S.level, won, me.thrown, me.score);
  const score = !won ? 0 : S.level.mode === 'countup' ? me.score : Math.max(10, 1500 - me.thrown * 10);
  endLevel({
    stars, score,
    title: won ? 'You win!' : m.winner < 0 ? 'A draw!' : S.level.rival + ' wins!',
    reason: reason + ` · you threw ${me.thrown} darts`,
  });
}

function updateGame(dt) {
  S.clock += dt;
  const vx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const vy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (vx || vy) {
    S.moved += dt;
    const speed = Math.min(260, 40 + S.moved * 300);
    moveAim(S.aim.x + vx * speed * dt, S.aim.y + vy * speed * dt);
  } else S.moved = 0;

  if (S.phase === 'flight') {
    S.flight.t += dt;
    if (S.flight.t >= FLIGHT) land();
    return;
  }
  if (S.phase === 'done') {
    if ((S.wait -= dt) <= 0) finishMatch();
    return;
  }
  if (S.phase === 'show') {
    if ((S.wait -= dt) <= 0) endShow();
    return;
  }
  if (isAI()) {
    if ((S.wait -= dt) <= 0) {
      const t = chooseTarget(S.match, S.level.spread);
      launch(scatter(pointFor(t.n, t.ring), S.level.spread));
    }
    return;
  }
  if (S.draw) {
    if (S.draw === 'key' && !keys.fire) { loose(); return; }
    S.held += dt;
  }
}

/** Takes the darts out of the board and starts the next turn. */
function endShow() {
  nextTurn(S.match);
  S.stuck = [];
  if (S.match.over) { finishMatch(); return; }
  S.phase = 'aim';
  S.wait = 0.9;
  S.note = '';
  announce();
  sound.tone(440, 0.1, 'triangle', 0.12);
}

function moveAim(x, y) {
  S.aim.x = clamp(x, BX - R - 20, BX + R + 20);
  S.aim.y = clamp(y, BY - R - 20, BY + R + 20);
}

/* ---------- Controls ---------- */
function onKey() { return false; }

function onPress(action) {
  if (action === 'fire') {
    if (S.phase === 'show') endShow();
    else startDraw('key');
  } else if (!isAI()) moveAim(S.aim.x + (action === 'right' ? 4 : action === 'left' ? -4 : 0), S.aim.y + (action === 'down' ? 4 : action === 'up' ? -4 : 0));
}

/** A mouse points straight at a spot; a finger drags the sight, so it never hides it. */
let dragFrom = null;
function onPointer(type, x, y, pointerType, id) {
  if (type === 'down') {
    if (S.phase === 'show') { endShow(); return; }
    if (isAI()) return;
    S.pointerId = id;
    dragFrom = { x, y };
    if (pointerType !== 'touch') moveAim(x, y);
    startDraw('pointer');
  } else if (type === 'move') {
    if (isAI()) return;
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

function onRelease() {
  dragFrom = null;
  if (S) cancelDraw();
}

/* ---------- The free match setup screen ---------- */
const CHOICES = {
  mode: [['301', '301'], ['501', '501'], ['701', '701'], ['cricket', 'Cricket'], ['clock', 'Clock'], ['countup', 'Count-Up']],
  finish: [['straight', 'Any dart'], ['double', 'Double out']],
  rival: [['two', '2 players'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']],
};
const setup = { mode: '301', finish: 'straight', rival: 'two' };
const RIVALS = { easy: ['Nettie', 45], medium: ['Tobias', 27], hard: ['Big Aldous', 16] };

function matchFromSetup() {
  const x01 = Number(setup.mode) > 0;
  const rival = RIVALS[setup.rival];
  return {
    name: 'Free match',
    mode: x01 ? 'x01' : setup.mode,
    start: x01 ? Number(setup.mode) : 0,
    doubleOut: x01 && setup.finish === 'double',
    rounds: 8, last: 20,
    two: !rival, rival: rival ? rival[0] : 'Player 2', spread: rival ? rival[1] : 0,
  };
}

function showSetup() {
  for (const key of Object.keys(CHOICES)) {
    const box = $('choose-' + key);
    box.textContent = '';
    for (const [value, label] of CHOICES[key]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.value = value;
      b.textContent = label;
      b.setAttribute('aria-pressed', String(setup[key] === value));
      b.addEventListener('click', () => {
        sound.init();
        sound.click();
        setup[key] = value;
        for (const other of box.children) other.setAttribute('aria-pressed', String(other === b));
        $('row-finish').classList.toggle('hidden', !(Number(setup.mode) > 0));
      });
      box.appendChild(b);
    }
  }
  $('row-finish').classList.toggle('hidden', !(Number(setup.mode) > 0));
  showScreen('setup');
}

function startMatch() {
  EXTRA.level = matchFromSetup();
  startExtra();
  const L = EXTRA.level;
  $('hud-level').textContent = (L.mode === 'x01' ? L.start : MODE_NAMES[L.mode]) + (L.two ? ' · 2 players' : ' · vs ' + L.rival);
}

function hudValues() {
  const m = S.match;
  const value = (pl) => (m.level.mode === 'clock' ? (pl.at === 26 ? '✓' : pl.at === 25 ? 'Bull' : pl.at) : pl.score);
  const short = (p) => (S.level.two ? 'P' + (p + 1) : p === 0 ? 'You' : 'Rival');
  return [[short(0), value(m.players[0])], [short(1), value(m.players[1])], ['Round', `${m.round}/${roundLimit(m.level)}`]];
}

/* ---------------------------------------------------------
   Drawing: a dartboard on a plank wall, with chalk scores
   --------------------------------------------------------- */
const PLAYER_COLORS = ['#ffd23f', '#6fd3e8'];

function drawWall(c) {
  c.fillStyle = '#4a2a17';
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? '#553019' : '#4d2c18';
    c.fillRect(i * 80, 0, 80, H);
    c.fillStyle = 'rgba(0,0,0,.35)';
    c.fillRect(i * 80, 0, 3, H);
  }
  const lamp = c.createRadialGradient(BX, BY - 60, 40, BX, BY, 460);
  lamp.addColorStop(0, 'rgba(255,200,110,.3)'); lamp.addColorStop(1, 'rgba(0,0,0,.45)');
  c.fillStyle = lamp;
  c.fillRect(0, 0, W, H);
}

function wedge(c, i, inner, outer, color) {
  const a = i * SLICE - Math.PI / 2;
  c.fillStyle = color;
  c.beginPath();
  c.arc(BX, BY, outer * R, a - SLICE / 2, a + SLICE / 2);
  c.arc(BX, BY, inner * R, a + SLICE / 2, a - SLICE / 2, true);
  c.closePath();
  c.fill();
}

function drawBoard(c) {
  c.fillStyle = 'rgba(0,0,0,.45)';
  circle(c, BX + 6, BY + 10, R * 1.22); c.fill();
  c.fillStyle = '#17120f';
  circle(c, BX, BY, R * 1.22); c.fill();
  for (let i = 0; i < 20; i++) {
    const dark = i % 2 === 0;
    wedge(c, i, RING.outer, 1, dark ? '#231c18' : '#ead9b0');
    wedge(c, i, RING.trebleIn, RING.trebleOut, dark ? '#b83227' : '#1f7a55');
    wedge(c, i, RING.doubleIn, 1, dark ? '#b83227' : '#1f7a55');
  }
  c.fillStyle = '#1f7a55';
  circle(c, BX, BY, RING.outer * R); c.fill();
  c.fillStyle = '#b83227';
  circle(c, BX, BY, RING.bull * R); c.fill();
  // The wires
  c.strokeStyle = 'rgba(225,225,215,.75)';
  c.lineWidth = 1.2;
  for (const k of [RING.bull, RING.outer, RING.trebleIn, RING.trebleOut, RING.doubleIn, 1]) { circle(c, BX, BY, k * R); c.stroke(); }
  c.beginPath();
  for (let i = 0; i < 20; i++) {
    const a = i * SLICE + SLICE / 2;
    c.moveTo(BX + Math.sin(a) * RING.outer * R, BY - Math.cos(a) * RING.outer * R);
    c.lineTo(BX + Math.sin(a) * R, BY - Math.cos(a) * R);
  }
  c.stroke();
  c.fillStyle = '#f4ead2';
  c.font = 'bold 24px ' + INFO.font;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  ORDER.forEach((n, i) => c.fillText(n, BX + Math.sin(i * SLICE) * R * 1.11, BY - Math.cos(i * SLICE) * R * 1.11));
  c.textBaseline = 'alphabetic';
}

/** Glows on the part of the board that helps the player now. */
function drawWanted(c) {
  const m = S.match;
  if (m.level.mode !== 'clock' || S.phase === 'done' || m.players[m.p].at > 25) return;
  const n = m.players[m.p].at;
  c.strokeStyle = '#ffe45c';
  c.lineWidth = 4;
  if (n === 25) { circle(c, BX, BY, RING.outer * R + 2); c.stroke(); return; }
  const a = ORDER.indexOf(n) * SLICE - Math.PI / 2;
  c.beginPath();
  c.arc(BX, BY, R, a - SLICE / 2, a + SLICE / 2);
  c.arc(BX, BY, RING.outer * R, a + SLICE / 2, a - SLICE / 2, true);
  c.closePath();
  c.stroke();
}

function drawDart(c, x, y, color, scale = 1) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.rotate(-0.6);
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(0,0,0,.4)';
  c.lineWidth = 4;
  c.beginPath(); c.moveTo(2, 4); c.lineTo(12, 30); c.stroke();
  c.strokeStyle = '#d8d8d8';
  c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 12); c.stroke();
  c.strokeStyle = '#8b8f98';
  c.lineWidth = 6;
  c.beginPath(); c.moveTo(0, 12); c.lineTo(0, 24); c.stroke();
  c.fillStyle = color;
  c.beginPath(); c.moveTo(0, 24); c.lineTo(10, 34); c.lineTo(9, 44); c.lineTo(0, 37); c.lineTo(-9, 44); c.lineTo(-10, 34); c.closePath(); c.fill();
  c.restore();
  c.fillStyle = '#fff';
  circle(c, x, y, 2.5 * scale); c.fill();
}

function chalk(c, text, x, y, size, color = '#f1ede0', max) {
  c.fillStyle = color;
  c.font = size + 'px ' + INFO.font;
  c.fillText(text, x, y, max);
}

/** The slate at the top: both scores, and the marks in Cricket. */
function drawSlate(c) {
  const m = S.match;
  c.textAlign = 'center';
  c.fillStyle = '#23302a';
  roundRect(c, 14, 10, W - 28, 84, 12); c.fill();
  c.strokeStyle = '#8a5a2e';
  c.lineWidth = 5;
  c.stroke();
  for (let p = 0; p < 2; p++) {
    const x = p === 0 ? 112 : W - 112;
    const pl = m.players[p];
    chalk(c, (m.p === p ? '▸ ' : '') + nameOf(p), x, 35, 18, PLAYER_COLORS[p], 180);
    const big = m.level.mode === 'clock' ? (pl.at === 26 ? 'Done!' : pl.at === 25 ? 'Bull' : 'Next ' + pl.at) : String(pl.score);
    chalk(c, big, x, 77, 36);
  }
  if (m.level.mode === 'cricket') {
    CRICKET.forEach((n, i) => {
      const x = 224 + i * 32;
      chalk(c, n === 25 ? 'B' : String(n), x, 48, 17, '#ffe9a8');
      for (let p = 0; p < 2; p++) {
        const k = m.players[p].marks[i];
        chalk(c, ['·', '╱', '✕', '⊗'][k], x, p === 0 ? 66 : 85, 18, PLAYER_COLORS[p]);
      }
    });
  } else {
    const title = m.level.mode === 'x01' ? m.level.start + (m.level.doubleOut ? ' · double out' : '') : MODE_NAMES[m.level.mode];
    chalk(c, title, BX, 44, 19, '#ffe9a8', 220);
    chalk(c, `Round ${m.round} of ${roundLimit(m.level)}`, BX, 72, 16, '#f1ede0');
  }
}

function drawSight(c) {
  if (isAI() || S.phase !== 'aim') return;
  const sway = swayAt(S.clock);
  const x = S.aim.x + sway.x;
  const y = S.aim.y + sway.y;
  const size = S.draw ? ringSize(S.held) : RING_MAX;
  for (const [color, width] of [['rgba(0,0,0,.8)', 5], [S.draw && size < 26 ? '#7dff8a' : '#ffffff', 2.5]]) {
    c.strokeStyle = color;
    c.lineWidth = width;
    circle(c, x, y, size); c.stroke();
    c.beginPath();
    c.moveTo(x - 8, y); c.lineTo(x + 8, y);
    c.moveTo(x, y - 8); c.lineTo(x, y + 8);
    c.stroke();
  }
}

function drawGame(c) {
  drawWall(c);
  drawBoard(c);
  drawWanted(c);
  drawSlate(c);
  for (const d of S.stuck) drawDart(c, d.x, d.y, PLAYER_COLORS[d.p]);
  if (S.flight) {
    const k = clamp(S.flight.t / FLIGHT, 0, 1);
    drawDart(c, lerp(BX + 120, S.flight.to.x, k), lerp(H - 40, S.flight.to.y, k) - Math.sin(k * Math.PI) * 60, PLAYER_COLORS[S.match.p], 2.2 - 1.2 * k);
  }
  drawSight(c);

  // Darts still in the hand, and the last word
  c.textAlign = 'center';
  const left = 3 - S.match.darts.length - (S.flight ? 1 : 0);
  if (S.phase === 'aim' || S.phase === 'flight') {
    for (let i = 0; i < left; i++) drawDart(c, 30 + i * 30, 650, PLAYER_COLORS[S.match.p]);
  }
  c.fillStyle = 'rgba(20,12,8,.75)';
  roundRect(c, 20, H - 58, W - 40, 44, 22); c.fill();
  chalk(c, S.message, BX, H - 30, 19, '#fff0cc', W - 80);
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
  else if (game.state === 'levels' || game.state === 'setup') showMenu();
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
bind('extra-btn', showSetup);
bind('setup-start', startMatch);
bind('setup-back', showMenu);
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
