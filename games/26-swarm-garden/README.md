# 26 · Swarm Garden

> **Level:** ⭐⭐ · **Genre:** Wave shooter · **Style:** Moonlit garden · **Status:** ✅ Complete

The wasps are after the flowers, and only one little ladybird is awake. Squads fly in on looping curves, line up under the moon, and then dive at you. Meet armoured hornets, dusty moths and quick fireflies in ten nights of up to six waves.

![Swarm Garden gameplay](../../assets/screenshots/26-swarm-garden.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Fly | Arrow keys or `W` `A` `S` `D` | Drag anywhere |
| Fire | `Space` (hold) | Fires while you drag |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Bugs that are flying are worth twice as much as bugs that sit in line.
- Every ninth bug drops yellow pollen: up to double and then four-way shots.
- A sting or a crash costs a life and one step of power.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Moonrise | Wasps loop in and line up. Pick them off before they dive. |
| 2 | Clover Patch | Four waves. Yellow pollen makes your shots stronger. |
| 3 | Moth Dust | Moths flutter and shake down slow, sticky dust. |
| 4 | Hornet Guard | Hornets need three hits. |
| 5 | Firefly Dance | Fireflies dive fast and often. Watch their light. |
| 6 | Crossing Paths | Squads that cross in the middle of the sky. |
| 7 | Rose Arbour | Five waves, and the roses are watching. |
| 8 | Hornet Nest | You flew too close. Here come the hornets. |
| 9 | Midnight Swarm | Full waves of everything. |
| 10 | The Last Flower | Six waves between them and the last flower of the garden. |

**Stars:** ★ all waves · ★ no life lost · ★ beat the par time.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
26-swarm-garden/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:swarm-garden`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Bézier curves

A smooth flight path needs only four points: a start, an end and two “magnets”. `bezier(points, t)` gives the place on the curve for t from 0 to 1. Two curves joined end to end make a loop.

### 2. Modes for every bug

Each bug is in one mode: `enter`, `line` or `dive`. Every mode has its own way to move, and simple rules say when to change. This is called a **state machine**.

### 3. An object pool

Shots appear and vanish many times a second. Instead of making new objects, the game uses the same 60 again and again:

```js
const p = pool.find((o) => !o.live);
if (p) Object.assign(p, { live: true, x, y, vx, vy });
```

### 4. Waves as short text

`'h6@X'` means six hornets that cross in from both sides. A regular expression reads it, so making a new level takes one line.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

52 automated checks run in real Chrome and Firefox (`npm test -- 26-swarm-garden`): every rule above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- A queen wasp as a boss
- Flowers that can be lost and saved
- Two ladybirds for two players

---

**Previous:** [25 · Moon Garrison](../25-moon-garrison/README.md) · **Next:** [27 · Nebula Runner](../27-nebula-runner/README.md) · [Back to the collection](../../README.md)
