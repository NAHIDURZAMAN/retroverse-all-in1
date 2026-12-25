# 22 · Maze Serpent

> **Level:** ⭐⭐ · **Genre:** Snake in mazes · **Style:** Temple floor mosaic · **Status:** ✅ Complete

Snake, but inside a temple. Eat every fig, wait for the gate to open and slip out. Each of the ten mazes brings something new: open edges, long halls, portals, scarab beetles, a spiral and finally the Serpent King’s own maze.

![Maze Serpent gameplay](../../assets/screenshots/22-maze-serpent.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Turn | Arrow keys or `W` `A` `S` `D` | Swipe, or the four buttons |
| Hurry | Hold `Space` | – |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Every fig makes the serpent two cells longer.
- Walls, beetles and your own body cost a life. You have three, and eaten figs stay eaten.
- When the last fig is gone, the gate opens.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Temple Yard | Eat six figs. Then the gate opens: slip through it to finish. |
| 2 | Four Pillars | Mind the four thick pillars. |
| 3 | Open Water | No outer walls! Leave on one side and you return on the other. |
| 4 | The Long Halls | Long corridors with a way round at each end. |
| 5 | Twin Portals | A wall cuts the temple in two. Only the portals lead across. |
| 6 | Beetle Walk | Scarab beetles walk up and down. Never touch one with your head. |
| 7 | The Cross | Four rooms, joined in the middle and around the edge. |
| 8 | Spiral Shrine | The gate waits in the heart of a spiral. |
| 9 | Portal Garden | Beetles, open edges and a pair of portals. |
| 10 | Serpent King's Maze | The great maze: narrow, quick and guarded. |

**Stars:** ★ leave through the gate · ★ no crash · ★ beat the par time.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
22-maze-serpent/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:maze-serpent`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Numbers for cells and a Set for walls

Each cell gets one number, `y * COLS + x`. A `Set` of those numbers answers “is there a wall here?” at once, however big the maze is.

### 2. Wrapping around with the remainder

In an open maze you leave on one side and come back on the other:

```js
let x = (from.x + dir.x + COLS) % COLS;
```

Adding `COLS` first keeps the number from going below zero.

### 3. A queue for turns

Two quick key presses between two steps would lose one turn. `S.turns` remembers up to two, and each new turn is compared with the last waiting one, so a U-turn is never possible.

### 4. Breadth-first search

The tests flood every maze to prove that each cell can be reached, and a robot uses the same search to find the shortest way to the fig that does not cut off its own escape.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

68 automated checks run in real Chrome and Firefox (`npm test -- 22-maze-serpent`): every rule above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- A level editor
- Keys and coloured doors
- A second serpent controlled by the computer

---

**Previous:** [21 · Kite Drift](../21-kite-drift/README.md) · **Next:** [23 · Marble Descent](../23-marble-descent/README.md) · [Back to the collection](../../README.md)
