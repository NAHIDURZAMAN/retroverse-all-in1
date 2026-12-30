# 96 · Five Stones

> **Level:** ⭐⭐⭐ · **Genre:** Board game with AI (five in a row) · **Style:** Raked sand garden · **Status:** ✅ Complete

Lay river stones on the sand and get **five in a row** before **Sorrel** the heron does. There is also a **2-player** mode on one screen.

![Five Stones gameplay](../../assets/screenshots/96-five-stones.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Place a stone | arrows / `WASD`, then `Space` or `Enter` | Click or tap a point |
| Hint | `H` | Hint button |
| Take back | `U` | Undo button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Dark stones are yours. Take turns; a stone never moves once placed.
- Five **or more** in a row (across, down or diagonally) wins. No other restrictions apply.
- Mossy rocks block a point.
- On boards of 13 lines or more, a finger tap first marks the point; tap it again to place.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Still Pond | A small garden. Get five of your dark stones in an unbroken row. |
| 2 | Reed Bank | Sorrel is paying a little more attention. Two lines at once beat her. |
| 3 | Wider Sand | A bigger garden: eleven lines each way, and room to build. |
| 4 | Mossy Rocks | Mossy rocks block some points. No line can pass through them. |
| 5 | Heron First | Sorrel places the first stone today. Block early, then strike. |
| 6 | Spring Shoot | A head start for you: two stones already lie side by side. Make them five. |
| 7 | Stepping Stones | A line of rocks crosses the garden. Find the way around it. |
| 8 | Evening Tide | Sorrel has two stones down already and looks further ahead. |
| 9 | Full Garden | The great garden of fifteen lines. Sorrel rarely slips now. |
| 10 | The Old Heron | Sorrel plays her very best. Build two threats at the same moment. |

**Stars:** ★ win · ★ win with few stones · ★ win with very few stones, without hint or undo.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
96-five-stones/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, computer player, drawing, then the shared shell
└── README.md
```

Progress is saved in `localStorage` under `retroverse:five-stones`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Windows of five
Every possible winning stretch is a list of five points. Counting your stones in each stretch that has none of the other colour tells the computer what a move is worth.

### 2. Reading shapes
`shapeAt()` asks what a stone *would* make: five, a four, or an open three. Two threats at once cannot both be blocked.

### 3. Searching
`search()` is alpha-beta over only the best few points. `forcedWin()` looks further, but only along moves that make a four, because each of those has just one answer.

---

## ✅ Testing

Automated checks in real Chrome cover the rules, the computer, all screens, keyboard, mouse and touch input, pausing and saving. A robot player also plays all 10 levels to show each one can be won. Run `npm test -- 96-five-stones`.

## 💡 Ideas to extend it

- Stricter opening rules to reduce the first player’s advantage
- A replay of the last game

---

[Back to the collection](../../README.md)
