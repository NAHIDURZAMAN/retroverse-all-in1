# 123 · Number Rockets

> **Level:** ⭐ · **Genre:** Maths blaster for children · **Style:** Bright paper-cut space · **Status:** ✅ Complete

A sum appears, space rocks drift down with numbers on them, and the young pilot blasts the one with the answer.

![Number Rockets gameplay](../../assets/screenshots/123-number-rockets.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Shoot a rock | `1` – `5` (its column) | tap or click it |
| Steer | `←` / `→` or `A` / `D` | |
| Fire | `Space`, `Enter` or `↑` | |
| Pause / restart | `P` / `R` | ❚❚ |
| Sound on / off | `M` | 🔊 |

- You have 4 shields. A wrong rock costs one, and so does letting the right rock slip past the red line.
- A wrong rock keeps the same sum, so you can try again; a missed one shows the answer.
- The first two levels draw dots to count.

## 🗺️ Levels

| # | Name | Sums |
|---|---|---|
| 1 | First Launch | Adding up to 6 |
| 2 | Ten Station | Adding up to 10 |
| 3 | Take-away Comet | Taking away up to 10 |
| 4 | Twenty Nebula | Adding and taking away up to 20 |
| 5 | Mystery Moon | Missing numbers |
| 6 | Mirror Planet | Doubles and halves |
| 7 | Hopping Stars | × 2, 5, 10 |
| 8 | Triple Galaxy | × 3, 4 |
| 9 | Sharing Ship | Dividing |
| 10 | Captain’s Mission | Everything mixed |

**Stars:** ★ solve all the sums · ★ no more than 1 mistake · ★ finish within the time shown

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
123-number-rockets/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:number-rockets`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### Good wrong answers

`choices()` makes wrong numbers close to the right one (±1, ±2, ±10), so guessing is not enough.

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 123-number-rockets`): 4000 generated sums, the rocket, shields, screens and saving. A **robot pilot** plays all 10 levels, thinking 2.5 seconds per sum (three stars) and 7 seconds with some mistakes (still wins).

## 💡 Ideas to extend it

- A practice mode for one chosen times table
- Two rockets for two players

---

**Previous:** [122 · Keyboard Knights](../122-keyboard-knights/README.md) · [Back to the collection](../../README.md)
