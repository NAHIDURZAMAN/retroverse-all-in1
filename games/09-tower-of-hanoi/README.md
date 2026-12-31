# 09 · Tower of Hanoi

> **Level:** ⭐⭐ Intermediate · **Genre:** Logic puzzle · **Status:** ✅ Complete

Move the sacred stone tower of the Jade Temple to the Goal peg, one disc at a time, without ever putting a bigger disc on a smaller one. Fifty levels in 8 tiers (Beginner to Ultimate) take you from 3 discs to temples with four pegs, one-way paths, stone discs and more.

![Tower of Hanoi gameplay](../../assets/screenshots/09-tower-of-hanoi.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

There are three pegs and a tower of discs. Move the whole tower to the peg marked **GOAL**. The temple's rules:

1. Move **one disc at a time**.
2. Only the **top** disc of a peg can move.
3. A disc may **never rest on a smaller disc**.

The **Fewest** counter shows the smallest number of moves that can solve the level. Match it for three stars.

| Action | Mouse | Touch | Keyboard |
|---|---|---|---|
| Lift a disc | Click a peg | Tap a peg | `1` `2` `3`, or `←` `→` then `Space` / `Enter` / `↑` |
| Drop it | Click another peg | Tap another peg | `1` `2` `3`, or `←` `→` then `Space` / `Enter` / `↓` |
| Drag and drop | Drag the top disc | Drag with a finger | none |
| Put it back | Click the same peg | Tap the same peg | The same key again |
| Undo | **Undo** button | **Undo** button | `U` or `Ctrl` + `Z` |
| Show me the way | **Show me** button | **Show me** button | `H` |

`P` pause · `R` restart · `Esc` back · `M` sound. The game pauses itself when you switch tabs.

- An **illegal move** makes the temple shake and the peg flash red, and the disc glides home.
- When a disc is lifted, the pegs it may legally land on glow with a soft jade beam.
- **Undo** takes back your last move, but it still counts as a move: the monks saw it!
- **Show me** solves the level from wherever you are, move by move. You can take over at any time. It costs a star.
- After a level, **Watch the solution** replays the perfect solution while a banner shows the recursion working (see below).

## 🏯 Levels

| # | Name | Discs | Goal | Fewest moves | Twist |
|---|---|---|---|---|---|
| 1 | First Steps | 3 | C | 7 | Learn the rules |
| 2 | Four Stones | 4 | C | 15 | Watch the smallest disc |
| 3 | Lantern Path | 5 | C | 31 | Odd discs: the smallest goes straight to the Goal first |
| 4 | The Middle Shrine | 5 | **B** | 31 | The Goal is the middle peg |
| 5 | Six Moons | 6 | C | 63 | Even discs: the smallest goes to the spare peg first |
| 6 | Scattered Stones | 5 | C | 29 | Starts from a scrambled position |
| 7 | Seven Gates | 7 | C | 127 | A long, rhythmic climb |
| 8 | The Monk's Vow | 6 | C | 63 | Only 5 spare moves allowed, or the vow is broken |
| 9 | Temple in Ruins | 7 | **B** | 82 | Scrambled, and the Goal is the middle peg |
| 10 | The Grand Tower | 8 | C | 255 | The great tower |

**Levels 11–50** add new rules, alone and combined: four pegs; neighbouring pegs only; one-way (circular) moves; sealed paths; pegs that hold only a few discs; pegs a certain disc may never touch; stone discs that cannot move; mixed goals shown as outlines; move limits and time limits. Each level lists its rules on its intro screen and under the status bar.

The level screen groups them as Beginner 1–6, Easy 7–12, Normal 13–18, Advanced 19–25, Expert 26–31, Master 32–37, Challenge 38–44 and Ultimate 45–50. Levels with extra rules are solved by a breadth-first search (`searchSolve`), which also powers **Show me** there.

**Stars:** ★★★ for the fewest possible moves · ★★ for a few extra moves (up to 25% more, at least 2) · ★ for any finish. Using **Show me** caps a level at ★★, and letting it make the final move gives ★.
**Score:** 100 per disc, up to 500 for using few moves, up to 300 for speed (halved if you used **Show me**).

Level 1 is open, and finishing a level unlocks the next. Stars and best scores are saved on your device.

## ✨ Features

- A calm "Jade Temple" scene: misty mountains, a full moon, swaying paper lanterns, carved stone pegs, and glossy jade, amber and gold discs
- Discs lift, glide and land along a smooth eased path. Sky lanterns float up when you win
- Click-to-lift, drag-and-drop and full keyboard play, with a visible peg cursor for the keyboard
- Undo, "Show me" hints and an animated replay that shows the recursion stack
- A taller temple layout on phones, so even the 8-disc tower fits a narrow screen
- Respects "reduce motion": no shaking, no bobbing, instant moves

## 📁 Files

```
09-tower-of-hanoi/
├── index.html   HUD, temple canvas, menus, level select, intro, result, demo banner, help
├── style.css    "Jade Temple" theme: mist, carved panels, gold serif titles, level tiles
├── game.js      Levels, recursive and search solvers, rules, undo, demo, drawing, input, saving
└── README.md
```

Progress is saved in `localStorage` under the key `retroverse:tower-of-hanoi`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn, lastLevel }`.

---

## 🧠 What this game teaches

### 1. Recursion: a function that calls itself

The whole puzzle is solved by three lines. To move a tower of `n` discs from `from` to `to`:

```js
function hanoi(n, from, to, spare, moves) {
  if (n === 0) return moves;              // base case: no discs, no moves
  hanoi(n - 1, from, spare, to, moves);   // 1. move the smaller discs out of the way
  moves.push([from, to]);                 // 2. move the biggest disc
  hanoi(n - 1, spare, to, from, moves);   // 3. move the smaller discs back on top
  return moves;
}
```

Steps 1 and 3 are **the same puzzle, only smaller**, so the function calls itself to do them. Every recursive function needs two things:

- a **base case** that stops it (`n === 0`: nothing to move), and
- a **smaller step** that gets closer to the base case (`n − 1` discs).

You don't have to imagine every move. Just trust that "move `n − 1` discs" works, and the rest follows. That trust is the heart of recursive thinking.

### 2. Why every disc doubles the work: 2ⁿ − 1

Moving `n` discs takes "move `n − 1`", plus 1, plus "move `n − 1`" again:

```
moves(n) = 2 × moves(n − 1) + 1      moves(1) = 1
→ 1, 3, 7, 15, 31, 63, 127, 255 …   = 2ⁿ − 1
```

Each new disc **doubles** the work. That's exponential growth. The legend of the temple monks moving 64 discs would take 2⁶⁴ − 1 ≈ 18 quintillion moves: at one move per second, about 585 billion years.

### 3. Stacks: push and pop

Each peg is an array used as a **stack**. We only ever touch the top:

```js
const disc = state.pegs[from].pop();   // take the top disc
state.pegs[to].push(disc);             // put it on top of another peg
```

The rules check also only needs the top: `topDisc(to) === 0 || topDisc(to) > topDisc(from)`. Stacks appear everywhere in programming: the browser's Back button, undo history, and the **call stack** that makes recursion work.

### 4. Undo: a history stack

Every move is pushed onto `state.history`. Undo pops the last one and moves the disc back the other way. **Last in, first out**: exactly what a stack does.

```js
const last = state.history.pop();
moveDisc(last.to, last.from);
```

### 5. Solving from any position

Scrambled levels and "Show me" need a solver that starts from **any** legal position. It uses the same recursive idea, but looks at the **biggest** disc first:

- If the biggest disc is already on the goal, ignore it and solve the smaller ones.
- If not, gather all the smaller discs on the spare peg (recursion!), move the big disc, then bring the smaller ones on top (recursion again).

Counting instead of listing gives the fewest moves directly: a disc `k` that has to move costs 2^(k−1) moves (`minMovesFrom`). The tests check this against the full solver on 150 random positions.

### 6. Seeing the call stack

While the solver runs, it keeps its own list of the calls in progress (`stack.push(…)` when a call starts, `stack.pop()` when it ends). Each move remembers a copy, so **Watch the solution** can show the recursion depth at every step:

```
move(discs 1–5 → C)
  move(discs 1–4 → B)
    move(discs 1–3 → C)
      → disc 3: A → C
```

This is what a debugger shows you as the "call stack".

### 7. Drag and drop with Pointer Events

One set of events covers mouse, pen and touch:

- `pointerdown` remembers the press, and `setPointerCapture` keeps the events coming even if the finger leaves the canvas.
- `pointermove` turns the press into a **drag** once it moves more than 8 pixels (so a shaky tap is still a tap).
- `pointerup` either drops the dragged disc or treats the press as a click on a peg.

Clicks, taps and the `1` `2` `3` keys all end up in the same function, `tapPeg(peg)`, so every input follows exactly the same rules.

### 8. Animation with easing along a path

A moving disc follows three straight lines: **up**, **across**, **down**. Every frame we work out how far along the whole path it should be, using an easing curve so it starts slowly, speeds up and lands gently:

```js
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
```

The game rules don't wait for the animation: the disc is already on its new peg in `state.pegs`, and the drawing just catches up. Keeping **logic** and **drawing** separate like this makes the game easy to test.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (84 checks in Chrome, no console errors):

- [x] A robot wins all 50 levels in the fewest moves through the real rules, checked by an independent referee
- [x] Recursive solver: exactly 2ⁿ − 1 legal moves for 1–10 discs
- [x] Every level, including scrambled starts and the middle goal, solved legally in the fewest moves
- [x] 150 random positions: `solveFrom` is legal and matches `minMovesFrom`
- [x] Rules: empty peg, same peg, bigger on smaller refused; illegal moves flash and shake
- [x] Undo (button, `U`, `Ctrl`+`Z`), restart, move counting, clock starts on the first move
- [x] Keyboard `1` `2` `3`, arrows + `Space`; click to lift and drop; drag and drop (legal and refused)
- [x] Pause blocks moves and freezes time; hiding the tab pauses; Resume button
- [x] Stars and score rules; winning unlocks the next level; progress saved in the right format
- [x] Result screen (stars, New best!, Next level); Watch the solution shows the recursion stack
- [x] "Show me" finishes the level with 1 star; the move limit fails a level; `R` retries
- [x] Level select locks and stars, `Esc` navigation, `M` sound, loading saved data (and broken data)

## 💡 Ideas to extend it

- A **four-peg** mode (the "Reve's puzzle"), where the fewest number of moves is still an open research question
- A "speed run" mode against a ghost of your best attempt
- Let the player choose any disc count from 1 to 12

---

**Next:** [10 · Whack-a-Mole](../10-whack-a-mole/README.md) · **Previous:** [08 · Hangman](../08-hangman/README.md) · [Back to the collection](../../README.md)
