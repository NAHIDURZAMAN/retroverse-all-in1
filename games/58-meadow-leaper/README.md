# 58 · Meadow Leaper

> **Level:** ⭐⭐⭐ · **Genre:** Side-scrolling platformer · **Style:** A sunny picture book · **Status:** ✅ Complete

Tansy the seed sprite has wandered far from home. Run and leap across ten meadows, over ponds and thorns, past grubs, moths and crickets, and ride the big gliding leaves.

![Meadow Leaper gameplay](../../assets/screenshots/58-meadow-leaper.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Run | `←` / `→` or `A` / `D` | ◀ ▶, or hold the mouse ahead of Tansy |
| Jump (hold to go higher) | `Space`, `↑` or `W` | ⤒, or hold the mouse above Tansy |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Land on a grub, moth or cricket to bounce off it. **Burrs** and **thorns** sting from every side.
- A scarecrow is a checkpoint. Falling in the water costs a heart and sends you back to it.
- You have 3 hearts for each meadow.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Clover Field | Run with the arrows and jump. Hold jump longer to go higher. |
| 2 | Grub Garden | Land on a grub from above to tuck it in for a nap. |
| 3 | Lily Ponds | Ponds are wet and cold. Jump across! |
| 4 | Prickle Lane | Thorns and burrs sting, even from above. Leap right over them. |
| 5 | Moth Meadows | Bounce off a moth to reach a little further. |
| 6 | Gliding Leaves | Big leaves carry you over the water. Ride along. |
| 7 | Cricket Hollow | Crickets hop high. Slip underneath or land on top. |
| 8 | Rotten Logs | Old logs give way under your feet. Keep moving. |
| 9 | Windy Ridge | A bit of everything, high up on the ridge. |
| 10 | The Long Way Home | The last and longest walk. The lantern is lit for you. |

**Stars:** ★ reach home · ★ find all 3 golden acorns · ★ never lose a heart.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
58-meadow-leaper/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      pieces of meadow, levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:meadow-leaper`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Levels from building blocks
A level is a list of names such as `flat pond checkpoint glide`. `buildMap()` puts those hand-drawn pieces side by side.

### 2. Forgiving jumps
A jump pressed a moment too early (**jump buffer**) or a moment after walking off a ledge (**coyote time**) still works, and letting go early makes a smaller hop.

### 3. One-way planks
Planks and leaves only catch Tansy when she was above them one step earlier, so she can jump up through them.

### 4. A robot that explores
The test tries key combinations on copies of the game and keeps the most promising ones (a **best-first search**) until it gets home with all three stars.

---

## ✅ Testing

44 automated checks run in real Chrome (`npm test -- 58-meadow-leaper`): the rules, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also finds a real route with three stars through all 10 meadows.

## 💡 Ideas to extend it

- Water lilies that sink
- A night meadow with fireflies to light the way
- A level editor for new pieces

---

[Back to the collection](../../README.md)
