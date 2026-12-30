# 77 · Pumpkin Patrol

> **Level:** ⭐⭐⭐ · **Genre:** Top-down survival shooter · **Style:** Cartoon harvest night, no gore · **Status:** ✅ Complete

Sleepwalking zombies are trampling the pumpkin patch. Toss pumpkin seeds at them until they curl up and snore.

![Pumpkin Patrol gameplay](../../assets/screenshots/77-pumpkin-patrol.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Walk | Arrows or `W` `A` `S` `D` | Drag a finger |
| Toss seeds | Hold `Space` (aims at the nearest) | Automatic while dragging · hold the mouse to aim |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- You have 4 hearts. A zombie that reaches you takes one and everyone nearby is pushed back.
- **Shufflers** are slow, **quick ones** run, **hoppers** wait and then leap, **big ones** need many seeds, and the **Mayor** leads the last night.
- Hay bales block walking and seeds.
- Treats: ♥ heart, ⁂ triple seeds, » fast hands, ✹ pie splash.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Frost | Walk, toss seeds, and keep your distance. |
| 2 | Hay Stacks | Hay bales stop zombies, and seeds too. |
| 3 | Quick Feet | Some of them drank coffee. Watch the small green ones. |
| 4 | Candy Rain | Napping zombies drop treats. Walk over them to use them. |
| 5 | Bunny Hop | Purple hoppers wait, then leap. |
| 6 | Big Fellows | The big ones take a lot of seeds. Keep circling. |
| 7 | Narrow Rows | Two rows of hay. Lead the crowd around them. |
| 8 | Coffee Break | Nobody is slow tonight. |
| 9 | Moonless Night | A long, busy night. Save your treats. |
| 10 | The Sleepy Mayor | The Mayor will not nap easily. His friends come with him. |

**Stars:** ★ get every zombie to nap · ★ lose no more than one heart · ★ finish within the time shown for the level.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
77-pumpkin-patrol/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:pumpkin-patrol`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

- **Steering:** zombies walk toward the farmer and turn sideways when hay is in the way.
- **Line of sight:** the distance from a circle to a line segment tells whether a bale blocks a shot.
- **A virtual joystick:** the drag distance from where the finger landed is the walking direction.

---

## ✅ Testing

Automated checks in real Chrome (`npm test -- 77-pumpkin-patrol`) cover the rules, screens, keyboard, mouse and touch, and saving. A robot player wins all 10 levels several times.

## 💡 Ideas to extend it

- Scarecrows you can place
- A night that never ends, for high scores
- Two farmers on one screen

---

[Back to the collection](../../README.md)
