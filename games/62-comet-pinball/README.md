# 62 · Comet Pinball

> **Level:** ⭐⭐⭐ · **Genre:** Pinball · **Style:** Neon arcade in deep space · **Status:** ✅ Complete

Ten pinball tables among the stars. Pull the plunger, keep the comet in play with two flippers and light every beacon. Inspired by the classic pinball tables of childhood computers; the tables, art and sounds are original.

![Comet Pinball gameplay](../../assets/screenshots/62-comet-pinball.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Left flipper | `←`, `A` or `Z` | Press the left half, or ◀ |
| Right flipper | `→`, `D` or `/` | Press the right half, or ▶ |
| Plunger | Hold `Space` or `↓`, then let go | Hold, then let go (⤒) |
| Shake the table | `↑` or `W` | — |
| Pause / restart | `P` or `Esc` / `R` | ❚❚ |
| Sound on / off | `M` | 🔊 |

- A table is won when every beacon (star) and target (disc) is lit. A target marked **2** needs two hits.
- You have 3 comets. A comet that drains in the first 10 seconds after a launch comes back.
- The **black hole** pays a bonus and spits the comet out again.
- Shake the table carefully: the third shake within a few seconds **tilts** it and the flippers stop.
- The game pauses itself when you switch tabs.

## 🗺️ Tables

| # | Name | New idea |
|---|---|---|
| 1 | Launch Pad | Plunger, flippers, beacons |
| 2 | Bumper Nebula | Kicking bumpers |
| 3 | Drop Zone | Drop targets |
| 4 | Twin Rails | Rails in the middle |
| 5 | Black Hole | A hole that catches the comet |
| 6 | Open Lanes | Side drains |
| 7 | Comet Chase | Flying targets |
| 8 | Low Moon | Weak gravity, two-hit targets |
| 9 | Meteor Belt | A crowded table with side drains |
| 10 | Grand Comet | Everything at once |

**Stars:** ★ light everything · ★ lose no more than one comet · ★ reach the table's score.

## 📁 Files

`index.html` (bar, canvas, screens) · `style.css` (look) · `game.js` (tables, physics, drawing, screens, saving).
Progress is saved in `localStorage` under `retroverse:comet-pinball`.

## 🧠 What this game teaches

1. **Capsule collisions:** every rail and flipper is a line with a thickness. `hitLine()` finds its nearest point and pushes the ball out.
2. **Moving walls:** a turning flipper has a different speed at every point (angle speed × distance from the pivot). The ball bounces off that *relative* speed, so a flip near the tip shoots hardest.
3. **Sub-steps:** a fast ball is checked four times per step so it can't jump through a rail.
4. **One-way gates:** the lane gate is solid only for a comet coming down onto it.

## ✅ Testing

`npm test -- 62-comet-pinball`: rules, flippers, plunger, touch, saving, and a **robot player** that plays every table several times and must reach three stars on each.
