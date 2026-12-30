# 82 · Relic Warden

> **Level:** ⭐⭐⭐⭐ · **Genre:** Action adventure · **Style:** Sandstone, jade and torchlight · **Status:** ✅ Complete

The old temples have woken. Walk them room by room with your sword, open the chests, beat the guardians and carry the relics home. Defeated guardians crumble to dust.

![Relic Warden gameplay](../../assets/screenshots/82-relic-warden.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Walk | Arrow keys or `W` `A` `S` `D` | ◀ ▲ ▼ ▶, or tap the floor |
| Swing the sword | `Space` (hold to keep swinging) | ⚔, or tap a guardian |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Walk out of a doorway to enter the next room. The little map (top left) shows the temple.
- A gold door needs a key: find one, then walk into the door.
- The sword also knocks glowing orbs away.
- Spikes rise and fall; a warm glow warns you just before they rise.
- A guardian of a temple (boss) seals its room until it falls.
- Fallen guardians sometimes leave a heart behind.
- The game pauses itself when you switch tabs.

## 🗺️ Temples

| # | Name | What is new |
|---|---|---|
| 1 | The Sunken Door | Sword, chest and relic |
| 2 | The Key of Reeds | Locked door and wisps |
| 3 | The Clay Colossus | **Boss:** charges, and is dazed when it hits a wall |
| 4 | Spitting Stones | Stone idols that shoot orbs |
| 5 | The Moon Moth | **Boss:** rings of light |
| 6 | The Thorn Walk | Spike rooms, golems |
| 7 | The Gatewarden | **Boss:** teleports after three hits |
| 8 | Twin Keys | Two locks, a longer map |
| 9 | The Deep Vault | A large temple with every guardian |
| 10 | The Ash King | **Final boss:** charges, ember rings and summoned wisps |

**Stars:** ★ carry the relic out · ★ open every chest · ★ lose no more than two hearts.

Clearing a temple unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
82-relic-warden/
├── index.html   the bar above the game, the canvas, touch buttons, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      temples, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:relic-warden`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A sword is a distance and an angle
`inBlade()` asks whether a point is close enough and within the arc the hero faces. Each swing has a number, so one swing hits each guardian only once.

### 2. A temple from small pieces
A plan such as `['KSA.', '..BC']` places rooms; neighbours get doors by themselves. Each room is a named shape plus a few letters for guardians and items.

### 3. Telegraphed attacks
The colossus lowers its head before it charges. A visible warning makes a hard attack fair.

---

## ✅ Testing

Automated checks cover walking, doors, keys, chests, the sword, orbs, spikes, bosses, screens, pausing and saving (`npm test -- 82-relic-warden`). A **robot warden** plays all ten temples through the real rules and must win each one.

## 💡 Ideas to extend it

- A shield that blocks orbs
- A second weapon found in a chest
- Push-block puzzles

---

[Back to the collection](../../README.md)
