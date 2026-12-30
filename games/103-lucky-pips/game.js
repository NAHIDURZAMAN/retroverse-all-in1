/* =========================================================
   103 · LUCKY PIPS: game.js
   Five dice and a scorecard, under the fireflies.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → rules (pure functions)
             → advisor (best choices) → turns → drawing → shared shell
   ========================================================= */
'use strict';

let W = 900;
let H = 600;
const INFO = { id: 'lucky-pips', font: '"Trebuchet MS", Verdana, sans-serif' };

/* ---------------------------------------------------------
   Levels
   rows: which lines are on the card · rolls: throws per turn
   ordered: fill the card from top to bottom · double: a row worth twice
   goals: points for 1, 2 and 3 stars
   --------------------------------------------------------- */
const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const LEVELS = [
  { name: 'First Glow', text: 'Six turns, six numbers. Each row adds up only its own number.', rows: [0, 1, 2, 3, 4, 5], rolls: 3, goals: [45, 54, 62] },
  { name: 'Patterns', text: 'A short card of shapes: a triple, a cottage, a ladder and anything.', rows: [6, 8, 9, 12], rolls: 3, goals: [55, 73, 84] },
  { name: 'High Numbers', text: 'Only the big numbers and a few shapes.', rows: [3, 4, 5, 6, 8, 12], rolls: 3, goals: [80, 95, 108] },
  { name: 'The Whole Card', text: 'All 13 rows. Reach 63 in the number rows for 35 extra points.', rows: ALL, rolls: 3, goals: [170, 210, 245] },
  { name: 'Spare Throw', text: 'Four throws each turn. Aim high!', rows: ALL, rolls: 4, goals: [200, 250, 295] },
  { name: 'Twin Lanterns', text: 'The long ladder counts double tonight.', rows: ALL, rolls: 3, double: 10, goals: [190, 240, 290] },
  { name: 'Shapes Only', text: 'No number rows: six tricky shapes.', rows: [6, 7, 8, 9, 10, 11], rolls: 3, goals: [65, 90, 115] },
  { name: 'Top to Bottom', text: 'You must fill the rows in order, from the top.', rows: ALL, rolls: 3, ordered: true, goals: [90, 115, 142] },
  { name: 'Quick Hands', text: 'Only two throws each turn.', rows: ALL, rolls: 2, goals: [130, 165, 190] },
  { name: 'Firefly Night', text: 'The full card, with five of a kind worth double. Make it shine!', rows: ALL, rolls: 3, double: 11, goals: [165, 210, 270] },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', rows: ALL, rolls: 3, two: true, goals: [1, 1, 1] } };
const starRules = (l) => l.goals.map((g, i) => `Score ${g} points${i === 2 ? ', without a hint' : ' or more'}`);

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
   Rules. dice is a list of five numbers from 1 to 6.
   --------------------------------------------------------- */
const ROW_NAMES = ['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Triple', 'Quartet', 'Cottage', 'Short Ladder', 'Long Ladder', 'Firefly Five', 'Anything'];
const ROW_HELP = ['add the 1s', 'add the 2s', 'add the 3s', 'add the 4s', 'add the 5s', 'add the 6s', '3 alike: add all', '4 alike: add all', '3 + 2 alike: 25', '4 in a row: 30', '5 in a row: 40', '5 alike: 50', 'add all'];
const BONUS_AT = 63;
const BONUS = 35;

function scoreFor(row, dice) {
  const count = [0, 0, 0, 0, 0, 0, 0];
  let sum = 0;
  for (const d of dice) { count[d]++; sum += d; }
  if (row < 6) return count[row + 1] * (row + 1);
  const most = Math.max(...count);
  const run = count.slice(1).map((c) => (c ? '1' : '0')).join('');
  switch (row) {
    case 6: return most >= 3 ? sum : 0;
    case 7: return most >= 4 ? sum : 0;
    case 8: return most === 5 || (count.includes(3) && count.includes(2)) ? 25 : 0;
    case 9: return run.includes('1111') ? 30 : 0;
    case 10: return run.includes('11111') ? 40 : 0;
    case 11: return most === 5 ? 50 : 0;
    default: return sum;
  }
}

/** Points a row is worth on this level (some levels double one row). */
const rowPoints = (level, row, dice) => scoreFor(row, dice) * (level.double === row ? 2 : 1);

const upperSum = (card) => [0, 1, 2, 3, 4, 5].reduce((s, r) => s + (card[r] || 0), 0);
const bonusOf = (card) => (upperSum(card) >= BONUS_AT ? BONUS : 0);
const totalOf = (card) => Object.values(card).reduce((s, v) => s + v, 0) + bonusOf(card);
const openRows = (level, card) => {
  const open = level.rows.filter((r) => card[r] === undefined);
  return level.ordered ? open.slice(0, 1) : open;
};

/* ---------------------------------------------------------
   Advisor: works out which dice to hold and which row to fill.
   There are only 252 different throws, so it can look at every
   one of them, for every way of holding dice.
   --------------------------------------------------------- */
let table = null;

function buildTable() {
  const sets = [[]];                       // every sorted group of 0 to 5 dice
  for (let at = 0; at < sets.length; at++) {
    const s = sets[at];
    if (s.length < 5) for (let v = s.length ? s[s.length - 1] : 1; v <= 6; v++) sets.push([...s, v]);
  }
  const id = new Map(sets.map((s, i) => [s.join(''), i]));
  const next = sets.map((s) => (s.length < 5 ? [1, 2, 3, 4, 5, 6].map((v) => id.get([...s, v].sort().join(''))) : null));
  const hands = sets.map((s, i) => i).filter((i) => sets[i].length === 5);
  const subs = hands.map((i) => {          // every group of dice you could hold from a throw
    const out = new Set();
    for (let mask = 0; mask < 32; mask++) out.add(id.get(sets[i].filter((v, k) => mask & (1 << k)).join('')));
    return [...out];
  });
  table = { sets, id, next, hands, subs };
}

/** How good it is, on average, to keep a row open for later. */
const PAR = [1.9, 5.3, 8.6, 12.2, 15.7, 19.2, 21.7, 13.1, 22.6, 29.5, 32.7, 16.9, 22];

function rowValue(level, card, row, dice) {
  const open = level.rows.filter((r) => card[r] === undefined).length;
  let value = rowPoints(level, row, dice) - (open > 1 && !level.ordered ? PAR[row] * (level.double === row ? 2 : 1) * (level.rolls === 2 ? 0.85 : 1) : 0);
  if (row < 6 && level.rows.includes(0) && upperSum(card) < BONUS_AT) value += (scoreFor(row, dice) - 3 * (row + 1)) * 0.7;
  return value;
}

function bestRow(level, card, dice) {
  let best = -1;
  let value = -Infinity;
  for (const row of openRows(level, card)) {
    const v = rowValue(level, card, row, dice);
    if (v > value) { best = row; value = v; }
  }
  return best;
}

/** The dice to keep (true = hold) with `rolls` throws still to come. */
function bestHold(level, card, dice, rolls) {
  if (!table) buildTable();
  const { sets, id, next, hands, subs } = table;
  const open = openRows(level, card);
  const value = new Array(sets.length).fill(0);
  for (const h of hands) value[h] = Math.max(...open.map((r) => rowValue(level, card, r, sets[h])));
  let holdValue;
  for (let k = 0; k < rolls; k++) {
    // The value of holding a group is the average over the next die added to it
    holdValue = value.slice();
    for (let i = sets.length - 1; i >= 0; i--) if (next[i]) holdValue[i] = next[i].reduce((s, j) => s + holdValue[j], 0) / 6;
    if (k < rolls - 1) hands.forEach((h, n) => { value[h] = Math.max(...subs[n].map((s) => holdValue[s])); });
  }
  const n = hands.indexOf(id.get([...dice].sort().join('')));
  let best = subs[n][0];
  for (const s of subs[n]) if (holdValue[s] > holdValue[best] + 1e-9) best = s;
  const want = sets[best].slice();
  return dice.map((d) => {
    const k = want.indexOf(d);
    if (k < 0) return false;
    want.splice(k, 1);
    return true;
  });
}

/* ---------------------------------------------------------
   Turns. S holds everything about the game being played.
   --------------------------------------------------------- */
let S = null;
const ROLL_TIME = 0.45;

function setupLevel(level) {
  S = {
    level, cards: level.two ? [{}, {}] : [{}], turn: 0, dice: [1, 2, 3, 4, 5], held: [false, false, false, false, false],
    rollsLeft: level.rolls, rolling: 0, cursor: level.rows[0], hover: -1, hints: 0, hintRow: -1, message: '',
  };
  S.message = level.two ? 'Player 1: roll the dice' : 'Roll the dice';
}

const card = () => S.cards[S.turn];
const thrown = () => S.rollsLeft < S.level.rolls;

function roll() {
  if (S.rolling > 0) return false;
  if (S.rollsLeft <= 0) { S.message = 'No throws left: choose a row'; return false; }
  if (S.held.every(Boolean)) { S.message = 'All dice are held'; return false; }
  S.dice = S.dice.map((d, i) => (S.held[i] ? d : 1 + Math.floor(random() * 6)));
  S.rollsLeft--;
  S.rolling = reduceMotion || game.silent ? 0 : ROLL_TIME;
  S.hintRow = -1;
  S.message = S.rollsLeft ? 'Tap dice to hold them, or choose a row' : 'Choose a row';
  sound.noise(0.22, 0.3, 1800);
  return true;
}

function toggleHold(i) {
  if (!thrown() || !S.rollsLeft || S.rolling > 0) return false;
  S.held[i] = !S.held[i];
  sound.tone(S.held[i] ? 620 : 420, 0.07, 'sine', 0.2);
  return true;
}

function scoreRow(row) {
  if (!thrown() || S.rolling > 0 || !openRows(S.level, card()).includes(row)) return false;
  const points = rowPoints(S.level, row, S.dice);
  const had = bonusOf(card());
  card()[row] = points;
  const who = S.level.two ? `Player ${S.turn + 1}` : 'You';
  S.message = `${who}: ${points} in ${ROW_NAMES[row]}` + (bonusOf(card()) > had ? ` and ${BONUS} bonus!` : '');
  if (points) sound.tone(440, 0.25, 'triangle', 0.2, 880); else sound.tone(220, 0.2, 'triangle', 0.18, 150);
  const at = rowRect(row);
  burst(at.x + at.w - 30, at.y + at.h / 2, '#ffe27a', points >= 25 ? 24 : 8);
  if (S.cards.every((c) => S.level.rows.every((r) => c[r] !== undefined))) { finishGame(); return true; }
  if (S.level.two) S.turn = 1 - S.turn;
  S.held = [false, false, false, false, false];
  S.rollsLeft = S.level.rolls;
  S.hintRow = -1;
  S.cursor = openRows(S.level, card())[0];
  return true;
}

function starsFor(score, level, hints) {
  if (score < level.goals[0]) return 0;
  if (score >= level.goals[2] && hints === 0) return 3;
  return score >= level.goals[1] ? 2 : 1;
}

function finishGame() {
  const totals = S.cards.map(totalOf);
  if (S.level.two) {
    const [a, b] = totals;
    endLevel({ stars: 1, score: Math.max(a, b), title: a === b ? 'A draw!' : `Player ${a > b ? 1 : 2} wins!`, reason: `Player 1: ${a} · Player 2: ${b}` });
    return;
  }
  const stars = starsFor(totals[0], S.level, S.hints);
  endLevel({ stars, score: totals[0], title: stars ? 'Lovely throwing!' : 'Not enough glow', reason: `Goal: ${S.level.goals[0]} points` });
}

function showHint() {
  if (S.rolling > 0) return;
  if (!thrown()) { S.message = 'Hint: roll first'; return; }
  S.hints++;
  const row = bestRow(S.level, card(), S.dice);
  if (S.rollsLeft) {
    const keep = bestHold(S.level, card(), S.dice, S.rollsLeft);
    if (!keep.every(Boolean)) {
      S.held = keep;
      S.message = 'Hint: hold these, then roll';
      return;
    }
  }
  S.hintRow = row;
  S.cursor = row;
  S.message = `Hint: fill ${ROW_NAMES[row]}`;
}

function updateGame(dt) {
  if (S.rolling > 0) S.rolling = Math.max(0, S.rolling - dt);
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  if (key === ' ') { roll(); return true; }
  if (key === 'Enter') { scoreRow(S.cursor); return true; }
  if (/^[1-5]$/.test(key)) { toggleHold(Number(key) - 1); return true; }
  return false;
}

function onPress(action) {
  const open = openRows(S.level, card());
  const step = action === 'up' || action === 'left' ? -1 : action === 'down' || action === 'right' ? 1 : 0;
  if (step) S.cursor = open[(Math.max(0, open.indexOf(S.cursor)) + step + open.length) % open.length];
}

const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

function onPointer(type, x, y) {
  const open = openRows(S.level, card());
  S.hover = open.find((r) => inside(rowRect(r), x, y)) ?? -1;
  if (S.hover >= 0) S.cursor = S.hover;
  if (type !== 'down') return;
  if (S.hover >= 0) { if (!scoreRow(S.hover)) S.message = 'Roll the dice first'; return; }
  for (let i = 0; i < 5; i++) if (inside(dieRect(i), x, y)) { toggleHold(i); return; }
  const [rollButton, hintButton] = buttons();
  if (inside(rollButton, x, y)) roll();
  else if (inside(hintButton, x, y)) showHint();
}

const hudValues = () => (S.level.two
  ? [['Player 1', totalOf(S.cards[0])], ['Player 2', totalOf(S.cards[1])], ['Turn', 'P' + (S.turn + 1)]]
  : [['Score', totalOf(S.cards[0])], ['Goal', S.level.goals[0]], ['Turns left', S.level.rows.filter((r) => card()[r] === undefined).length]]);

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
/** Dice beside the card on wide screens, above it on phones. */
function layout(portrait) {
  W = portrait ? 520 : 900;
  H = portrait ? 840 : 600;
}

const portraitNow = () => W < H;
const trayCenter = () => (portraitNow() ? W / 2 : 255);

function dieRect(i) {
  const size = 80;
  const x = trayCenter() - (5 * size + 4 * 12) / 2 + i * (size + 12);
  return { x, y: portraitNow() ? 92 : 220, w: size, h: size };
}

function buttons() {
  const cx = trayCenter();
  const y = portraitNow() ? 214 : 384;
  return [{ x: cx - 170, y, w: 220, h: 56 }, { x: cx + 64, y, w: 106, h: 56 }];
}

const cardRect = () => (portraitNow() ? { x: 40, y: 292, w: W - 80, h: H - 304 } : { x: 520, y: 14, w: 362, h: H - 28 });

function rowRect(row) {
  const c = cardRect();
  const h = 36;
  return { x: c.x + 8, y: c.y + 36 + S.level.rows.indexOf(row) * h, w: c.w - 16, h: h - 3 };
}

const DIE_DOTS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

function drawDie(c, x, y, size, value, held, tilt) {
  c.save();
  c.translate(x + size / 2, y + size / 2);
  c.rotate(tilt);
  c.fillStyle = 'rgba(0,0,0,.35)';
  roundRect(c, -size / 2 + 4, -size / 2 + 8, size, size, 16); c.fill();
  c.fillStyle = held ? '#ffe27a' : '#fff6e8';
  roundRect(c, -size / 2, -size / 2, size, size, 16); c.fill();
  c.strokeStyle = held ? '#c4571f' : '#b9a7d6';
  c.lineWidth = held ? 5 : 2;
  c.stroke();
  c.fillStyle = '#3b2463';
  for (const k of DIE_DOTS[value]) {
    circle(c, ((k % 3) - 1) * size * 0.27, (Math.floor(k / 3) - 1) * size * 0.27, size * 0.085);
    c.fill();
  }
  c.restore();
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#171345'); sky.addColorStop(1, '#4a2a6a');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  // fireflies
  const t = reduceMotion ? 0 : time;
  for (let i = 0; i < 26; i++) {
    const x = (i * 173.3) % W + Math.sin(t * 0.6 + i) * 10;
    const y = (i * 97.7) % H + Math.cos(t * 0.5 + i * 2) * 10;
    c.fillStyle = 'rgba(255,226,122,.15)';
    circle(c, x, y, 8); c.fill();
    c.fillStyle = '#ffe27a';
    circle(c, x, y, 2); c.fill();
  }

  const cx = trayCenter();
  const tall = portraitNow();
  c.textAlign = 'center';
  if (!tall) {
    c.fillStyle = '#ffe27a';
    c.font = 'bold 42px Georgia, serif';
    c.fillText('Lucky Pips', cx, 100);
  }
  c.fillStyle = '#f5ecff';
  c.font = '19px ' + INFO.font;
  c.fillText(S.message, cx, tall ? 40 : 160, tall ? W - 30 : 480);
  c.font = '15px ' + INFO.font;
  c.fillStyle = '#cbb8ee';
  c.fillText(`Throws left: ${S.rollsLeft}`, cx, tall ? 68 : 190);

  // the tray and dice
  c.fillStyle = 'rgba(10,6,34,.5)';
  roundRect(c, cx - 250, (tall ? 80 : 208), 500, 106, 20); c.fill();
  for (let i = 0; i < 5; i++) {
    const r = dieRect(i);
    const spinning = S.rolling > 0 && !S.held[i];
    const value = spinning ? 1 + Math.floor(Math.random() * 6) : S.dice[i];
    const tilt = spinning ? Math.sin(time * 30 + i * 2) * 0.3 : 0;
    if (!thrown()) { c.globalAlpha = 0.4; }
    drawDie(c, r.x, r.y - (S.held[i] ? 6 : 0), r.w, value, S.held[i], tilt);
    c.globalAlpha = 1;
    if (S.held[i]) {
      c.fillStyle = '#ffe27a';
      c.font = 'bold 12px ' + INFO.font;
      c.fillText('HELD', r.x + r.w / 2, r.y + r.h + 12);
    }
  }

  const [rb, hb] = buttons();
  c.fillStyle = S.rollsLeft ? '#ff8f6b' : '#7b6a99';
  roundRect(c, rb.x, rb.y, rb.w, rb.h, 28); c.fill();
  c.fillStyle = '#cdb9f5';
  roundRect(c, hb.x, hb.y, hb.w, hb.h, 28); c.fill();
  c.fillStyle = '#241245';
  c.font = 'bold 21px ' + INFO.font;
  c.fillText('Roll (Space)', rb.x + rb.w / 2, rb.y + 36);
  c.font = 'bold 17px ' + INFO.font;
  c.fillText('Hint (H)', hb.x + hb.w / 2, hb.y + 35);
  if (!tall) {
    c.fillStyle = '#cbb8ee';
    c.font = '14px ' + INFO.font;
    c.fillText('Keys 1–5 hold dice · ↑ ↓ choose a row · Enter scores it', cx, 490);
  }
  drawCard(c);
}

function drawCard(c) {
  const box = cardRect();
  const two = !!S.level.two;
  const height = 36 + S.level.rows.length * 36 + 40;
  c.fillStyle = '#fbf1dc';
  roundRect(c, box.x, box.y, box.w, Math.min(box.h, height), 16); c.fill();
  c.fillStyle = '#3b2463';
  c.font = 'bold 15px ' + INFO.font;
  c.textAlign = 'left';
  c.fillText('SCORECARD', box.x + 18, box.y + 24);
  const colX = (p) => box.x + box.w - (two ? 74 - p * 46 : 36);
  if (two) { c.textAlign = 'center'; c.fillText('P1', colX(0), box.y + 24); c.fillText('P2', colX(1), box.y + 24); }
  const open = openRows(S.level, card());
  for (const row of S.level.rows) {
    const r = rowRect(row);
    const free = open.includes(row);
    c.fillStyle = row === S.hintRow ? '#ffe27a' : free && row === S.cursor ? '#f3d3b0' : free ? '#f1e3c6' : '#fbf1dc';
    roundRect(c, r.x, r.y, r.w, r.h, 8); c.fill();
    if (free && row === S.cursor) { c.strokeStyle = '#c4571f'; c.lineWidth = 2.5; c.stroke(); }
    c.fillStyle = card()[row] === undefined && !free ? '#94839f' : '#2d1b4e';
    c.textAlign = 'left';
    c.font = 'bold 15px ' + INFO.font;
    const name = ROW_NAMES[row] + (S.level.double === row ? ' ×2' : '');
    c.fillText(name, r.x + 10, r.y + 22, 130);
    c.font = '12px ' + INFO.font;
    c.fillStyle = '#7a6890';
    c.fillText(ROW_HELP[row], r.x + 148, r.y + 21, two ? 80 : 120);
    c.textAlign = 'center';
    c.font = 'bold 18px ' + INFO.font;
    S.cards.forEach((cd, p) => {
      if (cd[row] !== undefined) { c.fillStyle = '#2d1b4e'; c.fillText(cd[row], colX(p), r.y + 23); }
      else if (p === S.turn && free && thrown() && S.rolling <= 0) { c.fillStyle = '#c4571f'; c.fillText(rowPoints(S.level, row, S.dice), colX(p), r.y + 23); }
    });
  }
  const y = box.y + 36 + S.level.rows.length * 36 + 25;
  c.fillStyle = '#3b2463';
  c.textAlign = 'left';
  c.font = 'bold 14px ' + INFO.font;
  if (S.level.rows.includes(0)) c.fillText(`Numbers ${upperSum(card())} / ${BONUS_AT}  (+${BONUS})`, box.x + 18, y);
  c.textAlign = 'right';
  c.fillText(S.cards.map(totalOf).join('  |  ') + ' points', box.x + box.w - 18, y);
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
