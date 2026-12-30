# 117 · Pipe Works

> **Level:** ⭐⭐ · **Genre:** Pipe puzzle · **Style:** Copper pipes on a blueprint · **Status:** ✅ Complete

Turn the pipes until water from the pump reaches every planter and nothing leaks. When the water arrives, the planters bloom.

![Pipe Works gameplay](../../assets/screenshots/117-pipe-works.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in modern browsers on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a piece | Arrows or `W A S D` | — |
| Turn clockwise | `Space` or `Enter` | Tap / click |
| Turn back | `X` or `Shift`+`Space` | Right-click, or Tool: turn ↺ |
| Pin a piece | `F` | Tool: pin |
| Change tool | `T` | Tool button |
| Undo | `Z` or `Backspace` | ↶ Undo |
| Pause · restart · sound | `P`/`Esc` · `R` · `M` | ❚❚ · Pause → Restart · 🔊 |

- The yard is finished when **every** piece holds water and no pipe end is open.
- **Rocks** hold no pipe, **bolted** pieces (white screws) are already right, and in yards with a **dashed frame** pipes wrap round to the other side.
- Undo takes a turn off the counter. Pinned pieces cannot be turned by accident.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Drop | Tap a pipe to turn it. Lead the water from the pump to every planter. |
| 2 | Back Garden | Leave no open end: a leak keeps the job unfinished. |
| 3 | Rock Bed | Rocks take up some squares. The pipes go round them. |
| 4 | Bolted Down | Bolted pieces are already right. Build out from them. |
| 5 | Allotments | Pin a piece (F) once you are sure of it. |
| 6 | Stony Hill | Many rocks, narrow ways. |
| 7 | Round the Back | Now pipes can leave one side of the yard and come in on the other. |
| 8 | Market Garden | A big yard. Edges and corners are the easiest to settle. |
| 9 | Endless Orchard | Wrapping pipes and a few rocks. |
| 10 | The Great Waterworks | Eighty-one squares, joined at every edge. Good luck, plumber! |

**Stars:** ★ water every planter with no leaks · ★ stay within the turn limit shown at the top · ★ finish within the level's time.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
117-pipe-works/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:pipe-works`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Four sides, four bits

A piece is a number from 1 to 15: 1 = up, 2 = right, 4 = down, 8 = left. A quarter turn is one line:

```js
mask = ((mask << 1) | (mask >> 3)) & 15;
```

### 2. Water is a search

A breadth-first search starts at the pump and only goes through joints that are open on both sides. What it cannot match is a leak.

### 3. Puzzles that are always solvable

Each yard first grows a tree of pipes over all squares, then turns every piece by chance. A seeded random number generator makes the same yard every time.

## ✅ Testing

Automated checks in real Chrome (`npm test -- 117-pipe-works`): the rules, all screens, keyboard and pointer input, pausing, saving and damaged saves, and every one of the 10 yards solved for three stars by tapping.

## 💡 Ideas to extend it

- A daily yard made from the date
- Two pumps with two colours of water

---

**Previous:** [116 · Ribbon Link](../116-ribbon-link/README.md) · [Back to the collection](../../README.md)
