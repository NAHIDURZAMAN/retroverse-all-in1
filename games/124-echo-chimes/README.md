# 124 · Echo Chimes

> **Level:** ⭐⭐ · **Genre:** Sequence memory · **Style:** A garden at dusk, bronze and lantern light · **Status:** ✅ Complete

Coloured chimes hang from a beam. Listen to their tune and ring it back; every round adds a note.

![Echo Chimes gameplay](../../assets/screenshots/124-echo-chimes.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Ring a chime | `1`–`8`, or arrows and `Enter` | tap the chime |
| Hear the tune again | `H` | Hear again |
| Pause | `P` or `Esc` | ❚❚ |
| Sound on / off | `M` | 🔊 |

- You have 3 hearts. A wrong chime costs one, and the same tune plays again.
- Each chime has its own colour, mark, note and number, so colour alone is never needed. The chimes glow as they sound, so the game can also be played with the sound off.

**Stars:** ★ echo every tune · ★ no more than 1 mistake · ★ no mistakes and no "hear again"

**Endless Evening** (from the menu) has six chimes and a tune that grows until your hearts run out.

## 🗺️ Levels

| # | Name | Chimes | Longest tune | Twist |
|---|---|---|---|---|
| 1 | Porch Breeze | 4 | 4 | |
| 2 | Fifth Voice | 5 | 5 | |
| 3 | Rising Wind | 5 | 6 | quicker |
| 4 | Mirror Pond | 4 | 5 | backwards |
| 5 | Six Bells | 6 | 6 | |
| 6 | Drifting Cords | 5 | 6 | chimes swap places |
| 7 | Seven Lanterns | 7 | 7 | |
| 8 | Deep Water | 6 | 6 | backwards |
| 9 | Gusty Night | 6 | 7 | quick, chimes swap |
| 10 | Moon Festival | 8 | 8 | |

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
124-echo-chimes/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:echo-chimes`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### A tune is just a growing list

`S.seq` holds chime numbers. Each new round pushes one more on the end, so the old part stays the same and you only have to learn one new note. Answering backwards reads the same list from the other end (see `expected()`), and drifting chimes change only `S.order` (which chime hangs where), never the tune.

### Timing without timers

Playback does not use `setTimeout`. The main loop adds up time in `S.t` and rings note number *i* once `S.t` passes `i × beat`. Pausing then works by itself, and tests can run the whole game in a fraction of a second.
