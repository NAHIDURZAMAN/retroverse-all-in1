# 51 · Bouncy Burrow

> **Level:** ⭐⭐⭐ · **Genre:** Bouncing-ball platformer · **Style:** Underground, moss and lamplight · **Status:** ✅ Complete

Nib the dormouse curls into a ball to get home. Bounce through ten tunnels, gather every golden ring and slip through the round door.

![Bouncy Burrow gameplay](../../assets/screenshots/51-bouncy-burrow.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Roll | `←` `→` or `A` `D` | ◀ ▶ |
| Bounce (hold) | `↑`, `W` or `Space` | ▲ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The door opens only when you have every ring.
- Thorns, beetles and pits cost one of 5 lives; you restart at the last lantern, and rings you found stay found.
- Mushrooms throw you high, cracked clay crumbles (and grows back), and in water you float.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Wake Up, Nib | Roll with the arrows, bounce with up. Collect every ring, then find the door. |
| 2 | Thorn Patch | Thorns pop a sleepy dormouse. Bounce over them! |
| 3 | The Steps | Climb two rows at a time. Lanterns remember where you were. |
| 4 | Mushroom Ring | Land on a mushroom to fly high. |
| 5 | Beetle Row | Beetles march to and fro. Hop right over them. |
| 6 | Root Cellar | Roots with thorns hang low. Small bounces! |
| 7 | Old Clay | Cracked clay crumbles soon after you touch it. Keep moving! |
| 8 | Underground Lake | A curled dormouse floats. Bob up and bounce out. |
| 9 | Deep Shaft | Mushrooms, ledges and thorns. Look before you leap. |
| 10 | Home at Last | The long tunnel home. Everything you have learned! |

**Stars:** ★ collect every ring and reach the door · ★ never lose a life · ★ finish within the time shown for the level.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
51-bouncy-burrow/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:bouncy-burrow`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

1. **Tile maps:** each level is 12 lines of characters.
2. **Moving one axis at a time:** first sideways, then up or down, so walls and floors never get confused.
3. **A following camera** with slower background layers.
4. **Buoyancy, springs and crumbling blocks** as small changes to the same physics.

## ✅ Testing

Automated checks in real Chrome (`npm test -- 51-bouncy-burrow`): the ball's movement, thorns, lanterns, mushrooms, clay and water, and a recorded run finishes each of the 10 levels with three stars.
