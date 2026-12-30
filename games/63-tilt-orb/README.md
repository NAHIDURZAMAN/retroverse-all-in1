# 63 · Tilt Orb

> **Level:** ⭐⭐ · **Genre:** Rolling-ball maze · **Style:** Handmade wooden toy · **Status:** ✅ Complete

Tilt a wooden board and roll the brass orb past the black holes into the cup. Inspired by wooden labyrinth toys and the rolling-ball games of early phones; all boards and art are original.

![Tilt Orb gameplay](../../assets/screenshots/63-tilt-orb.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Tilt the board | Arrows or `W` `A` `S` `D` (hold) | Drag: the further, the steeper |
| Pause / restart | `P` or `Esc` / `R` | ❚❚ |
| Sound on / off | `M` | 🔊 |

- Reach the cup with the ★. You have 5 orbs; a fall sends you back to the start or your last checkpoint flag.
- **Ice** slides, **moss** brakes, **arrows** are sloping floor, **brass pins** bounce, the **key** opens the gate.
- The game pauses itself when you switch tabs.

## 🗺️ Boards

| # | Name | New idea |
|---|---|---|
| 1 | First Roll | Tilting, holes, beads |
| 2 | Knot Holes | More holes |
| 3 | Green Moss | Moss |
| 4 | Frozen Pond | Ice |
| 5 | Brass Pins | Bouncing pins |
| 6 | Slopes | Sloping floor |
| 7 | Little Key | A locked gate |
| 8 | Winding Way | Checkpoints |
| 9 | Ice and Iron | Ice, pins, slopes and a gate |
| 10 | The Old Labyrinth | Everything |

**Stars:** ★ reach the cup · ★ all 3 amber beads · ★ no falls and within the time shown.

## 📁 Files

`index.html` (bar, canvas, screens) · `style.css` (look) · `game.js` (boards, rolling, drawing, screens, saving).
Progress is saved in `localStorage` under `retroverse:tilt-orb`.

## 🧠 What this game teaches

1. **Levels as text:** each board is 21 lines of 15 letters.
2. **Tilt as acceleration:** the input only sets how steep the board is; speed and friction do the rest.
3. **Circle against grid:** only the eight squares around the orb need checking, straight neighbours first.
4. **Breadth-first search:** the test robot finds a safe route square by square and steers along it.

## ✅ Testing

`npm test -- 63-tilt-orb`: rules, keys, dragging, saving, and a **robot player** that wins all 10 boards with three stars.
