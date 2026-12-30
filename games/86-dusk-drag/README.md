# 86 · Dusk Drag

> **Level:** ⭐⭐⭐ · **Genre:** Arcade street racer · **Style:** Sunset asphalt · **Status:** ✅ Complete

Ten street races seen from behind your car, against three rivals, through slow traffic. Burn nitro, earn it back by passing close, and spend your winnings on parts in the garage.

![Dusk Drag gameplay](../../assets/screenshots/86-dusk-drag.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in browsers on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Steer | `←` / `→` or `A` / `D` | ◀ ▶, or hold where you want to go |
| Nitro | `Space` or `↑` | ⚡ |
| Brake | `↓` or `S` | ▼ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The car accelerates by itself. The pavement is slow.
- Hitting traffic is a crash: you lose speed. Passing very close wins back nitro, and so do the blue cans.
- Every star is worth $300 in the **garage**: engine, turbo, tyres and nitro bottle, three steps each. *Sell all parts* gives all the money back, so you can try another mix.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Harbour Mile | Your car accelerates by itself. Steer, and tap nitro on the straights. |
| 2 | Market Street | Traffic is slow. Pass close to it to win back nitro. |
| 3 | Ferry Bends | Long curves push you outwards. Steer into them. |
| 4 | Tram Hill | The road rises and falls. Look out over the crests. |
| 5 | Night Shift | Rush hour. Choose your gap early. |
| 6 | Orchard Run | Sharper corners. Lift or brake if you drift wide. |
| 7 | Skyline Climb | Faster rivals. Parts from the garage will help. |
| 8 | Freight Yards | Narrow gaps between heavy traffic. |
| 9 | Lighthouse Road | Twists and crests all the way to the sea. |
| 10 | Dusk Crown | The fastest drivers in town. Spend your nitro wisely. |

**Stars:** ★ finish 3rd or better · ★ win · ★ win with at most one crash.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
86-dusk-drag/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:dusk-drag`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn, upgrades }`.

---

## 🧠 What this game teaches

- **Pseudo-3D:** the road is a list of short segments; each one is divided by its distance to get its place on the screen.
- **Curves without turning:** every segment is shifted a little more than the one before.
- **Drawing far to near**, so crests hide what lies behind them.
- **One source of truth for money:** cash is worked out from stars minus the price of the parts, so it can never get out of step.

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 86-dusk-drag`). A **robot driver** wins every race with the stock car, and earns three stars in each with the parts that earlier races can pay for.

---

**Next:** [87 · Monsoon Rally](../87-monsoon-rally/README.md) · [Back to the collection](../../README.md)
