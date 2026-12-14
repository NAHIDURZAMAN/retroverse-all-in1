# 14 · Snakes and Ladders

> **Level:** ⭐⭐ Intermediate · **Genre:** Board game (dice race) · **Status:** ✅ Complete

Lead a jungle expedition to the top of the board! Race Coco the monkey, Kiki the parrot and Raja the tiger along a zig-zag path, climbing bamboo ladders and sliding down snakes. Ten levels go from a tiny 25-square path to the full 100-square Grand Jungle, adding new rules as they go: choose between two dice, land exactly on the finish, and collect leaf shields that block a snake bite.

![Snakes and Ladders gameplay](../../assets/screenshots/14-snakes-and-ladders.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

Everyone starts below square 1. On your turn, roll and move that many squares along the zig-zag path:

- Land at the foot of a **ladder** and you climb to its top.
- Land on a **snake's head** and you slide down to its tail.
- Roll a **6** and you roll again.
- The first explorer to reach the last square wins.

| Action | Mouse / Touch | Keyboard |
|---|---|---|
| Roll | **Roll** button | `Space` / `Enter` |
| Choose a die (two-dice levels) | Click / tap a die | `1` / `2` |
| See where a die would take you | Hover or focus it | `Tab` to it |

`P` pause · `R` restart · `F` fast speed · `Esc` back · `M` sound. The game pauses itself when you switch tabs.

## 🌴 Levels

| # | Name | Board | Rivals | New rule |
|---|---|---|---|---|
| 1 | Seedling Path | 5 × 5 | Coco | Learn the basics |
| 2 | Banana Grove | 6 × 6 | Coco | More snakes |
| 3 | Two Dice | 6 × 6 | Coco | **Roll two dice, choose one** |
| 4 | Monkey Business | 7 × 7 | Coco, Kiki | Three explorers |
| 5 | Exact Landing | 7 × 7 | Coco, Kiki | **Land exactly on the finish**; extra steps bounce back |
| 6 | Leaf Shields | 8 × 8 | Coco, Kiki (clever) | **Leaf shields** block one snake bite; rivals now think |
| 7 | Snake Swamp | 8 × 8 | Coco, Kiki (clever) | Six snakes, three ladders |
| 8 | Four Explorers | 10 × 10 | Coco, Kiki, Raja (clever) | The full 100 squares |
| 9 | Monsoon | 10 × 10 | all three (clever) | Exact finish + shields; a snake on 99! |
| 10 | The Grand Jungle | 10 × 10 | all three (clever) | Eleven snakes and every rule |

**Stars:** ★★★ for 1st place · ★★ for 2nd place (in a race of three or four) · ★ for finishing.
**Score:** 1000 / 600 / 400 / 250 points for 1st–4th place, plus a bonus for finishing in few turns, plus 25 per ladder climbed.

Dice are luck, so you won't win every race. That's why 2nd place still earns stars, and why each level unlocks the next as soon as you finish. **Choosing the right die** is where skill comes in (see *Probability* below).

## ✨ Features

- A "Jungle Expedition" look: a wooden-framed board, bamboo ladders, six colours of snakes with tongues and eyes, drifting leaves
- Explorer tokens with faces: your safari hat, Coco's ears, Kiki's beak, Raja's stripes
- Tokens hop square by square, climb ladders smoothly and slide down along the snake's curve
- "+12" and "−13" pop-ups show how far a ladder or snake moved you
- Two-dice levels show where **each** die would take you before you choose
- A **Fast** speed for impatient explorers (saved with your progress)
- The side panel moves below the board on phones; everything fits on one screen
- Respects "reduce motion": no hopping, no leaves, no confetti

## 📁 Files

```
14-snakes-and-ladders/
├── index.html   HUD, board canvas, side panel (explorers, dice, Roll), menus, level select, intro, result, help
├── style.css    "Jungle Expedition" theme: jungle background, wooden frame, parchment panels, CSS dice
├── game.js      Board maths, rules, the turn state machine, computer players, animation, saving
└── README.md
```

Progress is saved in `localStorage` under the key `retroverse:snakes-and-ladders`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn, fast, lastLevel }`.

---

## 🧠 What this game teaches

### 1. A zig-zag board: square number → row and column

The numbers run left to right on the bottom row, then right to left on the next, and so on. This pattern is called **boustrophedon** (Greek for "as the ox turns" when ploughing a field). It takes just three lines to turn a square number into a position:

```js
function squareToCell(square, size) {
  const index = square - 1;                 // count from 0
  const row = Math.floor(index / size);     // 0 = bottom row
  const along = index % size;               // how far along this row
  const col = row % 2 === 0 ? along : size - 1 - along;   // odd rows run backwards
  return { row: row, col: col };
}
```

On screen, row 0 is at the **bottom**, so the drawing code flips it: `y = (size - 1 - row) × cellSize`.

### 2. Lookup tables for snakes and ladders

The levels store snakes and ladders as pairs, `[from, to]`. When a level starts they become plain objects, so "is there a ladder here?" is one quick lookup instead of a search:

```js
state.jumps = buildLookup(level.ladders);   // { 3: 11, 8: 19 }
state.bites = buildLookup(level.snakes);    // { 17: 4, 23: 13 }

if (state.jumps[landed]) final = state.jumps[landed];
```

### 3. Rules that only predict

`moveResult(player, steps)` works out everything a move would do (the path, a bounce, a ladder, a snake, a shield) **without changing anything**. That lets us use one function for three jobs:

- making the real move,
- letting the clever computer players try both dice "in their head",
- showing you where each die would take you before you choose.

Functions like this, which only return an answer, are called **pure functions**. They're also the easiest code to test.

### 4. A turn as a state machine

Every turn walks through the same stages:

```
roll  →  rolling  →  (choose)  →  moving  →  wait  →  next player
  ↑                                            │
  └──────────── rolled a 6: same player ───────┘
```

`state.stage` says where we are, and each function checks it before doing anything. For example, `humanRoll()` does nothing unless the stage is `roll` and it's your turn. That's why clicking Roll twice, or pressing keys during a computer player's turn, can never break the game.

### 5. A pausable scheduler

The dice tumble, the token hops, the computer "thinks": all of these are timed steps. Every one goes through `schedule(fn, ms)`, which remembers the waiting step in `pending`. **Pause** cancels the timer but keeps the step; **Resume** starts it again. A plain `setTimeout` scattered around the code would keep running while the game is paused, and a computer player would move behind the pause screen.

The same function applies the **Fast** speed: every wait is multiplied by `state.speed`.

### 6. Keyframe animation

A move becomes a list of frames: one hop per square, then a straight climb up a ladder, or a slide down the snake's curve:

```js
frames = [ { type: 'hop', from: 23, to: 24, ms: 150 }, …,
           { type: 'curve', curve: snakeCurve(…), ms: 840 } ];
```

Each animation frame, `tokenPosition()` finds the frame we're in from the elapsed time and works out the token's position. Hops follow a `sin` curve for the jump height. A snake's body and the slide down it both use the same **cubic Bézier curve**, so the token follows the snake exactly.

### 7. Probability: why choosing a die matters

With one die, it's pure luck. With two dice to choose from, you can aim for ladders and dodge snakes. Before fixing the board layouts, a small simulation played each level 20,000 times, once with a player who always picks the better die and once with a player who picks at random:

| Level | Explorers | Picks the better die | Picks at random |
|---|---|---|---|
| 3 · Two Dice | 2 | 87% wins | 54% wins |
| 6 · Leaf Shields | 3 (clever rivals) | 40% | 8% |
| 10 · The Grand Jungle | 4 (clever rivals) | 28% | 3% |

Against clever rivals, a fair share is 33% (three explorers) or 25% (four). Thinking about your die brings you up to roughly that share; not thinking drops you close to zero. Even a perfect player still loses most four-player races, so 2nd place earns stars too.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (67 checks, no console errors). It loads the dice so every roll is known in advance:

- [x] The zig-zag numbering on every board size; every square has its own cell
- [x] Every level's data: ladders go up, snakes go down, no clashes, shields on free squares
- [x] `moveResult`: ladders, snakes, a big roll stopping on the finish, exact-landing bounces, shields, the shield limit; it changes nothing
- [x] Stars and score rules; clever computer players pick ladders and dodge snakes
- [x] A full game flow: your roll, a ladder, Coco's turn, a 6 with a snake and an extra roll
- [x] Winning (3 stars, unlock, save, result screen) and losing (2nd place, order shown, saved stars kept)
- [x] Two dice: choosing with keys, previews, the unused die dimmed; a bounce on the exact-landing level
- [x] Four explorers; finished explorers are skipped
- [x] Pause holds back the computer's turn and continues after Resume; hidden tab pauses
- [x] Fast speed (saved), `Esc` navigation, `M` sound, loading saved data (and broken data)

## 💡 Ideas to extend it

- A pass-and-play mode for 2–4 people on one screen
- A board editor: drag snakes and ladders to make your own jungle
- Special squares: a vine that swings you sideways, a river that carries you back

---

**Next:** [15 · Sudoku](../15-sudoku/README.md) · **Previous:** [13 · Word Search](../13-word-search/README.md) · [Back to the collection](../../README.md)
