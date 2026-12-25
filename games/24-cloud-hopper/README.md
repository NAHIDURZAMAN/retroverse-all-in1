# 24 · Cloud Hopper

> **Level:** ⭐⭐ · **Genre:** Vertical jumper · **Style:** Pastel bedtime story · **Status:** ✅ Complete

Luma the lamb can’t sleep, so she bounces from cloud to cloud, all the way up to the moon. Clouds drift, pink puffs vanish, golden springs shoot her into the sky and grumpy storm clouds sting. Ten climbs, plus an **Endless sky**.

![Cloud Hopper gameplay](../../assets/screenshots/24-cloud-hopper.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Steer | `←` `→` or `A` `D` | ◀ ▶, or hold the left / right half |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Luma jumps by herself. You only steer.
- The left and right sides of the sky are joined.
- If she falls or gets stung, a balloon lifts her back up. The third time, it is time for a nap.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Goodnight Meadow | Steer left and right. Luma bounces by herself, and the sides of the sky are joined. |
| 2 | Drifting Off | Some clouds drift from side to side. |
| 3 | Puff! | Pink puffs hold only one bounce. Don’t land there twice. |
| 4 | Mattress Springs | Golden springs shoot Luma high into the sky. |
| 5 | Grumbling Skies | Dark storm clouds sting. Go around them. |
| 6 | Little Pillows | Smaller clouds, further apart. |
| 7 | The Night Train | Every single cloud is moving. |
| 8 | Bubble Bath | Nothing but puffs! There is no way back down. |
| 9 | Thunder Lullaby | Storm clouds everywhere, and wide gaps. |
| 10 | Over the Moon | The longest climb of all. Sweet dreams, Luma! |

**Stars:** ★ reach the moon · ★ no balloon needed · ★ 70% of the stars.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
24-cloud-hopper/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:cloud-hopper`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. How high is a jump?

The height of a jump is speed² ÷ (2 × gravity). Here that is about 162 px, so clouds are never more than 124 px apart. A test checks this for all ten levels.

### 2. One-way platforms

Luma flies up through a cloud and lands on it coming down. That only needs two conditions: she is falling, and her hooves crossed the top in this step.

### 3. A camera that only goes up

```js
S.camera = Math.max(S.camera, S.up - H * 0.5);
```

Everything is stored as a height above the grass. Only `toScreen()` knows where that is on the screen.

### 4. Squash and stretch

Luma gets a little taller when she is fast and flatter when she lands. This old trick from animated films makes movement feel alive.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

51 automated checks run in real Chrome and Firefox (`npm test -- 24-cloud-hopper`): every rule above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times, and the endless mode, to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- Hats for Luma
- Wind on some levels
- Clouds that rain and get smaller

---

**Previous:** [23 · Marble Descent](../23-marble-descent/README.md) · **Next:** [25 · Moon Garrison](../25-moon-garrison/README.md) · [Back to the collection](../../README.md)
