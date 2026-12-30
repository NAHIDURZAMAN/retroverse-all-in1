# 57 · Cellar Explorer

> **Level:** ⭐⭐ · **Genre:** Tile platformer · **Style:** Brick cellar by lantern light · **Status:** ✅ Complete

Ten old cellars, each one screen of bricks, ladders and planks. Take every key, gather the gems, stay clear of spikes, rats, bats and drips, and leave through the door. Inspired by classic DOS-era platformers; the explorer, art and levels are original.

![Cellar Explorer gameplay](../../assets/screenshots/57-cellar-explorer.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Plain HTML, CSS, JavaScript and canvas.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Walk | `←` `→` or `A` `D` | ◀ ▶, or hold the left or right third of the screen |
| Jump | `Space` | ⤒, or hold the middle |
| Climb a ladder | `↑` `↓` or `W` `S` | ▲ ▼, or hold the top or bottom middle |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The door opens only when you hold every key. Gems are optional.
- Hold jump longer to jump higher. Springs throw you up a whole floor.
- You have 3 lives. After a mistake you start again at the beginning, keeping your keys and gems.
- Score: 100 per gem, then 250 per life left and 10 per second under par.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Down the Steps | Climb the ladders, take the key and walk to the door. |
| 2 | Mind the Spikes | Jump over the spikes. Jump with Space, or the arrow button. |
| 3 | Green Water | Planks cross the old drain. Do not fall in. |
| 4 | Rat Run | Rats walk their rounds. Jump over them. |
| 5 | Springboard | A coiled spring throws you up to the next floor. |
| 6 | Leaky Pipes | Wait for the drop to fall, then slip past. |
| 7 | Bat Attic | Bats fly at jumping height. Look before you leap. |
| 8 | Broken Floor | Gaps, water and planks. Keep your footing. |
| 9 | The Wine Store | Rats, bats and pipes all at once. |
| 10 | Deepest Vault | The last cellar. The treasure is all around you. |

**Stars:** ★ take every key and reach the door · ★ collect all the gems · ★ never lose a life.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
57-cellar-explorer/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:cellar-explorer`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Maps made of letters

Every level is 17 strings of 15 letters. `setupLevel()` turns them into bricks, items, patrols and pipes.

### 2. Collision one direction at a time

The explorer moves sideways and is pushed out of bricks, then moves up or down and is pushed out again. Planks and ladder tops only catch you from above.

### 3. Hazards as functions of time

`patrolX(rat, time)` and `dropY(pipe, time)` need no stored state, so they are always repeatable.

---

## ✅ Testing

Run with `npm test -- 57-cellar-explorer`: screens, saving, pausing, movement and hazards. A solver searches the game's own physics for a route through all 10 levels with every gem and no lost life, then plays that route back.

## 💡 Ideas to extend it

- Wider cellars with a scrolling camera
- Crumbling planks and locked inner gates
