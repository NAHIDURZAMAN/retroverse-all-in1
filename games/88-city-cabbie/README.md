# 88 · City Cabbie

> **Level:** ⭐⭐⭐⭐ · **Genre:** Top-down open city driving · **Style:** Toy town with a yellow checker cab · **Status:** ✅ Complete

Your little yellow cab, a whole town of streets and people waving at the kerb. Pick them up, find the way there and drive with care.

![City Cabbie gameplay](../../assets/screenshots/88-city-cabbie.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Drive | `↑`, `W` or `Space` | ▲ |
| Brake / reverse | `↓` or `S` | ▼ |
| Steer | `←` / `→` or `A` / `D` | ◀ ▶ |
| Drive to a point |  | Hold the mouse or a finger on the city |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Stop beside the yellow ring to let a passenger in, then stop in the pink ring to drop them off.
- The arrow and the small map show where to go.
- A quick, smooth ride earns a bigger tip. Knocks cost tips and can cost the care star.
- A shift is lost if its time runs out, or if the tank runs dry.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Shift | Drive to the waving passenger, stop beside them, then follow the arrow. Easy does it. |
| 2 | Morning Rush | Other drivers are out. They brake for you, but a knock still counts. |
| 3 | Park Side | A bigger town. The small map shows where you are heading. |
| 4 | Road Works | Orange barriers close some streets. Find another way round. |
| 5 | River Run | Only the bridges cross the river. Plan ahead. |
| 6 | Rainy Day | Puddles make the wheels slide. Slow down before you turn. |
| 7 | Low Tank | Watch the fuel. Stop on the green pump pad to fill up. |
| 8 | Night Owl | Headlights only. The arrow and the small map are your friends. |
| 9 | Festival Day | Closed streets, busy roads and two bridges. |
| 10 | Golden Meter | The longest night of the year: rain, traffic, fuel and six fares. |

**Stars:** ★ carry every passenger · ★ stay within the bump limit · ★ finish within the par time.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
88-city-cabbie/
├── index.html   the bar above the game, the canvas, touch buttons, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:city-cabbie`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Arcade car handling
The cab keeps only a heading and a speed. Steering turns the heading more the faster you go, up to a limit, so it cannot spin on the spot.

### 2. A city from two numbers
`nx` and `ny` give a grid of blocks. Buildings, water and road works are all plain rectangles, so one collision check covers them.

### 3. Seeded levels
Passengers and destinations come from a seeded random generator, so every shift is the same each time you play it.

### 4. Polite traffic
Other cars drive from crossing to crossing and brake for whatever is in front. A patience timer breaks jams.

---

## ✅ Testing

Automated checks cover driving, pointer driving, pick-ups, fuel, puddles, screens, input, pausing and saving (`npm test -- 88-city-cabbie`). A **robot driver** plays all 10 shifts with a path finder and must earn three stars on each, so every shift is known to be winnable.

## 💡 Ideas to extend it

- Passengers who share the cab
- Traffic lights
- A free-roam mode

---

[Back to the collection](../../README.md)
