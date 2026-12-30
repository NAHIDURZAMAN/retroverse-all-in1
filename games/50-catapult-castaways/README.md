# 50 · Catapult Castaways

> **Level:** ⭐⭐⭐ · **Genre:** Slingshot physics puzzle · **Style:** Painted beach · **Status:** ✅ Complete

The gulls took your lunch and built forts out of your shipwreck. Load the catapult and bring the forts down until every gull has had enough.

![Catapult Castaways gameplay](../../assets/screenshots/50-catapult-castaways.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Aim | `↑` `↓` angle, `←` `→` power | Drag back anywhere |
| Fire | `Space` | Let go |
| Split / burst in flight | `Space` | Tap |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Falling pieces and hard knocks chase off gulls. Bottle glass is brittle, bamboo is sturdy, stone is very tough.
- The **triple nut** splits in three, the **puffer** bursts (on a tap, or shortly after it hits something).
- Each unused shot is worth 1000 points.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Fling | Drag back, let go, and knock the gull off its bamboo stand. |
| 2 | Two Huts | Two gulls, two huts. A good bounce can get both. |
| 3 | Bottle Tower | Bottle glass breaks at the slightest knock. |
| 4 | Triple Trouble | New: the triple nut. Tap while it flies and it splits in three. |
| 5 | Rock Shelter | Stone is heavy and tough. Aim for the weak side. |
| 6 | The Cliff | The gulls moved up onto a rock. Rocks do not budge. |
| 7 | Puffer Surprise | New: the puffer fish. Tap to make it burst! |
| 8 | Twin Towers | Tall towers fall nicely if you hit them high or low. |
| 9 | Behind the Wall | A stone wall guards the camp. Lob over it. |
| 10 | Gull Palace | The royal fort. Use everything you have! |

**Stars:** ★ chase off every gull · ★ use at most one shot more than the target · ★ use the target number of shots or fewer.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
50-catapult-castaways/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:catapult-castaways`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

1. **Rigid bodies:** boxes and circles with mass and spin.
2. **Separating axis test and clipping:** finding where two tilted boxes touch.
3. **Sequential impulses with warm starting:** contacts remember last step's push, so towers stand still.
4. **Equal time steps:** the same shot always does the same thing.

## ✅ Testing

Automated checks in real Chrome (`npm test -- 50-catapult-castaways`): every fort stands still before the first shot, the controls and special shots work, and recorded shots win all 10 levels with three stars.
