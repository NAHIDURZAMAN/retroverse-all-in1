# 146 · Balloon Fiesta

> **Level:** ⭐⭐⭐ · **Genre:** Aiming puzzle · **Style:** Sunny fairground · **Status:** ✅ Complete

A sky full of balloons and only a quiver of darts. Every throw flies in an arc, so find the curve that sweeps through as many balloons as possible, over fences, off drums and against the wind.

![Balloon Fiesta gameplay](../../assets/screenshots/146-balloon-fiesta.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Aim | `←` `→` angle, `↑` `↓` power (or `A` `D` `W` `S`) | Drag, or move the mouse |
| Throw | `Space` or `Enter` | Let go, or click |
| Cancel an aim | | Let go below the thrower |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A dart flies through balloons and loses a little speed with each one. Each balloon popped by the same dart is worth more.
- **Banded balloons** need two hits, **striped fireworks** pop everything around them, **+1 balloons** give a dart back.
- Darts stick in **wood** and bounce off red **drums**. **Wind** pushes them sideways.
- The dots show only the start of the flight.
- Each dart you keep is worth 500 points.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Opening Parade | Drag to aim and let go. A dart flies on through several balloons. |
| 2 | Bunting | Follow the curve: a high arc can sweep a whole garland. |
| 3 | Firework Stall | Striped firework balloons pop everything around them. |
| 4 | Thick Skins | Banded balloons need two hits. A gift balloon gives you one more dart. |
| 5 | Garden Fence | Darts stick in wood. Lob them over the fence. |
| 6 | Breezy Day | The wind pushes your darts to the right. Aim a little left. |
| 7 | Drifting Ribbons | These balloons sway. Time your throw. |
| 8 | Drum Skins | Red drums bounce your darts. Use them to reach the shelter. |
| 9 | Lantern Night | Fences, fireworks and a little wind from the right. |
| 10 | Grand Fiesta | Every trick at once. Light up the whole sky! |

**Stars:** ★ pop every balloon · ★ within the second dart limit · ★ within the three-star limit, both shown before each level.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
146-balloon-fiesta/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:balloon-fiesta`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. An arc is two numbers
Angle and power become a starting speed `vx`, `vy`. Each step gravity adds to `vy` and wind adds to `vx`: that is the whole flight.

### 2. One function for the rules
`stepWorld()` changes only the field `S`. The preview reuses `flyStep()`, and the tests copy the field and try hundreds of throws on the copy.

### 3. Chain reactions
A firework calls `popBalloon()` for its neighbours, which calls itself again for the next firework (recursion).

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 146-balloon-fiesta`): throwing, every balloon and wall type, all screens, keyboard and pointer input, pausing and saving. A **robot player** tries many throws on a copy of the field and clears all 10 levels with three stars.

## 💡 Ideas to extend it

- Balloons that float upwards
- Heavy and light darts to choose from
- A daily random sky

---

[Back to the collection](../../README.md)
