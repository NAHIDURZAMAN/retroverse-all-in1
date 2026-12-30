# 52 · Little Fair

> **Level:** ⭐⭐ · **Genre:** Children's mini-games · **Style:** Sunny village fair · **Status:** ✅ Complete

Four gentle stalls for young players, with no clock and no way to lose: **bake** the cake in the picture, **find the twins**, **count the ducks** and say which flag **comes next** on the bunting.

![Little Fair gameplay](../../assets/screenshots/52-little-fair.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Made for computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose | Arrows and `Space`, or `1`–`9` | Tap the picture |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- **Cake Cart:** pick the sponges from the bottom up, then icing and a topping, and press **Serve**.
- **Twin Tents:** turn over two cards at a time.
- **Duck Pond:** tap ducks to number them, then tap the answer.
- **Bunting Line:** pick the flag that continues the pattern.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Cake Cart | Bake what the picture shows: sponge, icing, then a topping. Press Serve! |
| 2 | Twin Tents | Turn over two cards. Find every pair of twins. |
| 3 | Duck Pond | Count the ducks. Tap a duck to put a number on it. |
| 4 | Bunting Line | The flags repeat. Which one comes next? |
| 5 | Taller Cakes | Two sponges now. Stack them from the bottom up. |
| 6 | Colour Ducks | Only count the ducks of the colour you are asked for. |
| 7 | Big Tent | More cards, more twins. Remember where they hide. |
| 8 | Tricky Bunting | Longer patterns. Look for the part that repeats. |
| 9 | Memory Bakery | The order card closes soon. Remember it, or press Peek. |
| 10 | Fair Finale | Every stall in one go: bake, count, continue and match. |

**Stars:** ★ finish · ★ few mistakes · ★ very few (or no) mistakes.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
52-little-fair/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:little-fair`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### 1. Rounds as data
A level is just a list such as `[cake(1, 2), count(5, 'all')]`. A small `MAKERS` table builds a fresh random puzzle from each entry.

### 2. One list of buttons for every input
Each puzzle builds `S.buttons`. Mouse and touch test which rectangle was hit; the arrow keys jump to the nearest button in that direction.

### 3. Fair random puzzles
The right answer is always among the choices; the tests check this with 100 random seeds.

---

## ✅ Testing

Automated checks in real Chrome (`npm test -- 52-little-fair`): all screens, saving, every stall, and a careful player that finishes all 10 levels with 3 stars.
