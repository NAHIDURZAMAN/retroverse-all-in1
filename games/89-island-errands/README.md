# 89 · Island Errands

> **Level:** ⭐⭐⭐⭐ · **Genre:** Top-down mini open world · **Style:** Picture-book island · **Status:** ✅ Complete

Bread to carry, a cat to find, a lighthouse waiting for oil. Explore a small island on foot, by bicycle and by rowing boat, and lend a hand.

![Island Errands gameplay](../../assets/screenshots/89-island-errands.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Walk | Arrows or `WASD` | ◀ ▶ ▲ ▼, or hold where you want to head |
| Go to a place |  | Tap it (the way is found for you, boats included) |
| Get on or off a bicycle or boat | `Space` or `E` | 🔔 |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Yellow rings mark where something needs doing. Errands can be done in any order.
- A following friend can only keep up if you walk. If you lose them, go back.
- Row from a dock to reach the small islands, and step out beside land.
- Crabs and geese hold you still for a moment. Rain makes grass slow: use the paths.
- A day is lost only if the sun sets (at least four minutes).
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Hello, Island | Walk up to people to help them. The arrow shows the way to the nearest job. |
| 2 | Morning Post | Two jobs, in any order. Hop on a bicycle with Space or the bell button. |
| 3 | Orchard Day | Gather things by walking over them. |
| 4 | Where’s Biscuit? | A lost friend can only keep up if you walk. |
| 5 | Beach and Pond | Watch the crabs on the sand: a pinch holds you still. |
| 6 | The Lighthouse | Row to the lighthouse: go to a boat on a dock and press Space. Press it again beside land. |
| 7 | Goose Trouble | The geese by the farm like to chase. Keep out of their way. |
| 8 | Picnic Island | Uncle Rey wants to cross the water. Friends ride along in the boat. |
| 9 | Storm Warning | Rain makes the grass muddy. Stick to the paths. |
| 10 | Lantern Festival | The whole island needs you this evening. Plan your round. |

**Stars:** ★ finish every errand · ★ find all 3 hidden shells (before the last errand) · ★ finish within the par time.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
89-island-errands/
├── index.html   the bar above the game, the canvas, touch buttons, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:island-errands`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Errands as data
Each errand is a list of steps: stand here, gather these, take an item, be followed. Ten days are made from those few words.

### 2. Breadth-first path finding
A tap searches the tile grid for a way. Over water, the trip is planned as walk, row and walk again.

### 3. Following footprints
Friends walk along the trail you left, so they go around houses without any path finding of their own.

### 4. One island, many days
The map is drawn from a few ovals and lines; each day only changes what happens on it.

---

## ✅ Testing

Automated checks cover walking, bicycles, boats, tapping, holding, errands, followers, crabs, screens, input, pausing and saving (`npm test -- 89-island-errands`). A **robot islander** plays all 10 days on foot and by boat and must earn three stars on each, so every day is known to be winnable.

## 💡 Ideas to extend it

- A photo album of the islanders
- Weather that changes during a day
- A free-roam mode

---

[Back to the collection](../../README.md)
