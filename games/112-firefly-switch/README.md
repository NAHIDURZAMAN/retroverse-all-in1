# 112 · Firefly Switch

> **Level:** ⭐⭐ · **Genre:** Lights-flipping puzzle · **Style:** Glass jars in a night meadow · **Status:** ✅ Complete

Wake the fireflies in every jar. Each touch flips a jar and its neighbours, so plan which jars to choose. A **Random meadow** mode makes a new puzzle every time.

![Firefly Switch gameplay](../../assets/screenshots/112-firefly-switch.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

A touch flips the jar and the four beside it (glowing ↔ asleep). Violet **moth jars** marked ✕ flip the four diagonal jars instead. On *Round the World* the edges are joined. White dots show what the chosen jar will flip. Win when every jar glows.

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a jar | `←` `↑` `→` `↓` or `WASD` | — |
| Touch the jar | `Space` / `Enter` | Tap or click |
| Undo | `Z` | Undo button |
| Hint | `H` | Hint button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

## 🗺️ Levels

| # | Name | Jars | Fewest touches |
|---|---|---|---|
| 1 | First Glow | 9 | 2 |
| 2 | Porch Step | 9 | 4 |
| 3 | Long Bench | 12 | 4 |
| 4 | Pond Ring | 16 | 6 |
| 5 | Clover Patch | 21 | 6 |
| 6 | Moth Visitors | 16 | 6 |
| 7 | Wide Meadow | 25 | 8 |
| 8 | Round the World | 20 | 7 |
| 9 | Lantern Cross | 21 | 9 |
| 10 | Midsummer Night | 32 | 11 |

**Stars:** ★ light every jar · ★ within about 1.6 × the fewest touches · ★ in the fewest touches without a hint. Undo takes a touch off the count.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
112-firefly-switch/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:firefly-switch`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Order does not matter

Touching a jar twice does nothing, and the order of touches never changes the result. A solution is just a *set* of jars.

### 2. Solving with 0s and 1s

Each jar is a bit mask of what it flips. `solve()` uses Gaussian elimination with XOR to find the shortest set of touches, which sets the 3★ target and powers the hint.

### 3. Levels that are always winnable

A level starts from the all-glowing board and applies real touches, keeping only starts whose shortest answer is exactly the level's target.

---

## ✅ Testing

Automated checks in headless Chrome cover screens, saving, controls and winning every level. Firefox was not installed, so it has not been tested there. Run them with `npm test -- 112-firefly-switch`.

---

[Back to the collection](../../README.md)
