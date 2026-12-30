# 69 · Ruin Sprinter

> **Level:** ⭐⭐⭐ · **Genre:** Behind-the-runner endless runner · **Style:** Sunset over old stone · **Status:** ✅ Complete

Sprint along a crumbling causeway above the clouds while ember crows give chase. Change lanes, turn sharp corners, leap over fallen stones and holes, and slide under arches.

![Ruin Sprinter gameplay](../../assets/screenshots/69-ruin-sprinter.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Change lane, turn a corner | `←` / `→` or `A` / `D` | ◀ ▶ or swipe sideways |
| Jump | `↑`, `W` or `Space` | ▲ or swipe up |
| Slide | `↓` or `S` | ▼ or swipe down |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- When **TURN LEFT / TURN RIGHT** appears, press that way. Miss it and you run off the edge.
- Stones, arches and pillars make you stumble; the third stumble ends the run. A hole ends it at once.
- **Endless run** goes on as long as you do, getting faster.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | The First Stones | Jump the fallen stones. Three stumbles and the crows have you. |
| 2 | Under the Arches | Slide under the old arches. |
| 3 | Pillar Walk | Toppled pillars block a lane. Step around them. |
| 4 | First Corner | The road turns. Press left or right when the arrow appears. |
| 5 | Broken Causeway | Holes in the road. Missing one is the end. |
| 6 | Crooked Temple | Corners come quickly here. |
| 7 | Evening Span | Everything the ruins have. |
| 8 | Wind Bridge | Faster now. Look further down the road. |
| 9 | Crow Roost | They are awake. All of them. |
| 10 | The Sun Gate | One long dash to the gate. |

**Stars:** ★ reach the gate · ★ gather 60% of the sun coins · ★ never stumble.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
69-ruin-sprinter/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:ruin-sprinter`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Perspective with one division

`project()` divides by the distance from the camera: far things become small and move towards the horizon.

### 2. A road as a list

Obstacles, coins and corners are just entries sorted by distance. A seeded random number generator builds the same road every time, and the endless run keeps adding to it.

### 3. Forgiving controls

A jump or slide pressed slightly early is remembered for a moment, and a turn can be pressed from several metres before the corner.

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 69-ruin-sprinter`): moving, every obstacle, turns, swipes, all screens and saving. A **robot runner** earns three stars on all 10 levels and survives the endless run for over 1,200 m.

## 💡 Ideas to extend it

- Power-ups such as a coin magnet
- Stairs and slopes
- Day and night sections

---

**Previous:** [68 · Gadget Garage](../68-gadget-garage/README.md) · [Back to the collection](../../README.md)
