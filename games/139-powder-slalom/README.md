# 139 · Powder Slalom

> **Level:** ⭐⭐ · **Genre:** Downhill skiing · **Style:** A bright morning on the mountain · **Status:** ✅ Complete

Race down ten mountain runs: thread the slalom flags, leap fallen logs, fly off snow ramps and keep clear of the pines.

![Powder Slalom gameplay](../../assets/screenshots/139-powder-slalom.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in modern browsers on desktops, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Steer | `←` `→` or `A` `D` | ◀ ▶, hold a finger where you want to go, or move the mouse |
| Tuck (faster) | `↓` or `S` | ⏬ |
| Brake | `↑` or `W` | ✋ |
| Jump | `Space` or `Enter` | ⤴, or click |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Skiing straight down is fast, turning across the slope is slow.
- A missed gate adds 2 seconds.
- **Rocks, logs and snowboarders** can be jumped. **Pines** cannot.
- **Blue ice** keeps you sliding.
- Snowflakes and big jumps add to your score. Three falls end the run.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What is new |
|---|---|---|
| 1 | First Tracks | Gates |
| 2 | Pine Alley | A thick forest |
| 3 | Grey Shoulders | Rocks |
| 4 | Timber! | Logs to jump |
| 5 | Big Air | Ramps |
| 6 | Blue Ice | Ice |
| 7 | Busy Saturday | Crossing snowboarders |
| 8 | Needle Gates | Narrow gates |
| 9 | Black Run | Speed |
| 10 | King of Powder | Everything together |

**Stars:** ★ reach the finish · ★ pass through every gate · ★ finish within the time shown for the run.

Progress is saved in `localStorage` under `retroverse:powder-slalom`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

## 🧠 What this game teaches

- **Seeded generation:** each mountain is built from a number, so it is the same every time.
- **A guaranteed way through:** the game first draws a smooth line through the gates, then plants pines and rocks away from it.
- **A scrolling camera:** the skier stays still on screen while the mountain moves.

## ✅ Testing

`npm test -- 139-powder-slalom` checks the rules, screens, controls and saving, and a robot skier wins all 10 runs with three stars.

---

[Back to the collection](../../README.md)
