# 113 · Mosaic Clues

> **Level:** ⭐⭐⭐ · **Genre:** Number-clue picture puzzle (nonogram) · **Style:** Glazed tiles in a terracotta workshop · **Status:** ✅ Complete

Use the numbers beside the rows and above the columns to lay tiles and reveal ten original pictures. **Kiln surprise** makes a random mirrored 8 × 8 pattern.

![Mosaic Clues gameplay](../../assets/screenshots/113-mosaic-clues.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

Each number is a run of tiles in that line, in order, with at least one bare cell between runs. A clue fades when its line shows those runs. Wrong tiles are not pointed out unless you ask with **Check**. Check and Hint each count as one help.

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move the cursor | `←` `↑` `→` `↓` or `WASD` | — |
| Lay or lift a tile | `Space` / `Enter` | Tap, click or drag |
| Mark a bare cell ✕ | `X` | Right-click, or switch Mode |
| Switch Mode (tile / ✕) | `F` | Mode button |
| Undo | `Z` | Undo button |
| Check for mistakes | `C` | Check button |
| Hint | `H` | Hint button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

## 🗺️ Levels

| # | Picture | Size | 2 ★ time | 3 ★ time |
|---|---|---|---|---|
| 1 | Sweet Heart | 5 × 5 | 2:30 | 1:00 |
| 2 | Paper Boat | 5 × 5 | 2:30 | 1:00 |
| 3 | Toadstool | 7 × 7 | 5:00 | 2:00 |
| 4 | Morning Cup | 8 × 8 | 7:00 | 3:00 |
| 5 | River Fish | 10 × 10 | 12:00 | 5:00 |
| 6 | Cottage | 10 × 10 | 12:00 | 5:00 |
| 7 | Night Owl | 12 × 12 | 18:00 | 8:00 |
| 8 | Garden Snail | 12 × 12 | 18:00 | 8:00 |
| 9 | Sky Balloon | 15 × 15 | 25:00 | 12:00 |
| 10 | Marmalade Cat | 15 × 15 | 26:40 | 13:00 |

**Stars:** ★ finish · ★ within the 2★ time with at most 2 helps · ★ within the 3★ time with no help.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
113-mosaic-clues/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:mosaic-clues`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. One line at a time

`solveLine()` tries every way to place a line's runs (with memoisation) and keeps only the cells on which all of them agree.

### 2. Puzzles with one answer

Repeating that over rows and columns until nothing changes solves each picture completely. If line logic alone finishes it, the answer is unique and no guessing is needed. The tests check all ten.

### 3. Drag without accidents

A stroke remembers what its first cell looked like and only changes matching cells, so one undo takes back the whole stroke.

---

## ✅ Testing

Automated checks in headless Chrome cover screens, saving, controls and winning every level. Firefox was not installed, so it has not been tested there. Run them with `npm test -- 113-mosaic-clues`.

---

[Back to the collection](../../README.md)
