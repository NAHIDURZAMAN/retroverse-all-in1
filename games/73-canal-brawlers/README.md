# 73 · Canal Brawlers

> **Level:** ⭐⭐⭐⭐ · **Genre:** Beat 'em up · **Style:** Painted canal town · **Status:** ✅ Complete

A gang of unruly geese, raccoons, crabs and frogs has taken over the canal town. Walk the street, chain punches and kicks, and send them packing. Nobody gets hurt: a beaten animal sees stars and leaves.

![Canal Brawlers gameplay](../../assets/screenshots/73-canal-brawlers.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Walk | Arrows or `W` `A` `S` `D` | ◀ ▲ ▼ ▶, or tap the street |
| Punch | `J`, `Space` or `Z` | ✊, or tap a foe next to you |
| Kick | `K` or `X` | 🦶, or right-click |
| Jump | `L` or `C` | ⤒ |
| Spin attack | `I` or `V` | 🌀 |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- **Combo:** punch, punch, then the third punch is a finisher that knocks the foe over.
- A punch or kick while jumping knocks down too.
- Hits fill the **spin** meter. The spin strikes both sides, and nothing can touch you while you turn.
- A **!** over a foe means it is about to strike: hit first, or step to another line of the street.
- Crab shells take half of a plain punch. Break barrels for a dumpling that restores energy.
- You have 3 lives. The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Bakery Steps | Punch three times in a row: the third one sends them flying. |
| 2 | Fish Market | Raccoons are tougher. Kicks reach further than punches. |
| 3 | Lantern Bridge | Jump and kick to knock a foe right off its feet. |
| 4 | Frog Fountain | Frogs leap in. Step up or down the street to dodge. |
| 5 | Big Pinch | A giant crab guards the lock gate. The spin attack gets through its claws. |
| 6 | Boat Yard | Crabs have hard shells. Use kicks and jump attacks. |
| 7 | Night Ferry | Fill the meter with hits, then spin when they crowd you. |
| 8 | Clock Square | Do not let them get on both sides of you. |
| 9 | Reed Gate | The whole gang stands between you and the Baron. |
| 10 | Baron Bulrush | The toad who started it all. Watch for his big belly flop. |

**Stars:** ★ clear the street · ★ finish with at least half your energy and no knockouts · ★ land the level's hit chain.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
73-canal-brawlers/
├── index.html   the bar above the game, the canvas, all screens, touch buttons
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:canal-brawlers`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### 1. Depth on a flat screen
Every fighter has a position along the street (`x`), across it (`y`) and above it (`z`, for jumps). Drawing things sorted by `y` puts the nearer ones in front.

### 2. State machines
A foe is always in one state: walk, windup, swing, dazed, down or gone. The windup gives the player time to react.

### 3. Moves as data
`MOVES` lists the reach, damage and timing of each attack, so `strike()` can handle them all.

### 4. Fair crowds
Only two foes may attack at the same moment. The others circle and wait.

---

## ✅ Testing

Automated checks run in real Chrome (`npm test -- 73-canal-brawlers`): moves, combos, foes, lives, screens, saving and damaged saves. A **robot player** plays all 10 levels five times each and wins every run.

## 💡 Ideas to extend it

- Things to pick up and throw
- A second ferry keeper for two players
- A boat level where the street moves

---

**Previous:** [72 · Dune Convoy](../72-dune-convoy/README.md) · [Back to the collection](../../README.md)
