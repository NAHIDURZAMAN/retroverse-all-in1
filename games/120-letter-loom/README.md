# 120 · Letter Loom

> **Level:** ⭐⭐ · **Genre:** Word puzzle (anagrams) · **Style:** Spools and cloth on an indigo loom · **Status:** ✅ Complete

Spell as many words as you can from a handful of letter spools. Every word becomes a strip of cloth, and a word that uses every spool is the **golden thread**.

![Letter Loom gameplay](../../assets/screenshots/120-letter-loom.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Spell | letter keys | tap the spools (tap a used one to take it off) |
| Weave the word | `Enter` | Weave |
| Delete a letter | `Backspace` | Delete |
| Shuffle | `Space` | Shuffle |
| Hint | `1` | Hint |
| Finish the level | `2` | Tie off |
| Pause | `Esc` | ❚❚ |
| Sound on / off | `0` (`M` in menus) | 🔊 |

- Words need at least 3 letters, and each spool can be used once per word.
- Only words in the built-in list count. The list was written for this game, so a rare word may be missing.
- Letters are for spelling while you play, so sound is on `0` there; `M` works in the menus. Restart is in the pause screen.

## 🗺️ Levels

| # | Name | Spools and goal |
|---|---|---|
| 1 | First Stitch | 4 spools · weave 4 |
| 2 | Daily Bread | 5 spools · weave 8 |
| 3 | Pebble Path | 5 spools · weave 9 |
| 4 | Warm Hearth | 5 spools · weave 10 |
| 5 | Green Thread | 6 spools · weave 12 |
| 6 | Far Orbit | 6 spools · weave 14 |
| 7 | Moonlit Silk | 6 spools · weave 14 |
| 8 | Colour Box | 7 spools · weave 16 |
| 9 | Friendly Beast | 7 spools · weave 18 |
| 10 | Master Weaver | 7 spools · weave 22 |

**Stars:** ★ weave the goal · ★ weave the bigger goal · ★ also weave the golden thread, without a hint

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
120-letter-loom/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:letter-loom`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

### Spelling with limited letters

A word fits when each of its letters can be taken from a copy of the spools:

```js
const i = left.indexOf(ch);
if (i >= 0) left.splice(i, 1);
return i >= 0;
```

One shared word list then serves every level: filtering it with this test gives the answers for any set of letters.
