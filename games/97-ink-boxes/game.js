/* =========================================================
   97 · INK BOXES: game.js
   Join the dots and ink more boxes than Quill the octopus,
   or play a friend. Plain JavaScript and canvas, no libraries.

   Sections: 1 levels → 2 helpers and sound → 3 effects
             → 4 rules → 5 computer player → 6 turns
             → 7 drawing → 8 shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 700;
const INFO = { id: 'ink-boxes', font: '"Segoe Print", "Comic Neue", "Comic Sans MS", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   1. Levels
   cols × rows: boxes · skill: how well Quill plays (0 to 4) · slip: chance of a careless line
   solve: with this many lines left Quill works out the perfect ending
   blots: boxes spoilt by spilt ink [col, row] · start: lines already on the page
   second: Quill draws first · margin: win by this many boxes for 2 and 3 stars
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Page', text: 'Draw the fourth side of a box to claim it, then draw again.', cols: 3, rows: 3, skill: 0, slip: 0.6, solve: 0, margin: [3, 5] },
  { name: 'Third Side', text: 'Careful: a third side hands the box to Quill.', cols: 3, rows: 3, skill: 1, slip: 0.3, solve: 0, margin: [3, 5] },
  { name: 'Wide Margin', text: 'A wider page. Quill has learned not to give boxes away for nothing.', cols: 4, rows: 3, skill: 2, slip: 0.3, solve: 0, margin: [2, 4] },
  { name: 'Ink Blot', text: 'A blot spoils the middle of the page. No box can be made there.', cols: 4, rows: 4, skill: 2, slip: 0.2, solve: 6, blots: [[1, 1]], margin: [3, 5] },
  { name: 'Quill First', text: 'Quill draws the first line today.', cols: 5, rows: 3, skill: 2, slip: 0.12, solve: 7, second: true, margin: [3, 5] },
  { name: 'Doodles', text: 'Someone has doodled on this page already. Look before you draw.', cols: 4, rows: 4, skill: 3, slip: 0.12, solve: 8, start: [0, 5, 10, 19, 22, 27, 33, 38], margin: [2, 4] },
  { name: 'Long Chains', text: 'Boxes join into chains. When you must give one away, give the shortest.', cols: 5, rows: 4, skill: 3, slip: 0.06, solve: 9, margin: [2, 6] },
  { name: 'Torn Corners', text: 'A page with its corners torn off makes short, tricky chains.', cols: 5, rows: 5, skill: 3, slip: 0.04, solve: 10, blots: [[0, 0], [4, 0], [0, 4], [4, 4]], margin: [3, 7] },
  { name: 'The Double Cross', text: 'Quill now gives up two boxes to keep a long chain. Can you do the same?', cols: 5, rows: 4, skill: 4, slip: 0.02, solve: 11, margin: [2, 6] },
  { name: 'Deep Ink', text: 'The full page, and Quill at the very sharpest. Count the long chains.', cols: 5, rows: 5, skill: 4, slip: 0, solve: 13, margin: [3, 7] },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', cols: 5, rows: 5, two: true, skill: 0, slip: 0, solve: 0, margin: [1, 1] } };
const starRules = (l) => ['Claim more boxes than Quill', `Win by ${l.margin[0]} boxes or more`, `Win by ${l.margin[1]} boxes or more, with no hint or undo`];

/* ---------------------------------------------------------
   2. Helpers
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
   4. Rules. A page is a list of lines and a list of boxes.
   Each box knows its four lines; each line knows the one or two boxes it borders.
   marks[line]: 0 not drawn · 1 player 0 · 2 player 1 · 3 printed before the game
   --------------------------------------------------------- */
function makePage(cols, rows, blots = []) {
  const spoilt = new Set(blots.map(([x, y]) => y * cols + x));
  const boxes = [];
  const lines = [];
  const found = new Map();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (spoilt.has(y * cols + x)) continue;
      const box = { x, y, lines: [] };
      // top, bottom, left, right
      for (const [lx, ly, across] of [[x, y, true], [x, y + 1, true], [x, y, false], [x + 1, y, false]]) {
        const key = (across ? 'h' : 'v') + lx + ',' + ly;
        if (!found.has(key)) { found.set(key, lines.length); lines.push({ x: lx, y: ly, across, boxes: [] }); }
        const id = found.get(key);
        box.lines.push(id);
        lines[id].boxes.push(boxes.length);
      }
      boxes.push(box);
    }
  }
  return { cols, rows, boxes, lines };
}

const sides = (page, marks, b) => page.boxes[b].lines.reduce((n, l) => n + (marks[l] ? 1 : 0), 0);
const freeLines = (marks) => marks.map((m, i) => (m ? -1 : i)).filter((i) => i >= 0);

/** The boxes that drawing this line would close. */
const closes = (page, marks, line) => (marks[line] ? [] : page.lines[line].boxes.filter((b) => sides(page, marks, b) === 3));

/** A safe line gives the other player no box: no neighbour has two sides yet. */
const isSafe = (page, marks, line) => page.lines[line].boxes.every((b) => sides(page, marks, b) < 2);

/** How many boxes could be taken in a row from here by closing whatever can be closed. */
function harvest(page, marks) {
  const work = marks.slice();
  let got = 0;
  for (let again = true; again;) {
    again = false;
    for (let l = 0; l < work.length; l++) {
      const n = closes(page, work, l).length;
      if (n) { work[l] = 3; got += n; again = true; }
    }
  }
  return got;
}

/* ---------------------------------------------------------
   5. Computer player
   skill 0–1 takes boxes · 2 avoids third sides · 3 sacrifices the shortest chain
   skill 4 also gives two boxes back to stay in control (the "double cross")
   Near the end, an exact search of every possible order of lines.
   --------------------------------------------------------- */

/**
 * Perfect play for the lines that are left. Each remaining line is one bit of a number,
 * so every position is solved only once. Returns { line, value } where value is
 * (boxes the player to move will still get) − (boxes the other will get).
 */
function solveEnd(page, marks) {
  const free = freeLines(marks);
  const bitOf = new Map(free.map((l, i) => [l, 1 << i]));
  // For every free line: the other free lines of each box it borders
  const needs = free.map((l) => page.lines[l].boxes.map((b) =>
    page.boxes[b].lines.reduce((mask, o) => (o !== l && bitOf.has(o) ? mask | bitOf.get(o) : mask), 0)));
  const memo = new Int8Array(2 ** free.length).fill(-128);
  let choice = -1;
  function value(mask, top) {
    if (!mask) return 0;
    if (!top && memo[mask] !== -128) return memo[mask];
    let best = -127;
    for (let rest = mask; rest; rest &= rest - 1) {
      const bit = rest & -rest;
      const i = 31 - Math.clz32(bit);
      const left = mask ^ bit;
      let got = 0;
      for (const need of needs[i]) if ((need & left) === 0) got++;
      const v = got ? got + value(left, false) : -value(left, false);
      if (v > best) { best = v; if (top) choice = free[i]; }
    }
    memo[mask] = best;
    return best;
  }
  const result = value(2 ** free.length - 1, true);
  return { line: choice, value: result };
}

/** The line that keeps control: leave the last two boxes of a chain for the other player. */
function doubleCross(page, marks, taking) {
  if (harvest(page, marks) !== 2) return -1;
  for (const l of taking) {
    const [a] = closes(page, marks, l);
    const b = page.lines[l].boxes.find((n) => n !== a);
    if (b === undefined || sides(page, marks, b) !== 2) continue;
    const far = page.boxes[b].lines.find((o) => o !== l && !marks[o]);
    if (far === undefined || closes(page, marks, far).length) continue;
    return far;
  }
  return -1;
}

/** The computer's line. level: { skill, slip, solve } */
function chooseLine(page, marks, level) {
  const free = freeLines(marks);
  if (!free.length) return -1;
  const taking = free.filter((l) => closes(page, marks, l).length);
  if (random() < level.slip) {
    if (taking.length && random() < 0.6) return pick(taking);
    return pick(free);
  }
  if (free.length <= level.solve) return solveEnd(page, marks).line;
  const safe = free.filter((l) => !closes(page, marks, l).length && isSafe(page, marks, l));
  if (taking.length) {
    // A box that can be taken without giving up control is always taken first
    if (level.skill >= 4 && !safe.length && free.length > 4) {
      const cross = doubleCross(page, marks, taking);
      if (cross >= 0) return cross;
    }
    return pick(taking);
  }
  if (level.skill >= 2 && safe.length) return pick(safe);
  if (level.skill >= 3) {
    // Every line gives something away: give as little as possible
    let best = [];
    let least = Infinity;
    for (const l of free) {
      const after = marks.slice();
      after[l] = 3;
      const cost = harvest(page, after);
      if (cost < least) { least = cost; best = [l]; } else if (cost === least) best.push(l);
    }
    return pick(best);
  }
  return pick(free);
}

/** A strong line: used for hints and by the tests. */
const bestLine = (page, marks) => chooseLine(page, marks, { skill: 4, slip: 0, solve: 17 });

/* ---------------------------------------------------------
   6. Turns. S holds everything about the game being played.
   --------------------------------------------------------- */
let S = null;
const THINK_TIME = 0.45;

function setupLevel(level) {
  const page = makePage(level.cols, level.rows, level.blots);
  const marks = new Array(page.lines.length).fill(0);
  for (const l of level.start || []) marks[l] = 3;
  S = {
    level, page, marks, owner: new Array(page.boxes.length).fill(-1), turn: level.second ? 1 : 0,
    history: [], think: THINK_TIME, cursor: 0, hover: -1, hint: -1, helps: 0, last: -1, grow: 0,
    message: level.second ? 'Quill starts' : 'Your turn: draw a line',
  };
}

const isHuman = () => S.turn === 0 || !!S.level.two;
const nameOf = (player) => (S.level.two ? ['Blue', 'Red'][player] : player === 0 ? 'You' : 'Quill');
const score = (player) => S.owner.filter((o) => o === player).length;

/** Draws a line for whoever's turn it is. Closing a box gives another turn. */
function draw(line, computer = false) {
  if (game.state !== 'playing' || S.marks[line] !== 0 || isHuman() === computer) return false;
  const who = S.turn;
  const boxes = closes(S.page, S.marks, line);
  S.marks[line] = who + 1;
  for (const b of boxes) S.owner[b] = who;
  S.history.push({ line, who, boxes });
  S.last = line;
  S.hint = -1;
  S.grow = reduceMotion ? 0 : 0.2;
  S.think = THINK_TIME;
  sound.noise(0.09, 0.18, who ? 2600 : 3600);
  for (const b of boxes) {
    const p = boxCentre(b);
    burst(p.x, p.y, INK[who], 14, 130, 4);
    floatText('+1', p.x, p.y - 20, INK[who]);
    sound.tone(523, 0.16, 'triangle', 0.18, 784);
  }
  if (S.marks.every((m) => m)) { finishGame(); return true; }
  if (boxes.length) S.message = who === 0 && !S.level.two ? 'A box! Draw again' : nameOf(who) + ' draws again';
  else {
    S.turn = 1 - who;
    S.message = S.level.two ? nameOf(S.turn) + ' to draw' : S.turn === 0 ? 'Your turn: draw a line' : 'Quill is thinking…';
  }
  return true;
}

/** Takes back your last line (and everything Quill drew after it). */
function undo() {
  if (game.state !== 'playing' || !isHuman()) return false;
  if (!S.history.some((m) => S.level.two || m.who === 0)) return false;
  let m;
  do {
    m = S.history.pop();
    S.marks[m.line] = 0;
    for (const b of m.boxes) S.owner[b] = -1;
  } while (!S.level.two && m.who !== 0);
  S.turn = m.who;
  S.last = S.history.length ? S.history[S.history.length - 1].line : -1;
  S.hint = -1;
  S.helps++;
  S.message = 'Rubbed out';
  sound.noise(0.18, 0.2, 700);
  return true;
}

function updateGame(dt) {
  if (S.grow > 0) S.grow = Math.max(0, S.grow - dt);
  if (!isHuman()) {
    S.think -= dt;
    if (S.think <= 0) draw(chooseLine(S.page, S.marks, S.level), true);
  }
}

function starsFor(diff, level, helps) {
  if (diff <= 0) return 0;
  if (diff >= level.margin[1] && helps === 0) return 3;
  return diff >= level.margin[0] ? 2 : 1;
}

function finishGame() {
  const mine = score(0);
  const theirs = score(1);
  const diff = mine - theirs;
  const reason = `${nameOf(0)} ${mine} : ${theirs} ${nameOf(1)}`;
  S.message = 'The page is full';
  if (S.level.two) {
    endLevel({ stars: 1, score: mine, title: diff === 0 ? 'A draw!' : nameOf(diff > 0 ? 0 : 1) + ' wins!', reason });
    return;
  }
  endLevel({
    stars: starsFor(diff, S.level, S.helps), score: mine * 20 + Math.max(0, diff) * 30,
    title: diff > 0 ? 'You win!' : diff === 0 ? 'A draw!' : 'Quill wins!', reason,
  });
}

function showHint() {
  if (game.state !== 'playing' || !isHuman()) return;
  S.hint = bestLine(S.page, S.marks);
  S.cursor = S.hint;
  S.helps++;
  S.message = 'Hint: try the dotted line';
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  if (key === 'u') { undo(); return true; }
  return false;
}

/** The nearest line in the arrow's direction, or the same line at the edge of the page. */
function neighbour(line, dx, dy) {
  const from = lineMiddle(line);
  let best = line;
  let cost = Infinity;
  S.page.lines.forEach((_, i) => {
    const p = lineMiddle(i);
    const along = (p.x - from.x) * dx + (p.y - from.y) * dy;
    if (along <= 1) return;
    const aside = Math.abs((p.x - from.x) * dy) + Math.abs((p.y - from.y) * dx);
    if (along + aside * 2 < cost) { cost = along + aside * 2; best = i; }
  });
  return best;
}

function onPress(action) {
  if (!isHuman()) return;
  S.showCursor = true;
  if (action === 'fire') { draw(S.cursor); return; }
  const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[action];
  S.cursor = neighbour(S.cursor, dx, dy);
}

const BUTTONS = [
  { x: 402, y: 648, w: 104, h: 42, label: 'Undo (U)', run: undo },
  { x: 518, y: 648, w: 104, h: 42, label: 'Hint (H)', run: showHint },
];

/** The line under a point of the page, or -1. */
function lineAt(x, y) {
  const reach = spacing() * 0.45;
  let best = -1;
  let near = reach;
  S.page.lines.forEach((line, i) => {
    const [a, b] = lineEnds(line);
    // distance to the middle part of the line, so that dots are never ambiguous
    const d = line.across
      ? Math.hypot(Math.max(0, Math.abs(x - (a.x + b.x) / 2) - spacing() * 0.25), y - a.y)
      : Math.hypot(x - a.x, Math.max(0, Math.abs(y - (a.y + b.y) / 2) - spacing() * 0.25));
    if (d < near) { near = d; best = i; }
  });
  return best;
}

function onPointer(type, x, y) {
  S.hover = lineAt(x, y);
  if (type !== 'down') return;
  const button = BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y - 4 && y <= b.y + b.h + 4);
  if (button) { button.run(); return; }
  if (S.hover < 0 || !isHuman()) return;
  S.cursor = S.hover;
  S.showCursor = false;
  draw(S.hover);
}

const hudValues = () => [[nameOf(0), score(0)], [nameOf(1), score(1)], ['Turn', nameOf(S.turn)]];

/* ---------------------------------------------------------
   7. Drawing: a squared exercise book and two bottles of ink
   --------------------------------------------------------- */
const INK = ['#2b46a8', '#c43d2b'];

const spacing = () => Math.min(130, 520 / Math.max(S.page.cols, S.page.rows));
function dot(x, y) {
  const s = spacing();
  return { x: W / 2 + (x - S.page.cols / 2) * s, y: 320 + (y - S.page.rows / 2) * s };
}
const lineEnds = (line) => [dot(line.x, line.y), dot(line.x + (line.across ? 1 : 0), line.y + (line.across ? 0 : 1))];
function lineMiddle(i) {
  const [a, b] = lineEnds(S.page.lines[i]);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
const boxCentre = (b) => dot(S.page.boxes[b].x + 0.5, S.page.boxes[b].y + 0.5);

/** A pen stroke that wobbles a little, the same way every frame. */
function stroke(c, i, color, width, part = 1) {
  const [a, b] = lineEnds(S.page.lines[i]);
  const bend = ((i * 37) % 7) - 3;
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.quadraticCurveTo((a.x + b.x) / 2 + (a.x === b.x ? bend : 0), (a.y + b.y) / 2 + (a.y === b.y ? bend : 0),
    a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part);
  c.stroke();
}

/** Each owner's box is hatched in their own direction, so colour is not the only clue. */
function drawOwner(c, b, who) {
  const s = spacing();
  const p = boxCentre(b);
  const r = s * 0.42;
  c.save();
  c.beginPath(); c.rect(p.x - r, p.y - r, r * 2, r * 2); c.clip();
  c.globalAlpha = 0.14;
  c.fillStyle = INK[who];
  c.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  c.globalAlpha = 0.35;
  c.strokeStyle = INK[who];
  c.lineWidth = 3;
  const slant = who ? -1 : 1;
  for (let k = -2 * r; k <= 2 * r; k += 13) {
    c.beginPath();
    c.moveTo(p.x + k - r * slant, p.y + r);
    c.lineTo(p.x + k + r * slant, p.y - r);
    c.stroke();
  }
  c.restore();
  c.fillStyle = INK[who];
  c.font = `bold ${Math.round(s * 0.3)}px ${INFO.font}`;
  c.textAlign = 'center';
  c.fillText(nameOf(who)[0], p.x, p.y + s * 0.1);
}

/** A round splash of spilt ink where no box can be made. */
function drawBlot(c, x, y) {
  const s = spacing();
  const p = dot(x + 0.5, y + 0.5);
  c.fillStyle = '#22243a';
  circle(c, p.x, p.y, s * 0.24); c.fill();
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + x + y;
    circle(c, p.x + Math.cos(a) * s * 0.25, p.y + Math.sin(a) * s * 0.25, s * (0.04 + (k % 3) * 0.025)); c.fill();
  }
}

function drawGame(c, time) {
  c.fillStyle = '#1f2a5c';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#fbf8ee';
  roundRect(c, 10, 10, W - 20, 622, 6); c.fill();
  c.strokeStyle = 'rgba(43,70,168,.12)';
  c.lineWidth = 1;
  c.beginPath();
  for (let k = 36; k < 620; k += 26) { c.moveTo(10, k); c.lineTo(W - 10, k); c.moveTo(k + 4, 10); c.lineTo(k + 4, 632); }
  c.stroke();

  const { page } = S;
  for (const [x, y] of S.level.blots || []) drawBlot(c, x, y);
  S.owner.forEach((who, b) => { if (who >= 0) drawOwner(c, b, who); });

  const playing = game.state === 'playing' && isHuman();
  page.lines.forEach((_, i) => {
    const mark = S.marks[i];
    if (!mark) { stroke(c, i, 'rgba(31,42,92,.1)', 3); return; }
    if (i === S.last) stroke(c, i, 'rgba(255,205,60,.75)', 15);
    stroke(c, i, mark === 3 ? '#57586a' : INK[mark - 1], 7, i === S.last ? 1 - S.grow * 4.5 : 1);
  });
  if (playing && S.hover >= 0 && !S.marks[S.hover]) {
    c.globalAlpha = 0.45;
    stroke(c, S.hover, INK[S.turn], 8);
    c.globalAlpha = 1;
  }
  if (S.hint >= 0) {
    c.setLineDash([9, 11]);
    c.lineDashOffset = reduceMotion ? 0 : -time * 30;
    stroke(c, S.hint, '#d08a00', 8);
    c.setLineDash([]);
  }
  if (playing && S.showCursor) {
    const p = lineMiddle(S.cursor);
    c.strokeStyle = '#d08a00';
    c.lineWidth = 3.5;
    circle(c, p.x, p.y, spacing() * 0.19); c.stroke();
  }
  // Dots (only those that touch a line)
  c.fillStyle = '#161d42';
  for (const line of page.lines) for (const p of lineEnds(line)) { circle(c, p.x, p.y, 6.5); c.fill(); }

  if (!S.level.two) drawQuill(c, time, 40, 662);
  c.textAlign = 'center';
  c.fillStyle = '#f5f3ea';
  c.font = 'bold 18px ' + INFO.font;
  c.fillText(S.message, S.level.two ? 200 : 232, 675, S.level.two ? 370 : 310);
  for (const b of BUTTONS) {
    c.fillStyle = '#fbf8ee';
    roundRect(c, b.x, b.y, b.w, b.h, 12); c.fill();
    c.fillStyle = '#1f2a5c';
    c.font = 'bold 15px ' + INFO.font;
    c.fillText(b.label, b.x + b.w / 2, b.y + 27);
  }
}

function drawQuill(c, time, x, y) {
  c.strokeStyle = '#e0776a';
  c.lineWidth = 5;
  c.lineCap = 'round';
  for (let k = 0; k < 5; k++) {
    const dx = (k - 2) * 9;
    const wave = reduceMotion ? 0 : Math.sin(time * 3 + k) * 3;
    c.beginPath();
    c.moveTo(x + dx * 0.6, y + 6);
    c.quadraticCurveTo(x + dx, y + 18, x + dx * 1.3 + wave, y + 26);
    c.stroke();
  }
  c.fillStyle = '#e0776a';
  circle(c, x, y - 2, 18); c.fill();
  c.fillStyle = '#fff';
  circle(c, x - 7, y - 3, 5.5); c.fill();
  circle(c, x + 7, y - 3, 5.5); c.fill();
  c.fillStyle = '#161d42';
  circle(c, x - 6, y - 2, 2.6); c.fill();
  circle(c, x + 8, y - 2, 2.6); c.fill();
}

/* ---------------------------------------------------------
   8. Shared shell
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
