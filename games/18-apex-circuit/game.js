/* =========================================================
   18 · APEX CIRCUIT: game.js
   A 3D circuit racer built with Three.js (r128) and plain JS.

   Main classes
     Game             – boot, state machine, race rules, main loop
     Track            – circuit spline, road meshes, nearest-point queries
     Environment      – sky, lights, terrain, trees, buildings, day/night
     Physics          – vehicle dynamics (engine, gearbox, tyres, weight transfer)
     Car              – a car: 3D model + Physics + race state
     AIDriver         – racing-line follower with braking and avoidance
     CameraController – chase / hood / cinematic cameras
     AudioManager     – synthesized engine, tyres, wind, crashes (Web Audio)
     HUD              – gauges, minimap, timing, messages, speed lines
   Helpers: Input, SmokeSystem, SkidMarks, CarModel, Textures
   ========================================================= */
'use strict';
/* global THREE */

/* =========================================================
   Constants
   ========================================================= */
let LAPS = 3;                  // laps in the current race (each championship event sets its own)
const STORAGE_KEY = 'retroverse:apex-circuit';
const REDUCE_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const CHECKPOINTS = 8;
const G = 9.81;
const PHYS_STEP = 1 / 120;

// Circuit centre-line control points (x, z) in metres; the first point is the start/finish line
// (middle of the main straight). Heights come from the terrain.
const TRACK_POINTS = [
  [0, -120], [0, 40], [6, 160],
  [50, 255], [140, 285], [215, 240], [228, 150],
  [185, 75], [215, 5], [300, -40], [335, -150],
  [290, -250], [190, -240], [130, -300], [55, -335], [0, -260],
];

const CAR_COLORS = ['#d3121b', '#0a3fd1', '#f2f2f2', '#111317', '#f5b301', '#0f8a4a', '#ff6a00', '#7a2bd6'];

/* Car presets: physics parameters + body shape. Lengths in metres, mass kg, torque Nm. */
const CAR_PRESETS = [
  {
    id: 'gt', name: 'VORTEX GT', cls: 'SPORTS · RWD',
    desc: 'Balanced sports coupé. Sharp turn-in, predictable at the limit and quick everywhere.',
    mass: 1350, cgH: 0.48, b: 1.30, c: 1.20, inertia: 2100,
    torque: [[800, 260], [2000, 330], [3500, 400], [5000, 440], [6200, 425], [7000, 380], [7600, 330]],
    idle: 850, redline: 7200, gears: [3.3, 2.2, 1.6, 1.22, 0.98], reverseRatio: 3.2, final: 3.6,
    wheelR: 0.34, eff: 0.86, engineBrake: 70, drag: 0.42, rr: 9, brake: 15000,
    grip: 1.08, frontGrip: 0.98, rearGrip: 1.12, offroad: 0.55, maxSteer: 0.6, driveFront: 0, cyl: 6, tcs: 0.95,
    body: { L: 4.45, W: 1.92, deckH: 0.95, belt: 0.98, hoodFront: 0.72, cab: [1.05, 1.75, 2.7, 3.3], roofH: 1.3, xr: 1.05, xf: 3.55, spoiler: true },
  },
  {
    id: 'muscle', name: 'BULLDOG V8', cls: 'MUSCLE · RWD',
    desc: 'Heavy, loud and brutally strong. Huge torque makes the rear step out. Perfect for drifting.',
    mass: 1620, cgH: 0.52, b: 1.30, c: 1.45, inertia: 2700,
    torque: [[700, 380], [1800, 500], [3000, 590], [4200, 620], [5200, 590], [6000, 520], [6800, 450]],
    idle: 750, redline: 6400, gears: [2.9, 1.9, 1.4, 1.08, 0.86], reverseRatio: 3.0, final: 3.4,
    wheelR: 0.35, eff: 0.85, engineBrake: 90, drag: 0.46, rr: 10, brake: 16000,
    // rearGrip 1.05 → 1.15: with 1.05 the V8 was about 35% slower per lap than the other cars
    grip: 1.0, frontGrip: 0.98, rearGrip: 1.15, offroad: 0.52, maxSteer: 0.56, driveFront: 0, cyl: 8, tcs: 1.0,
    body: { L: 4.85, W: 1.98, deckH: 1.0, belt: 1.02, hoodFront: 0.92, cab: [1.35, 1.9, 2.85, 3.35], roofH: 1.38, xr: 1.15, xf: 3.9, scoop: true },
  },
  {
    id: 'rally', name: 'RALLY HATCH', cls: 'HOT HATCH · AWD',
    desc: 'Light four-wheel-drive hatch. Less power, but it keeps its grip on grass and dirt.',
    mass: 1180, cgH: 0.5, b: 1.15, c: 1.30, inertia: 1700,
    torque: [[900, 200], [2200, 290], [3500, 350], [4800, 375], [6000, 360], [7000, 320], [8000, 280]],
    idle: 900, redline: 7600, gears: [3.6, 2.4, 1.75, 1.35, 1.08], reverseRatio: 3.4, final: 3.9,
    wheelR: 0.32, eff: 0.84, engineBrake: 60, drag: 0.40, rr: 9, brake: 13000,
    grip: 1.03, frontGrip: 0.98, rearGrip: 1.1, offroad: 0.85, maxSteer: 0.64, driveFront: 0.45, cyl: 4, tcs: 0.97,
    body: { L: 4.0, W: 1.82, deckH: 1.0, belt: 1.0, hoodFront: 0.82, cab: [0.22, 0.4, 2.1, 2.75], roofH: 1.48, xr: 0.8, xf: 3.25, roofWing: true },
  },
];

const AI_NAMES = ['K. TANAKA', 'L. MOREAU', 'D. SILVA'];
const AI_COLORS = ['#0a3fd1', '#f5b301', '#0f8a4a'];

/* The Championship: 10 events on the circuit, each with 3 stars.
   type 'trial' = alone against the clock · 'race' = against 3 rivals · 'duel' = one rival.
   rivals: [car preset index, skill], skill = fraction of the ideal corner speed.
   car: the car you must drive (otherwise your own choice). silver / gold: lap times in seconds. */
const EVENTS = [
  { name: 'First Laps', type: 'trial', laps: 2, silver: 64, gold: 58,
    text: 'Learn the circuit alone. Brake before the corners and find your racing line.' },
  { name: 'Club Race', type: 'race', laps: 2, start: 1, rivals: [[0, 0.8], [1, 0.78], [2, 0.8]],
    text: 'Your first race against three club drivers. Get past them!' },
  { name: 'Rally Day', type: 'race', laps: 2, start: 2, car: 2, rivals: [[2, 0.8], [2, 0.79], [2, 0.81]],
    text: 'Everyone drives the four-wheel-drive Rally Hatch. Same cars: only skill counts.' },
  { name: 'Night Practice', type: 'trial', laps: 2, night: true, silver: 65, gold: 59,
    text: 'A practice session in the dark. Your headlights show the way.' },
  { name: 'Muscle Duel', type: 'duel', laps: 2, car: 1, rivals: [[1, 0.87]], gold: 59,
    text: 'One against one in the heavy Bulldog V8. Smooth on the throttle or the rear will slide!' },
  { name: 'Back of the Grid', type: 'race', laps: 3, rivals: [[0, 0.84], [1, 0.83], [2, 0.84]],
    text: 'Three laps against quicker rivals. You start last: overtake them all.' },
  { name: 'Night Race', type: 'race', laps: 3, start: 2, night: true, rivals: [[0, 0.83], [1, 0.82], [2, 0.83]],
    text: 'Racing under the street lamps. Watch for the rivals\' tail lights.' },
  { name: 'Hot Lap', type: 'trial', laps: 1, silver: 63, gold: 59.5,
    text: 'One lap from a standing start. Every tenth of a second counts.' },
  { name: 'Pro Series', type: 'race', laps: 3, start: 2, rivals: [[0, 0.88], [1, 0.87], [2, 0.89]],
    text: 'Professional drivers who hardly make mistakes.' },
  { name: 'Grand Prix', type: 'race', laps: 5, rivals: [[0, 0.88], [1, 0.87], [2, 0.89]],
    text: 'The final: five laps against the best. Win this and you are the champion!' },
];
const QUICK_RACE = { name: 'Quick Race', type: 'race', laps: 3, rivals: [[0, 0.94], [1, 0.87], [2, 0.95]] };

/** Stars for an event: ★ finishing, then ★★ for the goals of its type. */
function starsFor(ev, place, bestLap) {
  if (place === null) return 0;
  if (ev.type === 'trial') return 1 + (bestLap <= ev.silver ? 1 : 0) + (bestLap <= ev.gold ? 1 : 0);
  if (ev.type === 'duel') return 1 + (place === 1 ? 1 : 0) + (place === 1 && bestLap <= ev.gold ? 1 : 0);
  return 1 + (place <= 3 ? 1 : 0) + (place === 1 ? 1 : 0);
}

/** The three goals of an event, as text (for the event screen and the results). */
function goalsFor(ev) {
  if (ev.type === 'trial') return ['Finish ' + ev.laps + (ev.laps > 1 ? ' laps' : ' lap'), 'Best lap under ' + fmtTime(ev.silver), 'Best lap under ' + fmtTime(ev.gold)];
  if (ev.type === 'duel') return ['Finish the duel', 'Beat your rival', 'Win with a lap under ' + fmtTime(ev.gold)];
  return ['Finish the race', 'Finish on the podium (top 3)', 'Win the race'];
}

/* =========================================================
   Utilities
   ========================================================= */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const wrapAngle = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

function fmtTime(t) {
  if (t == null || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(3)}`;
}

/** localStorage that never throws (private mode, file:// restrictions). */
const Store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};

/** Small seeded random generator so the scenery is the same every time. */
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** Merge several (transformed) geometries into one to save draw calls. */
function mergeGeometries(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let count = 0;
  parts.forEach((g) => { count += g.attributes.position.count; });
  const hasColor = parts.some((g) => g.attributes.color);
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const col = hasColor ? new Float32Array(count * 3).fill(1) : null;
  let o = 0;
  for (const g of parts) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    if (col && g.attributes.color) col.set(g.attributes.color.array, o * 3);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/* ---------------------------------------------------------
   Height field
   The circuit sits on a gentle rolling surface (baseElevation).
   Away from the track, extra hills rise up (hillNoise).
   --------------------------------------------------------- */
function baseElevation(x, z) {
  return 5 * Math.sin(x * 0.0095 + 0.5) * Math.cos(z * 0.0078) +
         2.5 * Math.sin(z * 0.017 + 1.3) +
         1.5 * Math.cos((x + z) * 0.011);
}

function hillNoise(x, z) {
  return 9 * (Math.sin(x * 0.013 + 1.7) * Math.cos(z * 0.011 + 0.4) + 1) +
         5 * (Math.sin(x * 0.031 - z * 0.023) + 1) +
         2.5 * Math.sin(x * 0.07 + z * 0.05);
}

// The city block is kept flat
const CITY = { x0: 430, x1: 720, z0: -260, z1: 260 };
function cityDistance(x, z) {
  const dx = Math.max(CITY.x0 - x, 0, x - CITY.x1);
  const dz = Math.max(CITY.z0 - z, 0, z - CITY.z1);
  return Math.hypot(dx, dz);
}

/* =========================================================
   Textures — all generated on canvases, no image files
   ========================================================= */
class Textures {
  constructor(renderer) {
    this.aniso = renderer.capabilities.getMaxAnisotropy();
  }

  make(w, h, draw, opts = {}) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
    if (opts.srgb !== false) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = this.aniso;
    return t;
  }

  static noise(ctx, w, h, base, amount, seed = 1) {
    const rng = mulberry32(seed);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rng() - 0.5) * amount;
      d[i] = clamp(base[0] + n, 0, 255);
      d[i + 1] = clamp(base[1] + n, 0, 255);
      d[i + 2] = clamp(base[2] + n, 0, 255);
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  build() {
    // Asphalt with lane markings. u = across the 12 m road, v = 24 m along it.
    this.road = this.make(512, 1024, (ctx, w, h) => {
      Textures.noise(ctx, w, h, [58, 59, 63], 26, 3);
      const rng = mulberry32(9);
      for (let i = 0; i < 2500; i++) { // aggregate specks
        ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(rng() * w, rng() * h, 2, 2);
      }
      // darker rubbered-in racing line bands
      const band = (x, wd) => {
        const g = ctx.createLinearGradient(x - wd, 0, x + wd, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(x - wd, 0, wd * 2, h);
      };
      band(w * 0.3, 40); band(w * 0.7, 40);
      ctx.fillStyle = '#eceff2';
      ctx.fillRect(w * 0.025, 0, w * 0.022, h);   // edge lines
      ctx.fillRect(w * 0.953, 0, w * 0.022, h);
      ctx.fillRect(w * 0.494, 0, w * 0.012, h * 0.25); // dashed centre line
      ctx.fillRect(w * 0.494, h * 0.5, w * 0.012, h * 0.25);
    });

    this.curb = this.make(64, 128, (ctx, w, h) => {
      ctx.fillStyle = '#d61f26'; ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#f4f4f4'; ctx.fillRect(0, h / 2, w, h / 2);
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(0, 0, 6, h);
    });

    this.dirt = this.make(256, 256, (ctx, w, h) => {
      Textures.noise(ctx, w, h, [128, 104, 74], 50, 5);
      const rng = mulberry32(11);
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = `rgba(${60 + rng() * 60},${50 + rng() * 40},${30 + rng() * 30},0.5)`;
        ctx.beginPath(); ctx.arc(rng() * w, rng() * h, rng() * 3 + 1, 0, Math.PI * 2); ctx.fill();
      }
    });

    this.grass = this.make(512, 512, (ctx, w, h) => {
      Textures.noise(ctx, w, h, [74, 112, 46], 40, 7);
      const rng = mulberry32(13);
      for (let i = 0; i < 260; i++) {
        const r = 20 + rng() * 60;
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        const light = rng() < 0.5;
        g.addColorStop(0, light ? 'rgba(140,170,70,0.18)' : 'rgba(30,60,20,0.18)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save(); ctx.translate(rng() * w, rng() * h); ctx.fillStyle = g;
        ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
      }
      for (let i = 0; i < 4000; i++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(160,200,90,0.25)' : 'rgba(20,50,15,0.25)';
        ctx.fillRect(rng() * w, rng() * h, 1, 3);
      }
    });

    this.checker = this.make(128, 32, (ctx, w, h) => {
      const s = 16;
      for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
        ctx.fillStyle = ((x + y) / s) % 2 === 0 ? '#111' : '#f2f2f2';
        ctx.fillRect(x, y, s, s);
      }
    });

    this.smoke = this.make(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });

    this.blob = this.make(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.65)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });

    // Building facade (10 m x 10 m per repeat) and matching lit-window emissive map
    const rngW = mulberry32(21);
    const lit = [];
    for (let i = 0; i < 40; i++) lit.push(rngW() < 0.45);
    const facade = (ctx, w, h, emissive) => {
      ctx.fillStyle = emissive ? '#000' : '#9aa0a8';
      ctx.fillRect(0, 0, w, h);
      if (!emissive) Textures.noise(ctx, w, h, [150, 155, 162], 18, 4);
      let k = 0;
      for (let fl = 0; fl < 4; fl++) {
        for (let col = 0; col < 5; col++) {
          const x = 8 + col * 50, y = 12 + fl * 62;
          if (emissive) {
            ctx.fillStyle = lit[k] ? (k % 3 ? '#ffd27a' : '#fff1c9') : '#000';
          } else {
            ctx.fillStyle = '#1f2a36';
          }
          ctx.fillRect(x, y, 36, 40);
          if (!emissive) { ctx.fillStyle = 'rgba(160,200,255,0.18)'; ctx.fillRect(x, y, 36, 14); }
          k++;
        }
      }
      if (!emissive) { ctx.fillStyle = '#8b9199'; ctx.fillRect(0, 0, w, 6); }
    };
    this.facade = this.make(256, 256, (c, w, h) => facade(c, w, h, false));
    this.facadeLit = this.make(256, 256, (c, w, h) => facade(c, w, h, true));

    this.crowd = this.make(512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#2a2d33'; ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(31);
      const cols = ['#d33', '#36c', '#fd3', '#fff', '#3a3', '#f80', '#222', '#c3c'];
      for (let y = 4; y < h; y += 10) for (let x = 2; x < w; x += 7) {
        ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
        ctx.beginPath(); ctx.arc(x + rng() * 2, y + rng() * 2, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    });

    this.banner = (text, bg, fg) => this.make(1024, 128, (ctx, w, h) => {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = fg;
      ctx.font = 'bold 84px "Orbitron", "Arial Black", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 4);
    });

    this.cloud = this.make(256, 128, (ctx, w, h) => {
      const rng = mulberry32(41);
      for (let i = 0; i < 26; i++) {
        const x = 40 + rng() * (w - 80), y = 50 + rng() * 40, r = 18 + rng() * 30;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    });
  }
}

/* =========================================================
   Track — spline, samples, queries and road meshes
   ========================================================= */
class Track {
  constructor() {
    this.roadHalf = 6;      // road is 12 m wide
    this.curbW = 1.0;
    this.shoulder = 2.5;    // dirt run-off
    this.railDist = 14;     // guardrails 14 m from the centre line

    const pts = TRACK_POINTS.map((p) => new THREE.Vector3(p[0], 0, p[1]));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    this.length = this.curve.getLength();
    const N = Math.round(this.length / 3);
    this.N = N;
    this.ds = this.length / N;
    const sp = this.curve.getSpacedPoints(N);

    const A = () => new Float32Array(N);
    this.px = A(); this.pz = A(); this.py = A();
    this.tx = A(); this.tz = A(); this.nx = A(); this.nz = A();
    this.curv = A(); this.racing = A(); this.speed = A();

    for (let i = 0; i < N; i++) { this.px[i] = sp[i].x; this.pz[i] = sp[i].z; }
    for (let i = 0; i < N; i++) {
      const a = (i - 1 + N) % N, b = (i + 1) % N;
      let tx = this.px[b] - this.px[a], tz = this.pz[b] - this.pz[a];
      const l = Math.hypot(tx, tz) || 1;
      tx /= l; tz /= l;
      this.tx[i] = tx; this.tz[i] = tz;
      this.nx[i] = tz; this.nz[i] = -tx;          // left-pointing normal
      this.py[i] = baseElevation(this.px[i], this.pz[i]);
    }

    // Signed curvature (positive = left turn)
    for (let i = 0; i < N; i++) {
      const a = (i - 2 + N) % N, b = (i + 2) % N;
      const h1 = Math.atan2(this.tx[a], this.tz[a]);
      const h2 = Math.atan2(this.tx[b], this.tz[b]);
      this.curv[i] = wrapAngle(h2 - h1) / (4 * this.ds);
    }
    this.curv = Track.smooth(this.curv, 4, 2);

    // Racing line: move to the inside of corners (wide window so the move starts early)
    const kWide = Track.smooth(this.curv, 12, 3);
    for (let i = 0; i < N; i++) this.racing[i] = clamp(kWide[i] * 260, -4.2, 4.2);
    this.racing = Track.smooth(this.racing, 6, 2);

    // Target speeds: corner limit v = sqrt(mu * g * R), then a backwards pass for braking zones
    for (let i = 0; i < N; i++) {
      const k = Math.max(Math.abs(this.curv[i]), 1e-4);
      this.speed[i] = Math.min(82, Math.sqrt(1.0 * G / k) * 0.98);
    }
    const aBrake = 6.5;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = N - 1; i >= 0; i--) {
        const nxt = this.speed[(i + 1) % N];
        this.speed[i] = Math.min(this.speed[i], Math.sqrt(nxt * nxt + 2 * aBrake * this.ds));
      }
    }

    // Spatial hash of samples for fast global lookups
    this.cell = 40;
    this.grid = new Map();
    for (let i = 0; i < N; i++) {
      const key = this.key(Math.floor(this.px[i] / this.cell), Math.floor(this.pz[i] / this.cell));
      if (!this.grid.has(key)) this.grid.set(key, []);
      this.grid.get(key).push(i);
    }

    // Centroid (used to tell inside from outside)
    let cx = 0, cz = 0;
    for (let i = 0; i < N; i++) { cx += this.px[i]; cz += this.pz[i]; }
    this.cx = cx / N; this.cz = cz / N;
    this._tmp = {};
  }

  static smooth(arr, radius, passes) {
    const N = arr.length;
    let src = arr;
    for (let p = 0; p < passes; p++) {
      const out = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let k = -radius; k <= radius; k++) s += src[(i + k + N) % N];
        out[i] = s / (radius * 2 + 1);
      }
      src = out;
    }
    return src;
  }

  key(cx, cz) { return cx * 73856 + cz; }

  /** Closest sample index by grid search (no hint). Returns -1 if nothing within radius. */
  gridNearest(x, z, radius) {
    const r = Math.ceil(radius / this.cell);
    const gx = Math.floor(x / this.cell), gz = Math.floor(z / this.cell);
    let best = -1, bd = radius * radius;
    for (let ix = gx - r; ix <= gx + r; ix++) {
      for (let iz = gz - r; iz <= gz + r; iz++) {
        const list = this.grid.get(this.key(ix, iz));
        if (!list) continue;
        for (const i of list) {
          const dx = this.px[i] - x, dz = this.pz[i] - z;
          const d = dx * dx + dz * dz;
          if (d < bd) { bd = d; best = i; }
        }
      }
    }
    return best;
  }

  /** Distance from a point to the centre line (used for terrain and scenery). */
  distanceTo(x, z) {
    const i = this.gridNearest(x, z, 120);
    if (i < 0) return 1000;
    return Math.abs(this.project(x, z, i).lat);
  }

  /**
   * Nearest point on the centre line. Uses a local search around `hint` (the last
   * known index) which keeps lookups fast and stable for moving cars.
   */
  nearest(x, z, hint = -1, out = this._tmp) {
    const N = this.N;
    let best = -1;
    if (hint >= 0) {
      let bd = Infinity;
      for (let k = -20; k <= 20; k++) {
        const i = (hint + k + N) % N;
        const dx = this.px[i] - x, dz = this.pz[i] - z;
        const d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = i; }
      }
      if (bd > 40 * 40) best = -1;
    }
    if (best < 0) best = this.gridNearest(x, z, 200);
    if (best < 0) { // very far away: brute force
      let bd = Infinity;
      for (let i = 0; i < N; i++) {
        const dx = this.px[i] - x, dz = this.pz[i] - z;
        const d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = i; }
      }
    }
    return this.project(x, z, best, out);
  }

  /** Project a point onto the segment next to sample i. */
  project(x, z, i, out = {}) {
    const N = this.N;
    let a = i, b = (i + 1) % N;
    let ex = this.px[b] - this.px[a], ez = this.pz[b] - this.pz[a];
    let t = ((x - this.px[a]) * ex + (z - this.pz[a]) * ez) / (ex * ex + ez * ez);
    if (t < 0) {
      b = a; a = (i - 1 + N) % N;
      ex = this.px[b] - this.px[a]; ez = this.pz[b] - this.pz[a];
      t = ((x - this.px[a]) * ex + (z - this.pz[a]) * ez) / (ex * ex + ez * ez);
    }
    t = clamp(t, 0, 1);
    const cx = this.px[a] + ex * t, cz = this.pz[a] + ez * t;
    const nx = lerp(this.nx[a], this.nx[b], t), nz = lerp(this.nz[a], this.nz[b], t);
    out.i = t > 0.5 ? b : a;
    out.a = a; out.t = t;
    out.s = ((a + t) % N) * this.ds;
    out.lat = (x - cx) * nx + (z - cz) * nz;
    out.tx = lerp(this.tx[a], this.tx[b], t); out.tz = lerp(this.tz[a], this.tz[b], t);
    out.nx = nx; out.nz = nz;
    return out;
  }

  /** Ground height anywhere in the world (road surface near the track, hills further away). */
  groundHeight(x, z, dist) {
    const d = dist === undefined ? this.distanceTo(x, z) : dist;
    const base = baseElevation(x, z);
    const centre = Math.hypot(x - 170, z + 20);
    const m = smoothstep(this.railDist + 4, 80, d) * smoothstep(10, 70, cityDistance(x, z));
    return base + m * (hillNoise(x, z) + Math.max(0, centre - 650) * 0.12);
  }

  /** Sample info for a distance s along the track. */
  sampleAt(s) {
    const N = this.N;
    const i = ((Math.round(s / this.ds) % N) + N) % N;
    return { i, x: this.px[i], z: this.pz[i], y: this.py[i], tx: this.tx[i], tz: this.tz[i], nx: this.nx[i], nz: this.nz[i] };
  }

  /* ---------------- Mesh building ---------------- */

  /** A horizontal strip between two lateral offsets that follows the height field. */
  ribbon(offA, offB, yOff, vScale, material, cols = 1) {
    const N = this.N;
    const rows = N + 1;
    const vpr = cols + 1;
    const pos = new Float32Array(rows * vpr * 3);
    const uv = new Float32Array(rows * vpr * 2);
    for (let r = 0; r < rows; r++) {
      const i = r % N;
      for (let c = 0; c <= cols; c++) {
        const off = lerp(offA, offB, c / cols);
        const x = this.px[i] + this.nx[i] * off;
        const z = this.pz[i] + this.nz[i] * off;
        const k = r * vpr + c;
        pos[k * 3] = x; pos[k * 3 + 1] = baseElevation(x, z) + yOff; pos[k * 3 + 2] = z;
        uv[k * 2] = c / cols; uv[k * 2 + 1] = (r * this.ds) / vScale;
      }
    }
    const idx = [];
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols; c++) {
        const a = r * vpr + c, b = a + 1, d = a + vpr, e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    return m;
  }

  /** A vertical wall strip (guardrail beam). */
  wall(off, y0, y1, material) {
    const N = this.N;
    const pos = new Float32Array((N + 1) * 2 * 3);
    const uv = new Float32Array((N + 1) * 2 * 2);
    for (let r = 0; r <= N; r++) {
      const i = r % N;
      const x = this.px[i] + this.nx[i] * off, z = this.pz[i] + this.nz[i] * off;
      const y = baseElevation(x, z);
      pos.set([x, y + y0, z, x, y + y1, z], r * 6);
      uv.set([r * this.ds / 4, 0, r * this.ds / 4, 1], r * 4);
    }
    const idx = [];
    for (let r = 0; r < N; r++) { const a = r * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  build(scene, tex) {
    const group = new THREE.Group();
    const h = this.roadHalf, cw = this.curbW, sh = this.shoulder;

    const roadMat = new THREE.MeshStandardMaterial({ map: tex.road, roughness: 0.92, metalness: 0.0 });
    const curbMat = new THREE.MeshStandardMaterial({ map: tex.curb, roughness: 0.7 });
    const dirtMat = new THREE.MeshStandardMaterial({ map: tex.dirt, roughness: 1 });
    tex.dirt.repeat.set(1, 1);

    group.add(this.ribbon(-h, h, 0.06, 24, roadMat, 2));
    group.add(this.ribbon(h, h + cw, 0.075, 2, curbMat));
    group.add(this.ribbon(-h - cw, -h, 0.075, 2, curbMat));
    group.add(this.ribbon(h + cw, h + cw + sh, 0.04, 3, dirtMat));
    group.add(this.ribbon(-h - cw - sh, -h - cw, 0.04, 3, dirtMat));

    // Guardrails: two steel beams per side + instanced posts
    const railMat = new THREE.MeshStandardMaterial({ color: 0xc9cdd3, metalness: 0.85, roughness: 0.35, side: THREE.DoubleSide });
    for (const side of [1, -1]) {
      group.add(this.wall(side * this.railDist, 0.42, 0.6, railMat));
      group.add(this.wall(side * this.railDist, 0.66, 0.84, railMat));
    }
    const postGeo = new THREE.BoxGeometry(0.14, 0.9, 0.14);
    postGeo.translate(0, 0.45, 0);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.6, roughness: 0.5 });
    const step = 2;
    const count = Math.floor(this.N / step) * 2;
    const posts = new THREE.InstancedMesh(postGeo, postMat, count);
    const m4 = new THREE.Matrix4();
    let k = 0;
    for (let i = 0; i < this.N && k < count; i += step) {
      for (const side of [1, -1]) {
        const off = side * (this.railDist + 0.12);
        const x = this.px[i] + this.nx[i] * off, z = this.pz[i] + this.nz[i] * off;
        m4.makeTranslation(x, baseElevation(x, z), z);
        posts.setMatrixAt(k++, m4);
      }
    }
    posts.count = k;
    posts.castShadow = true;
    group.add(posts);

    // Start / finish line
    const s0 = this.sampleAt(0);
    const lineGeo = new THREE.PlaneGeometry(h * 2, 1.6);
    lineGeo.rotateX(-Math.PI / 2);
    const line = new THREE.Mesh(lineGeo, new THREE.MeshStandardMaterial({ map: tex.checker, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
    tex.checker.repeat.set(3, 1);
    line.position.set(s0.x, s0.y + 0.09, s0.z);
    line.rotation.y = Math.atan2(s0.tx, s0.tz);
    line.receiveShadow = true;
    group.add(line);

    scene.add(group);
    this.group = group;
    this.buildGantry(scene, tex);
  }

  /** Start/finish gantry with race start lights. */
  buildGantry(scene, tex) {
    const s0 = this.sampleAt(0);
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x2b2f36, metalness: 0.7, roughness: 0.4 });
    const pillarGeo = new THREE.BoxGeometry(0.6, 8, 0.6);
    for (const side of [1, -1]) {
      const p = new THREE.Mesh(pillarGeo, metal);
      p.position.set(side * 8.5, 4, 0);
      p.castShadow = true;
      g.add(p);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(17.6, 1.6, 0.8), metal);
    beam.position.set(0, 7.6, 0);
    beam.castShadow = true;
    g.add(beam);
    const bannerTex = tex.banner('APEX CIRCUIT', '#0b0d12', '#ffffff');
    const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: bannerTex, emissiveIntensity: 0.15 });
    for (const dir of [1, -1]) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.4), bannerMat);
      b.position.set(0, 7.6, dir * 0.41);
      if (dir < 0) b.rotation.y = Math.PI;
      g.add(b);
    }
    // Five start lamps, facing the grid (which is behind the line)
    this.startLamps = [];
    const lampGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.2, 16);
    lampGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff0000, emissiveIntensity: 0 });
      const lamp = new THREE.Mesh(lampGeo, mat);
      lamp.position.set((i - 2) * 0.9, 6.45, -0.45);
      g.add(lamp);
      this.startLamps.push(mat);
    }
    g.position.set(s0.x, s0.y, s0.z);
    g.rotation.y = Math.atan2(s0.tx, s0.tz);
    scene.add(g);
  }

  /** count: number of red lamps lit (0-5); green: all green. */
  setStartLights(count, green) {
    this.startLamps.forEach((m, i) => {
      if (green) { m.emissive.setHex(0x00ff55); m.emissiveIntensity = 3; }
      else { m.emissive.setHex(0xff1100); m.emissiveIntensity = i < count ? 3 : 0; }
    });
  }
}

/* =========================================================
   Environment — sky, lights, terrain, scenery, day/night
   ========================================================= */
class Environment {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.night = false;
    this.sunDir = new THREE.Vector3(0.55, 0.62, 0.42).normalize();
    this.moonDir = new THREE.Vector3(-0.4, 0.75, 0.35).normalize();
    this.emissiveMats = [];   // materials that glow at night
  }

  buildLights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0xcfe4ff, 0x4b5a3a, 0.55);
    s.add(this.hemi);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.12);
    s.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const c = this.sun.shadow.camera;
    c.left = -70; c.right = 70; c.top = 70; c.bottom = -70; c.near = 10; c.far = 600;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    s.add(this.sun);
    s.add(this.sun.target);
  }

  buildSky(tex) {
    this.skyUniforms = {
      topColor: { value: new THREE.Color('#2f6fd6') },
      bottomColor: { value: new THREE.Color('#cfe3f5') },
      sunDir: { value: this.sunDir.clone() },
      sunColor: { value: new THREE.Color('#fff4dc') },
      sunSize: { value: 900.0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 topColor; uniform vec3 bottomColor; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sunSize;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = max(d.y, 0.0);
          vec3 col = mix(bottomColor, topColor, pow(h, 0.55));
          float s = max(dot(d, sunDir), 0.0);
          col += sunColor * (smoothstep(1.0 - 1.0 / sunSize, 1.0 - 0.5 / sunSize, s) * 3.0 + pow(s, 14.0) * 0.28 + pow(s, 3.0) * 0.08);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.skyGroup = new THREE.Group();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), mat);
    sky.renderOrder = -1;
    this.skyGroup.add(sky);

    // Stars (night only)
    const starPos = [];
    const rng = mulberry32(55);
    for (let i = 0; i < 1600; i++) {
      const u = rng() * Math.PI * 2, v = rng() * 0.95 + 0.05;
      const r = 3600;
      starPos.push(Math.cos(u) * Math.sqrt(1 - v * v) * r, v * r, Math.sin(u) * Math.sqrt(1 - v * v) * r);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
    this.stars.visible = false;
    this.skyGroup.add(this.stars);

    // Clouds (day only)
    this.clouds = new THREE.Group();
    for (let i = 0; i < 18; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.cloud, fog: false, transparent: true, opacity: 0.85, depthWrite: false }));
      const a = rng() * Math.PI * 2, r = 1800 + rng() * 1200;
      sp.position.set(Math.cos(a) * r, 380 + rng() * 520, Math.sin(a) * r);
      const sc = 500 + rng() * 700;
      sp.scale.set(sc, sc * 0.45, 1);
      this.clouds.add(sp);
    }
    this.skyGroup.add(this.clouds);
    this.scene.add(this.skyGroup);

    this.pmrem = new THREE.PMREMGenerator(this.game.renderer);
  }

  /**
   * Bake an image-based-lighting map for reflections on paint and glass.
   * A small equirectangular panorama (sky, sun glow, horizon, ground) is painted on a
   * canvas and pre-filtered with PMREM.
   */
  bakeEnvironment() {
    const u = this.skyUniforms;
    const w = 512, h = 256;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const top = '#' + u.topColor.value.getHexString(), bottom = '#' + u.bottomColor.value.getHexString();
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, top);
    grd.addColorStop(0.47, bottom);
    grd.addColorStop(0.53, this.night ? '#0a0d12' : '#6d7a62');
    grd.addColorStop(1, this.night ? '#050608' : '#3c4733');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
    // sun / moon glow at its direction
    const d = u.sunDir.value;
    const sx = (Math.atan2(d.z, d.x) / (2 * Math.PI) + 0.5) * w;
    const sy = (0.5 - Math.asin(d.y) / Math.PI) * h;
    const r = this.night ? 18 : 40;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3);
    g.addColorStop(0, this.night ? 'rgba(220,230,255,0.9)' : 'rgba(255,250,235,1)');
    g.addColorStop(0.25, this.night ? 'rgba(200,215,255,0.25)' : 'rgba(255,240,210,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - r * 3, sy - r * 3, r * 6, r * 6);
    // a hint of a horizon tree line for nicer reflections
    ctx.fillStyle = this.night ? 'rgba(0,0,0,0.6)' : 'rgba(40,60,35,0.55)';
    for (let x = 0; x < w; x += 6) ctx.fillRect(x, h * 0.5 - 4 - Math.abs(Math.sin(x * 0.07)) * 6, 6, 10);

    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromEquirectangular(tex);
    tex.dispose();
    this.scene.environment = this.probeEnvironment(this.envRT.texture) ? this.envRT.texture : null;
  }

  /** Safety check: some GPUs/drivers return a black PMREM map. Render a test sphere and look. */
  probeEnvironment(envTex) {
    if (this.envOK !== undefined) return this.envOK;
    const r = this.game.renderer;
    const rt = new THREE.WebGLRenderTarget(8, 8);
    const sc = new THREE.Scene();
    sc.environment = envTex;
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 }));
    sc.add(m);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 10);
    cam.position.set(0, 0, 4);
    r.setRenderTarget(rt);
    r.render(sc, cam);
    const px = new Uint8Array(4);
    r.readRenderTargetPixels(rt, 4, 4, 1, 1, px);
    r.setRenderTarget(null);
    rt.dispose(); m.geometry.dispose(); m.material.dispose();
    this.envOK = px[0] + px[1] + px[2] > 6;
    return this.envOK;
  }

  buildTerrain(track, tex) {
    const size = 2800, seg = 220;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    geo.translate(170, 0, -20);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const d = track.distanceTo(x, z);
      const y = track.groundHeight(x, z, d) - (d < track.railDist + 3 ? 0.02 : 0);
      pos.setY(i, y);
      // tint: lusher near the track, drier on the high hills
      const hgt = y - baseElevation(x, z);
      const t = clamp(hgt / 40, 0, 1);
      colors[i * 3] = lerp(0.95, 1.15, t);
      colors[i * 3 + 1] = lerp(1.0, 0.95, t);
      colors[i * 3 + 2] = lerp(0.9, 0.8, t);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    tex.grass.repeat.set(size / 14, size / 14);
    const mat = new THREE.MeshStandardMaterial({ map: tex.grass, vertexColors: true, roughness: 1, metalness: 0 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.terrain = mesh;

    // Distant mountain ring (fades into the fog)
    const rng = mulberry32(77);
    const cones = [];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + rng() * 0.1;
      const r = 1500 + rng() * 350;
      const hgt = 160 + rng() * 260;
      const cg = new THREE.ConeGeometry(260 + rng() * 220, hgt, 7, 1);
      cg.rotateY(rng() * Math.PI);
      cg.translate(170 + Math.cos(a) * r, hgt / 2 + 20, -20 + Math.sin(a) * r);
      cones.push(cg);
    }
    const mGeo = mergeGeometries(cones);
    mGeo.computeVertexNormals();
    this.scene.add(new THREE.Mesh(mGeo, new THREE.MeshStandardMaterial({ color: 0x5f6f5a, roughness: 1, flatShading: true })));
  }

  buildScenery(track, tex) {
    const scene = this.scene;
    const rng = mulberry32(2024);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const color = new THREE.Color();

    /* ---- Trees (instanced) ---- */
    const pineTrunk = new THREE.CylinderGeometry(0.22, 0.34, 2.4, 6); pineTrunk.translate(0, 1.2, 0);
    const pineTop = new THREE.ConeGeometry(2.3, 7.5, 8); pineTop.translate(0, 5.6, 0);
    const roundTrunk = new THREE.CylinderGeometry(0.25, 0.4, 3, 6); roundTrunk.translate(0, 1.5, 0);
    const roundTop = new THREE.IcosahedronGeometry(2.9, 1); roundTop.scale(1, 1.1, 1); roundTop.translate(0, 5.2, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
    const PINES = 650, ROUNDS = 450;
    const pT = new THREE.InstancedMesh(pineTrunk, trunkMat, PINES);
    const pL = new THREE.InstancedMesh(pineTop, leafMat, PINES);
    const rT = new THREE.InstancedMesh(roundTrunk, trunkMat, ROUNDS);
    const rL = new THREE.InstancedMesh(roundTop, leafMat, ROUNDS);
    const place = (trunk, leaves, count, palette) => {
      let k = 0, guard = 0;
      while (k < count && guard++ < count * 30) {
        const x = 170 + (rng() - 0.5) * 1700, z = -20 + (rng() - 0.5) * 1700;
        const d = track.distanceTo(x, z);
        if (d < 24 || cityDistance(x, z) < 25) continue;
        // denser clusters: skip some points in open areas
        if (Math.sin(x * 0.02) * Math.cos(z * 0.025) < -0.35 && rng() < 0.7) continue;
        const y = track.groundHeight(x, z, d);
        const s = 0.75 + rng() * 0.7;
        q.setFromAxisAngle(up, rng() * Math.PI * 2);
        m4.compose(v.set(x, y - 0.2, z), q, sc.set(s, s * (0.85 + rng() * 0.35), s));
        trunk.setMatrixAt(k, m4);
        leaves.setMatrixAt(k, m4);
        color.set(palette[Math.floor(rng() * palette.length)]).multiplyScalar(0.85 + rng() * 0.3);
        leaves.setColorAt(k, color);
        k++;
      }
      trunk.count = leaves.count = k;
      if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    };
    place(pT, pL, PINES, ['#2e5a2a', '#24502a', '#35652f']);
    place(rT, rL, ROUNDS, ['#4f7d2c', '#5f8f33', '#6d8f2a', '#3f6e2a']);
    [pT, pL, rT, rL].forEach((m) => { m.castShadow = true; m.receiveShadow = true; scene.add(m); });

    /* ---- City buildings (merged, UVs scaled so windows keep their size) ---- */
    const bGeos = [];
    for (let x = CITY.x0 + 20; x < CITY.x1; x += 48) {
      for (let z = CITY.z0 + 20; z < CITY.z1; z += 48) {
        if (rng() < 0.12) continue;
        const w = 18 + rng() * 22, d = 18 + rng() * 22;
        const hgt = 14 + Math.pow(rng(), 2) * 90;
        const bx = x + (rng() - 0.5) * 8, bz = z + (rng() - 0.5) * 8;
        if (track.distanceTo(bx, bz) < 45) continue;
        // sit the building on its lowest corner so it never floats on a slope
        let y = Infinity;
        for (const [ox, oz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]]) y = Math.min(y, track.groundHeight(bx + ox, bz + oz));
        bGeos.push(Environment.building(w, hgt + 2, d, bx, y - 2, bz, 0.75 + rng() * 0.35));
      }
    }
    const buildingMat = new THREE.MeshStandardMaterial({
      map: tex.facade, emissiveMap: tex.facadeLit, emissive: 0xffffff, emissiveIntensity: 0,
      vertexColors: true, roughness: 0.75, metalness: 0.1,
    });
    this.emissiveMats.push({ mat: buildingMat, day: 0, night: 1.3 });
    const bMesh = new THREE.Mesh(mergeGeometries(bGeos), buildingMat);
    bMesh.castShadow = true; bMesh.receiveShadow = true;
    scene.add(bMesh);

    /* ---- Grandstand, advertising boards and street lamps ---- */
    this.buildGrandstand(track, tex);
    this.buildLamps(track);
  }

  /** One building as a box with per-face UV scaling and a colour tint. */
  static building(w, h, d, x, y, z, tint, rotY = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    for (let i = 0; i < 24; i++) {
      const face = Math.floor(i / 4);
      if (face === 2 || face === 3) { uv.setXY(i, 0.5, 0.995); continue; }    // roof / floor
      const across = face < 2 ? d : w;
      uv.setXY(i, uv.getX(i) * across / 10, uv.getY(i) * h / 10);
    }
    const col = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) { col[i * 3] = tint; col[i * 3 + 1] = tint; col[i * 3 + 2] = tint * 1.04; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.rotateY(rotY);
    g.translate(x, y + h / 2, z);
    return g;
  }

  buildGrandstand(track, tex) {
    const s0 = track.sampleAt(0);
    // outside = the side facing away from the centroid
    const side = (s0.x - track.cx) * s0.nx + (s0.z - track.cz) * s0.nz > 0 ? 1 : -1;
    this.outsideAtStart = side;
    const heading = Math.atan2(s0.tx, s0.tz);
    const g = new THREE.Group();
    const concrete = new THREE.MeshStandardMaterial({ color: 0x8e939b, roughness: 0.9 });
    const crowdMat = new THREE.MeshStandardMaterial({ map: tex.crowd, roughness: 1 });
    tex.crowd.repeat.set(6, 3);
    const len = 110;
    // seating slope (crowd) + structure
    const slope = new THREE.Mesh(new THREE.PlaneGeometry(len, 16), crowdMat);
    slope.rotation.x = -Math.PI / 2 - 0.55;
    slope.position.set(0, 5.2, 7.3);
    g.add(slope);
    const back = new THREE.Mesh(new THREE.BoxGeometry(len, 11, 1), concrete);
    back.position.set(0, 5.5, 14.5);
    g.add(back);
    const base = new THREE.Mesh(new THREE.BoxGeometry(len, 1.2, 3), concrete);
    base.position.set(0, 0.6, 0);
    g.add(base);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 4, 0.5, 18), new THREE.MeshStandardMaterial({ color: 0xe8ecef, metalness: 0.4, roughness: 0.5 }));
    roof.position.set(0, 13.2, 6);
    roof.rotation.x = -0.06;
    g.add(roof);
    for (let i = -5; i <= 5; i++) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.5, 13, 0.5), concrete);
      col.position.set(i * 10.5, 6.5, 14);
      g.add(col);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // Position: outside the guardrail, facing the track. Local +z points away from the road.
    const off = side * (track.railDist + 6);
    g.position.set(s0.x + s0.nx * off, s0.y - 0.3, s0.z + s0.nz * off);
    g.rotation.y = heading + side * Math.PI / 2;
    this.scene.add(g);

    // Advertising boards along the main straight (fictional brands)
    const ads = [['TURBO OIL', '#c4141b', '#fff'], ['NOVA TYRES', '#111', '#ffd400'], ['APEX', '#0a3fd1', '#fff'], ['FUELMAX', '#f2f2f2', '#d00'], ['KOMET', '#0e7a3e', '#fff']];
    const boardGeo = new THREE.PlaneGeometry(10, 1.4);
    for (let k = 0; k < 12; k++) {
      const s = track.sampleAt(-120 + k * 22 + track.length);
      const a = ads[k % ads.length];
      const t = this.game.tex.banner(a[0], a[1], a[2]);
      const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.05 });
      this.emissiveMats.push({ mat, day: 0.05, night: 0.6 });
      for (const sd of [1, -1]) {
        if (sd === side && Math.abs(k - 5.5) < 3) continue; // grandstand already there
        const o = sd * (track.railDist + 1.2);
        const b = new THREE.Mesh(boardGeo, mat);
        const x = s.x + s.nx * o, z = s.z + s.nz * o;
        b.position.set(x, baseElevation(x, z) + 1.3, z);
        b.rotation.y = Math.atan2(s.tx, s.tz) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2);
        this.scene.add(b);
      }
    }
  }

  buildLamps(track) {
    const pole = new THREE.CylinderGeometry(0.12, 0.2, 9, 8); pole.translate(0, 4.5, 0);
    const arm = new THREE.BoxGeometry(2.4, 0.14, 0.14); arm.translate(1.2, 8.9, 0);
    const poleGeo = mergeGeometries([pole, arm]);
    const headGeo = new THREE.BoxGeometry(0.9, 0.18, 0.4); headGeo.translate(2.2, 8.78, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a4f57, metalness: 0.6, roughness: 0.5 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0xfff2cc, emissiveIntensity: 0 });
    this.emissiveMats.push({ mat: headMat, day: 0, night: 4 });
    const n = Math.floor(track.N / 18);
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, n);
    const heads = new THREE.InstancedMesh(headGeo, headMat, n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    for (let k = 0; k < n; k++) {
      const i = k * 18;
      const side = k % 2 ? 1 : -1;
      const off = side * (track.railDist + 1.6);
      const x = track.px[i] + track.nx[i] * off, z = track.pz[i] + track.nz[i] * off;
      // local +x (the arm) must point back towards the road: direction = -side * normal
      const dx = -side * track.nx[i], dz = -side * track.nz[i];
      q.setFromAxisAngle(up, Math.atan2(-dz, dx));
      m4.compose(v.set(x, baseElevation(x, z), z), q, one);
      poles.setMatrixAt(k, m4);
      heads.setMatrixAt(k, m4);
    }
    poles.castShadow = true;
    this.scene.add(poles, heads);
  }

  /** Switch between day and night. */
  setTime(night) {
    this.night = night;
    const u = this.skyUniforms;
    const r = this.game.renderer;
    if (night) {
      u.topColor.value.set('#03060f'); u.bottomColor.value.set('#141c2e');
      u.sunDir.value.copy(this.moonDir); u.sunColor.value.set('#c9d8ff'); u.sunSize.value = 2600;
      this.sun.color.set(0x9fb4ff); this.sun.intensity = 0.25;
      this.hemi.intensity = 0.12; this.hemi.color.set(0x5d6c9a); this.hemi.groundColor.set(0x101418);
      this.ambient.intensity = 0.06;
      this.scene.fog = new THREE.Fog(0x0b1120, 60, 1100);
      r.toneMappingExposure = 1.15;
    } else {
      u.topColor.value.set('#2f6fd6'); u.bottomColor.value.set('#cfe3f5');
      u.sunDir.value.copy(this.sunDir); u.sunColor.value.set('#fff4dc'); u.sunSize.value = 900;
      this.sun.color.set(0xfff0dc); this.sun.intensity = 2.6;
      this.hemi.intensity = 0.55; this.hemi.color.set(0xcfe4ff); this.hemi.groundColor.set(0x4b5a3a);
      this.ambient.intensity = 0.12;
      this.scene.fog = new THREE.Fog(0xc4d8ea, 300, 2600);
      r.toneMappingExposure = 0.95;
    }
    this.stars.visible = night;
    this.clouds.visible = !night;
    this.emissiveMats.forEach((e) => { e.mat.emissiveIntensity = night ? e.night : e.day; });
    this.bakeEnvironment();
  }

  /** Keep the sky around the camera and the shadow frustum around the player. */
  update(camera, focus) {
    this.skyGroup.position.copy(camera.position);
    const dir = this.night ? this.moonDir : this.sunDir;
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(dir, 250);
  }
}

/* =========================================================
   Physics — single-track ("bicycle") vehicle model
   ========================================================= */
class Physics {
  constructor(cfg) {
    this.cfg = cfg;
    this.reset(0, 0, 0);
  }

  reset(x, z, heading) {
    Object.assign(this, {
      x, z, heading,
      vx: 0, vz: 0, yawRate: 0, steer: 0,
      gear: 1, rpm: this.cfg.idle, shiftTimer: 0, shifted: null, reverse: false, reverseTimer: 0,
      accLong: 0, accLat: 0, vF: 0, vL: 0, pitch: 0, roll: 0,
      surfaceMu: 1, surfaceRR: 0,
      slipR: 0, spinR: 0, lockF: 0, wheelAngle: 0, throttleOut: 0, brakeOut: 0, handbrake: false,
    });
  }

  get speed() { return Math.hypot(this.vx, this.vz); }

  /** Engine torque curve: linear interpolation in the preset's table. */
  torqueAt(rpm) {
    const t = this.cfg.torque;
    if (rpm <= t[0][0]) return t[0][1];
    for (let i = 1; i < t.length; i++) {
      if (rpm <= t[i][0]) {
        const k = (rpm - t[i - 1][0]) / (t[i][0] - t[i - 1][0]);
        return lerp(t[i - 1][1], t[i][1], k);
      }
    }
    return t[t.length - 1][1];
  }

  /** Tyre lateral force curve (a simplified Pacejka "magic formula"), normalised to ±1. */
  static tire(alpha) { return Math.sin(1.6 * Math.atan(11 * alpha)); }

  /**
   * One physics step.
   * inp: { throttle 0..1, brake 0..1, steer -1..1 (+ = left), handbrake bool }
   * opts.locked: car held on the grid; opts.freeRev: engine may rev while locked
   */
  step(dt, inp, opts) {
    const c = this.cfg, m = c.mass;
    const sh = Math.sin(this.heading), ch = Math.cos(this.heading);
    const fx = sh, fz = ch;         // forward unit vector
    const lx = ch, lz = -sh;        // left unit vector
    const vF = this.vx * fx + this.vz * fz;
    const vL = this.vx * lx + this.vz * lz;
    const speed = Math.hypot(vF, vL);

    /* ---- Steering: smaller lock at speed, smoothed ---- */
    const maxSteer = c.maxSteer / (1 + speed * 0.045);
    const target = inp.steer * maxSteer;
    this.steer += clamp(target - this.steer, -3 * dt, 3 * dt);

    /* ---- Pedals and reverse ---- */
    let throttle = inp.throttle, brake = inp.brake;
    if (!opts.locked) {
      if (!this.reverse && vF < 0.8 && brake > 0.1 && throttle < 0.1) {
        this.reverseTimer += dt;
        if (this.reverseTimer > 0.35) { this.reverse = true; this.reverseTimer = 0; }
      } else if (this.reverse && vF > -0.8 && throttle > 0.1 && brake < 0.1) {
        this.reverse = false; this.gear = 1;
      } else {
        this.reverseTimer = 0;
      }
    }
    if (this.reverse) { const t = throttle; throttle = brake; brake = t; }
    this.throttleOut = throttle;
    this.brakeOut = brake;
    this.handbrake = !!inp.handbrake;

    /* ---- Engine & automatic gearbox ---- */
    const ratio = (this.reverse ? c.reverseRatio : c.gears[this.gear - 1]) * c.final;
    const wheelRpm = Math.abs(vF) / c.wheelR * 60 / (2 * Math.PI);
    let rpmTarget = wheelRpm * ratio;
    if (this.gear === 1 || this.reverse) rpmTarget = Math.max(rpmTarget, c.idle + throttle * 2900); // clutch slip at launch
    if (this.spinR > 0.05) rpmTarget += this.spinR * 1500;                                        // wheelspin flares revs
    if (opts.locked) rpmTarget = opts.freeRev ? c.idle + throttle * (c.redline - c.idle) * 0.97 : c.idle;
    rpmTarget = clamp(rpmTarget, c.idle, c.redline + 150);
    this.rpm = damp(this.rpm, rpmTarget, opts.locked ? (throttle > 0 ? 5 : 3) : 16, dt);

    this.shifted = null;
    if (this.shiftTimer > 0) this.shiftTimer -= dt;
    else if (!this.reverse && !opts.locked) {
      if (this.gear < c.gears.length && this.rpm > c.redline - 300 && throttle > 0.1 && this.spinR < 0.3) {
        this.gear++; this.shiftTimer = 0.22; this.shifted = 'up';
      } else if (this.gear > 1) {
        const lowerRpm = wheelRpm * c.gears[this.gear - 2] * c.final;
        const threshold = c.redline * (brake > 0.3 ? 0.62 : 0.45);
        if (this.rpm < threshold && lowerRpm < c.redline - 900) { this.gear--; this.shiftTimer = 0.16; this.shifted = 'down'; }
      }
    }

    let engineTorque = 0;
    if (!opts.locked) {
      const cut = this.shiftTimer > 0.04 || this.rpm >= c.redline;   // shift / rev limiter
      engineTorque = cut ? 0 : this.torqueAt(this.rpm) * throttle;
      if (throttle < 0.05) engineTorque -= c.engineBrake * (this.rpm / c.redline) * Math.min(1, Math.abs(vF) / 3);
    }
    let drive = engineTorque * ratio * c.eff / c.wheelR;
    if (this.reverse) drive = -drive;

    /* ---- Weight transfer: braking loads the front, accelerating loads the rear ---- */
    const L = c.b + c.c, W = m * G;
    const Wf = Math.max(0.15 * W, W * c.c / L - (c.cgH / L) * m * this.accLong);
    const Wr = Math.max(0.15 * W, W * c.b / L + (c.cgH / L) * m * this.accLong);
    const mu = c.grip * this.surfaceMu;
    // Tyre load sensitivity: grip grows a little less than linearly with load,
    // which tames the effect of weight transfer like on a real car
    const WfS = W * c.c / L, WrS = W * c.b / L;
    const capF = mu * c.frontGrip * Wf * (1 - 0.12 * (Wf / WfS - 1));
    const capR = mu * c.rearGrip * Wr * (1 - 0.12 * (Wr / WrS - 1));

    /* ---- Traction control: trims engine torque so the driven wheels keep enough grip
       for the cornering force they are already making (friction-circle aware) ---- */
    const engineBraking = drive * vF < 0;
    if (c.tcs && !inp.handbrake && drive !== 0) {
      const room = (cap, fy) => Math.max(cap * 0.3, Math.sqrt(Math.max(0, (cap * c.tcs) ** 2 - fy * fy)));
      let maxDrive = room(capR, this.lastFyR || 0) / Math.max(0.01, 1 - c.driveFront);
      if (c.driveFront > 0) maxDrive = Math.min(maxDrive, room(capF, this.lastFyF || 0) / c.driveFront);
      if (engineBraking) maxDrive = Math.min(maxDrive, capR * 0.3);
      if (Math.abs(drive) > maxDrive) drive = Math.sign(drive) * maxDrive;
    }

    /* ---- Tyre slip angles ---- */
    const vfa = Math.max(Math.abs(vF), 1.0);
    const dir = vF >= 0 ? 1 : -1;
    const aF = Math.atan2(vL + this.yawRate * c.b, vfa) - this.steer * dir;
    const aR = Math.atan2(vL - this.yawRate * c.c, vfa);

    /* ---- Longitudinal forces per axle (drive + brakes), limited by the friction circle ---- */
    let FxF = drive * c.driveFront, FxR = drive * (1 - c.driveFront);
    const sgn = Math.abs(vF) > 0.3 ? Math.sign(vF) : 0;
    // Service brakes with ABS: each axle is held just below lock-up so the car can still steer
    const bTot = brake * c.brake;
    FxF -= Math.min(bTot * 0.7, capF * 0.85) * sgn;
    FxR -= Math.min(bTot * 0.3, capR * 0.55) * sgn;
    if (inp.handbrake) FxR -= c.brake * 0.55 * sgn;   // the handbrake has no ABS: rears lock

    let spinR = 0, lockF = 0;
    if (Math.abs(FxR) > capR) { spinR = (Math.abs(FxR) - capR) / capR; FxR = Math.sign(FxR) * capR * 0.92; }
    if (Math.abs(FxF) > capF) { lockF = (Math.abs(FxF) - capF) / capF; FxF = Math.sign(FxF) * capF * 0.92; }
    let latCapR = Math.sqrt(Math.max(0, capR * capR - FxR * FxR));
    let latCapF = Math.sqrt(Math.max(0, capF * capF - FxF * FxF));
    if (inp.handbrake && Math.abs(vF) > 1) latCapR *= 0.38;            // locked rears let go
    if (spinR > 0) latCapR *= Math.max(0.45, 1 - spinR * 0.5);         // power oversteer
    if (lockF > 0) latCapF *= Math.max(0.3, 1 - lockF * 0.8);          // locked fronts = understeer

    /* ---- Lateral tyre forces ---- */
    const lowK = smoothstep(0.3, 3, speed);
    const FyF = -Physics.tire(aF) * latCapF * lowK;
    const FyR = -Physics.tire(aR) * latCapR * lowK;
    this.lastFyF = FyF; this.lastFyR = FyR;

    /* ---- Sum forces & yaw torque in the car frame ---- */
    const cs = Math.cos(this.steer), sn = Math.sin(this.steer);
    let Flong = FxF * cs - FyF * sn + FxR;
    let Flat = FxF * sn + FyF * cs + FyR;
    const torque = (FxF * sn + FyF * cs) * c.b - FyR * c.c;
    Flong -= m * G * Math.sin(this.pitch);  // hills
    Flat -= m * G * Math.sin(this.roll);

    let Fx = fx * Flong + lx * Flat;
    let Fz = fz * Flong + lz * Flat;
    // Aerodynamic drag + rolling resistance oppose the velocity
    const rr = c.rr + this.surfaceRR;
    Fx -= c.drag * this.vx * speed + rr * this.vx;
    Fz -= c.drag * this.vz * speed + rr * this.vz;

    /* ---- Integrate ---- */
    this.vx += (Fx / m) * dt;
    this.vz += (Fz / m) * dt;
    this.yawRate += (torque / c.inertia) * dt;
    this.yawRate *= 1 - 0.4 * dt;

    // At very low speed blend to simple kinematic steering (tyre models are unstable there)
    const vF2 = this.vx * fx + this.vz * fz;
    const kin = 1 - smoothstep(1.5, 5, speed);
    if (kin > 0) {
      this.yawRate = lerp(this.yawRate, vF2 * Math.tan(this.steer) / L, kin);
      const vL2 = this.vx * lx + this.vz * lz;
      const kill = vL2 * kin * Math.min(1, dt * 8);
      this.vx -= lx * kill; this.vz -= lz * kill;
    }
    // Holding the brake at a standstill keeps the car still
    if ((brake > 0.1 || opts.locked) && Math.abs(vF2) < 0.8 && Math.abs(drive) < 1) {
      const k = Math.max(0, 1 - dt * 10);
      this.vx *= k; this.vz *= k;
      if (opts.locked) this.yawRate *= k;
    }

    this.heading += this.yawRate * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    /* ---- Telemetry for visuals, sound and AI ---- */
    this.accLong = damp(this.accLong, (Fx * fx + Fz * fz) / m, 8, dt);
    this.accLat = damp(this.accLat, (Fx * lx + Fz * lz) / m, 8, dt);
    this.vF = this.vx * fx + this.vz * fz;
    this.vL = this.vx * lx + this.vz * lz;
    this.slipR = Math.abs(this.vL - this.yawRate * c.c);  // rear sideways sliding speed (m/s)
    this.spinR = spinR;
    this.lockF = lockF;
    const wheelOmega = (this.vF / c.wheelR) * (1 + spinR * 2);
    this.wheelAngle += (inp.handbrake && Math.abs(this.vF) > 1 ? 0 : wheelOmega) * dt;
  }
}

/* =========================================================
   CarModel — car bodies built from extruded side profiles
   ========================================================= */
const CarModel = {
  geoCache: {},

  bodyGeometries(p) {
    const b = p.body;
    if (this.geoCache[p.id]) return this.geoCache[p.id];
    const L = b.L, W = b.W;

    // Side profile (x = length from the rear, y = height)
    const s = new THREE.Shape();
    s.moveTo(0.12, 0.3);
    s.quadraticCurveTo(0, 0.3, 0, 0.44);
    s.lineTo(0, b.deckH - 0.16);
    s.quadraticCurveTo(0, b.deckH, 0.2, b.deckH);
    s.lineTo(b.cab[0], b.belt);
    s.lineTo(b.cab[3], b.belt);
    s.quadraticCurveTo(b.cab[3] + (L - b.cab[3]) * 0.5, b.belt - (b.belt - b.hoodFront) * 0.25, L - 0.3, b.hoodFront);
    s.quadraticCurveTo(L, b.hoodFront, L, b.hoodFront - 0.3);
    s.lineTo(L, 0.42);
    s.quadraticCurveTo(L, 0.3, L - 0.15, 0.3);
    const ar = 0.47;
    s.lineTo(b.xf + ar, 0.3);
    s.absarc(b.xf, 0.3, ar, 0, Math.PI, false);
    s.lineTo(b.xr + ar, 0.3);
    s.absarc(b.xr, 0.3, ar, 0, Math.PI, false);
    s.lineTo(0.12, 0.3);

    const bevel = { bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.07, bevelSegments: 4, curveSegments: 18, steps: 1 };
    const body = new THREE.ExtrudeGeometry(s, { depth: W - 0.18, ...bevel });
    body.translate(-L / 2, 0, -(W - 0.18) / 2);
    body.rotateY(-Math.PI / 2);

    // Glass greenhouse
    const gsh = new THREE.Shape();
    gsh.moveTo(b.cab[0], b.belt - 0.03);
    gsh.lineTo(b.cab[1], b.roofH);
    gsh.lineTo(b.cab[2], b.roofH);
    gsh.lineTo(b.cab[3], b.belt - 0.03);
    gsh.lineTo(b.cab[0], b.belt - 0.03);
    const gw = W - 0.42;
    const glass = new THREE.ExtrudeGeometry(gsh, { depth: gw, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 4 });
    glass.translate(-L / 2, 0, -gw / 2);
    glass.rotateY(-Math.PI / 2);

    this.geoCache[p.id] = { body, glass };
    return this.geoCache[p.id];
  },

  sharedGeos: null,
  shared() {
    if (this.sharedGeos) return this.sharedGeos;
    const tire = new THREE.CylinderGeometry(1, 1, 1, 30, 1); tire.rotateZ(Math.PI / 2);
    const rim = new THREE.CylinderGeometry(0.66, 0.66, 1.02, 24); rim.rotateZ(Math.PI / 2);
    const spokes = [];
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.BoxGeometry(0.12, 1.25, 0.16);
      sp.rotateX((i / 5) * Math.PI * 2);
      sp.translate(0.5, 0, 0);
      spokes.push(sp);
    }
    const hub = new THREE.CylinderGeometry(0.16, 0.16, 0.2, 12); hub.rotateZ(Math.PI / 2); hub.translate(0.52, 0, 0);
    spokes.push(hub);
    this.sharedGeos = {
      tire, rim, spokes: mergeGeometries(spokes),
      box: new THREE.BoxGeometry(1, 1, 1),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
      plane: (() => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return g; })(),
      mats: {
        tire: new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9 }),
        rim: new THREE.MeshStandardMaterial({ color: 0x2a2c31, metalness: 0.8, roughness: 0.35 }),
        spokes: new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 1.0, roughness: 0.22 }),
        glass: new THREE.MeshPhysicalMaterial({ color: 0x0b1018, metalness: 0.2, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.88 }),
        trim: new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.6, metalness: 0.2 }),
        chrome: new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: 0.15 }),
        caliper: new THREE.MeshStandardMaterial({ color: 0xd11a1a, roughness: 0.4, metalness: 0.3 }),
      },
    };
    return this.sharedGeos;
  },

  /** Build a car group. Returns references to the parts that animate. */
  build(preset, colorHex, opts = {}) {
    const S = this.shared();
    const geos = this.bodyGeometries(preset);
    const b = preset.body;
    const group = new THREE.Group();
    const body = new THREE.Group();     // everything sprung (rolls & pitches)
    group.add(body);
    const cgX = b.xf - preset.b;        // CG distance from the rear of the body
    body.position.z = b.L / 2 - cgX;    // so the group origin sits at the centre of gravity

    const paint = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(colorHex), metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 });
    const add = (geo, mat, pos, scale, parent = body, cast = true) => {
      const mesh = new THREE.Mesh(geo, mat);
      if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
      if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    add(geos.body, paint);
    add(geos.glass, S.mats.glass);
    const roofLen = (b.cab[2] - b.cab[1]) * 0.92;
    add(S.box, paint, [0, b.roofH + 0.035, (b.cab[1] + b.cab[2]) / 2 - b.L / 2], [b.W - 0.46, 0.07, roofLen]);

    // Side skirts, bumpers, grille, diffuser
    add(S.box, S.mats.trim, [0, 0.3, (b.xr + b.xf) / 2 - b.L / 2], [b.W + 0.02, 0.12, b.xf - b.xr - 1.0]);
    add(S.box, S.mats.trim, [0, 0.42, b.L / 2 + 0.02], [b.W * 0.55, 0.16, 0.08]);
    add(S.box, S.mats.trim, [0, 0.36, -b.L / 2 - 0.02], [b.W * 0.7, 0.14, 0.08]);

    // Lights
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 0.4, roughness: 0.1 });
    const brakeMat = new THREE.MeshStandardMaterial({ color: 0x3a0000, emissive: 0xff0000, emissiveIntensity: 0.5, roughness: 0.3 });
    const revMat = new THREE.MeshStandardMaterial({ color: 0x999999, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 });
    const hy = b.hoodFront - 0.14, ty = b.deckH - 0.13;
    for (const sd of [1, -1]) {
      add(S.box, headMat, [sd * (b.W / 2 - 0.32), hy, b.L / 2 - 0.03], [0.42, 0.11, 0.12], body, false);
      add(S.box, brakeMat, [sd * (b.W / 2 - 0.3), ty, -b.L / 2 - 0.03], [0.46, 0.12, 0.08], body, false);
      add(S.box, revMat, [sd * (b.W / 2 - 0.62), ty, -b.L / 2 - 0.035], [0.14, 0.1, 0.06], body, false);
      // mirrors
      add(S.box, paint, [sd * (b.W / 2 + 0.06), b.belt + 0.08, b.cab[3] - b.L / 2 - 0.25], [0.16, 0.1, 0.2]);
      // exhausts
      add(S.cyl, S.mats.chrome, [sd * 0.35, 0.33, -b.L / 2 - 0.03], [0.05, 0.16, 0.05], body, false).rotation.x = Math.PI / 2;
    }
    add(S.box, S.mats.trim, [0, hy - 0.16, b.L / 2 + 0.01], [b.W * 0.42, 0.12, 0.06]);  // grille

    // Per-model extras
    if (b.spoiler) {
      add(S.box, paint, [0, b.deckH + 0.24, -b.L / 2 + 0.25], [b.W - 0.2, 0.05, 0.32]);
      for (const sd of [1, -1]) add(S.box, S.mats.trim, [sd * 0.55, b.deckH + 0.12, -b.L / 2 + 0.28], [0.05, 0.22, 0.12]);
    }
    if (b.scoop) add(S.box, S.mats.trim, [0, b.belt - 0.01, (b.cab[3] + 0.6) - b.L / 2], [0.55, 0.1, 0.8]);
    if (b.roofWing) add(S.box, paint, [0, b.roofH + 0.02, b.cab[1] - b.L / 2 - 0.12], [b.W - 0.45, 0.05, 0.35]);

    // Soft contact shadow (also works at night when real shadows are weak)
    const blob = new THREE.Mesh(S.plane, new THREE.MeshBasicMaterial({ map: opts.blobTex, transparent: true, depthWrite: false, opacity: 0.9 }));
    blob.scale.set(b.W + 0.9, 1, b.L + 0.8);
    blob.position.set(0, 0.05, b.L / 2 - cgX);
    blob.renderOrder = 1;
    group.add(blob);

    // Wheels: pivot (steering) -> spin -> meshes
    const r = preset.wheelR;
    const wheels = [];
    const axles = [[preset.b, true], [-preset.c, false]];
    for (const [z, front] of axles) {
      for (const sd of [1, -1]) {
        const pivot = new THREE.Group();
        pivot.position.set(sd * (b.W / 2 - 0.16), r, z);
        const spin = new THREE.Group();
        pivot.add(spin);
        const inner = new THREE.Group();
        if (sd < 0) inner.rotation.y = Math.PI;   // spokes face outwards on both sides
        spin.add(inner);
        add(S.tire, S.mats.tire, null, [0.26, r, r], inner);
        add(S.rim, S.mats.rim, null, [0.27, r, r], inner, false);
        add(S.spokes, S.mats.spokes, null, [0.27, r, r], inner, false);
        // brake caliper (does not spin)
        add(S.box, S.mats.caliper, [-sd * 0.02, r * 0.35, -r * 0.35], [0.1, r * 0.45, r * 0.45], pivot, false);
        group.add(pivot);
        wheels.push({ pivot, spin, front, side: sd });
      }
    }

    // Headlight beams (only lit at night)
    const lights = [];
    const lightOffsets = opts.player ? [0.6, -0.6] : [0];
    const frontZ = preset.b + (b.xf - b.xr) * 0 + (b.L - b.xf) - 0.1;
    for (const lxo of lightOffsets) {
      const spot = new THREE.SpotLight(0xfff2dd, 0, opts.player ? 95 : 70, 0.5, 0.55, 1.4);
      spot.position.set(lxo, hy, frontZ);
      spot.target.position.set(lxo * 1.5, 0, frontZ + 30);
      group.add(spot, spot.target);
      lights.push(spot);
    }

    group.traverse((o) => { o.matrixAutoUpdate = true; });
    return { group, body, wheels, headMat, brakeMat, revMat, paint, lights };
  },
};

/* =========================================================
   Car — model + physics + race state
   ========================================================= */
class Car {
  constructor(game, preset, color, name, isPlayer) {
    this.game = game;
    this.preset = preset;
    this.color = color;
    this.name = name;
    this.isPlayer = isPlayer;
    this.physics = new Physics(preset);
    this.model = CarModel.build(preset, color, { player: isPlayer, blobTex: game.tex.blob });
    this.group = this.model.group;
    game.scene.add(this.group);
    this.input = { throttle: 0, brake: 0, steer: 0, handbrake: false };
    this.near = {};
    this.hint = -1;
    this.surface = 'road';
    this.bodyRoll = 0; this.bodyPitch = 0;
    this.impact = 0;
    this.lastMarks = [null, null];
    this.smokeAcc = 0;
    this.ai = null;
    this.stuck = 0;
    this.resetRace();
  }

  resetRace() {
    this.race = { progress: 0, lastS: 0, lap: 0, cp: 0, lapStart: 0, lastLap: null, bestLap: null, finished: false, finishTime: null, splits: [] };
  }

  dispose() {
    this.game.scene.remove(this.group);
    this.model.paint.dispose();
  }

  /** Put the car on the track at distance s and lateral offset lat. */
  place(s, lat) {
    const tr = this.game.track;
    const p = tr.sampleAt(s);
    const x = p.x + p.nx * lat, z = p.z + p.nz * lat;
    this.physics.reset(x, z, Math.atan2(p.tx, p.tz));
    this.hint = p.i;
    tr.nearest(x, z, this.hint, this.near);
    this.lastMarks = [null, null];
    this.stuck = 0;
    this.syncVisual(0);
  }

  /** Reset onto the nearest point of the track (R key / AI recovery). */
  recover() {
    this.place(this.near.s, clamp(this.near.lat, -3, 3));
  }

  update(dt, opts) {
    const tr = this.game.track;
    const p = this.physics;

    // Surface under the car
    const d = Math.abs(this.near.lat);
    if (d <= tr.roadHalf) { this.surface = 'road'; p.surfaceMu = 1; p.surfaceRR = 0; }
    else if (d <= tr.roadHalf + tr.curbW) { this.surface = 'curb'; p.surfaceMu = 0.95; p.surfaceRR = 4; }
    else if (d <= tr.roadHalf + tr.curbW + tr.shoulder) { this.surface = 'dirt'; p.surfaceMu = this.preset.offroad + 0.08; p.surfaceRR = 45; }
    else { this.surface = 'grass'; p.surfaceMu = this.preset.offroad; p.surfaceRR = 60; }

    // Fixed-step physics
    let t = dt;
    while (t > 1e-6) {
      const h = Math.min(t, PHYS_STEP);
      p.step(h, this.input, opts);
      t -= h;
    }
    tr.nearest(p.x, p.z, this.hint, this.near);
    this.hint = this.near.i;
    this.collideRails();
    this.syncVisual(dt);
  }

  /** Keep the car inside the guardrails and bounce off them. */
  collideRails() {
    const tr = this.game.track, p = this.physics, n = this.near;
    const lim = tr.railDist - 1.05;
    if (Math.abs(n.lat) <= lim) return;
    const side = Math.sign(n.lat);
    const pen = Math.abs(n.lat) - lim;
    p.x -= n.nx * side * pen;
    p.z -= n.nz * side * pen;
    const vn = (p.vx * n.nx + p.vz * n.nz) * side;
    if (vn > 0) {
      p.vx -= n.nx * side * vn * 1.3;
      p.vz -= n.nz * side * vn * 1.3;
      p.vx *= 0.97; p.vz *= 0.97;
      p.yawRate *= 0.5;
      this.impact = Math.max(this.impact, vn);
    }
    tr.nearest(p.x, p.z, this.hint, this.near);
  }

  /** Copy physics state to the 3D model: ground following, body roll, wheels, lights. */
  syncVisual(dt) {
    const p = this.physics, g = this.group, c = this.preset;
    const sh = Math.sin(p.heading), ch = Math.cos(p.heading);
    const fx = sh, fz = ch, lx = ch, lz = -sh;
    const hF = baseElevation(p.x + fx * c.b, p.z + fz * c.b);
    const hR = baseElevation(p.x - fx * c.c, p.z - fz * c.c);
    const hL = baseElevation(p.x + lx * 0.8, p.z + lz * 0.8);
    const hRt = baseElevation(p.x - lx * 0.8, p.z - lz * 0.8);
    p.pitch = Math.atan2(hF - hR, c.b + c.c);
    p.roll = Math.atan2(hL - hRt, 1.6);
    const y = (hF * c.c + hR * c.b) / (c.b + c.c);
    g.position.set(p.x, y + (this.surface === 'curb' ? Math.sin(performance.now() * 0.06) * 0.012 * Math.min(1, p.speed / 10) : 0), p.z);
    g.rotation.set(-p.pitch, p.heading, p.roll, 'YXZ');

    // Suspension feel: body leans out of corners and pitches under braking/acceleration
    if (dt > 0) {
      this.bodyRoll = damp(this.bodyRoll, clamp(p.accLat * 0.011, -0.075, 0.075), 7, dt);
      this.bodyPitch = damp(this.bodyPitch, clamp(-p.accLong * 0.007, -0.05, 0.05), 7, dt);
    }
    this.model.body.rotation.set(this.bodyPitch, 0, this.bodyRoll);

    for (const w of this.model.wheels) {
      if (w.front) w.pivot.rotation.y = p.steer;
      w.spin.rotation.x = p.wheelAngle;
    }
    const braking = p.brakeOut > 0.05 && Math.abs(p.vF) > 0.3;
    this.model.brakeMat.emissiveIntensity = braking || p.handbrake ? 1.8 : (this.game.env.night ? 0.55 : 0.3);
    this.model.revMat.emissiveIntensity = p.reverse ? 2.2 : 0;
  }

  setNight(night) {
    this.model.headMat.emissiveIntensity = night ? 3 : 0.4;
    this.model.lights.forEach((l) => { l.intensity = night ? (this.isPlayer ? 5 : 3.5) : 0; });
  }

  /** World positions of the rear wheel contact patches. */
  rearContacts(outA, outB) {
    const p = this.physics, w = this.preset.body.W / 2 - 0.16;
    const sh = Math.sin(p.heading), ch = Math.cos(p.heading);
    const rx = p.x - sh * this.preset.c, rz = p.z - ch * this.preset.c;
    outA.set(rx + ch * w, 0, rz - sh * w);
    outB.set(rx - ch * w, 0, rz + sh * w);
  }
}

/* =========================================================
   AIDriver — racing line follower
   ========================================================= */
class AIDriver {
  constructor(car, track, skill) {
    this.car = car;
    this.track = track;
    this.skill = skill;      // fraction of the ideal corner speed
    this.offset = 0;
    this.wobble = Math.random() * 10;
    this.checkS = null;      // progress check: where the car was ...
    this.checkT = 0;         // ... and how long ago
  }

  update(dt, cars, rubber) {
    const car = this.car, p = car.physics, tr = this.track, c = car.preset;
    const N = tr.N;
    const idx = car.near.i;
    const speed = p.speed;
    this.wobble += dt;

    // Look-ahead point on the racing line
    const look = 7 + speed * 0.5;
    const j = (idx + Math.round(look / tr.ds)) % N;
    let desired = tr.racing[j] + Math.sin(this.wobble * 0.3) * 0.4;

    // Traffic: find the cars close by, then the free line across the road that is
    // nearest the racing line. Lift off only when every line is blocked.
    const near = [];
    for (const o of cars) {
      if (o === car) continue;
      let gap = o.near.s - car.near.s;
      if (gap < -tr.length / 2) gap += tr.length;
      if (gap > tr.length / 2) gap -= tr.length;
      if (gap > -5 && gap < 28) near.push({ o, gap });
    }
    let traffic = 0;
    if (near.length) {
      const blockedAt = (lat) => {
        let worst = 0;
        for (const { o, gap } of near) {
          if (Math.abs(o.near.lat - lat) >= 2.7) continue;
          if (gap < -1.5) return 1;                         // a car alongside: no room there at all
          const closing = p.vF - o.physics.vF;
          if (closing > -0.5) worst = Math.max(worst, 1 - Math.max(gap, 0) / 28);
        }
        return worst;
      };
      let best = desired, bestCost = Infinity;
      for (let lat = -4.6; lat <= 4.61; lat += 0.4) {
        const cost = blockedAt(lat) * 10 + Math.abs(lat - desired) * 0.35 + Math.abs(lat - this.offset) * 0.15;
        if (cost < bestCost) { bestCost = cost; best = lat; }
      }
      desired = best;
      // Still blocked on the chosen line: follow the car ahead instead of hitting it
      for (const { o, gap } of near) {
        const closing = p.vF - o.physics.vF;
        if (gap > 0 && gap < 12 && closing > 0 && Math.abs(o.near.lat - this.offset) < 2.4) {
          traffic = Math.max(traffic, (12 - gap) / 12);
        }
      }
    }
    this.offset = damp(this.offset, desired, 1.6, dt);

    // Pure-pursuit steering towards the target point
    const tx = tr.px[j] + tr.nx[j] * this.offset;
    const tz = tr.pz[j] + tr.nz[j] * this.offset;
    const sh = Math.sin(p.heading), ch = Math.cos(p.heading);
    const dx = tx - p.x, dz = tz - p.z;
    const localX = dx * ch + dz * -sh;         // left
    const localZ = dx * sh + dz * ch;          // forward
    const d2 = Math.max(localX * localX + localZ * localZ, 1);
    const pathCurv = 2 * localX / d2;
    let steerAngle = Math.atan(pathCurv * (c.b + c.c));
    // Yaw damping: correct the difference between the yaw rate we want and the one we have.
    // This stops weaving and catches slides (it counter-steers automatically).
    steerAngle += clamp((speed * pathCurv - p.yawRate) * 0.12, -0.25, 0.25);
    const maxSteer = c.maxSteer / (1 + speed * 0.045);
    car.input.steer = clamp(steerAngle / maxSteer, -1, 1);

    // Speed control from the precomputed speed profile
    const k = (idx + Math.round((6 + speed * 0.45) / tr.ds)) % N;
    const gripFactor = Math.sqrt(c.grip / 1.0);
    let vt = tr.speed[k] * this.skill * gripFactor * rubber;
    vt *= 1 - traffic * 0.25;
    // Off the racing line (passing) the corner is tighter: brake a little earlier
    vt *= 1 - clamp(Math.abs(this.offset - tr.racing[k]) * 0.022, 0, 0.12);
    if (car.surface === 'grass' || car.surface === 'dirt') vt = Math.min(vt, 25);
    const err = vt - speed;
    if (err > 0) { car.input.throttle = clamp(err / 2.5, 0.3, 1); car.input.brake = 0; }
    else if (err > -1) { car.input.throttle = 0.15; car.input.brake = 0; }       // lift and coast
    else { car.input.throttle = 0; car.input.brake = clamp(-err / 2.5, 0.2, 1); }
    car.input.throttle *= 1 - 0.45 * Math.abs(car.input.steer);   // progressive throttle out of corners
    if (Math.abs(p.slipR) > 3) car.input.throttle *= 0.4;          // catch slides
    car.input.handbrake = false;

    // Recover if stuck or pointing the wrong way
    const facing = sh * car.near.tx + ch * car.near.tz;
    if (speed < 1.5 || facing < -0.2) this.car.stuck += dt; else this.car.stuck = 0;
    // Also recover when the car makes almost no progress along the track for 3 s,
    // e.g. pushed onto the grass and grinding against the barrier at a crawl
    if (this.checkS === null) { this.checkS = car.near.s; this.checkT = 0; }
    this.checkT += dt;
    if (this.checkT >= 3) {
      let moved = car.near.s - this.checkS;
      if (moved < -tr.length / 2) moved += tr.length;
      if (moved < 6) this.car.stuck = 99;
      this.checkS = car.near.s;
      this.checkT = 0;
    }
    if (this.car.stuck > 3) { car.recover(); this.car.stuck = 0; this.checkS = null; }
  }
}

/* =========================================================
   Effects — tyre smoke and skid marks
   ========================================================= */
class SmokeSystem {
  constructor(scene, texture, max = 160) {
    this.items = [];
    for (let i = 0; i < max; i++) {
      const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0 });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      scene.add(sp);
      this.items.push({ sp, life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 1, alpha: 0.4 });
    }
    this.next = 0;
  }

  spawn(x, y, z, color, vx, vz, alpha = 0.38) {
    const it = this.items[this.next];
    this.next = (this.next + 1) % this.items.length;
    it.sp.position.set(x + (Math.random() - 0.5) * 0.4, y + 0.3, z + (Math.random() - 0.5) * 0.4);
    it.sp.material.color.set(color);
    it.vx = vx * 0.25 + (Math.random() - 0.5) * 1.2;
    it.vz = vz * 0.25 + (Math.random() - 0.5) * 1.2;
    it.vy = 0.6 + Math.random() * 0.6;
    it.life = it.max = 1.4 + Math.random() * 0.8;
    it.size = 1 + Math.random() * 0.6;
    it.alpha = alpha;
    it.sp.visible = true;
  }

  update(dt) {
    for (const it of this.items) {
      if (it.life <= 0) continue;
      it.life -= dt;
      if (it.life <= 0) { it.sp.visible = false; continue; }
      const k = 1 - it.life / it.max;
      it.sp.position.x += it.vx * dt;
      it.sp.position.y += it.vy * dt;
      it.sp.position.z += it.vz * dt;
      it.vx *= 0.97; it.vz *= 0.97;
      const s = it.size * (1 + k * 3.5);
      it.sp.scale.set(s, s, s);
      it.sp.material.opacity = it.alpha * (1 - k) * Math.min(1, k * 8);
    }
  }

  clear() { this.items.forEach((it) => { it.life = 0; it.sp.visible = false; }); }
}

class SkidMarks {
  constructor(scene, max = 3000) {
    this.max = max;
    this.pos = new Float32Array(max * 4 * 3);
    const idx = new Uint16Array(max * 6);
    for (let k = 0; k < max; k++) idx.set([k * 4, k * 4 + 2, k * 4 + 1, k * 4 + 1, k * 4 + 2, k * 4 + 3], k * 6);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const mat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.next = 0;
    this.dirty = false;
  }

  /** Add a quad from the previous wheel point (a) to the current one (b). */
  add(ax, az, bx, bz, w) {
    let dx = bx - ax, dz = bz - az;
    const l = Math.hypot(dx, dz) || 1;
    const px = -dz / l * w, pz = dx / l * w;
    const ya = baseElevation(ax, az) + 0.075, yb = baseElevation(bx, bz) + 0.075;
    this.pos.set([ax + px, ya, az + pz, ax - px, ya, az - pz, bx + px, yb, bz + pz, bx - px, yb, bz - pz], this.next * 12);
    this.next = (this.next + 1) % this.max;
    this.dirty = true;
  }

  flush() {
    if (!this.dirty) return;
    this.geo.attributes.position.needsUpdate = true;
    this.dirty = false;
  }

  clear() { this.pos.fill(0); this.dirty = true; }
}

/* =========================================================
   CameraController — chase, hood and cinematic views
   ========================================================= */
class CameraController {
  constructor(camera, track) {
    this.camera = camera;
    this.track = track;
    this.mode = 0;
    this.names = ['CHASE CAM', 'HOOD CAM', 'CINEMATIC'];
    this.yaw = 0;
    this.look = new THREE.Vector3();
    this.shake = 0;
    this.fov = 62;
    this.v = new THREE.Vector3();
    this.v2 = new THREE.Vector3();
    this.camHeight = 2.4;
    this.cine = -1;
    // Trackside camera spots every ~80 m, alternating sides
    this.spots = [];
    const step = Math.round(80 / track.ds);
    for (let i = 0, k = 0; i < track.N; i += step, k++) {
      const side = k % 2 ? 1 : -1;
      const off = side * (track.railDist + 7);
      const x = track.px[i] + track.nx[i] * off, z = track.pz[i] + track.nz[i] * off;
      this.spots.push({ s: i * track.ds, pos: new THREE.Vector3(x, track.groundHeight(x, z) + 3.5 + (k % 3), z) });
    }
  }

  next() { this.mode = (this.mode + 1) % 3; this.cine = -1; return this.names[this.mode]; }

  snap(car) {
    this.yaw = car.physics.heading;
    this.look.copy(car.group.position);
  }

  addShake(a) { this.shake = Math.min(1.2, this.shake + a); }

  update(dt, car) {
    const cam = this.camera, p = car.physics;
    const pos = car.group.position;
    const speed = p.speed;
    let targetFov = 62;

    if (this.mode === 0) {
      // Chase: trail the car's heading (and partly its velocity when sliding)
      let dirYaw = p.heading;
      if (speed > 5) {
        const velYaw = Math.atan2(p.vx, p.vz);
        if (p.vF > 0) dirYaw = p.heading + wrapAngle(velYaw - p.heading) * 0.4;
      }
      this.yaw += wrapAngle(dirYaw - this.yaw) * (1 - Math.exp(-dt * 4.5));
      const dist = 6.2 + speed * 0.025;
      const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
      this.v.set(pos.x - sx * dist, 0, pos.z - sz * dist);
      const ground = baseElevation(this.v.x, this.v.z);
      this.camHeight = damp(this.camHeight, Math.max(pos.y + 2.25, ground + 1.0), 6, dt);
      this.v.y = this.camHeight;
      cam.position.copy(this.v);
      this.v2.set(pos.x + sx * 2.5, pos.y + 1.1, pos.z + sz * 2.5);
      this.look.lerp(this.v2, 1 - Math.exp(-dt * 12));
      cam.lookAt(this.look);
      targetFov = 60 + clamp((speed - 8) * 0.3, 0, 22);
    } else if (this.mode === 1) {
      // Hood: rigidly attached to the car body
      car.group.updateMatrixWorld();
      this.v.set(0, 1.18, 0.55);
      car.group.localToWorld(this.v);
      cam.position.copy(this.v);
      this.v2.set(0, 1.05, 30);
      car.group.localToWorld(this.v2);
      cam.lookAt(this.v2);
      targetFov = 72 + clamp((speed - 8) * 0.22, 0, 16);
    } else {
      // Cinematic: TV-style trackside cameras that zoom on the car
      let best = 0, bd = Infinity;
      const L = this.track.length;
      for (let i = 0; i < this.spots.length; i++) {
        let d = this.spots[i].s - (car.near.s + 30);
        d = ((d % L) + L * 1.5) % L - L / 2;
        if (Math.abs(d) < bd) { bd = Math.abs(d); best = i; }
      }
      if (best !== this.cine) { this.cine = best; this.look.copy(pos); }
      cam.position.copy(this.spots[best].pos);
      this.v2.copy(pos); this.v2.y += 0.8;
      this.look.lerp(this.v2, 1 - Math.exp(-dt * 8));
      cam.lookAt(this.look);
      const dist = cam.position.distanceTo(pos);
      targetFov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(7 / dist)), 8, 55);
    }

    // Shake from speed (subtle) and impacts (decaying)
    const speedShake = this.mode === 2 ? 0 : Math.pow(Math.max(0, (speed - 35) / 45), 2) * 0.035;
    const s = speedShake + this.shake * 0.25;
    if (s > 0.0005) {
      cam.position.x += (Math.random() - 0.5) * s;
      cam.position.y += (Math.random() - 0.5) * s;
      cam.position.z += (Math.random() - 0.5) * s;
    }
    this.shake = Math.max(0, this.shake - dt * 2.2);

    this.fov = this.mode === 2 ? damp(this.fov, targetFov, 4, dt) : damp(this.fov, targetFov, 3, dt);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }

  /** Slow orbit around the car for menus. */
  orbit(dt, car, t, close) {
    const cam = this.camera;
    const pos = car.group.position;
    const r = close ? 6.8 : 9;
    const a = t * 0.18 + 2.2;
    cam.position.set(pos.x + Math.sin(a) * r, pos.y + (close ? 1.6 : 2.6), pos.z + Math.cos(a) * r);
    this.v2.set(pos.x, pos.y + 0.7, pos.z);
    cam.lookAt(this.v2);
    if (Math.abs(cam.fov - 45) > 0.01) { cam.fov = 45; cam.updateProjectionMatrix(); }
    this.fov = 45;
  }
}

/* =========================================================
   AudioManager — everything synthesized with Web Audio
   ========================================================= */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.volume = 0.8;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();

    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);

    // 2 s of white noise shared by several sounds
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    /* --- Engine: three harmonics + intake noise -> soft clipper -> low-pass --- */
    this.eng = {};
    const e = this.eng;
    e.out = ctx.createGain(); e.out.gain.value = 0;
    e.filter = ctx.createBiquadFilter(); e.filter.type = 'lowpass'; e.filter.Q.value = 1.2;
    e.shaper = ctx.createWaveShaper(); e.shaper.curve = AudioManager.curve(2.2);
    e.mix = ctx.createGain(); e.mix.gain.value = 0.6;
    e.mix.connect(e.shaper).connect(e.filter).connect(e.out).connect(this.master);
    const mk = (type, gain) => {
      const o = ctx.createOscillator(); o.type = type;
      const g = ctx.createGain(); g.gain.value = gain;
      o.connect(g).connect(e.mix); o.start();
      return o;
    };
    e.o1 = mk('sawtooth', 0.5);
    e.o2 = mk('sawtooth', 0.35);
    e.o3 = mk('square', 0.1);
    e.intake = this.noise();
    e.intakeF = ctx.createBiquadFilter(); e.intakeF.type = 'bandpass'; e.intakeF.Q.value = 1.4;
    e.intakeG = ctx.createGain(); e.intakeG.gain.value = 0;
    e.intake.connect(e.intakeF).connect(e.intakeG).connect(e.mix);

    /* --- Tyre screech --- */
    this.scr = {};
    this.scr.src = this.noise();
    this.scr.bp = ctx.createBiquadFilter(); this.scr.bp.type = 'bandpass'; this.scr.bp.frequency.value = 1900; this.scr.bp.Q.value = 7;
    this.scr.tone = ctx.createOscillator(); this.scr.tone.type = 'triangle'; this.scr.tone.frequency.value = 1100; this.scr.tone.start();
    this.scr.toneG = ctx.createGain(); this.scr.toneG.gain.value = 0.25;
    this.scr.g = ctx.createGain(); this.scr.g.gain.value = 0;
    this.scr.src.connect(this.scr.bp).connect(this.scr.g);
    this.scr.tone.connect(this.scr.toneG).connect(this.scr.g);
    this.scr.g.connect(this.master);

    /* --- Wind and off-road rumble --- */
    const loopNoise = (type, freq, q) => {
      const src = this.noise();
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f).connect(g).connect(this.master);
      return g;
    };
    this.windG = loopNoise('lowpass', 900, 0.5);
    this.gravelG = loopNoise('lowpass', 420, 0.8);

    /* --- Nearest AI car engine --- */
    this.ai = {};
    this.ai.o = ctx.createOscillator(); this.ai.o.type = 'sawtooth'; this.ai.o.start();
    this.ai.f = ctx.createBiquadFilter(); this.ai.f.type = 'lowpass'; this.ai.f.frequency.value = 700;
    this.ai.g = ctx.createGain(); this.ai.g.gain.value = 0;
    this.ai.o.connect(this.ai.f).connect(this.ai.g).connect(this.master);
  }

  static curve(k) {
    const n = 1024, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / n) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
    return c;
  }

  noise() {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf; s.loop = true;
    s.loopStart = Math.random(); s.start(0, Math.random() * 1.5);
    return s;
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  /** Per-frame update from the player's car. */
  update(car, nearestAI, aiDist, active) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, p = car.physics, c = car.preset;
    const e = this.eng;
    const firing = (p.rpm / 60) * (c.cyl / 2);
    const thr = p.throttleOut;
    e.o1.frequency.setTargetAtTime(firing, t, 0.02);
    e.o2.frequency.setTargetAtTime(firing * 0.5, t, 0.02);
    e.o3.frequency.setTargetAtTime(firing * 2.01, t, 0.02);
    e.intakeF.frequency.setTargetAtTime(firing * 4, t, 0.05);
    e.intakeG.gain.setTargetAtTime(0.05 + thr * 0.25, t, 0.05);
    e.filter.frequency.setTargetAtTime(350 + thr * 2600 + p.rpm * 0.25, t, 0.05);
    e.out.gain.setTargetAtTime(active ? 0.16 + thr * 0.2 : 0, t, 0.08);

    // Tyres: screech from rear sideways slide, wheelspin, handbrake and locked fronts
    const slide = Math.max(0, p.slipR - 1.6) / 5 + p.spinR * 0.8 + p.lockF * 0.8 + (p.handbrake && p.speed > 4 ? 0.4 : 0);
    const onRoad = car.surface === 'road' || car.surface === 'curb';
    const scr = active && onRoad && p.speed > 3 ? clamp(slide, 0, 1) * 0.42 : 0;
    this.scr.g.gain.setTargetAtTime(scr, t, 0.05);
    this.scr.bp.frequency.setTargetAtTime(1600 + Math.random() * 600 + p.speed * 6, t, 0.03);
    this.scr.tone.frequency.setTargetAtTime(900 + Math.sin(t * 23) * 60 + p.speed * 4, t, 0.03);

    this.windG.gain.setTargetAtTime(active ? Math.pow(p.speed / 75, 2) * 0.28 : 0, t, 0.1);
    this.gravelG.gain.setTargetAtTime(active && !onRoad ? clamp(p.speed / 25, 0, 1) * 0.5 : 0, t, 0.08);

    if (nearestAI && active) {
      const f = (nearestAI.physics.rpm / 60) * (nearestAI.preset.cyl / 2);
      this.ai.o.frequency.setTargetAtTime(f, t, 0.05);
      this.ai.g.gain.setTargetAtTime(aiDist < 120 ? 0.09 / (1 + aiDist * 0.07) : 0, t, 0.1);
    } else this.ai.g.gain.setTargetAtTime(0, t, 0.1);
  }

  /** One-shot noise burst through a filter. */
  burst(dur, vol, type, f0, f1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = type;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random()); src.stop(t + dur);
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  crash(intensity) {
    const k = clamp(intensity / 15, 0.15, 1);
    this.burst(0.5 + k * 0.4, 0.9 * k, 'lowpass', 2500, 120);
    this.tone(90, 0.35, 'sine', 0.8 * k, 35);
    this.burst(0.25, 0.4 * k, 'highpass', 3000, 1500);   // glass/metal rattle
  }

  shift(up) {
    this.tone(up ? 180 : 140, 0.06, 'square', 0.12);
    if (up) this.burst(0.22, 0.12, 'highpass', 2500, 5000); // blow-off
  }

  beep(high) { this.tone(high ? 1320 : 660, high ? 0.6 : 0.25, 'square', 0.18); }
  checkpoint() { this.tone(988, 0.08, 'sine', 0.2); setTimeout(() => this.tone(1318, 0.12, 'sine', 0.2), 80); }
}

/* =========================================================
   Input — keyboard + gamepad
   ========================================================= */
class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    this.steer = 0;
    // On-screen buttons (phones and tablets): held while a finger is on them
    this.touch = { left: false, right: false, gas: false, brake: false, hand: false };
    this.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 ||
      !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    document.querySelectorAll('[data-touch]').forEach((btn) => {
      const key = btn.dataset.touch;
      const down = (e) => {
        e.preventDefault();
        this.touch[key] = true;
        btn.classList.add('held');
        if (btn.setPointerCapture && e.pointerId !== undefined) { try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
      };
      const up = () => { this.touch[key] = false; btn.classList.remove('held'); };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.clear());
  }

  clear() {
    this.keys.clear();
    for (const k in this.touch) this.touch[k] = false;
    document.querySelectorAll('[data-touch].held').forEach((b) => b.classList.remove('held'));
  }

  consume(code) { const had = this.pressed.has(code); this.pressed.delete(code); return had; }
  clearPressed() { this.pressed.clear(); }
  down(...codes) { return codes.some((c) => this.keys.has(c)); }

  /** Driving controls with smoothed keyboard steering. */
  read(dt) {
    const t = this.touch;
    let throttle = this.down('KeyW', 'ArrowUp') || t.gas ? 1 : 0;
    let brake = this.down('KeyS', 'ArrowDown') || t.brake ? 1 : 0;
    const target = (this.down('KeyA', 'ArrowLeft') || t.left ? 1 : 0) - (this.down('KeyD', 'ArrowRight') || t.right ? 1 : 0);
    const rate = target === 0 ? 7 : (Math.sign(target) !== Math.sign(this.steer) ? 9 : 4.5);
    this.steer += clamp(target - this.steer, -rate * dt, rate * dt);
    let steer = this.steer;
    let handbrake = this.down('Space') || t.hand;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const ax = gp.axes[0] || 0;
      if (Math.abs(ax) > 0.08) steer = -ax;
      if (gp.buttons[7]) throttle = Math.max(throttle, gp.buttons[7].value);
      if (gp.buttons[6]) brake = Math.max(brake, gp.buttons[6].value);
      if (gp.buttons[0] && gp.buttons[0].pressed) handbrake = true;
      break;
    }
    return { throttle, brake, steer, handbrake };
  }
}

/* =========================================================
   HUD — gauges, minimap, timing and messages
   ========================================================= */
class HUD {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.el = {
      hud: $('hud'), pos: $('hud-pos'), posTotal: $('hud-pos-total'), lap: $('hud-lap'), lapTotal: $('hud-lap-total'),
      time: $('hud-time'), last: $('hud-last'), best: $('hud-best'), standings: $('hud-standings'),
      message: $('hud-message'), split: $('hud-split'), countdown: $('countdown'), camera: $('hud-camera'),
      vignette: $('vignette'),
    };
    this.speedCtx = $('speed-gauge').getContext('2d');
    this.rpmCtx = $('rpm-gauge').getContext('2d');
    this.mapCtx = $('minimap').getContext('2d');
    this.fx = $('fx');
    this.fxCtx = this.fx.getContext('2d');
    this.lines = [];
    this.msgTimer = 0; this.splitTimer = 0; this.camTimer = 0; this.standTimer = 0;
    this.faces = {};
    this.units = 'kmh';
    this.resize();
  }

  resize() {
    this.fx.width = Math.floor(window.innerWidth * 0.75);
    this.fx.height = Math.floor(window.innerHeight * 0.75);
  }

  show(on) { this.el.hud.classList.toggle('hidden', !on); }

  setUnits(u) { this.units = u; this.faces = {}; }

  /** Pre-render the static face of a gauge (ticks, numbers, red zone). */
  face(key, size, max, step, minor, labelDiv, redFrom, label) {
    if (this.faces[key]) return this.faces[key];
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const cx = size / 2, cy = size / 2, R = size * 0.46;
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    const ang = (v) => a0 + (v / max) * (a1 - a0);

    const bg = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.05);
    bg.addColorStop(0, 'rgba(18,22,32,0.92)');
    bg.addColorStop(1, 'rgba(6,8,12,0.88)');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = size * 0.008;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, Math.PI * 2); ctx.stroke();

    // track arc
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = size * 0.03;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, a0, a1); ctx.stroke();
    if (redFrom != null) {
      ctx.strokeStyle = 'rgba(255,40,40,0.85)';
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, ang(redFrom), a1); ctx.stroke();
    }
    // ticks
    for (let v = 0; v <= max + 1e-6; v += minor) {
      const major = Math.abs(v / step - Math.round(v / step)) < 1e-6;
      const a = ang(v);
      const r1 = R * (major ? 0.72 : 0.78), r2 = R * 0.84;
      ctx.strokeStyle = redFrom != null && v >= redFrom ? '#ff4b4b' : (major ? '#e8edf5' : 'rgba(232,237,245,0.45)');
      ctx.lineWidth = size * (major ? 0.011 : 0.005);
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); ctx.stroke();
      if (major) {
        ctx.fillStyle = redFrom != null && v >= redFrom ? '#ff6b6b' : '#cfd6e2';
        ctx.font = `600 ${Math.round(size * 0.062)}px Rajdhani, "Segoe UI", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(Math.round(v / labelDiv)), cx + Math.cos(a) * R * 0.6, cy + Math.sin(a) * R * 0.6);
      }
    }
    ctx.fillStyle = '#7f8aa0';
    ctx.font = `700 ${Math.round(size * 0.045)}px Rajdhani, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + R * 0.72);
    this.faces[key] = { c, ang, cx, cy, R, a0 };
    return this.faces[key];
  }

  drawGauge(ctx, f, value, color, bigText, smallText) {
    const size = ctx.canvas.width;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(f.c, 0, 0);
    const { cx, cy, R } = f;
    const a = f.ang(value);
    // glowing value arc
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = size * 0.04;
    ctx.strokeStyle = color; ctx.lineWidth = size * 0.03; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, f.a0, Math.max(f.a0 + 0.001, a)); ctx.stroke();
    // needle
    ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = size * 0.014; ctx.shadowColor = '#ff3b30';
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(a) * R * 0.12, cy - Math.sin(a) * R * 0.12);
    ctx.lineTo(cx + Math.cos(a) * R * 0.82, cy + Math.sin(a) * R * 0.82);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#1a1e27';
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = size * 0.006; ctx.stroke();
    // digital readout
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(size * 0.15)}px Orbitron, Rajdhani, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(bigText, cx, cy + R * 0.36);
    if (smallText) {
      ctx.fillStyle = '#8b95a8';
      ctx.font = `700 ${Math.round(size * 0.05)}px Rajdhani, "Segoe UI", sans-serif`;
      ctx.fillText(smallText, cx, cy + R * 0.58);
    }
  }

  setupMinimap(track) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < track.N; i++) {
      minX = Math.min(minX, track.px[i]); maxX = Math.max(maxX, track.px[i]);
      minZ = Math.min(minZ, track.pz[i]); maxZ = Math.max(maxZ, track.pz[i]);
    }
    const size = this.mapCtx.canvas.width;
    const scale = (size * 0.72) / Math.max(maxX - minX, maxZ - minZ);
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    // Seen from above with +z up the screen, +x is to the LEFT
    this.mapT = (x, z) => [size / 2 - (x - cx) * scale, size / 2 - (z - cz) * scale];
    this.mapPath = new Path2D();
    for (let i = 0; i <= track.N; i++) {
      const [mx, my] = this.mapT(track.px[i % track.N], track.pz[i % track.N]);
      if (i === 0) this.mapPath.moveTo(mx, my); else this.mapPath.lineTo(mx, my);
    }
    const s0 = track.sampleAt(0);
    this.mapStart = this.mapT(s0.x, s0.z);
  }

  drawMinimap(cars, player) {
    const ctx = this.mapCtx, size = ctx.canvas.width;
    ctx.clearRect(0, 0, size, size);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 22; ctx.stroke(this.mapPath);
    ctx.strokeStyle = 'rgba(230,235,245,0.85)'; ctx.lineWidth = 9; ctx.stroke(this.mapPath);
    ctx.fillStyle = '#ff3b30';
    ctx.fillRect(this.mapStart[0] - 10, this.mapStart[1] - 3, 20, 6);
    for (const car of cars) {
      if (car === player) continue;
      const [x, y] = this.mapT(car.physics.x, car.physics.z);
      ctx.fillStyle = car.color; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    const p = player.physics;
    const [x, y] = this.mapT(p.x, p.z);
    const a = Math.atan2(-Math.cos(p.heading), -Math.sin(p.heading)); // screen-space heading
    ctx.save();
    ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, -12); ctx.lineTo(-6, 0); ctx.lineTo(-12, 12); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  update(dt, d) {
    const p = d.player.physics, c = d.player.preset;
    const kmh = p.speed * 3.6;
    const spd = this.units === 'mph' ? kmh * 0.621371 : kmh;
    const sMax = this.units === 'mph' ? 200 : 320;
    const sf = this.face('speed' + this.units, this.speedCtx.canvas.width, sMax, this.units === 'mph' ? 20 : 40, this.units === 'mph' ? 10 : 20, 1, null, this.units === 'mph' ? 'MPH' : 'KM/H');
    this.drawGauge(this.speedCtx, sf, Math.min(spd, sMax), '#3ad7ff', String(Math.round(spd)), null);
    const rMax = Math.ceil((c.redline + 800) / 1000) * 1000;
    const rf = this.face('rpm' + c.id, this.rpmCtx.canvas.width, rMax, 1000, 500, 1000, c.redline, 'RPM ×1000');
    const gear = p.reverse ? 'R' : (p.speed < 0.5 && p.throttleOut < 0.05 ? 'N' : String(p.gear));
    const rpmColor = p.rpm > c.redline - 400 ? '#ff3b30' : '#ffb300';
    this.drawGauge(this.rpmCtx, rf, Math.min(p.rpm, rMax), rpmColor, gear, null);

    const e = this.el;
    e.pos.textContent = d.position;
    e.posTotal.textContent = d.total;
    e.lap.textContent = d.lap;
    e.lapTotal.textContent = LAPS;
    e.time.textContent = fmtTime(d.lapTime);
    e.last.textContent = fmtTime(d.lastLap);
    e.best.textContent = fmtTime(d.bestLap);

    this.standTimer -= dt;
    if (this.standTimer <= 0) {
      this.standTimer = 0.25;
      e.standings.innerHTML = d.order.map((car, i) => {
        const gap = i === 0 ? 'LEADER' : (car.race.finished ? 'FIN' : `+${Math.max(0, (d.order[0].race.progress - car.race.progress) / Math.max(20, d.order[0].physics.speed)).toFixed(1)}s`);
        return `<div class="standing ${car === d.player ? 'me' : ''}"><span class="p">${i + 1}</span><span class="dot" style="background:${car.color}"></span><span>${car.name}</span><span class="gap">${gap}</span></div>`;
      }).join('');
    }

    this.drawMinimap(d.cars, d.player);

    // timers for transient messages
    if (this.msgTimer > 0) { this.msgTimer -= dt; if (this.msgTimer <= 0) e.message.classList.remove('show'); }
    if (this.splitTimer > 0) { this.splitTimer -= dt; if (this.splitTimer <= 0) e.split.classList.remove('show'); }
    if (this.camTimer > 0) { this.camTimer -= dt; if (this.camTimer <= 0) e.camera.classList.remove('show'); }

    if (!REDUCE_MOTION) this.speedEffects(dt, p.speed);
  }

  /** Radial speed lines and vignette above ~120 km/h. */
  speedEffects(dt, speed) {
    const ctx = this.fxCtx, w = this.fx.width, h = this.fx.height;
    ctx.clearRect(0, 0, w, h);
    const k = clamp((speed - 33) / 40, 0, 1);
    this.el.vignette.style.opacity = (k * 0.85).toFixed(3);
    if (k <= 0) { this.lines.length = 0; return; }
    const want = Math.floor(k * 60);
    while (this.lines.length < want) this.lines.push({ a: Math.random() * Math.PI * 2, r: 0.25 + Math.random() * 0.5, v: 1 + Math.random() });
    const cx = w / 2, cy = h * 0.46, maxR = Math.hypot(w, h) * 0.6;
    ctx.lineCap = 'round';
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.r += l.v * dt * (1 + k * 2.5);
      if (l.r > 1.1 || i >= want) { l.r = 0.25 + Math.random() * 0.2; l.a = Math.random() * Math.PI * 2; }
      const r1 = l.r * maxR, r2 = r1 + maxR * (0.05 + k * 0.08);
      ctx.strokeStyle = `rgba(255,255,255,${(0.08 + k * 0.22) * Math.min(1, (l.r - 0.25) * 4)})`;
      ctx.lineWidth = 1 + k * 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(l.a) * r1, cy + Math.sin(l.a) * r1);
      ctx.lineTo(cx + Math.cos(l.a) * r2, cy + Math.sin(l.a) * r2);
      ctx.stroke();
    }
  }

  clearEffects() { this.fxCtx.clearRect(0, 0, this.fx.width, this.fx.height); this.el.vignette.style.opacity = 0; this.lines.length = 0; }

  message(text, dur = 1.6, cls = '') {
    const e = this.el.message;
    e.className = 'hud-message ' + cls;
    e.textContent = text;
    void e.offsetWidth;
    e.classList.add('show');
    this.msgTimer = dur;
  }

  hideMessage() { this.el.message.classList.remove('show'); this.msgTimer = 0; }

  split(text, faster) {
    const e = this.el.split;
    e.className = 'hud-split ' + (faster == null ? '' : faster ? 'faster' : 'slower');
    e.textContent = text;
    e.classList.add('show');
    this.splitTimer = 2;
  }

  countdown(text, go) {
    const e = this.el.countdown;
    e.className = 'countdown';
    e.textContent = text;
    void e.offsetWidth;
    e.className = 'countdown pop' + (go ? ' go' : '');
  }

  cameraName(name) { this.el.camera.textContent = name; this.el.camera.classList.add('show'); this.camTimer = 1.6; }
}

/* =========================================================
   Game — the conductor
   ========================================================= */
class Game {
  constructor() {
    this.state = 'loading';
    this.settings = { quality: 'high', volume: 80, units: 'kmh', time: 'day', car: 0, color: 0 };
    this.progress = { unlocked: 1, levels: {} };
    this.bestLap = null;
    this.loadProgress();
    this.event = null;            // the championship event being raced (null = Quick Race)
    this.eventIndex = 0;

    this.input = new Input();
    document.body.classList.toggle('touch', this.input.isTouch);
    this.audio = new AudioManager();
    this.audio.volume = this.settings.volume / 100;
    this.clock = 0;
    this.raceTime = 0;
    this.menuTime = 0;
    this.returnTo = 'menu';
    this.tmpA = new THREE.Vector3();
    this.tmpB = new THREE.Vector3();
  }

  /* ---------------- Boot & loading ---------------- */
  async boot() {
    const bar = document.getElementById('loading-bar');
    const txt = document.getElementById('loading-text');
    const progress = async (pct, label) => { bar.style.width = pct + '%'; txt.textContent = label; await nextFrame(); await nextFrame(); };

    await progress(5, 'Starting renderer…');
    const canvas = document.getElementById('scene');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 9000);

    await progress(15, 'Painting textures…');
    this.tex = new Textures(this.renderer);
    this.tex.build();

    await progress(30, 'Laying the circuit…');
    this.track = new Track();
    this.track.build(this.scene, this.tex);

    await progress(45, 'Shaping the landscape…');
    this.env = new Environment(this);
    this.env.buildLights();
    this.env.buildSky(this.tex);
    this.env.buildTerrain(this.track, this.tex);

    await progress(65, 'Planting trees and raising buildings…');
    this.env.buildScenery(this.track, this.tex);

    await progress(80, 'Preparing the cars…');
    this.smoke = new SmokeSystem(this.scene, this.tex.smoke);
    this.skids = new SkidMarks(this.scene);
    this.cameraCtl = new CameraController(this.camera, this.track);
    this.hud = new HUD();
    this.hud.setupMinimap(this.track);
    this.createCars();

    await progress(92, 'Warming up…');
    this.applySettings();
    this.bindUI();
    this.placeGrid();
    this.renderer.compile(this.scene, this.camera);

    await progress(100, 'Ready');
    window.addEventListener('resize', () => this.onResize());
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
    setTimeout(() => this.showScreen('menu'), 250);
    this.state = 'menu';
  }

  createCars() {
    this.cars = [];
    const presetIdx = clamp(this.settings.car, 0, CAR_PRESETS.length - 1);
    this.player = new Car(this, CAR_PRESETS[presetIdx], CAR_COLORS[this.settings.color] || CAR_COLORS[0], 'YOU', true);
    const aiPresets = [CAR_PRESETS[0], CAR_PRESETS[1], CAR_PRESETS[2]];
    this.ais = aiPresets.map((p, i) => {
      const car = new Car(this, p, AI_COLORS[i], AI_NAMES[i], false);
      car.ai = new AIDriver(car, this.track, [0.94, 0.87, 0.95][i]);
      return car;
    });
    this.cars = [...this.ais, this.player];
  }

  rebuildPlayer(presetIndex = this.settings.car) {
    const old = this.player;
    const preset = CAR_PRESETS[presetIndex];
    const p = new Car(this, preset, CAR_COLORS[this.settings.color], 'YOU', true);
    old.dispose();
    this.player = p;
    this.cars = [...this.ais, this.player];
    p.setNight(this.env.night);
    this.placeGrid();
    this.updateMenuInfo();
  }

  /** Starting grid behind the line, player at the back. */
  placeGrid(start) {
    // start = the player's grid slot (0 = pole); by default the back of the grid
    const order = [...this.ais];
    const slot = start === undefined ? order.length : clamp(start, 0, order.length);
    order.splice(slot, 0, this.player);
    order.forEach((car, i) => {
      car.place(this.track.length - 9 - i * 8, i % 2 ? -2.8 : 2.8);
      car.resetRace();
      car.race.progress = -(9 + i * 8);
      car.race.lastS = car.near.s;
      car.input = { throttle: 0, brake: 0, steer: 0, handbrake: false };
      if (car.ai) car.ai.offset = car.near.lat;
    });
    this.player.ai = null;
    this.smoke.clear();
    this.skids.clear();
    this.track.setStartLights(0, false);
  }

  /* ---------------- Settings ---------------- */
  applySettings() {
    const s = this.settings;
    const high = s.quality === 'high';
    this.renderer.setPixelRatio(high ? Math.min(window.devicePixelRatio, 2) : Math.min(window.devicePixelRatio, 1));
    this.renderer.shadowMap.enabled = high;
    this.env.sun.castShadow = high;
    this.scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); });
    this.env.setTime(s.time === 'night');
    this.cars.forEach((c) => c.setNight(s.time === 'night'));
    this.audio.setVolume(s.volume / 100);
    this.hud.setUnits(s.units);
    this.saveProgress();
    this.syncSettingsUI();
  }

  syncSettingsUI() {
    document.querySelectorAll('.toggle-group').forEach((grp) => {
      const key = grp.dataset.setting;
      grp.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.value === this.settings[key]));
    });
    document.getElementById('volume').value = this.settings.volume;
    document.getElementById('volume-out').textContent = this.settings.volume;
  }

  /* ---------------- UI ---------------- */
  bindUI() {
    document.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => { btn.blur(); this.onAction(btn.dataset.action); });
    });
    document.querySelectorAll('.toggle-group button').forEach((b) => {
      b.addEventListener('click', () => {
        this.settings[b.parentElement.dataset.setting] = b.dataset.value;
        this.applySettings();
        this.audio.tone(880, 0.04, 'square', 0.08);
      });
    });
    const vol = document.getElementById('volume');
    vol.addEventListener('input', () => {
      this.settings.volume = parseInt(vol.value, 10);
      document.getElementById('volume-out').textContent = vol.value;
      this.audio.setVolume(this.settings.volume / 100);
    });
    vol.addEventListener('change', () => this.saveProgress());

    // Pause by itself when the tab is hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && (this.state === 'racing' || this.state === 'countdown')) this.togglePause();
    });

    document.getElementById('car-prev').addEventListener('click', () => this.cycleCar(-1));
    document.getElementById('car-next').addEventListener('click', () => this.cycleCar(1));
    const sw = document.getElementById('car-colors');
    sw.innerHTML = CAR_COLORS.map((c, i) => `<button class="swatch" data-i="${i}" style="background:${c}" aria-label="Paint ${i + 1}"></button>`).join('');
    sw.querySelectorAll('.swatch').forEach((b) => b.addEventListener('click', () => {
      this.settings.color = parseInt(b.dataset.i, 10);
      this.player.model.paint.color.set(CAR_COLORS[this.settings.color]);
      this.player.color = CAR_COLORS[this.settings.color];
      this.saveProgress();
      this.updateCarSelectUI();
    }));
    this.updateMenuInfo();
  }

  onAction(a) {
    this.audio.init();
    this.audio.tone(660, 0.04, 'square', 0.08);
    switch (a) {
      case 'start': this.startRace(null); break;
      case 'events': this.openEvents(); break;
      case 'event-start': this.startRace(this.eventIndex); break;
      case 'next-event': this.openEvents(this.eventIndex + 1); break;
      case 'carselect': this.updateCarSelectUI(); this.showScreen('carselect'); break;
      case 'settings': this.returnTo = this.state === 'paused' ? 'pause' : 'menu'; this.showScreen('settings'); break;
      case 'controls': this.showScreen('controls'); break;
      case 'back': this.showScreen(this.returnTo === 'pause' && this.state === 'paused' ? 'pause' : 'menu'); this.returnTo = 'menu'; this.updateMenuInfo(); break;
      case 'resume': this.togglePause(); break;
      case 'restart': this.startRace(this.event ? this.eventIndex : null); break;
      case 'quit': this.toMenu(); break;
      case 'touch-pause': this.togglePause(); break;
      case 'touch-camera': this.hud.cameraName(this.cameraCtl.next()); break;
    }
  }

  showScreen(name) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === name + '-screen'));
  }

  cycleCar(dir) {
    this.settings.car = (this.settings.car + dir + CAR_PRESETS.length) % CAR_PRESETS.length;
    this.saveProgress();
    this.rebuildPlayer();
    this.updateCarSelectUI();
  }

  updateCarSelectUI() {
    const p = CAR_PRESETS[this.settings.car];
    document.getElementById('car-name').textContent = p.name;
    document.getElementById('car-class').textContent = p.cls;
    document.getElementById('car-desc').textContent = p.desc;
    const peak = Math.max(...p.torque.map((t) => t[1] * t[0])) * 2 * Math.PI / 60 / 1000; // kW
    const top = p.redline / (p.gears[p.gears.length - 1] * p.final) * 2 * Math.PI / 60 * p.wheelR * 3.6;
    const stat = (label, val, max, text) => `<div class="stat"><span>${label}</span><div class="bar"><i style="width:${clamp(val / max, 0.05, 1) * 100}%"></i></div><em>${text}</em></div>`;
    document.getElementById('car-stats').innerHTML =
      stat('POWER', peak, 300, `${Math.round(peak * 1.341)} HP`) +
      stat('TOP SPEED', top, 300, `${Math.round(top)} KM/H`) +
      stat('GRIP', p.grip * (p.frontGrip + p.rearGrip) / 2, 1.1, p.driveFront > 0 ? 'AWD' : 'RWD') +
      stat('OFF-ROAD', p.offroad, 0.9, p.offroad > 0.7 ? 'GOOD' : 'POOR') +
      stat('WEIGHT', 2000 - p.mass, 1000, `${p.mass} KG`);
    document.querySelectorAll('.swatch').forEach((b) => b.classList.toggle('selected', parseInt(b.dataset.i, 10) === this.settings.color));
  }

  updateMenuInfo() {
    document.getElementById('menu-car').textContent = CAR_PRESETS[this.settings.car].name;
    document.getElementById('menu-best').textContent = fmtTime(this.bestLap);
    document.getElementById('menu-stars').textContent = this.totalStars() + ' / 30 ★';
  }

  /* ---------------- Race flow ---------------- */
  /** Start a championship event (index) or a Quick Race (null). */
  startRace(index) {
    this.event = index === null || index === undefined ? null : EVENTS[index];
    if (this.event) this.eventIndex = index;
    this.setupField(this.event || QUICK_RACE);
    this.audio.init();
    this.audio.resume();
    this.placeGrid((this.event || QUICK_RACE).start);
    this.raceTime = 0;
    this.countdown = 4.0;
    this.countStep = 4;
    this.state = 'countdown';
    this.newRecord = false;
    this.resultsShown = false;
    this.showScreen(null);
    this.hud.show(true);
    this.hud.hideMessage();
    this.cameraCtl.mode = this.cameraCtl.mode === 2 ? 0 : this.cameraCtl.mode;
    this.cameraCtl.snap(this.player);
    this.hud.cameraName(this.cameraCtl.names[this.cameraCtl.mode]);
    this.input.clearPressed();
  }

  /** Build the field for a race: rivals, the player's car, day or night, laps. */
  setupField(cfg) {
    LAPS = cfg.laps;
    this.hud.el.lapTotal.textContent = LAPS;
    this.ais.forEach((c) => c.dispose());
    this.ais = (cfg.rivals || []).map(([preset, skill], i) => {
      const car = new Car(this, CAR_PRESETS[preset], AI_COLORS[i], AI_NAMES[i], false);
      car.ai = new AIDriver(car, this.track, skill);
      return car;
    });
    const want = cfg.car === undefined ? this.settings.car : cfg.car;
    if (this.player.preset !== CAR_PRESETS[want]) this.rebuildPlayer(want);
    this.cars = [...this.ais, this.player];
    const night = cfg.night === undefined ? this.settings.time === 'night' : cfg.night;
    if (this.env.night !== night) this.env.setTime(night);
    this.cars.forEach((c) => c.setNight(night));
    document.getElementById('hud').classList.toggle('solo', this.ais.length === 0);
  }

  /** Back to the menu field: the three normal rivals, your own car, your time of day. */
  restoreField() {
    this.setupField(QUICK_RACE);
    this.placeGrid();
  }

  /* ---------------- Championship ---------------- */
  openEvents(index = this.eventIndex) {
    if (index >= EVENTS.length) index = EVENTS.length - 1;
    if (this.state !== 'menu') this.toMenu();
    this.eventIndex = Math.min(index, this.progress.unlocked - 1);
    const grid = document.getElementById('event-grid');
    grid.innerHTML = '';
    EVENTS.forEach((ev, i) => {
      const rec = this.progress.levels[i + 1];
      const stars = rec ? rec.stars : 0;
      const locked = i >= this.progress.unlocked;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'event-tile' + (i === this.eventIndex ? ' selected' : '');
      b.disabled = locked;
      b.innerHTML = `<span class="ev-num">${locked ? '🔒' : i + 1}</span><span class="ev-stars">${'★'.repeat(stars)}<i>${'★'.repeat(3 - stars)}</i></span>`;
      b.setAttribute('aria-label', `Event ${i + 1}: ${ev.name}${locked ? ', locked' : `, ${stars} of 3 stars`}`);
      b.addEventListener('click', () => { this.audio.init(); this.selectEvent(i); });
      grid.appendChild(b);
    });
    document.getElementById('total-stars').textContent = this.totalStars() + ' / 30 ★';
    this.selectEvent(this.eventIndex);
    this.showScreen('events');
    const start = document.getElementById('event-start');
    if (start) start.focus();
  }

  selectEvent(i) {
    this.eventIndex = i;
    const ev = EVENTS[i];
    document.querySelectorAll('.event-tile').forEach((t, k) => t.classList.toggle('selected', k === i));
    const kind = { trial: 'TIME TRIAL', race: 'RACE · 4 CARS', duel: 'DUEL · 2 CARS' }[ev.type];
    document.getElementById('event-kicker').textContent = `EVENT ${i + 1} · ${kind}`;
    document.getElementById('event-name').textContent = ev.name;
    document.getElementById('event-text').textContent = ev.text;
    const car = ev.car === undefined ? CAR_PRESETS[this.settings.car].name + ' (your car)' : CAR_PRESETS[ev.car].name;
    const rec = this.progress.levels[i + 1];
    document.getElementById('event-facts').innerHTML =
      `<div><span>LAPS</span><strong>${ev.laps}</strong></div>` +
      `<div><span>CAR</span><strong>${car}</strong></div>` +
      `<div><span>TIME</span><strong>${ev.night ? 'NIGHT' : 'DAY'}</strong></div>` +
      (ev.type === 'trial' ? '' : `<div><span>START</span><strong>${ev.start === undefined ? 'BACK OF THE GRID' : 'P' + (ev.start + 1) + ' OF ' + (ev.rivals.length + 1)}</strong></div>` ) +
      `<div><span>YOUR BEST</span><strong>${rec && rec.time ? fmtTime(rec.time) : '--:--.---'}</strong></div>`;
    const got = rec ? rec.stars : 0;
    document.getElementById('event-goals').innerHTML = goalsFor(ev).map((g, k) => `<li class="${k < got ? 'done' : ''}">★ ${g}</li>`).join('');
  }

  totalStars() {
    return Object.values(this.progress.levels).reduce((n, r) => n + (r.stars || 0), 0);
  }

  /* ---------------- Saving ---------------- */
  saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 1, unlocked: this.progress.unlocked, levels: this.progress.levels,
        bestLap: this.bestLap, settings: this.settings,
      }));
    } catch (e) { /* private mode: play without saving */ }
  }

  loadProgress() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
    if (!data || typeof data !== 'object') {
      // The first version of the game saved settings and the best lap under other keys
      data = { settings: Store.get('apex_settings', {}), bestLap: Store.get('apex_best_lap', null) };
    }
    const s = data.settings && typeof data.settings === 'object' ? data.settings : {};
    const pick = (key, allowed) => { if (allowed.includes(s[key])) this.settings[key] = s[key]; };
    pick('quality', ['high', 'low']);
    pick('units', ['kmh', 'mph']);
    pick('time', ['day', 'night']);
    if (Number.isInteger(s.car) && s.car >= 0 && s.car < CAR_PRESETS.length) this.settings.car = s.car;
    if (Number.isInteger(s.color) && s.color >= 0 && s.color < CAR_COLORS.length) this.settings.color = s.color;
    if (Number.isFinite(s.volume)) this.settings.volume = clamp(Math.round(s.volume), 0, 100);
    this.bestLap = Number.isFinite(data.bestLap) && data.bestLap > 0 ? data.bestLap : null;
    const levels = {};
    if (data.levels && typeof data.levels === 'object') {
      Object.keys(data.levels).forEach((k) => {
        const n = parseInt(k, 10), r = data.levels[k];
        if (n >= 1 && n <= EVENTS.length && r && typeof r === 'object') {
          levels[n] = {
            stars: clamp(parseInt(r.stars, 10) || 0, 0, 3),
            time: Number(r.time) > 0 ? Number(r.time) : 0,
            lap: Number(r.lap) > 0 ? Number(r.lap) : 0,
          };
        }
      });
    }
    this.progress = { unlocked: clamp(parseInt(data.unlocked, 10) || 1, 1, EVENTS.length), levels };
  }

  toMenu() {
    if (this.event || this.player.preset !== CAR_PRESETS[this.settings.car] || this.ais.length !== 3) {
      this.event = null;
      this.restoreField();
    }
    this.event = null;
    this.state = 'menu';
    this.audio.resume();
    this.hud.show(false);
    this.hud.clearEffects();
    this.placeGrid();
    this.showScreen('menu');
    this.updateMenuInfo();
  }

  togglePause() {
    if (this.state === 'racing' || this.state === 'countdown') {
      this.pausedFrom = this.state;
      this.state = 'paused';
      this.input.clear();
      this.showScreen('pause');
      this.audio.suspend();
    } else if (this.state === 'paused') {
      this.state = this.pausedFrom;
      this.showScreen(null);
      this.audio.resume();
      this.last = performance.now();
    }
  }

  /** Lap/checkpoint bookkeeping from the car's continuous progress along the track. */
  updateRace(car) {
    const L = this.track.length, r = car.race;
    let d = car.near.s - r.lastS;
    if (d < -L / 2) d += L; else if (d > L / 2) d -= L;
    r.progress += d;
    r.lastS = car.near.s;
    if (r.finished) return;
    while (r.progress >= r.lap * L + ((r.cp + 1) / CHECKPOINTS) * L) {
      r.cp++;
      const t = this.raceTime - r.lapStart;
      if (r.cp < CHECKPOINTS) {
        if (car === this.player) {
          const prev = r.splits[r.cp];
          if (prev != null) this.hud.split(`${t - prev < 0 ? '−' : '+'}${Math.abs(t - prev).toFixed(2)}`, t - prev < 0);
          r.splitsCur = r.splitsCur || [];
          r.splitsCur[r.cp] = t;
          this.audio.checkpoint();
        }
        continue;
      }
      // Lap complete
      r.lastLap = t;
      r.lap++;
      r.cp = 0;
      r.lapStart = this.raceTime;
      if (r.bestLap == null || t < r.bestLap) {
        r.bestLap = t;
        if (car === this.player) r.splits = (r.splitsCur || []).slice();
      }
      if (car === this.player) {
        r.splitsCur = [];
        if (this.bestLap == null || t < this.bestLap) {
          this.bestLap = t;
          this.newRecord = true;
          this.saveProgress();
          this.hud.message('NEW BEST LAP', 2, 'gold');
        } else if (r.lap === LAPS - 1) this.hud.message('FINAL LAP', 2);
        else if (r.lap < LAPS) this.hud.message(`LAP ${r.lap + 1}`, 1.5);
        this.audio.beep(true);
      }
      if (r.lap >= LAPS) {
        r.finished = true;
        r.finishTime = this.raceTime;
        if (car === this.player) this.finishRace();
        break;
      }
    }
  }

  standings() {
    return [...this.cars].sort((a, b) => {
      if (a.race.finished && b.race.finished) return a.race.finishTime - b.race.finishTime;
      if (a.race.finished) return -1;
      if (b.race.finished) return 1;
      return b.race.progress - a.race.progress;
    });
  }

  finishRace() {
    this.state = 'finished';
    const pos = this.standings().indexOf(this.player) + 1;
    this.recordResult(pos);
    this.hud.message(pos === 1 ? 'YOU WIN!' : `FINISHED P${pos}`, 3, pos === 1 ? 'gold' : '');
    this.player.ai = new AIDriver(this.player, this.track, 0.8);   // autopilot cool-down lap
    this.player.ai.offset = this.player.near.lat;
    setTimeout(() => { if (this.state === 'finished') this.showResults(); }, 3000);
  }

  /** Stars and saving for a championship event. */
  recordResult(place) {
    const r = this.player.race;
    this.lastResult = { place, time: r.finishTime, lap: r.bestLap, stars: 0, newBest: false };
    if (!this.event) return;
    const ev = this.event, key = this.eventIndex + 1;
    const stars = starsFor(ev, place, r.bestLap);
    const rec = this.progress.levels[key] || { stars: 0, time: 0, lap: 0 };
    this.lastResult.stars = stars;
    this.lastResult.newBest = !rec.time || r.finishTime < rec.time;
    this.progress.levels[key] = {
      stars: Math.max(rec.stars, stars),
      time: rec.time ? Math.min(rec.time, r.finishTime) : r.finishTime,
      lap: rec.lap ? Math.min(rec.lap, r.bestLap) : r.bestLap,
    };
    this.progress.unlocked = Math.max(this.progress.unlocked, Math.min(EVENTS.length, key + 1));
    this.saveProgress();
  }

  showResults() {
    const L = this.track.length;
    const rows = this.standings().map((car, i) => {
      let total = car.race.finishTime;
      let est = false;
      if (!car.race.finished) { // estimate the remaining time from its current pace
        const remain = LAPS * L - car.race.progress;
        total = this.raceTime + remain / Math.max(15, car.race.progress / Math.max(1, this.raceTime));
        est = true;
      }
      return `<tr class="${car === this.player ? 'me' : ''}"><td>${i + 1}</td><td><span class="dot" style="background:${car.color}"></span>${car.name}</td><td>${car.preset.name}</td><td>${fmtTime(car.race.bestLap)}</td><td>${est ? '~' : ''}${fmtTime(total)}</td></tr>`;
    }).join('');
    document.getElementById('results-body').innerHTML = rows;
    const pos = this.standings().indexOf(this.player) + 1;
    const solo = this.ais.length === 0;
    document.getElementById('results-title').textContent = solo ? 'Time Trial Complete' : pos === 1 ? 'Victory!' : `Finished P${pos}`;
    const ev = this.event, res = this.lastResult;
    document.getElementById('results-event').textContent = ev ? `EVENT ${this.eventIndex + 1} · ${ev.name.toUpperCase()}` : 'QUICK RACE';
    const starsEl = document.getElementById('results-stars');
    starsEl.hidden = !ev;
    starsEl.querySelectorAll('.star').forEach((st, i) => st.classList.toggle('on', !!res && i < res.stars));
    starsEl.setAttribute('aria-label', (res ? res.stars : 0) + ' of 3 stars');
    document.getElementById('results-goals').innerHTML = ev ? goalsFor(ev).map((g, k) => `<li class="${res && k < res.stars ? 'done' : ''}">★ ${g}</li>`).join('') : '';
    document.getElementById('next-event-btn').hidden = !ev || this.eventIndex >= EVENTS.length - 1 || this.progress.unlocked <= this.eventIndex + 1;
    document.getElementById('results-record').classList.toggle('hidden', !this.newRecord);
    this.resultsShown = true;
    this.hud.show(false);
    this.hud.clearEffects();
    this.showScreen('results');
    this.updateMenuInfo();
  }

  /* ---------------- Main loop ---------------- */
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.state === 'paused') {
      if (this.input.consume('KeyP') || this.input.consume('Escape')) this.togglePause();
      this.input.clearPressed();
      return;
    }
    this.clock += dt;

    if (this.state === 'menu' || (this.state === 'finished' && document.getElementById('results-screen').classList.contains('active'))) {
      this.menuTime += dt;
    }

    switch (this.state) {
      case 'menu': this.updateMenu(dt); break;
      case 'countdown': this.updateCountdown(dt); break;
      case 'racing':
      case 'finished': this.updateRacing(dt); break;
      default: break;
    }

    this.input.clearPressed();
    this.env.update(this.camera, this.player.group.position);
    this.renderer.render(this.scene, this.camera);
  }

  updateMenu(dt) {
    if (this.input.consume('Escape')) {
      const open = document.querySelector('.screen.active');
      if (open && open.id !== 'menu-screen') this.onAction('back');
    }
    const close = document.getElementById('carselect-screen').classList.contains('active');
    this.cameraCtl.orbit(dt, this.player, this.menuTime, close);
    // gentle idle engine burble in the menu once audio is unlocked
    this.player.physics.rpm = this.player.preset.idle + Math.sin(this.clock * 3) * 30;
    this.audio.update(this.player, null, 0, false);
    this.smoke.update(dt);
  }

  updateCountdown(dt) {
    const inp = this.input.read(dt);
    this.player.input = { throttle: inp.throttle, brake: 0, steer: inp.steer, handbrake: false };
    this.cars.forEach((c) => c.update(dt, { locked: true, freeRev: c === this.player }));

    this.countdown -= dt;
    const step = Math.ceil(this.countdown);
    if (step !== this.countStep) {
      this.countStep = step;
      if (step >= 1 && step <= 3) {
        this.hud.countdown(String(step));
        this.audio.beep(false);
        this.track.setStartLights(Math.round((4 - step) * 5 / 3), false);
      }
    }
    if (this.countdown <= 0) {
      this.state = 'racing';
      this.hud.countdown('GO!', true);
      this.audio.beep(true);
      this.track.setStartLights(5, true);
      this.raceTime = 0;
      this.cars.forEach((c) => { c.race.lapStart = 0; });
    }
    this.handleCommonKeys();
    this.cameraCtl.update(dt, this.player);
    this.hud.update(dt, this.hudData());
    this.audio.update(this.player, null, 0, true);
    this.skids.flush();
  }

  updateRacing(dt) {
    this.raceTime += dt;
    const finished = this.state === 'finished';
    const leader = this.standings()[0];

    // Player input (or autopilot after the flag)
    if (!this.player.ai) this.player.input = this.input.read(dt);
    for (const car of this.cars) {
      if (car.ai) {
        // light rubber-banding keeps the pack together
        let rubber = 1;
        if (!car.isPlayer && !finished) {
          const gap = (this.player.race.progress - car.race.progress) / this.track.length;
          rubber = clamp(1 + gap * 0.2, 0.95, 1.03);
        }
        car.ai.update(dt, this.cars, rubber);
      }
      car.update(dt, { locked: false });
      this.updateRace(car);
    }
    if (this.raceTime > 2.5) this.track.setStartLights(0, false);

    this.collideCars();
    this.handleImpacts();
    this.updateEffects(dt);
    this.handleCommonKeys();

    // Gear shift sounds for the player
    if (this.player.physics.shifted) this.audio.shift(this.player.physics.shifted === 'up');

    // Wrong way warning
    const p = this.player.physics;
    const facing = Math.sin(p.heading) * this.player.near.tx + Math.cos(p.heading) * this.player.near.tz;
    if (!finished && facing < -0.3 && p.speed > 4) {
      if (this.hud.msgTimer <= 0.2) this.hud.message('WRONG WAY', 0.6, 'warn');
    }

    this.cameraCtl.update(dt, this.player);
    if (!this.resultsShown) this.hud.update(dt, this.hudData());

    let nearest = null, nd = Infinity;
    for (const c of this.ais) {
      const d = Math.hypot(c.physics.x - p.x, c.physics.z - p.z);
      if (d < nd) { nd = d; nearest = c; }
    }
    this.audio.update(this.player, nearest, nd, true);
    void leader;
  }

  handleCommonKeys() {
    if (this.input.consume('KeyP') || this.input.consume('Escape')) { this.togglePause(); return; }
    if (this.input.consume('KeyC')) this.hud.cameraName(this.cameraCtl.next());
    if (this.input.consume('KeyR') && this.state === 'racing') {
      this.player.recover();
      this.cameraCtl.snap(this.player);
    }
  }

  hudData() {
    const order = this.standings();
    const r = this.player.race;
    return {
      player: this.player, cars: this.cars, order,
      position: order.indexOf(this.player) + 1, total: this.cars.length,
      lap: Math.min(r.lap + 1, LAPS),
      lapTime: this.state === 'countdown' ? 0 : (r.finished ? r.lastLap : this.raceTime - r.lapStart),
      lastLap: r.lastLap, bestLap: this.bestLap,
    };
  }

  /** Car-to-car collisions using two circles per car. */
  collideCars() {
    const R = 1.08, cars = this.cars;
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const A = cars[i].physics, B = cars[j].physics;
        if (Math.abs(A.x - B.x) > 7 || Math.abs(A.z - B.z) > 7) continue;
        const ca = this.circles(cars[i]), cb = this.circles(cars[j]);
        for (const a of ca) for (const b of cb) {
          let dx = a.x - b.x, dz = a.z - b.z;
          const dist = Math.hypot(dx, dz);
          if (dist >= R * 2 || dist < 1e-4) continue;
          dx /= dist; dz /= dist;
          const mA = cars[i].preset.mass, mB = cars[j].preset.mass;
          const pen = R * 2 - dist;
          const wA = mB / (mA + mB), wB = mA / (mA + mB);
          A.x += dx * pen * wA; A.z += dz * pen * wA;
          B.x -= dx * pen * wB; B.z -= dz * pen * wB;
          const vrel = (A.vx - B.vx) * dx + (A.vz - B.vz) * dz;
          if (vrel < 0) {
            const jImp = -(1 + 0.25) * vrel / (1 / mA + 1 / mB);
            A.vx += dx * jImp / mA; A.vz += dz * jImp / mA;
            B.vx -= dx * jImp / mB; B.vz -= dz * jImp / mB;
            // spin from off-centre hits: (r x J).y = rz*Jx - rx*Jz
            A.yawRate += (a.rz * dx * jImp - a.rx * dz * jImp) / cars[i].preset.inertia;
            B.yawRate += (b.rz * -dx * jImp - b.rx * -dz * jImp) / cars[j].preset.inertia;
            const hit = -vrel;
            cars[i].impact = Math.max(cars[i].impact, hit);
            cars[j].impact = Math.max(cars[j].impact, hit);
          }
        }
      }
    }
  }

  circles(car) {
    const p = car.physics, o = car.preset.body.L * 0.27;
    const sh = Math.sin(p.heading), ch = Math.cos(p.heading);
    return [
      { x: p.x + sh * o, z: p.z + ch * o, rx: sh * o, rz: ch * o },
      { x: p.x - sh * o, z: p.z - ch * o, rx: -sh * o, rz: -ch * o },
    ];
  }

  handleImpacts() {
    for (const car of this.cars) {
      if (car.impact > 2.5) {
        if (car === this.player) {
          this.audio.crash(car.impact);
          if (!REDUCE_MOTION) this.cameraCtl.addShake(clamp(car.impact / 10, 0.2, 1));
        } else {
          const d = Math.hypot(car.physics.x - this.player.physics.x, car.physics.z - this.player.physics.z);
          if (d < 60) this.audio.crash(car.impact * (1 - d / 60) * 0.6);
        }
      }
      car.impact = 0;
    }
  }

  /** Tyre smoke and skid marks for every car. */
  updateEffects(dt) {
    for (const car of this.cars) {
      const p = car.physics;
      const slide = Math.max(0, p.slipR - 1.8) / 4 + p.spinR + p.lockF * 0.7 + (p.handbrake && p.speed > 4 ? 0.6 : 0);
      const onRoad = car.surface === 'road' || car.surface === 'curb';
      const active = p.speed > 2.5 && (slide > 0.3 || (!onRoad && p.speed > 6));
      car.rearContacts(this.tmpA, this.tmpB);
      const wheels = [this.tmpA, this.tmpB];

      if (active) {
        car.smokeAcc += dt * (onRoad ? clamp(slide, 0, 2) * 28 : clamp(p.speed / 20, 0, 1) * 14);
        while (car.smokeAcc >= 1) {
          car.smokeAcc -= 1;
          const w = wheels[Math.random() < 0.5 ? 0 : 1];
          const y = baseElevation(w.x, w.z);
          this.smoke.spawn(w.x, y, w.z, onRoad ? '#e8e8ea' : '#9a7d55', p.vx, p.vz, onRoad ? 0.32 : 0.28);
        }
      }
      // Skid marks (rubber on tarmac only)
      for (let k = 0; k < 2; k++) {
        const w = wheels[k];
        if (active && onRoad && slide > 0.45) {
          const last = car.lastMarks[k];
          if (last) {
            if (Math.hypot(w.x - last.x, w.z - last.z) > 0.35) {
              this.skids.add(last.x, last.z, w.x, w.z, 0.12);
              last.x = w.x; last.z = w.z;
            }
          } else car.lastMarks[k] = { x: w.x, z: w.z };
        } else car.lastMarks[k] = null;
      }
    }
    this.smoke.update(dt);
    this.skids.flush();
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.hud.resize();
  }
}

/* =========================================================
   Boot
   ========================================================= */
window.addEventListener('DOMContentLoaded', () => {
  const txt = document.getElementById('loading-text');
  if (!window.THREE) {
    txt.textContent = 'Could not load Three.js (lib/three.min.js is missing).';
    return;
  }
  const game = new Game();
  window.game = game;
  game.boot().catch((err) => {
    console.error(err);
    txt.textContent = 'Failed to start: ' + (err && err.message ? err.message : err) + ' (WebGL is required)';
  });
});
