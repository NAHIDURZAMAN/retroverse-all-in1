# 147 · Anthill Trails

> **Level:** ⭐⭐⭐ · **Genre:** Colony management · **Style:** Summer meadow · **Status:** ✅ Complete

Run an anthill through the year. Lay scent trails to berries, bread and cake, share your workers between them, hatch more, and keep guards ready for spiders and beetles. Fill the pantry before the frost.

![Anthill Trails gameplay](../../assets/screenshots/147-anthill-trails.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose food | `←` `→` | Tap the food |
| Lay a trail / bend it | `Space` | Tap the food / tap it again |
| Draw your own trail | | Drag from the nest to the food |
| More / fewer ants on the trail | `↑` `↓` | + Ant / − Ant |
| Hatch a worker (4 food) | `E` | Egg |
| Hatch a guard (8 food) | `G` | Guard |
| Send the guards | `F` | Tap a beetle or a spider |
| Cut the trail | `X` | Cut |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Ants walk the trail, pick up one piece and carry it home. A shorter trail brings food faster.
- A tapped trail can be straight, bent left or bent right. A drawn trail goes wherever you draw it.
- **Spiders** catch ants that cross their web. **Puddles** slow them down. **Rain** washes every trail away.
- **Beetles** walk to the nest, bite ants on the way and eat the pantry. Guards defend the nest by themselves; send them further when needed.
- Eggs cost food from the pantry: more ants now, or a fuller pantry sooner?
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Scent | Tap the crumbs to lay a trail. Add ants with +, hatch more with Egg. |
| 2 | Two Picnics | Near food is quick. Far food is plentiful. Share your ants wisely. |
| 3 | Silk Corner | A spider waits on the short way. Tap the food again to bend the trail round it. |
| 4 | Knock at the Door | Beetles are coming! Buy guards, then tap a beetle to send them. |
| 5 | Puddle Path | Ants wade slowly through puddles. Look for a dry way. |
| 6 | Greedy Neighbours | Many beetles. A strong guard pays for itself. |
| 7 | The Cake Keeper | The spider guards the cake itself. Send your guards to chase it off. |
| 8 | April Showers | Rain washes the scent away. Lay your trails again after each shower. |
| 9 | The Long March | The food is far away. Hatch a big family. |
| 10 | Before the Frost | Fill the great pantry before winter. Everything comes at once. |

**Stars:** ★ fill the pantry · ★ lose no more ants than the level allows · ★ finish within the time shown.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
147-anthill-trails/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:anthill-trails`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A trail is a list of points
`pointAt()` finds where an ant is from just one number: how far it has walked.

### 2. Curves from three points
Straight and bent routes are the same **quadratic Bézier** curve with a different middle control point.

### 3. Simple agents, busy colony
Each ant only knows "walk out, pick up, walk back". Managing how many do it makes the strategy.

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 147-anthill-trails`): trails, buying, spiders, puddles, beetles, rain, all screens, keyboard and pointer input, pausing and saving. A **robot player** plays all 10 levels several times and reaches three stars on each.

## 💡 Ideas to extend it

- Scouts that discover hidden food
- Bridges over puddles made of ants
- A second nest

---

[Back to the collection](../../README.md)
