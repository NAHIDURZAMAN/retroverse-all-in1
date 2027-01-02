# 100 · Courtyard Ludo

> **Level:** ⭐⭐⭐ · **Genre:** Race board game, 1–4 players · **Style:** Terracotta courtyard and gardens · **Status:** ✅ Complete

Race your pawns round a walled courtyard and bring them all home first. Play ten levels against the computer, or start a **party game** and choose a person, the computer or nobody for each of the four gardens.

![Courtyard Ludo gameplay](../../assets/screenshots/100-courtyard-ludo.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Roll the die | `Space` | Tap the die or the board |
| Choose a pawn | `←` `→` and `Space`, or `1`–`4` | Tap the pawn |
| Hint | `H` | Hint button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A **6** (in most levels also a **1**) brings a pawn out of its yard.
- A 6, a capture or a pawn reaching home earns another roll. A third 6 in a row loses the turn.
- Land on a lone rival to send it back to its yard. **Star tiles** and coloured start tiles are safe, and so are two pawns of one colour together. Pawns are never blocked from passing.
- You need the exact number to step into the middle.
- You always tap the pawn you want to move, even when only one can.
- Each colour also has its own shape, so colour is never the only clue.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Morning Stroll | Two pawns each and one gentle rival. A 1 or a 6 lets a pawn out, and one of yours is already on the path. |
| 2 | By the Fountain | Land on a lone rival pawn to send it back to its yard. Stars mark safe tiles. |
| 3 | Three Gardens | Two rivals now. Keep your pawns out of reach behind you. |
| 4 | Six to Start | The old rule: only a 6 lets a pawn leave the yard. Three pawns each. |
| 5 | Full House | All four gardens are playing. Finish first or second to pass. |
| 6 | The Long Path | Four pawns each, one careful rival. |
| 7 | Head Start | The rival begins with a pawn out and you do not. |
| 8 | Crossfire | Two sharp rivals. Stack two pawns on a tile to shelter them. |
| 9 | Festival Night | Four gardens and three pawns each. First or second passes. |
| 10 | Courtyard Keeper | The Keeper plays the full game and never slips. |

**Stars:** ★ reach the finishing place the level asks for (first, or first or second on levels 5 and 9) · ★ finish first without being sent home too often · ★ finish first, rarely sent home and without a hint.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
100-courtyard-ludo/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      numbered sections: levels, rules, computer, turns, drawing, shared shell
└── README.md
```

Progress is saved in `localStorage` under `retroverse:courtyard-ludo`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. One number per pawn

A pawn’s place is counted along its own route: `-1` in the yard, `0…50` on the shared path, `51…55` in its lane and `56` home. Only drawing and captures need the real tile, found with `(13 * player + place) % 52`.

### 2. Rotating a board

Only one colour’s path is written down. The other three are the same squares turned a quarter: `[x, y] → [14 - y, x]`.

### 3. A computer that scores moves

Dice make deep searching of little use, so `scoreMove()` gives points for capturing, escaping, reaching safety and getting home, and takes them away for stopping in front of a rival. Easier levels sometimes ignore the score and pick at random.

---

## ✅ Testing

Automated checks (`npm test -- 100-courtyard-ludo`) cover the path, the rules, screens, controls, saving and a whole 4-player party game. A robot plays every level 60 times to prove it can be won with three stars.

## 💡 Ideas to extend it

- A blocking rule for pairs
- Team play, two against two
- A choice of colour

---

[Back to the collection](../../README.md)
