/* =========================================================
   99 · SUNSET BACKGAMMON: game.js
   Backgammon on the harbour wall, against Captain Pim the
   pelican or a friend. No money and no betting: just the race.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 levels · 2 helpers, sound, effects · 3 rules (pure)
             4 computer player · 5 turns and controls · 6 drawing
             7 saving, screens, input and the main loop
   ========================================================= */
'use strict';

// The canvas size depends on the screen: wide, or turned upright for phones
let W = 900;
let H = 660;
const INFO = { id: 'sunset-backgammon', font: '"Gill Sans", "Trebuchet MS", sans-serif' };

/* ---------------------------------------------------------
   1. Levels
   mine / theirs: { point: checkers }, each counted from that side's own
   end (1 = last point before home, 24 = farthest, 25 = the bar)
   skill: 0 races only, 1 minds its blots, 2 builds points, 3 also looks ahead
   slip: chance of a random turn · noise: how unsure its judgement is
   keep: pips the rival must still have for the second and third star
   --------------------------------------------------------- */
const START = { 24: 2, 13: 5, 8: 3, 6: 5 };
const LEVELS = [
  { name: 'Last Stretch', text: 'Everyone is nearly home. Roll, then bear your checkers off the board.',
    mine: { 6: 3, 5: 3, 4: 3, 3: 3, 2: 3 }, theirs: { 6: 6, 5: 5, 4: 4 }, skill: 0, slip: 0.6, noise: 8, keep: [8, 18] },
  { name: 'Homeward Tide', text: 'A pure race: nobody can hit any more. Bring them all home, then off.',
    mine: { 9: 4, 8: 4, 6: 4, 4: 3 }, theirs: { 11: 4, 9: 4, 7: 4, 5: 3 }, skill: 0, slip: 0.45, noise: 6, keep: [20, 40] },
  { name: 'Open Water', text: 'The full game. A lone checker can be hit and sent to the bar.', mine: START, theirs: START, skill: 0, slip: 0.3, noise: 6, keep: [30, 70] },
  { name: 'Three Little Boats', text: 'A short, wild game with three checkers each. Anything can happen.',
    mine: { 24: 1, 23: 1, 22: 1 }, theirs: { 24: 1, 23: 1, 22: 1 }, skill: 1, slip: 0.3, noise: 5, keep: [10, 25] },
  { name: 'Fair Wind', text: 'Your two back checkers have already sailed forward. Press the advantage.',
    mine: { 18: 2, 13: 5, 8: 3, 6: 5 }, theirs: START, skill: 1, slip: 0.2, noise: 4, keep: [40, 80] },
  { name: 'Man Overboard', text: 'You begin with two checkers on the bar. Get them back in first.',
    mine: { 25: 2, 13: 5, 8: 3, 6: 5 }, theirs: START, skill: 1, slip: 0.15, noise: 3, keep: [25, 60] },
  { name: 'Sea Wall', text: 'Pim now builds points to block your way. Do not leave stragglers.', mine: START, theirs: START, skill: 2, slip: 0.12, noise: 3, keep: [30, 70] },
  { name: 'Crowded Quay', text: 'Both sides start with four checkers far from home.',
    mine: { 24: 2, 23: 2, 13: 4, 8: 3, 6: 4 }, theirs: { 24: 2, 23: 2, 13: 4, 8: 3, 6: 4 }, skill: 2, slip: 0.06, noise: 2, keep: [30, 70] },
  { name: 'Evening Gale', text: 'Pim looks ahead to your next roll before choosing.', mine: START, theirs: START, skill: 3, slip: 0.04, noise: 1, keep: [25, 60] },
  { name: 'Lighthouse Final', text: 'Captain Pim at full strength. Luck helps, but planning wins.', mine: START, theirs: START, skill: 3, slip: 0, noise: 0, keep: [20, 50] },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', two: true, mine: START, theirs: START, skill: 0, slip: 0, noise: 0, keep: [1, 1] } };
const starRules = (l) => ['Win the game', `Win while the rival has ${l.keep[0]} pips or more to go`, `Win with ${l.keep[1]} pips or more to go (or a gammon), without a hint`];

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
   3. Rules. pts holds the 24 points: positive numbers are yours,
   negative numbers the rival's. bar and total are per player.

   Each side counts places from its own end: 0…23 on the board
   (0…5 is home), 24 is the bar and -1 is borne off.
   --------------------------------------------------------- */
const BAR = 24;
const absOf = (p, rel) => (p === 0 ? rel : 23 - rel);
const ownAt = (s, p, rel) => (rel === BAR ? s.bar[p] : Math.max(0, p === 0 ? s.pts[rel] : -s.pts[23 - rel]));
const rivalAt = (s, p, rel) => Math.max(0, p === 0 ? -s.pts[rel] : s.pts[23 - rel]);

function newState(level) {
  const s = { pts: new Array(24).fill(0), bar: [0, 0], total: [0, 0] };
  [level.mine, level.theirs].forEach((side, p) => {
    for (const [point, count] of Object.entries(side)) {
      const rel = Number(point) - 1;
      s.total[p] += count;
      if (rel === BAR) s.bar[p] += count;
      else s.pts[absOf(p, rel)] += p === 0 ? count : -count;
    }
  });
  return s;
}

const cloneState = (s) => ({ pts: s.pts.slice(), bar: s.bar.slice(), total: s.total });
const stateKey = (s) => s.pts.join() + '|' + s.bar.join();

function checkersLeft(s, p) {
  let n = s.bar[p];
  for (let rel = 0; rel < 24; rel++) n += ownAt(s, p, rel);
  return n;
}
const borneOff = (s, p) => s.total[p] - checkersLeft(s, p);

/** Pips: the total distance a side still has to travel. */
function pips(s, p) {
  let n = s.bar[p] * 25;
  for (let rel = 0; rel < 24; rel++) n += ownAt(s, p, rel) * (rel + 1);
  return n;
}

/** Every way to use one die. A move is { from, to, die }. */
function singleMoves(s, p, die) {
  const list = [];
  if (s.bar[p] > 0) {                       // checkers on the bar must come in first
    if (rivalAt(s, p, BAR - die) < 2) list.push({ from: BAR, to: BAR - die, die });
    return list;
  }
  let highest = -1;
  for (let rel = 23; rel >= 0; rel--) {
    if (ownAt(s, p, rel) > 0) { highest = rel; break; }
  }
  for (let from = highest; from >= 0; from--) {
    if (!ownAt(s, p, from)) continue;
    const to = from - die;
    if (to >= 0) { if (rivalAt(s, p, to) < 2) list.push({ from, to, die }); }
    // Bearing off: everyone home, with the exact number or a bigger one for the farthest checker
    else if (highest <= 5 && (to === -1 || from === highest)) list.push({ from, to: -1, die });
  }
  return list;
}

/** Plays one checker on a copy of the state. A lone rival checker is hit. */
function playMove(s, p, m) {
  const next = cloneState(s);
  const sign = p === 0 ? 1 : -1;
  if (m.from === BAR) next.bar[p]--; else next.pts[absOf(p, m.from)] -= sign;
  if (m.to >= 0) {
    const at = absOf(p, m.to);
    if (next.pts[at] === -sign) { next.pts[at] = 0; next.bar[1 - p]++; }
    next.pts[at] += sign;
  }
  return next;
}

const without = (dice, die) => { const rest = dice.slice(); rest.splice(rest.indexOf(die), 1); return rest; };

/** The largest number of these dice that can be used from here. */
function maxUse(s, p, dice, memo = new Map()) {
  if (!dice.length) return 0;
  const key = stateKey(s) + dice.join('');
  if (memo.has(key)) return memo.get(key);
  let best = 0;
  for (const die of new Set(dice)) {
    for (const m of singleMoves(s, p, die)) {
      best = Math.max(best, 1 + maxUse(playMove(s, p, m), p, without(dice, die), memo));
      if (best === dice.length) break;
    }
    if (best === dice.length) break;
  }
  memo.set(key, best);
  return best;
}

/**
 * The moves allowed right now. You must use as many dice as you can, and if
 * only one of two different dice can be played, it has to be the larger.
 */
function legalMoves(s, p, dice) {
  const memo = new Map();
  const most = maxUse(s, p, dice, memo);
  if (!most) return [];
  let list = [];
  for (const die of new Set(dice)) {
    for (const m of singleMoves(s, p, die)) {
      if (1 + maxUse(playMove(s, p, m), p, without(dice, die), memo) === most) list.push(m);
    }
  }
  if (most === 1 && dice.length === 2) {
    const big = Math.max(...dice);
    if (list.some((m) => m.die === big)) list = list.filter((m) => m.die === big);
  }
  return list;
}

/** Every different position a whole turn can end in: [{ state, moves }]. */
function turnOptions(s, p, dice) {
  const seen = new Set();
  let found = new Map();
  let most = 0;
  const walk = (state, left, moves) => {
    const key = stateKey(state) + left.join('');
    if (seen.has(key)) return;
    seen.add(key);
    let moved = false;
    for (const die of new Set(left)) {
      for (const m of singleMoves(state, p, die)) {
        moved = true;
        walk(playMove(state, p, m), without(left, die), [...moves, m]);
      }
    }
    if (moved || moves.length < most) return;
    if (moves.length > most) { most = moves.length; found = new Map(); }
    const end = stateKey(state) + (most === 1 && dice.length === 2 ? moves[0].die : '');
    if (!found.has(end)) found.set(end, { state, moves });
  };
  walk(s, dice, []);
  let options = most ? [...found.values()] : [];
  if (most === 1 && dice.length === 2) {
    const big = Math.max(...dice);
    if (options.some((o) => o.moves[0].die === big)) options = options.filter((o) => o.moves[0].die === big);
  }
  return options;
}

/** 1 for a single game, 2 for a gammon, 3 for a backgammon. */
function winPoints(s, winner) {
  const loser = 1 - winner;
  if (borneOff(s, loser) > 0) return 1;
  let deep = s.bar[loser] > 0;
  for (let rel = 18; rel < 24; rel++) deep = deep || ownAt(s, loser, rel) > 0;
  return deep ? 3 : 2;
}

const rollDie = () => 1 + Math.floor(random() * 6);
function rollDice() {
  const a = rollDie();
  const b = rollDie();
  return a === b ? [a, a, a, a] : [a, b];
}

/* ---------------------------------------------------------
   4. Computer player: it tries every turn and scores the result
   --------------------------------------------------------- */
// Of the 36 rolls, how many reach a checker 1…24 places away
const HIT = [11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0, 1];

/** How good the position is for p, just after p has moved. */
function evaluate(s, p, skill) {
  const q = 1 - p;
  if (!checkersLeft(s, p)) return 10000 * winPoints(s, p);
  let score = pips(s, q) - pips(s, p) + borneOff(s, p) * 4;

  // The rival's checkers, seen from p's side (-1 = their bar)
  let rearRival = s.bar[q] ? -1 : 99;
  const rivals = s.bar[q] ? [-1] : [];
  for (let rel = 0; rel < 24; rel++) {
    if (rivalAt(s, p, rel)) { rivals.push(rel); rearRival = Math.min(rearRival, rel); }
  }
  let rear = -1;
  for (let rel = BAR; rel >= 0; rel--) if (ownAt(s, p, rel)) { rear = rel; break; }
  const contact = rear > rearRival;
  if (!contact) {
    // Only a race: spread checkers over home and waste nothing
    for (let rel = 6; rel < 24; rel++) score -= ownAt(s, p, rel) * 3;
    return skill ? score + borneOff(s, p) * 4 - Math.max(0, ownAt(s, p, 0) - 3) * 2 : score;
  }
  if (skill < 1) return score;

  let homePoints = 0;
  let run = 0;
  for (let rel = 0; rel < 24; rel++) {
    const n = ownAt(s, p, rel);
    if (n >= 2) {
      run++;
      if (skill >= 2) {
        score += rel === 4 || rel === 5 ? 9 : rel < 7 ? 6 : rel >= 18 ? 7 : rel < 12 ? 3 : 1;
        if (run >= 2) score += run * 3;
        if (n > 3) score -= (n - 3) * 2;
      }
      if (rel < 6) homePoints++;
    } else run = 0;
    if (n === 1) {
      let chance = 0;
      for (const r of rivals) {
        if (r < rel) chance = Math.max(chance, HIT[rel - r - 1]);
      }
      score -= (chance / 36) * (30 - rel) * 1.3;
    }
  }
  score += s.bar[q] * (10 + homePoints * 5);
  return score;
}

const ROLLS = [];
for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) ROLLS.push({ dice: a === b ? [a, a, a, a] : [a, b], weight: a === b ? 1 : 2 });

/** The average position after the rival's best reply, over all 21 different rolls. */
function lookAhead(state, p, skill) {
  if (!checkersLeft(state, p)) return evaluate(state, p, skill);
  let total = 0;
  for (const { dice, weight } of ROLLS) {
    const replies = turnOptions(state, 1 - p, dice);
    let best = -Infinity;
    let after = state;
    for (const reply of replies) {
      const v = evaluate(reply.state, 1 - p, 1);
      if (v > best) { best = v; after = reply.state; }
    }
    total += weight * (checkersLeft(after, 1 - p) ? -evaluate(after, 1 - p, skill) : -10000);
  }
  return total / 36;
}

/** The turn to play: { state, moves }, or null if nothing can move. */
function chooseTurn(s, p, dice, level) {
  const options = turnOptions(s, p, dice);
  if (!options.length) return null;
  if (random() < level.slip) return pick(options);
  for (const o of options) o.value = evaluate(o.state, p, level.skill) + (random() - 0.5) * level.noise * 2;
  options.sort((a, b) => b.value - a.value);
  if (level.skill < 3 || options.length === 1 || options[0].value > 5000) return options[0];
  let best = options[0];
  let bestValue = -Infinity;
  for (const o of options.slice(0, 3)) {
    // Half what it looks like now, half what it looks like after your roll
    const v = o.value + lookAhead(o.state, p, level.skill);
    if (v > bestValue) { best = o; bestValue = v; }
  }
  return best;
}

/* ---------------------------------------------------------
   5. Turns and controls. S holds the game being played.
   phase: roll · move · done (yours) and think · show · play (Pim)
   --------------------------------------------------------- */
let S = null;
const MOVE_TIME = reduceMotion ? 0.08 : 0.34;

function setupLevel(level) {
  let a = 0;
  let b = 0;
  while (a === b) { a = rollDie(); b = rollDie(); }     // opening roll: the higher die starts
  S = {
    level, state: newState(level), turn: a > b ? 0 : 1, dice: [a, b], left: [a, b], legal: [],
    phase: 'move', selected: null, history: [], queue: [], anim: null, timer: 1.1,
    hover: null, cursor: 0, keyboard: false, hint: null, helped: false, message: '',
  };
  if (isHuman()) startMoving();
  else S.phase = 'show';
  S.message = `Opening roll ${a} and ${b}: ${nameOf(S.turn)} ${S.turn === 0 && !level.two ? 'start' : 'starts'}`;
}

const isHuman = () => S.turn === 0 || S.level.two;
const nameOf = (p) => (S.level.two ? 'Player ' + (p + 1) : p === 0 ? 'You' : 'Pim');
const who = () => (S.level.two ? nameOf(S.turn) + ': ' : '');

function startMoving() {
  S.phase = 'move';
  S.history = [];
  refresh();
}

/** Looks again at what may move, after the dice or the board changed. */
function refresh() {
  S.legal = legalMoves(S.state, S.turn, S.left);
  S.cursor = 0;
  S.selected = S.legal.length && S.legal[0].from === BAR ? BAR : null;
  if (!checkersLeft(S.state, S.turn)) { endGame(S.turn); return; }
  if (S.legal.length) {
    S.message = who() + (S.selected === BAR ? 'Bring your checker in from the bar' : 'Choose a checker to move');
  } else {
    S.phase = 'done';
    S.message = who() + (S.history.length ? 'Press Done, or Undo' : 'No move possible: press Done');
  }
}

/** The Roll / Done button. */
function mainAction() {
  if (game.state !== 'playing' || !isHuman() || S.anim) return false;
  if (S.phase === 'roll') {
    S.dice = rollDice();
    S.left = S.dice.slice();
    sound.noise(0.18, 0.3, 2200);
    startMoving();
    return true;
  }
  if (S.phase === 'done') { endTurn(); return true; }
  return false;
}

function endTurn() {
  S.turn = 1 - S.turn;
  S.dice = [];
  S.left = [];
  S.legal = [];
  S.history = [];
  S.selected = null;
  S.hint = null;
  S.cursor = 0;
  S.phase = isHuman() ? 'roll' : 'think';
  S.timer = 0.6;
  S.message = isHuman() ? who() + 'Roll the dice' : 'Pim is rolling…';
}

/** Moves one checker, with its sound and sparks. */
function moveChecker(m) {
  const p = S.turn;
  const from = checkerSpot(S.state, p, m.from);
  const hit = m.to >= 0 && rivalAt(S.state, p, m.to) === 1;
  S.state = playMove(S.state, p, m);
  S.left = without(S.left, m.die);
  const to = checkerSpot(S.state, p, m.to);
  S.anim = { from, to, t: 0, player: p, dest: m.to };
  sound.tone(m.to < 0 ? 660 : 300, 0.08, 'triangle', 0.2, m.to < 0 ? 990 : 200);
  if (hit) {
    const spot = toScreen(to.x, to.y);
    burst(spot.x, spot.y, p === 0 ? '#7b3b78' : '#2aa39a', 18);
    floatText('Hit!', spot.x, spot.y - 30, '#fff2c0');
    sound.noise(0.2, 0.35, 700);
  }
}

/**
 * The person picks a place (their own numbering: 0…23, 24 = bar, -1 = off):
 * first the checker, then where it goes.
 */
function choose(place) {
  if (game.state !== 'playing' || !isHuman() || S.phase !== 'move' || S.anim || place === null) return false;
  if (S.selected !== null) {
    const fits = S.legal.filter((m) => m.from === S.selected && m.to === place).sort((a, b) => a.die - b.die);
    if (fits.length) {
      S.history.push({ state: cloneState(S.state), left: S.left.slice() });
      S.hint = null;
      moveChecker(fits[0]);
      refresh();
      return true;
    }
  }
  if (S.legal.some((m) => m.from === place)) {
    S.selected = S.selected === place && place !== BAR ? null : place;
    S.cursor = 0;
    sound.tone(440, 0.05, 'triangle', 0.14);
    return true;
  }
  return false;
}

function undo() {
  if (game.state !== 'playing' || !isHuman() || !S.history.length) return;
  const last = S.history.pop();
  S.state = last.state;
  S.left = last.left;
  S.anim = null;
  S.hint = null;
  S.phase = 'move';
  refresh();
  sound.tone(300, 0.1, 'sine', 0.15, 200);
}

function showHint() {
  if (game.state !== 'playing' || !isHuman() || S.phase !== 'move') return;
  const best = chooseTurn(S.state, S.turn, S.left, { skill: 2, slip: 0, noise: 0 });
  if (!best) return;
  S.hint = best.moves[0];
  S.helped = true;
  S.selected = S.hint.from;
  S.message = 'Hint: move the ringed checker to the glowing spot';
}

function updateGame(dt) {
  if (S.anim) {
    S.anim.t += dt;
    if (S.anim.t >= MOVE_TIME) S.anim = null;
    return;
  }
  if (isHuman()) return;
  S.timer -= dt;
  if (S.timer > 0) return;
  if (S.phase === 'think') {
    S.dice = rollDice();
    S.left = S.dice.slice();
    sound.noise(0.18, 0.3, 2200);
    S.phase = 'show';
    S.timer = 0.7;
    S.message = `Pim rolled ${S.dice[0]} and ${S.dice[1]}`;
  } else if (S.phase === 'show') {
    const turn = chooseTurn(S.state, S.turn, S.left, S.level);
    S.queue = turn ? turn.moves.slice() : [];
    if (!turn) S.message = 'Pim cannot move';
    S.phase = 'play';
    S.timer = turn ? 0 : 1;
  } else if (S.queue.length) {
    moveChecker(S.queue.shift());
    S.timer = 0.15;
  } else if (!checkersLeft(S.state, S.turn)) {
    endGame(S.turn);
  } else {
    endTurn();
  }
}

function starsFor(left, points, level, helped) {
  if ((left >= level.keep[1] || points > 1) && !helped) return 3;
  return left >= level.keep[0] || points > 1 ? 2 : 1;
}

function endGame(winner) {
  const s = S.state;
  const points = winPoints(s, winner);
  const left = pips(s, 1 - winner);
  const kind = ['', '', ' A gammon!', ' A backgammon!'][points];
  const reason = `${nameOf(1 - winner)} still had ${left} pips to go.${kind}`;
  if (S.level.two) {
    endLevel({ stars: 1, score: left, title: nameOf(winner) + ' wins!', reason });
    return;
  }
  const stars = winner === 0 ? starsFor(left, points, S.level, S.helped) : 0;
  endLevel({ stars, score: winner === 0 ? points * 500 + left * 10 : 0, title: winner === 0 ? 'You win!' : 'Pim wins!', reason });
}

/** The places the keyboard can stop on right now, left to right. */
function keyboardPlaces() {
  if (S.phase !== 'move') return [];
  let places = S.selected === null ? S.legal.map((m) => m.from)
    : S.legal.filter((m) => m.from === S.selected).map((m) => m.to);
  places = [...new Set(places)];
  places.sort((a, b) => placeOrder(a) - placeOrder(b));
  if (S.selected !== null && S.selected !== BAR) places.push(S.selected);     // last: to put it down again
  return places;
}
const placeOrder = (place) => { const spot = checkerSpot(S.state, S.turn, place); const at = toScreen(spot.x, spot.y); return at.x * 10000 + at.y; };

function onPress(action) {
  if (!isHuman()) return;
  if (action === 'fire' && (S.phase === 'roll' || S.phase === 'done')) { mainAction(); return; }
  const places = keyboardPlaces();
  if (!places.length) return;
  S.keyboard = true;
  S.cursor %= places.length;
  if (action === 'fire') { choose(places[S.cursor]); return; }
  const step = action === 'right' || action === 'down' ? 1 : -1;
  S.cursor = (S.cursor + step + places.length) % places.length;
}

function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  if (key === 'z' || key === 'Backspace') { undo(); return true; }
  return false;
}

function buttons() {
  const main = { label: S.phase === 'done' ? 'Done ✓' : '🎲 Roll', run: mainAction, on: isHuman() && (S.phase === 'roll' || S.phase === 'done') };
  const list = [main, { label: '↶ Undo (Z)', run: undo, on: isHuman() && S.history.length > 0 }, { label: 'Hint (H)', run: showHint, on: isHuman() && S.phase === 'move' }];
  return list.map((b, i) => (portrait
    ? { ...b, x: 12 + i * 188, y: 992, w: 180, h: 62 }
    : { ...b, x: 476 + i * 140, y: 588, w: 130, h: 56 }));
}

/** Which place is under a point on the board? Null if none. */
function placeAt(u, v) {
  if (u > 814) return v > 0 && v < BH ? -1 : null;
  if (u >= 386 && u <= 438) return BAR;
  for (let i = 0; i < 24; i++) {
    const p = pointXY(i);
    if (Math.abs(u - p.x) <= PW / 2 && Math.abs(v - p.base) < 262) return S.turn === 0 ? i : 23 - i;
  }
  return null;
}

function onPointer(type, x, y) {
  const spot = toBoard(x, y);
  S.hover = placeAt(spot.x, spot.y);
  if (type !== 'down') return;
  S.keyboard = false;
  for (const b of buttons()) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.run(); return; }
  choose(S.hover);
}

const hudValues = () => [
  [nameOf(0) + ' pips', pips(S.state, 0)], [nameOf(1) + ' pips', pips(S.state, 1)], ['Turn', nameOf(S.turn)],
];

/* ---------------------------------------------------------
   6. Drawing. The board is always laid out 900 × 560; on an
   upright screen the whole board is turned a quarter.
   --------------------------------------------------------- */
const BH = 560;
const PW = 62;
let portrait = false;

function chooseLayout() {
  portrait = window.innerHeight > window.innerWidth * 1.1;
  W = portrait ? 580 : 900;
  H = portrait ? 1066 : 660;
}

const toScreen = (u, v) => (portrait ? { x: 570 - v, y: 10 + u } : { x: u, y: 10 + v });
const toBoard = (x, y) => (portrait ? { x: y - 10, y: 570 - x } : { x, y: y - 10 });

/** Point i (your numbering): the middle of its triangle and the edge it grows from. */
function pointXY(i) {
  const column = i < 12 ? 11 - i : i - 12;
  const x = (column < 6 ? 14 + column * PW : 438 + (column - 6) * PW) + PW / 2;
  return { x, base: i < 12 ? BH - 14 : 14, dir: i < 12 ? -1 : 1 };
}

/** Where the top checker of a place sits (or would sit). */
function checkerSpot(s, p, place) {
  if (place === -1) return { x: 854, y: p === 0 ? BH - 40 : 40 };
  if (place === BAR) return { x: 412, y: p === 0 ? 350 : 210 };
  const i = absOf(p, place);
  const at = pointXY(i);
  const n = Math.max(1, Math.abs(s.pts[i]));
  return { x: at.x, y: at.base + at.dir * (26 + (n - 1) * spacing(n)) };
}

const spacing = (n) => Math.min(48, 196 / Math.max(1, n - 1));

function drawChecker(c, x, y, player, r = 25) {
  c.fillStyle = 'rgba(0,0,0,.35)';
  circle(c, x + 2, y + 3, r); c.fill();
  c.fillStyle = player === 0 ? '#e8fbf4' : '#5b2a63';
  circle(c, x, y, r); c.fill();
  c.strokeStyle = player === 0 ? '#2a9d8f' : '#d9a5e0';
  c.lineWidth = 3.5;
  circle(c, x, y, r - 3); c.stroke();
  // A ring for one side and a star for the other, so colour is not the only difference
  c.lineWidth = 3;
  if (player === 0) { circle(c, x, y, r * 0.35); c.stroke(); return; }
  c.beginPath();
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3;
    c.moveTo(x - Math.cos(a) * r * 0.45, y - Math.sin(a) * r * 0.45);
    c.lineTo(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45);
  }
  c.stroke();
}

function drawDie(c, x, y, value, used) {
  c.globalAlpha = used ? 0.35 : 1;
  c.fillStyle = '#fff6e0';
  roundRect(c, x - 22, y - 22, 44, 44, 9); c.fill();
  c.fillStyle = '#3a1c3f';
  const spots = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
  for (const [dx, dy] of spots[value]) { circle(c, x + dx * 11, y + dy * 11, 4.5); c.fill(); }
  c.globalAlpha = 1;
}

function drawSky(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#3a2454'); sky.addColorStop(0.55, '#d9605a'); sky.addColorStop(0.8, '#f6a85c'); sky.addColorStop(1, '#2d4a66');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,230,190,.35)';
  c.lineWidth = 3;
  for (let k = 0; k < 4; k++) {
    const x = ((k * 271 + (reduceMotion ? 0 : time * 12)) % (W + 80)) - 40;
    const y = H - 12 - (k % 2) * 30;
    c.beginPath(); c.moveTo(x - 26, y); c.quadraticCurveTo(x, y - 8, x + 26, y); c.stroke();
  }
}

function drawGame(c, time) {
  const s = S.state;
  const p = S.turn;
  drawSky(c, time);
  const active = game.state === 'playing' && isHuman() && S.phase === 'move';

  c.save();
  if (portrait) c.transform(0, 1, -1, 0, 570, 10); else c.translate(0, 10);
  c.fillStyle = '#4a2a20';
  roundRect(c, 0, 0, 900, BH, 18); c.fill();
  c.fillStyle = '#a5673f';
  c.fillRect(14, 14, 372, BH - 28);
  c.fillRect(438, 14, 372, BH - 28);
  c.fillStyle = '#6a3c29';
  c.fillRect(822, 14, 64, BH - 28);
  for (let i = 0; i < 24; i++) {
    const at = pointXY(i);
    c.fillStyle = i % 2 ? '#f7d9a8' : '#d8574f';
    c.beginPath();
    c.moveTo(at.x - PW / 2 + 3, at.base);
    c.lineTo(at.x + PW / 2 - 3, at.base);
    c.lineTo(at.x, at.base + at.dir * 232);
    c.fill();
  }

  // Checkers (the one still travelling is drawn last)
  const flying = S.anim && S.anim.dest >= 0 ? absOf(S.anim.player, S.anim.dest) : -1;
  for (let i = 0; i < 24; i++) {
    const owner = s.pts[i] > 0 ? 0 : 1;
    const n = Math.abs(s.pts[i]);
    const at = pointXY(i);
    for (let k = 0; k < n - (flying === i ? 1 : 0); k++) drawChecker(c, at.x, at.base + at.dir * (26 + k * spacing(n)), owner);
  }
  for (const q of [0, 1]) {
    for (let k = 0; k < s.bar[q]; k++) drawChecker(c, 412, (q === 0 ? 350 : 210) + (q === 0 ? 1 : -1) * k * 18, q, 23);
    for (let k = 0; k < borneOff(s, q); k++) {
      c.fillStyle = q === 0 ? '#8fe0d0' : '#8d4a98';
      roundRect(c, 828, q === 0 ? BH - 30 - k * 15 : 18 + k * 15, 52, 12, 4); c.fill();
    }
  }

  // What can move, and where to
  const ring = (spot, color, width, r) => { c.strokeStyle = color; c.lineWidth = width; circle(c, spot.x, spot.y, r); c.stroke(); };
  const target = (place) => {
    if (place < 0) return checkerSpot(s, p, place);
    const i = absOf(p, place);
    const at = pointXY(i);
    const n = ownAt(s, p, place);
    return { x: at.x, y: at.base + at.dir * (26 + n * spacing(n + 1)) };
  };
  if (active) {
    if (S.selected === null) {
      for (const from of new Set(S.legal.map((m) => m.from))) ring(checkerSpot(s, p, from), 'rgba(255,246,150,.85)', 3, 27);
    } else {
      ring(checkerSpot(s, p, S.selected), '#fff176', 5, 28);
      for (const m of S.legal) {
        if (m.from !== S.selected) continue;
        const spot = target(m.to);
        c.fillStyle = 'rgba(255,241,118,.55)';
        circle(c, spot.x, spot.y, 17); c.fill();
        ring(spot, '#3a1c3f', 2, 17);
      }
    }
    if (S.hint) ring(target(S.hint.to), '#8cffc1', 6, 26);
    if (S.keyboard) {
      const places = keyboardPlaces();
      const place = places[S.cursor % places.length];
      ring(S.selected === null || place === S.selected ? checkerSpot(s, p, place) : target(place), '#ffffff', 4, 33);
    }
  }

  if (S.anim) {
    const t = clamp(S.anim.t / MOVE_TIME, 0, 1);
    const lift = reduceMotion ? 0 : Math.sin(t * Math.PI) * 30;
    drawChecker(c, lerp(S.anim.from.x, S.anim.to.x, t), lerp(S.anim.from.y, S.anim.to.y, t) - lift, S.anim.player);
  }

  // Dice, over the half of the side whose turn it is
  const unused = S.left.slice();
  S.dice.forEach((value, k) => {
    const free = unused.indexOf(value);
    if (free >= 0) unused.splice(free, 1);
    drawDie(c, (p === 0 ? 624 : 200) + (k - (S.dice.length - 1) / 2) * 56, BH / 2, value, free < 0);
  });
  c.restore();

  // Words stay upright
  c.textAlign = 'center';
  c.font = 'bold 17px ' + INFO.font;
  for (const q of [0, 1]) {
    const at = toScreen(854, q === 0 ? 318 : 242);
    c.fillStyle = '#ffe9c4';
    c.fillText(borneOff(s, q), at.x, at.y + 6);
  }
  const bar = portrait ? { x: 12, y: 920, w: 556 } : { x: 10, y: 588, w: 456 };
  c.fillStyle = 'rgba(30,16,40,.78)';
  roundRect(c, bar.x, bar.y, bar.w, 56, 28); c.fill();
  c.fillStyle = '#fff0d6';
  c.font = (portrait ? 24 : 19) + 'px ' + INFO.font;
  c.fillText(S.message, bar.x + bar.w / 2, bar.y + 36, bar.w - 30);
  for (const b of buttons()) {
    c.globalAlpha = b.on ? 1 : 0.4;
    c.fillStyle = '#ffd27a';
    roundRect(c, b.x, b.y, b.w, b.h, 28); c.fill();
    c.fillStyle = '#3a1c3f';
    c.font = 'bold ' + (portrait ? 24 : 19) + 'px ' + INFO.font;
    c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 8);
    c.globalAlpha = 1;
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
  chooseLayout();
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
