# 107 · Desert Pyramids

> **Level:** ⭐⭐ · **Genre:** Card patience · **Style:** Sandstone tablets under a desert evening · **Status:** ✅ Complete

Pyramid solitaire: lift pairs of tablets that add up to 13 until the whole pyramid is gone. Four desert signs (sun, water, star, palm) take the place of suits.

![Desert Pyramids gameplay](../../assets/screenshots/107-desert-pyramids.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a tablet | `←` `→` `↑` `↓` | — |
| Pick it / pair it | `Space` / `Enter` | Tap a tablet, then its partner |
| Turn the draw pile | `D` | Tap the pile |
| Undo | `U` or `Z` | **Undo** button |
| Hint | `H` | **Hint** button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Ace = 1, jack = 11, queen = 12, king = 13. A king is lifted alone.
- Only **open** (bright) tablets can be lifted: ones with nothing lying on them.
- The top tablet of the waste pile can partner any open tablet in the pyramid.
- You win when the pyramid is clear. Tablets may be left in the draw pile.

## 🗺️ Levels

Every level is a fixed deal that has been solved in advance, so it can always be won.

| # | Name | Shape | Signs | Trips through the pile |
|---|---|---|---|---|
| 1 | First Dune | 4 rows | 2 | no limit |
| 2 | Camel Ridge | 5 rows | 2 | no limit |
| 3 | Twin Dunes | two pyramids | 3 | no limit |
| 4 | The Step Tomb | 6 rows | 3 | 3 |
| 5 | The Great Pyramid | 7 rows | 4 | no limit |
| 6 | Three Sisters | three peaks | 4 | 3 |
| 7 | The Hourglass | narrow waist | 4 | 3 |
| 8 | The Mesa | flat plateau | 4 | 3 |
| 9 | Sandstorm | 7 rows | 4 | 3 |
| 10 | Last Sunset | 7 rows | 4 | 2 |

**Stars:** ★ clear the pyramid · ★ finish within the move limit · ★ finish within the tighter limit without a hint. Drawing and undoing count as moves. Stars and best scores are saved on your device.

## 📁 Files

```
107-desert-pyramids/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    sandstone and evening-sky colours, then the layout
├── game.js      levels, rules and solver, controls, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:desert-pyramids`.

---

## 🧠 What this game teaches

- **Shapes as data.** Each pyramid is a list of rows of positions; which tablet covers which is worked out from them.
- **A solver.** A depth-first search that remembers visited positions proves each deal winnable and helps the hint when you leave the stored line.
