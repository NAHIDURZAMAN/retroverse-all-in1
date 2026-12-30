# 111 · Warehouse Wombat

> **Level:** ⭐⭐ · **Genre:** Crate-pushing puzzle · **Style:** Corrugated tin shed with a wombat in a safety vest · **Status:** ✅ Complete

Winnie the wombat works the night shift. Push every crate onto a yellow delivery mark in ten original rooms. Wombats push, but never pull.

![Warehouse Wombat gameplay](../../assets/screenshots/111-warehouse-wombat.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Walk and push | `←` `↑` `→` `↓` or `WASD` (hold to keep going) | Arrow buttons, or tap a square |
| Undo a step | `Z`, `U` or `Backspace` | ↶ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

Only one crate can be pushed at a time. A crate in a corner can never move again, so undo it (the game tells you).

## 🗺️ Levels

| # | Room | Crates | Fewest steps |
|---|---|---|---|
| 1 | First Shift | 1 | 5 |
| 2 | Loading Bay | 1 | 20 |
| 3 | Around the Post | 2 | 33 |
| 4 | Morning Rush | 2 | 34 |
| 5 | Tea Break | 3 | 57 |
| 6 | Crooked Aisles | 3 | 51 |
| 7 | Cage Corner | 4 | 71 |
| 8 | Long Way Round | 3 | 62 |
| 9 | Stocktake | 4 | 68 |
| 10 | The Big Delivery | 5 | 80 |

**Stars:** ★ deliver every crate · ★ in fewer steps · ★ close to the fewest possible.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
111-warehouse-wombat/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:warehouse-wombat`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A grid in one array

The cell below `i` is `i + width`, so moving is one addition.

### 2. Undo with a history list

Every step saves the old position. Undo takes the last one back.

### 3. Breadth-first search

The same idea finds the shortest walk when you tap a square, and was used to find the fewest steps for every room.

---

## ✅ Testing

Automated checks in headless Chrome replay a computer-found solution for all 10 rooms (each earns 3 stars), and an independent search re-confirms the fewest steps for rooms 1–6. Firefox was not installed, so it has not been tested there. Run them with `npm test -- 111-warehouse-wombat`.

## 💡 Ideas to extend it

- A level editor
- Ice tiles that make crates slide

---

[Back to the collection](../../README.md)
