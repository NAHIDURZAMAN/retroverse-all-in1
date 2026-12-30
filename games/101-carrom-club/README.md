# 101 · Carrom Club

> **Level:** ⭐⭐⭐ · **Genre:** Disc-flicking board game · **Style:** Birch board in a green club room · **Status:** ✅ Complete

Flick the striker across a polished board and sink your coins in the corner pockets. Warm up with practice boards, then play the club regulars, or a friend in **2-player** mode.

![Carrom Club gameplay](../../assets/screenshots/101-carrom-club.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Place the striker | `←` `→`, then `Space` | Drag along your line |
| Aim | `←` `→` | Drag on the board |
| Power | `↑` `↓` | Drag further |
| Flick | `Space` | Let go, or the Flick button |
| Move the striker again | `Backspace` | Drag along your line |
| Hint | `H` | Hint button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Letting go on the striker cancels the flick.
- **Practice levels:** pocket every coin before your shots run out.
- **Matches:** you play white. Pocket one of your coins to shoot again. A rival’s coin you sink still counts for them.
- **The queen** (red) must be **covered**: pocket one of your own with the same flick or the next one, or she goes back to the middle. Nobody can win before she is covered; a last coin sunk too early comes back.
- **Foul:** if the striker drops into a pocket, one of your coins comes back and the turn ends (on practice levels the shot is simply used up).
- This is a friendly version of the rules, without the finer points of tournament carrom.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Flick | Three coins sit close to the pockets. Set the striker, aim and flick them in. |
| 2 | Cut Shots | Hit a coin a little to one side to send it off at an angle. |
| 3 | The Middle Cluster | Six coins huddle in the centre. Break them up, then pick them off. |
| 4 | Old Hari | Your first match: three coins each and the queen. Sink the queen, then cover her with one of yours. |
| 5 | Cover the Queen | Four coins each. A queen without a cover goes back to the middle. |
| 6 | Along the Rails | Eight coins hug the cushions. Clear them all before your shots run out. |
| 7 | Club Night | Five coins each, and Meena rarely misses an easy one. |
| 8 | Seven Up | Seven coins each. Use your coins to screen the pockets. |
| 9 | Full Board | The classic game: nine coins each and the queen. |
| 10 | Club Champion | The champion plays a full board with a very steady finger. |

**Stars:** practice levels give ★ for clearing the board, more for shots to spare (the third without a hint). Matches give ★ for winning, more the more rival coins are left (the third without a hint).

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
101-carrom-club/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      numbered sections: levels, rules, computer, turns, drawing, shared shell
└── README.md
```

Progress is saved in `localStorage` under `retroverse:carrom-club`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Circle collisions

Two discs touch when their centres are closer than the sum of their radii. They are pushed apart and exchange an impulse along the line between the centres, so the heavier striker keeps more of its speed.

### 2. Small steps

Each 1/120 s step is split into four, so a fast striker cannot jump through a coin.

### 3. A computer that imagines shots

For each coin and pocket it works out the “ghost” spot the striker must hit, then plays the best ideas on a **copy** of the board with the same physics and keeps the best outcome. Each level adds a different amount of shake to the final angle and power.

---

## ✅ Testing

Automated checks (`npm test -- 101-carrom-club`) cover the physics, every rule above, screens, keyboard and pointer controls and saving. A robot player wins each of the 10 levels.

## 💡 Ideas to extend it

- Cushion shots in the hint
- Doubles with four players
- A replay of the last flick

---

[Back to the collection](../../README.md)
