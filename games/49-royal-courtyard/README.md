# 49 · Royal Courtyard

> **Level:** ⭐⭐⭐ · **Genre:** Chess with AI · **Style:** Flagstones, ivy and parchment · **Status:** ✅ Complete

Chess in a walled courtyard. You play the light pieces against the **Castellan**, who starts with pieces missing and grows sharper over 10 levels. There is also a **2-player** mode on one screen.

![Royal Courtyard gameplay](../../assets/screenshots/49-royal-courtyard.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move a piece | Arrows + `Space` | Tap the piece then the square, or drag |
| Choose a promotion | `Q` `R` `B` `N` | Tap the piece |
| Hint | `H` | Hint button |
| Take back | `U` | Undo button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

All the rules are there: castling, en passant, promotion, check, checkmate, and draws by stalemate, threefold repetition, the fifty-move rule or too few pieces to give mate (draws are applied automatically).

## 🗺️ Levels

| # | Name | The Castellan |
|---|---|---|
| 1 | The Open Gate | No queen |
| 2 | Herb Garden | No rooks |
| 3 | Fountain Square | One rook short |
| 4 | The Stable Yard | One knight short |
| 5 | Even Ground | Full set, often careless |
| 6 | Long Gallery | Watches your replies |
| 7 | Bell Tower | Slips less |
| 8 | The Armoury | Looks three moves ahead |
| 9 | Great Hall | No careless slips |
| 10 | The Throne | Four moves ahead when time allows |

**Stars:** ★ checkmate · ★★ without hints or take-backs · ★★★ also within the level's move limit.

Progress is saved in `localStorage` under `retroverse:royal-courtyard`.

## 🧪 Tests

The move generator is checked with published *perft* counts for six positions. A recorded winning game for every level is replayed against the Castellan. If you change the computer player or a level, those recorded games need to be made again.

## 📁 Files

```
49-royal-courtyard/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    colours, shapes and layout
├── game.js      levels, rules, computer player, drawing, then screens, saving and the main loop
└── README.md
```
