# 30 · Kaleido Break

> **Level:** ⭐⭐ · **Genre:** Brick breaker · **Style:** Stained glass and mirrors · **Status:** ✅ Complete

Ten windows of coloured glass, each one mirrored like the inside of a kaleidoscope. Keep a ball of light in the air, crack thick panes, set off fire glass, find a way around the lead, and catch falling gifts for three balls, light beams or a sticky bar.

![Kaleido Break gameplay](../../assets/screenshots/30-kaleido-break.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move the bar | `←` / `→` or `A` / `D` | Move the mouse or a finger |
| Launch the ball | `Space` | Click, or let go of the screen |
| Fire light beams | `Space` (hold) | Hold |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Where the ball hits the bar decides where it flies: the middle sends it up, the ends send it sideways.
- Every pane you break without touching the bar is worth more, up to 8 times the points.
- **Frosted glass** needs two hits, **lead** never breaks, and **fire glass** explodes and takes its neighbours with it.
- Gifts: wide bar, three balls, light beams, slow motion, sticky bar and an extra ball.
- You start with 3 balls. Losing one of several balls in play is free; only the last one counts.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Petal | Catch the ball with the bar. Where it hits decides where it flies. |
| 2 | Rose Window | Falling gifts change the game. Catch the bright ones! |
| 3 | Fireflies | Fire glass explodes and takes its neighbours with it. |
| 4 | Thick Ice | Frosted glass needs two hits. |
| 5 | Lead Lines | Lead never breaks. Find the way around. |
| 6 | Shutters | Two rows slide from side to side. |
| 7 | Butterfly | A big one, with thick wings. |
| 8 | The Lantern | Break in from below, then let the ball dance on top. |
| 9 | Moving Mosaic | Every second row is sliding. |
| 10 | Grand Kaleidoscope | All the glass in the world. Shine on! |

**Stars:** ★ break all the glass · ★ never lose the last ball · ★ finish within the time shown for the level.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
30-kaleido-break/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:kaleido-break`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Half a level is enough

Only the left half of every window is written down. One line makes the other half, so every level is symmetrical by itself:

```js
const mirror = (half) => half + [...half].reverse().join('');
```

### 2. Circle against rectangle

`clamp()` finds the point of a pane that is nearest to the ball. If that point is closer than the radius, they touch, and the longer of the two distances tells which side was hit.

### 3. Never a boring ball

A ball that flies almost flat takes forever to come back, so `aimBall()` always keeps some up-and-down speed. If nothing breaks for nine seconds, the ball gets a small push out of its loop.

### 4. Chain reactions

Fire glass calls `breakBrick()` for its neighbours. If one of them is fire glass too, the same function calls itself again: **recursion** makes the chain.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

58 automated checks run in real Chrome and Firefox (`npm test -- 30-kaleido-break`): the rules above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- A level editor that mirrors while you draw
- Windows with three or more mirrors
- A moving lamp that must not be hit

---

**Previous:** [29 · Fjord Falcon](../29-fjord-falcon/README.md) · **Next:** [31 · Pip’s Crossing](../31-pips-crossing/README.md) · [Back to the collection](../../README.md)
