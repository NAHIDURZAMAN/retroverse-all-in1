# 141 · Willow Pond Fishing

> **Level:** ⭐⭐ · **Genre:** Fishing · **Style:** Moss, reed paper and a red float · **Status:** ✅ Complete

Ten quiet days on an old dock. Build up a cast, let the bait sink to the right depth, strike when the float dips, and play the fish without snapping the line.

![Willow Pond Fishing gameplay](../../assets/screenshots/141-willow-pond-fishing.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Cast | hold `Space`, let go | hold 🎣 or the pond, let go |
| Strike a bite | `Space` | tap |
| Reel in | hold `Space` | hold |
| Change bait | `↑` `↓` | ▲ ▼ or tap a bait |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Fill the order before dusk. You have 3 lines.
- Each fish has its own **depth** and takes only certain **baits**.
- Press too early and the fish is scared off; too late and it spits out the bait.
- In a fight, reeling raises the tension. Ease off when the fish runs. A line that stays slack loses the fish.
- Lily pads catch your cast, and old boots are just boots.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Cast | Hold to build up the cast, let go to throw. When the float says !, strike. |
| 2 | Deeper Water | The bait sinks while you wait. Perch swim lower than darters. |
| 3 | Lily Pads | A cast onto the pads comes straight back. Throw past them or short of them. |
| 4 | Dough Day | Change bait with ↑ and ↓. Carp only care for dough. |
| 5 | Lost Boots | Somebody keeps losing boots. Reel them out of the way. |
| 6 | The Pike | Pike want the spinner. Ease off when it runs, or the line will snap. |
| 7 | Evening Lamps | Catfish hug the mud. Let the worm sink all the way. |
| 8 | Full Basket | A mixed order from the village cook. |
| 9 | Night Hunters | The big ones are awake. Guard your line. |
| 10 | Old Whiskers | The oldest fish in the pond takes dough, deep down. Patience. |

**Stars:** ★ fill the order · ★ never snap the line · ★ fill it within the time shown.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
141-willow-pond-fishing/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:willow-pond-fishing`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A game is a small state machine
`ready → charging → flying → water → fight`: every button means something different in each state.

### 2. Risk on one meter
One number, `tension`, makes the whole fight: too high snaps, too low loses the fish.

### 3. Data instead of code
A new fish is one line in `FISH`: depth, baits, strength, size and points.

---

## ✅ Testing

Automated checks run in a real Chrome (`npm test -- 141-willow-pond-fishing`): casting, biting, fighting, screens, input, pausing, saving and damaged saves. A **robot angler** also fills all 10 orders with five different seeds each.

## 💡 Ideas to extend it

- Weather that changes which fish bite
- A logbook with the biggest catch of each kind

---

**Previous:** [140 · Wave Rider](../140-wave-rider/README.md) · [Back to the collection](../../README.md)
