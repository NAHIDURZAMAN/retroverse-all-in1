/* =========================================================
   100 · COURTYARD LUDO: game.js
   Race your pawns round a walled garden, for 1 to 4 players.
   Plain JavaScript and canvas, no libraries.

   Sections: 1 levels → 2 helpers and sound → 3 rules → 4 computer
             → 5 turns → 6 drawing → 7–12 shared shell
   ========================================================= */
'use strict';

const W = 600;
const H = 720;
const INFO = { id: 'courtyard-ludo', font: 'Georgia, serif' };

/* ---------------------------------------------------------
   1. Levels
   opp: seats the computer takes · tokens: pawns per colour
   slip: chance the computer plays a random move
   mine / head: pawns already out of the yard (you / each rival)
   enter: die values that let a pawn out · goal: finishing place needed
   maxLost: how often you may be sent home and still get 3 stars
   --------------------------------------------------------- */
const COLORS = [
  { name: 'Hibiscus', fill: '#c8364a', dark: '#7d1527', soft: '#f3c3c4' },
  { name: 'Jade', fill: '#1f8f6b', dark: '#0d503a', soft: '#bfe2d2' },
  { name: 'Marigold', fill: '#e39a12', dark: '#8c5a00', soft: '#fbe0a4' },
  { name: 'Indigo', fill: '#3d55b0', dark: '#1f2d69', soft: '#c8cfee' },
];
const LEVELS = [
  { name: 'Morning Stroll', text: 'Two pawns each and one gentle rival. A 1 or a 6 lets a pawn out, and one of yours is already on the path.', opp: [2], tokens: 2, slip: 0.9, mine: 1, head: 0, enter: [1, 6], goal: 1, maxLost: 1 },
  { name: 'By the Fountain', text: 'Land on a lone rival pawn to send it back to its yard. Stars mark safe tiles.', opp: [2], tokens: 2, slip: 0.7, mine: 1, head: 0, enter: [1, 6], goal: 1, maxLost: 1 },
  { name: 'Three Gardens', text: 'Two rivals now. Keep your pawns out of reach behind you.', opp: [1, 2], tokens: 2, slip: 0.7, mine: 1, head: 0, enter: [1, 6], goal: 1, maxLost: 1 },
  { name: 'Six to Start', text: 'The old rule: only a 6 lets a pawn leave the yard. Three pawns each.', opp: [2], tokens: 3, slip: 0.5, mine: 1, head: 0, enter: [6], goal: 1, maxLost: 2 },
  { name: 'Full House', text: 'All four gardens are playing. Finish first or second to pass.', opp: [1, 2, 3], tokens: 2, slip: 0.45, mine: 1, head: 0, enter: [1, 6], goal: 2, maxLost: 1 },
  { name: 'The Long Path', text: 'Four pawns each, one careful rival.', opp: [2], tokens: 4, slip: 0.3, mine: 1, head: 0, enter: [1, 6], goal: 1, maxLost: 3 },
  { name: 'Head Start', text: 'The rival begins with a pawn out and you do not.', opp: [2], tokens: 3, slip: 0.25, mine: 0, head: 1, enter: [1, 6], goal: 1, maxLost: 2 },
  { name: 'Crossfire', text: 'Two sharp rivals. Stack two pawns on a tile to shelter them.', opp: [1, 3], tokens: 3, slip: 0.15, mine: 1, head: 0, enter: [1, 6], goal: 1, maxLost: 2 },
  { name: 'Festival Night', text: 'Four gardens and three pawns each. First or second passes.', opp: [1, 2, 3], tokens: 3, slip: 0.1, mine: 0, head: 0, enter: [1, 6], goal: 2, maxLost: 3 },
  { name: 'Courtyard Keeper', text: 'The Keeper plays the full game and never slips.', opp: [2], tokens: 4, slip: 0, mine: 0, head: 0, enter: [6], goal: 1, maxLost: 3 },
];
const EXTRA = { name: 'Party game', score: false, level: { name: 'Party game', party: true, seats: ['human', 'human', 'off', 'off'], tokens: 4, slip: 0.15, mine: 0, head: 0, enter: [1, 6], goal: 1, maxLost: 0 } };
const starRules = (l) => [
  l.goal > 1 ? 'Finish first or second' : 'Bring all your pawns home first',
  `Finish first and be sent home at most ${l.maxLost + 2} times`,
  `Finish first, sent home at most ${l.maxLost} ${l.maxLost === 1 ? 'time' : 'times'}, without a hint`,
];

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
   3. Rules (pure functions)
   A pawn's place is one number, counted along its own route:
     -1 in the yard · 0…50 on the shared path · 51…55 its own lane · 56 home
   --------------------------------------------------------- */
const HOME = 56;
const TRACK = [];
for (const [x0, y0, x1, y1] of [[1, 6, 5, 6], [6, 5, 6, 0], [7, 0, 7, 0], [8, 0, 8, 5], [9, 6, 14, 6], [14, 7, 14, 7], [14, 8, 9, 8], [8, 9, 8, 14], [7, 14, 7, 14], [6, 14, 6, 9], [5, 8, 0, 8], [0, 7, 0, 6]]) {
  const count = Math.abs(x1 - x0) + Math.abs(y1 - y0);
  for (let i = 0; i <= count; i++) TRACK.push([x0 + Math.sign(x1 - x0) * i, y0 + Math.sign(y1 - y0) * i]);
}

/** Turns a grid square a quarter turn clockwise, `times` times. */
function turnCell([x, y], times) {
  for (let i = 0; i < times; i++) [x, y] = [14 - y, x];
  return [x, y];
}

const trackIndex = (player, place) => (13 * player + place) % 52;
const isSafeIndex = (i) => i % 13 === 0 || i % 13 === 8;
const onTrack = (place) => place >= 0 && place <= 50;

/** Grid square of a pawn that is out of the yard. */
function cellOf(player, place) {
  if (place <= 50) return TRACK[trackIndex(player, place)];
  if (place < HOME) return turnCell([place - 50, 7], player);
  return turnCell([6, 7], player);
}

/** A state of the board: tokens[player] is a list of places (empty for unused seats). */
function newTokens(level, seats) {
  return [0, 1, 2, 3].map((p) => {
    if (!seats[p]) return [];
    const out = seats[p] === 'human' && !level.party ? level.mine : level.head;
    return Array.from({ length: level.tokens }, (_, i) => (i < out ? 0 : -1));
  });
}

function canMove(place, die, enter) {
  if (place === -1) return enter.includes(die);
  return place < HOME && place + die <= HOME;
}

function legalMoves(tokens, player, die, enter) {
  return tokens[player].map((place, i) => (canMove(place, die, enter) ? i : -1)).filter((i) => i >= 0);
}

/** Plays one pawn on a copy of the board. The original is never changed. */
function applyMove(tokens, player, token, die) {
  const next = tokens.map((list) => list.slice());
  const from = next[player][token];
  const to = from === -1 ? 0 : from + die;
  const path = [];
  if (from === -1) path.push(0);
  else for (let p = from + 1; p <= to; p++) path.push(p);
  next[player][token] = to;
  const captured = [];
  if (onTrack(to)) {
    const at = trackIndex(player, to);
    if (!isSafeIndex(at)) {
      for (let other = 0; other < 4; other++) {
        if (other === player) continue;
        const here = next[other].map((p, i) => (onTrack(p) && trackIndex(other, p) === at ? i : -1)).filter((i) => i >= 0);
        if (here.length === 1) {               // two pawns together shelter each other
          captured.push({ player: other, token: here[0], place: next[other][here[0]] });
          next[other][here[0]] = -1;
        }
      }
    }
  }
  return { tokens: next, path, captured, home: to === HOME, from, to };
}

const allHome = (list) => list.length > 0 && list.every((p) => p === HOME);

/* ---------------------------------------------------------
   4. Computer player: gives every legal move a score
   --------------------------------------------------------- */
/** How many rival pawns could land on this pawn with their next roll. */
function threats(tokens, player, token) {
  const place = tokens[player][token];
  if (!onTrack(place)) return 0;
  const at = trackIndex(player, place);
  if (isSafeIndex(at) || tokens[player].some((p, i) => i !== token && p === place)) return 0;
  let count = 0;
  for (let other = 0; other < 4; other++) {
    if (other === player) continue;
    for (const p of tokens[other]) {
      if (!onTrack(p)) continue;
      const gap = (at - trackIndex(other, p) + 52) % 52;
      if (gap >= 1 && gap <= 6 && p + gap <= 50) count++;
    }
  }
  return count;
}

function scoreMove(tokens, player, token, die) {
  const move = applyMove(tokens, player, token, die);
  let score = move.to * 0.3;
  if (move.home) score += 100;
  for (const c of move.captured) score += 70 + c.place;
  if (move.from === -1) score += 45;
  if (move.from <= 50 && move.to > 50) score += 30;
  if (onTrack(move.to) && isSafeIndex(trackIndex(player, move.to))) score += 14;
  if (threats(move.tokens, player, token)) score -= 20 + move.to * 0.8;
  if (threats(tokens, player, token)) score += 12 + move.from * 0.6;
  return score;
}

function bestToken(tokens, player, die, enter) {
  let best = -1;
  let top = -Infinity;
  for (const token of legalMoves(tokens, player, die, enter)) {
    const score = scoreMove(tokens, player, token, die);
    if (score > top) { top = score; best = token; }
  }
  return best;
}

/* ---------------------------------------------------------
   5. Turns. S holds everything about the game being played.
   phase: roll → rolling → (choose) → moving → roll …
   --------------------------------------------------------- */
let S = null;
const HOP_TIME = 0.11;
const ROLL_TIME = reduceMotion ? 0.12 : 0.55;

function setupLevel(level) {
  const seats = [null, null, null, null];
  if (level.party) level.seats.forEach((kind, p) => { seats[p] = kind === 'off' ? null : kind; });
  else { seats[0] = 'human'; for (const p of level.opp) seats[p] = 'ai'; }
  S = {
    level, seats, tokens: newTokens(level, seats), turn: seats.findIndex(Boolean), phase: 'roll', die: 6, timer: 0.6,
    anim: null, choices: [], cursor: 0, hint: -1, hints: 0, lost: 0, captures: 0, turns: 0, sixes: 0, finished: [], message: '',
  };
  S.message = turnText();
}

const isHuman = () => S.seats[S.turn] === 'human';
const nameOf = (p) => (S.level.party ? COLORS[p].name : p === 0 ? 'You' : COLORS[p].name);
const turnText = () => (isHuman() ? (S.level.party ? COLORS[S.turn].name + ': roll the die' : 'Your turn: roll the die') : COLORS[S.turn].name + ' is playing…');

/** Throws the die. A test may pass the value it wants. */
function rollDie(value) {
  if (S.phase !== 'roll') return false;
  S.die = value || 1 + Math.floor(random() * 6);
  S.phase = 'rolling';
  S.timer = ROLL_TIME;
  S.hint = -1;
  if (isHuman()) S.turns++;
  sound.noise(0.18, 0.25, 2200);
  return true;
}

function afterRoll() {
  S.sixes = S.die === 6 ? S.sixes + 1 : 0;
  if (S.sixes === 3) { pauseTurn('Three sixes in a row: turn lost'); return; }
  S.choices = legalMoves(S.tokens, S.turn, S.die, S.level.enter);
  if (!S.choices.length) { pauseTurn(`${nameOf(S.turn)} rolled ${S.die}: no move`, S.die === 6); return; }
  S.phase = 'choose';
  S.cursor = S.choices[0];
  S.timer = 0.4;
  if (isHuman()) S.message = `You rolled ${S.die}: choose a pawn`;
}

function pauseTurn(text, again = false) {
  S.message = text;
  S.phase = 'wait';
  S.again = again;
  S.timer = 0.7;
}

/** Moves one pawn, if the die allows it. */
function moveToken(token) {
  if (S.phase !== 'choose' || !S.choices.includes(token)) return false;
  const move = applyMove(S.tokens, S.turn, token, S.die);
  S.anim = { move, token, player: S.turn, step: 0 };
  S.phase = 'moving';
  S.timer = HOP_TIME;
  S.hint = -1;
  return true;
}

function nextTurn(again) {
  S.phase = 'roll';
  S.timer = 0.5;
  if (!again) {
    S.sixes = 0;
    do { S.turn = (S.turn + 1) % 4; } while (!S.seats[S.turn] || S.finished.includes(S.turn));
  }
  S.message = again && isHuman() ? 'Roll again!' : turnText();
}

function endMove() {
  const { move, player } = S.anim;
  S.anim = null;
  S.tokens = move.tokens;
  if (move.captured.length) {
    const c = move.captured[0];
    if (player === 0 && !S.level.party) S.captures += move.captured.length;
    if (move.captured.some((x) => x.player === 0) && !S.level.party) S.lost++;
    const p = squareCentre(cellOf(player, move.to));
    burst(p.x, p.y, COLORS[c.player].fill, 18);
    floatText('Sent home!', p.x, p.y - 26, '#3a1a12');
    sound.tone(300, 0.3, 'sawtooth', 0.18, 90);
  }
  if (move.home) {
    const p = squareCentre(cellOf(player, HOME));
    burst(p.x, p.y, '#ffd45c', 20);
    sound.tone(660, 0.25, 'triangle', 0.2, 1320);
  }
  if (allHome(S.tokens[player])) {
    S.finished.push(player);
    if (gameOver()) return;
    nextTurn(false);
    return;
  }
  nextTurn(S.die === 6 || move.captured.length > 0 || move.home);
}

/** Ends the game as soon as your result is known. */
function gameOver() {
  if (S.level.party) {
    const winner = S.finished[0];
    endLevel({ stars: 1, score: 0, title: COLORS[winner].name + ' wins!', reason: 'All pawns are home.' });
    return true;
  }
  const mine = S.finished.indexOf(0);
  if (mine < 0 && S.finished.length < S.level.goal) return false;
  const place = mine < 0 ? S.level.goal + 1 : mine + 1;
  const stars = starsFor(place, S.level, S.lost, S.hints);
  const score = stars ? 1000 * (S.level.goal - place + 2) + S.captures * 100 - S.lost * 50 - S.turns * 2 : S.captures * 50;
  endLevel({
    stars, score,
    title: stars ? (place === 1 ? 'You win!' : 'Second place!') : COLORS[S.finished[0]].name + ' wins!',
    reason: `Sent home ${S.lost}× · rivals sent home ${S.captures}× · ${S.turns} rolls`,
  });
  return true;
}

function starsFor(place, level, lost, hints) {
  if (place > level.goal) return 0;
  if (place > 1 || lost > level.maxLost + 2) return 1;
  return lost > level.maxLost || hints ? 2 : 3;
}

function updateGame(dt) {
  S.timer -= dt;
  if (S.timer > 0) return;
  if (S.phase === 'rolling') afterRoll();
  else if (S.phase === 'wait') nextTurn(S.again);
  else if (S.phase === 'moving') {
    if (S.anim.step < S.anim.move.path.length) {
      S.anim.step++;
      S.timer = HOP_TIME;
      sound.tone(300 + S.anim.step * 40, 0.06, 'triangle', 0.16);
    } else endMove();
  } else if (S.phase === 'choose') {
    const same = new Set(S.choices.map((i) => S.tokens[S.turn][i])).size === 1;
    if (!isHuman()) {
      moveToken(random() < S.level.slip ? pick(S.choices) : bestToken(S.tokens, S.turn, S.die, S.level.enter));
    } else if (same) moveToken(S.choices[0]);
  } else if (S.phase === 'roll' && !isHuman()) rollDie();
}

function showHint() {
  if (S.phase !== 'choose' || !isHuman()) return;
  S.hint = bestToken(S.tokens, S.turn, S.die, S.level.enter);
  S.hints++;
  S.message = 'Hint: move the glowing pawn';
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  const digit = Number(key);
  if (key !== ' ' && digit >= 1 && digit <= 4) {
    if (isHuman()) moveToken(digit - 1);
    return true;
  }
  return false;
}

function onPress(action) {
  if (!isHuman()) return;
  if (S.phase === 'roll') { if (action === 'fire') rollDie(); return; }
  if (S.phase !== 'choose') return;
  if (action === 'fire') { moveToken(S.cursor); return; }
  const step = action === 'right' || action === 'down' ? 1 : -1;
  const at = S.choices.indexOf(S.cursor);
  S.cursor = S.choices[(at + step + S.choices.length) % S.choices.length];
}

const DIE_BOX = { x: 22, y: 618, s: 84 };
const HINT_BOX = { x: 470, y: 634, w: 112, h: 52 };
const inside = (x, y, b) => x >= b.x && x <= b.x + (b.w || b.s) && y >= b.y && y <= b.y + (b.h || b.s);

function onPointer(type, x, y) {
  if (type !== 'down') return;
  if (inside(x, y, HINT_BOX)) { showHint(); return; }
  if (!isHuman()) return;
  if (S.phase === 'roll') { rollDie(); return; }        // tap anywhere to roll
  if (S.phase !== 'choose') return;
  let best = -1;
  let near = 34;
  for (const token of S.choices) {
    const p = pawnSpot(S.turn, token);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < near) { near = d; best = token; }
  }
  if (best >= 0) moveToken(best);
}

const homeCount = (p) => S.tokens[p].filter((t) => t === HOME).length;
function hudValues() {
  const rivals = [1, 2, 3].filter((p) => S.seats[p]);
  return [
    [S.level.party ? 'Turn' : 'Your home', S.level.party ? COLORS[S.turn].name : `${homeCount(0)}/${S.level.tokens}`],
    [S.level.party ? 'Home' : 'Best rival', `${S.level.party ? homeCount(S.turn) : Math.max(0, ...rivals.map(homeCount))}/${S.level.tokens}`],
    ['Die', S.die],
  ];
}

/* ---------------------------------------------------------
   6. Drawing
   --------------------------------------------------------- */
const CELL = 40;
const squareCentre = ([x, y]) => ({ x: x * CELL + CELL / 2, y: y * CELL + CELL / 2 });
const YARDS = [[0, 0], [9, 0], [9, 9], [0, 9]];

/** Where a pawn is drawn: pawns that share a square stand side by side. */
function pawnSpot(player, token) {
  const place = S.tokens[player][token];
  if (place === -1) {
    const [x, y] = YARDS[player];
    return { x: (x + 2 + (token % 2) * 2) * CELL, y: (y + 2 + Math.floor(token / 2) * 2) * CELL, size: 1.15 };
  }
  const cell = cellOf(player, place);
  const base = squareCentre(cell);
  if (place === HOME) {
    const dir = turnCell([6, 7], player);
    const side = turnCell([6, 6 + token * 0.66], player);
    return { x: base.x + (side[0] - dir[0]) * CELL * 0.55, y: base.y + (side[1] - dir[1]) * CELL * 0.55, size: 0.62 };
  }
  const here = [];
  for (let p = 0; p < 4; p++) {
    S.tokens[p].forEach((t, i) => {
      if (t < 0 || t === HOME) return;
      const c = cellOf(p, t);
      if (c[0] === cell[0] && c[1] === cell[1]) here.push(p * 4 + i);
    });
  }
  if (here.length < 2) return { x: base.x, y: base.y, size: 1 };
  const k = here.indexOf(player * 4 + token);
  return { x: base.x + ((k % 2) * 2 - 1) * 8, y: base.y + (Math.floor(k / 2) - (here.length > 2 ? 0.5 : 0)) * 13, size: 0.72 };
}

/** Every colour also has its own shape, so colour is never the only clue. */
function emblem(c, player, x, y, r) {
  c.beginPath();
  if (player === 0) c.arc(x, y, r * 0.8, 0, Math.PI * 2);
  else {
    const sides = player === 1 ? 3 : 4;
    const turn = player === 2 ? Math.PI / 4 : -Math.PI / 2;
    for (let i = 0; i < sides; i++) {
      const a = turn + (i * Math.PI * 2) / sides;
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath();
  }
  c.fill();
}

function drawPawn(c, player, x, y, size, glow) {
  const r = 14 * size;
  if (glow) {
    c.strokeStyle = glow; c.lineWidth = 3.5;
    circle(c, x, y, r + 5); c.stroke();
  }
  c.fillStyle = 'rgba(40,10,0,.35)';
  circle(c, x + 2, y + 3, r); c.fill();
  c.fillStyle = COLORS[player].dark;
  circle(c, x, y, r); c.fill();
  c.fillStyle = COLORS[player].fill;
  circle(c, x, y - 2 * size, r * 0.82); c.fill();
  c.fillStyle = '#fff8e8';
  emblem(c, player, x, y - 2 * size, r * 0.44);
}

function drawStar(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath();
  c.fill();
}

function drawBoard(c, time) {
  c.fillStyle = '#b9623c';
  c.fillRect(0, 0, W, H);
  // Flagstones between the gardens
  c.strokeStyle = '#8b6a4c';
  c.lineWidth = 1.5;
  for (let i = 0; i < TRACK.length; i++) {
    const [x, y] = TRACK[i];
    c.fillStyle = i % 13 === 0 ? COLORS[i / 13].soft : (x + y) % 2 ? '#f4e7cc' : '#eedbb8';
    c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
    c.strokeRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
    if (isSafeIndex(i)) {
      c.fillStyle = i % 13 === 0 ? COLORS[i / 13].fill : '#a98a62';
      drawStar(c, x * CELL + 20, y * CELL + 20, 13);
    }
  }
  for (let p = 0; p < 4; p++) {
    for (let step = 51; step < HOME; step++) {
      const [x, y] = cellOf(p, step);
      c.fillStyle = COLORS[p].fill;
      c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
      c.fillStyle = 'rgba(255,255,255,.35)';
      emblem(c, p, x * CELL + 20, y * CELL + 20, 8);
    }
    // The yard: a walled garden with a tree in each corner
    const [gx, gy] = YARDS[p];
    const x = gx * CELL;
    const y = gy * CELL;
    c.globalAlpha = S.seats[p] ? 1 : 0.45;
    c.fillStyle = COLORS[p].fill;
    roundRect(c, x + 3, y + 3, 234, 234, 18); c.fill();
    c.fillStyle = COLORS[p].soft;
    roundRect(c, x + 28, y + 28, 184, 184, 40); c.fill();
    c.fillStyle = '#56753a';
    for (const [dx, dy] of [[24, 24], [216, 24], [24, 216], [216, 216]]) {
      for (let k = 0; k < 5; k++) { circle(c, x + dx + Math.cos(k * 1.26) * 7, y + dy + Math.sin(k * 1.26) * 7, 8); c.fill(); }
    }
    for (let k = 0; k < S.level.tokens; k++) {
      c.fillStyle = 'rgba(255,255,255,.75)';
      circle(c, x + 80 + (k % 2) * 80, y + 80 + Math.floor(k / 2) * 80, 24); c.fill();
    }
    c.fillStyle = COLORS[p].dark;
    c.font = 'bold 17px ' + INFO.font;
    c.textAlign = 'center';
    c.fillText(COLORS[p].name + (S.seats[p] === 'human' && !S.level.party ? ' (you)' : ''), x + 120, y + 127);
    c.globalAlpha = 1;
    if (S.turn === p && S.seats[p]) {
      c.strokeStyle = '#fff3b0'; c.lineWidth = 5;
      roundRect(c, x + 6, y + 6, 228, 228, 16); c.stroke();
    }
  }
  // The middle: four wedges around a little fountain
  const corners = [[240, 240], [360, 240], [360, 360], [240, 360]];
  for (let p = 0; p < 4; p++) {
    const a = corners[(p + 3) % 4];
    const b = corners[p];
    c.fillStyle = COLORS[p].dark;
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(300, 300); c.closePath(); c.fill();
  }
  c.fillStyle = '#e8dcc0'; circle(c, 300, 300, 24); c.fill();
  c.fillStyle = '#5fa9c4'; circle(c, 300, 300, 18); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.5;
  const ripple = reduceMotion ? 0.5 : (time * 0.7) % 1;
  circle(c, 300, 300, 4 + ripple * 13); c.stroke();
}

const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };

function drawGame(c, time) {
  drawBoard(c, time);
  const moving = S.anim;
  for (let p = 0; p < 4; p++) {
    for (let i = 0; i < S.tokens[p].length; i++) {
      if (moving && moving.player === p && moving.token === i) continue;
      const spot = pawnSpot(p, i);
      const chosen = S.phase === 'choose' && p === S.turn && isHuman() && S.choices.includes(i);
      const glow = !chosen ? null : i === S.hint ? '#1b7cff' : i === S.cursor ? '#2b1208' : 'rgba(43,18,8,.4)';
      drawPawn(c, p, spot.x, spot.y, spot.size, glow);
      if (chosen) {
        c.fillStyle = '#2b1208'; c.font = 'bold 12px ' + INFO.font; c.textAlign = 'center';
        c.fillText(i + 1, spot.x, spot.y - 20);
      }
    }
  }
  if (moving) {
    const { move, player, step } = moving;
    const from = step === 0 ? pawnSpot(player, moving.token) : squareCentre(cellOf(player, move.path[step - 1]));
    const next = move.path[Math.min(step, move.path.length - 1)];
    const to = squareCentre(cellOf(player, next));
    const t = step < move.path.length ? clamp(1 - S.timer / HOP_TIME, 0, 1) : 1;
    const hop = reduceMotion ? 0 : Math.sin(t * Math.PI) * 14;
    drawPawn(c, player, lerp(from.x, to.x, t), lerp(from.y, to.y, t) - hop, 1.1);
  }

  // Panel: die, message and hint
  c.fillStyle = '#5b2a1c';
  c.fillRect(0, 600, W, 120);
  const d = DIE_BOX;
  c.fillStyle = COLORS[S.turn].fill;
  roundRect(c, d.x - 5, d.y - 5, d.s + 10, d.s + 10, 20); c.fill();
  c.fillStyle = '#fff6e2';
  roundRect(c, d.x, d.y, d.s, d.s, 16); c.fill();
  const face = S.phase === 'rolling' && !reduceMotion ? 1 + (Math.floor(time * 16) % 6) : S.die;
  c.fillStyle = '#3a1a12';
  for (const [dx, dy] of PIPS[face]) { circle(c, d.x + 42 + dx * 23, d.y + 42 + dy * 23, 7.5); c.fill(); }
  c.textAlign = 'center';
  c.fillStyle = '#ffeccb';
  c.font = 'bold 21px ' + INFO.font;
  c.fillText(S.message, 290, 655, 330);
  c.font = '15px ' + INFO.font;
  c.fillText(S.phase === 'roll' && isHuman() ? 'Tap or press Space to roll' : COLORS[S.turn].name + '’s turn', 290, 688, 330);
  c.fillStyle = '#f0b13c';
  roundRect(c, HINT_BOX.x, HINT_BOX.y, HINT_BOX.w, HINT_BOX.h, 24); c.fill();
  c.fillStyle = '#3a1a12';
  c.font = 'bold 18px ' + INFO.font;
  c.fillText('Hint (H)', HINT_BOX.x + HINT_BOX.w / 2, 667);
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

/** The party setup: each seat is a person, the computer or empty. */
function showSetup() {
  const list = $('seat-list');
  list.textContent = '';
  const seats = EXTRA.level.seats;
  const words = { human: 'Person', ai: 'Computer', off: 'Nobody' };
  seats.forEach((kind, p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn seat';
    b.style.borderLeftColor = COLORS[p].fill;
    b.textContent = COLORS[p].name + ': ' + words[kind];
    b.addEventListener('click', () => { sound.init(); sound.click(); cycleSeat(p); });
    list.appendChild(b);
  });
  $('setup-start').disabled = !partyIsValid(seats);
  if (game.state !== 'setup') showScreen('setup');
}

/** At least two gardens must play, and at least one must be a person. */
const partyIsValid = (seats) => seats.filter((s) => s !== 'off').length >= 2 && seats.includes('human');

function cycleSeat(p) {
  const order = ['human', 'ai', 'off'];
  const seats = EXTRA.level.seats;
  seats[p] = order[(order.indexOf(seats[p]) + 1) % 3];
  showSetup();
  $('seat-list').children[p].focus();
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
   9. Input: keyboard, on-screen buttons and the canvas itself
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
bind('extra-btn', showSetup);
bind('setup-start', startExtra);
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
   10. Canvas size: as large as fits, sharp on high-density screens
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
   11. Main loop: the rules always move in equal steps of 1/120 s,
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
   12. Start-up
   --------------------------------------------------------- */
loadProgress();
updateSoundButtons();
setupLevel(LEVELS[0]);     // a first scene to show behind the menu
resize();
showMenu();
requestAnimationFrame(frame);
