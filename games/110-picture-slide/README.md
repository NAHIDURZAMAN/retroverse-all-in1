# 110 · Picture Slide

> **Level:** ⭐⭐ · **Genre:** Sliding tile puzzle · **Style:** Gallery wall with paper-cut paintings · **Status:** ✅ Complete

Ten little paintings, all drawn in code, have been cut into tiles and mixed up. Slide them back into place. A **Surprise puzzle** mode mixes a random picture each time.

![Picture Slide gameplay](../../assets/screenshots/110-picture-slide.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Slide a tile into the gap | `←` `↑` `→` `↓` or `WASD` | Tap a tile, or swipe |
| Peek at the finished picture | `H` | Peek button |
| Show tile numbers | `N` | Numbers button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

Tapping a tile further along the gap’s row or column slides the whole line; each tile moved counts as one move.

## 🗺️ Levels

| # | Picture | Board | 2 ★ moves | 3 ★ moves |
|---|---|---|---|---|
| 1 | Lighthouse | 3 × 3 | 50 | 26 |
| 2 | Balloon Day | 3 × 3 | 90 | 50 |
| 3 | Fox in the Pines | 4 × 3 | 140 | 80 |
| 4 | Quiet Reef | 4 × 3 | 190 | 110 |
| 5 | Teatime | 4 × 4 | 260 | 160 |
| 6 | Desert Evening | 4 × 4 | 340 | 210 |
| 7 | Night Town | 5 × 4 | 430 | 270 |
| 8 | Little Sailboat | 5 × 4 | 520 | 330 |
| 9 | Far Planets | 5 × 5 | 800 | 500 |
| 10 | Orchard Hill | 5 × 5 | 950 | 620 |

**Stars:** ★ finish · ★ within the move limit · ★ within the tighter limit without peeking.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
110-picture-slide/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:picture-slide`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Scrambling that is always solvable

Placing tiles at random makes an impossible puzzle half of the time. Instead the game starts solved and makes random slides, so sliding them back always solves it.

### 2. One array for the board

`tiles[cell]` holds the home cell of the tile lying there. The puzzle is solved when every `tiles[i] === i`.

### 3. Pictures drawn once

Each scene is painted on a hidden canvas, and every tile is just a `drawImage` of one piece of it.

---

## ✅ Testing

Automated checks in headless Chrome cover screens, saving, controls, and that all 10 levels can be solved within the 3-star limit (by undoing the scramble). They also check that no two tiles of a board look alike. Firefox was not installed, so it has not been tested there. Run them with `npm test -- 110-picture-slide`.

## 💡 Ideas to extend it

- Use your own photo as a puzzle
- A daily puzzle

---

[Back to the collection](../../README.md)
