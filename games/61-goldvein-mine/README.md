# 61 · Goldvein Mine

> **Level:** ⭐⭐⭐ · **Genre:** Timing and claw game · **Style:** Sunset gold diggings · **Status:** ✅ Complete

A creaking winch and a claw that will not stop swinging. Drop it at the right moment, haul up gold and gems, and spend the takings at the general store. Inspired by the classic gold-miner games; the name, art and levels are our own.

![Goldvein Mine gameplay](../../assets/screenshots/61-goldvein-mine.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Drop the claw | `Space` or `↓` | Tap or click the mine, or ⛏ Drop |
| Dynamite | `↑` or `B` | 💣 |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Reach the **goal** before the sand runs out. A haul still on the rope when time ends counts.
- Heavy things come up slowly. Small gems are quick and precious.
- **Mystery sacks** hold anything from a few coins to a small fortune; **powder kegs** destroy what is near them; some **moles** carry gems.
- Money above the goal, plus a small bonus, fills your **wallet** (up to $9999).
- At the store (from a level's intro screen): **dynamite** (throws away a haul), **muscle tonic** (fast reeling), **stone polish** (stones worth five times as much) and a **spare sandglass** (+12 s).
- The day ends early when the mine is empty or you have three stars.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Pan | The claw swings by itself. Drop it when it points at gold. |
| 2 | Stony Ground | Stones are heavy and nearly worthless. Aim around them. |
| 3 | Glitter | Gems are small, light and precious. |
| 4 | Mystery Sacks | A sack can hold a few coins or a small fortune. |
| 5 | Powder Kegs | Grab a powder keg and everything near it is gone. |
| 6 | Mole Run | Moles scurry through the tunnels. Some carry gems. |
| 7 | The Old Seam | Big nuggets hide behind a wall of boulders. |
| 8 | Deep Shaft | The best things lie at the very bottom. |
| 9 | Mole Town | Busy tunnels and powder kegs side by side. |
| 10 | Mother Lode | The richest ground in the valley. Fill your cart! |

**Stars:** ★ reach the goal · ★ 125% of the goal · ★ 150% of the goal. No shopping is needed for any of them.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
61-goldvein-mine/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:goldvein-mine`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn, wallet, bag }`.

---

## 🧠 What this game teaches

### 1. An angle and a length

The claw is just `angle` and `len`; sine and cosine turn them into a point on the screen. The swing itself is a sine wave.

### 2. Weight is speed

Reeling speed is divided by the weight of the load, so choosing what to grab is the real puzzle.

### 3. Chain reactions

A keg that reaches another keg calls `explode()` again.

### 4. A small economy

Prices, a wallet and a bag of helpers, all saved and checked when they are loaded.

## ✅ Testing

Automated checks in real Chrome (`npm test -- 61-goldvein-mine`): the claw, weights, kegs, dynamite, moles, the shop and wallet, all screens, pausing and saving. A **robot miner** that never shops plays each level with five seeds and can reach three stars on all ten.

## 💡 Ideas to extend it

- Daily random mines
- A second claw
- Rats that steal from the rope

---

[Back to the collection](../../README.md)
