# 60 · Jewel Delver

> **Level:** ⭐⭐⭐ · **Genre:** Grid puzzle adventure · **Style:** Lantern-lit mountain caves · **Status:** ✅ Complete

Ten caves full of diamonds and loose rock. Dig through the soil, gather enough stones to open the way out, and take care what you leave hanging overhead. Inspired by the classic diamond-digging puzzle games of early mobile phones; the name, art and caves are our own.

![Jewel Delver gameplay](../../assets/screenshots/60-jewel-delver.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Dig and walk | arrows or `W` `A` `S` `D` | ▲▼◀▶ buttons, or tap / swipe in the cave |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Boulders and diamonds **fall** when nothing holds them up, and **roll off** other boulders, diamonds and brickwork.
- A resting boulder over your head does no harm. A **falling** one does.
- Walk into a boulder from the side to **push** it, if the square behind it is empty.
- A **key** opens one gate. **Cave beetles** bite; drop something heavy on one and it leaves a diamond.
- One tap is one step; hold to keep walking.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Dig | Dig through the soil, gather diamonds, then find the glowing way out. |
| 2 | Loose Stones | Boulders fall when you dig under them. Never wait below a falling one. |
| 3 | Shoulder to the Rock | Walk into a boulder from the side to push it, if there is room behind it. |
| 4 | The Rockslide | Round things roll off each other. Look before you dig. |
| 5 | The Locked Gate | A gate bars the deep vault. Its key lies somewhere in the upper tunnels. |
| 6 | Beetle Burrow | Cave beetles bite. Drop a boulder on one and it leaves a diamond behind. |
| 7 | Twin Shafts | Two narrow shafts, and a heavy roof over each. |
| 8 | The Old Lock | Push, dig and unlock. The beetle guards the key. |
| 9 | Beetle Galleries | Three galleries, three beetles, many diamonds. |
| 10 | Heart of the Mountain | The last vault. Take your time, and take the diamonds. |

**Stars:** ★ gather the needed diamonds and reach the way out · ★ take every diamond in the cave · ★ finish within the time shown for the level.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
60-jewel-delver/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:jewel-delver`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A cave is a grid

Each level is 15 strings of 12 letters. The whole world is one array, and `at(x, y)` turns a position into an index.

### 2. Gravity one square at a time

`fall()` scans from the floor upwards, so a column of boulders drops together. A set remembers which things are falling: only those can hurt.

### 3. Rules apart from the screen

`stepCave(cave, direction)` moves the whole world by one step and touches neither the canvas nor the sound, so a test can play thousands of steps in a moment.

### 4. Following a wall

A beetle always tries to turn left first, then go straight, then right, then back.

## ✅ Testing

Automated checks in real Chrome (`npm test -- 60-jewel-delver`): falling, rolling, pushing, gates, beetles, all screens, keys, taps and swipes, pausing and saving. A **recorded route** is replayed for every level and finishes it with all three stars.

## 💡 Ideas to extend it

- A level editor
- Lava that spreads
- Bigger caves with a scrolling camera

---

[Back to the collection](../../README.md)
