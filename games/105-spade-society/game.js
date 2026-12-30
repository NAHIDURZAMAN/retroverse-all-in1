/* =========================================================
   105 · SPADE SOCIETY: game.js
   Partnership spades: you and a computer partner against two
   computer rivals. Plain JavaScript and canvas, no libraries.

   Sections: levels → helpers and sound → cards → rules and
             computer players → turns → drawing → shared shell
   ========================================================= */
'use strict';

let W = 900;
let H = 560;
const INFO = { id: 'spade-society', font: 'Georgia, serif' };

/* ---------------------------------------------------------
   Levels
   hands: deals in the match · partner, skill: how well your
   partner and the rivals (left, right) play, 0 … 3 · nil: may a
   player bid no tricks at all · limit: bags that cost 100 points
   head: the rivals' starting score · two, three: winning margins
   --------------------------------------------------------- */
const LEVELS = [
  { name: 'Open Invitation', text: 'One deal. Say how many tricks you will take, then take them together with Juniper. The rivals start at −30.', hands: 1, partner: 2, skill: [0, 0], limit: 10, head: -30, two: 30, three: 60 },
  { name: 'Guest Pass', text: 'Two deals. Your bid and Juniper’s are added together.', hands: 2, partner: 2, skill: [0, 1], limit: 10, two: 60, three: 110 },
  { name: 'Trump Room', text: 'Barnaby and Sable know when to trump. Spades beat everything else.', hands: 2, partner: 2, skill: [1, 1], limit: 10, two: 30, three: 70 },
  { name: 'Nil Night', text: 'Now you may bid nil: take no trick at all for 100 points, or lose 100 trying.', hands: 3, partner: 2, skill: [1, 1], nil: true, limit: 10, two: 50, three: 100 },
  { name: 'Bag Check', text: 'Extra tricks are bags. Here only 5 bags cost you 100 points, so bid honestly.', hands: 3, partner: 2, skill: [1, 2], nil: true, limit: 5, two: 80, three: 140 },
  { name: 'Uphill Club', text: 'The rivals start 40 points ahead.', hands: 3, partner: 2, skill: [2, 2], nil: true, limit: 10, head: 40, two: 40, three: 80 },
  { name: 'Quiet Partner', text: 'Juniper is daydreaming tonight. You will have to carry the team.', hands: 3, partner: 1, skill: [2, 2], nil: true, limit: 10, two: 50, three: 110 },
  { name: 'Sharp Suits', text: 'Sable counts every card, and Juniper has woken up.', hands: 4, partner: 3, skill: [2, 3], nil: true, limit: 7, two: 50, three: 100 },
  { name: 'Members Only', text: 'Two experts, a 50 point start against you, and a tight bag limit.', hands: 4, partner: 3, skill: [3, 3], nil: true, limit: 5, head: 50, two: 60, three: 120 },
  { name: "The Chair's Table", text: 'Five deals against the best players in the club.', hands: 5, partner: 3, skill: [3, 3], nil: true, limit: 10, two: 80, three: 160 },
];
const starRules = (l) => ['Beat the rivals', `Win by ${l.two} points or more`, `Win by ${l.three} points or more, without a hint`];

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
   Rules of partnership spades (pure functions)
   Team 0: you and Juniper (seats 0 and 2). Team 1: seats 1 and 3.
   --------------------------------------------------------- */
const NAMES = ['You', 'Barnaby', 'Juniper', 'Sable'];
const TRUMPS = SPADES;

/** A view holds what one seat knows: { me, hand, trick, played, voids, broken, bids, won } */
function legalCards(view) {
  const { hand, trick, broken } = view;
  if (!trick.length) {
    const plain = broken ? hand : hand.filter((c) => suitOf(c) !== SPADES);
    return plain.length ? plain.slice() : hand.slice();
  }
  const follow = hand.filter((c) => suitOf(c) === suitOf(trick[0].c));
  return follow.length ? follow : hand.slice();
}

/**
 * Scores one deal for a team. The bids of the two partners are added up;
 * a nil bid (0) is scored by itself. Every extra trick is a "bag" worth
 * 1 point, and each time `limit` bags pile up they cost 100.
 */
function scoreTeam(bids, won, team, bags, limit) {
  let contract = 0;
  let tricks = 0;
  let points = 0;
  let extra = 0;
  for (const seat of [team, team + 2]) {
    if (bids[seat] === 0) {
      points += won[seat] === 0 ? 100 : -100;
      extra += won[seat];
    } else {
      contract += bids[seat];
      tricks += won[seat];
    }
  }
  if (contract) {
    if (tricks >= contract) {
      points += contract * 10;
      extra += tricks - contract;
    } else {
      points -= contract * 10;
    }
  }
  points += extra;
  let total = bags + extra;
  let penalty = 0;
  while (total >= limit) { total -= limit; penalty += 100; }
  return { points: points - penalty, bags: total, newBags: extra, penalty, contract, tricks };
}

/* ---------------------------------------------------------
   Computer players
   --------------------------------------------------------- */
/** A trump always counts as "higher" than the other suits when we sort by strength. */
const strength = (c) => rankOf(c) + (suitOf(c) === SPADES ? 20 : 0);
const weakest = (list) => list.reduce((a, b) => (strength(b) < strength(a) ? b : a));
const strongest = (list) => list.reduce((a, b) => (strength(b) > strength(a) ? b : a));

/** How many tricks a team still has to take to make its bid. */
function needOf(view, team) {
  let need = 0;
  for (const seat of [team, team + 2]) if (view.bids[seat] > 0) need += view.bids[seat] - view.won[seat];
  return need;
}

const nilAlive = (view, seat) => view.bids[seat] === 0 && view.won[seat] === 0;

/** The card a sensible player would choose, using only what that seat knows. */
function sensibleCard(view) {
  const legal = legalCards(view);
  if (legal.length === 1) return legal[0];
  const { trick, me } = view;
  const partner = (me + 2) % 4;
  const lead = !trick.length;
  const winners = lead ? [] : legal.filter((c) => wouldWin(trick, c, SPADES));
  const losers = lead ? [] : legal.filter((c) => !wouldWin(trick, c, SPADES));
  const winner = lead ? null : trickWinner(trick, SPADES).p;
  const last = trick.length === 3;

  if (nilAlive(view, me)) {                       // you promised to take nothing: hide
    if (lead) return weakest(legal);
    if (losers.length) return strongest(losers);
    return last ? strongest(legal) : weakest(legal);
  }
  if (nilAlive(view, partner)) {                  // protect your partner's nil
    const theirTurnDone = trick.some((t) => t.p === partner);
    if (lead) {
      const bosses = legal.filter((c) => isBoss(c, view));
      return bosses.length ? weakest(bosses) : strongest(legal);
    }
    if (winners.length && winner === partner) return weakest(winners);
    if (winners.length && !theirTurnDone) return strongest(winners);
  }
  // Keep a rival's nil stuck with a trick it is winning
  if (!lead && winner % 2 !== me % 2 && nilAlive(view, winner) && losers.length) return strongest(losers);
  if (lead && (nilAlive(view, (me + 1) % 4) || nilAlive(view, (me + 3) % 4))) return weakest(legal);

  const need = needOf(view, me % 2);
  if (need > 0) {
    if (lead) {
      const bosses = legal.filter((c) => suitOf(c) !== SPADES && isBoss(c, view));
      if (bosses.length) return strongest(bosses);
      const trumps = legal.filter((c) => suitOf(c) === SPADES);
      if (trumps.length >= 4 && trumps.some((c) => isBoss(c, view))) return strongest(trumps);
      return weakest(legal);
    }
    const partnerCard = winner === partner ? trickWinner(trick, SPADES).c : -1;
    if (winner === partner && (last || rankOf(partnerCard) >= 11 || isBoss(partnerCard, view))) return weakest(legal);
    if (!winners.length) return weakest(legal);
    if (last) return weakest(winners);
    const bosses = winners.filter((c) => isBoss(c, view));
    if (bosses.length) return weakest(bosses);
    if (suitOf(winners[0]) !== suitOf(trick[0].c)) return weakest(winners);     // trumping in
    return trick.length === 2 ? strongest(winners) : weakest(legal);
  }

  // The bid is made: avoid extra tricks
  if (lead) return weakest(legal);
  if (losers.length) return strongest(losers);
  return last ? strongest(legal) : weakest(legal);
}

/** Plays the rest of a deal in the computer's head and says how well it went for `me`. */
function playOut(sim, me) {
  let { turn, broken } = sim;
  const trick = sim.trick.slice();
  const hands = sim.hands.map((h) => h.slice());
  const played = sim.played.slice();
  const won = sim.won.slice();
  let first = sim.first;
  while (hands[turn].length) {
    const card = first !== undefined ? first : sensibleCard({ me: turn, hand: hands[turn], trick, played, broken, bids: sim.bids, won });
    first = undefined;
    hands[turn].splice(hands[turn].indexOf(card), 1);
    played[card] = true;
    trick.push({ p: turn, c: card });
    if (suitOf(card) === SPADES) broken = true;
    turn = (turn + 1) % 4;
    if (trick.length === 4) {
      turn = trickWinner(trick, SPADES).p;
      won[turn]++;
      trick.length = 0;
    }
  }
  const worth = (team) => {
    const r = scoreTeam(sim.bids, won, team, 0, 1000);
    return r.points - r.newBags * (100 / sim.limit);
  };
  return worth(me % 2) - worth(1 - (me % 2));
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
  legal.forEach((c, i) => { if (total[i] > total[best] + samples * 1.5) best = i; });
  return legal[best];
}

function chooseCard(view, skill) {
  if (skill >= 3) return expertCard(view);
  if (skill === 0 && random() < 0.6) return pick(legalCards(view));
  if (skill === 1 && random() < 0.2) return pick(legalCards(view));
  return sensibleCard(view);
}

/** How many tricks this hand looks likely to win. */
function countTricks(hand) {
  const of = (s) => hand.filter((c) => suitOf(c) === s);
  const trumps = of(SPADES);
  const has = (list, r) => list.some((c) => rankOf(c) === r);
  let sum = 0;
  let ruffs = 0;
  for (const s of [CLUBS, DIAMONDS, HEARTS]) {
    const list = of(s);
    if (has(list, 12)) sum += 0.95;
    if (has(list, 11)) sum += list.length >= 2 && list.length <= 5 ? 0.65 : 0.2;
    if (has(list, 10) && list.length >= 3 && list.length <= 4 && (has(list, 12) || has(list, 11))) sum += 0.3;
    if (list.length < 2) ruffs += 2 - list.length;
  }
  if (has(trumps, 12)) sum += 1;
  if (has(trumps, 11)) sum += trumps.length >= 2 ? 0.9 : 0.4;
  if (has(trumps, 10)) sum += trumps.length >= 3 ? 0.65 : 0.2;
  sum += Math.max(0, trumps.length - 3) * 0.85;
  sum += Math.min(ruffs, Math.min(trumps.length, 3)) * 0.45;
  return sum;
}

function chooseBid(hand, skill, nilAllowed, partnerBid) {
  const sum = countTricks(hand);
  if (nilAllowed && skill >= 2 && partnerBid !== 0 && sum < 1 &&
      !hand.some((c) => rankOf(c) === 12 || (suitOf(c) === SPADES && rankOf(c) > 8))) return 0;
  const guess = skill === 0 ? Math.round(sum + random() * 3 - 1.5) : skill === 1 ? Math.round(sum + random() - 0.5) : Math.round(sum);
  return clamp(guess, 1, 13);
}

/* ---------------------------------------------------------
   Turns. S holds everything about the match being played.
   phase: bid · play · trickend · summary
   --------------------------------------------------------- */
let S = null;
const THINK = 0.5;
const TRICK_PAUSE = 1.1;
const skillOf = (p) => (p === 2 ? S.level.partner : S.level.skill[p === 1 ? 0 : 1]);

function setupLevel(level) {
  S = { level, handNo: 0, score: [0, level.head || 0], bags: [0, 0], clock: 0, hints: 0, message: '' };
  newDeal();
}

function newDeal() {
  Object.assign(S, {
    hands: dealCards(), trick: [], played: new Array(52).fill(false),
    voids: [0, 1, 2, 3].map(() => [false, false, false, false]),
    bids: [-1, -1, -1, -1], won: [0, 0, 0, 0], broken: false, tricks: 0,
    turn: S.handNo % 4, timer: THINK * 1.6, hint: [], cursor: 0, hover: -1, lifted: -1, deal: null,
    myBid: 3, phase: 'bid',
  });
  S.myBid = clamp(Math.round(countTricks(S.hands[0])), 1, 13);
  if (S.level.nil && S.myBid > 3) S.myBid = 3;
  S.message = S.turn === 0 ? 'You bid first: how many tricks?' : `${NAMES[S.turn]} bids first`;
}

const lowestBid = () => (S.level.nil ? 0 : 1);
const bidName = (b) => (b === 0 ? 'Nil' : String(b));

function changeBid(step) {
  if (S.phase !== 'bid' || S.turn !== 0) return;
  S.myBid = clamp(S.myBid + step, lowestBid(), 13);
  sound.click();
}

/** Writes down a bid and moves on; after four bids the play starts. */
function placeBid(bid) {
  if (S.phase !== 'bid' || bid < lowestBid() || bid > 13) return false;
  const p = S.turn;
  S.bids[p] = bid;
  sound.tone(400 + p * 70, 0.12, 'triangle', 0.18);
  S.turn = (p + 1) % 4;
  S.timer = THINK;
  S.hint = [];
  if (S.bids.every((b) => b >= 0)) {
    S.phase = 'play';
    S.turn = S.handNo % 4;
    S.timer = THINK * 2;
    S.message = S.turn === 0 ? 'Your lead' : `${NAMES[S.turn]} leads`;
  } else {
    S.message = S.turn === 0 ? 'Your bid: how many tricks?' : `${NAMES[p]} bids ${bidName(bid)}`;
  }
  return true;
}

function viewOf(p) {
  return {
    me: p, hand: S.hands[p], trick: S.trick, played: S.played, voids: S.voids,
    broken: S.broken, bids: S.bids, won: S.won, limit: S.level.limit,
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
  if (suitOf(card) === SPADES && !S.broken) {
    S.broken = true;
    floatText('Spades are broken!', W / 2, trickCentre().y - 130, THEME.glow);
  }
  if (p === 0) { S.hint = []; S.lifted = -1; S.cursor = Math.max(0, Math.min(S.cursor, S.hands[0].length - 1)); }
  sound.noise(0.07, 0.3, 1800);
  if (S.trick.length === 4) {
    S.phase = 'trickend';
    S.timer = TRICK_PAUSE;
    const w = trickWinner(S.trick, SPADES).p;
    S.message = `${w === 0 ? 'You take' : NAMES[w] + ' takes'} the trick`;
  } else {
    S.turn = (p + 1) % 4;
    S.timer = THINK;
    S.message = S.turn === 0 ? 'Your turn' : `${NAMES[S.turn]} is thinking…`;
  }
  return true;
}

function takeTrick() {
  const w = trickWinner(S.trick, SPADES).p;
  S.won[w]++;
  S.tricks++;
  const at = seatSpot(w);
  burst(at.x, at.y, THEME.glow, 8);
  sound.tone(w % 2 === 0 ? 660 : 300, 0.14, 'triangle', 0.16);
  S.trick = [];
  S.turn = w;
  S.timer = THINK;
  if (S.tricks === 13) {
    endDeal();
  } else {
    S.phase = 'play';
    S.message = w === 0 ? 'Your lead' : `${NAMES[w]} leads`;
  }
}

function endDeal() {
  S.deal = [0, 1].map((team) => scoreTeam(S.bids, S.won, team, S.bags[team], S.level.limit));
  S.deal.forEach((r, team) => { S.score[team] += r.points; S.bags[team] = r.bags; });
  S.handNo++;
  S.phase = 'summary';
  S.message = matchOver() ? 'Last deal played' : S.handNo >= S.level.hands ? 'All square: one more deal' : 'The deal is over';
  sound.click();
}

/** A level lasts a set number of deals, and goes on while the scores are level. */
const matchOver = () => S.handNo >= S.level.hands && S.score[0] !== S.score[1];

/** Leaves the score sheet: the next deal, or the end of the match. */
function carryOn() {
  if (S.phase !== 'summary') return;
  if (matchOver()) endMatch();
  else newDeal();
}

function starsFor(margin, level, hints) {
  if (margin <= 0) return 0;
  if (margin >= level.three && hints === 0) return 3;
  return margin >= level.two ? 2 : 1;
}

function endMatch() {
  const margin = S.score[0] - S.score[1];
  const stars = starsFor(margin, S.level, S.hints);
  endLevel({
    stars, score: Math.max(0, 200 + margin),
    title: stars ? 'The club is yours!' : 'The rivals win',
    reason: `You and Juniper ${S.score[0]} · Barnaby and Sable ${S.score[1]}`,
  });
}

function updateGame(dt) {
  S.clock += dt;
  if (S.phase === 'trickend') {
    S.timer -= dt;
    if (S.timer <= 0) takeTrick();
  } else if ((S.phase === 'play' || S.phase === 'bid') && S.turn !== 0) {
    S.timer -= dt;
    if (S.timer > 0) return;
    if (S.phase === 'bid') placeBid(chooseBid(S.hands[S.turn], skillOf(S.turn), S.level.nil, S.bids[(S.turn + 2) % 4]));
    else playCard(chooseCard(viewOf(S.turn), skillOf(S.turn)));
  }
}

function showHint() {
  if (S.turn !== 0) return;
  if (S.phase === 'bid') {
    S.myBid = chooseBid(S.hands[0], 2, S.level.nil, S.bids[2]);
    S.message = `Hint: a bid of ${bidName(S.myBid)} looks right`;
  } else if (S.phase === 'play') {
    S.hint = [expertCard(viewOf(0))];
    S.message = 'Hint: look for the glowing card';
  } else {
    return;
  }
  S.hints++;
}

/* ---------- Controls ---------- */
function useCard(index) {
  const card = S.hands[0][index];
  if (card === undefined || S.phase !== 'play' || S.turn !== 0) return;
  if (!playCard(card)) {
    sound.tone(160, 0.12, 'square', 0.1);
    S.message = S.trick.length ? `You must follow ${SUIT_NAMES[suitOf(S.trick[0].c)]}` : 'Spades are not broken yet';
  }
}

function onKey(key) {
  if (key === 'h') { showHint(); return true; }
  return false;
}

function onPress(action) {
  if (S.phase === 'summary') { if (action === 'fire') carryOn(); return; }
  if (S.phase === 'bid') {
    if (action === 'left' || action === 'down') changeBid(-1);
    else if (action === 'right' || action === 'up') changeBid(1);
    else if (action === 'fire' && S.turn === 0) placeBid(S.myBid);
    return;
  }
  const n = S.hands[0].length;
  if (!n) return;
  if (action === 'left') S.cursor = (S.cursor + n - 1) % n;
  else if (action === 'right') S.cursor = (S.cursor + 1) % n;
  else if (action === 'fire') useCard(S.cursor);
}

function bidButtons() {
  const y = trickCentre().y - 8;
  return {
    less: { x: W / 2 - 118, y, w: 56, h: 52 },
    more: { x: W / 2 + 62, y, w: 56, h: 52 },
    ok: { x: W / 2 - 80, y: y + 64, w: 160, h: 48 },
  };
}
const summaryButton = () => ({ x: W / 2 - 90, y: trickCentre().y + 92, w: 180, h: 48 });

function onPointer(type, x, y, kind) {
  const at = cardAt(x, y);
  S.hover = kind === 'touch' ? -1 : at;
  if (type !== 'down') return;
  if (S.phase === 'summary') { if (inside(summaryButton(), x, y)) carryOn(); return; }
  if (inside(hintButton(), x, y)) { showHint(); return; }
  if (S.phase === 'bid') {
    const b = bidButtons();
    if (S.turn !== 0) return;
    if (inside(b.less, x, y)) changeBid(-1);
    else if (inside(b.more, x, y)) changeBid(1);
    else if (inside(b.ok, x, y)) placeBid(S.myBid);
    return;
  }
  if (at < 0) return;
  S.cursor = at;
  // With a finger, the first tap lifts the card and the second one plays it
  if (kind === 'touch' && S.lifted !== at) { S.lifted = at; return; }
  useCard(at);
}

const hudValues = () => [
  ['Deal', `${Math.min(S.handNo + (S.phase === 'summary' ? 0 : 1), Math.max(S.level.hands, S.handNo + 1))}/${S.level.hands}`],
  ['Us', S.score[0]],
  ['Them', S.score[1]],
];

/* ---------------------------------------------------------
   Drawing: a midnight-blue club room with brass art-deco lines
   --------------------------------------------------------- */
const THEME = {
  face: '#f4f1e8', edge: '#9b8550', crown: '#c9a24a', back: '#10343f', backLine: '#d8b765', backSuit: SPADES,
  suits: ['#0f6b4f', '#b4531f', '#101828', '#b21f35'], glow: '#7ff0d4', button: '#d8b765', buttonInk: '#0b1a2b', trim: '#d8b765',
};

function drawRoom(c) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#132c47'); g.addColorStop(1, '#070f1d');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // Brass sunbursts rising from the floor and hanging from the ceiling
  c.strokeStyle = 'rgba(216,183,101,.13)';
  c.lineWidth = 2;
  for (const [ox, oy, dir] of [[W / 2, H + 20, -1], [W / 2, -20, 1]]) {
    for (let i = 1; i < 16; i++) {
      const a = (i / 16) * Math.PI;
      c.beginPath();
      c.moveTo(ox + Math.cos(a) * 80, oy + Math.sin(a) * 80 * dir);
      c.lineTo(ox + Math.cos(a) * W, oy + Math.sin(a) * W * 0.6 * dir);
      c.stroke();
    }
  }
  // The eight-sided table
  const m = trickCentre();
  const rx = tall() ? 170 : 250;
  const ry = 150;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    c.lineTo(m.x + Math.cos(a) * rx, m.y + Math.sin(a) * ry);
  }
  c.closePath();
  c.fillStyle = '#0d3f3b';
  c.fill();
  c.strokeStyle = THEME.trim;
  c.lineWidth = 4;
  c.stroke();
  c.strokeStyle = 'rgba(216,183,101,.3)';
  c.lineWidth = 1;
  c.strokeRect(10, 10, W - 20, H - 20);
}

function drawSeat(c, p) {
  const s = seatSpot(p);
  const turn = (S.phase === 'play' || S.phase === 'bid') && S.turn === p;
  c.fillStyle = turn ? THEME.trim : 'rgba(3,10,20,.75)';
  roundRect(c, s.x - 56, s.y - 19, 112, 38, 8); c.fill();
  c.strokeStyle = p % 2 === 0 ? '#7ff0d4' : '#ff9a76';       // team colour
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = turn ? '#0b1a2b' : '#f4ead0';
  c.textAlign = 'center';
  c.font = 'bold 15px ' + INFO.font;
  c.fillText(NAMES[p], s.x, s.y - 3);
  c.font = '13px ' + INFO.font;
  const line = S.bids[p] < 0 ? 'no bid yet' : S.phase === 'bid' ? 'bids ' + bidName(S.bids[p]) : S.bids[p] === 0 ? `nil · took ${S.won[p]}` : `${S.won[p]} of ${S.bids[p]}`;
  c.fillText(line, s.x, s.y + 13);
}

function drawBidding(c) {
  const b = bidButtons();
  const m = trickCentre();
  c.fillStyle = 'rgba(3,10,20,.9)';
  roundRect(c, m.x - 138, m.y - 52, 276, 170, 14); c.fill();
  c.strokeStyle = THEME.trim; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#f4ead0';
  c.textAlign = 'center';
  c.font = '17px ' + INFO.font;
  c.fillText('Your bid', m.x, m.y - 26);
  c.font = 'bold 40px ' + INFO.font;
  c.fillText(bidName(S.myBid), m.x, m.y + 32);
  drawButton(c, b.less, '−', S.myBid > lowestBid(), 28);
  drawButton(c, b.more, '+', S.myBid < 13, 28);
  drawButton(c, b.ok, `Bid ${bidName(S.myBid)}`, true);
}

function drawSummary(c) {
  const m = trickCentre();
  c.fillStyle = 'rgba(3,10,20,.94)';
  roundRect(c, W / 2 - 180, m.y - 140, 360, 296, 14); c.fill();
  c.strokeStyle = THEME.trim; c.lineWidth = 2; c.stroke();
  c.fillStyle = THEME.trim;
  c.textAlign = 'center';
  c.font = 'bold 21px ' + INFO.font;
  c.fillText(S.message, m.x, m.y - 108, 320);
  c.font = 'bold 17px ' + INFO.font;
  c.fillStyle = '#7ff0d4'; c.fillText('Us', m.x + 40, m.y - 74);
  c.fillStyle = '#ff9a76'; c.fillText('Them', m.x + 120, m.y - 74);
  const signed = (v) => (v > 0 ? '+' : '') + v;
  const rows = [
    ['Bid', (r) => r.contract], ['Tricks', (r, t) => S.won[t] + S.won[t + 2]], ['This deal', (r) => signed(r.points)],
    ['Bags', (r) => `${r.bags} of ${S.level.limit}`], ['Total', (r, t) => S.score[t]],
  ];
  c.font = '18px ' + INFO.font;
  c.fillStyle = '#f4ead0';
  rows.forEach(([label, value], i) => {
    const y = m.y - 44 + i * 27;
    c.textAlign = 'left';
    c.fillText(label, m.x - 150, y);
    c.textAlign = 'center';
    S.deal.forEach((r, t) => c.fillText(value(r, t), m.x + 40 + t * 80, y));
  });
  drawButton(c, summaryButton(), matchOver() ? 'See result' : 'Next deal', true);
}

function drawGame(c) {
  drawRoom(c);
  drawTable(c);
  for (let p = 0; p < 4; p++) drawSeat(c, p);
  drawButton(c, hintButton(), 'Hint (H)', false, 15);

  const legal = S.phase === 'play' && S.turn === 0 ? legalCards(viewOf(0)) : null;
  drawHand(c, (card, i) => {
    const focus = S.phase !== 'bid' && S.phase !== 'summary' && (i === S.cursor || i === S.hover);
    const look = { lift: i === S.lifted || focus ? 12 : 0 };
    if (S.hint.includes(card)) look.glow = THEME.glow;
    else if (focus) look.glow = '#fff';
    if (legal && !legal.includes(card)) look.dim = true;
    return look;
  });

  if (S.phase === 'bid' && S.turn === 0) drawBidding(c);
  if (S.phase === 'summary') {
    drawSummary(c);
  } else {
    c.fillStyle = '#f4ead0';
    c.textAlign = 'center';
    c.font = 'italic 17px ' + INFO.font;
    if (tall()) c.fillText(S.message, W / 2, H - 278, W - 40);
    else { c.textAlign = 'left'; c.fillText(S.message, 28, 40, 300); }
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
