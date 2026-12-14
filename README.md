# 🕹️ My Game Collection

### A journey from beginner to professional game developer

This repository collects small, complete, playable browser games. They start with the simplest classics and gradually get more ambitious. Each game is a self-contained lesson: it introduces a few new ideas, puts them to work in a finished game, and explains how they work in its own README.

Every game runs **offline** by opening its `index.html`. No installs, no build tools, no frameworks.

**▶ Play online:** [nahidurzaman.github.io/retroverse-all-in1](https://nahidurzaman.github.io/retroverse-all-in1/)

| | | |
|:---:|:---:|:---:|
| [![Tic Tac Toe](assets/screenshots/01-tic-tac-toe.png)](games/01-tic-tac-toe/) **01 · Tic Tac Toe** | [![Snake](assets/screenshots/02-snake-game.png)](games/02-snake-game/) **02 · Snake** | [![Pong](assets/screenshots/03-pong.png)](games/03-pong/) **03 · Pong** |
| [![Brick Breaker](assets/screenshots/04-brick-breaker.png)](games/04-brick-breaker/) **04 · Brick Breaker** | [![Minesweeper](assets/screenshots/05-minesweeper.png)](games/05-minesweeper/) **05 · Minesweeper** | [![Rock Paper Scissors](assets/screenshots/06-rock-paper-scissors.png)](games/06-rock-paper-scissors/) **06 · Rock Paper Scissors** |
| [![Memory Match](assets/screenshots/07-memory-match.png)](games/07-memory-match/) **07 · Memory Match** | [![Hangman](assets/screenshots/08-hangman.png)](games/08-hangman/) **08 · Hangman** | [![Tower of Hanoi](assets/screenshots/09-tower-of-hanoi.png)](games/09-tower-of-hanoi/) **09 · Tower of Hanoi** |
| [![Whack-a-Mole](assets/screenshots/10-whack-a-mole.png)](games/10-whack-a-mole/) **10 · Whack-a-Mole** | [![Four in a Row](assets/screenshots/11-four-in-a-row.png)](games/11-four-in-a-row/) **11 · Four in a Row** | [![2048](assets/screenshots/12-2048.png)](games/12-2048/) **12 · 2048** |
| [![Word Search](assets/screenshots/13-word-search.png)](games/13-word-search/) **13 · Word Search** | [![Snakes and Ladders](assets/screenshots/14-snakes-and-ladders.png)](games/14-snakes-and-ladders/) **14 · Snakes and Ladders** | [![Sudoku](assets/screenshots/15-sudoku.png)](games/15-sudoku/) **15 · Sudoku** |
| [![Canyon Rider](assets/screenshots/16-canyon-rider.png)](games/16-canyon-rider/) **16 · Canyon Rider** | [![Neon Moto Rush](assets/screenshots/17-neon-moto-rush.png)](games/17-neon-moto-rush/) **17 · Neon Moto Rush** | [![Apex Circuit](assets/screenshots/18-apex-circuit.png)](games/18-apex-circuit/) **18 · Apex Circuit** |

---

## 📂 Game directory

| # | Game | Level | Style | New concepts | Status |
|---|---|---|---|---|---|
| 01 | [**Tic Tac Toe**](games/01-tic-tac-toe/) | ⭐ | Neon arcade | Arrays as grids, win detection, game state, canvas drawing, minimax AI | ✅ |
| 02 | [**Snake**](games/02-snake-game/) | ⭐ | Pocket LCD | Real-time loop with a fixed time step, input queue, interpolation, pause | ✅ |
| 03 | [**Pong**](games/03-pong/) | ⭐⭐ | Midnight table | Velocity & `dt`, circle-vs-rectangle collision, sub-steps, bounce angles, predictive AI | ✅ |
| 04 | [**Brick Breaker**](games/04-brick-breaker/) | ⭐⭐ | Daylight cartoon | Side-of-rectangle bounces, text-map levels, many objects, power-ups, lives, combos | ✅ |
| 05 | [**Minesweeper**](games/05-minesweeper/) | ⭐⭐ | Deep sea | Flood fill (BFS), neighbours, Fisher–Yates shuffle, pausable timer, touch gestures | ✅ |
| 06 | [**Rock Paper Scissors**](games/06-rock-paper-scissors/) | ⭐ | Comic book showdown | Modular win check, strategy pattern, frequency tables, Markov-chain prediction, levels & stars | ✅ |
| 07 | [**Memory Match**](games/07-memory-match/) | ⭐ | Enchanted library | CSS 3D card flips, DOM from data, two-card state machine with a lock, grids that fit the screen | ✅ |
| 08 | [**Hangman**](games/08-hangman/) | ⭐ | Chalkboard classroom | Strings, `Set`, regex key filtering, on-screen keyboard from code, shuffled word bag, easing | ✅ |
| 09 | [**Tower of Hanoi**](games/09-tower-of-hanoi/) | ⭐⭐ | Jade temple | Recursion, 2ⁿ − 1, stacks, undo history, drag and drop with Pointer Events | ✅ |
| 10 | [**Whack-a-Mole**](games/10-whack-a-mole/) | ⭐⭐ | 8-bit pixel farm | Delta-time loop, spawn schedules, weighted random, per-hole state machines, crisp pixel art | ✅ |
| 11 | [**Four in a Row**](games/11-four-in-a-row/) | ⭐⭐ | Candy factory | Grid in a 1D array, gravity, negamax with alpha-beta pruning, heuristics, iterative deepening | ✅ |
| 12 | [**2048**](games/12-2048/) | ⭐⭐ | Stardust observatory | One slide function for 4 directions, merge-once rule, animating by tile id, expectimax hints, swipes | ✅ |
| 13 | [**Word Search**](games/13-word-search/) | ⭐⭐ | Field notebook | Direction vectors, a puzzle generator with an exactly-once check, seeded random numbers, drag snapping | ✅ |
| 14 | [**Snakes and Ladders**](games/14-snakes-and-ladders/) | ⭐⭐ | Jungle expedition | Zig-zag board maths, lookup tables, a turn state machine, a pausable scheduler, keyframe and Bézier animation | ✅ |
| 15 | [**Sudoku**](games/15-sudoku/) | ⭐⭐ | Blueprint workshop | Bitmasks, a most-constrained-first backtracking solver, a unique-solution puzzle generator, undo snapshots | ✅ |
| 16 | [**Canyon Rider**](games/16-canyon-rider/) | ⭐⭐⭐ | Desert dirt bike | A 2D physics engine (rigid body, springs, impulses, friction, torque), fixed time step, world camera, track builder, robot-rider tests | ✅ |
| 17 | [**Neon Moto Rush**](games/17-neon-moto-rush/) | ⭐⭐ | Neon night highway | Classes, a scrolling world, fair spawning by predicting the future, weighted random choices, a darkness layer with `destination-out` | ✅ |
| 18 | [**Apex Circuit**](games/18-apex-circuit/) | ⭐⭐⭐ | 3D circuit racing | 3D with Three.js, a track from a spline, car physics (tyres, weight transfer, gearbox), an AI driver on a racing line | 🟡 Playable |

### 01 · Tic Tac Toe
Neon arcade noughts and crosses. Play a friend or the CPU (Easy, Medium, or an unbeatable Hard that uses **minimax**). Animated strokes, a golden win line, confetti and saved scores.
**Controls:** click/tap · arrows + Enter · `1`–`9` · `R` restart · `Esc` menu · `M` sound. [Guide →](games/01-tic-tac-toe/README.md)

### 02 · Snake
A handheld with a green dot-matrix screen. Eat to grow, grab the blinking bonus star, don't bite yourself. Three speeds, solid or wrap-around walls, swipe and D-pad on touch screens.
**Controls:** arrows/WASD or swipe · `P`/`Space` pause · `Enter` start · `R` restart. [Guide →](games/02-snake-game/README.md)

### 03 · Pong
Table tennis under arena lights. 1P vs CPU (3 levels) or 2 players on one keyboard or tablet, first to 5/7/11. The angle depends on where the ball hits the paddle; rallies speed up.
**Controls:** `W`/`S` and `↑`/`↓`, mouse or touch · `P` pause · `R` restart. [Guide →](games/03-pong/README.md)

### 04 · Brick Breaker
A bright cartoon brick breaker with 5 levels, tough and steel bricks, combos, and four power-ups (wide paddle, multi-ball, slow ball, extra life).
**Controls:** mouse/drag or `←`/`→` · `Space`/click to launch · `P` pause. [Guide →](games/04-brick-breaker/README.md)

### 05 · Minesweeper
Sweep the ocean floor for sea mines. Three difficulties, first click always safe, chording, buoys for flags, best times. Full mouse, touch (long-press / tap mode) and keyboard support.
**Controls:** left click dig · right click / long press flag · arrows + `Space`/`F` · `P` pause. [Guide →](games/05-minesweeper/README.md)

### 06 · Rock Paper Scissors
A comic-book showdown against ten original rivals, each with a secret strategy, from a random coin-flipper to a final boss that learns your habits as you play. Read the clue on each rival's card, spot the pattern and counter it, with POW! bursts, speech bubbles and halftone panels.
**Controls:** click/tap a move or `1`/`2`/`3` · `←`/`→` + `Enter` · `P` pause · `R` restart · `Esc` back · `M` sound. [Guide →](games/06-rock-paper-scissors/README.md)

### 07 · Memory Match
Midnight in a magical library: every spell card has a twin. Flip two at a time and clear 12 chapters of growing shelves (6 to 36 cards) with peeks, move limits, a burning candle clock and restless cards that swap places. Cards turn over in real 3D, and matches in a row build combos.
**Controls:** click/tap a card · arrows/WASD + `Enter`/`Space` · `P` pause · `R` restart · `Esc` back · `M` sound. [Guide →](games/07-memory-match/README.md)

### 08 · Hangman
A friendly chalkboard Hangman with no gallows: Pip the explorer floats under a bunch of balloons, and every wrong letter pops one. Solve 3 words to clear each of 10 categories, from Fruits to Bangladesh to Tricky Words, with hints and an on-screen keyboard. Pop every balloon and Pip parachutes gently to the grass.
**Controls:** type `A`–`Z` or tap the keys · `1`/`?` hint · `Space` pause · `Enter` play/next · `Esc` menu · `0` sound. [Guide →](games/08-hangman/README.md)

### 09 · Tower of Hanoi
Move the sacred stone tower of a misty jade temple to the Goal peg, one disc at a time, never a big disc on a small one. Ten levels go from 3 discs to the 255-move Grand Tower, with scrambled towers, a middle goal and a strict move limit. Undo, a "Show me" hint, and a replay that shows the recursive solution at work.
**Controls:** click/tap pegs or drag a disc · `1` `2` `3` or `←`/`→` + `Space` · `U` undo · `H` show me · `P` pause · `R` restart · `M` sound. [Guide →](games/09-tower-of-hanoi/README.md)

### 10 · Whack-a-Mole
An 8-bit farm at sunset where moles pop up faster and faster. Bonk moles and rare golden moles, spare the bunnies, dodge the bombs, and build combos up to ×4 to beat each level's target before the clock runs out. Ten levels go from a 3 × 3 field at sunset to a 4 × 4 field at night with fireflies.
**Controls:** click/tap a critter · hole keys `QWE`/`ASD`/`ZXC` (or number pad) · arrows + `Space` · `P` pause · `R` restart · `M` sound. [Guide →](games/10-whack-a-mole/README.md)

### 11 · Four in a Row
Drop strawberry swirls into a candy-factory rack and line up four before Whisk the mixer robot does. Ten levels take Whisk from half asleep to a master that looks 10 moves ahead (negamax with alpha-beta pruning), with a 6 × 5 mini rack, a 9 × 7 giant, chocolate blocks, a win-in-3 puzzle, and games where Whisk goes first. Undo, hints, and a 2-player mode on one screen.
**Controls:** click/tap a column · `1`–`9` or `←`/`→` + `Space` · `U` undo · `H` hint · `P` pause · `R` restart · `M` sound. [Guide →](games/11-four-in-a-row/README.md)

### 12 · 2048
Slide the whole sky at once in the Stardust Observatory: equal tiles merge, from stardust and comets up to a supernova (2048). Ten levels with a 3 × 3 mini sky, a 5 × 5 wide sky, asteroids that block cells, and a fuel limit on your moves lead up to the 2048 tile, plus an Endless mode. Undo and hints are there when you need them, and an unfinished game is saved.
**Controls:** arrow keys / `WASD` · swipe · `U` undo · `H` hint · `P` pause · `R` restart · `M` sound. [Guide →](games/12-2048/README.md)

### 13 · Word Search
Find plant and animal names hidden in a naturalist's field notebook: across, down, diagonally and backwards. Ten levels grow from an 8 × 8 garden to a 14 × 14 greenhouse, with secret words (only the first letter shown) and a race against the clock. Every play builds a new puzzle, and the Daily puzzle is the same for everyone each day.
**Controls:** drag across a word, or tap both ends · arrows + `Space` · `H` hint · `P` pause · `R` new puzzle · `M` sound. [Guide →](games/13-word-search/README.md)

### 14 · Snakes and Ladders
Race Coco the monkey, Kiki the parrot and Raja the tiger up a jungle board of bamboo ladders and snakes. Ten levels grow from 25 to 100 squares and add new rules: roll two dice and choose one, land exactly on the finish, and collect leaf shields that block a snake bite. Rivals go from careless to clever, and a Fast speed keeps things moving.
**Controls:** Roll button or `Space` · click a die or `1`/`2` · `P` pause · `R` restart · `F` speed · `M` sound. [Guide →](games/14-snakes-and-ladders/README.md)

### 15 · Sudoku
Fill a blueprint so every row, column and box holds each digit exactly once. Ten levels go from 4 × 4 sketches and 6 × 6 floor plans to hard 9 × 9 puzzles where only three mistakes are allowed. Every play generates a new puzzle with exactly one solution. Notes, undo, hints, and highlights for rows, columns, boxes and matching digits.
**Controls:** click/tap a square, then a digit · arrows + `1`–`9` · `Backspace` erase · `N` notes · `U` undo · `H` hint · `P` pause · `R` new puzzle · `M` sound. [Guide →](games/15-sudoku/README.md)

### 16 · Canyon Rider
A physics dirt-bike game in a sunset desert canyon. Give it gas, brake and lean to balance over hills, dunes, steps, boulders, bridges and huge jumps across canyon gaps, with wheelies, flips, gems and checkpoints. Ten tracks, touch buttons for phones (best held sideways), and a live engine sound.
**Controls:** `↑`/`W` gas · `↓`/`S` brake · `←`/`A` lean back · `→`/`D` lean forward · `C` checkpoint · `P` pause · `R` restart · `M` sound. [Guide →](games/16-canyon-rider/README.md)

### 17 · Neon Moto Rush
A neon night-highway motorbike racer. Weave between cars, trucks and lane-changing drivers, dodge cones and oil, collect fuel before the tank runs dry and fire nitro to smash through traffic. Ten levels (including a pitch-dark Midnight Run) plus an endless Free Ride for high scores.
**Controls:** `←`/`→` or `A`/`D` steer · `↑`/`W` gas · `↓`/`S` brake · `P`/`Space` pause · `R` restart · `M` sound. [Guide →](games/17-neon-moto-rush/README.md)

### 18 · Apex Circuit
The collection's first 3D game: race three computer drivers over 3 laps of a 1.7 km circuit in rolling hills, by day or by night. A 10-event Championship with stars plus a Quick Race. Three cars (sports coupé, V8 muscle car, four-wheel-drive rally hatch), real driving physics with drifts, chase / hood / TV cameras, a live minimap and standings, touch controls. Works offline; needs a WebGL browser. *Work in progress: championship balancing and automated tests are still to come.*
**Controls:** `W`/`↑` throttle · `S`/`↓` brake · `A`/`D` or `←`/`→` steer · `Space` handbrake · `C` camera · `R` back on track · `P`/`Esc` pause. Gamepad works too. [Guide →](games/18-apex-circuit/README.md)

---

## 🌌 Coming next: RetroVerse

This collection is growing into **RetroVerse**: one platform that holds every game, with levels in each game, a total score across all of them, and score cards you can share to social media and Stories. The step-by-step plan is in [`docs/development-steps/`](docs/development-steps/README.md).

## 🗺️ Development roadmap

Games get harder slowly. Each one builds on what the previous one taught.

**Stage 1: Foundations** ✅
- [x] 01 Tic Tac Toe: state, input, drawing, win checks, a first AI
- [x] 02 Snake: the real-time game loop
- [x] 03 Pong: movement, physics and collisions
- [x] 04 Brick Breaker: collision detection in depth, levels, many objects
- [x] 05 Minesweeper: grid algorithms (flood fill) and puzzle logic

**Stage 2: Puzzles, words and reflexes, now with levels and stars** ✅
- [x] 06 Rock Paper Scissors: pattern-learning AI opponents
- [x] 07 Memory Match: CSS 3D transforms and a two-card state machine
- [x] 08 Hangman: strings, sets and an on-screen keyboard
- [x] 09 Tower of Hanoi: recursion and stacks
- [x] 10 Whack-a-Mole: spawn schedules, difficulty curves and pixel art

**Stage 3: More easy classics** *(in progress; confirmed one game at a time)*
- [x] 11 Four in a Row: game-tree AI with alpha-beta pruning and a time budget
- [x] 12 2048: sliding and merging on a grid, expectimax hints
- [x] 13 Word Search: a puzzle generator and seeded random numbers
- [x] 14 Snakes and Ladders: a turn state machine, a pausable scheduler and path animation
- [x] 15 Sudoku: bitmasks, a backtracking solver and a unique-solution generator
- [ ] Mancala, Tap-the-tiles rhythm
- [x] 16 Canyon Rider (an early pick from Tier 4): a 2D physics engine with springs, impulses and friction
- [x] 17 Neon Moto Rush (#88, from Tier 2): lane traffic racer with fair spawning
- [ ] 18 Apex Circuit (#90, from Tier 6): playable 3D racer with a 10-event championship, offline, touch controls; balancing and tests still to do
- Full roadmap: [`docs/development-steps/06-game-production.md`](docs/development-steps/06-game-production.md)

**Later: bigger projects**
- Sprite-sheet animation, tile maps, a small platformer, scenes and entities, a level editor, saving progress

## 🛠️ Technologies

- **HTML5**: page structure
- **CSS3**: layout, theming, responsive design, animations
- **Vanilla JavaScript (ES6+)**: all game logic, no frameworks or libraries
- **HTML5 Canvas API**: game graphics
- **Web Audio API**: retro sound effects generated in code (no audio files)
- **Pointer Events**: one API for mouse, pen and touch
- **localStorage**: saving scores, best times and settings

## ▶️ How to play

**Online:** open [nahidurzaman.github.io/retroverse-all-in1](https://nahidurzaman.github.io/retroverse-all-in1/) on a computer or phone.

**Offline:**

1. Download or clone this repository:
   ```bash
   git clone https://github.com/NAHIDURZAMAN/retroverse-all-in1.git
   ```
   (or use **Code → Download ZIP** on GitHub and unzip it)
2. Open a game folder, e.g. `games/02-snake-game/`.
3. Double-click **`index.html`**.

**Supported:** Chrome, Firefox and Microsoft Edge on Windows 10/11, Ubuntu and other Linux distributions. Phones and tablets work too. No internet connection is required.

**With the local server** (recommended while developing; needs [Node.js](https://nodejs.org/)):

```bash
npm run serve        # http://localhost:8000
npm run serve:lan    # also open it from your phone on the same Wi-Fi
```

Every game pauses itself when you switch tabs, has a sound on/off toggle (`M`), and respects your system's "reduce motion" setting.

## 📁 Repository structure

```
my-game-collection/
├── games/
│   ├── 01-tic-tac-toe/     index.html · style.css · game.js · README.md
│   ├── 02-snake-game/      index.html · style.css · game.js · README.md
│   ├── 03-pong/            index.html · style.css · game.js · README.md
│   ├── 04-brick-breaker/   index.html · style.css · game.js · README.md
│   ├── 05-minesweeper/     index.html · style.css · game.js · README.md
│   ├── 06-rock-paper-scissors/ … 18-apex-circuit/   same four files each
├── assets/
│   └── screenshots/        images used in the READMEs
├── docs/
│   ├── development-steps/  the step-by-step RetroVerse platform plan
│   └── planning/           original project prompts
├── tools/
│   ├── serve.js            local web server (no installs needed)
│   └── test/               automated tests that run every game in real browsers
├── package.json            npm scripts: serve, test, lint (dev tools only)
├── README.md
└── LICENSE
```

Each game is **independent**: it shares no code with other games, so changing one game can never break another. Each `game.js` is split into numbered sections (constants → state → rules → … → start-up) and is commented for learning.

## 🧪 Testing (for developers)

```bash
npm install          # once: installs ESLint (the games themselves need nothing)
npm test             # runs every game's tests in headless Chrome, Firefox and Edge (whichever are installed)
npm test -- snake    # only one game
npm run lint         # checks the code for mistakes
```

Tests live in `tools/test/games/<game-folder>.test.js`. Each one loads the real game page and plays it from code.

## ✅ Project progress

- [x] Repository set up
- [x] 01 Tic Tac Toe
- [x] 02 Snake
- [x] 03 Pong
- [x] 04 Brick Breaker
- [x] 05 Minesweeper
- [x] 06 Rock Paper Scissors
- [x] 07 Memory Match
- [x] 08 Hangman
- [x] 09 Tower of Hanoi
- [x] 10 Whack-a-Mole
- [x] 11 Four in a Row
- [x] 12 2048
- [x] 13 Word Search
- [x] 14 Snakes and Ladders
- [x] 15 Sudoku
- [x] 16 Canyon Rider
- [x] 17 Neon Moto Rush
- [ ] 18 Apex Circuit (playable; upgrade to levels and tests pending)
- [ ] Rest of Stage 3

**18 games, 17 complete.** Games 06–17 have 10–12 levels each, with stars and saved progress. Game 18, Apex Circuit, is a playable 3D early version. Games 01–17 are tested with an automated script in real Chrome and Firefox (1038 checks per browser, run with `npm test`).

## 📄 License

[MIT](LICENSE): free to use, learn from and modify.
