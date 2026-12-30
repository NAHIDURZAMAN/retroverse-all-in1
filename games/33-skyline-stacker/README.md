# 33 · Skyline Stacker

> **Level:** ⭐⭐ · **Genre:** Timing tower builder · **Style:** A building site at sunset · **Status:** ✅ Complete

A crane swings a floor of flats over an empty street. Drop it at the right moment, then another, and another. Land them true and the tower stands straight and lights up; be careless and it rocks, leans and topples.

Inspired by the tower-stacking games of the keypad-phone era. The name, art, levels and sounds are our own.

![Skyline Stacker gameplay](../../assets/screenshots/33-skyline-stacker.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Drop the floor | `Space`, `Enter`, `↓` or `S` | Click, tap or the Drop button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A **perfect** drop (very close to the middle) snaps into place, lights the windows, calms the sway and eases a leaning tower.
- A floor that hangs more than half over the edge falls off.
- Balance is real: if the middle of everything above a floor is no longer over that floor, that part topples. Put a few floors back the other way to correct a lean.
- You have 3 lives. A dropped floor or a topple costs one.
- On windy levels, watch the wind arrow and aim a little against it.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Ground Floor | The crane swings. Drop each floor when it hangs over the tower. |
| 2 | Corner Shop | Land a floor dead centre for a perfect drop. It steadies the tower and eases a lean. |
| 3 | Busy Hook | The crane is in a hurry today. |
| 4 | Slim Houses | Narrow floors leave less room for mistakes. |
| 5 | Breezy Corner | Wind pushes falling floors. Watch the flag and aim against it. |
| 6 | Odd Sizes | Big and small flats. Keep the middle of the tower over its base. |
| 7 | Crooked Crane | A worn gear gives the swing a little kick. Look before you drop. |
| 8 | Gale Yard | Strong gusts come and go. Wait for a calm moment if you like. |
| 9 | Swaying Spire | This ground is soft: a crooked tower rocks a lot. |
| 10 | Skyline Crown | The tallest tower in the city. Everything you have learned. |

**Stars:** ★ build all the floors · ★ never drop or topple one · ★ make the number of perfect drops shown.

Clearing a level unlocks the next one. Stars and best scores are saved on your device. **Sky Limit** builds as high as you can.

## 🧰 Technologies

HTML5 Canvas, CSS3, plain JavaScript, the Web Audio API and `localStorage`. No libraries.

## 📁 Files

```
33-skyline-stacker/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:skyline-stacker`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A swing is a sine wave
The hook's position is `centre + amp × sin(angle)`, and the angle grows with time. A second, faster sine makes the crooked crane.

### 2. Seeing the future
A falling floor obeys `h = h₀ − ½gt²`, so its fall time is `√(2h/g)` and its wind drift `½wt²`. `predict()` uses this, and so does the test robot.

### 3. Centre of mass
`weakFloor()` walks down from the roof, adding up each floor's width and position. As soon as the average of the floors above leaves the floor below, that part must fall.

### 4. Fixed time steps
The rules move in steps of 1/120 s, so the crane behaves the same on every screen.

---

## ✅ Testing

Automated checks in real Chrome (`npm test -- 33-skyline`) cover the rules, all screens, keyboard and pointer input, pausing and saving. A **robot player** that only presses Space wins all 10 levels with three stars, and a second robot with a shaky finger (up to 50 ms late at random) shows that they can be cleared without perfect timing.

## 💡 Ideas to extend it

- Residents who float down with umbrellas and give bonus points
- Special floors: a heavy one, a balcony one, a roof
- A city map where each finished tower stays standing

---

**Previous:** [32 · Gemfall Foundry](../32-gemfall-foundry/README.md) · [Back to the collection](../../README.md)
