/* =========================================================
   143 · SHUTTLE COURT: game.js
   Badminton on a rooftop court, seen from the side: against
   ten rivals or two players at one keyboard.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the shuttle's flight
             → players and rallies → the rival's mind → drawing → shared shell
   ========================================================= */
'use strict';

const W = 800;
const H = 600;
const INFO = { id: 'shuttle-court', font: 'Verdana, "Noto Sans", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Levels: one rival each.
     points – first to this many wins · speed – rival's feet (px/s)
     react – seconds before the rival moves · miss – chance to fumble a shot
     smart – how often the shot goes away from you · smash – do they smash?
     smashes – smash winners you need for the third star
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Warm-up', rival: 'Pip', color: '#8ecae6', text: 'Move under the shuttle and press hit. Jump and hit a high one to smash.', points: 5, speed: 150, react: 0.42, miss: 0.2, smart: 0.1, smash: false, smashes: 1 },
  { name: 'Drop In', rival: 'Moss', color: '#90be6d', text: 'Press down for a soft drop just over the net.', points: 5, speed: 170, react: 0.38, miss: 0.17, smart: 0.25, smash: false, smashes: 1 },
  { name: 'Back and Forth', rival: 'Tamsin', color: '#f4a261', text: 'Send Tamsin to the back, then drop it short.', points: 7, speed: 190, react: 0.33, miss: 0.15, smart: 0.45, smash: false, smashes: 1 },
  { name: 'First Thunder', rival: 'Bruno', color: '#e76f51', text: 'Bruno jumps and smashes. Stand deep and be ready.', points: 7, speed: 200, react: 0.31, miss: 0.14, smart: 0.3, smash: true, smashes: 2 },
  { name: 'Light Feet', rival: 'Ines', color: '#cdb4db', text: 'Very quick, not very careful.', points: 7, speed: 255, react: 0.24, miss: 0.16, smart: 0.4, smash: false, smashes: 2 },
  { name: 'The Wall', rival: 'Old Anselm', color: '#bdb2a7', text: 'Returns nearly everything. Make him run.', points: 7, speed: 215, react: 0.27, miss: 0.08, smart: 0.45, smash: false, smashes: 2 },
  { name: 'Net Trickster', rival: 'Juniper', color: '#ffd166', text: 'Loves the corners. Stay near the middle.', points: 9, speed: 240, react: 0.24, miss: 0.11, smart: 0.75, smash: false, smashes: 2 },
  { name: 'Storm Front', rival: 'Kestrel', color: '#ef476f', text: 'Fast feet and a heavy smash.', points: 9, speed: 260, react: 0.22, miss: 0.1, smart: 0.6, smash: true, smashes: 2 },
  { name: 'Semi-final', rival: 'Marisol', color: '#06d6a0', text: 'Few mistakes. Every point must be built.', points: 9, speed: 260, react: 0.21, miss: 0.09, smart: 0.65, smash: true, smashes: 2 },
  { name: 'Lantern Cup', rival: 'The Heron', color: '#f8f9fa', text: 'The rooftop champion. First to eleven.', points: 11, speed: 270, react: 0.2, miss: 0.09, smart: 0.7, smash: true, smashes: 2 },
];
const EXTRA = { name: '2 players', score: false, level: { name: '2 players', rival: 'Player 2', color: '#2bb3a3', two: true, points: 11, smashes: 0 } };
const starRules = (level) => [`Win ${level.points} points against ${level.rival}`, `Give away ${Math.floor(level.points / 2)} points or fewer`, `Win ${level.smashes} or more points with a smash`];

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
   The shuttle's flight. A shuttle slows down quickly (drag DRAG)
   and then falls. There is an exact formula for where it is
   after t seconds, so shots can be aimed precisely.
   y grows downwards, as on the canvas.
   --------------------------------------------------------- */
const FLOOR = 505;
const NET_X = 400;
const NET_Y = FLOOR - 150;
const LEFT_LINE = 50;
const RIGHT_LINE = 750;
const GRAV = 900;
const DRAG = 1.5;

function flightAt(s, t) {
  const e = Math.exp(-DRAG * t);
  const fall = GRAV / DRAG;
  return {
    x: s.x + s.vx * (1 - e) / DRAG, y: s.y + fall * t + (s.vy - fall) * (1 - e) / DRAG,
    vx: s.vx * e, vy: fall + (s.vy - fall) * e,
  };
}

/** The speed needed to get from (x, y) to (tx, ty) in time seconds. */
function aimShot(x, y, tx, ty, time) {
  const reach = (1 - Math.exp(-DRAG * time)) / DRAG;
  const fall = GRAV / DRAG;
  return { x, y, vx: (tx - x) / reach, vy: fall + (ty - y - fall * time) / reach };
}

/** Height of the shuttle when it passes the net (Infinity if it never gets there). */
function yAtNet(s) {
  const part = 1 - (NET_X - s.x) * DRAG / s.vx;
  return part > 0 && part <= 1 ? flightAt(s, -Math.log(part) / DRAG).y : Infinity;
}

/** A shot of a kind to a place. Slower, higher paths are tried until it clears the net. */
function makeShot(kind, x, y, tx) {
  let time = { clear: 1.5, drop: 0.95, smash: 0.5, serve: 1.45 }[kind];
  let shot = aimShot(x, y, tx, FLOOR, time);
  for (let i = 0; i < 30 && yAtNet(shot) > NET_Y - 14; i++) { time += 0.05; shot = aimShot(x, y, tx, FLOOR, time); }
  return shot;
}

/** Where and when the shuttle will come down to height y. */
function predict(s, y) {
  let p = s;
  for (let t = 0.02; t < 4; t += 0.02) {
    p = flightAt(s, t);
    if (p.vy > 0 && p.y >= y) return { x: p.x, t };
  }
  return { x: p.x, t: 4 };
}

/* ---------------------------------------------------------
   Players and rallies. side 0 is on the left, 1 on the right.
   --------------------------------------------------------- */
let S = null;

const dirOf = (p) => (p.side === 0 ? 1 : -1);          // towards the net
const homeX = (side) => (side === 0 ? 210 : 590);
const newPlayer = (side) => ({ side, x: homeX(side), y: FLOOR, vy: 0, swing: 0, cool: 0, soft: false, pointer: null, move: 0, step: 0 });

function setupLevel(level) {
  S = { level, players: [newPlayer(0), newPlayer(1)], score: [0, 0], server: 0, phase: 'serve', t: 0, time: 0, shuttle: null, last: null, hits: 0, longest: 0, smashWins: 0, message: '', ai: null };
  document.body.classList.toggle('two', !!level.two);
  newServe(0);
}

const nameOf = (side) => (S.level.two ? 'Player ' + (side + 1) : side === 0 ? 'You' : S.level.rival);

function newServe(server) {
  S.server = server;
  S.phase = 'serve';
  S.t = 0;
  S.hits = 0;
  S.last = null;
  S.ai = null;
  S.shuttle = null;
  S.players.forEach((p) => { Object.assign(p, { x: homeX(p.side), y: FLOOR, vy: 0, swing: 0, cool: 0, pointer: null }); });
  S.message = S.level.two ? `${nameOf(server)} serves` : server === 0 ? 'Your serve: press hit' : `${S.level.rival} serves`;
}

function jump(p) {
  if (game.state === 'playing' && p.y >= FLOOR) { p.vy = -560; sound.tone(240, 0.08, 'sine', 0.1, 420); }
}

/** Starts a swing. soft = drop shot. */
function swing(side, soft) {
  if (game.state !== 'playing') return;
  const p = S.players[side];
  if (S.phase === 'serve') {
    if (side === S.server) serve(soft);
    return;
  }
  if (S.phase !== 'rally' || p.cool > 0) return;
  p.swing = 0.24;
  p.cool = 0.36;
  p.soft = soft;
}

function serve(soft) {
  const p = S.players[S.server];
  const d = dirOf(p);
  const tx = NET_X + d * (soft ? rand(75, 120) : rand(200, 300));
  S.shuttle = makeShot(soft ? 'drop' : 'serve', p.x + d * 30, p.y - 80, tx);
  S.phase = 'rally';
  S.last = { side: p.side, kind: 'serve' };
  S.hits = 1;
  p.swing = 0.2;
  p.cool = 0.4;
  S.message = '';
  S.ai = null;
  pock(false);
}

const pock = (hard) => { sound.noise(0.05, hard ? 0.55 : 0.3, hard ? 3500 : 2200); sound.tone(hard ? 190 : 420, 0.06, 'triangle', hard ? 0.3 : 0.15); };

/** The racket head is up and a little in front of the player. */
function canReach(p, s) {
  const dx = (s.x - (p.x + dirOf(p) * 24)) / 66;
  const dy = (s.y - (p.y - 92)) / 82;
  return dx * dx + dy * dy <= 1 && (s.x - NET_X) * dirOf(p) < 0;
}

/** target: distance beyond the net (rival); without it the shot goes where the player is leaning. */
function strike(p, target) {
  const s = S.shuttle;
  const d = dirOf(p);
  const above = FLOOR - s.y;
  const kind = p.soft ? 'drop' : above > 165 && p.y < FLOOR - 8 ? 'smash' : 'clear';
  let depth = target;
  if (depth === undefined) {
    const lean = p.move * d;                          // moving forward plays shorter, moving back deeper
    depth = kind === 'drop' ? 85 + lean * -25 : kind === 'smash' ? 205 - lean * 70 : 285 - lean * 50;
    depth += rand(-18, 18);
    // Reaching at full stretch or at knee height makes the shot less accurate
    const stretch = Math.abs(s.x - (p.x + d * 24)) / 66;
    if (above < 45 || stretch > 0.8) depth += rand(-90, 110);
  }
  const shot = makeShot(kind, s.x, s.y, NET_X + d * depth);
  if (target !== undefined && S.ai && S.ai.fumble) { shot.vx *= rand(0.55, 0.75); shot.vy *= 0.8; }
  S.shuttle = shot;
  S.last = { side: p.side, kind };
  S.hits++;
  S.longest = Math.max(S.longest, S.hits);
  p.swing = Math.min(p.swing, 0.1);
  S.ai = null;
  pock(kind === 'smash');
  burst(s.x, s.y, kind === 'smash' ? '#ff7a59' : '#eaf6ff', kind === 'smash' ? 16 : 5, 150, 3);
  if (kind === 'smash') floatText('SMASH!', s.x, s.y - 20, '#ffcf5c');
}

function movePlayer(p, dt) {
  const k = p.side === 0 ? ['left', 'right'] : ['left2', 'right2'];
  let dir = (keys[k[1]] ? 1 : 0) - (keys[k[0]] ? 1 : 0);
  if (!S.level.two && p.side === 0) dir = clamp(dir + (keys.right2 ? 1 : 0) - (keys.left2 ? 1 : 0), -1, 1);
  let speed = 320;
  if (!S.level.two && p.side === 1) { dir = S.ai && S.ai.goal !== null ? clamp((S.ai.goal - p.x) / 8, -1, 1) : 0; speed = S.level.speed; }
  if (dir) p.pointer = null;
  else if (p.pointer !== null) dir = clamp((p.pointer - p.x) / 8, -1, 1);
  p.move = dir;
  p.step += Math.abs(dir) * dt * 12;
  p.x = p.side === 0 ? clamp(p.x + dir * speed * dt, 40, NET_X - 28) : clamp(p.x + dir * speed * dt, NET_X + 28, W - 40);
  p.vy += 1700 * dt;
  p.y = Math.min(FLOOR, p.y + p.vy * dt);
  if (p.y >= FLOOR) p.vy = 0;
  p.swing = Math.max(0, p.swing - dt);
  p.cool = Math.max(0, p.cool - dt);
}

function updateGame(dt) {
  S.time += dt;
  S.t += dt;
  if (!S.level.two) think(dt);
  S.players.forEach((p) => movePlayer(p, dt));
  if (S.phase === 'serve') {
    if (!S.level.two && S.server === 1 && S.t > 1.1) serve(random() < 0.25);
  } else if (S.phase === 'rally') moveShuttle(dt);
  else if (S.t > 1.3) afterPoint();
}

function moveShuttle(dt) {
  const before = S.shuttle;
  const s = flightAt(before, dt);
  S.shuttle = s;
  // Into the net
  if ((before.x - NET_X) * (s.x - NET_X) <= 0 && s.y > NET_Y && before.x !== NET_X) {
    s.x = before.x < NET_X ? NET_X - 5 : NET_X + 5;
    s.vx = 0;
    sound.tone(120, 0.15, 'sine', 0.2);
  }
  for (const p of S.players) {
    if (p.swing > 0 && S.last.side !== p.side && canReach(p, s)) { strike(p, !S.level.two && p.side === 1 ? aiTarget() : undefined); return; }
  }
  if (s.y >= FLOOR) {
    s.y = FLOOR;
    const landedSide = s.x < NET_X ? 0 : 1;
    const inside = s.x >= LEFT_LINE && s.x <= RIGHT_LINE;
    // In: the side where it landed loses. Out: whoever hit it loses.
    point(inside ? 1 - landedSide : 1 - S.last.side, inside ? '' : 'Out! ');
  }
}

function point(winner, note) {
  S.score[winner]++;
  S.phase = 'point';
  S.t = 0;
  if (winner === S.last.side && S.last.kind === 'smash' && winner === 0) S.smashWins++;
  S.winner = winner;
  S.message = `${note}Point to ${nameOf(winner) === 'You' ? 'you' : nameOf(winner)}!`;
  if (winner === 0 || S.level.two) [587, 880].forEach((f, i) => sound.tone(f, 0.14, 'triangle', 0.2, 0, i * 0.1));
  else sound.tone(220, 0.3, 'triangle', 0.2, 160);
}

function afterPoint() {
  const lv = S.level;
  const top = Math.max(...S.score);
  if (top < lv.points) { newServe(S.winner); return; }
  const won = S.score[0] > S.score[1];
  const reason = `${S.score[0]} : ${S.score[1]} · longest rally ${S.longest} shots`;
  if (lv.two) endLevel({ stars: 1, score: 0, title: `Player ${won ? 1 : 2} wins!`, reason });
  else if (won) endLevel({ stars: starsFor(lv, S.score[1], S.smashWins), score: (S.score[0] - S.score[1]) * 100 + S.smashWins * 50 + S.longest * 10, title: 'Game to you!', reason });
  else endLevel({ stars: 0, score: 0, title: `${lv.rival} wins`, reason });
}

const starsFor = (level, conceded, smashWins) => 1 + (conceded <= Math.floor(level.points / 2) ? 1 : 0) + (smashWins >= level.smashes ? 1 : 0);

/* ---------------------------------------------------------
   The rival's mind: after your shot it waits a moment, then
   walks to where the shuttle will be. Sometimes it gets it wrong.
   --------------------------------------------------------- */
function think(dt) {
  const p = S.players[1];
  const lv = S.level;
  if (S.phase !== 'rally' || S.last.side !== 0) {
    S.ai = S.phase === 'rally' ? { goal: 590 - (S.last.kind === 'drop' ? 40 : 0), wait: 0, resting: true } : null;
    return;
  }
  if (!S.ai || S.ai.resting) {
    const fumble = random() < lv.miss;
    // A smash is harder to read than a slow shot
    S.ai = { goal: null, wait: lv.react * (S.last.kind === 'smash' ? 2 : 1), fumble, off: fumble && random() < 0.5 ? (random() < 0.5 ? -100 : 100) : rand(-12, 12), jump: lv.smash && random() < 0.4 };
  }
  const ai = S.ai;
  ai.wait -= dt;
  if (ai.wait > 0) return;
  const at = predict(S.shuttle, ai.jump ? FLOOR - 190 : FLOOR - 100);
  ai.goal = at.x > NET_X ? clamp(at.x + 24 + ai.off, NET_X + 28, W - 40) : 590;
  if (predict(S.shuttle, FLOOR).x > RIGHT_LINE + 12 && !ai.fumble) { ai.goal = 660; return; }      // going out: leave it
  const s = S.shuttle;
  if (ai.jump && s.x > NET_X && s.vy > 0 && Math.abs(s.x - (p.x - 24)) < 60 && s.y > FLOOR - 300 && s.y < FLOOR - 200) jump(p);
  if (p.cool <= 0 && canReach(p, { x: s.x + s.vx * 0.04, y: s.y + s.vy * 0.04 })) swing(1, random() < lv.smart * 0.4 && s.y > NET_Y - 60);
}

function aiTarget() {
  const you = S.players[0].x;
  if (random() < S.level.smart) return you < 210 ? rand(80, 130) : rand(260, 320);     // away from you
  return rand(120, 300);
}

/* ---------- Controls ---------- */
const onKey = () => false;

function onPress(action) {
  const second = action.endsWith('2');
  const side = second && S.level.two ? 1 : 0;
  const what = action.replace('2', '');
  if (what === 'up') jump(S.players[side]);
  if (what === 'hit') swing(side, false);
  if (what === 'drop') swing(side, true);
}

/** Mouse or finger: walk there; a click or tap high up hits, low down drops. */
function onPointer(type, x, y) {
  if (type === 'up') return;
  const side = S.level.two && x > NET_X ? 1 : 0;
  if (!S.level.two || side === 0) S.players[side].pointer = clamp(x, 40, NET_X - 28);
  else S.players[1].pointer = clamp(x, NET_X + 28, W - 40);
  if (type === 'down') swing(side, y > H * 0.7);
}

const hudValues = () => [[S.level.two ? 'Player 1' : 'You', S.score[0]], [S.level.two ? 'Player 2' : S.level.rival, S.score[1]], ['Play to', S.level.points], ['Rally', S.hits]];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
function drawNight(c, time) {
  const sky = c.createLinearGradient(0, 0, 0, FLOOR);
  sky.addColorStop(0, '#0a1a33'); sky.addColorStop(1, '#2d5c86');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  c.fillStyle = '#eaf6ff';
  for (let i = 0; i < 40; i++) { c.globalAlpha = 0.3 + (i % 5) * 0.12; c.fillRect((i * 197) % W, (i * 83) % 230, 2, 2); }
  c.globalAlpha = 1;
  c.fillStyle = '#fff1c9'; circle(c, 690, 80, 30); c.fill();
  c.fillStyle = '#0d2140';
  for (let i = 0; i < 11; i++) c.fillRect(i * 78 - 10, 300 + (i * 47) % 90, 62, 260);
  c.fillStyle = '#ffcf5c';
  for (let i = 0; i < 44; i++) if ((i * 7) % 3 === 0) c.fillRect((i * 78 + (i % 4) * 14) % W, 400 + (i * 31) % 75, 6, 8);
  // A string of paper lanterns
  c.strokeStyle = '#061020'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 60); c.quadraticCurveTo(W / 2, 190, W, 60); c.stroke();
  for (let i = 1; i < 10; i++) {
    const u = i / 10;
    const x = u * W;
    const y = 60 + 260 * u * (1 - u) + 14 + (reduceMotion ? 0 : Math.sin(time * 1.5 + i) * 2);
    const col = ['#ff7a59', '#ffcf5c', '#2bb3a3'][i % 3];
    c.fillStyle = col; c.globalAlpha = 0.18; circle(c, x, y, 24); c.fill(); c.globalAlpha = 1;
    c.beginPath(); c.ellipse(x, y, 11, 14, 0, 0, Math.PI * 2); c.fill();
  }
  // The court
  c.fillStyle = '#16806f'; c.fillRect(0, FLOOR, W, H - FLOOR);
  c.fillStyle = '#1b9a84'; c.fillRect(LEFT_LINE, FLOOR, RIGHT_LINE - LEFT_LINE, 40);
  c.fillStyle = '#fff'; c.fillRect(LEFT_LINE, FLOOR, RIGHT_LINE - LEFT_LINE, 3);
  for (const x of [LEFT_LINE, NET_X - 70, NET_X + 70, RIGHT_LINE]) c.fillRect(x - 2, FLOOR, 4, 40);
  // The net
  c.strokeStyle = 'rgba(234,246,255,.45)'; c.lineWidth = 1;
  for (let y = NET_Y + 8; y < NET_Y + 90; y += 11) { c.beginPath(); c.moveTo(NET_X - 6, y); c.lineTo(NET_X + 6, y); c.stroke(); }
  for (const x of [-6, 0, 6]) { c.beginPath(); c.moveTo(NET_X + x, NET_Y); c.lineTo(NET_X + x, NET_Y + 90); c.stroke(); }
  c.fillStyle = '#c9d6df'; c.fillRect(NET_X - 3, NET_Y, 6, FLOOR - NET_Y);
  c.fillStyle = '#fff'; c.fillRect(NET_X - 8, NET_Y - 3, 16, 6);
}

function drawPlayer(c, p, color) {
  const d = dirOf(p);
  c.save();
  c.translate(p.x, FLOOR);
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 4, 26, 6, 0, 0, Math.PI * 2); c.fill();
  c.translate(0, p.y - FLOOR);
  c.scale(d, 1);
  const stride = p.y < FLOOR ? 10 : Math.sin(p.step) * 11;
  c.lineCap = 'round';
  c.strokeStyle = '#f2c6a0'; c.lineWidth = 9;
  c.beginPath(); c.moveTo(-6, -36); c.lineTo(-10 - stride, -3); c.moveTo(6, -36); c.lineTo(10 + stride, -3); c.stroke();
  c.fillStyle = color; roundRect(c, -15, -78, 30, 46, 12); c.fill();
  c.fillStyle = '#f2c6a0'; circle(c, 2, -93, 14); c.fill();
  c.fillStyle = color; c.fillRect(-12, -101, 28, 6);
  c.fillStyle = '#1a1024'; circle(c, 9, -93, 2.2); c.fill();
  // Racket arm: swings from behind the head to the front
  const a = p.swing > 0 ? -1.9 + (1 - Math.min(1, p.swing / 0.2)) * 2.4 : -0.7;
  c.translate(6, -68);
  c.rotate(a);
  c.strokeStyle = '#f2c6a0'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 0); c.lineTo(22, 0); c.stroke();
  c.strokeStyle = '#eaf6ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(22, 0); c.lineTo(38, 0); c.stroke();
  c.beginPath(); c.ellipse(51, 0, 14, 11, 0, 0, Math.PI * 2); c.stroke();
  c.restore();
}

function drawShuttle(c, x, y, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = '#fff';
  c.beginPath(); c.moveTo(3, -4); c.lineTo(-17, -12); c.lineTo(-17, 12); c.lineTo(3, 4); c.fill();
  c.strokeStyle = '#9db8cf'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(2, 0); c.lineTo(-17, -6); c.moveTo(2, 0); c.lineTo(-17, 6); c.moveTo(2, 0); c.lineTo(-17, 0); c.stroke();
  c.fillStyle = '#ff7a59'; circle(c, 5, 0, 5.5); c.fill();
  c.restore();
}

function drawGame(c, time) {
  drawNight(c, time);
  S.players.forEach((p) => drawPlayer(c, p, p.side === 0 ? '#ff7a59' : S.level.color));
  const s = S.shuttle;
  if (s) {
    drawShuttle(c, s.x, s.y, Math.atan2(s.vy, s.vx));
    if (s.y < -10) { c.fillStyle = '#ffcf5c'; c.beginPath(); c.moveTo(s.x, 8); c.lineTo(s.x - 9, 22); c.lineTo(s.x + 9, 22); c.fill(); }
  } else {
    const p = S.players[S.server];
    drawShuttle(c, p.x + dirOf(p) * 34, p.y - 74, Math.PI / 2);
  }
  c.textAlign = 'center';
  c.font = 'bold 44px ' + INFO.font; c.fillStyle = 'rgba(234,246,255,.9)';
  c.fillText(`${S.score[0]}   ${S.score[1]}`, NET_X, 52);
  c.font = 'bold 15px ' + INFO.font; c.fillStyle = '#ffcf5c';
  c.fillText(S.level.two ? 'Player 1' : 'You', NET_X - 110, 46);
  c.fillText(S.level.two ? 'Player 2' : S.level.rival, NET_X + 110, 46);
  c.font = 'bold 24px ' + INFO.font; c.fillStyle = '#fff';
  c.fillText(S.message, W / 2, 250);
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
// Two sets of keys: the second one belongs to player 2, and to you when you play alone
const keys = { left: false, right: false, up: false, drop: false, hit: false, left2: false, right2: false, up2: false, drop2: false, hit2: false };
const KEY_MAP = {
  a: 'left', d: 'right', w: 'up', s: 'drop', ' ': 'hit', f: 'hit',
  ArrowLeft: 'left2', ArrowRight: 'right2', ArrowUp: 'up2', ArrowDown: 'drop2', Enter: 'hit2',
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
