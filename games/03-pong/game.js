/* =========================================================
   PONG: Game 03 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas compared with Snake:
     - VELOCITY: things move a distance per SECOND, scaled by dt
     - Circle-vs-rectangle COLLISION, with SUB-STEPS so a fast
       ball can never skip through a paddle
     - The bounce ANGLE depends on where the ball hits the paddle
     - A fixed "virtual" resolution (800 × 500) scaled to any screen
     - A computer opponent that PREDICTS where the ball will go
     - Held keys (keydown + keyup) and multi-touch

   How this file is organised:
     1. Constants
     2. Game state
     3. Match flow     (start, serve, points, winning)
     4. Physics        (paddles, ball, collisions)
     5. CPU opponent
     6. Sound effects
     7. Drawing
     8. Input
     9. User interface
    10. Level mode     (50 levels: see section 10)
    11. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   All sizes are in "table units": the table is always 800 × 500,
   and the drawing code scales it to fit the screen.
   ========================================================= */

const W = 800;
const H = 500;

const PADDLE_W = 14;
const PADDLE_H = 90;
const PADDLE_MARGIN = 28;        // gap between a paddle and its end of the table
const PADDLE_SPEED = 560;        // units per second (keyboard)
const PADDLE_FOLLOW_SPEED = 1500; // when following the mouse / a finger

const BALL_R = 8;
const BALL_START_SPEED = 380;    // units per second
const BALL_MAX_SPEED = 950;
const BALL_SPEED_UP = 1.06;      // +6% on every paddle hit
const MAX_BOUNCE_ANGLE = Math.PI * 0.3; // 54° when hitting the paddle's very edge

const SERVE_DELAY = 1.1;         // seconds before the ball is served

// How good the CPU is:
//   speed    top paddle speed          error    how far off it aims (random, ±)
//   reaction seconds between "looks"   predict  works out bounces off the edges
//   wake     how far across the table (0..1) the ball must come before it reacts
const AI_LEVELS = {
  easy:   { speed: 320, error: 30, reaction: 0.22, predict: false, wake: 0.45 },
  normal: { speed: 320, error: 45, reaction: 0.12, predict: true,  wake: 0.45 },
  hard:   { speed: 380, error: 40, reaction: 0.06, predict: true,  wake: 0.3 }
};

const COLORS = {
  table: '#12355b',
  tableDark: '#0d2a4a',
  line: 'rgba(233, 241, 255, 0.85)',
  net: 'rgba(233, 241, 255, 0.35)',
  left: '#ff6b57',
  right: '#3ddc97',
  ball: '#ffd84d',
  score: 'rgba(233, 241, 255, 0.16)'
};

const STORAGE_KEY = 'my-game-collection.pong.v1';

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

/* =========================================================
   2. GAME STATE
   ========================================================= */

function makePaddle(x, color) {
  return {
    x: x,                     // left edge
    y: (H - PADDLE_H) / 2,    // top edge
    h: PADDLE_H,
    score: 0,
    color: color,
    targetY: null,            // where the mouse/finger wants the paddle's centre
    flash: 0                  // glows for a moment after hitting the ball
  };
}

const state = {
  phase: 'menu',         // 'menu' | 'serve' | 'playing' | 'paused' | 'over'
  pausedFrom: null,      // which phase to return to after a pause

  mode: 'cpu',           // 'cpu' or 'pvp'
  difficulty: 'normal',
  target: 7,             // points needed to win
  soundOn: true,

  left: makePaddle(PADDLE_MARGIN, COLORS.left),
  right: makePaddle(W - PADDLE_MARGIN - PADDLE_W, COLORS.right),
  ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, speed: BALL_START_SPEED },
  trail: [],             // recent ball positions, for the motion trail

  serveTimer: 0,
  serveDirection: 1,     // +1 = towards the right player, -1 = towards the left
  rally: 0,              // hits in the current rally
  longestRally: 0,
  winner: null,

  ai: { timer: 0, aimY: H / 2, error: 0 },

  shake: 0,              // seconds of screen shake left
  goalFlash: 0           // seconds of white flash left
};

let particles = [];
let overTimer = null;
const keysDown = new Set(); // keys currently held

/* =========================================================
   3. MATCH FLOW
   ========================================================= */

function startMatch() {
  clearTimeout(overTimer);
  run = null;
  goalLine.hidden = true;
  state.left = makePaddle(PADDLE_MARGIN, COLORS.left);
  state.right = makePaddle(W - PADDLE_MARGIN - PADDLE_W, COLORS.right);
  state.longestRally = 0;
  state.winner = null;
  particles = [];
  hideAllOverlays();
  canvas.focus({ preventScroll: true });
  // The very first serve goes in a random direction
  prepareServe(Math.random() < 0.5 ? 1 : -1);
}

// Put the ball in the middle and wait a moment before serving
function prepareServe(direction) {
  state.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, speed: BALL_START_SPEED };
  state.trail = [];
  state.serveDirection = direction;
  state.serveTimer = SERVE_DELAY;
  state.rally = 0;
  state.phase = 'serve';
  state.ai.error = 0;
}

function serveBall() {
  // A random angle between -25° and +25°, so serves aren't all identical
  const angle = (Math.random() * 2 - 1) * (Math.PI * 25 / 180);
  const ball = state.ball;
  ball.vx = Math.cos(angle) * ball.speed * state.serveDirection;
  ball.vy = Math.sin(angle) * ball.speed;
  state.phase = 'playing';
  playSound('serve');
}

// Called when the ball leaves the table on one side
function scorePoint(scorer) {
  scorer.score += 1;
  state.longestRally = Math.max(state.longestRally, state.rally);
  state.shake = 0.3;
  state.goalFlash = 0.25;

  if (scorer.score >= state.target) {
    endMatch(scorer);
    return;
  }
  playSound('point');
  // Serve towards the player who just lost the point
  prepareServe(scorer === state.left ? 1 : -1);
}

function endMatch(winner) {
  state.phase = 'over';
  state.winner = winner;
  const humanLost = state.mode === 'cpu' && winner === state.right;
  playSound(humanLost ? 'lose' : 'win');
  if (!humanLost) spawnBurst(W / 2, H / 2, winner.color, 60);
  overTimer = setTimeout(showGameOver, 1000);
}

function togglePause() {
  if (state.phase === 'serve' || state.phase === 'playing') {
    state.pausedFrom = state.phase;
    state.phase = 'paused';
    keysDown.clear();
    pauseOverlay.hidden = false;
    document.getElementById('resume-btn').focus({ preventScroll: true });
    playSound('click');
  } else if (state.phase === 'paused') {
    state.phase = state.pausedFrom;
    pauseOverlay.hidden = true;
    canvas.focus({ preventScroll: true });
    playSound('click');
  }
}

/* =========================================================
   4. PHYSICS
   Every update gets dt = seconds since the last frame (e.g. 0.016).
   distance = speed × time, so movement is the same at any frame rate.
   ========================================================= */

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function update(dt) {
  if (run) { updateRun(dt); return; }

  if (state.phase === 'serve' || state.phase === 'playing') {
    updateLeftPaddle(dt);
    if (state.mode === 'cpu') updateCpu(dt);
    else updateRightPaddleHuman(dt);
  }

  if (state.phase === 'serve') {
    state.serveTimer -= dt;
    if (state.serveTimer <= 0) serveBall();
  } else if (state.phase === 'playing') {
    moveBall(dt);
  }

  // Effects keep running (except while paused)
  if (state.phase !== 'paused') {
    state.left.flash = Math.max(0, state.left.flash - dt);
    state.right.flash = Math.max(0, state.right.flash - dt);
    state.shake = Math.max(0, state.shake - dt);
    state.goalFlash = Math.max(0, state.goalFlash - dt);
    updateParticles(dt);
  }
}

// Moves a paddle by keyboard direction (-1 up, +1 down, 0 none),
// or towards its targetY (mouse / touch) if no key is held.
function movePaddle(paddle, direction, dt, followSpeed) {
  if (direction !== 0) {
    paddle.y += direction * PADDLE_SPEED * dt;
    paddle.targetY = null; // keyboard takes over from the mouse
  } else if (paddle.targetY !== null) {
    const wanted = paddle.targetY - paddle.h / 2;
    const maxStep = (followSpeed || PADDLE_FOLLOW_SPEED) * dt;
    paddle.y += clamp(wanted - paddle.y, -maxStep, maxStep);
  }
  paddle.y = clamp(paddle.y, 0, H - paddle.h); // stay on the table
}

function keyDirection(upKeys, downKeys) {
  let direction = 0;
  if (upKeys.some(function (k) { return keysDown.has(k); })) direction -= 1;
  if (downKeys.some(function (k) { return keysDown.has(k); })) direction += 1;
  return direction;
}

function updateLeftPaddle(dt) {
  // In 1-player mode the arrow keys also control the left paddle
  const up = state.mode === 'cpu' ? ['w', 'arrowup'] : ['w'];
  const down = state.mode === 'cpu' ? ['s', 'arrowdown'] : ['s'];
  movePaddle(state.left, keyDirection(up, down), dt);
}

function updateRightPaddleHuman(dt) {
  movePaddle(state.right, keyDirection(['arrowup'], ['arrowdown']), dt);
}

function moveBall(dt) {
  const ball = state.ball;

  // SUB-STEPS: a fast ball can travel ~16 units in one frame, more than
  // a paddle is wide. Moving it in small pieces (max 4 units each) means
  // we can't "miss" a collision by jumping over the paddle.
  const distance = Math.hypot(ball.vx, ball.vy) * dt;
  const steps = Math.max(1, Math.ceil(distance / 4));
  const stepDt = dt / steps;
  let hitWall = false;

  for (let i = 0; i < steps; i++) {
    ball.x += ball.vx * stepDt;
    ball.y += ball.vy * stepDt;

    // Top and bottom edges: reflect the vertical speed
    if (ball.y - BALL_R < 0) {
      ball.y = BALL_R;
      ball.vy = Math.abs(ball.vy);
      hitWall = true;
    } else if (ball.y + BALL_R > H) {
      ball.y = H - BALL_R;
      ball.vy = -Math.abs(ball.vy);
      hitWall = true;
    }

    // Paddles: only check the paddle the ball is moving towards
    if (ball.vx < 0 && ballHitsPaddle(state.left) && ball.x > state.left.x + PADDLE_W / 2) {
      bounceOffPaddle(state.left, 1);
    } else if (ball.vx > 0 && ballHitsPaddle(state.right) && ball.x < state.right.x + PADDLE_W / 2) {
      bounceOffPaddle(state.right, -1);
    }

    // Off the table: a point for the other side
    if (ball.x < -BALL_R * 2) {
      scorePoint(state.right);
      return;
    }
    if (ball.x > W + BALL_R * 2) {
      scorePoint(state.left);
      return;
    }
  }

  if (hitWall) playSound('wall');

  // Remember recent positions for the motion trail
  state.trail.push({ x: ball.x, y: ball.y });
  if (state.trail.length > 12) state.trail.shift();
}

// CIRCLE vs RECTANGLE collision:
// find the point of the rectangle closest to the circle's centre;
// if that point is closer than the radius, they overlap.
function ballHitsPaddle(paddle, ball = state.ball) {
  const closestX = clamp(ball.x, paddle.x, paddle.x + PADDLE_W);
  const closestY = clamp(ball.y, paddle.y, paddle.y + paddle.h);
  const dx = ball.x - closestX;
  const dy = ball.y - closestY;
  return dx * dx + dy * dy <= BALL_R * BALL_R;
}

// direction: +1 to send the ball right, -1 to send it left
function bounceOffPaddle(paddle, direction) {
  const ball = state.ball;

  // Where did it hit? -1 = top edge, 0 = centre, +1 = bottom edge
  const paddleCentre = paddle.y + PADDLE_H / 2;
  const hitPosition = clamp((ball.y - paddleCentre) / (PADDLE_H / 2), -1, 1);
  const angle = hitPosition * MAX_BOUNCE_ANGLE;

  ball.speed = Math.min(BALL_MAX_SPEED, ball.speed * BALL_SPEED_UP);
  ball.vx = Math.cos(angle) * ball.speed * direction;
  ball.vy = Math.sin(angle) * ball.speed;

  // Push the ball out of the paddle so it can't hit twice
  ball.x = direction === 1 ? paddle.x + PADDLE_W + BALL_R : paddle.x - BALL_R;

  paddle.flash = 0.18;
  state.rally += 1;
  spawnBurst(ball.x, ball.y, paddle.color, 10);
  playSound('paddle');

  // The CPU picks a new small "mistake" every time the ball comes back
  const level = AI_LEVELS[state.difficulty];
  state.ai.error = (Math.random() * 2 - 1) * level.error;
  state.ai.timer = 0;
}

/* =========================================================
   5. CPU OPPONENT
   The CPU plays like a person: it only looks at the ball every
   `reaction` seconds, it has a top speed, and it aims a little
   wrong (`error`). Better levels PREDICT where the ball will
   arrive, including bounces off the top and bottom edges.
   ========================================================= */

function predictBallY() {
  const ball = state.ball;
  const paddleFace = state.right.x - BALL_R;
  if (ball.vx <= 0) return H / 2;

  const time = (paddleFace - ball.x) / ball.vx;
  let y = ball.y + ball.vy * time;

  // "Unfold" the bounces: the ball moves inside a band from BALL_R to H - BALL_R
  const top = BALL_R;
  const span = H - 2 * BALL_R;
  y -= top;
  const period = span * 2;
  y = ((y % period) + period) % period; // keep it in 0 .. period
  if (y > span) y = period - y;         // the second half is a mirror image
  return y + top;
}

function updateCpu(dt) {
  const level = AI_LEVELS[state.difficulty];
  const ai = state.ai;
  const ball = state.ball;

  // Look at the ball only every `reaction` seconds
  ai.timer -= dt;
  if (ai.timer <= 0) {
    ai.timer = level.reaction;
    if (state.phase === 'playing' && ball.vx > 0) {
      // Ball coming: react once it has crossed the "wake" line
      if (ball.x > level.wake * W) {
        ai.aimY = (level.predict ? predictBallY() : ball.y) + ai.error;
      }
    } else {
      ai.aimY = H / 2; // ball going away: drift back to the middle
    }
  }

  const paddle = state.right;
  const centre = paddle.y + PADDLE_H / 2;
  const difference = ai.aimY - centre;
  if (Math.abs(difference) > 4) {
    const maxStep = level.speed * dt;
    paddle.y += clamp(difference, -maxStep, maxStep);
  }
  paddle.y = clamp(paddle.y, 0, H - PADDLE_H);
}

/* =========================================================
   6. SOUND EFFECTS
   ========================================================= */

let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, delay, duration, type, volume, endFreq) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

const SOUNDS = {
  paddle: function () { tone(480 + Math.min(state.rally, 20) * 12, 0, 0.07, 'square', 0.06); },
  wall:   function () { tone(260, 0, 0.05, 'square', 0.04); },
  serve:  function () { tone(700, 0, 0.06, 'triangle', 0.08); },
  point:  function () { tone(400, 0, 0.3, 'sawtooth', 0.05, 120); },
  win:    function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.1, 0.16, 'square', 0.05); }); },
  lose:   function () { [440, 370, 311, 262].forEach(function (f, i) { tone(f, i * 0.14, 0.22, 'triangle', 0.1); }); },
  click:  function () { tone(900, 0, 0.04, 'square', 0.03); }
};

function playSound(name) {
  if (!state.soundOn) return;
  try { SOUNDS[name](); } catch (error) { /* sound is optional */ }
}

/* =========================================================
   7. DRAWING
   ========================================================= */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let scale = 1; // screen pixels per table unit

// The canvas always shows the 800 × 500 table, scaled to its CSS size
function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const cssWidth = canvas.getBoundingClientRect().width || W;
  scale = cssWidth / W;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssWidth * H / W * dpr);
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}

function draw(now) {
  ctx.save();
  if (state.shake > 0 && !reducedMotion) {
    const strength = state.shake * 20;
    ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
  }

  drawTable();
  if (run) {
    drawRun(now);
  } else {
    drawScores();
    drawPaddle(state.left);
    drawPaddle(state.right);
    drawBall(now);
  }
  drawParticles();

  if (state.goalFlash > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, ' + (state.goalFlash * 0.6) + ')';
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }
  ctx.restore();
}

function drawTable() {
  // Table surface with a soft spotlight in the middle
  const gradient = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.65);
  gradient.addColorStop(0, '#1a4a7a');
  gradient.addColorStop(1, COLORS.tableDark);
  ctx.fillStyle = gradient;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // White boundary line
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // Thin centre line along the table
  ctx.strokeStyle = 'rgba(233, 241, 255, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, H / 2);
  ctx.lineTo(W - 10, H / 2);
  ctx.stroke();

  // The net: a dashed line across the middle
  ctx.strokeStyle = COLORS.net;
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(W / 2, 14);
  ctx.lineTo(W / 2, H - 14);
  ctx.stroke();
  ctx.setLineDash([]);
}

function playerName(paddle) {
  if (state.mode === 'cpu') return paddle === state.left ? 'YOU' : 'CPU';
  return paddle === state.left ? 'P1' : 'P2';
}

function drawScores() {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.score;
  ctx.font = 'italic 700 120px Impact, "Arial Narrow Bold", "DejaVu Sans Condensed", sans-serif';
  ctx.fillText(String(state.left.score), W / 2 - 110, 28);
  ctx.fillText(String(state.right.score), W / 2 + 110, 28);

  ctx.font = '700 16px "Segoe UI", Ubuntu, "DejaVu Sans", Arial, sans-serif';
  ctx.fillStyle = COLORS.left;
  ctx.fillText(playerName(state.left), W / 2 - 110, 160);
  ctx.fillStyle = COLORS.right;
  ctx.fillText(playerName(state.right), W / 2 + 110, 160);

  ctx.fillStyle = 'rgba(233, 241, 255, 0.35)';
  ctx.font = '700 12px "Segoe UI", Ubuntu, "DejaVu Sans", Arial, sans-serif';
  ctx.fillText('FIRST TO ' + state.target, W / 2, H - 34);
}

function roundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPaddle(paddle) {
  ctx.save();
  ctx.shadowColor = paddle.color;
  ctx.shadowBlur = 12 + paddle.flash * 160; // glows brightly right after a hit
  ctx.fillStyle = paddle.flash > 0 ? '#ffffff' : paddle.color;
  roundedRect(paddle.x, paddle.y, PADDLE_W, paddle.h, 6);
  ctx.fill();
  ctx.restore();
}

function drawBall(now) {
  const ball = state.ball;
  if (state.phase === 'over') return;

  // Motion trail: older positions are smaller and more transparent
  for (let i = 0; i < state.trail.length; i++) {
    const t = (i + 1) / state.trail.length;
    ctx.globalAlpha = t * 0.35;
    ctx.fillStyle = COLORS.ball;
    ctx.beginPath();
    ctx.arc(state.trail[i].x, state.trail[i].y, BALL_R * t, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // While waiting to serve, the ball pulses and arrows show the direction
  let radius = BALL_R;
  if (state.phase === 'serve' || (state.phase === 'paused' && state.pausedFrom === 'serve')) {
    radius = BALL_R * (1 + Math.sin(now / 90) * 0.15);
    ctx.fillStyle = 'rgba(255, 216, 77, 0.7)';
    for (let i = 1; i <= 3; i++) {
      const x = ball.x + state.serveDirection * (16 + i * 12);
      ctx.beginPath();
      ctx.moveTo(x, ball.y - 6);
      ctx.lineTo(x + state.serveDirection * 7, ball.y);
      ctx.lineTo(x, ball.y + 6);
      ctx.closePath();
      ctx.globalAlpha = 0.25 + 0.25 * i * ((Math.sin(now / 150 - i) + 1) / 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.shadowColor = COLORS.ball;
  ctx.shadowBlur = 18;
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- Particles ---

function spawnBurst(x, y, color, count) {
  if (reducedMotion) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 260;
    particles.push({
      x: x, y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.3 + Math.random() * 0.4,
      color: Math.random() < 0.3 ? '#ffffff' : color
    });
  }
}

function updateParticles(dt) {
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= dt;
  }
  particles = particles.filter(function (p) { return p.life > 0; });
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, p.life * 2.5);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}

// --- The game loop ---

let lastFrameTime = performance.now();

function gameLoop(now) {
  // dt in seconds, capped so a frozen tab doesn't teleport the ball
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  update(dt);
  draw(now);
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   8. INPUT
   ========================================================= */

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

const GAME_KEYS = ['w', 's', 'arrowup', 'arrowdown'];

document.addEventListener('keydown', function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();

  // Held movement keys are remembered until keyup
  if (GAME_KEYS.includes(key)) {
    if (state.phase === 'serve' || state.phase === 'playing') {
      keysDown.add(key);
      event.preventDefault();
    }
    return;
  }

  if (key === 'm') { toggleSound(); return; }
  if (key === 'escape') { openMenu(); return; }

  if (key === 'p' || key === ' ') {
    if (key === ' ' && isInteractiveElement(event.target) && state.phase !== 'paused') return;
    if (state.phase === 'serve' || state.phase === 'playing' || state.phase === 'paused') {
      event.preventDefault();
      togglePause();
    }
    return;
  }

  if (key === 'r') {
    if (state.phase !== 'menu' && state.phase !== 'levels') { playSound('click'); restart(); }
    return;
  }

  if (key === 'enter' && !isInteractiveElement(event.target)) {
    if (state.phase === 'menu') startFromMenu();
    else if (state.phase === 'over' && !gameOverOverlay.hidden) startMatch();
    else if (state.phase === 'over' && !resultOverlay.hidden) advanceFromResult();
  }
});

document.addEventListener('keyup', function (event) {
  keysDown.delete(event.key.toLowerCase());
});

// If the window loses focus, keyup events are lost: forget held keys, and pause
window.addEventListener('blur', function () {
  keysDown.clear();
  if (state.phase === 'serve' || state.phase === 'playing') togglePause();
});

// --- Mouse and touch ---
// Convert a pointer position to table units
function tablePoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H
  };
}

function handlePointer(event) {
  if (state.phase !== 'serve' && state.phase !== 'playing') return;
  // A mouse only steers while hovering; touch and pen steer while pressed
  if (event.pointerType !== 'mouse' && event.buttons === 0) return;
  const point = tablePoint(event);
  // In 2-player mode each half of the table belongs to one player
  const paddle = !run && state.mode === 'pvp' && point.x > W / 2 ? state.right : state.left;
  if (run) steerLevel(point.y);
  else paddle.targetY = point.y;
}

canvas.addEventListener('pointerdown', handlePointer);
canvas.addEventListener('pointermove', handlePointer);

/* =========================================================
   9. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const pauseOverlay = document.getElementById('pause');
const gameOverOverlay = document.getElementById('gameover');
const soundButton = document.getElementById('sound-btn');
const difficultyGroup = document.getElementById('difficulty-group');

function hideAllOverlays() {
  menuOverlay.hidden = true;
  pauseOverlay.hidden = true;
  gameOverOverlay.hidden = true;
  resultOverlay.hidden = true;
  levelScreen.hidden = true;
}

function showGameOver() {
  overTimer = null;
  const winner = state.winner;
  let text;
  if (state.mode === 'cpu') text = winner === state.left ? 'You Win!' : 'CPU Wins';
  else text = (winner === state.left ? 'Player 1' : 'Player 2') + ' Wins!';
  document.getElementById('winner-text').textContent = text;
  document.getElementById('final-score').textContent = state.left.score + ' – ' + state.right.score;
  document.getElementById('rally-text').textContent = 'Longest rally: ' + state.longestRally + ' hits';
  gameOverOverlay.hidden = false;
  document.getElementById('again-btn').focus({ preventScroll: true });
}

function openMenu() {
  clearTimeout(overTimer);
  run = null;
  goalLine.hidden = true;
  state.phase = 'menu';
  keysDown.clear();
  hideAllOverlays();
  menuOverlay.hidden = false;
  syncMenuWithState();
  document.getElementById('start-btn').focus({ preventScroll: true });
}

function syncMenuWithState() {
  document.querySelector('input[name="mode"][value="' + state.mode + '"]').checked = true;
  document.querySelector('input[name="difficulty"][value="' + state.difficulty + '"]').checked = true;
  document.querySelector('input[name="target"][value="' + state.target + '"]').checked = true;
  difficultyGroup.hidden = state.mode !== 'cpu';
}

function startFromMenu() {
  state.mode = document.querySelector('input[name="mode"]:checked').value;
  state.difficulty = document.querySelector('input[name="difficulty"]:checked').value;
  state.target = Number(document.querySelector('input[name="target"]:checked').value);
  saveSettings();
  playSound('click');
  startMatch();
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  saveSettings();
  playSound('click');
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      mode: state.mode, difficulty: state.difficulty, target: state.target, soundOn: state.soundOn
    }));
  } catch (error) { /* storage blocked: fine */ }
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return;
    if (saved.mode === 'cpu' || saved.mode === 'pvp') state.mode = saved.mode;
    if (AI_LEVELS[saved.difficulty]) state.difficulty = saved.difficulty;
    if ([5, 7, 11].includes(saved.target)) state.target = saved.target;
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
  } catch (error) { /* start fresh */ }
}

document.getElementById('start-btn').addEventListener('click', startFromMenu);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('again-btn').addEventListener('click', function () { playSound('click'); startMatch(); });
document.getElementById('menu-btn').addEventListener('click', openMenu);
document.getElementById('menu-btn-2').addEventListener('click', openMenu);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('restart-btn').addEventListener('click', function () {
  playSound('click');
  if (state.phase === 'menu') startFromMenu();
  else if (state.phase !== 'levels') restart();
});
soundButton.addEventListener('click', toggleSound);

document.querySelectorAll('input[name="mode"]').forEach(function (radio) {
  radio.addEventListener('change', function () { difficultyGroup.hidden = radio.value !== 'cpu'; });
});

/* =========================================================
   10. LEVEL MODE
   50 levels. A level is plain data: a goal, an opponent (or a
   solid wall) and a set of mechanics. All the moving parts are a
   function of the level clock, so a level always behaves the same
   way and the ball's path can be worked out in advance.
   ========================================================= */

const PROGRESS_KEY = 'retroverse:pong';

const TIERS = [
  ['Beginner', 1, 6], ['Easy', 7, 12], ['Normal', 13, 18], ['Advanced', 19, 25],
  ['Expert', 26, 31], ['Master', 32, 37], ['Challenge', 38, 43], ['Ultimate', 44, 50]
];

// Opponents, weakest first. Level without `cpu` = practice against a wall.
const RIVALS = [
  { name: 'Rookie',   speed: 150, error: 70, reaction: 0.3,  predict: false },
  { name: 'Clubber',  speed: 210, error: 55, reaction: 0.2,  predict: false },
  { name: 'Regular',  speed: 270, error: 45, reaction: 0.14, predict: true },
  { name: 'Ace',      speed: 320, error: 40, reaction: 0.1,  predict: true },
  { name: 'Champion', speed: 370, error: 32, reaction: 0.07, predict: true }
];

// Small builders that keep the level list readable
const box = (x, y, w, h, extra) => Object.assign({ x, y, w, h }, extra);      // solid block
const bump = (x, y, r, extra) => Object.assign({ x, y, r }, extra);           // round bumper
const star = (x, y, extra) => Object.assign({ x, y, r: 20, hp: 1 }, extra);   // ball passes through
const brick = (x, y, hp, extra) => Object.assign({ x, y, r: 24, hp: hp || 1, solid: true }, extra);
const portal = (ax, ay, bx, by) => [{ x: ax, y: ay }, { x: bx, y: by }];
const well = (x, y, power) => ({ x, y, power });                               // power < 0 pushes away
const pad = (x, y, w, h, factor) => ({ x, y, w, h, factor });                  // speeds up / slows down
const move = (amp, rate, phase) => ({ amp, rate, phase: phase || 0 });         // slides up and down

// goal: win (score N points) · rally (N returns in a row) · targets (clear them all)
//       survive (last N seconds). lives = misses that end the level.
const CAMPAIGN = [
  // Beginner
  { name: 'First Serve', goal: 'win', n: 2, cpu: 0, p: 150, speed: 300 },
  { name: 'Wall Practice', goal: 'rally', n: 5, p: 130, speed: 320 },
  { name: 'Star Catch', goal: 'targets', items: [star(560, 130), star(560, 370), star(680, 250)], p: 130, speed: 340 },
  { name: 'First Rival', goal: 'win', n: 3, cpu: 1 },
  { name: 'Hold On', goal: 'survive', n: 20, cpu: 2, p: 120, speed: 340 },
  { name: 'Knock Them Down', goal: 'targets', items: [brick(720, 90), brick(720, 195), brick(720, 305), brick(720, 410)], p: 120 },
  // Easy
  { name: 'The Post', goal: 'win', n: 3, cpu: 1, blocks: [box(388, 210, 24, 80)] },
  { name: 'Bumper', goal: 'targets', bumpers: [bump(400, 250, 40)], items: [star(540, 80), star(540, 420), star(680, 140), star(680, 360)] },
  { name: 'Crosswind', goal: 'rally', n: 7, wind: 130 },
  { name: 'The Giant', goal: 'win', n: 3, cpu: 1, c: 170 },
  { name: 'One Two Three', goal: 'targets', items: [star(520, 120, { order: 1 }), star(660, 380, { order: 2 }), star(600, 250, { order: 3 })] },
  { name: 'Turbo Lane', goal: 'win', n: 3, cpu: 2, pads: [pad(300, 180, 200, 140, 1.7)] },
  // Normal
  { name: 'Sliding Door', goal: 'win', n: 4, cpu: 2, blocks: [box(388, 200, 24, 110, move(170, 1.4))] },
  { name: 'Portals', goal: 'rally', n: 8, portals: portal(520, 90, 280, 410) },
  { name: 'No Walls', goal: 'win', n: 4, cpu: 2, wrap: true },
  { name: 'Hard Shells', goal: 'targets', items: [brick(700, 130, 2), brick(700, 250, 2), brick(700, 370, 2)] },
  { name: 'Double Trouble', goal: 'survive', n: 30, cpu: 1, balls: 2, speed: 320, p: 120 },
  { name: 'Slim Bat', goal: 'win', n: 4, cpu: 2, p: 62 },
  // Advanced
  { name: 'Black Hole', goal: 'targets', wells: [well(400, 250, 700)], items: [star(620, 80), star(620, 420), star(720, 250), star(500, 140)] },
  { name: 'Fog Bank', goal: 'win', n: 4, cpu: 2, fog: [300, 500] },
  { name: 'Melting Bat', goal: 'rally', n: 10, shrink: 7, p: 130 },
  { name: 'Keyhole', goal: 'win', n: 4, cpu: 2, blocks: [box(390, 0, 20, 160), box(390, 340, 20, 160)] },
  { name: 'The Keeper', goal: 'win', n: 4, cpu: 1, blocks: [box(660, 205, 16, 90, move(180, 2))] },
  { name: 'Gusty Day', goal: 'rally', n: 10, wind: 260, gust: 1.3 },
  { name: 'Curveball', goal: 'win', n: 4, cpu: 2, curve: 220 },
  // Expert
  { name: 'Pinball', goal: 'win', n: 5, cpu: 2, bumpers: [bump(400, 110, 30), bump(330, 250, 30), bump(400, 390, 30)] },
  { name: 'Moving Marks', goal: 'targets', items: [brick(580, 250, 1, move(190, 1.2)), brick(660, 250, 1, move(190, 1.7, 2)), brick(720, 250, 1, move(190, 0.9, 4))] },
  { name: 'Repulsor', goal: 'win', n: 5, cpu: 3, wells: [well(400, 250, -650)] },
  { name: 'Heavy Arm', goal: 'survive', n: 40, cpu: 2, follow: 430, speed: 360, p: 110 },
  { name: 'Count to Five', goal: 'targets', wind: 110, items: [star(480, 100, { order: 1 }), star(700, 400, { order: 2 }), star(700, 100, { order: 3 }), star(480, 400, { order: 4 }), star(600, 250, { order: 5 })] },
  { name: 'The Ace', goal: 'win', n: 5, cpu: 3, speed: 420 },
  // Master
  { name: 'Mirror World', goal: 'win', n: 3, cpu: 2, mirror: true },
  { name: 'Juggler', goal: 'survive', n: 40, cpu: 1, balls: 3, speed: 290, p: 130 },
  { name: 'Wormhole Gallery', goal: 'targets', portals: portal(450, 420, 620, 90), bumpers: [bump(560, 250, 34)], items: [brick(720, 120), brick(720, 380), star(470, 100), star(690, 250)] },
  { name: 'Mud and Ice', goal: 'win', n: 5, cpu: 3, pads: [pad(150, 0, 180, 250, 0.55), pad(150, 250, 180, 250, 1.6), pad(470, 0, 180, 250, 1.6), pad(470, 250, 180, 250, 0.55)] },
  { name: 'Citadel', goal: 'targets', items: [brick(720, 250, 3), brick(650, 180, 2), brick(650, 320, 2), brick(580, 250, 1, move(120, 1.5))] },
  { name: 'Marathon', goal: 'rally', n: 20, shrink: 3, p: 130, wrap: true },
  // Challenge
  { name: 'Sudden Death', goal: 'win', n: 3, cpu: 3, lives: 1 },
  { name: 'Storm Front', goal: 'win', n: 4, cpu: 3, fog: [330, 470], wind: 200, gust: 1.8 },
  { name: 'Star Maze', goal: 'targets', wrap: true, portals: portal(400, 60, 400, 440), blocks: [box(560, 180, 20, 140)], items: [star(680, 250, { order: 1 }), star(500, 250, { order: 2 }), star(690, 70, { order: 3 }), star(690, 430, { order: 4 })] },
  { name: 'Two Keepers', goal: 'win', n: 5, cpu: 2, blocks: [box(560, 205, 16, 90, move(190, 1.6)), box(660, 205, 16, 90, move(190, 2.3, 3))] },
  { name: 'Twin Duel', goal: 'win', n: 6, cpu: 3, balls: 2, speed: 340, lives: 5 },
  { name: 'Eclipse', goal: 'rally', n: 12, fog: [180, 620], blocks: [box(520, 210, 20, 80, move(150, 1.1))] },
  // Ultimate
  { name: 'Binary Stars', goal: 'targets', wells: [well(400, 130, 600), well(400, 370, 600)], items: [brick(720, 250, 2), star(560, 250), star(400, 250), star(660, 80), star(660, 420)] },
  { name: 'Orbit', goal: 'win', n: 5, cpu: 3, bumpers: [bump(300, 250, 28, move(180, 2)), bump(500, 250, 28, move(180, 2, Math.PI))] },
  { name: 'Upside Down', goal: 'survive', n: 45, cpu: 2, mirror: true, wind: 170, gust: 1, speed: 340 },
  { name: 'Triple Strike', goal: 'targets', balls: 3, speed: 300, p: 130, lives: 5, items: [brick(720, 70, 2), brick(720, 160, 2), brick(720, 250, 2), brick(720, 340, 2), brick(720, 430, 2)] },
  { name: 'Spin Doctor', goal: 'win', n: 5, cpu: 4, curve: 300, blocks: [box(390, 0, 20, 130), box(390, 370, 20, 130)] },
  { name: 'Title Defence', goal: 'win', n: 6, cpu: 3, blocks: [box(620, 210, 16, 80, move(160, 1.8))], lives: 5 },
  { name: 'Grand Final', goal: 'win', n: 7, cpu: 4, c: 110, p: 80, lives: 4, speed: 420, curve: 160, portals: portal(330, 80, 470, 420), bumpers: [bump(400, 250, 34, move(120, 1.3))], pads: [pad(560, 190, 110, 120, 1.5)] }
];

let run = null;        // the level being played, or null
let lastResult = null; // { n, won, stars }

const resultOverlay = document.getElementById('result');
const levelScreen = document.getElementById('levels');
const goalLine = document.getElementById('goal-line');

// --- Saved progress ---

function readProgress() {
  const fresh = { version: 1, unlocked: 1, levels: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY));
    if (saved && saved.levels) {
      fresh.levels = saved.levels;
      fresh.unlocked = clamp(Math.floor(saved.unlocked) || 1, 1, CAMPAIGN.length);
    }
  } catch (error) { /* start fresh */ }
  return fresh;
}

function writeProgress(n, stars, seconds) {
  const progress = readProgress();
  const old = progress.levels[n] || { stars: 0, best: null };
  progress.levels[n] = {
    stars: Math.max(old.stars, stars),
    best: old.best === null ? seconds : Math.min(old.best, seconds) // fastest win
  };
  progress.unlocked = Math.max(progress.unlocked, Math.min(CAMPAIGN.length, n + 1));
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch (error) { /* storage blocked */ }
}

// --- Level flow ---

function makeRun(n) {
  const level = CAMPAIGN[n - 1];
  const copy = function (list) { return (list || []).map(function (o) { return Object.assign({}, o); }); };
  const r = {
    n: n,
    goal: level.goal,
    t: 0,
    rally: 0,
    points: 0,
    misses: 0,
    lives: level.lives || 3,
    speed: level.speed || BALL_START_SPEED,
    rival: level.cpu === undefined ? null : RIVALS[level.cpu],
    ai: { timer: 0, aimY: H / 2, error: 0 },
    wind: level.wind || 0, gust: level.gust || 0, curve: level.curve || 0,
    wrap: !!level.wrap, fog: level.fog || null,
    blocks: copy(level.blocks), bumpers: copy(level.bumpers), items: copy(level.items),
    portals: copy(level.portals), wells: copy(level.wells), pads: copy(level.pads),
    balls: []
  };
  for (let i = 0; i < (level.balls || 1); i++) r.balls.push(newBall(r, SERVE_DELAY + i * 1.3));
  return r;
}

// A ball waiting in the middle; it is served after `wait` seconds
function newBall(r, wait) {
  return { x: W / 2, y: H / 2, vx: 0, vy: 0, speed: r.speed, wait: wait, spin: 0, cool: 0, idle: 0 };
}

function startLevel(n) {
  if (n < 1 || n > CAMPAIGN.length) return;
  clearTimeout(overTimer);
  const level = CAMPAIGN[n - 1];
  particles = [];
  keysDown.clear();
  run = makeRun(n);
  state.left = makePaddle(PADDLE_MARGIN, COLORS.left);
  state.right = makePaddle(W - PADDLE_MARGIN - PADDLE_W, COLORS.right);
  state.left.h = level.p || PADDLE_H;
  state.left.y = (H - state.left.h) / 2;
  state.right.h = level.c || PADDLE_H;
  state.right.y = (H - state.right.h) / 2;
  state.phase = 'playing';
  hideAllOverlays();
  goalLine.hidden = false;
  updateGoalLine();
  canvas.focus({ preventScroll: true });
}

function restart() {
  if (run) startLevel(run.n);
  else if (lastResult && !resultOverlay.hidden) startLevel(lastResult.n);
  else startMatch();
}

function goalText(level) {
  if (level.goal === 'win') return 'Score ' + level.n + ' points';
  if (level.goal === 'rally') return 'Return ' + level.n + ' balls in a row';
  if (level.goal === 'survive') return 'Survive ' + level.n + ' seconds';
  if (level.items.some(function (i) { return i.order; })) return 'Hit the numbers in order';
  return 'Hit every target';
}

function levelNotes(level) {
  const notes = [level.cpu === undefined ? 'Wall' : 'vs ' + RIVALS[level.cpu].name];
  if (level.mirror) notes.push('mirrored controls');
  if (level.wind) notes.push('wind');
  if (level.curve) notes.push('curving returns');
  if (level.wrap) notes.push('open top and bottom');
  if (level.fog) notes.push('fog');
  if (level.shrink) notes.push('shrinking paddle');
  if (level.follow) notes.push('heavy paddle');
  if (level.balls) notes.push(level.balls + ' balls');
  return notes.join(' · ');
}

function updateGoalLine() {
  if (!run) return;
  const level = CAMPAIGN[run.n - 1];
  let count = '';
  if (run.goal === 'win') count = run.points + '/' + level.n;
  else if (run.goal === 'rally') count = run.rally + '/' + level.n;
  else if (run.goal === 'survive') count = Math.min(level.n, Math.floor(run.t)) + '/' + level.n + ' s';
  else count = run.items.filter(function (i) { return i.hp <= 0; }).length + '/' + run.items.length;
  const text = 'Level ' + run.n + ' · ' + goalText(level) + ': ' + count +
    ' · Lives ' + (run.lives - run.misses) + ' · ' + levelNotes(level);
  if (goalLine.textContent !== text) goalLine.textContent = text;
}

function goalReached(r) {
  const level = CAMPAIGN[r.n - 1];
  if (r.goal === 'win') return r.points >= level.n;
  if (r.goal === 'rally') return r.rally >= level.n;
  if (r.goal === 'survive') return r.t >= level.n;
  return r.items.every(function (i) { return i.hp <= 0; });
}

function endLevel(won) {
  const n = run.n;
  const stars = won ? (run.misses === 0 ? 3 : run.misses === 1 ? 2 : 1) : 0;
  const seconds = Math.round(run.t * 10) / 10;
  if (won) writeProgress(n, stars, seconds);
  lastResult = { n: n, won: won, stars: stars };
  state.phase = 'over';
  keysDown.clear();
  updateGoalLine();
  playSound(won ? 'win' : 'lose');
  if (won) spawnBurst(W / 2, H / 2, COLORS.ball, 60);
  overTimer = setTimeout(function () {
    document.getElementById('result-title').textContent = won ? 'Level ' + n + ' Clear!' : 'Level ' + n + ' Failed';
    document.getElementById('result-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    document.getElementById('result-text').textContent = won
      ? 'Time ' + seconds + ' s · Best ' + readProgress().levels[n].best + ' s'
      : goalText(CAMPAIGN[n - 1]) + ' to clear it.';
    document.getElementById('next-btn').hidden = !won || n >= CAMPAIGN.length;
    resultOverlay.hidden = false;
    document.getElementById(won && n < CAMPAIGN.length ? 'next-btn' : 'replay-btn').focus({ preventScroll: true });
  }, 700);
}

function advanceFromResult() {
  if (!lastResult) return;
  startLevel(lastResult.won && lastResult.n < CAMPAIGN.length ? lastResult.n + 1 : lastResult.n);
}

// --- Level physics ---

// Where a sliding thing is at time t
function slideY(thing, t) {
  return thing.amp ? thing.y + Math.sin(t * thing.rate + thing.phase) * thing.amp : thing.y;
}

// Keep the ball moving sideways, so it can't bounce up and down forever
function keepMoving(ball) {
  const min = ball.speed * 0.45;
  const total = Math.hypot(ball.vx, ball.vy) || 1;
  let vx = ball.vx * ball.speed / total;
  if (Math.abs(vx) < min) vx = vx < 0 ? -min : min;
  const vy = Math.sqrt(Math.max(0, ball.speed * ball.speed - vx * vx));
  ball.vy = ball.vy < 0 ? -vy : vy;
  ball.vx = vx;
}

// The number that an ordered target must have to count now
function nextOrder(r) {
  let next = Infinity;
  for (const item of r.items) if (item.hp > 0 && item.order) next = Math.min(next, item.order);
  return next;
}

function bounceOffCircle(ball, x, y, radius) {
  const dx = ball.x - x;
  const dy = ball.y - y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;
  const into = ball.vx * nx + ball.vy * ny;
  if (into < 0) {
    ball.vx -= 2 * into * nx;
    ball.vy -= 2 * into * ny;
    keepMoving(ball);
  }
  ball.x = x + nx * (radius + BALL_R);
  ball.y = y + ny * (radius + BALL_R);
}

// Moves one ball a tiny step through the level (everything except the paddles).
// It only changes `r` and `ball`, so it can also be used to look ahead.
// Returns 'wall', 'hit', 'portal' or '' so the caller can make a sound.
function stepLevelBall(r, ball, h, t) {
  let event = '';
  let ax = 0;
  let ay = ball.spin + (r.gust ? r.wind * Math.sin(t * r.gust) : r.wind);
  for (const w of r.wells) {
    const dx = w.x - ball.x;
    const dy = w.y - ball.y;
    const d = Math.max(50, Math.hypot(dx, dy));
    if (d < 230) {
      const pull = w.power * (1 - d / 230) * 2;
      ax += dx / d * pull;
      ay += dy / d * pull;
    }
  }
  if (ax || ay) {
    ball.vx += ax * h;
    ball.vy += ay * h;
    keepMoving(ball);
  }

  let factor = 1;
  for (const p of r.pads) {
    if (ball.x > p.x && ball.x < p.x + p.w && ball.y > p.y && ball.y < p.y + p.h) factor = p.factor;
  }
  const prevX = ball.x;
  const prevY = ball.y;
  ball.x += ball.vx * h * factor;
  ball.y += ball.vy * h * factor;
  ball.cool = Math.max(0, ball.cool - h);

  if (r.wrap) {
    if (ball.y < 0) ball.y += H;
    else if (ball.y > H) ball.y -= H;
  } else if (ball.y < BALL_R) {
    ball.y = BALL_R; ball.vy = Math.abs(ball.vy); event = 'wall';
  } else if (ball.y > H - BALL_R) {
    ball.y = H - BALL_R; ball.vy = -Math.abs(ball.vy); event = 'wall';
  }

  // Practice wall on the right when there is no opponent
  if (!r.rival && ball.x > W - 14 - BALL_R) {
    ball.x = W - 14 - BALL_R; ball.vx = -Math.abs(ball.vx); ball.spin = 0; event = 'wall';
  }

  for (const b of r.blocks) {
    const top = slideY(b, t);
    const nx = clamp(ball.x, b.x, b.x + b.w);
    const ny = clamp(ball.y, top, top + b.h);
    if ((ball.x - nx) * (ball.x - nx) + (ball.y - ny) * (ball.y - ny) > BALL_R * BALL_R) continue;
    if (prevX + BALL_R <= b.x + 0.5) { ball.vx = -Math.abs(ball.vx); ball.x = b.x - BALL_R; }
    else if (prevX - BALL_R >= b.x + b.w - 0.5) { ball.vx = Math.abs(ball.vx); ball.x = b.x + b.w + BALL_R; }
    else if (prevY < top + b.h / 2) { ball.vy = -Math.abs(ball.vy); ball.y = top - BALL_R; }
    else { ball.vy = Math.abs(ball.vy); ball.y = top + b.h + BALL_R; }
    event = 'wall';
  }

  for (const b of r.bumpers) {
    const y = slideY(b, t);
    if (Math.hypot(ball.x - b.x, ball.y - y) < b.r + BALL_R) {
      bounceOffCircle(ball, b.x, y, b.r);
      event = 'hit';
    }
  }

  for (const item of r.items) {
    if (item.hp <= 0) continue;
    const y = slideY(item, t);
    const inside = Math.hypot(ball.x - item.x, ball.y - y) < item.r + BALL_R;
    if (inside && (item.solid || !item.touched)) {
      if (!item.order || item.order === nextOrder(r)) { item.hp -= 1; event = 'hit'; }
      if (item.solid) bounceOffCircle(ball, item.x, y, item.r);
    }
    item.touched = inside;
  }

  if (r.portals.length === 2 && ball.cool === 0) {
    for (let i = 0; i < 2; i++) {
      const from = r.portals[i];
      if (Math.hypot(ball.x - from.x, ball.y - from.y) < 24) {
        const to = r.portals[1 - i];
        ball.x = to.x; ball.y = to.y; ball.cool = 0.6;
        event = 'portal';
        break;
      }
    }
  }
  return event;
}

// The ball leaves a paddle: the same angle rule as the quick match
function returnBall(ball, paddle, direction) {
  const hit = clamp((ball.y - (paddle.y + paddle.h / 2)) / (paddle.h / 2), -1, 1);
  const angle = hit * MAX_BOUNCE_ANGLE;
  ball.speed = Math.min(BALL_MAX_SPEED * 0.8, ball.speed * 1.04);
  ball.vx = Math.cos(angle) * ball.speed * direction;
  ball.vy = Math.sin(angle) * ball.speed;
  ball.x = direction === 1 ? paddle.x + PADDLE_W + BALL_R : paddle.x - BALL_R;
  ball.spin = 0;
  ball.idle = 0;
}

// Where will this ball be when it reaches x? Looks ahead on a copy of the level.
function forecastY(ball, x) {
  const copy = Object.assign({}, run, { items: run.items.map(function (i) { return Object.assign({}, i); }) });
  const probe = Object.assign({}, ball);
  for (let i = 0; i < 900 && probe.x < x; i++) stepLevelBall(copy, probe, 1 / 150, run.t + i / 150);
  return probe.y;
}

function updateRival(dt) {
  const rival = run.rival;
  const ai = run.ai;
  const paddle = state.right;
  ai.timer -= dt;
  if (ai.timer <= 0) {
    ai.timer = rival.reaction;
    let target = null;
    for (const ball of run.balls) {
      if (ball.wait <= 0 && ball.vx > 0 && (!target || ball.x > target.x)) target = ball;
    }
    if (target && target.x > W * 0.4) {
      ai.aimY = (rival.predict ? forecastY(target, paddle.x - BALL_R) : target.y) + ai.error;
    } else if (!target) {
      ai.aimY = H / 2;
    }
  }
  const difference = ai.aimY - (paddle.y + paddle.h / 2);
  if (Math.abs(difference) > 4) paddle.y += clamp(difference, -rival.speed * dt, rival.speed * dt);
  paddle.y = clamp(paddle.y, 0, H - paddle.h);
}

// Mouse / finger steering in a level (mirrored levels flip it)
function steerLevel(y) {
  state.left.targetY = CAMPAIGN[run.n - 1].mirror ? H - y : y;
}

function updateRun(dt) {
  if (state.phase !== 'paused') {
    state.left.flash = Math.max(0, state.left.flash - dt);
    state.right.flash = Math.max(0, state.right.flash - dt);
    state.shake = Math.max(0, state.shake - dt);
    state.goalFlash = Math.max(0, state.goalFlash - dt);
    updateParticles(dt);
  }
  if (state.phase !== 'playing') return;

  const level = CAMPAIGN[run.n - 1];
  const player = state.left;
  let direction = keyDirection(['w', 'arrowup'], ['s', 'arrowdown']);
  if (level.mirror) direction = -direction;
  movePaddle(player, direction, dt, level.follow);
  if (run.rival) updateRival(dt);
  run.t += dt;

  for (let i = 0; i < run.balls.length; i++) {
    moveLevelBall(i, dt);
    if (state.phase !== 'playing') return;
  }
  if (goalReached(run)) { endLevel(true); return; }
  updateGoalLine();
}

function moveLevelBall(index, dt) {
  const ball = run.balls[index];
  const level = CAMPAIGN[run.n - 1];
  if (ball.wait > 0) {
    ball.wait -= dt;
    if (ball.wait <= 0) {
      // Serves go to the player first, then alternate with more balls
      const angle = (Math.random() * 2 - 1) * (Math.PI * 25 / 180);
      const toRight = run.goal === 'targets' || (run.goal === 'win' && (run.points + run.misses + index) % 2 === 0);
      ball.vx = Math.cos(angle) * ball.speed * (toRight ? 1 : -1);
      ball.vy = Math.sin(angle) * ball.speed;
      playSound('serve');
    }
    return;
  }

  const steps = Math.max(1, Math.ceil(ball.speed * 1.8 * dt / 4));
  const h = dt / steps;
  let sound = '';
  for (let s = 0; s < steps; s++) {
    sound = stepLevelBall(run, ball, h, run.t - dt + s * h) || sound;

    const player = state.left;
    const rival = state.right;
    if (ball.vx < 0 && ball.x > player.x + PADDLE_W / 2 && ballHitsPaddle(player, ball)) {
      returnBall(ball, player, 1);
      player.flash = 0.18;
      run.rally += 1;
      if (level.shrink) player.h = Math.max(50, player.h - level.shrink);
      spawnBurst(ball.x, ball.y, player.color, 10);
      sound = 'paddle';
      // Opponents get sloppier the longer a rally lasts, so no point goes on forever
      run.ai.error = run.rival ? (Math.random() * 2 - 1) * (run.rival.error + run.rally * 5) : 0;
      run.ai.timer = 0;
    } else if (run.rival && ball.vx > 0 && ball.x < rival.x + PADDLE_W / 2 && ballHitsPaddle(rival, ball)) {
      returnBall(ball, rival, -1);
      ball.spin = run.curve * (ball.vy > 0 ? -1 : 1);
      rival.flash = 0.18;
      spawnBurst(ball.x, ball.y, rival.color, 10);
      sound = 'paddle';
    }

    if (ball.x < -BALL_R * 2) {
      run.misses += 1;
      run.rally = 0;
      state.shake = 0.3;
      state.goalFlash = 0.25;
      playSound('point');
      if (run.misses >= run.lives) { endLevel(false); return; }
      run.balls[index] = newBall(run, SERVE_DELAY);
      return;
    }
    if (ball.x > W + BALL_R * 2) {
      run.points += 1;
      state.goalFlash = 0.25;
      playSound('point');
      run.balls[index] = newBall(run, SERVE_DELAY);
      return;
    }
  }
  // Stuck somewhere away from both paddles for too long: serve again
  ball.idle += dt;
  if (ball.idle > 10) run.balls[index] = newBall(run, SERVE_DELAY);
  if (sound) playSound(sound === 'paddle' ? 'paddle' : 'wall');
}

// --- Level drawing ---

function circle(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function drawRun(now) {
  const t = run.t;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of run.pads) {
    ctx.fillStyle = p.factor > 1 ? 'rgba(255, 170, 60, 0.22)' : 'rgba(120, 90, 60, 0.45)';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.font = '700 26px sans-serif';
    ctx.fillText(p.factor > 1 ? '»»' : '~~', p.x + p.w / 2, p.y + p.h / 2);
  }
  for (const w of run.wells) {
    ctx.strokeStyle = w.power > 0 ? 'rgba(190, 130, 255, 0.8)' : 'rgba(120, 230, 255, 0.8)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const phase = reducedMotion ? i / 3 : ((now / 1200 + i / 3) % 1);
      circle(w.x, w.y, 12 + 58 * (w.power > 0 ? 1 - phase : phase));
      ctx.globalAlpha = 0.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  run.portals.forEach(function (p, i) {
    ctx.strokeStyle = i ? '#4dd8ff' : '#ff9a3c';
    ctx.lineWidth = 6;
    circle(p.x, p.y, 24);
    ctx.stroke();
  });
  ctx.fillStyle = '#8ea5c4';
  for (const b of run.blocks) {
    roundedRect(b.x, slideY(b, t), b.w, b.h, 5);
    ctx.fill();
  }
  for (const b of run.bumpers) {
    const y = slideY(b, t);
    ctx.fillStyle = '#ff7ab8';
    circle(b.x, y, b.r);
    ctx.fill();
    ctx.fillStyle = '#ffd5e8';
    circle(b.x, y, b.r * 0.45);
    ctx.fill();
  }
  const next = nextOrder(run);
  for (const item of run.items) {
    if (item.hp <= 0) continue;
    const y = slideY(item, t);
    ctx.fillStyle = item.solid ? ['', '#ffa94d', '#d9793a', '#a34e2c'][item.hp] : 'rgba(255, 216, 77, 0.28)';
    circle(item.x, y, item.r);
    ctx.fill();
    ctx.strokeStyle = !item.order || item.order === next ? '#ffd84d' : '#6d7f99';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px sans-serif';
    ctx.fillText(item.order ? String(item.order) : item.solid ? String(item.hp) : '★', item.x, y + 1);
  }

  drawPaddle(state.left);
  if (run.rival) {
    drawPaddle(state.right);
  } else {
    ctx.fillStyle = COLORS.right;
    ctx.fillRect(W - 14, 0, 14, H);
  }
  for (const ball of run.balls) {
    ctx.fillStyle = ball.wait > 0 ? 'rgba(255, 216, 77, 0.6)' : COLORS.ball;
    circle(ball.x, ball.y, BALL_R);
    ctx.fill();
  }

  if (run.fog) {
    ctx.fillStyle = 'rgba(190, 205, 225, 0.94)';
    ctx.fillRect(run.fog[0], 0, run.fog[1] - run.fog[0], H);
  }
  if (run.wind) {
    const force = run.gust ? Math.sin(t * run.gust) : 1;
    ctx.fillStyle = 'rgba(233, 241, 255, 0.55)';
    ctx.font = '900 40px sans-serif';
    ctx.fillText(Math.abs(force) < 0.2 ? '·' : force > 0 ? '⇊' : '⇈', W / 2, 40);
  }
  ctx.fillStyle = 'rgba(233, 241, 255, 0.6)';
  ctx.font = '700 22px sans-serif';
  ctx.fillText('LV ' + run.n + '   ' + '●'.repeat(Math.max(0, run.lives - run.misses)), W / 2, H - 28);
}

// --- Level screen ---

function openLevels() {
  clearTimeout(overTimer);
  run = null;
  goalLine.hidden = true;
  keysDown.clear();
  hideAllOverlays();
  state.phase = 'levels';
  const progress = readProgress();
  const list = document.getElementById('level-list');
  list.textContent = '';
  let current = null;
  TIERS.forEach(function (tier) {
    const heading = document.createElement('h3');
    heading.textContent = tier[0];
    const grid = document.createElement('div');
    grid.className = 'level-grid';
    for (let n = tier[1]; n <= tier[2]; n++) {
      const stars = progress.levels[n] ? progress.levels[n].stars : 0;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'level-tile';
      button.dataset.level = n;
      button.disabled = n > progress.unlocked;
      const number = document.createElement('b');
      number.textContent = n;
      const marks = document.createElement('span');
      marks.textContent = button.disabled ? '🔒' : '★'.repeat(stars) + '☆'.repeat(3 - stars);
      button.append(number, marks);
      button.setAttribute('aria-label', 'Level ' + n + ', ' + CAMPAIGN[n - 1].name +
        (button.disabled ? ', locked' : ', ' + stars + ' of 3 stars'));
      button.title = CAMPAIGN[n - 1].name + ': ' + goalText(CAMPAIGN[n - 1]);
      button.addEventListener('click', function () { playSound('click'); startLevel(n); });
      grid.append(button);
      if (n === progress.unlocked) current = button;
    }
    list.append(heading, grid);
  });
  levelScreen.hidden = false;
  levelScreen.scrollTop = 0;
  if (current) {
    current.focus({ preventScroll: true });
    current.scrollIntoView({ block: 'nearest' });
  }
}

document.getElementById('levels-btn').addEventListener('click', function () { playSound('click'); openLevels(); });
document.getElementById('levels-back').addEventListener('click', openMenu);
document.getElementById('levels-btn-2').addEventListener('click', openLevels);
document.getElementById('next-btn').addEventListener('click', advanceFromResult);
document.getElementById('replay-btn').addEventListener('click', function () { startLevel(lastResult.n); });

/* =========================================================
   11. START-UP
   ========================================================= */

function init() {
  loadSettings();
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  syncMenuWithState();

  resizeCanvas();
  if (window.ResizeObserver) {
    new ResizeObserver(resizeCanvas).observe(canvas);
  } else {
    window.addEventListener('resize', resizeCanvas);
  }
  requestAnimationFrame(gameLoop);
}

init();
