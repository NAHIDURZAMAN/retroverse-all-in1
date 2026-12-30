# 79 · Sandglass Palace

> **Level:** ⭐⭐⭐⭐ · **Genre:** Cinematic platformer · **Style:** Night palace of indigo, turquoise and brass · **Status:** ✅ Complete

The palace sleeps and the sand is running. Walk, run and leap across its halls, catch ledges with your hands, climb down instead of falling, and get past loose stones, spikes, falling blades and brass gates before the last grain drops.

Inspired by the palace-run platformers of the early PC and mobile years. The name, hero, art, sounds and halls are original.

![Sandglass Palace gameplay](../../assets/screenshots/79-sandglass-palace.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in Chrome, Firefox and Edge on Windows and Linux, and on phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch |
|---|---|---|
| Walk (hold to run) | `←` `→` or `A` `D` | ◀ ▶ |
| Jump | `Space` or `Enter` | ⤴ |
| Climb up, or jump for a ledge | `↑` or `W` | ▲ |
| Climb down, let go | `↓` or `S` | ▼ |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A jump from a standstill clears one square. A **running** jump clears two, and if you are just short you catch the ledge.
- From a standstill you will not walk off a high edge or onto spikes: you stop and teeter.
- A fall of two squares costs one heart, three or more is too much. Water jars give a heart back.
- After a mistake you start the level again, but the sand keeps running. The golden scarab stays with you.
- Loose stones give way half a second after you step on them.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect | Sand |
|---|---|---|---|
| 1 | The Outer Wall | Walk, climb, and jump up to catch a ledge. Press up to pull yourself over. | 45 s |
| 2 | Broken Walkway | Run first, then jump: a running leap goes further. Mind the pits. | 45 s |
| 3 | Loose Stones | Cracked stones give way. Do not stop on them. | 45 s |
| 4 | The Stair Tower | Ledge after ledge, up to the roof. Press down at an edge to climb down. | 60 s |
| 5 | Spike Garden | Some spikes sleep in the floor and wake again. Watch their rhythm. | 60 s |
| 6 | Gate of Brass | A pressure plate opens the brass gate. Find it, high above. | 75 s |
| 7 | Falling Blades | The blades snap shut in turn. Wait, then go. | 60 s |
| 8 | The Sand Gate | This gate only stays open a few breaths. Press the plate, then run! | 60 s |
| 9 | The Deep Vault | Down into the dark. Climb down where you can: long falls hurt. | 75 s |
| 10 | The Sandglass Tower | Everything the palace has. The last grain is falling. | 90 s |

**Stars:** ★ escape before the sand runs out · ★ carry off the golden scarab · ★ never fall to a trap or a drop.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
79-sandglass-palace/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, moves, traps, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:sandglass-palace`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

1. **Committed moves.** The hero always travels from one square to another. Once a leap starts it finishes, which gives it weight and makes the rules exact.
2. **Levels as text.** Every hall is a few strings: `#` stone, `~` loose stone, `X` blade, `1` plate, `A` gate.
3. **Input buffering.** A press is remembered for a quarter of a second, so a jump asked for just before a step ends still happens.
4. **Searching for a way.** Because the rules are exact, a test program can try moves from every place and prove that each level can be finished.

## ✅ Testing

Automated checks (`npm test -- 79-sandglass-palace`) cover the screens, saving, every move and trap, and keyboard and touch input. An **explorer** plays all 10 levels with the real rules and finds a three-star way through each one, well inside the time limit.

## 💡 Ideas to extend it

- Palace guards to duel
- A checkpoint halfway through the longer halls
- A level editor
