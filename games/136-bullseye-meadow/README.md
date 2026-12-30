# 136 · Bullseye Meadow

> **Level:** ⭐⭐ · **Genre:** Target sport (archery) · **Style:** A painted summer meadow · **Status:** ✅ Complete

Draw your bow, read the wind and send your arrows into the gold. Arrows fall on the way and the breeze pushes them sideways, so the best shots are rarely aimed at the middle. Inspired by classic archery games; all art, sounds and levels are original.

![Bullseye Meadow gameplay](../../assets/screenshots/136-bullseye-meadow.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in modern browsers on desktops, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Move the sight | Arrow keys or `W` `A` `S` `D` | Point | Hold and drag anywhere, or ◀ ▲ ▼ ▶ |
| Draw and shoot | Hold `Space` or `Enter`, then let go | Hold the button, then let go | Lift your finger, or hold and release 🏹 |
| Pause / resume | `P` or `Esc` | ❚❚ | ❚❚ |
| Restart | `R` | Pause → Restart | Pause → Restart |
| Sound on / off | `M` | 🔊 | 🔊 |

- The ring round the sight fills as you draw. A weak draw drops further and drifts more; a very short tap shoots nothing.
- Hold for more than three seconds and your arm starts to shake (the ring turns red).
- The board at the top shows the distance and the wind. The arrows point the way the wind blows.
- Rings score from 10 in the middle down to 1.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What is new |
|---|---|---|
| 1 | First Arrows | No wind, with a guide to where the arrow will land |
| 2 | A Gentle Breeze | A light wind, guide still on |
| 3 | Trust Your Eye | The guide is gone |
| 4 | Long Meadow | 50 m |
| 5 | The Cart Target | The target rolls |
| 6 | Gusty Ridge | The wind changes while you aim |
| 7 | Orchard Swing | A swinging target |
| 8 | Stormy Afternoon | A strong wind |
| 9 | The Far Oak | 70 m and a small face |
| 10 | Meadow Champion | Distance, gusts and movement together |

**Stars:** ★ ★★ ★★★ for reaching each level's three score goals. **Free range** gives you 12 arrows with new distances and winds, and keeps your best score.

Progress is saved in `localStorage` under `retroverse:bullseye-meadow`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

## 🧠 What this game teaches

- **Simple ballistics:** drop grows with distance and shrinks with draw strength; wind adds a sideways push.
- **Hold-and-release input:** one action that works the same with a key, a mouse button and a finger.
- **Relative dragging:** on touch screens the sight follows your finger's movement, so your hand never hides it.

## ✅ Testing

`npm test -- 136-bullseye-meadow` checks the scoring, controls, screens and saving, and robot archers prove that every level can be won.

---

[Back to the collection](../../README.md)
