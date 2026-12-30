# 132 · Glow Trails

> **Level:** ⭐⭐⭐ · **Genre:** Trail arena · **Style:** Neon lines on a midnight grid · **Status:** ✅ Complete

Your light cycle never stops, and the glow behind it becomes a wall. Outride the computer, or a friend on the same screen, and be the last one moving. Inspired by the classic light-cycle and snake-duel games.

![Glow Trails gameplay](../../assets/screenshots/132-glow-trails.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Steer | Arrows or `W` `A` `S` `D` | Swipe, or the arrow buttons |
| Boost | `Space` | Tap, or ⚡ |
| 2 players | Cyan: `WASD` + `Space` · Pink: arrows + `Enter` | Swipe on your half: bottom is Cyan, top is Pink |
| Pause / restart / back / sound | `P` / `R` / `Esc` / `M` | ❚❚ and 🔊 |

- Hitting a wall, a block or any trail ends your round. A head-on crash is a draw.
- A crashed rider's trail fades and leaves free room.
- White sparks refill your boost. Boost doubles your speed for a moment.
- Two players: the first to win 3 rounds wins.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Light | Steer with the arrows or swipe. Never touch a wall or a trail. |
| 2 | Spark Hunter | Ride over the white sparks. They also refill your boost. |
| 3 | Four Pillars | Blocks stand in the arena. Use them to shut your rival in. |
| 4 | Two Against One | Two rivals now. A crashed trail fades and opens new room. |
| 5 | The Divide | A long wall cuts the middle. Press Space to boost through a gap first. |
| 6 | Cross Roads | Four quarters, four doors. Count your room before you turn. |
| 7 | Quick Current | Faster cycles and a sharper rival. It claims space before you do. |
| 8 | Triple Threat | Three rivals. Let them trip over each other. |
| 9 | Narrow Lanes | Long bars make narrow lanes. Never ride into a dead end. |
| 10 | Grand Circuit | Three skilled riders in a big arena. Shine the longest. |

**Stars:** ★ win the match · ★ collect enough sparks · ★ do not lose a round.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
132-glow-trails/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:glow-trails`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A grid is a fast memory
The arena is one `Int8Array`. "Would I crash?" is a single look-up.

### 2. Flood fill
`room()` counts the free cells a rider can still reach, so it never turns into a small pocket.

### 3. Territory
`territory()` spreads out from every rider at once (breadth-first search) and counts who reaches each cell first. The clever rivals choose the move that claims the most.

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 132-glow-trails`): steering, crashing, boost, sparks, rounds, both 2-player inputs, screens and saving. A robot rider also plays every level with several seeds until it earns three stars.

## 💡 Ideas to extend it

- Trails that fade after a while
- Teleport gates
- A tournament for four people

---

**Previous:** [131 · Penguin Push](../131-penguin-push/README.md) · **Next:** [133 · Frost Puck](../133-frost-puck/README.md) · [Back to the collection](../../README.md)
