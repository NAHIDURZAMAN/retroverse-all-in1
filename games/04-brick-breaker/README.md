# 04 · Brick Breaker

> **Level:** ⭐⭐ Intermediate · **Genre:** Arcade action · **Status:** ✅ Complete

Bounce the ball off your striped paddle and smash every brick across **5 levels** under a bright cartoon sky. Catch power-ups, chain combos, don't drop the ball.

![Brick Breaker gameplay](../../assets/screenshots/04-brick-breaker.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and in portrait on phones.

## 🎮 How to play

The ball starts on your paddle. Launch it, then keep it in play. Where it lands on the paddle sets its angle: the middle sends it straight up, the edges send it off at up to 60°.

| Brick | Hits | Points |
|---|---|---|
| Coloured | 1 | 10 |
| Grey **tough** | 2 | 25 |
| Metal **steel** (with bolts) | 3 | 50 |

Damaged bricks show cracks. Breaking several bricks before the ball comes back to the paddle builds a **combo**: the 2nd brick scores ×2, the 3rd ×3, up to ×5. Clearing a level gives a bonus of 100 × the level number. You have **3 lives** (max 5).

**Power-ups** fall from 18% of broken bricks. Catch them with the paddle (+50 points each):

| Capsule | Effect |
|---|---|
| **W** (blue) | Wide paddle for 15 seconds (it blinks before running out) |
| **M** (purple) | Multi-ball: two extra balls. You only lose a life when the *last* ball falls |
| **S** (green) | Slows all balls down |
| **♥** (red) | Extra life |

| Action | Controls |
|---|---|
| Move paddle | Mouse, drag with a finger, `←` `→` or `A` `D` |
| Launch ball | `Space`, `Enter`, click or tap |
| Pause / resume | `P` (resume also with `Space`) or the **Pause** button |
| Restart · Menu · Sound | `R` · `Esc` · `M` |

## 🏁 50 Levels

Press **50 Levels** on the start menu (the classic 5-level run is still **Start Game**). Levels 1-5 are the classic maps; the other 45 add walls, bombs, key-and-gate locks, healing and invisible bricks, sliding rows, a falling wall, wind, gravity, portals, bumpers, fireball and new goals. Lose no balls for 3 stars, one for 2. Your best score per level is saved in your browser under `retroverse:brick-breaker`.

## ✨ Features

- 5 hand-made levels (Warm-up, Pyramid, Checkers, Fortress, Big Heart), each a little faster
- 3 brick types, 4 power-ups, combo multiplier, multi-ball
- Cartoon effects: brick fragments with gravity, floating score text, paddle squash, flashing hits, screen shake, drifting clouds
- Best score saved; auto-pause when the window loses focus

## 📁 Files

```
04-brick-breaker/
├── index.html   Playfield canvas, menus, buttons, help
├── style.css    "Daylight Cartoon" theme: sky blue, candy colours, thick ink outlines
├── game.js      Levels, physics, collisions, power-ups, drawing, input, sound
└── README.md
```

---

## 🧠 What this game teaches

### 1. Levels as text maps

Each level is drawn with text, one character per brick:

```js
{ name: 'Fortress', rows: [
  'SSSSSSSSSS',     // S = steel (3 hits)
  'S11111111S',     // 1-6 = coloured brick
  'S2TTTTTT2S',     // T = tough (2 hits)
  ...
] }
```

`buildBricks()` reads the map and creates one object per brick, working out each brick's position from its row and column. Designing a new level only takes typing, and the same idea powers the tile maps of big games.

### 2. Many objects: arrays of objects

Pong had one ball and two paddles. Here, at any moment there are dozens of **bricks**, up to 6 **balls**, falling **power-ups**, **particles** and **floating texts**. Each is an array of objects. Every frame we update and draw everything in each array, and remove finished items with `filter`:

```js
state.balls = state.balls.filter(function (ball) { return !ball.lost; });
```

### 3. Which side of the brick was hit?

When the ball overlaps a brick (the same circle-vs-rectangle test as in Pong), we need to know whether to flip its **horizontal** or **vertical** speed. The trick is to look at where the ball's centre was *just before* the collision:

```
          above → flip vy
        ┌───────────┐
beside →│   BRICK   │← beside → flip vx
        └───────────┘
          below → flip vy
```

- Centre was **level with** the brick (between its top and bottom) → it came from the side → flip `vx`.
- Centre was **above or below** the brick → flip `vy`.
- Centre was **diagonal** (a corner hit) → choose the axis with the bigger gap.

We also move the ball back to its previous position so it can't get stuck inside the brick. The sub-steps from Pong (now at most 3 units) keep fast balls from tunnelling through bricks.

### 4. Rectangle vs rectangle (AABB)

Power-up capsules and the paddle are both rectangles. Two **axis-aligned bounding boxes** overlap when they overlap on *both* axes:

```js
a.x < b.x + b.w && a.x + a.w > b.x &&   // overlap horizontally
a.y < b.y + b.h && a.y + a.h > b.y      // overlap vertically
```

This is the most common collision test in 2D games.

### 5. Angles with sin and cos

The ball's direction is stored as an angle from "straight up". `setBallDirection()` turns it into velocity:

```js
ball.vx = Math.sin(angle) * speed;
ball.vy = -Math.cos(angle) * speed;   // negative = upwards on a canvas
```

The paddle limits the angle to ±60°, so the ball always keeps at least half its speed going up or down and can never get stuck sliding sideways forever. For multi-ball, `Math.atan2(vx, -vy)` turns the velocity *back* into an angle, and the two new balls go off at ±0.45 radians from it.

### 6. Weighted random choice

Power-ups aren't equally likely. Each has a **weight** (W 35, M 30, S 25, ♥ 10). Roll a number between 0 and the total (100), then walk through the list subtracting weights until the roll fits. Loot drops in many games work this way.

### 7. Timers and game flow

The wide paddle has a **countdown** (`wideTimer -= dt`). The game moves through phases: `menu → ready → playing → levelclear → ready → … → won`, with `paused` and `over` along the way. Every input and update checks the phase first, as in all the earlier games.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (56 checks, no console errors):

- [x] All 5 level maps parse correctly (brick counts, types, 10 columns, inside the field)
- [x] Ball rides the paddle, launches up at the level's speed; paddle angles 0° to 60°
- [x] Side / top / bottom / corner brick hits reflect the right way
- [x] Steel needs 3 hits, combos multiply points, paddle resets the combo
- [x] Fastest ball can't tunnel through a brick; wall and ceiling bounces
- [x] Losing the last ball costs a life; losing one of several balls doesn't
- [x] Every power-up works; caught or missed capsules disappear; drop weights roughly right
- [x] Level clear bonus, next level loads faster, final level = victory, best score saved
- [x] Keyboard, mouse, click-to-launch, pause/resume, R / Esc / M / Enter
- [x] **Autoplay stress test:** a bot plays every level for 40 seconds; the balls never leave the field and bricks break on every level

## 💡 Ideas to extend it

- A level editor: click the grid to place bricks and copy out the text map
- Unbreakable gold bricks, or bricks that move
- A laser power-up that lets the paddle shoot

---

**Previous:** [03 · Pong](../03-pong/README.md) · **Next:** 05 · Minesweeper · [Back to the collection](../../README.md)
