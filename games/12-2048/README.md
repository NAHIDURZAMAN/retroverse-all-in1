# 12 · 2048

> **Level:** ⭐⭐ Intermediate · **Genre:** Sliding number puzzle · **Status:** ✅ Complete

Welcome to the Stardust Observatory. Slide every tile in the sky at once. When two equal tiles touch they merge into one: stardust becomes a pebble, then a comet, a moon, a planet… a star, a red giant, a nebula, a galaxy and finally a **supernova** (2048). Ten levels with small skies, big skies, asteroids and a fuel limit lead up to the 2048 tile, and **Endless** mode lets you go as far as you can.

![2048 gameplay](../../assets/screenshots/12-2048.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

Every move slides **all** the tiles as far as they can go in one direction. Two tiles with the same number that bump into each other **merge** into one tile with double the value, and you score that number. After every move a new 2 (or, one time in ten, a 4) appears in an empty cell. Make the level's goal tile to win. If the board fills up and nothing can merge, the level is over.

| Action | Keyboard | Touch | Mouse |
|---|---|---|---|
| Slide | `←` `↑` `→` `↓` or `W` `A` `S` `D` | Swipe | Drag and let go |
| Undo | `U` or `Ctrl` + `Z` | **Undo** button | **Undo** button |
| Hint | `H` | **Hint** button | **Hint** button |

`P` pause · `R` restart · `Esc` back · `M` sound. The game pauses itself when you switch tabs.

- A move that changes nothing doesn't count: the board just bumps.
- **Hint** shows a big arrow towards the direction the built-in AI would choose.
- Your game is **saved after every move**. Close the page, come back later, and press **Continue** on the menu.

## 🌌 The tiles

| 2 | 4 | 8 | 16 | 32 | 64 | 128 | 256 | 512 | 1024 | 2048 |
|---|---|---|---|---|---|---|---|---|---|---|
| Stardust | Pebble | Comet | Moon | Planet | Ringed planet | Star | Red giant | Nebula | Galaxy | Supernova |

## 🔭 Levels

| # | Name | Board | Make | Twist | Par time |
|---|---|---|---|---|---|
| 1 | First Light | 4 × 4 | 64 | Learn the rules | 1:00 |
| 2 | Twin Stars | 4 × 4 | 128 | Keep the big tile in a corner | 1:50 |
| 3 | Tiny Telescope | **3 × 3** | 64 | Very little room | 1:00 |
| 4 | Constellation | 4 × 4 | 256 | Build a "snake" of tiles | 3:20 |
| 5 | Asteroid Corners | 4 × 4 | 128 | Asteroids in two corners | 2:00 |
| 6 | Low on Fuel | 4 × 4 | 256 | Only **160 moves** | 3:20 |
| 7 | Wide Sky | **5 × 5** | 512 | Lots of room | 6:20 |
| 8 | Asteroid Field | 4 × 4 | 128 | Asteroids in the middle split rows and columns | 2:10 |
| 9 | Supernova | 4 × 4 | 1024 | A long journey (saved as you go) | 12:00 |
| 10 | The 2048 Galaxy | 4 × 4 | 2048 | The famous tile | 25:00 |

**Stars:** ★ for making the goal tile · ★ for not using Undo or Hint · ★ for beating the par time.
**Score:** the value of every tile you make by merging. The best score of each level is saved.

**Why stars aren't about moves:** every move adds about 2.2 to the total of all tiles on the board, so making a 256 always takes roughly 120–130 moves, however well you play. Skill shows in *not getting stuck*, and in speed.

**Endless:** a classic 4 × 4 game with no goal. Making 2048 earns a cheer, and then you keep going. Your best score and biggest tile are saved.

## ✨ Features

- A "Stardust Observatory" night sky with twinkling stars and a pink nebula
- Glowing tiles from violet stardust to a white supernova, each named after a body in space
- Tiles glide to their new cells, merged tiles pop, new tiles grow in, and big merges get a shout-out
- Swipe on phones, arrow keys or WASD on a keyboard
- Undo, an expectimax Hint, and auto-save with **Continue**
- Respects "reduce motion": no sliding, popping or bursts

## 📁 Files

```
12-2048/
├── index.html   HUD, the sky canvas, menu (Levels / Endless / Continue), level select, intro, result, help
├── style.css    "Stardust Observatory" theme: night sky, gold telescope brass, glowing panels
├── game.js      Slide and merge rules, animated tiles, levels, expectimax hint, drawing, swipes, saving
└── README.md
```

Progress is saved in `localStorage` under the key `retroverse:2048`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, endlessBest, endlessTile, soundOn, lastLevel, current }`.
`current` is the game in progress (board as numbers, score, moves, time), or `null`.

---

## 🧠 What this game teaches

### 1. One slide function for four directions

Writing "slide left", "slide right", "slide up" and "slide down" separately would mean four copies of tricky code. Instead, `lineIndices(size, dir)` lists each row or column **starting at the wall the tiles slide towards**:

```
left:  row 0 → [0, 1, 2, 3]       right: row 0 → [3, 2, 1, 0]
up:    col 0 → [0, 4, 8, 12]      down:  col 0 → [12, 8, 4, 0]
```

Now every direction is the same job: "slide this list towards its start". That job is done by one small function, `slideNumbers()`.

### 2. Merging only once

```js
function slideNumbers(values) {
  const tiles = values.filter(v => v > 0);        // close the gaps
  const out = [];
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === tiles[i + 1]) { out.push(tiles[i] * 2); i++; }   // merge, skip the partner
    else out.push(tiles[i]);
  }
  while (out.length < values.length) out.push(0);
  return out;
}
```

The `i++` is the important part: once two tiles merge, the partner is used up. So `2 2 2 2` becomes `4 4`, not `8`, and `4 4 8` becomes `8 8`, not `16`.

Asteroids split a line into separate stretches: tiles on one side can never reach the other.

### 3. Game logic first, animation second

The rules work on plain numbers (`moveValues`). The screen needs more: each tile must glide from its old cell to its new one. So on screen every tile is an **object with an id** that remembers where it came from:

```js
{ id: 17, value: 8, r: 0, c: 0, fromR: 0, fromC: 3 }
```

`moveTiles()` follows the same rules but moves the objects. When two tiles merge, both slide into the same cell as "ghosts" and a new, doubled tile pops up there. The board changes **instantly**; the drawing just catches up over 110 ms. The tests play 200 random boards through both functions and check they always agree.

### 4. Weighted random

New tiles are a 2 nine times out of ten and a 4 otherwise:

```js
const value = random() < 0.9 ? 2 : 4;
```

`random` is a variable that normally holds `Math.random`. The tests replace it with `() => 0` so tiles always appear in the same place, which makes the game **predictable to test**.

### 5. Is the game over?

The simplest correct answer: try all four moves on a copy of the board. If none of them changes anything, the game is over.

```js
const canMove = (board, size) => DIRS.some(dir => moveValues(board, size, dir).moved);
```

### 6. Expectimax: an AI for games with luck

Four in a Row's AI used **minimax**: it assumed the opponent always plays the move that is *worst* for us. In 2048 the "opponent" is luck, so the hint takes the **average** instead:

- For each of my moves (**max**),
- for every empty cell where a new tile could appear, and for a 2 (90%) or a 4 (10%) (**expected value**),
- look at my best next move and score the board.

Boards are scored by `boardScore()`: big tiles lined up in a "snake" starting from one corner, plus a bonus for every empty cell. In a test of 25 games, this two-move lookahead reached 512 in 24 of them, and 2048 in 5 out of 6 longer runs.

### 7. Swipes with Pointer Events

`pointerdown` remembers where the finger started; `pointerup` measures how far it went. If it moved less than 24 pixels it was a tap, not a swipe. Otherwise the bigger of the horizontal and vertical distance decides the direction. The same code works for a mouse.

### 8. Saving a game in progress

A level can take 25 minutes, so after every move the board (as numbers), score, moves and time are saved in `current`. When loading, `validSavedGame()` checks everything first: is the board the right size? Are the asteroids where the level says? Is every value a power of two? A broken save is simply ignored.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (73 checks, no console errors):

- [x] `slideNumbers`: merge once, close gaps, nearest-to-wall merges first
- [x] `moveValues` in all four directions, points, asteroids stop tiles and block merges
- [x] Game over only when no move changes the board
- [x] 200 random boards (3 × 3 to 5 × 5, with asteroids): animated tiles match the number rules; ids and ghosts
- [x] Spawning (2 or 4), never on an asteroid
- [x] Expectimax hint picks a working move, none when stuck
- [x] Arrow keys, WASD, swipes (and taps ignored), bump on a useless move, clock starts on the first move
- [x] Undo and Hint (and the help star), restart
- [x] Win, stuck and out-of-fuel results; stars, unlocking and saving
- [x] 3 × 3 board, asteroid corners, fuel limit
- [x] Saving and continuing a game in progress; broken saves ignored
- [x] Endless: 2048 celebration, best score, Game Over screen
- [x] Pause, hidden tab, `Esc` navigation, `M` sound, loading saved data (and broken data)

## 💡 Ideas to extend it

- A deeper expectimax with a **cache** of boards already scored
- A replay of your whole game, move by move (the undo stack already holds it)
- A "Fibonacci" variant where 1 + 2 = 3, 2 + 3 = 5, 3 + 5 = 8…
- A daily challenge with a seeded random number generator, so everyone gets the same tiles

---

**Next:** [13 · Word Search](../13-word-search/README.md) · **Previous:** [11 · Four in a Row](../11-four-in-a-row/README.md) · [Back to the collection](../../README.md)
