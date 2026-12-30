/* =========================================================
   120 · LETTER LOOM: game.js
   Weave words out of a handful of letter spools.
   Plain JavaScript and canvas, no libraries.

   Sections: levels and word list → helpers and sound → rules
             → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'letter-loom', font: '"Trebuchet MS", "Segoe UI", "Noto Sans", sans-serif' };

/* ---------------------------------------------------------
   Levels
   letters: the spools on the loom · need: words for 1 star
   more: words for 2 stars · 3 stars: the golden thread (a word
   that uses every spool) without a hint
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Stitch', text: 'Tap spools, or type, to spell a word of 3 letters or more. Then press Weave.', letters: 'TEAM', need: 4, more: 6 },
  { name: 'Daily Bread', text: 'Each spool can be used once in a word. Short words count too.', letters: 'BREAD', need: 8, more: 14 },
  { name: 'Pebble Path', text: 'Stuck? Shuffle the spools and look again.', letters: 'STONE', need: 9, more: 16 },
  { name: 'Warm Hearth', text: 'Longer words are worth many more points.', letters: 'HEART', need: 10, more: 17 },
  { name: 'Green Thread', text: 'Six spools now. The golden thread uses all of them.', letters: 'GARDEN', need: 12, more: 20 },
  { name: 'Far Orbit', text: 'There is no S here, so look for other endings.', letters: 'PLANET', need: 14, more: 24 },
  { name: 'Moonlit Silk', text: 'A new set of spools: think of rivers, veils and lies.', letters: 'SILVER', need: 14, more: 22 },
  { name: 'Colour Box', text: 'Seven spools: a very big piece of cloth.', letters: 'PAINTER', need: 16, more: 28 },
  { name: 'Friendly Beast', text: 'Start with small words, then stretch them.', letters: 'MONSTER', need: 18, more: 30 },
  { name: 'Master Weaver', text: 'Hundreds of words hide in these seven spools.', letters: 'PLASTER', need: 22, more: 38 },
];
const EXTRA = null;
const starRules = (l) => [`Weave ${l.need} words`, `Weave ${l.more} words`, `Also weave the golden thread (${l.letters.length} letters) without a hint`];

/* ---------------------------------------------------------
   The word list, written for this game. Each line was gathered
   for one level; a word from any line counts wherever the
   spools can spell it.
   --------------------------------------------------------- */
const WORD_LINES = [
  // TEAM
  'ate eat tea mat met team meat mate tame',
  // BREAD
  'bread beard bared debar are ear era red bad bed dab arb bar bear bare bead bred dear dare read brad bade drab',
  'darb',
  // STONE
  'stone notes tones onset steno one net ten son not ton set toe sot nest nets sent tens note tone toes snot',
  'ones nose noes',
  // HEART
  'heart earth hater rathe art hat her rat tar the hate heat rate tare tear hare hear rhea',
  // GARDEN
  'garden danger gander ranged age and end den nag rag ran aged dean rage gear drag grad rang darn nerd rend',
  'earn near agen egad grand anger range',
  // PLANET
  'planet platen ale alp ant ape apt lap lat let nap pal pan pat pea pen pet tan tap lane lean leap pale peal',
  'plea late tale teal lent pant pane nape neap peat tape pate plan plat pelt plate pleat petal leapt plane',
  'panel plant penal leant elan neat ante etna',
  // SILVER
  'silver sliver livers ire lie lis sir sri vie rev lei lies isle leis live veil vile evil rile lire sire rise',
  'rive vise liver viler lives veils evils riles slier ries revs sev',
  // PAINTER
  'painter pertain repaint nip par per pie pin pit rain rap rep rip tie tin tip pain part pier pine pint pirate',
  'paint print inert inter niter nitre trip trap pare pear reap rant tarn rein rien pert rapt prat ripe pita',
  'pair pari ripen repin inept paten patine panier entrap parent arpent trepan train tripe peri tier rite tire',
  'aint anti tain paine piet irate retain retina ratine trine nite tine apter taper prate pater apert peart',
  'pinta',
  // MONSTER
  'monster mentors men mon mot nor ore rem roe ems ort sen more mote tome morn norm eons rose sore roes eros',
  'most mots toms rest erst rets tern rent some omen nome mort tore rote sort rots tors term stem rems mons',
  'mores snort monte metro mentor store tores rotes roset terms stern terns rents snore senor noser norms morns',
  'omens nomes meson smote motes tomes metros moter storm strom toner tenor noter trone tensor nestor toners',
  'tenors noters stoner mentos moster sermon mortes seton',
  // PLASTER
  'plaster stapler psalter palters platers las lea pas sal sap sat sea spa tas ales leat last salt slat alts',
  'lats laps pals slap alps pears pares parse spare spear reaps apes peas apse past pats spat taps step pest',
  'pets sept tarp earl lear real rale seal sale leas lase tars rats arts star tsar ears eras sear rasp raps pars',
  'spar slept spelt pelts leaps pales peals pleas lapse sepal salep steal stale tales teals slate least tesla',
  'setal paste spate tapes pates peats septa strap traps parts sprat tarps prats alert alter later ratel artel',
  'pearl paler lears earls reals laser plats splat pastel plates pleats petals staple septal palest aster rates',
  'stare tears tares taser paster paters tapers prates repast trapes salter slater staler alters alerts artels',
  'ratels laster pearls lapser strep reps lept slep lets',
];
const WORDS = [...new Set(WORD_LINES.join(' ').split(' '))];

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
   Rules. S holds everything about the cloth being woven.
   --------------------------------------------------------- */
/** True when the word can be spelled with these spools, each used at most once. */
function canSpell(word, letters) {
  const left = letters.toLowerCase().split('');
  return [...word.toLowerCase()].every((ch) => {
    const i = left.indexOf(ch);
    if (i >= 0) left.splice(i, 1);
    return i >= 0;
  });
}
const wordsFor = (letters) => WORDS.filter((w) => canSpell(w, letters));
const points = (word, size) => (word.length - 2) * 10 + (word.length === size ? 100 : 0);
let S = null;

function setupLevel(level) {
  const letters = level.letters;
  S = {
    level, all: wordsFor(letters), found: [], spools: [...letters], word: [], score: 0, hints: 0, golden: false,
    message: `Weave ${level.need} words`, mood: 0, hinted: '', time: 0, flash: 0,
  };
  shuffle();
}

/** Mixes the spools, and never leaves them spelling the golden thread. */
function shuffle() {
  for (let tries = 0; tries < 20; tries++) {
    for (let i = S.spools.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [S.spools[i], S.spools[j]] = [S.spools[j], S.spools[i]];
    }
    if (!S.all.includes(S.spools.join('').toLowerCase())) break;
  }
  S.word = [];
}

/** Puts the spool with this number on the thread. */
function useSpool(i) {
  if (i < 0 || i >= S.spools.length || S.word.includes(i)) return false;
  S.word.push(i);
  sound.tone(360 + S.word.length * 60, 0.08, 'triangle', 0.16);
  return true;
}

function typeLetter(letter) {
  const i = S.spools.findIndex((ch, k) => ch === letter.toUpperCase() && !S.word.includes(k));
  return useSpool(i);
}

const currentWord = () => S.word.map((i) => S.spools[i]).join('').toLowerCase();

function say(text, mood) {
  S.message = text;
  S.mood = mood;
  S.flash = 1;
}

/** Checks the word on the thread and weaves it into the cloth. */
function weave() {
  const word = currentWord();
  if (!word) return false;
  S.word = [];
  if (word.length < 3) { say('Words need 3 letters or more', -1); sound.tone(180, 0.15, 'square', 0.08); return false; }
  if (S.found.includes(word)) { say(`${word.toUpperCase()} is already woven`, -1); sound.tone(220, 0.15, 'square', 0.08); return false; }
  if (!S.all.includes(word)) { say(`${word.toUpperCase()} is not in the loom's word list`, -1); sound.tone(160, 0.22, 'sawtooth', 0.08); return false; }
  S.found.unshift(word);
  const gain = points(word, S.level.letters.length);
  S.score += gain;
  const long = word.length === S.level.letters.length;
  if (long) S.golden = true;
  if (S.hinted === word) S.hinted = '';
  const count = S.found.length;
  say(long ? 'The golden thread!' : count === S.level.need ? 'Enough for a star! Tie off or carry on' : count === S.level.more ? 'Two stars of cloth!' : `${word.toUpperCase()}  +${gain}`, 1);
  floatText('+' + gain, W / 2, 470, long ? '#ffd45e' : '#fff3e0');
  burst(W / 2, 500, long ? '#ffd45e' : '#7ee0c3', long ? 40 : 10);
  sound.tone(523, 0.12, 'triangle', 0.2);
  sound.tone(long ? 1047 : 784, 0.2, 'triangle', 0.18, 0, 0.09);
  // Nothing left to gain: the piece is done
  if (count === S.all.length || starsNow() === 3) tieOff();
  return true;
}

function starsFor(count, golden, hints, level) {
  if (count < level.need) return 0;
  if (count < level.more) return 1;
  return golden && hints === 0 ? 3 : 2;
}
const starsNow = () => starsFor(S.found.length, S.golden, S.hints, S.level);

/** Ends the level: the player is happy with the cloth. */
function tieOff() {
  const stars = starsNow();
  if (!stars) { say(`Weave ${S.level.need - S.found.length} more before tying off`, -1); return false; }
  endLevel({ stars, score: S.score, title: stars === 3 ? 'A masterpiece!' : 'Cloth finished!', reason: `${S.found.length} of ${S.all.length} words woven` });
  return true;
}

/** Shows the first two letters of a word that is still missing. */
function showHint() {
  if (!S.hinted) {
    const missing = S.all.filter((w) => !S.found.includes(w) && w.length < S.level.letters.length);
    if (!missing.length) { say('Only the golden thread is left', 0); return; }
    S.hinted = missing[0];
    S.hints++;
  }
  say(`Hint: ${S.hinted.slice(0, 2).toUpperCase()}… (${S.hinted.length} letters)`, 0);
  sound.tone(880, 0.2, 'sine', 0.12);
}

function updateGame(dt) {
  S.time += dt;
  S.flash = Math.max(0, S.flash - dt * 2);
}

/* ---------- Controls ---------- */
function onKey(key) {
  if (/^[a-z]$/.test(key)) { typeLetter(key); return true; }
  if (key === 'Enter') weave();
  else if (key === 'Backspace' || key === 'Delete') S.word.pop();
  else if (key === ' ') shuffle();
  else if (key === '1') showHint();
  else if (key === '2') tieOff();
  else return false;
  return true;
}

function onPress() { /* every key is handled by onKey */ }

const BUTTONS = [
  { label: 'Delete', key: 'Backspace' }, { label: 'Shuffle', key: ' ' }, { label: 'Weave', key: 'Enter' },
  { label: 'Hint', key: '1' }, { label: 'Tie off', key: '2' },
].map((b, i) => ({ ...b, x: 12 + i * 93, y: 646, w: 84, h: 56 }));

function spoolBox(i) {
  const n = S.spools.length;
  const step = Math.min(78, 462 / n);
  return { x: W / 2 - (step * n) / 2 + step * i + 3, y: 540, w: step - 6, h: 84 };
}

function onPointer(type, x, y) {
  if (type !== 'down') return;
  const inside = (b) => x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 4 && y <= b.y + b.h + 4;
  const button = BUTTONS.find(inside);
  if (button) { onKey(button.key); return; }
  for (let i = 0; i < S.spools.length; i++) {
    if (!inside(spoolBox(i))) continue;
    // Tapping a used spool takes it (and everything after it) off the thread
    const at = S.word.indexOf(i);
    if (at >= 0) S.word.length = at; else useSpool(i);
    return;
  }
}

const hudValues = () => [['Words', `${S.found.length}/${S.found.length < S.level.need ? S.level.need : S.level.more}`], ['Score', S.score], ['Hints', S.hints]];

/* ---------------------------------------------------------
   Drawing: a wooden loom, with woven words as strips of cloth
   --------------------------------------------------------- */
const CLOTH = ['#e4572e', '#17bebb', '#f0a202', '#8e5572', '#4f9d69', '#3a6ea5'];

function label(c, text, x, y, size, color, max) {
  c.font = `bold ${size}px ${INFO.font}`;
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y, max);
}

function drawGame(c, time) {
  c.fillStyle = '#22304a';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,240,214,.07)';
  c.lineWidth = 2;
  for (let x = 14; x < W; x += 14) {
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke();
  }
  c.fillStyle = '#9a6a3c';
  c.fillRect(0, 0, W, 10);
  c.fillRect(0, 442, W, 10);

  // Progress towards the stars
  const { level } = S;
  const count = S.found.length;
  c.fillStyle = 'rgba(0,0,0,.35)';
  roundRect(c, 20, 26, W - 40, 14, 7); c.fill();
  c.fillStyle = '#f0a202';
  roundRect(c, 20, 26, Math.max(14, (W - 40) * Math.min(1, count / level.more)), 14, 7); c.fill();
  label(c, '★', 20 + (W - 40) * level.need / level.more, 33, 22, count >= level.need ? '#fff3b0' : '#6c7a96');
  label(c, '★', W - 26, 33, 22, count >= level.more ? '#fff3b0' : '#6c7a96');

  // The golden thread
  const long = S.found.find((w) => w.length === level.letters.length);
  label(c, long ? '★ ' + long.toUpperCase() + ' ★' : 'Golden thread: ' + '_ '.repeat(level.letters.length).trim(), W / 2, 62, 18, long ? '#ffd45e' : '#b9c4dc');

  // Woven words, newest first
  const shown = S.found.slice(0, 65);
  shown.forEach((word, i) => {
    const x = 12 + (i % 5) * 92;
    const y = 82 + Math.floor(i / 5) * 26;
    c.fillStyle = CLOTH[(word.length + word.charCodeAt(0)) % CLOTH.length];
    roundRect(c, x, y, 88, 23, 4); c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)';
    for (let k = 4; k < 88; k += 8) c.fillRect(x + k, y, 3, 23);
    c.fillStyle = 'rgba(20,20,30,.45)';
    roundRect(c, x + 4, y + 3, 80, 17, 3); c.fill();
    label(c, word.toUpperCase(), x + 44, y + 12, 14, '#fff', 76);
  });
  if (!count) label(c, 'Your cloth is empty', W / 2, 230, 18, '#8290ad');
  if (count > shown.length) label(c, `and ${count - shown.length} more`, W / 2, 431, 13, '#b9c4dc');

  // Message and the word on the thread
  label(c, S.message, W / 2, 474, 17, S.mood < 0 ? '#ff9b8a' : S.mood > 0 ? '#9df0c9' : '#e8ecf6', W - 30);
  c.strokeStyle = '#f0e2c4';
  c.lineWidth = 3;
  c.beginPath(); c.moveTo(30, 525); c.quadraticCurveTo(W / 2, 532, W - 30, 525); c.stroke();
  label(c, S.word.map((i) => S.spools[i]).join(' '), W / 2, 508, 30, '#fff7e6', W - 40);

  // Spools
  S.spools.forEach((letter, i) => {
    const b = spoolBox(i);
    const used = S.word.includes(i);
    const bob = reduceMotion || used ? 0 : Math.sin(time * 2 + i) * 1.5;
    c.globalAlpha = used ? 0.38 : 1;
    c.fillStyle = '#c8965a';
    roundRect(c, b.x, b.y + bob, b.w, 14, 5); c.fill();
    roundRect(c, b.x, b.y + b.h - 14 + bob, b.w, 14, 5); c.fill();
    c.fillStyle = CLOTH[i % CLOTH.length];
    c.fillRect(b.x + 5, b.y + 12 + bob, b.w - 10, b.h - 24);
    c.strokeStyle = 'rgba(255,255,255,.22)';
    c.lineWidth = 2;
    for (let y = 18; y < b.h - 14; y += 7) {
      c.beginPath(); c.moveTo(b.x + 5, b.y + y + bob); c.lineTo(b.x + b.w - 5, b.y + y + 4 + bob); c.stroke();
    }
    c.fillStyle = '#fff7e6';
    circle(c, b.x + b.w / 2, b.y + b.h / 2 + bob, Math.min(23, b.w / 2 - 4)); c.fill();
    label(c, letter, b.x + b.w / 2, b.y + b.h / 2 + 2 + bob, 30, '#22304a');
    c.globalAlpha = 1;
  });

  for (const b of BUTTONS) {
    c.fillStyle = b.key === 'Enter' ? '#f0a202' : b.key === '2' && S.found.length >= level.need ? '#7ee0c3' : '#f0e2c4';
    roundRect(c, b.x, b.y, b.w, b.h, 14); c.fill();
    label(c, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 17, '#22304a', b.w - 8);
  }
  c.textBaseline = 'alphabetic';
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
  // While playing, the letters spell words, so sound is on 0 (M still works in the menus)
  if (key === '0' || (key === 'm' && game.state !== 'playing')) { if (!e.repeat) toggleSound(); return; }
  if (game.state === 'playing') {
    // Enter or Space on a focused button of the top bar presses that button
    if ((key === 'Enter' || key === ' ') && e.target.closest && e.target.closest('button')) return;
    if (!e.repeat && onKey(key)) e.preventDefault();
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
