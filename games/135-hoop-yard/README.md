# 135 · Hoop Yard

> **Genre:** Sports · basketball shooting · **Status:** ✅ Complete

Shoot baskets in a brick back yard at sunset. Pull back, aim the arc and let go.

![Hoop Yard gameplay](../../assets/screenshots/135-hoop-yard.png)

**Inspiration:** Fairground hoop stalls and the basketball shooting games of early phones. Name, art, levels and sounds are original.

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

Make the level's number of baskets before the balls run out. The white dots show the start of the arc. Later levels add distance, bank-shot rules, a moving hoop, wind, a scarecrow defender and a shot clock.

Stars per level: make the baskets · stay within the allowed misses · the level's bonus (clean swishes, or baskets in a row).

| Action | Keyboard | Mouse / touch |
|---|---|---|
| Aim angle | `←` `→` | Drag back anywhere |
| Power | `↑` `↓` | Longer drag = more power |
| Shoot | `Space` / `Enter` | Let go |

`P` pause · `R` restart · `Esc` back · `M` sound. The game pauses itself when you switch tabs.

## ✨ Features

- 10 levels with their own twist
- Real arcs with rim, backboard and floor bounces
- Swish and streak bonuses; a ball coming up through the net never counts
- Progress saved in `localStorage` under `retroverse:hoop-yard`
- Sounds made with Web Audio, reduced-motion support, phone and desktop sizes

## 🧰 Technologies

HTML5 canvas, CSS and plain JavaScript. No libraries.

## 📝 Development notes

The ball moves in fixed 1/120 s steps, and `tryShot()` flies an imagined ball with the same function, including the moving hoop, wind and scarecrow. The test robot uses it to show that every level can be won with 3 stars.

Tests: `node tools/test/run.js 135-hoop-yard`.

## 📁 Files

```
135-hoop-yard/
├── index.html   Canvas, menus and screens
├── style.css    Chalk-and-brick sunset theme
├── game.js      Numbered in sections: levels, helpers, rules, drawing, shared shell
└── README.md
```
