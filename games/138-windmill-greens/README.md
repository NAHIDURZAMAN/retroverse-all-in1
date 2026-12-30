# 138 · Windmill Greens

> **Level:** ⭐⭐ · **Genre:** Mini golf · **Style:** A cottage garden · **Status:** ✅ Complete

Ten crooked holes through a cottage garden: turning windmill sails, springy toadstools, duck ponds, rolling logs and mole tunnels.

![Windmill Greens gameplay](../../assets/screenshots/138-windmill-greens.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in modern browsers on desktops, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Aim | `←` `→` or `A` `D` | ↺ ↻, or drag back from anywhere |
| Power | `↑` `↓` or `W` `S` | − +, or drag farther |
| Putt | `Space` or `Enter` | ⛳, or let go of the drag |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Drag like a slingshot: the ball goes the opposite way.
- **Water** sends the ball back to where you hit it from and costs one extra stroke. **Sand** stops it quickly. **Arrows** on the grass show which way the ground leans.
- A very fast ball jumps over the cup.
- You may use at most par + 4 strokes on a hole.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What is new |
|---|---|---|
| 1 | The Front Lawn | Aiming and power |
| 2 | Round the Corner | Banking off walls |
| 3 | Toadstool Patch | Springy bumpers |
| 4 | The Little Windmill | Turning sails |
| 5 | Duck Pond | Water |
| 6 | Sandy Bunkers | Sand |
| 7 | Rolling Hillside | Slopes |
| 8 | Rolling Logs | Moving obstacles |
| 9 | Mole Tunnels | Tunnels |
| 10 | The Great Windmill | Everything together |

**Stars:** ★ sink the ball within par + 4 · ★ finish in par or better · ★ pick up the golden clover.

Progress is saved in `localStorage` under `retroverse:windmill-greens`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

## 🧠 What this game teaches

- **Circle against line segment:** every wall, sail and log is a line, and the ball bounces off its nearest point.
- **Moving surfaces:** a turning sail adds its own speed to the bounce.
- **Sub-steps:** the ball moves in tiny steps so it can never jump through a wall.

## ✅ Testing

`npm test -- 138-windmill-greens` checks the rules, screens, controls and saving, and a robot plays a known line that wins every hole with three stars.

---

[Back to the collection](../../README.md)
