# 40 · Teahouse Checkers

> **Level:** ⭐⭐ · **Genre:** Board game with AI · **Style:** Celadon and lacquer teahouse · **Status:** ✅ Complete

**Checkers** (English draughts) against **Master Pekoe**, the teahouse cat, or against a friend on the same screen. Ten levels, including special positions.

![Teahouse Checkers gameplay](../../assets/screenshots/40-teahouse-checkers.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on phones, tablets and computers.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move the cursor / select | `←` `→` `↑` `↓`, then `Space` | Tap the piece, then a dot |
| Undo | `Z` | ↶ Undo |
| Hint | `H` | Hint |
| Pause / back | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Men move one square diagonally forward; kings (golden lotus) move in all four diagonals.
- **Jumps are compulsory**, and a multi-jump must be finished. You may choose which jump to take.
- A man reaching the far row is crowned and its turn ends.
- A side with no legal move loses. 80 moves in a row with no jump and no man moving is a draw.
- In **2 players** mode, red moves first. Undo takes back the last move.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Steep | Move diagonally forward. If you can jump, you must. Reach the far side to be crowned. |
| 2 | Small Cups | Only eight pieces each. Every cup counts. |
| 3 | Jasmine | The full board. Keep your back row at home so he cannot crown. |
| 4 | The Crowned Guest | You begin with a king. It moves and jumps backwards too: use it well. |
| 5 | Pekoe Pours First | Pekoe makes the first move today. Watch for double jumps. |
| 6 | Two Kettles | An endgame: your two kings and two men against his four men. |
| 7 | Oolong | The full board, and Pekoe now looks five moves ahead. |
| 8 | Short-handed | You are one piece down. Trade carefully and aim for a crown. |
| 9 | Smoked Leaf | Pekoe rarely slips now. Plan your jumps two at a time. |
| 10 | Master’s Pot | Pekoe at his very best: seven moves ahead, and no mistakes. |

**Stars:** ★ win · ★ win with enough pieces left · ★ win with more pieces left, without undo or hint.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
40-teahouse-checkers/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, computer logic, drawing, then screens and saving
└── README.md
```

Progress is saved in `localStorage` under `retroverse:teahouse-checkers`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Recursion for multi-jumps

`jumpsFrom()` follows each jump as far as it goes and records every complete route.

### 2. Negamax with alpha-beta

One function serves both players by flipping the sign of the score. It never stops searching in the middle of an exchange.

### 3. An evaluation function

Material, advancement, the back row and, in endgames, how close your kings are to the enemy.

## ✅ Testing

`npm test -- 40-teahouse-checkers` runs the checks in a real browser: rules, screens, keyboard and pointer input, pausing, saving and damaged saves, and a proof that every level can be won.

## 💡 Ideas to extend it

- Flip the board for the second player
- Opening names and move history

---

[Back to the collection](../../README.md)
