# 38 · Silkweaver

> **Level:** ⭐⭐⭐ · **Genre:** Card patience · **Style:** Plum silk and dew at dusk · **Status:** ✅ Complete

Spider solitaire on a dewy web. Line cards up from high to low; a complete run in one suit leaves the table. Weaver the spider watches from a thread.

![Silkweaver gameplay](../../assets/screenshots/38-silkweaver.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in current desktop and phone browsers.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move cards | `←` `→` `↑` `↓`, then `Space` / `Enter` | Drag, or tap the card and then the target |
| Send a card on quickly | `F` | Tap the card twice |
| Draw / deal | `D` | Tap the pile |
| Undo | `U` or `Z` | Undo button |
| Hint | `H` | Hint button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Any card may go on a card **one rank higher**, but only a run of **one suit** can move together.
- Anything may fill an empty column.
- A complete run (the level’s highest rank down to the ace, one suit) is removed.
- Dealing adds one card to every column. You cannot deal while a column is empty (unless there are too few cards to fill them all).
- The game pauses itself when you switch tabs.

## 🗺️ Levels

Every level is a fixed deal that has been solved in advance, so it can always be won.

| # | Name | What to expect |
|---|---|---|
| 1 | First Thread | Build downwards. A run from 7 to ace in one suit is finished and leaves the table. Finish all four. |
| 2 | Morning Dew | Runs now go from 9 to ace, across six columns. Empty a column to gain room. |
| 3 | Garden Gate | Full runs, king to ace, on eight columns. |
| 4 | The Great Web | The classic one-suit spider: two decks, ten columns, eight runs. |
| 5 | Two Silks | Two suits. Any suit may sit on any other, but only one suit moves together. |
| 6 | Crimson Thread | Two suits and full runs on eight columns. |
| 7 | Twin Looms | The classic two-suit spider: two decks, eight runs. |
| 8 | Four Colours | All four suits, in short runs from 8 to ace. |
| 9 | Tangled Loom | Four suits and eight runs from 10 to ace. |
| 10 | Silkweaver | The full four-suit spider. Weave all eight runs if you can! |

**Stars:** ★ clear the table · ★ finish within the move limit · ★ finish within the tighter limit without a hint. Undo counts as a move.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
38-silkweaver/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, controls, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:silkweaver`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

- **The same card table, different rules.** Only `liftCards`, `canPlace` and `applyMove` decide what Spider is.
- **Beam search.** The deals were checked with a search that keeps only the most promising positions at each step, which works where trying everything would take far too long.
- **One canvas, two shapes.** `layout()` computes card positions for a wide screen or a tall phone.

---

## ✅ Testing

63 automated checks run in real Chrome (`npm test -- 38-silkweaver`): the rules, all screens, keyboard, tap and drag input, pausing, saving and damaged saves. The stored solution of **every level** is replayed to prove that it can be won with 3 stars.

---

**Previous:** [37 · Lamplight Solitaire](../37-lamplight-solitaire/README.md) · **Next:** [39 · Harbor FreeCell](../39-harbor-freecell/README.md) · [Back to the collection](../../README.md)
