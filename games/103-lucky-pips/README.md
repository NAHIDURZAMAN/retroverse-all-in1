# 103 · Lucky Pips

> **Level:** ⭐⭐ · **Genre:** Dice game · **Style:** Enamel dice on a firefly night · **Status:** ✅ Complete

Throw five dice, hold the ones you like, throw again, and write the result into one row of your scorecard. Every row can be used once. There is also a **2-player** mode on one screen. No money or betting, just points.

![Lucky Pips gameplay](../../assets/screenshots/103-lucky-pips.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Throw the dice | `Space` | Roll button |
| Hold / release a die | `1`–`5` | Tap the die |
| Score a row | `↑` `↓` then `Enter` | Tap the row |
| Hint | `H` | Hint button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- You get three throws a turn (some levels differ). Then you must fill one row, even if it scores 0.
- **Number rows** add up that number. Reach **63** in them for a **35** point bonus.
- **Triple / Quartet:** 3 or 4 alike, add all dice. **Cottage:** 3 + 2 alike, 25. **Short / Long Ladder:** 4 or 5 in a row, 30 or 40. **Firefly Five:** 5 alike, 50. **Anything:** add all dice.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Glow | Only the six number rows. |
| 2 | Patterns | A short card of four shapes. |
| 3 | High Numbers | The big numbers and a few shapes. |
| 4 | The Whole Card | All 13 rows. |
| 5 | Spare Throw | Four throws each turn, higher goals. |
| 6 | Twin Lanterns | The long ladder counts double. |
| 7 | Shapes Only | Six tricky shapes. |
| 8 | Top to Bottom | Fill the rows in order. |
| 9 | Quick Hands | Only two throws each turn. |
| 10 | Firefly Night | Five alike counts double. |

**Stars:** each level has three score goals. The third star also needs a game without hints.

## 📁 Files

```
103-lucky-pips/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    colours and layout
├── game.js      levels, rules, advisor, drawing, shared shell
└── README.md
```

Progress is saved in `localStorage` under `retroverse:lucky-pips`.

## 🧠 What this game teaches

- **Counting instead of cases.** Every row is scored from one small table of how often each number appears.
- **Expected value.** Five dice can only show 252 different results. The hint works backwards from the last throw, averaging over every possible next die, to find which dice are best to keep.
- **One drawing, two layouts.** The card sits beside the dice on wide screens and below them on phones.

## ✅ Testing

`npm test -- lucky` checks the scoring rules, screens, controls and saving, and a robot following the hint plays every level to show that three stars can be reached.
