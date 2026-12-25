# 19 · Mancala

> **Level:** ⭐⭐ · **Genre:** Board game with AI · **Style:** Carved wood at sunset · **Status:** ✅ Complete

One of the oldest games in the world! Scoop up the seeds from one of your pits and sow them one by one around the board. End in your own store and you go again; end in an empty pit of yours and you capture the seeds opposite. Your opponent is **Baba**, a patient old tortoise who thinks further ahead on every level. There is also a **2-player** mode on one screen.

![Mancala gameplay](../../assets/screenshots/19-mancala.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a pit | `1`–`6`, or `←` `→` and `Space` | Tap the pit |
| Hint | `H` | Hint button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- You own the bottom row and the store on the right. Seeds travel counter-clockwise and skip the other player’s store.
- **Last seed in your store:** you go again.
- **Last seed in an empty pit of yours:** you capture it and all the seeds opposite (if there are any).
- When one side is empty the game ends, and the other player keeps the seeds on their own side. Most seeds wins.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Seeds | A tiny board. End a move in your own store and you go again! |
| 2 | Riverbank | Five pits each. End in an empty pit of yours to capture the seeds opposite. |
| 3 | Under the Acacia | The full board of six pits, with three seeds in each. |
| 4 | Market Day | The classic game: six pits, four seeds. |
| 5 | Baba Goes First | Baba makes the first move today. Watch out for captures. |
| 6 | Crowded Pots | A small board full of seeds. One scoop can go all the way round. |
| 7 | Harvest Moon | Five seeds in every pit, and Baba is wide awake. |
| 8 | Head Start | Baba begins with 4 seeds in his store. Catch up! |
| 9 | Rainy Season | Six seeds in every pit: long scoops and big captures. |
| 10 | The Old Baobab | Baba plays his very best game, thinking seven moves ahead. |

**Stars:** ★ win · ★ win by a good margin · ★ win by a big margin without using a hint.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
19-mancala/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:mancala`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. One array for the whole board

The pits and stores are a single array that runs round the table: your pits, your store, Baba’s pits, Baba’s store. Sowing is then just “go to the next number, and wrap around”:

```js
at = (at + 1) % next.length;
if (at === skip) continue;      // never sow into the other store
next[at]++;
```

The pit opposite number `at` is simply `2 * n - at`.

### 2. Pure functions

`playMove(board, player, pit)` never changes the board it gets. It returns a new one. That is why the computer can try thousands of moves “in its head” with the very same function that plays the real game.

### 3. Minimax with alpha-beta pruning

`search()` tries every move, then every answer, and so on. You want the highest result and Baba wants the lowest. **Alpha-beta** skips branches the other player would never allow:

```js
if (beta <= alpha) break;
```

An extra turn means the same player moves again, so the search does not switch sides there.

### 4. Rules and animation are separate

The new board is known at once. `S.shown` is a second board, only for the screen, that receives the seeds one at a time.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

54 automated checks run in real Chrome and Firefox (`npm test -- 19-mancala`): every rule above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times to prove that each one can be won.

## 💡 Ideas to extend it

- An “undo” button
- Other rule sets, such as Oware or Kalah with 7 pits
- A replay of the last game

---

**Previous:** [18 · Apex Circuit](../18-apex-circuit/README.md) · **Next:** [20 · Lantern Keys](../20-lantern-keys/README.md) · [Back to the collection](../../README.md)
