# 55 · Duckling Parade

> **Level:** ⭐⭐ · **Genre:** Runner · **Style:** Crayon country lane · **Status:** ✅ Complete

Mama Duck walks to the pond and every lost duckling on the way joins the line. They walk exactly where she walked, so a turn that is safe for one duck is not always safe for thirty. Steer past hedges, rocks, storm drains and rolling hay bales.

![Duckling Parade gameplay](../../assets/screenshots/55-duckling-parade.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Steer | `←` `→` or `A` `D` | Drag a finger / move the mouse |
| Huddle (single file) | hold `Space` or `↑` | hold 🐥 Huddle |
| Wait | hold `↓` or `S` | hold ✋ Wait |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Spread out, the crowd is three wide. Huddled, it is thin but long, and it only lasts as long as their breath.
- A duckling that bumps into something floats home safely but misses the pond. Mama has three hearts.
- Do not wait while ducklings are standing where a bale rolls.

## 🗺️ Levels

| # | Name | New |
|---|---|---|
| 1 | Out of the Nest | Hedge gaps |
| 2 | Pebble Path | Rocks |
| 3 | Squeeze Through | Narrow gaps and huddling |
| 4 | Rainy Gutters | Storm drains |
| 5 | Haymaking | Rolling bales and waiting |
| 6 | Market Street | Mixed obstacles |
| 7 | The Long Field | A big family |
| 8 | Three Fences | Many narrow gaps |
| 9 | Harvest Day | Many bales |
| 10 | To the Pond | The longest walk |

**Stars:** bring about 45%, 65% or 85% of all the ducklings to the pond (the level intro shows the numbers).

## 📁 Files

```
55-duckling-parade/
├── index.html   bar, canvas, buttons and screens
├── style.css    colours and layout
├── game.js      levels, lane builder, rules, drawing, shell
└── README.md
```

Progress is saved in `localStorage` under `retroverse:duckling-parade`.

## 🧠 What this game teaches

1. **Following a path.** The mother's position is remembered every 4 pixels; each duckling reads it from a little further back.
2. **Levels as words.** `'d h b r'` is a lane; a seeded random number generator places everything the same way every time.
3. **A trade-off.** Single file fits narrow gaps but makes the line much longer.

## ✅ Testing

`npm test -- 55-duckling-parade` checks following, huddling, waiting, every obstacle, touch and mouse, saving and pausing, and a robot walks all ten levels with three stars.
