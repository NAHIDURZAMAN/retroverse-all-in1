# 31 · Pip’s Crossing

> **Level:** ⭐⭐ · **Genre:** Road-and-river crosser · **Style:** Wooden toy landscape · **Status:** ✅ Complete

Pip the hedgehog wants to go home, and there are only a few roads, rivers and railways in the way. Hop between the cars, ride the logs, don’t trust a trembling lily pad, and never argue with an express train. Ten walks home, plus an endless one.

![Pip’s Crossing gameplay](../../assets/screenshots/31-pips-crossing.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Hop forward | `↑` / `W` or `Space` | Tap |
| Hop any way | Arrow keys or `W` `A` `S` `D` | Swipe, or the arrow buttons |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Pip has 3 tries. After a tumble he starts again on the last grass he reached.
- Logs carry Pip along. Hop off before they leave the picture.
- Lily pads that tremble are about to sink.
- A flashing red light means that a train is coming.
- In the **Endless walk** the evening catches up with Pip, so keep moving. It gets harder the further you go.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Garden Gate | One hop at a time. Wait for a gap, then go! |
| 2 | Market Street | Wider roads. The grass in between is always safe. |
| 3 | The Little River | Hedgehogs can’t swim well. Hop from log to log. |
| 4 | Lily Pond | Lily pads that tremble are about to sink. |
| 5 | Express Line | A red light means: a train is coming. Don’t stand on the rails! |
| 6 | Rush Hour | Five lanes, no island. |
| 7 | White Water | Fast logs in a wide river. |
| 8 | Station Road | Trains between the traffic. |
| 9 | Monsoon | Everything is a river today. |
| 10 | The Long Way Home | A bit of everything. The kettle is already on. |

**Stars:** ★ bring Pip home · ★ collect every strawberry · ★ no tumbles, within the time shown for the level.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
31-pips-crossing/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:pips-crossing`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Traffic without moving anything

No lane remembers where its cars are. Their places are worked out from the time, and `%` brings them back on the other side:

```js
const at = row.start + i * SPAN / row.count + time * row.speed * row.dir;
list.push(((at % SPAN) + SPAN) % SPAN - 130);
```

### 2. Levels as words

`'ggwwggrrgg'` is a whole level: every letter is one row (grass, road, water, lily pads, train). A new level is one line of text.

### 3. Forgiving controls

A key pressed during a hop is remembered and used when Pip lands. This **input buffer** of one hop makes fast fingers feel right.

### 4. Looking into the future

Because every lane is a formula, the test robot can ask where the cars *will* be. It searches the next seconds step by step and only takes hops that are safe.

### 5. Equal time steps

The rules always move in steps of 1/120 second, however fast the screen is. A slow computer simply does more steps per picture, so the game plays the same everywhere, and tests can repeat a game exactly.

---

## ✅ Testing

54 automated checks run in real Chrome and Firefox (`npm test -- 31-pips-crossing`): the rules above, all screens, keyboard and pointer input, pausing, saving and damaged saves. A **robot player** also plays all 10 levels several times to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- More animals, each with its own hop
- Rain that makes the logs faster
- A two-player race home

---

**Previous:** [30 · Kaleido Break](../30-kaleido-break/README.md) · **Next:** [32 · Gemfall Foundry](../32-gemfall-foundry/README.md) · [Back to the collection](../../README.md)
