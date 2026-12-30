# 87 · Monsoon Rally

> **Level:** ⭐⭐⭐ · **Genre:** Rally stages against the clock · **Style:** Wet leaves and road-book paper · **Status:** ✅ Complete

Ten rally stages in the rain, seen from above. A co-driver calls each corner before you reach it (on screen, with a beep, and spoken aloud where the browser can speak). Mud slides, water drags, and the trees are very solid.

![Monsoon Rally gameplay](../../assets/screenshots/87-monsoon-rally.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in browsers on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Gas | `↑` or `W` | ▲, or hold ahead of the car |
| Brake / reverse | `↓` or `S` | ▼ |
| Steer | `←` / `→` or `A` / `D` | ◀ ▶, or hold to one side |
| Handbrake | `Space` or `Enter` | ✋ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Corners are called from **1** (very tight) to **6** (gentle), plus **hairpins**.
- Grass is slow, and trees and rocks do damage. At 100% damage the car retires.
- The second half of each stage is the first half in a mirror.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Tea Garden | Wide gravel and kind corners. Your co-driver calls them early. |
| 2 | Red Clay | Mud is slippery and slow. Brake before it, not in it. |
| 3 | River Fords | Water drags the car down. Keep it straight through the ford. |
| 4 | Bamboo Bends | Corner after corner. Listen for the next one. |
| 5 | Hairpin Hill | Hairpins! Slow right down, or pull the handbrake. |
| 6 | Fallen Rocks | The rain has brought stones down. Steer round them. |
| 7 | Paddy Lanes | Narrow banks between flooded fields. |
| 8 | Black Forest Mud | Almost all mud. Gentle hands. |
| 9 | Cloud Pass | A long, narrow climb into the clouds. |
| 10 | Monsoon Final | Everything at once, in the heaviest rain. Good luck! |

**Stars:** ★ finish within the time limit · ★ beat the silver time · ★ beat the gold time. The times are shown before each stage.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
87-monsoon-rally/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:monsoon-rally`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

- **A road from text:** `L3m` means a left corner of grade 3 in mud. The same note builds the road and makes the co-driver's call.
- **Grip:** the velocity is split into *along* and *sideways*; each surface removes the sideways part at its own rate.
- **Finding your place:** only points near the last one are searched, which is quick and cannot jump to another part of the road.

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 87-monsoon-rally`). A **robot driver** finishes every stage with three stars, and a slower, careful one finishes them all inside the time limit.

---

**Previous:** [86 · Dusk Drag](../86-dusk-drag/README.md) · [Back to the collection](../../README.md)
