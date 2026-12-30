# 56 · Pocket Sprout

> **Level:** ⭐⭐ · **Genre:** Virtual pet · **Style:** Warm paper windowsill · **Status:** ✅ Complete

A little leaf creature lives in a flower pot. It gets hungry, muddy, bored and sleepy. Care for it in four mini-activities and it grows leaves and finally a flower. Inspired by the pocket pets of the early phone days; the creature, art and levels are original.

![Pocket Sprout gameplay](../../assets/screenshots/56-pocket-sprout.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Plain HTML, CSS, JavaScript and canvas.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Feed, wash, play, sleep | `1` `2` `3` `4`, or `←` `→` and `Space` | Tap the four buttons |
| Stop an activity | The same number again | Tap the button again |
| Move the basket or sponge | Arrows or `W` `A` `S` `D` | Move the mouse or a finger |
| Hit the play ball | `Space` or `↑` | Tap |
| Shoo a bug | `B` (or `Space` outside an activity) | Tap the bug |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- **Feed:** catch red berries in the basket. Brown ones are rotten.
- **Wash:** rub the sponge over every patch of mud.
- **Play:** hit the ball while it is inside the ring.
- **Sleep:** rest comes back, and the other needs fall at half speed.
- Only what a need really gains counts as growth, so filling a full bar is wasted time.
- An empty need makes the sprout wilt. If health reaches 0%, the level is lost.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | A Seed Wakes | Pick a care button. A need only grows the sprout when it really was low. |
| 2 | First Leaf | Catch berries, scrub off mud, bounce the ball and switch off the lamp. |
| 3 | Sour Berries | Brown berries are rotten. Let them fall past the basket. |
| 4 | Uninvited Guest | A bug nibbles the food. Tap it, or press B, to shoo it away. |
| 5 | Muddy Spring | Spring showers splash the pot: it gets dirty three times as fast while it rains. |
| 6 | Restless | A lively sprout gets bored quickly. Play, then rest. |
| 7 | Growth Spurt | Growing is hungry work. |
| 8 | Long Summer | Hot days tire a sprout out. Plan the naps. |
| 9 | Storm Season | Rain, bugs and sour berries, all together. |
| 10 | Full Bloom | The last stretch. Keep every need up and watch it flower. |

**Stars:** ★ reach the growth goal · ★ never let a need drop below 20 · ★ finish within the par time.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
56-pocket-sprout/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:pocket-sprout`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Needs as numbers

Four values fall at their own speed each frame. Levels only change those speeds, plus bugs, showers and rotten berries.

### 2. Rewarding the right choice

`care()` adds only `Math.min(amount, 100 - need)` to the growth, so the player has to pick the need that is really low.

### 3. One activity at a time

`S.act` holds the running mini-game, and a small table of functions (`ACTIVITIES`) updates it while the needs keep falling.

---

## ✅ Testing

Run with `npm test -- 56-pocket-sprout`: screens, saving, pausing, every activity and the level rules. A robot player wins all 10 levels with three stars, and doing nothing loses each one.

## 💡 Ideas to extend it

- A night level where the lamp matters
- Hats and pots to unlock with stars
