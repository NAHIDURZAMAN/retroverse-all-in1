# 116 · Ribbon Link

> **Level:** ⭐⭐ · **Genre:** Path puzzle · **Style:** Linen, satin ribbons and buttons · **Status:** ✅ Complete

Sew a ribbon between each pair of matching buttons. Ribbons never cross, and the puzzle is done only when every square of the cloth is covered.

![Ribbon Link gameplay](../../assets/screenshots/116-ribbon-link.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in modern browsers on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Sew a ribbon | Arrows to a button, `Space`, arrows, `Space` | Drag from a button |
| Go on with a ribbon | `Space` on the ribbon | Drag from any part of it |
| Undo | `Z` or `Backspace` | ↶ Undo |
| Clear the cloth | `C` | ✂ Clear |
| Hint (one ribbon) | `H` | ✦ Hint |
| Pause · restart · sound | `P`/`Esc` · `R` · `M` | ❚❚ · Pause → Restart · 🔊 |

- Drawing over another ribbon snips it. Pulling back over your own ribbon shortens it.
- Every button pair has its own colour **and** its own sign, so colour is never the only clue.
- From level 7, dark **seams** block the way between some squares.
- A **stroke** is counted each time you work on a different ribbon.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Stitch | Drag from a button to its twin. Then fill every square of the cloth. |
| 2 | Two by Two | Five ribbons. Ribbons may never cross: drawing over one snips it. |
| 3 | Sampler | Start with the ribbon that has the fewest ways to go. |
| 4 | Button Box | Six pairs. Look at the corners first. |
| 5 | Wide Cloth | A bigger cloth. Edges are a good place to begin. |
| 6 | Seven Buttons | Seven ribbons to thread side by side. |
| 7 | Seams | Dark stitched seams: no ribbon can pass through them. |
| 8 | Quilt | Eight ribbons on a large quilt. |
| 9 | Patchwork | Seams and long ribbons together. |
| 10 | Grand Tapestry | Nine ribbons, eighty-one squares. Take your time. |

**Stars:** ★ join every pair and fill the cloth · ★ use at most (number of pairs + 3) strokes · ★ use no hints.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
116-ribbon-link/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:ribbon-link`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A level as a short string

`'12:UR'` means "start on square 12, go up, then right". The two ends are the buttons; the steps are the answer for the Hint button.

### 2. Cutting a list short

A ribbon is a list of squares. Pulling back, or being snipped, is just `path.length = index`.

### 3. Puzzles made by a program

The boards were built by cutting one long winding path into pieces, then a search threw away every board with more than one tidy answer.

## ✅ Testing

Automated checks in real Chrome (`npm test -- 116-ribbon-link`): the rules, all screens, keyboard and pointer input, pausing, saving and damaged saves, and every one of the 10 levels sewn for three stars by dragging.

## 💡 Ideas to extend it

- A daily puzzle made from the date
- Bridges where two ribbons may cross

---

**Previous:** [115 · Lantern Loops](../115-lantern-loops/README.md) · **Next:** [117 · Pipe Works](../117-pipe-works/README.md) · [Back to the collection](../../README.md)
