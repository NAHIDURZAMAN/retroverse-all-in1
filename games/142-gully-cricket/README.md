# 142 · Gully Cricket

> **Level:** ⭐⭐⭐ · **Genre:** Sports (batting and bowling) · **Style:** An evening lane · **Status:** ✅ Complete

A tennis ball, a narrow lane and one rule everybody knows: break the window and you are out. The Chai Stall Comets play ten matches against fictional neighbourhood teams, batting and bowling in turn.

![Gully Cricket gameplay](../../assets/screenshots/142-gully-cricket.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Pick a side (batting) | hold `←` or `→` (nothing = straight) | tap left, middle or right of the screen |
| Drive / loft | `Space` / `↑` | tap the lower / upper half, or **Drive** / **Loft** |
| Aim (bowling) | arrows: line and length | tap the pitch, or the arrow buttons |
| Spin | `X`, or `1` `2` `3` | **Spin** |
| Run up, then release | `Space` twice | **Bowl** twice |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- **Batting:** swing as the ball arrives. Perfect timing on an open side is four along the ground or six in the air. Loft towards a fielder without perfect timing and you are caught. Swinging across the line of the ball costs one grade.
- **Gully window:** in some matches a perfect lofted shot towards the window is OUT.
- **Bowling:** stop the needle in the middle. A wild ball is a wide. A good length, turn and a change from your last balls are hard to hit.
- **Endless nets** (from the menu): bat until you lose three wickets.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Over | Swing as the ball reaches your bat. Pick a side with no fielder. |
| 2 | Lane Traffic | The ball comes quicker. Do not swing across its line. |
| 3 | Your Ball | Now you bowl. Aim, choose a length, then stop the needle in the middle. Never bowl the same ball twice. |
| 4 | The Twirler | Some balls turn after they bounce. Watch the dust. |
| 5 | Hold Them | Better batters. Bowl to the side where your fielders stand. |
| 6 | Mind the Glass | Gully rule: smash Aunty’s window and you are OUT. |
| 7 | Last Light | They need little. Mix line, length and spin. |
| 8 | Crowded Lane | Two fielders every ball. Find the one gap, or go over the top. |
| 9 | Death Over | The sharpest hitters in the ward. |
| 10 | Ward Final | Fast balls, late turn and a window. Win the lane its cup. |

**Stars:** ★ win · batting: ★ lose no wicket ★ win with balls to spare · bowling: ★ keep them to the small total shown ★ take the wickets shown.

Winning a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
142-gully-cricket/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:gully-cricket`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Timing as a number
`gradeFor()` turns the difference between your press and the ideal moment into perfect, good, edge or miss.

### 2. One rule for both sides
You and the computer go through the same `resolveShot()`, so bowling is batting seen from the other end.

### 3. A batter that can be fooled
The computer times the ball with a random error. `trickiness()` widens it for a good length or a surprise, and narrows it when you repeat yourself.

---

## ✅ Testing

Automated checks (`npm test -- 142-gully-cricket`) cover timing, shots, bowling, screens and saving. A **robot player** plays all 10 matches with several seeds to show that each can be won with three stars.

## 💡 Ideas to extend it

- Running between the wickets
- Two players taking turns
- Moving fielders to set your own field

---

**Previous:** [141 · Willow Pond Fishing](../141-willow-pond-fishing/README.md) · [Back to the collection](../../README.md)
