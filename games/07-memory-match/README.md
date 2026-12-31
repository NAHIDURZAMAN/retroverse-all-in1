# 07 · Memory Match

> **Level:** ⭐ Beginner · **Genre:** Memory / card puzzle · **Status:** ✅ Complete

Midnight in the Enchanted Library. Every spell card on the reading table has a twin hidden somewhere among the others. Flip two at a time, remember what you saw, and find every pair across 50 chapters.

![Memory Match gameplay](../../assets/screenshots/07-memory-match.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

All cards start face down. Flip one card, then a second:

- If the two symbols **match**, both cards stay open.
- If they **don't**, they turn back over after a moment, so remember where everything was!

Flipping two cards counts as **one move**. Clear the board in as few moves as you can. Matching pairs one after another builds a **combo** for bonus points. The clock starts on your first flip.

| Action | Mouse | Touch | Keyboard |
|---|---|---|---|
| Flip a card | Click it | Tap it | `Enter` / `Space` on the gold focus ring |
| Move the focus ring | none | none | `←` `↑` `→` `↓` / `WASD` |
| Pause / resume | **Pause** button | **Pause** button | `P` |
| Restart the level | **Restart** button | **Restart** button | `R` |

`Esc` goes one screen back (game → chapters → title) · `M` sound on/off. The game pauses itself when you switch tabs, and the pause screen hides the cards, so no peeking!

## 📖 Levels

Level 1 is open. Clearing a chapter unlocks the next one. Your best stars and score are saved for every chapter.

| # | Chapter | Cards | Twist | 3★ moves | 2★ moves |
|---|---|---|---|---|---|
| 1 | First Page | 6 | none | ≤ 5 | ≤ 8 |
| 2 | Dusty Shelves | 12 | none | ≤ 11 | ≤ 16 |
| 3 | Reading Room | 16 | none | ≤ 14 | ≤ 21 |
| 4 | Glimpse of Ink | 20 | **Peek:** every card is shown for 2.6 s at the start | ≤ 18 | ≤ 26 |
| 5 | Counted Steps | 20 | **Move limit:** 24 moves | ≤ 18 | ≤ 26 |
| 6 | The Long Aisle | 24 | none | ≤ 22 | ≤ 31 |
| 7 | Burning Candle | 24 | **Timed:** 75 s | ≤ 22 | ≤ 31 |
| 8 | Owl's Glance | 30 | **Peek:** 3.2 s | ≤ 27 | ≤ 39 |
| 9 | Restless Books | 30 | **Restless:** the face-down cards swap places after every 3 misses | ≤ 27 | ≤ 39 |
| 10 | Grand Archive | 36 | none | ≤ 32 | ≤ 47 |
| 11 | Midnight Bell | 36 | **Timed** 150 s and **move limit** 48 | ≤ 32 | ≤ 47 |
| 12 | Forbidden Wing | 36 | **Restless** (every 4 misses) and **timed** 200 s | ≤ 32 | ≤ 47 |

### Chapters 13 to 50

The level screen groups the 50 chapters in eight tiers: Beginner (1-6), Easy (7-12), Normal (13-18), Advanced (19-25), Expert (26-31), Master (32-37), Challenge (38-44) and Ultimate (45-50). Later chapters mix these rules:

| Rule | What happens |
|---|---|
| Triples | Cards come in threes |
| Shaped tables | Diamond, ring, cross, pyramid, heart, towers, hourglass, stairs and more |
| Inkblots | Cursed cards with no twin; touching one costs 2 moves |
| Chains | Some sets can't be turned until you find enough others |
| Order | Sets must be collected in the order shown above the cards |
| Hunt | Only the marked pairs have to be found |
| Two inks | Symbol and ink colour must both match |
| Swaps / Walk | Hidden cards trade places or step along, with a glow that shows where |
| Fragile | Too many misses closes the chapter |
| Duel | A ghost takes turns with you; finish with more pairs |

- **Stars:** 3 stars for at most *pairs × 1.8* moves, 2 stars for at most *pairs × 2.6*, otherwise 1 star. On timed chapters you also need time left: 40 % of the candle for 3 stars, 15 % for 2.
- **Score:** 100 per pair, +50 for every step of a combo (2nd match in a row +50, 3rd +100, …), a time bonus of 10 points per second under par, and 25 points for every move you didn't use on move-limit chapters.
- Run out of moves or time and the chapter closes: every card is shown so you can see where they were, then you can retry.

## ✨ Features

- Cards turn over in real 3D (CSS transforms) and lift slightly when you hover over them
- 18 hand-drawn SVG spell symbols: moons, potions, owls, keys, crystals, hourglasses…
- A wrong pair shakes, a match glows gold and shows floating "+150 combo ×2" text, and clearing a chapter sets off a burst of sparkles
- Level intros explain each chapter's twist and the moves needed for 3 stars
- The grid fits any screen, and turns upright on tall phone screens (6 × 4 becomes 4 × 6) so the cards stay big
- Candle embers drift up the page; the clock turns into a burning "Candle" countdown on timed chapters
- Synthesized sound effects (page flips, chimes, a shuffle whoosh), honours "reduce motion"
- Progress, stars, best scores and the sound setting are saved in `localStorage`

## 📁 Files

```
07-memory-match/
├── index.html   Status bar, card table, title / chapters / intro / pause / results screens, help
├── style.css    "Enchanted Library" theme: midnight purple, gold foil, 3D card flips, embers
├── game.js      Deck and shuffle, the two-card state machine, twists, clock, sound, layout, saving
└── README.md
```

---

## 🧠 What this game teaches

### 1. Building the page from data (no canvas this time)

Every card is a real HTML element, created by JavaScript from the `state.cards` array:

```js
cardElements = state.cards.map(function (card, index) {
  const element = createCardElement(index);   // <div class="card"> with a back and a front
  board.appendChild(element);
  return element;
});
```

The **data** (`{ symbol, faceUp, matched }`) is the truth. `updateCard(index)` makes the element match it by toggling CSS classes such as `flipped` and `matched`. The game rules never touch the page directly; they change the data and ask for an update. Keeping data and drawing apart is the same idea as in the canvas games.

### 2. CSS 3D transforms: how a card turns over

Each card has two faces stacked on top of each other inside a `.card-inner` box:

```css
.card        { perspective: 900px; }              /* the "camera" distance */
.card-inner  { transition: transform 0.45s; transform-style: preserve-3d; }
.card.flipped .card-inner { transform: rotateY(180deg); }
.card-face   { backface-visibility: hidden; }     /* a face pointing away is invisible */
.card-front  { transform: rotateY(180deg); }      /* starts turned away */
```

Adding the class `flipped` rotates the whole box half a turn. The back turns away (and disappears), and the front turns towards you. `perspective` makes the near edge look bigger while it turns, which is what makes it look 3D instead of just squashed.

### 3. A fair shuffle (Fisher–Yates) and a deck of pairs

`createDeck(pairs)` shuffles the 18 symbols, takes the first `pairs` of them, puts each one in the deck **twice**, and shuffles the deck:

```js
for (let i = list.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [list[i], list[j]] = [list[j], list[i]];
}
```

The tests deal 320 decks and check that every chosen symbol appears exactly twice, and that the shuffle puts each item first equally often.

### 4. A small state machine with a lock

A move has three stages, and `flipCard()` checks which one it's in:

```
no card picked         → this card becomes firstPick
one card picked        → compare the two: match → keep them open
                                          miss  → locked = true, turn back after 850 ms
a wrong pair showing   → locked: ignore every click
```

Without the **lock**, a fast player could flip a third card while the wrong pair is still showing, and the game would lose track of which cards to turn back. Pausing during that moment turns the wrong pair over first, so the state is always clean.

### 5. setTimeout for delays, timestamps for the clock

Short one-off delays (turning a wrong pair back, the peek, the pause before the results) use `setTimeout`, and every timer is cancelled when you restart or leave a level, so an old timer can never fire into a new game. The clock doesn't count ticks. It remembers **when** it started: `elapsed = elapsedBefore + (performance.now() − startTime)`. Pausing adds the running time to `elapsedBefore`, and resuming sets a new `startTime`.

### 6. Fitting a grid to any screen

`fitBoard()` measures the free space, turns the grid upright if the screen is tall (`portrait = height > width × 1.05`), and picks the biggest card size that fits both ways while keeping the tarot-card shape (width ÷ height = 0.74):

```js
const byWidth  = (width  - gap * (cols - 1)) / cols;
const byHeight = ((height - gap * (rows - 1)) / rows) * ASPECT;
const cardW = Math.floor(Math.max(34, Math.min(byWidth, byHeight, 128)));
```

The result goes into CSS variables (`--cols`, `--card-w`, `--card-h`), and a CSS grid does the rest. It runs again on every window resize.

### 7. One listener for many cards (event delegation)

Instead of 36 click listeners, the board has one. `event.target.closest('.card')` finds which card was clicked, and its `data-index` attribute says which item of `state.cards` it is. Cards can be thrown away and rebuilt for every level without adding or removing listeners.

### 8. Levels, stars and saved progress

Each level is one object in the `LEVELS` array: its size plus optional twists (`peekMs`, `moveLimit`, `timeLimit`, `shuffleEvery`). The rules simply check whether a twist is present, so a new level is one new line. Progress is saved as JSON under the key `retroverse:memory-match`:

```json
{ "version": 1, "unlocked": 4, "levels": { "1": { "stars": 3, "best": 1240 } }, "soundOn": true }
```

Broken or missing data is ignored safely (`try`/`catch`), and the `version` number lets the format change later without losing anyone's progress.

---

## ✅ Testing checklist

Automated test script run in real Chrome and Firefox (Chrome; no console errors):

- [x] Title screen, level select with locks, locked tiles can't be opened, intro deals a face-down deck
- [x] 18 symbols draw; 50 levels that hold whole sets; a robot with only a player's knowledge wins each one; the shuffle is fair; 320 decks all hold exact pairs
- [x] First flip starts the clock; a face-up or matched card can't be flipped again; matches stay open
- [x] Mismatches lock the board, block a third card, turn back over and unlock; combos build and reset
- [x] Peek shows every card and blocks flipping until it ends; move limits and the candle end the level
- [x] Restless chapters swap only the face-down cards and keep every pair intact
- [x] Stars and bonuses follow the rules; best stars and scores are kept; the next level unlocks
- [x] Results screen buttons: Next level, Retry, Levels, Menu; "New best!" only when beaten
- [x] Pause hides the cards, freezes the clock and blocks flipping; hiding the tab pauses automatically
- [x] Keyboard focus ring, Enter/Space flip, R restart, Esc back, M sound (saved)
- [x] Saved progress loads, broken data is ignored, and the 6 × 6 grid fits the screen

## 💡 Ideas to extend it

- A two-player mode taking turns, where a match earns another turn
- A "zen" mode with no stars or clock, just relaxing card flipping
- Matching pairs that aren't identical: a key and its lock, a moon and a star (associations instead of copies)

---

**Next:** [08 · Hangman](../08-hangman/README.md) · **Previous:** [06 · Rock Paper Scissors](../06-rock-paper-scissors/README.md) · [Back to the collection](../../README.md)
