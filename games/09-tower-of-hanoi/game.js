/* =========================================================
   TOWER OF HANOI: Game 09 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas compared with the earlier games:
     - RECURSION: a function that calls itself. The whole puzzle
       is solved by a 3-line recursive function (section 3)
     - STACKS: each peg is an array, and we only ever use
       push() (put a disc on top) and pop() (take the top disc)
     - 2^n − 1: why every extra disc DOUBLES the work
     - DRAG AND DROP with Pointer Events (mouse, pen and touch)
     - ANIMATION WITH EASING along a path (lift, glide, drop)
     - The UNDO pattern: remember every move in a history stack
     - LEVELS with stars, unlocking and saved progress

   How this file is organised:
     1. Constants      (levels, colours, timings)
     2. Game state
     3. Solvers        (the recursive heart of the game)
     4. Game rules     (moves, undo, win, stars, score)
     5. Timer
     6. Watching the solution (the animated recursive demo)
     7. Sound effects
     8. Drawing
     9. Input
    10. User interface (screens, HUD, saving)
    11. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

const PEG_NAMES = ['A', 'B', 'C', 'D'];

// Every level: how many discs, which peg is the Goal (0 = A, 1 = B, 2 = C),
// an optional scrambled start, and an optional move limit.
// `start[i]` is the peg of disc i + 1 (disc 1 is the smallest).
const LEVELS = [
  { name: 'First Steps', discs: 3, target: 2,
    intro: 'Move the whole tower to the Goal peg. Lift one disc at a time, and never put a bigger disc on a smaller one.' },
  { name: 'Four Stones', discs: 4, target: 2,
    intro: 'One more disc. Watch the smallest disc: it moves on every other turn.' },
  { name: 'Lantern Path', discs: 5, target: 2,
    intro: 'Five discs. A secret: with an ODD number of discs, the smallest disc\'s first move goes straight to the Goal.' },
  { name: 'The Middle Shrine', discs: 5, target: 1,
    intro: 'Today the Goal is the MIDDLE peg. The same plan works between any two pegs.' },
  { name: 'Six Moons', discs: 6, target: 2,
    intro: 'An EVEN number of discs: now the smallest disc\'s first move goes to the spare peg, not the Goal.' },
  { name: 'Scattered Stones', discs: 5, target: 2, start: [0, 2, 1, 2, 0],
    intro: 'An earthquake scattered the discs across the temple. Rebuild the tower on the Goal peg. Think about the biggest disc first: where must it go?' },
  { name: 'Seven Gates', discs: 7, target: 2,
    intro: 'Seven discs: 127 moves at best. Stay calm and keep the rhythm.' },
  { name: 'The Monk\'s Vow', discs: 6, target: 2, limitExtra: 5,
    intro: 'The monks allow only a few spare moves. Run out before the tower is complete and the vow is broken.' },
  { name: 'Temple in Ruins', discs: 7, target: 1, start: [2, 0, 1, 1, 2, 0, 2],
    intro: 'Scattered again, and this time the Goal is the middle peg. Start from the biggest disc and work down.' },
  { name: 'The Grand Tower', discs: 8, target: 2,
    intro: 'The great tower: 8 discs and 255 moves at best. Legend says the temple monks are moving a tower of 64.' }
];

// Levels 11–50. Rules (all optional): pegs (3 or 4), line, cycle, closed, cap, banned, stone,
// start, goal, limitExtra, timeLimit (seconds).
const MORE_LEVELS = [
  // ---------- Easy ----------
  { name: 'Stepping Stones', discs: 2, target: 2, line: true,
    intro: 'A new law: discs may only step to a NEIGHBOURING peg. There is no jumping between A and C.' },
  { name: 'Two Shrines', discs: 4, target: 2, goal: [1, 2, 1, 2],
    intro: 'Two shrines to fill: put each disc on the peg where its faint outline waits.' },
  // ---------- Normal ----------
  { name: 'Narrow Bridge', discs: 3, target: 2, line: true,
    intro: 'Three discs, neighbouring steps only. Every disc must cross the middle peg.' },
  { name: 'The River Flows', discs: 3, target: 2, cycle: true,
    intro: 'The temple river flows one way: A → B → C → A. A disc can never go back against it.' },
  { name: 'The Fourth Pillar', discs: 5, pegs: 4, target: 3,
    intro: 'A fourth peg has risen. With two spare pegs the work shrinks, if you use both well.' },
  { name: 'Tiny Alcoves', discs: 5, pegs: 4, target: 3, cap: { 1: 1, 2: 1 },
    intro: 'The two middle alcoves are tiny: pegs B and C can hold only ONE disc each.' },
  { name: 'Sun and Moon', discs: 5, target: 2, goal: [2, 1, 2, 1, 2],
    intro: 'Separate the sun discs from the moon discs: follow the outlines on B and C.' },
  { name: 'Cracked Floor', discs: 4, target: 2, banned: [[3, 1]],
    intro: 'The floor under peg B is cracked: disc 3 (the second biggest) may never rest there.' },
  // ---------- Advanced ----------
  { name: 'Four Winds', discs: 6, pegs: 4, target: 3,
    intro: 'Six discs, four pegs. Build small towers on the spare pegs before you move the giant.' },
  { name: 'The Sleeping Stone', discs: 5, pegs: 4, target: 3, start: [0, 0, 1, 0, 0], goal: [3, 3, 1, 3, 3], stone: [3],
    intro: 'Disc 3 has turned to stone on peg B and will not move. Build around it.' },
  { name: 'Broken Bridge', discs: 3, target: 2, line: true, start: [2, 0, 1],
    intro: 'Scattered discs AND neighbouring steps only. Plan the biggest disc first.' },
  { name: 'Incense Clock', discs: 5, target: 1, timeLimit: 90,
    intro: 'Finish before the incense stick burns out: 90 seconds. The clock starts with your first move.' },
  { name: 'Against the Current', discs: 4, target: 1, cycle: true,
    intro: 'The one-way river again, and the Goal is the middle peg.' },
  { name: 'Trading Places', discs: 5, target: 2, start: [0, 1, 0, 1, 0], goal: [1, 0, 1, 0, 1],
    intro: 'The two shrines must trade places: every disc ends on the other side.' },
  { name: 'Crowded Alcove', discs: 6, target: 2, cap: { 1: 4 }, start: [1, 0, 1, 0, 0, 2],
    intro: 'Scattered discs, and peg B holds at most FOUR. Park with care.' },
  // ---------- Expert ----------
  { name: 'The Sealed Door', discs: 4, target: 1, closed: [[0, 1]],
    intro: 'The door between A and B is sealed: no disc may pass directly between them.' },
  { name: 'Storm of Stones', discs: 6, pegs: 4, target: 0, start: [1, 3, 2, 1, 3, 2],
    intro: 'A storm threw the discs over four pegs. Gather the tower on peg A, far on the left.' },
  { name: 'Forbidden Ground', discs: 5, target: 2, banned: [[5, 1], [1, 2]], goal: [1, 2, 2, 2, 2],
    intro: 'The giant may not touch B, and the gold disc may not touch C: it ends alone on B.' },
  { name: 'The Long Bridge', discs: 4, target: 2, line: true,
    intro: 'Four discs, neighbouring steps only. Eighty careful moves: keep the rhythm.' },
  { name: 'Measured Steps', discs: 6, target: 2, goal: [1, 1, 2, 2, 0, 0], limitExtra: 6,
    intro: 'Three shrines in pairs, and only 6 spare moves. Look before you lift.' },
  { name: 'Twin Guardians', discs: 6, pegs: 4, target: 3, start: [0, 0, 1, 0, 2, 0], goal: [3, 3, 1, 3, 2, 3], stone: [3, 5],
    intro: 'Two stone guardians sleep on B and C. Raise all the other discs on peg D.' },
  // ---------- Master ----------
  { name: 'The Great Wheel', discs: 5, target: 2, cycle: true,
    intro: 'Five discs on the one-way river. The wheel turns many times before the tower stands.' },
  { name: 'Seven Winds', discs: 7, pegs: 4, target: 3, limitExtra: 8,
    intro: 'Seven discs on four pegs with only 8 spare moves.' },
  { name: 'The Heavy Giant', discs: 6, pegs: 4, target: 3, cap: { 1: 3, 2: 2 }, banned: [[6, 1], [6, 2]],
    intro: 'Small alcoves on B and C (three discs on B, two on C), and the giant is too heavy to stop in either.' },
  { name: 'Whirlpool', discs: 5, target: 0, cycle: true, start: [1, 2, 0, 2, 1],
    intro: 'Scattered discs caught in the one-way river. Bring them all home to peg A.' },
  { name: 'Burning Incense', discs: 8, pegs: 4, target: 3, timeLimit: 150,
    intro: 'Eight discs, four pegs, 150 seconds. Think first: the clock waits for your first move.' },
  { name: 'The Seven Offerings', discs: 7, target: 2, goal: [0, 1, 2, 0, 1, 2, 2], limitExtra: 8,
    intro: 'Each disc has its own shrine. Place the biggest first, and waste no more than 8 moves.' },
  // ---------- Challenge ----------
  { name: 'Mountain Path', discs: 4, pegs: 4, target: 3, line: true,
    intro: 'Four pegs in a row, neighbouring steps only. A long walk from A to D.' },
  { name: 'Prayer Wheel', discs: 4, pegs: 4, target: 3, cycle: true,
    intro: 'The river now circles four pegs: A → B → C → D → A.' },
  { name: 'The Iron Bridge', discs: 5, target: 2, line: true,
    intro: 'Five discs, neighbouring steps: 242 moves at best. The pattern repeats in threes.' },
  { name: 'Humble Alcoves', discs: 7, pegs: 4, target: 3, cap: { 1: 3, 2: 2 },
    intro: 'Peg B holds three discs and peg C only two.' },
  { name: 'Guardian and Curse', discs: 6, pegs: 4, target: 3, start: [0, 0, 0, 1, 0, 0], goal: [3, 3, 3, 1, 3, 3], stone: [4], banned: [[6, 2]],
    intro: 'A stone guardian on B, and the giant is cursed never to stand on C.' },
  { name: 'Ruined River', discs: 6, target: 1, cycle: true, start: [0, 2, 1, 0, 2, 0], limitExtra: 12,
    intro: 'A ruined temple on the one-way river, with 12 spare moves.' },
  { name: 'The Mirror Temple', discs: 6, pegs: 4, target: 3, start: [0, 1, 0, 1, 0, 1], goal: [3, 2, 3, 2, 3, 2], limitExtra: 6,
    intro: 'Mirror the two towers from the left side to the right side of the temple.' },
  // ---------- Ultimate ----------
  { name: 'Nine Dragons', discs: 9, pegs: 4, target: 3, limitExtra: 10,
    intro: 'Nine dragon discs and four pegs: 41 moves at best, 10 to spare.' },
  { name: 'Dragon Wheel', discs: 5, pegs: 4, target: 2, cycle: true, goal: [1, 2, 1, 2, 3], limitExtra: 10,
    intro: 'Three shrines on the four-peg river. The current only flows forward.' },
  { name: 'Shattered Bridge', discs: 5, target: 0, line: true, start: [2, 1, 0, 2, 2], limitExtra: 15,
    intro: 'Five scattered discs, neighbouring steps, 15 spare moves. Rebuild on peg A.' },
  { name: 'The Four Guardians', discs: 8, pegs: 4, target: 3, start: [0, 0, 0, 0, 0, 1, 2, 0], goal: [3, 3, 3, 3, 3, 1, 2, 3], stone: [6, 7],
    intro: 'Two guardians sleep on the middle pegs. Raise the other six discs on peg D.' },
  { name: 'Emperor\'s Trial', discs: 6, pegs: 4, target: 2, closed: [[0, 2], [1, 3]], cap: { 1: 2, 3: 2 }, goal: [2, 1, 2, 3, 2, 2],
    intro: 'The diagonal paths are sealed (no A↔C, no B↔D), and B and D hold two discs each.' },
  { name: 'The Eternal Temple', discs: 6, pegs: 4, target: 3, line: true,
    intro: 'The last trial: six discs, four pegs in a row, neighbouring steps only. The monks bow to whoever finishes.' }
];
LEVELS.push.apply(LEVELS, MORE_LEVELS);

// The level screen groups the levels into tiers: [name, last level number]
const TIERS = [['Beginner', 6], ['Easy', 12], ['Normal', 18], ['Advanced', 25],
  ['Expert', 31], ['Master', 37], ['Challenge', 44], ['Ultimate', 50]];

const STONE_COLORS = ['#c9cdd1', '#8b9298', '#4b5258'];

// Disc colours by size: [light, main, dark] for a carved, glossy look
const DISC_COLORS = [
  ['#fff0b3', '#f2cf6b', '#a8781c'],   // 1 gold
  ['#ffd39a', '#e8a33d', '#8f5a12'],   // 2 amber
  ['#c3f0d8', '#6cc59b', '#2b7a5a'],   // 3 pale jade
  ['#f6b49a', '#c8553d', '#7a2c1c'],   // 4 cinnabar
  ['#a8e6c9', '#3fa37d', '#1d5c48'],   // 5 jade
  ['#ffe2b0', '#d9a55a', '#7d5622'],   // 6 honey bronze
  ['#9fd8d0', '#3c8f86', '#1b4f4a'],   // 7 celadon
  ['#efe0b0', '#b89c55', '#6b5520']    // 8 old gold
];

const MOVE_ANIM_MS = 280;       // how long a disc takes to glide to its new peg
const RESULT_DELAY_MS = 900;    // pause to admire the tower before the result screen
const SHAKE_MS = 300;           // illegal move: how long the temple shakes
const DRAG_THRESHOLD = 8;       // pixels a pointer must move before a press becomes a drag

// Demo speed (an object, so the tests can speed it up)
const DEMO_TIMING = {
  hintStepMs: 520,              // "Show me": a calm pace
  replayTotalMs: 26000,         // "Watch the solution": the whole replay takes about this long…
  minStepMs: 90,                // …but each step lasts at least this…
  maxStepMs: 600                // …and at most this
};

const STORAGE_KEY = 'retroverse:tower-of-hanoi';

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

/* =========================================================
   2. GAME STATE
   ========================================================= */

const state = {
  // 'menu' | 'levels' | 'intro' | 'playing' | 'paused' | 'demo' | 'won' | 'failed' | 'result'
  phase: 'menu',
  pausedFrom: 'playing',   // which phase to go back to after a pause

  levelIndex: 0,
  discs: 3,
  target: 2,
  minMoves: 7,
  moveLimit: 0,            // 0 = no limit
  timeLimit: 0,            // seconds, 0 = no limit
  pegCount: 3,

  // Each peg is a STACK of disc sizes: index 0 is the bottom, the last item is the top
  pegs: [[], [], []],
  moves: 0,
  history: [],             // every move as { from, to }: used by Undo
  hintUsed: false,

  held: null,              // peg whose top disc is lifted (click/tap/keyboard), or null
  drag: null,              // { from, x, y } while a disc is being dragged
  cursor: 0,               // keyboard cursor (peg 0, 1 or 2)
  showCursor: false,
  hover: -1,               // peg under the mouse

  anim: null,              // the disc currently gliding: { disc, points, start, duration }
  shakeUntil: 0,
  flash: null,             // { peg, until }: red glow after an illegal move

  // Timer (milliseconds)
  clockStarted: false,
  clockRunning: false,
  startTime: 0,
  elapsedBefore: 0,

  demo: null,              // the running demo: { mode, plan, index, timer, stepMs }
  lastResult: null,

  soundOn: true,
  progress: { unlocked: 1, levels: {} }   // saved between visits
};

let particles = [];        // floating sky lanterns after a win
let resultTimer = null;

// The canvas uses its own coordinate system ("logical pixels") that is scaled to fit.
// Wide screens get a 960 × 560 temple, narrow phones a taller 600 × 700 one.
const view = { w: 960, h: 560, scale: 1 };

/* =========================================================
   3. SOLVERS: the recursive heart of the game
   ---------------------------------------------------------
   To move a tower of n discs from peg `from` to peg `to`:
     1. move the n − 1 smaller discs out of the way (to the spare peg)
     2. move the biggest disc to `to`
     3. move the n − 1 smaller discs back on top of it
   Steps 1 and 3 are the SAME puzzle, just smaller. So the
   function calls itself. When n is 0 there is nothing to do:
   that "base case" is what stops the recursion.
   ========================================================= */

// The classic recursive solver. Returns a list of [from, to] moves.
function hanoi(n, from, to, spare, moves) {
  if (n === 0) return moves;              // base case: no discs, no moves
  hanoi(n - 1, from, spare, to, moves);   // 1. smaller discs out of the way
  moves.push([from, to]);                 // 2. the biggest disc
  hanoi(n - 1, spare, to, from, moves);   // 3. smaller discs back on top
  return moves;
}

// The same idea, but from ANY legal position (scrambled levels, or "Show me"
// in the middle of a level). `positions[i]` is the peg of disc i + 1.
// Each move also remembers the "call stack" at that moment, so the demo
// can show how deep the recursion is.
function solveFrom(positions, target) {
  const pos = positions.slice();
  const moves = [];
  const stack = [];

  // Put discs 1..k onto peg `goal`
  function place(k, goal) {
    if (k === 0) return;                   // base case
    const from = pos[k - 1];
    if (from === goal) {                   // disc k is already where it should be:
      place(k - 1, goal);                  // just deal with the smaller ones
      return;
    }
    const spare = 3 - from - goal;         // pegs are 0, 1, 2, so the third is 3 − a − b
    stack.push(describeCall(k, goal));
    place(k - 1, spare);                   // clear everything smaller onto the spare peg
    moves.push({ disc: k, from: from, to: goal, stack: stack.slice() });
    pos[k - 1] = goal;                     // move disc k
    place(k - 1, goal);                    // and bring the smaller discs on top
    stack.pop();
  }

  place(positions.length, target);
  return moves;
}

function describeCall(k, goal) {
  return (k === 1 ? 'disc 1' : 'discs 1–' + k) + ' → ' + PEG_NAMES[goal];
}

// The fewest moves from a position, without listing them.
// Same reasoning as solveFrom: look at the biggest disc first. If it is not on
// the goal, all smaller discs must first gather on the spare peg (that becomes
// the new goal for them), then it moves (1), then the k − 1 smaller discs
// follow it (2^(k−1) − 1 moves). Together: 2^(k−1) moves for disc k.
function minMovesFrom(positions, target) {
  let goal = target;
  let total = 0;
  for (let k = positions.length; k >= 1; k--) {
    if (positions[k - 1] !== goal) {
      total += 2 ** (k - 1);
      goal = 3 - positions[k - 1] - goal;
    }
  }
  return total;
}

/* ---------- Levels with extra rules: breadth-first search ----------
   The recursive solver only knows the classic puzzle. Levels with extra
   rules are solved by trying every position that is one move away, then two
   moves away, and so on, until the goal shows up. The first time it does,
   that path is a shortest one. */

function pegCountOf(level) { return level.pegs || 3; }

function goalOf(level) {
  return level.goal ? level.goal.slice() : new Array(level.discs).fill(level.target);
}

// The classic puzzle: 3 pegs, no extra rules, one goal tower
function isClassic(level) {
  return !(level.pegs || level.line || level.cycle || level.closed || level.cap ||
    level.banned || level.stone || level.goal);
}

// May disc `disc` travel from peg `from` to peg `to`, when `count` discs
// are already there? (The smaller-on-bigger rule is checked separately.)
function ruleAllows(level, disc, from, to, count) {
  if (level.stone && level.stone.indexOf(disc) !== -1) return false;
  if (level.line && Math.abs(from - to) !== 1) return false;
  if (level.cycle && to !== (from + 1) % pegCountOf(level)) return false;
  if (level.closed && level.closed.some(function (p) {
    return (p[0] === from && p[1] === to) || (p[0] === to && p[1] === from);
  })) return false;
  if (level.banned && level.banned.some(function (b) { return b[0] === disc && b[1] === to; })) return false;
  if (level.cap && level.cap[to] !== undefined && count >= level.cap[to]) return false;
  return true;
}

// Returns the shortest list of moves from `positions` to the goal, or null
function searchSolve(level, positions) {
  const pegCount = pegCountOf(level);
  const n = positions.length;
  const power = [];
  for (let i = 0; i <= n; i++) power.push(Math.pow(pegCount, i));
  const encode = function (list) {
    return list.reduce(function (sum, peg, i) { return sum + peg * power[i]; }, 0);
  };
  const start = encode(positions);
  const goal = encode(goalOf(level));
  const previous = new Int32Array(power[n]).fill(-1);   // the position each one was reached from
  previous[start] = start;
  let frontier = [start];
  while (frontier.length && previous[goal] < 0) {
    const next = [];
    for (const code of frontier) {
      const top = new Array(pegCount).fill(Infinity);
      const count = new Array(pegCount).fill(0);
      for (let i = n - 1; i >= 0; i--) {
        const peg = Math.floor(code / power[i]) % pegCount;
        top[peg] = i + 1;
        count[peg]++;
      }
      for (let from = 0; from < pegCount; from++) {
        const disc = top[from];
        if (disc === Infinity) continue;
        for (let to = 0; to < pegCount; to++) {
          if (to === from || top[to] < disc || !ruleAllows(level, disc, from, to, count[to])) continue;
          const after = code + (to - from) * power[disc - 1];
          if (previous[after] < 0) {
            previous[after] = code;
            next.push(after);
          }
        }
      }
    }
    frontier = next;
  }
  if (previous[goal] < 0) return null;
  const moves = [];
  for (let code = goal; code !== start; code = previous[code]) {
    const before = previous[code];
    for (let i = 0; i < n; i++) {
      const to = Math.floor(code / power[i]) % pegCount;
      const from = Math.floor(before / power[i]) % pegCount;
      if (from !== to) moves.push({ disc: i + 1, from: from, to: to, stack: [] });
    }
  }
  return moves.reverse();
}

// The shortest solution of a level from any position
function planFor(level, positions) {
  return isClassic(level) ? solveFrom(positions, level.target) : searchSolve(level, positions);
}

// The level's extra rules as short sentences
function ruleTexts(level) {
  const texts = [];
  if (pegCountOf(level) === 4) texts.push('Four pegs');
  if (level.line) texts.push('Neighbouring pegs only');
  if (level.cycle) texts.push('One way: ' + PEG_NAMES.slice(0, pegCountOf(level)).concat('A').join(' → '));
  if (level.closed) {
    texts.push('Sealed: ' + level.closed.map(function (p) { return PEG_NAMES[p[0]] + ' ↔ ' + PEG_NAMES[p[1]]; }).join(', '));
  }
  if (level.cap) {
    texts.push(Object.keys(level.cap).map(function (p) { return PEG_NAMES[p] + ' holds ' + level.cap[p]; }).join(', '));
  }
  if (level.banned) {
    texts.push(level.banned.map(function (b) { return 'Disc ' + b[0] + ' never on ' + PEG_NAMES[b[1]]; }).join(', '));
  }
  if (level.stone) texts.push('Stone disc' + (level.stone.length > 1 ? 's ' : ' ') + level.stone.join(' & ') + ' cannot move');
  if (level.goal) texts.push('Match the outlines');
  return texts;
}

// Converting between "pegs" (one stack per peg) and "positions" (peg of each disc)
function positionsFromPegs(pegs) {
  const positions = [];
  pegs.forEach(function (stack, peg) {
    stack.forEach(function (disc) { positions[disc - 1] = peg; });
  });
  return positions;
}

function pegsFromPositions(positions, count) {
  const pegs = [];
  for (let p = 0; p < (count || 3); p++) pegs.push([]);
  for (let disc = positions.length; disc >= 1; disc--) {   // biggest first = at the bottom
    pegs[positions[disc - 1]].push(disc);
  }
  return pegs;
}

function startPositions(level) {
  return level.start ? level.start.slice() : new Array(level.discs).fill(0);
}

/* =========================================================
   4. GAME RULES
   ========================================================= */

function topDisc(peg) {
  const stack = state.pegs[peg];
  return stack.length ? stack[stack.length - 1] : 0;   // 0 = empty peg
}

// The two rules of the temple
function canMove(from, to) {
  if (from === to) return false;
  if (state.pegs[from].length === 0) return false;           // nothing to move
  const destination = topDisc(to);
  if (destination !== 0 && destination < topDisc(from)) return false;   // needs an empty peg or a bigger disc
  return ruleAllows(LEVELS[state.levelIndex], topDisc(from), from, to, state.pegs[to].length);
}

// Set up a level (the board shows its start position)
function setupLevel(index) {
  stopDemo(true);
  clearTimeout(resultTimer);
  const level = LEVELS[index];
  state.levelIndex = index;
  state.discs = level.discs;
  state.target = level.target;
  const positions = startPositions(level);
  state.pegCount = pegCountOf(level);
  state.pegs = pegsFromPositions(positions, state.pegCount);
  state.minMoves = isClassic(level) ? minMovesFrom(positions, level.target) : searchSolve(level, positions).length;
  state.timeLimit = level.timeLimit || 0;
  state.hover = -1;
  state.moveLimit = level.limitExtra ? state.minMoves + level.limitExtra : 0;
  state.moves = 0;
  state.history = [];
  state.hintUsed = false;
  state.held = null;
  state.drag = null;
  state.anim = null;
  state.flash = null;
  state.cursor = positions[positions.length - 1];   // start on the peg with the biggest disc
  state.clockStarted = false;
  state.clockRunning = false;
  state.elapsedBefore = 0;
  state.lastResult = null;
  particles = [];
  updateLevelLabels();
}

// Start playing a level straight away (Retry, R)
function startLevel(index) {
  setupLevel(index);
  hideAllOverlays();
  state.phase = 'playing';
  saveProgress();
  canvas.focus({ preventScroll: true });
}

// Moves the top disc of `from` onto `to` (no rule checks) and animates it
function moveDisc(from, to, startPoint) {
  const g = geometry();
  const disc = state.pegs[from].pop();
  const start = startPoint || { x: pegX(from), y: slotY(g, state.pegs[from].length) };
  state.pegs[to].push(disc);
  const end = { x: pegX(to), y: slotY(g, state.pegs[to].length - 1) };
  startMoveAnimation(disc, start, end, MOVE_ANIM_MS);
  return disc;
}

// A move by the player (or by "Show me"). Returns true if it happened.
function tryMove(from, to, startPoint) {
  if (state.phase !== 'playing' && state.phase !== 'demo') return false;
  if (!canMove(from, to)) {
    illegalMove(from, to, startPoint);
    return false;
  }
  if (!startPoint && state.held === from) startPoint = liftedPoint(from);
  state.held = null;
  moveDisc(from, to, startPoint);
  state.history.push({ from: from, to: to });
  state.moves++;
  if (!state.clockStarted) {             // the clock starts with the first move
    state.clockStarted = true;
    startClock();
  }
  playSound('drop');
  afterMove();
  return true;
}

function illegalMove(from, to, startPoint) {
  const now = performance.now();
  state.shakeUntil = now + SHAKE_MS;
  state.flash = { peg: to, until: now + 450 };
  playSound('illegal');
  // A lifted or dragged disc glides back home
  if (state.pegs[from].length && (startPoint || state.held === from)) {
    const g = geometry();
    const start = startPoint || liftedPoint(from);
    startMoveAnimation(topDisc(from), start, { x: pegX(from), y: slotY(g, state.pegs[from].length - 1) }, MOVE_ANIM_MS);
  }
  state.held = null;
}

// Undo: take the last move back. The history is a stack too: the last move in
// is the first one out. (The undo itself still counts as a move: the monks saw it!)
function undo() {
  if (state.phase !== 'playing') return false;
  if (state.history.length === 0) {
    playSound('illegal');
    return false;
  }
  state.held = null;
  const last = state.history.pop();
  moveDisc(last.to, last.from);
  state.moves++;
  playSound('undo');
  afterMove();
  return true;
}

function isSolved() {
  const goal = goalOf(LEVELS[state.levelIndex]);
  return positionsFromPegs(state.pegs).every(function (peg, i) { return peg === goal[i]; });
}

function afterMove() {
  if (isSolved()) levelComplete();
  else if (state.moveLimit && state.moves >= state.moveLimit) levelFailed();
}

// Stars: 3 for the fewest possible moves, 2 for a little over, 1 for any finish
function starsFor(moves, minMoves, hintUsed, finishedByDemo) {
  let stars = 1;
  if (moves <= minMoves) stars = 3;
  else if (moves <= minMoves + Math.max(2, Math.ceil(minMoves * 0.25))) stars = 2;
  if (hintUsed) stars = Math.min(stars, 2);   // "Show me" costs a star
  if (finishedByDemo) stars = 1;              // the demo did the last move for you
  return stars;
}

// Score: 100 per disc, up to 500 for few moves, up to 300 for speed
function computeScore(discs, moves, minMoves, seconds, hintUsed) {
  const extraMoves = Math.max(0, moves - minMoves);
  const efficiency = Math.max(0, 500 - extraMoves * 25);
  const timeBonus = Math.max(0, Math.round(300 * (1 - seconds / (minMoves * 3))));
  const score = discs * 100 + efficiency + timeBonus;
  return hintUsed ? Math.round(score / 2) : score;
}

function levelComplete() {
  stopClock();
  const finishedByDemo = state.phase === 'demo';
  stopDemo(true);
  state.phase = 'won';
  state.held = null;
  state.drag = null;
  const seconds = Math.floor(elapsedMs() / 1000);
  const stars = starsFor(state.moves, state.minMoves, state.hintUsed, finishedByDemo);
  const score = computeScore(state.discs, state.moves, state.minMoves, seconds, state.hintUsed);
  const newBest = recordResult(state.levelIndex, stars, score);
  state.lastResult = { won: true, stars: stars, score: score, seconds: seconds, moves: state.moves, newBest: newBest };
  spawnLanterns(14);
  playSound('win');
  resultTimer = setTimeout(showResult, reducedMotion ? 300 : RESULT_DELAY_MS);
}

function levelFailed(reason) {
  stopClock();
  stopDemo(true);
  state.phase = 'failed';
  state.held = null;
  state.drag = null;
  state.lastResult = { won: false, stars: 0, score: 0, seconds: Math.floor(elapsedMs() / 1000), moves: state.moves, newBest: false, reason: reason || 'moves' };
  playSound('fail');
  resultTimer = setTimeout(showResult, reducedMotion ? 300 : RESULT_DELAY_MS);
}

// Save stars and best score; unlock the next level. Returns true for a new best score.
function recordResult(index, stars, score) {
  const key = String(index + 1);
  const previous = state.progress.levels[key] || { stars: 0, best: 0 };
  const newBest = score > previous.best;
  state.progress.levels[key] = {
    stars: Math.max(previous.stars, stars),
    best: Math.max(previous.best, score)
  };
  state.progress.unlocked = Math.max(state.progress.unlocked, Math.min(LEVELS.length, index + 2));
  saveProgress();
  return newBest;
}

function togglePause() {
  if (state.phase === 'playing' || state.phase === 'demo') {
    state.pausedFrom = state.phase;
    if (state.demo) clearTimeout(state.demo.timer);
    stopClock();
    state.held = null;
    state.drag = null;
    state.phase = 'paused';
    pauseOverlay.hidden = false;
    document.getElementById('resume-btn').focus({ preventScroll: true });
    playSound('click');
  } else if (state.phase === 'paused') {
    state.phase = state.pausedFrom;
    pauseOverlay.hidden = true;
    if (state.clockStarted && state.lastResult === null && !(state.demo && state.demo.mode === 'replay')) startClock();
    if (state.phase === 'demo') scheduleDemoStep(state.demo.stepMs);
    canvas.focus({ preventScroll: true });
    playSound('click');
  }
}

/* =========================================================
   5. TIMER
   Like Minesweeper: remember WHEN the clock started and subtract.
   ========================================================= */

function startClock() {
  state.startTime = performance.now();
  state.clockRunning = true;
}

function stopClock() {
  if (state.clockRunning) {
    state.elapsedBefore += performance.now() - state.startTime;
    state.clockRunning = false;
  }
}

function elapsedMs() {
  return state.elapsedBefore + (state.clockRunning ? performance.now() - state.startTime : 0);
}

/* =========================================================
   6. WATCHING THE SOLUTION
   "Show me" (mode 'hint') solves from where you are; the moves
   count and it costs a star. "Watch the solution" (mode 'replay')
   replays the perfect solution from the level's start.
   The banner shows the recursion stack for every move.
   ========================================================= */

function startDemo(mode) {
  if (mode === 'hint') {
    if (state.phase !== 'playing') return false;
    state.hintUsed = true;
  } else {
    if (state.phase !== 'result') return false;
    resultOverlay.hidden = true;
    state.pegs = pegsFromPositions(startPositions(LEVELS[state.levelIndex]), state.pegCount);
    state.anim = null;
    particles = [];
  }
  state.held = null;
  state.drag = null;
  const plan = planFor(LEVELS[state.levelIndex], positionsFromPegs(state.pegs));
  if (!plan || !plan.length) return false;
  const stepMs = mode === 'hint'
    ? DEMO_TIMING.hintStepMs
    : Math.max(DEMO_TIMING.minStepMs, Math.min(DEMO_TIMING.maxStepMs, DEMO_TIMING.replayTotalMs / Math.max(1, plan.length)));
  state.demo = { mode: mode, plan: plan, index: 0, timer: null, stepMs: stepMs };
  state.phase = 'demo';
  document.getElementById('demo-title').textContent = mode === 'hint' ? 'Showing you the way (costs a star)' : 'Watching the solution';
  document.getElementById('demo-stop').textContent = mode === 'hint' ? 'Take over' : 'Stop';
  demoBanner.hidden = false;
  updateDemoBanner(null);
  playSound('click');
  scheduleDemoStep(Math.min(500, stepMs + 200));
  return true;
}

function scheduleDemoStep(delay) {
  clearTimeout(state.demo.timer);
  state.demo.timer = setTimeout(demoStep, delay);
}

function demoStep() {
  const demo = state.demo;
  if (!demo || state.phase !== 'demo') return;
  const move = demo.plan[demo.index];
  demo.index++;
  updateDemoBanner(move);
  if (demo.mode === 'hint') {
    tryMove(move.from, move.to);         // counts as your move; may finish the level
    if (state.phase !== 'demo') return;  // the level ended
  } else {
    const g = geometry();
    const disc = state.pegs[move.from].pop();
    const start = { x: pegX(move.from), y: slotY(g, state.pegs[move.from].length) };
    state.pegs[move.to].push(disc);
    startMoveAnimation(disc, start, { x: pegX(move.to), y: slotY(g, state.pegs[move.to].length - 1) },
      Math.min(MOVE_ANIM_MS, demo.stepMs * 0.8));
    if (demo.stepMs >= 150) playSound('tick');
  }
  if (demo.index >= demo.plan.length) {
    // Replay finished: wait a moment, then back to the result screen
    demo.timer = setTimeout(function () { stopDemo(false); }, 900);
    return;
  }
  scheduleDemoStep(demo.stepMs);
}

// Ends a demo. `silent` = the game is moving on anyway (no screen change).
function stopDemo(silent) {
  const demo = state.demo;
  if (!demo) return;
  clearTimeout(demo.timer);
  state.demo = null;
  demoBanner.hidden = true;
  if (silent) return;
  if (demo.mode === 'hint') {
    if (state.phase === 'demo') state.phase = 'playing';
    canvas.focus({ preventScroll: true });
  } else {
    showResult();
  }
}

function updateDemoBanner(move) {
  const demo = state.demo;
  document.getElementById('demo-progress').textContent =
    'Move ' + demo.index + ' / ' + demo.plan.length +
    (move ? (move.stack.length ? ' · recursion depth ' + move.stack.length : ' · shortest-path search') : '');
  const list = document.getElementById('demo-stack');
  list.textContent = '';
  if (!move) return;
  // Show the deepest few calls, like a call stack in a debugger
  const MAX_LINES = 4;
  const frames = move.stack;
  const first = Math.max(0, frames.length - MAX_LINES);
  if (first > 0) addStackLine(list, '… ' + first + ' more call' + (first > 1 ? 's' : '') + ' above', 0);
  for (let i = first; i < frames.length; i++) {
    addStackLine(list, 'move(' + frames[i] + ')', i - first);
  }
  addStackLine(list, '→ disc ' + move.disc + ': ' + PEG_NAMES[move.from] + ' → ' + PEG_NAMES[move.to], frames.length - first);
}

function addStackLine(list, text, indent) {
  const item = document.createElement('li');
  item.textContent = text;
  item.style.paddingLeft = (indent * 10) + 'px';
  list.appendChild(item);
}

/* =========================================================
   7. SOUND EFFECTS (made with the Web Audio API, no files)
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

// A short burst of noise: the "clack" of stone on stone
function noise(duration, volume) {
  const ac = getAudioContext();
  if (!ac) return;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
  }
  const source = ac.createBufferSource();
  const gain = ac.createGain();
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(gain);
  gain.connect(ac.destination);
  source.start();
}

const SOUNDS = {
  pick:    function () { tone(660, 0, 0.07, 'triangle', 0.07, 880); },
  drop:    function () { noise(0.05, 0.12); tone(240, 0, 0.1, 'sine', 0.14, 160); },
  tick:    function () { tone(420, 0, 0.06, 'sine', 0.06, 300); },
  illegal: function () { tone(150, 0, 0.16, 'sawtooth', 0.05); tone(112, 0.06, 0.18, 'sawtooth', 0.04); },
  undo:    function () { tone(760, 0, 0.12, 'triangle', 0.06, 380); },
  // Temple bells: a pentatonic scale
  win:     function () { [523.25, 587.33, 659.25, 783.99, 880, 1046.5].forEach(function (f, i) { tone(f, i * 0.11, 0.7, 'sine', 0.08); }); },
  star:    function () { tone(1318.5, 0, 0.4, 'sine', 0.07); tone(1975.5, 0.02, 0.3, 'sine', 0.03); },
  fail:    function () { tone(196, 0, 1.3, 'sine', 0.2, 180); tone(98, 0, 1.5, 'triangle', 0.12, 92); },
  click:   function () { tone(900, 0, 0.04, 'square', 0.03); }
};

function playSound(name) {
  if (!state.soundOn) return;
  try { SOUNDS[name](); } catch (error) { /* sound is optional */ }
}

/* =========================================================
   8. DRAWING
   ========================================================= */

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const boardWrap = document.getElementById('board-wrap');

// Size the canvas to the window, sharp on high-density screens
function fitBoard() {
  const pageWidth = document.documentElement.clientWidth;
  const narrow = pageWidth < 600;
  view.w = narrow ? 600 : 960;
  view.h = narrow ? 700 : 560;
  const availableWidth = Math.min(pageWidth - 26, 960);
  const availableHeight = Math.max(260, window.innerHeight - 290);
  const cssWidth = Math.max(280, Math.floor(Math.min(availableWidth, availableHeight * view.w / view.h)));
  const cssHeight = Math.round(cssWidth * view.h / view.w);
  boardWrap.style.width = cssWidth + 'px';
  canvas.style.height = cssHeight + 'px';
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  view.scale = cssWidth / view.w;
  ctx.setTransform(view.scale * dpr, 0, 0, view.scale * dpr, 0, 0);
}

// Where everything goes, in logical pixels (depends on the disc count)
function geometry() {
  const n = state.discs;
  const narrow = view.w < 900;
  const baseY = view.h - (narrow ? 96 : 78);            // top of the stone platform
  const discH = Math.min(narrow ? 26 : 34, (baseY - 150) / (n + 1.6));   // slimmer on phones
  const columnWidth = view.w / state.pegCount;
  const maxW = columnWidth - (narrow ? (state.pegCount > 3 ? 8 : 16) : 26);
  const minW = Math.max(36, maxW * 0.3);
  const pegTop = baseY - discH * (Math.max(n, 5) + 0.9);
  return {
    baseY: baseY, discH: discH, maxW: maxW, minW: minW, pegTop: pegTop,
    liftY: pegTop - discH * 1.1,                         // where a lifted disc floats
    rodW: Math.max(8, discH * 0.34)
  };
}

function pegX(peg) {
  return view.w / state.pegCount * (peg + 0.5);
}

// Centre height of the disc in slot `slot` (0 = bottom)
function slotY(g, slot) {
  return g.baseY - g.discH * (slot + 0.5);
}

function discWidth(g, size) {
  if (state.discs <= 1) return g.maxW;
  return g.minW + (g.maxW - g.minW) * (size - 1) / (state.discs - 1);
}

function liftedPoint(peg) {
  return { x: pegX(peg), y: geometry().liftY };
}

// --- Animation along a path: up, across, down ---

function startMoveAnimation(disc, start, end, duration) {
  const g = geometry();
  const lift = Math.min(g.liftY, start.y);
  const raw = [start, { x: start.x, y: lift }, { x: end.x, y: lift }, end];
  const points = raw.filter(function (p, i) {        // drop zero-length steps
    return i === 0 || Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y) > 0.5;
  });
  state.anim = { disc: disc, points: points, start: performance.now(), duration: reducedMotion ? 0 : duration };
}

// Ease in and out: slow start, fast middle, gentle landing
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// Where the animated disc is now, or null when the animation is over
function animPosition(now) {
  const anim = state.anim;
  if (!anim) return null;
  const t = anim.duration > 0 ? Math.min(1, (now - anim.start) / anim.duration) : 1;
  if (t >= 1) { state.anim = null; return null; }
  const pts = anim.points;
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let distance = easeInOutCubic(t) * total;
  for (let i = 1; i < pts.length; i++) {
    const length = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (distance <= length || i === pts.length - 1) {
      const k = length > 0 ? Math.min(1, distance / length) : 1;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k };
    }
    distance -= length;
  }
  return null;
}

// --- Shapes ---

function roundRectPath(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawDisc(cx, cy, w, h, size, glow) {
  const stone = LEVELS[state.levelIndex].stone;
  const isStone = stone !== undefined && stone.indexOf(size) !== -1;
  const colors = isStone ? STONE_COLORS : DISC_COLORS[(size - 1) % DISC_COLORS.length];
  const x = cx - w / 2;
  const y = cy - h / 2 + 1;
  const hh = h - 2;
  const r = hh * 0.36;            // rounded ends, but still a carved slab (not a pill)

  ctx.save();
  if (glow) {
    ctx.shadowColor = 'rgba(242, 207, 107, 0.95)';
    ctx.shadowBlur = 22;
  } else {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
  }
  const body = ctx.createLinearGradient(0, y, 0, y + hh);
  body.addColorStop(0, colors[0]);
  body.addColorStop(0.45, colors[1]);
  body.addColorStop(1, colors[2]);
  roundRectPath(x, y, w, hh, r);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.restore();

  // Carved edge and groove
  roundRectPath(x, y, w, hh, r);
  ctx.strokeStyle = colors[2];
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.moveTo(x + r, y + hh * 0.7);
  ctx.lineTo(x + w - r, y + hh * 0.7);
  ctx.stroke();

  // Carved dots near both ends
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  const dotR = Math.max(1.5, hh * 0.08);
  [x + r * 1.2, x + w - r * 1.2].forEach(function (dx) {
    ctx.beginPath();
    ctx.arc(dx, y + hh * 0.5, dotR, 0, Math.PI * 2);
    ctx.fill();
  });

  // Glossy highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  roundRectPath(x + r * 0.7, y + hh * 0.12, w - r * 1.4, hh * 0.2, hh * 0.1);
  ctx.fill();
}

function drawBackground(now) {
  const W = view.w;
  const H = view.h;

  // Misty evening sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0d2420');
  sky.addColorStop(0.55, '#1f4a41');
  sky.addColorStop(1, '#3b7263');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Moon glow
  const moon = ctx.createRadialGradient(W * 0.5, H * 0.2, 0, W * 0.5, H * 0.2, H * 0.4);
  moon.addColorStop(0, 'rgba(255, 236, 180, 0.35)');
  moon.addColorStop(1, 'rgba(255, 236, 180, 0)');
  ctx.fillStyle = moon;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255, 244, 214, 0.75)';
  ctx.beginPath();
  ctx.arc(W * 0.5, H * 0.2, Math.min(W, H) * 0.045, 0, Math.PI * 2);
  ctx.fill();

  // Two ranges of distant mountains
  drawMountains(H * 0.55, H * 0.13, 'rgba(22, 56, 49, 0.85)', 1.3, 0.7);
  drawMountains(H * 0.66, H * 0.1, 'rgba(15, 40, 35, 0.95)', 2.1, 2.4);

  // Drifting mist bands
  const drift = reducedMotion ? 0 : now / 1000;
  for (let i = 0; i < 3; i++) {
    const y = H * (0.5 + i * 0.12);
    const x = ((drift * (8 + i * 5) + i * 300) % (W + 600)) - 300;
    const mist = ctx.createRadialGradient(x, y, 0, x, y, 300);
    mist.addColorStop(0, 'rgba(200, 228, 218, 0.16)');
    mist.addColorStop(1, 'rgba(200, 228, 218, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(x - 300, y - 300, 600, 600);
  }
}

function drawMountains(baseY, height, color, frequency, phase) {
  const W = view.w;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, view.h);
  for (let x = 0; x <= W; x += 8) {
    const u = x / W * Math.PI * 2 * frequency + phase;
    const y = baseY - height * (0.55 + 0.3 * Math.sin(u) + 0.15 * Math.sin(u * 2.7 + 1));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, view.h);
  ctx.closePath();
  ctx.fill();
}

// The roof beam, side pillars and hanging paper lanterns
function drawTempleFrame(now) {
  const W = view.w;
  const H = view.h;
  // Red lacquer pillars
  [0, W - 18].forEach(function (x) {
    const pillar = ctx.createLinearGradient(x, 0, x + 18, 0);
    pillar.addColorStop(0, '#5c1d12');
    pillar.addColorStop(0.5, '#9b3524');
    pillar.addColorStop(1, '#5c1d12');
    ctx.fillStyle = pillar;
    ctx.fillRect(x, 0, 18, H);
  });
  // Roof beam with a gold trim
  const beam = ctx.createLinearGradient(0, 0, 0, 26);
  beam.addColorStop(0, '#2b1a0e');
  beam.addColorStop(1, '#4a2e17');
  ctx.fillStyle = beam;
  ctx.fillRect(0, 0, W, 26);
  ctx.fillStyle = '#c9a24a';
  ctx.fillRect(0, 26, W, 3);

  const t = reducedMotion ? 0 : now / 1000;
  const positions = [W / 3, W * 2 / 3];
  positions.forEach(function (x, i) {
    drawLantern(x, 26, view.w < 900 ? 30 : 26, Math.sin(t * 1.3 + i * 1.7) * 0.05);
  });
}

function drawLantern(x, top, size, sway) {
  const stringLength = size * 0.9;
  ctx.save();
  ctx.translate(x, top);
  ctx.rotate(sway);
  // String
  ctx.strokeStyle = 'rgba(30, 20, 10, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, stringLength);
  ctx.stroke();
  const cy = stringLength + size * 0.75;
  // Soft glow
  const glow = ctx.createRadialGradient(0, cy, 0, 0, cy, size * 2.6);
  glow.addColorStop(0, 'rgba(255, 170, 80, 0.4)');
  glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-size * 2.6, cy - size * 2.6, size * 5.2, size * 5.2);
  // Paper body
  const body = ctx.createRadialGradient(-size * 0.2, cy - size * 0.2, size * 0.1, 0, cy, size);
  body.addColorStop(0, '#ffd08a');
  body.addColorStop(0.6, '#e2603e');
  body.addColorStop(1, '#9b2f1c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, cy, size * 0.62, size * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ribs
  ctx.strokeStyle = 'rgba(120, 40, 20, 0.45)';
  ctx.lineWidth = 1;
  [-0.35, 0, 0.35].forEach(function (k) {
    ctx.beginPath();
    ctx.ellipse(0, cy, Math.abs(k) * size * 0.62 + 0.5, size * 0.75, 0, -Math.PI / 2, Math.PI / 2, k < 0);
    ctx.stroke();
  });
  // Gold caps and tassel
  ctx.fillStyle = '#c9a24a';
  ctx.fillRect(-size * 0.3, cy - size * 0.8, size * 0.6, size * 0.12);
  ctx.fillRect(-size * 0.3, cy + size * 0.68, size * 0.6, size * 0.12);
  ctx.strokeStyle = '#c9a24a';
  ctx.beginPath();
  ctx.moveTo(0, cy + size * 0.8);
  ctx.lineTo(0, cy + size * 1.15);
  ctx.stroke();
  ctx.restore();
}

function drawPlatform(g) {
  const W = view.w;
  const top = g.baseY;
  // Top surface
  const surface = ctx.createLinearGradient(0, top, 0, top + 14);
  surface.addColorStop(0, '#cfc8b6');
  surface.addColorStop(1, '#9e9684');
  ctx.fillStyle = surface;
  ctx.fillRect(24, top, W - 48, 14);
  // Front face with a carved pattern
  const face = ctx.createLinearGradient(0, top + 14, 0, top + 60);
  face.addColorStop(0, '#7d7566');
  face.addColorStop(1, '#4d4739');
  ctx.fillStyle = face;
  ctx.fillRect(24, top + 14, W - 48, 46);
  ctx.strokeStyle = 'rgba(30, 26, 18, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 40; x < W - 50; x += 28) {
    ctx.strokeRect(x, top + 22, 16, 9);
  }
  // Ground
  ctx.fillStyle = '#132a25';
  ctx.fillRect(0, top + 60, W, view.h - top - 60);
}

// Faint outlines showing where each disc must end up (mixed-goal levels)
function drawGoalOutlines(g) {
  const level = LEVELS[state.levelIndex];
  if (!level.goal) return;
  const wanted = pegsFromPositions(level.goal, state.pegCount);
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 207, 107, 0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + Math.round(g.discH * 0.55) + 'px sans-serif';
  ctx.fillStyle = 'rgba(242, 207, 107, 0.9)';
  wanted.forEach(function (stack, peg) {
    stack.forEach(function (disc, slot) {
      const w = discWidth(g, disc);
      const y = slotY(g, slot);
      if (state.pegs[peg][slot] !== disc) {
        roundRectPath(pegX(peg) - w / 2, y - g.discH / 2 + 2, w, g.discH - 4, g.discH * 0.3);
        ctx.stroke();
        ctx.fillText(String(disc), pegX(peg), y);
      }
    });
  });
  ctx.restore();
}

// Small numbers on the discs, for levels whose rules name a disc
function drawDiscNumber(x, y, h, size) {
  const level = LEVELS[state.levelIndex];
  if (!level.goal && !level.banned && !level.stone) return;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + Math.round(h * 0.6) + 'px sans-serif';
  ctx.fillStyle = 'rgba(30, 20, 5, 0.85)';
  ctx.fillText(String(size), x, y + 1);
}

function drawPeg(g, peg, now) {
  const x = pegX(peg);
  const level = LEVELS[state.levelIndex];
  const isGoal = goalOf(level).indexOf(peg) !== -1;

  // Gold glow under the Goal peg
  if (isGoal) {
    const glow = ctx.createRadialGradient(x, g.baseY, 0, x, g.baseY, g.maxW * 0.7);
    glow.addColorStop(0, 'rgba(242, 207, 107, 0.45)');
    glow.addColorStop(1, 'rgba(242, 207, 107, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - g.maxW, g.baseY - g.maxW * 0.7, g.maxW * 2, g.maxW * 1.4);
  }

  // Where can the lifted / dragged disc go? Those pegs glow softly
  const from = state.drag ? state.drag.from : state.held;
  let legalTarget = false;
  if (from !== null && from !== peg && state.phase === 'playing') {
    legalTarget = canMove(from, peg);
    if (legalTarget) drawPegGlow(g, x, '143, 214, 176', 0.3);
  } else if (state.hover === peg && state.phase === 'playing' && state.pegs[peg].length) {
    drawPegGlow(g, x, '244, 234, 210', 0.12);
  }

  // Red flash after an illegal move
  if (state.flash && state.flash.peg === peg && now < state.flash.until) {
    drawPegGlow(g, x, '220, 90, 60', 0.55 * (state.flash.until - now) / 450);
  }

  // The carved stone rod
  const rod = ctx.createLinearGradient(x - g.rodW / 2, 0, x + g.rodW / 2, 0);
  rod.addColorStop(0, '#6f685d');
  rod.addColorStop(0.45, '#d8d1bf');
  rod.addColorStop(1, '#6f685d');
  ctx.fillStyle = rod;
  roundRectPath(x - g.rodW / 2, g.pegTop, g.rodW, g.baseY - g.pegTop + 2, g.rodW / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 34, 24, 0.35)';
  ctx.lineWidth = 1;
  for (let y = g.pegTop + g.discH; y < g.baseY; y += g.discH) {
    ctx.beginPath();
    ctx.moveTo(x - g.rodW / 2 + 1, y);
    ctx.lineTo(x + g.rodW / 2 - 1, y);
    ctx.stroke();
  }
  // Gold cap (with a jade ring when the lifted disc may land here)
  ctx.fillStyle = isGoal ? '#f2cf6b' : '#c9a24a';
  ctx.beginPath();
  ctx.arc(x, g.pegTop, g.rodW * 0.75, 0, Math.PI * 2);
  ctx.fill();
  if (legalTarget) {
    ctx.strokeStyle = 'rgba(143, 214, 176, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, g.pegTop, g.rodW * 1.3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Carved label on the platform front
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + Math.round(view.w < 900 ? 26 : 22) + 'px "Palatino Linotype", "Book Antiqua", Palatino, "URW Palladio L", P052, Georgia, serif';
  ctx.fillStyle = isGoal ? '#f2cf6b' : 'rgba(232, 224, 205, 0.85)';
  const labelY = g.baseY + 44;
  if (state.pegCount > 3 && view.w < 900) ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText(isGoal ? PEG_NAMES[peg] + ' · GOAL' : PEG_NAMES[peg], x, labelY);

  // This peg's own rules, under its name
  const notes = [];
  if (level.cap && level.cap[peg] !== undefined) notes.push('max ' + level.cap[peg]);
  if (level.banned) {
    const no = level.banned.filter(function (b) { return b[1] === peg; }).map(function (b) { return b[0]; });
    if (no.length) notes.push('not ' + no.join(','));
  }
  if (notes.length) {
    ctx.font = 'bold ' + (view.w < 900 ? 22 : 16) + 'px sans-serif';
    ctx.fillStyle = '#ffb4a0';
    ctx.fillText(notes.join(' · '), x, g.baseY + (view.w < 900 ? 76 : 64));
  }

  // Keyboard cursor: a small gold arrow under the peg
  if (state.showCursor && state.cursor === peg && (state.phase === 'playing')) {
    const bob = reducedMotion ? 0 : Math.sin(now / 200) * 2;
    ctx.fillStyle = '#fff1b8';
    ctx.beginPath();
    ctx.moveTo(x, g.baseY + 18 + bob);
    ctx.lineTo(x - 9, g.baseY + 28 + bob);
    ctx.lineTo(x + 9, g.baseY + 28 + bob);
    ctx.closePath();
    ctx.fill();
  }
}

// A soft, narrow beam of light along a peg's rod, strongest at the bottom.
// Two layers (a wide faint one and a narrow brighter one) give soft edges.
function drawPegGlow(g, x, rgb, alpha) {
  const top = g.pegTop - 12;
  [[g.rodW * 3.2, 0.45], [g.rodW * 1.7, 0.8]].forEach(function (layer) {
    const halfWidth = layer[0];
    const glow = ctx.createLinearGradient(0, g.baseY, 0, top);
    glow.addColorStop(0, 'rgba(' + rgb + ', ' + (alpha * layer[1]).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(' + rgb + ', 0)');
    ctx.fillStyle = glow;
    roundRectPath(x - halfWidth, top, halfWidth * 2, g.baseY - top, halfWidth);
    ctx.fill();
  });
}

function drawStacks(g, now, animDisc) {
  for (let peg = 0; peg < state.pegCount; peg++) {
    const stack = state.pegs[peg];
    for (let slot = 0; slot < stack.length; slot++) {
      const disc = stack[slot];
      const isTop = slot === stack.length - 1;
      if (disc === animDisc) continue;                                   // gliding: drawn later
      if (isTop && (state.held === peg || (state.drag && state.drag.from === peg))) continue;
      drawDisc(pegX(peg), slotY(g, slot), discWidth(g, disc), g.discH, disc, false);
      drawDiscNumber(pegX(peg), slotY(g, slot), g.discH, disc);
    }
  }
}

// --- Sky lanterns that float up after a win ---

function spawnLanterns(count) {
  if (reducedMotion) return;
  for (let i = 0; i < count; i++) {
    particles.push({
      x: 40 + Math.random() * (view.w - 80),
      y: view.h + Math.random() * 120,
      vy: -(40 + Math.random() * 45),
      phase: Math.random() * Math.PI * 2,
      size: 10 + Math.random() * 8,
      life: 4 + Math.random() * 2
    });
  }
}

function updateParticles(dt) {
  particles.forEach(function (p) {
    p.y += p.vy * dt;
    p.phase += dt * 1.5;
    p.life -= dt;
  });
  particles = particles.filter(function (p) { return p.life > 0 && p.y > -40; });
}

function drawParticles() {
  particles.forEach(function (p) {
    const x = p.x + Math.sin(p.phase) * 10;
    const alpha = Math.min(1, p.life);
    const glow = ctx.createRadialGradient(x, p.y, 0, x, p.y, p.size * 2.5);
    glow.addColorStop(0, 'rgba(255, 180, 90, ' + (0.45 * alpha).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - p.size * 2.5, p.y - p.size * 2.5, p.size * 5, p.size * 5);
    ctx.fillStyle = 'rgba(255, 196, 120, ' + alpha.toFixed(3) + ')';
    roundRectPath(x - p.size * 0.5, p.y - p.size * 0.7, p.size, p.size * 1.3, p.size * 0.3);
    ctx.fill();
  });
}

function draw(now) {
  const g = geometry();
  ctx.save();
  if (now < state.shakeUntil && !reducedMotion) {
    ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 3);
  }
  drawBackground(now);
  drawPlatform(g);
  drawTempleFrame(now);
  for (let peg = 0; peg < state.pegCount; peg++) drawPeg(g, peg, now);
  drawGoalOutlines(g);

  const position = animPosition(now);
  const animDisc = position && state.anim ? state.anim.disc : 0;
  drawStacks(g, now, animDisc);
  drawParticles();

  // On top: the gliding disc, the lifted disc, the dragged disc
  if (animDisc) {
    drawDisc(position.x, position.y, discWidth(g, animDisc), g.discH, animDisc, false);
    drawDiscNumber(position.x, position.y, g.discH, animDisc);
  }
  if (state.held !== null && state.pegs[state.held].length) {
    const disc = topDisc(state.held);
    const bob = reducedMotion ? 0 : Math.sin(now / 180) * 3;
    drawDisc(pegX(state.held), g.liftY + bob, discWidth(g, disc), g.discH, disc, true);
    drawDiscNumber(pegX(state.held), g.liftY + bob, g.discH, disc);
  }
  if (state.drag && state.pegs[state.drag.from].length) {
    const disc = topDisc(state.drag.from);
    drawDisc(state.drag.x, state.drag.y, discWidth(g, disc), g.discH, disc, true);
    drawDiscNumber(state.drag.x, state.drag.y, g.discH, disc);
  }
  ctx.restore();
}

// --- The loop: draw + keep the counters up to date ---

let lastFrameTime = performance.now();

function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  updateParticles(dt);
  draw(now);
  updateHud();
  requestAnimationFrame(gameLoop);
}

/* =========================================================
   9. INPUT
   One function, tapPeg(), turns clicks, taps and keys into the
   same "lift or drop" action. Dragging is handled separately.
   ========================================================= */

function canPlay() {
  return state.phase === 'playing';
}

// Lift the top disc of `peg`, or drop the lifted disc onto it
function tapPeg(peg) {
  if (!canPlay()) return;
  state.cursor = peg;
  if (state.held === null) {
    if (state.pegs[peg].length === 0) return;   // nothing to lift
    state.held = peg;
    playSound('pick');
  } else if (state.held === peg) {
    // Put it back down
    startMoveAnimation(topDisc(peg), liftedPoint(peg), { x: pegX(peg), y: slotY(geometry(), state.pegs[peg].length - 1) }, MOVE_ANIM_MS * 0.6);
    state.held = null;
    playSound('tick');
  } else {
    tryMove(state.held, peg);
  }
}

// Pointer position in logical canvas pixels
function pointFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * view.w,
    y: (event.clientY - rect.top) / rect.height * view.h
  };
}

function pegAtPoint(point) {
  return Math.max(0, Math.min(state.pegCount - 1, Math.floor(point.x / (view.w / state.pegCount))));
}

let pointerPress = null;   // the current mouse/finger press: { peg, x, y, dragging, pointerId }

canvas.addEventListener('pointerdown', function (event) {
  if (!canPlay() || event.button > 0) return;
  canvas.focus({ preventScroll: true });
  const point = pointFromEvent(event);
  pointerPress = { peg: pegAtPoint(point), x: event.clientX, y: event.clientY, dragging: false, pointerId: event.pointerId };
  state.showCursor = false;
  try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* not supported */ }
});

canvas.addEventListener('pointermove', function (event) {
  const point = pointFromEvent(event);
  state.hover = pegAtPoint(point);
  if (!pointerPress || !canPlay()) return;

  // A press turns into a drag once the pointer has moved a little
  if (!pointerPress.dragging && Math.hypot(event.clientX - pointerPress.x, event.clientY - pointerPress.y) > DRAG_THRESHOLD) {
    if (state.pegs[pointerPress.peg].length === 0) return;
    pointerPress.dragging = true;
    state.held = null;
    state.drag = { from: pointerPress.peg, x: point.x, y: point.y };
    playSound('pick');
  }
  if (pointerPress.dragging && state.drag) {
    state.drag.x = point.x;
    state.drag.y = point.y;
  }
});

canvas.addEventListener('pointerup', function (event) {
  if (!pointerPress) return;
  const current = pointerPress;
  pointerPress = null;
  if (!canPlay()) { state.drag = null; return; }
  const point = pointFromEvent(event);
  if (current.dragging && state.drag) {
    const from = state.drag.from;
    const to = pegAtPoint(point);
    const dropPoint = { x: state.drag.x, y: state.drag.y };
    state.drag = null;
    if (to === from) {
      // Dropped back on its own peg: glide home
      startMoveAnimation(topDisc(from), dropPoint, { x: pegX(from), y: slotY(geometry(), state.pegs[from].length - 1) }, MOVE_ANIM_MS * 0.6);
      playSound('tick');
    } else {
      tryMove(from, to, dropPoint);
    }
  } else {
    tapPeg(current.peg);
  }
});

canvas.addEventListener('pointercancel', function () {
  pointerPress = null;
  state.drag = null;
});

canvas.addEventListener('pointerleave', function () {
  state.hover = -1;
});

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

document.addEventListener('keydown', function (event) {
  const key = event.key.toLowerCase();

  // Ctrl+Z / Cmd+Z = undo (checked before other modifier keys are ignored)
  if ((event.ctrlKey || event.metaKey) && key === 'z') {
    event.preventDefault();
    undo();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;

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

  if (key === 'r' && ['playing', 'demo', 'result', 'won', 'failed'].includes(state.phase)) {
    playSound('click');
    startLevel(state.levelIndex);
    return;
  }

  if (state.phase === 'demo') {
    if (key === ' ' && !isInteractiveElement(event.target)) { event.preventDefault(); stopDemo(false); }
    return;
  }

  if (!canPlay()) return;

  if (['1', '2', '3', '4'].indexOf(key) !== -1 && Number(key) <= state.pegCount) {
    state.showCursor = true;
    tapPeg(Number(key) - 1);
  } else if (key === 'arrowleft' || key === 'arrowright') {
    event.preventDefault();
    state.showCursor = true;
    state.cursor = Math.max(0, Math.min(state.pegCount - 1, state.cursor + (key === 'arrowleft' ? -1 : 1)));
  } else if (key === 'arrowup') {
    event.preventDefault();
    state.showCursor = true;
    if (state.held === null) tapPeg(state.cursor);
  } else if (key === 'arrowdown') {
    event.preventDefault();
    state.showCursor = true;
    if (state.held !== null) tapPeg(state.cursor);
  } else if ((key === ' ' || key === 'enter') && !isInteractiveElement(event.target)) {
    event.preventDefault();
    state.showCursor = true;
    tapPeg(state.cursor);
  } else if (key === 'u') {
    undo();
  } else if (key === 'h') {
    startDemo('hint');
  }
});

// Pause when the tab is hidden, so the clock doesn't run
document.addEventListener('visibilitychange', function () {
  if (document.hidden && (state.phase === 'playing' || state.phase === 'demo')) togglePause();
});

window.addEventListener('resize', fitBoard);

/* =========================================================
   10. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const levelsOverlay = document.getElementById('levels');
const introOverlay = document.getElementById('intro');
const pauseOverlay = document.getElementById('pause');
const resultOverlay = document.getElementById('result');
const demoBanner = document.getElementById('demo-banner');
const soundButton = document.getElementById('sound-btn');

function hideAllOverlays() {
  [menuOverlay, levelsOverlay, introOverlay, pauseOverlay, resultOverlay].forEach(function (overlay) {
    overlay.hidden = true;
  });
}

function formatTime(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function setText(id, text) {
  const element = document.getElementById(id);
  if (element.textContent !== text) element.textContent = text;
}

function updateLevelLabels() {
  setText('level-number', 'Level ' + (state.levelIndex + 1) + ' of ' + LEVELS.length);
  setText('level-title', LEVELS[state.levelIndex].name);
  document.getElementById('left-counter').hidden = state.moveLimit === 0;
  const rules = ruleTexts(LEVELS[state.levelIndex]);
  setText('rule-note', rules.join(' · '));
  document.getElementById('rule-note').hidden = rules.length === 0;
}

function updateHud() {
  setText('moves', String(state.moves));
  setText('fewest', String(state.minMoves));
  if (state.timeLimit) {
    const remaining = Math.max(0, Math.ceil(state.timeLimit - elapsedMs() / 1000));
    setText('timer', formatTime(remaining));
    if (state.phase === 'playing' && elapsedMs() >= state.timeLimit * 1000) levelFailed('time');
  } else {
    setText('timer', formatTime(Math.floor(elapsedMs() / 1000)));
  }
  setText('timer-label', state.timeLimit ? 'Time left' : 'Time');
  if (state.moveLimit) {
    const left = Math.max(0, state.moveLimit - state.moves);
    setText('moves-left', String(left));
    document.getElementById('left-counter').classList.toggle('warning', left <= 5);
  }
  setDisabled('undo-btn', !(state.phase === 'playing' && state.history.length > 0));
  setDisabled('hint-btn', state.phase !== 'playing');
  setDisabled('pause-btn', !['playing', 'demo', 'paused'].includes(state.phase));
  setDisabled('restart-btn', !['playing', 'demo', 'paused', 'result', 'won', 'failed'].includes(state.phase));
  const pauseLabel = state.phase === 'paused' ? 'Resume' : 'Pause';
  setText('pause-btn', pauseLabel);
}

function setDisabled(id, disabled) {
  const element = document.getElementById(id);
  if (element.disabled !== disabled) element.disabled = disabled;
}

function totalStars() {
  return Object.keys(state.progress.levels).reduce(function (sum, key) {
    return sum + (state.progress.levels[key].stars || 0);
  }, 0);
}

// --- Screens ---

function leaveCurrentScreen() {
  clearTimeout(resultTimer);
  stopDemo(true);
  stopClock();
  state.held = null;
  state.drag = null;
  hideAllOverlays();
}

function openMenu() {
  leaveCurrentScreen();
  state.phase = 'menu';
  setText('total-stars', totalStars() + ' / ' + LEVELS.length * 3 + ' stars');
  menuOverlay.hidden = false;
  document.getElementById('play-btn').focus({ preventScroll: true });
}

function openLevels() {
  leaveCurrentScreen();
  state.phase = 'levels';
  renderLevelGrid();
  levelsOverlay.hidden = false;
  const focusTile = document.querySelector('.level-tile.current') || document.querySelector('.level-tile');
  focusTile.focus({ preventScroll: true });
  playSound('click');
}

const LOCK_SVG = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

function renderLevelGrid() {
  const grid = document.getElementById('level-grid');
  grid.textContent = '';
  let tierIndex = 0;
  LEVELS.forEach(function (level, index) {
    if (index === 0 || index >= TIERS[tierIndex - 1][1]) {
      const heading = document.createElement('h3');
      heading.className = 'tier-title';
      heading.textContent = TIERS[tierIndex][0];
      grid.appendChild(heading);
      tierIndex++;
    }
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
  setupLevel(index);           // the board behind shows the start position
  state.phase = 'intro';
  const level = LEVELS[index];
  setText('intro-number', 'Level ' + (index + 1));
  setText('intro-title', level.name);
  setText('intro-text', level.intro);
  const facts = document.getElementById('intro-facts');
  facts.textContent = '';
  const items = [
    ['Discs', String(level.discs)],
    ['Goal', level.goal ? 'the outlines' : 'peg ' + PEG_NAMES[level.target] + (level.target === 1 && !level.pegs ? ' (middle)' : '')],
    ['Fewest moves', String(state.minMoves)]
  ];
  if (state.moveLimit) items.push(['Move limit', String(state.moveLimit)]);
  if (state.timeLimit) items.push(['Time limit', formatTime(state.timeLimit)]);
  ruleTexts(level).forEach(function (text) { items.push(['Rule', text]); });
  const record = state.progress.levels[String(index + 1)];
  if (record && record.best) items.push(['Best', record.best + ' pts · ' + '★'.repeat(record.stars)]);
  items.forEach(function (item) {
    const li = document.createElement('li');
    li.innerHTML = item[0] + ': <b></b>';
    li.querySelector('b').textContent = item[1];
    facts.appendChild(li);
  });
  introOverlay.hidden = false;
  document.getElementById('intro-start').focus({ preventScroll: true });
  playSound('click');
}

function beginLevel() {
  if (state.phase !== 'intro') return;
  hideAllOverlays();
  state.phase = 'playing';
  saveProgress();
  playSound('click');
  canvas.focus({ preventScroll: true });
}

function showResult() {
  resultTimer = null;
  const result = state.lastResult;
  if (!result) return;
  state.phase = 'result';
  hideAllOverlays();
  const isLast = state.levelIndex === LEVELS.length - 1;
  const failTitle = result.reason === 'time' ? 'The Incense Burned Out' : 'The Vow Is Broken';
  setText('result-title', result.won ? (isLast ? 'The Eternal Temple Stands!' : 'Tower Complete!') : failTitle);
  const starBox = document.getElementById('result-stars');
  starBox.setAttribute('aria-label', result.stars + ' of 3 stars');
  starBox.querySelectorAll('.star').forEach(function (star, i) {
    star.classList.remove('on');
    void star.offsetWidth;   // restart the CSS animation
    if (i < result.stars) star.classList.add('on');
  });
  setText('result-score', String(result.score));
  document.getElementById('new-best').hidden = !result.newBest;
  setText('result-text', result.won
    ? result.moves + ' moves (fewest possible: ' + state.minMoves + ') · ' + formatTime(result.seconds) +
      (state.hintUsed ? ' · used "Show me"' : '')
    : result.reason === 'time'
      ? 'Out of time: ' + formatTime(state.timeLimit) + ' was the limit.'
      : 'Out of moves: ' + result.moves + ' of ' + state.moveLimit + ' used.');
  const nextButton = document.getElementById('next-btn');
  nextButton.hidden = !result.won || isLast;
  resultOverlay.hidden = false;
  (nextButton.hidden ? document.getElementById('retry-btn') : nextButton).focus({ preventScroll: true });
  for (let i = 0; i < result.stars; i++) {
    setTimeout(function () { playSound('star'); }, reducedMotion ? 0 : 250 * i + 150);
  }
}

// Esc: one step back
function goBack() {
  if (state.phase === 'demo' && state.demo && state.demo.mode === 'replay') { stopDemo(false); return; }
  if (['playing', 'paused', 'demo', 'result', 'intro', 'won', 'failed'].includes(state.phase)) { openLevels(); return; }
  if (state.phase === 'levels') openMenu();
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  saveProgress();
  playSound('click');
}

// --- Saving (localStorage keeps progress between visits) ---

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
        if (index >= 1 && index <= LEVELS.length && record && typeof record === 'object') {
          state.progress.levels[key] = {
            stars: Math.max(0, Math.min(3, Number(record.stars) || 0)),
            best: Math.max(0, Number(record.best) || 0)
          };
        }
      });
    }
    // A save made with fewer levels: if its last level is done, open the next one
    const last = state.progress.levels[String(state.progress.unlocked)];
    if (last && last.stars > 0) state.progress.unlocked = Math.min(LEVELS.length, state.progress.unlocked + 1);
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
document.getElementById('pause-levels').addEventListener('click', openLevels);
document.getElementById('next-btn').addEventListener('click', function () { openIntro(state.levelIndex + 1); });
document.getElementById('retry-btn').addEventListener('click', function () { playSound('click'); startLevel(state.levelIndex); });
document.getElementById('watch-btn').addEventListener('click', function () { startDemo('replay'); });
document.getElementById('result-levels').addEventListener('click', openLevels);
document.getElementById('result-menu').addEventListener('click', openMenu);
document.getElementById('demo-stop').addEventListener('click', function () { stopDemo(false); });
document.getElementById('undo-btn').addEventListener('click', undo);
document.getElementById('hint-btn').addEventListener('click', function () { startDemo('hint'); });
document.getElementById('restart-btn').addEventListener('click', function () { playSound('click'); startLevel(state.levelIndex); });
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
  setupLevel(state.levelIndex);   // show a tower behind the menu
  fitBoard();
  openMenu();
  requestAnimationFrame(gameLoop);
}

init();
