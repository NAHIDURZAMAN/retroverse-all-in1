/* =========================================================
   SNAKE: Game 02 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas compared with Tic Tac Toe:
     - A REAL-TIME game loop with a FIXED TIME STEP
       (the snake moves every N milliseconds, whatever the frame rate)
     - Pause / resume
     - An INPUT QUEUE so fast key presses are never lost
     - Smooth movement by INTERPOLATING between two grid steps

   How this file is organised:
     1. Constants
     2. Game state
     3. Game rules      (moving, eating, growing, dying)
     4. The game loop   (fixed time step)
     5. Sound effects
     6. Drawing
     7. Input          (keyboard, swipe, D-pad)
     8. User interface (overlays, HUD, saving)
     9. Start-up
    10. Level mode     (50 levels: rules, then screens)
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

const COLS = 20;               // the playfield is a 20 × 20 grid
const ROWS = 20;
const START_LENGTH = 3;

// Milliseconds between two snake steps (smaller = faster)
const SPEEDS = { slow: 150, normal: 115, fast: 85 };
const SPEED_UP_MS = 2;         // every food makes the next steps 2 ms quicker
const MIN_STEP_RATIO = 0.55;   // ...but never faster than 55% of the start time

const FOOD_POINTS = 10;
const BONUS_POINTS = 50;
const FOODS_PER_BONUS = 5;     // a bonus star appears after every 5th food
const BONUS_LIFETIME = 40;     // the star disappears after 40 steps

const DEATH_SCREEN_DELAY_MS = 900;

// The four shades of our LCD screen, from light to dark
const LCD = ['#c4d86a', '#9fb44c', '#4b5d23', '#1e2d0d'];

const DIRECTIONS = {
  up:    { x: 0, y: -1 },
  down:  { x: 0, y: 1 },
  left:  { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

const KEY_TO_DIRECTION = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right'
};

const STORAGE_KEY = 'my-game-collection.snake.v1';

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

/* =========================================================
   2. GAME STATE
   ========================================================= */

const state = {
  phase: 'menu',          // 'menu' | 'playing' | 'paused' | 'over'
  level: null,            // the running level (null in the classic game)
  waiting: false,         // a level waits for your first move

  // The snake is a list of grid positions. snake[0] is the HEAD.
  snake: [],
  prevSnake: [],          // positions one step ago (for smooth drawing)
  direction: DIRECTIONS.right,
  directionQueue: [],     // turns waiting to happen, oldest first

  food: null,             // { x, y }
  bonus: null,            // { x, y, stepsLeft } or null
  foodsEaten: 0,
  score: 0,
  won: false,             // true if the snake filled the whole board!

  // Settings (chosen in the menu, remembered between visits)
  speed: 'normal',
  walls: 'solid',         // 'solid' = walls kill, 'wrap' = come out the other side
  soundOn: true,
  best: {},               // best score for each setting, e.g. { 'normal-solid': 230 }

  // Timing
  stepMs: SPEEDS.normal,  // current time between steps
  accumulator: 0,         // time collected towards the next step
  diedAt: 0,
  shakeUntil: 0
};

let particles = [];
let overTimer = null;

/* =========================================================
   3. GAME RULES
   ========================================================= */

function samePosition(a, b) {
  return a.x === b.x && a.y === b.y;
}

function isOnSnake(position, snake) {
  return snake.some(function (part) { return samePosition(part, position); });
}

// Returns a random empty cell, or null if the board is completely full
function randomFreeCell() {
  const free = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const cell = { x: x, y: y };
      const taken = isOnSnake(cell, state.snake) ||
        (state.food && samePosition(cell, state.food)) ||
        (state.bonus && samePosition(cell, state.bonus));
      if (!taken) free.push(cell);
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(Math.random() * free.length)];
}

function startGame() {
  clearTimeout(overTimer);
  leaveLevel();

  // A short snake in the middle, heading right: [head, body, tail]
  const midY = Math.floor(ROWS / 2);
  state.snake = [];
  for (let i = 0; i < START_LENGTH; i++) {
    state.snake.push({ x: 5 - i, y: midY });
  }
  state.prevSnake = state.snake.map(function (p) { return { x: p.x, y: p.y }; });
  state.direction = DIRECTIONS.right;
  state.directionQueue = [];
  state.food = null;
  state.bonus = null;
  state.food = randomFreeCell();
  state.foodsEaten = 0;
  state.score = 0;
  state.won = false;
  state.stepMs = SPEEDS[state.speed];
  state.accumulator = 0;
  state.phase = 'playing';
  particles = [];

  hideAllOverlays();
  canvas.focus({ preventScroll: true });
  updateHud();
}

// Ask the snake to turn. The turn is queued and happens on the next step.
function queueDirection(name) {
  const newDirection = DIRECTIONS[name];
  if (!newDirection) return;
  state.waiting = false;

  // Compare with the LAST queued turn (or the current direction)
  const queue = state.directionQueue;
  const last = queue.length > 0 ? queue[queue.length - 1] : state.direction;

  const isSame = newDirection === last;
  const isReverse = newDirection.x === -last.x && newDirection.y === -last.y;
  if (isSame || isReverse) return; // can't turn back into yourself

  if (queue.length < 3) {
    queue.push(newDirection);
  }
}

// ONE STEP of the game: the snake moves one cell.
function step() {
  if (state.level) {
    levelTick();
    return;
  }
  // Remember where everything was, for smooth drawing
  state.prevSnake = state.snake.map(function (p) { return { x: p.x, y: p.y }; });

  // Take the next queued turn, if there is one
  if (state.directionQueue.length > 0) {
    state.direction = state.directionQueue.shift();
  }

  // Work out where the head goes next
  const head = state.snake[0];
  let newHead = { x: head.x + state.direction.x, y: head.y + state.direction.y };

  // --- Wall collision ---
  const outside = newHead.x < 0 || newHead.x >= COLS || newHead.y < 0 || newHead.y >= ROWS;
  if (outside) {
    if (state.walls === 'wrap') {
      // % (remainder) wraps around: -1 becomes COLS - 1, COLS becomes 0
      newHead = { x: (newHead.x + COLS) % COLS, y: (newHead.y + ROWS) % ROWS };
    } else {
      gameOver();
      return;
    }
  }

  const eatsFood = state.food !== null && samePosition(newHead, state.food);
  const eatsBonus = state.bonus !== null && samePosition(newHead, state.bonus);
  const grows = eatsFood || eatsBonus;

  // --- Self collision ---
  // If the snake is NOT growing, its tail moves out of the way this step,
  // so moving into the current tail cell is allowed.
  const bodyToCheck = grows ? state.snake : state.snake.slice(0, -1);
  if (isOnSnake(newHead, bodyToCheck)) {
    gameOver();
    return;
  }

  // --- Move: add the new head at the front... ---
  state.snake.unshift(newHead);

  if (eatsFood) {
    // ...and keep the tail, so the snake is one longer
    state.score += FOOD_POINTS;
    state.foodsEaten += 1;
    state.stepMs = Math.max(SPEEDS[state.speed] * MIN_STEP_RATIO, state.stepMs - SPEED_UP_MS);
    spawnCrumbs(newHead, 8);
    playSound('eat');

    state.food = randomFreeCell();
    if (state.foodsEaten % FOODS_PER_BONUS === 0 && state.bonus === null) {
      const spot = randomFreeCell();
      if (spot) state.bonus = { x: spot.x, y: spot.y, stepsLeft: BONUS_LIFETIME };
    }
  } else if (eatsBonus) {
    state.score += BONUS_POINTS;
    state.bonus = null;
    spawnCrumbs(newHead, 16);
    playSound('bonus');
  } else {
    // ...or remove the tail, so the length stays the same
    state.snake.pop();
  }

  // The bonus star counts down and disappears
  if (state.bonus !== null) {
    state.bonus.stepsLeft -= 1;
    if (state.bonus.stepsLeft <= 0) state.bonus = null;
  }

  // Board completely filled: the rarest win in gaming!
  if (state.food === null) {
    state.won = true;
    gameOver();
    return;
  }

  updateHud();
}

function gameOver() {
  state.phase = 'over';
  state.diedAt = performance.now();
  state.prevSnake = state.snake.map(function (p) { return { x: p.x, y: p.y }; });

  if (state.won) {
    playSound('bonus');
  } else {
    playSound('die');
    state.shakeUntil = state.diedAt + 350;
  }

  // Save a new best score
  const key = bestKey();
  const isNewBest = state.score > (state.best[key] || 0);
  if (isNewBest) {
    state.best[key] = state.score;
    saveSettings();
  }
  updateHud();

  overTimer = setTimeout(function () { showGameOver(isNewBest); }, DEATH_SCREEN_DELAY_MS);
}

function togglePause() {
  if (state.phase === 'playing') {
    state.phase = 'paused';
    pauseOverlay.hidden = false;
    document.getElementById('resume-btn').focus({ preventScroll: true });
    playSound('pause');
  } else if (state.phase === 'paused') {
    state.phase = 'playing';
    pauseOverlay.hidden = true;
    canvas.focus({ preventScroll: true });
    playSound('pause');
  }
}

/* =========================================================
   4. THE GAME LOOP (fixed time step)
   ---------------------------------------------------------
   requestAnimationFrame runs ~60 times a second, but the snake
   should move at its OWN speed (e.g. every 115 ms), even on a
   120 Hz monitor or a slow laptop. So each frame we add the time
   that passed to an "accumulator", and take one step every time
   it holds a full step's worth of time.
   ========================================================= */

let lastFrameTime = performance.now();

function gameLoop(now) {
  const elapsed = Math.min(250, now - lastFrameTime); // cap after tab switches
  lastFrameTime = now;

  if (state.phase === 'playing' && !state.waiting) {
    state.accumulator += elapsed;
    while (state.accumulator >= state.stepMs && state.phase === 'playing') {
      state.accumulator -= state.stepMs;
      step();
    }
  }

  // How far we are between the last step and the next one (0..1)
  const alpha = state.phase === 'playing' || state.phase === 'paused'
    ? Math.min(1, state.accumulator / state.stepMs)
    : 1;

  updateParticles(elapsed / 1000);
  draw(now, alpha);
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   5. SOUND EFFECTS (Web Audio, no files)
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
  eat:   function () { tone(520, 0, 0.07, 'square', 0.05, 1040); },
  bonus: function () { [660, 880, 1320].forEach(function (f, i) { tone(f, i * 0.06, 0.1, 'square', 0.05); }); },
  die:   function () { tone(300, 0, 0.5, 'sawtooth', 0.07, 40); },
  pause: function () { tone(700, 0, 0.05, 'triangle', 0.08); },
  click: function () { tone(900, 0, 0.04, 'square', 0.03); }
};

function playSound(name) {
  if (!state.soundOn) return;
  try { SOUNDS[name](); } catch (error) { /* never let sound break the game */ }
}

/* =========================================================
   6. DRAWING
   ========================================================= */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let screenSize = 400; // CSS pixels

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  screenSize = canvas.getBoundingClientRect().width || 400;
  canvas.width = Math.round(screenSize * dpr);
  canvas.height = Math.round(screenSize * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function cellSize() {
  return screenSize / COLS;
}

function draw(now, alpha) {
  ctx.save();
  if (now < state.shakeUntil && !reducedMotion) {
    ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
  }

  drawScreen();
  drawLevelBoard(now);
  drawFood(now);
  drawBonus(now);
  drawSnake(now, alpha);
  drawDarkness();
  drawParticles();

  ctx.restore();
}

// The LCD background with faint "unlit pixels", like a real dot-matrix screen
function drawScreen() {
  const size = cellSize();
  ctx.fillStyle = LCD[0];
  ctx.fillRect(-10, -10, screenSize + 20, screenSize + 20);
  ctx.fillStyle = 'rgba(30, 45, 13, 0.07)';
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      ctx.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
    }
  }
}

// Draws one square "pixel" of the LCD at a grid position (can be fractional)
function drawBlock(x, y, shade, inset) {
  const size = cellSize();
  ctx.fillStyle = shade;
  ctx.fillRect(x * size + inset, y * size + inset, size - inset * 2, size - inset * 2);
}

function drawFood(now) {
  if (state.food === null) return;
  // A pulsing "apple": a block that breathes in and out
  const size = cellSize();
  const pulse = (1 + Math.sin(now / 160)) * size * 0.06; // 0 .. 12% of a cell
  drawBlock(state.food.x, state.food.y, LCD[3], size * 0.12 + pulse);
  // a little leaf on top
  ctx.fillStyle = LCD[2];
  ctx.fillRect(state.food.x * size + size * 0.5, state.food.y * size + pulse * 0.5, size * 0.25, size * 0.15);
}

function drawBonus(now) {
  if (state.bonus === null) return;
  // Blink faster when it's about to disappear
  const blinkSpeed = state.bonus.stepsLeft < 12 ? 90 : 220;
  if (Math.floor(now / blinkSpeed) % 2 === 0) return;

  const size = cellSize();
  const cx = state.bonus.x * size + size / 2;
  const cy = state.bonus.y * size + size / 2;
  const r = size * 0.55;
  // A four-pointed star
  ctx.fillStyle = LCD[3];
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.3, cy - r * 0.3);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx + r * 0.3, cy + r * 0.3);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.3, cy + r * 0.3);
  ctx.lineTo(cx - r, cy);
  ctx.lineTo(cx - r * 0.3, cy - r * 0.3);
  ctx.closePath();
  ctx.fill();

  // Countdown bar along the top edge of the screen
  ctx.fillStyle = LCD[2];
  ctx.fillRect(0, 0, screenSize * (state.bonus.stepsLeft / BONUS_LIFETIME), 3);
}

// Where to draw part i: between its old and new cell, `alpha` of the way
function partPosition(i, alpha) {
  const now = state.snake[i];
  const before = state.prevSnake[i] || now; // a brand-new tail part has no "before"
  // If it jumped across the screen (wrap mode), don't slide it across
  if (Math.abs(now.x - before.x) > 1 || Math.abs(now.y - before.y) > 1) return now;
  return {
    x: before.x + (now.x - before.x) * alpha,
    y: before.y + (now.y - before.y) * alpha
  };
}

function drawSnake(now, alpha) {
  if (state.snake.length === 0) return;

  // After dying, the snake blinks a few times
  if (state.phase === 'over' && !state.won) {
    const sinceDeath = now - state.diedAt;
    if (sinceDeath < DEATH_SCREEN_DELAY_MS && Math.floor(sinceDeath / 120) % 2 === 1) return;
  }

  const size = cellSize();
  const inset = Math.max(1.5, size * 0.1);
  const positions = state.snake.map(function (part, i) { return partPosition(i, alpha); });

  // 1. The body: a dark block for every part, plus a "bridge" to the next
  //    part, so the snake looks like one connected body.
  ctx.fillStyle = LCD[3];
  for (let i = 0; i < positions.length; i++) {
    const a = positions[i];
    drawBlock(a.x, a.y, LCD[3], inset);

    const b = positions[i + 1];
    if (b && Math.abs(a.x - b.x) <= 1.01 && Math.abs(a.y - b.y) <= 1.01) {
      // rectangle covering both cells (minus the inset on every side)
      const left = Math.min(a.x, b.x) * size + inset;
      const top = Math.min(a.y, b.y) * size + inset;
      const width = (Math.abs(a.x - b.x) + 1) * size - inset * 2;
      const height = (Math.abs(a.y - b.y) + 1) * size - inset * 2;
      ctx.fillRect(left, top, width, height);
    }
  }

  // 2. Scales: a lighter dot in the middle of every body part
  ctx.fillStyle = LCD[2];
  const dot = size * 0.22;
  for (let i = 1; i < positions.length; i++) {
    const p = positions[i];
    ctx.fillRect(p.x * size + (size - dot) / 2, p.y * size + (size - dot) / 2, dot, dot);
  }

  // 3. The head is slightly bigger, with eyes looking where it's going
  drawBlock(positions[0].x, positions[0].y, LCD[3], inset * 0.4);
  drawEyes(positions[0]);
}

function drawEyes(head) {
  const size = cellSize();
  const dir = state.direction;
  const eye = Math.max(2, size * 0.18);
  const cx = head.x * size + size / 2;
  const cy = head.y * size + size / 2;
  // Two eyes placed to the "front" of the head, side by side
  const forward = size * 0.18;
  const side = size * 0.22;
  ctx.fillStyle = LCD[0];
  for (const s of [-1, 1]) {
    const ex = cx + dir.x * forward + dir.y * side * s;
    const ey = cy + dir.y * forward + dir.x * side * s;
    ctx.fillRect(Math.round(ex - eye / 2), Math.round(ey - eye / 2), eye, eye);
  }
}

// --- Crumbs: little squares that fly off when food is eaten ---

function spawnCrumbs(cell, count) {
  if (reducedMotion) return;
  const size = cellSize();
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 90;
    particles.push({
      x: cell.x * size + size / 2,
      y: cell.y * size + size / 2,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.4 + Math.random() * 0.3
    });
  }
}

function updateParticles(dt) {
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92; // friction slows them down
    p.vy *= 0.92;
    p.life -= dt;
  }
  particles = particles.filter(function (p) { return p.life > 0; });
}

function drawParticles() {
  ctx.fillStyle = LCD[2];
  for (const p of particles) {
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 3, 3);
  }
}

/* =========================================================
   7. INPUT
   ========================================================= */

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

document.addEventListener('keydown', function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key;

  if (key === 'm' || key === 'M') { toggleSound(); return; }
  if (key === 'Escape') { openMenu(); return; }

  // Steering (only while playing)
  if (KEY_TO_DIRECTION[key] !== undefined) {
    if (state.phase === 'playing') {
      event.preventDefault(); // arrows shouldn't scroll the page
      queueDirection(KEY_TO_DIRECTION[key]);
    }
    return;
  }

  if (key === 'p' || key === 'P' || key === ' ') {
    if (state.phase === 'playing' || state.phase === 'paused') {
      if (key === ' ' && isInteractiveElement(event.target) && state.phase !== 'paused') return;
      event.preventDefault();
      togglePause();
    }
    return;
  }

  if (key === 'r' || key === 'R') {
    if (state.phase !== 'menu') { playSound('click'); restart(); }
    return;
  }

  if (key === 'Enter') {
    if (isInteractiveElement(event.target)) return; // let the focused button work
    if (state.phase === 'menu') {
      if (levelScreen.hidden) startFromMenu();
    } else if (state.phase === 'over' && !gameOverOverlay.hidden) playAgain();
  }
});

// --- Swipes on touch screens ---
let swipeStart = null;

canvas.addEventListener('pointerdown', function (event) {
  swipeStart = { x: event.clientX, y: event.clientY };
});

canvas.addEventListener('pointerup', function (event) {
  if (swipeStart === null) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; // too short: a tap, not a swipe
  if (state.phase !== 'playing') return;
  if (Math.abs(dx) > Math.abs(dy)) {
    queueDirection(dx > 0 ? 'right' : 'left');
  } else {
    queueDirection(dy > 0 ? 'down' : 'up');
  }
});

canvas.addEventListener('pointercancel', function () { swipeStart = null; });

// --- On-screen D-pad ---
// pointerdown reacts instantly (no waiting for the finger to lift)
document.querySelectorAll('.dpad-btn').forEach(function (button) {
  button.addEventListener('pointerdown', function (event) {
    event.preventDefault();
    if (state.phase === 'playing') queueDirection(button.dataset.dir);
  });
  // keyboard users can still "click" it
  button.addEventListener('click', function (event) {
    if (event.detail === 0 && state.phase === 'playing') queueDirection(button.dataset.dir);
  });
});

// Pause automatically when the player switches tabs or windows
document.addEventListener('visibilitychange', function () {
  if (document.hidden && state.phase === 'playing') togglePause();
});

/* =========================================================
   8. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const pauseOverlay = document.getElementById('pause');
const gameOverOverlay = document.getElementById('gameover');
const soundButton = document.getElementById('sound-btn');

function hideAllOverlays() {
  menuOverlay.hidden = true;
  pauseOverlay.hidden = true;
  gameOverOverlay.hidden = true;
}

function bestKey() {
  return state.speed + '-' + state.walls;
}

function pad4(number) {
  return String(number).padStart(4, '0');
}

function updateHud() {
  document.getElementById('score').textContent = pad4(state.score);
  document.getElementById('length').textContent = state.snake.length || START_LENGTH;
  document.getElementById('best').textContent = pad4(state.best[bestKey()] || 0);
}

function showGameOver(isNewBest) {
  overTimer = null;
  document.getElementById('over-title').textContent = state.won ? 'You Win!' : 'Game Over';
  document.getElementById('final-score').textContent = state.score;
  document.getElementById('new-best').hidden = !isNewBest;
  gameOverOverlay.hidden = false;
  document.getElementById('again-btn').focus({ preventScroll: true });
}

function openMenu() {
  clearTimeout(overTimer);
  if (state.level) startGame(); // put the classic board back behind the menu
  leaveLevel();
  state.phase = 'menu';
  hideAllOverlays();
  menuOverlay.hidden = false;
  syncMenuWithState();
  updateHud();
  document.getElementById('start-btn').focus({ preventScroll: true });
}

function syncMenuWithState() {
  document.querySelector('input[name="speed"][value="' + state.speed + '"]').checked = true;
  document.querySelector('input[name="walls"][value="' + state.walls + '"]').checked = true;
}

function startFromMenu() {
  state.speed = document.querySelector('input[name="speed"]:checked').value;
  state.walls = document.querySelector('input[name="walls"]:checked').value;
  saveSettings();
  playSound('click');
  startGame();
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  saveSettings();
  playSound('click');
}

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      speed: state.speed, walls: state.walls, soundOn: state.soundOn, best: state.best
    }));
  } catch (error) { /* storage blocked: the game still works */ }
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return;
    if (SPEEDS[saved.speed]) state.speed = saved.speed;
    if (saved.walls === 'solid' || saved.walls === 'wrap') state.walls = saved.walls;
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
    if (saved.best && typeof saved.best === 'object') state.best = saved.best;
  } catch (error) { /* broken data: start fresh */ }
}

// --- Buttons ---
document.getElementById('start-btn').addEventListener('click', startFromMenu);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('again-btn').addEventListener('click', function () {
  playSound('click');
  playAgain();
});
document.getElementById('menu-btn').addEventListener('click', function () {
  if (state.level) openLevels();
  else openMenu();
});
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('restart-btn').addEventListener('click', function () {
  playSound('click');
  if (state.phase === 'menu') startFromMenu();
  else restart();
});
soundButton.addEventListener('click', toggleSound);

// Changing a setting in the menu shows that setting's best score
document.querySelectorAll('#menu input').forEach(function (input) {
  input.addEventListener('change', function () {
    state.speed = document.querySelector('input[name="speed"]:checked').value;
    state.walls = document.querySelector('input[name="walls"]:checked').value;
    updateHud();
  });
});

/* =========================================================
   10. LEVEL MODE: rules (pure functions, no screen, no timers)
   ---------------------------------------------------------
   A level behaves the same way every time: apples appear in the
   same places for the same play, so a test robot can prove that
   each level can be won.
   ========================================================= */
/* LEVEL-LOGIC-START */

const LEVEL_SIZE = 20;

const TIERS = [
  { name: 'Beginner', from: 1, to: 7 },
  { name: 'Easy', from: 8, to: 13 },
  { name: 'Normal', from: 14, to: 19 },
  { name: 'Advanced', from: 20, to: 26 },
  { name: 'Expert', from: 27, to: 32 },
  { name: 'Master', from: 33, to: 38 },
  { name: 'Challenge', from: 39, to: 44 },
  { name: 'Ultimate', from: 45, to: 50 }
];

// Wall shapes used by the levels. A rectangle is [x, y, width, height].
const SHAPES = {
  bar: [[4, 5, 12, 1]],
  pillars: [[4, 4, 2, 2], [14, 4, 2, 2], [4, 14, 2, 2], [14, 14, 2, 2]],
  divider: [[10, 0, 1, 20]],
  ring: [[3, 3, 5, 1], [12, 3, 5, 1], [3, 16, 5, 1], [12, 16, 5, 1], [3, 4, 1, 4], [3, 12, 1, 4], [16, 4, 1, 4], [16, 12, 1, 4]],
  comb: [[4, 0, 1, 8], [10, 0, 1, 8], [16, 0, 1, 8], [7, 12, 1, 8], [13, 12, 1, 8]],
  lanes: [[0, 5, 15, 1], [5, 14, 15, 1]],
  rooms: [[9, 0, 2, 4], [9, 7, 2, 6], [9, 16, 2, 4], [0, 9, 3, 2], [7, 7, 2, 2], [11, 11, 2, 2], [16, 9, 4, 2]],
  zigzag: [[0, 4, 14, 1], [6, 8, 14, 1], [0, 12, 14, 1], [6, 16, 14, 1]],
  spiral: [[3, 3, 14, 1], [16, 4, 1, 13], [5, 16, 11, 1], [3, 6, 1, 4], [3, 11, 1, 6], [6, 6, 8, 1], [13, 7, 1, 6]],
  dots: [[3, 3, 1, 1], [8, 3, 1, 1], [13, 3, 1, 1], [17, 6, 1, 1], [5, 7, 1, 1], [11, 7, 1, 1], [3, 13, 1, 1],
    [9, 13, 1, 1], [15, 13, 1, 1], [6, 17, 1, 1], [12, 17, 1, 1], [17, 16, 1, 1], [14, 9, 1, 1]],
  vault: [[13, 13, 7, 1], [13, 14, 1, 2], [13, 18, 1, 2]],
  cellA: [[0, 13, 7, 1], [6, 14, 1, 2], [6, 18, 1, 2]],
  cellB: [[13, 6, 7, 1], [13, 0, 1, 2], [13, 4, 1, 2]]
};

// goal: apples (eat n), gems (collect all), order (numbered apples), length, survive (n steps)
// Extras: walls, wrap, exit, portals [x1,y1,x2,y2], doors + keys, gates {rects, every},
// ice rects, arrows [x,y,dir], poison [x,y], rot (poison after each apple), movers [x,y,dx,dy],
// hunter [x,y,every], shrink (ring closes every n steps), dark (sight radius),
// grow (cells per apple), limit (steps)
const LEVELS = [
  // Beginner
  { name: 'Green Field', apples: 5 },
  { name: 'Round the World', apples: 6, wrap: true },
  { name: 'The Fence', apples: 6, walls: 'bar' },
  { name: 'Four Pillars', apples: 7, walls: 'pillars' },
  { name: 'Way Out', apples: 5, exit: [18, 2] },
  { name: 'Gem Picker', gems: [[15, 3], [3, 3], [3, 17], [16, 16], [10, 6], [10, 14]] },
  { name: 'Magic Door', apples: 6, walls: 'divider', portals: [[8, 4, 12, 15]] },
  // Easy
  { name: 'The Courtyard', apples: 8, walls: 'ring' },
  { name: 'Hurry Up', apples: 7, limit: 220 },
  { name: 'Lock and Key', apples: 4, walls: 'vault', doors: [[13, 16, 1, 2]], keys: [[2, 2]], exit: [17, 17] },
  { name: 'Big Appetite', length: 24, grow: 3 },
  { name: 'Thin Ice', apples: 7, ice: [[7, 4, 6, 5], [7, 12, 6, 5]] },
  { name: 'One Two Three', order: [[15, 4], [4, 4], [15, 15], [4, 15], [10, 7]] },
  // Normal
  { name: 'The Guard', apples: 7, movers: [[10, 4, 1, 0]] },
  { name: 'Open and Shut', apples: 7, walls: 'divider', gates: { rects: [[10, 8, 1, 5]], every: 16 }, doors: [], cut: [[10, 8, 1, 5]] },
  { name: 'The Comb', apples: 8, walls: 'comb' },
  { name: 'Follow the Arrows', apples: 7, arrows: [[9, 10, 'up'], [9, 5, 'right'], [15, 5, 'down'], [15, 15, 'left'], [5, 15, 'up'], [12, 10, 'down']] },
  { name: 'Bad Apples', apples: 8, poison: [[8, 6], [12, 6], [8, 14], [12, 14], [6, 10], [15, 10], [10, 3], [10, 17], [3, 6], [17, 14]] },
  { name: 'Portal Pairs', apples: 7, walls: 'lanes', portals: [[2, 2, 17, 17], [17, 2, 2, 17]], exit: [10, 1] },
  // Advanced
  { name: 'Night Watch', apples: 8, movers: [[3, 3, 1, 0], [16, 16, -1, 0]] },
  { name: 'Lights Out', apples: 7, walls: 'pillars', dark: 5 },
  { name: 'Rotten Orchard', apples: 10, rot: true },
  { name: 'Closing In', apples: 8, shrink: 70 },
  { name: 'The Hunter', apples: 8, hunter: [18, 1, 3], walls: 'pillars' },
  { name: 'Two Locks', apples: 3, walls: 'cellA', doors: [[6, 16, 1, 2], [13, 2, 1, 2]], keys: [[17, 17], [3, 17]], more: 'cellB', exit: [17, 2] },
  { name: 'Four Rooms', walls: 'rooms', gems: [[3, 3], [16, 3], [16, 16], [3, 16], [5, 6], [14, 6], [14, 13], [5, 13]] },
  // Expert
  { name: 'Switchback', apples: 8, walls: 'zigzag' },
  { name: 'Frozen Guard', apples: 8, ice: [[2, 2, 16, 3], [2, 15, 16, 3]], movers: [[10, 7, 1, 0], [9, 13, -1, 0]] },
  { name: 'Survivor', survive: 300, rot: true, wrap: true },
  { name: 'Countdown', order: [[16, 2], [2, 17], [17, 17], [2, 2], [10, 5], [10, 15], [17, 10]], limit: 240 },
  { name: 'Iron Gates', apples: 8, walls: 'rooms', gates: { rects: [[9, 4, 2, 3], [9, 13, 2, 3], [4, 9, 3, 2], [13, 9, 3, 2]], every: 20 } },
  { name: 'Long Haul', length: 45, grow: 4, walls: 'pillars' },
  // Master
  { name: 'The Spiral', apples: 7, walls: 'spiral' },
  { name: 'Minefield', apples: 9, walls: 'dots', poison: [[6, 5], [13, 5], [6, 15], [14, 16], [2, 9], [18, 12]] },
  { name: 'Blind Portals', apples: 8, walls: 'divider', portals: [[7, 3, 13, 16], [7, 16, 13, 3]], dark: 6 },
  { name: 'Patrol Lanes', apples: 8, walls: 'lanes', movers: [[5, 2, 1, 0], [12, 9, -1, 0], [8, 17, 1, 0]] },
  { name: 'Arrow Maze', apples: 8, walls: 'dots', arrows: [[10, 10, 'down'], [10, 15, 'left'], [4, 15, 'up'], [4, 5, 'right'], [16, 5, 'down'], [16, 11, 'left']], wrap: true },
  { name: 'The Collapse', walls: 'pillars', shrink: 80, gems: [[1, 1], [18, 1], [18, 18], [1, 18], [10, 4], [10, 15], [7, 10]] },
  // Challenge
  { name: 'Hunted in the Dark', apples: 8, hunter: [18, 18, 3], dark: 6, wrap: true },
  { name: 'Poison Clock', apples: 10, rot: true, limit: 320, walls: 'ring' },
  { name: 'Gatekeeper', walls: 'comb', gates: { rects: [[4, 8, 1, 4], [10, 8, 1, 4], [16, 8, 1, 4]], every: 14 }, gems: [[1, 1], [19, 1], [7, 1], [13, 1], [10, 17], [1, 18]], exit: [18, 18] },
  { name: 'Ice Vault', apples: 6, walls: 'vault', doors: [[13, 16, 1, 2]], keys: [[2, 2]], ice: [[5, 5, 10, 7]], exit: [17, 17] },
  { name: 'Giant', length: 60, grow: 5, wrap: true, movers: [[10, 3, 1, 0]] },
  { name: 'Three Guards', apples: 10, walls: 'ring', movers: [[5, 5, 1, 1], [14, 8, -1, 1], [9, 13, 1, -1]] },
  // Ultimate
  { name: 'Night Spiral', apples: 7, walls: 'spiral', dark: 5, poison: [[1, 1], [18, 18], [9, 9]] },
  { name: 'Ordered Chaos', order: [[17, 3], [3, 16], [16, 16], [3, 3], [10, 3], [10, 16], [2, 10], [17, 10]], movers: [[6, 6, 1, 1], [13, 13, -1, -1]] },
  { name: 'The Last Ring', survive: 400, shrink: 110, rot: true },
  { name: 'Pack Leader', apples: 10, hunter: [18, 1, 2], walls: 'rooms' },
  { name: 'Grand Vault', apples: 5, walls: 'cellA', doors: [[6, 16, 1, 2], [13, 2, 1, 2]], keys: [[17, 17], [3, 17]], more: 'cellB', exit: [17, 2], movers: [[9, 3, 1, 0], [9, 12, -1, 0]] },
  { name: 'Serpent King', apples: 12, walls: 'dots', portals: [[1, 1, 18, 18]], movers: [[10, 5, 1, 0], [10, 15, -1, 0]], hunter: [18, 1, 4], rot: true, exit: [10, 1] }
];

// Steps a good player needs (3 stars up to 1.3 times this)
const LEVEL_PARS = [
  54, 55, 76, 98, 83, 61, 122, 114, 92, 79,
  79, 83, 78, 87, 76, 111, 83, 106, 88, 116,
  123, 139, 79, 136, 74, 61, 283, 84, 300, 128,
  181, 163, 156, 108, 94, 141, 97, 78, 93, 150,
  171, 107, 129, 125, 112, 150, 400, 122, 106, 154
];

const START_CELLS = [[5, 10], [4, 10], [3, 10]];

function cellsOf(rects) {
  const list = [];
  for (const [x, y, w, h] of rects || []) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) list.push((y + j) * LEVEL_SIZE + x + i);
  }
  return list;
}

function cellId(x, y) {
  return y * LEVEL_SIZE + x;
}

function newLevelRun(number) {
  const level = LEVELS[number - 1];
  const walls = new Set(cellsOf(SHAPES[level.walls]).concat(cellsOf(SHAPES[level.more])));
  for (const id of cellsOf(level.cut)) walls.delete(id);
  const run = {
    number: number,
    walls: walls,
    doors: new Set(cellsOf(level.doors)),
    gates: new Set(level.gates ? cellsOf(level.gates.rects) : []),
    ice: new Set(cellsOf(level.ice)),
    snake: START_CELLS.map(function (c) { return { x: c[0], y: c[1] }; }),
    dir: 'right',
    grow: 0,
    steps: 0,
    eaten: 0,                      // apples or gems collected
    keys: (level.keys || []).map(function (c) { return cellId(c[0], c[1]); }),
    keysLeft: (level.keys || []).length,
    gems: (level.gems || []).map(function (c) { return cellId(c[0], c[1]); }),
    order: (level.order || []).map(function (c) { return cellId(c[0], c[1]); }),
    poison: new Set((level.poison || []).map(function (c) { return cellId(c[0], c[1]); })),
    movers: (level.movers || []).map(function (m) { return { x: m[0], y: m[1], dx: m[2], dy: m[3] }; }),
    hunter: level.hunter ? { x: level.hunter[0], y: level.hunter[1] } : null,
    ring: 0,                       // how many outer rings have closed
    food: -1,
    seed: number * 7919 + 13,
    done: null                     // 'win' | 'lose'
  };
  // gates stay where the wall was cut for them
  for (const id of run.gates) run.walls.delete(id);
  if (level.apples || level.survive || level.length) placeFood(run);
  return run;
}

function cloneRun(run) {
  return Object.assign({}, run, {
    walls: new Set(run.walls), doors: new Set(run.doors), poison: new Set(run.poison),
    snake: run.snake.map(function (p) { return { x: p.x, y: p.y }; }),
    keys: run.keys.slice(), gems: run.gems.slice(), order: run.order.slice(),
    movers: run.movers.map(function (m) { return Object.assign({}, m); }),
    hunter: run.hunter ? Object.assign({}, run.hunter) : null
  });
}

// Gates open and close in turns: open for `every` steps, then shut for `every` steps
function gatesShut(level, steps) {
  return !!level.gates && Math.floor(steps / level.gates.every) % 2 === 1;
}

// The cells next to `id`, through wrapping edges and portals
function neighbour(level, id, dir) {
  const d = DIRECTIONS[dir];
  let x = id % LEVEL_SIZE + d.x;
  let y = Math.floor(id / LEVEL_SIZE) + d.y;
  if (x < 0 || x >= LEVEL_SIZE || y < 0 || y >= LEVEL_SIZE) {
    if (!level.wrap) return -1;
    x = (x + LEVEL_SIZE) % LEVEL_SIZE;
    y = (y + LEVEL_SIZE) % LEVEL_SIZE;
  }
  for (const [ax, ay, bx, by] of level.portals || []) {
    if (x === ax && y === ay) return cellId(bx, by);
    if (x === bx && y === by) return cellId(ax, ay);
  }
  return cellId(x, y);
}

function isPortal(level, id) {
  return (level.portals || []).some(function (p) { return cellId(p[0], p[1]) === id || cellId(p[2], p[3]) === id; });
}

function inClosedRing(run, x, y) {
  return Math.min(x, y, LEVEL_SIZE - 1 - x, LEVEL_SIZE - 1 - y) < run.ring;
}

// A new apple on a free square the snake can actually get to
function placeFood(run) {
  const level = LEVELS[run.number - 1];
  const taken = new Set(run.snake.map(function (p) { return cellId(p.x, p.y); }));
  const head = run.snake[0];
  const seen = new Set([cellId(head.x, head.y)]);
  const queue = [cellId(head.x, head.y)];
  const free = [];
  for (let i = 0; i < queue.length; i++) {
    for (const dir of Object.keys(DIRECTIONS)) {
      const next = neighbour(level, queue[i], dir);
      if (next === -1 || seen.has(next) || run.walls.has(next) || run.doors.has(next)) continue;
      seen.add(next);
      queue.push(next);
      const x = next % LEVEL_SIZE;
      const y = Math.floor(next / LEVEL_SIZE);
      // keep apples away from edges that are about to close
      const inside = !level.shrink || Math.min(x, y, LEVEL_SIZE - 1 - x, LEVEL_SIZE - 1 - y) > run.ring;
      if (inside && !taken.has(next) && !run.gates.has(next) && !run.poison.has(next) && !run.ice.has(next) &&
        !isPortal(level, next) && !(level.arrows || []).some(function (a) { return cellId(a[0], a[1]) === next; }) &&
        !(level.exit && cellId(level.exit[0], level.exit[1]) === next) && !run.keys.includes(next)) free.push(next);
    }
  }
  run.seed = (run.seed * 48271) % 2147483647;
  run.food = free.length ? free[run.seed % free.length] : -1;
}

// Has everything been collected (so that the exit opens)?
function goalReached(run) {
  const level = LEVELS[run.number - 1];
  if (level.apples) return run.eaten >= level.apples;
  if (level.gems) return run.gems.length === 0;
  if (level.order) return run.order.length === 0;
  if (level.length) return run.snake.length >= level.length;
  return run.steps >= level.survive;
}

function lose(run) {
  run.done = 'lose';
}

// ONE STEP of a level. `turn` is a direction name or null.
function levelStep(run, turn) {
  if (run.done) return;
  const level = LEVELS[run.number - 1];
  const head = run.snake[0];
  const headId = cellId(head.x, head.y);

  // No turning on ice; arrow tiles decide for you
  const arrow = (level.arrows || []).find(function (a) { return a[0] === head.x && a[1] === head.y; });
  if (arrow) run.dir = arrow[2];
  else if (turn && !run.ice.has(headId)) {
    const a = DIRECTIONS[turn];
    const b = DIRECTIONS[run.dir];
    if (a.x !== -b.x || a.y !== -b.y) run.dir = turn;
  }

  const next = neighbour(level, headId, run.dir);
  run.steps++;
  if (next === -1 || run.walls.has(next)) return lose(run);
  if (run.doors.has(next)) return lose(run);
  if (run.gates.has(next) && gatesShut(level, run.steps)) return lose(run);
  const to = { x: next % LEVEL_SIZE, y: Math.floor(next / LEVEL_SIZE) };
  if (run.movers.some(function (m) { return m.x === to.x && m.y === to.y; })) return lose(run);
  if (run.hunter && run.hunter.x === to.x && run.hunter.y === to.y) return lose(run);

  const food = next === run.food;
  const gem = run.gems.indexOf(next);
  const numbered = run.order.indexOf(next);
  if (numbered > 0) return lose(run); // numbered apples must be eaten in order
  if (food || gem >= 0 || numbered === 0) run.grow += level.grow || 1;

  const body = run.grow > 0 ? run.snake : run.snake.slice(0, -1);
  if (body.some(function (p) { return p.x === to.x && p.y === to.y; })) return lose(run);
  run.snake.unshift(to);
  if (run.grow > 0) run.grow--;
  else run.snake.pop();

  if (run.poison.has(next)) {
    // poison costs three segments; a snake that is too small dies
    run.poison.delete(next);
    if (run.snake.length < 5) return lose(run);
    run.snake.length -= 3;
  }
  const key = run.keys.indexOf(next);
  if (key >= 0) {
    run.keys[key] = -1;
    run.keysLeft--;
    // each key opens its own door (two cells), in the order they are listed
    for (const id of cellsOf([level.doors[key]])) run.doors.delete(id);
  }
  if (gem >= 0) {
    run.gems.splice(gem, 1);
    run.eaten++;
  }
  if (numbered === 0) {
    run.order.shift();
    run.eaten++;
  }
  if (food) {
    run.eaten++;
    if (level.rot && run.food >= 0) {
      // the old square spoils: poison appears where the tail is
      const tail = run.snake[run.snake.length - 1];
      const spot = neighbour(level, cellId(tail.x, tail.y), 'up');
      if (run.poison.size < 8 && spot >= 0 && !run.walls.has(spot) && !run.doors.has(spot) &&
        !run.snake.some(function (p) { return cellId(p.x, p.y) === spot; })) run.poison.add(spot);
    }
    placeFood(run);
  }

  moveMovers(run);
  if (run.done) return;
  moveHunter(run, level);
  if (run.done) return;

  if (level.shrink && run.steps % level.shrink === 0 && run.ring < 5) {
    run.ring++;
    for (let y = 0; y < LEVEL_SIZE; y++) {
      for (let x = 0; x < LEVEL_SIZE; x++) if (inClosedRing(run, x, y)) run.walls.add(cellId(x, y));
    }
    if (run.snake.some(function (p) { return inClosedRing(run, p.x, p.y); })) return lose(run);
    if (run.food >= 0 && run.walls.has(run.food)) placeFood(run);
  }

  const exit = level.exit;
  if (goalReached(run) && (!exit || (run.snake[0].x === exit[0] && run.snake[0].y === exit[1]))) run.done = 'win';
  else if (level.limit && run.steps >= level.limit) lose(run);
}

// Guards move every second step and bounce off anything solid
function moveMovers(run) {
  if (run.steps % 2 !== 0) return;
  const head = run.snake[0];
  const blocked = function (x, y) {
    return x < 0 || y < 0 || x >= LEVEL_SIZE || y >= LEVEL_SIZE || run.walls.has(cellId(x, y)) ||
      run.doors.has(cellId(x, y)) || run.gates.has(cellId(x, y)) ||
      run.snake.some(function (p, i) { return i > 0 && p.x === x && p.y === y; });
  };
  for (const m of run.movers) {
    if (blocked(m.x + m.dx, m.y)) m.dx = -m.dx;
    if (blocked(m.x, m.y + m.dy)) m.dy = -m.dy;
    if (blocked(m.x + m.dx, m.y + m.dy)) {
      m.dx = -m.dx;
      m.dy = -m.dy;
      if (blocked(m.x + m.dx, m.y + m.dy)) continue;
    }
    m.x += m.dx;
    m.y += m.dy;
    if (m.x === head.x && m.y === head.y) lose(run);
  }
}

// The hunter takes one step towards your head every few steps; walls and your body stop it
function moveHunter(run, level) {
  const h = run.hunter;
  if (!h || run.steps % level.hunter[2] !== 0) return;
  const head = run.snake[0];
  const dx = Math.sign(head.x - h.x);
  const dy = Math.sign(head.y - h.y);
  const wide = Math.abs(head.x - h.x) >= Math.abs(head.y - h.y);
  const tries = wide ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
  for (const [mx, my] of tries) {
    if (!mx && !my) continue;
    const x = h.x + mx;
    const y = h.y + my;
    if (run.walls.has(cellId(x, y)) || run.snake.some(function (p, i) { return i > 0 && p.x === x && p.y === y; })) continue;
    h.x = x;
    h.y = y;
    break;
  }
  if (h.x === head.x && h.y === head.y) lose(run);
}
/* LEVEL-LOGIC-END */

/* =========================================================
   11. LEVEL MODE: screens, saving and playing
   ---------------------------------------------------------
   Progress has its own key, so the best scores of the classic
   game are never touched.
   ========================================================= */

const LEVEL_KEY = 'retroverse:snake-game';
const levelScreen = document.getElementById('level-screen');
const appElement = document.querySelector('.app');

function loadProgress() {
  const fresh = { version: 1, unlocked: 1, levels: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(LEVEL_KEY));
    if (!saved || saved.version !== 1 || typeof saved.levels !== 'object' || !saved.levels) return fresh;
    let unlocked = Math.max(1, Math.floor(saved.unlocked) || 1);
    // A finished level always opens the next one, even in a save made with fewer levels
    for (const key of Object.keys(saved.levels)) {
      if (saved.levels[key] && saved.levels[key].stars > 0) unlocked = Math.max(unlocked, Number(key) + 1);
    }
    return { version: 1, unlocked: Math.min(LEVELS.length, unlocked), levels: saved.levels };
  } catch (error) {
    return fresh;
  }
}

let progressData = loadProgress();

function saveProgress() {
  try {
    localStorage.setItem(LEVEL_KEY, JSON.stringify(progressData));
  } catch (error) { /* storage blocked: levels still work for this visit */ }
}

function tierOf(number) {
  return TIERS.find(function (t) { return number >= t.from && number <= t.to; }).name;
}

// Levels get a little quicker from tier to tier
function levelSpeed(number) {
  return 170 - TIERS.findIndex(function (t) { return number <= t.to; }) * 7;
}

function goalText(level) {
  let text;
  if (level.apples) text = 'Eat ' + level.apples + ' apples';
  else if (level.gems) text = 'Collect all ' + level.gems.length + ' gems';
  else if (level.order) text = 'Eat the numbers 1 to ' + level.order.length + ' in order';
  else if (level.length) text = 'Grow to length ' + level.length;
  else text = 'Stay alive for ' + level.survive + ' steps';
  if (level.exit) text += ', then reach the exit';
  if (level.limit) text += ' within ' + level.limit + ' steps';
  const notes = [];
  if (level.wrap) notes.push('edges wrap round');
  if (level.portals) notes.push('rings are portals');
  if (level.keys) notes.push('keys open doors');
  if (level.gates) notes.push('gates open and shut');
  if (level.ice) notes.push('no turning on ice');
  if (level.arrows) notes.push('arrows steer you');
  if (level.poison || level.rot) notes.push('✕ costs 3 length');
  if (level.movers) notes.push('dodge the guards');
  if (level.hunter) notes.push('a hunter follows you');
  if (level.shrink) notes.push('the walls close in');
  if (level.dark) notes.push('you see only nearby');
  return text + (notes.length ? ' · ' + notes.join(' · ') : '');
}

function renderLevels() {
  const list = document.getElementById('level-list');
  list.textContent = '';
  let total = 0;
  for (const tier of TIERS) {
    const heading = document.createElement('h3');
    heading.textContent = tier.name;
    const grid = document.createElement('div');
    grid.className = 'level-grid';
    for (let n = tier.from; n <= tier.to; n++) {
      const record = progressData.levels[n];
      const stars = record ? record.stars : 0;
      total += stars;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'level-tile' + (stars ? ' done' : '');
      button.dataset.level = n;
      button.disabled = n > progressData.unlocked;
      button.setAttribute('aria-label', 'Level ' + n + ', ' + LEVELS[n - 1].name +
        (button.disabled ? ', locked' : ', ' + stars + ' of 3 stars'));
      const num = document.createElement('b');
      num.textContent = n;
      const mark = document.createElement('small');
      mark.textContent = button.disabled ? '🔒' : '★'.repeat(stars) + '☆'.repeat(3 - stars);
      button.append(num, mark);
      button.addEventListener('click', function () {
        playSound('click');
        startLevel(n);
      });
      grid.appendChild(button);
    }
    list.append(heading, grid);
  }
  document.getElementById('level-total').textContent = '★ ' + total + ' / ' + LEVELS.length * 3;
}

function openLevels() {
  openMenu();
  menuOverlay.hidden = true;
  renderLevels();
  levelScreen.hidden = false;
  appElement.classList.add('picking');
  const current = levelScreen.querySelector('[data-level="' + progressData.unlocked + '"]');
  if (current) {
    current.focus({ preventScroll: true });
    current.scrollIntoView({ block: 'center' });
  }
}

function leaveLevel() {
  levelScreen.hidden = true;
  appElement.classList.remove('picking', 'in-level');
  document.getElementById('level-bar').hidden = true;
  document.getElementById('level-hud').hidden = true;
  document.getElementById('level-result').hidden = true;
  document.getElementById('again-btn').textContent = 'Play Again';
  document.getElementById('menu-btn').textContent = 'Menu';
  state.level = null;
  state.waiting = false;
}

function startLevel(number) {
  if (number < 1 || number > LEVELS.length || number > progressData.unlocked) return;
  clearTimeout(overTimer);
  leaveLevel();
  const level = LEVELS[number - 1];
  const run = newLevelRun(number);
  state.level = run;
  state.snake = run.snake;
  state.prevSnake = run.snake.map(function (p) { return { x: p.x, y: p.y }; });
  state.direction = DIRECTIONS.right;
  state.directionQueue = [];
  state.food = null;
  state.bonus = null;
  state.won = false;
  state.stepMs = levelSpeed(number);
  state.accumulator = 0;
  state.phase = 'playing';
  particles = [];

  appElement.classList.add('in-level');
  document.getElementById('level-bar').hidden = false;
  document.getElementById('level-hud').hidden = false;
  document.getElementById('level-title').textContent =
    'Level ' + number + ' · ' + tierOf(number) + ' · ' + level.name;
  document.getElementById('level-goal').textContent = goalText(level);
  hideAllOverlays();
  syncLevelBoard();
  // Nothing moves until you steer, so there is time to read the board
  state.waiting = true;
  updateLevelHud();
  resizeCanvas();
  canvas.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

// Copies what the drawing code needs from the level
function syncLevelBoard() {
  const run = state.level;
  state.food = run.food >= 0 ? { x: run.food % COLS, y: Math.floor(run.food / COLS) } : null;
  state.snake = run.snake;
  state.direction = DIRECTIONS[run.dir];
}

function updateLevelHud() {
  const run = state.level;
  const level = LEVELS[run.number - 1];
  let goal;
  if (level.length) goal = 'LEN ' + run.snake.length + '/' + level.length;
  else if (level.survive) goal = 'APPLES ' + run.eaten;
  else goal = 'GOT ' + run.eaten + '/' + (level.apples || (level.gems || level.order).length);
  const max = level.survive || level.limit;
  document.getElementById('hud-level').textContent = 'LV ' + run.number;
  document.getElementById('hud-goal').textContent = goal;
  document.getElementById('hud-steps').textContent =
    state.waiting ? 'STEER TO GO' : 'STEP ' + run.steps + (max ? '/' + max : '');
}

function levelTick() {
  const run = state.level;
  const turn = state.directionQueue.shift();
  const name = turn ? Object.keys(DIRECTIONS).find(function (d) { return DIRECTIONS[d] === turn; }) : null;
  state.prevSnake = run.snake.map(function (p) { return { x: p.x, y: p.y }; });
  const eaten = run.eaten;
  const keys = run.keysLeft;
  levelStep(run, name);
  syncLevelBoard();
  if (run.eaten > eaten || run.keysLeft < keys) {
    spawnCrumbs(run.snake[0], 8);
    playSound('eat');
  }
  updateLevelHud();
  if (run.done) completeLevel();
}

function levelStars(run) {
  if (LEVELS[run.number - 1].survive) return run.eaten >= 8 ? 3 : run.eaten >= 4 ? 2 : 1;
  const par = LEVEL_PARS[run.number - 1];
  return run.steps <= par * 1.3 ? 3 : run.steps <= par * 2 ? 2 : 1;
}

function completeLevel() {
  const run = state.level;
  const number = run.number;
  const survival = !!LEVELS[number - 1].survive;
  const won = run.done === 'win';
  const stars = won ? levelStars(run) : 0;
  state.phase = 'over';
  state.won = won;
  state.diedAt = performance.now();
  state.prevSnake = run.snake.map(function (p) { return { x: p.x, y: p.y }; });
  if (won) {
    const score = survival ? run.eaten : run.steps;
    const old = progressData.levels[number];
    let best = score;
    if (old && old.best !== undefined) best = survival ? Math.max(old.best, score) : Math.min(old.best, score);
    progressData.levels[number] = { stars: Math.max(stars, old ? old.stars : 0), best: best };
    progressData.unlocked = Math.max(progressData.unlocked, Math.min(LEVELS.length, number + 1));
    saveProgress();
    playSound('bonus');
  } else {
    playSound('die');
    state.shakeUntil = state.diedAt + 350;
  }

  overTimer = setTimeout(function () {
    overTimer = null;
    document.getElementById('over-title').textContent =
      won ? (number === LEVELS.length ? 'All Clear!' : 'Level Clear') : 'Try Again';
    const record = progressData.levels[number];
    const result = document.getElementById('level-result');
    result.textContent = won
      ? '★'.repeat(stars) + '☆'.repeat(3 - stars) + ' · Best: ' + record.best + (survival ? ' apples' : ' steps')
      : goalText(LEVELS[number - 1]).split(' · ')[0];
    result.hidden = false;
    document.getElementById('new-best').hidden = true;
    document.getElementById('again-btn').textContent = won && number < LEVELS.length ? 'Next Level' : 'Replay';
    document.getElementById('menu-btn').textContent = 'Levels';
    gameOverOverlay.hidden = false;
    document.getElementById('again-btn').focus({ preventScroll: true });
  }, DEATH_SCREEN_DELAY_MS);
}

function restart() {
  if (state.level) startLevel(state.level.number);
  else startGame();
}

function playAgain() {
  if (!state.level) {
    startGame();
    return;
  }
  const number = state.level.number;
  startLevel(state.level.done === 'win' && number < LEVELS.length ? number + 1 : number);
}

// --- Drawing the things only levels have ---

function drawLevelBoard(now) {
  const run = state.level;
  if (!run) return;
  const level = LEVELS[run.number - 1];
  const size = cellSize();
  const at = function (id) { return { x: id % COLS, y: Math.floor(id / COLS) }; };
  const box = function (id, colour, inset) { drawBlock(at(id).x, at(id).y, colour, inset); };
  const label = function (id, text, colour) {
    ctx.fillStyle = colour;
    ctx.font = 'bold ' + Math.round(size * 1.05) + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, (at(id).x + 0.5) * size, (at(id).y + 0.55) * size);
  };

  for (const id of run.ice) box(id, 'rgba(255, 255, 255, 0.55)', 0.5);
  for (const id of run.walls) box(id, LCD[2], 0.5);
  for (const id of run.doors) { box(id, LCD[3], 0.5); box(id, LCD[1], size * 0.3); }
  for (const id of run.gates) {
    if (gatesShut(level, run.steps)) box(id, LCD[3], size * 0.15);
    else box(id, LCD[1], size * 0.3);
  }
  for (const [x, y, dir] of level.arrows || []) {
    label(cellId(x, y), { up: '▲', down: '▼', left: '◀', right: '▶' }[dir], LCD[2]);
  }
  (level.portals || []).forEach(function (pair, i) {
    for (const id of [cellId(pair[0], pair[1]), cellId(pair[2], pair[3])]) label(id, i ? '◎' : '○', LCD[3]);
  });
  if (level.exit) label(cellId(level.exit[0], level.exit[1]), goalReached(run) ? '⚑' : '⊠', LCD[3]);
  for (const id of run.poison) label(id, '✕', LCD[3]);
  for (const id of run.keys) if (id >= 0) label(id, '⚷', LCD[3]);
  for (const id of run.gems) label(id, '◆', LCD[3]);
  run.order.forEach(function (id, i) {
    const number = level.order.length - run.order.length + i + 1;
    if (i === 0 && Math.floor(now / 250) % 2) box(id, LCD[1], 1);
    label(id, String(number), LCD[3]);
  });
  for (const m of run.movers) { drawBlock(m.x, m.y, LCD[3], 1); drawBlock(m.x, m.y, LCD[0], size * 0.35); }
  if (run.hunter) label(cellId(run.hunter.x, run.hunter.y), '☠', LCD[3]);
}

// In the dark levels only the squares near your head can be seen
function drawDarkness() {
  const run = state.level;
  if (!run || !LEVELS[run.number - 1].dark || state.phase === 'over') return;
  const radius = LEVELS[run.number - 1].dark;
  const head = run.snake[0];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (Math.hypot(x - head.x, y - head.y) > radius) drawBlock(x, y, LCD[2], 0);
    }
  }
}

canvas.addEventListener('pointerup', function () { if (state.phase === 'playing') state.waiting = false; });
document.getElementById('levels-btn').addEventListener('click', function () {
  playSound('click');
  openLevels();
});
document.getElementById('levels-back').addEventListener('click', function () {
  playSound('click');
  openMenu();
});

/* =========================================================
   9. START-UP
   ========================================================= */

function init() {
  loadSettings();
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  syncMenuWithState();

  // Show a resting snake behind the menu
  startGame();
  state.phase = 'menu';
  menuOverlay.hidden = false;
  state.food = { x: 14, y: Math.floor(ROWS / 2) };
  updateHud();

  resizeCanvas();
  if (window.ResizeObserver) {
    new ResizeObserver(resizeCanvas).observe(canvas);
  } else {
    window.addEventListener('resize', resizeCanvas);
  }
  requestAnimationFrame(gameLoop);
}

init();
