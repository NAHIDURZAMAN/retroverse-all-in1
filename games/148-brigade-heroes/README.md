# 148 · Brigade Heroes

> **Level:** ⭐⭐ · **Genre:** Fire rescue · **Style:** Night street, red engine, warm flames · **Status:** ✅ Complete

Flames are climbing the block and people and pets are waiting at the windows. Aim the hose, keep the fire from spreading and send the ladder before the smoke gets too thick. An original game.

![Brigade Heroes gameplay](../../assets/screenshots/148-brigade-heroes.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Aim the hose | Arrow keys or `W` `A` `S` `D` | Move the mouse or a finger |
| Spray water | `Space` (hold) | Hold |
| Send the ladder to the window under the crosshair | `E` or `Enter` | Tap the person or pet |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The ladder only goes to a window that is **not** burning. Put that fire out first.
- One ladder at a time, and high windows take longer.
- Fire jumps to the windows next door. An orange glow warns you; water keeps a window safe for a few seconds.
- The bar under each person or pet is their air. Flames make it drop fast.
- The water tank empties while you spray and fills again when you let go.
- In windy levels the water lands to the side of your crosshair: aim against the wind.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Toast Trouble | Hold to spray. When a window with someone in it is not burning, tap them to send the ladder. |
| 2 | Curious Cat | Fire spreads to windows next to it. Put it out early. |
| 3 | Two Floors Up | The ladder helps one at a time, and high windows take longer. |
| 4 | Pet Shop | Lots of furry friends. Watch whose air is running low. |
| 5 | Windy Corner | Gusts push the water. Watch where it lands and aim against the wind. |
| 6 | Bakery Blaze | The ovens started it. Fire is climbing from below. |
| 7 | Narrow Tower | Six floors, three windows each. The top is a long climb. |
| 8 | Toy Factory | Fires on both sides. Do not leave one side waiting. |
| 9 | Storm Night | Strong gusts and fast fire. Save water for where it matters. |
| 10 | Grand Hotel | The whole brigade is counting on you. Everyone out! |

**Stars:** ★ save everyone and put out every fire · ★ keep the damage under the limit shown · ★ finish within the time shown.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
148-brigade-heroes/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:brigade-heroes`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A grid as a building
Each floor is a string, so a level is a small picture in the code. Neighbours are the cells one step away, and fire spreads through them.

### 2. Numbers that fill up
Every window collects **heat** from burning neighbours. At 1 it catches fire. Air, water and damage are bars of the same kind.

### 3. A little state machine
The ladder goes out, picks somebody up, comes back, and only then is free again.

---

## ✅ Testing

50 automated checks run in real Chrome (`npm test -- 148-brigade-heroes`): screens, saving, water, fire, ladder and controls. A **robot firefighter** with a reaction delay plays all 10 levels five times each and earns three stars, so every level can be won. Firefox was not available when this was built.

## 💡 Ideas to extend it

- A second crew member who holds a safety net
- Water-pressure upgrades bought with points
- Night shifts with several buildings

---

[Back to the collection](../../README.md)
