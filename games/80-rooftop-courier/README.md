# 80 · Rooftop Courier

> **Level:** ⭐⭐⭐⭐ · **Genre:** Parkour platformer · **Style:** Paper-cut city at sunset · **Status:** ✅ Complete

A parcel, ten neighbourhoods and no time for stairs. Sprint over sunset roofs, kick from wall to wall, ride washing lines and dodge camera drones.

![Rooftop Courier gameplay](../../assets/screenshots/80-rooftop-courier.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Run | `←` / `→` or `A` / `D` | ◀ ▶, or hold ahead of the courier |
| Jump / wall jump | `↑`, `W` or `Space` | ⤒, or hold above the courier |
| Let go of a cable | `↓` or `S` (or jump) | ▼ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Hold jump longer to fly higher.
- Push against a wall to slide slowly, then jump to kick off it.
- Jump into a cable to ride it down; jump again to leap off.
- Steam vents, drones and the street each cost one of 3 lives. Flags save your place.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Parcel | Run and jump. Hold jump longer to fly higher. Bring the parcel to the green door. |
| 2 | Up and Over | Roofs go up and down. Steam vents bite, so hop over them. |
| 3 | Chimney Climb | Slide down a wall, then jump to kick off it. Bounce from wall to wall to climb. |
| 4 | Washing Lines | Jump into a cable to ride it. Jump again to let go. |
| 5 | Steam Works | Flags save your place. Watch your feet. |
| 6 | Striped Awnings | Land on an awning and it flings you sky high. |
| 7 | Old Skylights | Cracked glass gives way a moment after you step on it. Keep moving! |
| 8 | Drone Watch | Delivery drones patrol here. Time your run past them. |
| 9 | Clock Quarter | A tall climb, a long cable and a row of broken glass. |
| 10 | Midnight Express | Everything at once. The most urgent parcel in town! |

**Stars:** ★ deliver the parcel · ★ collect every letter · ★ arrive within the level’s time.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
80-rooftop-courier/
├── index.html   the bar above the game, the canvas, touch buttons, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:rooftop-courier`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Forgiving jumps
*Coyote time* still allows a jump 0.1 s after you run off a roof, and a *jump buffer* remembers a press made just before landing.

### 2. Move one axis at a time
The courier moves across, is pushed out of walls, then moves down. Corners stop being a problem.

### 3. A cable is a number
On a zip line only `zipT` (0 to 1 along the cable) changes; the position follows from it.

### 4. Time instead of state
A drone's position is calculated from the clock alone, so it needs no saved state and replays exactly.

---

## ✅ Testing

Automated checks cover movement, wall jumps, cables, awnings, skylights, dangers, screens, pointer and keyboard input, pausing and saving (`npm test -- 80-rooftop-courier`). A **recorded run** of each of the 10 levels is replayed and must reach the door with every letter, so every level is known to be winnable with three stars.

## 💡 Ideas to extend it

- A ghost of your best run
- Wind gusts that change your jumps
- A level editor

---

[Back to the collection](../../README.md)
