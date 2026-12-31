# 01 · Tic Tac Toe

> **Level:** ⭐ Beginner · **Genre:** Turn-based puzzle · **Status:** ✅ Complete

A neon arcade take on the classic paper game. Play a friend on the same device, or play the computer at three difficulty levels. On **Hard** the computer cannot be beaten.

![Tic Tac Toe gameplay](../../assets/screenshots/01-tic-tac-toe.png)

---

## ▶️ How to run

No installation, no internet, no server.

1. Open the `games/01-tic-tac-toe/` folder.
2. Double-click **`index.html`**. It opens in your default browser.

Works in Chrome, Firefox and Microsoft Edge on Windows 10/11 and Linux.

## 🎮 How to play

Players take turns placing their mark (**X** or **O**) on a 3×3 grid. The first to get **three in a row** (across, down or diagonally) wins. If all nine squares fill up with no winner, the round is a draw.

The starting player switches every round, so neither side always gets the first move.

| Action | Mouse / Touch | Keyboard |
|---|---|---|
| Place a mark | Click / tap a square | `Enter` or `Space` at the cursor |
| Move the cursor | none | `←` `↑` `→` `↓` or `W` `A` `S` `D` |
| Place directly | none | `1`–`9` (1 = top-left, 9 = bottom-right) |
| Restart the round | **Restart** button | `R` |
| Open the menu | **Menu** button | `Esc` |
| Sound on/off | **Sound** button | `M` |

## ✨ Features

- **Two modes:** 2 Players (same device) or vs CPU
- **Three AI levels:** Easy (random), Medium (wins and blocks), Hard (unbeatable minimax)
- **Scoreboard** for wins and draws, saved between visits (separately for each mode and difficulty)
- **Animations:** the grid draws itself in, marks are drawn stroke by stroke, a golden line sweeps through the winning row, plus pixel confetti, pulsing winners and a board shake on a draw
- **Retro sound effects** generated in code (no audio files)
- **Responsive:** a sharp canvas on any screen size and on high-DPI displays
- **Accessible:** full keyboard play, visible focus, screen-reader status updates, and it follows the "reduce motion" system setting

## 📁 Files

```
01-tic-tac-toe/
├── index.html   Page structure: title, scoreboard, canvas, menus, buttons
├── style.css    The "Neon Arcade" look: colours, buttons, layout, CSS animations
├── game.js      All game logic, AI, drawing, sound and input
└── README.md    You are here
```

`game.js` is split into nine numbered sections (constants, state, rules, AI, sound, drawing, input, UI, start-up), so you can read it from top to bottom.

---

## 🧠 What this game teaches

### 1. Game logic: the board is just an array

The 3×3 grid is stored as a list of 9 values:

```
 0 | 1 | 2
---+---+---        board = ['X', null, 'O',
 3 | 4 | 5                  null, 'X', null,
---+---+---                 null, null, null]
 6 | 7 | 8
```

Each square is `'X'`, `'O'` or `null` (empty). A square's **row** is `Math.floor(index / 3)` and its **column** is `index % 3`. This trick (storing a 2D grid in a 1D array) comes back in Snake, Minesweeper and many other games.

### 2. Win detection: check the 8 lines

There are only 8 ways to win, so we list them all:

```js
const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
  [0, 4, 8], [2, 4, 6]             // diagonals
];
```

After every move, `checkResult()` checks whether any line has three equal, non-empty squares. If none does and the board is full, it's a draw. The win check always runs **before** the draw check, so a move that fills the last square and makes a line counts as a win.

### 3. Game state and the game flow

Everything that can change lives in one `state` object. The game moves between three **phases**:

```
  menu ──Start──▶ playing ──three in a row / board full──▶ over
   ▲                 │                                       │
   └──────Esc────────┴───────────── Play Again / R ──────────┘ (back to playing)
```

Every input handler first checks the phase. For example, clicks are ignored while `phase` is `'over'`. That one check stops a whole group of bugs, such as placing marks after the game has ended.

### 4. "Collision detection": which square was clicked?

Tic Tac Toe has no moving objects, but it still needs **hit testing**: turning a mouse position into a square. The canvas is divided into a 3×3 grid of equal cells:

```js
const col = Math.floor(x / cellSize);   // 0, 1 or 2
const row = Math.floor(y / cellSize);   // 0, 1 or 2
const index = row * 3 + col;            // 0 … 8
```

`x` and `y` come from `event.clientX - canvas.getBoundingClientRect().left` (and the same for top), so it works however big the board is on screen. In Pong and Brick Breaker you'll use the same idea, checking whether one rectangle overlaps another.

### 5. The game loop and animation

`requestAnimationFrame(gameLoop)` asks the browser to call `gameLoop` before every screen refresh (usually 60 times per second). Each frame **clears and redraws the whole board** from the state.

Animations are calculated from time instead of being stored as frames:

```js
progress = (now - startTime) / duration;   // 0 → 1
```

An X whose progress is 0.5 has its first stroke drawn. At 1.0 both strokes are drawn. An **easing function** (`easeOutCubic`) makes the motion start fast and settle gently. The confetti uses simple physics: each frame, gravity is added to the vertical speed (`vy += gravity * dt`), then speed is added to the position.

### 6. The computer opponent

| Level | Strategy |
|---|---|
| Easy | Picks a random empty square |
| Medium | Wins if it can, otherwise blocks you if you're about to win, otherwise random |
| Hard | **Minimax**: tries every possible future game and picks the best move |

**Minimax** is a *recursive* function (a function that calls itself). For each empty square the CPU asks: "If I play here, then the human plays their best reply, then I play my best reply… how does the game end?" A CPU win scores `+10`, a loss `-10`, a draw `0`. The depth is subtracted from the score, so a quick win beats a slow win. The CPU maximises the score and assumes the human minimises it. Tic Tac Toe has fewer than 550,000 possible games, so the browser can check them all in a fraction of a second.

### 7. Other JavaScript concepts used

| Concept | Where |
|---|---|
| `addEventListener` (click, pointer, keydown) | Section 7 (Input) |
| Canvas 2D API: `lineTo`, `arc`, `stroke`, `shadowBlur` | Section 6 (Drawing) |
| `devicePixelRatio` and `ResizeObserver` for a sharp, responsive canvas | `resizeCanvas()` |
| `setTimeout` / `clearTimeout` for the CPU "thinking" delay | `maybeScheduleCpuMove()`, `clearTimers()` |
| `localStorage` + `JSON` to save scores | `saveSettings()`, `loadSettings()` |
| Web Audio API oscillators for retro sounds | Section 5 (Sound) |
| `try…catch` so blocked storage or audio never breaks the game | Sections 5 and 8 |
| Array methods: `fill`, `slice`, `includes`, `filter`, `forEach` | Throughout |

> **Why no pause button?** Tic Tac Toe is turn-based, so nothing happens while you think and there's nothing to pause. Pause becomes essential in the next game, where things move in real time.

---

## ✅ Testing checklist

These were checked in Chrome and Firefox on Linux with an automated script that clicks and presses keys in the real page (44 checks, all passing, no console errors):

- [x] All 8 winning lines detected for X and O; full board without a line is a draw
- [x] A move that fills the board *and* completes a line counts as a win
- [x] Occupied squares can't be played; no moves after the round ends
- [x] Mouse, number keys, arrows/WASD + Enter/Space all place marks
- [x] Restart, Play Again, Menu (Esc) and sound toggle (M) work
- [x] Starting player alternates every round
- [x] Scores update, persist in `localStorage` and are kept per mode
- [x] Medium AI wins when it can and blocks threats
- [x] Hard AI never loses (every possible human line of play tested)
- [x] Input is blocked while the CPU "thinks"; opening the menu cancels its move
- [x] Layout fits from 360 px phones to large desktop screens

The game uses only standard web features (Canvas 2D, Pointer Events, Web Audio, `localStorage`). Each of these is supported in current Chrome, Edge and Firefox on Windows and Linux. Edge uses the same engine as Chrome.

## 💡 Ideas to extend it (practice!)

- Let the player choose to be O in vs CPU mode
- Add an "undo last move" button (hint: keep a list of moves)
- Make the board size configurable (4×4, four in a row)
- Show a match timer or a "best win streak" stat

---

**Next:** [02 · Snake](../02-snake-game/README.md) · [Back to the collection](../../README.md)

## 50 Levels mode

Choose **50 Levels** in the menu. The levels run in eight tiers (Beginner to Ultimate) with boards up to 6×6 and new
goals and twists: move limits, holding a draw, forcing the CPU to make the line, gold squares, blocked squares,
falling or vanishing marks, wrap-around lines, double turns and line-counting.

- The level CPU has no randomness, so the same moves always get the same answers.
- Winning opens the next level. Stars come from the number of moves (or tries, for draw, survive and count levels).
- Progress is saved under `retroverse:tic-tac-toe`. The scores of the other modes are stored separately, as before.
- The test file replays a winning line for every level.
