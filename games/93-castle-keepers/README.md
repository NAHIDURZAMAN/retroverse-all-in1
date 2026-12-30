# 93 · Castle Keepers

> **Level:** ⭐⭐⭐ · **Genre:** Base builder · **Style:** Moonlit stone and torchlight · **Status:** ✅ Complete

Your keep stands alone in the dark. Spend your coins on walls, arrow towers, spike pits, mills and mangonels, then ring the bell. The raiders come out of their torchlit gates and take the cheapest way in: round a wall if that is short, through it if it is not.

The name, art, sounds and levels are original.

![Castle Keepers gameplay](../../assets/screenshots/93-castle-keepers.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a piece | `1`–`5`, `X` to remove | Tap the button |
| Choose a square | Arrows or `WASD` | Tap the square |
| Place / take down | `Space` or `Enter` | Tap |
| Ring the bell | `N` | 🔔 |
| Fast raid on / off | `F` | 🔔 during a raid |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

| Piece | Coins | What it does |
|---|---|---|
| Wall | 10 | Blocks the way until it is broken |
| Arrow tower | 50 | Shoots the raider closest to getting in |
| Spike pit | 20 | Hurts every raider on it; never wears out |
| Mill | 60 | 30 extra coins every dawn |
| Mangonel | 90 | Long-range stones that hit a crowd, but not next to itself |

- The dotted lines show the way bandits will walk. Change your walls and watch them move.
- A new piece can be taken down for all its coins; after a raid you get back half.
- At dawn the masons mend everything except the keep.
- **Brutes** break walls fast, **shields** turn most arrows aside (use stones and spikes), **climbers** go over walls.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | The Old Gate | Arrow towers beside one road. |
| 2 | Stone Walls | Make the road long. |
| 3 | Pitch and Spikes | Spike pits, and quick runners. |
| 4 | The Ram | Brutes smash through walls. |
| 5 | Two Roads | Two gates, and the mill. |
| 6 | Slingstones | The mangonel arrives, with marsh to slow raiders. |
| 7 | Shield Line | Arrows are not enough. |
| 8 | Ladders | Climbers go over your walls. |
| 9 | Three Fires | Three roads and four nights. |
| 10 | The Long Night | Every raider, from every side, for five nights. |

**Stars:** ★ survive every raid · ★ keep at 75% strength or more · ★ lose no more than 3 buildings.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
93-castle-keepers/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, building, paths, raids, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:castle-keepers`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Paths that see walls as a price
`field()` uses **Dijkstra's method** from the keep outwards. A wall is not "impossible", only expensive: the time it takes to break it. One rule makes raiders walk round, or smash through, whichever is quicker.

### 2. A different map for every raider
Brutes break walls quickly and climbers hardly notice them, so each kind gets its own cost map and may choose its own way.

### 3. Aim at the most dangerous one
A tower picks the raider with the shortest way left to the keep, not simply the nearest.

---

## ✅ Testing

57 automated checks run in real Chrome (`npm test -- 93-castle-keepers`): the screens and saving, building, paths, raids, keyboard and pointer input. A **robot player** defends all 10 levels and proves that each one can be won with three stars.

## 💡 Ideas to extend it

- Gates that your own soldiers can sally out of
- A level editor for grounds and raids
- Upgrades for towers
