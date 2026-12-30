# 145 · Cave Copter

> **Level:** ⭐⭐ · **Genre:** Hold-to-rise flying · **Style:** Lamplight and crystals under the mountain · **Status:** ✅ Complete

Fly a little helicopter through ten crystal caves. Hold to climb, let go to sink, and reach the landing pad.

![Cave Copter gameplay](../../assets/screenshots/145-cave-copter.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in modern browsers on desktops, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Climb | hold `Space`, `↑`, `W` or `Enter` | hold the cave or ▲ |
| Sink | let go | let go |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- The copter hovers until your first press.
- **Rock, stone jaws and bats** cost a heart; three bumps end the flight.
- **Warm draughts** push you up, **cold draughts** push you down.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What is new |
|---|---|---|
| 1 | Cave Mouth | Holding and letting go |
| 2 | Echo Hall | Climbs and dives |
| 3 | Dripstone | Spikes |
| 4 | Breathing Rock | Moving stone jaws |
| 5 | Bat Roost | Bats |
| 6 | Draughty Shafts | Draughts |
| 7 | Lamp Light | Darkness |
| 8 | The Squeeze | A narrow tunnel |
| 9 | Grinding Deep | Everything mixed |
| 10 | Heart of the Mountain | The long final cave |

**Stars:** ★ reach the pad · ★ gather 80% of the crystals · ★ arrive without a bump.

Progress is saved in `localStorage` under `retroverse:cave-copter`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

## 🧠 What this game teaches

- **One-button flight:** gravity and lift change the speed, not the position.
- **A guaranteed way through:** the game draws a safe line first and carves the cave around it.
- **A lamp effect:** a radial gradient hides what is far away.

## ✅ Testing

`npm test -- 145-cave-copter` checks the rules, screens, controls and saving, and a robot pilot wins all 10 caves with three stars.

---

[Back to the collection](../../README.md)
