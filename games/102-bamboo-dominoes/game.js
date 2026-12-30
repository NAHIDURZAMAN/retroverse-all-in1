/* =========================================================
   102 · BAMBOO DOMINOES: game.js
   Draw and block dominoes against Reed the panda.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → rules (pure functions)
             → computer player → turns → drawing → shared shell
   ========================================================= */
'use strict';

let W = 900;
let H = 600;
const INFO = { id: 'bamboo-dominoes', font: '"Trebuchet MS", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Levels
   set: highest number on a tile · hand: tiles each at the start of a round
   target: points that win the match · skill: how cleverly Reed plays (0–4)
   slip: chance of a random move · block: nobody draws
   margin: win by this many points for 2 and 3 stars
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Shoots', text: 'Small tiles, up to four dots. Match a number at either end of the line.', set: 4, hand: 4, target: 15, skill: 0, slip: 0.6, margin: [5, 10] },
  { name: 'Koi Pond', text: 'Tiles up to five. No match? Draw from the basket until one fits.', set: 5, hand: 5, target: 25, skill: 1, slip: 0.4, margin: [8, 16] },
  { name: 'The Full Set', text: 'All 28 tiles, up to double six. Empty your hand to score Reed’s dots.', set: 6, hand: 7, target: 30, skill: 1, slip: 0.2, margin: [8, 18] },
  { name: 'Closed Basket', text: 'Block dominoes: no drawing. If you can’t play, you pass.', set: 6, hand: 7, target: 30, skill: 2, slip: 0.3, block: true, margin: [8, 18] },
  { name: 'Reed Begins', text: 'Reed lays the first tile. Keep many numbers in your hand.', set: 6, hand: 7, target: 40, skill: 2, slip: 0.15, second: true, margin: [10, 22] },
  { name: 'Armfuls', text: 'Nine tiles each. Plenty of choice, plenty of dots at risk.', set: 6, hand: 9, target: 40, skill: 3, slip: 0.25, margin: [10, 22] },
  { name: 'Tall Bamboo', text: 'A big set up to double nine: 55 tiles. Watch which numbers Reed lacks.', set: 9, hand: 10, target: 60, skill: 3, slip: 0.15, margin: [15, 30] },
  { name: 'Head Start', text: 'Reed begins with 12 points. Catch up and pass him.', set: 6, hand: 7, target: 50, skill: 3, slip: 0.1, bonus: 12, margin: [8, 18] },
  { name: 'Still Water', text: 'Block dominoes against a panda who counts every tile.', set: 6, hand: 7, target: 50, skill: 4, slip: 0.05, block: true, margin: [10, 22] },
  { name: 'Panda Master', text: 'A long match against Reed at full strength.', set: 6, hand: 7, target: 75, skill: 4, slip: 0, margin: [15, 30] },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', set: 6, hand: 7, target: 50, two: true, skill: 0, slip: 0, margin: [1, 1] } };
const starRules = (l) => [`Be first to ${l.target} points`, `Win by ${l.margin[0]} points or more`, `Win by ${l.margin[1]} points or more, without a hint`];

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
   Rules. A tile is [a, b]. The line on the table is a list of
   tiles written left to right, each turned so neighbours match.
   --------------------------------------------------------- */
function makeSet(max) {
  const tiles = [];
  for (let a = 0; a <= max; a++) for (let b = a; b <= max; b++) tiles.push([a, b]);
  return tiles;
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const pips = (hand) => hand.reduce((sum, t) => sum + t[0] + t[1], 0);
const endsOf = (chain) => (chain.length ? [chain[0][0], chain[chain.length - 1][1]] : null);
const sameTile = (a, b) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);

/** The ends of the line a tile may be laid on. */
function fits(tile, chain) {
  const ends = endsOf(chain);
  if (!ends) return ['right'];
  const sides = [];
  if (tile.includes(ends[0])) sides.push('left');
  if (tile.includes(ends[1])) sides.push('right');
  return sides;
}

/** A new line with the tile added. The old line is not changed. */
function place(chain, tile, side) {
  const [a, b] = tile;
  const ends = endsOf(chain);
  if (!ends) return [[a, b]];
  if (side === 'left') return [a === ends[0] ? [b, a] : [a, b], ...chain];
  return [...chain, a === ends[1] ? [a, b] : [b, a]];
}

/** Every move a hand can make. Laying a tile on either of two equal ends is one move. */
function legalMoves(hand, chain) {
  const list = [];
  const ends = endsOf(chain);
  hand.forEach((tile, i) => {
    let sides = fits(tile, chain);
    if (sides.length === 2 && ends[0] === ends[1]) sides = ['right'];
    for (const side of sides) list.push({ i, side });
  });
  return list;
}

/** Who wins a round, and how many points. out: the player who has no tiles left, or -1 when blocked. */
function scoreRound(hands, out) {
  if (out >= 0) return { winner: out, points: pips(hands[1 - out]) };
  const a = pips(hands[0]);
  const b = pips(hands[1]);
  if (a === b) return { winner: -1, points: 0 };
  return { winner: a < b ? 0 : 1, points: Math.abs(a - b) };
}

/* ---------------------------------------------------------
   Computer player. It only knows what a fair player knows: its
   own tiles, the line, how many tiles the other side holds, and
   which numbers the other side had to pass on.
   view: { hand, chain, set, oppCount, voids, block }
   --------------------------------------------------------- */
function heuristic(hand, chain, move, voids, skill) {
  const tile = hand[move.i];
  let value = tile[0] + tile[1];
  if (skill >= 2) {
    const next = place(chain, tile, move.side);
    const ends = endsOf(next);
    if (tile[0] === tile[1]) value += 5;
    for (let k = 0; k < hand.length; k++) {
      if (k !== move.i && (hand[k].includes(ends[0]) || hand[k].includes(ends[1]))) value += 2.5;
    }
    if (skill >= 3 && voids) for (const e of ends) if (voids.has(e)) value += 6;
  }
  return value;
}

function topMove(hand, chain, voids, skill) {
  let best = null;
  let bestValue = -Infinity;
  for (const move of legalMoves(hand, chain)) {
    const v = heuristic(hand, chain, move, voids, skill);
    if (v > bestValue) { best = move; bestValue = v; }
  }
  return best;
}

/** Plays a whole imagined round quickly. Returns points from player 0's point of view. */
function playOut(hands, yard, chain, turn, block) {
  let passes = 0;
  for (;;) {
    const hand = hands[turn];
    let move = topMove(hand, chain, null, 2);
    while (!move && !block && yard.length) {
      hand.push(yard.pop());
      move = topMove(hand, chain, null, 2);
    }
    if (move) {
      passes = 0;
      chain = place(chain, hand[move.i], move.side);
      hand.splice(move.i, 1);
      if (!hand.length) break;
    } else if (++passes >= 2) break;
    turn = 1 - turn;
  }
  const out = !hands[0].length ? 0 : !hands[1].length ? 1 : -1;
  const r = scoreRound(hands, out);
  return r.winner === 0 ? r.points : r.winner === 1 ? -r.points : 0;
}

/** Tries each move in many imagined deals of the hidden tiles and keeps the best average. */
function sampleMove(view, samples) {
  const moves = legalMoves(view.hand, view.chain);
  if (moves.length < 2) return moves[0] || null;
  const unseen = makeSet(view.set).filter((t) => !view.hand.some((h) => sameTile(h, t)) && !view.chain.some((c) => sameTile(c, t)));
  const totals = moves.map((m) => heuristic(view.hand, view.chain, m, view.voids, 3) * 0.15 * samples);
  for (let s = 0; s < samples; s++) {
    const deck = shuffle(unseen.slice());
    const opp = [];
    const yard = [];
    for (const t of deck) {
      if (opp.length < view.oppCount && !view.voids.has(t[0]) && !view.voids.has(t[1])) opp.push(t); else yard.push(t);
    }
    while (opp.length < view.oppCount && yard.length) opp.push(yard.shift());
    moves.forEach((m, k) => {
      const mine = view.hand.slice();
      const chain = place(view.chain, mine[m.i], m.side);
      mine.splice(m.i, 1);
      totals[k] += mine.length ? playOut([mine, opp.slice()], yard.slice(), chain, 1, view.block) : pips(opp);
    });
  }
  let best = 0;
  for (let k = 1; k < moves.length; k++) if (totals[k] > totals[best]) best = k;
  return moves[best];
}

function chooseMove(view, skill, slip) {
  const moves = legalMoves(view.hand, view.chain);
  if (!moves.length) return null;
  if (skill === 0 || random() < slip) return pick(moves);
  if (skill >= 4) return sampleMove(view, 60);
  return topMove(view.hand, view.chain, view.voids, skill);
}

/* ---------------------------------------------------------
   Turns. S holds everything about the match being played.
   --------------------------------------------------------- */
let S = null;

function setupLevel(level) {
  S = {
    level, scores: [0, level.bonus || 0], starter: level.second ? 1 : 0, round: 0,
    hands: [[], []], yard: [], chain: [], turn: 0, passes: 0, voids: [new Set(), new Set()],
    cursor: 0, picked: -1, hint: -1, hintSide: '', hints: 0, think: 0, roundEnd: null, hidden: false, hover: -1, message: '',
  };
  newRound();
}

function newRound() {
  const deck = shuffle(makeSet(S.level.set));
  S.hands = [deck.splice(0, S.level.hand), deck.splice(0, S.level.hand)];
  for (const hand of S.hands) hand.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  S.yard = deck;
  S.chain = [];
  S.turn = S.starter;
  S.passes = 0;
  S.voids = [new Set(), new Set()];
  S.round++;
  S.cursor = 0;
  S.picked = -1;
  S.hint = -1;
  S.roundEnd = null;
  S.think = 1;
  S.hidden = !!S.level.two;
  S.message = `Round ${S.round}: ${S.turn === 0 || S.level.two ? nameOf(S.turn) + (S.level.two ? ' starts' : ' start') : 'Reed starts'}`;
}

const nameOf = (player) => (S.level.two ? 'Player ' + (player + 1) : player === 0 ? 'You' : 'Reed');
const isHuman = () => S.turn === 0 || !!S.level.two;
/** The player whose tiles are shown face up. */
const viewer = () => (S.level.two ? S.turn : 0);
const canAct = () => isHuman() && !S.roundEnd && !S.hidden;
const mustDraw = () => !legalMoves(S.hands[S.turn], S.chain).length;
const viewFor = (p) => ({ hand: S.hands[p], chain: S.chain, set: S.level.set, oppCount: S.hands[1 - p].length, voids: S.voids[1 - p], block: !!S.level.block });

function passTurn() {
  S.turn = 1 - S.turn;
  S.picked = -1;
  S.hint = -1;
  S.cursor = 0;
  S.think = 0.9;
  if (S.level.two) S.hidden = true;
}

function playTile(i, side) {
  const hand = S.hands[S.turn];
  const tile = hand[i];
  if (S.roundEnd || !tile || !fits(tile, S.chain).includes(side)) return false;
  S.chain = place(S.chain, tile, side);
  hand.splice(i, 1);
  S.passes = 0;
  sound.noise(0.06, 0.35, 2200);
  sound.tone(190 + (tile[0] + tile[1]) * 8, 0.08, 'triangle', 0.2);
  S.message = `${nameOf(S.turn)} played ${tile[0]}·${tile[1]}`;
  if (!hand.length) endRound(S.turn);
  else passTurn();
  return true;
}

/** When nothing fits: take a tile from the basket, or pass if there is none to take. */
function drawOrPass() {
  if (S.roundEnd || !mustDraw()) return false;
  const p = S.turn;
  if (!S.level.block && S.yard.length) {
    S.hands[p].push(S.yard.pop());
    S.voids[p] = new Set();          // the new tile could be anything
    S.cursor = S.hands[p].length - 1;
    S.message = `${nameOf(p)} drew a tile`;
    S.think = 0.5;
    sound.tone(520, 0.06, 'sine', 0.15, 700);
    return true;
  }
  for (const e of endsOf(S.chain)) S.voids[p].add(e);
  S.message = `${nameOf(p)} passed`;
  sound.tone(220, 0.18, 'sine', 0.18, 160);
  if (++S.passes >= 2) endRound(-1);
  else passTurn();
  return true;
}

function endRound(out) {
  const r = scoreRound(S.hands, out);
  if (r.winner >= 0) { S.scores[r.winner] += r.points; S.starter = r.winner; }
  const who = r.winner < 0 ? '' : nameOf(r.winner);
  const text = r.winner < 0 ? 'Blocked, and level: no points'
    : `${out < 0 ? 'Blocked! ' : ''}${who} ${who === 'You' ? 'score' : 'scores'} ${r.points}`;
  S.roundEnd = { ...r, text };
  S.message = text;
  S.picked = -1;
  S.hidden = false;
  if (r.winner === 1 && !S.level.two) sound.tone(300, 0.3, 'triangle', 0.18, 200);
  else sound.tone(520, 0.3, 'triangle', 0.18, 1040);
  if (S.scores.some((s) => s >= S.level.target)) finishMatch();
}

function starsFor(mine, theirs, level, hints) {
  if (mine < level.target || mine <= theirs) return 0;
  const diff = mine - theirs;
  if (diff >= level.margin[1] && hints === 0) return 3;
  return diff >= level.margin[0] ? 2 : 1;
}

function finishMatch() {
  const [mine, theirs] = S.scores;
  const reason = `${nameOf(0)} ${mine} : ${theirs} ${nameOf(1)}`;
  if (S.level.two) {
    endLevel({ stars: 1, score: mine, title: nameOf(mine > theirs ? 0 : 1) + ' wins!', reason });
    return;
  }
  const stars = starsFor(mine, theirs, S.level, S.hints);
  endLevel({ stars, score: mine * 10 + Math.max(0, mine - theirs) * 10, title: stars ? 'You win the match!' : 'Reed wins the match', reason });
}

function updateGame(dt) {
  if (S.roundEnd || isHuman()) return;
  S.think -= dt;
  if (S.think > 0) return;
  const move = chooseMove(viewFor(1), S.level.skill, S.level.slip);
  if (move) playTile(move.i, move.side);
  else drawOrPass();
}

function showHint() {
  if (!canAct()) return;
  const move = mustDraw() ? null : sampleMove(viewFor(S.turn), 80);
  S.hints++;
  if (!move) { S.hint = -1; S.message = S.yard.length && !S.level.block ? 'Hint: draw a tile' : 'Hint: pass'; return; }
  S.hint = move.i;
  S.hintSide = move.side;
  S.cursor = move.i;
  S.picked = -1;
  S.message = 'Hint: the glowing tile' + (fits(S.hands[S.turn][move.i], S.chain).length > 1 ? `, ${move.side} end` : '');
}

/** Picks a tile from the hand: plays it, or asks which end. */
function chooseTile(i) {
  if (!canAct()) return;
  const tile = S.hands[S.turn][i];
  if (!tile) return;
  S.cursor = i;
  const sides = fits(tile, S.chain);
  const ends = endsOf(S.chain);
  if (!sides.length) { S.picked = -1; S.message = 'That tile does not fit'; sound.tone(150, 0.1, 'square', 0.08); return; }
  if (sides.length === 1 || ends[0] === ends[1]) { playTile(i, sides[sides.length - 1]); return; }
  S.picked = i;
  S.message = 'Which end? ← or →, or tap it';
  sound.click();
}

/** Space, Enter or the big button: next round, show tiles, draw or pass. */
function proceed() {
  if (S.roundEnd) { newRound(); sound.click(); return true; }
  if (S.hidden) { S.hidden = false; sound.click(); return true; }
  return false;
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  if (key === 'd') { if (canAct()) drawOrPass(); return true; }
  if (/^[1-9]$/.test(key)) { chooseTile(Number(key) - 1); return true; }
  return false;
}

function onPress(action) {
  if (action === 'fire') {
    if (proceed() || !canAct()) return;
    if (mustDraw()) drawOrPass();
    else if (S.picked >= 0) playTile(S.picked, 'right');
    else chooseTile(S.cursor);
    return;
  }
  if (!canAct()) return;
  if (S.picked >= 0) {
    if (action === 'left' || action === 'right') playTile(S.picked, action);
    else S.picked = -1;
    return;
  }
  const n = S.hands[S.turn].length;
  const step = action === 'left' || action === 'up' ? -1 : 1;
  S.cursor = (S.cursor + step + n) % n;
}

/** The buttons drawn under the table, for the moment the game is in. */
function buttons() {
  const y = H - 54;
  const wide = 200;
  const list = [];
  const big = (id, label) => list.push({ id, label, x: W / 2 - wide - 8, y, w: wide, h: 44 });
  if (S.roundEnd) big('go', 'Next round');
  else if (S.hidden) big('go', 'Show my tiles');
  else if (S.picked >= 0) {
    const ends = endsOf(S.chain);
    list.push({ id: 'left', label: `◀ Left end (${ends[0]})`, x: W / 2 - wide - 8, y, w: wide, h: 44 });
    list.push({ id: 'right', label: `Right end (${ends[1]}) ▶`, x: W / 2 + 8, y, w: wide, h: 44 });
    return list;
  } else if (isHuman() && mustDraw()) big('draw', !S.level.block && S.yard.length ? 'Draw (D)' : 'Pass (D)');
  list.push({ id: 'hint', label: 'Hint (H)', x: W / 2 + 8, y, w: 140, h: 44 });
  return list;
}

/** Where each tile of the shown hand goes. */
function handLayout() {
  const n = S.hands[viewer()].length;
  let w = 56;
  let per;
  for (; w > 24; w -= 2) {
    per = Math.floor((W - 16) / (w + 6));
    if (Math.ceil(n / per) * (w * 2 + 8) <= 196) break;
  }
  per = Math.max(1, Math.floor((W - 16) / (w + 6)));
  const rows = Math.ceil(n / per);
  const top = H - 64 - rows * (w * 2 + 8);
  const list = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / per);
    const count = row === rows - 1 ? n - row * per : per;
    const x = W / 2 - (count * (w + 6) - 6) / 2 + (i % per) * (w + 6);
    list.push({ x, y: top + row * (w * 2 + 8), w, h: w * 2 });
  }
  return list;
}

function onPointer(type, x, y) {
  const inside = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  S.hover = S.hidden || S.roundEnd ? -1 : handLayout().findIndex(inside);
  if (type !== 'down') return;
  const b = buttons().find(inside);
  if (b) {
    if (b.id === 'go') proceed();
    else if (b.id === 'hint') showHint();
    else if (b.id === 'draw') drawOrPass();
    else playTile(S.picked, b.id);
    return;
  }
  if (S.hidden) { proceed(); return; }
  if (!canAct()) return;
  if (S.hover >= 0) { chooseTile(S.hover); return; }
  if (S.picked >= 0) {
    const laid = chainLayout();
    const near = (t) => Math.hypot(t.x + t.w / 2 - x, t.y + t.h / 2 - y) < 50;
    if (near(laid[0])) playTile(S.picked, 'left');
    else if (near(laid[laid.length - 1])) playTile(S.picked, 'right');
    else S.picked = -1;
  }
}

const hudValues = () => [[nameOf(0), S.scores[0]], [nameOf(1), S.scores[1]], ['Target', S.level.target]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
/** Landscape on wide screens, portrait on phones. */
function layout(portrait) {
  W = portrait ? 520 : 900;
  H = portrait ? 800 : 600;
}

const tableArea = () => ({ x: 24, y: 96, w: W - 48, h: H - 410 });

/** Lays the line out like a snake, as large as it fits on the mat. */
function chainLayout() {
  const area = tableArea();
  let u = 34;
  let rows;
  for (; u > 7; u--) {
    rows = [[]];
    let used = 0;
    for (const tile of S.chain) {
      const len = (tile[0] === tile[1] ? u : 2 * u) + 2;
      if (used + len > area.w) { rows.push([]); used = 0; }
      rows[rows.length - 1].push({ tile, len });
      used += len;
    }
    if (rows.length * (2 * u + 8) <= area.h) break;
  }
  const out = [];
  const rowH = 2 * u + 8;
  const top = area.y + (area.h - rows.length * rowH) / 2;
  rows.forEach((row, r) => {
    const back = r % 2 === 1;
    const total = row.reduce((s, t) => s + t.len, 0);
    let x = rows.length === 1 ? area.x + (area.w - total) / 2 : back ? area.x + area.w : area.x;
    for (const { tile, len } of row) {
      const double = tile[0] === tile[1];
      const w = len - 2;
      const h = double ? 2 * u : u;
      if (back) x -= len;
      out.push({
        x: x + 1, y: top + r * rowH + (rowH - h) / 2, w, h,
        first: back ? tile[1] : tile[0], second: back ? tile[0] : tile[1], upright: double,
      });
      if (!back) x += len;
    }
  });
  return out;
}

const DOTS = [
  [], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8],
  [0, 2, 3, 4, 5, 6, 8], [0, 1, 2, 3, 5, 6, 7, 8], [0, 1, 2, 3, 4, 5, 6, 7, 8],
];
const DOT_COLORS = ['#26352b', '#26352b', '#1f7a4d', '#c0392b', '#1d5c96', '#7a3f98', '#2f7d32', '#b3541e', '#0f766e', '#8b1e3f'];

function drawDots(c, value, x, y, size) {
  c.fillStyle = DOT_COLORS[value];
  for (const k of DOTS[value]) {
    circle(c, x + size * (0.22 + 0.28 * (k % 3)), y + size * (0.22 + 0.28 * Math.floor(k / 3)), size * 0.105);
    c.fill();
  }
}

/** One tile. upright: the two halves are one above the other. */
function drawTile(c, x, y, w, h, first, second, upright) {
  const r = Math.min(w, h) * 0.18;
  c.fillStyle = 'rgba(0,0,0,.28)';
  roundRect(c, x + 2, y + 4, w, h, r); c.fill();
  c.fillStyle = '#fbf6e6';
  roundRect(c, x, y, w, h, r); c.fill();
  c.strokeStyle = '#8a9a5b';
  c.lineWidth = 1.5;
  c.stroke();
  const s = Math.min(w, h);
  c.beginPath();
  if (upright) { c.moveTo(x + w * 0.14, y + h / 2); c.lineTo(x + w * 0.86, y + h / 2); }
  else { c.moveTo(x + w / 2, y + h * 0.14); c.lineTo(x + w / 2, y + h * 0.86); }
  c.stroke();
  drawDots(c, first, x, y, s);
  drawDots(c, second, upright ? x : x + w - s, upright ? y + h - s : y, s);
}

function drawBack(c, x, y, w, h) {
  c.fillStyle = '#2f6b45';
  roundRect(c, x, y, w, h, 5); c.fill();
  c.strokeStyle = '#cfe3a2';
  c.lineWidth = 1.5;
  c.stroke();
  c.beginPath(); c.moveTo(x + w / 2, y + 6); c.lineTo(x + w / 2, y + h - 6); c.stroke();
  for (const dy of [0.33, 0.66]) { c.beginPath(); c.moveTo(x + w / 2 - 4, y + h * dy); c.lineTo(x + w / 2 + 4, y + h * dy); c.stroke(); }
}

function drawPanda(c, x, y, sway) {
  c.fillStyle = '#22231f';
  circle(c, x - 17, y - 18, 10); c.fill(); circle(c, x + 17, y - 18, 10); c.fill();
  c.fillStyle = '#f7f5ec';
  circle(c, x, y, 26); c.fill();
  c.fillStyle = '#22231f';
  for (const d of [-10, 10]) { c.beginPath(); c.ellipse(x + d, y - 3, 7, 9, d > 0 ? -0.6 : 0.6, 0, Math.PI * 2); c.fill(); }
  circle(c, x, y + 9, 4); c.fill();
  c.fillStyle = '#fff';
  circle(c, x - 9 + sway, y - 4, 2.4); c.fill(); circle(c, x + 9 + sway, y - 4, 2.4); c.fill();
}

function drawGame(c, time) {
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1f4a3a'); bg.addColorStop(1, '#0f2a22');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  // bamboo stalks at both sides
  for (const [x, shade] of [[10, '#3d7a4a'], [W - 12, '#3d7a4a'], [30, '#2c5c3a'], [W - 34, '#2c5c3a']]) {
    c.fillStyle = shade;
    c.fillRect(x - 6, 0, 12, H);
    c.fillStyle = 'rgba(210,235,150,.35)';
    for (let y = (x * 7) % 60; y < H; y += 84) c.fillRect(x - 8, y, 16, 4);
  }

  const other = 1 - viewer();
  const hidden = S.hands[other];
  if (!S.level.two) drawPanda(c, 74, 46, reduceMotion ? 0 : Math.sin(time * 1.3));
  // the other player's tiles
  const bw = Math.min(30, (W - 280) / Math.max(1, hidden.length) - 4);
  hidden.forEach((t, i) => {
    const x = 120 + i * (bw + 4);
    if (S.roundEnd) drawTile(c, x, 24, bw, bw * 2, t[0], t[1], true); else drawBack(c, x, 24, bw, bw * 2);
  });
  c.fillStyle = '#eaf4cf';
  c.textAlign = 'right';
  c.font = 'bold 16px ' + INFO.font;
  c.fillText(S.level.block ? 'No drawing' : 'Basket: ' + S.yard.length, W - 48, 44);
  c.font = '14px ' + INFO.font;
  c.fillText('Round ' + S.round, W - 48, 66);

  // the woven mat
  const a = tableArea();
  c.fillStyle = '#c9a866';
  roundRect(c, a.x - 6, a.y - 8, a.w + 12, a.h + 16, 16); c.fill();
  c.strokeStyle = 'rgba(100,70,20,.22)';
  c.lineWidth = 2;
  for (let y = a.y + 4; y < a.y + a.h; y += 12) { c.beginPath(); c.moveTo(a.x, y); c.lineTo(a.x + a.w, y); c.stroke(); }
  c.textAlign = 'center';
  if (!S.chain.length) {
    c.fillStyle = '#4a3a14';
    c.font = 'bold 20px ' + INFO.font;
    c.fillText('Lay any tile to start the line', W / 2, a.y + a.h / 2 + 6);
  }
  const laid = chainLayout();
  for (const t of laid) drawTile(c, t.x, t.y, t.w, t.h, t.first, t.second, t.upright);
  if (laid.length) {
    const marks = [laid[0], laid[laid.length - 1]];
    c.lineWidth = 3;
    c.strokeStyle = S.picked >= 0 ? '#fff27a' : 'rgba(255,255,255,.55)';
    for (const t of marks) { roundRect(c, t.x - 3, t.y - 3, t.w + 6, t.h + 6, 7); c.stroke(); }
  }

  // message
  const places = handLayout();
  const msgY = H - 290;
  c.fillStyle = 'rgba(5,20,14,.7)';
  roundRect(c, W / 2 - 220, msgY, 440, 34, 17); c.fill();
  c.fillStyle = '#f4f9dd';
  c.font = '17px ' + INFO.font;
  c.fillText(S.message, W / 2, msgY + 23, 420);

  // your tiles
  const hand = S.hands[viewer()];
  const legal = canAct() ? legalMoves(hand, S.chain).map((m) => m.i) : [];
  places.forEach((p, i) => {
    const t = hand[i];
    const lift = canAct() && (i === S.picked || i === S.cursor || i === S.hover) ? 7 : 0;
    if (S.hidden) { drawBack(c, p.x, p.y, p.w, p.h); return; }
    drawTile(c, p.x, p.y - lift, p.w, p.h, t[0], t[1], true);
    if (canAct() && !legal.includes(i)) {
      c.fillStyle = 'rgba(30,40,30,.42)';
      roundRect(c, p.x, p.y - lift, p.w, p.h, p.w * 0.18); c.fill();
    }
    if (canAct() && (i === S.hint || i === S.picked || i === S.cursor)) {
      c.lineWidth = 4;
      c.strokeStyle = i === S.hint ? '#fff27a' : '#ff9f68';
      roundRect(c, p.x - 2, p.y - lift - 2, p.w + 4, p.h + 4, p.w * 0.2); c.stroke();
    }
  });

  for (const b of buttons()) {
    const main = b.id !== 'hint';
    c.fillStyle = main ? '#f2a65a' : '#cfe3a2';
    roundRect(c, b.x, b.y, b.w, b.h, 22); c.fill();
    c.fillStyle = '#2a2410';
    c.font = 'bold 17px ' + INFO.font;
    c.fillText(b.label, b.x + b.w / 2, b.y + 28, b.w - 12);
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
  layout((window.innerWidth - 16) < (window.innerHeight - bars) * 0.95);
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
