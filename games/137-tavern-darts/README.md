# 137 · Tavern Darts

> **Level:** ⭐⭐⭐ · **Genre:** Target sport (darts) · **Style:** Plank walls, brass and chalk · **Status:** ✅ Complete

Pull up a stool. Beat ten tavern regulars at five kinds of darts, or set up a free match against the computer or a friend. All art, sounds and characters are original; the games themselves are traditional pub darts.

![Tavern Darts gameplay](../../assets/screenshots/137-tavern-darts.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in modern browsers on desktops, phones and tablets.

## 🎮 How to play

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Move the sight | Arrow keys or `W` `A` `S` `D` | Point | Hold and drag, or ◀ ▲ ▼ ▶ |
| Throw | Hold `Space` or `Enter`, then let go | Hold the button, then let go | Lift your finger, or hold and release 🎯 |
| Skip the pause between turns | `Space` | Click | Tap |
| Pause / resume | `P` or `Esc` | ❚❚ | ❚❚ |
| Restart | `R` | Pause → Restart | Pause → Restart |
| Sound on / off | `M` | 🔊 | 🔊 |

While you hold, the ring round the sight shrinks and grows. The dart lands somewhere inside the ring, so let go when it is small (it turns green). Your hand also sways a little.

## 🍺 The games

- **301 / 501 / 701:** count down to exactly zero. Going below is *bust* and the turn does not count. With **double out**, the last dart must be a double or the middle of the bull.
- **Cricket:** hit 20, 19, 18, 17, 16, 15 and the bull three times each (a double counts two, a treble three). Extra hits score points while your rival has not closed that number. Close everything and be level or ahead.
- **Round the Clock:** hit 1 to 20 in order, then the bull.
- **Count-Up:** the highest total after a set number of turns wins.

If the turns run out, whoever is furthest ahead wins.

## 🗺️ Levels

| # | Name | Game | # | Name | Game |
|---|---|---|---|---|---|
| 1 | First Round | Count-Up | 6 | Finish on a Double | 301 double out |
| 2 | Round the Board | Clock 1–10 | 7 | Cricket Evening | Cricket |
| 3 | Three-Oh-One | 301 | 8 | The Long Game | 501 |
| 4 | Full House Night | Count-Up | 9 | Cricket Cup | Cricket |
| 5 | All the Numbers | Clock 1–20 | 10 | Champion of the Tavern | 501 double out |

**Stars:** ★ beat your rival · ★★ and ★★★ win with fewer darts (or, in Count-Up, more points).

Progress is saved in `localStorage` under `retroverse:tavern-darts`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

## 🧠 What this game teaches

- **Polar coordinates:** an angle and a distance turn a point on the board into a number and a ring.
- **Rules apart from drawing:** `addDart()` scores all five games and can be tested without a screen.
- **Computer players:** choose a sensible target, then add bell-shaped scatter; less scatter means a stronger rival.

## ✅ Testing

`npm test -- 137-tavern-darts` checks the board, every game's rules, the controls, screens and saving, and robot players prove that every level can be won.

---

[Back to the collection](../../README.md)
