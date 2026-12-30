# 76 · Carnival Gallery

> **Level:** ⭐⭐ · **Genre:** Shooting gallery · **Style:** Fairground booth · **Status:** ✅ Complete

Three shelves, twelve trapdoors and a popgun with six corks. Pop the tin targets before they drop, mind the owls, and win the round before the clock runs out.

![Carnival Gallery gameplay](../../assets/screenshots/76-carnival-gallery.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Aim | Arrows or `W` `A` `S` `D` | Point |
| Shoot | `Space` or `Enter` | Tap or click |
| Reload | `R` | ↻ Reload button or right-click |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | Pause → Restart | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- An empty popgun reloads by itself; reload early when nothing is up.
- **Round targets** 10 points (+10 in the red middle), **ducks** 20, **helmet targets** 35 (two corks), **golden stars** 50, **clocks** +5 seconds (three per round).
- **Owls** are friends: hitting one costs 30 points and the owl star.
- Hits in a row earn up to 10 extra points each.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Opening Night | Tap the round targets as they pop up. The red middle is worth more. |
| 2 | Duck Parade | Tin ducks join in. Six corks, then reload. |
| 3 | Spare the Owls | Owls are friends. Hitting one costs 30 points. |
| 4 | Gold Fever | Golden stars are worth 50, but they do not wait. |
| 5 | Tin Armour | Helmet targets need two corks. |
| 6 | Rolling Rails | The targets slide along the shelves. Lead them a little. |
| 7 | Bonus Clocks | Shoot a clock for five more seconds. Three clocks a round at most. |
| 8 | Owl Convention | So many owls tonight. Look before you pop. |
| 9 | Lightning Hands | Fast targets, short waits. Reload in the gaps. |
| 10 | Grand Finale | Everything at once. Win the big teddy! |

**Stars:** ★ reach the goal score · ★ keep your accuracy at or above the level's number · ★ never hit an owl.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
76-carnival-gallery/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:carnival-gallery`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

- **Rising targets:** `rise` goes from 0 to 1, and a clip rectangle hides whatever is still below the shelf.
- **Draw order is hit order:** the front shelf is checked first.
- **Guarding against endless rounds:** bonus clocks are limited, or a good player could never run out of time.

---

## ✅ Testing

Automated checks in real Chrome (`npm test -- 76-carnival-gallery`) cover the rules, screens, input and saving. A robot with a 0.4 second reaction wins all 10 levels with three stars.

## 💡 Ideas to extend it

- A second popgun for two players
- Targets that swing on strings
- A prize shelf filled by your stars

---

[Back to the collection](../../README.md)
