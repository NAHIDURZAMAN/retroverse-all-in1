# 05 · Minesweeper

> **Level:** ⭐⭐ Intermediate · **Genre:** Logic puzzle · **Status:** ✅ Complete

Sweep the ocean floor for sea mines. Clear every safe square of sand, mark the mines with buoys, and race the clock.

![Minesweeper gameplay](../../assets/screenshots/05-minesweeper.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

Every square is either **safe** or hides a **mine**. Dig up a safe square and it shows a number: how many of its 8 neighbours (including diagonals) are mines. A square with no neighbouring mines opens up its whole area automatically. Use the numbers to work out where the mines are and mark them with a **buoy**. Clear every safe square to win.

- Your **first dig is always safe**, and always opens an area.
- **Chording:** click a number that already has the right number of buoys around it to dig all its other neighbours at once. (If a buoy is in the wrong place, you'll hit a mine!)
- The counter on the left shows mines minus buoys. The clock starts on your first dig.

| Action | Mouse | Touch | Keyboard |
|---|---|---|---|
| Dig | Left click | Tap | `Space` / `Enter` |
| Buoy (flag) | Right click | Long press, or switch **Tap mode** to *Flag* | `F` |
| Chord | Click a number, or middle click | Tap a number | `Space` on a number |
| Move | none | none | `←` `↑` `→` `↓` / `WASD` |

`P` pause (hides the board!) · `R` new game · `Esc` menu · `M` sound. The game pauses itself when you switch tabs.

| Difficulty | Board | Mines |
|---|---|---|
| Beginner | 9 × 9 | 10 |
| Intermediate | 16 × 16 | 40 |
| Expert | 30 × 16 (turned to 16 × 30 on portrait phones) | 99 |

Best times are saved for each difficulty.

## 🗺️ 50 levels

Choose **50 Levels** in the menu. Tiers: Beginner (1–6), Easy (7–12), Normal (13–18), Advanced (19–25), Expert (26–31), Master (32–38), Challenge (39–44), Ultimate (45–50). Levels change:

- **Counting:** 8 around, 4 sides, 4 corners, knight moves, 2 along each line, a 6-neighbour brick grid, or wrap-around edges
- **Shape:** diamond, ring, plus, pillars, heart, hourglass, channels, stairs, frame
- **Goal:** open everything, open the pearls, or buoy exactly the mines
- **Limits:** time, digs, spare lives, no buoys, "?" numbers

Each board is the same every visit and can be solved by logic alone. **Stars:** one for winning, one for no hint and no mine hit, one for beating the par time. Progress is saved under `retroverse:minesweeper`; the classic best times are kept separately, as before.

## ✨ Features

- Opening areas ripple outwards in a wave; tiles "pop" open
- Buoys drop into place; on a loss, the mines go off one after another starting nearest the one you hit, wrong buoys are crossed out, and the board shakes
- Bubbles rise when you clear the board; a "View Board" button lets you study the final position
- Mouse, touch (long-press and tap mode) and full keyboard play
- Board size adapts to the window; the Expert board turns upright on tall screens

## 📁 Files

```
05-minesweeper/
├── index.html   Counters, board canvas, menus, buttons, help
├── style.css    "Deep Sea" theme: ocean tiles, sand, buoys, bubbles, slab-serif title
├── game.js      Board logic, flood fill, timer, drawing, input, sound
└── README.md
```

---

## 🧠 What this game teaches

### 1. A grid in a 1D array (again!) and its neighbours

As in Tic Tac Toe, the board is a flat array: `index = row * cols + col`. The key new helper is **`neighbours(index)`**: try every offset from −1 to +1 in both directions, skip the square itself, and skip anything off the board. A corner has 3 neighbours, an edge 5, the middle 8. Almost every rule in Minesweeper is built on this one function.

### 2. A fair shuffle: Fisher–Yates

To place 99 mines randomly, we list every allowed square and **shuffle** the list, then take the first 99:

```js
for (let i = list.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [list[i], list[j]] = [list[j], list[i]];   // swap
}
```

The quick trick `list.sort(() => Math.random() - 0.5)` is **not** fair. Fisher–Yates gives every order exactly the same chance (the tests check this).

### 3. The first click is always safe

The mines are placed **after** the first click, and never on the clicked square or its neighbours. The first square is therefore always a 0 and always opens an area. This is good game design: luck shouldn't end a game before it starts.

### 4. Flood fill: breadth-first search

Digging a 0 should open every connected 0, plus the numbers around them. This is a **flood fill**. You could write it as a recursive function (a function that calls itself for each neighbour), but on big boards recursion can get very deep. Instead we use a **queue**:

```
queue = [start]
while the queue isn't empty:
    take the next square
    reveal it
    if it's a 0: add its hidden neighbours to the queue
```

Squares come out of the queue in order of **distance** from the start, so storing that distance gives the ripple animation for free (`revealAt = now + distance × 22 ms`). This is **breadth-first search (BFS)**, which also powers path-finding in games.

### 5. Many ways to give the same command

Pointer events cover mouse, pen and touch with one API. Each input is turned into the same two actions, `primaryAction` (dig or chord) and `flagAction`:

- **Right click** → the `contextmenu` event (its default menu is prevented).
- **Long press** → a timer starts on `pointerdown`, and moving the finger or lifting it early cancels it.
- **Tap mode** → a toggle that changes what a tap means, for one-handed phone play.

### 6. A timer that can pause

Counting with `setInterval(…, 1000)` drifts, and it's awkward to pause. Instead the clock stores **when it started**: `elapsed = elapsedBefore + (now − startTime)`. Pausing adds the running time to `elapsedBefore`; resuming sets a new `startTime`.

### 7. Hit testing on a grid

The canvas is drawn at whatever size fits the screen. The clicked square is found by scaling the mouse position: `col = floor(mouseX / boardWidth × cols)`. This is the same idea as Tic Tac Toe, at any board size.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (52 checks, no console errors):

- [x] Neighbours correct for corners, edges and the middle; shuffle is fair
- [x] 180 random boards: right mine count, first click and its neighbours always safe, every number correct
- [x] 40 random first clicks: flood fill opens exactly the same squares as a brute-force recursive search
- [x] Flags: place/remove, flagged squares can't be dug, open squares can't be flagged, negative counter
- [x] Chording: hint when flags don't match, opens neighbours when they do, a wrong flag hits a mine
- [x] Losing: all mines go off, wrong flags marked, clock stops, no more moves, result screen
- [x] Winning: all mines get buoys, best time saved and shown in the menu
- [x] Clock waits for the first dig, stops on pause, continues on resume; pause blocks digging
- [x] Left click, right click, long press (no double toggle), tap mode, keyboard cursor/dig/flag
- [x] Expert board sizes, R / Esc / M shortcuts

## 💡 Ideas to extend it

- A "?" mark as a third right-click state
- A custom board size and mine count
- A "no guessing" mode that only creates boards solvable by logic (hard, and a great next challenge)

---

**Previous:** [04 · Brick Breaker](../04-brick-breaker/README.md) · [Back to the collection](../../README.md)
