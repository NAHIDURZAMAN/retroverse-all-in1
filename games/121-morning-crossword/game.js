/* =========================================================
   121 · MORNING CROSSWORD: game.js
   Ten small crosswords over a cup of coffee.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → the grid
             → controls → drawing → shared shell
   ========================================================= */
'use strict';

const W = 480;
const H = 720;
const INFO = { id: 'morning-crossword', font: 'Georgia, "Times New Roman", serif' };

/* ---------------------------------------------------------
   Levels. rows: the solved grid ('.' is no square).
   clues: one for every word in the grid, across or down;
   the numbers are worked out by the game.
   par: seconds for the third star
   --------------------------------------------------------- */
const LEVELS = [
  {
    name: 'First Light', par: 90,
    text: 'Tap a square and type. Tap it again to switch between across and down.',
    rows: ['...W..', '.ALARM', '...K..', 'ROBE.S', '..E..U', '..DAWN'],
    clues: {
      ALARM: 'Its ring tells you it is time to get up',
      BED: 'Where you lie down to sleep',
      DAWN: 'The very start of daylight',
      ROBE: 'Loose gown worn after a bath',
      SUN: 'It comes up in the east',
      WAKE: 'Stop sleeping',
    },
  },
  {
    name: 'Breakfast Table', par: 120,
    text: 'Arrows move around the grid, Tab jumps to the next clue.',
    rows: ['......B.', 'T....MUG', 'OATS..T.', 'A...M.T.', 'S.JUICE.', 'TEA.L.R.', '..M.K...'],
    clues: {
      BUTTER: 'Yellow spread churned from cream',
      JAM: 'Fruit spread in a jar',
      JUICE: 'Drink squeezed from fruit',
      MILK: 'White drink from a cow',
      MUG: 'Big cup with a handle',
      OATS: 'Grain used to make porridge',
      TEA: 'Drink made by steeping leaves',
      TOAST: 'Bread browned by heat',
    },
  },
  {
    name: 'Garden Path', par: 150,
    text: 'Press 3, or the Clues button, to read every clue at once.',
    rows: ['B.......', 'U.......', 'L.WORM..', 'BEE.O...', '..E.SOIL', 'HEDGE..A', 'O......W', 'S......N', 'E.......'],
    clues: {
      BEE: 'Buzzing visitor to blossoms',
      BULB: 'A tulip grows from this',
      HEDGE: 'Row of bushes used as a fence',
      HOSE: 'Long bendy pipe for watering',
      LAWN: 'Mown patch of grass',
      ROSE: 'Flower with thorns',
      SOIL: 'Earth that plants grow in',
      WEED: 'Plant growing where it is not wanted',
      WORM: 'Wriggly helper that lives underground',
    },
  },
  {
    name: 'Weather Report', par: 180,
    text: 'Unsure? Check marks wrong letters in red, and costs only the third star.',
    rows: ['....P......', '....U......', 'S...D.D....', 'THUNDER....', 'O.M.L.I....', 'R.BREEZE...', 'M.R...Z.S..', '..E..CLOUD.', '..L...E.N..', '..L....SNOW', '.HAIL...Y..'],
    clues: {
      BREEZE: 'Gentle wind',
      CLOUD: 'White puff floating in the sky',
      DRIZZLE: 'Very fine, light rain',
      HAIL: 'Little balls of ice from the sky',
      PUDDLE: 'Small pool left on the pavement',
      SNOW: 'Soft white flakes',
      STORM: 'Wild weather with strong wind',
      SUNNY: 'Bright with plenty of sunshine',
      THUNDER: 'Rumble that follows lightning',
      UMBRELLA: 'Folding shade you hold in a downpour',
    },
  },
  {
    name: 'By the Sea', par: 210,
    text: 'Start with the clues you are sure of. Their letters help with the rest.',
    rows: ['.........H.', '.L.....C.A.', '.I.....O.R.', '.G....CRAB.', '.H...S.A.O.', '.T.SHELL.U.', '.H.A.A...R.', '.O.ISLAND..', 'GULL...E...', '.S.....TIDE', '.E.........'],
    clues: {
      CORAL: 'Reef builder found in warm seas',
      CRAB: 'Sideways walker with pincers',
      GULL: 'Noisy white seabird',
      HARBOUR: 'Sheltered water where boats are tied up',
      ISLAND: 'Land with water all around',
      LIGHTHOUSE: 'Tower that flashes a warning to ships',
      NET: 'Fishers cast it to catch fish',
      SAIL: 'Cloth that catches the wind on a boat',
      SEAL: 'Flippered animal that barks',
      SHELL: 'Hard home you might pick up on the shore',
      TIDE: 'The sea\'s daily rise and fall',
    },
  },
  {
    name: 'In the Kitchen', par: 240,
    text: 'Reveal gives you the letter in the chosen square.',
    rows: ['WHISK.......', '....N.......', '..ONION.....', '....F..K...G', '...PEPPER..R', '.....L.T...A', '...YEAST...T', '.....T.LADLE', '...SIEVE...R', '...A........', '..FLOUR.....', '...T........'],
    clues: {
      FLOUR: 'Powder ground from wheat',
      GRATER: 'It shreds cheese',
      KETTLE: 'It boils water for tea',
      KNIFE: 'You slice bread with it',
      LADLE: 'Deep spoon for serving soup',
      ONION: 'Vegetable that makes you cry when cut',
      PEPPER: 'Spice that may make you sneeze',
      PLATE: 'Flat dish for a meal',
      SALT: 'White seasoning found in seawater',
      SIEVE: 'Mesh tool for sifting',
      WHISK: 'Wire tool for beating eggs',
      YEAST: 'It makes bread dough rise',
    },
  },
  {
    name: 'Creature Comforts', par: 270,
    text: 'Short words are a good way in.',
    rows: ['..GIRAFFE..', '......R.L..', '.....MOLE..', '..D...G.P..', 'K.O.P...H..', 'OWL.E.R.A.B', 'A.PANDA.N.E', 'L.H.G.BAT.A', 'A.I.U.B...V', '..N.I.I...E', '....N.TIGER'],
    clues: {
      BAT: 'Mammal that flies in the dark',
      BEAVER: 'Flat-tailed builder of dams',
      DOLPHIN: 'Clever sea mammal that leaps and clicks',
      ELEPHANT: 'Giant with a trunk',
      FROG: 'Tadpoles grow up to be one',
      GIRAFFE: 'The tallest animal on land',
      KOALA: 'Australian tree dweller that eats eucalyptus',
      MOLE: 'Digger that leaves little hills in the lawn',
      OWL: 'Night bird that hoots',
      PANDA: 'Black and white bear that eats bamboo',
      PENGUIN: 'Bird that swims but cannot fly',
      RABBIT: 'Long-eared hopper',
      TIGER: 'Big striped cat',
    },
  },
  {
    name: 'Morning Music', par: 300,
    text: 'A longer grid: take your time over your cup.',
    rows: ['.....PIANO..', '........O...', '..FLUTE.T...', '...Y.E.CELLO', '..DRUM.H....', '...I.P.OPERA', 'R..CHOIR....', 'H...A..DUET.', 'Y...R.......', 'TRUMPET.....', 'H...........', 'M...........'],
    clues: {
      CELLO: 'Large string instrument played sitting down',
      CHOIR: 'Group of singers',
      CHORD: 'Several pitches played together',
      DRUM: 'You beat it to keep time',
      DUET: 'Piece for two performers',
      FLUTE: 'Silver woodwind held sideways',
      HARP: 'Tall frame of plucked strings',
      LYRIC: 'Words of a song, in the singular',
      NOTE: 'A single musical sound',
      OPERA: 'A play that is sung',
      PIANO: 'Instrument with black and white keys',
      RHYTHM: 'The pattern of beats',
      TEMPO: 'Speed of a piece of music',
      TRUMPET: 'Brass instrument with three valves',
    },
  },
  {
    name: 'Last Stars', par: 330,
    text: 'Look up: fifteen words about the sky.',
    rows: ['....V........', '....ECLIPSE..', '.MOON........', '.A..U..J.....', '.R..SATURN..N', '.S...U.P....E', 'R.P.ORBIT...B', 'O.L..O.T....U', 'CRATER.E..C.L', 'K.N..A.R.NOVA', 'E.E.......M..', 'T.TELESCOPE..', '..........T..'],
    clues: {
      AURORA: 'Shimmering lights near the poles',
      COMET: 'Icy traveller with a glowing tail',
      CRATER: 'Bowl-shaped dent left by an impact',
      ECLIPSE: 'When one heavenly body hides another',
      JUPITER: 'The biggest world in our solar system',
      MARS: 'The red world next door to Earth',
      MOON: 'It lights the night and pulls the tides',
      NEBULA: 'Cloud of gas and dust in space',
      NOVA: 'Star that suddenly flares much brighter',
      ORBIT: 'Path of one body around another',
      PLANET: 'A world that circles a star',
      ROCKET: 'It blasts off into space',
      SATURN: 'The world famous for its rings',
      TELESCOPE: 'Tube for looking at faraway things',
      VENUS: 'Second world from the Sun, called the morning star',
    },
  },
  {
    name: 'The Sunday Page', par: 390,
    text: 'The big Sunday page: sixteen words. Enjoy it slowly.',
    rows: ['..T.B.....S..', '..E.I...W.L..', '..A.C...I.I..', 'P.P.Y.C.NAP..', 'I.ORCHARD.P..', 'CAT.L.N.O.E..', 'N..MEADOW.R..', 'I.....L....P.', 'C..BAKERY..U.', '.....I.A...Z.', '.QUILT.D...Z.', '.....E.I...L.', '......JOURNEY'],
    clues: {
      BAKERY: 'Shop that smells of fresh bread',
      BICYCLE: 'Two-wheeled ride with pedals',
      CANDLE: 'Wax stick with a wick',
      CAT: 'Pet that purrs',
      JOURNEY: 'A trip from one place to another',
      KITE: 'It flies on the end of a string',
      MEADOW: 'Grassy field full of wild flowers',
      NAP: 'A short daytime sleep',
      ORCHARD: 'Field of fruit trees',
      PICNIC: 'Meal eaten outdoors on a rug',
      PUZZLE: 'Something to solve, like this one',
      QUILT: 'Stitched patchwork bedcover',
      RADIO: 'You tune it to hear a station',
      SLIPPER: 'Soft indoor shoe',
      TEAPOT: 'Vessel with a spout for brewing',
      WINDOW: 'Glazed opening in a wall',
    },
  },
];
const EXTRA = null;
const starRules = (l) => ['Solve the whole grid', 'Reveal no more than 2 letters', `No reveals or checks, in ${formatTime(l.par)} or faster`];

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
   The grid
   --------------------------------------------------------- */
/** Finds every word in a solved grid and numbers it the newspaper way. */
function readGrid(rows) {
  const at = (x, y) => (rows[y] && rows[y][x] && rows[y][x] !== '.' ? rows[y][x] : '');
  const entries = [];
  const numbers = {};
  let number = 0;
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[0].length; x++) {
      if (!at(x, y)) continue;
      let numbered = false;
      for (const down of [false, true]) {
        const dx = down ? 0 : 1;
        const dy = down ? 1 : 0;
        if (at(x - dx, y - dy) || !at(x + dx, y + dy)) continue;
        if (!numbered) { numbers[x + ',' + y] = ++number; numbered = true; }
        const cells = [];
        let word = '';
        for (let i = 0; at(x + dx * i, y + dy * i); i++) {
          cells.push({ x: x + dx * i, y: y + dy * i });
          word += at(x + dx * i, y + dy * i);
        }
        entries.push({ number, down, word, cells });
      }
    }
  }
  entries.sort((a, b) => a.down - b.down || a.number - b.number);
  return { entries, numbers };
}

let S = null;

function setupLevel(level) {
  const { entries, numbers } = readGrid(level.rows);
  for (const e of entries) e.clue = level.clues[e.word];
  S = {
    level, entries, numbers, cols: level.rows[0].length, lines: level.rows.length,
    typed: level.rows.map((r) => r.split('').map(() => '')), wrong: new Set(), shown: new Set(),
    x: 0, y: 0, down: false, reveals: 0, checks: 0, time: 0, list: false, message: '',
  };
  goToEntry(0);
}

const isCell = (x, y) => !!(S.level.rows[y] && S.level.rows[y][x] && S.level.rows[y][x] !== '.');
const entryAt = (x, y, down) => S.entries.find((e) => e.down === down && e.cells.some((c) => c.x === x && c.y === y));
const currentEntry = () => entryAt(S.x, S.y, S.down);
const cellCount = () => S.level.rows.join('').replace(/\./g, '').length;
const filledCount = () => S.typed.reduce((n, row) => n + row.filter(Boolean).length, 0);

/** Picks a square; the direction follows the words that run through it. */
function select(x, y, down = S.down) {
  if (!isCell(x, y)) return false;
  S.x = x;
  S.y = y;
  S.down = entryAt(x, y, down) ? down : !down;
  return true;
}

/** Jumps to a word, on its first empty square. */
function goToEntry(i) {
  const e = S.entries[(i + S.entries.length) % S.entries.length];
  const c = e.cells.find((cell) => !S.typed[cell.y][cell.x]) || e.cells[0];
  S.x = c.x;
  S.y = c.y;
  S.down = e.down;
}
const stepEntry = (by) => goToEntry(S.entries.indexOf(currentEntry()) + by);

function turn() {
  if (entryAt(S.x, S.y, !S.down)) S.down = !S.down;
}

/** Moves along the current word. Returns false at its end. */
function advance(by) {
  const cells = currentEntry().cells;
  const c = cells[cells.findIndex((cell) => cell.x === S.x && cell.y === S.y) + by];
  if (c) { S.x = c.x; S.y = c.y; }
  return !!c;
}

function setLetter(x, y, letter) {
  S.typed[y][x] = letter;
  S.wrong.delete(x + ',' + y);
}

function typeLetter(letter) {
  S.message = '';
  if (!S.shown.has(S.x + ',' + S.y)) {
    setLetter(S.x, S.y, letter.toUpperCase());
    sound.tone(500, 0.04, 'triangle', 0.1);
  }
  advance(1);
  checkSolved();
}

function erase() {
  const fixed = () => S.shown.has(S.x + ',' + S.y);
  if (S.typed[S.y][S.x] && !fixed()) setLetter(S.x, S.y, '');
  else if (advance(-1) && !fixed()) setLetter(S.x, S.y, '');
  S.message = '';
  sound.tone(300, 0.04, 'triangle', 0.1);
}

/** Arrows: first turn towards the arrow, then move to the next square that way. */
function move(dx, dy) {
  const down = dy !== 0;
  if (S.down !== down && entryAt(S.x, S.y, down)) { S.down = down; return; }
  for (let i = 1; i < 16; i++) if (select(S.x + dx * i, S.y + dy * i, down)) return;
}

/** Puts the right letter in the chosen square. */
function reveal() {
  const key = S.x + ',' + S.y;
  const right = S.level.rows[S.y][S.x];
  if (S.shown.has(key) || S.typed[S.y][S.x] === right) { S.message = 'That square is already right'; return; }
  setLetter(S.x, S.y, right);
  S.shown.add(key);
  S.reveals++;
  sound.tone(880, 0.2, 'sine', 0.14);
  advance(1);
  checkSolved();
}

/** Marks every wrong letter. */
function check() {
  S.checks++;
  S.wrong.clear();
  S.typed.forEach((row, y) => row.forEach((letter, x) => {
    if (letter && letter !== S.level.rows[y][x]) S.wrong.add(x + ',' + y);
  }));
  S.message = S.wrong.size ? `${S.wrong.size} wrong letter${S.wrong.size > 1 ? 's' : ''}, in red` : 'No mistakes so far';
  sound.tone(S.wrong.size ? 220 : 660, 0.2, 'triangle', 0.14);
}

function starsFor(reveals, checks, time, level) {
  if (reveals === 0 && checks === 0 && time <= level.par) return 3;
  return reveals <= 2 ? 2 : 1;
}

function checkSolved() {
  if (filledCount() < cellCount()) return false;
  if (S.typed.some((row, y) => row.some((letter, x) => letter && letter !== S.level.rows[y][x]))) {
    S.message = 'Full, but something is not right';
    return false;
  }
  burst(W / 2, 230, '#f0a202', 50, 220, 5);
  endLevel({
    stars: starsFor(S.reveals, S.checks, S.time, S.level),
    score: Math.max(50, cellCount() * 20 - S.reveals * 60 - S.checks * 30 + Math.max(0, S.level.par - S.time) * 2),
    title: 'Solved!', reason: `In ${formatTime(S.time)} with ${S.reveals} revealed`,
  });
  return true;
}

function updateGame(dt) { S.time += dt; }

/* ---------- Controls ---------- */
const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const BUTTONS = [
  ...KEY_ROWS.flatMap((row, r) => [...row].map((ch, i) => ({ label: ch, key: ch.toLowerCase(), x: 4 + r * 22 + i * 47.4, y: 540 + r * 46, w: 43, h: 41 }))),
  { label: '⌫', key: 'Backspace', x: 4 + 2 * 22 + 7 * 47.4, y: 540 + 2 * 46, w: 90, h: 41 },
  { label: 'All clues', key: '3', x: 6, y: 680, w: 150, h: 36 },
  { label: 'Check', key: '2', x: 165, y: 680, w: 150, h: 36 },
  { label: 'Reveal', key: '1', x: 324, y: 680, w: 150, h: 36 },
  { label: '‹', key: 'PageUp', x: 4, y: 462, w: 42, h: 70 },
  { label: '›', key: 'PageDown', x: 434, y: 462, w: 42, h: 70 },
];

function onKey(key) {
  if (S.list) {
    if (key === '3' || key === 'Enter' || key === ' ') { S.list = false; return true; }
  }
  if (/^[a-z]$/.test(key)) typeLetter(key);
  else if (key === 'Backspace' || key === 'Delete') erase();
  else if (key === 'ArrowLeft') move(-1, 0);
  else if (key === 'ArrowRight') move(1, 0);
  else if (key === 'ArrowUp') move(0, -1);
  else if (key === 'ArrowDown') move(0, 1);
  else if (key === ' ' || key === 'Enter') turn();
  else if (key === 'Tab' || key === 'PageDown') stepEntry(1);
  else if (key === 'PageUp') stepEntry(-1);
  else if (key === '1') reveal();
  else if (key === '2') check();
  else if (key === '3') S.list = true;
  else return false;
  return true;
}

function onPress() { /* every key is handled by onKey */ }

/** Where the grid sits on the page. */
function gridBox() {
  const size = Math.min(48, Math.floor(448 / Math.max(S.cols, S.lines)));
  return { size, x: (W - size * S.cols) / 2, y: 6 + (448 - size * S.lines) / 2 };
}

const listRow = (i) => ({ x: 14, y: 40 + i * 25 + (S.entries[i].down ? 28 : 0), w: W - 28, h: 25 });

function onPointer(type, x, y) {
  if (type !== 'down') return;
  const inside = (b) => x >= b.x - 2 && x <= b.x + b.w + 2 && y >= b.y - 2 && y <= b.y + b.h + 2;
  if (S.list) {
    const i = S.entries.findIndex((e, k) => inside(listRow(k)));
    if (i >= 0) goToEntry(i);
    S.list = false;
    return;
  }
  const button = BUTTONS.find(inside);
  if (button) { onKey(button.key); return; }
  if (y >= 462 && y <= 532) { turn(); return; }
  const g = gridBox();
  const cx = Math.floor((x - g.x) / g.size);
  const cy = Math.floor((y - g.y) / g.size);
  if (cx === S.x && cy === S.y) turn(); else select(cx, cy);
}

const hudValues = () => [['Time', formatTime(S.time)], ['Filled', `${filledCount()}/${cellCount()}`], ['Reveals', S.reveals]];

/* ---------------------------------------------------------
   Drawing: newsprint on a café table
   --------------------------------------------------------- */
function label(c, text, x, y, size, color, max, align = 'center', weight = '') {
  c.font = `${weight} ${size}px ${INFO.font}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(text, x, y, max);
}

/** Splits a text into lines that fit. */
function wrap(c, text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = (lines[lines.length - 1] + ' ' + word).trim();
    if (c.measureText(longer).width > width && lines[lines.length - 1]) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines;
}

function drawList(c) {
  c.fillStyle = '#fdf8ec';
  c.fillRect(0, 0, W, H);
  const firstDown = S.entries.findIndex((e) => e.down);
  label(c, 'Across', 16, 22, 20, '#7a3b1d', 200, 'left', 'bold');
  label(c, 'Down', 16, listRow(firstDown).y - 14, 20, '#7a3b1d', 200, 'left', 'bold');
  S.entries.forEach((e, i) => {
    const r = listRow(i);
    const done = e.cells.every((cell) => S.typed[cell.y][cell.x]);
    if (e === currentEntry()) { c.fillStyle = '#ffe7a8'; c.fillRect(r.x - 6, r.y, r.w + 12, r.h); }
    label(c, `${e.number}. ${e.clue} (${e.word.length})`, r.x, r.y + 13, 16, done ? '#9a8d7a' : '#2c241c', r.w, 'left');
  });
  label(c, 'Tap a clue to go there', W / 2, H - 20, 15, '#7a3b1d');
}

function drawGame(c) {
  if (S.list) { drawList(c); c.textBaseline = 'alphabetic'; return; }
  c.fillStyle = '#f4ead2';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(110,80,50,.1)';
  c.lineWidth = 1;
  for (let y = 8; y < H; y += 9) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  // A coffee ring left on the paper
  c.strokeStyle = 'rgba(139,86,45,.18)';
  c.lineWidth = 7;
  circle(c, 440, 40, 34); c.stroke();

  const g = gridBox();
  const entry = currentEntry();
  S.level.rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    const px = g.x + x * g.size;
    const py = g.y + y * g.size;
    const key = x + ',' + y;
    c.fillStyle = x === S.x && y === S.y ? '#f5c04a' : entry.cells.some((cell) => cell.x === x && cell.y === y) ? '#ffe7a8' : '#fffdf6';
    c.fillRect(px, py, g.size, g.size);
    c.strokeStyle = '#3d3128';
    c.lineWidth = 1.5;
    c.strokeRect(px, py, g.size, g.size);
    if (S.numbers[key]) label(c, S.numbers[key], px + 2, py + g.size * 0.19, Math.max(9, g.size * 0.26), '#5a4a3a', g.size, 'left');
    const color = S.wrong.has(key) ? '#c4261d' : S.shown.has(key) ? '#2f5d50' : '#1d2230';
    if (S.typed[y][x]) label(c, S.typed[y][x], px + g.size / 2, py + g.size * 0.6, g.size * 0.6, color, g.size, 'center', 'bold');
    if (S.wrong.has(key)) {
      c.strokeStyle = '#c4261d';
      c.beginPath(); c.moveTo(px + 4, py + g.size - 4); c.lineTo(px + g.size - 4, py + 4); c.stroke();
    }
  }));

  // The clue being solved
  c.fillStyle = '#2f5d50';
  roundRect(c, 50, 462, 380, 70, 8); c.fill();
  label(c, `${entry.number} ${entry.down ? 'Down' : 'Across'} · ${entry.word.length} letters`, W / 2, 476, 13, '#bfe0d2');
  c.font = `18px ${INFO.font}`;
  const lines = wrap(c, entry.clue, 362);
  lines.forEach((line, i) => label(c, line, W / 2, (lines.length > 1 ? 497 : 507) + i * 21, 18, '#fff', 366));
  if (S.message) {
    c.fillStyle = 'rgba(255,253,246,.95)';
    roundRect(c, 70, 436, 340, 24, 12); c.fill();
    label(c, S.message, W / 2, 449, 15, '#9a2a1c', 320);
  }

  for (const b of BUTTONS) {
    c.fillStyle = b.w === 150 ? '#7a3b1d' : '#fffdf6';
    roundRect(c, b.x, b.y, b.w, b.h, 7); c.fill();
    c.strokeStyle = '#b7a284';
    c.lineWidth = 1.5;
    c.stroke();
    label(c, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.w === 150 ? 17 : 22, b.w === 150 ? '#fff6e6' : '#2c241c', b.w);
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
