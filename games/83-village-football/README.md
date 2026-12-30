# 83 · Village Football

> **Level:** ⭐⭐⭐⭐ · **Genre:** Top-down football · **Style:** Sunny village pitch · **Status:** ✅ Complete

Five a side between bamboo fences and tin roofs. Lead the Shapla Rovers through a ten-match cup, or play a friend on the same screen. All teams are made up.

![Village Football gameplay](../../assets/screenshots/83-village-football.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | One player | Player 1 (two players) | Player 2 | Touch / mouse |
|---|---|---|---|---|
| Run | Arrows or `W` `A` `S` `D` | `W` `A` `S` `D` | Arrows | ◀ ▲ ▼ ▶, or tap the pitch |
| Shoot (hold for power) / tackle | `Space` or `Enter` | `Space` | `Enter` | ⚽ |
| Pass / switch player | `Shift`, `E`, `X` or `/` | `E`, `X` or `Q` | `/`, `.` or `Shift` | ⇪ |
| Pause · restart · sound | `P` / `Esc` · `R` · `M` | | | ❚❚ · 🔊 |

- You attack upwards. The ringed player is yours; control follows the ball.
- Shooting in the other half aims at goal. Hold left or right to choose the corner; otherwise you shoot away from the keeper.
- With the mouse or a finger, tapping while you have the ball kicks it there (tap the goal to shoot).
- The fence keeps the ball in play, so you can bounce it off the sides.
- Level at full time: a 30-second **golden goal**. Still level: a draw, and the match must be replayed.
- On touch screens, a two-player match shows player 2's buttons above the pitch.
- The game pauses itself when you switch tabs.

## 🏆 The cup

| # | Rivals | Time |
|---|---|---|
| 1 | Mango Grove | 60 s |
| 2 | Paddy Field | 60 s |
| 3 | Banyan Boys | 60 s |
| 4 | Ferry Ghat | 75 s |
| 5 | Clay Kiln | 75 s |
| 6 | Jute Mill Stars | 75 s |
| 7 | Lantern Hill | 75 s |
| 8 | Kingfisher Club | 90 s |
| 9 | Monsoon Strikers | 90 s |
| 10 | Old Champions | 90 s |

Each rival is faster, quicker to think, better at tackling and has a better keeper than the one before.

**Stars:** ★ win · ★ win by two goals or more · ★ concede nothing.

## 📁 Files

```
83-village-football/
├── index.html   the bar above the game, the canvas, touch buttons, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      matches, rules and AI, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:village-football`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A team out of simple roles
One player chases the ball, one guards the way to goal, the rest keep their shape. Those three rules already look like teamwork.

### 2. Difficulty as a single number
`stats(skill)` turns one value from 0 to 1 into speed, thinking time, aim, tackling and keeping.

### 3. Choosing a pass
`bestMate()` scores each team-mate: in the direction you ask, not marked, not too far.

---

## ✅ Testing

Automated checks cover running, passing, shooting, tackling, the keeper, goals, golden goal, stars, two-player controls, screens and saving (`npm test -- 83-village-football`). A **robot player** that only uses the game's buttons plays all ten matches and must win each one (on a fixed random seed).

## 💡 Ideas to extend it

- Throw-ins and corners instead of the fence
- A league table
- Weather: a muddy pitch that slows the ball

---

[Back to the collection](../../README.md)
