# 41 · Bubble Bakery

> **Level:** ⭐⭐⭐ · **Genre:** Bubble shooter · **Style:** A warm bakery oven · **Status:** ✅ Complete

The oven is full of buns. Shoot three of a flavour together to pop them, and drop whole bunches into the box.

![Bubble Bakery gameplay](../../assets/screenshots/41-bubble-bakery.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Aim | `←` / `→` or `A` / `D` (hold `↑` for fine aim) | Move the mouse or a finger |
| Shoot | `Space` | Click, or let go of the screen |
| Swap buns | `S` or `↓` | Tap the next bun |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Every flavour has its own colour **and** topping.
- Buns that no longer hang from the top fall off; big drops score the most.
- After a few shots without a pop, the trays come down. Do not let a bun cross the red line.
- **Cinnamon rolls** are bombs: land next to one. **Burnt buns** never match: cut them loose.
- On a phone, slide your finger below the peel before letting go to cancel a shot.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Batch | Shoot three of a flavour together to pop them. |
| 2 | Hanging Treats | Pop the top of a bunch and everything below falls too. |
| 3 | Layer Cake | Four flavours, in stripes. The line bounces off the walls. |
| 4 | Cinnamon Surprise | A cinnamon bomb blows up everything around it. |
| 5 | Burnt Edges | Burnt buns never match. Cut them loose! |
| 6 | The Twin Towers | Two tall stacks. Aim off the walls. |
| 7 | Chocolate Box | Six flavours now. Swap with S or by tapping the next bun. |
| 8 | Hot Oven | The trays come down fast. Do not waste a shot. |
| 9 | Baker’s Maze | Burnt walls guard the sweet middle. |
| 10 | Grand Feast | The biggest bake of the year. Good luck! |

**Stars:** ★ clear all the buns · ★★ within the second shot target · ★★★ within the first shot target.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
41-bubble-bakery/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:bubble-bakery`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A honeycomb in a grid

Odd rows are shifted by half a bun, so `around()` picks different neighbours for odd and even rows.

### 2. Flood fill twice

`cluster()` spreads through buns of one flavour; `loose()` spreads from the top row, and whatever it never reaches falls.

### 3. One flight for aim and shot

`trace()` draws the aiming line and also decides where the real shot lands, so the line never lies.

---

## ✅ Testing

56 automated checks (`npm test -- 41-bubble-bakery`): the rules above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** plays every level 6 times to prove that each level can be cleared, and each level with three stars at least once.

---

[Back to the collection](../../README.md)
