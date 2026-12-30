# 74 · Dojo Rivals

> **Level:** ⭐⭐⭐ · **Genre:** One-on-one fighting · **Style:** Woodblock print · **Status:** ✅ Complete

Ten rivals wait at the valley dojo, and each one fights differently. Punch, kick, sweep, guard, jump and use your special move, or sit down with a friend for a two-player match. There is no blood: the loser of a round simply lands on the floor.

![Dojo Rivals gameplay](../../assets/screenshots/74-dojo-rivals.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | You / player 1 | Player 2 |
|---|---|---|
| Walk | `A` / `D` | `←` / `→` |
| Jump | `W` or `Space` | `↑` |
| Guard | `S` (hold) | `↓` (hold) |
| Punch | `F` | `J` |
| Kick | `G` | `K` |
| Special move | `H` | `L` |

Against the computer, the player 2 keys also move your own fighter. The buttons under the picture work with a finger or the mouse (two-player mode shows one set for each side), and against the computer a left click on the picture punches and a right click kicks. `P` pause · `R` restart · `Esc` back · `M` sound.

- A match is **first to 2 rounds**. A round ends on a knockdown or after 60 seconds, when the healthier fighter wins.
- A punch that lands can be followed by another attack. Three hits in a row knock the rival down.
- **Guard** stops blows, but each one wears the guard down; a broken guard leaves you dazed.
- **Guard + kick** is a low sweep. You can kick while jumping.
- **Special moves** cost half of the energy bar: Ring Palm (flying ring), Comet Step (dash), Rising Crane (against jumps) and Root Ripple (runs along the floor).

## 🗺️ Levels

| # | Rival | What to expect |
|---|---|---|
| 1 | Tansy Reed | A first lesson. Tansy is slow to answer: walk in and punch. |
| 2 | Bram Okoro | Bram likes to rush. Hold guard, then answer. |
| 3 | Juniper Vale | Rings fly across the floor. Jump over them or guard. |
| 4 | Old Moss | Moss strikes the ground and it ripples. Be in the air. |
| 5 | Sable Quill | Never jump carelessly: Sable meets you with a rising strike. |
| 6 | Flint Hadder | Heavy pressure. A guard that takes too much will break. |
| 7 | Wren Lisle | Quick hands. Wren punishes every missed kick. |
| 8 | Ines Cobalt | Patient and sharp. Wear down her guard with kicks. |
| 9 | Prue Granite | The wall of the valley. Break her guard or wait for a gap. |
| 10 | Master Ember | The keeper of the dojo. Everything you have learned, at once. |

**Stars:** ★ win the match · ★ do not lose a round · ★ end the last round with at least half your health.

Winning unlocks the next rival. Stars and best scores are saved on your device.

## 📁 Files

```
74-dojo-rivals/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving, the main loop and input
└── README.md
```

Progress is saved in `localStorage` under `retroverse:dojo-rivals`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A move is three timings
Every attack has a wind-up, a hitting time and a recovery. Those three numbers in `MOVES` decide what is fast, what is safe and what can be punished.

### 2. A computer that presses buttons
The opponent only fills in the same `ctl` object your keys fill in, after a reaction time. It cannot do anything a player can't.

### 3. Posing with two points
A fighter is drawn from its hips, chest, head, hands and feet. `joint()` works out where each elbow and knee must be.

## ✅ Testing

Automated checks cover the moves, rounds, stars, keys, on-screen buttons, mouse, two-player mode and saving (`npm test -- 74-dojo-rivals`). A **robot player** that only uses the buttons beats every rival, and a second robot that just punches shows that the later rivals cannot usually be beaten that way.

---

**Next:** [75 · Silhouette Duel](../75-silhouette-duel/README.md) · [Back to the collection](../../README.md)
