# 121 · Morning Crossword

> **Level:** ⭐⭐ · **Genre:** Crossword · **Style:** Newsprint and coffee in morning light · **Status:** ✅ Complete

Ten small crosswords with original grids and clues, each on its own theme, from six words up to sixteen.

![Morning Crossword gameplay](../../assets/screenshots/121-morning-crossword.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Type a letter | letter keys | on-screen keys |
| Move | arrows | tap a square |
| Across / down | `Space` | tap the square again, or the clue |
| Next / previous clue | `Tab` / `PageDown`, `PageUp` | › ‹ |
| Reveal a letter | `1` | Reveal |
| Check letters | `2` | Check |
| All clues | `3` | All clues |
| Pause | `Esc` | ❚❚ |
| Sound on / off | `0` (`M` in menus) | 🔊 |

- The level is solved as soon as every square holds the right letter.
- Revealed letters are shown in green; Check marks wrong ones in red.
- A half-filled grid is not saved: leaving the level starts it afresh.

## 🗺️ Levels

| # | Name | Words |
|---|---|---|
| 1 | First Light | 6 |
| 2 | Breakfast Table | 8 |
| 3 | Garden Path | 9 |
| 4 | Weather Report | 10 |
| 5 | By the Sea | 11 |
| 6 | In the Kitchen | 12 |
| 7 | Creature Comforts | 13 |
| 8 | Morning Music | 14 |
| 9 | Last Stars | 15 |
| 10 | The Sunday Page | 16 |

**Stars:** ★ solve the grid · ★ reveal no more than 2 letters · ★ no reveals or checks, within the par time

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
121-morning-crossword/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:morning-crossword`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### Numbering a crossword

A square starts an across word when there is no square to its left and one to its right (down words work the same way, top to bottom). Reading the grid row by row and counting those squares gives the newspaper numbering, so the levels only store the solved rows and a clue for each word.
