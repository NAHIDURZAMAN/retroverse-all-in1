# 48 · Rocket Postman

> **Level:** ⭐⭐ · **Genre:** Hold-to-fly side-scrolling runner · **Style:** Airmail paper over a harbor town · **Status:** ✅ Complete

The evening post is late! Strap on the rocket satchel, hold to rise, let go to fall, and fly across the rooftops. Gather loose letters, dodge chimneys, shop signs, gulls and spark coils, and reach the red mailbox. There is also an endless **Night shift**.

![Rocket Postman gameplay](../../assets/screenshots/48-rocket-postman.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Fly (hold) | `Space` or `↑` | Hold the screen or 🚀 |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- You have three parcels. Every bump costs one; a blue bubble saves you from one bump.
- Green streaks are wind gusts. Spark coils only hurt while they glow.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What is new |
|---|---|---|
| 1 | First Delivery | Chimneys |
| 2 | Baker Street Signs | Hanging signs |
| 3 | Narrow Lanes | Chimney and sign together |
| 4 | Gull Harbor | Gulls and bubbles |
| 5 | Spark Coils | Flickering coils |
| 6 | Windy Bridge | Wind gusts |
| 7 | Kite Festival | Crowded skies |
| 8 | Thunder Quarter | Coils and gusts in the dark |
| 9 | Express Post | A faster rocket |
| 10 | The Midnight Round | The longest route |

**Stars:** ★ reach the mailbox · ★★ collect 55% of the letters · ★★★ collect 80% without a single bump.

Every level's route is built from a fixed seed, so it is always the same. The tests include a robot pilot that flies every level to 3 stars.

Progress is saved in `localStorage` under `retroverse:rocket-postman`.

## 📁 Files

```
48-rocket-postman/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    colours, shapes and layout
├── game.js      levels, route builder, flight, drawing, then screens, saving and the main loop
└── README.md
```
