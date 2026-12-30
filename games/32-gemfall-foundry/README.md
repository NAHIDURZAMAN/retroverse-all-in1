# 32 · Gemfall Foundry

> **Level:** ⭐⭐ · **Genre:** Falling-block puzzle · **Style:** Iron foundry · **Status:** ✅ Complete

Metal ingots fall into a casting mould. Fill a row from wall to wall and it is forged, freeing any gems inside. Dig through old slag, work with a short supply, and keep the pile below the heat line.

Inspired by the classic falling-block puzzles of early computers and keypad phones. The name, shapes, levels, art and sounds are our own.

![Gemfall Foundry gameplay](../../assets/screenshots/32-gemfall-foundry.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move the ingot | `←` / `→` or `A` / `D` | Point with the mouse · drag a finger · ◀ ▶ |
| Turn | `↑` / `W` / `X`, or `Z` the other way | Right click or wheel · tap · ⟳ |
| Fall faster | `↓` / `S` | ▼ |
| Drop at once | `Space` / `Enter` | Click · flick down · ⤓ |
| Keep for later / swap | `C` | Click or tap the KEEP box · ⇄ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The outline at the bottom shows where the ingot will land.
- Forging several rows at once, or rows one ingot after another, scores more.
- A gem is freed when its row is forged.
- You can keep one ingot aside, once per falling ingot.
- The level is lost if the pile reaches the top, or the ingots run out on a limited level.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Pour | Small ingots. Fill a row from wall to wall and it is forged. |
| 2 | Elbow Room | Long bars and hooked ingots join in. Turn them to fit. |
| 3 | First Gems | Some ingots carry gems. Forge their rows to set them free. |
| 4 | Slag Floor | Old slag covers the floor. Forge every bit of it away. |
| 5 | Three Prongs | Tee ingots arrive. Gaps can be tucked under. |
| 6 | Twisted Metal | Stepped ingots are awkward. Plan where they rest. |
| 7 | Buried Treasure | Gems are locked in the slag. Dig all of them out. |
| 8 | Short Supply | Only 42 ingots are left in the yard. Waste nothing. |
| 9 | White Heat | The furnace roars and the ingots fall fast. |
| 10 | Master Smith | Slag, gems and twenty rows. Show what you have learned. |

**Stars:** ★ reach the goal · ★ use no more ingots than shown · ★ never let the pile rise above the dashed heat line.

Clearing a level unlocks the next one. Stars and best scores are saved on your device. **Endless Furnace** has no goal and speeds up every 8 rows.

## 🧰 Technologies

HTML5 Canvas, CSS3, plain JavaScript, the Web Audio API and `localStorage`. No libraries.

## 📁 Files

```
32-gemfall-foundry/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:gemfall-foundry`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A grid and a shape
The mould is a 2D array. An ingot is a list of cells, and `fits()` answers the only question the game asks: would these cells be inside the walls and on empty squares?

### 2. Turning with arithmetic
A quarter turn inside an *n × n* box is `(x, y) → (n − 1 − y, x)`. If the turned ingot does not fit, `rotate()` tries a few small pushes, so turning beside a wall still works.

### 3. The shuffled bag
Shapes come from a shuffled bag that is refilled when empty. Pure chance can starve you of one shape for ages; a bag cannot.

### 4. A moment before it sets
A resting ingot waits half a second before locking. Moving it resets the wait, but only a dozen times.

---

## ✅ Testing

Automated checks in real Chrome (`npm test -- 32-gemfall`) cover the rules, all screens, keyboard, mouse and touch input, pausing and saving. A **robot player** that only uses turn, move, keep and drop plays all 10 levels with 5 different orders of ingots.

## 💡 Ideas to extend it

- Golden ingots that melt a whole column
- A two-player race in two moulds
- A daily puzzle with the same ingots for everyone

---

**Previous:** [31 · Pip’s Crossing](../31-pips-crossing/README.md) · **Next:** [33 · Skyline Stacker](../33-skyline-stacker/README.md) · [Back to the collection](../../README.md)
