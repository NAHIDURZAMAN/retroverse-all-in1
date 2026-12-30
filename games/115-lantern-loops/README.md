# 115 · Lantern Loops

> **Level:** ⭐⭐⭐ · **Genre:** Loop-drawing logic puzzle (the pencil puzzle often called slitherlink) · **Style:** An indigo festival night with strings of glowing lanterns · **Status:** ✅ Complete

It is festival night. Hang lanterns between the posts so that ten town squares each light up with one single loop.

![Lantern Loops gameplay](../../assets/screenshots/115-lantern-loops.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

Light edges between neighbouring posts so that they form **one closed loop** that never branches or crosses itself. A number says how many of the four sides of its square are lit; a square without a number can have any amount. Every puzzle has exactly one answer.

A number fades when it is satisfied and turns red when it has too many. A post with three lanterns turns red.

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move between edges | `←` `↑` `→` `↓` or `WASD` | |
| Light / take down | `Space` or `Enter` | Click / tap between two posts |
| Cross out an edge | `X` | Right click, long press, or ✕ mode |
| Switch tap mode | `C` | 🏮 / ✕ button |
| Undo | `U`, `Z` or `Backspace` | ↶ Undo |
| Hint | `H` | ✦ Hint |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

## 🗺️ Levels

| # | Square | Size | Numbers | 3rd star time |
|---|---|---|---|---|
| 1 | First Light | 4 × 4 | 12 | 1:00 |
| 2 | Tea Stall | 5 × 5 | 17 | 1:40 |
| 3 | Drum Circle | 5 × 5 | 14 | 2:20 |
| 4 | Paper Lane | 6 × 6 | 22 | 3:00 |
| 5 | River Steps | 6 × 6 | 18 | 4:00 |
| 6 | Night Market | 7 × 7 | 26 | 5:30 |
| 7 | Temple Yard | 7 × 7 | 23 | 7:00 |
| 8 | Dragon Bridge | 8 × 8 | 31 | 9:00 |
| 9 | Harvest Fair | 9 × 9 | 37 | 12:00 |
| 10 | Festival Finale | 10 × 10 | 45 | 15:00 |

**Stars:** ★ make the loop · ★ use no hints · ★ finish within the level time.

Clearing a level unlocks the next one. Stars and best scores are saved on your device. A puzzle left half-finished is not saved.

## 📁 Files

```
115-lantern-loops/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:lantern-loops`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Edges and posts

Every edge has a number. Each post lists its edges, so "two or none" is one line of code.

### 2. Checking for one loop

Start on a lit edge and walk until you return. If the walk did not pass every lit edge, there is more than one loop.

### 3. Proving there is one answer

Each puzzle started as a random region whose outline is the loop. Numbers were removed one at a time, only while a solver still found a single answer.

---

## ✅ Testing

Automated tests count the answers of all 10 puzzles with a separate exact method that sweeps the board post by post (exactly one each), win every level for 3 stars, and check keyboard, click, right click, long press and on-screen buttons. Checked in headless Chrome; Firefox was not installed, so it has not been tested there. Run with `npm test -- 115-lantern-loops`.

## 💡 Ideas to extend it

- Automatic crosses around finished numbers
- A daily square

---

[Back to the collection](../../README.md)
