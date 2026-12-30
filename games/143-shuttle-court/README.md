# 143 · Shuttle Court

> **Level:** ⭐⭐⭐ · **Genre:** Sports (badminton) · **Style:** Rooftop lanterns at night · **Status:** ✅ Complete

Badminton seen from the side, on a rooftop court under paper lanterns. Ten rivals, each with their own feet, nerves and tricks, and a two-player mode on one keyboard.

![Shuttle Court gameplay](../../assets/screenshots/143-shuttle-court.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move | `←` `→` or `A` `D` | **◀ ▶**, or point where to go |
| Jump | `↑` or `W` | **⤒** |
| Hit / serve | `Space`, `F` or `Enter` | **Hit**, or click / tap high on the court |
| Drop shot | `↓` or `S` | **Drop**, or click / tap low on the court |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A high shuttle hit while you are in the air is a **smash**.
- Moving back as you hit sends the shuttle deeper, moving forward keeps it shorter.
- Hitting at full stretch or at knee height is less accurate.
- A shuttle that lands in the court scores against that side; one that lands outside, or in the net, scores against whoever hit it.
- **2 players:** left side `A` `D` `W` `S` `Space`, right side arrows and `Enter`. First to 11.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Warm-up | Move under the shuttle and press hit. Jump and hit a high one to smash. |
| 2 | Drop In | Press down for a soft drop just over the net. |
| 3 | Back and Forth | Send Tamsin to the back, then drop it short. |
| 4 | First Thunder | Bruno jumps and smashes. Stand deep and be ready. |
| 5 | Light Feet | Very quick, not very careful. |
| 6 | The Wall | Returns nearly everything. Make him run. |
| 7 | Net Trickster | Loves the corners. Stay near the middle. |
| 8 | Storm Front | Fast feet and a heavy smash. |
| 9 | Semi-final | Few mistakes. Every point must be built. |
| 10 | Lantern Cup | The rooftop champion. First to eleven. |

**Stars:** ★ win the game · ★ give away half the winning score or less · ★ win the number of points shown with a smash.

Winning a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
143-shuttle-court/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:shuttle-court`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Flight with drag
A shuttle slows quickly. With drag proportional to speed there is an exact formula for its position, `flightAt()`.

### 2. Aiming backwards
`aimShot()` solves that formula the other way round: given where and when to land, it returns the starting speed. `makeShot()` raises the path until it clears the net.

### 3. A rival that is only human
The computer waits before moving, sometimes fumbles, and knows where the shuttle will come down with `predict()`.

---

## ✅ Testing

Automated checks (`npm test -- 143-shuttle-court`) cover the flight, both sets of keys, scoring, screens and saving. A **robot player** plays all 10 rivals with several seeds to show that each can be beaten with three stars.

## 💡 Ideas to extend it

- Doubles
- Win by two points
- A tournament with a draw

---

**Previous:** [142 · Gully Cricket](../142-gully-cricket/README.md) · [Back to the collection](../../README.md)
