# 84 · Spot Kick Hero

> **Level:** ⭐⭐⭐ · **Genre:** Penalty shootout · **Style:** Night match, chalk white and keeper yellow · **Status:** ✅ Complete

Ten penalty shootouts against harder and harder sides. Pick your corner and stop the power bar, then go in goal and throw your gloves at theirs.

![Spot Kick Hero gameplay](../../assets/screenshots/84-spot-kick-hero.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Aim your kick | Arrows or `W` `A` `S` `D` | Move the mouse, or tap the goal |
| Start the power bar, then kick | `Space` or `Enter` | Click / tap, then click / tap again |
| Move your gloves (in goal) | Arrows or `W` `A` `S` `D` | Move the mouse or a finger |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The harder you hit, the faster the ball. Past the green zone it sprays, and at the very top it sails over the bar.
- Their keeper may read your shot, so a soft kick gets saved.
- In goal your gloves can only move **once the ball is kicked**. The arrow over the kicker shows where they are looking, but later it can lie.
- Level after all the kicks means sudden death.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Puddle Lane | Aim, then stop the power bar. In goal, move your gloves to the ball once it is kicked. |
| 2 | Mill Road | Watch the arrow over the kicker: it shows where they are looking. |
| 3 | Ferry Quay | Their keeper bounces on the line. Shoot away from where they are. |
| 4 | Windy Common | The flag shows the wind. It drags your shot sideways, so aim against it. |
| 5 | Brickworks | Some kickers now pretend: the arrow can lie. |
| 6 | Banana Bend | Their shots swerve in the air. Do not chase the first half of the flight. |
| 7 | Gale Harbour | A strong wind and a busy keeper. |
| 8 | Night Shift | Quick kickers under the floodlights. |
| 9 | The Old Guard | Their keeper reads the game. Only firm shots into the corners get past. |
| 10 | Cup Final | Everything at once, with the whole town watching. Be the hero. |

**Stars:** ★ win the shootout · ★ miss no more than one of your kicks · ★ let in no more goals than the level allows.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
84-spot-kick-hero/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:spot-kick-hero`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A swinging power bar

The meter counts up and is folded back with `k < 1 ? k : 2 - k`, a simple triangle wave. Power sets the speed of the ball and also its random spread, so there is a real choice to make.

### 2. Judging a shot

The ball flies to a point decided at the moment of the kick. Where that point lies against the frame gives goal, post or wide; the distance to the keeper or gloves gives a save.

### 3. A keeper with a reaction time

Their keeper does nothing for `react` seconds, then moves at a limited speed. That is why firm shots into the corners go in.

### 4. Settling a shootout early

`decided()` checks whether the side behind can still catch up with the kicks it has left.

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 84-spot-kick-hero`): aiming, power, wind, saves, the shootout rules, stars, screens and saving. A **robot player** plays all 10 matches with several random seeds to prove each can be won with three stars.

## 💡 Ideas to extend it

- Free kicks with a wall
- Two players taking turns

---

**Previous:** [83 · Village Football](../83-village-football/README.md) · **Next:** [85 · Scrapyard Bikers](../85-scrapyard-bikers/README.md) · [Back to the collection](../../README.md)
