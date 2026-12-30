/* =========================================================
   54 · GARAGE ENCORE: game.js
   A rhythm game: hold the fret, strum on the beat.
   Plain JavaScript and canvas, no libraries, no audio files.
   Every song here was written for this game.

   Sections: songs → helpers and sound → reading a chart
             → strumming, holding, scoring → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'garage-encore', font: '"Arial Narrow", "Roboto Condensed", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Songs. A riff is a list of bars, four beats each, split by |.
     1 2 3 4  a note on that fret (one beat)     13  two frets at once
     /  after a note: half a beat                :2  two beats
     .  a rest        ./  half a rest
   A note of two beats or more is a HOLD note.
   order: which riffs are played · roots: the bass note of each bar (MIDI)
   scale: semitones above the root for frets 1-4
   bpm: beats per minute · fall: seconds a note is visible · drums: 0 to 2
   --------------------------------------------------------- */
const MINOR = [12, 15, 17, 19];
const MAJOR = [12, 16, 19, 21];

const LEVELS = [
  { name: 'First Chord', text: 'Hold a fret (A or S), then strum with Space when the pick reaches the line. On a touch screen just tap the pad.',
    bpm: 84, fall: 2.3, drums: 0, scale: MAJOR, roots: [40, 45], order: 'AABA', riffs: {
      A: '1 . 1 . | 2 . 2 .', B: '1 1 2 . | 2 2 1 .' } },
  { name: 'Three Strings', text: 'The third fret (D) joins in.',
    bpm: 92, fall: 2.2, drums: 1, scale: MINOR, roots: [45, 43, 41, 43], order: 'AABA', riffs: {
      A: '1 2 3 . | 3 2 1 . | 1 . 2 . | 3 3 2 .', B: '3 . 3 2 | 1 . 1 2 | 3 2 1 2 | 1 . . .' } },
  { name: 'Let It Ring', text: 'Long picks are hold notes: strum, then keep the fret held until the cable ends.',
    bpm: 90, fall: 2.2, drums: 1, scale: MAJOR, roots: [43, 38, 40, 36], order: 'AABA', riffs: {
      A: '1:2 2:2 | 3:4 | 2 2 3:2 | 1:3 .', B: '3:2 1:2 | 2:3 . | 1 2 3 . | 2:4' } },
  { name: 'Fourth Finger', text: 'All four frets now (F is the last one).',
    bpm: 100, fall: 2.1, drums: 1, scale: MINOR, roots: [40, 40, 43, 45], order: 'AABAB', riffs: {
      A: '1 2 3 4 | 4 . 3 . | 2 3 4 2 | 1:2 . .', B: '4 3 4 . | 2 1 2 . | 3 4 3 2 | 1 . 4:2' } },
  { name: 'Double Time', text: 'Picks with small flags come twice as fast.',
    bpm: 104, fall: 2, drums: 2, scale: MINOR, roots: [38, 38, 41, 43], order: 'AABAB', riffs: {
      A: '1/ 1/ 2 3 . | 3/ 3/ 2 1 . | 2/ 3/ 4/ 3/ 2 . | 1:2 . .', B: '4 3/ 2/ 3 . | 2 1/ 2/ 3 . | 4/ 4/ 3/ 3/ 2/ 2/ 1 | 2:3 .' } },
  { name: 'Power Chords', text: 'Two picks side by side: hold both frets, strum once.',
    bpm: 108, fall: 2, drums: 2, scale: MAJOR, roots: [40, 45, 47, 45], order: 'AABAAB', riffs: {
      A: '12 . 12 . | 23 . 23 . | 1 2 3 . | 34:2 . .', B: '12 12 . 23 | 23 . 34 . | 4 3 2 1 | 12:3 .' } },
  { name: 'Rust and Rhythm', text: 'Quick runs, chords and a few long ones.',
    bpm: 116, fall: 1.9, drums: 2, scale: MINOR, roots: [45, 41, 43, 40], order: 'AABAABA', riffs: {
      A: '1/ 2/ 3 13 . | 4/ 3/ 2 24 . | 3 2/ 1/ 2 3 | 4:3 .', B: '14 . 3/ 2/ 3 | 24 . 2/ 1/ 2 | 13/ 13/ . 24/ 24/ . | 3:2 1:2' } },
  { name: 'Late Night Jam', text: 'Notes between the beats. Listen to the drums.',
    bpm: 120, fall: 1.85, drums: 2, scale: MINOR, roots: [38, 45, 43, 36], order: 'ABABCAB', riffs: {
      A: './ 2/ ./ 3/ 4 3/ 2/ | 1 ./ 2/ 3:2 | ./ 4/ ./ 3/ 2 1/ 2/ | 3:3 .', B: '12/ ./ 12/ ./ 3 4 | 4/ 3/ 2/ 1/ 2:2 | 23/ ./ 23/ ./ 4 2 | 1:4', C: '4:2 3:2 | 2:2 1:2 | 34 . 23 . | 12:3 .' } },
  { name: 'Sold Out', text: 'The whole street is listening. Keep the streak alive.',
    bpm: 128, fall: 1.75, drums: 2, scale: MAJOR, roots: [40, 47, 45, 43], order: 'ABABCABA', riffs: {
      A: '1/ 3/ 2/ 4/ 3 24 | 13/ 13/ 2 3/ 2/ 1 | 4/ 3/ 2/ 3/ 4 14 | 2:3 .', B: '34 34/ 34/ 2/ 1/ 2 | 23 23/ 23/ 1/ 2/ 3 | 4 1/ 4/ 2 3 | 1:2 13:2', C: '4/ 4/ 3/ 3/ 2/ 2/ 1/ 1/ | 2:4 | 1/ 2/ 3/ 4/ 14 14 | 24:3 .' } },
  { name: 'The Encore', text: 'One more song! Everything you have learned, loud and fast.',
    bpm: 138, fall: 1.65, drums: 2, scale: MINOR, roots: [40, 43, 45, 47], order: 'ABABCCABAB', riffs: {
      A: '1/ 1/ 3/ 1/ 4/ 1/ 3 | 2/ 2/ 4/ 2/ 34 . | 4/ 3/ 2/ 1/ 2/ 3/ 4 | 14:3 .', B: '13 ./ 13/ 24 ./ 24/ | 3/ 4/ 3/ 2/ 1:2 | 12/ 12/ 23/ 23/ 34 . | 4:2 2:2', C: '4 2/ 3/ 4 2/ 3/ | 1:2 3/ 2/ 1 | 24/ ./ 13/ ./ 24 13 | 34:4' } },
];
const EXTRA = null;
const starRules = () => ['Finish the song with the crowd still there', 'Hit 80% of the notes', 'Hit 95% of the notes'];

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

  /** An electric string: two slightly detuned saws through a closing filter. */
  guitar(midi, dur) {
    if (!this.ctx || !this.on || game.silent) return;
    const t = this.ctx.currentTime;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3200, t);
    f.frequency.exponentialRampToValueAtTime(700, t + dur + 0.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.13, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
    f.connect(g).connect(this.master);
    for (const detune of [-6, 6]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      osc.detune.value = detune;
      osc.connect(f);
      osc.start(t);
      osc.stop(t + dur + 0.3);
    }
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
   Reading a chart: text → notes { time, lanes, hold, state }
   --------------------------------------------------------- */
function parseRiff(text) {
  return text.split('|').map((bar) => bar.trim().split(/\s+/).map((token) => {
    const m = /^(\.|[1-4]{1,2})(\/|:[234])?$/.exec(token);
    if (!m) throw new Error('bad note ' + token);
    const beats = !m[2] ? 1 : m[2] === '/' ? 0.5 : Number(m[2].slice(1));
    return { lanes: m[1] === '.' ? [] : [...m[1]].map((d) => Number(d) - 1), beats };
  }));
}

/** The whole song: the notes to play and the drums and bass that go with them. */
function buildSong(level) {
  const beat = 60 / level.bpm;
  const lead = Math.max(4 * beat, level.fall + 0.4);      // time for the count-in
  const notes = [];
  const band = [];
  for (let i = 4; i >= 1; i--) band.push({ time: lead - i * beat, kind: 'stick' });
  const bars = [...level.order].flatMap((name) => parseRiff(level.riffs[name]));
  bars.forEach((bar, b) => {
    const start = lead + b * 4 * beat;
    const root = level.roots[b % level.roots.length];
    for (let q = 0; q < 4; q++) {
      const t = start + q * beat;
      band.push({ time: t, kind: q % 2 ? 'snare' : 'kick' });
      if (q % 2 === 0) band.push({ time: t, kind: 'bass', midi: root });
      if (level.drums > 0) band.push({ time: t, kind: 'hat' });
      if (level.drums > 1) band.push({ time: t + beat / 2, kind: 'hat' });
    }
    let at = 0;
    for (const n of bar) {
      if (n.lanes.length) {
        notes.push({
          time: start + at * beat, lanes: n.lanes, state: 'waiting', tapped: [],
          hold: n.beats >= 2 ? (n.beats - 0.5) * beat : 0, half: n.beats === 0.5,
          midis: n.lanes.map((l) => root + level.scale[l]),
        });
      }
      at += n.beats;
    }
  });
  band.sort((a, b) => a.time - b.time);
  return { beat, lead, notes, band, end: lead + bars.length * 4 * beat + 1.2 };
}

/* ---------------------------------------------------------
   Strumming, holding and scoring
   --------------------------------------------------------- */
const WINDOW = 0.15;             // seconds early or late that still count
const PERFECT = 0.06;
const FRET_COLORS = ['#ff5d52', '#ffc43d', '#2ec4b6', '#a98bff'];
const FRET_KEYS = { a: 0, s: 1, d: 2, f: 3, 1: 0, 2: 1, 3: 2, 4: 3 };
const fretKeys = [false, false, false, false];
const touches = new Map();       // pointer id → fret, for fingers and the mouse
let S = null;

const held = (lane) => fretKeys[lane] || [...touches.values()].includes(lane);

function setupLevel(level) {
  const song = buildSong(level);
  S = {
    level, song, notes: song.notes, time: 0, band: 0, crowd: 60, score: 0, streak: 0, best: 0,
    hits: 0, perfect: 0, holding: null, flash: [0, 0, 0, 0], say: '', sayFor: 0, strumFlash: 0,
  };
}

const multiplier = () => Math.min(4, 1 + Math.floor(S.streak / 10));
const accuracy = () => (S.notes.length ? S.hits / S.notes.length : 0);
const starsFor = (acc) => (acc >= 0.95 ? 3 : acc >= 0.8 ? 2 : 1);

function judge(word, seconds = 0.5) { S.say = word; S.sayFor = seconds; }

/** Notes close enough to the line to be played now, earliest first. */
const reachable = () => S.notes.filter((n) => n.state === 'waiting' && Math.abs(n.time - S.time) <= WINDOW);

/** Do the held frets fit this note? For one note, extra LOWER frets may stay down, like on a real neck. */
function fretsFit(note) {
  const down = [0, 1, 2, 3].filter(held);
  if (note.lanes.length === 1) return down.length > 0 && down[down.length - 1] === note.lanes[0];
  return down.length === note.lanes.length && note.lanes.every((l) => down.includes(l));
}

/** The strum keys: plays the note whose frets are held. */
function strum() {
  S.strumFlash = 0.15;
  const note = reachable().find(fretsFit);
  if (note) hit(note); else clank();
}

/** Touch and mouse: tapping a pad is fret and strum in one. Chords need both pads. */
function tapLane(lane) {
  S.flash[lane] = 0.18;
  const note = reachable().find((n) => n.lanes.includes(lane) && !n.tapped.includes(lane));
  if (!note) { clank(); return; }
  note.tapped.push(lane);
  if (note.tapped.length === note.lanes.length) hit(note);
}

function hit(note) {
  const off = Math.abs(note.time - S.time);
  note.state = 'hit';
  S.hits++;
  S.streak++;
  S.best = Math.max(S.best, S.streak);
  S.crowd = Math.min(100, S.crowd + 3);
  const perfect = off <= PERFECT;
  if (perfect) S.perfect++;
  S.score += (perfect ? 80 : 50) * note.lanes.length * multiplier();
  judge(perfect ? 'Perfect!' : 'Good');
  if (note.hold) S.holding = note;
  for (const l of note.lanes) {
    S.flash[l] = 0.2;
    burst(laneX(l), LINE_Y, FRET_COLORS[l], perfect ? 12 : 7, 160, 4);
  }
  for (const m of note.midis) sound.guitar(m, note.hold || 0.3);
}

/** A strum that hits nothing. */
function clank() {
  S.streak = 0;
  S.holding = null;
  S.crowd -= 3;
  judge('Clank');
  sound.noise(0.08, 0.2, 500);
  checkCrowd();
}

function miss(note) {
  note.state = 'missed';
  S.streak = 0;
  S.crowd -= 7;
  judge('Missed');
  checkCrowd();
}

function checkCrowd() {
  if (S.crowd > 0 || game.state !== 'playing') return;
  S.crowd = 0;
  endLevel({ stars: 0, score: S.score, title: 'The crowd went home', reason: `${S.hits} of ${S.notes.length} notes hit` });
}

const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);

function playBand(e) {
  if (e.kind === 'kick') sound.tone(130, 0.14, 'sine', 0.35, 45);
  else if (e.kind === 'snare') sound.noise(0.1, 0.14, 2500);
  else if (e.kind === 'hat') sound.noise(0.025, 0.05, 9000);
  else if (e.kind === 'stick') sound.tone(1200, 0.04, 'square', 0.08);
  else sound.tone(freq(e.midi), S.song.beat * 1.6, 'triangle', 0.22);
}

function updateGame(dt) {
  S.time += dt;
  for (let i = 0; i < 4; i++) S.flash[i] = Math.max(0, S.flash[i] - dt);
  S.sayFor = Math.max(0, S.sayFor - dt);
  S.strumFlash = Math.max(0, S.strumFlash - dt);
  const band = S.song.band;
  while (S.band < band.length && band[S.band].time <= S.time) playBand(band[S.band++]);

  const h = S.holding;
  if (h) {
    if (!h.lanes.every(held)) S.holding = null;                 // let go early: the note just stops
    else {
      S.score += dt * 90 * h.lanes.length * multiplier();
      if (S.time >= h.time + h.hold) { S.holding = null; h.state = 'done'; judge('Sustained!'); }
    }
  }
  for (const n of S.notes) {
    if (game.state !== 'playing') return;
    if (n.state === 'waiting' && S.time - n.time > WINDOW) miss(n);
  }
  if (game.state === 'playing' && S.time >= S.song.end) {
    const acc = accuracy();
    endLevel({ stars: starsFor(acc), score: S.score, title: 'Encore!', reason: `${Math.floor(acc * 100)}% of the notes · longest streak ${S.best}` });
  }
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (!(key in FRET_KEYS)) return false;
  fretKeys[FRET_KEYS[key]] = true;
  return true;
}
document.addEventListener('keyup', (e) => {
  const lane = FRET_KEYS[e.key.toLowerCase()];
  if (lane !== undefined) fretKeys[lane] = false;
});
function onPress(action) { if (action === 'fire' || action === 'up' || action === 'down') strum(); }
function onRelease() { fretKeys.fill(false); touches.clear(); }
const padAt = (x) => clamp(Math.floor((x - (W / 2 - 2 * SPREAD)) / SPREAD), 0, 3);
function onPointer(type, x, y, kind, id) {
  if (type === 'down') { const lane = padAt(x); touches.set(id, lane); tapLane(lane); }
  else if (type === 'up') touches.delete(id);
}

const hudValues = () => [['Score', Math.floor(S.score)], ['Streak', S.streak], ['Power', '×' + multiplier()], ['Hit', `${S.hits}/${S.notes.length}`]];

/* ---------------------------------------------------------
   Drawing: a note highway running into the garage
   --------------------------------------------------------- */
const HORIZON = 150;
const LINE_Y = 600;
const SPREAD = 104;              // distance between frets at the line
const laneX = (lane) => W / 2 + (lane - 1.5) * SPREAD;

/** p is 0 where a note appears and 1 at the line. Far things are small and slow. */
function project(p) {
  const s = 0.3 / (1 - 0.7 * Math.min(p, 1.2));
  return { s, y: HORIZON + (LINE_Y - HORIZON) * (s - 0.3) / 0.7 };
}
const atLane = (lane, s) => W / 2 + (lane - 1.5) * SPREAD * s;
const progressOf = (time) => 1 - (time - S.time) / S.level.fall;

function drawRoom(c, time) {
  c.fillStyle = '#4a2c2a';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#5c3633';
  for (let row = 0; row * 22 < H; row++) for (let x = -(row % 2) * 30; x < W; x += 60) c.fillRect(x + 2, row * 22 + 2, 56, 18);
  // The rolling door, half open onto the night
  c.fillStyle = '#1b2140'; c.fillRect(90, 40, 300, 112);
  c.fillStyle = '#ffe9a8';
  for (let i = 0; i < 14; i++) c.fillRect(100 + (i * 89) % 280, 96 + (i * 31) % 48, 2, 2);
  c.fillStyle = '#8d99a6';
  for (let i = 0; i < 3; i++) { c.fillRect(90, 40 + i * 16, 300, 14); }
  // Listeners at the door: more of them when the crowd meter is high
  const fans = Math.ceil((S ? S.crowd : 60) / 12);
  for (let i = 0; i < fans; i++) {
    const x = 108 + (i * 137) % 264;
    const hop = reduceMotion || !S ? 0 : Math.abs(Math.sin(time * Math.PI / S.song.beat + i)) * 5;
    c.fillStyle = '#0d1024';
    circle(c, x, 130 - hop, 9); c.fill();
    c.fillRect(x - 10, 138 - hop, 20, 16 + hop);
  }
  // Amps on both sides
  for (const x of [8, W - 78]) {
    c.fillStyle = '#17141a'; roundRect(c, x, 80, 70, 100, 6); c.fill();
    const thump = !reduceMotion && S && S.time > S.song.lead ? Math.max(0, 1 - ((S.time - S.song.lead) % S.song.beat) * 6) * 3 : 0;
    for (const y of [108, 150]) {
      c.fillStyle = '#3a3540'; circle(c, x + 35, y, 19 + thump); c.fill();
      c.fillStyle = '#0b090d'; circle(c, x + 35, y, 7); c.fill();
    }
  }
}

function drawPick(c, x, y, s, color, note) {
  c.save();
  c.translate(x, y);
  c.scale(s, s * 0.8);
  c.fillStyle = color;
  c.strokeStyle = '#fff';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(0, 34);
  c.bezierCurveTo(-52, -6, -40, -34, 0, -30);
  c.bezierCurveTo(40, -34, 52, -6, 0, 34);
  c.fill(); c.stroke();
  c.fillStyle = '#fff';
  circle(c, 0, -6, 9); c.fill();
  if (note.half) { c.fillRect(-26, -46, 52, 8); }        // flag: a quick note
  c.restore();
}

function drawGame(c, time) {
  drawRoom(c, time);
  // The highway
  const far = project(0), near = project(1.2);
  c.fillStyle = '#23201f';
  c.beginPath();
  c.moveTo(atLane(-0.6, far.s), far.y); c.lineTo(atLane(3.6, far.s), far.y);
  c.lineTo(atLane(3.6, near.s), near.y); c.lineTo(atLane(-0.6, near.s), near.y);
  c.fill();
  c.lineWidth = 2;
  for (let l = 0; l < 4; l++) {
    c.strokeStyle = 'rgba(255,255,255,.18)';
    c.beginPath(); c.moveTo(atLane(l, far.s), far.y); c.lineTo(atLane(l, near.s), near.y); c.stroke();
  }
  // Beat lines
  const beat = S.song.beat;
  const first = Math.ceil((S.time - S.song.lead) / beat);
  for (let k = first - 1; k < first + S.level.fall / beat + 1; k++) {
    const p = progressOf(S.song.lead + k * beat);
    if (p < 0 || p > 1.15) continue;
    const q = project(p);
    c.strokeStyle = k % 4 ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.3)';
    c.beginPath(); c.moveTo(atLane(-0.6, q.s), q.y); c.lineTo(atLane(3.6, q.s), q.y); c.stroke();
  }
  // The strum line
  c.strokeStyle = S.strumFlash > 0 ? '#fff' : '#f3d9b1';
  c.lineWidth = S.strumFlash > 0 ? 8 : 4;
  c.beginPath(); c.moveTo(atLane(-0.6, 1), LINE_Y); c.lineTo(atLane(3.6, 1), LINE_Y); c.stroke();

  // Notes, far ones first
  for (let i = S.notes.length - 1; i >= 0; i--) {
    const n = S.notes[i];
    const ringing = S.holding === n;
    if (n.state === 'done' || (n.state === 'hit' && !ringing)) continue;
    const head = ringing ? 1 : progressOf(n.time);
    const tail = progressOf(n.time + n.hold);
    if (head < 0 || tail > 1.18) continue;
    const color = (l) => (n.state === 'missed' ? '#6b6668' : FRET_COLORS[l]);
    for (const l of n.lanes) {
      if (n.hold) {
        const a = project(Math.max(0, tail)), b = project(Math.min(1.15, head));
        c.strokeStyle = color(l); c.lineCap = 'round';
        c.globalAlpha = ringing ? 1 : 0.65;
        c.lineWidth = 16 * b.s;
        c.beginPath(); c.moveTo(atLane(l, b.s), b.y); c.lineTo(atLane(l, a.s), a.y); c.stroke();
        c.globalAlpha = 1;
      }
    }
    const q = project(head);
    if (n.lanes.length > 1) {
      c.strokeStyle = '#fff'; c.lineWidth = 8 * q.s;
      c.beginPath(); c.moveTo(atLane(n.lanes[0], q.s), q.y); c.lineTo(atLane(n.lanes[1], q.s), q.y); c.stroke();
    }
    for (const l of n.lanes) drawPick(c, atLane(l, q.s), q.y, q.s, color(l), n);
  }

  // Fret pads: tap them, or see which keys you hold
  for (let l = 0; l < 4; l++) {
    const on = held(l) || S.flash[l] > 0;
    c.fillStyle = on ? FRET_COLORS[l] : '#17141a';
    roundRect(c, laneX(l) - 46, LINE_Y + 34, 92, 74, 18); c.fill();
    c.strokeStyle = FRET_COLORS[l]; c.lineWidth = 4; c.stroke();
    c.fillStyle = on ? '#17141a' : '#f7ead7';
    c.font = 'bold 28px ' + INFO.font; c.textAlign = 'center';
    c.fillText('ASDF'[l], laneX(l), LINE_Y + 81);
  }

  // Crowd meter
  c.fillStyle = '#17141a'; roundRect(c, 12, 10, W - 24, 22, 11); c.fill();
  c.fillStyle = S.crowd > 60 ? '#2ec4b6' : S.crowd > 30 ? '#ffc43d' : '#ff5d52';
  if (S.crowd > 0) { roundRect(c, 15, 13, (W - 30) * S.crowd / 100, 16, 8); c.fill(); }
  c.fillStyle = '#fff'; c.font = 'bold 13px ' + INFO.font; c.textAlign = 'center';
  c.fillText('CROWD', W / 2, 26);

  if (S.sayFor > 0) {
    c.font = 'italic bold 30px ' + INFO.font; c.fillStyle = '#fff6df';
    c.fillText(S.say, W / 2, 215);
  }
  const count = Math.ceil((S.song.lead - S.time) / beat);
  if (count >= 1 && count <= 4) {
    c.font = 'bold 76px ' + INFO.font; c.fillStyle = '#ffc43d';
    c.fillText(String(count), W / 2, 330);
  }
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
const keys = { left: false, right: false, up: false, down: false, fire: false };
const KEY_MAP = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
  ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ' ': 'fire', Enter: 'fire',
};

function releaseControls() {
  for (const k in keys) keys[k] = false;
  onRelease();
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
  onPointer(type, (e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H, e.pointerType, e.pointerId);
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
