# 133 · Frost Puck

> **Level:** ⭐⭐⭐ · **Genre:** Air hockey · **Style:** Bright ice and navy boards · **Status:** ✅ Complete

Air hockey on a frozen pond table. Drag your mallet, guard your goal and send the puck past ten ever sharper rounds of rivals, or play a friend on one screen.

![Frost Puck gameplay](../../assets/screenshots/133-frost-puck.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move your mallet | `W` `A` `S` `D` or arrows | Drag (the mouse needs no button) |
| 2 players | Blue (bottom): `WASD` · Red (top): arrows | One finger on each half |
| Pause / restart / back / sound | `P` / `R` / `Esc` / `M` | ❚❚ and 🔊 |

- Your mallet stays in your own half.
- A faster swing makes a faster shot. Bank shots off the side boards work well.
- Shot clock: the puck may stay 8 seconds on one side, then the other side gets it.
- Two players: first to 7 goals.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Frost | Move your mallet and knock the puck into the far goal. |
| 2 | Snow Day | Bank shots off the side boards are hard to stop. |
| 3 | Slush | Soft ice slows the puck. Hit it with a firm swing. |
| 4 | The Snowman | A snowman sits in the middle. Shoot around it. |
| 5 | Black Ice | Very slick ice: the puck hardly slows down. |
| 6 | Twin Drifts | Two snow mounds guard the middle lines. |
| 7 | Sliding Stone | A curling stone glides across the middle. Time your shot. |
| 8 | Wide Gate | Your goal is wider than the rival’s. Defend it well. |
| 9 | Blizzard | A fast rival, slick ice and two sliding stones. |
| 10 | Frost Crown | The champion of the pond. Six goals takes the crown. |

**Stars:** ★ win · ★ let in no more goals than the limit · ★ win within the time limit.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
133-frost-puck/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:frost-puck`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Bouncing off a moving circle
`bounce()` works with the speed of the puck *relative* to the mallet, so a swinging mallet hits harder than a resting one.

### 2. A computer player with human limits
It predicts where a shot will arrive, but only looks again after a short delay (`lag`), moves at a limited speed and aims a little wrong. Those three numbers make the difficulty curve.

### 3. Mirrored thinking
`flip()` turns the table round, so the same brain can play either side. The tests use it as a robot player.

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 133-frost-puck`): bounces, goals, the shot clock, mouse, touch and keys for one and two players, screens and saving. A robot player also plays every level until it earns three stars.

## 💡 Ideas to extend it

- Power-ups on the ice
- Choose your mallet size
- A league table

---

**Previous:** [132 · Glow Trails](../132-glow-trails/README.md) · [Back to the collection](../../README.md)
