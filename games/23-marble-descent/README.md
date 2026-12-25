# 23 · Marble Descent

> **Level:** ⭐⭐ · **Genre:** Falling-ball platforms · **Style:** Ice shaft and warm glass · **Status:** ✅ Complete

The ledges never stop rising towards the icicles, and your glass marble is standing on one of them. Roll off, pick your landing and keep falling. Cracked ice breaks, thorns hurt, belts pull and springs throw you back up. Ten shafts, plus the **Bottomless shaft** for a high score.

![Marble Descent gameplay](../../assets/screenshots/23-marble-descent.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Roll | `←` `→` or `A` `D` | ◀ ▶, or hold the left / right half |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Every new floor scores 10 points and every gem 25.
- Icicles at the top, thorns, and falling out of the picture cost a life. You have three.
- There is always one safe ledge in every row.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Frosty Steps | Roll off a ledge, land on the next. Stay below the icicles at the top! |
| 2 | Thin Ice | Cracked ledges break soon after you land on them. |
| 3 | Thorn Shelf | Ledges covered in ice thorns hurt. There is always a safe one in the same row. |
| 4 | Moving Belts | The arrows show which way a belt will carry you. |
| 5 | Spring Cave | Orange springs throw you back up, towards the icicles. |
| 6 | Quick Thaw | The ledges rise faster now. |
| 7 | Belt and Thorn | Belts that like to carry you onto thorns. |
| 8 | Shattered Hall | Hardly any solid ground at all. |
| 9 | The Machine | Belts, springs and thorns, all in motion. |
| 10 | Heart of the Glacier | Sixty floors of everything, straight down. |

**Stars:** ★ reach solid ground · ★ no life lost · ★ 60% of the gems.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
23-marble-descent/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:marble-descent`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Landing between two frames

A fast marble can be above a ledge in one step and below it in the next. So the game asks whether they **crossed**, and also counts how far the ledge itself moved:

```js
const crossed = before <= l.y + rise * dt + 1 && S.y + R >= l.y;
```

### 2. Standing on something that moves

While `S.on` points at a ledge, the marble takes its height from the ledge. No jitter, no sinking.

### 3. Making a fair shaft

Each safe ledge is 55 to 170 px to the side of the last one: never straight below (you could not get off) and never too far. Thorn ledges are always an *extra* ledge in the row.

### 4. Weighted random choices

`mix: { stone: 0.6, crumble: 0.4 }` means 60% stone and 40% cracked ice. `pickWeighted()` works with any such list.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

50 automated checks run in real Chrome and Firefox (`npm test -- 23-marble-descent`): every rule above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times, and the endless mode, to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- Marbles made of steel or wood with their own weight
- Moving ledges
- A race against your own best run (a ghost)

---

**Previous:** [22 · Maze Serpent](../22-maze-serpent/README.md) · **Next:** [24 · Cloud Hopper](../24-cloud-hopper/README.md) · [Back to the collection](../../README.md)
