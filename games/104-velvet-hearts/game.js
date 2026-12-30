/* =========================================================
   104 · VELVET HEARTS: game.js
   The trick-taking game of hearts against three computer players.
   Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → cards → rules and
             computer players → turns → drawing → shared shell
   ========================================================= */
'use strict';

let W = 900;
let H = 560;
const INFO = { id: 'velvet-hearts', font: 'Georgia, serif' };

/* ---------------------------------------------------------
   Levels
   hands: deals in the match · skill: how well each rival plays
   (left, top, right; 0 careless … 3 expert) · pass: cards are
   passed before the deal · jack: the J♦ takes 10 points off
   head: points you start with · two, three: score limits for stars
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'First Sitting', text: 'One deal to learn the table. Lowest score wins, so duck the hearts and the queen of spades.', hands: 1, skill: [0, 0, 0], pass: false, two: 3, three: 0 },
  { name: 'Pass the Posy', text: 'Now you pass three cards before each deal. Send your troubles to a neighbour.', hands: 2, skill: [0, 1, 0], pass: true, two: 3, three: 0 },
  { name: 'Tea and Tricks', text: 'Fenwick and friends have started paying attention.', hands: 2, skill: [1, 1, 1], pass: true, two: 6, three: 1 },
  { name: "The Jack's Gift", text: 'Catch the jack of diamonds and it takes 10 points off your score.', hands: 3, skill: [1, 1, 1], pass: true, jack: true, two: 5, three: -4 },
  { name: 'Sharp Company', text: 'Odile has been practising. Watch who runs out of a suit.', hands: 3, skill: [1, 2, 1], pass: true, two: 8, three: 2 },
  { name: 'Cold Welcome', text: 'You arrive late and start with 4 points. Keep your hand clean.', hands: 3, skill: [2, 2, 1], pass: true, head: 4, two: 10, three: 6 },
  { name: 'Moon Watch', text: 'Take every point in one deal and the others get 26 instead. They will try to stop you.', hands: 4, skill: [2, 2, 2], pass: true, two: 15, three: 8 },
  { name: 'Across the Velvet', text: 'Four deals: pass left, right, across, then keep your cards.', hands: 4, skill: [2, 3, 2], pass: true, two: 14, three: 8 },
  { name: 'Uphill Evening', text: 'A 4 point start against you, and the jack of diamonds is in play.', hands: 4, skill: [3, 2, 2], pass: true, jack: true, head: 4, two: 14, three: 8 },
  { name: 'The Velvet Table', text: 'All three are experts who count every card. Good luck.', hands: 4, skill: [3, 3, 3], pass: true, two: 12, three: 6 },
];
const starRules = (l) => ['Finish with the lowest score', `Win with ${l.two} points or fewer`, `Win with ${l.three} points or fewer, without a hint`];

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
   Cards. A card is one number: suit * 13 + rank, where the
   rank runs 0 (two) … 12 (ace).
   Suits: 0 clubs · 1 diamonds · 2 spades · 3 hearts
   Seats go round the table: 0 you · 1 left · 2 top · 3 right
   --------------------------------------------------------- */
const CLUBS = 0;
const DIAMONDS = 1;
const SPADES = 2;
const HEARTS = 3;
const suitOf = (c) => Math.floor(c / 13);
const rankOf = (c) => c % 13;
const RANK_NAMES = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUIT_NAMES = ['clubs', 'diamonds', 'spades', 'hearts'];
const SUIT_MARKS = ['♣', '♦', '♠', '♥'];
const cardName = (c) => RANK_NAMES[rankOf(c)] + SUIT_MARKS[suitOf(c)];
const sortHand = (hand) => hand.sort((a, b) => a - b);

/** Shuffles with the seeded generator and deals 13 cards to each of the 4 seats. */
function dealCards() {
  const deck = [];
  for (let c = 0; c < 52; c++) deck.push(c);
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return [0, 1, 2, 3].map((p) => sortHand(deck.slice(p * 13, p * 13 + 13)));
}

/** Who is winning the trick. Spades beat other suits only when trumps is SPADES. */
function trickWinner(trick, trumps = -1) {
  let best = trick[0];
  for (const t of trick) {
    const s = suitOf(t.c);
    if (s === suitOf(best.c) ? t.c > best.c : s === trumps) best = t;
  }
  return best;
}

/** True if card c would be winning the trick after it is played. */
const wouldWin = (trick, c, trumps = -1) => !trick.length || trickWinner([...trick, { p: -1, c }], trumps).c === c;

/** Is there an unplayed, unseen card of the same suit that beats c? */
function isBoss(c, view) {
  for (let d = c + 1; d < suitOf(c) * 13 + 13; d++) {
    if (!view.played[d] && !view.hand.includes(d)) return false;
  }
  return true;
}

/**
 * Deals the cards you cannot see to the other three seats at random.
 * It respects how many cards each seat holds and which suits they
 * have shown to be out of. Used by the strongest computer players,
 * which never look at the real hidden hands.
 */
function imagineHands(me, myHand, sizes, played, voids) {
  const unseen = [];
  for (let c = 0; c < 52; c++) if (!played[c] && !myHand.includes(c)) unseen.push(c);
  for (let tries = 0; ; tries++) {
    for (let i = unseen.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [unseen[i], unseen[j]] = [unseen[j], unseen[i]];
    }
    const hands = [[], [], [], []];
    hands[me] = myHand.slice();
    // Cards of a suit that few seats can hold are placed first
    const holders = (c) => [0, 1, 2, 3].filter((p) => p !== me && (tries > 20 || !voids[p][suitOf(c)]));
    const order = unseen.slice().sort((a, b) => holders(a).length - holders(b).length);
    let fine = true;
    for (const c of order) {
      const open = holders(c).filter((p) => hands[p].length < sizes[p]);
      if (!open.length) { fine = false; break; }
      let need = 0;
      for (const p of open) need += sizes[p] - hands[p].length;
      let at = random() * need;
      const seat = open.find((p) => (at -= sizes[p] - hands[p].length) < 0);
      hands[seat === undefined ? open[0] : seat].push(c);
    }
    if (fine || tries > 40) return hands;
  }
}

/* ---------------------------------------------------------
   Card pictures: everything is drawn with canvas paths
   --------------------------------------------------------- */
function drawSuit(c, suit, x, y, s) {
  c.beginPath();
  if (suit === DIAMONDS) {
    c.moveTo(x, y - s);
    c.quadraticCurveTo(x + s * 0.3, y - s * 0.35, x + s * 0.75, y);
    c.quadraticCurveTo(x + s * 0.3, y + s * 0.35, x, y + s);
    c.quadraticCurveTo(x - s * 0.3, y + s * 0.35, x - s * 0.75, y);
    c.quadraticCurveTo(x - s * 0.3, y - s * 0.35, x, y - s);
  } else if (suit === HEARTS) {
    c.moveTo(x, y + s * 0.9);
    c.bezierCurveTo(x - s * 1.5, y - s * 0.15, x - s * 0.65, y - s * 1.3, x, y - s * 0.4);
    c.bezierCurveTo(x + s * 0.65, y - s * 1.3, x + s * 1.5, y - s * 0.15, x, y + s * 0.9);
  } else if (suit === SPADES) {
    c.moveTo(x, y - s);
    c.bezierCurveTo(x + s * 1.5, y + s * 0.1, x + s * 0.65, y + s * 1.05, x + s * 0.08, y + s * 0.35);
    c.lineTo(x + s * 0.35, y + s);
    c.lineTo(x - s * 0.35, y + s);
    c.lineTo(x - s * 0.08, y + s * 0.35);
    c.bezierCurveTo(x - s * 0.65, y + s * 1.05, x - s * 1.5, y + s * 0.1, x, y - s);
  } else {
    for (const [dx, dy] of [[0, -0.5], [-0.52, 0.22], [0.52, 0.22]]) {
      c.moveTo(x + dx * s + s * 0.44, y + dy * s);
      c.arc(x + dx * s, y + dy * s, s * 0.44, 0, Math.PI * 2);
    }
    c.moveTo(x, y);
    c.lineTo(x + s * 0.35, y + s);
    c.lineTo(x - s * 0.35, y + s);
    c.closePath();
  }
  c.fill();
}

/** Draws one card. The top left corner carries rank and suit, so fanned cards stay readable. */
function drawCard(c, card, x, y, w, h, look = {}) {
  c.fillStyle = 'rgba(0,0,0,.3)';
  roundRect(c, x + 2, y + 3, w, h, 8); c.fill();
  c.fillStyle = THEME.face;
  roundRect(c, x, y, w, h, 8); c.fill();
  const s = suitOf(card);
  const color = THEME.suits[s];
  c.fillStyle = color;
  c.textAlign = 'center';
  c.font = `bold ${Math.round(w * 0.31)}px ${INFO.font}`;
  c.fillText(RANK_NAMES[rankOf(card)], x + w * 0.22, y + w * 0.34);
  drawSuit(c, s, x + w * 0.22, y + w * 0.54, w * 0.13);
  const cx = x + w * 0.6;
  const cy = y + h * 0.63;
  if (rankOf(card) >= 9 && rankOf(card) <= 11) {
    // A little crown for the jack, queen and king, with one point more each
    const points = rankOf(card) - 7;
    const cw = w * 0.52;
    c.fillStyle = THEME.crown;
    c.beginPath();
    c.moveTo(cx - cw / 2, cy + w * 0.14);
    for (let i = 0; i < points; i++) {
      const left = cx - cw / 2 + (cw / points) * i;
      c.lineTo(left + cw / points / 2, cy - w * 0.2);
      c.lineTo(left + cw / points, cy);
    }
    c.lineTo(cx + cw / 2, cy + w * 0.14);
    c.closePath(); c.fill();
    c.fillStyle = color;
    drawSuit(c, s, cx, cy + w * 0.34, w * 0.11);
  } else {
    drawSuit(c, s, cx, cy, w * (rankOf(card) === 12 ? 0.3 : 0.22));
  }
  c.lineWidth = look.glow ? 4 : 1.5;
  c.strokeStyle = look.glow || THEME.edge;
  roundRect(c, x, y, w, h, 8); c.stroke();
  if (look.dim) {
    c.fillStyle = 'rgba(20,10,30,.45)';
    roundRect(c, x, y, w, h, 8); c.fill();
  }
}

function drawBack(c, x, y, w, h) {
  c.fillStyle = THEME.back;
  roundRect(c, x, y, w, h, 5); c.fill();
  c.strokeStyle = THEME.backLine;
  c.lineWidth = 1.5;
  roundRect(c, x + 2.5, y + 2.5, w - 5, h - 5, 4); c.stroke();
  c.fillStyle = THEME.backLine;
  drawSuit(c, THEME.backSuit, x + w / 2, y + h / 2, w * 0.22);
}

/* ---------------------------------------------------------
   Table layout: a wide one, and a tall one for phones
   --------------------------------------------------------- */
const tall = () => H > W;

/** Where each card of your hand lies. Two rows on a tall screen. */
function handSpots() {
  const n = S.hands[0].length;
  const spots = [];
  if (tall()) {
    const first = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const row = i < first ? 0 : 1;
      const count = row ? n - first : first;
      const x0 = W / 2 - ((count - 1) * 66 + 62) / 2;
      spots.push({ x: x0 + (row ? i - first : i) * 66, y: H - 196 + row * 96, w: 62, h: 90 });
    }
  } else {
    const gap = Math.min(62, (W - 90) / Math.max(1, n - 1));
    const x0 = W / 2 - ((n - 1) * gap + 76) / 2;
    for (let i = 0; i < n; i++) spots.push({ x: x0 + i * gap, y: H - 118, w: 76, h: 108 });
  }
  return spots;
}

const trickCentre = () => ({ x: W / 2, y: tall() ? 292 : 248 });

/** Name plate of each seat. */
function seatSpot(p) {
  if (p === 0) return { x: W / 2, y: tall() ? H - 246 : H - 158 };
  if (p === 2) return { x: W / 2, y: tall() ? 78 : 52 };
  const side = tall() ? 62 : 110;
  return { x: p === 1 ? side : W - side, y: tall() ? 180 : 225 };
}

function hintButton() {
  return tall() ? { x: W - 76, y: 12, w: 64, h: 40 } : { x: W - 110, y: 14, w: 96, h: 40 };
}

const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

function drawButton(c, b, label, on, size = 19) {
  c.fillStyle = on ? THEME.button : 'rgba(0,0,0,.35)';
  roundRect(c, b.x, b.y, b.w, b.h, Math.min(20, b.h / 2)); c.fill();
  c.strokeStyle = THEME.trim;
  c.lineWidth = 1.5;
  c.stroke();
  c.fillStyle = on ? THEME.buttonInk : '#fff';
  c.font = `bold ${size}px ${INFO.font}`;
  c.textAlign = 'center';
  c.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + size * 0.36, b.w - 8);
}

/** The cards on the table and the other players' face-down fans. */
function drawTable(c) {
  const centre = trickCentre();
  for (let p = 1; p < 4; p++) {
    const s = seatSpot(p);
    const n = S.hands[p].length;
    const gap = tall() ? 6 : 9;
    for (let i = 0; i < n; i++) drawBack(c, s.x - ((n - 1) * gap + 30) / 2 + i * gap, s.y + 24, 30, 44);
  }
  const offsets = [[0, 74], [tall() ? -82 : -100, 0], [0, -74], [tall() ? 82 : 100, 0]];
  const w = tall() ? 62 : 76;
  const h = tall() ? 90 : 108;
  const winner = S.phase === 'trickend' ? trickWinner(S.trick, TRUMPS).p : -1;
  for (const t of S.trick) {
    const [dx, dy] = offsets[t.p];
    // A card slides in from its owner's side of the table
    const slide = reduceMotion || t !== S.trick[S.trick.length - 1] ? 0 : clamp(1 - (S.clock - t.at) / 0.2, 0, 1);
    drawCard(c, t.c, centre.x + dx * (1 + slide) - w / 2, centre.y + dy * (1 + slide) - h / 2, w, h, t.p === winner ? { glow: THEME.glow } : {});
  }
}

/** Your own hand. marks(card) says how each card should look. */
function drawHand(c, marks) {
  const spots = handSpots();
  S.hands[0].forEach((card, i) => {
    const m = marks(card, i);
    const r = spots[i];
    drawCard(c, card, r.x, r.y - (m.lift || 0), r.w, r.h, m);
  });
}

/** Index of the card of your hand at a point, or -1. */
function cardAt(x, y) {
  const spots = handSpots();
  for (let i = spots.length - 1; i >= 0; i--) {
    const r = spots[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y - 18 && y <= r.y + r.h) return i;
  }
  return -1;
}

/* ---------------------------------------------------------
   Rules of hearts (pure functions)
   --------------------------------------------------------- */
const NAMES = ['You', 'Marigold', 'Fenwick', 'Odile'];
const TRUMPS = -1;                              // hearts has no trump suit
const TWO_OF_CLUBS = 0;
const QUEEN = SPADES * 13 + 10;
const JACK = DIAMONDS * 13 + 9;
const PASS_DIRS = [1, 3, 2, 0];                 // left, right, across, keep
const PASS_WORDS = { 1: 'left', 2: 'across', 3: 'right' };

/** Penalty points on one card (the jack of diamonds is counted apart). */
const penalty = (c) => (suitOf(c) === HEARTS ? 1 : c === QUEEN ? 13 : 0);

/** A view holds what one seat knows: { me, hand, trick, played, voids, broken, trickNo, points } */
function legalCards(view) {
  const { hand, trick, broken, trickNo } = view;
  if (!trick.length) {
    if (trickNo === 0) return hand.filter((c) => c === TWO_OF_CLUBS);
    const plain = broken ? hand : hand.filter((c) => suitOf(c) !== HEARTS);
    return plain.length ? plain.slice() : hand.slice();
  }
  const led = suitOf(trick[0].c);
  const follow = hand.filter((c) => suitOf(c) === led);
  if (follow.length) return follow;
  if (trickNo === 0) {
    const clean = hand.filter((c) => !penalty(c));
    if (clean.length) return clean;
  }
  return hand.slice();
}

/** Points of a finished deal. Taking all 26 penalty points "shoots the moon". */
function scoreDeal(points, jackSeat) {
  const moon = points.indexOf(26);
  return points.map((p, seat) => (moon < 0 ? p : seat === moon ? 0 : 26) - (seat === jackSeat ? 10 : 0));
}

/* ---------------------------------------------------------
   Computer players
   --------------------------------------------------------- */
const lowest = (list) => list.reduce((a, b) => (rankOf(b) < rankOf(a) ? b : a));
const highest = (list) => list.reduce((a, b) => (rankOf(b) > rankOf(a) ? b : a));

/** How much a card is worth getting rid of. */
function discardValue(c, view) {
  const queenOut = !view.played[QUEEN] && !view.hand.includes(QUEEN);
  if (c === QUEEN) return 100;
  if (queenOut && suitOf(c) === SPADES && rankOf(c) > 10) return 60 + rankOf(c);
  if (c === JACK && view.jack) return -50;
  if (suitOf(c) === HEARTS) return 30 + rankOf(c);
  const length = view.hand.filter((d) => suitOf(d) === suitOf(c)).length;
  return rankOf(c) * 2 - length;
}

/** The card a sensible player would choose, using only what that seat knows. */
function sensibleCard(view) {
  const legal = legalCards(view);
  if (legal.length === 1) return legal[0];
  const { hand, trick, played } = view;

  if (!trick.length) {
    const queenOut = !played[QUEEN] && !hand.includes(QUEEN);
    const risk = (c) => {
      const s = suitOf(c);
      let below = 0;            // cards the others could play under this one
      let above = 0;
      for (let d = s * 13; d < s * 13 + 13; d++) {
        if (played[d] || hand.includes(d)) continue;
        if (d < c) below++; else above++;
      }
      let r = below - above * 0.6 + rankOf(c) * 0.1;
      if (s === SPADES && queenOut && rankOf(c) > 10) r += 20;
      if (s === SPADES && queenOut && rankOf(c) < 10) r -= 3;      // hunting the queen
      if (c === QUEEN) r += 30;
      return r;
    };
    return legal.reduce((a, b) => (risk(b) < risk(a) ? b : a));
  }

  const led = suitOf(trick[0].c);
  const winner = trickWinner(trick);
  const onTable = trick.reduce((sum, t) => sum + penalty(t.c), 0);

  // Stop someone who has taken every point so far from shooting the moon
  const taken = view.points.reduce((a, b) => a + b, 0);
  const shooter = taken >= 14 ? view.points.findIndex((p) => p === taken) : -1;
  if (shooter >= 0 && shooter !== view.me && winner.p === shooter && onTable > 0) {
    const beat = legal.filter((c) => suitOf(c) === led && c > winner.c && c !== QUEEN);
    if (beat.length) return lowest(beat);
  }

  if (suitOf(legal[0]) !== led || legal.some((c) => suitOf(c) !== led)) {
    return legal.reduce((a, b) => (discardValue(b, view) > discardValue(a, view) ? b : a));
  }
  if (view.jack && legal.includes(JACK) && led === DIAMONDS && trick.length === 3 && wouldWin(trick, JACK)) return JACK;
  const under = legal.filter((c) => c < winner.c);
  if (under.length) return under.includes(QUEEN) ? QUEEN : highest(under);
  const safe = legal.filter((c) => c !== QUEEN);
  const pool = safe.length ? safe : legal;
  const harmless = trick.length === 3 && onTable === 0;
  return harmless || trick.length === 3 ? highest(pool) : lowest(pool);
}

/** Plays the rest of a deal in the computer's head and says how bad it went for `me`. */
function playOut(sim, me) {
  let { turn, trick, broken, trickNo } = sim;
  trick = trick.slice();
  const hands = sim.hands.map((h) => h.slice());
  const played = sim.played.slice();
  const points = sim.points.slice();
  let jackSeat = sim.jackSeat;
  while (trickNo < 13) {
    const card = sim.first !== undefined ? sim.first : sensibleCard({ me: turn, hand: hands[turn], trick, played, broken, trickNo, points, jack: sim.jack });
    sim.first = undefined;
    hands[turn].splice(hands[turn].indexOf(card), 1);
    played[card] = true;
    trick.push({ p: turn, c: card });
    if (suitOf(card) === HEARTS) broken = true;
    turn = (turn + 1) % 4;
    if (trick.length === 4) {
      const w = trickWinner(trick).p;
      for (const t of trick) {
        points[w] += penalty(t.c);
        if (sim.jack && t.c === JACK) jackSeat = w;
      }
      trick = [];
      turn = w;
      trickNo++;
    }
  }
  const result = scoreDeal(points, jackSeat);
  return result[me] - (result[0] + result[1] + result[2] + result[3] - result[me]) / 3;
}

/** The expert: imagines many ways the hidden cards could lie and tries each card in all of them. */
function expertCard(view, samples = 30) {
  const legal = legalCards(view);
  if (legal.length === 1) return legal[0];
  const sizes = [0, 1, 2, 3].map((p) => view.hand.length - (view.trick.some((t) => t.p === p) ? 1 : 0));
  const total = legal.map(() => 0);
  for (let s = 0; s < samples; s++) {
    const hands = imagineHands(view.me, view.hand, sizes, view.played, view.voids);
    legal.forEach((card, i) => {
      total[i] += playOut({ ...view, hands, turn: view.me, first: card }, view.me);
    });
  }
  // The sensible choice wins ties, so the expert never plays something odd for nothing
  const usual = sensibleCard(view);
  let best = legal.indexOf(usual);
  legal.forEach((c, i) => { if (total[i] < total[best] - samples * 0.15) best = i; });
  return legal[best];
}

function chooseCard(view, skill) {
  if (skill >= 3) return expertCard(view);
  if (skill === 0 && random() < 0.7) return pick(legalCards(view));
  if (skill === 1 && random() < 0.25) return pick(legalCards(view));
  return sensibleCard(view);
}

/** Three cards to give away. */
function choosePass(hand, skill) {
  if (skill === 0) {
    const list = hand.slice();
    return [0, 1, 2].map(() => list.splice(Math.floor(random() * list.length), 1)[0]);
  }
  const spades = hand.filter((c) => suitOf(c) === SPADES && c < QUEEN).length;
  const value = (c) => {
    const s = suitOf(c);
    const length = hand.filter((d) => suitOf(d) === s).length;
    if (s === SPADES) return c >= QUEEN ? (spades >= 4 ? 5 : 40 + rankOf(c)) : -5;
    if (s === HEARTS) return rankOf(c) * 1.8 - 4;
    return rankOf(c) + (length <= 3 ? 8 - length : 0);
  };
  return hand.slice().sort((a, b) => value(b) - value(a)).slice(0, 3);
}

/* ---------------------------------------------------------
   Turns. S holds everything about the match being played.
   phase: pass · play · trickend · summary
   --------------------------------------------------------- */
let S = null;
const THINK = 0.5;
const TRICK_PAUSE = 1.1;

function setupLevel(level) {
  S = { level, handNo: 0, totals: [level.head || 0, 0, 0, 0], clock: 0, hints: 0, message: '' };
  newDeal();
}

function newDeal() {
  Object.assign(S, {
    hands: dealCards(), trick: [], played: new Array(52).fill(false),
    voids: [0, 1, 2, 3].map(() => [false, false, false, false]),
    points: [0, 0, 0, 0], jackSeat: -1, broken: false, trickNo: 0, turn: 0, timer: THINK,
    selected: [], received: [], hint: [], cursor: 0, hover: -1, lifted: -1, deal: null,
    passDir: S.level.pass ? PASS_DIRS[S.handNo % 4] : 0,
  });
  if (S.passDir) {
    S.phase = 'pass';
    S.message = `Choose 3 cards to pass ${PASS_WORDS[S.passDir]}`;
  } else {
    startPlay();
  }
}

function startPlay() {
  S.phase = 'play';
  S.turn = S.hands.findIndex((h) => h.includes(TWO_OF_CLUBS));
  S.timer = THINK;
  S.hint = [];
  S.cursor = 0;
  S.message = S.turn === 0 ? 'You hold the 2♣: lead it' : `${NAMES[S.turn]} leads the 2♣`;
}

/** Everyone hands over three cards at the same moment. */
function passCards() {
  if (S.phase !== 'pass' || S.selected.length !== 3) return false;
  const gifts = [S.selected.slice(), ...[1, 2, 3].map((p) => choosePass(S.hands[p], S.level.skill[p - 1]))];
  gifts.forEach((cards, p) => {
    S.hands[p] = S.hands[p].filter((c) => !cards.includes(c));
  });
  gifts.forEach((cards, p) => {
    const to = (p + S.passDir) % 4;
    S.hands[to].push(...cards);
    if (to === 0) S.received = cards;
  });
  S.hands.forEach(sortHand);
  S.selected = [];
  sound.noise(0.18, 0.25, 2500);
  startPlay();
  return true;
}

function viewOf(p) {
  return {
    me: p, hand: S.hands[p], trick: S.trick, played: S.played, voids: S.voids,
    broken: S.broken, trickNo: S.trickNo, points: S.points, jackSeat: S.jackSeat, jack: !!S.level.jack,
  };
}

/** Puts a card on the table, if the rules allow it right now. */
function playCard(card) {
  const p = S.turn;
  if (S.phase !== 'play' || !legalCards(viewOf(p)).includes(card)) return false;
  if (S.trick.length && suitOf(card) !== suitOf(S.trick[0].c)) S.voids[p][suitOf(S.trick[0].c)] = true;
  S.hands[p].splice(S.hands[p].indexOf(card), 1);
  S.played[card] = true;
  S.trick.push({ p, c: card, at: S.clock });
  if (suitOf(card) === HEARTS && !S.broken) {
    S.broken = true;
    floatText('Hearts are broken!', W / 2, trickCentre().y - 130, THEME.glow);
  }
  if (p === 0) { S.hint = []; S.lifted = -1; S.received = []; S.cursor = Math.max(0, Math.min(S.cursor, S.hands[0].length - 1)); }
  sound.noise(0.07, 0.3, 1800);
  if (S.trick.length === 4) {
    S.phase = 'trickend';
    S.timer = TRICK_PAUSE;
    const w = trickWinner(S.trick).p;
    const got = S.trick.reduce((sum, t) => sum + penalty(t.c) - (S.level.jack && t.c === JACK ? 10 : 0), 0);
    S.message = `${w === 0 ? 'You take' : NAMES[w] + ' takes'} the trick` + (got ? ` (${got > 0 ? '+' : ''}${got})` : '');
  } else {
    S.turn = (p + 1) % 4;
    S.timer = THINK;
    S.message = S.turn === 0 ? 'Your turn' : `${NAMES[S.turn]} is thinking…`;
  }
  return true;
}

function takeTrick() {
  const w = trickWinner(S.trick).p;
  for (const t of S.trick) {
    S.points[w] += penalty(t.c);
    if (S.level.jack && t.c === JACK) S.jackSeat = w;
    if (penalty(t.c)) {
      const at = seatSpot(w);
      burst(at.x, at.y, THEME.glow, 6);
    }
  }
  if (S.trick.some((t) => penalty(t.c))) sound.tone(w === 0 ? 180 : 440, 0.2, 'triangle', 0.18, w === 0 ? 120 : 660);
  S.trick = [];
  S.trickNo++;
  S.turn = w;
  S.timer = THINK;
  if (S.trickNo === 13) {
    endDeal();
  } else {
    S.phase = 'play';
    S.message = w === 0 ? 'Your lead' : `${NAMES[w]} leads`;
  }
}

function endDeal() {
  const result = scoreDeal(S.points, S.jackSeat);
  result.forEach((v, p) => { S.totals[p] += v; });
  S.handNo++;
  S.deal = { result, moon: S.points.indexOf(26) };
  S.phase = 'summary';
  S.message = S.deal.moon >= 0 ? `${S.deal.moon === 0 ? 'You shot' : NAMES[S.deal.moon] + ' shot'} the moon!` : 'The deal is over';
  if (S.deal.moon >= 0) sound.win(); else sound.click();
}

/** Leaves the score sheet: the next deal, or the end of the match. */
function carryOn() {
  if (S.phase !== 'summary') return;
  if (S.handNo >= S.level.hands) endMatch();
  else newDeal();
}

function starsFor(totals, level, hints) {
  const mine = totals[0];
  if (mine > Math.min(totals[1], totals[2], totals[3])) return 0;
  if (mine <= level.three && hints === 0) return 3;
  return mine <= level.two ? 2 : 1;
}

function endMatch() {
  const stars = starsFor(S.totals, S.level, S.hints);
  const lead = (S.totals[1] + S.totals[2] + S.totals[3]) / 3 - S.totals[0];
  const best = Math.min(...S.totals);
  endLevel({
    stars, score: Math.max(0, 100 + lead * 10),
    title: stars ? 'You win the table!' : `${NAMES[S.totals.indexOf(best)]} wins`,
    reason: S.totals.map((v, p) => `${NAMES[p]} ${v}`).join(' · '),
  });
}

function updateGame(dt) {
  S.clock += dt;
  if (S.phase === 'trickend') {
    S.timer -= dt;
    if (S.timer <= 0) takeTrick();
  } else if (S.phase === 'play' && S.turn !== 0) {
    S.timer -= dt;
    if (S.timer <= 0) playCard(chooseCard(viewOf(S.turn), S.level.skill[S.turn - 1]));
  }
}

function showHint() {
  if (S.phase === 'pass') S.hint = choosePass(S.hands[0], 2);
  else if (S.phase === 'play' && S.turn === 0) S.hint = [expertCard(viewOf(0))];
  else return;
  S.hints++;
  S.message = 'Hint: look for the glowing ' + (S.hint.length > 1 ? 'cards' : 'card');
}

/* ---------- Controls ---------- */
/** Picks up or puts back a card while passing; plays it otherwise. */
function useCard(index) {
  const card = S.hands[0][index];
  if (card === undefined) return;
  if (S.phase === 'pass') {
    const at = S.selected.indexOf(card);
    if (at >= 0) S.selected.splice(at, 1);
    else if (S.selected.length < 3) S.selected.push(card);
    sound.click();
    S.message = S.selected.length === 3 ? 'Press Pass to hand them over' : `Choose 3 cards to pass ${PASS_WORDS[S.passDir]}`;
  } else if (S.phase === 'play' && S.turn === 0 && !playCard(card)) {
    sound.tone(160, 0.12, 'square', 0.1);
    S.message = S.trickNo === 0 && !S.trick.length ? 'The 2♣ must be led' : S.trick.length ? `You must follow ${SUIT_NAMES[suitOf(S.trick[0].c)]} and avoid points on the first trick` : 'Hearts are not broken yet';
  }
}

function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  return false;
}

function onPress(action) {
  if (S.phase === 'summary') { if (action === 'fire') carryOn(); return; }
  const n = S.hands[0].length;
  if (action === 'left') S.cursor = (S.cursor + n - 1) % n;
  else if (action === 'right') S.cursor = (S.cursor + 1) % n;
  else if (action === 'up' && S.phase === 'pass') passCards();
  else if (action === 'fire') {
    if (S.phase === 'pass' && S.selected.length === 3 && S.selected.includes(S.hands[0][S.cursor]) === false) passCards();
    else useCard(S.cursor);
  }
}

const actionButton = () => ({ x: W / 2 - 90, y: trickCentre().y - 27, w: 180, h: 54 });
const summaryButton = () => ({ x: W / 2 - 90, y: trickCentre().y + 82, w: 180, h: 48 });

function onPointer(type, x, y, kind) {
  const at = cardAt(x, y);
  S.hover = kind === 'touch' ? -1 : at;
  if (type !== 'down') return;
  if (S.phase === 'summary') { if (inside(summaryButton(), x, y)) carryOn(); return; }
  if (inside(hintButton(), x, y)) { showHint(); return; }
  if (S.phase === 'pass' && inside(actionButton(), x, y)) { passCards(); return; }
  if (at < 0) return;
  S.cursor = at;
  // With a finger, the first tap lifts the card and the second one plays it
  if (kind === 'touch' && S.phase === 'play' && S.lifted !== at) { S.lifted = at; return; }
  useCard(at);
}

const hudValues = () => [
  ['Deal', `${Math.min(S.handNo + (S.phase === 'summary' ? 0 : 1), S.level.hands)}/${S.level.hands}`],
  ['You', S.totals[0]],
  ['Best rival', Math.min(S.totals[1], S.totals[2], S.totals[3])],
];

/* ---------------------------------------------------------
   Drawing: plum velvet, gold trim and ivory cards
   --------------------------------------------------------- */
const THEME = {
  face: '#fbf3e4', edge: '#b89456', crown: '#d9a33c', back: '#8e2448', backLine: '#e8c06a', backSuit: HEARTS,
  suits: ['#27364f', '#c2571b', '#1d1726', '#b3163f'], glow: '#ffd66e', button: '#e8c06a', buttonInk: '#3a0f2a', trim: '#e8c06a',
};

function drawVelvet(c) {
  const g = c.createRadialGradient(W / 2, H * 0.4, 60, W / 2, H * 0.45, Math.max(W, H) * 0.75);
  g.addColorStop(0, '#6e2352'); g.addColorStop(1, '#2a0a24');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(232,192,106,.55)';
  c.lineWidth = 2;
  roundRect(c, 7, 7, W - 14, H - 14, 26); c.stroke();
  c.lineWidth = 1;
  roundRect(c, 13, 13, W - 26, H - 26, 20); c.stroke();
  // A rose stitched into the middle of the cloth
  const m = trickCentre();
  c.strokeStyle = 'rgba(232,192,106,.14)';
  c.lineWidth = 2;
  for (let ring = 1; ring <= 3; ring++) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + ring * 0.5;
      c.beginPath();
      c.arc(m.x + Math.cos(a) * ring * 17, m.y + Math.sin(a) * ring * 17, ring * 19, a - 1.2, a + 1.2);
      c.stroke();
    }
  }
}

function drawSeat(c, p) {
  const s = seatSpot(p);
  const turn = (S.phase === 'play') && S.turn === p;
  c.fillStyle = turn ? 'rgba(232,192,106,.95)' : 'rgba(20,4,18,.6)';
  roundRect(c, s.x - 56, s.y - 19, 112, 38, 19); c.fill();
  c.fillStyle = turn ? '#3a0f2a' : '#ffeccd';
  c.textAlign = 'center';
  c.font = 'bold 15px ' + INFO.font;
  c.fillText(NAMES[p], s.x, s.y - 3);
  c.font = '13px ' + INFO.font;
  const now = S.points[p] - (S.jackSeat === p ? 10 : 0);
  c.fillText(`${S.totals[p]} pts` + (S.phase !== 'summary' && now ? ` · ${now > 0 ? '+' : ''}${now}` : ''), s.x, s.y + 13);
}

function drawSummary(c) {
  const m = trickCentre();
  c.fillStyle = 'rgba(20,4,18,.93)';
  roundRect(c, W / 2 - 170, m.y - 140, 340, 284, 18); c.fill();
  c.strokeStyle = THEME.trim; c.lineWidth = 2; c.stroke();
  c.fillStyle = THEME.glow;
  c.textAlign = 'center';
  c.font = 'bold 22px ' + INFO.font;
  c.fillText(S.message, m.x, m.y - 104, 300);
  c.font = '15px ' + INFO.font;
  c.fillStyle = '#e9cfe0';
  c.fillText('this deal', m.x + 40, m.y - 76);
  c.fillText('total', m.x + 120, m.y - 76);
  c.font = '19px ' + INFO.font;
  c.fillStyle = '#fff4e0';
  for (let p = 0; p < 4; p++) {
    const y = m.y - 44 + p * 30;
    c.textAlign = 'left';
    c.fillText(NAMES[p], m.x - 140, y);
    c.textAlign = 'center';
    c.fillText((S.deal.result[p] > 0 ? '+' : '') + S.deal.result[p], m.x + 40, y);
    c.fillText(S.totals[p], m.x + 120, y);
  }
  drawButton(c, summaryButton(), S.handNo >= S.level.hands ? 'See result' : 'Next deal', true);
}

function drawGame(c) {
  drawVelvet(c);
  drawTable(c);
  for (let p = 0; p < 4; p++) drawSeat(c, p);
  drawButton(c, hintButton(), 'Hint (H)', false, 15);

  const legal = S.phase === 'play' && S.turn === 0 ? legalCards(viewOf(0)) : null;
  drawHand(c, (card, i) => {
    const chosen = S.selected.includes(card);
    const focus = i === S.cursor || i === S.hover;
    const look = { lift: chosen ? 18 : i === S.lifted || (focus && S.phase !== 'summary') ? 10 : 0 };
    if (S.hint.includes(card)) look.glow = THEME.glow;
    else if (chosen) look.glow = '#ff8fb1';
    else if (S.received.includes(card)) look.glow = '#8fe3c0';
    else if (focus) look.glow = '#fff';
    if (legal && !legal.includes(card)) look.dim = true;
    return look;
  });

  if (S.phase === 'pass') drawButton(c, actionButton(), `Pass ${PASS_WORDS[S.passDir]} (${S.selected.length}/3)`, S.selected.length === 3);
  if (S.phase === 'summary') {
    drawSummary(c);
  } else {
    const y = tall() ? H - 216 : H - 130;
    c.fillStyle = 'rgba(255,236,205,.95)';
    c.textAlign = 'center';
    c.font = 'italic 17px ' + INFO.font;
    const top = tall() ? 468 : 26;
    if (tall()) c.fillText(S.message, W / 2, y - 62, W - 40);
    else { c.textAlign = 'left'; c.fillText(S.message, 28, top + 14, 290); }
  }
}

/* ---------------------------------------------------------
   Saving: unlocked level, stars and best score per level
   --------------------------------------------------------- */
const STORAGE_KEY = 'retroverse:' + INFO.id;
let progress = { unlocked: 1, levels: {} };

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1, unlocked: progress.unlocked, levels: progress.levels,
      soundOn: sound.on,
    }));
  } catch (e) { /* private mode: play without saving */ }
}

/** Reads the save and checks every value, so a damaged save can't break the game. */
function loadProgress() {
  progress = { unlocked: 1, levels: {} };
  let data = null;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || data.version !== 1) return;
  const whole = (v, max) => (Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
  progress.unlocked = Math.max(1, whole(data.unlocked, LEVELS.length));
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
const game = { state: 'menu', level: 0, silent: false, result: null, endTimer: 0 };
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
  const level = LEVELS[index];
  $('intro-number').textContent = `Level ${index + 1} of ${LEVELS.length}`;
  $('intro-title').textContent = level.name;
  $('intro-text').textContent = level.text;
  $('intro-stars').innerHTML = starRules(level).map((rule) => `<li>★ ${rule}</li>`).join('');
  showScreen('intro');
}

function startLevel(index) {
  game.level = index;
  begin(LEVELS[index]);
}

function begin(level) {
  particles.length = 0;
  floaters.length = 0;
  game.result = null;
  setupLevel(level);
  $('hud-level').textContent = `${game.level + 1} · ${level.name}`;
  showScreen('playing');
  updateHud();
}

const restart = () => startLevel(game.level);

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
  if (won) {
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
  $('result-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= r.stars ? 'on' : ''}">★</span>`).join('');
  $('result-stars').setAttribute('aria-label', r.stars + ' of 3 stars');
  $('result-score').textContent = 'Score: ' + r.score;
  $('result-record').classList.toggle('hidden', !r.record);
  $('next-btn').classList.toggle('hidden', !r.won || game.level + 1 >= LEVELS.length);
  showScreen('result');
}

function goBack() {
  if (game.state === 'playing') pauseGame();
  else if (game.state === 'levels') showMenu();
  else if (game.state === 'paused' || game.state === 'result') showLevels();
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
  // A phone held upright gets a tall table, everything else a wide one
  const upright = window.innerHeight > window.innerWidth * 1.15;
  W = upright ? 480 : 900;
  H = upright ? 760 : 560;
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
