/* =========================================================
   CANYON RIDER: Game 16 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   A physics dirt-bike game. New ideas compared with the earlier games:
     - A small PHYSICS ENGINE: a rigid bike frame (position,
       angle, spin) and two wheels joined by SPRINGS (suspension)
     - A FIXED TIME STEP: physics always advances in 1/240 s
       steps, so it behaves the same on every computer
     - IMPULSES for collisions: wheels push out of the ground,
       and FRICTION turns wheel spin into forward motion
     - TORQUE: the engine spins the back wheel (and lifts the
       front: a wheelie); leaning turns the bike in the air
     - A world-space CAMERA with y pointing up, and PARALLAX
       background layers
     - A TRACK BUILDER: levels are short programs
       ("flat 10, hill 14 m × 2 m, jump…")

   How this file is organised:
     1. Constants      (physics numbers, timings)
     2. Track builder and the levels
     3. Game state
     4. Vector helpers and terrain queries
     5. Physics        (forces, springs, collisions, crashes)
     6. Playing        (checkpoints, gems, flips, finishing)
     7. Sound effects  (including a live engine sound)
     8. Drawing
     9. Input
    10. User interface (screens, HUD, saving)
    11. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ---------------------------------------------------------
   World units are METRES and SECONDS, with y pointing UP.
   ========================================================= */

const PHYS = {
  gravity: 18,              // m/s² (a bit more than real life: snappier jumps)
  step: 1 / 240,            // the fixed physics time step

  frameMass: 8,             // bike + rider
  frameInertia: 3,          // how hard it is to spin the bike
  wheelMass: 1.2,
  wheelRadius: 0.36,
  wheelInertia: 1.2 * 0.36 * 0.36 * 0.6,

  // Where the wheels hang under the frame (frame-local, metres)
  anchors: [[-0.62, -0.28], [0.62, -0.28]],
  head: [-0.12, 1.08],      // the rider's helmet
  headRadius: 0.24,
  belly: [0, -0.2],         // the engine's underside: scrapes, but doesn't crash

  springUp: 650,            // suspension spring (up/down)
  damperUp: 32,
  springAlong: 3200,        // keeps the wheels from swinging back and forth
  damperAlong: 60,

  motorTorque: 34,          // N·m on the back wheel
  wheelieFactor: 0.8,       // how much of the engine's push lifts the front
  topSpeed: 21,             // m/s
  brakeSpin: 260,           // rad/s² of braking
  reverseSpeed: 3,          // slow reverse when you hold brake standing still
  leanTorque: 26,           // leaning in the air
  groundLeanTorque: 52,     // leaning with a wheel on the ground (enough for a wheelie)
  airDamping: 0.3,          // the bike's spin slows a little by itself
  rollingResistance: 0.25,  // wheels slowly lose spin

  friction: 1.15,
  bounce: 0.12
};

const TIMING = {
  respawnMs: 1400,          // after a crash
  resultMs: 1500,           // after the finish line
  popupMs: 1100
};

const STORAGE_KEY = 'retroverse:canyon-rider';
const START_X = -6;

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

/* =========================================================
   2. TRACK BUILDER AND THE LEVELS
   ---------------------------------------------------------
   A track is one or more CHAINS of points (the ground's
   surface). A gap ends one chain and starts another.
   ========================================================= */

function makeTrackBuilder() {
  const b = {
    x: 0,
    y: 0,
    chains: [],
    chain: null,
    gems: [],
    checkpoints: [],
    finishX: 0,
    lowest: 0                // the lowest riding surface (canyon walls don't count)
  };
  function point(x, y, wall) {
    if (!wall) { b.x = x; b.y = y; b.lowest = Math.min(b.lowest, y); }
    const last = b.chain[b.chain.length - 1];
    if (!last || Math.abs(last[0] - x) > 1e-6 || Math.abs(last[1] - y) > 1e-6) b.chain.push([x, y]);
  }
  // A gap: the old ground ends in a cliff, the new ground starts with one
  function newChain(x, y) {
    if (b.chain) b.chain.push([b.x, b.y - 40]);
    b.chain = [];
    b.chains.push(b.chain);
    if (b.chains.length > 1) b.chain.push([x, y - 40]);
    point(x, y);
  }
  // A smooth curve: y changes by `dy` along `len`, shaped by `shape(t)` (t from 0 to 1)
  function curve(len, shape, samples) {
    const x0 = b.x, y0 = b.y;
    const n = samples || Math.max(2, Math.ceil(len));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      point(x0 + len * t, y0 + shape(t));
    }
  }
  const api = {
    flat: function (len) { point(b.x + len, b.y); return api; },
    slope: function (len, dy) { point(b.x + len, b.y + dy); return api; },
    // A smooth hill (or a dip, with negative h) that ends at the same height
    hill: function (len, h) { curve(len, function (t) { return h * (1 - Math.cos(t * Math.PI * 2)) / 2; }, Math.max(6, Math.ceil(len * 1.5))); return api; },
    // A smooth change of height (an S-curve)
    rise: function (len, dy) { curve(len, function (t) { return dy * (1 - Math.cos(t * Math.PI)) / 2; }); return api; },
    bumps: function (count, w, h) { for (let i = 0; i < count; i++) api.hill(w, h); return api; },
    // A ramp, then a straight drop back down
    kicker: function (len, h) { const y0 = b.y; point(b.x + len, y0 + h); point(b.x, y0); return api; },
    // A step up has a short sloped edge (a wheel can't roll up a wall as tall as itself);
    // a step down is a straight drop
    step: function (h) { if (h > 0) point(b.x + 0.45, b.y + h); else point(b.x, b.y + h); return api; },
    stairs: function (count, tread, h) { for (let i = 0; i < count; i++) { api.step(h); api.flat(tread); } return api; },
    gap: function (len, dy) { newChain(b.x + len, b.y + (dy || 0)); return api; },
    // Round boulders of random sizes (the same every time, thanks to the seed)
    rocks: function (len, size, seed) {
      let s = seed || 1;
      const rnd = function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
      const end = b.x + len;
      while (b.x < end - 0.8) {
        const w = Math.min(end - b.x, 1.9 + rnd() * 1.6);
        api.hill(w, size * (0.3 + rnd() * 0.6));
      }
      point(end, b.y);
      return api;
    },
    gem: function (dx, h) { b.gems.push({ x: b.x + dx, y: b.y + h }); return api; },
    checkpoint: function () { b.checkpoints.push(b.x); return api; },
    finish: function () { b.finishX = b.x; point(b.x + 40, b.y); point(b.x + 40, b.y + 12); return api; },
    result: function () { return b; }
  };
  newChain(-14, 12);       // a wall behind the start; the bike starts at x = -6
  point(-14, 0);
  point(0, 0);
  return api;
}

const LEVELS = [
  { name: 'Sunrise Trail', par: 15, sky: 0,
    intro: 'Hold ↑ for gas and ride to the finish flag. Gentle hills to get the feel of the bike. Collect the three gems!',
    build: function (t) {
      t.flat(4).hill(14, 1.5).gem(-7, 2.6).flat(8).hill(18, 2.5).flat(8).checkpoint()
        .rise(20, 3).gem(-2, 1.4).flat(10).hill(12, 1.4).rise(20, -3).flat(6).gem(0, 1.2).flat(10).finish();
    } },
  { name: 'Dune Rollers', par: 20, sky: 0,
    intro: 'Rolling sand dunes. Ease off the gas over the tops, or you might fly further than you planned!',
    build: function (t) {
      t.flat(4).bumps(3, 10, 1.1).gem(-5, 2.3).flat(8).hill(16, -2.2).flat(6).checkpoint()
        .bumps(4, 8, 0.8).gem(-4, 2).flat(6).rise(16, 3).hill(14, 2).gem(-7, 3.2).rise(16, -3).flat(12).finish();
    } },
  { name: 'First Jump', par: 14, sky: 1,
    intro: 'Your first gap! Keep the gas on up the ramp. In the air, lean (← →) so both wheels land together.',
    build: function (t) {
      t.flat(4).rise(4, 0.6).slope(6, 1.8).gem(1.5, 1.4).gap(3, -1).slope(8, -1.4).flat(12).checkpoint()
        .rise(4, 0.8).slope(8, 2.8).gem(2.5, 1.6).gap(5, -1.5).slope(10, -2.1).flat(14)
        .kicker(5, 1.2).flat(10).gem(0, 1.2).kicker(5, 1.2).flat(14).finish();
    } },
  { name: 'Staircase', par: 18, sky: 1,
    intro: 'Steps! Hit each step with some speed, and lean back (←) so the front wheel pops up onto it.',
    build: function (t) {
      t.flat(4).stairs(4, 3.5, 0.3).gem(-1.5, 1.2).flat(8).stairs(4, 3, -0.4).flat(10).checkpoint()
        .stairs(5, 3, 0.35).gem(-1.5, 1.2).flat(6).rise(16, -2).flat(6).stairs(3, 4, 0.3).gem(-2, 1.2).flat(6).rise(14, -1).flat(10).finish();
    } },
  { name: 'Mesa Climb', par: 20, sky: 2,
    intro: 'A long, steep climb. Lean forward (→) going uphill so the bike doesn\'t flip over backwards.',
    build: function (t) {
      t.flat(4).rise(24, 6).flat(6).gem(0, 1.2).rise(20, 5).flat(8).checkpoint()
        .rise(22, 7).gem(-4, 1.3).flat(10).hill(10, 1.5).rise(30, -10).flat(6).gem(0, 1.2).rise(24, -8).flat(14).finish();
    } },
  { name: 'Rickety Bridge', par: 15, sky: 2,
    intro: 'A wobbly plank bridge across the canyon, with gaps between the sections. Smooth and steady!',
    build: function (t) {
      t.flat(4).slope(6, 1).bumps(8, 1.6, 0.15).gap(1.5, -0.4).bumps(8, 1.6, 0.15).gem(-3, 1.4).gap(2, -0.6).flat(6).checkpoint()
        .bumps(10, 1.4, 0.2).rise(3, 0.5).slope(5, 1.6).gap(3.5, -1.2).bumps(6, 1.6, 0.18).gem(-4, 1.3).slope(6, -1.2).flat(10)
        .bumps(6, 2, 0.25).gem(-2, 1.3).flat(10).finish();
    } },
  { name: 'Rock Garden', par: 20, sky: 3,
    intro: 'Bumpy boulders everywhere. Keep your speed steady and use the lean to stay balanced.',
    build: function (t) {
      t.flat(4).rocks(24, 0.45, 7).gem(-12, 1.6).flat(8).rise(12, 2).rocks(20, 0.5, 11).flat(6).checkpoint()
        .rocks(26, 0.55, 23).gem(-6, 1.6).rise(14, -2).flat(6).rocks(18, 0.6, 5).gem(-9, 1.7).flat(14).finish();
    } },
  { name: 'Big Air', par: 17, sky: 3,
    intro: 'A huge ramp and a wide gap. Full gas, and try a flip in the air if you dare (lean and hold)!',
    build: function (t) {
      t.flat(6).rise(18, 4).slope(5, 2).gem(4, 2.2).gap(8, -3).slope(14, -3.5).flat(16).checkpoint()
        .rise(16, 3.5).slope(5, 2).gem(3.5, 2).gap(7, -2.5).slope(14, -3.5).flat(10).hill(12, 2).gem(-6, 3).flat(14).finish();
    } },
  { name: 'Canyon Steps', par: 22, sky: 4,
    intro: 'Steps, kickers, dips and a gap: everything you have learned, back to back.',
    build: function (t) {
      t.flat(4).stairs(3, 3, 0.35).flat(4).kicker(5, 1.2).flat(8).hill(14, -2.5).gem(-7, -1.1).flat(6).checkpoint()
        .rise(3, 0.5).slope(8, 2.6).gap(4, -1.2).slope(8, -1.5).flat(8).rocks(16, 0.4, 3).gem(-8, 1.6).stairs(3, 3, -0.35).flat(6).checkpoint()
        .rise(20, 5).flat(4).gem(0, 1.2).rise(20, -5).kicker(5, 1.3).flat(12).finish();
    } },
  { name: 'Grand Canyon Run', par: 38, sky: 4,
    intro: 'The final run: a long ride through the whole canyon. Three checkpoints. Good luck, rider!',
    build: function (t) {
      t.flat(4).bumps(3, 9, 1.1).rise(18, 3).flat(6).gem(0, 1.2).stairs(3, 3, 0.3).flat(8).checkpoint()
        .rise(16, 3.5).slope(5, 2).gap(6, -2.5).slope(12, -3).flat(10).rocks(20, 0.5, 17).gem(-10, 1.6).flat(6).checkpoint()
        .rise(22, 6).flat(6).hill(10, 1.4).rise(26, -8).flat(8).bumps(6, 1.6, 0.18).gap(1.5, -0.4).bumps(6, 1.6, 0.18).flat(6).checkpoint()
        .rise(3, 0.5).slope(9, 3).gem(2.5, 1.8).gap(5, -1.5).slope(10, -2).flat(8).stairs(3, 3, -0.35).hill(14, 2).flat(14).finish();
    } }
];

// Each level's track is built once, the first time it's needed
function trackFor(index) {
  const level = LEVELS[index];
  if (!level.track) {
    const t = makeTrackBuilder();
    level.build(t);
    level.track = t.result();
  }
  return level.track;
}

/* =========================================================
   3. GAME STATE
   ========================================================= */

const state = {
  // 'menu' | 'levels' | 'intro' | 'playing' | 'paused' | 'over' | 'result'
  phase: 'menu',
  levelIndex: 0,
  track: null,
  segments: [],              // [{ ax, ay, bx, by, minX, maxX }]
  lowestY: 0,

  bike: null,                // see newBike()
  input: { gas: false, brake: false, back: false, forward: false },
  keys: { gas: false, brake: false, back: false, forward: false },
  touch: { gas: false, brake: false, back: false, forward: false },

  time: 0,                   // seconds of riding
  accumulator: 0,
  gemsTaken: [],
  checkpointIndex: -1,
  crashes: 0,
  flips: 0,
  respawnAt: 0,              // ride time when a crashed bike comes back
  finished: false,
  camera: { x: 0, y: 0 },
  popups: [],

  soundOn: true,
  lastResult: null,
  progress: { unlocked: 1, levels: {} }
};

let particles = [];

const VIEW_W = 960;
const VIEW_H = 540;
const PIXELS_PER_METRE = 42;
const view = { scale: 1 };

/* =========================================================
   4. VECTOR HELPERS AND TERRAIN QUERIES
   ========================================================= */

// Turn a frame-local point into an offset in the world (rotate by the bike's angle)
function rotate(lx, ly, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: lx * c - ly * s, y: lx * s + ly * c };
}

function buildSegments(track) {
  const segments = [];
  track.chains.forEach(function (chain) {
    for (let i = 0; i < chain.length - 1; i++) {
      const a = chain[i], b = chain[i + 1];
      segments.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], minX: Math.min(a[0], b[0]), maxX: Math.max(a[0], b[0]) });
    }
  });
  segments.sort(function (s, t) { return s.minX - t.minX; });
  state.segments = segments;
  state.lowestY = track.lowest;
}

// The closest point on a segment to (px, py)
function closestOnSegment(s, px, py) {
  const dx = s.bx - s.ax, dy = s.by - s.ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - s.ax) * dx + (py - s.ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return { x: s.ax + dx * t, y: s.ay + dy * t };
}

// Calls fn(segment) for every segment whose x-range is near x (the list is sorted by minX)
function forNearbySegments(x, reach, fn) {
  const list = state.segments;
  // Binary search for the first segment that could reach x
  let lo = 0, hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].minX < x - reach - 60) lo = mid + 1; else hi = mid;
  }
  for (let i = lo; i < list.length; i++) {
    const s = list[i];
    if (s.minX > x + reach) break;
    if (s.maxX >= x - reach) fn(s);
  }
}

// The height of the highest ground at x (or -Infinity over a gap)
function groundY(x) {
  let best = -Infinity;
  forNearbySegments(x, 0, function (s) {
    if (s.maxX - s.minX < 1e-6 || x < s.minX || x > s.maxX) return;
    const t = (x - s.ax) / (s.bx - s.ax);
    best = Math.max(best, s.ay + (s.by - s.ay) * t);
  });
  return best;
}

// How deep a circle is in the ground, and which way is "out"
function deepestContact(px, py, radius) {
  let found = null;
  forNearbySegments(px, radius + 0.1, function (s) {
    const q = closestOnSegment(s, px, py);
    const dx = px - q.x, dy = py - q.y;
    const d = Math.hypot(dx, dy);
    if (d >= radius) return;
    let nx, ny;
    if (d > 1e-6) { nx = dx / d; ny = dy / d; } else {
      const len = Math.hypot(s.bx - s.ax, s.by - s.ay) || 1;
      nx = -(s.by - s.ay) / len; ny = (s.bx - s.ax) / len;
    }
    const depth = radius - d;
    if (!found || depth > found.depth) found = { nx: nx, ny: ny, depth: depth };
  });
  return found;
}

/* =========================================================
   5. PHYSICS
   ---------------------------------------------------------
   The bike frame is a RIGID BODY: position, velocity, angle
   and angular velocity. Each wheel is a small ball with its
   own spin. Springs pull each wheel towards its anchor under
   the frame. Every step:
     1. add up forces (gravity, springs)
     2. engine, brakes and leaning change the spins
     3. move everything ("integrate")
     4. push wheels out of the ground with IMPULSES,
        and let FRICTION turn spin into speed
   ========================================================= */

function newBike(x) {
  const ground = groundY(x);
  const slopeAngle = Math.atan2(groundY(x + 0.6) - groundY(x - 0.6), 1.2);
  const angle = Number.isFinite(slopeAngle) ? slopeAngle : 0;
  const frame = { x: x, y: (Number.isFinite(ground) ? ground : 0) + PHYS.wheelRadius + 0.38, vx: 0, vy: 0, a: angle, av: 0 };
  const wheels = PHYS.anchors.map(function (anchor) {
    const r = rotate(anchor[0], anchor[1], angle);
    return { x: frame.x + r.x, y: frame.y + r.y, vx: 0, vy: 0, w: 0, spin: 0, grounded: false };
  });
  return {
    frame: frame,
    wheels: wheels,
    crashed: false,
    rider: null,            // the tumbling rider after a crash
    airTime: 0,
    airAngle: 0,
    lean: 0,                // smoothed, for drawing the rider
    throttle: 0
  };
}

function spawnBike(x) {
  state.bike = newBike(x);
  state.camera.x = x + 4;
  state.camera.y = state.bike.frame.y + 1.5;
}

function physicsStep(dt, input) {
  const bike = state.bike;
  const f = bike.frame;
  const g = PHYS.gravity;
  const controls = bike.crashed ? { gas: false, brake: false, back: false, forward: false } : input;

  // --- 1. Forces ---
  let fx = 0, fy = -PHYS.frameMass * g, torque = 0;
  const ux = Math.cos(f.a), uy = Math.sin(f.a);      // along the bike
  const vxUp = -uy, vyUp = ux;                       // "up" for the bike
  const wheelForces = bike.wheels.map(function (w, i) {
    const r = rotate(PHYS.anchors[i][0], PHYS.anchors[i][1], f.a);
    const ax = f.x + r.x, ay = f.y + r.y;
    const avx = f.vx - f.av * r.y, avy = f.vy + f.av * r.x;  // velocity of the anchor point
    const dx = ax - w.x, dy = ay - w.y;
    const dvx = avx - w.vx, dvy = avy - w.vy;
    const along = dx * ux + dy * uy, up = dx * vxUp + dy * vyUp;
    const vAlong = dvx * ux + dvy * uy, vUp = dvx * vxUp + dvy * vyUp;
    const fa = PHYS.springAlong * along + PHYS.damperAlong * vAlong;
    const fu = PHYS.springUp * up + PHYS.damperUp * vUp;
    const sx = ux * fa + vxUp * fu, sy = uy * fa + vyUp * fu;   // spring force on the wheel
    fx -= sx; fy -= sy;
    torque += r.x * -sy - r.y * -sx;                            // the same force twists the frame
    return { x: sx, y: sy - PHYS.wheelMass * g };
  });

  // --- 2. Engine, brakes, leaning ---
  const rear = bike.wheels[0];
  const rollSpeed = rear.w * PHYS.wheelRadius;
  bike.throttle = controls.gas ? 1 : 0;
  if (controls.gas && rollSpeed < PHYS.topSpeed) {
    const power = PHYS.motorTorque * Math.min(1, 1.25 - rollSpeed / PHYS.topSpeed);
    rear.w += power / PHYS.wheelInertia * dt;
    torque += power * PHYS.wheelieFactor;                       // the push back lifts the front
  }
  if (controls.brake) {
    // Almost stopped on the ground: the back wheel creeps backwards instead of braking
    const creep = Math.abs(f.vx) < 0.6 && rear.grounded;
    bike.wheels.forEach(function (w) {
      if (creep) return;
      const drop = PHYS.brakeSpin * dt;
      if (Math.abs(w.w) > drop) w.w -= Math.sign(w.w) * drop; else w.w = 0;
    });
    if (creep && rear.w * PHYS.wheelRadius > -PHYS.reverseSpeed) rear.w -= 60 * dt;
  }
  const anyGrounded = bike.wheels[0].grounded || bike.wheels[1].grounded;
  const lean = anyGrounded ? PHYS.groundLeanTorque : PHYS.leanTorque;
  if (controls.back) torque += lean;
  if (controls.forward) torque -= lean;
  bike.lean += ((controls.back ? 1 : 0) - (controls.forward ? 1 : 0) - bike.lean) * Math.min(1, dt * 10);

  // --- 3. Move everything ---
  f.vx += fx / PHYS.frameMass * dt;
  f.vy += fy / PHYS.frameMass * dt;
  f.av += torque / PHYS.frameInertia * dt;
  f.av *= 1 - PHYS.airDamping * dt;
  f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.av * dt;
  bike.wheels.forEach(function (w, i) {
    w.vx += wheelForces[i].x / PHYS.wheelMass * dt;
    w.vy += wheelForces[i].y / PHYS.wheelMass * dt;
    w.x += w.vx * dt; w.y += w.vy * dt;
    w.w *= 1 - PHYS.rollingResistance * dt;
    w.spin -= w.w * dt;
  });

  // --- 4. Collisions ---
  let grounded = false;
  bike.wheels.forEach(function (w) {
    w.grounded = collideWheel(w, dt);
    if (w.grounded) grounded = true;
  });
  if (collideFramePoint(PHYS.belly, 0.1)) grounded = true;

  // Flips: add up how far the bike turns while in the air
  if (grounded) {
    if (bike.airTime > 0.35 && !bike.crashed) landed(bike.airAngle);
    bike.airTime = 0;
    bike.airAngle = 0;
  } else {
    bike.airTime += dt;
    bike.airAngle += f.av * dt;
  }

  // The rider's helmet touching the ground is a crash; so is falling into the canyon
  if (!bike.crashed) {
    const h = rotate(PHYS.head[0], PHYS.head[1], f.a);
    const hx = f.x + h.x, hy = f.y + h.y;
    if (deepestContact(hx, hy, PHYS.headRadius) || hy < groundY(hx) || f.y < state.lowestY - 8) crash();
  }
  if (bike.rider) stepRider(bike.rider, dt);
}

// A wheel against the ground: push out, stop the inward speed, then grip
function collideWheel(w, dt) {
  const R = PHYS.wheelRadius, m = PHYS.wheelMass, I = PHYS.wheelInertia;
  const c = deepestContact(w.x, w.y, R);
  if (!c) return false;
  w.x += c.nx * c.depth;
  w.y += c.ny * c.depth;
  const vn = w.vx * c.nx + w.vy * c.ny;
  let jn = 0;
  if (vn < 0) {
    jn = -(1 + PHYS.bounce) * vn * m;
    w.vx += c.nx * jn / m;
    w.vy += c.ny * jn / m;
  }
  // Friction: the "forward" direction along the ground, for a wheel rolling clockwise
  const tx = c.ny, ty = -c.nx;
  const slip = (w.vx * tx + w.vy * ty) - w.w * R;
  let jt = -slip / (1 / m + R * R / I);
  const limit = PHYS.friction * Math.max(jn, m * PHYS.gravity * dt);
  jt = Math.max(-limit, Math.min(limit, jt));
  w.vx += tx * jt / m;
  w.vy += ty * jt / m;
  w.w -= jt * R / I;
  if (Math.abs(slip) > 4 && state.phase === 'playing') dust(w.x - c.nx * R, w.y - c.ny * R);
  return true;
}

// A point on the frame (the engine's underside) scraping the ground
function collideFramePoint(local, radius) {
  const f = state.bike.frame;
  const r = rotate(local[0], local[1], f.a);
  const c = deepestContact(f.x + r.x, f.y + r.y, radius);
  if (!c) return false;
  f.x += c.nx * c.depth;
  f.y += c.ny * c.depth;
  const vpx = f.vx - f.av * r.y, vpy = f.vy + f.av * r.x;
  const vn = vpx * c.nx + vpy * c.ny;
  if (vn < 0) {
    const rn = r.x * c.ny - r.y * c.nx;
    const j = -(1 + PHYS.bounce) * vn / (1 / PHYS.frameMass + rn * rn / PHYS.frameInertia);
    f.vx += c.nx * j / PHYS.frameMass;
    f.vy += c.ny * j / PHYS.frameMass;
    f.av += rn * j / PHYS.frameInertia;
    // A little scraping friction
    const tx = c.ny, ty = -c.nx;
    const vt = vpx * tx + vpy * ty;
    const jt = Math.max(-0.4 * j, Math.min(0.4 * j, -vt * PHYS.frameMass * 0.3));
    f.vx += tx * jt / PHYS.frameMass;
    f.vy += ty * jt / PHYS.frameMass;
  }
  return true;
}

// After a crash the rider tumbles away as a simple bouncing ball
function stepRider(rider, dt) {
  rider.vy -= PHYS.gravity * dt;
  rider.x += rider.vx * dt;
  rider.y += rider.vy * dt;
  rider.a += rider.av * dt;
  const c = deepestContact(rider.x, rider.y, 0.3);
  if (c) {
    rider.x += c.nx * c.depth;
    rider.y += c.ny * c.depth;
    const vn = rider.vx * c.nx + rider.vy * c.ny;
    if (vn < 0) { rider.vx -= 1.4 * vn * c.nx; rider.vy -= 1.4 * vn * c.ny; }
    rider.vx *= 0.96;
    rider.av *= 0.95;
  }
}

/* =========================================================
   6. PLAYING
   ========================================================= */

function currentLevel() {
  return LEVELS[state.levelIndex];
}

function setupLevel(index) {
  state.levelIndex = index;
  state.track = trackFor(index);
  buildSegments(state.track);
  state.time = 0;
  state.accumulator = 0;
  state.gemsTaken = state.track.gems.map(function () { return false; });
  state.checkpointIndex = -1;
  state.crashes = 0;
  state.flips = 0;
  state.respawnAt = 0;
  state.finished = false;
  state.popups = [];
  state.lastResult = null;
  particles = [];
  clearInput();
  spawnBike(START_X);
  updateHud();
}

function enterPlay() {
  hideAllOverlays();
  state.phase = 'playing';
  saveProgress();
  updateHud();
  canvas.focus({ preventScroll: true });
}

function startLevel(index) {
  setupLevel(index);
  enterPlay();
}

function restart() {
  playSound('click');
  startLevel(state.levelIndex);
}

// One fixed physics step plus the game rules that go with it
function tick(dt) {
  if (state.phase === 'playing') state.time += dt;
  const input = state.phase === 'playing' ? state.input : { gas: false, brake: true, back: false, forward: false };
  physicsStep(dt, input);
  const bike = state.bike;
  if (state.phase !== 'playing') return;
  if (bike.crashed) {
    if (state.time >= state.respawnAt) respawn();
    return;
  }
  const f = bike.frame;
  // Gems: touch one with the bike or the rider
  state.track.gems.forEach(function (gem, i) {
    if (state.gemsTaken[i]) return;
    const h = rotate(PHYS.head[0], PHYS.head[1] * 0.6, f.a);
    if (Math.hypot(gem.x - f.x, gem.y - f.y) < 1.1 || Math.hypot(gem.x - f.x - h.x, gem.y - f.y - h.y) < 0.9) {
      state.gemsTaken[i] = true;
      sparkle(gem.x, gem.y, '#5ff2d8', 18);
      addPopup('Gem ' + state.gemsTaken.filter(Boolean).length + '/' + state.gemsTaken.length);
      playSound('gem');
      updateHud();
    }
  });
  // Checkpoints
  const cps = state.track.checkpoints;
  while (state.checkpointIndex + 1 < cps.length && f.x >= cps[state.checkpointIndex + 1]) {
    state.checkpointIndex++;
    addPopup('Checkpoint!');
    playSound('checkpoint');
  }
  if (f.x >= state.track.finishX) finishLevel();
}

function runPhysics(seconds) {
  state.accumulator += seconds;
  let steps = 0;
  while (state.accumulator >= PHYS.step && steps < 40) {
    tick(PHYS.step);
    state.accumulator -= PHYS.step;
    steps++;
  }
  if (steps >= 40) state.accumulator = 0;   // a very long frame: don't try to catch up
}

function crash() {
  const bike = state.bike;
  const f = bike.frame;
  bike.crashed = true;
  const h = rotate(PHYS.head[0], PHYS.head[1], f.a);
  bike.rider = { x: f.x + h.x, y: f.y + h.y, vx: f.vx * 0.8 - f.av * h.y, vy: f.vy * 0.8 + 3 + f.av * h.x, a: f.a, av: f.av + 4 };
  state.crashes++;
  state.respawnAt = state.time + TIMING.respawnMs / 1000;
  addPopup('Crash!');
  playSound('crash');
  shake = 0.5;
  updateHud();
}

function respawn() {
  const cps = state.track.checkpoints;
  spawnBike(state.checkpointIndex >= 0 ? cps[state.checkpointIndex] + 1 : START_X);
  playSound('click');
}

// Back to the checkpoint by choice (if stuck): counts as a crash
function giveUp() {
  if (state.phase !== 'playing' || state.bike.crashed) return false;
  crash();
  state.respawnAt = state.time + 0.3;
  return true;
}

function landed(airAngle) {
  const turns = Math.floor((Math.abs(airAngle) + 0.6) / (Math.PI * 2));
  if (turns > 0) {
    state.flips += turns;
    addPopup((airAngle > 0 ? 'Backflip!' : 'Front flip!') + (turns > 1 ? ' ×' + turns : ''));
    playSound('flip');
    updateHud();
  }
}

function clearInput() {
  ['gas', 'brake', 'back', 'forward'].forEach(function (k) {
    state.keys[k] = false;
    state.touch[k] = false;
    state.input[k] = false;
  });
  document.querySelectorAll('.pad-btn.held').forEach(function (b) { b.classList.remove('held'); });
}

function combineInput() {
  ['gas', 'brake', 'back', 'forward'].forEach(function (k) { state.input[k] = state.keys[k] || state.touch[k]; });
}

// --- Stars and score ---

function starsFor(allGems, seconds, par) {
  return 1 + (allGems ? 1 : 0) + (seconds <= par ? 1 : 0);
}

function computeScore(seconds, par, gems, flips, crashes) {
  return Math.max(100, Math.round(1000 + gems * 200 + flips * 150 + Math.max(0, par - seconds) * 20 - crashes * 100));
}

function finishLevel() {
  state.phase = 'over';
  state.finished = true;
  const level = currentLevel();
  const seconds = Math.round(state.time * 10) / 10;
  const gems = state.gemsTaken.filter(Boolean).length;
  const allGems = gems === state.gemsTaken.length;
  const stars = starsFor(allGems, seconds, level.par);
  const score = computeScore(seconds, level.par, gems, state.flips, state.crashes);
  const newBest = recordResult(state.levelIndex, stars, score, seconds);
  state.lastResult = { stars: stars, score: score, seconds: seconds, gems: gems, flips: state.flips, crashes: state.crashes, newBest: newBest };
  saveProgress();
  clearInput();
  stopEngine();
  sparkle(state.track.finishX, groundY(state.track.finishX) + 3, '#ffd166', 50);
  playSound('finish');
  updateHud();
  setTimeout(showResult, reducedMotion ? 400 : TIMING.resultMs);
}

function recordResult(index, stars, score, seconds) {
  const key = String(index + 1);
  const previous = state.progress.levels[key] || { stars: 0, best: 0, time: 0 };
  const newBest = score > previous.best;
  state.progress.levels[key] = {
    stars: Math.max(previous.stars, stars),
    best: Math.max(previous.best, score),
    time: previous.time ? Math.min(previous.time, seconds) : seconds
  };
  state.progress.unlocked = Math.max(state.progress.unlocked, Math.min(LEVELS.length, index + 2));
  return newBest;
}

function togglePause() {
  if (state.phase === 'playing') {
    state.phase = 'paused';
    clearInput();
    stopEngine();
    pauseOverlay.hidden = false;
    document.getElementById('resume-btn').focus({ preventScroll: true });
    playSound('click');
  } else if (state.phase === 'paused') {
    state.phase = 'playing';
    pauseOverlay.hidden = true;
    lastFrameTime = performance.now();
    canvas.focus({ preventScroll: true });
    playSound('click');
  }
  updateHud();
}

/* =========================================================
   7. SOUND EFFECTS (made with the Web Audio API, no files)
   ========================================================= */

let audioCtx = null;
const engine = { osc: null, osc2: null, gain: null, filter: null };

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
  const ac = getAudioContext();
  if (!ac) return;
  const start = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function noise(duration, volume) {
  const ac = getAudioContext();
  if (!ac) return;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
  const source = ac.createBufferSource();
  const gain = ac.createGain();
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(gain);
  gain.connect(ac.destination);
  source.start();
}

const SOUNDS = {
  gem: function () { [1318.5, 1760, 2093].forEach(function (f, i) { tone(f, i * 0.05, 0.2, 'sine', 0.05); }); },
  checkpoint: function () { tone(784, 0, 0.12, 'triangle', 0.06); tone(1046.5, 0.1, 0.2, 'triangle', 0.06); },
  crash: function () { noise(0.5, 0.18); tone(160, 0, 0.4, 'sawtooth', 0.05, 50); },
  flip: function () { [659.25, 880, 1174.7].forEach(function (f, i) { tone(f, i * 0.07, 0.2, 'square', 0.035); }); },
  finish: function () { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, i * 0.1, 0.4, 'triangle', 0.07); }); },
  star: function () { tone(1318.5, 0, 0.35, 'sine', 0.07); tone(1975.5, 0.02, 0.25, 'sine', 0.03); },
  click: function () { tone(900, 0, 0.04, 'square', 0.03); }
};

function playSound(name) {
  if (!state.soundOn) return;
  try { SOUNDS[name](); } catch (error) { /* sound is optional */ }
}

// The engine: two buzzing oscillators through a filter; pitch follows the back wheel
function updateEngine() {
  if (!state.soundOn || state.phase !== 'playing' || !state.bike || state.bike.crashed) { stopEngine(); return; }
  try {
    const ac = getAudioContext();
    if (!ac) return;
    if (!engine.osc) {
      engine.osc = ac.createOscillator();
      engine.osc2 = ac.createOscillator();
      engine.filter = ac.createBiquadFilter();
      engine.gain = ac.createGain();
      engine.osc.type = 'sawtooth';
      engine.osc2.type = 'square';
      engine.filter.type = 'lowpass';
      engine.filter.frequency.value = 600;
      engine.gain.gain.value = 0;
      engine.osc.connect(engine.filter);
      engine.osc2.connect(engine.filter);
      engine.filter.connect(engine.gain);
      engine.gain.connect(ac.destination);
      engine.osc.start();
      engine.osc2.start();
    }
    const speed = Math.abs(state.bike.wheels[0].w * PHYS.wheelRadius);
    const pitch = 45 + speed * 5 + state.bike.throttle * 25;
    engine.osc.frequency.setTargetAtTime(pitch, ac.currentTime, 0.05);
    engine.osc2.frequency.setTargetAtTime(pitch * 0.502, ac.currentTime, 0.05);
    engine.gain.gain.setTargetAtTime(0.02 + state.bike.throttle * 0.025, ac.currentTime, 0.08);
  } catch (error) { /* sound is optional */ }
}

function stopEngine() {
  if (!engine.osc) return;
  try {
    engine.osc.stop();
    engine.osc2.stop();
    engine.gain.disconnect();
  } catch (error) { /* already stopped */ }
  engine.osc = null;
  engine.osc2 = null;
}

/* =========================================================
   8. DRAWING
   ---------------------------------------------------------
   The world is drawn in METRES with y pointing UP. One
   transform does it: move to the screen centre, scale by
   pixels-per-metre (with -y to flip it), then shift by the
   camera. After that, every drawing call uses world units.
   ========================================================= */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const FONT = '"Trebuchet MS", "Segoe UI", Ubuntu, "DejaVu Sans", sans-serif';
let dpr = 1;
let shake = 0;

function fitCanvas() {
  const width = Math.min(document.querySelector('.app').clientWidth - 20, VIEW_W);
  const shortLandscape = window.innerHeight <= 500 && window.innerWidth > window.innerHeight;
  const maxHeight = Math.max(200, window.innerHeight - (shortLandscape ? 80 : 230));
  const cssWidth = Math.floor(Math.min(width, maxHeight * VIEW_W / VIEW_H));
  canvas.style.width = cssWidth + 'px';
  canvas.style.height = Math.floor(cssWidth * VIEW_H / VIEW_W) + 'px';
  dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssWidth * VIEW_H / VIEW_W * dpr);
  view.scale = cssWidth / VIEW_W;
}

function screenTransform() {
  ctx.setTransform(view.scale * dpr, 0, 0, view.scale * dpr, 0, 0);
}

function worldTransform() {
  screenTransform();
  let sx = 0, sy = 0;
  if (shake > 0 && !reducedMotion) { sx = (Math.random() - 0.5) * shake * 16; sy = (Math.random() - 0.5) * shake * 16; }
  ctx.translate(VIEW_W / 2 + sx, VIEW_H / 2 + sy);
  ctx.scale(PIXELS_PER_METRE, -PIXELS_PER_METRE);
  ctx.translate(-state.camera.x, -state.camera.y);
}

// Five skies, from sunrise to dusk
const SKIES = [
  ['#7ec8f0', '#ffe1a8', '#d9824a', '#b4643a'],
  ['#5fb2e8', '#fff0c2', '#cf7a45', '#a65433'],
  ['#e88f6a', '#ffd59a', '#b85a3a', '#8e3f2c'],
  ['#8a5aa8', '#ffad7a', '#9c4a3a', '#73352b'],
  ['#3b3570', '#f28f6b', '#7d3b3a', '#552624']
];

function updateCamera(dt) {
  const f = state.bike.frame;
  const k = Math.min(1, dt * 4);
  state.camera.x += (f.x + 3 + f.vx * 0.25 - state.camera.x) * k;
  state.camera.y += (f.y + 1 - state.camera.y) * k;
}

function drawSky() {
  screenTransform();
  const sky = SKIES[currentLevel().sky];
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, sky[0]);
  grad.addColorStop(0.75, sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // The sun
  ctx.fillStyle = 'rgba(255, 245, 210, 0.85)';
  ctx.beginPath();
  ctx.arc(VIEW_W * 0.78, VIEW_H * 0.3, 46, 0, Math.PI * 2);
  ctx.fill();
  // Two layers of mesas: the far one moves slowly (parallax)
  drawMesas(0.15, VIEW_H * 0.62, 90, sky[2], 0.55);
  drawMesas(0.35, VIEW_H * 0.75, 70, sky[3], 0.85);
}

function drawMesas(factor, baseY, height, color, alpha) {
  const offset = state.camera.x * PIXELS_PER_METRE * factor;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let sx = 0; sx <= VIEW_W + 20; sx += 20) {
    const x = (sx + offset) / 160;
    // Flat-topped mesas: a rounded wave, clipped
    const wave = Math.sin(x) + 0.5 * Math.sin(x * 2.3 + 1) + 0.3 * Math.sin(x * 5.1);
    const h = Math.min(0.9, Math.max(0, wave)) * height;
    ctx.lineTo(sx, baseY - h);
  }
  ctx.lineTo(VIEW_W + 20, VIEW_H);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawTerrain() {
  const left = state.camera.x - VIEW_W / PIXELS_PER_METRE / 2 - 2;
  const right = state.camera.x + VIEW_W / PIXELS_PER_METRE / 2 + 2;
  const bottom = state.camera.y - VIEW_H / PIXELS_PER_METRE / 2 - 2;
  state.track.chains.forEach(function (chain) {
    if (chain[chain.length - 1][0] < left || chain[0][0] > right) return;
    // Earth
    ctx.beginPath();
    ctx.moveTo(chain[0][0], Math.min(bottom, chain[0][1] - 1, state.lowestY - 40));
    chain.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    ctx.lineTo(chain[chain.length - 1][0], Math.min(bottom, chain[chain.length - 1][1] - 1, state.lowestY - 40));
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, state.camera.y + 2, 0, bottom);
    grad.addColorStop(0, '#c2703d');
    grad.addColorStop(1, '#6e3420');
    ctx.fillStyle = grad;
    ctx.fill();
    // Rock layers
    const top = chain.filter(function (p) { return p[1] > state.lowestY - 20; });
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(90, 40, 20, 0.25)';
    ctx.lineWidth = 0.18;
    for (let k = 1; k <= 6; k++) {
      ctx.beginPath();
      top.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1] - k * 1.1); else ctx.lineTo(p[0], p[1] - k * 1.1); });
      ctx.stroke();
    }
    ctx.restore();
    // Sandy top (not down the cliff walls)
    ctx.beginPath();
    top.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#f0c27a';
    ctx.lineWidth = 0.28;
    ctx.stroke();
    ctx.strokeStyle = '#fbe2b0';
    ctx.lineWidth = 0.07;
    ctx.stroke();
  });
}

// Cacti on flat ground, placed by a simple hash so they're the same every time
function drawCacti() {
  const left = Math.floor(state.camera.x - 14), right = Math.ceil(state.camera.x + 14);
  for (let x = left; x <= right; x++) {
    const hash = Math.abs(Math.sin(x * 12.9898 + state.levelIndex * 7.1) * 43758.5453) % 1;
    if (hash > 0.06) continue;
    const y = groundY(x);
    if (!Number.isFinite(y) || Math.abs(groundY(x + 0.5) - y) > 0.05 || Math.abs(groundY(x - 0.5) - y) > 0.05) continue;
    const h = 1.2 + hash * 10;
    ctx.strokeStyle = '#3f7a3a';
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.28;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h); ctx.stroke();
    ctx.lineWidth = 0.18;
    ctx.beginPath(); ctx.moveTo(x, y + h * 0.45); ctx.lineTo(x - 0.35, y + h * 0.45); ctx.lineTo(x - 0.35, y + h * 0.75); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + h * 0.6); ctx.lineTo(x + 0.3, y + h * 0.6); ctx.lineTo(x + 0.3, y + h * 0.85); ctx.stroke();
  }
}

function drawFlag(x, color, reached) {
  const y = groundY(x);
  if (!Number.isFinite(y)) return;
  ctx.strokeStyle = '#4a3020';
  ctx.lineWidth = 0.08;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 2.6); ctx.stroke();
  ctx.fillStyle = reached ? '#4cc36b' : color;
  ctx.beginPath();
  ctx.moveTo(x, y + 2.6);
  ctx.lineTo(x + 1.1, y + 2.3);
  ctx.lineTo(x, y + 2.0);
  ctx.closePath();
  ctx.fill();
}

function drawFinish(x) {
  const y = groundY(x);
  ctx.fillStyle = '#4a3020';
  ctx.fillRect(x - 0.1, y, 0.16, 4.2);
  ctx.fillRect(x + 3.0, y, 0.16, 4.2);
  // A checkered banner
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#222' : '#fff';
      ctx.fillRect(x + i * 0.26, y + 3.6 + j * 0.3, 0.26, 0.3);
    }
  }
}

function drawGems(now) {
  state.track.gems.forEach(function (gem, i) {
    if (state.gemsTaken[i]) return;
    const bob = reducedMotion ? 0 : Math.sin(now / 300 + i) * 0.12;
    const spin = reducedMotion ? 1 : Math.abs(Math.cos(now / 400 + i));
    ctx.save();
    ctx.translate(gem.x, gem.y + bob);
    ctx.fillStyle = 'rgba(95, 242, 216, 0.25)';
    ctx.beginPath(); ctx.arc(0, 0, 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.scale(0.3 + 0.7 * spin, 1);
    ctx.fillStyle = '#5ff2d8';
    ctx.strokeStyle = '#0b8f86';
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(0, 0.4); ctx.lineTo(0.3, 0.1); ctx.lineTo(0, -0.4); ctx.lineTo(-0.3, 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
}

function drawWheel(w) {
  const R = PHYS.wheelRadius;
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#555';
  ctx.lineWidth = 0.04;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.68, 0, Math.PI * 2); ctx.stroke();
  ctx.rotate(w.spin);
  ctx.strokeStyle = '#bbb';
  ctx.lineWidth = 0.025;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R * 0.68, Math.sin(a) * R * 0.68); ctx.stroke();
  }
  // Knobbly tyre
  ctx.fillStyle = '#333';
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.fillRect(Math.cos(a) * R - 0.03, Math.sin(a) * R - 0.03, 0.06, 0.06);
  }
  ctx.fillStyle = '#ff7a29';
  ctx.beginPath(); ctx.arc(0, 0, 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawRiderBody(lean, withRider) {
  // Everything here is in the bike's own coordinates (x forward, y up)
  // Frame and bodywork
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#2b2b2b';
  ctx.lineWidth = 0.09;
  ctx.beginPath();
  ctx.moveTo(-0.62, -0.28); ctx.lineTo(-0.15, 0.05); ctx.lineTo(0.35, 0.05); ctx.lineTo(0.62, -0.28);
  ctx.stroke();
  ctx.fillStyle = '#ff7a29';           // tank and fender
  ctx.beginPath();
  ctx.moveTo(-0.55, 0.22); ctx.lineTo(0.05, 0.28); ctx.lineTo(0.4, 0.18); ctx.lineTo(0.3, 0.02); ctx.lineTo(-0.35, 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#222';              // seat
  ctx.fillRect(-0.6, 0.2, 0.55, 0.08);
  ctx.fillStyle = '#5a5a5a';           // engine
  ctx.fillRect(-0.18, -0.3, 0.42, 0.3);
  ctx.fillStyle = '#ff7a29';           // number plate
  ctx.fillRect(0.4, 0.25, 0.12, 0.22);
  ctx.strokeStyle = '#999';            // fork and handlebars
  ctx.lineWidth = 0.06;
  ctx.beginPath(); ctx.moveTo(0.62, -0.28); ctx.lineTo(0.42, 0.5); ctx.lineTo(0.3, 0.55); ctx.stroke();
  ctx.strokeStyle = '#777';            // exhaust
  ctx.lineWidth = 0.07;
  ctx.beginPath(); ctx.moveTo(0.1, -0.2); ctx.lineTo(-0.35, -0.05); ctx.lineTo(-0.7, 0.05); ctx.stroke();
  if (!withRider) return;
  // The rider leans with the controls: back (+1) or forward (-1)
  const hipX = -0.22 - lean * 0.08, hipY = 0.38;
  const shoulderX = 0.02 - lean * 0.3, shoulderY = 0.95 - Math.abs(lean) * 0.08;
  ctx.strokeStyle = '#2f4f8f';         // legs
  ctx.lineWidth = 0.14;
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(0.08, 0.15); ctx.lineTo(0.0, -0.18); ctx.stroke();
  ctx.strokeStyle = '#e8eef7';         // jersey
  ctx.lineWidth = 0.2;
  ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(shoulderX, shoulderY); ctx.stroke();
  ctx.strokeStyle = '#ff7a29';         // arms
  ctx.lineWidth = 0.09;
  ctx.beginPath(); ctx.moveTo(shoulderX, shoulderY - 0.05); ctx.lineTo(0.22, 0.72); ctx.lineTo(0.32, 0.55); ctx.stroke();
  drawHelmet(shoulderX - 0.06, shoulderY + 0.22);
}

function drawHelmet(x, y) {
  ctx.fillStyle = '#f4f4f4';
  ctx.strokeStyle = '#ff7a29';
  ctx.lineWidth = 0.05;
  ctx.beginPath(); ctx.arc(x, y, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#26323f';           // visor
  ctx.beginPath(); ctx.moveTo(x + 0.06, y + 0.06); ctx.lineTo(x + 0.21, y + 0.02); ctx.lineTo(x + 0.18, y - 0.08); ctx.lineTo(x + 0.04, y - 0.04); ctx.closePath(); ctx.fill();
}

function drawBike() {
  const bike = state.bike;
  const f = bike.frame;
  // Suspension: a spring from each anchor to its wheel
  ctx.strokeStyle = '#d6d6d6';
  ctx.lineWidth = 0.06;
  bike.wheels.forEach(function (w, i) {
    const r = rotate(PHYS.anchors[i][0], PHYS.anchors[i][1] + 0.18, f.a);
    ctx.beginPath(); ctx.moveTo(f.x + r.x, f.y + r.y); ctx.lineTo(w.x, w.y); ctx.stroke();
  });
  bike.wheels.forEach(drawWheel);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.a);
  drawRiderBody(bike.lean, !bike.crashed);
  ctx.restore();
  if (bike.rider) {
    const r = bike.rider;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.a);
    ctx.strokeStyle = '#e8eef7';
    ctx.lineWidth = 0.2;
    ctx.beginPath(); ctx.moveTo(0, -0.1); ctx.lineTo(0, -0.6); ctx.stroke();
    ctx.strokeStyle = '#2f4f8f';
    ctx.lineWidth = 0.13;
    ctx.beginPath(); ctx.moveTo(0, -0.6); ctx.lineTo(0.25, -1.0); ctx.moveTo(0, -0.6); ctx.lineTo(-0.2, -1.0); ctx.stroke();
    drawHelmet(0, 0.08);
    ctx.restore();
  }
}

// --- Particles: dust from the tyres, sparkles from gems ---

function dust(x, y) {
  if (reducedMotion || Math.random() > 0.15 || particles.length > 160) return;
  particles.push({ x: x, y: y, vx: -1 - Math.random() * 2, vy: 0.5 + Math.random() * 1.2, life: 0.7, max: 0.7, size: 0.12 + Math.random() * 0.15, color: '232, 190, 130', grav: -0.5 });
}

function sparkle(x, y, color, count) {
  if (reducedMotion) return;
  const rgb = color === '#ffd166' ? '255, 209, 102' : '95, 242, 216';
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 4;
    particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.9, max: 0.9, size: 0.08 + Math.random() * 0.08, color: rgb, grav: 4 });
  }
}

function updateParticles(dt) {
  particles.forEach(function (p) { p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
  particles = particles.filter(function (p) { return p.life > 0; });
}

function drawParticles() {
  particles.forEach(function (p) {
    ctx.fillStyle = 'rgba(' + p.color + ', ' + (p.life / p.max * 0.8).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  });
}

// --- Screen-space extras: progress bar and popups ---

function addPopup(text) {
  state.popups.push({ text: text, start: performance.now() });
  if (state.popups.length > 3) state.popups.shift();
}

function drawOverlayText(now) {
  screenTransform();
  // Progress along the track
  const finish = state.track.finishX;
  const x0 = 220, x1 = VIEW_W - 220, y = 22;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(x0, y - 3, x1 - x0, 6);
  state.track.checkpoints.forEach(function (cp, i) {
    ctx.fillStyle = i <= state.checkpointIndex ? '#4cc36b' : 'rgba(255, 255, 255, 0.7)';
    ctx.fillRect(x0 + (x1 - x0) * (cp - START_X) / (finish - START_X) - 1.5, y - 7, 3, 14);
  });
  const progress = Math.max(0, Math.min(1, (state.bike.frame.x - START_X) / (finish - START_X)));
  ctx.fillStyle = '#ff7a29';
  ctx.fillRect(x0, y - 3, (x1 - x0) * progress, 6);
  ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * progress, y, 7, 0, Math.PI * 2); ctx.fill();
  // Popups float up and fade
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  state.popups = state.popups.filter(function (p) { return now - p.start < TIMING.popupMs; });
  state.popups.forEach(function (p, i) {
    const t = (now - p.start) / TIMING.popupMs;
    ctx.globalAlpha = 1 - t * t;
    ctx.font = '900 ' + (34 - i * 4) + 'px ' + FONT;
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(60, 20, 10, 0.8)';
    const py = 120 + i * 44 - t * 30;
    ctx.strokeText(p.text, VIEW_W / 2, py);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(p.text, VIEW_W / 2, py);
  });
  ctx.globalAlpha = 1;
}

function draw(now) {
  if (!state.track) return;
  drawSky();
  worldTransform();
  drawCacti();
  drawTerrain();
  state.track.checkpoints.forEach(function (cp, i) { drawFlag(cp, '#e8e0d0', i <= state.checkpointIndex); });
  drawFinish(state.track.finishX);
  drawGems(now);
  drawBike();
  drawParticles();
  drawOverlayText(now);
}

let lastFrameTime = performance.now();
let lastShownTime = '';

function gameLoop(now) {
  const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  if (state.phase === 'playing' || state.phase === 'over') {
    combineInput();
    runPhysics(dt);
    updateCamera(dt);
  }
  shake = Math.max(0, shake - dt);
  updateParticles(dt);
  draw(now);
  updateEngine();
  const shown = formatTime(state.time);
  if (shown !== lastShownTime) { lastShownTime = shown; setText('timer', shown); }
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   9. INPUT
   ========================================================= */

const KEY_ACTIONS = {
  arrowup: 'gas', w: 'gas',
  arrowdown: 'brake', s: 'brake',
  arrowleft: 'back', a: 'back',
  arrowright: 'forward', d: 'forward'
};

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

document.addEventListener('keydown', function (event) {
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const action = KEY_ACTIONS[key];
  if (action && state.phase === 'playing') {
    event.preventDefault();
    state.keys[action] = true;
    return;
  }
  if (event.repeat) return;
  if (key === 'm') { toggleSound(); return; }
  if (key === 'escape') { goBack(); return; }
  if (key === 'p') { togglePause(); return; }
  if (state.phase === 'menu') {
    if (key === 'enter' && !isInteractiveElement(event.target)) openLevels();
    return;
  }
  if (state.phase === 'intro') {
    if (key === 'enter' && !isInteractiveElement(event.target)) beginLevel();
    return;
  }
  if (key === 'r' && ['playing', 'over', 'result'].includes(state.phase)) { restart(); return; }
  if (key === 'c' || key === 'backspace') giveUp();
});

document.addEventListener('keyup', function (event) {
  const action = KEY_ACTIONS[event.key.toLowerCase()];
  if (action) state.keys[action] = false;
});

window.addEventListener('blur', clearInput);

// On-screen buttons: hold to use. Pointer capture keeps the press even if the finger slides a little.
document.querySelectorAll('.pad-btn').forEach(function (button) {
  const action = button.dataset.action;
  const release = function () { state.touch[action] = false; button.classList.remove('held'); };
  button.addEventListener('pointerdown', function (event) {
    event.preventDefault();
    if (state.phase !== 'playing') return;
    state.touch[action] = true;
    button.classList.add('held');
    if (button.setPointerCapture) { try { button.setPointerCapture(event.pointerId); } catch (error) { /* fine */ } }
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
  button.addEventListener('contextmenu', function (event) { event.preventDefault(); });
});

document.addEventListener('visibilitychange', function () {
  if (document.hidden && state.phase === 'playing') togglePause();
});

window.addEventListener('resize', fitCanvas);

/* =========================================================
   10. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const levelsOverlay = document.getElementById('levels');
const introOverlay = document.getElementById('intro');
const pauseOverlay = document.getElementById('pause');
const resultOverlay = document.getElementById('result');
const soundButton = document.getElementById('sound-btn');

function hideAllOverlays() {
  [menuOverlay, levelsOverlay, introOverlay, pauseOverlay, resultOverlay].forEach(function (overlay) {
    overlay.hidden = true;
  });
}

function setText(id, text) {
  const element = document.getElementById(id);
  if (element.textContent !== text) element.textContent = text;
}

function formatTime(seconds) {
  const s = Math.max(0, seconds);
  return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0');
}

function updateHud() {
  if (!state.track) return;
  const level = currentLevel();
  setText('level-number', 'Level ' + (state.levelIndex + 1) + ' of ' + LEVELS.length);
  setText('level-title', level.name);
  setText('gems', state.gemsTaken.filter(Boolean).length + '/' + state.gemsTaken.length);
  setText('crashes', String(state.crashes));
  setText('flips', String(state.flips));
  const playing = state.phase === 'playing';
  document.getElementById('pause-btn').disabled = !['playing', 'paused'].includes(state.phase);
  document.getElementById('restart-btn').disabled = !['playing', 'paused', 'over', 'result'].includes(state.phase);
  document.getElementById('checkpoint-btn').disabled = !playing;
  setText('pause-btn', state.phase === 'paused' ? 'Resume' : 'Pause');
}

function totalStars() {
  return Object.keys(state.progress.levels).reduce(function (sum, key) {
    return sum + (state.progress.levels[key].stars || 0);
  }, 0);
}

function leaveCurrentScreen() {
  clearInput();
  stopEngine();
  hideAllOverlays();
}

function openMenu() {
  leaveCurrentScreen();
  state.phase = 'menu';
  setText('total-stars', totalStars() + ' / ' + LEVELS.length * 3 + ' stars');
  menuOverlay.hidden = false;
  updateHud();
  document.getElementById('play-btn').focus({ preventScroll: true });
}

function openLevels() {
  leaveCurrentScreen();
  state.phase = 'levels';
  renderLevelGrid();
  levelsOverlay.hidden = false;
  updateHud();
  const focusTile = document.querySelector('.level-tile.current') || document.querySelector('.level-tile');
  focusTile.focus({ preventScroll: true });
  playSound('click');
}

const LOCK_SVG = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

function renderLevelGrid() {
  const grid = document.getElementById('level-grid');
  grid.textContent = '';
  LEVELS.forEach(function (level, index) {
    const locked = index + 1 > state.progress.unlocked;
    const record = state.progress.levels[String(index + 1)] || { stars: 0, best: 0 };
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'level-tile' + (index === state.levelIndex ? ' current' : '');
    tile.dataset.level = String(index + 1);
    tile.disabled = locked;
    let stars = '';
    for (let s = 1; s <= 3; s++) stars += '<span' + (s <= record.stars ? ' class="on"' : '') + '>★</span>';
    tile.innerHTML = '<span class="num">' + (index + 1) + '</span>' +
      '<span class="name">' + level.name + '</span>' +
      (locked ? LOCK_SVG : '<span class="tile-stars">' + stars + '</span>');
    tile.setAttribute('aria-label', 'Level ' + (index + 1) + ', ' + level.name +
      (locked ? ', locked' : ', ' + record.stars + ' of 3 stars'));
    tile.addEventListener('click', function () { openIntro(index); });
    grid.appendChild(tile);
  });
}

function openIntro(index) {
  if (index + 1 > state.progress.unlocked) return;
  leaveCurrentScreen();
  setupLevel(index);
  state.phase = 'intro';
  const level = LEVELS[index];
  const track = state.track;
  setText('intro-number', 'Level ' + (index + 1));
  setText('intro-title', level.name);
  setText('intro-text', level.intro);
  const facts = document.getElementById('intro-facts');
  facts.textContent = '';
  const items = [
    ['Length', Math.round(track.finishX) + ' m'],
    ['Checkpoints', String(track.checkpoints.length)],
    ['Gems', String(track.gems.length)],
    ['Par', formatTime(level.par).replace(/\.\d$/, '')]
  ];
  const record = state.progress.levels[String(index + 1)];
  if (record && record.best) items.push(['Best', record.best + ' pts · ' + formatTime(record.time) + ' · ' + '★'.repeat(record.stars)]);
  items.forEach(function (item) {
    const li = document.createElement('li');
    li.innerHTML = item[0] + ': <b></b>';
    li.querySelector('b').textContent = item[1];
    facts.appendChild(li);
  });
  introOverlay.hidden = false;
  updateHud();
  document.getElementById('intro-start').focus({ preventScroll: true });
  playSound('click');
}

function beginLevel() {
  if (state.phase !== 'intro') return;
  playSound('click');
  enterPlay();
}

function showResult() {
  const result = state.lastResult;
  if (!result || state.phase !== 'over') return;
  state.phase = 'result';
  hideAllOverlays();
  const isLast = state.levelIndex === LEVELS.length - 1;
  setText('result-title', isLast ? 'Canyon Champion!' : 'Finish!');
  const starBox = document.getElementById('result-stars');
  starBox.setAttribute('aria-label', result.stars + ' of 3 stars');
  starBox.querySelectorAll('.star').forEach(function (star, i) {
    star.classList.remove('on');
    void star.offsetWidth;
    if (i < result.stars) star.classList.add('on');
  });
  setText('result-score', String(result.score));
  document.getElementById('new-best').hidden = !result.newBest;
  setText('result-text', formatTime(result.seconds) + ' (par ' + formatTime(currentLevel().par).replace(/\.\d$/, '') + ') · ' +
    result.gems + '/' + state.gemsTaken.length + ' gems · ' +
    result.flips + (result.flips === 1 ? ' flip' : ' flips') + ' · ' +
    result.crashes + (result.crashes === 1 ? ' crash' : ' crashes'));
  const nextButton = document.getElementById('next-btn');
  nextButton.hidden = isLast;
  resultOverlay.hidden = false;
  updateHud();
  (nextButton.hidden ? document.getElementById('retry-btn') : nextButton).focus({ preventScroll: true });
  for (let i = 0; i < result.stars; i++) {
    setTimeout(function () { playSound('star'); }, reducedMotion ? 0 : 250 * i + 150);
  }
}

function goBack() {
  if (['playing', 'paused', 'over', 'result', 'intro'].includes(state.phase)) { openLevels(); return; }
  if (state.phase === 'levels') openMenu();
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  if (!state.soundOn) stopEngine();
  saveProgress();
  playSound('click');
}

// --- Saving ---

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1,
      unlocked: state.progress.unlocked,
      levels: state.progress.levels,
      soundOn: state.soundOn,
      lastLevel: state.levelIndex + 1
    }));
  } catch (error) { /* storage blocked: fine */ }
}

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || saved.version !== 1) return;
    if (Number.isInteger(saved.unlocked)) state.progress.unlocked = Math.max(1, Math.min(LEVELS.length, saved.unlocked));
    if (saved.levels && typeof saved.levels === 'object') {
      Object.keys(saved.levels).forEach(function (key) {
        const record = saved.levels[key];
        const index = Number(key);
        if (Number.isInteger(index) && index >= 1 && index <= LEVELS.length && record && typeof record === 'object') {
          state.progress.levels[key] = {
            stars: Math.max(0, Math.min(3, Number(record.stars) || 0)),
            best: Math.max(0, Number(record.best) || 0),
            time: Math.max(0, Number(record.time) || 0)
          };
        }
      });
    }
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
    if (Number.isInteger(saved.lastLevel)) {
      state.levelIndex = Math.max(0, Math.min(state.progress.unlocked - 1, saved.lastLevel - 1));
    }
  } catch (error) { /* start fresh */ }
}

document.getElementById('play-btn').addEventListener('click', openLevels);
document.getElementById('levels-back').addEventListener('click', openMenu);
document.getElementById('intro-start').addEventListener('click', beginLevel);
document.getElementById('intro-back').addEventListener('click', openLevels);
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('pause-quit').addEventListener('click', openLevels);
document.getElementById('next-btn').addEventListener('click', function () { openIntro(state.levelIndex + 1); });
document.getElementById('retry-btn').addEventListener('click', restart);
document.getElementById('result-levels').addEventListener('click', openLevels);
document.getElementById('result-menu').addEventListener('click', openMenu);
document.getElementById('checkpoint-btn').addEventListener('click', function () { giveUp(); canvas.focus({ preventScroll: true }); });
document.getElementById('restart-btn').addEventListener('click', restart);
document.getElementById('pause-btn').addEventListener('click', togglePause);
document.getElementById('levels-btn').addEventListener('click', openLevels);
soundButton.addEventListener('click', toggleSound);

/* =========================================================
   11. START-UP
   ========================================================= */

function init() {
  loadProgress();
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  fitCanvas();
  setupLevel(state.levelIndex);   // a track behind the menu
  openMenu();
  requestAnimationFrame(gameLoop);
}

init();
