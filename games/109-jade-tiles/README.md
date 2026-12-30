# 109 · Jade Tiles

> **Level:** ⭐⭐⭐ · **Genre:** Tile-matching solitaire · **Style:** Jade, ivory and lacquer · **Status:** ✅ Complete

Pair up stacked picture tiles in a quiet garden pavilion. All 24 pictures are drawn in code for this game.

![Jade Tiles gameplay](../../assets/screenshots/109-jade-tiles.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in current desktop and phone browsers.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a free tile | `←` `→` `↑` `↓` | — |
| Select it | `Space` / `Enter` | Tap the tile |
| Hint | `H` | Hint button |
| Undo | `U` or `Z` | Undo button |
| Mix the remaining tiles | `X` | Mix button |
| Give up (when stuck) | `G` | Give up button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Take away two free tiles with the same picture.
- A tile is free when nothing lies on top and its left or right side is open.
- Mixing is limited, and always leaves a board that can still be cleared.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Lily Pond | Match two free tiles with the same picture. A tile is free when nothing lies on it and its left or right side is open. |
| 2 | Stepping Stones | Your first stack: free the tiles underneath by taking the top ones. |
| 3 | Moon Gate | A ring with a gate in the middle. Both sides of the ring open up. |
| 4 | Twin Towers | Two towers side by side. Do not leave one tower for last. |
| 5 | Pagoda | Four floors, each smaller than the one below. |
| 6 | Bridge | A long bridge with high rails. Long rows open only from their ends. |
| 7 | Carp Streams | No more shading: look for yourself which tiles are free. |
| 8 | Tea House | A broad roof over deep walls. Uncover the middle early. |
| 9 | Stone Lantern | Tall and narrow in the middle. Only one mix if you get stuck. |
| 10 | Jade Dragon | The great stack: a hundred and twenty tiles, five layers, one mix. |

**Stars:** ★ clear every tile · ★★ without mixing · ★★★ without mixing or hints, within the time shown.

## 📁 Files

```
109-jade-tiles/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, controls, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:jade-tiles`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

- **Solvable layouts.** `pairOrder` removes random free pairs from the empty shape, then pictures are laid on along that order.
- **Vector art in code:** each picture differs in shape as well as colour.

---

## ✅ Testing

Automated checks in headless Chrome (`npm test -- 109-jade-tiles`) cover the free-tile rule, mixing, screens, input and saving, and clear every level along its built-in solution for 3 stars.

---

[Back to the collection](../../README.md)
