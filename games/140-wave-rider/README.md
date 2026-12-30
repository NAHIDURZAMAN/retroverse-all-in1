# 140 · Wave Rider

> **Level:** ⭐⭐ · **Genre:** Surfing / trick game · **Style:** Sunrise over a teal sea · **Status:** ✅ Complete

A wave breaks behind you and never stops chasing. Carve down the face for speed, fly off the lip, spin and grab in the air, and stall into the barrel when the wave throws one.

![Wave Rider gameplay](../../assets/screenshots/140-wave-rider.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Carve up / down | `↑` `↓` or `W` `S` | ▲ ▼, or hold above / below the surfer |
| Pump (speed) / stall | `→` / `←` | ▶ / ◀ |
| Spin in the air | `←` `→` | ◀ ▶ |
| Grab in the air | `Space` (hold) | ✊ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Reach the point goal before the wave closes out. You have 3 boards.
- **Air:** finish your spin on a half turn and let go of the grab before you land.
- **Snap:** turn down sharply near the lip.
- A repeated trick pays only 60 %; tricks in a chain multiply up to ×1.75.
- **Barrel:** stall close to the foam, halfway up the face.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Dawn Patrol | Carve down for speed, then up over the lip to fly. Land it! |
| 2 | Spin Cycle | In the air, hold ← or → to spin. Finish the half turn before you land. |
| 3 | Buoy Lane | Red buoys bob low on the face. Stay above them. |
| 4 | Green Room | When the lip throws, stall close to the foam and hide in the barrel. |
| 5 | Driftwood Bay | Logs ride high on the wave. Duck under them. |
| 6 | Jelly Season | Jellyfish drift in the middle of the face. |
| 7 | Rocky Point | Buoys below, logs above. Pick your line. |
| 8 | Storm Swell | A fast wave. Keep pumping or the foam will have you. |
| 9 | Night Glass | Glowing water and everything that floats in it. |
| 10 | The Big Blue | The swell of the year. Show it everything you have. |

**Stars:** ★ reach the goal · ★ never wipe out · ★ reach the goal within the time shown.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
140-wave-rider/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:wave-rider`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Move the world, not the player
The rider only stores how far ahead of the foam it is. The wave, buoys and logs all move relative to that, so an endless wave needs no big map.

### 2. Energy as a game rule
Climbing takes speed away (`- G * sin(angle)`) and diving gives it back. Nobody has to script a "bottom turn": it simply pays off.

### 3. A forgiving angle test
`spinError()` measures the distance to the nearest half turn, so landing works forwards and backwards.

---

## ✅ Testing

Automated checks run in a real Chrome (`npm test -- 140-wave-rider`): the rules above, screens, input, pausing, saving and damaged saves. A **robot surfer** also plays all 10 levels with five different seeds each.

## 💡 Ideas to extend it

- Tide levels where the wave changes speed
- A replay of your best ride

---

[Back to the collection](../../README.md) · **Next:** [141 · Willow Pond Fishing](../141-willow-pond-fishing/README.md)
