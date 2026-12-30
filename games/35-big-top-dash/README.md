# 35 · Big Top Dash

> **Level:** ⭐⭐ · **Genre:** Acrobat runner · **Style:** Striped circus tent · **Status:** ✅ Complete

The show has started! Marigold the acrobat dashes through ten acts: over crates and drum towers, under swinging sandbags, through paper hoops and high off trampolines.

![Big Top Dash gameplay](../../assets/screenshots/35-big-top-dash.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works on computers, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Jump (hold to go higher) | `Space`, `↑` or `W` | ▲, tap or click |
| Somersault | press again in the air | tap ▲ again |
| Duck / drop faster | `↓` or `S` | ▼, or swipe down |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Marigold runs by herself. You have 3 hearts per act.
- Jumping through a paper hoop without touching it earns a bonus.
- Falling through a gap costs a heart; the net puts you back behind it.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Opening Parade | Jump over the crates. Hold the button to jump higher. |
| 2 | Under the Ropes | You cannot jump a hanging sandbag: duck under it. |
| 3 | Ring of Paper | Jump through the middle of each paper hoop for a bonus. |
| 4 | Loose Boards | Gaps in the floor. The net catches you, but it costs a heart. |
| 5 | Juggler’s Spill | The balls roll towards you. Jump a little earlier. |
| 6 | Drum Towers | Tall towers need a full jump. Press again in the air to somersault. |
| 7 | Springtime | Trampolines throw you high up to the tickets. |
| 8 | The Long Leap | Wide gaps: jump, then somersault at the top. |
| 9 | Matinee Mayhem | Everything at once, and faster. |
| 10 | Grand Finale | The longest act of the season. Take a bow at the end! |

**Stars:** ★ reach the end · ★ collect 70% of the tickets · ★ no bumps or falls.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
35-big-top-dash/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:big-top-dash`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. A level is a sentence
Each act is a string such as `..c..s..h..`. Every letter is one beat of 1.1 seconds, so there is always time to react, at any speed.

### 2. Jump curves
`arc(t)` gives the height of a jump after `t` seconds. The tickets are placed along that curve, so a well-timed jump collects them all.

### 3. Aiming a moving obstacle
A rolling ball starts further away by exactly the distance it will roll, so it arrives in the middle of its own beat.

---

## ✅ Testing

Automated checks run in a real browser (`npm test -- 35-big-top-dash`). A **robot player** runs all 10 acts on time, a little early and a little late.

## 💡 Ideas to extend it

- A tightrope act with balance
- Trapeze swings
- An endless encore mode

---

[Back to the collection](../../README.md)
