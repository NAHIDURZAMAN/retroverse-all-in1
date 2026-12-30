# 92 · Frontier Banners

> **Level:** ⭐⭐⭐ · **Genre:** Small real-time strategy · **Style:** Painted valley map and cloth banners · **Status:** ✅ Complete

A green valley with a river bend, your blue keep at the bottom and the red captain's at the top. Your Hands gather gold and wood (timber). Raise a Yard, train spearmen, archers and riders, make room with Tents, guard your home with a Tower, and pull the red keep down before their raids pull down yours.

The name, art, sounds and levels are original.

![Frontier Banners gameplay](../../assets/screenshots/92-frontier-banners.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Train Hand, Spear, Archer, Rider | `1` `2` `3` `4` | Tap the button |
| Build Tents, Yard, Tower | `5` `6` `7`, then `Space` on the spot | Tap the button, then the spot |
| Move the cursor | Arrows or `WASD` | — |
| Choose a unit, give an order | `Space` / `Enter` | Tap |
| Choose many | `Q` all soldiers, `E` all hands | Drag a box, or **All band** |
| Let go of the choice | `X` | — |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Hands find work by themselves. Choose one and tap a grove or a quarry to change its job.
- With soldiers chosen, tap open ground to march there, or a red unit or building to attack it.
- **Spearmen** beat riders, **riders** beat archers, **archers** beat spearmen.
- You start with room for 8 folk; every Tents adds 6.
- Soldiers defend themselves, and go for red units before red buildings.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Banner | Gather, raise a Yard, train spearmen and march. |
| 2 | Tent Town | Tents make room for a bigger band. |
| 3 | Bowstrings | Archers join in. |
| 4 | The Watchtower | A tower of your own, and earlier raids. |
| 5 | Hoofbeats | Riders complete the circle of counters. |
| 6 | Red Arrows | The rival masses archers behind a tower. |
| 7 | Iron Gate | Two towers guard the red keep. |
| 8 | Wild Charge | Red riders come early. |
| 9 | Long War | A rich rival who never stops. |
| 10 | The Crimson Hold | Their greatest keep and biggest band. |

**Stars:** ★ pull down the red keep · ★ your keep never drops below 70% strength · ★ win within the time shown.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
92-frontier-banners/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, the rival captain, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:frontier-banners`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. One set of rules for both sides
The rival uses the same `train()` and `build()` as you do. Its "brain", `rivalThinks()`, only runs once a second and chooses what to ask for.

### 2. Orders and states
Every unit has one `order` (gather, build, move or attack). `stepUnit()` looks at it and takes one small step, which is enough to make a whole village look busy.

### 3. Counters
The `BONUS` table gives each soldier one favourite target, so no single kind wins everything.

---

## ✅ Testing

58 automated checks run in real Chrome (`npm test -- 92-frontier-banners`): the screens and saving, gathering, building, training, the counters, keyboard and pointer input, and the rival. A **robot player** plays all 10 levels and wins each one, including at least one three-star win per level.

## 💡 Ideas to extend it

- Walls and a ford that units must walk round (needs path finding)
- A second rival on the side of the valley
- Upgrades at the Yard
