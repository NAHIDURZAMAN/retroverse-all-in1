/* =========================================================
   BRICK BREAKER: Game 04 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas compared with Pong:
     - Bouncing off RECTANGLES from any side (which side was hit?)
     - LEVELS described as text maps, turned into objects
     - Many objects at once: bricks, balls, power-ups, particles
       (arrays of objects, added and removed while playing)
     - Lives, level progression, power-up TIMERS, combos

   How this file is organised:
     1. Constants and level maps
     2. Game state
     3. Game flow       (start, levels, lives, game over)
     4. Physics         (paddle, balls, collisions)
     5. Bricks, power-ups and scoring
     6. Sound effects
     7. Drawing
     8. Input
     9. User interface
    10. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS AND LEVEL MAPS
   The playfield is always 480 × 640 "units", scaled to the screen.
   ========================================================= */

const W = 480;
const H = 640;
const HUD_H = 44;                 // score bar at the top

const COLS = 10;
const BRICK_MARGIN = 14;
const BRICK_GAP = 4;
const BRICK_W = (W - BRICK_MARGIN * 2 - BRICK_GAP * (COLS - 1)) / COLS;
const BRICK_H = 20;
const BRICK_TOP = HUD_H + 36;

const PADDLE_Y = H - 50;          // top edge of the paddle
const PADDLE_H = 16;
const PADDLE_W = 84;
const PADDLE_WIDE_W = 130;
const PADDLE_SPEED = 600;         // keyboard, units per second
const PADDLE_FOLLOW_SPEED = 2400; // mouse / finger

const BALL_R = 7;
const BALL_SPEED_START = 330;
const BALL_SPEED_PER_LEVEL = 25;
const BALL_SPEED_MAX = 620;
const BALL_SPEED_UP = 1.004;      // tiny speed-up on every brick hit
const MAX_PADDLE_ANGLE = Math.PI / 3; // 60° from straight up at the paddle edge
const MAX_BALLS = 6;

const START_LIVES = 3;
const MAX_LIVES = 5;

const POWERUP_CHANCE = 0.18;      // chance a broken brick drops a power-up
const POWERUP_SPEED = 150;
const POWERUP_W = 34;
const POWERUP_H = 16;
const WIDE_SECONDS = 15;
// Which power-ups drop, and how often (weights)
const POWERUPS = [
  { type: 'W', weight: 35, color: '#4dabf7', label: 'W' },  // wide paddle
  { type: 'M', weight: 30, color: '#9b7bff', label: 'M' },  // multi-ball
  { type: 'S', weight: 25, color: '#5fd37a', label: 'S' },  // slow ball
  { type: 'L', weight: 10, color: '#ff5d73', label: '♥' }   // extra life
];

const COLORS = {
  ink: '#1d1b3a',
  paper: '#ffffff',
  rows: ['#ff5d73', '#ffa94d', '#ffd84d', '#5fd37a', '#4dabf7', '#9b7bff'],
  tough: '#b4c0d8',
  steel: '#8d9bb5',
  paddle: '#ff5d73'
};

const BRICK_POINTS = { normal: 10, tough: 25, steel: 50 };

// Level maps: one string per row, one character per brick.
//   .  empty       1-6  normal brick (colour 1-6)
//   T  tough brick (2 hits)    S  steel brick (3 hits)
const LEVELS = [
  { name: 'Warm-up', rows: [
    '1111111111',
    '2222222222',
    '3333333333',
    '4444444444',
    '5555555555'
  ] },
  { name: 'Pyramid', rows: [
    '....TT....',
    '...1111...',
    '..222222..',
    '.33333333.',
    '4444444444',
    'T55555555T'
  ] },
  { name: 'Checkers', rows: [
    'T.T.T.T.T.',
    '.1.1.1.1.1',
    '2.2.2.2.2.',
    '.3.3.3.3.3',
    '4.4.4.4.4.',
    '.6.6.6.6.6',
    'TTTTTTTTTT'
  ] },
  { name: 'Fortress', rows: [
    'SSSSSSSSSS',
    'S11111111S',
    'S2TTTTTT2S',
    'S33333333S',
    'S44444444S',
    '..........',
    '5555555555'
  ] },
  { name: 'Big Heart', rows: [
    '.11....11.',
    '1111..1111',
    '2222222222',
    '3333TT3333',
    '.44444444.',
    '..555555..',
    '...6666...',
    '....SS....'
  ] }
];

const STORAGE_KEY = 'my-game-collection.brick-breaker.v1';

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

/* =========================================================
   2. GAME STATE
   ========================================================= */

const state = {
  phase: 'menu',    // 'menu' | 'ready' | 'playing' | 'paused' | 'levelclear' | 'over' | 'won'
  pausedFrom: null,
  level: 0,         // index into LEVELS
  score: 0,
  lives: START_LIVES,
  best: 0,
  soundOn: true,

  bricks: [],       // { x, y, w, h, hp, maxHp, kind, color, flash }
  balls: [],        // { x, y, vx, vy, speed, stuck }
  powerups: [],     // { x, y, type, color, label }
  paddle: { x: (W - PADDLE_W) / 2, w: PADDLE_W, targetW: PADDLE_W, targetX: null, squash: 0 },

  combo: 0,         // bricks broken since the ball last touched the paddle
  wideTimer: 0,     // seconds of wide paddle left
  shake: 0
};

let particles = [];   // brick fragments
let floatTexts = [];  // "+20" scores that float up
let flowTimer = null; // setTimeout for level-clear / game-over screens
const keysDown = new Set();

/* =========================================================
   3. GAME FLOW
   ========================================================= */

// Turn a level's text map into brick objects
function buildBricks(levelIndex) {
  const bricks = [];
  LEVELS[levelIndex].rows.forEach(function (row, r) {
    for (let c = 0; c < row.length; c++) {
      const symbol = row[c];
      if (symbol === '.') continue;

      const brick = {
        x: BRICK_MARGIN + c * (BRICK_W + BRICK_GAP),
        y: BRICK_TOP + r * (BRICK_H + BRICK_GAP),
        w: BRICK_W,
        h: BRICK_H,
        flash: 0
      };
      if (symbol === 'T') {
        brick.kind = 'tough'; brick.hp = 2; brick.color = COLORS.tough;
      } else if (symbol === 'S') {
        brick.kind = 'steel'; brick.hp = 3; brick.color = COLORS.steel;
      } else {
        brick.kind = 'normal'; brick.hp = 1; brick.color = COLORS.rows[Number(symbol) - 1];
      }
      brick.maxHp = brick.hp;
      bricks.push(brick);
    }
  });
  return bricks;
}

function levelBallSpeed() {
  return BALL_SPEED_START + state.level * BALL_SPEED_PER_LEVEL;
}

function startGame() {
  clearTimeout(flowTimer);
  state.score = 0;
  state.lives = START_LIVES;
  hideAllOverlays();
  canvas.focus({ preventScroll: true });
  loadLevel(0);
}

function loadLevel(index) {
  state.level = index;
  state.bricks = buildBricks(index);
  state.powerups = [];
  state.wideTimer = 0;
  state.paddle.targetW = PADDLE_W;
  particles = [];
  floatTexts = [];
  resetBall();
}

// Put one ball back on the paddle and wait for the launch
function resetBall() {
  const paddle = state.paddle;
  state.balls = [{
    x: paddle.x + paddle.w / 2,
    y: PADDLE_Y - BALL_R - 1,
    vx: 0,
    vy: 0,
    speed: levelBallSpeed(),
    stuck: true
  }];
  state.combo = 0;
  state.phase = 'ready';
}

function launchBall() {
  if (state.phase !== 'ready') return;
  const ball = state.balls[0];
  // Launch up, up to 20° left or right of vertical
  const angle = (Math.random() * 2 - 1) * (Math.PI / 9);
  setBallDirection(ball, angle);
  ball.stuck = false;
  state.phase = 'playing';
  playSound('launch');
}

// Angle measured from "straight up": 0 = up, negative = left, positive = right
function setBallDirection(ball, angle) {
  ball.vx = Math.sin(angle) * ball.speed;
  ball.vy = -Math.cos(angle) * ball.speed;
}

function loseLife() {
  state.lives -= 1;
  state.shake = 0.35;
  state.powerups = [];
  state.wideTimer = 0;
  state.paddle.targetW = PADDLE_W;

  if (state.lives <= 0) {
    endGame(false);
  } else {
    playSound('lose');
    resetBall();
  }
}

function levelComplete() {
  state.phase = 'levelclear';
  state.balls = [];
  state.powerups = [];
  const bonus = 100 * (state.level + 1);
  state.score += bonus;

  if (state.level === LEVELS.length - 1) {
    endGame(true); // that was the last level!
    return;
  }

  playSound('clear');
  document.getElementById('level-clear-title').textContent = 'Level ' + (state.level + 1) + ' Clear!';
  document.getElementById('level-clear-text').textContent =
    '+' + bonus + ' bonus · Next: ' + LEVELS[state.level + 1].name;
  levelClearOverlay.hidden = false;

  flowTimer = setTimeout(function () {
    levelClearOverlay.hidden = true;
    loadLevel(state.level + 1);
  }, 1800);
}

function endGame(won) {
  state.phase = won ? 'won' : 'over';
  state.balls = [];
  playSound(won ? 'win' : 'gameover');

  const isNewBest = state.score > state.best;
  if (isNewBest) {
    state.best = state.score;
    saveSettings();
  }
  flowTimer = setTimeout(function () { showGameOver(won, isNewBest); }, 800);
}

function togglePause() {
  if (state.phase === 'ready' || state.phase === 'playing') {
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
   ========================================================= */

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Circle (x, y, r) vs rectangle {x, y, w, h}: do they overlap?
function circleHitsRect(cx, cy, r, rect) {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

function update(dt) {
  const active = state.phase === 'ready' || state.phase === 'playing';

  if (active) {
    updatePaddle(dt);

    if (state.phase === 'ready') {
      // The ball rides on the paddle until it's launched
      const ball = state.balls[0];
      ball.x = state.paddle.x + state.paddle.w / 2;
      ball.y = PADDLE_Y - BALL_R - 1;
    } else {
      for (const ball of state.balls) moveBall(ball, dt);
      state.balls = state.balls.filter(function (ball) { return !ball.lost; });

      if (state.bricks.length === 0) {
        levelComplete();
      } else if (state.balls.length === 0) {
        loseLife();
      }
    }
    updatePowerups(dt);
  }

  if (state.phase !== 'paused') {
    state.shake = Math.max(0, state.shake - dt);
    state.paddle.squash = Math.max(0, state.paddle.squash - dt);
    for (const brick of state.bricks) brick.flash = Math.max(0, brick.flash - dt);
    updateEffects(dt);
  }
}

function updatePaddle(dt) {
  const paddle = state.paddle;

  // Grow or shrink smoothly towards the target width, keeping the centre
  if (paddle.w !== paddle.targetW) {
    const change = clamp(paddle.targetW - paddle.w, -200 * dt, 200 * dt);
    paddle.w += change;
    paddle.x -= change / 2;
  }

  // Wide power-up runs out
  if (state.wideTimer > 0) {
    state.wideTimer -= dt;
    if (state.wideTimer <= 0) paddle.targetW = PADDLE_W;
  }

  // Keyboard first; otherwise follow the mouse / finger
  let direction = 0;
  if (keysDown.has('arrowleft') || keysDown.has('a')) direction -= 1;
  if (keysDown.has('arrowright') || keysDown.has('d')) direction += 1;

  if (direction !== 0) {
    paddle.x += direction * PADDLE_SPEED * dt;
    paddle.targetX = null;
  } else if (paddle.targetX !== null) {
    const wanted = paddle.targetX - paddle.w / 2;
    const maxStep = PADDLE_FOLLOW_SPEED * dt;
    paddle.x += clamp(wanted - paddle.x, -maxStep, maxStep);
  }
  paddle.x = clamp(paddle.x, 0, W - paddle.w);
}

function paddleRect() {
  return { x: state.paddle.x, y: PADDLE_Y, w: state.paddle.w, h: PADDLE_H };
}

function moveBall(ball, dt) {
  // Sub-steps of at most 3 units, so the ball can't skip through a brick
  const steps = Math.max(1, Math.ceil(ball.speed * dt / 3));
  const stepDt = dt / steps;

  for (let i = 0; i < steps; i++) {
    const prevX = ball.x;
    const prevY = ball.y;
    ball.x += ball.vx * stepDt;
    ball.y += ball.vy * stepDt;

    // --- Walls (left, right, top) ---
    if (ball.x - BALL_R < 0) {
      ball.x = BALL_R;
      ball.vx = Math.abs(ball.vx);
      playSound('wall');
    } else if (ball.x + BALL_R > W) {
      ball.x = W - BALL_R;
      ball.vx = -Math.abs(ball.vx);
      playSound('wall');
    }
    if (ball.y - BALL_R < HUD_H) {
      ball.y = HUD_H + BALL_R;
      ball.vy = Math.abs(ball.vy);
      playSound('wall');
    }

    // --- Paddle (only when falling, and from above) ---
    if (ball.vy > 0 && ball.y < PADDLE_Y + PADDLE_H / 2 &&
        circleHitsRect(ball.x, ball.y, BALL_R, paddleRect())) {
      bounceOffPaddle(ball);
    }

    // --- Bricks: handle at most one brick per sub-step ---
    for (const brick of state.bricks) {
      if (circleHitsRect(ball.x, ball.y, BALL_R, brick)) {
        bounceOffBrick(ball, brick, prevX, prevY);
        hitBrick(brick, ball);
        break;
      }
    }

    // --- Fell off the bottom ---
    if (ball.y - BALL_R > H) {
      ball.lost = true;
      return;
    }
  }
}

function bounceOffPaddle(ball) {
  const paddle = state.paddle;
  // -1 = left edge, 0 = centre, +1 = right edge
  const hit = clamp((ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2), -1, 1);
  setBallDirection(ball, hit * MAX_PADDLE_ANGLE);
  ball.y = PADDLE_Y - BALL_R;
  paddle.squash = 0.15;
  state.combo = 0;
  playSound('paddle');
}

// Which side of the brick did the ball hit? Look at where the ball's
// centre was BEFORE this sub-step:
//   - level with the brick (between its top and bottom) → it came from the side
//   - above or below the brick (between its left and right) → top or bottom
//   - diagonal → a corner: pick the axis with the bigger gap
function bounceOffBrick(ball, brick, prevX, prevY) {
  const besideBrick = prevY >= brick.y && prevY <= brick.y + brick.h;
  const aboveOrBelow = prevX >= brick.x && prevX <= brick.x + brick.w;

  let sideHit;
  if (besideBrick && !aboveOrBelow) {
    sideHit = true;
  } else if (aboveOrBelow && !besideBrick) {
    sideHit = false;
  } else {
    const gapX = Math.abs(prevX - clamp(prevX, brick.x, brick.x + brick.w));
    const gapY = Math.abs(prevY - clamp(prevY, brick.y, brick.y + brick.h));
    sideHit = gapX > gapY;
  }

  // Step back to the position before the overlap, then reflect
  ball.x = prevX;
  ball.y = prevY;
  if (sideHit) {
    ball.vx = prevX < brick.x + brick.w / 2 ? -Math.abs(ball.vx) : Math.abs(ball.vx);
  } else {
    ball.vy = prevY < brick.y + brick.h / 2 ? -Math.abs(ball.vy) : Math.abs(ball.vy);
  }
}

/* =========================================================
   5. BRICKS, POWER-UPS AND SCORING
   ========================================================= */

function hitBrick(brick, ball) {
  brick.hp -= 1;
  brick.flash = 0.12;

  // Every hit makes the ball a tiny bit faster
  const newSpeed = Math.min(BALL_SPEED_MAX, ball.speed * BALL_SPEED_UP);
  ball.vx *= newSpeed / ball.speed;
  ball.vy *= newSpeed / ball.speed;
  ball.speed = newSpeed;

  if (brick.hp > 0) {
    playSound('clink'); // damaged, not broken
    return;
  }

  // Broken! Remove it and score points (multiplied by the combo)
  state.bricks.splice(state.bricks.indexOf(brick), 1);
  state.combo += 1;
  const multiplier = Math.min(state.combo, 5);
  const points = BRICK_POINTS[brick.kind] * multiplier;
  state.score += points;

  const cx = brick.x + brick.w / 2;
  const cy = brick.y + brick.h / 2;
  addFloatText(cx, cy, multiplier > 1 ? '+' + points + ' ×' + multiplier : '+' + points);
  spawnFragments(brick);
  playSound('break');

  if (Math.random() < POWERUP_CHANCE) spawnPowerup(cx, cy);
}

function spawnPowerup(x, y) {
  // Weighted random choice: add up the weights, pick a number, walk the list
  const total = POWERUPS.reduce(function (sum, p) { return sum + p.weight; }, 0);
  let roll = Math.random() * total;
  let chosen = POWERUPS[0];
  for (const p of POWERUPS) {
    if (roll < p.weight) { chosen = p; break; }
    roll -= p.weight;
  }
  state.powerups.push({ x: x, y: y, type: chosen.type, color: chosen.color, label: chosen.label });
}

function updatePowerups(dt) {
  const catcher = paddleRect();
  for (const p of state.powerups) {
    p.y += POWERUP_SPEED * dt;
    const box = { x: p.x - POWERUP_W / 2, y: p.y - POWERUP_H / 2, w: POWERUP_W, h: POWERUP_H };
    // Rectangle vs rectangle overlap (AABB)
    const caught = box.x < catcher.x + catcher.w && box.x + box.w > catcher.x &&
                   box.y < catcher.y + catcher.h && box.y + box.h > catcher.y;
    if (caught) {
      p.used = true;
      applyPowerup(p.type);
    }
    if (p.y - POWERUP_H > H) p.used = true;
  }
  state.powerups = state.powerups.filter(function (p) { return !p.used; });
}

function applyPowerup(type) {
  state.score += 50;
  playSound('powerup');
  const paddle = state.paddle;
  const cx = paddle.x + paddle.w / 2;

  if (type === 'W') {
    paddle.targetW = PADDLE_WIDE_W;
    state.wideTimer = WIDE_SECONDS;
    addFloatText(cx, PADDLE_Y - 20, 'WIDE!');
  } else if (type === 'M') {
    // Two extra balls split off the first moving ball
    const source = state.balls.find(function (b) { return !b.stuck; });
    if (source) {
      const angle = Math.atan2(source.vx, -source.vy); // current angle from "up"
      for (const offset of [-0.45, 0.45]) {
        if (state.balls.length >= MAX_BALLS) break;
        const ball = { x: source.x, y: source.y, vx: 0, vy: 0, speed: source.speed, stuck: false };
        setBallDirection(ball, clamp(angle + offset, -MAX_PADDLE_ANGLE, MAX_PADDLE_ANGLE));
        state.balls.push(ball);
      }
    }
    addFloatText(cx, PADDLE_Y - 20, 'MULTI!');
  } else if (type === 'S') {
    for (const ball of state.balls) {
      const newSpeed = Math.max(BALL_SPEED_START * 0.8, ball.speed * 0.7);
      ball.vx *= newSpeed / ball.speed;
      ball.vy *= newSpeed / ball.speed;
      ball.speed = newSpeed;
    }
    addFloatText(cx, PADDLE_Y - 20, 'SLOW!');
  } else if (type === 'L') {
    state.lives = Math.min(MAX_LIVES, state.lives + 1);
    addFloatText(cx, PADDLE_Y - 20, '+1 LIFE!');
  }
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
  paddle:   function () { tone(330, 0, 0.08, 'square', 0.05, 440); },
  wall:     function () { tone(220, 0, 0.04, 'triangle', 0.08); },
  // Breaking gets higher-pitched as the combo grows
  break:    function () { tone(600 + Math.min(state.combo, 8) * 80, 0, 0.08, 'square', 0.045); },
  clink:    function () { tone(1200, 0, 0.06, 'triangle', 0.07); },
  launch:   function () { tone(440, 0, 0.1, 'triangle', 0.08, 880); },
  powerup:  function () { [660, 880, 1100].forEach(function (f, i) { tone(f, i * 0.05, 0.08, 'square', 0.04); }); },
  lose:     function () { tone(400, 0, 0.45, 'sawtooth', 0.06, 80); },
  clear:    function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.09, 0.14, 'square', 0.05); }); },
  win:      function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.11, 0.16, 'square', 0.05); }); },
  gameover: function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, i * 0.15, 0.25, 'triangle', 0.1); }); },
  click:    function () { tone(900, 0, 0.04, 'square', 0.03); }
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

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const cssWidth = canvas.getBoundingClientRect().width || W;
  const scale = cssWidth / W;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssWidth * H / W * dpr);
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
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

function draw(now) {
  ctx.save();
  if (state.shake > 0 && !reducedMotion) {
    const s = state.shake * 24;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawSky(now);
  drawBricks();
  drawPowerups(now);
  drawPaddle();
  drawBalls();
  drawEffects();
  drawLaunchHint(now);
  drawHud();
  ctx.restore();
}

function drawSky(now) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#6ec8ff');
  sky.addColorStop(1, '#e6f6ff');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // Three fluffy clouds drifting slowly to the right (wrapping around)
  const clouds = [{ y: 150, size: 1, speed: 8 }, { y: 330, size: 1.4, speed: 5 }, { y: 470, size: 0.8, speed: 11 }];
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  clouds.forEach(function (cloud, i) {
    const x = ((now / 1000) * cloud.speed + i * 190) % (W + 160) - 80;
    const s = cloud.size;
    ctx.beginPath();
    ctx.arc(x, cloud.y, 22 * s, 0, Math.PI * 2);
    ctx.arc(x + 24 * s, cloud.y - 10 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(x + 50 * s, cloud.y, 20 * s, 0, Math.PI * 2);
    ctx.rect(x, cloud.y, 50 * s, 20 * s);
    ctx.fill();
  });
}

function drawBricks() {
  for (const brick of state.bricks) {
    const { x, y, w, h } = brick;

    // Soft shadow
    ctx.fillStyle = 'rgba(29, 27, 58, 0.18)';
    roundedRect(x + 3, y + 3, w, h, 5);
    ctx.fill();

    // Body
    if (brick.kind === 'steel') {
      const metal = ctx.createLinearGradient(0, y, 0, y + h);
      metal.addColorStop(0, '#dfe6f2');
      metal.addColorStop(1, COLORS.steel);
      ctx.fillStyle = metal;
    } else {
      ctx.fillStyle = brick.color;
    }
    roundedRect(x, y, w, h, 5);
    ctx.fill();

    // Shine along the top
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    roundedRect(x + 4, y + 3, w - 8, 4, 2);
    ctx.fill();

    // Steel bolts
    if (brick.kind === 'steel') {
      ctx.fillStyle = COLORS.ink;
      ctx.fillRect(x + 5, y + h - 7, 3, 3);
      ctx.fillRect(x + w - 8, y + h - 7, 3, 3);
    }

    // Cracks show damage on tough and steel bricks
    if (brick.hp < brick.maxHp) {
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.3, y + 2);
      ctx.lineTo(x + w * 0.45, y + h * 0.5);
      ctx.lineTo(x + w * 0.35, y + h - 2);
      if (brick.maxHp - brick.hp >= 2) {
        ctx.moveTo(x + w * 0.7, y + 2);
        ctx.lineTo(x + w * 0.6, y + h * 0.6);
        ctx.lineTo(x + w * 0.75, y + h - 2);
      }
      ctx.stroke();
    }

    // Ink outline
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.5;
    roundedRect(x, y, w, h, 5);
    ctx.stroke();

    // White flash when hit
    if (brick.flash > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (brick.flash / 0.12) + ')';
      roundedRect(x, y, w, h, 5);
      ctx.fill();
    }
  }
}

function drawPaddle() {
  const paddle = state.paddle;
  // Squash: a little flatter and wider right after a hit
  const squash = paddle.squash / 0.15;
  const h = PADDLE_H * (1 - squash * 0.25);
  const extra = squash * 6;
  const x = paddle.x - extra / 2;
  const y = PADDLE_Y + (PADDLE_H - h);
  const w = paddle.w + extra;

  ctx.save();
  roundedRect(x, y, w, h, h / 2);
  ctx.fillStyle = COLORS.paddle;
  ctx.fill();
  // White candy stripes, clipped to the paddle shape
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let sx = x - h; sx < x + w; sx += 18) {
    ctx.beginPath();
    ctx.moveTo(sx, y + h);
    ctx.lineTo(sx + 7, y + h);
    ctx.lineTo(sx + 7 + h, y);
    ctx.lineTo(sx + h, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 3;
  roundedRect(x, y, w, h, h / 2);
  ctx.stroke();

  // Blinking edge when the wide power-up is about to run out
  if (state.wideTimer > 0 && state.wideTimer < 3 && Math.floor(state.wideTimer * 6) % 2 === 0) {
    ctx.strokeStyle = '#4dabf7';
    ctx.lineWidth = 3;
    roundedRect(x - 4, y - 4, w + 8, h + 8, h / 2 + 4);
    ctx.stroke();
  }
}

function drawBalls() {
  for (const ball of state.balls) {
    ctx.fillStyle = COLORS.paper;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // little shine
    ctx.fillStyle = '#bfe6ff';
    ctx.beginPath();
    ctx.arc(ball.x + 2, ball.y + 2, BALL_R * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPowerups(now) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 12px "Arial Rounded MT Bold", Ubuntu, "Segoe UI", "DejaVu Sans", sans-serif';
  for (const p of state.powerups) {
    const wobble = Math.sin(now / 120 + p.x) * 2;
    const x = p.x - POWERUP_W / 2 + wobble;
    const y = p.y - POWERUP_H / 2;
    ctx.fillStyle = p.color;
    roundedRect(x, y, POWERUP_W, POWERUP_H, POWERUP_H / 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = COLORS.paper;
    ctx.fillText(p.label, p.x + wobble, p.y + 1);
  }
}

function drawLaunchHint(now) {
  if (state.phase !== 'ready') return;
  ctx.globalAlpha = 0.55 + Math.sin(now / 250) * 0.35;
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 16px "Arial Rounded MT Bold", Ubuntu, "Segoe UI", "DejaVu Sans", sans-serif';
  ctx.fillText('Click, tap or press Space to launch', W / 2, PADDLE_Y - 70);
  ctx.font = '700 13px "Arial Rounded MT Bold", Ubuntu, "Segoe UI", "DejaVu Sans", sans-serif';
  ctx.fillText('Level ' + (state.level + 1) + ': ' + LEVELS[state.level].name, W / 2, PADDLE_Y - 46);
  ctx.globalAlpha = 1;
}

function drawHud() {
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, W, HUD_H);
  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(0, HUD_H - 3, W, 3);

  ctx.textBaseline = 'middle';
  ctx.font = '900 17px "Arial Rounded MT Bold", Ubuntu, "Segoe UI", "DejaVu Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCORE ' + state.score, 14, HUD_H / 2);
  ctx.textAlign = 'center';
  ctx.fillText('LV ' + (state.level + 1) + '/' + LEVELS.length, W / 2 + 10, HUD_H / 2);

  // Lives as little hearts
  for (let i = 0; i < state.lives; i++) {
    drawHeart(W - 22 - i * 24, HUD_H / 2 - 1, 8);
  }
}

function drawHeart(x, y, size) {
  ctx.fillStyle = '#ff5d73';
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.9);
  ctx.bezierCurveTo(x - size * 1.4, y - size * 0.1, x - size * 0.6, y - size * 1.2, x, y - size * 0.35);
  ctx.bezierCurveTo(x + size * 0.6, y - size * 1.2, x + size * 1.4, y - size * 0.1, x, y + size * 0.9);
  ctx.fill();
  ctx.stroke();
}

// --- Fragments and floating texts ---

function spawnFragments(brick) {
  if (reducedMotion) return;
  for (let i = 0; i < 10; i++) {
    particles.push({
      x: brick.x + Math.random() * brick.w,
      y: brick.y + Math.random() * brick.h,
      vx: (Math.random() - 0.5) * 220,
      vy: -Math.random() * 180,
      size: 3 + Math.random() * 5,
      life: 0.6 + Math.random() * 0.4,
      color: brick.color
    });
  }
}

function addFloatText(x, y, text) {
  floatTexts.push({ x: x, y: y, text: text, life: 0.9 });
}

function updateEffects(dt) {
  for (const p of particles) {
    p.vy += 700 * dt; // gravity
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  particles = particles.filter(function (p) { return p.life > 0; });

  for (const t of floatTexts) {
    t.y -= 40 * dt;
    t.life -= dt;
  }
  floatTexts = floatTexts.filter(function (t) { return t.life > 0; });
}

function drawEffects() {
  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 14px "Arial Rounded MT Bold", Ubuntu, "Segoe UI", "DejaVu Sans", sans-serif';
  ctx.lineWidth = 4;
  for (const t of floatTexts) {
    ctx.globalAlpha = Math.min(1, t.life * 2);
    ctx.strokeStyle = COLORS.paper;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

// --- The game loop ---

let lastFrameTime = performance.now();

function gameLoop(now) {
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

const MOVE_KEYS = ['arrowleft', 'arrowright', 'a', 'd'];

document.addEventListener('keydown', function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();

  if (MOVE_KEYS.includes(key)) {
    if (state.phase === 'ready' || state.phase === 'playing') {
      keysDown.add(key);
      event.preventDefault();
    }
    return;
  }

  if (key === 'm') { toggleSound(); return; }
  if (key === 'escape') { openMenu(); return; }

  // Space launches the ball, or resumes after a pause (P pauses)
  if (key === ' ') {
    if (state.phase === 'ready' && !isInteractiveElement(event.target)) {
      event.preventDefault();
      launchBall();
    } else if (state.phase === 'paused') {
      event.preventDefault();
      togglePause();
    } else if (state.phase === 'playing') {
      event.preventDefault(); // don't scroll the page
    }
    return;
  }

  if (key === 'p') { togglePause(); return; }

  if (key === 'r') {
    if (state.phase !== 'menu') { playSound('click'); startGame(); }
    return;
  }

  if (key === 'enter' && !isInteractiveElement(event.target)) {
    if (state.phase === 'menu') startFromMenu();
    else if (state.phase === 'ready') launchBall();
    else if ((state.phase === 'over' || state.phase === 'won') && !gameOverOverlay.hidden) startGame();
  }
});

document.addEventListener('keyup', function (event) {
  keysDown.delete(event.key.toLowerCase());
});

window.addEventListener('blur', function () {
  keysDown.clear();
  if (state.phase === 'playing') togglePause();
});

// --- Mouse and touch: the paddle follows the pointer's x position ---
function fieldX(event) {
  const rect = canvas.getBoundingClientRect();
  return (event.clientX - rect.left) / rect.width * W;
}

let pointerStart = null;

canvas.addEventListener('pointermove', function (event) {
  if (event.pointerType !== 'mouse' && event.buttons === 0) return;
  state.paddle.targetX = fieldX(event);
});

canvas.addEventListener('pointerdown', function (event) {
  pointerStart = { x: event.clientX, y: event.clientY };
  state.paddle.targetX = fieldX(event);
});

// A click or a short tap (not a drag) launches the ball
canvas.addEventListener('pointerup', function (event) {
  if (pointerStart === null) return;
  const moved = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
  pointerStart = null;
  if (moved < 12 && state.phase === 'ready') launchBall();
});

/* =========================================================
   9. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const pauseOverlay = document.getElementById('pause');
const levelClearOverlay = document.getElementById('level-clear');
const gameOverOverlay = document.getElementById('gameover');
const soundButton = document.getElementById('sound-btn');

function hideAllOverlays() {
  menuOverlay.hidden = true;
  pauseOverlay.hidden = true;
  levelClearOverlay.hidden = true;
  gameOverOverlay.hidden = true;
}

function showGameOver(won, isNewBest) {
  flowTimer = null;
  document.getElementById('over-title').textContent = won ? 'You Win!' : 'Game Over';
  document.getElementById('final-score').textContent = state.score;
  document.getElementById('new-best').hidden = !isNewBest;
  gameOverOverlay.hidden = false;
  document.getElementById('again-btn').focus({ preventScroll: true });
}

function openMenu() {
  clearTimeout(flowTimer);
  state.phase = 'menu';
  keysDown.clear();
  hideAllOverlays();
  menuOverlay.hidden = false;
  document.getElementById('menu-best').textContent = state.best;
  document.getElementById('start-btn').focus({ preventScroll: true });
}

function startFromMenu() {
  playSound('click');
  startGame();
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ best: state.best, soundOn: state.soundOn }));
  } catch (error) { /* storage blocked: fine */ }
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return;
    if (typeof saved.best === 'number') state.best = saved.best;
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
  } catch (error) { /* start fresh */ }
}

document.getElementById('start-btn').addEventListener('click', startFromMenu);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('again-btn').addEventListener('click', function () { playSound('click'); startGame(); });
document.getElementById('menu-btn').addEventListener('click', openMenu);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('restart-btn').addEventListener('click', function () {
  playSound('click');
  startGame();
});
soundButton.addEventListener('click', toggleSound);

/* =========================================================
   10. START-UP
   ========================================================= */

function init() {
  loadSettings();
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  document.getElementById('menu-best').textContent = state.best;

  // Show level 1 behind the menu
  state.bricks = buildBricks(0);
  resetBall();
  state.phase = 'menu';

  resizeCanvas();
  if (window.ResizeObserver) {
    new ResizeObserver(resizeCanvas).observe(canvas);
  } else {
    window.addEventListener('resize', resizeCanvas);
  }
  requestAnimationFrame(gameLoop);
}

init();
