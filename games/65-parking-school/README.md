# 65 · Parking School

> **Level:** ⭐⭐⭐ · **Genre:** Driving skill and parking test (top-down) · **Style:** Driving-school yard · **Status:** ✅ Complete

Ten driving lessons in a little learner car: steer, stop at the boxes, weave through gates, reverse, parallel park and pass the final test. Inspired by the phone parking and driving-test games; the name, art and lessons are our own.

![Parking School gameplay](../../assets/screenshots/65-parking-school.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Drive | `↑` `W` `Space` | ▲ or drag up |
| Brake, then reverse | `↓` `S` | ▼ or drag down |
| Steer | `←` `→` `A` `D` | ◀ ▶ or drag sideways |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

Dragging on the yard works like a joystick: it measures from where you first pressed.

- Do the numbered **gates** (drive through) and **stop boxes** (stop completely) in order, then park.
- All four corners must be inside the green bay, and you must stand still for a moment. An **arrow** in the bay shows which way the nose must point.
- Touching a cone, wall, car or the fence is a **bump**. Three bumps fail the lesson, and so does taking three times the par time.

## 🗺️ Lessons

| # | Name | Skill |
|---|---|---|
| 1 | First Gear | Drive and stop |
| 2 | Turning In | Turn into a space |
| 3 | Cone Slalom | Weave through gates |
| 4 | Stop Signs | Full stops |
| 5 | Reverse In | Back into a bay |
| 6 | Parallel Park | Park along the kerb |
| 7 | Narrow Lanes | An S-bend between walls |
| 8 | Dead End | Three-point turn |
| 9 | Busy Car Park | Find the way, then reverse in |
| 10 | The Driving Test | Everything together |

**Stars:** ★ pass · ★ no bumps · ★ no bumps within the par time.

Progress is saved in `localStorage` under `retroverse:parking-school`:
`{ version: 1, unlocked, levels, extraBest, soundOn }`.

## 🧠 What this game teaches

1. **The bicycle model:** a car turns about its back axle by `speed × tan(wheel angle) / axle distance`.
2. **Collisions between turned rectangles:** the separating axis test.
3. **A task list:** the lesson moves from one goal to the next.
4. **Hybrid A\*** (in the tests): a robot searches chains of short arcs, forwards and backwards, then drives them with the game's own controls.

## ✅ Testing

`npm test -- 65-parking-school`: screens, saving, the car, bumps, bays and stars, and a robot driver that plans and drives all ten lessons for three stars without a bump (tested in Chrome).

---

[Back to the collection](../../README.md)
