# 81 · Museum Shadows

> **Level:** ⭐⭐⭐⭐ · **Genre:** Top-down stealth · **Style:** Ink-blue halls and lantern light · **Status:** ✅ Complete

A forger has swapped the museum’s treasures. Slip past the night guards, find the real ones and carry them out without anyone knowing you were there.

![Museum Shadows gameplay](../../assets/screenshots/81-museum-shadows.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Walk | Arrow keys or `W` `A` `S` `D` | ◀ ▲ ▼ ▶, or tap the floor |
| Toss a coin (the way you face) | `Space` | ◉ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Guards and cameras see only inside their cones, and not through walls. You can be seen over display cases.
- A bar at the top fills while you are seen. When it is full, the mission is over.
- On dark **shadow** floor you are noticed only from very close.
- Guards near a thrown coin go to look, then return to their post.
- The gold key opens the gold door. Red beams blink; a switch can turn them off.
- Take every treasure, then leave by the green door.
- The game pauses itself when you switch tabs.

## 🗺️ Missions

| # | Name | What to expect |
|---|---|---|
| 1 | The Night Shift | A forger swapped the treasures. Take the real one back and leave by the green door. Stay out of the light cones. |
| 2 | Deep Shadows | The dark blue floor is shadow. A guard only notices you there from very close. |
| 3 | A Jingle in the Dark | Press Space to toss a coin. Guards who hear it go and look. |
| 4 | The Locked Wing | The gold door needs the gold key. Find it first. |
| 5 | The Glass Eyes | Cameras sweep back and forth. Cross behind them. |
| 6 | Red Threads | Laser beams blink. Cross while they are dark, or find the switch. |
| 7 | Two Keepers | Two treasures, two pairs of eyes in every hall. |
| 8 | The Long Gallery | A camera, a key and a long walk past the portraits. |
| 9 | Vault of Stars | Beams, cameras and a locked vault. Patience wins. |
| 10 | The Crown of Dawn | The last and greatest treasure. Bring home all three before sunrise. |

**Stars:** ★ bring the treasures out · ★ collect every sketch · ★ never be noticed (the alarm bar stays under a third).

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
81-museum-shadows/
├── index.html   the bar above the game, the canvas, touch buttons, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:museum-shadows`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A vision cone is three questions
Is it close enough? Is the angle small enough? Is there a wall in between? The same ray test draws the cone.

### 2. Small state machines
A guard is *patrolling*, *going* to a noise, *listening* or coming *back*.

### 3. Breadth-first search
`findPath()` spreads over the floor until it reaches the goal. It steers guards and tap-to-walk.

### 4. Alarm that fills and fades
A number between 0 and 1 gives you a moment to step back, which is fairer than instant capture.

---

## ✅ Testing

Automated checks cover walking, sight, shadows, keys, lasers, coins, screens, pointer and keyboard input, pausing and saving (`npm test -- 81-museum-shadows`). A **recorded route** through each of the 10 missions is replayed and must end with every sketch and without being noticed, so every mission is known to be winnable with three stars.

## 💡 Ideas to extend it

- Footstep noise when running
- Guards that search after half an alarm
- A map editor

---

[Back to the collection](../../README.md)
