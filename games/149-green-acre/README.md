# 149 · Green Acre

> **Level:** ⭐⭐ · **Genre:** Farm management · **Style:** Seed packets, fresh earth and a market stall · **Status:** ✅ Complete

A tiny field, a few coins and one watering can. Plant, water, harvest and sell, and grow your purse to the goal before the season ends. An original game; the coins are in-game points only.

![Green Acre gameplay](../../assets/screenshots/149-green-acre.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a plot | Arrow keys or `W` `A` `S` `D` | Point |
| Plant, water, weed, harvest, shoo | `Space` or `Enter` | Tap, or drag across plots |
| Choose seeds | `1` to `5` | Tap a seed packet |
| Fill the watering can | Move down to the well, `Space` | Tap the well |
| Sell the barn | Move down to the stall, `Space` | Tap the market stall |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- One action does what the plot needs: empty soil is planted, dry plants are watered, ripe crops are harvested.
- Plants only grow while the soil is wet. A blue drop asks for water; if it turns red, hurry.
- Ripe crops spoil if left too long. Crows eat crops unless you shoo them, and weeds take up empty soil.
- In later levels market prices rise (▲) and fall (▼). Sell at a good moment.
- Crops: radish (quick), carrot, corn, berry (thirsty) and pumpkin (slow, very valuable). The barn holds 24.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Furrow | Tap soil to plant, tap again to water. Harvest ripe crops, then tap the market stall to sell. |
| 2 | Carrot Patch | Carrots take longer but pay better. Dry plants stop growing. |
| 3 | Weeding Day | Weeds take over empty soil. Tap to pull them. |
| 4 | Crow Alert | Crows peck at your crops. Tap a crow to shoo it away! |
| 5 | Market Days | Prices now go up and down. Sell when the arrows point up. |
| 6 | Spring Showers | Rain waters everything for free. Berries are very thirsty. |
| 7 | Dry Summer | A hot sun and a small can. Visit the well often. |
| 8 | Pumpkin Fair | Big pumpkins, big money, long wait. |
| 9 | Busy Harvest | A wide field and hungry crows. |
| 10 | Green Acre Estate | Every crop, every trick. Run the finest farm in the valley. |

**Stars:** ★ reach the coin goal · ★ lose no more than one crop · ★ finish within the time shown.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
149-green-acre/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:green-acre`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Data describes the crops
One table holds price, growing time and thirst. A new vegetable is one new line.

### 2. Timers on every plot
Each plot counts its own age, moisture, thirst and ripeness, and the same small function updates them all.

### 3. A price from a wave
`Math.sin` turns time into market prices that rise and fall, predictably enough to plan around.

---

## ✅ Testing

67 automated checks run in real Chrome (`npm test -- 149-green-acre`): screens, saving, growing, selling, keyboard and pointer. A **robot farmer** acting every 0.4 seconds plays all 10 levels five times each and earns three stars. Firefox was not available when this was built.

## 💡 Ideas to extend it

- Animals that give eggs and milk
- Buying more plots with earnings
- Seasons that change what grows best

---

[Back to the collection](../../README.md)
