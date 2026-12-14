/* =========================================================
   17 · NEON MOTO RUSH: game.js
   A top-down motorcycle highway racer drawn entirely with canvas.
   Plain JavaScript, no libraries.

   Classes:
     Sound   – Web Audio API sound effects + engine hum
     Input   – keyboard + touch controls
     Road    – scrolling road (2, 3 or 4 lanes), lamps, finish line
     Player  – the motorcycle
     Enemy   – traffic: cars, trucks, lane changers, cones, oil
     Pickup  – fuel cans and nitro bottles
     Game    – screens, levels, main loop, fair spawning, collisions, HUD, saving
   ========================================================= */
'use strict';

/* ---------------------------------------------------------
   Constants and tuning
   --------------------------------------------------------- */
const W = 480;                 // logical canvas width
const H = 800;                 // logical canvas height
const PX_PER_METER = 10;       // world pixels per metre of distance
const KMH_FACTOR = 0.3;        // px/s → displayed km/h
const STORAGE_KEY = 'retroverse:neon-moto-rush';

// The road changes width with the number of lanes (see setRoad)
const ROAD = { x: 60, w: 360, lanes: 3, laneW: 120 };

const CFG = {
  player: {
    minSpeed: 200,   // the bike never goes slower: every car is slower than this
    baseMax: 600,    // normal top speed
    nitroMax: 900,   // top speed while boosting
    accel: 320,
    brake: 620,
    drag: 60,        // natural slow-down when no key is pressed
    steer: 360,      // sideways speed (px/s)
  },
  fuel: { max: 100, pickup: 35 },
  lives: 3,
  invulnTime: 2,     // seconds of invulnerability after a crash
  nitroTime: 3,      // seconds of boost
  skidTime: 1.1,     // seconds of skidding on oil
};

const TIMING = { resultMs: 900 };

const CAR_COLORS = [
  ['#ff2d75', '#ff7aa8'],
  ['#ffe94a', '#fff59a'],
  ['#9b5cff', '#c3a0ff'],
  ['#39ff88', '#9dffc4'],
  ['#ff8c1a', '#ffbd75'],
  ['#f0f0ff', '#ffffff'],
];

/* ---------------------------------------------------------
   The 10 levels. Distances in metres, spacing in world pixels,
   speeds in px/s. "mix" says how often each kind of traffic appears.
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Warm-Up Lap', text: 'A quiet night on the highway. Steer between the cars and reach the finish line.',
    length: 1000, lanes: 3, spacing: [420, 620], carSpeed: [90, 140], mix: { car: 1 },
    fuelPerKm: 20, pickupEvery: [2600, 3400], nitroShare: 0.35, par: 19 },
  { name: 'Cone Zone', text: 'Roadworks ahead! Orange cones are dotted across the lanes.',
    length: 1200, lanes: 3, spacing: [340, 520], carSpeed: [90, 150], mix: { car: 0.5, cone: 0.5 },
    fuelPerKm: 22, pickupEvery: [2600, 3400], nitroShare: 0.35, par: 25 },
  { name: 'Oil Slick Avenue', text: 'Black oil puddles make your bike skid. Ride around them if you can.',
    length: 1400, lanes: 3, spacing: [320, 500], carSpeed: [90, 150], mix: { car: 0.5, oil: 0.3, cone: 0.2 },
    fuelPerKm: 24, pickupEvery: [2600, 3400], nitroShare: 0.35, par: 28 },
  { name: 'Fuel Run', text: 'A long road and a small tank. You must grab red fuel cans to make it.',
    length: 2000, lanes: 3, spacing: [320, 500], carSpeed: [90, 150], mix: { car: 0.7, cone: 0.3 },
    fuelPerKm: 75, pickupEvery: [1900, 2600], nitroShare: 0.15, par: 42 },
  { name: 'Four-Lane Freeway', text: 'Four lanes and much more traffic. Keep looking ahead!',
    length: 1800, lanes: 4, spacing: [260, 400], carSpeed: [80, 160], mix: { car: 0.8, cone: 0.2 },
    fuelPerKm: 25, pickupEvery: [2400, 3200], nitroShare: 0.35, par: 38 },
  { name: 'Truck Convoy', text: 'Long trucks take up a lot of road. Plan your gaps early.',
    length: 2000, lanes: 3, spacing: [330, 490], carSpeed: [90, 150], mix: { car: 0.45, truck: 0.4, cone: 0.15 },
    fuelPerKm: 25, pickupEvery: [2400, 3200], nitroShare: 0.35, par: 45 },
  { name: 'Nitro Alley', text: 'Blue nitro everywhere! Boost to smash straight through traffic.',
    length: 2500, lanes: 3, spacing: [280, 430], carSpeed: [90, 160], mix: { car: 0.6, cone: 0.25, oil: 0.15 },
    fuelPerKm: 25, pickupEvery: [1400, 2000], nitroShare: 0.75, par: 43 },
  { name: 'Blinker Boulevard', text: 'Some drivers change lanes! Watch for flashing yellow blinkers.',
    length: 2000, lanes: 3, spacing: [340, 500], carSpeed: [120, 170], mix: { car: 0.4, changer: 0.45, cone: 0.15 },
    fuelPerKm: 25, pickupEvery: [2400, 3200], nitroShare: 0.35, par: 42 },
  { name: 'Midnight Run', text: 'The street lamps are out. Only your headlight shows the road ahead.',
    length: 2000, lanes: 3, spacing: [340, 500], carSpeed: [90, 150], mix: { car: 0.6, cone: 0.25, oil: 0.15 },
    fuelPerKm: 25, pickupEvery: [2400, 3200], nitroShare: 0.3, night: true, maxSpeed: 500, par: 48 },
  { name: 'Neon Gauntlet', text: 'The final ride: four lanes, trucks, blinkers, cones, oil and a hungry engine.',
    length: 3500, lanes: 4, spacing: [240, 370], carSpeed: [80, 165], mix: { car: 0.4, truck: 0.15, changer: 0.15, cone: 0.15, oil: 0.15 },
    fuelPerKm: 45, pickupEvery: [2000, 2700], nitroShare: 0.3, par: 72 },
];

/** Free Ride: an endless road that gets harder the further you go (difficulty 1 → 3 over 3 km). */
function freeRideConfig(distance) {
  const d = Math.min(3, 1 + distance / 1500);
  const mix = { car: 0.55, cone: 0.2, oil: 0.15 };
  if (d > 1.5) mix.truck = 0.12;
  if (d > 2) mix.changer = 0.12;
  return {
    name: 'Free Ride', length: Infinity, lanes: 3, difficulty: d,
    spacing: [300 / (0.6 + 0.4 * d), 480 / (0.6 + 0.4 * d)],
    carSpeed: [80, 150 + 10 * d], mix,
    fuelPerKm: 45 + 15 * d, pickupEvery: [2200, 3200], nitroShare: 0.35,
    maxSpeed: CFG.player.baseMax + (d - 1) * 40,
  };
}

/* ---------------------------------------------------------
   Helpers
   --------------------------------------------------------- */
/** A small seeded random number generator (mulberry32), so tests can repeat a ride exactly. */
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
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const laneCenter = (i) => ROAD.x + ROAD.laneW * i + ROAD.laneW / 2;
const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

function setRoad(lanes) {
  ROAD.lanes = lanes;
  ROAD.laneW = lanes >= 4 ? 100 : 120;
  ROAD.w = ROAD.lanes * ROAD.laneW;
  ROAD.x = (W - ROAD.w) / 2;
}

/** Pick a key of a { name: weight } object, using the weights as chances. */
function pickWeighted(weights) {
  const keys = Object.keys(weights);
  let total = 0;
  keys.forEach((k) => { total += weights[k]; });
  let r = random() * total;
  for (const k of keys) {
    r -= weights[k];
    if (r < 0) return k;
  }
  return keys[keys.length - 1];
}

/** Axis-aligned bounding box overlap test. */
function aabb(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Path a rounded rectangle (works in browsers without ctx.roundRect). */
function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatDistance(m) {
  return m >= 1000 ? (m / 1000).toFixed(2) + ' km' : Math.floor(m) + ' m';
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

/** Stars: ★ finishing · ★ no crashes · ★ within the par time. */
function starsFor(crashes, seconds, par) {
  return 1 + (crashes === 0 ? 1 : 0) + (seconds <= par ? 1 : 0);
}

/* =========================================================
   Sound: all effects are synthesized with the Web Audio API
   ========================================================= */
class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engine = null;
    this.noiseBuffer = null;
    this.muted = false;
  }

  /** Create / resume the audio context. Must be called from a user gesture. */
  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);

      // One second of white noise, reused for crashes, skids and whooshes
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  /** Short tone with optional pitch slide. */
  tone(freq, dur, type = 'square', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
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
  }

  /** Filtered noise burst. */
  noise(dur, vol = 0.4, freq = 1000, type = 'lowpass', sweepTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }

  /** Continuous engine hum: two detuned oscillators through a low-pass filter. */
  startEngine() {
    if (!this.ctx || this.engine) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.value = 60;
    osc2.frequency.value = 30;
    filter.type = 'lowpass';
    filter.frequency.value = 600;
    gain.gain.value = 0;
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain).connect(this.master);
    osc1.start();
    osc2.start();
    gain.gain.setTargetAtTime(0.07, this.ctx.currentTime, 0.1);
    this.engine = { osc1, osc2, filter, gain };
  }

  /** ratio: 0..1 of top speed. */
  updateEngine(ratio, boosting) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    const f = 45 + ratio * 140;
    this.engine.osc1.frequency.setTargetAtTime(f, t, 0.08);
    this.engine.osc2.frequency.setTargetAtTime(f / 2, t, 0.08);
    this.engine.filter.frequency.setTargetAtTime(boosting ? 1800 : 500 + ratio * 700, t, 0.1);
  }

  setEngineVolume(on) {
    if (!this.engine) return;
    this.engine.gain.gain.setTargetAtTime(on ? 0.07 : 0, this.ctx.currentTime, 0.05);
  }

  stopEngine() {
    if (!this.engine) return;
    const e = this.engine;
    const t = this.ctx.currentTime;
    e.gain.gain.setTargetAtTime(0, t, 0.05);
    e.osc1.stop(t + 0.3);
    e.osc2.stop(t + 0.3);
    this.engine = null;
  }

  // ---- Named effects ----
  crash()    { this.noise(0.6, 0.7, 900, 'lowpass', 120); this.tone(140, 0.45, 'square', 0.25, 40); }
  smash()    { this.noise(0.3, 0.5, 2000, 'bandpass', 400); this.tone(300, 0.2, 'square', 0.15, 80); }
  skid()     { this.noise(0.7, 0.3, 3000, 'bandpass', 1200); this.tone(900, 0.5, 'sawtooth', 0.06, 500); }
  pickup()   { this.tone(660, 0.08, 'square', 0.18); this.tone(990, 0.12, 'square', 0.18, null, 0.08); }
  nitro()    { this.noise(0.9, 0.4, 300, 'bandpass', 4000); this.tone(200, 0.8, 'sawtooth', 0.12, 800); }
  bonus()    { this.tone(1200, 0.06, 'triangle', 0.12); }
  lowFuel()  { this.tone(440, 0.12, 'square', 0.12); }
  click()    { this.tone(520, 0.05, 'square', 0.1); }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'square', 0.16, null, i * 0.11));
  }
  gameOver() {
    this.tone(440, 0.25, 'square', 0.2, 330);
    this.tone(330, 0.25, 'square', 0.2, 247, 0.25);
    this.tone(247, 0.6, 'square', 0.2, 110, 0.5);
  }
}

/* =========================================================
   Input: keyboard and on-screen touch buttons
   ========================================================= */
class Input {
  constructor(game) {
    this.game = game;
    this.state = { left: false, right: false, up: false, down: false };

    this.keyMap = {
      ArrowLeft: 'left', a: 'left', A: 'left',
      ArrowRight: 'right', d: 'right', D: 'right',
      ArrowUp: 'up', w: 'up', W: 'up',
      ArrowDown: 'down', s: 'down', S: 'down',
    };

    document.addEventListener('keydown', (e) => this.onKey(e, true));
    document.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.clear());

    this.bindTouch();
  }

  onKey(e, down) {
    const action = this.keyMap[e.key];
    if (action) {
      if (this.game.state === 'playing' || !down) {
        this.state[action] = down;
        e.preventDefault();
      }
      if (down && this.game.state === 'levels') this.game.moveLevelFocus(action, e);
      return;
    }
    if (!down || e.repeat) return;
    if (this.game.handleKey(e.key)) e.preventDefault();
  }

  /** Hold-to-press touch buttons using pointer events. */
  bindTouch() {
    document.querySelectorAll('[data-control]').forEach((btn) => {
      const key = btn.dataset.control;
      const press = (e) => {
        e.preventDefault();
        this.state[key] = true;
        btn.classList.add('active');
        if (btn.setPointerCapture && e.pointerId !== undefined) {
          try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        }
      };
      const release = () => {
        this.state[key] = false;
        btn.classList.remove('active');
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  clear() {
    for (const k in this.state) this.state[k] = false;
    document.querySelectorAll('.touch-btn.active').forEach((b) => b.classList.remove('active'));
  }
}

/* =========================================================
   Road: scrolling background, lane markings, roadside
   ========================================================= */
class Road {
  constructor() {
    this.offset = 0; // grows as the world scrolls down
    this.lampsOn = true;
  }

  update(dy) {
    // Keep the offset bounded; 400 is a multiple of every pattern period used below
    this.offset = (this.offset + dy) % 400;
  }

  /** Screen positions of the street lamps (also used to light up the night). */
  lampPositions() {
    const list = [];
    const right = ROAD.x + ROAD.w + (W - ROAD.x - ROAD.w) / 2;
    for (let i = -1; i * 200 < H + 200; i++) {
      const y = i * 200 + (this.offset % 200);
      list.push({ x: ROAD.x / 2, y });
      list.push({ x: right, y: y + 100 });
    }
    return list;
  }

  draw(ctx) {
    const off = this.offset;
    const right = ROAD.x + ROAD.w;

    // --- Background (roadside) ---
    ctx.fillStyle = '#0a0518';
    ctx.fillRect(0, 0, W, H);

    // Alternating roadside bands (period 100px)
    for (let i = -2; i * 50 < H + 100; i++) {
      const y = i * 50 + (off % 100);
      ctx.fillStyle = i % 2 === 0 ? '#140a33' : '#0e0726';
      ctx.fillRect(0, y, ROAD.x, 50);
      ctx.fillRect(right, y, W - right, 50);
    }

    // Neon street lamps on both sides
    this.lampPositions().forEach((l) => this.drawLamp(ctx, l.x, l.y, this.lampsOn));

    // --- Asphalt ---
    const grad = ctx.createLinearGradient(ROAD.x, 0, right, 0);
    grad.addColorStop(0, '#15142a');
    grad.addColorStop(0.5, '#1d1c36');
    grad.addColorStop(1, '#15142a');
    ctx.fillStyle = grad;
    ctx.fillRect(ROAD.x, 0, ROAD.w, H);

    // --- Rumble strips (red/white blocks, scroll with the road) ---
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#f0f0ff';
    ctx.setLineDash([]);
    this.vLine(ctx, ROAD.x + 5);
    this.vLine(ctx, right - 5);
    ctx.strokeStyle = '#ff2d75';
    ctx.setLineDash([40, 40]);
    ctx.lineDashOffset = -off;
    this.vLine(ctx, ROAD.x + 5);
    this.vLine(ctx, right - 5);

    // --- Neon edge lines ---
    ctx.setLineDash([]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#00e5ff';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 10;
    this.vLine(ctx, ROAD.x + 13);
    this.vLine(ctx, right - 13);
    ctx.shadowBlur = 0;

    // --- Dashed lane dividers ---
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(240, 240, 255, 0.75)';
    ctx.setLineDash([50, 50]);
    ctx.lineDashOffset = -off;
    for (let i = 1; i < ROAD.lanes; i++) this.vLine(ctx, ROAD.x + ROAD.laneW * i);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  }

  /** Checkered finish line across the road at screen height y. */
  drawFinish(ctx, y) {
    const size = 12;
    const cols = Math.ceil(ROAD.w / size);
    for (let row = 0; row < 2; row++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (row + c) % 2 === 0 ? '#ffffff' : '#101028';
        ctx.fillRect(ROAD.x + c * size, y + row * size, Math.min(size, ROAD.w - c * size), size);
      }
    }
    ctx.fillStyle = '#ffe94a';
    ctx.shadowColor = '#ffe94a';
    ctx.shadowBlur = 12;
    ctx.font = 'bold 18px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('FINISH', W / 2, y - 6);
    ctx.shadowBlur = 0;
  }

  vLine(ctx, x) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  drawLamp(ctx, x, y, on) {
    if (on) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 22);
      g.addColorStop(0, 'rgba(255, 45, 117, 0.9)');
      g.addColorStop(1, 'rgba(255, 45, 117, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = on ? '#ffd1e1' : '#3a3050';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* =========================================================
   Player: the motorcycle
   ========================================================= */
class Player {
  constructor() {
    this.w = 34;
    this.h = 72;
    this.reset();
  }

  reset() {
    this.x = laneCenter(Math.floor(ROAD.lanes / 2));
    this.y = H - 180;
    this.speed = 260;
    this.vx = 0;
    this.tilt = 0;
    this.invuln = 0;   // seconds left of post-crash invulnerability
    this.skid = 0;     // seconds left of oil skid
    this.skidDir = 1;
    this.nitro = 0;    // seconds left of boost
  }

  update(dt, input, maxSpeed) {
    const p = CFG.player;
    const max = this.nitro > 0 ? p.nitroMax : maxSpeed;

    // --- Throttle / brake ---
    if (this.nitro > 0) {
      this.nitro = Math.max(0, this.nitro - dt);
      this.speed += p.accel * 2.5 * dt;
    } else if (input.up) {
      this.speed += p.accel * dt;
    } else if (input.down) {
      this.speed -= p.brake * dt;
    } else {
      this.speed -= p.drag * dt;
    }
    // After nitro ends, ease back down to the normal top speed
    if (this.speed > max) this.speed = Math.max(max, this.speed - p.brake * 0.6 * dt);
    this.speed = Math.max(p.minSpeed, Math.min(this.speed, p.nitroMax));

    // --- Steering (smoothed) ---
    let dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (this.skid > 0) {
      // Oil: the bike wobbles and steering barely works
      this.skid = Math.max(0, this.skid - dt);
      dir = this.skidDir * Math.sin(this.skid * 14) * 1.2 + dir * 0.3;
    }
    const steerSpeed = p.steer * (0.75 + 0.45 * Math.min(1, this.speed / p.baseMax));
    const targetVx = dir * steerSpeed;
    this.vx += (targetVx - this.vx) * Math.min(1, dt * 10);
    this.x += this.vx * dt;

    // Keep the bike on the road
    const minX = ROAD.x + 16 + this.w / 2;
    const maxX = ROAD.x + ROAD.w - 16 - this.w / 2;
    if (this.x < minX) { this.x = minX; this.vx = 0; }
    if (this.x > maxX) { this.x = maxX; this.vx = 0; }

    // Lean into turns
    this.tilt = (this.vx / steerSpeed) * 0.3;

    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
  }

  /** Slightly smaller than the drawing so near-misses feel fair. */
  getBounds() {
    return { x: this.x - this.w / 2 + 5, y: this.y - this.h / 2 + 5, w: this.w - 10, h: this.h - 10 };
  }

  draw(ctx, time, beamLength) {
    ctx.save();
    // Blink while invulnerable
    if (this.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;

    ctx.translate(this.x, this.y);
    let rot = this.tilt;
    if (this.skid > 0) rot += Math.sin(time * 30) * 0.25;
    ctx.rotate(rot);

    const h2 = this.h / 2;

    // Headlight beam (front = up)
    const beam = ctx.createLinearGradient(0, -h2, 0, -h2 - beamLength);
    beam.addColorStop(0, 'rgba(255, 245, 180, 0.35)');
    beam.addColorStop(1, 'rgba(255, 245, 180, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-6, -h2 + 2);
    ctx.lineTo(-beamLength * 0.3, -h2 - beamLength);
    ctx.lineTo(beamLength * 0.3, -h2 - beamLength);
    ctx.lineTo(6, -h2 + 2);
    ctx.closePath();
    ctx.fill();

    // Nitro flame out of the back
    if (this.nitro > 0) {
      const len = 30 + Math.random() * 25;
      const flame = ctx.createLinearGradient(0, h2, 0, h2 + len);
      flame.addColorStop(0, '#ffffff');
      flame.addColorStop(0.3, '#00e5ff');
      flame.addColorStop(1, 'rgba(155, 92, 255, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-8, h2 - 4);
      ctx.lineTo(0, h2 + len);
      ctx.lineTo(8, h2 - 4);
      ctx.closePath();
      ctx.fill();
    }

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    roundRect(ctx, -10, -h2 + 6, 24, this.h, 10);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#0c0c12';
    roundRect(ctx, -7, 10, 14, 26, 6); ctx.fill();   // rear
    roundRect(ctx, -6, -h2, 12, 22, 5); ctx.fill();  // front
    ctx.fillStyle = '#44445a';
    ctx.fillRect(-1.5, 14, 3, 18);
    ctx.fillRect(-1.5, -h2 + 4, 3, 14);

    // Body / fairing
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#00c8e0';
    roundRect(ctx, -11, -20, 22, 38, 9);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Racing stripe
    ctx.fillStyle = '#e8ffff';
    ctx.fillRect(-2, -20, 4, 14);

    // Handlebars
    ctx.strokeStyle = '#d8d8e8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-17, -16);
    ctx.lineTo(17, -16);
    ctx.stroke();

    // Rider: shoulders, arms, helmet
    ctx.fillStyle = '#ff2d75';
    ctx.beginPath();
    ctx.ellipse(0, 4, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff2d75';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-11, 0); ctx.lineTo(-16, -15);
    ctx.moveTo(11, 0);  ctx.lineTo(16, -15);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#101028';
    ctx.beginPath();
    ctx.arc(0, -6, 6, Math.PI * 1.1, Math.PI * 1.9);
    ctx.lineTo(0, -6);
    ctx.fill();

    // Tail light
    ctx.fillStyle = '#ff3355';
    ctx.shadowColor = '#ff3355';
    ctx.shadowBlur = 8;
    ctx.fillRect(-5, h2 - 2, 10, 3);
    ctx.shadowBlur = 0;

    ctx.restore();
  }
}

/* =========================================================
   Enemy: traffic and road obstacles
   type: 'car' | 'truck' | 'changer' | 'cone' | 'oil'
   A "changer" is a car that blinks and then moves into the next lane.
   ========================================================= */
class Enemy {
  constructor(type, lane, cfg) {
    this.type = type;
    this.lane = lane;
    this.lanes = [lane];      // every lane it might use (for the fairness check)
    this.dead = false;
    this.passed = false;
    this.speed = 0;

    if (type === 'car' || type === 'changer') {
      this.w = 52;
      this.h = 92;
      this.speed = rand(cfg.carSpeed[0], cfg.carSpeed[1]);
      const c = CAR_COLORS[Math.floor(random() * CAR_COLORS.length)];
      this.color = c[0];
      this.roof = c[1];
      if (type === 'changer') {
        const options = [lane - 1, lane + 1].filter((l) => l >= 0 && l < ROAD.lanes);
        this.target = options[Math.floor(random() * options.length)];
        this.lanes = [lane, this.target];
        this.shift = 0;        // 0 → 1 while it moves across
      }
    } else if (type === 'truck') {
      this.w = 58;
      this.h = 150;
      this.speed = rand(cfg.carSpeed[0], Math.min(cfg.carSpeed[1], 130));
      this.color = ['#00e5ff', '#ff8c1a', '#9b5cff'][Math.floor(random() * 3)];
    } else if (type === 'cone') {
      this.w = 28;
      this.h = 28;
    } else { // oil
      this.w = 58;
      this.h = 40;
      this.rot = rand(-0.4, 0.4);
    }
    this.x = laneCenter(lane) + (type === 'cone' || type === 'oil' ? rand(-ROAD.laneW * 0.2, ROAD.laneW * 0.2) : 0);
    this.y = -this.h / 2 - 10;
  }

  /** Objects move down the screen at (player speed − own speed). */
  update(dt, playerSpeed) {
    this.y += (playerSpeed - this.speed) * dt;
    if (this.type === 'changer' && this.y > 60 && this.shift < 1) {
      // Blinks while entering the screen, then glides into the next lane
      this.shift = Math.min(1, this.shift + dt * 2);
      const from = laneCenter(this.lane), to = laneCenter(this.target);
      const k = this.shift * this.shift * (3 - 2 * this.shift);
      this.x = from + (to - from) * k;
    }
  }

  /** True for things that end in a crash (oil only makes you skid). */
  get blocks() { return this.type !== 'oil'; }

  isOffscreen() {
    return this.y - this.h / 2 > H + 40;
  }

  getBounds() {
    const s = this.type === 'oil' ? 8 : 4;
    return { x: this.x - this.w / 2 + s, y: this.y - this.h / 2 + s, w: this.w - s * 2, h: this.h - s * 2 };
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.type === 'car' || this.type === 'changer') this.drawCar(ctx, time);
    else if (this.type === 'truck') this.drawTruck(ctx);
    else if (this.type === 'cone') this.drawCone(ctx);
    else this.drawOil(ctx);
    ctx.restore();
  }

  drawCar(ctx, time) {
    const w = this.w, h = this.h, w2 = w / 2, h2 = h / 2;

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    roundRect(ctx, -w2 + 4, -h2 + 6, w, h, 12);
    ctx.fill();

    // Wheels peeking out
    ctx.fillStyle = '#0a0a10';
    ctx.fillRect(-w2 - 3, -h2 + 14, 6, 18);
    ctx.fillRect(w2 - 3, -h2 + 14, 6, 18);
    ctx.fillRect(-w2 - 3, h2 - 30, 6, 18);
    ctx.fillRect(w2 - 3, h2 - 30, 6, 18);

    // Body
    ctx.fillStyle = this.color;
    roundRect(ctx, -w2, -h2, w, h, 12);
    ctx.fill();

    // Windshield (front faces up, the same direction as the player)
    ctx.fillStyle = '#0d1430';
    roundRect(ctx, -w2 + 6, -h2 + 18, w - 12, 18, 5);
    ctx.fill();

    // Roof
    ctx.fillStyle = this.roof;
    roundRect(ctx, -w2 + 8, -h2 + 38, w - 16, 26, 5);
    ctx.fill();

    // Rear window
    ctx.fillStyle = '#0d1430';
    roundRect(ctx, -w2 + 8, h2 - 25, w - 16, 12, 4);
    ctx.fill();

    // Headlights
    ctx.fillStyle = '#fff6b0';
    ctx.fillRect(-w2 + 5, -h2 + 2, 10, 5);
    ctx.fillRect(w2 - 15, -h2 + 2, 10, 5);

    this.drawTaillights(ctx);

    // Mirrors
    ctx.fillStyle = this.color;
    ctx.fillRect(-w2 - 5, -h2 + 34, 5, 6);
    ctx.fillRect(w2, -h2 + 34, 5, 6);

    // Blinkers on the side it is moving to
    if (this.type === 'changer' && this.shift < 1 && Math.floor(time * 6) % 2 === 0) {
      const side = this.target > this.lane ? 1 : -1;
      ctx.fillStyle = '#ffd000';
      ctx.shadowColor = '#ffd000';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(side * (w2 - 2), -h2 + 4, 5, 0, Math.PI * 2);
      ctx.arc(side * (w2 - 2), h2 - 4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  /** Glowing taillights (what the rider sees, even at night). */
  drawTaillights(ctx) {
    const w2 = this.w / 2, h2 = this.h / 2;
    ctx.fillStyle = '#ff1f4b';
    ctx.shadowColor = '#ff1f4b';
    ctx.shadowBlur = 12;
    ctx.fillRect(-w2 + 4, h2 - 6, 12, 4);
    ctx.fillRect(w2 - 16, h2 - 6, 12, 4);
    ctx.shadowBlur = 0;
  }

  drawTruck(ctx) {
    const w2 = this.w / 2, h2 = this.h / 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    roundRect(ctx, -w2 + 4, -h2 + 6, this.w, this.h, 6);
    ctx.fill();
    // Wheels
    ctx.fillStyle = '#0a0a10';
    [-h2 + 10, h2 - 48, h2 - 24].forEach((y) => {
      ctx.fillRect(-w2 - 3, y, 6, 18);
      ctx.fillRect(w2 - 3, y, 6, 18);
    });
    // Cab
    ctx.fillStyle = '#d8d8e8';
    roundRect(ctx, -w2 + 2, -h2, this.w - 4, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#0d1430';
    roundRect(ctx, -w2 + 8, -h2 + 8, this.w - 16, 12, 4);
    ctx.fill();
    // Trailer with neon stripes
    ctx.fillStyle = '#2a2845';
    roundRect(ctx, -w2, -h2 + 38, this.w, this.h - 38, 4);
    ctx.fill();
    ctx.strokeStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 3;
    ctx.strokeRect(-w2 + 4, -h2 + 42, this.w - 8, this.h - 46);
    ctx.shadowBlur = 0;
    this.drawTaillights(ctx);
  }

  drawCone(ctx) {
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(-12, -10, 28, 28);
    // Square base
    ctx.fillStyle = '#d96a00';
    roundRect(ctx, -14, -14, 28, 28, 4);
    ctx.fill();
    // Cone seen from above: circles inside each other
    ctx.fillStyle = '#ff8c1a';
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8c1a';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  }

  drawOil(ctx) {
    ctx.rotate(this.rot);
    ctx.fillStyle = '#05050a';
    ctx.beginPath();
    ctx.ellipse(0, 0, this.w / 2, this.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(this.w / 2 - 6, 8, 10, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(-this.w / 2 + 8, -8, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Rainbow sheen
    ctx.strokeStyle = 'rgba(155, 92, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-4, -3, 14, 7, 0.3, 0, Math.PI * 1.3);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.4)';
    ctx.beginPath();
    ctx.ellipse(6, 4, 9, 4, -0.2, 0, Math.PI);
    ctx.stroke();
  }
}

/* =========================================================
   Pickup: fuel cans and nitro bottles
   type: 'fuel' | 'nitro'
   ========================================================= */
class Pickup {
  constructor(type, lane) {
    this.type = type;
    this.w = 32;
    this.h = 36;
    this.x = laneCenter(lane);
    this.y = -this.h;
    this.t = random() * 10; // animation phase
    this.dead = false;
  }

  update(dt, playerSpeed) {
    this.y += playerSpeed * dt;
    this.t += dt;
  }

  isOffscreen() { return this.y > H + 60; }

  getBounds() {
    return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h };
  }

  draw(ctx) {
    const color = this.type === 'fuel' ? '#ff3b3b' : '#00e5ff';
    const pulse = 1 + Math.sin(this.t * 6) * 0.12;

    ctx.save();
    ctx.translate(this.x, this.y);

    // Pulsing glow
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 30 * pulse);
    g.addColorStop(0, color + 'aa');
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 30 * pulse, 0, Math.PI * 2);
    ctx.fill();

    if (this.type === 'fuel') {
      // Jerry can
      ctx.fillStyle = '#d61f1f';
      roundRect(ctx, -12, -14, 24, 30, 4);
      ctx.fill();
      ctx.fillStyle = '#ff6b6b';
      ctx.fillRect(-8, -20, 8, 7);           // spout
      ctx.strokeStyle = '#7a0d0d';
      ctx.lineWidth = 2;
      ctx.beginPath();                        // X embossing
      ctx.moveTo(-8, -8); ctx.lineTo(8, 12);
      ctx.moveTo(8, -8);  ctx.lineTo(-8, 12);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('F', 0, 2);
    } else {
      // Nitro bottle
      ctx.fillStyle = '#0a84ff';
      roundRect(ctx, -9, -12, 18, 30, 7);
      ctx.fill();
      ctx.fillStyle = '#c8f6ff';
      ctx.fillRect(-4, -19, 8, 8);           // valve
      ctx.fillStyle = '#00e5ff';
      ctx.fillRect(-9, -2, 18, 6);           // band
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', 0, 11);
    }
    ctx.restore();
  }
}

/* =========================================================
   Game: screens, levels, main loop, spawning, collisions, HUD
   ========================================================= */
class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.dark = document.createElement('canvas');   // the night layer for Midnight Run
    this.dark.width = W;
    this.dark.height = H;

    this.road = new Road();
    this.player = new Player();
    this.sound = new Sound();
    this.input = new Input(this);

    // 'menu' | 'levels' | 'intro' | 'playing' | 'paused' | 'over' | 'result'
    this.state = 'menu';
    this.mode = 'level';        // 'level' or 'free'
    this.levelIndex = 0;
    this.progress = { unlocked: 1, levels: {}, freeBest: 0 };
    this.soundOn = true;

    this.cacheUI();
    this.bindUI();
    this.loadProgress();
    this.setupTouch();
    this.resetRun();
    this.refreshMuteUI();
    this.showOverlay('menu');
    this.updateMenu();

    this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  /* ---------- UI wiring ---------- */
  cacheUI() {
    const $ = (id) => document.getElementById(id);
    this.ui = {
      hud: $('hud'),
      levelName: $('hud-level'),
      score: $('hud-score'),
      speed: $('hud-speed'),
      distance: $('hud-distance'),
      lives: $('hud-lives'),
      fuel: $('hud-fuel'),
      nitro: $('hud-nitro'),
      muteBtn: $('mute-btn'),
      menuSoundBtn: $('menu-sound-btn'),
      pauseBtn: $('pause-btn'),
      menu: $('menu-screen'),
      levels: $('levels-screen'),
      intro: $('intro-screen'),
      pause: $('pause-screen'),
      result: $('result-screen'),
      totalStars: $('total-stars'),
      freeBest: $('free-best'),
      levelGrid: $('level-grid'),
      introNumber: $('intro-number'),
      introTitle: $('intro-title'),
      introText: $('intro-text'),
      introFacts: $('intro-facts'),
      resultTitle: $('result-title'),
      resultReason: $('result-reason'),
      resultStars: $('result-stars'),
      newRecord: $('new-record'),
      finalScore: $('final-score'),
      finalDistance: $('final-distance'),
      finalTime: $('final-time'),
      finalTimeLabel: $('final-time-label'),
      nextBtn: $('next-btn'),
      touch: $('touch-controls'),
    };
  }

  bindUI() {
    const on = (id, fn) => document.getElementById(id).addEventListener('click', (e) => {
      e.currentTarget.blur(); // keep Space from re-clicking the focused button
      this.sound.init();
      fn();
    });
    on('levels-btn', () => this.openLevels());
    on('free-btn', () => this.startFreeRide());
    on('menu-sound-btn', () => this.toggleMute());
    on('levels-back', () => this.openMenu());
    on('intro-start', () => this.startLevel(this.levelIndex));
    on('intro-back', () => this.openLevels());
    on('resume-btn', () => this.togglePause());
    on('pause-restart-btn', () => this.restart());
    on('pause-quit-btn', () => this.quit());
    on('pause-btn', () => this.togglePause());
    on('mute-btn', () => this.toggleMute());
    on('next-btn', () => this.openIntro(this.levelIndex + 1));
    on('retry-btn', () => this.restart());
    on('result-levels-btn', () => (this.mode === 'free' ? this.openMenu() : this.openLevels()));
    on('result-menu-btn', () => this.openMenu());

    // Auto-pause when the tab is hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.togglePause();
    });
  }

  setupTouch() {
    this.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 ||
      !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  }

  /** Keys that are not driving controls. Returns true if the key was used. */
  handleKey(key) {
    const s = this.state;
    if (key === 'm' || key === 'M') { this.sound.init(); this.toggleMute(); return true; }
    if (key === ' ' || key === 'p' || key === 'P') {
      if (s === 'playing' || s === 'paused') { this.togglePause(); return true; }
      return false;
    }
    if ((key === 'r' || key === 'R') && (s === 'playing' || s === 'paused' || s === 'result')) { this.restart(); return true; }
    if (key === 'Escape') {
      if (s === 'playing' || s === 'paused' || s === 'result') this.quit();
      else if (s === 'intro') this.openLevels();
      else if (s === 'levels') this.openMenu();
      else return false;
      return true;
    }
    if (key === 'Enter') {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON' && s !== 'playing') return false;
      this.sound.init();
      if (s === 'menu') this.openLevels();
      else if (s === 'levels') this.openIntro(Math.min(this.levelIndex, this.progress.unlocked - 1));
      else if (s === 'intro') this.startLevel(this.levelIndex);
      else if (s === 'result') {
        if (!this.ui.nextBtn.hidden) this.openIntro(this.levelIndex + 1); else this.restart();
      } else return false;
      return true;
    }
    return false;
  }

  /** Arrow keys move between the level tiles. */
  moveLevelFocus(action, e) {
    const tiles = Array.from(this.ui.levelGrid.querySelectorAll('.level-tile'));
    const at = tiles.indexOf(document.activeElement);
    const step = { left: -1, right: 1, up: -5, down: 5 }[action];
    const next = clamp((at < 0 ? 0 : at + step), 0, tiles.length - 1);
    if (!tiles[next].disabled) tiles[next].focus();
    e.preventDefault();
  }

  showOverlay(name) {
    // Don't leave keyboard focus on a button of a screen that is closing
    const focused = document.activeElement;
    if (focused && focused.closest && focused.closest('.overlay') && !focused.closest('#' + (name ? name + '-screen' : 'none'))) focused.blur();
    ['menu', 'levels', 'intro', 'pause', 'result'].forEach((n) => this.ui[n].classList.toggle('active', n === name));
    const riding = name === null || name === 'pause';
    this.ui.hud.classList.toggle('hidden', !riding);
    this.ui.touch.classList.toggle('hidden', !(riding && this.isTouch));
  }

  refreshMuteUI() {
    const m = !this.soundOn;
    this.ui.muteBtn.textContent = m ? '🔇' : '🔊';
    this.ui.muteBtn.setAttribute('aria-pressed', String(!m));
    this.ui.menuSoundBtn.textContent = m ? 'SOUND: OFF' : 'SOUND: ON';
  }

  toggleMute() {
    this.soundOn = !this.soundOn;
    this.sound.setMuted(!this.soundOn);
    this.refreshMuteUI();
    this.saveProgress();
  }

  /* ---------- Menus ---------- */
  totalStars() {
    let n = 0;
    Object.keys(this.progress.levels).forEach((k) => { n += this.progress.levels[k].stars || 0; });
    return n;
  }

  updateMenu() {
    this.ui.totalStars.textContent = this.totalStars() + ' / 30 ★';
    this.ui.freeBest.textContent = this.progress.freeBest;
  }

  openMenu() {
    this.stopRide();
    this.state = 'menu';
    this.mode = 'level';
    this.resetRun();
    this.updateMenu();
    this.showOverlay('menu');
  }

  openLevels() {
    this.stopRide();
    this.state = 'levels';
    this.mode = 'level';
    const grid = this.ui.levelGrid;
    grid.innerHTML = '';
    LEVELS.forEach((level, i) => {
      const rec = this.progress.levels[i + 1];
      const locked = i >= this.progress.unlocked;
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'level-tile';
      tile.disabled = locked;
      const stars = rec ? rec.stars : 0;
      tile.innerHTML = '<span class="tile-num">' + (locked ? '🔒' : i + 1) + '</span>' +
        '<span class="tile-stars">' + '★'.repeat(stars) + '<i>' + '★'.repeat(3 - stars) + '</i></span>';
      tile.setAttribute('aria-label', 'Level ' + (i + 1) + ': ' + level.name + (locked ? ', locked' : ', ' + stars + ' of 3 stars'));
      tile.title = level.name;
      tile.addEventListener('click', () => { this.sound.init(); this.openIntro(i); });
      grid.appendChild(tile);
    });
    this.showOverlay('levels');
    const focus = grid.children[Math.min(this.levelIndex, this.progress.unlocked - 1)];
    if (focus) focus.focus();
  }

  openIntro(index) {
    if (index >= LEVELS.length) { this.openLevels(); return; }
    this.stopRide();
    this.state = 'intro';
    this.mode = 'level';
    this.levelIndex = index;
    const level = LEVELS[index];
    this.ui.introNumber.textContent = 'LEVEL ' + (index + 1) + ' OF ' + LEVELS.length;
    this.ui.introTitle.textContent = level.name;
    this.ui.introText.textContent = level.text;
    const facts = [
      'Distance: ' + formatDistance(level.length),
      'Lanes: ' + level.lanes,
      'Par time: ' + formatTime(level.par),
    ];
    const rec = this.progress.levels[index + 1];
    if (rec && rec.time) facts.push('Your best: ' + formatTime(rec.time));
    this.ui.introFacts.innerHTML = '';
    facts.forEach((f) => {
      const li = document.createElement('li');
      li.textContent = f;
      this.ui.introFacts.appendChild(li);
    });
    this.showOverlay('intro');
    document.getElementById('intro-start').focus();
  }

  /* ---------- Starting and stopping rides ---------- */
  resetRun() {
    this.enemies = [];
    this.pickups = [];
    this.particles = [];
    this.texts = [];
    this.score = 0;
    this.distance = 0;
    this.fuel = CFG.fuel.max;
    this.lives = CFG.lives;
    this.crashes = 0;
    this.overtakes = 0;
    this.time = 0;
    this.spawnDist = 500;     // world px until next obstacle
    this.pickupDist = 1400;   // world px until next pickup
    this.shake = 0;
    this.flash = 0;
    this.lowFuelTimer = 0;
    this.lastResult = null;
    this.input.clear();
  }

  /** The settings for the ride right now (Free Ride changes as you go). */
  config() {
    return this.mode === 'free' ? freeRideConfig(this.distance) : LEVELS[this.levelIndex];
  }

  beginRide() {
    const cfg = this.config();
    setRoad(cfg.lanes);
    this.road.lampsOn = !cfg.night;
    this.resetRun();
    this.player.reset();
    this.state = 'playing';
    this.showOverlay(null);
    this.sound.click();
    this.sound.stopEngine();
    this.sound.startEngine();
    this.last = performance.now();
    this.updateHUD();
  }

  startLevel(index) {
    this.mode = 'level';
    this.levelIndex = index;
    this.progress.lastLevel = index + 1;
    this.beginRide();
  }

  startFreeRide() {
    this.mode = 'free';
    this.beginRide();
  }

  restart() {
    if (this.mode === 'free') this.startFreeRide(); else this.startLevel(this.levelIndex);
  }

  quit() {
    if (this.mode === 'free') this.openMenu(); else this.openLevels();
  }

  stopRide() {
    this.sound.stopEngine();
    this.input.clear();
    clearTimeout(this.resultTimer);
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.input.clear();
      this.showOverlay('pause');
      this.sound.setEngineVolume(false);
      document.getElementById('resume-btn').focus();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.showOverlay(null);
      this.sound.init();
      this.sound.setEngineVolume(true);
      this.last = performance.now();
    }
  }

  /** The ride is over: won (finish line) or lost (crashes / fuel). */
  endRide(won, reason) {
    this.state = 'over';
    this.sound.stopEngine();
    this.input.clear();
    if (won) this.sound.win(); else this.sound.gameOver();

    const score = Math.floor(this.score);
    const result = { won, reason, score, seconds: Math.round(this.time * 10) / 10, distance: this.distance, crashes: this.crashes, stars: 0, newBest: false };

    if (this.mode === 'free') {
      if (score > this.progress.freeBest) {
        this.progress.freeBest = score;
        result.newBest = true;
      }
    } else if (won) {
      const level = LEVELS[this.levelIndex];
      result.stars = starsFor(this.crashes, result.seconds, level.par);
      const key = this.levelIndex + 1;
      const rec = this.progress.levels[key] || { stars: 0, best: 0, time: 0 };
      result.newBest = score > rec.best;
      this.progress.levels[key] = {
        stars: Math.max(rec.stars, result.stars),
        best: Math.max(rec.best, score),
        time: rec.time ? Math.min(rec.time, result.seconds) : result.seconds,
      };
      this.progress.unlocked = Math.max(this.progress.unlocked, Math.min(LEVELS.length, key + 1));
    }
    this.lastResult = result;
    this.saveProgress();
    this.updateHUD();

    // Let the crash or the finish play out for a moment before showing the screen
    clearTimeout(this.resultTimer);
    this.resultTimer = setTimeout(() => { if (this.state === 'over') this.showResult(); }, TIMING.resultMs);
  }

  showResult() {
    const r = this.lastResult;
    const ui = this.ui;
    this.state = 'result';
    const free = this.mode === 'free';
    ui.resultTitle.textContent = r.won ? 'FINISH!' : free ? 'GAME OVER' : 'TRY AGAIN';
    ui.resultTitle.classList.toggle('danger', !r.won);
    ui.resultReason.textContent = r.won ? LEVELS[this.levelIndex].name.toUpperCase() : r.reason;
    ui.resultStars.hidden = free || !r.won;
    ui.resultStars.querySelectorAll('.star').forEach((s, i) => s.classList.toggle('on', i < r.stars));
    ui.resultStars.setAttribute('aria-label', r.stars + ' of 3 stars');
    ui.newRecord.classList.toggle('hidden', !r.newBest);
    ui.newRecord.textContent = free ? '★ NEW HIGH SCORE ★' : '★ NEW BEST SCORE ★';
    ui.finalScore.textContent = r.score;
    ui.finalDistance.textContent = formatDistance(r.distance);
    ui.finalTimeLabel.textContent = free ? 'BEST' : 'TIME';
    ui.finalTime.textContent = free ? this.progress.freeBest : formatTime(r.seconds);
    ui.nextBtn.hidden = free || !r.won || this.levelIndex >= LEVELS.length - 1;
    document.getElementById('retry-btn').textContent = r.won ? 'RIDE AGAIN' : 'TRY AGAIN';
    document.getElementById('result-levels-btn').textContent = free ? 'MENU' : 'LEVELS';
    this.showOverlay('result');
    (ui.nextBtn.hidden ? document.getElementById('retry-btn') : ui.nextBtn).focus();
  }

  /* ---------- Main loop ---------- */
  loop(now) {
    // Delta time in seconds, capped so a lag spike can't teleport things
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;

    if (this.state === 'playing') this.update(dt);
    else if (this.state !== 'paused' && this.state !== 'over') this.road.update(180 * dt); // idle scrolling behind menus
    if (this.state !== 'paused') this.updateEffects(dt);

    this.draw();
    requestAnimationFrame(this.loop);
  }

  update(dt) {
    const p = this.player;
    const cfg = this.config();
    this.time += dt;

    p.update(dt, this.input.state, cfg.maxSpeed || CFG.player.baseMax);

    // World scroll
    const dy = p.speed * dt;
    this.road.update(dy);
    this.distance += dy / PX_PER_METER;
    this.score += dy * 0.05 * (p.nitro > 0 ? 1.5 : 1);

    // Fuel is used up by distance, so riding slowly doesn't save the tank
    this.fuel -= cfg.fuelPerKm * (dy / PX_PER_METER) / 1000;
    if (this.fuel <= 20) {
      this.lowFuelTimer -= dt;
      if (this.lowFuelTimer <= 0) { this.sound.lowFuel(); this.lowFuelTimer = 1; }
    }

    // Engine pitch follows speed
    this.sound.updateEngine(p.speed / CFG.player.nitroMax, p.nitro > 0);

    // Nitro exhaust particles
    if (p.nitro > 0 && !reduceMotion) {
      for (let i = 0; i < 2; i++) {
        this.particles.push({
          x: p.x + rand(-5, 5), y: p.y + p.h / 2,
          vx: rand(-30, 30), vy: rand(80, 200),
          life: 0.35, max: 0.35, size: rand(2, 5),
          color: random() < 0.5 ? '#00e5ff' : '#9b5cff', world: false,
        });
      }
    }

    // Spawning is distance-based so slow riding doesn't flood the road.
    // Nothing new appears just before the finish line.
    const remaining = cfg.length - this.distance;
    this.spawnDist -= dy;
    if (this.spawnDist <= 0 && remaining > 70) {
      this.spawnDist = this.spawnEnemy(cfg) ? rand(cfg.spacing[0], cfg.spacing[1]) : 40;
    }
    this.pickupDist -= dy;
    if (this.pickupDist <= 0 && remaining > 70) {
      this.pickupDist = this.spawnPickup(cfg) ? rand(cfg.pickupEvery[0], cfg.pickupEvery[1]) : 120;
    }

    this.updateEntities(dt);
    if (this.state !== 'playing') return;

    if (this.distance >= cfg.length) {
      this.distance = cfg.length;
      this.score += 500 + this.lives * 200;
      this.endRide(true, 'FINISH');
      return;
    }
    if (this.fuel <= 0) {
      this.fuel = 0;
      this.endRide(false, 'OUT OF FUEL');
      return;
    }
    this.updateHUD();
  }

  /**
   * Fair spawning. Before something new appears in a lane, look a few seconds
   * into the future: will it end up side by side with other blockers so that
   * every lane is closed at once? If so, it must not appear there.
   * (Each object moves at its own speed, so the gaps between them change.)
   */
  isSafeToSpawn(obj) {
    if (!obj.blocks) return true;
    const relMax = (this.config().maxSpeed || CFG.player.baseMax) - 60;
    // Room to change lane: sideways time × how fast things come at you
    const changeGap = (ROAD.laneW / CFG.player.steer + 0.25) * relMax * 0.6;
    const covered = new Set(obj.lanes);
    for (const e of this.enemies) {
      if (e.dead || !e.blocks) continue;
      const need = (e.h + obj.h) / 2 + changeGap;
      const gap0 = e.y - obj.y;                 // their gap now…
      const drift = obj.speed - e.speed;        // …and how fast it changes
      let close = false;
      for (let t = 0; t <= 5; t += 0.1) {
        if (Math.abs(gap0 + drift * t) < need) { close = true; break; }
      }
      if (close) e.lanes.forEach((l) => covered.add(l));
    }
    return covered.size < ROAD.lanes;
  }

  /** Lanes with nothing near the top of the screen. */
  freeLanes(margin) {
    const lanes = [];
    for (let i = 0; i < ROAD.lanes; i++) {
      const busy = this.enemies.some((e) => e.lanes.includes(i) && e.y - e.h / 2 < margin) ||
                   this.pickups.some((pk) => Math.abs(pk.x - laneCenter(i)) < ROAD.laneW / 2 && pk.y < margin);
      if (!busy) lanes.push(i);
    }
    return lanes;
  }

  spawnEnemy(cfg) {
    const type = pickWeighted(cfg.mix);
    const lanes = this.freeLanes(140);
    // Try the free lanes in a random order until one is fair
    while (lanes.length) {
      const lane = lanes.splice(Math.floor(random() * lanes.length), 1)[0];
      const e = new Enemy(type, lane, cfg);
      if (type === 'changer' && this.enemies.some((o) => o.lanes.includes(e.target) && o.y - o.h / 2 < 260)) continue;
      if (this.isSafeToSpawn(e)) {
        this.enemies.push(e);
        return true;
      }
    }
    return false;
  }

  spawnPickup(cfg) {
    const free = this.freeLanes(160);
    if (free.length === 0) return false;
    const lane = free[Math.floor(random() * free.length)];
    let nitroShare = cfg.nitroShare;
    if (this.fuel < 40) nitroShare *= 0.3;
    this.pickups.push(new Pickup(random() < nitroShare ? 'nitro' : 'fuel', lane));
    return true;
  }

  updateEntities(dt) {
    const p = this.player;
    const pb = p.getBounds();

    // --- Traffic ---
    for (const e of this.enemies) {
      e.update(dt, p.speed);

      // Overtake bonus
      if ((e.type === 'car' || e.type === 'truck' || e.type === 'changer') && !e.passed && !e.dead && e.y - e.h / 2 > p.y + p.h / 2) {
        e.passed = true;
        this.overtakes++;
        this.addScore(25, e.x, p.y - 40, '#ffe94a');
        this.sound.bonus();
      }

      if (e.dead || !aabb(pb, e.getBounds())) continue;

      if (e.type === 'oil') {
        if (p.skid <= 0 && p.invuln <= 0 && p.nitro <= 0) {
          p.skid = CFG.skidTime;
          p.skidDir = random() < 0.5 ? -1 : 1;
          p.speed = Math.max(CFG.player.minSpeed, p.speed * 0.8);
          this.sound.skid();
          this.addText('SLIP!', p.x, p.y - 50, '#9b5cff');
        }
      } else if (p.nitro > 0) {
        // Boosting smashes straight through
        e.dead = true;
        this.explode(e.x, e.y, e.color || '#ff8c1a', 18);
        this.addScore(50, e.x, e.y, '#00e5ff');
        this.shake = 0.15;
        this.sound.smash();
      } else if (p.invuln <= 0) {
        this.crash(e);
        if (this.state !== 'playing') return;
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead && !e.isOffscreen());

    // --- Pickups ---
    for (const pk of this.pickups) {
      pk.update(dt, p.speed);
      if (!pk.dead && aabb(pb, pk.getBounds())) {
        pk.dead = true;
        if (pk.type === 'fuel') {
          this.fuel = Math.min(CFG.fuel.max, this.fuel + CFG.fuel.pickup);
          this.addText('+FUEL', pk.x, pk.y, '#39ff88');
          this.sound.pickup();
        } else {
          p.nitro = CFG.nitroTime;
          p.skid = 0;
          this.addText('NITRO!', pk.x, pk.y, '#00e5ff');
          this.sound.nitro();
        }
        this.addScore(50, pk.x, pk.y - 24, '#ffe94a');
        this.explode(pk.x, pk.y, pk.type === 'fuel' ? '#ff3b3b' : '#00e5ff', 10);
      }
    }
    this.pickups = this.pickups.filter((pk) => !pk.dead && !pk.isOffscreen());
  }

  crash(enemy) {
    const p = this.player;
    enemy.dead = true;
    this.lives--;
    this.crashes++;
    this.explode(p.x, p.y - 20, '#ffe94a', 26);
    this.explode(enemy.x, enemy.y, enemy.color || '#ff8c1a', 16);
    this.shake = 0.45;
    this.flash = 0.3;
    p.invuln = CFG.invulnTime;
    p.skid = 0;
    p.speed = Math.max(CFG.player.minSpeed, p.speed * 0.4);
    this.sound.crash();
    this.addText('CRASH!', p.x, p.y - 60, '#ff2d75');
    this.updateHUD();
    if (this.lives <= 0) this.endRide(false, 'WRECKED');
  }

  /* ---------- Effects: particles, floating text, shake ---------- */
  explode(x, y, color, count) {
    if (reduceMotion) count = Math.ceil(count / 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 200;
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.4 + Math.random() * 0.4, max: 0.8, size: 2 + Math.random() * 3, color, world: true,
      });
    }
  }

  addText(text, x, y, color) {
    this.texts.push({ text, x, y, color, life: 0.9 });
  }

  addScore(points, x, y, color) {
    this.score += points;
    this.addText('+' + points, x, y, color);
  }

  updateEffects(dt) {
    // "World" particles drift with the road so debris stays behind
    const scroll = this.state === 'playing' ? this.player.speed : 0;
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += (pt.vy + (pt.world ? scroll : 0)) * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    for (const t of this.texts) { t.y -= 40 * dt; t.life -= dt; }
    this.texts = this.texts.filter((t) => t.life > 0);

    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt);
  }

  /* ---------- HUD ---------- */
  updateHUD() {
    const ui = this.ui;
    const cfg = this.config();
    ui.levelName.textContent = this.mode === 'free' ? 'FREE RIDE' : 'LV ' + (this.levelIndex + 1) + ' · ' + cfg.name.toUpperCase();
    ui.score.textContent = Math.floor(this.score);
    ui.speed.textContent = Math.round(this.player.speed * KMH_FACTOR);
    ui.distance.textContent = this.mode === 'free'
      ? formatDistance(this.distance)
      : Math.floor(this.distance) + '/' + cfg.length + ' m';
    const l = Math.max(0, this.lives);
    ui.lives.textContent = '♥'.repeat(l) + '♡'.repeat(CFG.lives - l);
    const pct = clamp(this.fuel / CFG.fuel.max, 0, 1) * 100;
    ui.fuel.style.width = pct + '%';
    ui.fuel.classList.toggle('low', pct <= 20);
    ui.nitro.classList.toggle('active', this.player.nitro > 0);
  }

  /* ---------- Saving ---------- */
  saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 1,
        unlocked: this.progress.unlocked,
        levels: this.progress.levels,
        freeBest: this.progress.freeBest,
        soundOn: this.soundOn,
        lastLevel: this.progress.lastLevel || 1,
      }));
    } catch (e) { /* private mode / storage full: keep playing without saving */ }
  }

  loadProgress() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
    if (!data || typeof data !== 'object') {
      // An older version of this game saved only a high score
      let old = 0;
      try { old = parseInt(localStorage.getItem('nmr_highscore'), 10) || 0; } catch (e) { old = 0; }
      this.progress.freeBest = Math.max(this.progress.freeBest, old);
      return;
    }
    const levels = {};
    if (data.levels && typeof data.levels === 'object') {
      Object.keys(data.levels).forEach((k) => {
        const n = parseInt(k, 10);
        const r = data.levels[k];
        if (n >= 1 && n <= LEVELS.length && r && typeof r === 'object') {
          levels[n] = {
            stars: clamp(parseInt(r.stars, 10) || 0, 0, 3),
            best: Math.max(0, parseInt(r.best, 10) || 0),
            time: Math.max(0, Number(r.time) || 0),
          };
        }
      });
    }
    this.progress = {
      unlocked: clamp(parseInt(data.unlocked, 10) || 1, 1, LEVELS.length),
      levels,
      freeBest: Math.max(0, parseInt(data.freeBest, 10) || 0),
      lastLevel: clamp(parseInt(data.lastLevel, 10) || 1, 1, LEVELS.length),
    };
    this.levelIndex = Math.min(this.progress.lastLevel, this.progress.unlocked) - 1;
    if (typeof data.soundOn === 'boolean') this.soundOn = data.soundOn;
    this.sound.setMuted(!this.soundOn);
  }

  /* ---------- Drawing ---------- */
  draw() {
    const ctx = this.ctx;
    const riding = this.state === 'playing' || this.state === 'paused' || this.state === 'over';
    const cfg = this.config();
    ctx.save();

    // Screen shake
    if (this.shake > 0 && !reduceMotion) {
      const m = this.shake * 18;
      ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
    }

    this.road.draw(ctx);

    if (riding) {
      const p = this.player;
      // The finish line, when it's close enough to see
      if (this.mode === 'level') {
        const y = p.y - p.h / 2 - (cfg.length - this.distance) * PX_PER_METER;
        if (y > -40 && y < H) this.road.drawFinish(ctx, y);
      }
      // Ground-level items first, then cars, then the bike on top
      for (const e of this.enemies) if (e.type === 'oil') e.draw(ctx, this.time);
      for (const pk of this.pickups) pk.draw(ctx);
      for (const e of this.enemies) if (e.type === 'cone') e.draw(ctx, this.time);
      for (const e of this.enemies) if (e.type !== 'oil' && e.type !== 'cone') e.draw(ctx, this.time);
      if (!(this.lastResult && !this.lastResult.won && this.lives <= 0)) p.draw(ctx, this.time, cfg.night ? 320 : 150);

      if (cfg.night) this.drawNight(ctx);
    }

    // Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Floating texts
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.fillStyle = t.color;
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 8;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;

    ctx.restore();

    if (riding && this.mode === 'level') this.drawProgress(ctx, cfg);

    // Speed lines while boosting
    if (this.state === 'playing' && this.player.nitro > 0 && !reduceMotion) {
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 10; i++) {
        const x = Math.random() * W;
        const y = Math.random() * H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 40 + Math.random() * 70);
        ctx.stroke();
      }
    }

    // Low fuel red edge glow
    if (this.state === 'playing' && this.fuel <= 20) {
      const a = reduceMotion ? 0.3 : 0.25 + Math.sin(this.time * 8) * 0.15;
      const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.7);
      v.addColorStop(0, 'rgba(255, 0, 60, 0)');
      v.addColorStop(1, `rgba(255, 0, 60, ${a})`);
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);
    }

    // Crash flash
    if (this.flash > 0 && !reduceMotion) {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.flash * 1.5})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /**
   * Midnight Run: cover everything with darkness, then cut out the light
   * from the headlight. Taillights and pickups are drawn again on top, because they glow.
   */
  drawNight(ctx) {
    const d = this.dark.getContext('2d');
    const p = this.player;
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, W, H);
    d.fillStyle = 'rgba(2, 0, 10, 0.9)';
    d.fillRect(0, 0, W, H);
    d.globalCompositeOperation = 'destination-out';
    // Headlight cone (turns with the bike when it leans)
    const h2 = p.h / 2;
    d.save();
    d.translate(p.x, p.y);
    d.rotate(p.tilt);
    const beam = d.createLinearGradient(0, -h2, 0, -h2 - 320);
    beam.addColorStop(0, 'rgba(0,0,0,1)');
    beam.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    beam.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = beam;
    d.beginPath();
    d.moveTo(-14, -h2 + 10);
    d.lineTo(-100, -h2 - 320);
    d.lineTo(100, -h2 - 320);
    d.lineTo(14, -h2 + 10);
    d.closePath();
    d.fill();
    d.restore();
    // A little light around the bike
    const glow = d.createRadialGradient(p.x, p.y, 0, p.x, p.y, 90);
    glow.addColorStop(0, 'rgba(0,0,0,0.9)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = glow;
    d.fillRect(p.x - 90, p.y - 90, 180, 180);
    ctx.drawImage(this.dark, 0, 0);

    // Things that glow in the dark
    for (const e of this.enemies) {
      if (e.type === 'car' || e.type === 'truck' || e.type === 'changer') {
        ctx.save();
        ctx.translate(e.x, e.y);
        e.drawTaillights(ctx);
        ctx.restore();
      } else if (e.type === 'cone') {
        ctx.fillStyle = 'rgba(255, 140, 26, 0.55)';   // reflective stripe
        ctx.beginPath();
        ctx.arc(e.x, e.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const pk of this.pickups) pk.draw(ctx);
  }

  /** A thin bar on the left edge: how far to the finish line. */
  drawProgress(ctx, cfg) {
    const x = 10, top = 150, bottom = H - 60;
    const k = clamp(this.distance / cfg.length, 0, 1);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(x - 3, top, 6, bottom - top);
    ctx.fillStyle = '#ff2d75';
    ctx.fillRect(x - 3, bottom - (bottom - top) * k, 6, (bottom - top) * k);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 6, top - 2, 12, 4);
    ctx.fillStyle = '#00e5ff';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(x, bottom - (bottom - top) * k, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

/* ---------------------------------------------------------
   Boot (the script is at the end of <body>, so the page is ready)
   --------------------------------------------------------- */
window.game = new Game();
