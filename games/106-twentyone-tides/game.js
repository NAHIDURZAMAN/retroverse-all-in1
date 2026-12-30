/* =========================================================
   106 · TWENTY-ONE TIDES: game.js
   Card arithmetic by the sea: pour numbered tide stones into
   rock pools, reach each pool's mark and never overflow it.
   Played for points only. Plain JavaScript and canvas.

   Sections: 1 levels → 2 helpers and sound → 3 rules (pure functions)
             → 4 turns and controls → 5 drawing and stars → 6–11 shared shell
   ========================================================= */
'use strict';

let W = 960;                 // the shore changes shape for tall (phone) screens
let H = 700;
const INFO = { id: 'twentyone-tides', font: '"Trebuchet MS", "Segoe UI", sans-serif' };
const WIDE = { w: 960, h: 700 };

/* ---------------------------------------------------------
   1. Levels
   pools: the mark of each pool · stones: stones in this tide
   see: stones you can read ahead (with the one in hand)
   skips: stones you may throw back · floods: overflows that end the level
   deal: shuffle number · goal: points for 1, 2 and 3 stars
   sol: one very good line of play (used by the tests)
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Shallows', text: 'Two pools, both marked 21. Pour stones in, then drain a pool when it stands at 16 or more. Exactly 21 drains by itself.', pools: [21, 21], stones: 20, see: 4, skips: 3, floods: 3, deal: 106000, goal: [290, 420, 710],
    sol: '0111011111a011b1000101' },
  { name: 'Three Pools', text: 'A third pool gives you more room. Draining clean pools one after another pays a growing bonus.', pools: [21, 21, 21], stones: 28, see: 4, skips: 3, floods: 3, deal: 106100, goal: [490, 700, 1160],
    sol: '01020100a010a0220122121k221212' },
  { name: 'Rising Water', text: 'A longer tide, and you read only three stones ahead.', pools: [21, 21, 21], stones: 34, see: 3, skips: 3, floods: 3, deal: 106200, goal: [600, 840, 1370],
    sol: '0001201201021000a020211a001002110111' },
  { name: 'Stingy Sea', text: 'Only two stones may be thrown back. Think before you pour.', pools: [21, 21, 21], stones: 36, see: 3, skips: 2, floods: 3, deal: 106300, goal: [630, 880, 1390],
    sol: '010100002220a02200020a0112022002111211' },
  { name: 'The Shallow Rock', text: 'The third pool is shallow: its mark is 17. It drains from 12 up.', pools: [21, 21, 17], stones: 36, see: 3, skips: 2, floods: 3, deal: 106400, goal: [770, 1050, 1640],
    sol: '001202c221b1111b20101222012222112121001' },
  { name: 'Short Sight', text: 'Sea mist: you read just two stones, the one in hand and the next.', pools: [21, 21, 21], stones: 40, see: 2, skips: 3, floods: 3, deal: 106500, goal: [800, 1090, 1650],
    sol: '00a01212c120100010k01101000110122122221020' },
  { name: 'Three Depths', text: 'Marks of 25, 21 and 17. Choose which depth each stone belongs in.', pools: [25, 21, 17], stones: 40, see: 3, skips: 2, floods: 3, deal: 106600, goal: [920, 1240, 1840],
    sol: '01021221011212110k2221121212202b020020101' },
  { name: 'Spring Tide', text: 'Four pools and a big tide, but the second flood ends it.', pools: [21, 21, 21, 21], stones: 48, see: 3, skips: 2, floods: 2, deal: 106700, goal: [1020, 1380, 2010],
    sol: '012302001a01113d330002202002d2321332011k13013000322' },
  { name: 'Night Fog', text: 'You can read only the stone in your hand. Keep your pools flexible.', pools: [21, 21, 21], stones: 40, see: 1, skips: 3, floods: 3, deal: 106800, goal: [890, 1190, 1700],
    sol: '0011111100001111011ba012020000022112211111' },
  { name: 'The Great Ebb', text: 'Marks of 25, 21, 17 and 13, a whole bag of stones, and only two floods.', pools: [25, 21, 17, 13], stones: 52, see: 2, skips: 2, floods: 2, deal: 106900, goal: [1520, 2020, 2820],
    sol: '20232123023311033222c332323333211232332d233d333d3d3d3d32333' },
];
const EXTRA = null;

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
   3. Rules (pure functions). A stone is a rank 1-13: 1 counts
   1 or 11, and 11, 12, 13 (drawn as a fish, crab and whale)
   count 10. A move is one character:
     "0"-"3"  pour the stone in hand into that pool
     "a"-"d"  drain that pool for points
     "k"      throw the stone back into the sea
   --------------------------------------------------------- */
const worth = (rank) => Math.min(10, rank);
const CLEAN = [0, 70, 50, 35, 25, 15];     // drain points by how far below the mark
const EXACT = 100;                         // the pool reaches its mark
const FIVE = 80;                           // five stones without overflowing

function dealStones(level) {
  const next = makeRandom(level.deal);
  const bag = [];
  while (bag.length < level.stones) {
    const set = [];
    for (let r = 1; r <= 13; r++) for (let i = 0; i < 4; i++) set.push(r);
    for (let i = set.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [set[i], set[j]] = [set[j], set[i]];
    }
    bag.push(...set);
  }
  return bag.slice(0, level.stones);
}

const emptyPool = () => ({ stones: [], hard: 0, aces: 0 });

/** The best total: one ace counts 11 when that still fits under the mark. */
function poolTotal(pool, mark) {
  return pool.aces && pool.hard + 10 <= mark ? pool.hard + 10 : pool.hard;
}

function newState(level) {
  return {
    level, bag: dealStones(level), at: 0, pools: level.pools.map(emptyPool),
    score: 0, chain: 0, floods: 0, skips: level.skips, drained: 0, over: false, last: null,
  };
}

/** Points a pool would pay if drained now (0 = too low to drain). */
function drainValue(state, i) {
  const mark = state.level.pools[i];
  const total = poolTotal(state.pools[i], mark);
  return state.pools[i].stones.length && mark - total <= 5 ? CLEAN[mark - total] || 0 : 0;
}

/** Adds points for a clean pool and empties it. Each clean pool in a row adds a little more. */
function score(state, i, points, kind) {
  const bonus = Math.min(state.chain, 5) * 10;
  state.score += points + bonus;
  state.chain++;
  state.drained++;
  state.pools[i] = emptyPool();
  state.last = { kind, pool: i, points: points + bonus };
}

/** When the last stone is gone, every pool that is high enough drains by itself. */
function endTide(state) {
  if (state.at < state.bag.length) return;
  state.pools.forEach((p, i) => { const v = drainValue(state, i); if (v) score(state, i, v, 'drain'); });
  state.over = true;
}

/** Plays one move on a copy of the state. Returns null when the move is not allowed. */
function applyMove(state, move) {
  if (state.over) return null;
  const next = Object.assign({}, state, { pools: state.pools.slice(), last: null });
  if (move === 'k') {
    if (!state.skips) return null;
    next.skips--;
    next.at++;
    next.last = { kind: 'skip' };
  } else if (move >= 'a' && move <= 'd') {
    const i = move.charCodeAt(0) - 97;
    if (!state.pools[i] || !drainValue(state, i)) return null;
    score(next, i, drainValue(state, i), 'drain');
    return next;
  } else {
    const i = '0123'.indexOf(move);
    if (i < 0 || !state.pools[i]) return null;
    const rank = state.bag[state.at];
    const old = state.pools[i];
    const pool = { stones: old.stones.concat(rank), hard: old.hard + worth(rank), aces: old.aces + (rank === 1 ? 1 : 0) };
    const mark = state.level.pools[i];
    const total = poolTotal(pool, mark);
    next.pools[i] = pool;
    next.at++;
    next.last = { kind: 'pour', pool: i };
    if (total > mark) {
      next.floods++;
      next.chain = 0;
      next.pools[i] = emptyPool();
      next.last = { kind: 'flood', pool: i };
      if (next.floods >= state.level.floods) { next.over = true; return next; }
    } else if (total === mark) {
      score(next, i, pool.stones.length >= 5 ? EXACT + 50 : EXACT, 'exact');
    } else if (pool.stones.length >= 5) {
      score(next, i, FIVE, 'five');
    }
  }
  endTide(next);
  return next;
}

/** How good a position looks to someone who only knows the marks and the pools. */
function judge(state) {
  let v = state.score - state.floods * 90 + state.skips * 9 + state.chain * 6;
  state.pools.forEach((p, i) => {
    if (!p.stones.length) { v += 14; return; }
    const gap = state.level.pools[i] - poolTotal(p, state.level.pools[i]);
    // A pool that one common stone can finish is worth more than one that is stuck
    v += gap <= 5 ? CLEAN[gap] * 0.55 + 4 : gap === 10 ? 34 : gap === 11 ? 30 : gap < 10 ? 14 : 8;
  });
  return v;
}

/**
 * A sensible next move, using only the stones you can read (never the hidden ones).
 * It tries every way of placing the readable stones and takes the first step of the best.
 */
function advise(state) {
  const seen = Math.min(state.level.see, state.bag.length - state.at);
  const stop = state.at + Math.min(seen, 3);
  const best = (s, depth) => {
    if (s.over || s.at >= stop) return { v: judge(s), move: null };
    let top = { v: -1e9, move: null };
    const moves = [...s.pools.map((p, i) => String(i)), 'k'];
    if (depth < 4) moves.push(...s.pools.map((p, i) => 'abcd'[i]));
    for (const m of moves) {
      const t = applyMove(s, m);
      if (!t) continue;
      const r = best(t, depth + 1);
      if (r.v > top.v) top = { v: r.v, move: m };
    }
    return top;
  };
  return best(state, 0).move;
}

/* ---------------------------------------------------------
   4. Turns and controls. S.state is the position (never changed
   in place); S holds what only the screen needs.
   --------------------------------------------------------- */
let S = null;

function setupLevel(level) {
  S = { level, state: newState(level), cursor: 0, hint: null, hints: 0, time: 0, moves: 0, message: '', messageTime: 0, shown: [], splash: null, keyboard: false };
}

function say(text) { S.message = text; S.messageTime = 4; }

const buzz = () => sound.tone(160, 0.12, 'square', 0.08);

/** Makes a move if it is allowed. Everything the player does ends up here. */
function play(move) {
  if (game.state !== 'playing') return false;
  const next = applyMove(S.state, move);
  if (!next) {
    say(move === 'k' ? 'No throw-backs left' : move >= 'a' ? 'That pool is too low to drain yet' : 'That pool is not here');
    buzz();
    return false;
  }
  S.state = next;
  S.moves++;
  S.hint = null;
  S.message = '';
  react(next.last);
  if (next.over) finishGame();
  return true;
}

/** Sounds, splashes and a short note about what just happened. */
function react(last) {
  if (!last) return;
  if (last.kind === 'skip') { sound.noise(0.14, 0.14, 900); say('Back into the sea it goes'); return; }
  const c = layout().pools[last.pool];
  if (last.kind === 'pour') { sound.tone(300 + poolTotal(S.state.pools[last.pool], S.level.pools[last.pool]) * 18, 0.11, 'sine', 0.2); return; }
  if (last.kind === 'flood') {
    sound.noise(0.5, 0.35, 700);
    S.splash = { pool: last.pool, time: 0.8 };
    burst(c.x, c.y, '#e9fbff', 30, 260, 6);
    floatText('Flood!', c.x, c.y - c.r - 6, '#ffd0c4');
    say('Too much! That pool overflowed');
    return;
  }
  sound.tone(523, 0.14, 'triangle', 0.2, 1047);
  sound.tone(784, 0.18, 'triangle', 0.14, 0, 0.09);
  burst(c.x, c.y, '#ffe28a', 20, 180, 5);
  floatText('+' + last.points, c.x, c.y - c.r - 6, '#fff3b0');
  say(last.kind === 'exact' ? 'Right on the mark!' : last.kind === 'five' ? 'Five stones and still dry!' : 'Pool drained');
}

const starScore = (score, goal) => goal.filter((g) => score >= g).length;

function finishGame() {
  const s = S.state;
  const flooded = s.floods >= S.level.floods;
  let stars = flooded ? 0 : starScore(s.score, S.level.goal);
  if (S.hints) stars = Math.min(2, stars);
  endLevel({
    stars, score: s.score,
    title: stars ? 'The tide is in!' : flooded ? 'Washed out!' : 'Not quite',
    reason: flooded ? `${s.floods} pools overflowed` : `${s.drained} clean pools · you needed ${S.level.goal[0]} points`,
  });
}

function showHint() {
  if (game.state !== 'playing') return;
  const move = advise(S.state);
  if (!move) return;
  S.hints++;
  S.hint = move;
  say(move === 'k' ? 'Hint: throw this stone back' : move >= 'a' ? `Hint: drain pool ${move.charCodeAt(0) - 96}` : `Hint: pour it into pool ${Number(move) + 1}`);
}

function updateGame(dt) {
  S.time += dt;
  if (S.messageTime > 0 && (S.messageTime -= dt) <= 0) S.message = '';
  if (S.splash && (S.splash.time -= dt) <= 0) S.splash = null;
}

const hudValues = () => {
  const goal = S.level.goal;
  const next = goal.find((g) => S.state.score < g) || goal[2];
  return [['Score', S.state.score], ['Next ★', next], ['Floods', `${S.state.floods}/${S.level.floods}`]];
};

function onKey(key) {
  S.keyboard = true;
  if (key >= '1' && key <= '4') { S.cursor = Math.min(Number(key), S.level.pools.length) - 1; play(String(Number(key) - 1)); return true; }
  if (key === 'h') { showHint(); return true; }
  if (key === 'd') { play('abcd'[S.cursor]); return true; }
  if (key === 's') { play('k'); return true; }
  return false;
}

function onPress(action) {
  S.keyboard = true;
  const n = S.level.pools.length;
  if (action === 'left') S.cursor = (S.cursor + n - 1) % n;
  else if (action === 'right') S.cursor = (S.cursor + 1) % n;
  else if (action === 'up' || action === 'down') { if (layout().cols < n) S.cursor = (S.cursor + 2) % n; else if (action === 'down') play('abcd'[S.cursor]); }
  else if (action === 'fire') play(String(S.cursor));
}

const inBox = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

/** Mouse and touch: tap a pool to pour, or one of the buttons. */
function onPointer(type, x, y) {
  if (type !== 'down') return;
  S.keyboard = false;
  const L = layout();
  for (const b of L.buttons) if (inBox(b, x, y)) { if (b.id === 'skip') play('k'); else showHint(); return; }
  for (let i = 0; i < L.pools.length; i++) {
    const p = L.pools[i];
    if (inBox(p.drain, x, y)) { S.cursor = i; play('abcd'[i]); return; }
    if (inBox(p.box, x, y)) { S.cursor = i; play(String(i)); return; }
  }
}

/* ---------------------------------------------------------
   5. Drawing: a beach at low tide, seen from above
   --------------------------------------------------------- */
function layout() {
  const tall = H > W;
  const n = S.level.pools.length;
  const cols = tall && n > 2 ? 2 : n;
  const rows = Math.ceil(n / cols);
  const top = tall ? 250 : 196;
  const barH = tall ? 80 : 52;
  const barY = H - barH - 10;
  const msgY = barY - (tall ? 56 : 0);
  const areaH = msgY - top - 8;
  const cellW = (W - 24) / cols;
  const cellH = areaH / rows;
  const drainH = tall ? 66 : 50;
  const r = Math.min(cellW / 2 - 14, (cellH - drainH - 16) / 2, 150);
  const pools = [];
  for (let i = 0; i < n; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    const x = W / 2 + (col - (inRow - 1) / 2) * cellW;
    const y = top + row * cellH + (cellH - drainH - 8) / 2;
    const dw = Math.min(190, cellW - 20);
    pools.push({ x, y, r, box: { x: x - r, y: y - r, w: 2 * r, h: 2 * r }, drain: { x: x - dw / 2, y: y + r + 8, w: dw, h: drainH } });
  }
  const bw = tall ? 340 : 160;
  const buttons = [
    { id: 'skip', x: tall ? 12 : W - 2 * bw - 22, y: barY, w: bw, h: barH },
    { id: 'hint', x: W - bw - 12, y: barY, w: bw, h: barH },
  ];
  const msg = tall ? { x: 12, y: msgY, w: W - 24, h: 48 } : { x: 12, y: barY, w: W - 2 * bw - 46, h: barH };
  return { tall, cols, pools, buttons, msg };
}

const STONE_NAME = { 11: 'fish', 12: 'crab', 13: 'whale' };

/** Little sea creatures that mark the three kinds of ten. */
function drawCreature(c, kind, x, y, s) {
  c.fillStyle = c.strokeStyle = '#2a8c8a';
  c.lineWidth = Math.max(1.5, s * 0.1);
  c.beginPath();
  if (kind === 'fish') {
    c.ellipse(x - s * 0.1, y, s * 0.36, s * 0.22, 0, 0, Math.PI * 2);
    c.moveTo(x + s * 0.2, y); c.lineTo(x + s * 0.5, y - s * 0.24); c.lineTo(x + s * 0.5, y + s * 0.24);
    c.fill();
  } else if (kind === 'crab') {
    c.ellipse(x, y + s * 0.06, s * 0.3, s * 0.18, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    for (const d of [-1, 1]) {
      c.moveTo(x + d * s * 0.2, y); c.lineTo(x + d * s * 0.45, y - s * 0.24);
      c.moveTo(x + d * s * 0.26, y + s * 0.14); c.lineTo(x + d * s * 0.48, y + s * 0.24);
    }
    c.stroke();
  } else {
    c.ellipse(x - s * 0.06, y + s * 0.06, s * 0.4, s * 0.24, 0, 0, Math.PI * 2);
    c.moveTo(x + s * 0.3, y); c.lineTo(x + s * 0.5, y - s * 0.3); c.lineTo(x + s * 0.5, y + s * 0.02);
    c.fill();
    c.beginPath(); c.moveTo(x - s * 0.2, y - s * 0.22); c.quadraticCurveTo(x - s * 0.2, y - s * 0.46, x - s * 0.36, y - s * 0.4); c.stroke();
  }
}

/** A smooth sea-glass stone with its number. */
function drawStone(c, rank, x, y, size) {
  c.fillStyle = 'rgba(20,40,50,.28)';
  roundRect(c, x - size / 2 + 2, y - size / 2 + 4, size, size, size * 0.3); c.fill();
  c.fillStyle = rank === 1 ? '#ffe9a8' : '#f4fbf6';
  roundRect(c, x - size / 2, y - size / 2, size, size, size * 0.3); c.fill();
  c.lineWidth = 1.5;
  c.strokeStyle = '#5ea7a0';
  c.stroke();
  c.fillStyle = '#10414a';
  c.textAlign = 'center';
  const extra = rank > 10 || rank === 1;
  c.font = `bold ${Math.round(size * (extra ? 0.42 : 0.52))}px ${INFO.font}`;
  c.fillText(rank === 1 ? '1·11' : String(worth(rank)), x, y + size * (extra ? 0.02 : 0.18), size * 0.9);
  if (rank > 10) drawCreature(c, STONE_NAME[rank], x, y + size * 0.26, size * 0.42);
  if (rank === 1) { c.font = `${Math.round(size * 0.2)}px ${INFO.font}`; c.fillText('either', x, y + size * 0.3); }
}

function drawBeach(c, time) {
  const sand = c.createLinearGradient(0, 0, 0, H);
  sand.addColorStop(0, '#f1d9a6'); sand.addColorStop(1, '#d6ae74');
  c.fillStyle = sand;
  c.fillRect(0, 0, W, H);
  // Ripples left in the sand
  c.strokeStyle = 'rgba(140,95,45,.16)';
  c.lineWidth = 3;
  for (let y = 40; y < H; y += 46) {
    c.beginPath();
    for (let x = 0; x <= W; x += 24) c.lineTo(x, y + Math.sin(x / 70 + y) * 7);
    c.stroke();
  }
  // The sea along the top edge, coming and going
  const swell = reduceMotion ? 0 : Math.sin(time * 0.9) * 6;
  c.fillStyle = '#1f7f8e';
  c.beginPath(); c.moveTo(0, 0);
  for (let x = 0; x <= W; x += 16) c.lineTo(x, 24 + swell + Math.sin(x / 48 + (reduceMotion ? 0 : time)) * 7);
  c.lineTo(W, 0); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke();
}

function drawQueue(c, L) {
  const s = S.state;
  const tall = L.tall;
  const big = tall ? 120 : 98;
  const small = tall ? 74 : 62;
  const y = tall ? 122 : 106;
  const x = tall ? 96 : W / 2 - 150;
  const left = s.bag.length - s.at;
  c.textAlign = 'center';
  if (left) drawStone(c, s.bag[s.at], x, y, big);
  c.fillStyle = '#4b2f14';
  c.font = `bold ${tall ? 24 : 17}px ${INFO.font}`;
  c.fillText('In hand', x, y + big / 2 + (tall ? 28 : 22));
  const n = Math.min(S.level.see, left) - 1;
  for (let i = 1; i < S.level.see; i++) {
    const px = x + big / 2 + 24 + small / 2 + (i - 1) * (small + 12);
    if (i <= n) drawStone(c, s.bag[s.at + i], px, y, small);
    else {
      c.strokeStyle = 'rgba(90,60,25,.35)'; c.lineWidth = 2;
      roundRect(c, px - small / 2, y - small / 2, small, small, small * 0.3); c.stroke();
    }
  }
  if (S.level.see > 1) { c.fillStyle = '#4b2f14'; c.font = `${tall ? 22 : 15}px ${INFO.font}`; c.fillText('next', x + big / 2 + 24 + small / 2, y + big / 2 + (tall ? 28 : 22)); }
  const rx = tall ? W - 100 : W - 120;
  c.fillStyle = '#4b2f14';
  c.font = `bold ${tall ? 46 : 34}px ${INFO.font}`;
  c.fillText(String(left), rx, y);
  c.font = `${tall ? 22 : 15}px ${INFO.font}`;
  c.fillText(left === 1 ? 'stone left' : 'stones left', rx, y + (tall ? 30 : 22));
  if (!tall) {
    c.font = `bold 17px ${INFO.font}`;
    c.fillText(S.level.name, 130, y - 8);
    c.font = `15px ${INFO.font}`;
    c.fillText(`★ ${S.level.goal.join(' · ')}`, 130, y + 18);
  } else {
    c.font = `bold 24px ${INFO.font}`;
    c.textAlign = 'right';
    c.fillText(`★ ${S.level.goal.join(' · ')}`, W - 22, y + 76);
    c.textAlign = 'center';
  }
}

function drawPool(c, i, p, time) {
  const s = S.state;
  const pool = s.pools[i];
  const mark = S.level.pools[i];
  const total = poolTotal(pool, mark);
  const { x, y, r } = p;
  // Rim of wet rocks
  c.fillStyle = '#7a6a58';
  for (let k = 0; k < 14; k++) {
    const a = k / 14 * Math.PI * 2 + i;
    circle(c, x + Math.cos(a) * r * 0.96, y + Math.sin(a) * r * 0.96, r * (0.11 + 0.035 * ((k * 7 + i) % 3))); c.fill();
  }
  c.fillStyle = '#b39670';
  circle(c, x, y, r * 0.93); c.fill();
  // Water rises with the total
  c.save();
  circle(c, x, y, r * 0.93); c.clip();
  const level = y + r * 0.93 - r * 1.86 * clamp(total / mark, 0, 1);
  const near = mark - total <= 5 && pool.stones.length;
  c.fillStyle = near ? '#1b8f9c' : '#4bb3bb';
  c.beginPath(); c.moveTo(x - r, y + r);
  for (let dx = -r; dx <= r; dx += 10) c.lineTo(x + dx, level + (pool.stones.length && !reduceMotion ? Math.sin(dx / 18 + time * 2.4 + i) * 3 : 0));
  c.lineTo(x + r, y + r); c.closePath(); c.fill();
  c.restore();
  if (S.splash && S.splash.pool === i) {
    c.strokeStyle = `rgba(235,252,255,${clamp(S.splash.time, 0, 1)})`; c.lineWidth = 8;
    circle(c, x, y, r * (1.3 - S.splash.time * 0.3)); c.stroke();
  }
  c.textAlign = 'center';
  c.fillStyle = '#fff';
  c.strokeStyle = 'rgba(10,45,55,.85)';
  c.lineJoin = 'round';
  c.lineWidth = 6;
  c.font = `bold ${Math.round(r * 0.52)}px ${INFO.font}`;
  c.strokeText(String(total), x, y - r * 0.12); c.fillText(String(total), x, y - r * 0.12);
  c.font = `bold ${Math.round(r * 0.19)}px ${INFO.font}`;
  const soft = pool.aces && total !== pool.hard ? ' · soft' : '';
  const label = `mark ${mark}${soft}`;
  c.lineWidth = 4;
  c.strokeText(label, x, y + r * 0.14); c.fillText(label, x, y + r * 0.14);
  // The stones lying in the pool
  const size = Math.min(r * 0.32, r * 1.5 / Math.max(1, pool.stones.length));
  pool.stones.forEach((rank, k) => drawStone(c, rank, x + (k - (pool.stones.length - 1) / 2) * (size + 3), y + r * 0.46, size));
  // Number for the keyboard
  c.fillStyle = '#4b2f14'; circle(c, x - r * 0.72, y - r * 0.72, r * 0.16); c.fill();
  c.fillStyle = '#ffe9bd'; c.font = `bold ${Math.round(r * 0.2)}px ${INFO.font}`;
  c.fillText(String(i + 1), x - r * 0.72, y - r * 0.65);

  if (S.keyboard && S.cursor === i && game.state === 'playing') {
    c.setLineDash([9, 7]); c.strokeStyle = '#10232c'; c.lineWidth = 4;
    circle(c, x, y, r * 1.1); c.stroke(); c.setLineDash([]);
  }
  const d = p.drain;
  const value = drainValue(s, i);
  c.fillStyle = value ? '#c8531f' : 'rgba(90,60,30,.25)';
  roundRect(c, d.x, d.y, d.w, d.h, d.h / 2); c.fill();
  c.fillStyle = value ? '#fff6e4' : 'rgba(60,35,10,.65)';
  c.font = `bold ${Math.round(d.h * 0.38)}px ${INFO.font}`;
  c.fillText(value ? `Drain +${value + Math.min(s.chain, 5) * 10}` : `Drain from ${mark - 5}`, x, d.y + d.h * 0.64, d.w - 12);
  if (S.hint === String(i) || S.hint === 'abcd'[i]) {
    c.strokeStyle = '#0b7a3b'; c.lineWidth = 6;
    if (S.hint === String(i)) circle(c, x, y, r * 1.05); else roundRect(c, d.x - 4, d.y - 4, d.w + 8, d.h + 8, d.h / 2);
    c.stroke();
  }
}

function drawGame(c, time) {
  const L = layout();
  drawBeach(c, time);
  drawQueue(c, L);
  L.pools.forEach((p, i) => drawPool(c, i, p, time));
  const m = L.msg;
  c.fillStyle = 'rgba(16,52,62,.85)';
  roundRect(c, m.x, m.y, m.w, m.h, m.h / 2); c.fill();
  c.fillStyle = '#eefaf5';
  c.textAlign = 'center';
  c.font = `${L.tall ? 25 : 19}px ${INFO.font}`;
  c.fillText(S.message || (L.tall ? 'Tap a pool to pour the stone' : 'Click a pool or press its number'), m.x + m.w / 2, m.y + m.h / 2 + 7, m.w - 24);
  for (const b of L.buttons) {
    c.globalAlpha = b.id === 'skip' && !S.state.skips ? 0.45 : 1;
    c.fillStyle = '#10414a';
    roundRect(c, b.x, b.y, b.w, b.h, b.h / 2); c.fill();
    c.fillStyle = '#ffe9bd';
    c.font = `bold ${L.tall ? 28 : 19}px ${INFO.font}`;
    c.fillText(b.id === 'skip' ? `Throw back (${S.state.skips})` : 'Hint (H)', b.x + b.w / 2, b.y + b.h / 2 + 7, b.w - 16);
    if (b.id === 'skip' && S.hint === 'k') { c.strokeStyle = '#ffdf6b'; c.lineWidth = 5; roundRect(c, b.x, b.y, b.w, b.h, b.h / 2); c.stroke(); }
    c.globalAlpha = 1;
  }
}

const starRules = (l) => [`Score ${l.goal[0]} points`, `Score ${l.goal[1]} points`, `Score ${l.goal[2]} points without a hint`];

/* ---------------------------------------------------------
   6. Saving: unlocked level, stars and best score per level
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
   7. Screens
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
   8. Input: keyboard, on-screen buttons and the canvas itself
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
   9. Canvas size: a wide table on wide screens, a tall one on
   phones held upright, as large as fits and sharp
   --------------------------------------------------------- */
function resize() {
  const bars = $('hud').offsetHeight + $('touch').offsetHeight + 24;
  const availW = window.innerWidth - 16;
  const availH = Math.max(200, window.innerHeight - bars);
  const tall = window.innerWidth < window.innerHeight;
  W = tall ? 720 : WIDE.w;
  H = tall ? Math.round(clamp(720 * availH / availW, 900, 1500)) : WIDE.h;
  const scale = Math.max(0.2, Math.min(availW / W, availH / H, 1.6));
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
  $('hud').style.width = Math.max(Math.floor(W * scale), Math.min(window.innerWidth - 16, 340)) + 'px';
  canvas.width = Math.floor(W * scale * density);
  canvas.height = Math.floor(H * scale * density);
  view = canvas.width / W;
  if (S) { S.snap = true; S.drag = null; }
}
window.addEventListener('resize', resize);

/* ---------------------------------------------------------
   10. Main loop: the rules always move in equal steps of 1/120 s,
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
   11. Start-up
   --------------------------------------------------------- */
loadProgress();
updateSoundButtons();
setupLevel(LEVELS[0]);     // a first scene to show behind the menu
resize();
showMenu();
requestAnimationFrame(frame);
