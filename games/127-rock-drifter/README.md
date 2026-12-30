# 127 · Rock Drifter

> **Level:** ⭐⭐ · **Genre:** Space rock shooter · **Style:** Painted deep-sea sky and a coral tug · **Status:** ✅ Complete

Fly a salvage tug through tumbling rocks: turn, give a push, shoot and drift. Big rocks break into smaller ones, ember rocks explode, red drones hunt you and a whirlpool tries to pull you in.

![Rock Drifter gameplay](../../assets/screenshots/127-rock-drifter.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Made for Chrome, Firefox and Edge on Windows and Linux, and for phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Turn | `←` / `→` or `A` / `D` | ↶ ↷, or the tug faces the pointer |
| Thrust | `↑` or `W` | ▲ or right mouse button |
| Shoot | `Space` (hold) | ● , left mouse button or hold a finger |
| Blink to an empty spot | `↓` or `S` | ◇ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The edges of the field are joined, for you, the rocks and your shots.
- The hull takes 3 hits. A short shield protects you after each one.
- Blinking needs 5 seconds to recharge.
- **Iron** needs two hits, **embers** blow up nearby rocks, **crystal** leaves shards worth points.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Drift | Turn, give a short push and shoot. Big rocks break into smaller ones. |
| 2 | Loose Gravel | The edges join up: what leaves one side comes back on the other. |
| 3 | Crystal Seam | Teal crystal rocks drop shards. Fly over them for bonus points. |
| 4 | Ember Field | Ember rocks explode and break everything close by. |
| 5 | Iron Belt | Grey iron rocks need two hits. |
| 6 | Hunters | Red drones follow you. Shoot them before they reach you. |
| 7 | Whirlpool | The whirlpool pulls your tug. Do not fall into the middle. |
| 8 | Rush Hour | Smaller room, faster rocks. Blink away when it gets tight. |
| 9 | Foundry | Iron, embers and three hunters at once. |
| 10 | The Maelstrom | Everything at once, around the whirlpool. |

**Stars:** ★ clear the whole field · ★ never take a hit · ★ finish within the time shown for the level.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
127-rock-drifter/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:rock-drifter`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Momentum

Thrust changes the speed, not the position, so the tug keeps drifting. A small drag slows it down again.

### 2. A world that wraps

`shortest()` gives the distance across the joined edges, used for hits, hunting drones and drawing.

### 3. Splitting

`breakRock()` removes a rock and makes two smaller, faster ones; ember blasts call it again on the neighbours.

---

## ✅ Testing

Automated checks (`npm test -- 127-rock-drifter`): flying, shooting, every rock kind, drones, the whirlpool, all screens, saving and damaged saves. A **robot player** plays all 10 levels with several seeds; each level can be won with three stars. Run in Chrome.

## 💡 Ideas to extend it

- Cargo to tow home
- Rocks with armour on one side
- An endless mode with a high score

---

[Back to the collection](../../README.md)
