# 28 · Galactic Henhouse

> **Level:** ⭐⭐⭐ · **Genre:** Space-poultry shooter · **Style:** Loud Saturday-morning cartoon · **Status:** ✅ Complete

The hens have stolen every last cob of corn in the galaxy, and Farmer Finn wants it back. Shoot hens that fly in blocks, rings, conga lines and figures of eight, dodge their eggs, slip through hot popcorn meteors, and face **Commander Cluck**, a giant rooster with a cape, a crown and a very short temper.

![Galactic Henhouse gameplay](../../assets/screenshots/28-galactic-henhouse.png)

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

- Hens drop golden corn. Catch it for 25 points a cob.
- Gifts bring one of three weapons: the **corn cannon** (fast), the **pitchfork** (wide) or the **milk beam** (strong). The same weapon again, or a red gift, adds power, up to level 5.
- An egg, a meteor or a crash costs a life and one level of power.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Barnyard Orbit | Shoot the hens, dodge the eggs, and catch the corn they drop. |
| 2 | Ring of Feathers | They have learned to fly in circles. |
| 3 | Popcorn Belt | Hot popcorn meteors! Shoot them or slip between them. |
| 4 | Conga Line | A long line of hens comes winding down. |
| 5 | Commander Cluck | The rooster in charge would like a word with you. |
| 6 | Helmet Hens | Someone gave them helmets. They take more hits now. |
| 7 | Double Eight | Figures of eight, over and over again. |
| 8 | Egg Storm | It is raining eggs. Bring an umbrella, or fast fingers. |
| 9 | Coop Fortress | Four full waves guard the way to the golden nest. |
| 10 | The Golden Nest | Commander Cluck is back. He is bigger, and he is very cross. |

**Stars:** ★ all waves · ★ no life lost · ★ 60% of the corn.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
28-galactic-henhouse/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:galactic-henhouse`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Formations are formulas

No hen remembers a path. A function says where hen number `i` belongs at time `t`, so a whole flock moves in perfect order:

```js
eight(i, n, t) {
  const a = i / n * TAU + t * 0.6;
  return { x: W / 2 + Math.sin(a) * 260, y: 190 + Math.sin(a * 2) * 115 };
}
```

### 2. Smooth arrivals

A hen flies in by mixing two places: where it starts and where it belongs. The mix goes from 0 to 1 along a soft curve (`t * t * (3 - 2 * t)`), called **smoothstep**.

### 3. Weapons with one function

All three weapons call the same `add()` with other numbers for spread, damage and size. A new weapon is three lines of code.

### 4. One drawing, two characters

`drawHen()` draws every hen and also the boss: 3.4 times bigger, with a cape, a crown and angry eyebrows.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

52 automated checks run in real Chrome and Firefox (`npm test -- 28-galactic-henhouse`): every rule above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- A farm where you can spend the corn
- Co-op for two rockets
- More bosses: a goose, a turkey, a very small chick

---

**Previous:** [27 · Nebula Runner](../27-nebula-runner/README.md) · **Next:** [29 · Fjord Falcon](../29-fjord-falcon/README.md) · [Back to the collection](../../README.md)
