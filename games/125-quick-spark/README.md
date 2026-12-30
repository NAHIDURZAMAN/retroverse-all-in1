# 125 · Quick Spark

> **Level:** ⭐⭐ · **Genre:** Reaction · **Style:** A copper and slate workbench · **Status:** ✅ Complete

Ten sets of short reaction tests: catch sparks, ignore raindrops, read arrows and spot the odd one.

![Quick Spark gameplay](../../assets/screenshots/125-quick-spark.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a socket | arrows or `W` `A` `S` `D` | tap the socket |
| Press the lamp ("now!") | `Space` or `Enter` | tap the lamp |
| Pause | `P` or `Esc` | ❚❚ |
| Sound on / off | `M` | 🔊 |

- Wait through the quiet: pressing before anything appears is a mistake.
- You have 3 hearts. A wrong, late or early press costs one.
- A paused challenge is replaced by a new one, so pausing gives no advantage.
- **Comfort:** nothing flashes. Small shapes grow onto a steady dark background, and two never appear less than a second apart. Spark and raindrop, solid and hollow arrows differ by shape, not only colour.

**Stars:** ★ finish with a heart left · ★ no more than 1 mistake · ★ no mistakes, within the level's average answer time

## 🗺️ Levels

| # | Name | Tests | Challenges | Time each |
|---|---|---|---|---|
| 1 | First Spark | 6 | press on the spark | 1.6 s |
| 2 | Four Sockets | 8 | hit the lit socket | 1.6 s |
| 3 | Rain Check | 10 | spark or raindrop | 1.4 s |
| 4 | Signposts | 10 | arrows | 1.6 s |
| 5 | Odd Bulb | 8 | find the odd shape | 2.6 s |
| 6 | Twin Wires | 10 | same or different | 1.8 s |
| 7 | Contrary | 12 | solid and hollow arrows | 1.7 s |
| 8 | Busy Bench | 15 | sockets, arrows, drops | 1.4 s |
| 9 | Night Shift | 16 | odd, arrows, twins, drops | 1.8 s |
| 10 | Master Spark | 18 | everything | 1.5 s |

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
125-quick-spark/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:quick-spark`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### One answer for every challenge

`makeTrial()` turns each kind of test into the same shape: something to draw, and an `answer` that is a direction, `'any'`, or `null` for "keep still". `answer()` and the time-out then need only those three cases, so a new challenge is a few lines.

### Measuring a reaction

A random wait stops you from guessing the rhythm. When the shape appears `S.t` is set to zero and counts up in steps of 1/120 s, so the time shown is good to about one screen frame.
