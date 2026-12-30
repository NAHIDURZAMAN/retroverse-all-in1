# 108 · Three Summits

> **Level:** ⭐⭐⭐ · **Genre:** Card patience · **Style:** Alpine dawn · **Status:** ✅ Complete

Three-peaks patience on a mountain at first light: clear the peaks by playing cards one step up or down.

![Three Summits gameplay](../../assets/screenshots/108-three-summits.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed. Works in current desktop and phone browsers.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Choose a free card | `←` `→` | — |
| Play it | `Space` / `Enter` | Tap the card |
| Draw from the pack | `D` | Tap the pack |
| Undo | `U` or `Z` | Undo button |
| Hint | `H` | Hint button |
| Give up (when stuck) | `G` | Give up button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- Play a free card that is one higher or one lower than the top of your pile. Suits do not matter.
- A card is free when no card lies on top of it.
- Long chains without drawing score more.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | Base Camp | Three little hills. Play a card that is one higher or one lower than the top of your pile. |
| 2 | Pine Trail | Taller hills. A card is free when nothing lies on top of it. |
| 3 | Three Sisters | The full three peaks. Kings and aces still follow each other. |
| 4 | Morning Mist | Covered cards now lie face down until you free them. |
| 5 | Steep Scree | No more going round the corner: nothing follows a king except a queen. |
| 6 | Cloud Line | Hidden cards, a lighter pack and only eight undos. |
| 7 | The Long Ridge | A mountain five cards deep. Think about which branch to open. |
| 8 | Thin Air | Hidden cards and no corner turns. Count what has gone before you choose. |
| 9 | Whiteout | The deep mountain, face down. |
| 10 | The Summit | Deep, hidden, no corner turns and just three undos. Plant your flag! |

**Stars:** ★ clear the mountain · ★★ keep some cards in the pack · ★★★ keep more, without a hint. Every deal can be cleared with three stars.

## 📁 Files

```
108-three-summits/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, controls, drawing, then screens, saving and the main loop
└── README.md
```

Progress is saved in `localStorage` under `retroverse:three-summits`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, soundOn }`.

---

## 🧠 What this game teaches

- **Deals that are always winnable.** `makeDeal` plays the game forwards on an empty mountain and picks each card to fit the move.
- **A solver with memory** finds hints from any position by remembering dead ends.

---

## ✅ Testing

Automated checks in headless Chrome (`npm test -- 108-three-summits`) cover the rules, screens, keyboard and pointer input, saving, and replay the built-in solution of every level for 3 stars.

---

[Back to the collection](../../README.md)
