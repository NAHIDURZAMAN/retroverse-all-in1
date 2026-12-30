# 98 · Mill Masters

> **Level:** ⭐⭐ · **Genre:** Board game with AI · **Style:** Moonlit windmill yard · **Status:** ✅ Complete

**Nine men's morris**, an old public-domain board game, against **Quill** the owl or a friend on the same screen. Ten levels, including a half-played position to solve.

![Mill Masters gameplay](../../assets/screenshots/98-mill-masters.png)

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move the cursor | `←` `→` `↑` `↓` | |
| Place, pick up, move, take | `Space` / `Enter` | Tap the point |
| Undo | `Z` | ↶ Undo |
| Hint | `H` | Hint |
| Pause / back | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

1. Take turns placing stones on empty points.
2. Three of your stones in a line make a **mill**: take one rival stone. A stone inside a mill is safe unless all of them are.
3. Once every stone is placed, slide one along a line each turn. With only three left, you may **fly** to any empty point (not on level 5).
4. You win when your rival has two stones left or cannot move. The same position three times, or 60 turns of sliding without a capture, is a draw.

**Stars:** ★ win · ★ win with enough stones left · ★ win with even more, without hint or undo.

## 🗺️ Levels

| # | Name | # | Name |
|---|---|---|---|
| 1 | First Grind (6 stones) | 6 | Spare Stone (8 against 9) |
| 2 | Short Sacks (7 stones) | 7 | Swinging Gate (set position) |
| 3 | The Full Yard | 8 | Night Shift |
| 4 | Owl Goes First | 9 | Storm on the Hill |
| 5 | Clipped Wings (no flying) | 10 | Master Miller |

Progress is saved in `localStorage` under `retroverse:mill-masters`.

## 🧠 What this game teaches

- **A board as a graph:** 24 points, each with a list of neighbours, and 16 lines that make mills.
- **Negamax with alpha-beta:** one search function serves both players.
- **Iterative deepening with a node budget:** search one move deeper each round and stop before the player has to wait.
- **Avoiding repetition:** the computer remembers past positions.

## ✅ Testing

`npm test -- 98-mill-masters` checks the rules, screens, controls and saving, and a robot player wins every level at least once.

[Back to the collection](../../README.md)
