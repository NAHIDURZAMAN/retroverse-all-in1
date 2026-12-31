# 08 · Hangman

> **Level:** ⭐ Beginner · **Genre:** Word puzzle · **Status:** ✅ Complete

A friendly chalkboard Hangman with no gallows. Pip the explorer floats in a basket under a bunch of balloons. Every wrong letter pops one. Solve the word and Pip floats away happily. Pop them all and Pip opens a parachute and drifts down to the grass.

![Hangman gameplay](../../assets/screenshots/08-hangman.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

A word is hidden on the board, one chalk line per letter. Guess letters one at a time:

- A **right** letter is written in **every** place it appears (BANANA shows all three A's at once).
- A **wrong** letter pops one of Pip's balloons.
- Spaces in two-word answers (TABLE TENNIS) are shown from the start.
- Solve **every word** of a level (3 to 5) to clear it and unlock the next one. Run out of balloons on any word and the level is over.
- **Hint:** reveals one hidden letter, but costs 30 points. Most levels give 1–2 hints per word.

| Action | Mouse | Touch | Keyboard |
|---|---|---|---|
| Guess a letter | Click a key | Tap a key | `A`–`Z` |
| Hint | **Hint** button | Tap **Hint** | `1` or `?` |
| Pause / resume | **Pause** button | Tap **Pause** | `Space` |
| Play / next level | Buttons | Tap | `Enter` |
| Restart / retry | **Restart** button | Tap | `R` (while paused or on the result screen) |
| Level select | **Levels** button | Tap | `L` (while paused or on the result screen) |
| Menu | **Menu** button | Tap | `Esc` |
| Sound on/off | **Sound** button | Tap | `0` |

Letter keys are guesses, so the usual `P` / `R` / `M` shortcuts of the other games are replaced by `Space`, `R` and `L` only while paused, and `0` for sound. The game pauses itself when you switch tabs.

**Scoring:** +10 for every place a right letter appears, +50 for solving a word, +20 for every balloon still flying, −30 per hint.

**Stars** count the wrong guesses across all the words of the level: 0–2 wrong = ⭐⭐⭐, 3–6 = ⭐⭐, more = ⭐.

## 🗺️ Levels

| # | Category | Balloons | Hints per word | Notes |
|---|---|---|---|---|
| 1 | Fruits | 8 | 2 | Short words only (up to 6 letters) |
| 2 | Animals | 8 | 2 | Up to 8 letters |
| 3 | Colours & Shapes | 8 | 2 | |
| 4 | Sports | 7 | 2 | First two-word answers |
| 5 | Bangladesh | 7 | 1 | Cities, rivers, food: DHAKA, PADMA, FUCHKA, SUNDARBANS… |
| 6 | Countries | 7 | 1 | |
| 7 | Space | 6 | 1 | |
| 8 | Jobs | 6 | 1 | |
| 9 | Science | 6 | 1 | Only words of 6+ letters |
| 10 | Tricky Words | 5 | 1 | RHYTHM, FJORD, SPHINX, XYLOPHONE… |

### Levels 11 to 50

The level screen groups all 50 levels in eight tiers: Beginner (1-6), Easy (7-12), Normal (13-18), Advanced (19-25), Expert (26-31), Master (32-37), Challenge (38-44) and Ultimate (45-50). Later levels add new word lists (birds, food, school, weather, body, transport, music, sayings, riddles) and mix these rules, always written in chalk above the word:

| Rule | What happens |
|---|---|
| Spell in order | The letters are shown jumbled; guess them from left to right |
| One copy | A guess writes only the first hidden copy |
| Marathon | Balloons are not refilled between words |
| Vowel limit | Only a few vowel guesses per word |
| Jinx | Marked letters pop two balloons when they miss |
| Crow | Pecks a balloon every few guesses |
| Parrot | Writes a letter after your miss; if it finishes the word, you lose |
| Timer | Seconds per word |
| Mystery | The category is hidden |
| Vanishing chalk, forgetful board, wandering keys | Letters fade, misses aren't marked, keys move |

Every category has 20+ words. Words come out of a shuffled "bag", so you see every word of a level before any word repeats. Progress (unlocked levels, stars, best score per level) is saved on your device.

## ✨ Features

- Chalk drawing: every line is drawn twice, the second stroke thinner and slightly shifted, like real chalk
- Balloons sway and bob; a pop bursts into coloured chalk dust with a "POP!"; Pip rises in at the start of each word and floats off when it's solved
- Losing is gentle: a striped parachute opens and Pip lands on the grass; the letters you missed appear in red
- On-screen keyboard: used letters turn green (right) or red and crossed out (wrong); repeating a letter shakes its key and costs nothing
- Long words shrink to fit the board; the keyboard wraps to 3 rows on phones
- Level select with locks and stars, an animated results screen with "New best!"
- Sound effects made in code with the Web Audio API; respects "reduce motion"

## 📁 Files

```
08-hangman/
├── index.html   Status line, scene canvas, word, keyboard, menus, help
├── style.css    "Chalkboard" theme: green board, wooden frame, chalk tray, pennant title
├── game.js      Word lists, guessing rules, levels and saving, chalk drawing, input, sound
└── README.md
```

---

## 🧠 What this game teaches

### 1. Strings are lists of characters

A word is a string, and you can loop over it like an array. Counting how often a letter appears:

```js
function countLetter(word, letter) {
  let count = 0;
  for (const char of word) {
    if (char === letter) count++;
  }
  return count;
}
```

Guesses are made upper case with `toUpperCase()`, so `a` and `A` are the same guess. `"TABLE TENNIS".split(' ')` gives the separate words, which keeps a word from breaking across two lines on the board.

### 2. A `Set` remembers the guessed letters

A `Set` is a collection where every value appears only once. It's perfect for "which letters have I tried?":

```js
state.guessed = new Set();
state.guessed.add('A');
state.guessed.has('A');   // true: no need to search an array
```

The word on the board is just the word with every unguessed letter replaced by a blank, and the word is solved when every letter is in the set.

### 3. Filtering key presses

The whole keyboard sends `keydown` events, but only single letters are guesses. A regular expression checks that:

```js
if (/^[a-z]$/i.test(event.key)) guessLetter(event.key);
```

`Shift`, `Tab`, `F5`, digits, `é` and shortcuts like `Ctrl+B` don't match, so they're ignored (`event.key` is `"Shift"` or `"F5"` for those keys: more than one character).

### 4. Building the on-screen keyboard from code

26 buttons aren't typed by hand in the HTML. A loop creates them:

```js
for (const letter of ALPHABET) {
  const key = document.createElement('button');
  key.textContent = letter;
  key.addEventListener('click', function () { guessLetter(letter); });
  keyboardEl.appendChild(key);
}
```

After every guess, `updateKeyboard()` disables used keys and adds a `right` or `wrong` CSS class. The look lives in CSS, the rules live in JavaScript.

### 5. Random words without repeats: a shuffled bag

Picking with `Math.random()` each time can give the same word twice in a row. Instead, each level has a **bag**: the word list shuffled with Fisher–Yates. Words are taken out one by one with `pop()`. When the bag is empty, it's refilled and shuffled again. You see every word once before any repeats.

### 6. Animation by "tweening"

Pip rising, floating away and parachuting down are all **tweens**: a value moves from A to B over a set time. The scene stores when the current move started, and each frame works out how far along it is:

```js
const p = (now - scene.modeAt) / duration;   // 0 → 1
y = startY + (endY - startY) * easeInOut(p);
```

The **easing** functions bend that straight line, so movements start slowly and settle softly instead of moving at one robotic speed.

### 7. Levels, stars and saved progress

All 50 levels are one array of objects (`{ name, list, balloons, hints }` plus optional rules). Adding a level means adding one line. Progress is saved in the format every RetroVerse game shares:

```js
{ version: 1, unlocked: 3, levels: { "1": { stars: 3, best: 720 } }, soundOn: true }
```

The saved data is checked when it's loaded (numbers in range, levels that exist), so broken or old data can never crash the game.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (58 checks, no console errors):

- [x] Word lists: only A–Z and spaces, no duplicates, 15+ words per category, every level has enough words
- [x] Word bag: 3 different words per level, every word once before any repeat
- [x] Right guesses reveal every copy; lower case counts; repeats change nothing
- [x] Digits, symbols, accents, multi-character input, Shift, Tab, F5 and Ctrl shortcuts are ignored
- [x] Wrong guesses pop balloons; running out ends the level and shows the missed letters
- [x] Physical keyboard and on-screen keyboard both guess; keys turn green / red and disable
- [x] Hints reveal a letter, cost points, run out, and can solve a word
- [x] Scoring, star rules, level unlock, locked levels can't start, "New best!", result buttons
- [x] Pause blocks guessing; Space / Esc / Enter / R / L / 0 shortcuts; auto-pause on tab hide
- [x] Saving and loading progress, broken saved data doesn't crash, long words shrink to fit

## 💡 Ideas to extend it

- A two-player mode: one player types a secret word, the other guesses
- A Bangla word mode with a Bangla on-screen keyboard
- A daily word that's the same for everyone, for sharing scores

---

**Next:** [09 · Tower of Hanoi](../09-tower-of-hanoi/README.md) · **Previous:** [07 · Memory Match](../07-memory-match/README.md) · [Back to the collection](../../README.md)
