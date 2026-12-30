# 42 · Lantern Maze

> **Level:** ⭐⭐⭐ · **Genre:** Maze chase · **Style:** Hedge garden at night · **Status:** ✅ Complete

You are a little paper lantern. Gather every firefly in ten hedge gardens while up to four wisps hunt your light, each in its own way. Drink up lamp oil and the hunters become the hunted. Inspired by the classic maze-chase arcade games; the names, art, mazes and sounds are our own.

![Lantern Maze gameplay](../../assets/screenshots/42-lantern-maze.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Walk | Arrow keys or `W` `A` `S` `D` | Arrow pad, swipe, or tap where you want to turn |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- You keep walking until a hedge stops you. Press a direction early and you turn at the next opening.
- **Lamp oil** (the four bottles) makes the wisps flee. Touch one while it is blue to send it home for points.
- You have three flames. Being caught costs one; the fireflies you gathered stay gathered.
- The game pauses itself when you switch tabs.

## 👻 The four wisps

| Wisp | Crest | Habit |
|---|---|---|
| Cinder (orange) | one point | Comes straight for you |
| Sleet (blue) | two points | Aims four cells ahead of you, to cut you off |
| Fern (green) | a curl | Aims at the far side of you, seen from Cinder, to close the trap |
| Plum (violet) | a ball | Charges from far away, then loses its nerve and goes to its corner |

They take turns hunting and resting in their corners.

## 🗺️ Levels

| # | Name | New |
|---|---|---|
| 1 | Gate Garden | Cinder |
| 2 | Frosted Path | Sleet |
| 3 | Moon Gates | A tunnel from one side to the other |
| 4 | Fern Court | Fern |
| 5 | Twin Arches | Two tunnels |
| 6 | Plum Orchard | Plum |
| 7 | Narrow Hedges | Fewer gaps |
| 8 | Windy Terrace | Quicker wisps |
| 9 | Midnight Walk | Short lamp oil |
| 10 | Festival Night | Everything at once |

**Stars:** ★ gather every firefly · ★ keep all three flames · ★ finish within the time shown.

Progress is saved in `localStorage` under `retroverse:lantern-maze`.

## 🧠 What this game teaches

- **Mazes from a seed:** a random walk joins every crossing of one half, the other half is mirrored, and dead ends are opened. The same seed always grows the same garden.
- **One rule, four personalities:** every wisp picks the turn that is nearest to its target. Only `targetFor()` differs.
- **Breadth-first search:** `distances()` finds the shortest way home for a snuffed wisp.

## ✅ Testing

`node tools/test/run.js 42-lantern-maze` checks the screens, saving, mazes (mirrored, no dead ends, fully reachable), movement, each wisp's target and the rules. A robot player wins **every level with three stars** (it needs many tries on level 9).
