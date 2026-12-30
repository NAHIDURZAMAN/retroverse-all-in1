# 43 · Quarry Blasters

> **Level:** ⭐⭐⭐ · **Genre:** Grid bomb placing · **Style:** Stone quarry and hazard stripes · **Status:** ✅ Complete

Ten quarries, a stack of blasting kegs and a gang that got there first. Set a keg, step out of the way, open up the rubble and clear out grubs, prowlers and rival blasters. Inspired by the classic grid bombing games; the names, art, levels and sounds are our own.

![Quarry Blasters gameplay](../../assets/screenshots/43-quarry-blasters.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Walk | Arrow keys or `W` `A` `S` `D` | Arrow pad, tap a cell, or swipe for one step |
| Set a keg | `Space` or `Enter` | KEG button, or tap yourself |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- A keg blasts a cross after a short fuse. Stone stops it; a crate stops it and breaks.
- A blast that reaches another keg sets it off at once. Your own blast hurts you too.
- Some crates hide **one more keg**, a **longer blast** or **quick boots**. A later blast burns items left lying.
- Touching a foe or a blast costs one of three helmets; you start again in your corner.

## 👾 The gang

| Foe | Habit |
|---|---|
| Grub | Wanders about |
| Prowler | Tracks you down |
| Rival blaster | Tracks you and sets kegs of their own, then runs |

Foes do not always notice a keg in time; later foes notice more often.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Charge | Two grubs |
| 2 | Loose Rubble | Things hidden in crates |
| 3 | Prowler | The first hunter |
| 4 | Twin Prowlers | Two hunters |
| 5 | Rival Claim | The first rival blaster |
| 6 | Deep Cut | Thick rubble |
| 7 | Open Pit | Little cover |
| 8 | Powder Feud | Two rivals |
| 9 | Night Shift | Quick foes |
| 10 | Mother Lode | Three rivals and two prowlers |

**Stars:** ★ clear every foe out · ★ keep all three helmets · ★ finish within the time shown.

Progress is saved in `localStorage` under `retroverse:quarry-blasters`.

## 🧠 What this game teaches

- **Danger maps:** `dangerMap()` works out when each cell will burn, chains included.
- **Searching through time:** `route()` is a breadth-first search that only enters a cell if it will not be burning when you get there.
- **Think before you act:** a rival only sets a keg if `canEscape()` finds a way out.

## ✅ Testing

`node tools/test/run.js 43-quarry-blasters` checks the screens, saving, quarries, kegs and chain blasts, controls and each foe's behaviour. A robot player wins **every level with three stars**.
