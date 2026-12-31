/* =========================================================
   WHACK-A-MOLE: Game 10 of "My Game Collection"
   ---------------------------------------------------------
   Plain JavaScript + HTML5 Canvas. No libraries, no build step.

   New ideas in this game:
     - DELTA TIME: everything moves by "seconds since the last
       frame", so the game runs at the same speed on any screen
     - SPAWN SCHEDULES: timers that decide when the next critter
       pops up, getting faster during a round (a difficulty curve)
     - WEIGHTED RANDOM CHOICE: moles are common, golden moles rare
     - A STATE MACHINE per hole:
         hidden → rising → up → sinking → hidden
                     └──────┴─── (whack!) → hit → hidden
     - HIT TESTING on a scaled canvas: turning a click on a big
       screen into a position in a tiny 160 × 120 pixel world
     - PIXEL ART: sprites stored as text, drawn at low resolution
       and scaled up by a whole number with smoothing turned off
     - LEVELS with stars, unlocking and saved progress

   How this file is organised:
     1. Constants      (world size, critters, levels, keys)
     2. Game state
     3. Pixel art      (sprites, the pixel font, backgrounds)
     4. Game rules     (spawning, the hole state machine, whacking)
     5. Levels and progress (stars, unlocking, saving)
     6. The game loop  (delta time)
     7. Sound effects
     8. Drawing
     9. Input          (pointer, keyboard)
    10. User interface (screens, HUD, buttons)
    11. Start-up
   ========================================================= */

'use strict';

/* =========================================================
   1. CONSTANTS
   ========================================================= */

// The game world is a tiny 160 × 120 pixel picture, scaled up to fit
// the screen. Every position in this file uses these small units.
const VIEW_W = 160;
const VIEW_H = 120;

const SPRITE_W = 14;            // every critter sprite is 14 × 13 pixels
const SPRITE_H = 13;

// How long each step of a critter's life lasts (seconds)
const RISE_TIME = 0.14;
const SINK_TIME = 0.16;
const HIT_TIME = 0.45;          // the "bonk!" animation
const COUNTDOWN_TIME = 1.6;     // READY… GO!
const END_DELAY = 1.3;          // "TIME!" shows this long before the results

const GOLDEN_UP_FACTOR = 0.55;  // golden moles stay up for only 55% of the time
const ROUND_RAMP = 0.2;         // spawns get up to 20% faster as the clock runs down
const COMBO_STEP = 5;           // every 5 hits in a row raise the multiplier…
const MAX_MULTIPLIER = 4;       // …up to ×4
const BUNNY_PENALTY = 20;       // points lost for bonking a bunny
const BOMB_PENALTY = 5;         // seconds lost for hitting a bomb
const HURRY_SECONDS = 5;        // the clock ticks during the last 5 seconds

const CRITTERS = {
  mole:   { label: 'Mole',        good: true,  points: 10, rule: '+10 points' },
  golden: { label: 'Golden mole', good: true,  points: 30, rule: '+30 points, but quick!' },
  bunny:  { label: 'Bunny',       good: false, points: 0,  rule: "Don't hit! −20 points" },
  bomb:   { label: 'Bomb',        good: false, points: 0,  rule: "Don't hit! −5 seconds" },
  helmet: { label: 'Helmet mole', good: true,  points: 25, rule: 'Two hits: +25 points', hp: 2 },
  thief:  { label: 'Thief mole',  good: true,  points: 20, rule: '+20. If it escapes: −30' },
  clock:  { label: 'Clock',       good: true,  points: 5,  rule: '+4 seconds', optional: true },
  frost:  { label: 'Frost charm', good: true,  points: 5,  rule: 'Slows everyone for 4 s', optional: true },
  king:   { label: 'Mole King',   good: true,  points: 50, rule: 'Every hit hurts the King', optional: true }
};

const THIEF_PENALTY = 30;       // points a thief takes when it gets away
const CLOCK_BONUS = 4;          // seconds a clock adds
const FROST_TIME = 4;           // seconds a frost charm slows the critters
const EARLY_BONUS = 10;         // points per second left when a goal is met early

// The 10 levels. Read each row as a recipe:
//   cols × rows holes, a round of `time` seconds,
//   a critter every `spawn` seconds (on average), visible for `up` seconds,
//   at most `max` critters at once, chosen with these `weights`.
//   Reach `target` points to clear the level; star2 / star3 for more stars.
const LEVELS = [
  { name: 'First Dig',        cols: 3, rows: 3, time: 40, spawn: 1.00, up: 1.40, max: 1, sky: 'sunset',
    weights: { mole: 1 },
    target: 180, star2: 330, star3: 480,
    intro: 'The moles are back! Whack every mole that pops up. Hit several in a row to build a combo.' },
  { name: 'Gold Rush',        cols: 3, rows: 3, time: 40, spawn: 0.95, up: 1.30, max: 1, sky: 'sunset',
    weights: { mole: 0.82, golden: 0.18 }, isNew: 'golden',
    target: 220, star2: 400, star3: 580,
    intro: 'Golden moles are rare and fast, but worth three times as much.' },
  { name: 'Bunny Trouble',    cols: 3, rows: 3, time: 45, spawn: 0.90, up: 1.20, max: 2, sky: 'sunset',
    weights: { mole: 0.68, golden: 0.12, bunny: 0.2 }, isNew: 'bunny',
    target: 260, star2: 480, star3: 720,
    intro: 'Bunnies are friends of the farm. Bonk one and you lose points and your combo.' },
  { name: 'Dusk Patrol',      cols: 3, rows: 3, time: 45, spawn: 0.80, up: 1.05, max: 2, sky: 'dusk',
    weights: { mole: 0.65, golden: 0.12, bunny: 0.23 },
    target: 280, star2: 520, star3: 780,
    intro: 'The sun is going down and the moles are speeding up.' },
  { name: 'Wide Field',       cols: 4, rows: 3, time: 45, spawn: 0.78, up: 1.05, max: 2, sky: 'dusk',
    weights: { mole: 0.65, golden: 0.12, bunny: 0.23 },
    target: 280, star2: 520, star3: 780,
    intro: 'The field just got bigger: 12 holes to watch.' },
  { name: 'Short Fuse',       cols: 4, rows: 3, time: 50, spawn: 0.72, up: 1.00, max: 2, sky: 'dusk',
    weights: { mole: 0.6, golden: 0.1, bunny: 0.15, bomb: 0.15 }, isNew: 'bomb',
    target: 300, star2: 560, star3: 860,
    intro: 'Someone buried bombs in the field! Hitting one costs you 5 seconds.' },
  { name: 'Night Shift',      cols: 4, rows: 3, time: 50, spawn: 0.66, up: 0.92, max: 3, sky: 'night',
    weights: { mole: 0.6, golden: 0.1, bunny: 0.15, bomb: 0.15 },
    target: 320, star2: 600, star3: 920,
    intro: 'Night falls and the fireflies come out. Up to three critters at once now.' },
  { name: 'Full Field',       cols: 4, rows: 4, time: 55, spawn: 0.62, up: 0.90, max: 3, sky: 'night',
    weights: { mole: 0.6, golden: 0.1, bunny: 0.15, bomb: 0.15 },
    target: 340, star2: 640, star3: 980,
    intro: 'All 16 holes are open. Keyboard players: the number row joins in.' },
  { name: 'Firefly Frenzy',   cols: 4, rows: 4, time: 55, spawn: 0.54, up: 0.80, max: 3, sky: 'night',
    weights: { mole: 0.55, golden: 0.12, bunny: 0.17, bomb: 0.16 },
    target: 340, star2: 660, star3: 1020,
    intro: 'Faster and trickier. Look before you swing!' },
  { name: 'Moonlight Mayhem', cols: 4, rows: 4, time: 60, spawn: 0.48, up: 0.72, max: 4, sky: 'night',
    weights: { mole: 0.52, golden: 0.12, bunny: 0.18, bomb: 0.18 },
    target: 360, star2: 720, star3: 1120,
    intro: 'The final round: everything at once, as fast as it gets. Save the farm!' }
];

// Levels 11–50. Extra, all optional: goal (catch / combo / boss / rival / survive), layout,
// lives, swings, tunnel (chance), blackout ([every, seconds]), burst.
const MORE_LEVELS = [
  { name: 'Morning Dew', cols: 3, rows: 3, time: 40, spawn: 0.9, up: 1.4, max: 2, sky: 'dawn',
    weights: { mole: 1 },
    goal: { catch: 'mole', count: 16 }, layout: ['.X.', 'XXX', '.X.'],
    star2: 390, star3: 490,
    intro: 'A new morning. This time just catch moles: a set number, as fast as you can.' },
  { name: 'Hard Hats', cols: 3, rows: 3, time: 45, spawn: 1.0, up: 1.7, max: 2, sky: 'dawn',
    weights: { mole: 0.65, helmet: 0.35 },
    isNew: 'helmet', goal: { catch: 'helmet', count: 6 },
    star2: 480, star3: 550,
    intro: 'Some moles wear hard hats. Hit them twice.' },
  { name: 'Crop Circle', cols: 3, rows: 3, time: 40, spawn: 0.85, up: 1.3, max: 2, sky: 'dawn',
    weights: { mole: 0.75, golden: 0.1, bunny: 0.15 },
    goal: { combo: 12 }, layout: ['XXX', 'X.X', 'XXX'],
    star2: 330, star3: 410,
    intro: 'The moles dug a ring. Keep your hits in a row going.' },
  { name: 'Three Hearts', cols: 3, rows: 3, time: 45, spawn: 0.85, up: 1.3, max: 2, sky: 'dawn',
    weights: { mole: 0.75, bunny: 0.25 },
    lives: 3, goal: { survive: true },
    star2: 740, star3: 870,
    intro: 'Every escaped mole and every bonked bunny costs a heart.' },
  { name: 'Tick Tock', cols: 4, rows: 3, time: 30, spawn: 0.75, up: 1.15, max: 2, sky: 'sunset',
    weights: { mole: 0.83, clock: 0.07, bomb: 0.1 },
    isNew: 'clock',
    target: 820, star2: 940, star3: 1050,
    intro: 'Only 30 seconds, but clocks add more time. Keep the round alive.' },
  { name: 'Neighbour Ned', cols: 3, rows: 3, time: 45, spawn: 0.8, up: 1.6, max: 2, sky: 'sunset',
    weights: { mole: 0.85, golden: 0.15 },
    goal: { rival: { name: 'Ned', react: 0.8, rest: 1.1, pace: 12 } },
    star2: 1680, star3: 2060,
    intro: 'Your neighbour brought a mallet. Hit moles before Ned does!' },
  { name: 'Cross Roads', cols: 3, rows: 3, time: 45, spawn: 0.75, up: 1.2, max: 3, sky: 'sunset',
    weights: { mole: 0.55, golden: 0.25, bunny: 0.2 },
    goal: { catch: 'golden', count: 4 }, layout: ['X.X', '.X.', 'X.X'],
    star2: 420, star3: 500,
    intro: 'An X-shaped patch, and gold in it.' },
  { name: 'Precision', cols: 4, rows: 3, time: 45, spawn: 0.8, up: 1.3, max: 2, sky: 'sunset',
    weights: { mole: 0.7, golden: 0.15, bunny: 0.15 },
    swings: 40,
    target: 830, star2: 1100, star3: 1360,
    intro: 'The mallet is cracked: you only have so many swings. Make each one count.' },
  { name: 'Night Thieves', cols: 3, rows: 3, time: 45, spawn: 0.8, up: 1.2, max: 2, sky: 'dusk',
    weights: { mole: 0.65, thief: 0.35 },
    isNew: 'thief', goal: { catch: 'thief', count: 9 },
    star2: 690, star3: 820,
    intro: 'Red-eyed thieves steal your points if they get away.' },
  { name: 'Burrow Network', cols: 4, rows: 3, time: 45, spawn: 0.85, up: 1.5, max: 2, sky: 'dusk',
    weights: { mole: 0.8, golden: 0.2 },
    tunnel: 0.6,
    target: 1320, star2: 1780, star3: 2240,
    intro: 'The tunnels connect: critters duck down and pop up somewhere else.' },
  { name: 'Cold Snap', cols: 3, rows: 3, time: 45, spawn: 0.65, up: 0.95, max: 3, sky: 'winter',
    weights: { mole: 0.7, golden: 0.15, frost: 0.15 },
    isNew: 'frost',
    target: 1470, star2: 1940, star3: 2400,
    intro: 'Frost arrives. Hit a frost charm to slow every critter down.' },
  { name: 'The King Appears', cols: 3, rows: 3, time: 60, spawn: 0.8, up: 1.3, max: 2, sky: 'dusk',
    weights: { mole: 0.75, bunny: 0.25 },
    isNew: 'king', goal: { boss: 6 },
    star2: 860, star3: 1080,
    intro: 'The Mole King has arrived. Every hit hurts him: finish him off!' },
  { name: 'Flicker', cols: 3, rows: 3, time: 45, spawn: 0.85, up: 1.6, max: 2, sky: 'night',
    weights: { mole: 0.8, golden: 0.2 },
    blackout: [6, 1.2],
    target: 1290, star2: 1760, star3: 2220,
    intro: 'The lamp keeps going out. Watch for eyes in the dark.' },
  { name: 'Stampede', cols: 4, rows: 3, time: 45, spawn: 1.7, up: 1.3, max: 4, sky: 'dusk',
    weights: { mole: 0.75, golden: 0.1, bunny: 0.15 },
    burst: 3,
    target: 1220, star2: 1790, star3: 2350,
    intro: 'They come up three at a time.' },
  { name: 'Two Lanes', cols: 4, rows: 3, time: 40, spawn: 0.7, up: 1.15, max: 2, sky: 'sunset',
    weights: { mole: 0.8, bunny: 0.2 },
    goal: { combo: 18 }, layout: ['XXXX', '....', 'XXXX'],
    star2: 420, star3: 530,
    intro: 'Two rows far apart. Sweep from side to side without a slip.' },
  { name: 'Farmer Flo', cols: 4, rows: 3, time: 50, spawn: 0.7, up: 1.3, max: 3, sky: 'dusk',
    weights: { mole: 0.7, golden: 0.15, bunny: 0.15 },
    goal: { rival: { name: 'Flo', react: 0.7, rest: 0.9, pace: 20 } },
    star2: 2080, star3: 2620,
    intro: 'Flo is quicker than Ned. Do not let the moles wait.' },
  { name: 'Frozen Diamond', cols: 3, rows: 3, time: 45, spawn: 0.7, up: 1.1, max: 3, sky: 'winter',
    weights: { helmet: 0.3, mole: 0.55, frost: 0.15 },
    goal: { catch: 'helmet', count: 10 }, layout: ['.X.', 'X.X', '.X.'],
    star2: 860, star3: 970,
    intro: 'Armoured moles on a frozen diamond.' },
  { name: 'Minefield', cols: 4, rows: 4, time: 45, spawn: 0.6, up: 1.0, max: 4, sky: 'dusk',
    weights: { mole: 0.5, golden: 0.1, bomb: 0.4 },
    lives: 3, goal: { survive: true },
    star2: 1280, star3: 1500,
    intro: 'Bombs everywhere. Three hearts. Look before you swing.' },
  { name: 'Tunnel Thieves', cols: 4, rows: 3, time: 50, spawn: 0.75, up: 1.4, max: 2, sky: 'night',
    weights: { mole: 0.6, thief: 0.4 },
    tunnel: 0.7, goal: { catch: 'thief', count: 10 },
    star2: 720, star3: 850,
    intro: 'Thieves that tunnel. Follow them!' },
  { name: 'Last Swings', cols: 3, rows: 3, time: 50, spawn: 0.75, up: 1.3, max: 2, sky: 'night',
    weights: { helmet: 0.4, golden: 0.2, mole: 0.4 },
    swings: 45,
    target: 890, star2: 1220, star3: 1540,
    intro: 'Helmets need two swings and you do not have many.' },
  { name: 'Royal Guard', cols: 4, rows: 3, time: 60, spawn: 0.7, up: 1.15, max: 3, sky: 'dusk',
    weights: { helmet: 0.3, mole: 0.45, bomb: 0.25 },
    goal: { boss: 8 },
    star2: 1360, star3: 1660,
    intro: 'The King hides behind helmet guards and bombs.' },
  { name: 'Sunrise Sprint', cols: 4, rows: 4, time: 20, spawn: 0.42, up: 0.95, max: 4, sky: 'dawn',
    weights: { mole: 0.76, golden: 0.2, clock: 0.04 },
    target: 1760, star2: 1910, star3: 2060,
    intro: 'Twenty seconds. Clocks are your lifeline.' },
  { name: 'Blind Stars', cols: 4, rows: 3, time: 50, spawn: 0.75, up: 1.3, max: 3, sky: 'night',
    weights: { mole: 0.6, golden: 0.25, bunny: 0.15 },
    blackout: [5, 1.3], goal: { catch: 'golden', count: 8 },
    star2: 740, star3: 800,
    intro: 'Golden moles under a failing lamp.' },
  { name: 'Iron Nerve', cols: 3, rows: 3, time: 40, spawn: 0.6, up: 1.0, max: 2, sky: 'winter',
    weights: { mole: 0.75, bunny: 0.25 },
    lives: 1, goal: { survive: true }, layout: ['XXX', '.X.', 'XXX'],
    star2: 880, star3: 1020,
    intro: 'One heart. One. Do not miss a mole, do not touch a bunny.' },
  { name: 'Mole Rush', cols: 4, rows: 4, time: 45, spawn: 1.3, up: 1.1, max: 6, sky: 'sunset',
    weights: { mole: 0.7, thief: 0.15, bomb: 0.15 },
    burst: 3, lives: 5, goal: { catch: 'mole', count: 40 },
    star2: 1270, star3: 1570,
    intro: 'Waves of three across the whole field.' },
  { name: 'Old Man Badger', cols: 4, rows: 4, time: 55, spawn: 0.6, up: 1.2, max: 4, sky: 'night',
    weights: { mole: 0.65, golden: 0.15, bunny: 0.2 },
    goal: { rival: { name: 'Badger', react: 0.62, rest: 0.8, pace: 28 } },
    star2: 2250, star3: 2710,
    intro: 'Old Man Badger hunts the same field.' },
  { name: 'Chain Reaction', cols: 3, rows: 3, time: 50, spawn: 0.55, up: 1.0, max: 3, sky: 'dusk',
    weights: { mole: 0.7, golden: 0.1, helmet: 0.2 },
    goal: { combo: 30 },
    star2: 1030, star3: 1280,
    intro: 'Thirty in a row. No slips.' },
  { name: 'Whiteout', cols: 4, rows: 3, time: 50, spawn: 0.7, up: 1.2, max: 3, sky: 'winter',
    weights: { mole: 0.6, golden: 0.15, bunny: 0.25 },
    blackout: [5, 1.1], tunnel: 0.4,
    target: 1280, star2: 1560, star3: 1830,
    intro: 'The blizzard blinks out the field while they tunnel.' },
  { name: 'Thief King', cols: 4, rows: 3, time: 60, spawn: 0.65, up: 1.15, max: 3, sky: 'night',
    weights: { thief: 0.45, mole: 0.35, bomb: 0.2 },
    goal: { boss: 10 },
    star2: 1880, star3: 2380,
    intro: 'The King and his thieves. Every escape costs you.' },
  { name: 'Glass Mallet', cols: 4, rows: 4, time: 50, spawn: 0.65, up: 1.1, max: 3, sky: 'dawn',
    weights: { mole: 0.45, golden: 0.35, bunny: 0.2 },
    swings: 30, goal: { catch: 'golden', count: 6 },
    star2: 310, star3: 350,
    intro: 'Few swings, sixteen holes, gold wanted.' },
  { name: 'Zigzag', cols: 4, rows: 4, time: 50, spawn: 0.55, up: 0.95, max: 4, sky: 'sunset',
    weights: { mole: 0.55, helmet: 0.2, bunny: 0.15, bomb: 0.1 },
    layout: ['X.X.', '.X.X', 'X.X.', '.X.X'],
    target: 1680, star2: 2300, star3: 2910,
    intro: 'A zigzag field, armoured and dangerous.' },
  { name: 'Survivor', cols: 4, rows: 4, time: 75, spawn: 0.6, up: 1.0, max: 3, sky: 'night',
    weights: { mole: 0.65, thief: 0.15, frost: 0.08, bomb: 0.12 },
    lives: 4, goal: { survive: true },
    star2: 2980, star3: 3780,
    intro: 'A long night. Four hearts must last 75 seconds.' },
  { name: 'Ghost Lamps', cols: 3, rows: 3, time: 45, spawn: 0.7, up: 1.25, max: 3, sky: 'night',
    weights: { mole: 0.6, helmet: 0.2, bomb: 0.2 },
    blackout: [4, 1.1], goal: { combo: 20 },
    star2: 610, star3: 770,
    intro: 'Armour in the dark, and a combo to build.' },
  { name: 'Sly Fox', cols: 4, rows: 3, time: 55, spawn: 0.65, up: 1.2, max: 3, sky: 'dusk',
    weights: { mole: 0.6, golden: 0.2, bomb: 0.2 },
    tunnel: 0.4, goal: { rival: { name: 'Fox', react: 0.55, rest: 0.7, pace: 32 } },
    star2: 2220, star3: 2620,
    intro: 'The Fox follows the tunnels as fast as you can blink.' },
  { name: 'Winter Siege', cols: 4, rows: 4, time: 55, spawn: 1.1, up: 1.1, max: 6, sky: 'winter',
    weights: { mole: 0.4, helmet: 0.3, bomb: 0.2, frost: 0.1 },
    burst: 3, goal: { catch: 'helmet', count: 18 },
    star2: 1160, star3: 1410,
    intro: 'Armoured waves in the snow.' },
  { name: 'Perfect Harvest', cols: 4, rows: 4, time: 50, spawn: 0.5, up: 0.95, max: 4, sky: 'dawn',
    weights: { mole: 0.69, golden: 0.15, clock: 0.04, bunny: 0.12 },
    goal: { combo: 40 },
    star2: 1300, star3: 1620,
    intro: 'Forty hits without a single slip.' },
  { name: 'Midnight Heist', cols: 4, rows: 4, time: 55, spawn: 0.55, up: 1.1, max: 4, sky: 'night',
    weights: { thief: 0.5, mole: 0.3, bunny: 0.2 },
    tunnel: 0.5, blackout: [6, 1.0], goal: { catch: 'thief', count: 22 },
    star2: 1260, star3: 1580,
    intro: 'Thieves tunnel in the dark.' },
  { name: 'Scarecrow Sam', cols: 4, rows: 4, time: 60, spawn: 0.5, up: 1.1, max: 4, sky: 'winter',
    weights: { mole: 0.55, golden: 0.2, helmet: 0.1, bomb: 0.15 },
    goal: { rival: { name: 'Sam', react: 0.6, rest: 0.7, pace: 32 } },
    star2: 3520, star3: 4450,
    intro: 'The fastest mallet in the county.' },
  { name: 'Last Heart', cols: 4, rows: 3, time: 60, spawn: 0.6, up: 1.0, max: 3, sky: 'night',
    weights: { mole: 0.6, golden: 0.1, helmet: 0.15, bomb: 0.15 },
    lives: 2, tunnel: 0.3, goal: { survive: true },
    star2: 3210, star3: 4050,
    intro: 'Two hearts, a hungry field and a minute to go.' },
  { name: 'Emperor Mole', cols: 4, rows: 4, time: 75, spawn: 0.55, up: 1.0, max: 4, sky: 'night',
    weights: { mole: 0.35, helmet: 0.2, thief: 0.2, bomb: 0.15, frost: 0.1 },
    blackout: [7, 0.9], tunnel: 0.3, burst: 2, goal: { boss: 12 },
    star2: 2970, star3: 3730,
    intro: 'The last battle: the King, his guards, his thieves and the dark. Save the farm for good!' }
];
LEVELS.push.apply(LEVELS, MORE_LEVELS);

// The level screen groups the levels into tiers: [name, last level number]
const TIERS = [['Beginner', 6], ['Easy', 12], ['Normal', 18], ['Advanced', 25],
  ['Expert', 31], ['Master', 37], ['Challenge', 44], ['Ultimate', 50]];

// Keyboard: each hole has a key, laid out like the holes on screen.
// 3 columns: Q W E / A S D / Z X C (and the number pad 7 8 9 / 4 5 6 / 1 2 3).
// 4 columns: Q W E R / A S D F / Z X C V, plus 1 2 3 4 on top for 4 rows.
const KEYS_3x3 = 'qweasdzxc';
const NUMPAD_3x3 = '789456123';
const KEYS_4x3 = 'qwerasdfzxcv';
const KEYS_4x4 = '1234qwerasdfzxcv';

const STORAGE_KEY = 'retroverse:whack-a-mole';
const SAVE_VERSION = 1;

const reducedMotion = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false;

/* =========================================================
   2. GAME STATE
   ========================================================= */

const state = {
  // 'menu' | 'levels' | 'intro' | 'countdown' | 'playing' | 'paused' | 'timeup' | 'results'
  phase: 'menu',
  pausedFrom: null,     // the phase to go back to after a pause

  level: 1,             // the level being shown or played (1..10)
  holes: [],            // one object per hole (see makeHoles)

  score: 0,
  timeLeft: 0,          // seconds
  combo: 0,             // hits in a row
  bestCombo: 0,
  stats: { hits: 0, misses: 0, escaped: 0, decoys: 0, golden: 0 },
  caught: {},           // good critters caught, by kind
  lives: 0,             // levels with hearts
  swings: 0,            // levels with a limited number of swings
  bossHp: 0,            // Mole King's health
  sinceKing: 0,         // spawns since the King last showed up
  rivalScore: 0,        // the rival's points
  rivalPatch: 0,        // points building up on the rival's own patch
  rivalWait: 0,         // seconds until the rival can swing again
  frost: 0,             // seconds of slow motion left
  roundTime: 0,         // seconds played this round

  spawnTimer: 0,        // seconds until the next critter tries to pop up
  demoTimer: 0,         // the same, for the moles playing behind the menus
  countdown: 0,
  endDelay: 0,
  lastTick: 0,          // last whole second we ticked for (hurry-up sound)

  cursor: 0,            // keyboard-selected hole
  showKeys: false,      // show key letters on the holes (after keyboard use)

  progress: { unlocked: 1, levels: {} },   // saved: stars and best score per level
  soundOn: true,
  lastResult: null,

  time: 0,              // seconds since the page opened (for animations)
  shake: 0,             // screen shake time left
  mallet: { x: 80, y: 60, visible: false, swing: 0, hideAt: 0 }
};

let particles = [];     // pixel dust
let floaters = [];      // floating "+30" texts
let fireflies = [];
let skyStars = [];      // twinkling stars at dusk and night

/* =========================================================
   3. PIXEL ART
   Each sprite is a list of text rows. Every letter is one
   pixel; '.' is see-through. A palette turns letters into
   colours, so one drawing can be re-coloured (golden mole!).
   ========================================================= */

const MOLE_ART = [
  '....kkkkkk....',
  '...kbbbbbbk...',
  '..kbbbbbbbbk..',
  '.kbbewbbwebbk.',
  '.kbbeebbeebbk.',
  '.kbbbbppbbbbk.',
  '.kbllbppbllbk.',
  'kbblllwwlllbbk',
  'kBbllllllllbBk',
  'kBbbllllllbbBk',
  'kBBbbbbbbbbBBk',
  'kBBBbbbbbbBBBk',
  '.kllk....kllk.'
];

// The same mole after a bonk: squeezed-shut eyes and an "O" mouth
const MOLE_HIT_ART = [
  '....kkkkkk....',
  '...kbbbbbbk...',
  '..kbbbbbbbbk..',
  '.kbbbbbbbbbbk.',
  '.kbeeebbeeebk.',
  '.kbbbbppbbbbk.',
  '.kbllbppbllbk.',
  'kbblllkklllbbk',
  'kBbllkkkkllbBk',
  'kBbbllkklllbBk',
  'kBBbbbbbbbbBBk',
  'kBBBbbbbbbBBBk',
  '.kllk....kllk.'
];

const BUNNY_ART = [
  '...kk....kk...',
  '..kwgk..kgwk..',
  '..kwpk..kpwk..',
  '..kwpk..kpwk..',
  '..kwwkkkkwwk..',
  '.kwwwwwwwwwwk.',
  '.kwwewwwwewwk.',
  '.kwwewwwwewwk.',
  '.kgwwwppwwwgk.',
  '.kwwwwkkwwwwk.',
  'kwwwwwwwwwwwwk',
  'kwwwwwwwwwwwwk',
  '.kwwk....kwwk.'
];

const BOMB_ART = [
  '..........yo..',
  '.........fy...',
  '........f.....',
  '.....kkkfk....',
  '...kkkkkkkkk..',
  '..kkGGkkkkkkk.',
  '.kkGGkkkkkkkkk',
  '.kkGkkkkkkkkkk',
  '.kkrrrrrrrrrkk',
  '.kkkkkkkkkkkkk',
  '..kkkkkkkkkkk.',
  '...kkkkkkkkk..',
  '.....kkkkk....'
];

// The mallet: raised, and mid-swing
const MALLET_ART = [
  '......kkkkk.',
  '.....krRrrrk',
  '.....krrrrrk',
  '.....krrrrrk',
  '.....krrrrrk',
  '......kkkkk.',
  '.....khk....',
  '....khk.....',
  '...khk......',
  '..khk.......',
  '.khk........',
  '.kk.........'
];

const MALLET_SWING_ART = [
  '............',
  '............',
  '............',
  '............',
  '......kkkkk.',
  '.....krRrrrk',
  'kkkkkkrrrrrk',
  'hhhhhkrrrrrk',
  'kkkkkkrrrrrk',
  '......kkkkk.',
  '............',
  '............'
];

// New critters: a hard hat or a crown on top of the mole, plus two charms
const HELMET_ART = ['.....yyyy.....', '...yyyyyyyy...', '..yyyyyyyyyy..', 'yyyyyyyyyyyyyy'].concat(MOLE_ART.slice(4));
const KING_ART = ['..y..y..y..y..', '..yy.yyyy.yy..', '..yyyyyyyyyy..', '.kyryyryyryyk.'].concat(MOLE_ART.slice(4));
const CLOCK_ART = [
  '.....kkkk.....', '......kk......', '....kkkkkk....', '...kwwwwwwk...', '..kwwwkwwwwk..',
  '.kwwwwkwwwwwk.', '.kwwwwkwwwwwk.', '.kwwwwkkkkwwk.', '.kwwwwwwwwwwk.', '..kwwwwwwwwk..',
  '...kwwwwwwk...', '....kkkkkk....', '...kk....kk...'
];
const FROST_ART = [
  '......cc......', '..c...cc...c..', '...c..cc..c...', '....c.cc.c....', '.....cwwc.....',
  '.ccccwwwwcccc.', '.ccccwwwwcccc.', '.....cwwc.....', '....c.cc.c....', '...c..cc..c...',
  '..c...cc...c..', '......cc......', '..............'
];

const PALETTES = {
  mole:   { k: '#2a1a2e', b: '#8a5a3c', B: '#6b4229', l: '#d9a877', p: '#ff8fa3', w: '#ffffff', e: '#1a1020' },
  golden: { k: '#5a3a10', b: '#f2c14e', B: '#c98f1c', l: '#fff0b3', p: '#ff8fa3', w: '#ffffff', e: '#3a2208' },
  bunny:  { k: '#2a1a2e', w: '#f8f4ff', g: '#c9c3d6', p: '#ff9fb8', e: '#2a1a2e' },
  bomb:   { k: '#1d1b26', G: '#6e6a85', r: '#e8434b', f: '#c9a26b', y: '#ffe14d', o: '#ff8c42' },
  mallet: { k: '#2a1a2e', r: '#d9483b', R: '#ff9a7a', h: '#e0b07a' }
};

// Draws a text sprite once onto its own little canvas, so drawing it
// later is a single fast drawImage call.
function makeSprite(rows, palette) {
  const sprite = document.createElement('canvas');
  sprite.width = rows[0].length;
  sprite.height = rows.length;
  const c = sprite.getContext('2d');
  rows.forEach(function (row, y) {
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]];
      if (!color) continue;     // '.' and unknown letters stay see-through
      c.fillStyle = color;
      c.fillRect(x, y, 1, 1);
    }
  });
  return sprite;
}

const SPRITES = {
  mole: makeSprite(MOLE_ART, PALETTES.mole),
  moleHit: makeSprite(MOLE_HIT_ART, PALETTES.mole),
  golden: makeSprite(MOLE_ART, PALETTES.golden),
  goldenHit: makeSprite(MOLE_HIT_ART, PALETTES.golden),
  bunny: makeSprite(BUNNY_ART, PALETTES.bunny),
  bomb: makeSprite(BOMB_ART, PALETTES.bomb),
  helmet: makeSprite(HELMET_ART, Object.assign({ y: '#ffd21f' }, PALETTES.mole)),
  thief: makeSprite(MOLE_ART, Object.assign({}, PALETTES.mole, { b: '#565264', B: '#3b3848', l: '#d8d4e4', e: '#ff3355' })),
  thiefHit: makeSprite(MOLE_HIT_ART, Object.assign({}, PALETTES.mole, { b: '#565264', B: '#3b3848', l: '#d8d4e4' })),
  king: makeSprite(KING_ART, Object.assign({ y: '#ffe14d', r: '#e8434b' }, PALETTES.mole, { b: '#8e44ad', B: '#6c3483' })),
  clock: makeSprite(CLOCK_ART, { k: '#2a1a2e', w: '#fff6e0' }),
  frost: makeSprite(FROST_ART, { c: '#6fd3ff', w: '#ffffff' }),
  mallet: makeSprite(MALLET_ART, PALETTES.mallet),
  malletSwing: makeSprite(MALLET_SWING_ART, PALETTES.mallet)
};

// --- The pixel font: every character is 3 pixels wide and 5 tall ---
const FONT = {
  A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'], D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'], F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'], H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'], J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'], L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'], N: ['110', '101', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'], P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '110', '011'], R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'], T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'], V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'], X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'], Z: ['111', '001', '010', '100', '111'],
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'],
  2: ['110', '001', '010', '100', '111'], 3: ['110', '001', '010', '001', '110'],
  4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '110', '001', '110'],
  6: ['011', '100', '110', '101', '010'], 7: ['111', '001', '010', '010', '010'],
  8: ['010', '101', '010', '101', '010'], 9: ['010', '101', '011', '001', '110'],
  '+': ['000', '010', '111', '010', '000'], '-': ['000', '000', '111', '000', '000'],
  '!': ['010', '010', '010', '000', '010'], ':': ['000', '010', '000', '010', '000'],
  '?': ['110', '001', '010', '000', '010'], ' ': ['000', '000', '000', '000', '000']
};

function textWidth(text, scale) {
  return text.length ? (text.length * 4 - 1) * scale : 0;
}

function drawGlyphs(c, text, x, y, color, scale) {
  c.fillStyle = color;
  for (let i = 0; i < text.length; i++) {
    const glyph = FONT[text[i]] || FONT['?'];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 3; col++) {
        if (glyph[row][col] === '1') {
          c.fillRect(x + (i * 4 + col) * scale, y + row * scale, scale, scale);
        }
      }
    }
  }
}

// Writes text in the pixel font. `outline` draws a 1-pixel border around it.
function drawText(c, text, x, y, color, scale, align, outline) {
  text = String(text).toUpperCase();
  scale = scale || 1;
  const width = textWidth(text, scale);
  const left = Math.round(align === 'center' ? x - width / 2 : align === 'right' ? x - width : x);
  if (outline) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx || dy) drawGlyphs(c, text, left + dx * scale, y + dy * scale, outline, scale);
      }
    }
  }
  drawGlyphs(c, text, left, y, color, scale);
}

// A filled ellipse made of whole pixel rows (no blurry edges).
// fromDy / toDy choose which rows to draw (e.g. only the top half).
function fillPixelEllipse(c, cx, cy, rx, ry, color, fromDy, toDy) {
  c.fillStyle = color;
  const first = fromDy === undefined ? -ry : fromDy;
  const last = toDy === undefined ? ry : toDy;
  for (let dy = first; dy <= last; dy++) {
    const t = dy / (ry + 0.5);
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t)));
    if (half > 0) c.fillRect(cx - half, cy + dy, half * 2, 1);
  }
}

// A small seeded random generator: the same seed always gives the same
// numbers, so the background looks identical every time it's drawn.
function seededRandom(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Three times of day. Later levels happen later in the evening. ---
const SKIES = {
  sunset: {
    bands: ['#3b1f5c', '#6a2c70', '#b3446c', '#e8645a', '#f79a4c', '#fcd06a'],
    sun: '#fff1b0', hillsFar: '#8e3f73', hillsNear: '#5e2a5c',
    barn: '#a8323e', barnTrim: '#f3e3c3', window: '#3a1d2a',
    fence: ['#9b6534', '#5c3a1c'],
    grass: ['#7cb24b', '#6da43f', '#4f8a2e'], flowers: ['#ff8fb1', '#ffe066'],
    dirt: ['#b07344', '#7f4d2a', '#2b1712'],
    stars: 0, fireflies: 0
  },
  dusk: {
    bands: ['#1d1740', '#33235e', '#5c2f72', '#913f74', '#c95d6c', '#ea8d68'],
    sun: '#ffb27a', hillsFar: '#5a2b63', hillsNear: '#3c1f4c',
    barn: '#7f2638', barnTrim: '#d9c3a8', window: '#ffd36b',
    fence: ['#7a4f2c', '#47291a'],
    grass: ['#5b8c47', '#4f7f3f', '#3a6431'], flowers: ['#e07aa0', '#e6c95a'],
    dirt: ['#94603b', '#6a4026', '#24130f'],
    stars: 10, fireflies: 4
  },
  dawn: {
    bands: ['#2c3e70', '#5b5f97', '#a07fb0', '#e89bae', '#ffc3a0', '#ffe6b3'],
    sun: '#fff6d5', hillsFar: '#8b6fa0', hillsNear: '#5d4a7a',
    barn: '#b3414d', barnTrim: '#fdf0d5', window: '#4a2a3a',
    fence: ['#a8774a', '#6b4526'],
    grass: ['#8fc46a', '#7fb45c', '#5c9444'], flowers: ['#ffffff', '#ff9ec4'],
    dirt: ['#b98255', '#8a5833', '#2e1b14'],
    stars: 4, fireflies: 0
  },
  winter: {
    bands: ['#1b2a4a', '#28406a', '#3a5a88', '#5a7fa8', '#8fb0cc', '#c4dbe8'],
    moon: '#ffffff', hillsFar: '#8fa8c8', hillsNear: '#6d86aa',
    barn: '#7a2f3e', barnTrim: '#e8f0f8', window: '#ffd36b',
    fence: ['#7d6a66', '#4a3d3d'],
    grass: ['#dfeaf2', '#d0dfeb', '#a9c0d4'], flowers: null,
    dirt: ['#8d8496', '#645c70', '#1d1824'],
    stars: 24, fireflies: 0
  },
  night: {
    bands: ['#070a1d', '#0b1230', '#111b45', '#182758', '#20336a', '#2a3f78'],
    moon: '#f4f1d0', hillsFar: '#1c2245', hillsNear: '#121733',
    barn: '#3d1d2e', barnTrim: '#8a7d8f', window: '#ffd36b',
    fence: ['#4b3a3a', '#2a1f24'],
    grass: ['#2f5446', '#294a3f', '#1e3a33'], flowers: null,
    dirt: ['#5e4a45', '#423230', '#120c0c'],
    stars: 30, fireflies: 14
  }
};

const bgCanvas = document.createElement('canvas');
bgCanvas.width = VIEW_W;
bgCanvas.height = VIEW_H;
let currentSky = SKIES.sunset;
let currentSkyName = '';

// Paints the still parts of the scene (sky, hills, barn, fence, field)
// once per level into bgCanvas. Each frame then starts by copying it.
function paintBackground(skyName) {
  const sky = SKIES[skyName];
  const c = bgCanvas.getContext('2d');
  const rand = seededRandom(7);
  currentSky = sky;
  currentSkyName = skyName;

  // Sky: colour bands with a checkerboard "dither" row between them
  const bandHeight = 7;
  sky.bands.forEach(function (color, i) {
    c.fillStyle = color;
    c.fillRect(0, i * bandHeight, VIEW_W, bandHeight);
  });
  for (let i = 1; i < sky.bands.length; i++) {
    const y = i * bandHeight;
    c.fillStyle = sky.bands[i - 1];
    for (let x = (i % 2); x < VIEW_W; x += 2) c.fillRect(x, y, 1, 1);
  }

  // Sun (with retro stripes) or moon
  if (sky.sun) {
    const sunY = skyName === 'dusk' ? 38 : 32;
    fillPixelEllipse(c, 118, sunY, 14, 14, sky.sun);
    for (let y = sunY + 2; y <= sunY + 14; y += 3) {
      c.fillStyle = sky.bands[Math.min(sky.bands.length - 1, Math.floor(y / bandHeight))];
      c.fillRect(102, y, 32, 1);
    }
  }
  if (sky.moon) {
    fillPixelEllipse(c, 126, 12, 7, 7, sky.moon);
    fillPixelEllipse(c, 129, 10, 6, 6, sky.bands[1]);    // bite out a crescent
  }

  // Hills: two wavy silhouettes
  for (let x = 0; x < VIEW_W; x++) {
    const far = Math.round(27 + Math.sin(x * 0.045) * 3 + Math.sin(x * 0.11 + 1) * 1.5);
    c.fillStyle = sky.hillsFar;
    c.fillRect(x, far, 1, 44 - far);
    const near = Math.round(33 + Math.sin(x * 0.06 + 2) * 2.5);
    c.fillStyle = sky.hillsNear;
    c.fillRect(x, near, 1, 44 - near);
  }

  // A little barn on the left
  c.fillStyle = sky.barn;
  c.fillRect(14, 28, 20, 12);
  for (let i = 0; i < 6; i++) c.fillRect(14 + i, 28 - i, 20 - i * 2, 1);   // roof
  c.fillStyle = sky.barnTrim;
  c.fillRect(20, 32, 8, 8);
  c.fillStyle = sky.barn;
  c.fillRect(21, 33, 6, 7);
  c.fillStyle = sky.barnTrim;
  for (let i = 0; i < 6; i++) {           // the white X on the barn door
    c.fillRect(21 + i, 33 + i, 1, 1);
    c.fillRect(26 - i, 33 + i, 1, 1);
  }
  c.fillStyle = sky.window;
  c.fillRect(22, 24, 4, 3);

  // The field: mown stripes, grass tufts and flowers
  for (let y = 44; y < VIEW_H; y++) {
    c.fillStyle = Math.floor((y - 44) / 6) % 2 === 0 ? sky.grass[0] : sky.grass[1];
    c.fillRect(0, y, VIEW_W, 1);
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rand() * VIEW_W);
    const y = 46 + Math.floor(rand() * (VIEW_H - 47));
    c.fillStyle = sky.grass[2];
    c.fillRect(x, y, 1, 2);
    c.fillRect(x + 1, y + 1, 1, 1);
  }
  if (sky.flowers) {
    for (let i = 0; i < 14; i++) {
      c.fillStyle = sky.flowers[i % 2];
      c.fillRect(Math.floor(rand() * VIEW_W), 46 + Math.floor(rand() * (VIEW_H - 48)), 1, 1);
    }
  }

  // Fence: posts and two rails
  c.fillStyle = sky.fence[1];
  c.fillRect(0, 39, VIEW_W, 1);
  c.fillRect(0, 43, VIEW_W, 1);
  c.fillStyle = sky.fence[0];
  c.fillRect(0, 38, VIEW_W, 1);
  c.fillRect(0, 42, VIEW_W, 1);
  for (let x = 3; x < VIEW_W; x += 12) {
    c.fillStyle = sky.fence[0];
    c.fillRect(x, 35, 2, 11);
    c.fillStyle = sky.fence[1];
    c.fillRect(x + 2, 36, 1, 10);
  }

  // Stars (drawn every frame so they can twinkle) and fireflies
  const starRand = seededRandom(42);
  skyStars = [];
  for (let i = 0; i < sky.stars; i++) {
    skyStars.push({ x: Math.floor(starRand() * VIEW_W), y: Math.floor(starRand() * 22), phase: starRand() * 6 });
  }
  fireflies = [];
  for (let i = 0; i < sky.fireflies; i++) {
    fireflies.push({
      x: Math.random() * VIEW_W, y: 30 + Math.random() * 85,
      vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 4, phase: Math.random() * 6
    });
  }
}

/* =========================================================
   4. GAME RULES
   ========================================================= */

function currentLevel() {
  return LEVELS[state.level - 1];
}

// Wrapped so the tests can replace randomness if they want to
function random() {
  return Math.random();
}

// Builds the holes for a field of cols × rows, spread over the grass
// `layout` (optional) is one string per row: 'X' is a hole, '.' is grass
function makeHoles(cols, rows, layout) {
  const xs = cols === 3 ? [40, 80, 120] : [26, 62, 98, 134];
  const ys = rows === 3 ? [60, 82, 104] : [56, 73, 90, 107];
  const width = cols === 3 ? 26 : 22;
  const keys = cols === 3 ? KEYS_3x3 : rows === 4 ? KEYS_4x4 : KEYS_4x3;
  const holes = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (layout && layout[row][col] !== 'X') continue;
      holes.push({
        col: col, row: row, x: xs[col], y: ys[row], w: width,
        key: keys[row * cols + col],
        state: 'hidden',   // 'hidden' | 'rising' | 'up' | 'sinking' | 'hit'
        kind: null,        // which critter is in the hole
        timer: 0,          // seconds left in the current state
        upTime: 0,
        hp: 0,               // hits still needed
        age: 0,              // seconds since it popped up
        hop: false           // will tunnel to another hole
      });
    }
  }
  return holes;
}

// Sets up the field for a level (without starting the clock)
function setupLevel(number) {
  state.level = number;
  const level = currentLevel();
  state.holes = makeHoles(level.cols, level.rows, level.layout);
  state.caught = {};
  state.lives = level.lives || 0;
  state.swings = level.swings || 0;
  state.bossHp = level.goal && level.goal.boss || 0;
  state.sinceKing = 0;
  state.rivalScore = 0;
  state.rivalPatch = 0;
  state.rivalWait = 1;
  state.frost = 0;
  state.roundTime = 0;
  state.score = 0;
  state.timeLeft = level.time;
  state.combo = 0;
  state.bestCombo = 0;
  state.stats = { hits: 0, misses: 0, escaped: 0, decoys: 0, golden: 0 };
  state.spawnTimer = 0.4;
  state.demoTimer = 0.6;
  state.cursor = Math.floor(state.holes.length / 2);
  state.lastTick = 0;
  particles = [];
  floaters = [];
  if (level.sky !== currentSkyName) paintBackground(level.sky);
  updateHud(true);
}

function activeCount() {
  return state.holes.filter(function (hole) { return hole.state !== 'hidden'; }).length;
}

// Can this critter be whacked right now?
function isHittable(hole) {
  return hole.state === 'rising' || hole.state === 'up' || hole.state === 'sinking';
}

// Picks a key from { mole: 0.7, bunny: 0.3 } with those chances
function weightedPick(weights) {
  const entries = Object.keys(weights)
    .filter(function (kind) { return weights[kind] > 0; })
    .map(function (kind) { return [kind, weights[kind]]; });
  const total = entries.reduce(function (sum, entry) { return sum + entry[1]; }, 0);
  let roll = random() * total;
  for (const entry of entries) {
    roll -= entry[1];
    if (roll < 0) return entry[0];
  }
  return entries[entries.length - 1][0];
}

// How far through the round we are, from 0 (start) to 1 (time's up)
function roundProgress() {
  const level = currentLevel();
  return Math.max(0, Math.min(1, 1 - state.timeLeft / level.time));
}

// Seconds until the next spawn: the level's pace, a little faster as the
// round goes on, with some randomness so it never feels like a metronome.
function nextSpawnDelay() {
  const level = currentLevel();
  const ramp = 1 - ROUND_RAMP * roundProgress();
  return level.spawn * ramp * (0.75 + random() * 0.5);
}

// Tries to pop a critter out of a random EMPTY hole.
// Returns the hole index, or -1 if the field is full.
function trySpawn(kind) {
  const level = currentLevel();
  if (activeCount() >= level.max) return -1;
  const free = [];
  state.holes.forEach(function (hole, i) { if (hole.state === 'hidden') free.push(i); });
  if (free.length === 0) return -1;

  const index = free[Math.floor(random() * free.length)];
  const hole = state.holes[index];
  if (!kind && state.bossHp > 0) {
    // The King comes up every few spawns, one at a time
    const kingOut = state.holes.some(function (h) { return h.kind === 'king'; });
    if (!kingOut && ++state.sinceKing >= 3) { kind = 'king'; state.sinceKing = 0; }
  }
  hole.kind = kind || weightedPick(level.weights);
  hole.hp = CRITTERS[hole.kind].hp || 1;
  hole.age = 0;
  hole.hop = state.phase === 'playing' && !!level.tunnel && hole.kind !== 'bomb' && random() < level.tunnel;
  hole.state = 'rising';
  hole.timer = RISE_TIME;
  const ramp = 1 - ROUND_RAMP * 0.5 * roundProgress();
  hole.upTime = level.up * ramp * (hole.kind === 'golden' ? GOLDEN_UP_FACTOR : 1);
  if (state.phase === 'playing') playSound('pop');
  return index;
}

function clearHole(hole) {
  hole.state = 'hidden';
  hole.kind = null;
  hole.timer = 0;
}

function comboMultiplier(combo) {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(combo / COMBO_STEP));
}

// A good critter got away: the combo is broken
function critterEscaped(hole) {
  if (CRITTERS[hole.kind].optional) return;
  if (hole.kind === 'thief') state.score = Math.max(0, state.score - THIEF_PENALTY);
  loseLife();
  state.stats.escaped++;
  state.combo = 0;
  addFloater('MISS', hole.x, hole.y - 14, '#c9c3d6');
}

// Moves every hole one step through its state machine.
// `scoring` is false behind the menus and after time's up.
function updateHoles(dt, scoring) {
  for (const hole of state.holes) {
    if (hole.state === 'hidden') continue;
    hole.timer -= dt;
    hole.age += dt;
    if (hole.hop && hole.state === 'up' && hole.timer <= hole.upTime / 2) {
      tunnel(hole);
      continue;
    }
    // A while loop, so one long frame can pass through several states
    while (hole.timer <= 0 && hole.state !== 'hidden') {
      if (hole.state === 'rising') {
        hole.state = 'up';
        hole.timer += hole.upTime;
      } else if (hole.state === 'up') {
        hole.state = 'sinking';
        hole.timer += SINK_TIME;
      } else if (hole.state === 'sinking') {
        if (scoring && CRITTERS[hole.kind].good) critterEscaped(hole);
        clearHole(hole);
      } else {             // 'hit'
        clearHole(hole);
      }
    }
  }
}

// A tunnelling critter ducks under ground and comes up somewhere else
function tunnel(hole) {
  hole.hop = false;
  const free = state.holes.filter(function (other) { return other.state === 'hidden'; });
  if (!free.length) return;
  const other = free[Math.floor(random() * free.length)];
  Object.assign(other, { kind: hole.kind, hp: hole.hp, age: hole.age, upTime: hole.upTime, state: 'rising', timer: RISE_TIME });
  addDust(hole.x, hole.y, currentSky.dirt[0], 8);
  clearHole(hole);
}

function loseLife() {
  if (state.lives > 0) state.lives--;
}

/* ---------- Goals ---------- */

// How far the player is with the level's goal: { done, need, label }
function goalProgress() {
  const level = currentLevel();
  const goal = level.goal;
  if (!goal) return { done: state.score, need: level.target, label: 'Score ' + level.target };
  if (goal.catch) {
    return { done: state.caught[goal.catch] || 0, need: goal.count, label: 'Catch ' + goal.count + ' × ' + CRITTERS[goal.catch].label };
  }
  if (goal.combo) return { done: state.bestCombo, need: goal.combo, label: 'Reach a ' + goal.combo + ' hit combo' };
  if (goal.boss) return { done: goal.boss - state.bossHp, need: goal.boss, label: 'Beat the Mole King (' + goal.boss + ' hits)' };
  if (goal.rival) return { done: state.score, need: state.rivalScore + 1, label: 'Outscore ' + goal.rival.name };
  return { done: Math.floor(state.roundTime), need: level.time, label: 'Survive' };
}

function outOfLives() {
  return currentLevel().lives > 0 && state.lives <= 0;
}

// Has the level been cleared? (Asked when the round is over.)
function levelCleared() {
  const goal = currentLevel().goal;
  if (outOfLives()) return false;
  if (goal && goal.survive) return state.timeLeft <= 0;
  const progress = goalProgress();
  return progress.done >= progress.need;
}

// Stars for this round: clearing gives one, star2 / star3 scores give more
function roundStars(level, score, cleared) {
  if (!cleared) return 0;
  return score >= level.star3 ? 3 : score >= level.star2 ? 2 : 1;
}

// Ends the round early: hearts or swings gone, or a goal completed
function checkRoundOver() {
  if (state.phase !== 'playing') return;
  const goal = currentLevel().goal;
  const won = goal && (goal.catch || goal.combo || goal.boss) && goalProgress().done >= goalProgress().need;
  if (won) {
    const bonus = Math.floor(Math.max(0, state.timeLeft)) * EARLY_BONUS;
    state.score += bonus;
    if (bonus) addFloater('TIME +' + bonus, VIEW_W / 2, 60, '#ffe14d');
  }
  if (won || outOfLives() || (currentLevel().swings && state.swings <= 0)) {
    const timeLeft = state.timeLeft;
    endRound();
    state.timeLeft = timeLeft;
  }
}

// The rival whacks critters that have been up too long for your liking
function updateRival(dt) {
  const rival = currentLevel().goal && currentLevel().goal.rival;
  if (!rival) return;
  // They also work a patch of their own: `pace` points per second
  state.rivalPatch += rival.pace * dt;
  while (state.rivalPatch >= 10) {
    state.rivalPatch -= 10;
    state.rivalScore += 10;
  }
  state.rivalWait -= dt;
  if (state.rivalWait > 0) return;
  const hole = state.holes.find(function (h) {
    return isHittable(h) && CRITTERS[h.kind].good && !CRITTERS[h.kind].optional && h.age >= rival.react;
  });
  if (!hole) return;
  state.rivalScore += CRITTERS[hole.kind].points;
  state.rivalWait = rival.rest;
  addFloater('THEIRS', hole.x, hole.y - 16, '#ff6b6b');
  hole.state = 'hit';
  hole.timer = HIT_TIME;
}

// The player swings at a hole. Returns what happened:
// 'hit' | 'golden' | 'bunny' | 'bomb' | 'miss' | 'ignored'
function whack(index) {
  if (state.phase !== 'playing') return 'ignored';
  const hole = state.holes[index];
  if (!hole) return 'ignored';
  state.cursor = index;
  swingMallet(hole.x, hole.y - 6);
  if (state.swings > 0) state.swings--;
  const result = strike(hole);
  checkRoundOver();
  return result;
}

function strike(hole) {
  if (!isHittable(hole)) {
    // Swinging at an empty hole: a miss breaks the combo
    state.stats.misses++;
    state.combo = 0;
    addDust(hole.x, hole.y, currentSky.dirt[0], 4);
    playSound('miss');
    return 'miss';
  }

  const kind = hole.kind;
  if (hole.hp > 1) {            // a helmet takes the first blow
    hole.hp--;
    hole.state = 'up';
    hole.timer = Math.max(hole.timer, 0.7);
    addDust(hole.x, hole.y - 10, '#c9cdd1', 6);
    playSound('bonk');
    return 'crack';
  }
  hole.state = 'hit';
  hole.timer = HIT_TIME;

  if (CRITTERS[kind].good) {
    state.combo++;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.stats.hits++;
    state.caught[kind] = (state.caught[kind] || 0) + 1;
    if (kind === 'clock') state.timeLeft += CLOCK_BONUS;
    if (kind === 'frost') state.frost = FROST_TIME;
    if (kind === 'king' && state.bossHp > 0) state.bossHp--;
    const multiplier = comboMultiplier(state.combo);
    const points = CRITTERS[kind].points * multiplier;
    state.score += points;
    addFloater('+' + points, hole.x, hole.y - 16, kind === 'golden' ? '#ffe14d' : '#ffffff');
    addDust(hole.x, hole.y - 4, kind === 'golden' ? '#ffe14d' : '#d9a877', 8);
    if (kind === 'golden') {
      state.stats.golden++;
      playSound('gold');
    } else {
      playSound('bonk');
    }
    // Every COMBO_STEP hits in a row, the multiplier goes up
    if (state.combo % COMBO_STEP === 0 && multiplier <= MAX_MULTIPLIER &&
        comboMultiplier(state.combo - 1) < multiplier) {
      addFloater('COMBO X' + multiplier, VIEW_W / 2, 48, '#ffe14d');
      playSound('combo');
    }
    return kind === 'golden' ? 'golden' : 'hit';
  }

  // A decoy! Penalties, and the combo is gone
  state.stats.decoys++;
  state.combo = 0;
  loseLife();
  if (kind === 'bunny') {
    state.score = Math.max(0, state.score - BUNNY_PENALTY);
    addFloater('-' + BUNNY_PENALTY, hole.x, hole.y - 16, '#ff8fb1');
    playSound('oops');
    return 'bunny';
  }
  state.timeLeft = Math.max(0, state.timeLeft - BOMB_PENALTY);
  state.shake = 0.35;
  addFloater('-' + BOMB_PENALTY + 'S', hole.x, hole.y - 16, '#ff8c42');
  addDust(hole.x, hole.y - 4, '#ff8c42', 10);
  addDust(hole.x, hole.y - 4, '#ffe14d', 6);
  playSound('boom');
  return 'bomb';
}

// Time ran out: stop spawning, let everyone duck, show "TIME!"
function endRound() {
  state.phase = 'timeup';
  state.timeLeft = 0;
  state.endDelay = END_DELAY;
  for (const hole of state.holes) {
    if (isHittable(hole)) {
      hole.state = 'sinking';
      hole.timer = Math.min(hole.timer, SINK_TIME);
    }
  }
  playSound('timeup');
}

/* =========================================================
   5. LEVELS AND PROGRESS
   ========================================================= */

// Stars for a score on a score-goal level
function starsForScore(level, score) {
  if (score >= level.star3) return 3;
  if (score >= level.star2) return 2;
  if (score >= level.target) return 1;
  return 0;
}

function levelStars(number) {
  const saved = state.progress.levels[number];
  return saved ? saved.stars : 0;
}

function levelBest(number) {
  const saved = state.progress.levels[number];
  return saved ? saved.best : 0;
}

function totalStars() {
  let total = 0;
  for (let n = 1; n <= LEVELS.length; n++) total += levelStars(n);
  return total;
}

function isUnlocked(number) {
  return number >= 1 && number <= state.progress.unlocked;
}

// Stores the result of a finished round; returns a summary for the results screen
function recordResult(number, score, cleared) {
  const level = LEVELS[number - 1];
  const stars = cleared === undefined ? starsForScore(level, score) : roundStars(level, score, cleared);
  const previous = state.progress.levels[number] || { stars: 0, best: 0 };
  const newBest = score > previous.best;
  state.progress.levels[number] = {
    stars: Math.max(previous.stars, stars),
    best: Math.max(previous.best, score)
  };
  let unlockedNext = false;
  if (stars > 0 && number < LEVELS.length && state.progress.unlocked <= number) {
    state.progress.unlocked = number + 1;
    unlockedNext = true;
  }
  saveProgress();
  return { level: number, score: score, stars: stars, cleared: stars > 0, newBest: newBest && score > 0, unlockedNext: unlockedNext };
}

// The level the Play button should open: the first unlocked level
// without stars, or else the highest unlocked level.
function nextLevelToPlay() {
  for (let n = 1; n <= state.progress.unlocked; n++) {
    if (levelStars(n) === 0) return n;
  }
  return state.progress.unlocked;
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: SAVE_VERSION,
      unlocked: state.progress.unlocked,
      levels: state.progress.levels,
      soundOn: state.soundOn
    }));
  } catch (error) { /* storage blocked (private mode): the game still works */ }
}

function loadProgress() {
  state.progress = { unlocked: 1, levels: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || saved.version !== SAVE_VERSION) return;
    if (Number.isInteger(saved.unlocked)) {
      state.progress.unlocked = Math.max(1, Math.min(LEVELS.length, saved.unlocked));
    }
    if (saved.levels && typeof saved.levels === 'object') {
      for (let n = 1; n <= LEVELS.length; n++) {
        const entry = saved.levels[n];
        if (entry && typeof entry.stars === 'number' && typeof entry.best === 'number') {
          state.progress.levels[n] = {
            stars: Math.max(0, Math.min(3, Math.floor(entry.stars))),
            best: Math.max(0, Math.floor(entry.best))
          };
        }
      }
    }
    if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
    // A save made with fewer levels: if its last level is done, open the next one
    if (state.progress.unlocked < LEVELS.length && levelStars(state.progress.unlocked) > 0) state.progress.unlocked++;
  } catch (error) { /* broken save: start fresh */ }
}

/* =========================================================
   6. THE GAME LOOP (delta time)
   ---------------------------------------------------------
   requestAnimationFrame calls gameLoop about 60 times a second
   (or 120, or 30, depending on the screen). We measure how many
   SECONDS passed since the last frame ("dt") and move everything
   by that much. A mole that should stay up 1.2 s stays up 1.2 s
   on every computer. update(dt) is also what the tests call.
   ========================================================= */

function update(dt) {
  state.time += dt;
  if (state.phase === 'paused') return;     // a paused game is frozen solid

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    if (state.countdown <= 0) {
      state.phase = 'playing';
      playSound('go');
    }
  } else if (state.phase === 'playing') {
    state.timeLeft -= dt;
    state.roundTime += dt;
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      for (let i = 1; i < (currentLevel().burst || 1); i++) trySpawn();
      trySpawn();
      state.spawnTimer += nextSpawnDelay();
      if (state.spawnTimer <= 0) state.spawnTimer = nextSpawnDelay();
    }
    // Frost slows the critters (not the clock)
    updateHoles(state.frost > 0 ? dt * 0.5 : dt, true);
    state.frost = Math.max(0, state.frost - dt);
    updateRival(dt);
    checkRoundOver();
    if (state.phase !== 'playing') return;
    // Hurry up: tick once per second during the last seconds
    const whole = Math.ceil(state.timeLeft);
    if (whole <= HURRY_SECONDS && whole > 0 && whole !== state.lastTick) {
      state.lastTick = whole;
      playSound('tick');
    }
    if (state.timeLeft <= 0) endRound();
  } else if (state.phase === 'timeup') {
    updateHoles(dt, false);
    state.endDelay -= dt;
    if (state.endDelay <= 0) finishRound();
  } else if (state.phase === 'menu' || state.phase === 'levels' || state.phase === 'intro') {
    // Moles playing in the background behind the menus
    state.demoTimer -= dt;
    if (state.demoTimer <= 0) {
      trySpawn('mole');
      state.demoTimer = 0.9 + random() * 0.8;
    }
    updateHoles(dt, false);
  }

  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
  if (state.mallet.swing > 0) state.mallet.swing = Math.max(0, state.mallet.swing - dt);
  if (state.mallet.hideAt && state.time >= state.mallet.hideAt) {
    state.mallet.visible = false;
    state.mallet.hideAt = 0;
  }
  updateEffects(dt);
}

let lastFrameTime = performance.now();
let frameId = 0;

function gameLoop(now) {
  const dt = Math.min(0.1, Math.max(0, (now - lastFrameTime) / 1000)); // cap after tab switches
  lastFrameTime = now;
  update(dt);
  draw();
  updateHud(false);
  frameId = requestAnimationFrame(gameLoop);
}

// The tests stop the real loop and call update(dt) themselves
function stopLoop() {
  cancelAnimationFrame(frameId);
  frameId = 0;
}

function startLoop() {
  if (frameId) return;
  lastFrameTime = performance.now();
  frameId = requestAnimationFrame(gameLoop);
}

/* =========================================================
   7. SOUND EFFECTS (Web Audio, no sound files)
   ========================================================= */

let audioCtx = null;
let userHasInteracted = false;   // browsers only allow sound after a click or key press

function getAudioContext() {
  if (!userHasInteracted) return null;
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
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ac.createBufferSource();
  const gain = ac.createGain();
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(gain);
  gain.connect(ac.destination);
  source.start();
}

// Square waves give that 8-bit console sound
const SOUNDS = {
  pop:    function () { tone(520, 0, 0.05, 'square', 0.02, 820); },
  bonk:   function () { tone(260, 0, 0.09, 'square', 0.07, 90); noise(0.05, 0.07); },
  gold:   function () { [988, 1319, 1760].forEach(function (f, i) { tone(f, i * 0.05, 0.1, 'square', 0.05); }); },
  oops:   function () { tone(520, 0, 0.12, 'triangle', 0.09, 260); tone(260, 0.11, 0.18, 'triangle', 0.08, 170); },
  boom:   function () { noise(0.45, 0.3); tone(110, 0, 0.4, 'sine', 0.25, 35); },
  miss:   function () { tone(130, 0, 0.07, 'square', 0.03, 80); },
  combo:  function () { tone(660, 0, 0.08, 'square', 0.05); tone(990, 0.07, 0.14, 'square', 0.05); },
  tick:   function () { tone(1200, 0, 0.03, 'square', 0.03); },
  ready:  function () { tone(440, 0, 0.12, 'square', 0.05); },
  go:     function () { tone(880, 0, 0.25, 'square', 0.06); },
  timeup: function () { [784, 659, 523].forEach(function (f, i) { tone(f, i * 0.1, 0.14, 'square', 0.05); }); },
  clear:  function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.1, 0.18, 'square', 0.06); }); },
  fail:   function () { [392, 330, 262].forEach(function (f, i) { tone(f, i * 0.14, 0.2, 'triangle', 0.08); }); },
  stars:  function (count) {
    for (let i = 0; i < count; i++) tone(880 + i * 220, 0.35 + i * 0.28, 0.15, 'square', 0.05);
  },
  click:  function () { tone(900, 0, 0.04, 'square', 0.03); },
  pause:  function () { tone(600, 0, 0.06, 'square', 0.03); }
};

function playSound(name, argument) {
  if (!state.soundOn) return;
  try { SOUNDS[name](argument); } catch (error) { /* sound is optional */ }
}

/* =========================================================
   8. DRAWING
   Everything is drawn on a small 160 × 120 canvas ("pix"),
   which is then copied onto the real canvas, scaled up by a
   WHOLE number (×3, ×4…) with smoothing off, so every pixel
   stays a crisp square.
   ========================================================= */

const canvas = document.getElementById('field');
const ctx = canvas.getContext('2d');
const pix = document.createElement('canvas');
pix.width = VIEW_W;
pix.height = VIEW_H;
const pctx = pix.getContext('2d');
let pixelScale = 4;     // device pixels per world pixel

// Picks the biggest whole-number scale that fits the window
function fitCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const availableWidth = Math.min(document.documentElement.clientWidth - 24, 800);
  const availableHeight = Math.max(200, window.innerHeight - 250);
  const scale = Math.floor(Math.min(availableWidth * dpr / VIEW_W, availableHeight * dpr / VIEW_H));
  pixelScale = Math.max(1, scale);
  canvas.width = VIEW_W * pixelScale;
  canvas.height = VIEW_H * pixelScale;
  canvas.style.width = (canvas.width / dpr) + 'px';
  canvas.style.height = (canvas.height / dpr) + 'px';
}

// How much of a critter is showing, from 0 (hidden) to 1 (all the way up)
function emergence(hole) {
  let amount = 0;
  if (hole.state === 'rising') amount = 1 - hole.timer / RISE_TIME;
  else if (hole.state === 'up') amount = 1;
  else if (hole.state === 'sinking') amount = hole.timer / SINK_TIME;
  else if (hole.state === 'hit') amount = hole.timer / (HIT_TIME * 0.5);   // stays up, then drops
  return Math.max(0, Math.min(1, amount));
}

function spriteFor(hole) {
  const hit = hole.state === 'hit';
  if (hole.kind === 'mole') return hit ? SPRITES.moleHit : SPRITES.mole;
  if (hole.kind === 'golden') return hit ? SPRITES.goldenHit : SPRITES.golden;
  if (hole.kind === 'helmet') return hit ? SPRITES.moleHit : hole.hp > 1 ? SPRITES.helmet : SPRITES.mole;
  if (hole.kind === 'thief') return hit ? SPRITES.thiefHit : SPRITES.thief;
  return SPRITES[hole.kind];
}

function drawHole(c, hole, index) {
  const dirt = currentSky.dirt;
  const rx = hole.w / 2;
  // The dirt mound, then the dark opening
  fillPixelEllipse(c, hole.x, hole.y, rx + 3, 5, dirt[1]);
  fillPixelEllipse(c, hole.x, hole.y - 1, rx + 2, 4, dirt[0]);
  fillPixelEllipse(c, hole.x, hole.y, rx, 3, dirt[2]);

  if (hole.kind && hole.state !== 'hidden') {
    if (hole.kind === 'bomb' && hole.state === 'hit') {
      drawExplosion(c, hole);
    } else {
      const amount = emergence(hole);
      const top = Math.round(hole.y + 2 - SPRITE_H * amount);
      // Clip: nothing below the hole's middle line shows, so the
      // critter seems to climb out of the ground
      c.save();
      c.beginPath();
      c.rect(hole.x - rx - 3, 0, hole.w + 6, hole.y + 2);
      c.clip();
      c.drawImage(spriteFor(hole), hole.x - SPRITE_W / 2, top);
      c.restore();
      drawCritterExtras(c, hole, top);
    }
  }

  // Key labels on little signs, after keyboard play
  if (state.showKeys && hole.key && isGameplayPhase()) {
    // A cream sign with a dark border; the letter keeps a 1-pixel margin
    const sx = hole.x + rx - 2;
    const sy = hole.y + 1;
    c.fillStyle = '#2a1a2e';
    c.fillRect(sx - 2, sy - 2, 7, 9);
    c.fillStyle = '#f3e3c3';
    c.fillRect(sx - 1, sy - 1, 5, 7);
    drawText(c, hole.key, sx, sy, '#2a1a2e', 1);
  }

  // Keyboard cursor: blinking corner brackets
  if (state.showKeys && index === state.cursor && isGameplayPhase() && Math.floor(state.time * 4) % 2 === 0) {
    const left = hole.x - rx - 4;
    const right = hole.x + rx + 3;
    const top = hole.y - 16;
    const bottom = hole.y + 6;
    c.fillStyle = '#ffe14d';
    [[left, top, 1], [right, top, -1], [left, bottom, 1], [right, bottom, -1]].forEach(function (corner) {
      const x = corner[0], y = corner[1], dir = corner[2];
      c.fillRect(dir > 0 ? x : x - 2, y, 3, 1);
      c.fillRect(x, y === top ? y : y - 2, 1, 3);
    });
  }
}

function drawCritterExtras(c, hole, top) {
  // Stars spinning round a bonked mole
  if (hole.state === 'hit' && ['mole', 'golden', 'helmet', 'thief', 'king'].indexOf(hole.kind) !== -1) {
    for (let i = 0; i < 3; i++) {
      const angle = state.time * 9 + i * 2.1;
      c.fillStyle = '#ffe14d';
      c.fillRect(Math.round(hole.x + Math.cos(angle) * 7), Math.round(top - 2 + Math.sin(angle) * 2), 1, 1);
    }
  }
  // A surprised bunny
  if (hole.state === 'hit' && hole.kind === 'bunny') {
    drawText(c, '!', hole.x, top - 7, '#ff4d6d', 1, 'center', '#2a1a2e');
  }
  // Golden moles sparkle
  if (hole.kind === 'golden' && hole.state !== 'hit' && Math.floor(state.time * 6) % 2 === 0) {
    const sx = hole.x + 5;
    const sy = top + 1;
    c.fillStyle = '#ffffff';
    c.fillRect(sx, sy - 1, 1, 3);
    c.fillRect(sx - 1, sy, 3, 1);
  }
}

function drawExplosion(c, hole) {
  const t = 1 - hole.timer / HIT_TIME;              // 0 → 1
  const radius = Math.round(3 + t * 9);
  fillPixelEllipse(c, hole.x, hole.y - 5, radius, Math.round(radius * 0.7), t < 0.5 ? '#ffe14d' : '#ff8c42');
  fillPixelEllipse(c, hole.x, hole.y - 5, Math.round(radius * 0.6), Math.round(radius * 0.4), t < 0.5 ? '#ffffff' : '#e8434b');
}

function isGameplayPhase() {
  return state.phase === 'playing' || state.phase === 'countdown' || state.phase === 'paused';
}

// --- Effects: dust, floating text, fireflies ---
function addDust(x, y, color, count) {
  if (reducedMotion) count = Math.ceil(count / 3);
  for (let i = 0; i < count; i++) {
    particles.push({
      x: x, y: y, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40,
      life: 0.5 + Math.random() * 0.3, color: color
    });
  }
}

function addFloater(text, x, y, color) {
  floaters.push({ text: text, x: x, y: y, life: 0.9, max: 0.9, color: color });
}

function updateEffects(dt) {
  particles = particles.filter(function (p) {
    p.life -= dt;
    p.vy += 140 * dt;     // gravity
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return p.life > 0;
  });
  floaters = floaters.filter(function (f) {
    f.life -= dt;
    f.y -= (reducedMotion ? 4 : 14) * dt;
    return f.life > 0;
  });
  for (const fly of fireflies) {
    fly.phase += dt * 2;
    fly.x += (fly.vx + Math.sin(fly.phase * 0.7) * 3) * dt;
    fly.y += (fly.vy + Math.cos(fly.phase * 0.5) * 2) * dt;
    if (fly.x < -2) fly.x = VIEW_W + 1;
    if (fly.x > VIEW_W + 2) fly.x = -1;
    if (fly.y < 26 || fly.y > 116) fly.vy = -fly.vy;
  }
}

function drawEffects(c) {
  for (const p of particles) {
    c.fillStyle = p.color;
    c.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  }
  for (const f of floaters) {
    c.globalAlpha = Math.min(1, f.life / f.max * 2);
    drawText(c, f.text, f.x, Math.round(f.y), f.color, 1, 'center', '#2a1a2e');
    c.globalAlpha = 1;
  }
  for (const fly of fireflies) {
    const glow = Math.sin(fly.phase * 1.7);
    if (glow < -0.2) continue;
    const x = Math.round(fly.x);
    const y = Math.round(fly.y);
    c.fillStyle = 'rgba(216, 255, 106, 0.25)';
    c.fillRect(x - 1, y - 1, 3, 3);
    c.fillStyle = '#e4ff8a';
    c.fillRect(x, y, 1, 1);
  }
}

function drawMallet(c) {
  const m = state.mallet;
  if (!m.visible) return;
  if (m.swing > 0) {
    c.drawImage(SPRITES.malletSwing, Math.round(m.x) - 8, Math.round(m.y) - 7);
  } else {
    c.drawImage(SPRITES.mallet, Math.round(m.x) - 6, Math.round(m.y) - 9);
  }
}

// Blackout levels: the lamp goes out for a moment every few seconds
function isDark() {
  const blackout = currentLevel().blackout;
  return !!blackout && isGameplayPhase() && state.roundTime > 1 && state.roundTime % blackout[0] < blackout[1];
}

function drawDarkness(c) {
  if (isDark()) {
    c.fillStyle = 'rgba(5, 4, 14, 0.9)';
    c.fillRect(0, 0, VIEW_W, VIEW_H);
    // Eyes still glint in the dark
    for (const hole of state.holes) {
      if (!isHittable(hole)) continue;
      c.fillStyle = CRITTERS[hole.kind].good ? '#ffffff' : '#ff6b6b';
      c.fillRect(hole.x - 3, hole.y - 7, 1, 1);
      c.fillRect(hole.x + 2, hole.y - 7, 1, 1);
    }
  }
  if (state.frost > 0) {
    c.fillStyle = 'rgba(150, 210, 255, 0.18)';
    c.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawBanner(c) {
  let text = '';
  if (state.phase === 'countdown') text = state.countdown > 0.55 ? 'READY' : 'GO!';
  else if (state.phase === 'timeup') text = state.timeLeft > 0 ? (outOfLives() ? 'OUCH!' : 'DONE!') : 'TIME!';
  if (text) drawText(c, text, VIEW_W / 2, 46, '#ffe14d', 3, 'center', '#2a1a2e');
}

function draw() {
  const c = pctx;
  c.drawImage(bgCanvas, 0, 0);

  // Twinkling stars
  for (const star of skyStars) {
    if (Math.sin(state.time * 2 + star.phase) > -0.3) {
      c.fillStyle = '#f4f1d0';
      c.fillRect(star.x, star.y, 1, 1);
    }
  }

  // Holes from the back row to the front row, so nearer critters overlap
  state.holes.forEach(function (hole, i) { drawHole(c, hole, i); });
  drawDarkness(c);
  drawEffects(c);
  drawMallet(c);
  drawBanner(c);

  // Copy the tiny picture onto the real canvas, scaled up crisply
  let offsetX = 0;
  let offsetY = 0;
  if (state.shake > 0 && !reducedMotion) {
    offsetX = Math.round((Math.random() - 0.5) * 4);
    offsetY = Math.round((Math.random() - 0.5) * 4);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#1a0f24';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(pix, offsetX * pixelScale, offsetY * pixelScale, VIEW_W * pixelScale, VIEW_H * pixelScale);
}

/* =========================================================
   9. INPUT
   ========================================================= */

function swingMallet(x, y) {
  state.mallet.x = x;
  state.mallet.y = y;
  state.mallet.visible = true;
  state.mallet.swing = 0.15;
  state.mallet.hideAt = state.mallet.followsMouse ? 0 : state.time + 0.45;
}

// Turns a pointer position on the (scaled) canvas into world pixels
function viewPointFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW_W,
    y: (event.clientY - rect.top) / rect.height * VIEW_H
  };
}

// Which hole is at world position (x, y)? Each hole's hit box covers the
// opening and the critter above it. Where boxes overlap, a hole with a
// critter showing wins, then the one nearer the front.
function holeAt(x, y) {
  let best = -1;
  let bestRank = -Infinity;
  state.holes.forEach(function (hole, i) {
    const half = hole.w / 2 + 3;
    if (x < hole.x - half || x > hole.x + half) return;
    if (y < hole.y - SPRITE_H - 3 || y > hole.y + 6) return;
    const rank = (isHittable(hole) ? 1000 : 0) + hole.y;
    if (rank > bestRank) {
      bestRank = rank;
      best = i;
    }
  });
  return best;
}

function noteInteraction() {
  userHasInteracted = true;
}

canvas.addEventListener('pointerdown', function (event) {
  noteInteraction();
  if (event.button !== undefined && event.button > 0) return;   // left button / touch only
  event.preventDefault();
  const point = viewPointFromEvent(event);
  state.mallet.followsMouse = event.pointerType === 'mouse';
  state.showKeys = false;
  if (state.phase !== 'playing') return;
  const index = holeAt(point.x, point.y);
  if (index === -1) {
    swingMallet(point.x, point.y);    // swinging at the grass: no penalty
    return;
  }
  whack(index);
  // Keep the mallet where the player actually clicked
  state.mallet.x = point.x;
  state.mallet.y = point.y;
});

canvas.addEventListener('pointermove', function (event) {
  if (event.pointerType !== 'mouse') return;
  const point = viewPointFromEvent(event);
  state.mallet.followsMouse = true;
  state.mallet.x = point.x;
  state.mallet.y = point.y;
  state.mallet.visible = isGameplayPhase() || state.phase === 'timeup';
  state.mallet.hideAt = 0;
  if (state.showKeys) state.showKeys = false;
});

canvas.addEventListener('pointerleave', function (event) {
  if (event.pointerType === 'mouse') state.mallet.visible = false;
});

canvas.addEventListener('contextmenu', function (event) { event.preventDefault(); });

document.addEventListener('pointerdown', noteInteraction, true);

function isInteractiveElement(element) {
  return element instanceof Element &&
    element.closest('button, a, input, select, textarea, summary') !== null;
}

// Which hole belongs to a key in the current level? (-1 if none)
function holeIndexForKey(key) {
  if (key.length !== 1) return -1;
  if (currentLevel().cols === 3 && NUMPAD_3x3.indexOf(key) !== -1) key = KEYS_3x3[NUMPAD_3x3.indexOf(key)];
  return state.holes.findIndex(function (hole) { return hole.key === key; });
}

const ARROWS = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] };

// The closest hole in an arrow key's direction (or the same one at the edge)
function holeTowards(from, dx, dy) {
  const start = state.holes[from];
  let best = from;
  let bestCost = Infinity;
  state.holes.forEach(function (hole, i) {
    const ahead = (hole.col - start.col) * dx + (hole.row - start.row) * dy;
    const aside = Math.abs((hole.col - start.col) * dy) + Math.abs((hole.row - start.row) * dx);
    if (ahead <= 0) return;
    const cost = ahead + aside * 2;
    if (cost < bestCost) { bestCost = cost; best = i; }
  });
  return best;
}

function keyboardWhack(index) {
  state.mallet.followsMouse = false;
  state.showKeys = true;
  state.cursor = index;
  whack(index);
}

document.addEventListener('keydown', function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  noteInteraction();
  const key = event.key.toLowerCase();
  const inRound = state.phase === 'playing' || state.phase === 'countdown';

  if (key === 'm') { toggleSound(); return; }
  if (key === 'p') { togglePause(); return; }
  if (key === 'escape') { goBack(); return; }

  // Hole keys come first: on 4-column fields R is a hole (Shift+R restarts)
  if (inRound && !event.shiftKey) {
    const index = holeIndexForKey(key);
    if (index !== -1) {
      event.preventDefault();
      if (state.phase === 'playing') keyboardWhack(index);
      else { state.showKeys = true; state.cursor = index; }
      return;
    }
  }

  if (key === 'r') { restartLevel(); return; }

  if (inRound && ARROWS[key]) {
    event.preventDefault();
    state.cursor = holeTowards(state.cursor, ARROWS[key][0], ARROWS[key][1]);
    state.showKeys = true;
    return;
  }

  if ((key === ' ' || key === 'enter') && !isInteractiveElement(event.target)) {
    if (state.phase === 'playing') {
      event.preventDefault();
      keyboardWhack(state.cursor);
    } else if (key === 'enter') {
      enterAction();
    }
  }
});

// Pause automatically when the tab is hidden
document.addEventListener('visibilitychange', function () {
  if (document.hidden && (state.phase === 'playing' || state.phase === 'countdown')) togglePause();
});

window.addEventListener('resize', fitCanvas);

/* =========================================================
   10. USER INTERFACE
   ========================================================= */

const menuOverlay = document.getElementById('menu');
const levelsOverlay = document.getElementById('levels');
const introOverlay = document.getElementById('intro');
const pauseOverlay = document.getElementById('pause');
const resultsOverlay = document.getElementById('result-screen');
const levelGrid = document.getElementById('level-grid');
const soundButton = document.getElementById('sound-btn');
const pauseButton = document.getElementById('pause-btn');
const restartButton = document.getElementById('restart-btn');

// Small pixel icons as SVG (no emoji, no image files)
const STAR_SHAPE = ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'];
const LOCK_SHAPE = ['..###..', '.#...#.', '.#...#.', '#######', '###.###', '###.###', '#######'];

function pixelSvg(shape, className) {
  let path = '';
  shape.forEach(function (row, y) {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '#') path += 'M' + x + ' ' + y + 'h1v1h-1z';
    }
  });
  return '<svg class="' + className + '" viewBox="0 0 7 7" aria-hidden="true" shape-rendering="crispEdges">' +
    '<path fill="currentColor" d="' + path + '"/></svg>';
}

function starsHtml(count) {
  let html = '';
  for (let i = 0; i < 3; i++) html += pixelSvg(STAR_SHAPE, 'px-star' + (i < count ? ' on' : ''));
  return html;
}

// Sprite pictures for the help and level intros
const spriteImages = {};
function makeSpriteImages() {
  Object.keys(CRITTERS).forEach(function (kind) {
    try { spriteImages[kind] = SPRITES[kind].toDataURL(); } catch (error) { spriteImages[kind] = ''; }
  });
}

function legendHtml(kinds, newKind) {
  return kinds.map(function (kind) {
    const critter = CRITTERS[kind];
    return '<li class="' + (critter.good ? 'good' : 'bad') + '">' +
      '<img src="' + spriteImages[kind] + '" alt="" width="28" height="26">' +
      '<span><b>' + critter.label + '</b>' + (kind === newKind ? ' <em class="new-tag">New!</em>' : '') +
      '<small>' + critter.rule + '</small></span></li>';
  }).join('');
}

function hideAllOverlays() {
  [menuOverlay, levelsOverlay, introOverlay, pauseOverlay, resultsOverlay].forEach(function (overlay) {
    overlay.hidden = true;
  });
}

// --- HUD (only touches the page when a value changed) ---
const hudCache = {};
function setText(id, text) {
  if (hudCache[id] === text) return;
  hudCache[id] = text;
  document.getElementById(id).textContent = text;
}

function updateHud(force) {
  if (force) Object.keys(hudCache).forEach(function (key) { delete hudCache[key]; });
  const level = currentLevel();
  setText('hud-level', String(state.level));
  setText('hud-score', String(state.score));
  setText('hud-target', level.goal ? '★' : String(level.target));
  updateGoalLine(level);
  setText('hud-time', String(Math.ceil(Math.max(0, state.timeLeft))));
  setText('hud-combo', '×' + comboMultiplier(state.combo));
  const hurry = state.phase === 'playing' && state.timeLeft <= HURRY_SECONDS;
  if (hudCache.hurry !== hurry) {
    hudCache.hurry = hurry;
    document.getElementById('time-box').classList.toggle('hurry', hurry);
  }
  const progress = goalProgress();
  const percent = Math.min(100, Math.round(progress.done / progress.need * 100));
  if (hudCache.percent !== percent) {
    hudCache.percent = percent;
    document.getElementById('target-fill').style.width = percent + '%';
    document.getElementById('target-bar').classList.toggle('reached', percent >= 100);
  }
  const canPause = state.phase === 'playing' || state.phase === 'countdown' || state.phase === 'paused';
  if (hudCache.canPause !== canPause) {
    hudCache.canPause = canPause;
    pauseButton.disabled = !canPause;
    restartButton.disabled = !canPause && state.phase !== 'results' && state.phase !== 'timeup';
  }
  const cursorClass = isGameplayPhase() || state.phase === 'timeup';
  if (hudCache.cursorClass !== cursorClass) {
    hudCache.cursorClass = cursorClass;
    canvas.classList.toggle('in-play', cursorClass);
  }
}

// The line under the status bar: goal progress, hearts, swings, rival
function updateGoalLine(level) {
  const parts = [];
  const goal = level.goal;
  if (goal) {
    if (goal.rival) parts.push(goal.rival.name + ' ' + state.rivalScore);
    else if (goal.boss) parts.push('King ' + state.bossHp + ' hits left');
    else if (goal.survive) parts.push('Survive!');
    else parts.push((goal.catch ? CRITTERS[goal.catch].label : 'Best combo') + ' ' + Math.min(goalProgress().done, goalProgress().need) + ' / ' + goalProgress().need);
  }
  if (level.lives) parts.push('♥'.repeat(Math.max(0, state.lives)) || 'No hearts');
  if (level.swings) parts.push('Swings ' + state.swings);
  setText('hud-goal', parts.join(' · '));
  document.getElementById('hud-goal').hidden = parts.length === 0;
}

// The level's special rules as short sentences (for the intro screen)
function ruleTexts(level) {
  const texts = [];
  if (level.lives) texts.push(level.lives + ' hearts: escapes and wrong hits cost one');
  if (level.swings) texts.push('Only ' + level.swings + ' swings');
  if (level.tunnel) texts.push('Critters tunnel to other holes');
  if (level.blackout) texts.push('The lamp flickers out');
  if (level.burst) texts.push('Critters come in groups');
  return texts;
}

function goalText(level) {
  const holes = level.layout ? level.layout.join('').split('X').length - 1 : 0;
  const field = holes ? holes + ' holes' : level.cols + ' × ' + level.rows + ' holes';
  if (!level.goal) return 'Score ' + level.target + ' in ' + level.time + ' seconds · ' + field;
  const goal = level.goal;
  const what = goal.catch ? 'Catch ' + goal.count + ' × ' + CRITTERS[goal.catch].label
    : goal.combo ? 'Reach a ' + goal.combo + ' hit combo'
      : goal.boss ? 'Beat the Mole King: ' + goal.boss + ' hits'
        : goal.rival ? 'Outscore ' + goal.rival.name : 'Survive';
  return what + (goal.survive || goal.rival ? ' for ' : ' in ') + level.time + ' seconds · ' + field;
}

// --- Screens ---
function openMenu() {
  state.phase = 'menu';
  hideAllOverlays();
  setupLevel(nextLevelToPlay());
  document.getElementById('menu-stars').textContent = String(totalStars());
  menuOverlay.hidden = false;
  document.getElementById('play-btn').focus({ preventScroll: true });
}

function renderLevelGrid() {
  levelGrid.innerHTML = LEVELS.map(function (level, i) {
    const number = i + 1;
    const tier = TIERS.findIndex(function (t) { return number <= t[1]; });
    const first = number === 1 || number === TIERS[tier - 1 < 0 ? 0 : tier - 1][1] + 1;
    const heading = first ? '<h3 class="tier-title">' + TIERS[tier][0] + '</h3>' : '';
    const locked = !isUnlocked(number);
    const stars = levelStars(number);
    const label = 'Level ' + number + ', ' + level.name + (locked ? ', locked' : ', ' + stars + ' of 3 stars');
    return heading + '<button type="button" class="level-btn' + (locked ? ' locked' : '') + (number === state.level ? ' current' : '') +
      '" data-level="' + number + '"' + (locked ? ' disabled' : '') + ' aria-label="' + label + '">' +
      '<span class="level-num">' + (locked ? pixelSvg(LOCK_SHAPE, 'px-lock') : number) + '</span>' +
      '<span class="level-name">' + level.name + '</span>' +
      '<span class="level-stars">' + starsHtml(stars) + '</span>' +
      (levelBest(number) ? '<span class="level-best">Best ' + levelBest(number) + '</span>' : '') +
      '</button>';
  }).join('');
  document.getElementById('levels-stars').textContent = String(totalStars());
}

function openLevels() {
  state.phase = 'levels';
  hideAllOverlays();
  renderLevelGrid();
  levelsOverlay.hidden = false;
  const focusTarget = levelGrid.querySelector('.level-btn.current:not([disabled])') ||
    levelGrid.querySelector('.level-btn:not([disabled])');
  if (focusTarget) focusTarget.focus({ preventScroll: true });
}

function openIntro(number) {
  if (!isUnlocked(number)) return false;
  state.phase = 'intro';
  setupLevel(number);
  const level = currentLevel();
  hideAllOverlays();
  document.getElementById('intro-num').textContent = 'Level ' + number + ' of ' + LEVELS.length;
  document.getElementById('intro-name').textContent = level.name;
  document.getElementById('intro-goal').textContent = goalText(level);
  document.getElementById('intro-text').textContent = level.intro;
  const rules = document.getElementById('intro-rules');
  rules.textContent = ruleTexts(level).join(' · ');
  rules.hidden = !rules.textContent;
  const kinds = Object.keys(level.weights).filter(function (kind) { return level.weights[kind] > 0; });
  if (level.goal && level.goal.boss) kinds.push('king');
  document.getElementById('intro-legend').innerHTML = legendHtml(kinds, level.isNew);
  document.getElementById('intro-stars').innerHTML =
    '<span>' + starsHtml(1) + ' ' + (level.goal ? 'clear' : level.target) + '</span>' +
    '<span>' + starsHtml(2) + ' ' + level.star2 + '</span>' +
    '<span>' + starsHtml(3) + ' ' + level.star3 + '</span>';
  introOverlay.hidden = false;
  document.getElementById('intro-start').focus({ preventScroll: true });
  return true;
}

// Starts the current level: fresh field, then READY… GO!
function beginLevel() {
  setupLevel(state.level);
  hideAllOverlays();
  state.phase = 'countdown';
  state.countdown = COUNTDOWN_TIME;
  canvas.focus({ preventScroll: true });
  playSound('ready');
  updateHud(true);
}

function restartLevel() {
  const allowed = ['intro', 'countdown', 'playing', 'paused', 'timeup', 'results'];
  if (allowed.indexOf(state.phase) === -1) return;
  playSound('click');
  beginLevel();
}

function finishRound() {
  const result = recordResult(state.level, state.score, currentLevel().goal || currentLevel().lives ? levelCleared() : undefined);
  state.lastResult = result;
  state.phase = 'results';
  showResults(result);
}

function showResults(result) {
  const level = LEVELS[result.level - 1];
  hideAllOverlays();
  const finalLevel = result.level === LEVELS.length;
  document.getElementById('result-title').textContent = result.cleared
    ? (finalLevel ? 'Farm Saved!' : 'Field Cleared!')
    : outOfLives() ? 'Out of Hearts!' : "Time's Up!";
  document.getElementById('result-stars').innerHTML = starsHtml(result.stars);
  document.getElementById('result-stars').setAttribute('aria-label', result.stars + ' of 3 stars');
  document.getElementById('result-score').textContent = 'Score ' + result.score + (level.goal ? '' : ' / ' + level.target);
  document.getElementById('result-detail').textContent =
    'Hits ' + state.stats.hits + ' · Best combo ' + state.bestCombo +
    ' · Missed ' + (state.stats.misses + state.stats.escaped) + ' · Oops ' + state.stats.decoys;
  document.getElementById('result-note').textContent = result.cleared
    ? (finalLevel ? 'You cleared every level. Go back for three stars everywhere!'
      : result.unlockedNext ? 'Level ' + (result.level + 1) + ' unlocked!' : '')
    : failureText(level, result);
  document.getElementById('new-best').hidden = !result.newBest;

  const nextButton = document.getElementById('next-btn');
  const retryButton = document.getElementById('retry-btn');
  const canGoOn = result.cleared && !finalLevel;
  nextButton.hidden = !canGoOn;
  retryButton.classList.toggle('btn-primary', !canGoOn);
  resultsOverlay.hidden = false;
  (canGoOn ? nextButton : retryButton).focus({ preventScroll: true });
  playSound(result.cleared ? 'clear' : 'fail');
  if (result.stars) playSound('stars', result.stars);
}

function failureText(level, result) {
  if (outOfLives()) return 'All your hearts are gone. Try again!';
  if (!level.goal) return 'You needed ' + (level.target - result.score) + ' more points. Try again!';
  if (level.goal.rival) return level.goal.rival.name + ' scored ' + state.rivalScore + '. Be quicker!';
  const progress = goalProgress();
  return progress.label + ': ' + progress.done + ' of ' + progress.need + '. Try again!';
}

function togglePause() {
  if (state.phase === 'playing' || state.phase === 'countdown') {
    state.pausedFrom = state.phase;
    state.phase = 'paused';
    pauseOverlay.hidden = false;
    document.getElementById('resume-btn').focus({ preventScroll: true });
    playSound('pause');
  } else if (state.phase === 'paused') {
    state.phase = state.pausedFrom || 'playing';
    pauseOverlay.hidden = true;
    canvas.focus({ preventScroll: true });
    playSound('pause');
  }
  updateHud(false);
}

// Esc: one step back
function goBack() {
  if (state.phase === 'playing' || state.phase === 'countdown') togglePause();
  else if (state.phase === 'paused' || state.phase === 'intro' || state.phase === 'results') openLevels();
  else if (state.phase === 'levels') openMenu();
}

// Enter on a screen (when no button has focus)
function enterAction() {
  if (state.phase === 'menu') playFromMenu();
  else if (state.phase === 'intro') beginLevel();
  else if (state.phase === 'results') {
    if (state.lastResult && state.lastResult.cleared && state.level < LEVELS.length) openIntro(state.level + 1);
    else beginLevel();
  }
}

function playFromMenu() {
  playSound('click');
  openIntro(nextLevelToPlay());
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  saveProgress();
  playSound('click');
}

// The title, drawn in the game's own pixel font
function drawTitleArt() {
  const title = document.getElementById('title-art');
  const c = title.getContext('2d');
  title.width = 116;
  title.height = 17;
  c.clearRect(0, 0, title.width, title.height);
  c.drawImage(SPRITES.mole, 1, 2);
  drawText(c, 'WHACK-A-MOLE', 21, 5, '#2a1a2e', 2);          // dark shadow
  drawText(c, 'WHACK-A-MOLE', 20, 4, '#c2410c', 2);          // orange edge
  drawText(c, 'WHACK-A-MOLE', 19, 3, '#ffe14d', 2);          // yellow letters
}

// --- Buttons ---
document.getElementById('play-btn').addEventListener('click', playFromMenu);
document.getElementById('levels-btn').addEventListener('click', function () { playSound('click'); openLevels(); });
document.getElementById('levels-back').addEventListener('click', function () { playSound('click'); openMenu(); });
levelGrid.addEventListener('click', function (event) {
  const button = event.target.closest('.level-btn');
  if (!button || button.disabled) return;
  playSound('click');
  openIntro(Number(button.dataset.level));
});
document.getElementById('intro-start').addEventListener('click', function () { playSound('click'); beginLevel(); });
document.getElementById('intro-back').addEventListener('click', function () { playSound('click'); openLevels(); });
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('pause-levels-btn').addEventListener('click', function () { playSound('click'); openLevels(); });
document.getElementById('next-btn').addEventListener('click', function () { playSound('click'); openIntro(state.level + 1); });
document.getElementById('retry-btn').addEventListener('click', function () { playSound('click'); beginLevel(); });
document.getElementById('results-levels-btn').addEventListener('click', function () { playSound('click'); openLevels(); });
document.getElementById('results-menu-btn').addEventListener('click', function () { playSound('click'); openMenu(); });
pauseButton.addEventListener('click', togglePause);
restartButton.addEventListener('click', restartLevel);
document.getElementById('levels-nav-btn').addEventListener('click', function () { playSound('click'); openLevels(); });
soundButton.addEventListener('click', toggleSound);

/* =========================================================
   11. START-UP
   ========================================================= */

function init() {
  loadProgress();
  soundButton.textContent = 'Sound: ' + (state.soundOn ? 'On' : 'Off');
  soundButton.setAttribute('aria-pressed', String(state.soundOn));
  makeSpriteImages();
  document.getElementById('help-legend').innerHTML = legendHtml(Object.keys(CRITTERS));
  drawTitleArt();
  fitCanvas();
  openMenu();
  startLoop();
}

init();
