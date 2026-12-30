# 97 · Ink Boxes

> **Level:** ⭐⭐⭐ · **Genre:** Paper-and-pencil game with AI (dots and boxes) · **Style:** Exercise book and two inks · **Status:** ✅ Complete

Join the dots one line at a time. Close the fourth side of a box to claim it. Claim more boxes than **Quill** the octopus. There is also a **2-player** mode on one screen.

![Ink Boxes gameplay](../../assets/screenshots/97-ink-boxes.png)

---

## ▶️ How to run

Double-click **`index.html`** in this folder. No installation, server or internet needed.

## 🎮 How to play

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Draw a line | arrows / `WASD`, then `Space` or `Enter` | Click or tap between two dots |
| Hint | `H` | Hint button |
| Take back | `U` | Undo button |
| Pause / resume | `P` or `Esc` | ❚❚ |
| Restart | `R` | Pause → Restart |
| Sound on / off | `M` | 🔊 |

- You draw in blue. Take turns drawing one line.
- Closing a box claims it, and you **must** draw again.
- The game ends when every line is drawn. Most boxes wins; a draw does not clear the level.
- Ink blots are places where no box can be made. Grey lines were printed before the game.
- The game pauses itself when you switch tabs.

## 🗺️ Levels

| # | Name | What to expect |
|---|---|---|
| 1 | First Page | Draw the fourth side of a box to claim it, then draw again. |
| 2 | Third Side | Careful: a third side hands the box to Quill. |
| 3 | Wide Margin | A wider page. Quill has learned not to give boxes away for nothing. |
| 4 | Ink Blot | A blot spoils the middle of the page. No box can be made there. |
| 5 | Quill First | Quill draws the first line today. |
| 6 | Doodles | Someone has doodled on this page already. Look before you draw. |
| 7 | Long Chains | Boxes join into chains. When you must give one away, give the shortest. |
| 8 | Torn Corners | A page with its corners torn off makes short, tricky chains. |
| 9 | The Double Cross | Quill now gives up two boxes to keep a long chain. Can you do the same? |
| 10 | Deep Ink | The full page, and Quill at the very sharpest. Count the long chains. |

**Stars:** ★ win · ★ win by a good margin · ★ win by a big margin, without hint or undo.

Clearing a level unlocks the next one. Stars and best scores are saved on your device.

## 📁 Files

```
97-ink-boxes/
├── index.html   the bar above the game, the canvas, all screens
├── style.css    this game's own colours and shapes, then the layout
├── game.js      levels, rules, computer player, drawing, then the shared shell
└── README.md
```

Progress is saved in `localStorage` under `retroverse:ink-boxes`:
`{ version: 1, unlocked, levels: { "1": { stars, best }, … }, extraBest, soundOn }`.

---

## 🧠 What this game teaches

### 1. Lines and boxes that know each other
Each box lists its four lines and each line lists its one or two boxes, so blots and torn corners need no special rules.

### 2. Chains and the double cross
Late in the game boxes join into chains. A strong player gives away the shortest one, and may hand back the last two boxes of a chain to keep the other player moving first.

### 3. Exact endgames with bit masks
`solveEnd()` stores the remaining lines as the bits of one number and remembers every position it has solved.

---

## ✅ Testing

Automated checks in real Chrome cover the rules, the end solver (against a plain search), all screens, keyboard and pointer input, pausing and saving. A robot player also plays all 10 levels to show each one can be won. Run `npm test -- 97-ink-boxes`.

## 💡 Ideas to extend it

- Bigger pages with scrolling
- Triangle grids

---

[Back to the collection](../../README.md)
