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
    10. Start-up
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
function movePaddle(paddle, direction, dt) {
  if (direction !== 0) {
    paddle.y += direction * PADDLE_SPEED * dt;
    paddle.targetY = null; // keyboard takes over from the mouse
  } else if (paddle.targetY !== null) {
    const wanted = paddle.targetY - PADDLE_H / 2;
    const maxStep = PADDLE_FOLLOW_SPEED * dt;
    paddle.y += clamp(wanted - paddle.y, -maxStep, maxStep);
  }
  paddle.y = clamp(paddle.y, 0, H - PADDLE_H); // stay on the table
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
function ballHitsPaddle(paddle) {
  const ball = state.ball;
  const closestX = clamp(ball.x, paddle.x, paddle.x + PADDLE_W);
  const closestY = clamp(ball.y, paddle.y, paddle.y + PADDLE_H);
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
  drawScores();
  drawPaddle(state.left);
  drawPaddle(state.right);
  drawBall(now);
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
  roundedRect(paddle.x, paddle.y, PADDLE_W, PADDLE_H, 6);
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
    if (state.phase !== 'menu') { playSound('click'); startMatch(); }
    return;
  }

  if (key === 'enter' && !isInteractiveElement(event.target)) {
    if (state.phase === 'menu') startFromMenu();
    else if (state.phase === 'over' && !gameOverOverlay.hidden) startMatch();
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
  const paddle = state.mode === 'pvp' && point.x > W / 2 ? state.right : state.left;
  paddle.targetY = point.y;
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
  else startMatch();
});
soundButton.addEventListener('click', toggleSound);

document.querySelectorAll('input[name="mode"]').forEach(function (radio) {
  radio.addEventListener('change', function () { difficultyGroup.hidden = radio.value !== 'cpu'; });
});

/* =========================================================
   10. START-UP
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
