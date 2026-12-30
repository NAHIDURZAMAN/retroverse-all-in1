# 39 · Harbor FreeCell

> **Level:** ⭐⭐ · **Genre:** Card solitaire · **Style:** Quay at dawn · **Status:** ✅ Complete

Classic **FreeCell** with a harbour look. All the cards are face up, so there is no luck after the deal, only planning. Ten fixed deals from a tiny 24-card deck up to a full deck with two free cells, plus **Open sea**, an endless mode with random deals.

![Harbor FreeCell gameplay](../../assets/screenshots/39-harbor-freecell.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on phones, tablets and computers.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose / move a card | `←` `→` `↑` `↓`, then `Space` | Tap the card, then the target, or drag |
| Send a card home or to a mooring | `Space` twice | Tap twice |
| Undo | `Z` | ↶ Undo |
| Hint | `H` | Hint |
| Pause / back | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Build the four **piers** (foundations) up from Ace, one suit each.
- In the columns, stack downwards in alternating colours. Any card may start an empty column.
- Each **mooring** (free cell) holds one card.
- You can move a whole run at once if there are enough empty moorings and columns: `(moorings + 1) × 2^(empty columns)`.
- Cards that can never be needed again go home by themselves.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Rowboat | A little deck, Ace to Six. Build each pier up from the Ace, and stack columns downwards in alternating colours. |
| 2 | Fishing Smack | Ace to Eight. The four moorings on the left each hold one card for a while. |
| 3 | Ferry | Ace to Ten over eight columns. An empty column lets you carry longer stacks. |
| 4 | First Freighter | The full deck of 52, with a friendly loading order. |
| 5 | Spice Run | A full deck. Look for the Aces and Twos before you move anything. |
| 6 | Morning Fog | A full deck with the low cards buried deep. |
| 7 | Narrow Quay | Ace to Ten, but only two moorings. Empty a column early. |
| 8 | Low Tide | A full deck with three moorings. |
| 9 | Storm Warning | Three moorings and an awkward cargo. Plan several moves ahead. |
| 10 | The Lighthouse | A full deck and only two moorings. The harbour master’s own test. |

**Stars:** ★ solve the deal · ★ within the move limit · ★ within the limit without undo or hint.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
39-harbor-freecell/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, computer logic, drawing, then screens and saving
└── README.md
```

Progress is saved in `localStorage` under `retroverse:harbor-freecell`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A deal is just a number

A seeded random generator shuffles the deck, so each level is the same every time and can be checked once.

### 2. Cards as numbers

`(rank - 1) * 4 + suit` stores a card in one integer; odd suits are red.

### 3. Best-first search

`solve()` always expands the most promising position first (fewest cards left, fewest blocked). It powers the **Hint** button and lets the tests play all ten deals to the end.

## ✅ Testing

`npm test -- 39-harbor-freecell` runs the checks in a real browser: rules, screens, keyboard and pointer input, pausing, saving and damaged saves, and a proof that every level can be won.

## 💡 Ideas to extend it

- Numbered deals you can type in
- Statistics and winning streaks

---

[Back to the collection](../../README.md)
