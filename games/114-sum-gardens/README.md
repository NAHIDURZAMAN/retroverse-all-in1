# 114 · Sum Gardens

> **Level:** ⭐⭐⭐ · **Genre:** Number crossword (the pencil puzzle often called kakuro) · **Style:** A walled garden with hedges, sum stones and flowers · **Status:** ✅ Complete

Plant a number in every flower bed of ten original gardens. The stones tell you what each row and column must add up to.

![Sum Gardens gameplay](../../assets/screenshots/114-sum-gardens.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

Write a number from **1 to 9** in every bed. A *run* is an unbroken line of beds across or down. Its numbers add up to the sum on the stone at its start (top-right corner for across, bottom-left for down), and no number appears twice in one run. Every garden has exactly one answer.

Repeated numbers turn red, and a stone turns red or green when its run is wrong or right.

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a bed | `←` `↑` `→` `↓` or `WASD` | Click / tap the bed |
| Plant a number | `1`–`9` | Number buttons |
| Clear a bed | `Backspace`, `Delete` or `0` | ⌫ Erase |
| Pencil notes | `N` | ✎ Notes |
| Undo | `U` or `Z` | ↶ Undo |
| Hint | `H` | ✿ Hint |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

## 🗺️ Levels

| # | Garden | Size | Beds | 3rd star time |
|---|---|---|---|---|
| 1 | Herb Box | 3 × 3 | 9 | 1:30 |
| 2 | Window Ledge | 4 × 4 | 14 | 2:30 |
| 3 | Cottage Path | 5 × 5 | 15 | 4:00 |
| 4 | Rose Corner | 5 × 5 | 21 | 5:00 |
| 5 | Lily Court | 6 × 6 | 28 | 6:30 |
| 6 | Orchard Walk | 7 × 7 | 35 | 8:00 |
| 7 | Fern Hollow | 7 × 7 | 35 | 9:00 |
| 8 | Moon Terrace | 8 × 8 | 46 | 12:00 |
| 9 | Glasshouse | 9 × 9 | 53 | 15:00 |
| 10 | The Grand Garden | 9 × 9 | 57 | 18:00 |

**Stars:** ★ fill the garden correctly · ★ use no hints · ★ finish within the level time.

Clearing a level unlocks the next one. Stars and best scores are saved on your device. A puzzle left half-finished is not saved.

## 📁 Files

```
114-sum-gardens/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:sum-gardens`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Runs as lists of cells

The grid is one array. Each run remembers its cells and its sum, so checking a run is a short loop.

### 2. Proving there is one answer

The gardens were made by filling a random layout with digits, then changing digits until a solver (which narrows down the number sets each run can still take) found only one answer.

### 3. Undo with snapshots

A copy of the numbers and notes is kept before every change.

---

## ✅ Testing

Automated tests count the answers of all 10 gardens with a separate solver (exactly one each), win every level through the keyboard code for 3 stars, and check keyboard, click, touch and on-screen buttons. Checked in headless Chrome; Firefox was not installed, so it has not been tested there. Run with `npm test -- 114-sum-gardens`.

## 💡 Ideas to extend it

- Show which number sets fit a sum
- A daily garden

---

[Back to the collection](../../README.md)
