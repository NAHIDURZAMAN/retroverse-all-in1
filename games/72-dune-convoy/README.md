# 72 · Dune Convoy

> **Level:** ⭐⭐⭐⭐ · **Genre:** Run-and-gun with a vehicle · **Style:** Sun-baked desert · **Status:** ✅ Complete

Scrap robots hold the desert road. Run, jump and blast your way to each beacon, and climb into the **Sandskipper**, a six-wheeled salvage buggy with its own cannon and armour.

![Dune Convoy gameplay](../../assets/screenshots/72-dune-convoy.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move | `←` / `→` or `A` / `D` | ◀ ▶ |
| Jump | `↑`, `W` or `K` | ⤒ |
| Shoot (hold) | `Space` or `J` | ✦, or hold on the picture to aim there |
| Climb in / hop out | `↓`, `S` or `E` | ⇩ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The blaster tilts towards the nearest robot in front of you. Mouse and finger aim by hand.
- Supply crates give a **fan shot**, **rapid fire** or a repair.
- The buggy takes the hits for you, fires a heavier shot and runs small robots over. When it is wrecked you are thrown clear.
- You have 5 hearts and 3 lives. Falling into a sinkhole costs a life and puts you back on solid ground.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Salt Flats | Hold fire and walk on. Scrap robots have taken the road to the beacon. |
| 2 | Broken Bridge | Jump over the sinkholes. |
| 3 | Skipper Yard | A Sandskipper is parked here. Stand next to it and press ↓ (or ⇩) to climb in. |
| 4 | Kite Country | Kite drones drop sparks from above. Your blaster tilts to follow them. |
| 5 | The Grinder | A huge crawler blocks the pass. Keep moving, jump its shots and do not stop firing. |
| 6 | Turret Row | Turrets cannot move. Hop their shots or roll over them with armour. |
| 7 | Hopper Gulch | Hoppers leap at you. Shoot them while they crouch. |
| 8 | Iron Caravan | Shield bots are tough. The buggy cannon makes short work of them. |
| 9 | Night Crossing | Everything at once, under the two moons. |
| 10 | Grinder Prime | The mother of all crawlers guards the last beacon. Bring everything. |

**Stars:** ★ reach the beacon (and scrap the Grinder where there is one) · ★ never lose a life · ★ finish within the time shown.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
72-dune-convoy/
├── index.html   the bar above the game, the canvas, all screens, touch buttons
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:dune-convoy`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### 1. One body at a time
`body()` returns the buggy when you sit in it and the hero when you do not. Movement, camera and collisions use it, so the vehicle needs no second copy of those rules.

### 2. A camera that follows
Everything lives in road coordinates. Drawing shifts the picture by `S.cam`, and the hills move slower than the ground, which makes depth.

### 3. Levels as short text
`foesAt('b900 h1200 d1500')` turns one line into a list of robots and where they wait. They wake up when they scroll into view.

### 4. Fair warnings
A robot's eye turns yellow just before it shoots, and sparks are slow enough to jump over.

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 72-dune-convoy`): movement, shooting, the buggy, lives, the boss, screens, saving and damaged saves. A **robot player** plays all 10 levels five times each and wins every run.

## 💡 Ideas to extend it

- A second vehicle that floats over sinkholes
- Robots that build walls across the road
- A two-player convoy

---

**Previous:** [71 · Iron Sparrow](../71-iron-sparrow/README.md) · **Next:** [73 · Canal Brawlers](../73-canal-brawlers/README.md) · [Back to the collection](../../README.md)
