# 131 · Penguin Push

> **Level:** ⭐⭐ · **Genre:** Ice-pushing maze · **Style:** Northern lights on a snowy floe · **Status:** ✅ Complete

Shove blocks of ice across the floe. A sliding block flattens every snow crab in its way, and a crab walled in on all sides gives up.

![Penguin Push gameplay](../../assets/screenshots/131-penguin-push.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in modern browsers on desktops, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Walk and turn | Arrow keys or `W` `A` `S` `D` | ◀ ▲ ▼ ▶, or hold a finger towards where you want to go |
| Shove the block you face | `Space` or `Enter` | ❄, or tap the block next to you |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A block slides until the next thing is ice, rock or the edge. If something is **already** behind it, it shatters instead.
- Two crabs with one block are worth more than two single hits.
- A crab with no way out gives up after a moment.
- **Pink** crabs are quick. **Golden** chippers break ice.
- When ice runs short, new blocks freeze out of the snow, so a level can always be finished.
- You have 3 lives. The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | # | Name |
|---|---|---|---|
| 1 | First Shove | 6 | Narrow Channels |
| 2 | Slippery Rows | 7 | Ice Garden |
| 3 | Rocky Shore | 8 | Open Water |
| 4 | Quick Claws | 9 | Claw Council |
| 5 | The Chipper | 10 | The Long Winter |

**Stars:** ★ get rid of every crab · ★ never lose a life · ★ finish within the time shown for the level.

Progress is saved in `localStorage` under `retroverse:penguin-push`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

## 🧠 What this game teaches

- **Grid movement:** things live on tiles but are drawn smoothly between them.
- **Sliding objects:** a block moves in small steps and stops exactly on a tile.
- **Breadth-first search:** crabs find the shortest way to the penguin.

## ✅ Testing

`npm test -- 131-penguin-push` checks the rules, screens, controls and saving, and a robot player wins all 10 levels with three stars.

---

[Back to the collection](../../README.md)
