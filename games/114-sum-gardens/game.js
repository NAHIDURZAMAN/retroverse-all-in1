/* =========================================================
   114 · SUM GARDENS: game.js
   Plant a number from 1 to 9 in every flower bed so that each
   row and column of beds adds up to the sum on its stone,
   without repeating a number. Plain JavaScript and canvas.

   Sections: gardens → helpers and sound → garden rules
             → playing → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 820;
const INFO = { id: 'sum-gardens', font: 'Georgia, "Times New Roman", serif' };

/* ---------------------------------------------------------
   Gardens
   # hedge or sum stone · 1-9 flower bed (the digit is the
   answer; the sums on the stones are worked out from it)
   Every garden was checked by a computer to have one answer.
   par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Herb Box', par: 90, text: 'Each run of beds adds up to its stone. No number twice in one run.',
    map: ['####', '#613', '#846', '#924'] },
  { name: 'Window Ledge', par: 150, text: 'Look for small and large sums first: two beds making 3 can only be 1 and 2.',
    map: ['#####', '##124', '#1238', '#4389', '#579#'] },
  { name: 'Cottage Path', par: 240, text: 'Where two runs cross, the bed must suit both. Notes (N) help.',
    map: ['######', '####36', '##4321', '##715#', '#5241#', '#13###'] },
  { name: 'Rose Corner', par: 300, text: 'Two beds making 17 are 8 and 9. Two making 4 are 1 and 3.',
    map: ['######', '#73#79', '#97146', '##976#', '#18492', '#26#81'] },
  { name: 'Lily Court', par: 390, text: 'Three beds making 6 can only hold 1, 2 and 3, in some order.',
    map: ['#######', '#478#71', '#896#85', '###2894', '#1379##', '#87#798', '#59#439'] },
  { name: 'Orchard Walk', par: 480, text: 'A wider garden. Finish one corner and let it open the next.',
    map: ['########', '#516#12#', '#739#289', '###12#18', '##97416#', '#42#83##', '#132#598', '##18#421'] },
  { name: 'Fern Hollow', par: 540, text: 'Longer runs have more choices, so start from their short crossings.',
    map: ['########', '##65#583', '#497#142', '#18#98##', '##29376#', '###14#39', '#412#947', '#137#68#'] },
  { name: 'Moon Terrace', par: 720, text: 'Patience, gardener. A few beds hold the key to all the others.',
    map: ['#########', '#576###26', '#162#1942', '###89276#', '#9731##94', '#13##1278', '##48791##', '#8269#351', '#31###496'] },
  { name: 'Glasshouse', par: 900, text: 'A big garden under glass. Pencil notes save a lot of guessing.',
    map: ['##########', '#2571##15#', '#6897##23#', '####2143##', '#21##81423', '#89#935#89', '#92347##15', '###1249###', '##42##6315', '##98##7859'] },
  { name: 'The Grand Garden', par: 1080, text: 'The whole estate. Take your time.',
    map: ['##########', '#469###421', '#2436#2879', '##37594###', '#97#13##21', '#52#259#82', '#71##21#93', '####24793#', '#2143#2315', '#829###658'] },
];
const EXTRA = null;
const starRules = (l) => ['Fill the whole garden correctly', 'Use no hints', `Finish within ${formatTime(l.par)}`];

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
   Garden rules. The grid is one array, `#` cells are 0. A run
   is an unbroken line of beds, across or down.
   --------------------------------------------------------- */
function parseGarden(map) {
  const width = map[0].length;
  const height = map.length;
  const answer = map.join('').split('').map((ch) => (ch === '#' ? 0 : Number(ch)));
  const runs = [];
  for (const across of [true, false]) {
    const lines = across ? height : width;
    const length = across ? width : height;
    for (let a = 0; a < lines; a++) {
      let cells = [];
      for (let b = 0; b <= length; b++) {
        const i = across ? a * width + b : b * width + a;
        if (b < length && answer[i]) { cells.push(i); continue; }
        if (cells.length) {
          const clue = cells[0] - (across ? 1 : width);
          runs.push({ across, cells, clue, sum: cells.reduce((s, c) => s + answer[c], 0) });
          cells = [];
        }
      }
    }
  }
  return { width, height, answer, runs, beds: answer.map((v, i) => (v ? i : -1)).filter((i) => i >= 0) };
}

/** 'open' (beds still empty), 'right', or 'wrong' (a repeat or a sum that cannot work). */
function runState(run, values) {
  let sum = 0;
  let empty = 0;
  const seen = new Set();
  for (const c of run.cells) {
    const v = values[c];
    if (!v) { empty++; continue; }
    if (seen.has(v)) return 'wrong';
    seen.add(v);
    sum += v;
  }
  if (empty) return sum >= run.sum ? 'wrong' : 'open';
  return sum === run.sum ? 'right' : 'wrong';
}

const isSolved = (garden, values) => garden.runs.every((r) => runState(r, values) === 'right');

/** Beds that repeat a number inside one of their runs. */
function repeats(garden, values) {
  const bad = new Set();
  for (const run of garden.runs) {
    for (const a of run.cells) {
      if (values[a] && run.cells.some((b) => b !== a && values[b] === values[a])) bad.add(a);
    }
  }
  return bad;
}

function starsFor(hints, seconds, level) {
  return 1 + (hints === 0 ? 1 : 0) + (seconds <= level.par ? 1 : 0);
}

/* ---------------------------------------------------------
   Playing. S holds everything about the garden being planted.
   --------------------------------------------------------- */
let S = null;

function setupLevel(level) {
  const garden = parseGarden(level.map);
  const size = Math.floor(600 / garden.width);
  S = {
    level, garden, size, x: (W - size * garden.width) / 2, y: 10 + (600 - size * garden.height) / 2,
    values: garden.answer.map(() => 0), notes: garden.answer.map(() => 0), locked: new Set(),
    cursor: garden.beds[0], noting: false, history: [], hints: 0, time: 0, solved: false,
    message: 'Pick a bed, then a number',
  };
}

const remember = () => S.history.push({ values: S.values.slice(), notes: S.notes.slice(), cursor: S.cursor });

/** Writes a number (0 rubs out) in the chosen bed, or toggles a pencil note. */
function enter(digit) {
  const i = S.cursor;
  if (S.solved || S.locked.has(i)) return false;
  if (S.noting && digit) {
    if (S.values[i]) return false;
    remember();
    S.notes[i] ^= 1 << (digit - 1);
    sound.tone(700, 0.04, 'triangle', 0.1);
    return true;
  }
  if (S.values[i] === digit && !S.notes[i]) return false;
  remember();
  S.values[i] = digit;
  S.notes[i] = 0;
  const mine = S.garden.runs.filter((r) => r.cells.includes(i));
  if (!digit) { sound.tone(260, 0.07, 'triangle', 0.12, 180); S.message = 'Cleared'; return true; }
  // A planted number is no longer a possibility for its neighbours
  for (const r of mine) for (const c of r.cells) S.notes[c] &= ~(1 << (digit - 1));
  if (mine.some((r) => runState(r, S.values) === 'wrong')) {
    sound.tone(180, 0.18, 'sawtooth', 0.1, 120);
    S.message = repeats(S.garden, S.values).has(i) ? 'That number is already in this run' : 'That sum cannot work';
  } else if (mine.some((r) => runState(r, S.values) === 'right')) {
    sound.tone(660, 0.16, 'triangle', 0.18, 990);
    const p = cellPosition(i);
    burst(p.x, p.y, '#ff8fb1', 14);
    S.message = 'A run is in bloom!';
  } else {
    sound.tone(440 + digit * 30, 0.06, 'triangle', 0.14);
    S.message = 'Planted';
  }
  checkSolved();
  return true;
}

function checkSolved() {
  if (S.solved || !isSolved(S.garden, S.values)) return;
  S.solved = true;
  S.message = 'The garden is in full bloom!';
  for (const c of S.garden.beds) { const p = cellPosition(c); burst(p.x, p.y, pick(['#ff8fb1', '#ffd23f', '#b8a1ff']), 5); }
  endLevel({
    stars: starsFor(S.hints, S.time, S.level),
    score: Math.max(100, 1000 + Math.round((S.level.par * 2 - S.time) * 3) - S.hints * 200),
    title: 'In full bloom!', reason: `${formatTime(S.time)}, ${S.hints} hint${S.hints === 1 ? '' : 's'}`,
  });
}

function undo() {
  if (S.solved) return false;
  const last = S.history.pop();
  if (!last) return false;
  S.values = last.values;
  S.notes = last.notes;
  S.cursor = last.cursor;
  S.message = 'Undone';
  sound.tone(440, 0.07, 'triangle', 0.14, 300);
  return true;
}

/** Plants the right number in the chosen bed, or in the first bed that is not right. */
function hint() {
  if (S.solved) return false;
  const { answer, beds } = S.garden;
  let i = S.cursor;
  if (S.values[i] === answer[i]) i = beds.find((c) => S.values[c] !== answer[c]);
  if (i === undefined) return false;
  S.hints++;
  S.cursor = i;
  S.values[i] = answer[i];
  S.notes[i] = 0;
  S.locked.add(i);
  S.history.length = 0;
  S.message = 'The head gardener planted one for you';
  sound.tone(880, 0.2, 'sine', 0.18, 1320);
  const p = cellPosition(i);
  burst(p.x, p.y, '#ffd23f', 16);
  checkSolved();
  return true;
}

/** Arrow keys jump to the next bed in that direction, wrapping round. */
function moveCursor(dir) {
  const { width, height, answer } = S.garden;
  let x = S.cursor % width;
  let y = Math.floor(S.cursor / width);
  const dx = { left: -1, right: 1 }[dir] || 0;
  const dy = { up: -1, down: 1 }[dir] || 0;
  for (let k = 0; k < width; k++) {
    x = (x + dx + width) % width;
    y = (y + dy + height) % height;
    if (answer[y * width + x]) { S.cursor = y * width + x; return; }
  }
}

function toggleNotes() {
  S.noting = !S.noting;
  S.message = S.noting ? 'Pencil notes on' : 'Pencil notes off';
  sound.click();
}

function updateGame(dt) { S.time += dt; }

/* ---------- Controls ---------- */
function onKey(key) {
  if (/^[1-9]$/.test(key)) { enter(Number(key)); return true; }
  if (key === '0' || key === 'Backspace' || key === 'Delete') { enter(0); return true; }
  if (key === 'n') { toggleNotes(); return true; }
  if (key === 'u' || key === 'z') { undo(); return true; }
  if (key === 'h') { hint(); return true; }
  return false;
}

function onPress(action) {
  if (action !== 'fire') moveCursor(action);
}

const DIGIT_KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({ d, x: 17 + (d - 1) * 68, y: 620, w: 62, h: 80 }));
const TOOLS = [
  { id: 'notes', label: '✎ Notes', run: toggleNotes },
  { id: 'erase', label: '⌫ Erase', run: () => enter(0) },
  { id: 'undo', label: '↶ Undo', run: undo },
  { id: 'hint', label: '✿ Hint', run: hint },
].map((t, i) => ({ ...t, x: 17 + i * 154, y: 710, w: 144, h: 68 }));
const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

function onPointer(type, x, y) {
  if (type !== 'down') return;
  const digit = DIGIT_KEYS.find((b) => inside(b, x, y));
  if (digit) { enter(digit.d); return; }
  const tool = TOOLS.find((b) => inside(b, x, y));
  if (tool) { tool.run(); return; }
  const cx = Math.floor((x - S.x) / S.size);
  const cy = Math.floor((y - S.y) / S.size);
  if (cx < 0 || cy < 0 || cx >= S.garden.width || cy >= S.garden.height) return;
  const cell = cy * S.garden.width + cx;
  if (S.garden.answer[cell]) { S.cursor = cell; sound.tone(330, 0.03, 'triangle', 0.08); }
}

const hudValues = () => [['Time', formatTime(S.time)], ['Hints', S.hints], ['3 ★', formatTime(S.level.par)]];

/* ---------------------------------------------------------
   Drawing: a walled garden seen from above
   --------------------------------------------------------- */
function cellPosition(i) {
  return { x: S.x + (i % S.garden.width + 0.5) * S.size, y: S.y + (Math.floor(i / S.garden.width) + 0.5) * S.size };
}

function drawHedge(c, x, y, s, i) {
  c.fillStyle = '#2f5d3a';
  c.fillRect(x, y, s, s);
  for (let k = 0; k < 7; k++) {
    c.fillStyle = k % 2 ? '#3f7a4a' : '#264d30';
    circle(c, x + s * (0.15 + ((i * 7 + k * 37) % 71) / 100), y + s * (0.15 + ((i * 13 + k * 53) % 71) / 100), s * 0.12);
    c.fill();
  }
}

/** A sum stone: down sum bottom-left, across sum top-right. */
function drawStone(c, x, y, s, across, down) {
  c.fillStyle = '#6f6a62';
  c.fillRect(x, y, s, s);
  c.strokeStyle = '#a9a296';
  c.lineWidth = 2;
  c.beginPath(); c.moveTo(x + 3, y + 3); c.lineTo(x + s - 3, y + s - 3); c.stroke();
  c.font = `bold ${Math.round(s * 0.32)}px ${INFO.font}`;
  c.textAlign = 'center';
  const write = (run, tx, ty) => {
    if (!run) return;
    const state = runState(run, S.values);
    c.fillStyle = state === 'right' ? '#d6ff8f' : state === 'wrong' ? '#ff9d8a' : '#fffaf0';
    c.fillText(String(run.sum), tx, ty);
  };
  write(across, x + s * 0.69, y + s * 0.39);
  write(down, x + s * 0.31, y + s * 0.85);
}

function drawFlower(c, x, y, r, color) {
  c.fillStyle = color;
  for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4; circle(c, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75); c.fill(); }
  c.fillStyle = '#ffd23f';
  circle(c, x, y, r * 0.6); c.fill();
}

function drawButton(c, b, label, on, size) {
  c.fillStyle = 'rgba(0,0,0,.3)';
  roundRect(c, b.x, b.y + 4, b.w, b.h, 14); c.fill();
  c.fillStyle = on ? '#ffb6c9' : '#fff3dc';
  roundRect(c, b.x, b.y, b.w, b.h, 14); c.fill();
  c.fillStyle = '#3a2b1d';
  c.textAlign = 'center';
  c.font = `bold ${size}px ${INFO.font}`;
  c.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + size * 0.35, b.w - 8);
}

function drawGame(c, time) {
  c.fillStyle = '#8a5a3b';
  c.fillRect(0, 0, W, H);
  const { garden, size: s } = S;
  const runs = garden.runs;
  const chosen = runs.filter((r) => r.cells.includes(S.cursor));
  const bad = repeats(garden, S.values);
  for (let i = 0; i < garden.answer.length; i++) {
    const p = cellPosition(i);
    const x = p.x - s / 2;
    const y = p.y - s / 2;
    if (!garden.answer[i]) {
      const across = runs.find((r) => r.across && r.clue === i);
      const down = runs.find((r) => !r.across && r.clue === i);
      if (across || down) drawStone(c, x, y, s, across, down); else drawHedge(c, x, y, s, i);
    } else {
      const near = chosen.some((r) => r.cells.includes(i));
      c.fillStyle = i === S.cursor ? '#ffe08a' : near ? '#f8ecc4' : '#efe0bd';
      c.fillRect(x, y, s, s);
      const mine = runs.filter((r) => r.cells.includes(i));
      if (mine.every((r) => runState(r, S.values) === 'right')) drawFlower(c, x + s * 0.18, y + s * 0.18, s * 0.075, '#ff8fb1');
      const v = S.values[i];
      c.textAlign = 'center';
      if (v) {
        c.fillStyle = bad.has(i) ? '#c0271b' : S.locked.has(i) ? '#8a4fc0' : '#2c4a22';
        c.font = `bold ${Math.round(s * 0.56)}px ${INFO.font}`;
        c.fillText(String(v), p.x, p.y + s * 0.2);
      } else if (S.notes[i]) {
        c.fillStyle = '#6b5a3c';
        c.font = `bold ${Math.round(s * 0.25)}px ${INFO.font}`;
        for (let d = 0; d < 9; d++) {
          if (S.notes[i] >> d & 1) c.fillText(String(d + 1), x + s * (0.2 + (d % 3) * 0.3), y + s * (0.28 + Math.floor(d / 3) * 0.3));
        }
      }
    }
    c.strokeStyle = '#6b4a2e';
    c.lineWidth = 2;
    c.strokeRect(x, y, s, s);
  }
  const cur = cellPosition(S.cursor);
  c.strokeStyle = '#e0527a';
  c.lineWidth = 3 + (reduceMotion ? 0 : Math.sin(time * 4));
  c.strokeRect(cur.x - s / 2 + 2, cur.y - s / 2 + 2, s - 4, s - 4);

  for (const b of DIGIT_KEYS) drawButton(c, b, String(b.d), S.values[S.cursor] === b.d || (S.noting && (S.notes[S.cursor] >> (b.d - 1) & 1)), 34);
  for (const b of TOOLS) drawButton(c, b, b.id === 'notes' ? (S.noting ? '✎ Notes on' : '✎ Notes') : b.label, b.id === 'notes' && S.noting, 24);
  c.fillStyle = '#fff3dc';
  c.textAlign = 'center';
  c.font = 'bold 19px ' + INFO.font;
  c.fillText(S.message, W / 2, 808, 600);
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
