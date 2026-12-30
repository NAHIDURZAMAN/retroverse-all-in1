# 67 · Thirsty Garden

> **Level:** ⭐⭐⭐ · **Genre:** Water-flow digging puzzle · **Style:** A slice through sunny soil · **Status:** ✅ Complete

The pond is full and the flowers below are wilting. Dig channels through the soil so the water finds its way down, wake the sleeping seeds on the way, and watch out for drains, hot stones and salt. Inspired by the classic water-digging puzzles; the name, art and levels are our own.

![Thirsty Garden gameplay](../../assets/screenshots/67-thirsty-garden.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Dig | `Space` or `Enter` (hold and steer) | Drag through the soil |
| Move the trowel | Arrows or `W` `A` `S` `D` | |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Water **falls**, **slides** and **runs along** floors. It never climbs.
- Every flower pot needs its own share of drops. A full pot lets the rest run past.
- **Rock** cannot be dug. **Iron drains** swallow water, **hot stones** boil it away, and water that runs through **salt** will spoil your flowers. The **old pipe** carries water from IN to OUT.
- The level is lost when too little water is left. If water is trapped somewhere, press `R`.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Drops | Dig straight down to the flowers. |
| 2 | Round the Rock | Find a way round a stone slab. |
| 3 | Two Friends | Share the water between two flower beds. |
| 4 | Zigzag | Weave down past three stone shelves. |
| 5 | Leaky Ground | Keep away from the drains. |
| 6 | Twin Ponds | One pond is not enough. |
| 7 | Hot Stones | Glowing stones boil water away. |
| 8 | Salt Pocket | Do not let water through the salt. |
| 9 | The Old Pipe | A solid stone floor, and a pipe. |
| 10 | Grand Garden | Two ponds, two flower beds and many traps. |

**Stars:** ★ water every flower · ★ wake all 3 seeds · ★ dig no more blocks than the level allows.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
67-thirsty-garden/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, water, digging, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:thirsty-garden`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Water as a cellular automaton

Each drop follows four small rules: fall, else slide diagonally, else run sideways, else turn round. Thousands of drops following them look like water.

### 2. Bottom row first

The rows are updated from the bottom up, so a falling column moves all together instead of one drop at a time.

### 3. Gap-free drawing

A fast finger jumps several blocks between two events. `digLine()` walks from one to the next, one side step at a time.

## ✅ Testing

Automated checks in real Chrome (`npm test -- 67-thirsty-garden`): water, digging by pointer and keys, every hazard, all screens, pausing and saving. A **robot gardener** digs a plan for each level and gets three stars on all ten.

## 💡 Ideas to extend it

- Coloured water that mixes
- Ice that melts near hot stones
- A level editor

---

[Back to the collection](../../README.md)
