# 66 · Snip & Snack

> **Level:** ⭐⭐⭐ · **Genre:** Rope-cutting physics puzzle · **Style:** Washing-line garden at supper time · **Status:** ✅ Complete

Bramble the hedgehog is waiting with an open mouth, and supper is hanging on a washing line. Snip the lines at the right moment so the dumpling swings, floats and bounces all the way home, picking up berries on the way. Inspired by the classic rope-cutting puzzles; the name, characters, art and levels are our own.

![Snip & Snack gameplay](../../assets/screenshots/66-snip-and-snack.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Cut a line | `1` – `9` (the number on its nail) | Swipe across it |
| Pop a bubble | `Space` | Tap the bubble |
| Puff the bellows | `←` `→` `↑` (the arrow on them) | Tap the bellows |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- **Lines** only pull, so a dumpling on a line swings like a pendulum.
- **Bubbles** carry it upwards, **bellows** blow it sideways, **flower buds** throw a new line when it comes close, and **mushrooms** bounce it.
- Keep it out of the **brambles** and inside the garden.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Snip | Swipe across the line and the dumpling drops. |
| 2 | Swing Over | Snip at just the right moment. |
| 3 | Two Lines | Which one goes first, and when? |
| 4 | Bubble Lift | A soap bubble carries the dumpling up. |
| 5 | Puff Puff | Blow the dumpling along with the bellows. |
| 6 | Bramble Patch | Keep the dumpling out of the thorns. |
| 7 | Clinging Buds | A bud throws a new line. |
| 8 | Mushroom Spring | Mushroom caps are bouncy. |
| 9 | Moving Munch | Bramble will not sit still. |
| 10 | Garden Feast | Everything at once. |

**Stars:** ★ feed Bramble · ★★ with 2 berries · ★★★ with all 3 berries.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
66-snip-and-snack/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, physics, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:snip-and-snack`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Verlet physics

The dumpling remembers where it was one step ago. Its speed is just "now minus before", so moving it to a new place also changes its speed correctly.

### 2. A rope in four lines

If the dumpling is farther from the nail than the line is long, move it back to the edge of the circle. Repeating that a few times handles two or more lines at once.

### 3. Do two lines cross?

A swipe cuts a rope when the swipe segment crosses one of the small segments of the rope's curve.

## ✅ Testing

Automated checks in real Chrome (`npm test -- 66-snip-and-snack`): the physics, every gadget, swipes, keys, all screens, pausing and saving. A **robot player** replays a plan for each level and gets three stars on all ten.

## 💡 Ideas to extend it

- A level editor
- Spiders that climb down the lines
- Anti-gravity jam

---

[Back to the collection](../../README.md)
