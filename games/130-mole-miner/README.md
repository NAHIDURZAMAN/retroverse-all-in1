# 130 · Mole Miner

> **Level:** ⭐⭐ · **Genre:** Digging maze · **Style:** Warm earth and lamp light · **Status:** ✅ Complete

Dig your own tunnels and collect every crystal. Beetles follow you through whatever you have dug, so think about where your tunnels lead: drop a boulder on them, or kick soil back and bury them.

![Mole Miner gameplay](../../assets/screenshots/130-mole-miner.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in modern browsers on desktops, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Dig and move | Arrow keys or `W` `A` `S` `D` | ◀ ▲ ▼ ▶, or hold a finger towards where you want to go |
| Kick soil back | `Space` or `Enter` | ⛏, or tap the mole |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- **Boulders** wobble, then fall, when nothing is under them. They crush beetles, and you. A resting boulder can be shoved sideways into a tunnel.
- **Soil:** the dashed square shows where your kick will land. A buried beetle crawls out again after a while; a crushed one stays gone. Every four tiles you dig give one more kick (at most 3).
- **Granite** cannot be dug.
- **Grubs** dig their own tunnels.
- You have 3 lives. Crystals you collected and tunnels you dug stay.
- A boulder that would wall off a crystal for ever breaks to pieces.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | # | Name |
|---|---|---|---|
| 1 | First Shaft | 6 | Crystal Vault |
| 2 | Loose Rocks | 7 | Rockfall Row |
| 3 | Back Fill | 8 | Twin Grubs |
| 4 | Granite Ribs | 9 | Deep Hive |
| 5 | The Grub | 10 | The Old Motherlode |

**Stars:** ★ collect every crystal · ★ never lose a life · ★ finish within the time shown for the level.

Progress is saved in `localStorage` under `retroverse:mole-miner`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

## 🧠 What this game teaches

- **Tile maps:** each level is 14 short strings, and digging just changes one character.
- **Breadth-first search:** beetles find the shortest tunnel to the mole.
- **State machines:** a boulder is resting, wobbling or falling.

## ✅ Testing

`npm test -- 130-mole-miner` checks the rules, screens, controls and saving, and a robot player wins all 10 levels with three stars.

---

[Back to the collection](../../README.md)
