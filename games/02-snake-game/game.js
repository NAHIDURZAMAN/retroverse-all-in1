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

  if (state.phase === 'playing') {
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
  drawFood(now);
  drawBonus(now);
  drawSnake(now, alpha);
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
    if (state.phase !== 'menu') { playSound('click'); startGame(); }
    return;
  }

  if (key === 'Enter') {
    if (isInteractiveElement(event.target)) return; // let the focused button work
    if (state.phase === 'menu') startFromMenu();
    else if (state.phase === 'over' && !gameOverOverlay.hidden) startGame();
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
  startGame();
});
document.getElementById('menu-btn').addEventListener('click', openMenu);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('restart-btn').addEventListener('click', function () {
  playSound('click');
  if (state.phase === 'menu') startFromMenu();
  else startGame();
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
