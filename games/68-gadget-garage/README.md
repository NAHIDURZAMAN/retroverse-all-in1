# 68 · Gadget Garage

> **Level:** ⭐⭐⭐ · **Genre:** Build-a-vehicle physics puzzle · **Style:** A tinkerer’s shed under a morning sky · **Status:** ✅ Complete

Bolt a driver, frames, wheels, rockets and balloons onto a 6 × 4 grid, press GO, and find out whether your contraption reaches the flag.

![Gadget Garage gameplay](../../assets/screenshots/68-gadget-garage.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a part | `1`–`7` or `Q` / `E` | Tap it in the tray |
| Place / remove | Arrows, then `Space` / `X` | Tap a square (again to remove) |
| Show a working build | `H` | Hint |
| Start | `G` | GO |
| Drive and lean | `←` / `→` | ◀ ▶ |
| Fire rockets | `Space` (hold) | 🚀 |
| Pop a balloon | `↓` | POP |
| Back to the workshop | `E` | 🔧 Rebuild |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Every part must touch the driver, directly or through other parts.
- **Motor wheels** drive; plain wheels only roll; **big wheels** cross bumps.
- **Rockets** push for a short time, **balloons** lift; in the air the arrows tilt the machine.
- You lose by falling in the water or landing upside down. Your build is kept for the next try.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Bolt | Put the driver and two motor wheels on the grid, then press GO. |
| 2 | Porridge Hill | Motor wheels climb. Plain wheels only roll along. |
| 3 | Washboard Lane | Big wheels shrug off bumps. |
| 4 | Puddle Jump | A rocket pushes forward. Fire it at the top of the ramp. |
| 5 | The Steep Loaf | Too steep for a heavy truck. Build light, or add some push. |
| 6 | Balloon Gorge | Balloons lift you. Steer in the air with left and right, pop them to sink. |
| 7 | Low Bridge | Duck! A tall contraption will not fit under the bridge. |
| 8 | Two Ditches | Two gaps and two rockets. Keep the nose level with left and right. |
| 9 | Sky Ledge | The flag sits high up. Float, steer, then pop to land. |
| 10 | Grand Contraption | Bumps, a bridge, a gorge and a climb. Bring everything. |

**Stars:** ★ reach the flag · ★ grab the golden cog · ★ use no more parts than the level allows (the driver is free).

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
68-gadget-garage/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:gadget-garage`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. One rigid body from a grid

The parts on the grid become one body: its mass, centre of mass and inertia are added up from the cells.

### 2. Impulses at contact points

Round colliders are tested against the ground lines. Each touch gets a push along the normal, then one along the ground: motors aim for a speed, free wheels roll, crates scrape.

### 3. Flood fill for loose parts

Starting at the driver, the game visits every touching square. Any part it never reaches is loose.

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 68-gadget-garage`): workshop rules, keyboard and pointer input, physics, all screens and saving. A **robot driver** builds the hint machine for every level and earns three stars on all 10.

## 💡 Ideas to extend it

- Springs, hinges and propellers
- A level editor for new roads
- Share a build as a short text

---

**Previous:** [67 · Thirsty Garden](../67-thirsty-garden/README.md) · [Back to the collection](../../README.md)
