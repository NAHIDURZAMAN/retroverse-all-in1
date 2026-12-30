# 36 · Reef Riser

> **Level:** ⭐⭐ · **Genre:** Eat and grow · **Style:** Paper-cut coral reef · **Status:** ✅ Complete

You start as a very small fish. Eat the fish that are smaller than you, grow step by step, and stay away from the teeth.

![Reef Riser gameplay](../../assets/screenshots/36-reef-riser.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Swim | Arrows or `W` `A` `S` `D` | Lead with the mouse or a finger |
| Dash | `Space` (hold) | Hold the mouse button, or ≫ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Fish **with teeth** are bigger than you. All the others are food.
- The yellow meter is your growth; its white marks are the next sizes. The blue bar is your dash.
- Eating quickly multiplies the points, up to 5 times. Pearls on the sand give points, food and a full dash.
- You have 3 lives and a short protection after being caught.
- Watch out for jellyfish, puffers, hooks, the pike, the current and dark water.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Tide Pool | Eat fish smaller than you. Keep away from the bigger ones! |
| 2 | Seagrass Meadow | Grow twice. A dash (Space) gets you out of trouble. |
| 3 | Jelly Drift | Jellyfish sting: you cannot move for a moment. |
| 4 | Shy Shoals | These little ones swim away. Dash after them! |
| 5 | The Long Current | The water pushes you, and it turns around. |
| 6 | Pike Alley | A striped pike hunts you until you are bigger than it. |
| 7 | Puffer Garden | A puffer is food when small and a wall of spikes when puffed. |
| 8 | Anglers’ Bay | Fishing hooks drop from above. Do not bite! |
| 9 | Midnight Trench | Dark water. You only see what is near you. |
| 10 | Crown of the Reef | Everything at once. Become the biggest fish of all. |

**Stars:** ★ fill the growth meter · ★ never get caught · ★ finish within the time shown for the level.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
36-reef-riser/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:reef-riser`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. One number decides who eats whom

`edible(f)` compares the size of a fish with your growth step. The same test picks the drawing: no food, so draw teeth.

### 2. Smooth swimming

The fish does not jump to the speed you ask for; it moves part of the way there each step, which feels like water.

### 3. Fair spawning

`spawnFish()` always keeps a few small fish around, limits the number of big ones and never places one on top of you.

---

## ✅ Testing

57 automated checks (`npm test -- 36-reef-riser`): the rules above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** plays every level 8 times to prove that each level can be won, and each level with three stars at least once.

---

[Back to the collection](../../README.md)
