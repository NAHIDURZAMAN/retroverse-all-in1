/* =========================================================
   148 · BRIGADE HEROES: game.js
   Aim the fire hose, put out the blaze and send the ladder
   for the people and pets at the windows.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → building the block
             → water, fire and rescue → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'brigade-heroes', font: '"Trebuchet MS", "Fira Sans", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels. Each map row is one floor, each letter one window:
     . empty · F on fire · p person · c cat · d dog · r rabbit · b bird
   spread: how fast fire jumps to the next window · tank: seconds of spraying
   fill: seconds to fill the tank again · wind: how far gusts push the water
   dmg: damage limit for a star (%) · par: seconds for a star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Toast Trouble', text: 'Hold to spray. When a window with someone in it is not burning, tap them to send the ladder.', spread: 0.02, tank: 9, fill: 3.5, wind: 0, dmg: 12, par: 25, map: ['F...', '.F.p', '....', '..F.'] },
  { name: 'Curious Cat', text: 'Fire spreads to windows next to it. Put it out early.', spread: 0.035, tank: 8.5, fill: 3.5, wind: 0, dmg: 12, par: 30, map: ['.F..', '.c..', '..F.', 'p...'] },
  { name: 'Two Floors Up', text: 'The ladder helps one at a time, and high windows take longer.', spread: 0.04, tank: 8, fill: 4, wind: 0, dmg: 15, par: 35, map: ['pF.Fd', '.....', '..F..', '.....'] },
  { name: 'Pet Shop', text: 'Lots of furry friends. Watch whose air is running low.', spread: 0.04, tank: 8, fill: 4, wind: 0, dmg: 15, par: 40, map: ['.F...', 'cFb.r', '.....', 'd.F..'] },
  { name: 'Windy Corner', text: 'Gusts push the water. Watch where it lands and aim against the wind.', spread: 0.045, tank: 8, fill: 4, wind: 34, dmg: 18, par: 35, map: ['F...F', '.p.c.', '..F..', '.....', '.d...'] },
  { name: 'Bakery Blaze', text: 'The ovens started it. Fire is climbing from below.', spread: 0.05, tank: 8, fill: 4, wind: 0, dmg: 20, par: 45, map: ['p...c', '.....', '.d.p.', 'F...F', '.F.F.'] },
  { name: 'Narrow Tower', text: 'Six floors, three windows each. The top is a long climb.', spread: 0.05, tank: 8, fill: 4, wind: 18, dmg: 18, par: 45, map: ['p.c', '.F.', '...', 'F.d', '...', '.F.'] },
  { name: 'Toy Factory', text: 'Fires on both sides. Do not leave one side waiting.', spread: 0.055, tank: 8, fill: 4, wind: 22, dmg: 35, par: 55, map: ['Fp..cF', '......', 'F....F', 'd.FF.r', '......'] },
  { name: 'Storm Night', text: 'Strong gusts and fast fire. Save water for where it matters.', spread: 0.06, tank: 8, fill: 3.8, wind: 46, dmg: 28, par: 50, map: ['F.p.F', '.....', 'c.F.d', '.....', '.FpF.'] },
  { name: 'Grand Hotel', text: 'The whole brigade is counting on you. Everyone out!', spread: 0.06, tank: 9, fill: 3.5, wind: 30, dmg: 40, par: 65, map: ['pF..Fc', '......', 'd.FF.b', '......', 'F.p..F', '..r...'] },
];
const EXTRA = null;
const starRules = (level) => ['Save everyone and put out every fire', `Keep damage at ${level.dmg}% or less`, `Finish in ${formatTime(level.par)} or faster`];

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
   Building the block of flats
   --------------------------------------------------------- */
const STREET = 610;
const NOZZLE = { x: 372, y: 612 };
const LADDER_BASE = { x: 112, y: 600 };
const LADDER_SPEED = 240;           // game units per second
const KINDS = { p: 'Person', c: 'Cat', d: 'Dog', r: 'Rabbit', b: 'Bird' };
let S = null;

function setupLevel(level) {
  const rows = level.map.length;
  const cols = level.map[0].length;
  const cw = Math.min(84, 420 / cols);
  const ch = Math.min(92, 450 / rows);
  const left = (W - cw * cols) / 2;
  const top = 540 - ch * rows;
  S = {
    level, rows, cols, cw, ch, left, top, win: [], time: 0, damage: 0, score: 0,
    water: 1, dry: false, aim: { x: W / 2, y: 300 }, hit: null, spraying: false, ladder: null,
    total: 0, saved: 0, lostName: '', hiss: 0,
  };
  level.map.forEach((line, row) => [...line].forEach((type, col) => {
    const w = { row, col, x: left + col * cw, y: top + row * ch, fire: type === 'F' ? 0.75 : 0, heat: 0, wet: 0, who: null };
    if (KINDS[type]) { w.who = { kind: type, air: 1 }; S.total++; }
    S.win.push(w);
  }));
}

const centre = (w) => ({ x: w.x + S.cw / 2, y: w.y + S.ch / 2 });
const neighbours = (w) => S.win.filter((n) => Math.abs(n.row - w.row) + Math.abs(n.col - w.col) === 1);
const windowAt = (x, y) => S.win.find((w) => x >= w.x && x < w.x + S.cw && y >= w.y && y < w.y + S.ch);
const fireCount = () => S.win.filter((w) => w.fire > 0).length;
const gust = (time) => S.level.wind * Math.sin(time * 0.8);

/* ---------------------------------------------------------
   Water, fire and rescue
   --------------------------------------------------------- */
function updateGame(dt) {
  S.time += dt;
  const dir = { x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0), y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0) };
  if (dir.x || dir.y) aimAt(S.aim.x + dir.x * 260 * dt, S.aim.y + dir.y * 260 * dt);
  spray(dt);
  burn(dt);
  moveLadder(dt);
  if (game.state === 'playing') checkEnd();
}

function aimAt(x, y) {
  S.aim.x = clamp(x, 10, W - 10);
  S.aim.y = clamp(y, 20, STREET - 30);
}

function spray(dt) {
  if (S.dry && S.water >= 0.2) S.dry = false;
  S.spraying = keys.fire && !S.dry;
  if (!S.spraying) {
    S.hit = null;
    S.water = Math.min(1, S.water + dt / S.level.fill);
    return;
  }
  S.water -= dt / S.level.tank;
  if (S.water <= 0) { S.water = 0; S.dry = true; }
  S.hit = { x: S.aim.x + gust(S.time), y: S.aim.y };
  S.hiss -= dt;
  if (S.hiss <= 0) { S.hiss = 0.12; sound.noise(0.16, 0.08, 2400); }
  if (Math.random() < 0.5) burst(S.hit.x, S.hit.y, '#9fd8ff', 2, 90, 3);
  for (const w of S.win) {
    // Full power in the window that is hit, half power on the edge of the next one
    const c = centre(w);
    const dx = Math.abs(S.hit.x - c.x) - S.cw / 2;
    const dy = Math.abs(S.hit.y - c.y) - S.ch / 2;
    const gap = Math.max(dx, dy);
    if (gap > 12) continue;
    w.heat = 0;
    w.wet = Math.max(w.wet, gap <= 0 ? 5 : 2);
    if (w.fire <= 0) continue;
    w.fire -= (gap <= 0 ? 0.48 : 0.18) * dt;
    if (w.fire <= 0) {
      w.fire = 0;
      S.score += 50;
      floatText('Out!', c.x, c.y, '#9fd8ff');
      burst(c.x, c.y, '#d9e4f0', 12, 80, 6);
      sound.tone(660, 0.12, 'sine', 0.18, 990);
    }
  }
}

function burn(dt) {
  for (const w of S.win) {
    w.wet = Math.max(0, w.wet - dt);
    if (w.fire > 0) {
      w.fire = Math.min(1, w.fire + 0.045 * dt);
      S.damage = Math.min(100, S.damage + w.fire * 0.27 * dt);
    }
  }
  for (const w of S.win) {
    if (w.fire > 0 || w.wet > 0) continue;
    let near = 0;
    for (const n of neighbours(w)) if (n.fire > 0.45) near += n.fire;
    if (!near) { w.heat = Math.max(0, w.heat - 0.05 * dt); continue; }
    w.heat += S.level.spread * near * rand(0.5, 1.5) * dt * 1.7;
    if (w.heat >= 1) {
      w.heat = 0;
      w.fire = 0.2;
      sound.noise(0.35, 0.2, 500);
    }
  }
  for (const w of S.win) {
    if (!w.who) continue;
    let harm = 0.0022 + w.fire * 0.075;
    for (const n of neighbours(w)) harm += n.fire * 0.008;
    w.who.air = Math.max(0, w.who.air - harm * dt);
    if (w.who.air <= 0) S.lostName = KINDS[w.who.kind].toLowerCase();
  }
}

/** Sends the ladder to a window. Returns true if it set off. */
function sendLadder(w) {
  if (!w || !w.who) return false;
  const c = centre(w);
  if (S.ladder) { floatText('Ladder is busy', c.x, c.y - 30, '#ffd166'); return false; }
  if (w.fire > 0) { floatText('Put this fire out first!', clamp(c.x, 100, W - 100), c.y - 30, '#ffb4a2'); return false; }
  S.ladder = { target: w, len: 0, back: false, who: null, max: Math.hypot(c.x - LADDER_BASE.x, c.y - LADDER_BASE.y) };
  sound.tone(440, 0.15, 'square', 0.08, 660);
  return true;
}

function moveLadder(dt) {
  const l = S.ladder;
  if (!l) return;
  if (!l.back) {
    l.len += LADDER_SPEED * dt;
    if (l.target.fire > 0) { l.back = true; floatText('Too hot!', centre(l.target).x, centre(l.target).y, '#ffb4a2'); }
    else if (l.len >= l.max) {
      l.len = l.max;
      l.back = true;
      l.who = l.target.who;
      l.target.who = null;
      sound.tone(700, 0.12, 'triangle', 0.2, 900);
    }
    return;
  }
  l.len -= LADDER_SPEED * dt;
  if (l.len > 0) return;
  if (l.who) {
    S.saved++;
    S.score += 200 + Math.round(l.who.air * 100);
    floatText(KINDS[l.who.kind] + ' safe!', LADDER_BASE.x, LADDER_BASE.y - 40, '#b7f7c1');
    [660, 880].forEach((f, i) => sound.tone(f, 0.18, 'triangle', 0.2, 0, i * 0.09));
  }
  S.ladder = null;
}

const starsFor = (damage, time, level) => 1 + (damage <= level.dmg ? 1 : 0) + (time <= level.par ? 1 : 0);

function checkEnd() {
  if (S.lostName) {
    endLevel({ stars: 0, score: S.score, title: 'Too smoky!', reason: `The ${S.lostName} ran out of air. The next crew took over.` });
  } else if (S.damage >= 100) {
    endLevel({ stars: 0, score: S.score, title: 'Burnt out', reason: 'The building took too much damage.' });
  } else if (S.saved === S.total && !fireCount()) {
    S.score += Math.round(100 - S.damage) * 5;
    endLevel({ stars: starsFor(S.damage, S.time, S.level), score: S.score, title: 'Heroes!', reason: `Everyone is safe after ${formatTime(S.time)}, damage ${Math.ceil(S.damage)}%` });
  }
}

/* ---------- Controls ---------- */
/** E or Enter sends the ladder to the window under the crosshair. */
function onKey(key) {
  if (key !== 'e' && key !== 'Enter') return false;
  const w = windowAt(S.aim.x, S.aim.y);
  if (w && w.who) sendLadder(w);
  return true;
}
function onPress() {}
function onPointer(type, x, y) {
  if (type === 'up') { keys.fire = false; return; }
  aimAt(x, y);
  if (type !== 'down') return;
  const w = windowAt(x, y);
  // A tap on someone at a safe window calls the ladder; anything else opens the hose
  if (w && w.who && w.fire <= 0 && sendLadder(w)) return;
  keys.fire = true;
}

const hudValues = () => [['Fires', fireCount()], ['Saved', `${S.saved}/${S.total}`], ['Damage', Math.ceil(S.damage) + '%'], ['Time', formatTime(S.time)]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawFlame(c, x, y, w, h, time, seed) {
  const flick = reduceMotion ? 0 : Math.sin(time * 9 + seed) * 0.12;
  const layers = [['#e8432a', 1], ['#ff9f1c', 0.7], ['#ffe066', 0.42]];
  for (const [color, s] of layers) {
    const hw = w / 2 * s;
    const hh = h * s * (1 + flick * (s < 1 ? -1 : 1));
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x - hw, y);
    c.quadraticCurveTo(x - hw, y - hh * 0.55, x - hw * 0.35, y - hh * 0.6);
    c.quadraticCurveTo(x - hw * 0.2, y - hh * 0.85, x + hw * flick * 2, y - hh);
    c.quadraticCurveTo(x + hw * 0.2, y - hh * 0.6, x + hw * 0.5, y - hh * 0.72);
    c.quadraticCurveTo(x + hw, y - hh * 0.4, x + hw, y);
    c.fill();
  }
}

/** People and pets, drawn around (x, y) = the bottom of their window. */
function drawWho(c, kind, x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const body = { p: '#3a86ff', c: '#f4a259', d: '#a47148', r: '#e9e4f0', b: '#2ec4b6' }[kind];
  const head = kind === 'p' ? '#f2c29b' : body;
  c.fillStyle = body;
  roundRect(c, -11, -18, 22, 18, 8); c.fill();
  c.fillStyle = head;
  circle(c, 0, -26, 10); c.fill();
  if (kind === 'c') for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 9, -30); c.lineTo(d * 8, -42); c.lineTo(d * 2, -34); c.fill(); }
  if (kind === 'd') { c.fillStyle = '#6f4518'; for (const d of [-1, 1]) { roundRect(c, d * 10 - 4, -34, 8, 16, 4); c.fill(); } }
  if (kind === 'r') for (const d of [-1, 1]) { roundRect(c, d * 5 - 3, -49, 6, 18, 3); c.fill(); }
  if (kind === 'b') { c.fillStyle = '#ffbf00'; c.beginPath(); c.moveTo(-4, -25); c.lineTo(4, -25); c.lineTo(0, -18); c.fill(); c.fillStyle = '#ff595e'; circle(c, 0, -37, 4); c.fill(); }
  if (kind === 'p') { c.fillStyle = '#5b3a29'; c.beginPath(); c.arc(0, -28, 11, Math.PI, 0); c.fill(); c.strokeStyle = '#f2c29b'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(9, -12); c.lineTo(17, -26); c.stroke(); }
  c.fillStyle = '#1b1b2f';
  for (const d of [-4, 4]) { circle(c, d, -27, 1.7); c.fill(); }
  c.restore();
}

function drawWindow(c, w, time) {
  const gx = w.x + S.cw * 0.12;
  const gy = w.y + S.ch * 0.14;
  const gw = S.cw * 0.76;
  const gh = S.ch * 0.72;
  c.fillStyle = w.fire > 0 ? '#4a1e14' : w.wet > 0 ? '#2b5876' : '#24344d';
  roundRect(c, gx, gy, gw, gh, 6); c.fill();
  c.strokeStyle = '#f1dec9'; c.lineWidth = 3; c.stroke();
  if (w.fire <= 0 && w.heat > 0.35) {
    // Smoke glow warns that fire is about to jump here
    c.fillStyle = `rgba(255,140,60,${w.heat * 0.45})`;
    roundRect(c, gx + 2, gy + 2, gw - 4, gh - 4, 5); c.fill();
  }
  if (w.who) drawWho(c, w.who.kind, gx + gw / 2, gy + gh - 2, Math.min(1.1, gh / 56));
  if (w.fire > 0) drawFlame(c, gx + gw / 2, gy + gh, gw * (0.5 + w.fire * 0.55), gh * (0.35 + w.fire * 0.85), time, w.col * 2 + w.row * 5);
  c.fillStyle = '#f1dec9';
  c.fillRect(gx - 4, gy + gh, gw + 8, 5);
  if (w.who) {
    c.fillStyle = '#111a2e'; c.fillRect(gx + 4, gy + gh + 6, gw - 8, 6);
    c.fillStyle = w.who.air > 0.5 ? '#80ed99' : w.who.air > 0.25 ? '#ffd166' : '#ff5c5c';
    c.fillRect(gx + 5, gy + gh + 7, (gw - 10) * w.who.air, 4);
    if (w.who.air <= 0.35) { c.fillStyle = '#fff'; c.font = 'bold 18px ' + INFO.font; c.textAlign = 'center'; c.fillText('!', gx + gw - 8, gy + 18); }
  }
}

function drawGame(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, STREET);
  sky.addColorStop(0, '#0b1533'); sky.addColorStop(1, '#3b3b6d');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff';
  for (let i = 0; i < 34; i++) c.fillRect((i * 137) % W, (i * 71) % 150, 2, 2);
  c.fillStyle = '#1d2547';
  for (let i = 0; i < 8; i++) c.fillRect(i * 64 - 8, 420 - ((i * 53) % 110), 56, 300);

  const bw = S.cw * S.cols;
  c.fillStyle = '#9c4a3c';
  c.fillRect(S.left - 10, S.top - 10, bw + 20, STREET - S.top + 10);
  c.fillStyle = '#6d2f2b';
  c.fillRect(S.left - 18, S.top - 24, bw + 36, 15);
  c.fillStyle = 'rgba(0,0,0,.12)';
  for (let y = S.top; y < STREET; y += 13) c.fillRect(S.left - 10, y, bw + 20, 2);
  c.fillStyle = '#3d2233';
  roundRect(c, W / 2 - 24, 548, 48, STREET - 548, 8); c.fill();
  S.win.forEach((w) => drawWindow(c, w, time));

  c.fillStyle = '#2b2d42'; c.fillRect(0, STREET, W, H - STREET);
  c.fillStyle = '#8d99ae'; c.fillRect(0, STREET, W, 6);

  // Fire engine
  c.fillStyle = '#e63946'; roundRect(c, 30, 598, 170, 44, 8); c.fill();
  roundRect(c, 168, 580, 46, 62, 8); c.fill();
  c.fillStyle = '#a8dadc'; roundRect(c, 180, 588, 28, 20, 4); c.fill();
  c.fillStyle = '#f1faee'; c.fillRect(34, 620, 130, 5);
  c.fillStyle = reduceMotion || Math.floor(time * 3) % 2 ? '#4cc9f0' : '#ffd166';
  roundRect(c, 180, 572, 22, 9, 4); c.fill();
  for (const x of [62, 182]) { c.fillStyle = '#111'; circle(c, x, 644, 15); c.fill(); c.fillStyle = '#adb5bd'; circle(c, x, 644, 6); c.fill(); }

  if (S.ladder) drawLadder(c, S.ladder);

  // Water jet: an arc from the nozzle to where it lands
  if (S.hit) {
    const mx = (NOZZLE.x + S.hit.x) / 2;
    const my = Math.min(NOZZLE.y, S.hit.y) - 70;
    c.lineCap = 'round';
    for (const [color, width] of [['rgba(120,200,255,.55)', 13], ['#d7f1ff', 5]]) {
      c.strokeStyle = color; c.lineWidth = width;
      c.setLineDash(width === 5 && !reduceMotion ? [16, 9] : []);
      c.lineDashOffset = -time * 160;
      c.beginPath(); c.moveTo(NOZZLE.x, NOZZLE.y); c.quadraticCurveTo(mx, my, S.hit.x, S.hit.y); c.stroke();
    }
    c.setLineDash([]);
  }

  // Firefighter at the nozzle
  c.fillStyle = '#343a40'; c.fillRect(384, 640, 8, 20); c.fillRect(398, 640, 8, 20);
  c.fillStyle = '#d4a017'; roundRect(c, 380, 612, 30, 32, 8); c.fill();
  c.fillStyle = '#f2c29b'; circle(c, 395, 603, 10); c.fill();
  c.fillStyle = '#e63946'; c.beginPath(); c.arc(395, 601, 13, Math.PI, 0); c.fill(); c.fillRect(380, 600, 30, 4);
  c.strokeStyle = '#ced4da'; c.lineWidth = 7; c.beginPath(); c.moveTo(390, 624); c.lineTo(NOZZLE.x, NOZZLE.y); c.stroke();

  // Water tank and wind
  c.fillStyle = '#111a2e'; roundRect(c, 232, 668, 176, 22, 11); c.fill();
  if (S.water > 0.02) { c.fillStyle = S.dry ? '#ff5c5c' : '#4cc9f0'; roundRect(c, 235, 671, 170 * S.water, 16, 8); c.fill(); }
  c.fillStyle = '#fff'; c.font = 'bold 13px ' + INFO.font; c.textAlign = 'center';
  c.fillText(S.dry ? 'Tank filling…' : 'Water', 320, 684);
  if (S.level.wind) {
    const g = gust(S.time);
    const size = Math.round(Math.abs(g) / 12);
    c.fillText('Wind ' + (size ? (g < 0 ? '◀' : '▶').repeat(size) : 'calm'), 64, 684);
  }

  if (game.state === 'playing') {
    c.strokeStyle = '#fff'; c.lineWidth = 2;
    circle(c, S.aim.x, S.aim.y, 17); c.stroke();
    c.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(S.aim.x + dx * 11, S.aim.y + dy * 11); c.lineTo(S.aim.x + dx * 24, S.aim.y + dy * 24); }
    c.stroke();
  }
}

function drawLadder(c, l) {
  const t = centre(l.target);
  const k = l.len / l.max;
  const dx = t.x - LADDER_BASE.x;
  const dy = t.y - LADDER_BASE.y;
  const ex = LADDER_BASE.x + dx * k;
  const ey = LADDER_BASE.y + dy * k;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d * 8;
  const ny = dx / d * 8;
  c.strokeStyle = '#e9ecef'; c.lineWidth = 3;
  c.beginPath();
  for (const s of [-1, 1]) { c.moveTo(LADDER_BASE.x + nx * s, LADDER_BASE.y + ny * s); c.lineTo(ex + nx * s, ey + ny * s); }
  for (let at = 14; at < l.len; at += 14) {
    const px = LADDER_BASE.x + dx / d * at;
    const py = LADDER_BASE.y + dy / d * at;
    c.moveTo(px + nx, py + ny); c.lineTo(px - nx, py - ny);
  }
  c.stroke();
  if (l.who) drawWho(c, l.who.kind, ex, ey + 8, 0.9);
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
