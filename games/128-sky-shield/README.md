# 128 · Sky Shield

> **Level:** ⭐⭐ · **Genre:** Air defence · **Style:** Night chart over a mountain valley · **Status:** ✅ Complete

Stones are falling out of the night. Three lamps in the valley can send up flares: burst them in the right place and the six towns stay lit.

![Sky Shield gameplay](../../assets/screenshots/128-sky-shield.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Aim | arrows or `W` `A` `S` `D` | Move the mouse |
| Fire a flare | `Space` | Click or tap the sky |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A flare flies from the nearest lamp that still has one and bursts where you aimed, so **aim ahead** of the stone.
- A broken stone makes a small burst of its own: chains happen.
- **Iron** needs two bursts, **embers** split in three, **comets** are fast and **wisps** sway.
- A stone that lands can darken a town or knock out a lamp. Fewer than 3 towns lit loses the level.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Frost | Tap the sky just ahead of a falling stone. The burst does the rest. |
| 2 | Shower Night | More stones, closer together. One burst can catch two. |
| 3 | Iron Rain | Grey iron stones survive one burst. Give them a second. |
| 4 | Embers | Orange embers split in three half way down. Catch them high. |
| 5 | Blue Visitors | Comets are twice as quick. Aim well ahead. |
| 6 | Drifting Wisps | Wisps sway from side to side on their way down. |
| 7 | Iron and Fire | Iron and embers together. Save flares for them. |
| 8 | Short Supply | The lamps are low on flares. Make every burst count. |
| 9 | The Storm | Everything at once, and quickly. |
| 10 | Longest Night | Hold the valley until dawn. |

**Stars:** ★ clear the sky with at least 3 towns lit · ★ lose no town · ★ finish with the number of flares shown for the level still in the lamps.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
128-sky-shield/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:sky-shield`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### 1. Leading a target

A flare takes time to arrive, so you aim where the stone will be. `rockAt(rock, t)` gives its place at any age, which is also how the test robot plans its shots.

### 2. Circles touching circles

A burst breaks a stone when the distance between them is less than the two radii together.

### 3. Chain reactions

Every broken stone adds a new small burst to the same list, so one good shot can clear a cluster.

---

## ✅ Testing

60 automated checks run in real Chrome (`npm test -- 128-sky-shield`): the rules above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** plays every level several times to show it can be won with three stars, and every level is lost if nothing is done.

## 💡 Ideas to extend it

- Stones that dodge bursts
- A flare upgrade between nights
- A second valley with different lamp positions

---

**Previous:** [127 · Rock Drifter](../127-rock-drifter/README.md) · **Next:** [129 · Beetle Bramble](../129-beetle-bramble/README.md) · [Back to the collection](../../README.md)
