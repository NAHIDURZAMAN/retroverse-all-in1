# 53 · Tiny Builders

> **Level:** ⭐⭐⭐ · **Genre:** Construction puzzle for children · **Style:** Bright building site · **Status:** ✅ Complete

Drive **Toby** the truck, **Daisy** the digger, **Rocco** the dozer and **Coco** the crane, and follow the plan at the top to build a village floor by floor. There is no clock, and every move can be undone.

![Tiny Builders gameplay](../../assets/screenshots/53-tiny-builders.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Made for computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Drive | Arrows or `W` `A` `S` `D` | Tap a square, pile or site |
| Work (load, unload, dig, build) | `Space` | ✋ Work, or tap the machine |
| Switch machine | `Tab`, `Q` or `1`–`4` | Tap a machine, or ⇄ Switch |
| Undo | `U` | ↶ Undo |
| Hint | `H` | 💡 Hint |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- **Toby** carries one material. **Daisy** digs foundations. **Rocco** clears rubble by driving into it. **Coco** carries too, and reaches two squares, even over water.
- The glowing square is the next step of the plan.

## 🗺️ Levels

| # | Name | Moves for 3 ★ |
|---|---|---|
| 1 | First Delivery | 15 |
| 2 | Dog House | 31 |
| 3 | Dig First | 27 |
| 4 | Rubble Road | 29 |
| 5 | Across the Stream | 19 |
| 6 | Twin Cottages | 57 |
| 7 | Stony Yard | 55 |
| 8 | Island Tower | 24 |
| 9 | Bridge Town | 37 |
| 10 | Grand Castle | 76 |

**Stars:** ★ finish the building · ★ use at most 1.5 × the target moves · ★ reach the target without a hint.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
53-tiny-builders/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:tiny-builders`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### 1. Levels as text maps
Each yard is eight short strings, so a new level can be drawn in a minute.

### 2. States that never change in place
`drive()` and `work()` return a new state. Undo is just a list of old states.

### 3. Breadth-first search for hints
`solveStep()` finds a short way to finish the next step, trying one machine first, then teams of two, then everybody. The target moves of each level are the total of its answers.

---

## ✅ Testing

Automated checks in real Chrome (`npm test -- 53-tiny-builders`): all screens, saving, driving, tapping, every machine, and a robot that builds all 10 levels with 3 stars.
