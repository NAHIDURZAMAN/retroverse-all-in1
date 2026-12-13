# 🕹️ My Game Collection

### A journey from beginner to professional game developer

This repository collects small, complete, playable browser games. They start with the simplest classics and gradually get more ambitious. Each game is a self-contained lesson: it introduces a few new ideas, puts them to work in a finished game, and explains how they work in its own README.

Every game runs **offline** by opening its `index.html`. No installs, no build tools, no frameworks.

**▶ Play online:** [nahidurzaman.github.io/retroverse-all-in1](https://nahidurzaman.github.io/retroverse-all-in1/)

| | | |
|:---:|:---:|:---:|
| [![Tic Tac Toe](assets/screenshots/01-tic-tac-toe.png)](games/01-tic-tac-toe/) **01 · Tic Tac Toe** | [![Snake](assets/screenshots/02-snake-game.png)](games/02-snake-game/) **02 · Snake** | [![Pong](assets/screenshots/03-pong.png)](games/03-pong/) **03 · Pong** |
| [![Brick Breaker](assets/screenshots/04-brick-breaker.png)](games/04-brick-breaker/) **04 · Brick Breaker** | [![Minesweeper](assets/screenshots/05-minesweeper.png)](games/05-minesweeper/) **05 · Minesweeper** | *More coming…* |

---

## 📂 Game directory

| # | Game | Level | Style | New concepts | Status |
|---|---|---|---|---|---|
| 01 | [**Tic Tac Toe**](games/01-tic-tac-toe/) | ⭐ | Neon arcade | Arrays as grids, win detection, game state, canvas drawing, minimax AI | ✅ |
| 02 | [**Snake**](games/02-snake-game/) | ⭐ | Pocket LCD | Real-time loop with a fixed time step, input queue, interpolation, pause | ✅ |
| 03 | [**Pong**](games/03-pong/) | ⭐⭐ | Midnight table | Velocity & `dt`, circle-vs-rectangle collision, sub-steps, bounce angles, predictive AI | ✅ |
| 04 | [**Brick Breaker**](games/04-brick-breaker/) | ⭐⭐ | Daylight cartoon | Side-of-rectangle bounces, text-map levels, many objects, power-ups, lives, combos | ✅ |
| 05 | [**Minesweeper**](games/05-minesweeper/) | ⭐⭐ | Deep sea | Flood fill (BFS), neighbours, Fisher–Yates shuffle, pausable timer, touch gestures | ✅ |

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

**Stage 2: Arcade classics** *(next; ideas to be confirmed one game at a time)*
- [ ] 06 Memory Match: card flipping, CSS 3D transforms, timers
- [ ] 07 Whack-a-Mole style reflex game: spawning, difficulty curves
- [ ] 08 Falling-blocks puzzle: rotation, line clearing, 2D arrays
- [ ] 09 Space shooter: sprites, enemy waves, bullet pools
- [ ] 10 Endless runner: scrolling backgrounds, procedural obstacles, jumping physics

**Stage 3: Bigger projects**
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
│   └── 05-minesweeper/     index.html · style.css · game.js · README.md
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
- [ ] Stage 2

**5 / 5** foundation games complete. Every game is tested with an automated script in real Chrome and Firefox (233 checks per browser, run with `npm test`).

## 📄 License

[MIT](LICENSE): free to use, learn from and modify.
