# 106 · Twenty-One Tides

> **Level:** ⭐⭐ · **Genre:** Card arithmetic puzzle · **Style:** Rock pools on a sunny beach · **Status:** ✅ Complete

A game of adding up to 21, played for points only. The tide brings numbered stones one at a time; pour each into a rock pool, get close to the pool’s mark and never overflow it. It borrows the counting of the old card game twenty-one (face stones count ten, an ace counts 1 or 11) and turns it into a planning puzzle.

![Twenty-One Tides gameplay](../../assets/screenshots/106-twentyone-tides.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Pour the stone in hand | `1`–`4`, or `←` `→` then `Space` | Tap a pool |
| Drain the chosen pool | `D` (or `↓`) | Tap **Drain** under the pool |
| Throw the stone back | `S` | **Throw back** button |
| Hint | `H` | **Hint** button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Stones count their number. Fish, crab and whale stones count 10. An ace counts 11 while that fits, otherwise 1.
- A pool that reaches its mark exactly drains by itself for **100** (**150** with five or more stones).
- Five stones without overflowing drain for **80**.
- You may drain a pool yourself when it is within 5 of its mark: 70 points for one below, then 50, 35, 25 and 15.
- Each clean pool in a row adds 10 more (up to 50). An overflow resets the bonus and counts as a **flood**.
- When the last stone is gone, every pool that is high enough drains by itself. Too many floods end the level.

## 🗺️ Levels

| # | Name | Pools (marks) | Stones | Read ahead | What is new |
|---|---|---|---|---|---|
| 1 | First Shallows | 21 · 21 | 20 | 4 | Pouring and draining |
| 2 | Three Pools | 21 · 21 · 21 | 28 | 4 | A third pool |
| 3 | Rising Water | 21 · 21 · 21 | 34 | 3 | A longer tide |
| 4 | Stingy Sea | 21 · 21 · 21 | 36 | 3 | Only two throw-backs |
| 5 | The Shallow Rock | 21 · 21 · 17 | 36 | 3 | One pool with a mark of 17 |
| 6 | Short Sight | 21 · 21 · 21 | 40 | 2 | Less to read |
| 7 | Three Depths | 25 · 21 · 17 | 40 | 3 | Three different marks |
| 8 | Spring Tide | four of 21 | 48 | 3 | The second flood ends it |
| 9 | Night Fog | 21 · 21 · 21 | 40 | 1 | Only the stone in hand |
| 10 | The Great Ebb | 25 · 21 · 17 · 13 | 52 | 2 | Everything at once |

**Stars** are score targets shown on each level; the third also needs a round without hints. Every level has a fixed tide, so you can replay it and plan better. Stars and best scores are saved on your device.

## 📁 Files

```
106-twentyone-tides/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    sand and sea-glass colours, then the layout
├── game.js      levels, rules, controls, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:twentyone-tides`.

---

## 🧠 What this game teaches

- **Soft totals.** A pool stores its hard total and its number of aces; the best total is worked out when needed.
- **Looking ahead.** The hint tries every way of placing the stones you can read and scores the result. It never looks at hidden stones.
- **Proving levels fair.** A wide (beam) search found the stored line for each level, and the tests also check that a player who sees only the visible stones can earn at least two stars.
