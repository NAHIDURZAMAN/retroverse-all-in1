/* =========================================================
   142 · GULLY CRICKET: game.js
   Street cricket in a narrow lane: chase a score with the bat,
   or defend one with the ball. Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the match → batting
             → bowling → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 700;
const INFO = { id: 'gully-cricket', font: '"Trebuchet MS", "Noto Sans", "Segoe UI", sans-serif' };
const HOME = 'Chai Stall Comets';

/* ---------------------------------------------------------
   Levels. mode 'bat': you chase `target` runs. mode 'bowl': the rival needs
   `target` runs and you stop them.
     flight – seconds from the hand to the bat · win – half width of "perfect" timing (s)
     spin – chance of a turning ball · fields – guarded sides (0 left, 1 middle, 2 right)
     window – side with a window: a perfect lofted shot there is OUT
     safe / spare – bat stars · skill – rival timing error (s, smaller is better)
     tight / takes – bowl stars · meter – speed of the accuracy needle
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Over', rival: 'Tin Roof Tigers', mode: 'bat', text: 'Swing as the ball reaches your bat. Pick a side with no fielder.', target: 12, balls: 12, wkts: 3, flight: 1.45, win: 0.075, spin: 0, fields: [[0], [2]], safe: 0, spare: 3 },
  { name: 'Lane Traffic', rival: 'Mango Lane Monkeys', mode: 'bat', text: 'The ball comes quicker. Do not swing across its line.', target: 20, balls: 12, wkts: 3, flight: 1.3, win: 0.065, spin: 0, fields: [[0], [1], [2]], safe: 0, spare: 3 },
  { name: 'Your Ball', rival: 'Well Square Wolves', mode: 'bowl', text: 'Now you bowl. Aim, choose a length, then stop the needle in the middle. Never bowl the same ball twice.', target: 20, balls: 12, wkts: 3, flight: 1.1, skill: 0.16, meter: 2.4, fields: [[0, 1], [1, 2]], tight: 13, takes: 1 },
  { name: 'The Twirler', rival: 'Kite Street Kites', mode: 'bat', text: 'Some balls turn after they bounce. Watch the dust.', target: 24, balls: 12, wkts: 3, flight: 1.25, win: 0.06, spin: 0.45, fields: [[0, 1], [1, 2], [0]], safe: 0, spare: 2 },
  { name: 'Hold Them', rival: 'Pickle Jar Panthers', mode: 'bowl', text: 'Better batters. Bowl to the side where your fielders stand.', target: 18, balls: 12, wkts: 3, flight: 1.05, skill: 0.145, meter: 2.8, fields: [[0, 1], [1, 2], [0, 2]], tight: 12, takes: 1 },
  { name: 'Mind the Glass', rival: 'Blue Door Badgers', mode: 'bat', text: 'Gully rule: smash Aunty’s window and you are OUT.', target: 28, balls: 12, wkts: 3, flight: 1.15, win: 0.058, spin: 0.3, fields: [[1], [0, 1], [1, 2]], window: 2, safe: 0, spare: 2 },
  { name: 'Last Light', rival: 'Banyan Bulls', mode: 'bowl', text: 'They need little. Mix line, length and spin.', target: 16, balls: 12, wkts: 3, flight: 1.0, skill: 0.135, meter: 3.1, fields: [[0, 1], [1, 2]], tight: 10, takes: 1 },
  { name: 'Crowded Lane', rival: 'Rickshaw Rhinos', mode: 'bat', text: 'Two fielders every ball. Find the one gap, or go over the top.', target: 34, balls: 12, wkts: 2, flight: 1.05, win: 0.055, spin: 0.35, fields: [[0, 1], [1, 2], [0, 2]], safe: 0, spare: 2 },
  { name: 'Death Over', rival: 'Terrace Falcons', mode: 'bowl', text: 'The sharpest hitters in the ward.', target: 15, balls: 12, wkts: 3, flight: 0.95, skill: 0.125, meter: 3.4, fields: [[0, 1], [1, 2], [0, 2]], tight: 10, takes: 2 },
  { name: 'Ward Final', rival: 'Clock Tower Cobras', mode: 'bat', text: 'Fast balls, late turn and a window. Win the lane its cup.', target: 40, balls: 12, wkts: 2, flight: 0.95, win: 0.052, spin: 0.5, fields: [[0, 1], [1, 2], [0, 2]], window: 0, safe: 0, spare: 1 },
];
const EXTRA = { name: 'Endless nets', level: { name: 'Endless nets', rival: 'Everyone', mode: 'bat', endless: true, target: 0, balls: Infinity, wkts: 3, flight: 1.3, win: 0.065, spin: 0.3, fields: [[0], [1], [2], [0, 2]] } };
const starRules = (level) => (level.mode === 'bat'
  ? [`Score ${level.target} runs in ${level.balls} balls`, 'Do not lose a wicket', `Win with ${level.spare} or more balls left`]
  : [`Stop them scoring ${level.target} runs`, `Give away ${level.tight} runs or fewer`, `Take ${level.takes} or more wickets`]);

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
   The match: one ball at a time
   ready/aim → (meter) → fly → after → next ball
   --------------------------------------------------------- */
const FAR = 205;                 // screen y of the bowler's hand line
const NEAR = 590;                // screen y of the batting crease
const STUMPS = 0.35;             // a ball this close to the middle hits the stumps
const ZONES = ['left', 'straight', 'right'];
let S = null;

function setupLevel(level) {
  S = {
    level, phase: '', t: 0, runs: 0, used: 0, lost: 0, score: 0, field: level.fields[0], ball: null, swung: false,
    message: '', flash: '', hit: null, time: 0, aim: { line: 0, length: 1, spin: 0 }, meter: 0, history: [], log: [],
  };
  const bowl = level.mode === 'bowl';
  document.querySelectorAll('.bat-only').forEach((b) => b.classList.toggle('hidden', bowl));
  document.querySelectorAll('.bowl-only').forEach((b) => b.classList.toggle('hidden', !bowl));
  nextBall();
}

function nextBall() {
  S.field = pick(S.level.fields);
  S.t = 0;
  S.swung = false;
  S.hit = null;
  S.flash = '';
  if (S.level.mode === 'bat') {
    S.phase = 'ready';
    S.ball = makeDelivery();
    S.message = 'Watch the bowler…';
  } else {
    S.phase = 'aim';
    S.ball = null;
    S.message = 'Aim, then press Bowl';
  }
}

/** The computer bowler picks a ball. */
function makeDelivery() {
  const spin = random() < S.level.spin ? pick([-1, 1]) : 0;
  const line = rand(-0.75, 0.75);
  return { line, spin, length: pick([0, 1, 1, 2]), flight: S.level.flight * rand(0.94, 1.06) };
}

/** Where the ball arrives at the bat: the turn happens after the bounce. */
const arrivalX = (d) => d.line + d.spin * 0.4;
const sideOf = (x) => (x < -STUMPS ? 0 : x > STUMPS ? 2 : 1);

/** Timing error in seconds → 3 perfect, 2 good, 1 edge, 0 missed. */
function gradeFor(error, win) {
  const e = Math.abs(error);
  return e <= win ? 3 : e <= win * 2.2 ? 2 : e <= win * 3.4 ? 1 : 0;
}

/** What a hit ball brings. Swinging across the line of the ball costs one grade. */
function resolveShot(grade, loft, zone, ballX, field, windowZone) {
  const side = sideOf(ballX);
  if ((side === 0 && zone === 2) || (side === 2 && zone === 0)) grade = Math.max(1, grade - 1);
  const guarded = field.includes(zone);
  if (loft) {
    if (grade === 3 && zone === windowZone) return { runs: 0, out: 'window', grade };
    if (grade === 3) return { runs: 6, out: '', grade };
    if (guarded) return { runs: 0, out: 'caught', grade };
    return { runs: grade === 2 ? 4 : 1, out: '', grade };
  }
  return { runs: (guarded ? [0, 0, 1, 2] : [0, 1, 2, 4])[grade], out: '', grade };
}

function updateGame(dt) {
  S.time += dt;
  S.t += dt;
  if (S.phase === 'ready' && S.t >= 1.1) { S.phase = 'fly'; S.t = 0; sound.tone(300, 0.08, 'triangle', 0.1, 500); }
  else if (S.phase === 'meter') S.meter = Math.sin(S.t * S.level.meter);
  else if (S.phase === 'fly') updateFlight();
  else if (S.phase === 'after' && S.t >= 1.3) afterBall();
}

function updateFlight() {
  const d = S.ball;
  if (S.level.mode === 'bowl') { if (S.t >= d.flight) rivalPlays(); return; }
  if (S.t < d.flight + S.level.win * 3.4) return;
  if (Math.abs(arrivalX(d)) <= STUMPS) record({ runs: 0, out: 'bowled' });
  else record({ runs: 0, out: '' });
}

/* ---------------------------------------------------------
   Batting: one swing per ball
   --------------------------------------------------------- */
function swing(zone, loft) {
  if (game.state !== 'playing' || S.level.mode !== 'bat' || S.phase !== 'fly' || S.swung) return;
  S.swung = true;
  const d = S.ball;
  const grade = gradeFor(S.t - d.flight, S.level.win);
  S.swingAt = S.time;
  if (!grade) { sound.noise(0.1, 0.1, 2500); S.message = S.t < d.flight ? 'Too early!' : 'Too late!'; return; }
  sound.noise(0.07, 0.5, 1800);
  sound.tone(grade === 3 ? 260 : 190, 0.1, 'triangle', 0.3);
  const result = resolveShot(grade, loft, zone, arrivalX(d), S.field, S.level.window);
  S.hit = { zone, loft, grade: result.grade };
  record(result);
}

/* ---------------------------------------------------------
   Bowling: aim, stop the needle, and the rival bats
   --------------------------------------------------------- */
function changeAim(dx, dLength) {
  if (S.level.mode !== 'bowl' || S.phase !== 'aim') return;
  S.aim.line = clamp(S.aim.line + dx, -0.9, 0.9);
  S.aim.length = clamp(S.aim.length + dLength, 0, 2);
}

function cycleSpin(to) {
  if (S.level.mode !== 'bowl' || S.phase !== 'aim') return;
  S.aim.spin = to !== undefined ? to : S.aim.spin === 1 ? -1 : S.aim.spin + 1;
  sound.click();
}

/** First press starts the needle, the second one lets go of the ball. */
function bowlButton() {
  if (game.state !== 'playing' || S.level.mode !== 'bowl') return;
  if (S.phase === 'aim') { S.phase = 'meter'; S.t = 0; S.meter = 0; S.message = 'Stop the needle in the middle!'; sound.click(); }
  else if (S.phase === 'meter') release(S.meter);
}

function release(off) {
  const a = S.aim;
  // The turn is aimed for: the marker shows where the ball ends up
  S.ball = { line: a.line - a.spin * 0.4 + off * 0.65, spin: a.spin, length: a.length, off: Math.abs(off), flight: S.level.flight };
  S.phase = 'fly';
  S.t = 0;
  S.message = Math.abs(off) < 0.2 ? 'Lovely release!' : Math.abs(off) < 0.55 ? 'A bit loose…' : 'Slipped!';
  sound.tone(300, 0.08, 'triangle', 0.1, 500);
}

/** How hard a ball is to time: good length, turn and surprise help the bowler. */
function trickiness(d) {
  let t = 1;
  if (d.length === 1) t += 0.3;
  if (d.spin) t += 0.2;
  if (Math.abs(arrivalX(d)) <= STUMPS + 0.25) t += 0.15;
  const same = S.history.slice(-2).filter((p) => p.length === d.length && p.spin === d.spin && p.side === sideOf(arrivalX(d))).length;
  t -= same * 0.4;
  return t * (1 - 0.35 * d.off);
}

const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

function rivalPlays() {
  const d = S.ball;
  const x = arrivalX(d);
  if (Math.abs(x) > 1.05) { record({ runs: 1, out: '', wide: true }); return; }
  const error = gauss() * S.level.skill * Math.max(0.35, trickiness(d));
  S.history.push({ length: d.length, spin: d.spin, side: sideOf(x) });
  const grade = gradeFor(error, 0.055);
  S.swingAt = S.time;
  if (!grade) { record({ runs: 0, out: Math.abs(x) <= STUMPS ? 'bowled' : '' }); return; }
  // The rival likes to hit where the ball is, but looks for a gap
  const natural = sideOf(x);
  const open = [0, 1, 2].filter((z) => !S.field.includes(z) && Math.abs(z - natural) < 2);
  const zone = open.length && random() < 0.55 ? pick(open) : natural;
  const need = (S.level.target - S.runs) / Math.max(1, S.level.balls - S.used);
  const loft = random() < clamp(0.15 + need * 0.18, 0.15, 0.6);
  const result = resolveShot(grade, loft, zone, x, S.field, undefined);
  S.hit = { zone, loft, grade: result.grade };
  sound.noise(0.07, 0.5, 1800);
  record(result);
}

/* ---------------------------------------------------------
   Scoring and the end of the match
   --------------------------------------------------------- */
function record({ runs, out, wide }) {
  const lv = S.level;
  S.phase = 'after';
  S.t = 0;
  S.runs += runs;
  if (!wide) S.used++;
  if (out) S.lost++;
  S.log.push(wide ? 'wd' : out ? 'W' : String(runs));
  if (out) {
    S.flash = out === 'bowled' ? 'BOWLED!' : out === 'caught' ? 'CAUGHT!' : 'WINDOW! OUT!';
    sound.noise(0.35, 0.4, out === 'window' ? 5000 : 900);
    burst(W / 2, out === 'bowled' ? NEAR : 260, '#ffdf8a', 22, 220, 5);
    sound.tone(330, 0.35, 'sawtooth', 0.12, 110);
  } else if (wide) {
    S.flash = 'WIDE +1';
    sound.tone(180, 0.2, 'square', 0.08);
  } else {
    S.flash = runs === 6 ? 'SIX!' : runs === 4 ? 'FOUR!' : runs ? `${runs} run${runs > 1 ? 's' : ''}` : 'Dot ball';
    if (runs >= 4) { [660, 880, 990].forEach((f, i) => sound.tone(f, 0.12, 'triangle', 0.2, 0, i * 0.08)); burst(W / 2, 230, runs === 6 ? '#ff6f59' : '#ffd23f', 30, 240, 5); }
  }
  if (lv.endless) S.score = S.runs * 10;
}

function afterBall() {
  const lv = S.level;
  if (lv.endless) {
    if (S.lost >= lv.wkts) finishMatch(true, 'Stumps!', `${S.runs} runs from ${S.used} balls`);
    else nextBall();
    return;
  }
  const left = lv.balls - S.used;
  const reached = S.runs >= lv.target;
  if (lv.mode === 'bat') {
    if (reached) finishMatch(true, `${HOME} win!`, `${S.runs} runs with ${left} balls left`);
    else if (S.lost >= lv.wkts || left <= 0) finishMatch(false, `${lv.rival} win`, `${lv.target - S.runs} runs short`);
    else nextBall();
  } else if (reached) finishMatch(false, `${lv.rival} win`, `They reached ${S.runs}`);
  else if (S.lost >= lv.wkts || left <= 0) finishMatch(true, `${HOME} win!`, `${lv.rival} stopped at ${S.runs} for ${S.lost}`);
  else nextBall();
}

function starsFor(level, runs, used, lost) {
  if (level.mode === 'bat') return 1 + (lost <= level.safe ? 1 : 0) + (level.balls - used >= level.spare ? 1 : 0);
  return 1 + (runs <= level.tight ? 1 : 0) + (lost >= level.takes ? 1 : 0);
}

function finishMatch(won, title, reason) {
  const lv = S.level;
  if (!lv.endless) S.score = !won ? S.runs * 10 : lv.mode === 'bat' ? S.runs * 10 + (lv.balls - S.used) * 15 + (lv.wkts - S.lost) * 20 : (lv.target - S.runs) * 10 + S.lost * 30;
  endLevel({ stars: !won ? 0 : lv.endless ? 1 : starsFor(lv, S.runs, S.used, S.lost), score: S.score, title, reason });
}

/* ---------- Controls ---------- */
const heldZone = () => (keys.left && !keys.right ? 0 : keys.right && !keys.left ? 2 : 1);

function onKey(key) {
  if (S.level.mode === 'bowl' && ['1', '2', '3'].includes(key)) { cycleSpin(Number(key) - 2); return true; }
  if (S.level.mode === 'bowl' && key === 'x') { cycleSpin(); return true; }
  return false;
}

function onPress(action) {
  if (S.level.mode === 'bat') {
    if (action === 'fire' || action === 'down') swing(heldZone(), false);
    if (action === 'up') swing(heldZone(), true);
    return;
  }
  if (action === 'left') changeAim(-0.15, 0);
  if (action === 'right') changeAim(0.15, 0);
  if (action === 'up') changeAim(0, -1);
  if (action === 'down') changeAim(0, 1);
  if (action === 'fire') bowlButton();
  if (action === 'spin') cycleSpin();
}

/** Batting: the third of the screen picks the side, the upper half lofts. Bowling: tap the pitch to aim. */
function onPointer(type, x, y) {
  if (type !== 'down') return;
  if (S.level.mode === 'bat') { swing(x < W / 3 ? 0 : x > W * 2 / 3 ? 2 : 1, y < H / 2); return; }
  if (S.phase === 'aim' && y > 330 && y < 615) {
    S.aim.line = clamp((x - W / 2) / 95, -0.9, 0.9);
    S.aim.length = y < 440 ? 0 : y < 520 ? 1 : 2;
  } else bowlButton();
}

const hudValues = () => (S.level.endless
  ? [['Runs', S.runs], ['Balls', S.used], ['Wickets', S.level.wkts - S.lost], ['Score', S.score]]
  : [['Need', Math.max(0, S.level.target - S.runs)], ['Balls', S.level.balls - S.used], ['Wkts', S.level.wkts - S.lost], ['Runs', S.runs]]);

/* ---------------------------------------------------------
   Drawing: an evening lane seen from behind the batter
   --------------------------------------------------------- */
function drawStreet(c) {
  const sky = c.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#5b3a72'); sky.addColorStop(0.6, '#e8715a'); sky.addColorStop(1, '#ffc46b');
  c.fillStyle = sky; c.fillRect(0, 0, W, 260);
  c.fillStyle = '#ffe3a3'; circle(c, 355, 118, 34); c.fill();
  c.fillStyle = '#7b3f57';
  [[120, 120, 70], [185, 145, 55], [240, 105, 60], [296, 140, 70]].forEach(([x, y, w]) => c.fillRect(x, y, w, 260 - y));
  c.fillStyle = '#c08457'; c.fillRect(0, 225, W, H - 225);
  // Walls of the lane, with windows and doors
  [[0, 1, '#2f8f83', '#e9a23b'], [W, -1, '#d35f4b', '#3d6fa5']].forEach(([x0, s, wall, trim]) => {
    c.fillStyle = wall;
    c.beginPath(); c.moveTo(x0, 30); c.lineTo(x0 + s * 125, 130); c.lineTo(x0 + s * 125, 250); c.lineTo(x0, 540); c.fill();
    c.fillStyle = trim;
    for (let i = 0; i < 3; i++) {
      const x = x0 + s * (14 + i * 38);
      c.fillRect(Math.min(x, x + s * 24), 130 + i * 26, 24, 40 - i * 7);
      c.fillRect(Math.min(x, x + s * 22), 250 + (2 - i) * 40 - 20, 22, 62 - i * 14);
    }
  });
  // Washing line
  c.strokeStyle = '#3a2233'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(78, 96); c.quadraticCurveTo(240, 128, 402, 96); c.stroke();
  ['#f4f1de', '#e76f51', '#81b29a', '#f2cc8f', '#6d9dc5'].forEach((col, i) => { c.fillStyle = col; c.fillRect(120 + i * 52, 106 + (i % 3) * 3, 22, 24 + (i % 2) * 8); });
  // The pitch: packed earth with chalk lines
  c.fillStyle = '#d9a66c';
  c.beginPath(); c.moveTo(W / 2 - 62, FAR + 45); c.lineTo(W / 2 + 62, FAR + 45); c.lineTo(W / 2 + 140, H - 40); c.lineTo(W / 2 - 140, H - 40); c.fill();
  c.strokeStyle = '#fff4dc'; c.lineWidth = 3;
  [[FAR + 62, 66], [NEAR + 8, 130]].forEach(([y, w]) => { c.beginPath(); c.moveTo(W / 2 - w, y); c.lineTo(W / 2 + w, y); c.stroke(); });
}

/** A small street player. */
function drawPerson(c, x, y, s, shirt, arm = 0) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(0, 0, 18, 5, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#3b2a3a'; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-7, -2); c.lineTo(-4, -28); c.lineTo(4, -28); c.lineTo(9, -2); c.stroke();
  c.fillStyle = shirt; roundRect(c, -12, -60, 24, 34, 8); c.fill();
  c.strokeStyle = '#a86b4c'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(-10, -52); c.lineTo(-19, -34); c.moveTo(10, -52); c.lineTo(19 + arm * 4, -34 - arm * 34); c.stroke();
  c.fillStyle = '#a86b4c'; circle(c, 0, -70, 11); c.fill();
  c.fillStyle = '#2b1b22'; c.beginPath(); c.arc(0, -73, 11, Math.PI, 0); c.fill();
  c.restore();
}

function drawStumps(c, y, s) {
  c.fillStyle = '#7a4a2b';
  c.fillRect(W / 2 - 26 * s, y - 4 * s, 52 * s, 8 * s);
  c.fillStyle = '#f2d8a7';
  const fallen = S.phase === 'after' && S.flash === 'BOWLED!' && y > 500;
  for (let i = -1; i <= 1; i++) {
    c.save();
    c.translate(W / 2 + i * 18 * s, y);
    if (fallen) c.rotate(i * 0.9 + 0.35);
    c.fillRect(-3 * s, -52 * s, 6 * s, 52 * s);
    c.restore();
  }
}

/** Screen position of the ball at u (0 = bowler's hand, 1 = at the bat). */
function ballPoint(d, u) {
  const bounce = [0.55, 0.7, 0.84][d.length];
  const before = Math.min(u, bounce);
  let x = 0.25 + (d.line - 0.25) * before;
  if (u > bounce) x = 0.25 + (d.line - 0.25) * u + d.spin * 0.4 * (u - bounce) / (1 - bounce);
  const y = lerp(FAR + 20, NEAR, Math.pow(Math.max(0, u), 1.5));
  const scale = lerp(0.45, 1.1, clamp(u, 0, 1.2));
  const high = u < bounce ? 70 * (1 - (u / bounce) ** 2) : Math.sin(clamp((u - bounce) / (1 - bounce), 0, 1) * Math.PI / 2) * (70 - d.length * 24);
  return { x: W / 2 + x * 95 * scale, y: y - high * scale, ground: y, scale, bounced: u >= bounce };
}

function drawBall(c, p) {
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(p.x, p.ground + 4, 9 * p.scale, 3 * p.scale, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#d7f23a'; circle(c, p.x, p.y, 9 * p.scale); c.fill();
  c.strokeStyle = '#7d8f12'; c.lineWidth = 1.5; circle(c, p.x, p.y, 5.5 * p.scale); c.stroke();
}

function drawBat(c) {
  const age = S.time - (S.swingAt === undefined ? -9 : S.swingAt);
  const k = age < 0.3 ? Math.sin(Math.min(1, age / 0.2) * Math.PI / 2) : 0;
  c.save();
  c.translate(W / 2 + 62, NEAR - 36);
  c.rotate(0.35 + k * 2.1);
  c.fillStyle = '#5b3a29'; c.fillRect(-4, -18, 8, 30);
  c.fillStyle = '#e9c48a'; roundRect(c, -10, 8, 20, 68, 6); c.fill();
  c.fillStyle = '#e76f51'; c.fillRect(-10, 24, 20, 7);
  c.restore();
}

function drawGame(c, time) {
  const lv = S.level;
  c.lineJoin = 'round';
  drawStreet(c);
  if (lv.window !== undefined) {
    const x = [52, W / 2, W - 52][lv.window];
    c.fillStyle = '#bde8f5'; c.fillRect(x - 24, 162, 48, 44);
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(x - 24, 162, 48, 44);
    c.beginPath(); c.moveTo(x, 162); c.lineTo(x, 206); c.stroke();
    c.fillStyle = '#fff'; c.font = 'bold 12px ' + INFO.font; c.textAlign = 'center'; c.fillText('WINDOW', x, 220);
  }
  const spots = [[112, 318], [W / 2 - 58, 248], [368, 318]];
  S.field.forEach((z) => drawPerson(c, spots[z][0], spots[z][1], 0.75, '#6d597a', reduceMotion ? 0 : Math.max(0, Math.sin(time * 2 + z)) * 0.2));
  drawStumps(c, FAR + 55, 0.55);
  const running = S.phase === 'ready' ? clamp(S.t / 1.1, 0, 1) : S.phase === 'aim' || S.phase === 'meter' ? 0 : 1;
  drawPerson(c, W / 2 + 34, FAR + 30 + running * 34, 0.72, lv.mode === 'bowl' ? '#f4a63a' : '#457b9d', S.phase === 'fly' && S.t < 0.25 ? 1 : 0);

  if (lv.mode === 'bowl' && (S.phase === 'aim' || S.phase === 'meter')) {
    const a = S.aim;
    const x = W / 2 + a.line * 95;
    const y = [400, 480, 552][a.length];
    c.strokeStyle = '#fff'; c.lineWidth = 3; circle(c, x, y, 17); c.stroke();
    c.beginPath(); c.moveTo(x - 24, y); c.lineTo(x + 24, y); c.moveTo(x, y - 24); c.lineTo(x, y + 24); c.stroke();
  }
  drawStumps(c, NEAR + 40, 1);
  drawPerson(c, W / 2 + 78, NEAR + 14, 1.15, lv.mode === 'bat' ? '#f4a63a' : '#457b9d');
  drawBat(c);

  if (S.ball && S.phase === 'fly') drawBall(c, ballPoint(S.ball, S.t / S.ball.flight));
  if (S.ball && S.phase === 'after') {
    const k = clamp(S.t / 0.8, 0, 1);
    if (S.hit) {
      const to = [[40, 260], [W / 2, 160], [W - 40, 260]][S.hit.zone];
      const p = { x: lerp(W / 2, to[0], k), y: lerp(NEAR - 40, to[1], k) - (S.hit.loft ? Math.sin(k * Math.PI) * 150 : 0), ground: lerp(NEAR, to[1] + 40, k), scale: lerp(1.1, 0.45, k) };
      drawBall(c, p);
    } else drawBall(c, ballPoint(S.ball, 1 + k * 0.18));
  }

  // Scoreboard: rival, last balls and what happened
  c.fillStyle = 'rgba(40,22,40,.82)'; roundRect(c, 14, 12, W - 28, 62, 12); c.fill();
  c.textAlign = 'left'; c.fillStyle = '#ffe3a3'; c.font = 'bold 14px ' + INFO.font;
  c.fillText(`${lv.mode === 'bat' ? 'Batting against' : 'Bowling to'} ${lv.rival}`, 28, 34);
  S.log.slice(-12).forEach((v, i) => {
    c.fillStyle = v === 'W' ? '#e63946' : v === '4' || v === '6' ? '#f4a63a' : '#6d597a';
    circle(c, 40 + i * 30, 55, 12); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 12px ' + INFO.font; c.fillText(v, 40 + i * 30, 59);
  });
  c.textAlign = 'center';
  if (S.phase === 'aim' || S.phase === 'meter') {
    c.fillStyle = '#fff'; c.font = 'bold 15px ' + INFO.font;
    c.fillText(`${['Short', 'Good length', 'Full'][S.aim.length]} · ${['Turns left', 'Straight', 'Turns right'][S.aim.spin + 1]}`, W / 2, 96);
  }
  if (S.phase === 'after') {
    c.font = 'bold 44px ' + INFO.font; c.lineWidth = 7; c.strokeStyle = '#3a2233'; c.strokeText(S.flash, W / 2, 380);
    c.fillStyle = '#fff'; c.fillText(S.flash, W / 2, 380);
    if (S.hit) { c.font = 'bold 18px ' + INFO.font; c.lineWidth = 4; const g = `${['', 'Edge', 'Good timing', 'Perfect'][S.hit.grade]} · ${ZONES[S.hit.zone]}`; c.strokeText(g, W / 2, 412); c.fillText(g, W / 2, 412); }
  }
  if (S.phase === 'meter') {
    c.fillStyle = '#3a2233'; roundRect(c, 70, 638, 340, 30, 10); c.fill();
    c.fillStyle = '#e76f51'; c.fillRect(80, 644, 320, 18);
    c.fillStyle = '#f2cc8f'; c.fillRect(W / 2 - 88, 644, 176, 18);
    c.fillStyle = '#81b29a'; c.fillRect(W / 2 - 32, 644, 64, 18);
    c.fillStyle = '#fff'; c.fillRect(W / 2 + S.meter * 158 - 3, 636, 6, 34);
  }
  c.fillStyle = '#fff'; c.font = 'bold 16px ' + INFO.font; c.lineWidth = 4; c.strokeStyle = '#3a2233';
  if (S.phase !== 'meter') { c.strokeText(S.message, W / 2, 690); c.fillText(S.message, W / 2, 690); }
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
const keys = { left: false, right: false, up: false, down: false, fire: false, spin: false };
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
