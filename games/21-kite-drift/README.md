# 21 · Kite Drift

> **Level:** ⭐⭐ · **Genre:** One-button flying · **Style:** Cut paper in morning colours · **Status:** ✅ Complete

One button, one paper kite. Tap to catch the wind and slip through gates of bamboo and festival banners. Later the gates sway, warm air pushes you up and cold air pulls you down. Ten levels, plus **Endless wind** for a high score.

![Kite Drift gameplay](../../assets/screenshots/21-kite-drift.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Lift the kite | `Space` or `↑` | Tap anywhere |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The kite waits for your first tap.
- A crash tears the kite. You have three patches, and the kite blinks (safe) for a moment after each tear.
- Gates give 10 points, ribbons 15, and every patch left at the end 50.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Breeze | Tap to lift the kite. Fly through the openings and pick up ribbons. |
| 2 | Bamboo Grove | More bamboo, a little closer together. |
| 3 | Swinging Banners | These gates sway up and down. Watch the rhythm. |
| 4 | Rooftop Run | A faster wind blows over the rooftops. |
| 5 | Rising Air | Pale columns of warm air push the kite up. Tap less inside them! |
| 6 | Market Street | Narrow openings between the stalls. |
| 7 | Downdraft | Cold air pushes the kite down. Tap faster inside the blue columns. |
| 8 | Festival Parade | Everything moves, and it moves quickly. |
| 9 | Monsoon Edge | Swaying gates and warm air together. |
| 10 | Kite Master | Thirty gates: fast, narrow and restless. |

**Stars:** ★ pass the last gate · ★ no tears · ★ 80% of the ribbons.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
21-kite-drift/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:kite-drift`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Gravity

Two lines make something fall in a natural way. Speed changes position, and gravity changes speed:

```js
S.vy += GRAVITY * dt;
S.y += S.vy * dt;
```

A tap just sets `S.vy` to a fixed upward speed.

### 2. Circle against rectangle

Find the point of the rectangle closest to the circle. If it is inside the circle, they touch:

```js
const dx = cx - clamp(cx, x, x + w);
const dy = cy - clamp(cy, y, y + h);
return dx * dx + dy * dy < r * r;
```

### 3. Random but fair

Every new gate is at most 190 px higher or lower than the last one, so there is always time to get there.

### 4. Parallax

Clouds and hills scroll at different fractions of the kite’s speed. Slow layers look far away.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

47 automated checks run in real Chrome and Firefox (`npm test -- 21-kite-drift`): every rule above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times, and the endless mode, to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- More kites with different weights
- Birds that cross the sky
- Day turning into night in endless mode

---

**Previous:** [20 · Lantern Keys](../20-lantern-keys/README.md) · **Next:** [22 · Maze Serpent](../22-maze-serpent/README.md) · [Back to the collection](../../README.md)
