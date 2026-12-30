# 94 · Card Citadel

> **Level:** ⭐⭐⭐⭐ · **Genre:** Real-time card battle · **Style:** Cut paper · **Status:** ✅ Complete

Two paper citadels face each other across a river. Fill your **spark**, play cards, and your soldiers march up one of two lanes on their own. The rival plays by the same rules and pays the same costs.

![Card Citadel gameplay](../../assets/screenshots/94-card-citadel.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a card | `1`–`4`, or `↑` `↓` | Tap the card |
| Choose a lane | `←` `→` | Tap the left or right half |
| Play it | `Space` / `Enter`, or `Q` (left) `E` (right) | Tap the field, or drag the card there |
| Pause | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound | `M` | 🔊 |

- Spark fills over time (double in the last 45 seconds). Each card has a price.
- Soldiers go only on your half; spells land anywhere. With the keyboard, a spell aims at the soldier furthest forward in the lane.
- Each side has two gate towers and a keep. Topple the keep to win at once, or have more towers down (then more health) when the 150 seconds end.
- Nine cards: soldiers, a siege beast, a planted post and two spells. New ones join on later levels.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Paper Meadow | Pick a card, then a lane. Soldiers march on their own. Topple the rival keep! |
| 2 | Two Bridges | Two lanes, two gate towers. Attack where the rival is not looking. |
| 3 | Ember Lantern | The Cinder Imp joins both decks. Its fire burns a whole group. |
| 4 | Hail Season | A new spell: drop Hailfall on a crowd, anywhere on the field. |
| 5 | The Marigold March | The rival plays faster. Do not let your spark sit full. |
| 6 | Thorn Walls | Bramble Posts stay where you plant them and pull attackers in. |
| 7 | Moonlit Siege | The rival saves up for big pushes behind a Boulder Ox. |
| 8 | Warm Rain | Heal your army in the thick of a fight and it keeps marching. |
| 9 | The Plum Regent | Stronger soldiers and quick answers. Defend first, then strike back. |
| 10 | Crown of the Citadel | The Regent gives everything. Spend every spark wisely. |

**Stars:** ★ win · ★★ win without losing a gate tower · ★★★ also topple the rival keep.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
94-card-citadel/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:card-citadel`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### 1. A deck is a queue
You hold four cards. A played card goes to the back of the queue and the front one takes its place.

### 2. Simple soldiers, rich battles
Every unit follows one rule: hit the nearest target if in range, else walk towards it.

### 3. A rule-based opponent
`think()` checks in order: is a spell worth it, is a lane in danger, can a push be backed up, is there spark for a new attack. Levels change how often it thinks and how often it is careless.

### 4. Fixed time steps
The battle moves in steps of 1/120 second, so tests can replay it exactly.

---

## ✅ Testing

Automated checks cover the cards, battle rules, controls, screens and saving (`npm test -- 94-card-citadel`). A robot using the computer’s own logic, with the player’s spark rate, wins all 10 levels.

## 💡 Ideas to extend it

- Choose your own deck
- Flying soldiers
- A two-player mode on one screen

---

[Back to the collection](../../README.md)
