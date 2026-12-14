# 15 · Sudoku

> **Level:** ⭐⭐ Intermediate · **Genre:** Logic puzzle · **Status:** ✅ Complete

Welcome to the Blueprint Workshop. Fill the board so every row, every column and every box holds each digit exactly once. Ten levels start with small 4 × 4 sketches, move on to 6 × 6 floor plans, and finish with hard 9 × 9 blueprints where only three mistakes are allowed. Every play builds a brand-new puzzle with **exactly one solution**.

![Sudoku gameplay](../../assets/screenshots/15-sudoku.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

Click or tap a square, then a digit on the number pad (or type it).

| Action | Mouse / Touch | Keyboard |
|---|---|---|
| Select a square | Click / tap it | `←` `↑` `→` `↓` |
| Fill in a digit | Number pad | `1`–`9` |
| Erase | **Erase** | `Backspace` / `Delete` / `0` |
| Notes on/off | **Notes** | `N` |
| Undo | **Undo** | `U` / `Ctrl`+`Z` |
| Hint | **Hint** | `H` |

`P` pause · `R` new puzzle · `Esc` back · `M` sound. The game pauses (and hides the board) when you switch tabs.

- A **wrong digit** turns red and counts as a mistake. Fix it by typing another digit or erasing it.
- Two equal digits in the same row, column or box are both shaded red.
- Selecting a square shades its row, column and box, and every square with the same digit.
- **Notes** pencil in the digits a square could be. A correct digit rubs out that note everywhere in its row, column and box.
- The number pad shows how many of each digit are still missing (✓ when all are placed).
- When you complete a row, column or box it shines; when the board is done, a ripple runs across it.

## 📐 Levels

| # | Name | Board | Givens | Par | Twist |
|---|---|---|---|---|---|
| 1 | First Sketch | 4 × 4 | 8 | 1:00 | Learn the rules |
| 2 | Rough Draft | 4 × 4 | 6 | 1:30 | |
| 3 | Floor Plan | 6 × 6 | 20 | 3:00 | Boxes of 2 × 3 |
| 4 | Side Elevation | 6 × 6 | 15 | 5:00 | |
| 5 | Ground Floor | 9 × 9 | 40 | 8:00 | The full size |
| 6 | First Floor | 9 × 9 | 35 | 10:00 | |
| 7 | Pencil Marks | 9 × 9 | 31 | 12:00 | Learn to use notes |
| 8 | Careful Builder | 9 × 9 | 30 | 12:00 | **Only 3 mistakes allowed** |
| 9 | Skyscraper | 9 × 9 | 27 | 15:00 | Hard |
| 10 | Master Architect | 9 × 9 | 25 | 18:00 | Hard, 3 mistakes allowed |

**Stars:** ★ for solving · ★ for no mistakes and no hints · ★ for beating the par time.
**Score:** 10 points per square plus 2 per second under par, minus 30 per mistake and 50 per hint (at least 50).

## ✨ Features

- A "Blueprint Workshop" look: blueprint paper with a fine grid, chalk-white lines, yellow pencil digits and pale-blue notes
- 4 × 4, 6 × 6 and 9 × 9 boards, all from the same code
- A new, fair puzzle every time, generated in a few milliseconds
- Notes, undo, hints, highlights and conflict warnings
- The number pad sits beside the board on wide screens and becomes one row under it on phones
- Respects "reduce motion": no shaking, no sparkles

## 📁 Files

```
15-sudoku/
├── index.html   HUD, the board canvas, number pad and tools, menus, level select, intro, result, help
├── style.css    "Blueprint Workshop" theme: blueprint grid background, white frame, number pad
├── game.js      Board maths, the bitmask solver, the puzzle generator, notes/undo/hints, drawing, saving
└── README.md
```

Progress is saved in `localStorage` under the key `retroverse:sudoku`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn, lastLevel }`.

---

## 🧠 What this game teaches

### 1. One set of rules for every board size

A board is described by three numbers: its size `n` and the shape of one box (`br` rows × `bc` columns). A 9 × 9 board has 3 × 3 boxes, a 6 × 6 board 2 × 3 boxes, and a 4 × 4 board 2 × 2 boxes. Which box a square belongs to is one formula:

```js
function boxOf(dims, row, col) {
  const boxesPerRow = dims.n / dims.bc;
  return Math.floor(row / dims.br) * boxesPerRow + Math.floor(col / dims.bc);
}
```

Everything else (the solver, the generator, drawing the thick lines, the notes layout) uses `dims`, so no part of the code has "9" written into it.

### 2. Bitmasks: a set of digits in one number

To know which digits a row already has, we use the **bits** of a number: bit 0 means "1 is used", bit 1 means "2 is used", and so on.

```js
const bit = d => 1 << (d - 1);           // 5 → 0b000010000
rowUsed[r] |= bit(5);                     // add 5 to the row's set
const free = all & ~(rowUsed[r] | colUsed[c] | boxUsed[b]);   // digits still allowed here
```

One `|` joins three sets, one `~` flips "used" into "free". The same trick stores the **notes**: each square's notes are one number, and `notes ^= bit(d)` switches a note on or off.

### 3. A backtracking solver: most constrained first

`solve()` fills the board like a careful person would, but much faster:

1. Find the empty square with the **fewest** possible digits.
2. Try each of them in turn, and go on to the next square.
3. If a square has **no** possible digits, we went wrong somewhere: undo the last choice and try the next one (**backtracking**).

Choosing the most constrained square first is what makes it fast: usually there's a square with only one choice, so very little guessing is needed. One function does three jobs:

- **Build a full board:** start empty and try digits in **random order** (`rng`).
- **Count solutions:** keep going after the first solution and stop at 2 (`limit`).
- **Check a board:** a board with a clash returns 0 straight away.

### 4. Generating a fair puzzle

A good Sudoku has **exactly one** solution, so you never have to guess. `generatePuzzle()`:

1. Builds a random full board: this is the solution.
2. Visits the squares in random order and removes each digit…
3. …but puts it back if the puzzle would then have **two** solutions (`countSolutions(puzzle, dims, 2)`).
4. Stops when only the level's number of givens is left.

The tests generate every level with several seeds and check each puzzle has exactly one solution. Even the hardest 9 × 9 level takes only a few milliseconds.

### 5. Undo with snapshots

Every change pushes a **snapshot** (a copy of the board and the notes) onto a stack. Undo pops the last one. Copying a whole 81-number array sounds wasteful, but it's tiny, and it means **every** kind of change (digits, notes, notes rubbed out around a correct digit, hints) is undone the same way, with no special cases.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (60 checks, no console errors):

- [x] Board maths: boxes for 3 × 3 and 2 × 3, peers on every size, bitmasks
- [x] Solver: fills an empty board correctly, seeds give different boards, clashes have no solution, counting stops at 2
- [x] Generator: every level with 5 seeds has a valid solution, exactly one solution and the target number of givens
- [x] Placing digits: wrong (mistake), right, given squares locked; keyboard, mouse and number pad
- [x] Notes: pencil in, rub out, cleared around a correct digit
- [x] Hints: selected square first, else the easiest square
- [x] Winning: stars, score, unlocking, saving, result screen; a fixed mistake still solves the board
- [x] Mistake limit ends the level with "Plan Rejected"
- [x] Pause blocks every change; hidden tab pauses; `Esc` navigation; `M` sound; loading saved data (and broken data)

## 💡 Ideas to extend it

- A "Check notes" button that fills in every square's candidates automatically
- A Daily puzzle using a seed from the date (like Word Search)
- Killer Sudoku: cages with sums instead of givens

---

**Next:** [16 · Canyon Rider](../16-canyon-rider/README.md) · **Previous:** [14 · Snakes and Ladders](../14-snakes-and-ladders/README.md) · [Back to the collection](../../README.md)
