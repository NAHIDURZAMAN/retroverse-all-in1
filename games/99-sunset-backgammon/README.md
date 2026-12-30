# 99 · Sunset Backgammon

> **Level:** ⭐⭐⭐ · **Genre:** Dice and board game with AI · **Style:** Harbour wall at dusk · **Status:** ✅ Complete

**Backgammon**, one of the oldest public-domain games, against **Captain Pim** the pelican or a friend. There is no money, betting or doubling cube: just the race.

![Sunset Backgammon gameplay](../../assets/screenshots/99-sunset-backgammon.png)

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. On an upright phone the board turns to fit.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Roll / Done | `Space` | 🎲 Roll, Done |
| Choose a checker, then a destination | `←` `→` + `Space` | Tap, then tap |
| Undo (before Done) | `Z` | ↶ Undo |
| Hint | `H` | Hint |
| Pause / back | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Your checkers (rings) travel round to the bottom right. The rival's (stars) go the other way.
- Each die moves one checker; a double is played four times. You must use both dice if you can, and the larger one if only one fits.
- You cannot land on a point holding two or more rival checkers. A lone checker there is **hit** and goes to the bar, and must re-enter before anything else moves.
- With all checkers home, **bear them off**. First to clear the board wins. A **gammon** (the loser bore off none) or **backgammon** counts double or triple in the score.

**Stars:** ★ win · ★ rival still has enough pips to travel · ★ even more (or a gammon), without a hint.

## 🗺️ Levels

| # | Name | # | Name |
|---|---|---|---|
| 1 | Last Stretch (bearing off) | 6 | Man Overboard (start on the bar) |
| 2 | Homeward Tide (pure race) | 7 | Sea Wall |
| 3 | Open Water | 8 | Crowded Quay |
| 4 | Three Little Boats | 9 | Evening Gale |
| 5 | Fair Wind | 10 | Lighthouse Final |

Dice are random, so even a good plan can lose: play again. Progress is saved in `localStorage` under `retroverse:sunset-backgammon`.

## 🧠 What this game teaches

- **Two directions, one rule set:** each side counts points from its own end.
- **Searching whole turns:** every way to spend the dice, with duplicates removed.
- **An evaluation function:** pips, blots, built points and hit chances out of 36 rolls.
- **Looking ahead with chance:** the strongest Pim averages your best reply over all 21 different rolls.

## ✅ Testing

`npm test -- 99-sunset-backgammon` checks the rules, screens, controls and saving, and a robot player wins every level at least once.

[Back to the collection](../../README.md)
