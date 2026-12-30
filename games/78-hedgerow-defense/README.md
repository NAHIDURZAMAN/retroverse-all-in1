# 78 · Hedgerow Defense

> **Level:** ⭐⭐⭐ · **Genre:** Lane tower defense · **Style:** Painted seed packet · **Status:** ✅ Complete

Slugs, snails, beetles, crickets and moths are marching out of the hedge towards your lettuce. Plant helpers in five lanes: dew wells to pay for everything, hedgehogs that flick quills, brambles, a frog, chilli pots, lavender and a bee hive. A goose guards each lane as a last resort, once.

Inspired by the lane defense games of the PC and early smartphone years. The name, characters, art, sounds and levels are original.

![Hedgerow Defense gameplay](../../assets/screenshots/78-hedgerow-defense.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a card | `1`–`7`, `X` for the spade | Tap the card |
| Choose a bed | `←` `↑` `→` `↓` or `WASD` | Tap the bed |
| Plant / dig / gather | `Space` or `Enter` | Tap |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

| Helper | Dew | What it does |
|---|---|---|
| Dew Well | 50 | Makes a drop of 25 dew every 9 seconds |
| Hedgehog | 100 | Shoots quills up its lane |
| Bramble | 50 | A thick wall that walking pests must chew through |
| Frog | 150 | A strong tongue with a short reach |
| Chilli | 125 | Explodes once, hitting three lanes |
| Lavender | 100 | Slows the pests in its lane |
| Bee Hive | 225 | Sends bees up its own lane and both neighbours |

- Drops can be tapped at once; after 5 seconds they collect themselves.
- Crickets leap over the first helper that is not a bramble. Moths fly over everything.
- When a pest reaches the fence, that lane's goose clears the whole lane. A second time and the garden is lost.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Three Little Beds | Dew Wells make dew. Hedgehogs flick quills up their lane. |
| 2 | The Bramble Wall | Snails are tough. A bramble holds them while the quills fly. |
| 3 | Frog Pond | A frog snaps up whatever comes close. |
| 4 | Cricket Night | Crickets leap over the first helper they meet. |
| 5 | Chilli Patch | A chilli pot goes off with a bang. Use it when they crowd. |
| 6 | Moth Lantern | Moths fly over everything. Only quills, frogs and bees reach them. |
| 7 | Lavender Walk | Lavender scent makes pests sleepy and slow. |
| 8 | The Bee Yard | Bees from a hive guard three lanes at once. |
| 9 | Long Summer Dusk | They keep coming. Spend your dew wisely. |
| 10 | The Snail King | His Slowness has arrived, with all his friends. |

**Stars:** ★ keep every pest out · ★ never need a goose · ★ lose two helpers or fewer.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
78-hedgerow-defense/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:hedgerow-defense`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

1. **Waves as text.** `'bbnnm'` is two beetles, two snails and a moth. The lanes are drawn from a seeded random generator, so each level is the same every time.
2. **An economy.** Every well planted early pays for more hedgehogs later.
3. **Counters.** Each pest ignores one kind of defence, so one helper is never enough.

## ✅ Testing

Automated checks (`npm test -- 78-hedgerow-defense`) cover the screens, saving, every helper and pest rule, the goose, and keyboard and pointer input. A **robot gardener** plays all 10 levels and wins each with three stars, and a garden with no helpers loses.

## 💡 Ideas to extend it

- Night levels where wells work slower
- Helpers that can be upgraded
- An endless mode
