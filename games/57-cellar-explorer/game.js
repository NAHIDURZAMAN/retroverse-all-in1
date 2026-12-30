/* =========================================================
   57 · CELLAR EXPLORER: game.js
   A tile platformer: take every key, gather the gems, stay
   clear of the hazards and leave through the door.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the cellar map
             → moving the explorer and the hazards → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 544;                    // 15 × 17 tiles of 32 px: every cellar fits on one screen
const INFO = { id: 'cellar-explorer', font: '"Courier Prime", "DejaVu Sans Mono", "Courier New", monospace' };

/* ---------------------------------------------------------
   Levels, drawn with letters:
     # brick      = plank (jump up through it)   H ladder
     P start      D door       k key             g gem
     ^ spikes     ~ green water                  s spring
     r rat        b bat        d dripping pipe
   speed: how fast rats and bats are (px/s) · par: seconds, for the time bonus
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Down the Steps', text: 'Climb the ladders, take the key and walk to the door.', speed: 45, par: 30, map: [
    '###############',
    '#             #',
    '#             #',
    '#D    g       #',
    '#########H#####',
    '#        H    #',
    '#        H    #',
    '#  g     H  k #',
    '###H###########',
    '#  H          #',
    '#  H          #',
    '#  H     g    #',
    '###########H###',
    '#          H  #',
    '#          H  #',
    '# P    g   H  #',
    '###############'] },
  { name: 'Mind the Spikes', text: 'Jump over the spikes. Jump with Space, or the arrow button.', speed: 45, par: 40, map: [
    '###############',
    '#             #',
    '#             #',
    '# k  ^  g    D#',
    '##H############',
    '# H           #',
    '# H     g     #',
    '# H    ^^   g #',
    '###########H###',
    '#          H  #',
    '#    g     H  #',
    '#    ^     H  #',
    '##H############',
    '# H           #',
    '# H      g    #',
    '# H  P  ^^    #',
    '###############'] },
  { name: 'Green Water', text: 'Planks cross the old drain. Do not fall in.', speed: 50, par: 45, map: [
    '###############',
    '#             #',
    '#             #',
    '#D   g    ^  k#',
    '###########H###',
    '#          H  #',
    '#   g      H  #',
    '#       ^  H  #',
    '##H############',
    '# H           #',
    '# H      g    #',
    '# H   ^^     k#',
    '###########H###',
    '#          H  #',
    '#    g g   H  #',
    '#P  === == H  #',
    '###~~~~~~~#####'] },
  { name: 'Rat Run', text: 'Rats walk their rounds. Jump over them.', speed: 55, par: 45, map: [
    '###############',
    '#             #',
    '#             #',
    '#k  g   r    g#',
    '##H############',
    '# H           #',
    '# H   g       #',
    '# H      r   D#',
    '###########H###',
    '#          H  #',
    '#     g    H  #',
    '#    r     H k#',
    '##H############',
    '# H           #',
    '# H       g   #',
    '# H   P    r  #',
    '###############'] },
  { name: 'Springboard', text: 'A coiled spring throws you up to the next floor.', speed: 55, par: 45, map: [
    '###############',
    '#             #',
    '#             #',
    '#D  ^   g    k#',
    '######## ######',
    '#             #',
    '#   g         #',
    '#k     s  r   #',
    '##H############',
    '# H           #',
    '# H    g      #',
    '# H   ^^  ^  g#',
    '########### ###',
    '#             #',
    '#   g         #',
    '# P      r s  #',
    '###############'] },
  { name: 'Leaky Pipes', text: 'Wait for the drop to fall, then slip past.', speed: 55, par: 55, map: [
    '###############',
    '#    d   d    #',
    '#             #',
    '#k   g   g   D#',
    '###########H###',
    '#   d   d  H  #',
    '#          H  #',
    '#    g     H  #',
    '##H############',
    '# H   d   d   #',
    '# H           #',
    '# H  g  r   gk#',
    '###########H###',
    '#    d  d  H  #',
    '#          H  #',
    '#P   g   g H  #',
    '###############'] },
  { name: 'Bat Attic', text: 'Bats fly at jumping height. Look before you leap.', speed: 65, par: 60, map: [
    '###############',
    '#             #',
    '#     b       #',
    '#D   ^  g ^  k#',
    '##H############',
    '# H           #',
    '# H      b    #',
    '# H  g ^^   g #',
    '###########H###',
    '#          H  #',
    '#    b     H  #',
    '#k   ^  g  H  #',
    '##H############',
    '# H           #',
    '# H      b    #',
    '# H P g ^^  g #',
    '###############'] },
  { name: 'Broken Floor', text: 'Gaps, water and planks. Keep your footing.', speed: 65, par: 70, map: [
    '###############',
    '#             #',
    '#       g     #',
    '#k g ==  == gD#',
    '######  ###H###',
    '#          H  #',
    '#    g     H  #',
    '#   ^  r ^ H k#',
    '##H############',
    '# H           #',
    '# H   g   g   #',
    '# H  ^^  ^^  k#',
    '###########H###',
    '#          H  #',
    '#   g   g  H  #',
    '#P  ==  == H  #',
    '###~~~~~~~#####'] },
  { name: 'The Wine Store', text: 'Rats, bats and pipes all at once.', speed: 70, par: 75, map: [
    '###############',
    '#    d        #',
    '#       b     #',
    '#D  g  r  ^  k#',
    '##H############',
    '# H    d      #',
    '# H       b   #',
    '#kH  g ^  r  g#',
    '###########H###',
    '#      d   H  #',
    '#   b      H  #',
    '#g   r  ^  H k#',
    '##H############',
    '# H  d        #',
    '# H           #',
    '# H P  ^ r  g #',
    '###############'] },
  { name: 'Deepest Vault', text: 'The last cellar. The treasure is all around you.', speed: 75, par: 90, map: [
    '###############',
    '#      d      #',
    '#   b      g  #',
    '#k g ^  r ==gD#',
    '#########  #H##',
    '#     d     H #',
    '#  g     b  H #',
    '#k   ^^  r  Hg#',
    '##H############',
    '# H   d  d    #',
    '# H  g    g   #',
    '# H  ^^ r    k#',
    '###########H###',
    '#    b     H  #',
    '#  g    g  H  #',
    '#P  == ==  H k#',
    '###~~~~~~~#####'] },
];
const EXTRA = null;
const starRules = () => ['Take every key and reach the door', 'Collect all the gems', 'Never lose a life'];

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
   The cellar map
   --------------------------------------------------------- */
const TILE = 32;
const COLS = 15;
const ROWS = 17;
const PW = 18;                    // size of the explorer
const PH = 26;
const RUN = 150;
const JUMP = 400;
const GRAVITY = 1100;
const CLIMB = 100;
const DRIP_EVERY = 2.4;
let S = null;

const tileAt = (col, row) => (col < 0 || col >= COLS || row < 0 || row >= ROWS ? '#' : S.map[row][col]);
const solid = (col, row) => tileAt(col, row) === '#';
/** Planks, and the top rung of a ladder, hold you up only when you come from above. */
const ledge = (col, row) => tileAt(col, row) === '=' || (tileAt(col, row) === 'H' && tileAt(col, row - 1) !== 'H');

function setupLevel(level) {
  S = {
    level, time: 0, lives: 3, died: 0, score: 0, keys: 0, gems: 0, items: [], rats: [], bats: [], pipes: [],
    door: null, start: null, map: level.map.map((r) => [...r]), p: null, safe: 0, pointerKeys: null, note: 0,
  };
  S.map.forEach((line, row) => line.forEach((ch, col) => {
    const x = col * TILE;
    const y = row * TILE;
    if (ch === 'P') S.start = { x: x + (TILE - PW) / 2, y: y + TILE - PH };
    if (ch === 'D') S.door = { x, y };
    if (ch === 'k' || ch === 'g') S.items.push({ kind: ch, x: x + TILE / 2, y: y + TILE / 2 + 4, taken: false });
    if (ch === 'r' || ch === 'b') (ch === 'r' ? S.rats : S.bats).push(patrol(col, row, ch === 'r'));
    if (ch === 'd') {
      let end = row;
      while (end < ROWS - 1 && !solid(col, end + 1)) end++;
      S.pipes.push({ x: x + TILE / 2, y, bottom: (end + 1) * TILE, phase: (col % 4) * 0.55 });
    }
    if ('PDkgrbd'.includes(ch)) S.map[row][col] = ' ';
  }));
  S.allGems = S.items.filter((i) => i.kind === 'g').length;
  S.allKeys = S.items.filter((i) => i.kind === 'k').length;
  S.p = newExplorer();
}

const newExplorer = () => ({ x: S.start.x, y: S.start.y, vx: 0, vy: 0, ground: true, climbing: false, coyote: 0, jumpWas: false, sprung: false, face: 1, walk: 0 });

/** How far a rat or bat can walk from its starting tile, to the left and to the right. */
function patrol(col, row, needsFloor) {
  const free = (c) => !solid(c, row) && !'^sH'.includes(tileAt(c, row)) && (!needsFloor || solid(c, row + 1) || ledge(c, row + 1));
  let a = col;
  let b = col;
  while (free(a - 1)) a--;
  while (free(b + 1)) b++;
  return { min: a * TILE + 2, max: (b + 1) * TILE - 24, from: col * TILE + 5, y: row * TILE };
}

/** Where a patrol is at a certain moment: it goes to and fro, so the time alone tells. */
function patrolX(m, time) {
  const span = Math.max(1, m.max - m.min);
  const d = ((m.from - m.min + time * S.level.speed) % (2 * span) + 2 * span) % (2 * span);
  return { x: m.min + (d > span ? 2 * span - d : d), dir: d > span ? -1 : 1 };
}

/** A drop grows on the pipe for a moment, then falls. Returns its height, or null. */
function dropY(pipe, time) {
  const t = (time + pipe.phase) % DRIP_EVERY - 0.7;
  if (t < 0) return null;
  const y = pipe.y + 8 + 450 * t * t;
  return y < pipe.bottom ? y : null;
}

/* ---------------------------------------------------------
   Moving the explorer and the hazards
   --------------------------------------------------------- */
function touching(p, kind) {
  for (let row = Math.floor(p.y / TILE); row <= Math.floor((p.y + PH - 1) / TILE); row++) {
    for (let col = Math.floor(p.x / TILE); col <= Math.floor((p.x + PW - 1) / TILE); col++) {
      if (tileAt(col, row) === kind) return { col, row };
    }
  }
  return null;
}

/** Moves the explorer by one time step. input: { left, right, up, down, jump } */
function movePlayer(p, input, dt) {
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir) { p.face = dir; p.walk += dt; }
  p.vx = dir * RUN;

  // Ladders: up or down takes hold, walking off the side lets go
  const midCol = Math.floor((p.x + PW / 2) / TILE);
  const onLadder = tileAt(midCol, Math.floor((p.y + PH - 1) / TILE)) === 'H' || tileAt(midCol, Math.floor((p.y + PH / 2) / TILE)) === 'H';
  const ladderBelow = tileAt(midCol, Math.floor((p.y + PH + 1) / TILE)) === 'H';
  const climbDir = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if ((input.up && onLadder) || (input.down && ladderBelow)) p.climbing = true;
  if (!onLadder && !ladderBelow) p.climbing = false;

  const jump = input.jump && !p.jumpWas && (p.ground || p.coyote > 0 || p.climbing);
  p.jumpWas = !!input.jump;
  if (p.climbing) {
    p.vy = climbDir * CLIMB;
    p.sprung = false;
    if (climbDir && !dir) p.x += clamp(midCol * TILE + (TILE - PW) / 2 - p.x, -90 * dt, 90 * dt);
  } else {
    p.vy = Math.min(520, p.vy + GRAVITY * dt);
  }
  if (jump) { p.vy = -JUMP; p.climbing = false; p.ground = false; p.coyote = 0; p.jumped = true; }
  if (!input.jump && !p.sprung && !p.climbing && p.vy < -150) p.vy = -150;     // a short press is a small hop

  // Sideways, then up and down, each time pushed back out of bricks
  p.x += p.vx * dt;
  const top = Math.floor(p.y / TILE);
  const bottom = Math.floor((p.y + PH - 0.01) / TILE);
  for (let row = top; row <= bottom; row++) {
    if (p.vx > 0 && solid(Math.floor((p.x + PW) / TILE), row)) p.x = Math.floor((p.x + PW) / TILE) * TILE - PW;
    if (p.vx < 0 && solid(Math.floor(p.x / TILE), row)) p.x = (Math.floor(p.x / TILE) + 1) * TILE;
  }
  const oldFeet = p.y + PH;
  p.y += p.vy * dt;
  p.ground = false;
  const left = Math.floor(p.x / TILE);
  const right = Math.floor((p.x + PW - 0.01) / TILE);
  for (let col = left; col <= right; col++) {
    if (p.vy < 0 && solid(col, Math.floor(p.y / TILE))) { p.y = (Math.floor(p.y / TILE) + 1) * TILE; p.vy = 0; }
    const row = Math.floor((p.y + PH) / TILE);
    const lands = solid(col, row) || (ledge(col, row) && !p.climbing && oldFeet <= row * TILE + 0.5);
    if (p.vy >= 0 && lands) { p.y = row * TILE - PH; p.vy = 0; p.ground = true; p.sprung = false; }
  }
  p.coyote = p.ground ? 0.08 : Math.max(0, p.coyote - dt);

  const spring = touching(p, 's');
  if (spring && p.vy >= 0 && p.y + PH > spring.row * TILE + TILE - 12) { p.vy = -640; p.sprung = true; p.ground = false; p.climbing = false; p.bounced = true; }
}

const overlap = (p, x, y, w, h) => p.x < x + w && p.x + PW > x && p.y < y + h && p.y + PH > y;

/** True if the explorer touches something harmful at this moment. */
function hurt(p, time) {
  for (let col = Math.floor(p.x / TILE); col <= Math.floor((p.x + PW - 0.01) / TILE); col++) {
    const row = Math.floor((p.y + PH - 0.01) / TILE);
    if (tileAt(col, row) === '^' && overlap(p, col * TILE + 4, row * TILE + TILE - 12, TILE - 8, 12)) return 'spikes';
    if (tileAt(col, row) === '~' && p.y + PH > row * TILE + 10) return 'water';
  }
  if (S.rats.some((m) => overlap(p, patrolX(m, time).x + 2, m.y + TILE - 13, 18, 13))) return 'rat';
  if (S.bats.some((m) => overlap(p, patrolX(m, time).x + 3, batY(m, time) - 6, 16, 12))) return 'bat';
  if (S.pipes.some((d) => { const y = dropY(d, time); return y !== null && overlap(p, d.x - 4, y - 5, 8, 10); })) return 'drip';
  return null;
}

const batY = (m, time) => m.y + TILE / 2 + Math.sin(time * 5 + m.from) * 6;

function updateGame(dt) {
  S.time += dt;
  S.note = Math.max(0, S.note - dt);
  const tap = S.pointerKeys || {};
  const p = S.p;
  movePlayer(p, {
    left: keys.left || tap.left, right: keys.right || tap.right, up: keys.up || tap.up, down: keys.down || tap.down,
    jump: keys.fire || tap.jump,
  }, dt);
  if (p.jumped) { p.jumped = false; sound.tone(260, 0.12, 'square', 0.07, 520); }
  if (p.bounced) { p.bounced = false; sound.tone(180, 0.3, 'sine', 0.2, 900); }

  for (const it of S.items) {
    if (it.taken || !overlap(p, it.x - 9, it.y - 9, 18, 18)) continue;
    it.taken = true;
    if (it.kind === 'k') { S.keys++; sound.tone(660, 0.12, 'triangle', 0.2); sound.tone(990, 0.18, 'triangle', 0.2, 0, 0.1); }
    else { S.gems++; S.score += 100; sound.tone(1200, 0.12, 'sine', 0.2, 1800); }
    burst(it.x, it.y, it.kind === 'k' ? '#ffd166' : '#5ee0c0', 10, 110, 4);
    floatText(it.kind === 'k' ? 'Key!' : '+100', it.x, it.y - 12, '#fff1c9');
  }

  if (hurt(p, S.time)) { loseLife(); return; }

  if (overlap(p, S.door.x + 8, S.door.y, TILE - 16, TILE)) {
    if (S.keys >= S.allKeys) {
      S.score += S.lives * 250 + Math.max(0, Math.round(S.level.par - S.time)) * 10;
      endLevel({ stars: starsFor(S.gems === S.allGems, S.died), score: S.score, title: 'Out you go!', reason: `${S.gems} of ${S.allGems} gems, ${formatTime(S.time)}` });
    } else if (S.note <= 0) {
      S.note = 2;
      floatText(`Locked: ${S.allKeys - S.keys} key${S.allKeys - S.keys > 1 ? 's' : ''} to go`, clamp(S.door.x + TILE / 2, 110, W - 110), S.door.y - 4, '#ffb547');
      sound.tone(150, 0.18, 'square', 0.1);
    }
  }
}

const starsFor = (allGems, died) => 1 + (allGems ? 1 : 0) + (died === 0 ? 1 : 0);

/** Back to the start. Keys and gems already taken stay with you. */
function loseLife() {
  S.lives--;
  S.died++;
  burst(S.p.x + PW / 2, S.p.y + PH / 2, '#ff7b54', 18, 170, 4);
  sound.noise(0.25, 0.25, 900);
  sound.tone(300, 0.35, 'triangle', 0.2, 90);
  S.pointerKeys = null;
  if (S.lives <= 0) endLevel({ stars: 0, score: S.score, title: 'The lantern went out', reason: `${S.keys} of ${S.allKeys} keys found` });
  else S.p = newExplorer();
}

/* ---------- Controls ---------- */
const onKey = () => false;
const onPress = () => {};

/** Holding the screen: left or right third walks, the middle jumps, the top and bottom climb. */
function onPointer(type, x, y) {
  if (type === 'up') { S.pointerKeys = null; return; }
  if (type === 'move' && !S.pointerKeys) return;
  S.pointerKeys = { left: x < W / 3, right: x > (W * 2) / 3, jump: x >= W / 3 && x <= (W * 2) / 3 && y >= H * 0.25 && y <= H * 0.75 };
  if (x >= W / 3 && x <= (W * 2) / 3) { S.pointerKeys.up = y < H * 0.25; S.pointerKeys.down = y > H * 0.75; }
}

const hudValues = () => [['Keys', `${S.keys}/${S.allKeys}`], ['Gems', `${S.gems}/${S.allGems}`], ['Lives', S.lives], ['Time', formatTime(S.time)]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawTile(c, ch, col, row, time) {
  const x = col * TILE;
  const y = row * TILE;
  if (ch === '#') {
    c.fillStyle = '#7a4a34'; c.fillRect(x, y, TILE, TILE);
    c.fillStyle = '#8e5a3e'; c.fillRect(x + 1, y + 1, TILE - 2, 4);
    c.strokeStyle = '#4a2b1f'; c.lineWidth = 2;
    const off = row % 2 ? 8 : 24;
    c.beginPath(); c.moveTo(x, y + 16); c.lineTo(x + TILE, y + 16); c.moveTo(x + off, y); c.lineTo(x + off, y + 16); c.moveTo(x + 32 - off, y + 16); c.lineTo(x + 32 - off, y + TILE); c.moveTo(x, y + TILE - 1); c.lineTo(x + TILE, y + TILE - 1); c.stroke();
    if (row > 0 && !solid(col, row - 1)) { c.fillStyle = '#5f7f3a'; for (let i = (col * 7) % 9; i < TILE; i += 11) c.fillRect(x + i, y, 6, 3); }
  }
  if (ch === 'H') {
    c.fillStyle = '#c99a5b';
    c.fillRect(x + 6, y, 4, TILE); c.fillRect(x + 22, y, 4, TILE);
    for (let i = 4; i < TILE; i += 9) c.fillRect(x + 8, y + i, 16, 3);
  }
  if (ch === '=') {
    c.fillStyle = '#b07c45'; c.fillRect(x, y, TILE, 9);
    c.fillStyle = '#6e4a27'; c.fillRect(x, y + 7, TILE, 2); c.fillRect(x + 4, y + 2, 2, 2); c.fillRect(x + 26, y + 2, 2, 2);
  }
  if (ch === '^') {
    c.fillStyle = '#cfd3da';
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x + 3 + i * 9, y + TILE); c.lineTo(x + 7 + i * 9, y + TILE - 13); c.lineTo(x + 11 + i * 9, y + TILE); c.fill(); }
  }
  if (ch === '~') {
    c.fillStyle = '#3f7a3d'; c.fillRect(x, y + 10, TILE, TILE - 10);
    c.fillStyle = '#9be36a';
    for (let i = 0; i < TILE; i += 4) c.fillRect(x + i, y + 10 + (reduceMotion ? 0 : Math.sin(time * 3 + (x + i) / 9) * 2), 4, 3);
  }
  if (ch === 's') {
    c.strokeStyle = '#d7dbe0'; c.lineWidth = 3;
    c.beginPath(); for (let i = 0; i <= 4; i++) c.lineTo(x + (i % 2 ? 24 : 8), y + TILE - i * 3); c.stroke();
    c.fillStyle = '#e0533c'; c.fillRect(x + 5, y + TILE - 17, 22, 5);
  }
}

function drawGame(c, time) {
  c.fillStyle = '#1d1612'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#251c17';
  for (let row = 0; row < ROWS; row++) for (let col = (row % 2); col < COLS; col += 2) c.fillRect(col * TILE + 1, row * TILE + 9, TILE - 2, 14);

  // the door, open once every key is found
  const d = S.door;
  const open = S.keys >= S.allKeys;
  c.fillStyle = '#a9713e'; c.beginPath(); c.moveTo(d.x + 2, d.y + TILE); c.lineTo(d.x + 2, d.y - 6); c.quadraticCurveTo(d.x + 16, d.y - 22, d.x + 30, d.y - 6); c.lineTo(d.x + 30, d.y + TILE); c.fill();
  c.fillStyle = open ? '#fff0b0' : '#5a3a20'; c.fillRect(d.x + 7, d.y - 4, 18, TILE + 4);
  if (!open) { c.fillStyle = '#ffc857'; circle(c, d.x + 16, d.y + 14, 4); c.fill(); c.fillRect(d.x + 15, d.y + 14, 3, 9); }

  S.map.forEach((line, row) => line.forEach((ch, col) => { if (ch !== ' ') drawTile(c, ch, col, row, time); }));

  for (const pipe of S.pipes) {
    c.fillStyle = '#6f7f86'; c.fillRect(pipe.x - 7, pipe.y, 14, 8);
    const y = dropY(pipe, S.time);
    c.fillStyle = '#8fe0ff';
    if (y === null) { if ((S.time + pipe.phase) % DRIP_EVERY < 0.7) { circle(c, pipe.x, pipe.y + 10, 3); c.fill(); } }
    else { circle(c, pipe.x, y + 1, 4.5); c.fill(); c.beginPath(); c.moveTo(pipe.x - 4, y); c.lineTo(pipe.x, y - 9); c.lineTo(pipe.x + 4, y); c.fill(); }
  }

  for (const it of S.items) {
    if (it.taken) continue;
    const y = it.y + (reduceMotion ? 0 : Math.sin(time * 3 + it.x) * 2);
    if (it.kind === 'k') {
      c.strokeStyle = '#ffd166'; c.lineWidth = 4;
      circle(c, it.x - 5, y, 5); c.stroke();
      c.beginPath(); c.moveTo(it.x, y); c.lineTo(it.x + 11, y); c.moveTo(it.x + 6, y); c.lineTo(it.x + 6, y + 6); c.moveTo(it.x + 10, y); c.lineTo(it.x + 10, y + 5); c.stroke();
    } else {
      c.fillStyle = '#37c9a8'; c.beginPath(); c.moveTo(it.x - 9, y - 3); c.lineTo(it.x - 4, y - 9); c.lineTo(it.x + 4, y - 9); c.lineTo(it.x + 9, y - 3); c.lineTo(it.x, y + 9); c.fill();
      c.fillStyle = '#c5fff0'; c.beginPath(); c.moveTo(it.x - 4, y - 9); c.lineTo(it.x, y - 3); c.lineTo(it.x - 9, y - 3); c.fill();
    }
  }

  for (const m of S.rats) {
    const { x, dir } = patrolX(m, S.time);
    const y = m.y + TILE - 7;
    c.fillStyle = '#9a8f8a'; c.beginPath(); c.ellipse(x + 11, y, 11, 7, 0, 0, Math.PI * 2); c.fill();
    circle(c, x + 11 + dir * 11, y - 2, 5); c.fill();
    c.fillStyle = '#e59a9a'; circle(c, x + 11 + dir * 9, y - 7, 3); c.fill();
    c.fillStyle = '#ff3b30'; circle(c, x + 11 + dir * 13, y - 3, 1.5); c.fill();
    c.strokeStyle = '#e59a9a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 11 - dir * 10, y + 2); c.quadraticCurveTo(x + 11 - dir * 18, y + 6, x + 11 - dir * 20, y - 3); c.stroke();
  }
  for (const m of S.bats) {
    const { x } = patrolX(m, S.time);
    const y = batY(m, S.time);
    const flap = reduceMotion ? 3 : Math.sin(S.time * 18) * 7;
    c.fillStyle = '#8d6bb0';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + 11, y - 3); c.lineTo(x + 11 + s * 16, y - flap); c.lineTo(x + 11 + s * 8, y + 4); c.fill(); }
    circle(c, x + 11, y, 6); c.fill();
    c.fillStyle = '#ffef7a'; c.fillRect(x + 8, y - 2, 2, 2); c.fillRect(x + 12, y - 2, 2, 2);
  }
  drawExplorer(c, time);

  // lantern light: the far corners are darker
  const p = S.p;
  const glow = c.createRadialGradient(p.x + PW / 2, p.y + PH / 2, 60, p.x + PW / 2, p.y + PH / 2, 420);
  glow.addColorStop(0, 'rgba(255,170,60,.08)'); glow.addColorStop(0.25, 'rgba(0,0,0,0)'); glow.addColorStop(1, 'rgba(0,0,0,.42)');
  c.fillStyle = glow; c.fillRect(0, 0, W, H);
}

function drawExplorer(c) {
  const p = S.p;
  const x = p.x + PW / 2;
  const y = p.y;
  const step = p.ground || p.climbing ? Math.sin(p.walk * 18) * 3 : 3;
  c.fillStyle = '#3d5a80'; c.fillRect(x - 7 + step, y + 19, 5, 7); c.fillRect(x + 2 - step, y + 19, 5, 7);
  c.fillStyle = '#e07a3f'; roundRect(c, x - 8, y + 10, 16, 12, 4); c.fill();
  c.fillStyle = '#f2c29b'; circle(c, x, y + 7, 6.5); c.fill();
  c.fillStyle = '#4f7d4a'; c.fillRect(x - 8, y - 1, 16, 5); c.fillRect(x - 5, y - 4, 10, 4);
  c.fillStyle = '#2b1d14'; c.fillRect(x + p.face * 3 - 1, y + 6, 2, 3);
  // the lantern in its hand
  c.fillStyle = '#ffe08a'; c.fillRect(x + p.face * 10 - 3, y + 14, 6, 7);
  c.fillStyle = '#6b5a3a'; c.fillRect(x + p.face * 10 - 4, y + 12, 8, 2); c.fillRect(x + p.face * 10 - 4, y + 21, 8, 2);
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
