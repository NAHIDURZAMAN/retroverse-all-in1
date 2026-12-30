# 144 · River Regatta

> **Level:** ⭐⭐ · **Genre:** Boat racing · **Style:** A summer afternoon on the water · **Status:** ✅ Complete

Race three rival crews down ten rivers: ride the fast water, dodge rocks and drifting logs, and steer clear of the whirlpools.

![River Regatta gameplay](../../assets/screenshots/144-river-regatta.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in modern browsers on desktops, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Steer | `←` `→` or `A` `D` | ◀ ▶, or drag a finger or the mouse |
| Row hard (uses stamina) | `↑`, `W` or `Space` | 💨 |
| Slow down | `↓` or `S` | ⏬ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The **pale ribbon** is the fastest water.
- **Rocks and logs** dent the hull; three dents sink the boat.
- **Whirlpools** drag you in, **side streams** push you sideways and the **banks** slow you down.
- Stamina comes back while you are not rowing hard.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What is new |
|---|---|---|
| 1 | Lazy Meadow | The fast ribbon |
| 2 | Willow Bends | Bends and rocks |
| 3 | Stony Shallows | Many rocks |
| 4 | Creek Mouths | Side streams |
| 5 | Lumber Run | Drifting logs |
| 6 | Whirlpool Reach | Whirlpools |
| 7 | The Narrows | A tight river |
| 8 | Three Waters | Everything mixed |
| 9 | Spring Flood | Speed |
| 10 | Grand Regatta | The strongest crews |

**Stars:** ★ finish in the first three · ★ win the race · ★ finish without a dent.

Progress is saved in `localStorage` under `retroverse:river-regatta`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

## 🧠 What this game teaches

- **A current field:** the water speed depends on where you are.
- **Seeded generation:** each river is built from a number, so it is the same every time.
- **Simple rivals:** each crew follows the ribbon at its own pace.

## ✅ Testing

`npm test -- 144-river-regatta` checks the rules, screens, controls and saving, and a robot rower wins all 10 races with three stars.

---

[Back to the collection](../../README.md)
