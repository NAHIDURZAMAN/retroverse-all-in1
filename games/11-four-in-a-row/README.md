# 11 · Four in a Row

> **Level:** ⭐⭐ Intermediate · **Genre:** Strategy board game · **Status:** ✅ Complete

Welcome to the Candy Factory. Drop strawberry swirls into a grape-purple rack and line up four in a row before **Whisk**, the little mixer robot, does the same with its mint drops. Ten levels take Whisk from half asleep to a master that looks 10 moves ahead. Along the way you get a smaller rack, a giant rack, chocolate blocks, a puzzle, and games where Whisk moves first. You can also play a friend on the same screen.

![Four in a Row gameplay](../../assets/screenshots/11-four-in-a-row.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

Take turns dropping candies into the rack. Each candy falls to the **lowest free space** in its column. The first player to line up **four of their own candies** in a row (across, up and down, or diagonally) wins. If the rack fills up first, it's a draw.

| Action | Mouse | Touch | Keyboard |
|---|---|---|---|
| Drop a candy | Click a column | Tap a column | `1`–`9` (column number) |
| Choose a column | Move the mouse | none | `←` `→` (or `A` `D`) |
| Drop in the chosen column | Click | Tap | `Space` / `Enter` / `↓` |
| Undo | **Undo** button | **Undo** button | `U` or `Ctrl` + `Z` |
| Hint | **Hint** button | **Hint** button | `H` |

`P` pause · `R` restart · `Esc` back · `M` sound. The game pauses itself when you switch tabs.

- A dotted ring shows where your candy will land.
- **Undo** takes back your last candy *and* Whisk's answer. **Hint** makes the column Whisk's brain thinks is best for you glow. Each costs a star.
- Whisk's face shows what it's doing: thinking (with a blinking antenna), **worried** when you threaten to win, happy when it wins, and grumpy when you beat it.
- **2 Players** on the menu: Strawberry vs Mint on one screen. The first player swaps every game, and the score is kept until you leave.

## 🍬 Levels

| # | Name | Rack | First move | Whisk looks ahead | Mistakes | Par ★★★ |
|---|---|---|---|---|---|---|
| 1 | Taste Test | 7 × 6 | You | 1 move | 50% | 9 |
| 2 | Sugar Rush | 7 × 6 | You | 2 moves | 30% | 10 |
| 3 | Gumdrop Lane | 7 × 6 | You | 3 moves | 15% | 11 |
| 4 | The Mini Mixer | **6 × 5** | You | 4 moves | 10% | 9 |
| 5 | Whisk Goes First | 7 × 6 | **Whisk** | 4 moves | 6% | 12 |
| 6 | Chocolate Blocks | 7 × 6 + 4 blocks | You | 5 moves | 4% | 12 |
| 7 | The Big Vat | **9 × 7** | You | 5 moves | 3% | 13 |
| 8 | Secret Recipe | Puzzle position | You | 8 moves | none | win within 3 |
| 9 | Night Shift | 7 × 6 | **Whisk** | 6 moves | none | 15 |
| 10 | Master Mixer | 7 × 6 | You | up to 10 moves | none | 18 |

**Stars:** ★★★ for a win within par (counting only *your* candies) · ★★ for a slower win · Undo or Hint costs one star (never below ★). A loss or a draw earns no stars; just try again.
**Score:** 500 for the win, 20 for every empty cell left, up to 300 for speed. Using Undo or Hint halves it.

Level 1 is open, and winning a level unlocks the next. Stars and best scores are saved on your device.

## ✨ Features

- A bright "Candy Factory": a candy-cane pipe, a conveyor belt of gumdrops, floating sweets and a glossy purple rack
- Candies fall with real gravity (½·g·t²) and land with a little bounce and a click
- Strawberry swirls and mint sprinkles have different **patterns**, not only different colours, so they're easy to tell apart for colour-blind players
- Whisk, an animated robot opponent with moods, who slides its candy over the column it picked
- A glowing ribbon through the winning line, and a shower of sprinkles
- A taller layout on phones, with both players above the rack
- Respects "reduce motion": no bouncing, no sprinkles, instant drops

## 📁 Files

```
11-four-in-a-row/
├── index.html   HUD with turn pill, the factory canvas, menus, level select, intro, result, help
├── style.css    "Candy Factory" theme: cream and pink walls, sweet-shaped buttons, level tiles
├── game.js      Board, win check, the negamax AI, levels, undo, hints, drawing, input, saving
└── README.md
```

Progress is saved in `localStorage` under the key `retroverse:four-in-a-row`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn, lastLevel }`.

---

## 🧠 What this game teaches

### 1. A 2D grid in a 1D array, with gravity

The rack is one flat array. A cell's position is `row × cols + col`, and **row 0 is the bottom**, because candies fall down:

```js
board.cells[row * board.cols + col]
```

Gravity needs only one number per column: `heights[col]`, the number of filled cells in that column. A new candy always lands on row `heights[col]`:

```js
function drop(board, col, player) {
  const row = board.heights[col];
  board.cells[row * board.cols + col] = player;
  board.heights[col]++;
  return row;
}
```

A column is full when `heights[col] === rows`. `undrop()` does the opposite. The AI uses this pair millions of times to try moves and take them back.

### 2. Checking for four from the last move only

There's no need to scan the whole board after every move: only the candy that just landed can have made a new line. From that cell we walk in both directions along four directions (→ ↑ ↗ ↘) and count matching candies:

```js
const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]];
// for each direction: walk forwards while the candy matches, then backwards
if (line.length >= 4) return line;
```

That's at most 4 × 6 steps, whatever the board size. `lineThrough()` returns the cells themselves, so the game can draw the ribbon through them.

### 3. Minimax as negamax

Whisk thinks: *"I'll pick the move that is best for me, assuming you then pick the move that is best for you, and so on."* That's **minimax**. Because a board worth **+5 for me is worth −5 for you**, both players can share one function; we just flip the sign each turn. That version is called **negamax**:

```js
function negamax(board, depth, alpha, beta, player, ply, search) {
  for (const col of board.order) if (wouldWin(board, col, player)) return WIN_SCORE - ply;
  if (isFull(board)) return 0;                 // draw
  if (depth === 0) return evaluate(board, player);
  let best = -Infinity;
  for (const col of board.order) {
    if (!canDrop(board, col)) continue;
    drop(board, col, player);
    const score = -negamax(board, depth - 1, -beta, -alpha, 3 - player, ply + 1, search);
    undrop(board, col);
    best = Math.max(best, score);
    alpha = Math.max(alpha, score);
    if (alpha >= beta) break;                  // alpha-beta pruning
  }
  return best;
}
```

`WIN_SCORE − ply` makes a quicker win worth more, so Whisk wins as fast as it can and, when losing, holds out as long as possible.

### 4. Alpha-beta pruning

`alpha` is the best score I'm already sure of; `beta` is the best score my opponent is already sure of. As soon as a move is so good for me that my opponent would never allow it (`alpha >= beta`), we stop looking at the rest of it. The answer stays exactly the same but the search can be **many times faster**, especially when the best moves are tried first.

### 5. Move ordering: centre first

`board.order` lists the columns from the centre outwards (`3, 2, 4, 1, 5, 0, 6`). The centre column is part of the most possible lines, so it's usually the best move, and trying good moves first lets alpha-beta prune much more.

### 6. A heuristic: guessing how good a board is

There are about 4.5 trillion positions, so Whisk can't look to the end. After `depth` moves it **guesses** with `evaluate()`. The board has 69 "windows" of 4 cells in a line (fewer when chocolate blocks are in the way). A window that only one side can still complete is worth points: 6 for three candies, 2 for two. The other side's windows count against it, and candies in the centre column earn a small bonus.

### 7. Iterative deepening with a time budget

JavaScript runs the search on the same thread as the page, so a slow search would freeze it. Whisk searches **1 move ahead, then 2, then 3…** and checks the clock every 1,024 positions. When time runs out it uses the answer from the deepest search that finished. On a fast computer the Master Mixer reaches 10 moves deep; on a slow phone it simply stops shallower, but always within its budget (under a second).

### 8. Difficulty: depth and deliberate mistakes

Each level sets `depth` (how far Whisk looks) and `mistake` (the chance of a random column). Level 1 sees only the next move and plays randomly half the time; level 10 looks up to 10 moves ahead and never slips. When several columns are equally good, Whisk picks one at random, so games don't repeat.

### 9. A puzzle found by the computer

Level 8's position was **found by a program**: it played thousands of random games and kept a position where (a) nobody can win in one move and (b) the search proves there is **exactly one** first move that forces a win in 3, against any defence. The tests check this again every time they run, and then win it against the real Whisk.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (84 checks, no console errors):

- [x] Board: 42 cells and 69 lines of four, gravity, full columns, undrop
- [x] Wins across, up, both diagonals (from either end), lines of six; three in a row is not a win
- [x] Chocolate blocks and the 9 × 7 board; the puzzle preset loads with the right heights
- [x] AI takes a win, blocks your win, opens in the centre, respects its time budget, leaves the board untouched
- [x] The puzzle has exactly one winning first move, and the forced line beats the real Whisk
- [x] Turns, Whisk's answers, no input during Whisk's turn, clock
- [x] Undo (both candies, costs a star), Hint finds the winning column
- [x] Keys `1`–`9`, arrows + `Space`, mouse click, full-column flash
- [x] Pause stops Whisk thinking; Resume continues; hiding the tab pauses
- [x] Win, loss, draw and puzzle-limit results; stars, score, unlocking and saving
- [x] Whisk moves first on its levels; 2-player mode: turns, undo, score, alternating first player
- [x] Level select stars, `Esc` navigation, `M` sound, loading saved data (and broken data)

## 💡 Ideas to extend it

- A **transposition table**: remember positions already scored, so the AI can search deeper
- **Bitboards**: store each player's candies as bits in a number, and check for four with a few shifts
- A "Pop Out" variant, where you may pull one of your own candies out of the bottom row
- A perfect solver for the 7 × 6 board, which proves the first player wins by starting in the centre

---

**Next:** [12 · 2048](../12-2048/README.md) · **Previous:** [10 · Whack-a-Mole](../10-whack-a-mole/README.md) · [Back to the collection](../../README.md)
