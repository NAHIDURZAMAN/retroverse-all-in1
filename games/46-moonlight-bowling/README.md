# 46 · Moonlight Bowling

> **Level:** ⭐⭐ · **Genre:** Bowling · **Style:** A jetty on a moonlit lake · **Status:** ✅ Complete

Ten-pin bowling where the ball is the moon and the lane is an old wooden jetty. Pins slide and knock each other over, the ball can hook, and later the wind and drifting lanterns get in the way.

![Moonlight Bowling gameplay](../../assets/screenshots/46-moonlight-bowling.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose where to stand | `←` / `→` or `A` / `D` | Drag sideways |
| Aim | `Q` / `E` | Direction of your flick |
| Hook (curve) | `Z` / `X` | Curve your flick |
| Throw | `Space` to start the power meter, `Space` again | Flick upwards (faster = harder) |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Normal ten-pin scoring: a strike adds your next two balls, a spare the next one. Short games have fewer frames; a strike or spare in the last frame earns extra balls.
- A ball in the water scores nothing (levels 1 and 2 have bumpers).
- *Spare Change* and *Split Moon* are spare practice: two balls for each set of pins.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Light | Roll the moon into the pins. Bumpers keep it on the jetty. |
| 2 | Still Water | Hit just beside the front pin for a strike. |
| 3 | Open Water | No more bumpers: a ball in the water scores nothing. |
| 4 | Spare Change | Four small sets of pins, two balls for each. Clear them! |
| 5 | Night Breeze | The wind pushes the ball to the right. Aim or hook against it. |
| 6 | Lantern Raft | A floating lantern drifts across. Time your throw. |
| 7 | Split Moon | Pins standing far apart. Send one sliding into another. |
| 8 | Narrow Jetty | A thinner lane. Straight and steady. |
| 9 | Lantern Parade | Two rafts and a breeze to the left. |
| 10 | Full Moon | A whole game: ten frames. Strikes and spares pay extra. |

**Stars:** each level shows three targets (a score, or a number of sets cleared), one for each star. The "Goal" above the lane is the three-star target.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
46-moonlight-bowling/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:moonlight-bowling`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Pins are circles with weight

`collide()` separates two overlapping circles and shares the momentum according to their mass, so the heavy ball ploughs on while light pins fly.

### 2. Scoring looks ahead

`scoreRolls()` keeps only the list of balls and works out strike and spare bonuses from it, so the score is right even half-way through.

### 3. Reading a flick

`readFlick()` turns a swipe into direction (where it ended), strength (how fast) and hook (how much it bulged).

---

## ✅ Testing

Automated checks (`npm test -- 46-moonlight-bowling`) cover scoring, physics, the last-frame rules, controls, screens and saving. A **robot player** tries many throws, then plays all 10 levels: with a perfect hand it earns three stars everywhere, and with a shaky hand it still clears every level.

## 💡 Ideas to extend it

- Two players taking turns
- A lane editor for spare puzzles
- Heavier and lighter balls

---

[Back to the collection](../../README.md)
