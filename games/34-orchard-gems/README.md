# 34 · Orchard Gems

> **Level:** ⭐⭐ · **Genre:** Match-three puzzle · **Style:** Fruit orchard at sunset · **Status:** ✅ Complete

Swap gems to line up three of a kind, grow special gems, scrub away moss and break wicker baskets before your moves run out.

![Orchard Gems gameplay](../../assets/screenshots/34-orchard-gems.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Swap two gems | Arrows to move, `Space`, then an arrow | Click two neighbours, or drag / swipe |
| Hint | `H` | wait a few seconds |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A swap must line up at least three gems; otherwise it slides back and costs nothing.
- **Four in a line** grows a sickle gem (clears a row or column), an **L or T** grows a blossom (clears 3 × 3), **five** grows a sun seed (clears a colour).
- Swapping two special gems, or a sun seed with anything, always works.
- Every gem has its own shape as well as its own colour.
- Spare moves turn into bonus points.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Harvest | Swap two neighbouring gems to line up three of a kind. Reach 3,000 points. |
| 2 | Cherry Basket | Pick red and yellow gems. Four in a row grows a sickle gem that sweeps a whole line. |
| 3 | Mossy Bed | Match gems on top of the moss to scrub it away. |
| 4 | Wicker Wall | Break the baskets by matching right next to them. An L or T shape grows a bursting blossom. |
| 5 | Round Pond | The corners are water. Five in a row grows a sun seed: swap it to pick a whole colour. |
| 6 | Six Seasons | A sixth colour ripens: purple. Matches are harder to find now. |
| 7 | Deep Roots | Thick moss needs two matches. |
| 8 | Market Day | Baskets and moss together. Plan from the bottom up. |
| 9 | Twin Trees | Two narrow groves. Special gems swapped together make a big harvest. |
| 10 | Golden Orchard | The great harvest: six colours, baskets and deep moss. |

**Stars:** ★ finish every task · ★★ and ★★★ reach the scores shown above the board.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
34-orchard-gems/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:orchard-gems`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Find runs, then join them
`findRuns()` looks for straight lines. `findMatches()` merges lines that share a square, and the shape of the merged group decides which special gem grows.

### 2. A queue for chain reactions
`harvest()` walks a list of squares. A special gem adds more squares to the same list while it is being read, so one blast can set off the next.

### 3. Rules first, animation second
The board changes at once; each gem only remembers how far it still has to slide (`dx`, `dy`).

---

## ✅ Testing

Automated checks run in a real browser (`npm test -- 34-orchard-gems`). A **robot player** that always takes the hint plays every level 12 times: each level is won in most games and three stars are reached on each.

## 💡 Ideas to extend it

- Ice that freezes gems in place
- A daily garden made from the date
- Gems that must be carried to the bottom row

---

[Back to the collection](../../README.md)
