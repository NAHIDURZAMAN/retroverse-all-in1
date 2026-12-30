# 45 · Clubhouse Pool

> **Level:** ⭐⭐⭐ · **Genre:** Billiards · **Style:** Wood, brass and teal felt · **Status:** ✅ Complete

Practise your pots, then work your way through the regulars of the club. Ten levels, a computer opponent and a 2-player mode on one screen.

![Clubhouse Pool gameplay](../../assets/screenshots/45-clubhouse-pool.png)

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. On tall screens the table turns upright.

## 🎮 How to play

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Aim | `←` `→` (tap for fine aim) | Move | Drag on the table, or ↺ ↻ |
| Power | `↑` `↓` | Press and pull back, or the wheel | Pull back from the white ball, or − + |
| Shoot | `Space` | Let go after pulling back | Let go after pulling, or **Shoot** |
| Spin: stop / follow / draw | `Q` | Right-click or the badge | The badge |
| Place the white (after a foul) | Arrows, `Space` | Click | Tap |
| Pause · restart · back · sound | `P` · `R` · `Esc` · `M` | ❚❚ · 🔊 | ❚❚ · 🔊 |

### Match rules (simplified 8-ball)

- The first ball potted after the break gives you solids or stripes; then pot your group, and the black 8 last.
- Pot your own ball and you shoot again.
- **Foul:** potting the white, hitting nothing, or hitting the wrong ball first. Your opponent places the white anywhere.
- The black potted too early, or with a foul, loses. On the break it is put back.
- No need to call the pocket.

**Levels:** 1–4 are practice tables with a shot limit; 5–10 are matches against steadier and steadier rivals (7 balls at first, then 15).

**Stars:** practice: ★ clear the table ★ within par ★ never pot the white. Matches: ★ win ★ at most one foul ★ win while the rival still has balls to spare.

Progress is saved in `localStorage` under `retroverse:clubhouse-pool`.

## 🧠 What this game teaches

- **Elastic collisions:** balls of equal weight swap speed along the line between their centres.
- **Small time steps:** each frame is split so a fast ball cannot jump through another.
- **An AI that imagines:** it aims at a "ghost ball", runs the same physics on a copy of the table, keeps the best shot, then shakes its hand according to its skill.

## ✅ Testing

`node tools/test/run.js 45-clubhouse-pool` checks physics, rules and controls, and a robot player wins all 10 levels with three stars.

[Back to the collection](../../README.md)
