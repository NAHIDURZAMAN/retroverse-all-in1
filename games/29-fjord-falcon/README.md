# 29 · Fjord Falcon

> **Level:** ⭐⭐ · **Genre:** Vertical plane shooter · **Style:** Old paper atlas · **Status:** ✅ Complete

Raiders have taken the lighthouses, and one small yellow seaplane is on its way to get them back. Fly up ten paper fjords with two kinds of weapon: **guns only hit things in the air, bombs only hit things on the ground**. Bomb boats, towers and depots, dodge darts and airships, and break the fortresses that block the way.

![Fjord Falcon gameplay](../../assets/screenshots/29-fjord-falcon.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Fly | Arrow keys or `W` `A` `S` `D` | Drag anywhere |
| Fire the guns | `Space` (hold) | Fires while you drag |
| Drop a bomb | `B` or `Shift` | 💣 |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A bomb lands inside the dashed ring ahead of the plane. A base that is inside the ring gets a red circle.
- Bombed depots (the red boxes with a white cross) drop a gift: a repair gives one heart back, and extra guns let you fire up to three shots at once.
- You have 6 hearts. A hit costs one heart and one gun, then you are safe for a moment.
- Levels 4, 7 and 10 end at a fortress. The map stops there until all of its towers are gone.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Light | Guns hit planes. Bombs hit whatever is inside the ring ahead of you. |
| 2 | Herring Sound | Raider boats and huts. Some of the towers shoot back. |
| 3 | Dart Alley | Red darts dive straight at you. Step aside! |
| 4 | The Old Lighthouse | A fortress guards the fjord. Bomb all of its towers. |
| 5 | Airship Morning | Slow airships fire fans of shot. Keep them busy from the side. |
| 6 | Narrow Waters | Many towers on both shores. |
| 7 | Northern Lights | Night flight, and another fortress at the end. |
| 8 | Hornet Weather | Darts, darts and more darts. |
| 9 | The Grey Fleet | Airships in the sky and guns on the shore. |
| 10 | Raiders’ Rock | The raiders’ own harbour. Take the last lighthouse back! |

**Stars:** ★ reach the end (or destroy the fortress) · ★ bomb at least 60% of the bases · ★ lose no more than 2 hearts.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
29-fjord-falcon/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:fjord-falcon`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Two layers in one flat picture

Planes live on the screen, but bases live on the **map**: each one has a place `d` along the route. One line turns the map into the screen, and scrolling is nothing more than `S.dist` growing:

```js
const mapY = (d) => PLANE_LINE - (d - S.dist);
```

### 2. Leading a moving target

A bomb falls for 0.45 seconds, and the ground moves on in that time. The target is therefore a point on the map that already includes the distance the ground will travel (`SCROLL * FALL`), so the bomb lands where the ring was drawn.

### 3. Coastlines from sine waves

Each shore is two sine waves added together. The curve never ends, needs no stored map, and a test proves that there is always water in the middle.

### 4. Aiming with `atan2`

`Math.atan2(dy, dx)` gives the angle from a tower to the plane. The same angle turns the gun barrel and sends the shot; an airship adds a little to it, left and right, to fire a fan.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

51 automated checks run in real Chrome and Firefox (`npm test -- 29-fjord-falcon`): the rules above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- Landing on the water to pick up castaways
- Wind that pushes the plane sideways
- A co-op mode: one player flies, one drops the bombs

---

**Previous:** [28 · Galactic Henhouse](../28-galactic-henhouse/README.md) · **Next:** [30 · Kaleido Break](../30-kaleido-break/README.md) · [Back to the collection](../../README.md)
