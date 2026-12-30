# 134 · Rally Table

> **Genre:** Sports · table tennis · **Status:** ✅ Complete

Table tennis seen from your own end of the table, against ten club players. Unlike the flat paddle duel of [03 · Pong](../03-pong/), the ball flies in three dimensions, has to clear a net and land on the table, and carries spin.

![Rally Table gameplay](../../assets/screenshots/134-rally-table.png)

**Inspiration:** Table tennis itself, and the behind-the-player view of early mobile sports games. Name, art, levels and sounds are original.

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

Move your bat under the ball; it swings by itself. Where the ball strikes the bat sets the direction (the edges aim for the corners).

- **Orange ball, topspin:** tends to fly long. Brush down as you hit.
- **Blue ball, backspin:** drops into the net. Brush up to lift it.
- **Purple ball, sidespin:** kicks sideways off the table and pushes your return. Aim the other way.
- Your own spin makes opponents miss more often.

Stars per match: win it · give away no more than half the points · land the level's number of spin shots.

| Action | Keyboard | Mouse / touch |
|---|---|---|
| Move the bat | `←` `→` or `A` `D` | The bat follows the pointer or finger |
| Topspin / backspin | hold `W` or `↑` / `S` or `↓` | Swipe up / down while hitting |
| Sidespin | be moving as you hit | be moving as you hit |
| Serve | `Space` / `Enter` | Click or tap |

`P` pause · `R` restart · `Esc` back · `M` sound. The game pauses itself when you switch tabs.

## ✨ Features

- 10 opponents: faster feet, sharper angles, more kinds of spin; matches to 5, 7, 9 and 11
- Perspective table with shadow, net, spin-coloured ball, turning seam and named spin warnings
- Serve changes every two points (arcade serve: straight over the net)
- Progress saved in `localStorage` under `retroverse:rally-table`
- Sounds made with Web Audio, reduced-motion support, phone and desktop sizes

## 🧰 Technologies

HTML5 canvas, CSS and plain JavaScript. No libraries.

## 📝 Development notes

Each stroke picks a landing point and a flight time, then solves for the starting velocity, so spin can curve the path while mistakes stay readable. After the bounce the ball is always lifted high enough to reach the other bat. The test robot plays every level with several seeds.

Tests: `node tools/test/run.js 134-rally-table`.

## 📁 Files

```
134-rally-table/
├── index.html   Canvas, menus and screens
├── style.css    Club-hall theme: brick, pennants, teal table
├── game.js      Numbered in sections: levels, helpers, rules, drawing, shared shell
└── README.md
```
