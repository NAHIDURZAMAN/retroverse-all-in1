/* =========================================================
   118 · PRISM PATHS: game.js
   Place mirrors and prisms so that every crystal receives
   light of exactly its own colour. Plain JavaScript and canvas.

   Sections: levels → helpers and sound → light rules
             → playing → drawing → shared shell
   ========================================================= */
'use strict';

const W = 640;
const H = 680;
const INFO = { id: 'prism-paths', font: '"Palatino Linotype", "Book Antiqua", Georgia, serif' };

/* ---------------------------------------------------------
   Levels. Each square is two characters:
   .. empty · ## stone · ^W >R vG <B lamp (direction, colour)
   *Y crystal that wants yellow · fR red glass
   /m \m bolted mirror · par: fewest pieces (computer search)
   R red · G green · B blue · Y yellow · C cyan · M magenta · W white
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Light', par: 1, mirrors: 3, prisms: 0, text: 'Tap a square to place a mirror. Tap it again to turn it. Send the light into the crystal.',
    rows: [
      '.. .. .. .. ..',
      '.. ## .. .. ##',
      '*W .. .. .. ..',
      '## .. .. .. ..',
      '.. ^W .. .. ..'] },
  { name: 'Two Lanterns', par: 2, mirrors: 4, prisms: 0, text: 'Two white crystals. Beams pass through crystals, so one beam can light more than one.',
    rows: [
      '.. .. .. .. .. ..',
      '.. ## ## .. .. ..',
      '.. .. .. ## .. ..',
      '## .. .. .. .. <W',
      '*W .. *W .. .. ..',
      '.. .. ## .. .. ..'] },
  { name: 'Corner to Corner', par: 3, mirrors: 5, prisms: 0, text: 'Three mirrors, dark stones in the way. Stones stop light.',
    rows: [
      '## .. .. *W .. ..',
      '.. .. .. ## .. ..',
      '.. .. ## .. .. ##',
      '## .. ## .. .. ..',
      '.. .. *W .. .. ..',
      '.. .. ## .. ^W ..'] },
  { name: 'The Long Gallery', par: 4, mirrors: 6, prisms: 0, text: 'Three crystals in a larger hall. Plan the whole route.',
    rows: [
      '.. ## .. ## ## .. ..',
      '.. .. ## .. ## .. ##',
      '.. ## ## .. .. .. ..',
      '>W .. .. .. .. .. ..',
      '.. .. .. *W .. .. ..',
      '.. *W .. .. ## .. ..',
      '.. .. .. .. .. .. *W'] },
  { name: 'The Splitting Prism', par: 3, mirrors: 4, prisms: 1, text: 'New: a prism reflects a beam and also lets it carry straight on. Pick it with the Prism button.',
    rows: [
      '.. .. .. .. .. .. ..',
      '.. ## .. .. .. .. ..',
      '.. .. .. ## .. ## ##',
      '## .. .. .. *W .. ..',
      '.. .. .. *W .. .. ##',
      '.. .. .. .. *W .. ..',
      '.. .. ^W .. .. ## ##'] },
  { name: 'Stained Glass', par: 3, mirrors: 4, prisms: 1, text: 'Coloured glass only lets its own colour through. Each crystal wants exactly its letter.',
    rows: [
      '.. .. .. fB .. .. ##',
      '.. .. .. .. ## .. *R',
      '.. .. ## *W ## .. ..',
      '.. .. .. .. ## fR ..',
      '.. .. .. .. *W .. ..',
      '.. .. .. .. .. .. ..',
      '.. ## .. ## .. ^W ..'] },
  { name: 'Red and Green', par: 4, mirrors: 6, prisms: 0, text: 'Red and green light together make yellow. A crystal marked Y needs both.',
    rows: [
      '.. .. .. .. ## vR .. ..',
      '.. .. .. .. ## .. .. ..',
      '.. ## .. *G .. .. .. ..',
      '.. .. .. .. .. .. .. <G',
      '.. .. .. .. .. .. .. ..',
      '*R .. .. .. *Y .. ## ##',
      '## .. .. .. .. ## ## ##',
      '.. .. .. .. ## .. .. ..'] },
  { name: 'Brass Fittings', par: 4, mirrors: 5, prisms: 1, text: 'Mirrors with brass studs are bolted down. Use them to your advantage.',
    rows: [
      '.. .. *W ## .. .. vW ..',
      '.. ## .. .. .. /m .. ##',
      '## .. .. .. *W .. .. ..',
      '.. .. .. .. .. *W .. ##',
      '.. ## .. .. .. .. .. ..',
      '.. .. .. .. .. fG .. ##',
      '## .. ## .. .. .. \\m ..',
      '.. .. .. .. .. .. *G ##'] },
  { name: 'Three Flames', par: 5, mirrors: 6, prisms: 1, text: 'Red, green and blue lamps. Every crystal wants exactly its colour, no more and no less.',
    rows: [
      '.. *B .. vB vR vG .. ..',
      '.. .. .. .. .. .. .. ##',
      '## .. .. .. .. .. .. ##',
      '## .. .. .. .. .. *G ..',
      '## ## .. .. .. ## .. *G',
      '.. .. ## .. .. .. ## ..',
      '.. .. .. .. .. ## .. ..',
      '.. .. .. .. .. .. .. *Y'] },
  { name: 'The White Heart', par: 5, mirrors: 6, prisms: 1, text: 'All three colours together make white. Light the heart of the observatory.',
    rows: [
      '.. .. .. .. ## .. .. .. ..',
      '>R .. .. ## ## \\m .. .. ..',
      '*Y .. *W .. *G .. .. ## ..',
      '.. .. .. .. .. .. .. .. <B',
      '.. *R .. ## ## .. .. .. ..',
      '.. /m .. .. .. .. ## ## ..',
      '.. .. ## .. .. .. ## .. ..',
      '.. ## .. .. ## .. ## .. ..',
      '.. ## .. .. .. ^G .. .. ..'] },
];
const EXTRA = null;
const starRules = (l) => ['Light every crystal in its colour', `Use ${l.par + 1} pieces or fewer`, `Use ${l.par} pieces or fewer (best possible)`];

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
   Light rules. The room is a grid stored as one array.
   Colours are bits (red 1, green 2, blue 4), so mixing two
   beams is a bitwise OR and coloured glass is a bitwise AND.
   --------------------------------------------------------- */
const COLOURS = { R: 1, G: 2, Y: 3, B: 4, M: 5, C: 6, W: 7 };
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // up, right, down, left
const TURN = { '/': [1, 0, 3, 2], '\\': [3, 2, 1, 0] };
const ARROWS = '^>v<';

/** Each cell is two characters: see the legend above LEVELS. */
function parseBoard(rows) {
  const tokens = rows.map((r) => r.split(' '));
  const board = { w: tokens[0].length, h: tokens.length, cells: [] };
  tokens.forEach((row) => row.forEach((t) => {
    let cell = null;
    if (t === '##') cell = { type: 'rock' };
    else if (ARROWS.includes(t[0])) cell = { type: 'lamp', dir: ARROWS.indexOf(t[0]), colour: COLOURS[t[1]] };
    else if (t[0] === '*') cell = { type: 'crystal', colour: COLOURS[t[1]] };
    else if (t[0] === 'f') cell = { type: 'filter', colour: COLOURS[t[1]] };
    else if (t[0] === '/' || t[0] === '\\') cell = { type: t[1] === 'p' ? 'prism' : 'mirror', face: t[0] };
    board.cells.push(cell);
  }));
  return board;
}

/** Follows every beam. pieces: { cellIndex: { type: 'mirror'|'prism', face: '/'|'\\' } } */
function traceLight(board, pieces) {
  const { w, h, cells } = board;
  const seen = new Set();
  const got = {};          // crystal cell -> colours that reach it
  const lit = new Set();   // every cell some light crosses
  const segments = [];     // [fromCell, toCell, colour]; toCell -1 = leaves the board
  const todo = [];
  cells.forEach((c, i) => { if (c && c.type === 'lamp') todo.push([i, c.dir, c.colour]); });
  while (todo.length) {
    const [from, dir, colour] = todo.pop();
    const key = from * 32 + dir * 8 + colour;
    if (seen.has(key)) continue;
    seen.add(key);
    const x = from % w + DIRS[dir][0];
    const y = Math.floor(from / w) + DIRS[dir][1];
    if (x < 0 || y < 0 || x >= w || y >= h) { segments.push([from, -1, colour, dir]); continue; }
    const at = y * w + x;
    const item = pieces[at] || cells[at];
    segments.push([from, at, colour, dir]);
    if (item && (item.type === 'rock' || item.type === 'lamp')) continue;
    lit.add(at);
    if (!item) todo.push([at, dir, colour]);
    else if (item.type === 'crystal') { got[at] |= colour; todo.push([at, dir, colour]); }
    else if (item.type === 'filter') { if (colour & item.colour) todo.push([at, dir, colour & item.colour]); }
    else {
      todo.push([at, TURN[item.face][dir], colour]);
      if (item.type === 'prism') todo.push([at, dir, colour]);
    }
  }
  return { got, lit, segments };
}

const crystalCells = (board) => board.cells.map((c, i) => (c && c.type === 'crystal' ? i : -1)).filter((i) => i >= 0);
const isSolved = (board, got) => crystalCells(board).every((i) => got[i] === board.cells[i].colour);

function starsFor(used, level) {
  if (used <= level.par) return 3;
  return used <= level.par + 1 ? 2 : 1;
}

/* ---------------------------------------------------------
   Playing. S holds everything about the room being lit.
   --------------------------------------------------------- */
let S = null;
const HEX = { 1: '#ff444c', 2: '#2fd84a', 3: '#ffe45c', 4: '#3f86ff', 5: '#ff6ee0', 6: '#62f0ee', 7: '#ffffff' };
const LETTER = { 1: 'R', 2: 'G', 3: 'Y', 4: 'B', 5: 'M', 6: 'C', 7: 'W' };

function setupLevel(level) {
  const board = parseBoard(level.rows);
  const size = Math.floor(Math.min(600 / board.w, 550 / board.h));
  S = {
    level, board, size, x: (W - size * board.w) / 2, y: 14 + (550 - size * board.h) / 2,
    pieces: {}, history: [], tool: 'mirror', cursor: Math.floor(board.h / 2) * board.w + Math.floor(board.w / 2),
    showCursor: false, moves: 0, solved: false, light: null, lit: 0,
    message: 'Light every crystal',
  };
  S.light = traceLight(board, S.pieces);
}

const used = () => Object.keys(S.pieces).length;
const left = (type) => (type === 'mirror' ? S.level.mirrors : S.level.prisms) - Object.values(S.pieces).filter((p) => p.type === type).length;

/** Applies one change to the pieces, remembering how things were for undo. */
function change(cell, piece) {
  S.history.push({ ...S.pieces });
  if (piece) S.pieces[cell] = piece;
  else delete S.pieces[cell];
  S.moves++;
  relight();
}

function relight() {
  const before = S.lit;
  S.light = traceLight(S.board, S.pieces);
  const crystals = crystalCells(S.board);
  S.lit = crystals.filter((i) => S.light.got[i] === S.board.cells[i].colour).length;
  if (S.lit > before) {
    sound.tone(440 + S.lit * 110, 0.3, 'sine', 0.2, 880 + S.lit * 110);
    for (const i of crystals) {
      if (S.light.got[i] !== S.board.cells[i].colour) continue;
      const p = cellPosition(i);
      burst(p.x, p.y, HEX[S.board.cells[i].colour], 8);
    }
  }
  if (isSolved(S.board, S.light.got)) solve();
}

/** Empty square: put down the chosen piece. A piece: turn it, then take it away. */
function cycle(cell) {
  if (S.solved) return false;
  if (S.board.cells[cell]) {
    sound.noise(0.05, 0.1, 400);
    S.message = S.board.cells[cell].type === 'mirror' || S.board.cells[cell].type === 'prism' ? 'That one is bolted down' : 'That square is taken';
    return false;
  }
  const old = S.pieces[cell];
  if (!old) {
    if (left(S.tool) <= 0) {
      sound.tone(150, 0.15, 'sawtooth', 0.1);
      S.message = S.level.prisms === 0 && S.tool === 'prism' ? 'No prisms in this room' : `No ${S.tool}s left. Take one back first`;
      return false;
    }
    S.message = S.tool === 'mirror' ? 'Mirror placed. Tap again to turn it' : 'Prism placed. Tap again to turn it';
    sound.tone(620, 0.08, 'triangle', 0.16);
    change(cell, { type: S.tool, face: '/' });
  } else if (old.face === '/') {
    S.message = 'Turned';
    sound.tone(760, 0.06, 'triangle', 0.14);
    change(cell, { type: old.type, face: '\\' });
  } else {
    S.message = 'Taken back';
    sound.tone(360, 0.08, 'triangle', 0.14, 260);
    change(cell, null);
  }
  return true;
}

function removeAt(cell) {
  if (S.solved || !S.pieces[cell]) return false;
  S.message = 'Taken back';
  sound.tone(360, 0.08, 'triangle', 0.14, 260);
  change(cell, null);
  return true;
}

function undo() {
  if (S.solved || !S.history.length) return false;
  S.pieces = S.history.pop();
  S.message = 'Undone';
  sound.tone(440, 0.07, 'triangle', 0.14, 300);
  relight();
  return true;
}

function clearAll() {
  if (S.solved || !used()) return;
  S.history.push({ ...S.pieces });
  S.pieces = {};
  S.message = 'Cleared';
  sound.noise(0.2, 0.15, 900);
  relight();
}

function chooseTool(tool) {
  S.tool = tool;
  S.message = tool === 'mirror' ? 'Placing mirrors' : 'Placing prisms';
  sound.click();
}

function solve() {
  S.solved = true;
  S.showCursor = false;
  S.message = 'The observatory shines!';
  endLevel({
    stars: starsFor(used(), S.level), score: Math.max(100, 5000 - used() * 200 - S.moves * 10),
    title: 'All crystals lit!', reason: `${used()} pieces, ${S.moves} moves`,
  });
}

function updateGame() {}
function onPause() {}

/* ---------- Controls ---------- */
function onKey(key) {
  if (key === 'z' || key === 'u') { undo(); return true; }
  if (key === 'x' || key === 'Delete' || key === 'Backspace') { removeAt(S.cursor); return true; }
  if (key === 'c') { clearAll(); return true; }
  if (key === 'q') { chooseTool(S.tool === 'mirror' ? 'prism' : 'mirror'); return true; }
  if (key === '1' || key === '2') { chooseTool(key === '1' ? 'mirror' : 'prism'); return true; }
  return false;
}

function onPress(action) {
  const { w, h } = S.board;
  S.showCursor = true;
  if (action === 'fire') { cycle(S.cursor); return; }
  let x = S.cursor % w;
  let y = Math.floor(S.cursor / w);
  if (action === 'left') x = (x + w - 1) % w;
  if (action === 'right') x = (x + 1) % w;
  if (action === 'up') y = (y + h - 1) % h;
  if (action === 'down') y = (y + 1) % h;
  S.cursor = y * w + x;
}

const BUTTONS = [
  { id: 'mirror', x: 20, y: 614, w: 164, h: 52 },
  { id: 'prism', x: 194, y: 614, w: 164, h: 52 },
  { id: 'undo', x: 368, y: 614, w: 122, h: 52 },
  { id: 'clear', x: 500, y: 614, w: 120, h: 52 },
];
const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

function onPointer(type, x, y) {
  if (type !== 'down') return;
  S.showCursor = false;
  const b = BUTTONS.find((item) => inside(item, x, y));
  if (b) {
    if (b.id === 'undo') undo();
    else if (b.id === 'clear') clearAll();
    else chooseTool(b.id);
    return;
  }
  const cx = Math.floor((x - S.x) / S.size);
  const cy = Math.floor((y - S.y) / S.size);
  if (cx < 0 || cy < 0 || cx >= S.board.w || cy >= S.board.h) return;
  S.cursor = cy * S.board.w + cx;
  cycle(S.cursor);
}

// The right mouse button takes a piece straight back
document.getElementById('game').addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (game.state !== 'playing') return;
  const box = e.target.getBoundingClientRect();
  const cx = Math.floor(((e.clientX - box.left) / box.width * W - S.x) / S.size);
  const cy = Math.floor(((e.clientY - box.top) / box.height * H - S.y) / S.size);
  if (cx >= 0 && cy >= 0 && cx < S.board.w && cy < S.board.h) removeAt(cy * S.board.w + cx);
});

const hudValues = () => [['Pieces', used()], ['Crystals', `${S.lit}/${crystalCells(S.board).length}`], ['3 ★', '≤ ' + S.level.par]];

/* ---------------------------------------------------------
   Drawing: a midnight observatory with brass and glass
   --------------------------------------------------------- */
function cellPosition(i) {
  return { x: S.x + (i % S.board.w + 0.5) * S.size, y: S.y + (Math.floor(i / S.board.w) + 0.5) * S.size };
}

const STARS = Array.from({ length: 70 }, (_, i) => [(i * 193 + 37) % W, (i * 331 + 11) % H, 1 + (i % 3) * 0.5]);

/** Only the square itself: pieces bolted down get brass studs. */
function drawMirror(c, x, y, s, face, prism, bolted) {
  c.save();
  c.translate(x, y);
  if (prism) {
    c.fillStyle = 'rgba(150,230,255,.22)';
    c.strokeStyle = 'rgba(210,245,255,.8)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, -s * 0.42); c.lineTo(s * 0.42, 0); c.lineTo(0, s * 0.42); c.lineTo(-s * 0.42, 0);
    c.closePath(); c.fill(); c.stroke();
  }
  if (bolted) {
    c.fillStyle = '#d9a94f';
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { circle(c, dx * s * 0.36, dy * s * 0.36, s * 0.06); c.fill(); }
  }
  c.rotate(face === '/' ? -Math.PI / 4 : Math.PI / 4);
  c.fillStyle = bolted ? '#a87a2c' : '#c99a45';
  roundRect(c, -s * 0.46, -s * 0.07, s * 0.92, s * 0.14, s * 0.06); c.fill();
  c.fillStyle = prism ? 'rgba(190,240,255,.75)' : '#e9f4ff';
  c.fillRect(-s * 0.4, -s * 0.03, s * 0.8, s * 0.06);
  c.restore();
}

function drawLamp(c, x, y, s, dir, colour) {
  c.save();
  c.translate(x, y);
  c.rotate(dir * Math.PI / 2);
  c.fillStyle = '#c99a45';
  circle(c, 0, s * 0.06, s * 0.34); c.fill();
  c.fillRect(-s * 0.16, -s * 0.44, s * 0.32, s * 0.4);
  c.fillStyle = '#7b5720';
  c.fillRect(-s * 0.2, -s * 0.48, s * 0.4, s * 0.09);
  c.fillStyle = HEX[colour];
  circle(c, 0, s * 0.06, s * 0.2); c.fill();
  c.restore();
  c.fillStyle = '#14142b';
  c.font = `bold ${Math.round(s * 0.24)}px ${INFO.font}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const d = DIRS[dir];
  c.fillText(LETTER[colour], x - d[0] * s * 0.06, y - d[1] * s * 0.06);
  c.textBaseline = 'alphabetic';
}

function drawCrystal(c, x, y, s, want, got, time) {
  const lit = got === want;
  const r = s * 0.34 * (lit && !reduceMotion ? 1 + Math.sin(time * 5) * 0.05 : 1);
  c.save();
  if (lit) { c.shadowColor = HEX[want]; c.shadowBlur = 24; }
  c.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3 - Math.PI / 2;
    c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r * 1.1);
  }
  c.closePath();
  c.fillStyle = lit ? HEX[want] : 'rgba(10,10,34,.72)';
  c.fill();
  c.lineWidth = s * 0.07;
  c.strokeStyle = HEX[want];
  c.stroke();
  c.restore();
  c.fillStyle = lit ? '#14142b' : HEX[want];
  c.font = `bold ${Math.round(s * 0.34)}px ${INFO.font}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(LETTER[want], x, y + 1);
  c.textBaseline = 'alphabetic';
  if (got && !lit) {          // the wrong mix: show what arrives
    c.fillStyle = HEX[got];
    circle(c, x + s * 0.3, y - s * 0.3, s * 0.1); c.fill();
  }
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0d0c26');
  sky.addColorStop(1, '#251a47');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,240,200,.35)';
  for (const [x, y, r] of STARS) { circle(c, x, y, r); c.fill(); }

  const { board, size: s } = S;
  c.strokeStyle = '#c99a45';
  c.lineWidth = 6;
  roundRect(c, S.x - 7, S.y - 7, board.w * s + 14, board.h * s + 14, 10); c.stroke();
  for (let i = 0; i < board.cells.length; i++) {
    const p = cellPosition(i);
    c.fillStyle = (i % board.w + Math.floor(i / board.w)) % 2 ? '#1d1c45' : '#222252';
    c.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    const cell = board.cells[i];
    if (cell && cell.type === 'rock') {
      c.fillStyle = '#545170';
      c.beginPath();
      [[-.4, .28], [-.3, -.22], [.02, -.42], [.36, -.2], [.42, .3], [.1, .42]].forEach(([dx, dy], k) => c[k ? 'lineTo' : 'moveTo'](p.x + dx * s, p.y + dy * s));
      c.closePath(); c.fill();
      c.fillStyle = '#6f6b91';
      c.beginPath(); c.moveTo(p.x - .3 * s, p.y - .22 * s); c.lineTo(p.x + .02 * s, p.y - .42 * s); c.lineTo(p.x + .05 * s, p.y + .05 * s); c.closePath(); c.fill();
    }
  }

  // Beams add together like real light: red over green looks yellow
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineCap = 'round';
  for (const [from, to, colour, dir] of S.light.segments) {
    const a = cellPosition(from);
    const b = to >= 0 ? cellPosition(to) : { x: a.x + DIRS[dir][0] * s / 2, y: a.y + DIRS[dir][1] * s / 2 };
    const item = to >= 0 ? S.pieces[to] || board.cells[to] : null;
    if (item && (item.type === 'rock' || item.type === 'lamp')) { b.x = (a.x + b.x) / 2; b.y = (a.y + b.y) / 2; }
    for (const [width, alpha] of [[s * 0.2, 0.22], [s * 0.07, 0.85]]) {
      c.globalAlpha = alpha;
      c.strokeStyle = HEX[colour];
      c.lineWidth = width;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
    if (!reduceMotion) {       // little sparks travel along each beam
      const t = (time * 1.6) % 1;
      c.globalAlpha = 0.8;
      c.fillStyle = HEX[colour];
      circle(c, lerp(a.x, b.x, t), lerp(a.y, b.y, t), s * 0.05); c.fill();
    }
  }
  c.restore();

  for (let i = 0; i < board.cells.length; i++) {
    const cell = board.cells[i] || S.pieces[i];
    if (!cell) continue;
    const p = cellPosition(i);
    if (cell.type === 'lamp') drawLamp(c, p.x, p.y, s, cell.dir, cell.colour);
    else if (cell.type === 'crystal') drawCrystal(c, p.x, p.y, s, cell.colour, S.light.got[i] || 0, time);
    else if (cell.type === 'filter') {
      c.globalAlpha = 0.45;
      c.fillStyle = HEX[cell.colour];
      roundRect(c, p.x - s * 0.34, p.y - s * 0.34, s * 0.68, s * 0.68, 6); c.fill();
      c.globalAlpha = 1;
      c.strokeStyle = '#c99a45';
      c.lineWidth = 3;
      c.strokeRect(p.x - s * 0.34, p.y - s * 0.34, s * 0.68, s * 0.68);
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.font = `bold ${Math.round(s * 0.28)}px ${INFO.font}`;
      c.fillText(LETTER[cell.colour], p.x, p.y + s * 0.1);
    } else if (cell.type === 'mirror' || cell.type === 'prism') {
      drawMirror(c, p.x, p.y, s, cell.face, cell.type === 'prism', !!board.cells[i]);
    }
  }

  if (S.showCursor && !S.solved) {
    const p = cellPosition(S.cursor);
    c.strokeStyle = '#fff';
    c.lineWidth = 3;
    c.setLineDash([9, 6]);
    c.strokeRect(p.x - s / 2 + 3, p.y - s / 2 + 3, s - 6, s - 6);
    c.setLineDash([]);
  }

  c.fillStyle = '#f4dfb0';
  c.textAlign = 'center';
  c.font = 'bold 21px ' + INFO.font;
  c.fillText(S.message, W / 2, 596, 600);
  for (const b of BUTTONS) {
    const piece = b.id === 'mirror' || b.id === 'prism';
    const on = piece && S.tool === b.id;
    c.globalAlpha = b.id === 'prism' && !S.level.prisms ? 0.4 : 1;
    c.fillStyle = on ? '#f0c465' : '#3a3470';
    roundRect(c, b.x, b.y, b.w, b.h, 14); c.fill();
    c.fillStyle = on ? '#1d1535' : '#f4dfb0';
    c.font = 'bold 20px ' + INFO.font;
    const label = piece ? `${b.id === 'mirror' ? 'Mirror' : 'Prism'} × ${left(b.id)}` : b.id === 'undo' ? '↶ Undo' : '✕ Clear';
    c.fillText(label, b.x + b.w / 2, b.y + 33);
    c.globalAlpha = 1;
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
  if (typeof onPause === 'function') onPause();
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
