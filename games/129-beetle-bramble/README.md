# 129 · Beetle Bramble

> **Level:** ⭐⭐ · **Genre:** Crawler shooter · **Style:** Storybook forest floor · **Status:** ✅ Complete

A long, many-legged crawler is winding down between the toadstools. You are a little beetle with a good squirt. Stop it before it reaches your patch.

![Beetle Bramble gameplay](../../assets/screenshots/129-beetle-bramble.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Move the beetle | arrows or `W` `A` `S` `D` | Move the mouse, or drag a finger |
| Squirt | `Space` (hold) | Hold the button or the screen |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The crawler drops a row and turns at every wall and toadstool.
- A piece you hit becomes a toadstool, and the part behind it grows a head of its own.
- The **cricket** nibbles toadstools, the **snail** turns them purple (a crawler that bumps one dives), and **acorns** sprout new ones.
- You have 3 lives. When you are caught, the crawlers start again from the top.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Morning Dew | Squirt the crawler before it reaches you. Each piece you hit leaves a toadstool. |
| 2 | Split Ends | Hit it in the middle and you have two crawlers. Heads are worth more. |
| 3 | The Cricket | A cricket hops through your patch and nibbles toadstools. Keep clear! |
| 4 | Acorn Fall | Falling acorns sprout new toadstools. Three hits crack one. |
| 5 | Snail Trail | The snail turns toadstools purple. A crawler that bumps one dives straight down. |
| 6 | Thicket | So many toadstools that the crawler comes down fast. |
| 7 | Quick Legs | These ones are in a hurry. |
| 8 | Long Fellow | The longest crawler in the wood. |
| 9 | Dusk | Everyone is out tonight. |
| 10 | The Bramble Heart | Hold the deepest patch of the forest. |

**Stars:** ★ clear every crawler · ★ never get caught · ★ finish within the time shown for the level.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
129-beetle-bramble/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:beetle-bramble`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### 1. Follow the leader

Only the head decides where to go. Every other segment moves to the square the one in front of it just left.

### 2. Splitting a list

`chain.slice(i + 1)` cuts the rear off as a new crawler; its first segment is now a head.

### 3. Grid rules, smooth pictures

The crawler thinks in whole squares, but is drawn part way between its last square and the next.

---

## ✅ Testing

65 automated checks run in real Chrome (`npm test -- 129-beetle-bramble`): the rules above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** plays every level several times to show it can be won with three stars.

## 💡 Ideas to extend it

- Armoured head pieces
- Different patches with fixed toadstool patterns
- Two beetles side by side

---

**Previous:** [128 · Sky Shield](../128-sky-shield/README.md) · **Next:** [130 · Mole Miner](../130-mole-miner/README.md) · [Back to the collection](../../README.md)
