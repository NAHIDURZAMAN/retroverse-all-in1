# 47 · Market Slicer

> **Level:** ⭐⭐ · **Genre:** Swipe to slice · **Style:** A greengrocer’s stall in a sunny square · **Status:** ✅ Complete

The stock is flying! Chop tomatoes, melons, carrots and more before they drop, cut tough pumpkins twice, and keep your knife away from hot coals and wasp nests.

![Market Slicer gameplay](../../assets/screenshots/47-market-slicer.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Slice | Move the knife with the arrows or `W` `A` `S` `D`, then `Space` (or `Enter`) | Hold and swipe |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Several things cut in one swipe score a combo. A keyboard stroke that crosses several things does too.
- Coals and wasp nests have a dashed red ring. Cutting one costs a life; you have three. Letting them fall is fine.
- A dropped vegetable costs no life, but too many cost a star.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Opening Time | Swipe across the vegetables before they drop back down. |
| 2 | Two at Once | One stroke through several things scores a combo. |
| 3 | Hot Coals | The chestnut seller is helping. Do not touch the glowing coals! |
| 4 | Busy Morning | More stock, and wasp nests in the air. |
| 5 | Pumpkin Day | Pumpkins are tough: cut them twice. |
| 6 | Windy Square | The wind carries everything to one side, then the other. |
| 7 | Rush Hour | Everything falls faster. |
| 8 | Smoke and Stings | Plenty of trouble flies with the stock. Pick your strokes. |
| 9 | Harvest Fair | Pumpkins and a gusty wind. |
| 10 | Grand Market | The whole cart goes up. Keep your knife quick! |

**Stars:** ★ chop the number asked for (needed to clear) · ★ touch no coals or wasps · ★ drop no more than the number shown.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
47-market-slicer/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:market-slicer`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A swipe is a line

`segmentDistance()` finds how close each thing is to the stroke. Closer than its radius means cut.

### 2. Throwing to a chosen height

`toss()` works out the starting speed from the height to reach: `v = √(2 · gravity · height)`.

### 3. Planning the level first

`planWaves()` decides every wave at the start, so each level throws exactly its number of vegetables.

---

## ✅ Testing

Automated checks (`npm test -- 47-market-slicer`) cover the waves, slicing, stars, controls, screens and saving. Two **robot players**, one using only the keyboard and one swiping, clear all 10 levels.

## 💡 Ideas to extend it

- An endless market day
- A second knife for two fingers
- Recipes: chop only what the soup needs

---

[Back to the collection](../../README.md)
