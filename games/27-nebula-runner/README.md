# 27 · Nebula Runner

> **Level:** ⭐⭐⭐ · **Genre:** Side-scrolling shooter · **Style:** Bold plum, coral and teal poster · **Status:** ✅ Complete

You fly a small mail ship that is running late. Between you and the next address are caves of coloured dust, darts, turrets, mines, weavers, and one big machine at the end of every level. Collect capsules for stronger guns and shields, and save your pulse bombs for when it gets tight.

![Nebula Runner gameplay](../../assets/screenshots/27-nebula-runner.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Fly | Arrow keys or `W` `A` `S` `D` | Drag anywhere |
| Fire | `Space` (hold) | Fires while you drag |
| Pulse bomb | `B` | ✹ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Every eighth enemy leaves a capsule: red **P** for stronger guns (up to five shots), teal **S** for a shield.
- A pulse bomb clears every spark and hurts everything. You have two per level.
- Rock, enemies and sparks cost a life, unless a shield takes the hit.
- Bosses attack faster when they are badly damaged.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Dusty Lane | Drifters float in waves. Red capsules make your guns stronger. |
| 2 | Dart Alley | Darts line up with your ship, then race across the screen. |
| 3 | The Narrows | Rock above, rock below. Touching it costs a life. |
| 4 | Gun Canyon | Turrets sit on the rock and shoot at you. |
| 5 | Minefield | Mines burst into eight sparks. Shoot them from far away. |
| 6 | Weaver Cloud | Weavers shoot while they swing up and down. |
| 7 | Crystal Throat | The tightest cave of all. |
| 8 | Red Alert | No rock, no rest. |
| 9 | The Foundry | Where the machines are built. |
| 10 | Heart of the Nebula | The last delivery. The biggest machine of them all is waiting for it. |

**Stars:** ★ destroy the boss · ★ no life lost · ★ 60% of the enemies shot.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
27-nebula-runner/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:nebula-runner`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A cave from sine waves

The rock is not a picture or a list. It is a formula that adds three waves, so the game can ask for the height at any place, also far ahead:

```js
const wave = Math.sin(x / 170) * 0.5 + Math.sin(x / 71) * 0.25 + Math.sin(x / 390) * 0.45;
```

### 2. One list, many behaviours

All enemies live in one list with the same basic data. `moveEnemy()` decides how each kind moves: a drifter swings, a dart takes aim and races, a turret holds on to the rock.

### 3. Boss patterns

Each boss has a list of attacks (`aim`, `fan`, `ring`, `wall`) and goes through them in turn. A `wall` always has a gap that is wide enough. A test measures it.

### 4. Parallax

Stars, planet, dust and rock move at different speeds, which makes a flat picture look deep.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

53 automated checks run in real Chrome and Firefox (`npm test -- 27-nebula-runner`): every rule above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- A shop between the levels
- A second weapon that fires backwards
- Checkpoints in longer levels

---

**Previous:** [26 · Swarm Garden](../26-swarm-garden/README.md) · **Next:** [28 · Galactic Henhouse](../28-galactic-henhouse/README.md) · [Back to the collection](../../README.md)
