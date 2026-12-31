# 02 · Snake

> **Level:** ⭐ Beginner · **Genre:** Arcade / real-time · **Status:** ✅ Complete

Guide a hungry snake around a pocket LCD screen. Every bite makes it longer and faster. Hit a wall or your own tail and it's game over.

![Snake gameplay](../../assets/screenshots/02-snake-game.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones.

## 🎮 How to play

Eat the food (the square "apple") to grow and score **10 points**. After every 5th bite a **bonus star** appears for a short time: it's worth **50 points**, and it blinks faster just before it disappears. A bar at the top of the screen shows how long it has left.

| Action | Keyboard | Touch |
|---|---|---|
| Steer | `←` `↑` `→` `↓` or `W` `A` `S` `D` | Swipe on the screen, or the D-pad |
| Pause / resume | `P` or `Space` | **Pause** button |
| Start / play again | `Enter` | **Start** / **Play Again** |
| Restart | `R` | **Restart** button |
| Menu | `Esc` | **Menu** (after game over) |
| Sound on/off | `M` | **Sound** button |

**Settings (menu):**
- **Speed:** Slow, Normal or Fast. The snake also speeds up a little with every bite.
- **Walls:** *Solid* (hitting a wall ends the game) or *Wrap* (leave on one side, come back on the other).

The best score is saved separately for each combination of settings. The game pauses itself if you switch tabs.

## ✨ Features

- Smooth movement drawn *between* grid steps, at any screen refresh rate
- Input queue: quick double turns (e.g. ↑ then ← in a split second) are never lost
- Bonus star with a countdown bar, food that pulses, crumbs that fly off when you eat
- The snake blinks after it crashes and the screen shakes
- Saved high scores, auto-pause, retro sound effects, reduced-motion support
- Touch controls: swipe anywhere on the screen or use the on-screen D-pad (shown on touch devices)

## 📁 Files

```
02-snake-game/
├── index.html   The handheld: LCD screen, overlays, D-pad and buttons
├── style.css    "Pocket LCD" theme: teal plastic, four-shade green screen
├── game.js      Rules, game loop, drawing, input, sound, saving
└── README.md
```

---

## 🧠 What this game teaches

### 1. The snake is a list of positions

```js
snake = [ {x: 5, y: 10},   // head
          {x: 4, y: 10},
          {x: 3, y: 10} ]  // tail
```

To **move**, add a new head in front and remove the tail:

```js
snake.unshift(newHead);  // add to the front
snake.pop();             // remove from the end
```

To **grow**, add the new head but *don't* remove the tail. That one-line difference is the whole trick behind Snake.

### 2. A real-time game loop with a fixed time step

In Tic Tac Toe nothing happened until you clicked. In Snake the world keeps moving. `requestAnimationFrame` calls our loop about 60 times a second (or 120, or 144, depending on the monitor). We still want the snake to move at **its own speed**, e.g. once every 115 ms, on every computer.

The solution is an **accumulator**:

```js
accumulator += timeSinceLastFrame;
while (accumulator >= stepMs) {   // enough time collected for a step?
  accumulator -= stepMs;
  step();                         // move the snake one cell
}
```

The *game logic* now runs at a fixed rate, while the *drawing* runs as fast as the screen allows. Almost every real-time game is built this way.

### 3. Smooth movement: interpolation

If we only drew the snake where it *is*, it would jump from cell to cell. Instead we remember where each part was one step ago (`prevSnake`) and draw it part of the way to its new position:

```js
alpha = accumulator / stepMs;               // 0 → 1 between two steps
drawX = before.x + (now.x - before.x) * alpha;
```

When the snake wraps from one edge to the other, sliding it across the whole screen would look wrong, so we skip interpolation when a part moved more than one cell.

### 4. Collision detection on a grid

On a grid, "collision" just means **two things in the same cell**:

```js
function samePosition(a, b) { return a.x === b.x && a.y === b.y; }
```

- **Walls:** the new head is outside `0 … COLS-1` or `0 … ROWS-1`. In *Wrap* mode, the remainder operator brings it back: `(x + COLS) % COLS` turns `-1` into `19` and `20` into `0`.
- **Itself:** the new head is on a body cell. One subtle detail: if the snake isn't growing, its tail moves out of the way during this step, so moving into the *current* tail cell is allowed. We check against `snake.slice(0, -1)` (everything except the tail).
- **Food:** the new head is on the food cell.

### 5. The input queue (a classic Snake bug)

Imagine the snake moving right and you press ↑ then ← very quickly, *within one step*. If we only stored "the latest direction", the snake would turn straight from right to left, back into its own neck, and die unfairly. Instead each key press is **queued**, and each step takes one turn from the queue. A turn is refused if it reverses the *last queued* direction.

### 6. Pause

Pausing is simple with a phase: the loop only adds time to the accumulator when `phase === 'playing'`. We also listen for the `visibilitychange` event to pause automatically when the tab is hidden, so you never come back to a dead snake.

### Other concepts used

| Concept | Where |
|---|---|
| `Array.prototype.unshift / pop / slice / some / map` | `step()`, `isOnSnake()` |
| Pointer events for swipes (`pointerdown` → `pointerup` distance) | Section 7 |
| `%` remainder for wrap-around | `step()` |
| `String.padStart` for `0230`-style scores | `pad4()` |
| CSS `@media (hover: hover) and (pointer: fine)` to hide the D-pad on desktops | `style.css` |

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (40 checks, no console errors):

- [x] Moves one cell per step; length kept when not eating
- [x] Can't reverse; repeated direction ignored; two quick turns both happen
- [x] Food: +1 length, +10 points, new food never on the snake, speed increases
- [x] Bonus appears after every 5th food, gives 50 points, expires
- [x] Chasing your own tail is allowed; hitting your body ends the game
- [x] Solid walls end the game; wrap mode works on all edges
- [x] Real-time loop moves the snake; pause freezes everything; resume works
- [x] Game-over screen, new best score, saved per setting
- [x] Enter / R / Esc / M shortcuts, D-pad, swipe, auto-pause on tab switch

## 💡 Ideas to extend it

- Obstacles or maze levels
- A "ghost" mode where the snake can pass through its tail for a few seconds
- Two-player snake on one keyboard (WASD vs arrows)

---

**Previous:** [01 · Tic Tac Toe](../01-tic-tac-toe/README.md) · **Next:** 03 · Pong · [Back to the collection](../../README.md)

## 50 Levels mode

Choose **50 Levels** in the menu. The levels run in eight tiers (Beginner to Ultimate) and add walls, portals, keys and
doors, gates, ice, arrows, poison, guards, a hunter, closing walls, darkness, numbered apples and survival goals.

- A level starts when you first steer.
- Winning opens the next level. Stars come from the number of steps (survival levels count apples).
- Progress is saved under `retroverse:snake-game`. The classic best scores are stored separately, as before.
- The test file replays a winning run for every level.
