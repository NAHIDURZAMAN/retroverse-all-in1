# 126 · Crater Lander

> **Level:** ⭐⭐ · **Genre:** Lunar landing · **Style:** Ochre moon under a violet dusk · **Status:** ✅ Complete

One small lander, one engine and a limited tank. Lean, burn and touch down gently on the striped pads, through dust wind, heavy gravity, drifting boulders and onto a barge that never stands still.

![Crater Lander gameplay](../../assets/screenshots/126-crater-lander.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Made for Chrome, Firefox and Edge on Windows and Linux, and for phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Turn | `←` / `→` or `A` / `D` | ↶ ↷ |
| Fire the engine | `↑`, `W` or `Space` (hold) | ▲ |
| Fire and lean | – | Hold the mouse or a finger towards that side |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A touchdown is safe when both feet are on a pad, the lander is nearly upright and both speeds are small. The light under the fuel bar turns green when your speed and tilt are safe.
- On levels with several pads every touchdown fills the tank; fire again to take off.
- The mark on the fuel bar shows how much you need to keep for the third star.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Quiet Plain | Fire the engine to slow down. Touch down gently on the striped pad. |
| 2 | Sideways Drift | You arrive moving sideways. Lean against the drift to stop it. |
| 3 | Deep Crater | The pad hides at the bottom of a narrow crater. |
| 4 | Needle Spires | Climb over the spires, then come down behind them. |
| 5 | Dust Wind | A steady wind pushes you to the right. Watch the arrow. |
| 6 | Heavy Moon | Gravity is much stronger here. Start braking early. |
| 7 | Supply Run | Deliver to both pads. Each touchdown fills the tank again. |
| 8 | The Barge | The pad is a barge that never stands still. Match its speed. |
| 9 | Tumbling Rocks | Boulders drift across the sky. Choose your moment. |
| 10 | Grand Tour | Three deliveries, a light wind and one stray boulder. |

**Stars:** ★ make every delivery · ★ touch down softly every time · ★ keep enough fuel (the level says how much).

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
126-crater-lander/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:crater-lander`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Gravity and thrust

Every step adds gravity to the falling speed and, while the engine burns, a push in the direction the lander points: `sin(angle)` sideways and `cos(angle)` up.

### 2. Turning a shape

`hullPoint()` rotates the feet and the body with the ship, so a tilted lander really touches the ground with one corner first.

### 3. Ground as a line of points

`groundY()` finds the two points around an x position and blends between them.

---

## ✅ Testing

Automated checks (`npm test -- 126-crater-lander`): the physics, landing rules, all screens, saving and damaged saves. A **robot pilot** also flies all 10 levels and earns three stars on each. Run in Chrome.

## 💡 Ideas to extend it

- Caves with a ceiling
- Cargo that makes the lander heavier
- A daily random landscape

---

[Back to the collection](../../README.md)
