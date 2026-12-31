# 03 · Pong

> **Level:** ⭐⭐ Beginner+ · **Genre:** Arcade sports · **Status:** ✅ Complete

A table-tennis duel on a midnight-blue table. Play the CPU at three levels or a friend on the same keyboard or tablet. First to 7 (or 5, or 11) wins.

![Pong gameplay](../../assets/screenshots/03-pong.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux. On a phone it's best played sideways.

## 🎮 How to play

Move your paddle up and down to return the ball. If it gets past your opponent, you score.

- **Where** the ball hits your paddle decides the angle. The middle sends it straight back, the edges send it off steeply. Aim for the corners!
- Every hit makes the ball **6% faster**, so long rallies get intense.
- After each point, the ball is served towards the player who lost it. Arrows show the direction.

| Action | Left player | Right player (2P) |
|---|---|---|
| Move | `W` / `S` (1P: also `↑` / `↓`) | `↑` / `↓` |
| Mouse | Move over the table (1P) | none |
| Touch | Drag on the left half (1P: anywhere) | Drag on the right half |

`P` / `Space` pause · `R` restart · `Enter` start / rematch · `Esc` menu · `M` sound. The game pauses itself if the window loses focus.

## 🏁 50 Levels

Press **50 Levels** on the start menu. Levels are grouped in eight tiers (Beginner to Ultimate) and unlock one at a time. Each has its own goal (score points, keep a rally going, hit targets, survive) and its own mix of walls, bumpers, portals, wind, gravity wells, speed zones, fog, mirrored keys, extra balls and opponents. Lose no lives for 3 stars, one for 2. Your fastest time is saved in your browser under `retroverse:pong`; the quick match and its settings work as before.

## ✨ Features

- 1P vs CPU (Easy / Normal / Hard) or 2 players, with matches to 5, 7 or 11 points
- The CPU reacts late, aims imperfectly and has a top speed, so it can be beaten (see below)
- Glowing ball with a motion trail, paddles that flash on impact, particle bursts, screen shake and a flash on every point
- Pulsing serve indicator, scores drawn on the table, longest-rally stat at the end
- Fixed 800×500 table scaled sharply to any screen, with mouse, keyboard and multi-touch controls

## 📁 Files

```
03-pong/
├── index.html   Table canvas, menus, buttons, help
├── style.css    "Midnight Table" theme: deep blue, coral vs mint, condensed sports type
├── game.js      Match flow, physics, collisions, CPU, drawing, input, sound
└── README.md
```

---

## 🧠 What this game teaches

### 1. Velocity and delta time (`dt`)

Snake moved one *cell* per step. In Pong things move **smoothly** at a speed in *units per second*:

```js
ball.x += ball.vx * dt;   // dt = seconds since the last frame, e.g. 0.016
ball.y += ball.vy * dt;
```

Multiplying by `dt` makes the ball cover the same distance per second on a 60 Hz laptop, a 144 Hz monitor or a slow phone. `vx` and `vy` together form the ball's **velocity**: its direction and its speed.

### 2. Bouncing off walls

When the ball touches the top or bottom, only its vertical direction flips:

```js
if (ball.y - BALL_R < 0) {
  ball.y = BALL_R;              // put it back inside the table
  ball.vy = Math.abs(ball.vy);  // force it to move downwards
}
```

Using `Math.abs` (instead of `vy = -vy`) guarantees the ball moves *away* from the wall, even if it was already past it. This avoids the classic "ball stuck in the wall" bug.

### 3. Circle vs rectangle collision

The ball is a circle and the paddle is a rectangle. To check whether they overlap:

1. Find the point of the rectangle **closest** to the circle's centre, by clamping the centre's x and y into the rectangle.
2. If that point is closer than the radius, they overlap.

```js
const closestX = clamp(ball.x, paddle.x, paddle.x + PADDLE_W);
const closestY = clamp(ball.y, paddle.y, paddle.y + PADDLE_H);
const dx = ball.x - closestX, dy = ball.y - closestY;
return dx * dx + dy * dy <= BALL_R * BALL_R;  // no square root needed!
```

This works for hits on the face, the edges and the corners of the paddle.

### 4. Tunnelling and sub-steps

At top speed the ball moves about 16 units per frame, but a paddle is only 14 wide. In one frame the ball could jump from *in front of* the paddle to *behind* it, and the collision would never be seen. This is called **tunnelling**. The fix is to split each frame's movement into small **sub-steps** of at most 4 units and check for collisions after each one.

### 5. The bounce angle

```js
hitPosition = (ball.y - paddleCentre) / (PADDLE_H / 2);  // -1 … +1
angle = hitPosition * MAX_BOUNCE_ANGLE;                   // up to ±54°
ball.vx = Math.cos(angle) * speed * direction;
ball.vy = Math.sin(angle) * speed;
```

`cos` and `sin` turn an angle and a speed into x and y velocity. This is your first bit of trigonometry for games, and it gives the player real control over the shot.

### 6. A CPU that plays like a person

A CPU paddle that copies `ball.y` exactly can never miss, and that's no fun. Ours has limits:

| Level | Top speed | Aim error | Looks every | Wakes up when the ball crosses | Predicts bounces |
|---|---|---|---|---|---|
| Easy | 320 | ±30 | 0.22 s | 45% of the table | ❌ |
| Normal | 320 | ±45 | 0.12 s | 45% | ✅ |
| Hard | 380 | ±40 | 0.06 s | 30% | ✅ |

**Prediction** works out where the ball will cross the CPU's paddle, including bounces. It "unfolds" the bounces like a mirror: the ball's height keeps growing in a straight line, and we fold it back into the table with the remainder operator `%`.

Measured return rates (automated test, 200 shots each): at serve speed Easy returns ~66%, Normal ~90% and Hard ~100%. In fast rallies they drop to ~36%, ~77% and ~93%.

### 7. One table, any screen size

All game logic uses an imaginary 800 × 500 table. The drawing code scales it to the canvas's real size with `ctx.setTransform(scale, …)`, and mouse/touch positions are converted back into table units. The game plays the same on a phone and on a 4K monitor.

### 8. Held keys and multi-touch

For smooth paddles we need to know which keys are **held**, not just pressed. A `Set` stores keys on `keydown` and removes them on `keyup`. When the window loses focus the `keyup` may never arrive, so the set is cleared on `blur`. Pointer events give every finger its own events, so two players can each drag their own half of a tablet.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (41 checks, no console errors):

- [x] Serve after the delay at the start speed; serve goes towards the player who lost the point
- [x] Circle-vs-rectangle hits: face, corner, just-missed cases
- [x] Centre hits go straight, edge hits leave at the max angle, speed +6% and capped
- [x] Bounces off top and bottom; no tunnelling at max speed with the largest frame time
- [x] Scoring on both sides, match ends at the target, match-over screen and rematch
- [x] CPU bounce prediction matches a brute-force simulation (50/50)
- [x] Hard CPU returns more than Easy
- [x] Held keys, key release, arrows in 1P, paddle stays on the table, mouse follow, 2P keys and touch halves
- [x] Pause freezes the ball; Esc / R / Enter / M shortcuts; settings saved

## 💡 Ideas to extend it

- Spin: if the paddle is moving when it hits, curve the ball
- Power-ups that shrink the opponent's paddle
- A "wall practice" mode with a high score for the longest rally

---

**Previous:** [02 · Snake](../02-snake-game/README.md) · **Next:** 04 · Brick Breaker · [Back to the collection](../../README.md)
