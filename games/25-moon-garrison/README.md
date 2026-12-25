# 25 · Moon Garrison

> **Level:** ⭐⭐ · **Genre:** Fixed shooter · **Style:** Green phosphor radar · **Status:** ✅ Complete

Row after row, invaders march down an old green radar screen. You have one cannon, a few walls of moon rock and very little time. Shells need two hits, spitters aim at you, splitters break into two mites, and the fewer invaders are left, the faster they come.

![Moon Garrison gameplay](../../assets/screenshots/25-moon-garrison.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move | `←` `→` or `A` `D` | ◀ ▶, or drag on the picture |
| Fire | `Space` (hold) | ●, or drag (fires by itself) |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Only two shots can be in the air at once, so every miss costs time.
- Both sides’ shots eat holes in the walls.
- The saucer gives 100 points and seven seconds of rapid fire.
- You have three cannons. If the invaders reach the ground, it is over at once.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Contact | Shoot every invader before the block reaches your cannon. |
| 2 | Hard Shells | The front row wears armour: two hits each. |
| 3 | Spitters | The top row aims straight at your cannon. Keep moving! |
| 4 | Arrowhead | A tight wedge, already half-way down. |
| 5 | Splitting Up | Splitters break into two quick mites that fall towards you. |
| 6 | No Cover | The walls are gone. Only your feet can save you now. |
| 7 | Double Time | This block marches much faster. |
| 8 | Iron Curtain | Armour in front, spitters behind. |
| 9 | Mite Storm | Splitters all the way through. |
| 10 | Last Garrison | Fifty invaders, everything they have. Hold the moon. |

**Stars:** ★ clear the screen · ★ no cannon lost · ★ 60% accuracy.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
25-moon-garrison/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:moon-garrison`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Pictures made of text

Every invader is a few lines of `#` and `.`, with two frames each. No image files, always sharp, and easy to change.

### 2. The march

The whole block shares one direction. When any invader touches the edge, all of them step down and turn. Speed grows as they get fewer:

```js
const left = S.invaders.length / S.total;
return S.level.march * (1 + 2.6 * (1 - left) ** 1.6);
```

### 3. Walls that crumble

A wall is about 70 little blocks. A hit switches off all blocks within a small distance.

### 4. Aiming

A spitter knows how long its shot needs to reach the ground, and picks the sideways speed that ends where you are now. That is why moving works.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

54 automated checks run in real Chrome and Firefox (`npm test -- 25-moon-garrison`): every rule above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- An endless mode with ever faster blocks
- Two players side by side
- Repairing the walls between levels

---

**Previous:** [24 · Cloud Hopper](../24-cloud-hopper/README.md) · **Next:** [26 · Swarm Garden](../26-swarm-garden/README.md) · [Back to the collection](../../README.md)
