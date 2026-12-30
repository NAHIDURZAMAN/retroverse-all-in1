# 102 · Bamboo Dominoes

> **Level:** ⭐⭐ · **Genre:** Tile game with AI · **Style:** Tea garden with a woven mat · **Status:** ✅ Complete

Draw and block dominoes against **Reed the panda**. Lay a tile that matches an end of the line, empty your hand, and reach the points target first. There is also a **2-player** mode on one screen, where the tiles stay hidden while you pass the device.

![Bamboo Dominoes gameplay](../../assets/screenshots/102-bamboo-dominoes.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Lay a tile | `←` `→` and `Space`, or `1`–`9` | Tap the tile |
| Choose an end | `←` or `→` | Tap the end button or the end of the line |
| Draw or pass | `D` or `Space` | Draw / Pass button |
| Hint | `H` | Hint button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A tile may be laid when one of its halves matches a number at either end of the line.
- If nothing fits, draw from the basket until something does. In **block** levels, or when the basket is empty, you pass.
- **Empty your hand** and you score all the dots left in your opponent’s hand.
- If both players pass, the lighter hand wins the difference.
- The first to reach the target wins the match. The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Shoots | Small tiles, up to four dots. |
| 2 | Koi Pond | Tiles up to five, and drawing from the basket. |
| 3 | The Full Set | All 28 tiles, up to double six. |
| 4 | Closed Basket | Block dominoes: no drawing. |
| 5 | Reed Begins | Reed lays the first tile. |
| 6 | Armfuls | Nine tiles each. |
| 7 | Tall Bamboo | 55 tiles, up to double nine. |
| 8 | Head Start | Reed begins with 12 points. |
| 9 | Still Water | Block dominoes against a panda who counts every tile. |
| 10 | Panda Master | A match to 75 against Reed at full strength. |

**Stars:** ★ win the match · ★ win by a good margin · ★ win by a big margin without using a hint.

## 📁 Files

```
102-bamboo-dominoes/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    colours and layout
├── game.js      levels, rules, computer player, drawing, shared shell
└── README.md
```

Progress is saved in `localStorage` under `retroverse:bamboo-dominoes`.

## 🧠 What this game teaches

- **Pure rule functions.** `place(chain, tile, side)` returns a new line with the tile turned the right way round.
- **Hidden information.** Reed never looks at your tiles. At the top levels it deals the unseen tiles many times in its head (avoiding numbers you had to pass on), plays each deal to the end, and keeps the move that does best on average. This is called **Monte Carlo sampling**.
- **Fitting a growing line.** The line snakes across the mat, and tiles shrink until everything fits.

## ✅ Testing

`npm test -- bamboo` checks the rules, screens, controls and saving, and a robot player plays every level to show that each one can be won.
