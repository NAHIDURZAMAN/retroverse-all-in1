# 44 · River Pearls

> **Level:** ⭐⭐⭐ · **Genre:** Chain shooter · **Style:** River bank and an otter · **Status:** ✅ Complete

A string of coloured pearls drifts down a winding river towards a whirlpool. Shoot pearls into the chain: three or more of one colour pop, gaps snap shut, and one pop can set off the next.

![River Pearls gameplay](../../assets/screenshots/44-river-pearls.png)

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Mouse | Touch |
|---|---|---|---|
| Aim | `←` `→` | Move | Drag |
| Shoot | `Space` or `↑` | Click | Let go |
| Swap pearls | `X` or `↓` | Right-click or click the otter | Tap the otter or ⇄ |
| Pause · restart · back · sound | `P` · `R` · `Esc` · `M` | ❚❚ · 🔊 | ❚❚ · 🔊 |

- Every colour also has its own mark (dot, triangle, ring, square, cross, plus).
- Glowing pearls are special: ✸ bursts its neighbours, ◔ calms the water, ↶ pushes the chain back.
- The otter only holds colours that are still in the river.

**Levels:** 10 rivers, from three colours on a gentle bend to six colours in a long whirlpool.

**Stars:** ★ pop every pearl · ★ keep the front pearl out of the last quarter (the red flag) · ★ finish within the level's time.

Progress is saved in `localStorage` under `retroverse:river-pearls`.

## 🧠 What this game teaches

- **A path as a list of points:** the river is measured every 2 px, so each pearl only remembers one number, its distance from the source.
- **Pushing, not steering:** only the rear of the chain moves; pearls that would overlap push the ones ahead.
- **Chain reactions:** matching ends pull across a gap and are checked again where they meet.

## ✅ Testing

`node tools/test/run.js 44-river-pearls` checks the screens, saving, chain rules and controls, and a robot player plays all 10 levels.

[Back to the collection](../../README.md)
