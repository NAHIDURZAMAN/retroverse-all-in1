# 13 · Word Search

> **Level:** ⭐⭐ Intermediate · **Genre:** Word puzzle · **Status:** ✅ Complete

A naturalist has hidden the names of plants and animals in the pages of a field notebook. Find every word in the grid: across, down, diagonally, and on later pages even backwards. Ten pages go from an 8 × 8 garden to a 14 × 14 greenhouse, with secret words and a race against the rain along the way. A **Daily puzzle** gives everyone the same grid each day.

![Word Search gameplay](../../assets/screenshots/13-word-search.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

The words in the list are hidden in the grid in straight lines. Mark a word by going from its **first letter to its last** (either end first is fine). A found word gets a watercolour marker stroke and is crossed off the list.

| Action | Mouse / Touch | Keyboard |
|---|---|---|
| Mark a word | **Drag** from one end to the other | `←` `↑` `→` `↓` to the first letter, `Space`, move to the last letter, `Space` |
| Two-tap marking | **Tap** the first letter, then the last | none |
| Cancel a started word | none | `Esc` |
| Hint | **Hint** button | `H` |

`P` pause · `R` new puzzle · `Esc` back · `M` sound. The game pauses itself when you switch tabs.

- A drag snaps to the nearest straight line (across, down or diagonal), so it doesn't need to be perfect.
- A wrong selection flashes red and fades away. There's no penalty: just try again.
- **Hint** circles the first letter of a word you haven't found yet.
- Every time you play a level it draws a **new set of words** from that level's pool and builds a new grid.

## 🌿 Levels

| # | Name | Grid | Words | Directions | Twist |
|---|---|---|---|---|---|
| 1 | Garden Gate | 8 × 8 | 5 | → ↓ | Learn the rules |
| 2 | Fruit Orchard | 9 × 9 | 6 | → ↓ | |
| 3 | Birdwatching | 10 × 10 | 7 | → ↓ ↘ ↗ | Diagonals |
| 4 | Pond Life | 10 × 10 | 8 | → ↓ ↘ ↗ | |
| 5 | Weather Station | 11 × 11 | 8 | → ↓ ↘ ↗ ← | Backwards words |
| 6 | Insect Hotel | 11 × 11 | 9 | all 8 | Every direction |
| 7 | Forest Trail | 12 × 12 | 10 | all 8 | |
| 8 | Secret Seeds | 12 × 12 | 9 | all 8 | The list shows only the **first letter** and length |
| 9 | Speed Picking | 12 × 12 | 10 | all 8 | **4-minute** time limit |
| 10 | Grand Greenhouse | 14 × 14 | 14 | all 8 | The biggest page |

**Stars:** ★ for finding every word · ★ for using no hints · ★ for beating the par time (shown on the level intro).
**Score:** 100 per word and 10 per letter, plus 2 points for every second under par. Hints halve it.

**Daily puzzle:** a 12 × 12 grid with 10 words from all the levels, all 8 directions. It's the same for everyone on the same day, and your best time for today is saved.

## ✨ Features

- A "Field Notebook" look: kraft-paper desk, a cream squared page with paper fibres, typewriter letters, washi tape, watercolour marker strokes
- Each found word plays the next note of a pentatonic scale, so solving a page plays a little tune
- Leaves fly up from every word you find, and fall all over the page when you finish
- Drag, two-tap and full keyboard selection
- The word list sits beside the page on wide screens and below it on phones
- Respects "reduce motion": no leaves, no pulsing

## 📁 Files

```
13-word-search/
├── index.html   HUD, the notebook canvas, word list, menus, level select, intro, result, help
├── style.css    "Field Notebook" theme: kraft desk, paper cards, washi tape, typewriter type
├── game.js      Seeded random numbers, the puzzle generator, selecting, hints, drawing, input, saving
└── README.md
```

Progress is saved in `localStorage` under the key `retroverse:word-search`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, daily: { "2026-12-14": seconds, … }, soundOn, lastLevel }`.
Only the last 60 days of Daily times are kept.

---

## 🧠 What this game teaches

### 1. Directions as vectors

Each of the 8 directions is a pair `[dRow, dCol]`:

```js
const RIGHT = [0, 1], DOWN = [1, 0], DOWN_RIGHT = [1, 1], UP_RIGHT = [-1, 1];
const LEFT = [0, -1], UP = [-1, 0], UP_LEFT = [-1, -1], DOWN_LEFT = [1, -1];
```

The `i`-th letter of a word that starts at `(row, col)` is always at `(row + dRow × i, col + dCol × i)`. One loop can then place, check or read a word in **any** direction, and a level's difficulty is just which directions are in its list.

### 2. A puzzle generator

`generatePuzzle()` builds a fresh grid every time:

1. **Longest words first:** they're the hardest to fit, so they go in while the grid is still empty.
2. For each word, list every place and direction where it fits: inside the grid, and every cell either empty or already holding **the same letter** (`fitScore`).
3. Half the time, prefer the spots that **cross** another word. Shared letters make the puzzle denser and trickier.
4. Fill the empty cells with random letters (common letters like E and A appear more often).
5. **Check:** the random letters could accidentally spell a second copy of a word. `countWord()` reads the grid in all 8 directions, and if any word appears more than once, we throw the grid away and start again.

`chooseWords()` also avoids words hidden inside each other (ANT inside MANTIS), since those could never appear exactly once.

### 3. Seeded random numbers

`Math.random()` gives different numbers every time. For the **Daily puzzle**, everyone must get the same grid. A *seeded* generator gives the same sequence for the same starting number (the "seed"):

```js
function makeRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

This is **mulberry32**, a tiny, well-known generator. The seed comes from the date: `seedFromText('daily 2026-12-14')` turns the text into a number with a simple hash (FNV-1a). The generator, the word choice and the shuffle all take the random source as a parameter, so the same code makes both random levels and the repeatable Daily puzzle. The tests use seeds too, so they check the same 120 puzzles every run.

### 4. Snapping a drag to 8 directions

While you drag, the pointer is rarely exactly on a straight line. `snapEnd()` measures the angle from the first letter with `Math.atan2`, rounds it to the nearest 45°, and turns it back into a step:

```js
const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
const stepC = Math.round(Math.cos(angle));   // -1, 0 or 1
const stepR = Math.round(Math.sin(angle));
```

The length is the distance in cells along that direction, shortened if it would leave the grid.

### 5. Three ways in, one way out

Dragging, two taps, and the keyboard all end in the same function, `trySelection(a, b)`. It accepts a selection if `a` and `b` are a word's two ends, **in either order**, so a word selected backwards still counts. Comparing **positions** (not letters) means you can never "find" a word somewhere it wasn't placed.

### 6. The DOM and the canvas, side by side

The grid is drawn on a canvas, but the word list is ordinary HTML (`<ul>`). Text in the DOM is easy to style, wraps by itself on small screens, and screen readers can read it (`aria-live` announces changes). When a word is found, its list item gets the same marker colour through a CSS variable: `li.style.setProperty('--mark', colour)`.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (63 checks, no console errors):

- [x] Seeded random numbers: same seed, same sequence; dates give stable seeds
- [x] `cellsBetween`, `chooseWords` (no hidden words, no words longer than the grid), `countWord` in every direction
- [x] Every level generated with 12 seeds: right word count, letters in place, allowed directions only, every word exactly once
- [x] The Daily puzzle is the same on the same day and different on another day
- [x] Selecting forwards and backwards, wrong and crooked selections
- [x] Drag with snapping, two-tap selection, keyboard selection, `Esc` cancels
- [x] Hint, win with stars, score, unlocking, saving, result screen
- [x] Secret Seeds shows first letters only; Speed Picking's time limit and the missed-word reveal
- [x] Daily mode: best time saved and shown
- [x] Pause, hidden tab, `Esc` navigation, `M` sound, loading saved data (and broken data)

## 💡 Ideas to extend it

- A "make your own puzzle" page: type words, get a printable grid
- Hidden-message mode: the leftover letters spell a secret sentence when every word is found
- Themed word packs in other languages (with the Bangla alphabet as a big challenge)

---

**Next:** [14 · Snakes and Ladders](../14-snakes-and-ladders/README.md) · **Previous:** [12 · 2048](../12-2048/README.md) · [Back to the collection](../../README.md)
