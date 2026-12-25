/* =========================================================
   20 · LANTERN KEYS: game.js
   A rhythm game: tap floating lanterns in time with the music.
   Plain JavaScript and canvas, no libraries, no audio files.

   Sections: songs → helpers and sound → reading a song
             → timing and scoring → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'lantern-keys', font: '"Trebuchet MS", "Segoe UI", sans-serif' };

/* ---------------------------------------------------------
   Songs: old melodies that belong to everyone (public domain).
   "C4" is a note of one beat, "C4:2" lasts two beats, "-" is a rest.
   bpm: beats per minute · fall: seconds a lantern is visible
   doubles: every n-th beat has two lanterns · speedUp: final speed ÷ first speed
   --------------------------------------------------------- */
const TWINKLE = 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 ';
const ODE = 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 ';
const ELISE = 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4:3 C4 E4 A4 B4:3 E4 G#4 B4 C5:3 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4:3 C4 E4 A4 B4:3 E4 C5 B4 A4:3 ';
const KING = 'B3 C#4 D4 E4 F#4 D4 F#4:2 F4 C#4 F4:2 E4 C4 E4:2 B3 C#4 D4 E4 F#4 D4 F#4 B4 A4 F#4 D4 F#4 A4:4 ';
const KING_HIGH = 'B4 C#5 D5 E5 F#5 D5 F#5:2 F5 C#5 F5:2 E5 C5 E5:2 B4 C#5 D5 E5 F#5 D5 F#5 B5 A5 F#5 D5 F#5 A5:4 ';

const LEVELS = [
  { name: 'Twinkle, Twinkle', text: 'A French nursery tune. Tap each lantern as it reaches the line.', bpm: 88, fall: 2.2,
    song: TWINKLE + 'G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 ' + TWINKLE },
  { name: 'Brother John', text: 'Frère Jacques: watch for the quick notes when the bells ring.', bpm: 96, fall: 2.1,
    song: 'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4:2 E4 F4 G4:2 G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 C4 G3 C4:2 C4 G3 C4:2' },
  { name: 'Ode to Joy', text: "Beethoven's most famous theme.", bpm: 112, fall: 2,
    song: ODE + 'E4:1.5 D4:.5 D4:2 ' + ODE + 'D4:1.5 C4:.5 C4:2 D4 D4 E4 C4 D4 E4:.5 F4:.5 E4 C4 D4 E4:.5 F4:.5 E4 D4 C4 D4 G3:2 ' + ODE + 'D4:1.5 C4:.5 C4:2' },
  { name: 'Sleigh Bells', text: 'Jingle Bells, by James Pierpont. Two lanterns together on some beats!', bpm: 126, fall: 1.9, doubles: 8,
    song: 'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 E4 D4 D4 E4 D4:2 G4:2 E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 G4 G4 F4 D4 C4:4' },
  { name: 'The Saints', text: 'When the Saints Go Marching In: the notes start off the beat.', bpm: 144, fall: 1.8, doubles: 4,
    song: '- C4 E4 F4 G4:4 - C4 E4 F4 G4:4 - C4 E4 F4 G4:2 E4:2 C4:2 E4:2 D4:4 - E4 E4 D4 C4:3 C4 E4:2 G4 G4 G4 F4:3 - E4 F4 G4:2 E4:2 C4:2 D4:2 C4:4' },
  { name: 'Greensleeves', text: 'An English song in three-time, over 400 years old.', bpm: 138, fall: 1.7,
    song: 'A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:2 A4 A4:1.5 G#4:.5 A4 B4:2 G#4 E4:2 A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:1.5 B4:.5 A4 G#4:1.5 F#4:.5 G#4 A4:3 A4:3 ' +
      'G5:3 G5:1.5 F#5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:2 A4 A4:1.5 G#4:.5 A4 B4:2 G#4 E4:3 G5:3 G5:1.5 F#5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:1.5 B4:.5 A4 G#4:1.5 F#4:.5 G#4 A4:3' },
  { name: 'Minuet in G', text: 'A dance by Christian Petzold, with lots of quick runs.', bpm: 122, fall: 1.6,
    song: 'D5 G4:.5 A4:.5 B4:.5 C5:.5 D5 G4 G4 E5 C5:.5 D5:.5 E5:.5 F#5:.5 G5 G4 G4 C5 D5:.5 C5:.5 B4:.5 A4:.5 B4 C5:.5 B4:.5 A4:.5 G4:.5 F#4 G4:.5 A4:.5 B4:.5 G4:.5 A4:3 ' +
      'D5 G4:.5 A4:.5 B4:.5 C5:.5 D5 G4 G4 E5 C5:.5 D5:.5 E5:.5 F#5:.5 G5 G4 G4 C5 D5:.5 C5:.5 B4:.5 A4:.5 B4 C5:.5 B4:.5 A4:.5 G4:.5 A4 B4:.5 A4:.5 G4:.5 F#4:.5 G4:3' },
  { name: 'For Elise', text: "Beethoven's little piano piece. Keep a light touch.", bpm: 250, fall: 1.5,
    song: ELISE + 'B4 C5 D5 E5:3 G4 F5 E5 D5:3 F4 E5 D5 C5:3 E4 D5 C5 B4:4 - ' + ELISE },
  { name: 'Canon in D', text: "Pachelbel's canon begins slowly… and then the river speeds up.", bpm: 108, fall: 1.4, doubles: 4,
    song: 'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 A5 F#5:.5 G5:.5 A5 F#5:.5 G5:.5 A5:.5 A4:.5 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:.5 G5:.5 F#5 D5:.5 E5:.5 F#5 F#4:.5 G4:.5 A4:.5 B4:.5 A4:.5 G4:.5 A4:.5 F#4:.5 G4:.5 A4:.5 ' +
      'G4 B4:.5 A4:.5 G4 F#4:.5 E4:.5 F#4:.5 E4:.5 D4:.5 E4:.5 F#4:.5 G4:.5 A4:.5 B4:.5 G4 B4:.5 A4:.5 B4 C#5:.5 D5:.5 A4:.5 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:.5 G5:.5 A5:.5 F#5:4' },
  { name: 'The Mountain King', text: "Grieg's troll dance starts on tiptoe and gets faster, and faster, and faster!", bpm: 190, fall: 1.4, speedUp: 1.75, doubles: 8,
    song: KING + KING + KING_HIGH + KING_HIGH + 'B4:4' },
];
const EXTRA = null;
const starRules = () => ['Reach the end of the song', '75% accuracy or better', '92% accuracy or better'];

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
   Reading a song: text → a list of { time, lane, midi }
   --------------------------------------------------------- */
const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C4" → 60, "F#5" → 78. Every step is one piano key. */
function noteToMidi(name) {
  const sharp = name[1] === '#' ? 1 : 0;
  return 12 * (Number(name.slice(1 + sharp)) + 1) + SEMITONE[name[0]] + sharp;
}
const midiToHz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function readSong(level) {
  const tokens = level.song.trim().split(/\s+/).map((t) => {
    const [name, beats] = t.split(':');
    return { midi: name === '-' ? 0 : noteToMidi(name), beats: beats ? Number(beats) : 1 };
  });
  const totalBeats = tokens.reduce((sum, t) => sum + t.beats, 0);

  // Low notes go left, high notes go right
  const pitches = [...new Set(tokens.filter((t) => t.midi).map((t) => t.midi))].sort((a, b) => a - b);
  const notes = [];
  const beatTimes = [];
  let time = 0;
  let beat = 0;
  let previous = null;
  let nextTick = 0;
  for (const t of tokens) {
    // Seconds per beat; with speedUp the music gets faster little by little
    const speed = lerp(1, level.speedUp || 1, beat / totalBeats);
    const beatLength = 60 / level.bpm / speed;
    while (nextTick < beat + t.beats) { beatTimes.push(time + (nextTick - beat) * beatLength); nextTick++; }
    if (t.midi) {
      let lane = Math.floor(pitches.indexOf(t.midi) * 4 / pitches.length);
      // A different note should be in a different lane, so you can see the melody move
      if (previous && previous.midi !== t.midi && previous.lane === lane) {
        const way = t.midi > previous.midi ? 1 : -1;
        lane = lane + way < 0 || lane + way > 3 ? lane - way : lane + way;
      }
      const note = { time, lane, midi: t.midi, state: 'waiting' };
      notes.push(note);
      if (level.doubles && beat % level.doubles === 0 && t.beats >= 1) {
        notes.push({ time, lane: (lane + 2) % 4, midi: t.midi - 12, state: 'waiting' });
      }
      previous = note;
    }
    time += t.beats * beatLength;
    beat += t.beats;
  }
  return { notes, beatTimes, length: time };
}

/* ---------------------------------------------------------
   Timing and scoring
   --------------------------------------------------------- */
const LEAD_IN = 2.5;           // seconds before the first note
const PERFECT = 0.06;          // ± seconds
const GOOD = 0.14;
const LINE_Y = 590;            // where a lantern must be tapped
let S = null;

function setupLevel(level) {
  const { notes, beatTimes, length } = readSong(level);
  S = {
    level, notes, beatTimes, length, time: -LEAD_IN, tick: 0, light: 100, score: 0,
    combo: 0, bestCombo: 0, perfect: 0, good: 0, missed: 0, flash: [0, 0, 0, 0], word: '', wordTime: 0,
  };
}

/** Perfect counts fully, good counts 60%, a miss counts nothing. */
function accuracy() {
  const done = S.perfect + S.good + S.missed;
  return done ? (S.perfect + S.good * 0.6) / done : 1;
}

const starsFor = (acc) => (acc >= 0.92 ? 3 : acc >= 0.75 ? 2 : 1);

function say(word) {
  S.word = word;
  S.wordTime = 0.5;
}

/** The player taps a lane: find the closest waiting lantern there and judge the timing. */
function tapLane(lane) {
  S.flash[lane] = 0.18;
  let best = null;
  for (const n of S.notes) {
    if (n.time - S.time > GOOD) break;             // the list is in time order
    if (n.lane !== lane || n.state !== 'waiting') continue;
    if (!best || Math.abs(n.time - S.time) < Math.abs(best.time - S.time)) best = n;
  }
  const x = laneX(lane);
  if (!best) {
    if (S.time > 0) { S.light -= 4; S.combo = 0; say('Too soon'); }
    sound.noise(0.05, 0.08, 500);
    checkLight();
    return;
  }
  const perfect = Math.abs(best.time - S.time) <= PERFECT;
  best.state = 'hit';
  S.combo++;
  S.bestCombo = Math.max(S.bestCombo, S.combo);
  if (perfect) S.perfect++; else S.good++;
  S.score += (perfect ? 100 : 60) + Math.min(S.combo, 50);
  S.light = Math.min(100, S.light + 2);
  say(perfect ? 'Perfect!' : 'Good');
  burst(x, LINE_Y, perfect ? '#ffe08a' : '#ff9d5c', perfect ? 14 : 7, 170);
  playNote(best.midi);
}

/** A soft music-box sound: the note itself plus a quiet octave above. */
function playNote(midi) {
  sound.tone(midiToHz(midi), 0.7, 'triangle', 0.32);
  sound.tone(midiToHz(midi + 12), 0.35, 'sine', 0.1);
}

function checkLight() {
  if (S.light > 0) return;
  S.light = 0;
  endLevel({ stars: 0, score: S.score, title: 'The lanterns went out', reason: `You played ${Math.floor(clamp(S.time / S.length, 0, 1) * 100)}% of the song` });
}

function updateGame(dt) {
  S.time += dt;
  S.wordTime -= dt;
  for (let i = 0; i < 4; i++) S.flash[i] -= dt;
  while (S.tick < S.beatTimes.length && S.beatTimes[S.tick] <= S.time) { S.tick++; sound.tone(110, 0.09, 'sine', 0.16, 70); }
  for (const n of S.notes) {
    if (n.time > S.time) break;
    if (n.state === 'waiting' && S.time - n.time > GOOD) {
      n.state = 'missed';
      S.missed++;
      S.combo = 0;
      S.light -= 8;
      say('Miss');
    }
  }
  checkLight();
  if (S.light > 0 && S.time > S.length + 0.4) {
    const acc = accuracy();
    endLevel({ stars: starsFor(acc), score: S.score, title: 'Beautiful!', reason: `Accuracy ${Math.round(acc * 100)}% · best combo ${S.bestCombo}` });
  }
}

/* ---------- Controls ---------- */
const LANE_KEYS = { d: 0, f: 1, j: 2, k: 3, 1: 0, 2: 1, 3: 2, 4: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };

function onKey(key) {
  if (!(key in LANE_KEYS)) return false;
  tapLane(LANE_KEYS[key]);
  return true;
}
function onPress() { /* every key is handled in onKey */ }
function onPointer(type, x) {
  if (type === 'down') tapLane(clamp(Math.floor(x / (W / 4)), 0, 3));
}

const hudValues = () => [['Score', S.score], ['Combo', S.combo], ['Accuracy', Math.round(accuracy() * 100) + '%'], ['Song', Math.floor(clamp(S.time / S.length, 0, 1) * 100) + '%']];

/* ---------------------------------------------------------
   Drawing
   --------------------------------------------------------- */
const laneX = (lane) => W / 8 + lane * W / 4;
const LANE_COLORS = ['#ff6b5e', '#ffb347', '#ffd76b', '#ff8fb1'];

function drawLantern(c, x, y, color, glow) {
  c.globalAlpha = 0.25 * glow;
  c.fillStyle = color;
  circle(c, x, y, 46); c.fill();
  c.globalAlpha = 1;
  const g = c.createRadialGradient(x, y + 6, 3, x, y, 32);
  g.addColorStop(0, '#fff6cf'); g.addColorStop(1, color);
  c.fillStyle = g;
  roundRect(c, x - 30, y - 24, 60, 48, 20); c.fill();
  c.strokeStyle = 'rgba(90,20,10,.35)';
  c.lineWidth = 1.5;
  for (const dx of [-14, 0, 14]) { c.beginPath(); c.moveTo(x + dx, y - 23); c.lineTo(x + dx, y + 23); c.stroke(); }
  c.fillStyle = '#5b2415';
  c.fillRect(x - 15, y - 28, 30, 6);
  c.fillRect(x - 15, y + 22, 30, 6);
}

function drawGame(c, time) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1030'); g.addColorStop(0.45, '#1c2b63'); g.addColorStop(1, '#0b1838');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#f6efd3';
  circle(c, 390, 80, 30); c.fill();
  c.fillStyle = '#10183d';
  circle(c, 378, 73, 27); c.fill();
  c.fillStyle = '#dfe6ff';
  for (let i = 0; i < 40; i++) c.fillRect((i * i * 37 + i * 113) % W, (i * i * 23 + i * 71) % 250, i % 5 === 0 ? 2.5 : 1.5, i % 5 === 0 ? 2.5 : 1.5);
  c.fillStyle = '#0a1230';                         // hills
  c.beginPath(); c.moveTo(0, 270);
  for (let x = 0; x <= W; x += 20) c.lineTo(x, 235 + Math.sin(x / 47) * 22 + Math.sin(x / 19) * 6);
  c.lineTo(W, 290); c.lineTo(0, 290); c.fill();

  // Lanes and ripples
  const drift = reduceMotion ? 0 : time * 40;
  for (let lane = 0; lane < 4; lane++) {
    const lit = clamp(S.flash[lane] / 0.18, 0, 1);
    c.fillStyle = `rgba(255,190,110,${0.03 + (lane % 2) * 0.025 + lit * 0.2})`;
    c.fillRect(lane * W / 4, 0, W / 4, H);
  }
  c.strokeStyle = 'rgba(160,190,255,.1)';
  c.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const y = 290 + (i * 40 + drift) % 440;
    c.beginPath(); c.moveTo((i * 71) % 300, y); c.lineTo((i * 71) % 300 + 90, y); c.stroke();
  }

  // The line, with a ring to aim at in every lane
  c.fillStyle = 'rgba(255,220,160,.8)';
  c.fillRect(0, LINE_Y - 1.5, W, 3);
  c.font = 'bold 17px ' + INFO.font;
  c.textAlign = 'center';
  for (let lane = 0; lane < 4; lane++) {
    c.strokeStyle = LANE_COLORS[lane];
    c.lineWidth = 3;
    roundRect(c, laneX(lane) - 36, LINE_Y - 30, 72, 60, 24); c.stroke();
    c.fillStyle = 'rgba(255,240,215,.75)';
    c.fillText('DFJK'[lane], laneX(lane), LINE_Y + 58);
  }

  // Lanterns: the position comes straight from the clock, so they can never drift off the beat
  for (const n of S.notes) {
    const left = n.time - S.time;
    if (left > S.level.fall) break;
    if (n.state === 'hit' || left < -0.5) continue;
    const y = LINE_Y - left / S.level.fall * (LINE_Y + 40);
    c.globalAlpha = 1;
    drawLantern(c, laneX(n.lane), y, n.state === 'missed' ? '#5b6385' : LANE_COLORS[n.lane], n.state === 'missed' ? 0 : 1);
  }

  // Light left
  c.fillStyle = 'rgba(0,0,0,.45)';
  roundRect(c, 20, H - 34, W - 40, 14, 7); c.fill();
  if (S.light > 2) {
    c.fillStyle = S.light > 35 ? '#ffb347' : '#ff5a4a';
    roundRect(c, 20, H - 34, (W - 40) * S.light / 100, 14, 7); c.fill();
  }
  c.fillStyle = '#ffeed6';
  if (S.time < 0 && game.state === 'playing') {
    c.font = 'bold 64px ' + INFO.font;
    c.fillText(Math.ceil(-S.time), W / 2, 400);
  } else if (S.wordTime > 0) {
    c.font = 'bold 30px ' + INFO.font;
    c.globalAlpha = clamp(S.wordTime * 4, 0, 1);
    c.fillText(S.word, W / 2, 480);
    c.globalAlpha = 1;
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
