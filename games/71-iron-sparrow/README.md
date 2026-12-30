# 71 · Iron Sparrow

> **Level:** ⭐⭐⭐⭐ · **Genre:** Side-scrolling run-and-gun · **Style:** Cartoon scrapyard robots · **Status:** ✅ Complete

The scrapyard robots have run wild. Run, jump, duck and blast your way through ten levels, collect better guns and beat two bosses: the **Crane Claw** and the **Furnace King**.

![Iron Sparrow gameplay](../../assets/screenshots/71-iron-sparrow.png)

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Run | `←` / `→` or `A` / `D` | ◀ ▶ |
| Aim up (diagonally while running) | `↑` or `W` | ▲ |
| Duck (aim down in the air) | `↓` or `S` | ▼ |
| Jump | `Space`, `K` or `Z` | ⤒ |
| Fire | `J`, `X` or `Enter` (hold) | ● |
| Aim and fire anywhere | | Hold the mouse or a finger on the picture |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- You have 8 hearts. A robot, a bolt or a fall into a pit costs one.
- Guns: **S** spread shot, **R** rapid fire, **P** power beam that goes through robots. **♥** gives 2 hearts back.
- Robots: walkers, spiked rollers, spring hoppers, bomb drones and aiming turrets.

## 🗺️ Levels

Scrap Gate · Broken Bridge · Roller Yard · Drone Docks · **Crane Claw** (boss) · Spring Works · Turret Alley · Furnace Road · Night Shift · **Furnace King** (boss)

**Stars:** ★ reach the exit or beat the boss · ★ finish with at least half your hearts · ★ wreck 3 of every 4 robots.

Progress is saved in `localStorage` under `retroverse:iron-sparrow`.

## 🧠 What this game teaches

- **Levels from pieces:** each level is a short list such as `'g:w'` (a pit and a walker).
- **One-way ledges:** you land on them only while falling, so you can jump up through them.
- **A boss as a pattern:** a timer steps through volley, shockwave and helper attacks, and speeds up at half health.

## ✅ Testing

`npm test -- 71-iron-sparrow` checks the rules, screens, controls and saving. A robot player also wins all 10 levels. It aims with the pointer, so keyboard-only difficulty is not covered by it.
