# 90 · Siren Chase

> **Level:** ⭐⭐⭐ · **Genre:** Top-down police pursuit · **Style:** Blue hour, red and blue light · **Status:** ✅ Complete

You drive the patrol car. A runaway is loose in town: follow it close until the green pull-over meter is full. Ten towns with traffic, parks, roadblocks, night shifts and up to three runaways in a row. Nobody gets hurt: the chase ends when the other car pulls over.

![Siren Chase gameplay](../../assets/screenshots/90-siren-chase.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Drive | Arrows or `WASD` | Hold where you want to go |
| Turbo | `Space` (hold) | ⚡ |
| Set a roadblock | `X` or `E` | 🚧 |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Staying close fills the meter. A bump from your car fills a big piece of it at once.
- Turbo empties while you use it and slowly fills again.
- A roadblock closes the tile you are on for a short while. The runaway and other drivers must turn back; you can drive through.
- Town drivers keep to the right. Do not crash into them.
- The arrow at the screen edge and the minimap show where the runaway is.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What is new |
|---|---|---|
| 1 | First Call | Follow close |
| 2 | Market Streets | Traffic |
| 3 | Roadblock | Barriers |
| 4 | The Long Park | A town split in two |
| 5 | Double Trouble | Two runaways |
| 6 | Old Quarter | Many corners |
| 7 | Rush Hour | Full streets |
| 8 | Night Shift | Headlights only |
| 9 | Getaway Artists | Three runaways |
| 10 | City Finale | Everything, at night |

**Stars:** ★ stop every runaway before the time runs out · ★ few traffic bumps · ★ finish within par time.

Progress is saved in `localStorage` under `retroverse:siren-chase`.

## 🧠 What this game teaches

- **Breadth-first search** measures street distance from your car; at every crossing the runaway picks a tile that is farther from you.
- **Two kinds of movement:** your car is steered freely and pushed out of buildings; other cars slide from tile centre to tile centre.
- **A camera** that follows the car over a town bigger than the screen, with a minimap and an off-screen arrow.

## 📁 Files

```
90-siren-chase/
├── index.html   bar, canvas, touch buttons, screens
├── style.css    colours and layout
├── game.js      levels, town, cars, drawing, then screens, saving and the main loop
└── README.md
```

## ✅ Testing

Automated checks (`npm test -- 90-siren-chase`) cover the rules, screens, input and saving, check that every town is connected without dead ends, and let a robot driver play all 10 levels.

[Back to the collection](../../README.md)
