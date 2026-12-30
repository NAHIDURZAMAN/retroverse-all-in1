# 91 · Harbor Hero

> **Level:** ⭐⭐⭐ · **Genre:** Open-district rescue (non-violent) · **Style:** Seaside postcard · **Status:** ✅ Complete

One amphibious rescue rover, one open harbor town, ten busy days. Fetch medicine, pick up swimmers, hose down smoking roofs, lead ducklings home, repair lamps and tow drifting boats, in any order you like.

![Harbor Hero gameplay](../../assets/screenshots/91-harbor-hero.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Drive | Arrows or `WASD` | Hold where you want to go |
| Boost | `Space` (hold) | ⚡ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

| Job | What to do |
|---|---|
| Medicine | Load it at the pharmacy, drive to the green flag |
| Swimmer | Pick them up in the water, take them to the clinic |
| Smoke | Stop close: the hose sprays by itself. Refill the tank in any water |
| Duckling | Touch it so it follows, lead it to the pond |
| Broken lamp | Hold still beside it |
| Drifting boat | Hook it and tow it to the south pier |

- The rover has two seats, shared by swimmers and medicine.
- Street carts stop for a standing rover; driving into one counts as a bump.
- Arrows at the screen edge and the minimap show every waiting job.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

First Shift · Splash! · Hot Chestnuts · Duckling Day · Lights Out · Adrift (current) · Market Saturday · Night Tide · Smoke on the Quay (fires grow back) · Harbor Hero Day.

**Stars:** ★ finish every job before the day ends · ★ few cart bumps · ★ finish within par time.

Progress is saved in `localStorage` under `retroverse:harbor-hero`.

## 🧠 What this game teaches

- **A tile map** where the kind of ground changes the speed.
- **Jobs as data:** every mission is a small object with a type and a state (`wait`, `carried`, `done`), so levels are only lists of places.
- **Followers:** ducklings trail each other like a chain.

## 📁 Files

```
91-harbor-hero/
├── index.html   bar, canvas, touch button, screens
├── style.css    colours and layout
├── game.js      town, levels, jobs, drawing, then screens, saving and the main loop
└── README.md
```

## ✅ Testing

Automated checks (`npm test -- 91-harbor-hero`) cover the rules, screens, input and saving, check that every job place can be reached, and let a robot rescuer finish all 10 levels with three stars.

[Back to the collection](../../README.md)
