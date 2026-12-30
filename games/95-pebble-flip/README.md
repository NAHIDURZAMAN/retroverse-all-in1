# 95 · Pebble Flip

> **Level:** ⭐⭐⭐ · **Genre:** Board game with AI (Reversi) · **Style:** Mossy pond · **Status:** ✅ Complete

The classic game of Reversi, played with river pebbles against a patient **Heron**. There is also a **2-player** mode on one screen.

![Pebble Flip gameplay](../../assets/screenshots/95-pebble-flip.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move the marker | Arrows / `WASD` | — |
| Place a pebble | `Space` / `Enter` | Tap the square |
| Hint | `H` | Hint |
| Undo | `U` | Undo |
| Pause | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound | `M` | 🔊 |

- Place a dark pebble so that it traps a straight line of white ones against another dark one. Every trapped pebble flips.
- A move must flip at least one. With no move, your turn is passed.
- When neither side can move, the most pebbles wins.
- Rocks (on some levels) block lines. Dark pebbles have a speckle and white ones a ring, so they differ without colour.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Little Pool | Trap the Heron’s white pebbles in a line between two dark ones, and they flip. |
| 2 | Still Water | Corners can never be flipped back. Try to get one. |
| 3 | Reed Bank | Still a small pool, but the Heron now thinks about your answer. |
| 4 | The Wide Pond | The full pond of 8 × 8. Fewer pebbles early on is often better. |
| 5 | Sunken Rocks | Rocks break the lines, and some squares become new corners. |
| 6 | Lily Crossing | The Heron looks three moves ahead. Count your choices and take away theirs. |
| 7 | Heron’s Turn | A small, sharp pool. The Heron moves first. |
| 8 | A Stolen Corner | The Heron already sits in one corner. Win the other three. |
| 9 | Frog Island | An island in the middle of the edges, and a sharp-eyed Heron. |
| 10 | The Old Heron | No mistakes now: five moves ahead, and a perfect ending. |

**Stars:** ★ win · ★★ win by the level’s first margin · ★★★ win by the big margin without hint or undo.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
95-pebble-flip/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:pebble-flip`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### 1. Eight directions
`flips()` walks each direction over enemy pebbles and keeps the line only if it ends on your own.

### 2. Negamax with alpha-beta
One function plays both sides by flipping the sign of the score.

### 3. What makes a good position
Corners are worth a lot, squares beside an empty corner are risky, and having more moves helps. Corners are found automatically, so rocks create new ones.

### 4. A perfect ending
When only a few squares are left, the search runs to the end of the game.

---

## ✅ Testing

Automated checks cover the flipping rules, the search, controls, screens and saving (`npm test -- 95-pebble-flip`). A robot player wins all 10 levels.

## 💡 Ideas to extend it

- Show a move list
- More pond shapes
- A strength setting for the hint

---

[Back to the collection](../../README.md)
