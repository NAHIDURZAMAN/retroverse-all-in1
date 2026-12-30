# 64 · Ridge Rover

> **Level:** ⭐⭐⭐ · **Genre:** Hill-climb driving · **Style:** Painted survey map · **Status:** ✅ Complete

Drive a little survey rover along ten mountain ridges to the summit beacon. Watch the fuel, keep the wheels under you, pick up crystals and spend them in the garage. Inspired by the hill-climbing games of early touch phones; the name, art and levels are our own.

![Ridge Rover gameplay](../../assets/screenshots/64-ridge-rover.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Gas (nose up in the air) | `→` `↑` `D` `W` `Space` | Hold the right half, or **Gas** |
| Brake and reverse (nose down in the air) | `←` `↓` `A` `S` | Hold the left half, or **Brake** |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A **fuel can** fills the tank. An empty tank ends the drive once the rover stops.
- If the driver's head hits the ground, the rover has **rolled over**.
- **Mud** (brown) drags at the wheels and **ice** (white) gives little grip.
- Crystals are kept even when a drive fails. The **garage** (on each level's intro screen) sells engine, fuel tank, tyres and springs, three steps each.

## 🗺️ Levels

| # | Name | What's new |
|---|---|---|
| 1 | Foothill Track | Gas, brake and the beacon |
| 2 | Rolling Saddle | Crests and short jumps |
| 3 | Long Climb | Steep, fuel-hungry hauls |
| 4 | Bog Hollow | Mud |
| 5 | Washboard | Rows of small bumps |
| 6 | Glacier Run | Ice |
| 7 | Sawtooth Ridge | Sharp peaks |
| 8 | Thin Air | Weak gravity, long jumps |
| 9 | Last Drop | Fuel cans far apart |
| 10 | Summit Beacon | Everything at once |

**Stars:** ★ reach the beacon · ★ collect 80% of the crystals · ★ arrive within the level's par time. No upgrades are needed for any of them.

Progress is saved in `localStorage` under `retroverse:ridge-rover`:
`{ version: 1, unlocked, levels, extraBest, soundOn, wallet, upgrades }`.

## 🧠 What this game teaches

1. **A rigid body:** position, angle and their speeds; a force away from the centre also turns the body.
2. **Suspension:** each wheel is a spring with a damper.
3. **Smooth terrain:** a cubic curve through a few points, which also gives the slope.
4. **A small economy:** wallet, prices and permanent upgrades, checked when loaded.

## ✅ Testing

`npm test -- 64-ridge-rover`: screens, saving, driving, fuel, crashes, the garage, and a robot driver that reaches three stars on all ten levels with a stock rover (tested in Chrome).

---

[Back to the collection](../../README.md)
