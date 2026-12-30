# 150 · Star Prospector

> **Level:** ⭐⭐⭐ · **Genre:** Space mining · **Style:** Brass ship, deep space · **Status:** ✅ Complete

Fly a little mining ship through ten asteroid sectors. Drill the rocks, haul the ore to the jump gate until it lights up, and fly through. Watch out for exploding rocks, old mines, black holes and pirate drones, spend your crystals on upgrades, and open the Final Gate home.

![Star Prospector gameplay](../../assets/screenshots/150-star-prospector.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. It uses only standard canvas and Web Audio features, and works on desktop and phone-sized screens.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Fly | Arrows or `W` `A` `S` `D` | Hold the mouse or a finger where you want to go |
| Drill | `Space` (hold) | Hold the pointer near a rock, or the ⛏ Drill button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A broken rock drops **ore** (gold) and sometimes **crystals** (teal). Fly close and the magnet pulls them in.
- The hold is small. Park inside the gate ring to unload; that also slowly repairs the hull.
- The drill heats up. Let it cool before it cuts out.
- Grey rocks are stone, brown ones hold more ore, teal ones hold crystals, and red ones **explode**.
- A soft bump is free; a fast one dents the hull.
- Crystals are yours when you win a sector. Spend them in the **Hangar** on the drill, thrusters, cargo hold, hull plating and magnet. No sector needs an upgrade.

## 🗺️ Levels

| # | Name | New in this sector |
|---|---|---|
| 1 | First Claim | Drill, collect, deliver |
| 2 | Iron Drift | Iron rocks and a full hold |
| 3 | Powder Keg | Exploding rocks |
| 4 | Old Minefield | Mines |
| 5 | Crystal Garden | Lots of crystals |
| 6 | The Sinkhole | A black hole |
| 7 | Claim Jumpers | Pirate drones |
| 8 | Twin Maws | Two black holes |
| 9 | Red Reach | Everything volatile |
| 10 | The Final Gate | The biggest field and the hungriest gate |

**Stars:** ★ fly through the gate · ★ arrive with at least half your hull · ★ finish within the time shown for the level.

Stars, best scores, crystals and upgrades are saved on your device.

## 📁 Files

```
150-star-prospector/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's colours, hangar and drill button, then the layout
├── game.js      levels, gear, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:star-prospector`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, crystals, gear, soundOn }`.

---

## 🧠 What this game teaches

### 1. A camera

The sector is bigger than the screen. Everything lives in **world** coordinates, and `S.cam` says which part to show: `ctx.translate(-S.cam.x, -S.cam.y)` moves the whole picture at once.

### 2. Thrust and drag

The stick only changes the ship's speed, and drag slowly takes it away again. That is all it takes to make flying feel weighty.

### 3. Seeded sectors

Every sector is scattered by a random generator started from its own `seed`, so it looks random but is the same on every visit.

---

## ✅ Testing

`npm test -- 150-star-prospector` checks the rules, screens, input, saving and the hangar in a real browser. A **robot pilot** with no upgrades also flies all 10 sectors, to prove that each one can be won with three stars.

## 💡 Ideas to extend it

- A tractor beam that tows a whole rock to the gate
- A sector without a minimap
- Rival prospectors who race you for ore

---

**Previous:** [149 · Green Acre](../149-green-acre/README.md) · [Back to the collection](../../README.md)
